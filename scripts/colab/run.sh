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
for tool in colab ssh rsync timeout; do
  command -v "$tool" >/dev/null 2>&1 || {
    echo "✗ '$tool' is not installed; test:colab needs colab, ssh, rsync and timeout. Set TEST_LOCAL=1 to run on this machine." >&2
    exit 2
  }
done
[ -z "$CONFIG" ] || COLAB_CLI+=(--config "$CONFIG")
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

# --- cleanup: one trap, installed before a VM can exist ------------------------------------------
SHOULD_STOP=0   # this run stops the VM when it ends
CREATING=0      # `colab new` was called and has not succeeded
VM_UP=0         # the VM is running and this run made it or has its lock, so no other run is using it
SUITE_STARTED=0 # this run's suite may be running on the VM
SIGNALLED=0
STATUS=0
CHILD=""
WORK_DIR="" # the connection's log, and the two pipes of the VM lock
MASTER_LOG=""
ENDPOINT="" # the VM behind a name that other runs can use; empty for a plain run

# made_replacement — true when this run's connection began to make a VM: the CLI does that when the
# session it is given has ended, and says so in the connection's log. That VM is this run's to stop.
made_replacement() { [ -n "$MASTER_LOG" ] && grep -qs "Creating runtime" "$MASTER_LOG"; }

# remote_kill_suite — stop the suite on a VM that stays up. The pattern matches `timeout`, which
# passes the signal to the suite's whole process group.
remote_kill_suite() {
  timeout 30 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" \
    "pkill -TERM -u $COLAB_RUNNER -f scripts/remote-test/container.sh" </dev/null >/dev/null 2>&1
}

# stop_target — what to call this run's VM in a stop, and in a stop command that is printed. The endpoint
# when this run has read one: the VM may have ended, and another run may have made a new one under the
# same name. A replacement this run's connection made has only the name.
stop_target() {
  if [ -z "$ENDPOINT" ] || made_replacement; then echo "$SESSION"; else echo "$ENDPOINT"; fi
}
stop_command() { printf '%q ' "${COLAB_CLI[@]}" stop -s "$1"; }

# Stopping the VM: "not found" means it is already gone (the CLI's --rm, or an expired session).
stop_session() {
  local out rc target
  target=$(stop_target)
  out=$(timeout -k 10s 120 "${COLAB_CLI[@]}" stop -s "$target" </dev/null 2>&1)
  rc=$?
  if [ "$rc" -eq 0 ]; then
    echo "▶ stopped Colab session $SESSION" >&2
  elif [[ "$out" == *"not found"* ]]; then
    echo "▶ Colab session $SESSION is already stopped" >&2
  else
    {
      echo "⚠ could not stop Colab session $SESSION (status $rc)${out:+: $out}"
      echo "  It may still use compute units. Stop it with: $(stop_command "$target")"
    } >&2
  fi
  if [ "$rc" -ne 0 ] && { [ "$CREATING" = 1 ] || made_replacement; }; then
    # A create cut off after the server assigned a VM but before the CLI stored its name leaves a VM
    # that no name can stop. The connection creates one too, in place of a session that has ended.
    {
      echo "⚠ the session was not created cleanly. A session listed below as [?] may be the one this run"
      echo "  asked for; stop it by its endpoint: colab stop -s ENDPOINT"
      timeout -k 10s 60 "${COLAB_CLI[@]}" sessions </dev/null
    } >&2
  fi
}

