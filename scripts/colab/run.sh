#!/usr/bin/env bash
# run.sh — run root npm scripts on a Google Colab VM instead of this machine.
#
# Usage (via package.json):
#   npm run test:colab                           # ci:fast on a throwaway CPU VM, stopped afterwards
#   npm run test:colab -- --run eval:all         # any root script; --run repeats
#   npm run test:colab -- --keep                 # keep this branch's VM for fast repeat runs
#   npm run test:colab -- --session NAME         # use a running session, and leave it running
#   TEST_LOCAL=1 npm run test:colab              # the same scripts, on this machine
#
# Options: --run SCRIPT         a root npm script (default ci:fast); repeats
#          -s, --session NAME   attach to NAME, or create it when it does not exist
#          --keep               leave the VM running when the run ends
#          --stop               stop the VM when the run ends, even one this run attached to
#          --timeout-min N      limit for the scripts (default 30; 75 with --run ci)
#          --colab-config PATH  the CLI's session file; give parallel runs one each
#          -i, --identity KEY   an ed25519 or ecdsa SSH key (default ~/.ssh/id_ed25519, id_ecdsa)
#          --gpu TYPE           T4, L4, G4, H100 or A100, for a VM this run creates
#          --high-mem           a high-memory VM, for a VM this run creates
#          -h, --help
# Environment: TEST_LOCAL=1 (run here; the only way to run locally).
#
# A VM this run creates is stopped when the run ends, however it ends, unless --keep is given. A VM
# it attaches to is left running unless --stop is given.
#
# Exit status is the run's own: 0 green, the failing script's code on red, 124 on the timeout, 2 on a
# usage error (or a missing tool or SSH key), 1 when Colab cannot be used (never a silent fall back to
# local), 130 on Ctrl-C.
#
# STATUS is captured on the line after the suite call. Never put a trailing `echo`, an `|| true`, a
# pipe or a `&&` chain between the run and the final exit.
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
# shellcheck source=scripts/colab/colab-lib.sh
source "$REPO_ROOT/scripts/colab/colab-lib.sh"
# shellcheck source=scripts/lib/sync-worktree.sh
source "$REPO_ROOT/scripts/lib/sync-worktree.sh"

SCRIPTS=()
SESSION=""
IDENTITY=""
CONFIG=""
KEEP=0
STOP=0
TIMEOUT_MIN=""
CREATE_ARGS=()

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: test:colab [--run SCRIPT]... [--session NAME] [--keep | --stop] [--timeout-min N] [--colab-config PATH] [--identity KEY] [--gpu TYPE] [--high-mem]" >&2
  exit 2
}