# It runs after a normal exit, a failure and a signal, and never calls `exit`, so the run's own status
# stands. From here on a signal does nothing, so a second Ctrl-C cannot cut the stop short. The trap is
# `:` and not '': children inherit an ignored TERM, and `timeout` could then not end them.
cleanup() {
  trap : INT TERM HUP
  if [ "$SUITE_STARTED" = 1 ] && [ "$SHOULD_STOP" = 0 ]; then
    if [ "$SIGNALLED" = 1 ] || [ "$STATUS" -eq 124 ] || [ "$STATUS" -eq 137 ]; then
      remote_kill_suite
    elif [ "$STATUS" -eq 255 ]; then
      echo "⚠ the connection dropped. The suite may keep running on $SESSION until its own ${MINUTES}m limit." >&2
    fi
  fi
  [ -z "$CHILD" ] || kill "$CHILD" 2>/dev/null
  # Asked here and nowhere else, so a signal or a failed listing after the connection cannot miss it.
  ! made_replacement || SHOULD_STOP=1
  if [ "$SHOULD_STOP" = 1 ]; then
    stop_session
  elif [ "$VM_UP" = 1 ]; then
    # Here and not after the suite: a run that fails earlier also leaves the VM running.
    echo "▶ Colab session $SESSION is still running and uses compute units. Stop it with: $(stop_command "$(stop_target)")" >&2
  fi
  # The socket, not a flag: a signal can land after the connection opened and before a flag was set.
  if [ -e "$SOCKET" ]; then
    timeout 30 ssh "${COLAB_SSH[@]}" -O exit "$COLAB_HOST" </dev/null >/dev/null 2>&1
    rm -f "$SOCKET"
  fi
  exec 8>&- # the VM lock, given back only now: a stop must not hit the next run
  [ -z "$WORK_DIR" ] || rm -rf "$WORK_DIR"
  [ -z "$SYNC_EXCLUDES" ] || rm -f "$SYNC_EXCLUDES"
}
trap cleanup EXIT
trap 'SIGNALLED=1; exit 130' INT TERM
trap 'SIGNALLED=1; exit 129' HUP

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

read_endpoint() {
  colab_session_endpoint "$SESSION" || {
    echo "✗ could not list the Colab sessions" >&2
    return 1
  }
}

# lock_session_name — one run at a time finds or creates a session that has a fixed name. Without it two
# runs both find nothing and both create one, and the CLI's store keeps only the second. File descriptor
# 9 holds the lock until this run has the VM: given back earlier, a second run could take the VM that
# the first one made and will stop. A system without flock goes without it.
#
# The lock is named after the store file itself, not the way it was typed: two spellings of one file, or
# none and the CLI's default, are one store. A realpath without -m (macOS) leaves the path as typed.
lock_session_name() {
  local dir="$HOME/.cache/agent-skills-colab" store="${CONFIG:-$HOME/.config/colab-cli/sessions.json}"
  command -v flock >/dev/null 2>&1 || return 0
  mkdir -p "$dir" || return 1
  store=$(realpath -m -- "$store" 2>/dev/null || printf '%s' "$store")
  exec 9>"$dir/$(printf '%s\n%s' "$store" "$SESSION" | sha256sum | cut -c1-16).lock" || return 1
  flock -n 9 && return 0
  echo "▶ waiting for another run that is starting Colab session $SESSION"
  bounded 20m flock 9 # longer than a create, a connection and a lock together
}

# lock_vm — takes the VM for this run, until file descriptor 8 closes. Returns COLAB_BUSY_STATUS when
# another run has it. The commands this run starts inherit the descriptor, so a runner killed outright
# does not free the VM under its own suite.
lock_vm() {
  local answer="" pid rc
  mkfifo "$WORK_DIR/hold" "$WORK_DIR/answer" || return 1
  ssh "${COLAB_SSH[@]}" "$COLAB_HOST" "$(colab_lock_command)" <"$WORK_DIR/hold" >"$WORK_DIR/answer" 9>&- &
  pid=$!
  # In the order of the redirections above: opening a pipe waits for its other end.
  exec 8>"$WORK_DIR/hold" 7<"$WORK_DIR/answer"
  read -r -t 60 answer <&7
  exec 7<&-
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
ENDPOINT=$(read_endpoint) || exit 1
ATTACHED=0
RM_ARGS=()
if [ -n "$ENDPOINT" ]; then
  ATTACHED=1
  echo "▶ using the running Colab session $SESSION"
  [ "${#CREATE_ARGS[@]}" -eq 0 ] || echo "⚠ --gpu and --high-mem apply only to a VM this run creates; ignored" >&2
else
  echo "▶ creating Colab session $SESSION"
  # Owned before the call: a signal during it is handled only once it has returned, and a flag set on
  # the next line would then never be reached. `timeout` without --foreground keeps Ctrl-C away from
  # the CLI, so the create finishes and the VM it made can be stopped by name.
  SHOULD_STOP=1
  CREATING=1
  timeout -k 30s 10m "${COLAB_CLI[@]}" new -s "$SESSION" ${CREATE_ARGS[@]+"${CREATE_ARGS[@]}"} </dev/null || {
    echo "✗ could not create a Colab session" >&2
    exit 1
  }
  CREATING=0
  VM_UP=1
  [ "$KEEP" = 0 ] || SHOULD_STOP=0
  if [ "$SHARED_NAME" = 1 ]; then
    ENDPOINT=$(read_endpoint) || exit 1
  else
    # --rm stops the session by its name when the connection closes, so never under a name that another
    # run can use: a run that is refused the VM would stop it as it disconnects.
    RM_ARGS=(--rm)
  fi
fi

# --- one connection, shared by every later ssh and rsync ------------------------------------------
colab_master_args "$SOCKET" "$SESSION" "$COLAB_KEY" ${RM_ARGS[@]+"${RM_ARGS[@]}"}
WORK_DIR=$(mktemp -d) || exit 1
MASTER_LOG="$WORK_DIR/connection.log"
rm -f "$SOCKET"
if [ "$ATTACHED" = 1 ]; then
  # An idle session expires. Connecting to a name that is gone would create a new VM.
  ENDPOINT=$(read_endpoint) || exit 1
  [ -n "$ENDPOINT" ] || {
    echo "✗ Colab session $SESSION has ended. Run again to create a new one." >&2
    exit 1
  }
fi
# The log, not our stderr: the connection outlives this command, and a caller that reads our output
# through a pipe would wait for it. 9>&- for the same reason: it would keep the name locked.
timeout -k 10s 3m ssh "${COLAB_MASTER[@]}" "$COLAB_HOST" </dev/null >"$MASTER_LOG" 2>&1 9>&-
MASTER_STATUS=$?
if [ "$SHARED_NAME" = 1 ]; then
  NOW=$(read_endpoint) || exit 1
  if [ "$NOW" != "$ENDPOINT" ]; then
    # The session ended in between, or another VM took its name. A VM now listed under the name is this
    # run's only when this connection made it, and then cleanup stops it. Otherwise another run made it.
    # A VM this run made before connecting is still its own, and cleanup knows it by its endpoint.
    if [ "$ATTACHED" = 1 ] || [ -z "$ENDPOINT" ]; then
      VM_UP=0
      SHOULD_STOP=0
    fi
    [ -n "$NOW" ] || VM_UP=0 # nothing has the name any more: the VM ended
    echo "✗ Colab session $SESSION ended, or another VM took its name, while connecting. Run again to create a new one." >&2
    if ! made_replacement && [ -n "$NOW" ]; then
      echo "  Another run seems to have made the VM that now has this name. If none did, stop it with: $(stop_command "$SESSION")" >&2
    fi
    exit 1
  fi
fi
if [ "$MASTER_STATUS" -ne 0 ]; then
  echo "✗ could not connect to Colab session $SESSION (status $MASTER_STATUS):" >&2
  cat "$MASTER_LOG" >&2
  [ "$ATTACHED" = 0 ] || echo "  Another run may be using that session." >&2
  exit 1
fi

# Before anything is changed on the VM: `rsync --delete` would rewrite the tree under a running suite.
lock_vm
case $? in
  0) ;;
  "$COLAB_BUSY_STATUS")
    # In use: a stop, or a stop command printed here, would end the other run.
    VM_UP=0
    SHOULD_STOP=0
    echo "✗ another run is using Colab session $SESSION. Wait for it, or leave out --session/--keep to get a VM of your own." >&2
    exit 1
    ;;
  *)
    echo "✗ could not lock Colab session $SESSION for this run" >&2
    exit 1
    ;;
esac
VM_UP=1
# Only now: --stop must never take the VM from under another run.
[ "$STOP" = 0 ] || SHOULD_STOP=1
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