# npm runs this from the repository root; INIT_CWD is where the user typed the command.
absolute_path() {
  case "$1" in
    /*) printf '%s\n' "$1" ;;
    *) printf '%s/%s\n' "${INIT_CWD:-$PWD}" "$1" ;;
  esac
}

while [ $# -gt 0 ]; do
  case "$1" in
    --run)
      # The name is spliced into a remote shell script, so only a plain script name passes.
      [[ "${2:-}" =~ ^[A-Za-z0-9:._-]+$ && "$2" != -* ]] || usage_error "--run needs an npm script name, got '${2:-}'"
      SCRIPTS+=("$2")
      shift 2
      ;;
    -s | --session)
      [[ "${2:-}" =~ ^[A-Za-z0-9._-]+$ && "$2" != [-.]* ]] || usage_error "--session needs a plain name, got '${2:-}'"
      SESSION="$2"
      shift 2
      ;;
    --colab-config)
      [ -n "${2:-}" ] || usage_error "--colab-config needs a path"
      CONFIG=$(absolute_path "$2")
      shift 2
      ;;
    -i | --identity)
      [ -n "${2:-}" ] || usage_error "--identity needs a key path"
      IDENTITY=$(absolute_path "$2")
      shift 2
      ;;
    --gpu)
      case "${2:-}" in
        T4 | L4 | G4 | H100 | A100) ;;
        *) usage_error "--gpu must be T4, L4, G4, H100 or A100, got '${2:-}'" ;;
      esac
      CREATE_ARGS+=(--gpu "$2")
      shift 2
      ;;
    --high-mem)
      CREATE_ARGS+=(--high-mem)
      shift
      ;;
    --timeout-min)
      [ -n "${2:-}" ] || usage_error "--timeout-min needs a number of minutes"
      TIMEOUT_MIN="$2"
      shift 2
      ;;
    --keep)
      KEEP=1
      shift
      ;;
    --stop)
      STOP=1
      shift
      ;;
    -h | --help)
      # The header is every comment line after the shebang, up to the first line that is not one.
      awk 'NR > 1 { if ($0 !~ /^#/) exit; print }' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *)
      usage_error "unknown argument '$1'"
      ;;
  esac
done

[ "$KEEP" = 0 ] || [ "$STOP" = 0 ] || usage_error "--keep and --stop cannot be combined"
[ "${#SCRIPTS[@]}" -gt 0 ] || SCRIPTS=("ci:fast")
# The default limit fits the longest script asked for, as in remote-test/run.sh.
if [ -z "$TIMEOUT_MIN" ]; then
  TIMEOUT_MIN=30
  for s in "${SCRIPTS[@]}"; do
    [ "$s" = ci ] && TIMEOUT_MIN=75
  done
fi
MINUTES=$(base10 "$TIMEOUT_MIN") && [ "$MINUTES" -gt 0 ] \
  || usage_error "timeout '$TIMEOUT_MIN' must be a positive whole number of minutes (1 to 9999)"

# --- local escape ---------------------------------------------------------------------------
if [ "${TEST_LOCAL:-}" = "1" ]; then
  echo "▶ TEST_LOCAL=1: running on this machine: ${SCRIPTS[*]}"
  cd "$REPO_ROOT" || exit 1
  for s in "${SCRIPTS[@]}"; do
    npm run "$s"
    STATUS=$?
    if [ "$STATUS" -ne 0 ]; then
      echo "✗ npm run $s failed (exit $STATUS)" >&2
      exit "$STATUS"
    fi
  done
  exit 0
fi

# --- preflight: loud, never a silent fall back ------------------------------------------------
colab_resolve_key "$IDENTITY" || exit 2
for tool in colab ssh rsync timeout node; do
  command -v "$tool" >/dev/null 2>&1 || {
    echo "✗ '$tool' is not installed; test:colab needs colab, ssh, rsync, timeout and node. Set TEST_LOCAL=1 to run on this machine." >&2
    exit 2
  }
done
[ -z "$CONFIG" ] || COLAB_CLI+=(--config "$CONFIG")
STORE="${CONFIG:-$HOME/.config/colab-cli/sessions.json}" # the CLI's own default
colab_auth_ok || {
  echo "✗ the colab CLI is not signed in, or Google could not be reached. Run 'colab whoami' in a terminal to sign in." >&2
  echo "  Not running locally. Set TEST_LOCAL=1 to run on this machine." >&2
  exit 1
}

# --- names ------------------------------------------------------------------------------------
# A plain run gets a session of its own ($$), so two runs on one branch never share a VM. --keep gets
# a name a later run finds again.
RUN_KEY=$(worktree_run_key "$REPO_ROOT")
RUN_DIR="/content/agent-skills-test-$RUN_KEY"
SHARED_NAME=1
if [ -z "$SESSION" ]; then
  SESSION="colab-as-$RUN_KEY"
  [ "$KEEP" = 1 ] || { SESSION="$SESSION-$$"; SHARED_NAME=0; }
fi
SOCKET="/tmp/cm-colab-$$-$(printf '%s' "$SESSION" | sha256sum | cut -c1-8)"

# --- which VMs are this run's -------------------------------------------------------------------
# A session name does not say whose VM it is: any run, or a person, can make a VM under it or lose it.
# So under a name that others can use, this run stops only the endpoints in VMS, and never the name. An
# endpoint gets there in two ways: the CLI said that it made the VM for this run, or this run holds the
# lock of a VM it attached to. A VM that this run may have made and cannot tell from another one is
# listed for the user and never stopped. A plain run goes by endpoint too, but its name holds its own
# process id, so the name is safe to use when no endpoint is known.
VMS=()
SHOULD_STOP=0  # what happens to VMS when the run ends: 1 stops them, 0 says how to stop them
MAKING_LOG=""  # the log of a CLI call that may have made a VM which is not in VMS yet
REPLACED=0     # the connection began to make a VM
UNNAMED=0      # this run may have made a VM that it cannot name
UNLISTED=0     # the VM this run made was missing from the list after the connection
SESSIONS=""    # the last list read: one endpoint per running VM
ENDPOINT=""    # the VM that this run connects to

read_sessions() {
  SESSIONS=$(colab_sessions) || {
    echo "✗ could not list the Colab sessions" >&2
    return 1
  }
}

# named_endpoint — the VM that has this run's session name, or nothing. The name can belong to a VM that
# has ended, unless the sessions were listed just before: a list removes such names.
named_endpoint() {
  colab_stored_endpoint "$STORE" "$SESSION" || {
    echo "✗ could not read the Colab CLI's sessions in $STORE" >&2
    return 1
  }
}

# The CLI prints "Session READY." once it has stored the new VM under its name, and not before.
cli_made_vm() { grep -qs "Session READY" "$MAKING_LOG"; }

# claim_vm [made] — settles MAKING_LOG: the new VM goes into VMS, or UNNAMED is set. `made` says that the
# CLI exited 0, which is proof enough without its log. Call it before the next list: the server's list can
# miss a VM that was made a moment ago, and the CLI then removes the name of that VM for good.
claim_vm() {
  local vm=""
  if [ "${1:-}" = made ] || cli_made_vm; then
    vm=$(named_endpoint)
  fi
  if [ -n "$vm" ]; then
    VMS+=("$vm")
  else
    UNNAMED=1
    [ "$SHARED_NAME" = 1 ] || VMS+=("$SESSION")
  fi
  MAKING_LOG=""
}

# note_replacement — the CLI makes a new VM when the session it is told to connect to has no name any
# more, and says so in the proxy's log. This run did not ask for that VM, so it never stays.
note_replacement() {
  [ "$REPLACED" = 0 ] && grep -qs "Creating runtime" "$PROXY_LOG" || return 0
  MAKING_LOG="$PROXY_LOG"
  SHOULD_STOP=1
  REPLACED=1 # last: a signal before this line makes cleanup do it again
}

# --- cleanup: one trap, installed before a VM can exist ------------------------------------------
SUITE_STARTED=0 # this run's suite may be running on the VM
SIGNALLED=0
STATUS=0
CHILD=""
WORK_DIR="" # the logs of the CLI, and the two pipes of the VM lock
MASTER_LOG="" # what ssh says about the connection
PROXY_LOG=""  # what the CLI says under it

# remote_kill_suite — stop the suite on a VM that stays up. The pattern matches `timeout`, which
# passes the signal to the suite's whole process group.
remote_kill_suite() {
  timeout -k 10s 30 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" \
    "pkill -TERM -u $COLAB_RUNNER -f scripts/remote-test/container.sh" </dev/null >/dev/null 2>&1
}

stop_command() { printf '%q ' "${COLAB_CLI[@]}" stop -s "$1"; }

# say_unlisted VM — Colab's list does not show VM. That is so when it has ended, and it can be so for a VM
# that was made a moment ago, so never call it stopped.
say_unlisted() {
  echo "▶ Colab does not list the VM of session $SESSION. If it has not ended, stop it with: $(stop_command "$1")" >&2
}

# stop_vm VM — stops VM and says what came of it. The CLI looks an endpoint up in Colab's list and answers
# "Session 'VM' not found." when the list does not show it, so that answer is asked for again. The whole
# message, with the value: when the CLI cannot reach Colab it prints a traceback, which quotes the source
# line `Session '{name}' not found.`.
stop_vm() {
  local out rc missing try
  for try in 1 2 3; do
    [ "$try" = 1 ] || sleep 1
    out=$(timeout -k 10s 120 "${COLAB_CLI[@]}" stop -s "$1" </dev/null 2>&1)
    rc=$?
    missing=0
    [ "$rc" -eq 0 ] || [[ "$out" != *"Session '$1' not found."* ]] || missing=1
    # A plain run stops its name only when the CLI has not stored it, and asking again does not change that.
    [ "$missing" = 1 ] && [ "$1" != "$SESSION" ] || break
  done
  if [ "$rc" -eq 0 ]; then
    echo "▶ stopped Colab session $SESSION" >&2
  elif [ "$missing" = 1 ]; then
    # The name stands for a VM that this run could not identify: warn_unnamed says more about it.
    [ "$1" = "$SESSION" ] || say_unlisted "$1"
  else
    {
      echo "⚠ could not stop Colab session $SESSION (status $rc)${out:+: $out}"
      echo "  It may still use compute units. Stop it with: $(stop_command "$1")"
    } >&2
  fi
}

# A create cut off after the server assigned a VM but before the CLI stored its name leaves a VM that no
# name can stop. Only the user can tell it from the others.
warn_unnamed() {
  local try
  {
    echo "⚠ the session was not created cleanly. A session listed below as [?] or [$SESSION] may be"
    echo "  one that this run asked for. If it is, stop it by its endpoint: $(stop_command ENDPOINT)"
    for try in 1 2 3; do
      [ "$try" = 1 ] || sleep 1
      timeout -k 10s 60 "${COLAB_CLI[@]}" sessions </dev/null && break
    done
    # Always: the list can fail, and it can miss a VM that was made a moment ago.
    echo "  Look again later with: $(printf '%q ' "${COLAB_CLI[@]}" sessions)"
  } >&2
}

# It runs after a normal exit, a failure and a signal, and never calls `exit`, so the run's own status
# stands. From here on a signal does nothing, so a second Ctrl-C cannot cut the stop short, and neither
# can a message to a closed pipe (PIPE). The trap is '' and not `:`, because a Ctrl-C reaches every process
# of the run: subshells and commands inherit an ignored signal, but a handler is reset in them. Every
# `timeout` below has -k, so it can end a command that ignores TERM.
CLEANED=0
cleanup() {
  trap '' INT TERM HUP PIPE
  [ "$CLEANED" = 0 ] || return 0
  CLEANED=1
  local vm
  if [ "$SUITE_STARTED" = 1 ] && [ "$SHOULD_STOP" = 0 ]; then
    if [ "$SIGNALLED" = 1 ] || [ "$STATUS" -eq 124 ] || [ "$STATUS" -eq 137 ]; then
      remote_kill_suite
    elif [ "$STATUS" -eq 255 ]; then
      echo "⚠ the connection dropped. The suite may keep running on $SESSION until its own ${MINUTES}m limit." >&2
    fi
  fi
  [ -z "$CHILD" ] || kill "$CHILD" 2>/dev/null
  # A signal or a failed listing can end the run between the making of a VM and its claim.
  note_replacement
  [ -z "$MAKING_LOG" ] || claim_vm
  for vm in ${VMS[@]+"${VMS[@]}"}; do
    if [ "$SHOULD_STOP" = 1 ]; then
      stop_vm "$vm"
    elif [ "$UNLISTED" = 1 ]; then
      say_unlisted "$vm"
    else
      # Here and not after the suite: a run that fails earlier also leaves the VM running.
      echo "▶ Colab session $SESSION is still running and uses compute units. Stop it with: $(stop_command "$vm")" >&2
    fi
  done
  [ "$UNNAMED" = 0 ] || warn_unnamed
  # The socket, not a flag: a signal can land after the connection opened and before a flag was set.
  if [ -e "$SOCKET" ]; then
    timeout -k 10s 30 ssh "${COLAB_SSH[@]}" -O exit "$COLAB_HOST" </dev/null >/dev/null 2>&1
    rm -f "$SOCKET"
  fi
  exec 8>&- # the VM lock, given back only now: a stop must not hit the next run
  [ -z "$WORK_DIR" ] || rm -rf "$WORK_DIR"
  [ -z "$SYNC_EXCLUDES" ] || rm -f "$SYNC_EXCLUDES"
}
trap cleanup EXIT
# It cleans up itself, and does not leave that to `exit`: a signal can land when the EXIT trap has begun and
# cleanup has not yet disarmed it, and an `exit` from inside that trap ends the run with nothing stopped.
on_signal() {
  SIGNALLED=1
  cleanup
  exit "$1"
}
trap 'on_signal 130' INT TERM
trap 'on_signal 129' HUP

# bounded LIMIT CMD... — runs CMD under a time limit, in the background: bash delays a trap until a
# foreground command ends, and `wait` returns at once, so a signal stops the VM without waiting out a
# suite. `<&0` keeps the caller's stdin, which a background command would otherwise lose.
bounded() {
  local limit="$1" rc
  shift
  timeout --foreground -k 30s "$limit" "$@" <&0 &
  CHILD=$!
  wait "$CHILD"
  rc=$?
  CHILD=""
  return "$rc"
}

# lock_session_name — one run at a time finds or creates a session that has a fixed name. Without it two
# runs both find nothing and both create one, and the CLI's store keeps only the second. File descriptor
# 9 holds the lock until this run has the VM: given back earlier, a second run could take the VM that
# the first one made and will stop. A system without flock goes without it.
#
# The lock is named after the store file itself, not the way it was typed: two spellings of one file, or
# none and the CLI's default, are one store. A realpath without -m (macOS) leaves the path as typed.
lock_session_name() {
  local dir="$HOME/.cache/agent-skills-colab" store
  command -v flock >/dev/null 2>&1 || return 0
  mkdir -p "$dir" || return 1
  store=$(realpath -m -- "$STORE" 2>/dev/null || printf '%s' "$STORE")
  exec 9>"$dir/$(printf '%s\n%s' "$store" "$SESSION" | sha256sum | cut -c1-16).lock" || return 1
  flock -n 9 && return 0
  echo "▶ waiting for another run that is starting Colab session $SESSION"
  bounded 20m flock 9 # longer than a create, a connection and a lock together
}

# lock_vm — takes the VM for this run, until file descriptor 8 closes. Returns COLAB_BUSY_STATUS when
# another run has it. The commands this run starts inherit the descriptor, so a runner killed outright
# does not free the VM under its own suite.
#
# The run opens both ends of both pipes before it starts ssh, which inherits its two. Opening one end waits
# for the other, without a limit and deaf to signals, so a signal that killed ssh's process before it had
# opened its own would hang the run. `<>` does not wait, and after it neither does `<`. ssh must not keep
# a writing end of `hold` (8), and the run must not keep one of `answer` (7): each waits for the other to close.
#
# `timeout` without --foreground gives ssh a process group of its own, and 0 is no limit. Ctrl-C reaches the
# whole group of the run, and ssh ends on it even when it is ignored: the VM would be free before its stop.
lock_vm() {
  local answer="" pid rc
  mkfifo "$WORK_DIR/hold" "$WORK_DIR/answer" || return 1
  exec 8<>"$WORK_DIR/hold" 7<>"$WORK_DIR/answer" || return 1
  exec 6<"$WORK_DIR/hold" 5<"$WORK_DIR/answer" || return 1
  timeout 0 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" "$(colab_lock_command)" <&6 >&7 5<&- 6<&- 7>&- 8>&- 9>&- &
  pid=$!
  exec 6<&- 7>&-
  read -r -t 60 answer <&5
  exec 5<&-
  [ "$answer" != locked ] || return 0
  exec 8>&-
  wait "$pid"
  rc=$?
  # 0 is a "locked" that came too late: closing the pipe has just given that lock back.
  [ "$rc" -ne 0 ] || rc=1
  return "$rc"
}

# --- session ----------------------------------------------------------------------------------
# A plain run's name holds its own process id, so nobody shares it.
if [ "$SHARED_NAME" = 1 ]; then
  lock_session_name || {
    echo "✗ could not lock the session name $SESSION; another run may be creating it" >&2
    exit 1
  }
fi
read_sessions || exit 1
ENDPOINT=$(named_endpoint) || exit 1
WORK_DIR=$(mktemp -d) || exit 1
ATTACHED=0
RM_ARGS=()
if [ -n "$ENDPOINT" ]; then
  ATTACHED=1
  echo "▶ using the running Colab session $SESSION"
  [ "${#CREATE_ARGS[@]}" -eq 0 ] || echo "⚠ --gpu and --high-mem apply only to a VM this run creates; ignored" >&2
else
  echo "▶ creating Colab session $SESSION"
  # Set before the call: a signal during it is handled only once it has returned, and a line after it
  # would then never be reached. `timeout` without --foreground keeps Ctrl-C away from the CLI, so the
  # create finishes, and cleanup reads in the log whether it made a VM.
  SHOULD_STOP=1
  MAKING_LOG="$WORK_DIR/create.log"
  timeout -k 30s 10m "${COLAB_CLI[@]}" new -s "$SESSION" ${CREATE_ARGS[@]+"${CREATE_ARGS[@]}"} </dev/null >"$MAKING_LOG" || {
    cat "$MAKING_LOG"
    echo "✗ could not create a Colab session" >&2
    exit 1
  }
  [ "$KEEP" = 0 ] || SHOULD_STOP=0
  cat "$MAKING_LOG"
  claim_vm made
  # Connecting to a name that is gone would create one more VM.
  [ "$UNNAMED" = 0 ] || {
    echo "✗ could not find the new Colab session $SESSION" >&2
    exit 1
  }
  ENDPOINT="${VMS[0]}"
  # --rm stops the session by its name when the connection closes, so never under a name that another
  # run can use: a run that is refused the VM would stop it as it disconnects.
  [ "$SHARED_NAME" = 1 ] || RM_ARGS=(--rm)
fi

# --- one connection, shared by every later ssh and rsync ------------------------------------------
MASTER_LOG="$WORK_DIR/connection.log"
PROXY_LOG="$WORK_DIR/proxy.log"
colab_master_args "$SOCKET" "$SESSION" "$COLAB_KEY" "$PROXY_LOG" ${RM_ARGS[@]+"${RM_ARGS[@]}"}
rm -f "$SOCKET"
if [ "$ATTACHED" = 1 ]; then
  # An idle session expires. Connecting to a name that is gone would create a new VM.
  read_sessions || exit 1
  ENDPOINT=$(named_endpoint) || exit 1
  [ -n "$ENDPOINT" ] || {
    echo "✗ Colab session $SESSION has ended. Run again to create a new one." >&2
    exit 1
  }
fi
# The log, not our stderr: the connection outlives this command, and a caller that reads our output
# through a pipe would wait for it. 9>&- for the same reason: it would keep the name locked.
timeout -k 10s 3m ssh "${COLAB_MASTER[@]}" "$COLAB_HOST" </dev/null >"$MASTER_LOG" 2>&1 9>&-
MASTER_STATUS=$?
note_replacement
[ -z "$MAKING_LOG" ] || claim_vm
if [ "$SHARED_NAME" = 1 ]; then
  read_sessions || exit 1
  NOW=$(named_endpoint) || exit 1
  if [ "$NOW" != "$ENDPOINT" ]; then
    # The session ended in between, or lost its name. A VM this run made before connecting is still its
    # own, whatever its name is now. Even when the list does not show it: the list can be wrong, and
    # stopping a VM that has ended does no harm.
    [[ $'\n'"$SESSIONS"$'\n' == *$'\n'"$ENDPOINT"$'\n'* ]] || UNLISTED=1
    echo "✗ Colab session $SESSION ended, or another VM took its name, while connecting. Run again to create a new one." >&2
    if [ "$REPLACED" = 0 ] && [ -n "$NOW" ]; then
      echo "  Another run seems to have made the VM that now has this name. If none did, stop it with: $(stop_command "$NOW")" >&2
    fi
    exit 1
  fi
fi
if [ "$MASTER_STATUS" -ne 0 ]; then
  echo "✗ could not connect to Colab session $SESSION (status $MASTER_STATUS):" >&2
  cat "$MASTER_LOG" >&2
  grep -s '^\[colab\]' "$PROXY_LOG" | tail -n 5 >&2 # its messages, not a traceback
  [ "$ATTACHED" = 0 ] || echo "  Another run may be using that session." >&2
  exit 1
fi

# Before anything is changed on the VM: `rsync --delete` would rewrite the tree under a running suite.
lock_vm
case $? in
  0) ;;
  "$COLAB_BUSY_STATUS")
    # In use: a stop, or a stop command printed here, would end the other run.
    VMS=()
    echo "✗ another run is using Colab session $SESSION. Wait for it, or leave out --session/--keep to get a VM of your own." >&2
    exit 1
    ;;
  *)
    echo "✗ could not lock Colab session $SESSION for this run" >&2
    exit 1
    ;;
esac
# Only now is an existing VM this run's: --stop must never take it from under another run.
if [ "$ATTACHED" = 1 ]; then
  VMS=("$ENDPOINT")
  SHOULD_STOP="$STOP"
fi
exec 9>&-

# --- toolchain, then the tree --------------------------------------------------------------------
bounded 15m ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s <"$REPO_ROOT/scripts/colab/bootstrap.sh" || {
  echo "✗ could not set up the toolchain on Colab session $SESSION" >&2
  exit 1
}
echo "▶ sending the tree to $SESSION:$RUN_DIR"
sync_worktree_to_remote "$REPO_ROOT" "$COLAB_HOST:$RUN_DIR" "$COLAB_RSYNC_RSH" bounded 15m || exit 1

# --- run --------------------------------------------------------------------------------------
# The limit is enforced on the VM by the suite script's own `timeout`. This one is a backstop two
# minutes later, which leaves room for the ownership change before the suite.
echo "▶ running on $SESSION: ${SCRIPTS[*]}  (timeout ${MINUTES}m)"
SUITE_STARTED=1
bounded "$((MINUTES + 2))m" ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s < <(colab_suite_script "$RUN_DIR" "$MINUTES" "${SCRIPTS[@]}")
STATUS=$?
exit "$STATUS"
