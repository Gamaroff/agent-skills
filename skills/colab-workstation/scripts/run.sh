#!/usr/bin/env bash
# run.sh — run root npm scripts on a Google Colab VM instead of this machine.
#
# Usage:
#   bash .agents/skills/colab-workstation/scripts/run.sh
#   bash .agents/skills/colab-workstation/scripts/run.sh --run test
#   bash .agents/skills/colab-workstation/scripts/run.sh --keep
#   bash .agents/skills/colab-workstation/scripts/run.sh --session NAME
#   TEST_LOCAL=1 bash .agents/skills/colab-workstation/scripts/run.sh
#
# Options: --run SCRIPT         a root npm script (default from skills-config.yaml or ci:fast); repeats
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
# Exit status is the run's own: 0 green, the failing script's code on red, 124 on the timeout, 2 on a
# usage error (or a missing tool or SSH key), 1 when Colab cannot be used (never a silent fall back to
# local), 130 on Ctrl-C.
set -uo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=skills/colab-workstation/scripts/resolve-colab-config.sh
source "$SCRIPT_DIR/resolve-colab-config.sh" || exit $?
# shellcheck source=skills/colab-workstation/scripts/sync-worktree.sh
source "$SCRIPT_DIR/sync-worktree.sh"

REPO_ROOT="$COLAB_REPO_ROOT"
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
  echo "  usage: run.sh [--run SCRIPT]... [--session NAME] [--keep | --stop] [--timeout-min N] [--colab-config PATH] [--identity KEY] [--gpu TYPE] [--high-mem]" >&2
  exit 2
}

absolute_path() {
  case "$1" in
    /*) printf '%s\n' "$1" ;;
    *) printf '%s/%s\n' "${INIT_CWD:-$PWD}" "$1" ;;
  esac
}

while [ $# -gt 0 ]; do
  case "$1" in
    --run)
      [[ "${2:-}" =~ ^[A-Za-z0-9:._-]+$ && "$2" != -* ]] || usage_error "--run needs an npm script name, got '${2:-}'"
      SCRIPTS+=("$2")
      shift 2
      ;;
    -s | --session)
      colab_valid_name "${2:-}" || usage_error "--session needs a plain name, got '${2:-}'"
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
      awk 'NR > 1 { if ($0 !~ /^#/) exit; print }' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *)
      usage_error "unknown argument '$1'"
      ;;
  esac
done

[ "$KEEP" = 0 ] || [ "$STOP" = 0 ] || usage_error "--keep and --stop cannot be combined"
[ "${#SCRIPTS[@]}" -gt 0 ] || SCRIPTS=("$COLAB_DEFAULT_RUN_SCRIPT")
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
    echo "✗ '$tool' is not installed; run.sh needs colab, ssh, rsync, timeout and node. Set TEST_LOCAL=1 to run on this machine." >&2
    exit 2
  }
done
[ -z "$CONFIG" ] || COLAB_CLI+=(--config "$CONFIG")
STORE="${CONFIG:-$COLAB_DEFAULT_STORE}"
colab_auth_ok || {
  echo "✗ the colab CLI is not signed in, or Google could not be reached. Run 'colab whoami' in a terminal to sign in." >&2
  echo "  Not running locally. Set TEST_LOCAL=1 to run on this machine." >&2
  exit 1
}

# --- names ------------------------------------------------------------------------------------
RUN_KEY=$(worktree_run_key "$REPO_ROOT")
RUN_DIR="/content/${COLAB_PROJECT_SLUG}-test-$RUN_KEY"
SHARED_NAME=1
if [ -z "$SESSION" ]; then
  SESSION="colab-${COLAB_PROJECT_SLUG:0:12}-$RUN_KEY"
  [ "$KEEP" = 1 ] || { SESSION="$SESSION-$$"; SHARED_NAME=0; }
fi
SOCKET="/tmp/cm-colab-$$-$(printf '%s' "$SESSION" | sha256sum | cut -c1-8)"

# --- which VMs are this run's -------------------------------------------------------------------
VMS=()
SHOULD_STOP=0
MAKING_LOG=""
REPLACED=0
UNNAMED=0
UNLISTED=0
SESSIONS=""
ENDPOINT=""

read_sessions() {
  SESSIONS=$(colab_sessions) || {
    echo "✗ could not list the Colab sessions" >&2
    return 1
  }
}

named_endpoint() {
  colab_stored_endpoint "$STORE" "$SESSION" || {
    echo "✗ could not read the Colab CLI's sessions in $STORE" >&2
    return 1
  }
}

cli_made_vm() { grep -qs "Session READY" "$MAKING_LOG"; }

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

note_replacement() {
  [ "$REPLACED" = 0 ] && grep -qs "Creating runtime" "$PROXY_LOG" || return 0
  MAKING_LOG="$PROXY_LOG"
  SHOULD_STOP=1
  REPLACED=1
}

# --- cleanup: one trap, installed before a VM can exist ------------------------------------------
SUITE_STARTED=0
SIGNALLED=0
STATUS=0
CHILD=""
WORK_DIR=""
MASTER_LOG=""
PROXY_LOG=""

remote_kill_suite() {
  timeout -k 10s 30 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" \
    "pkill -TERM -u $COLAB_RUNNER -f $COLAB_SUITE_TAG" </dev/null >/dev/null 2>&1
}

stop_command() { printf '%q ' "${COLAB_CLI[@]}" stop -s "$1"; }

say_unlisted() {
  echo "▶ Colab does not list the VM of session $SESSION. If it has not ended, stop it with: $(stop_command "$1")" >&2
}

stop_vm() {
  local out rc missing try
  for try in 1 2 3; do
    [ "$try" = 1 ] || sleep 1
    out=$(timeout -k 10s 120 "${COLAB_CLI[@]}" stop -s "$1" </dev/null 2>&1)
    rc=$?
    missing=0
    [ "$rc" -eq 0 ] || [[ "$out" != *"Session '$1' not found."* ]] || missing=1
    [ "$missing" = 1 ] && [ "$1" != "$SESSION" ] || break
  done
  if [ "$rc" -eq 0 ]; then
    echo "▶ stopped Colab session $SESSION" >&2
  elif [ "$missing" = 1 ]; then
    [ "$1" = "$SESSION" ] || say_unlisted "$1"
  else
    {
      echo "⚠ could not stop Colab session $SESSION (status $rc)${out:+: $out}"
      echo "  It may still use compute units. Stop it with: $(stop_command "$1")"
    } >&2
  fi
}

warn_unnamed() {
  local try
  {
    echo "⚠ the session was not created cleanly. A session listed below as [?] or [$SESSION] may be"
    echo "  one that this run asked for. If it is, stop it by its endpoint: $(stop_command ENDPOINT)"
    for try in 1 2 3; do
      [ "$try" = 1 ] || sleep 1
      timeout -k 10s 60 "${COLAB_CLI[@]}" sessions </dev/null && break
    done
    echo "  Look again later with: $(printf '%q ' "${COLAB_CLI[@]}" sessions)"
  } >&2
}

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
  note_replacement
  [ -z "$MAKING_LOG" ] || claim_vm
  for vm in ${VMS[@]+"${VMS[@]}"}; do
    if [ "$SHOULD_STOP" = 1 ]; then
      stop_vm "$vm"
    elif [ "$UNLISTED" = 1 ]; then
      say_unlisted "$vm"
    else
      echo "▶ Colab session $SESSION is still running and uses compute units. Stop it with: $(stop_command "$vm")" >&2
    fi
  done
  [ "$UNNAMED" = 0 ] || warn_unnamed
  if [ -e "$SOCKET" ]; then
    timeout -k 10s 30 ssh "${COLAB_SSH[@]}" -O exit "$COLAB_HOST" </dev/null >/dev/null 2>&1
    rm -f "$SOCKET"
  fi
  exec 8>&-
  [ -z "$WORK_DIR" ] || rm -rf "$WORK_DIR"
  [ -z "$SYNC_EXCLUDES" ] || rm -f "$SYNC_EXCLUDES"
}
trap cleanup EXIT
on_signal() {
  SIGNALLED=1
  cleanup
  exit "$1"
}
trap 'on_signal 130' INT TERM
trap 'on_signal 129' HUP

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

lock_session_name() {
  local dir="$COLAB_LOCAL_CACHE_DIR"
  command -v flock >/dev/null 2>&1 || return 0
  mkdir -p "$dir" || return 1
  exec 9>"$dir/$(printf '%s\n%s' "$(colab_store_path "$STORE")" "$SESSION" | sha256sum | cut -c1-16).lock" || return 1
  flock -n 9 && return 0
  echo "▶ waiting for another run that is starting Colab session $SESSION"
  bounded 20m flock 9
}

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
  [ "$rc" -ne 0 ] || rc=1
  return "$rc"
}

# --- session ----------------------------------------------------------------------------------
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
  [ "$UNNAMED" = 0 ] || {
    echo "✗ could not find the new Colab session $SESSION" >&2
    exit 1
  }
  ENDPOINT="${VMS[0]}"
  [ "$SHARED_NAME" = 1 ] || RM_ARGS=(--rm)
fi

# --- one connection, shared by every later ssh and rsync ------------------------------------------
MASTER_LOG="$WORK_DIR/connection.log"
PROXY_LOG="$WORK_DIR/proxy.log"
colab_master_args "$SOCKET" "$SESSION" "$COLAB_KEY" "$PROXY_LOG" ${RM_ARGS[@]+"${RM_ARGS[@]}"}
rm -f "$SOCKET"
if [ "$ATTACHED" = 1 ]; then
  read_sessions || exit 1
  ENDPOINT=$(named_endpoint) || exit 1
  [ -n "$ENDPOINT" ] || {
    echo "✗ Colab session $SESSION has ended. Run again to create a new one." >&2
    exit 1
  }
fi
timeout -k 10s 3m ssh "${COLAB_MASTER[@]}" "$COLAB_HOST" </dev/null >"$MASTER_LOG" 2>&1 9>&-
MASTER_STATUS=$?
note_replacement
[ -z "$MAKING_LOG" ] || claim_vm
if [ "$SHARED_NAME" = 1 ]; then
  read_sessions || exit 1
  NOW=$(named_endpoint) || exit 1
  if [ "$NOW" != "$ENDPOINT" ]; then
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
  grep -s '^\[colab\]' "$PROXY_LOG" | tail -n 5 >&2
  [ "$ATTACHED" = 0 ] || echo "  Another run may be using that session." >&2
  exit 1
fi

lock_vm
case $? in
  0) ;;
  "$COLAB_BUSY_STATUS")
    VMS=()
    echo "✗ another run is using Colab session $SESSION. Wait for it, or leave out --session/--keep to get a VM of your own." >&2
    exit 1
    ;;
  *)
    echo "✗ could not lock Colab session $SESSION for this run" >&2
    exit 1
    ;;
esac
if [ "$ATTACHED" = 1 ]; then
  VMS=("$ENDPOINT")
  SHOULD_STOP="$STOP"
fi
exec 9>&-

# --- toolchain, then the tree --------------------------------------------------------------------
bounded 15m ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s -- --slug "$COLAB_PROJECT_SLUG" <"$SCRIPT_DIR/bootstrap.sh" || {
  echo "✗ could not set up the toolchain on Colab session $SESSION" >&2
  exit 1
}
echo "▶ sending the tree to $SESSION:$RUN_DIR"
sync_worktree_to_remote "$REPO_ROOT" "$COLAB_HOST:$RUN_DIR" "$COLAB_RSYNC_RSH" bounded 15m || exit 1

# --- run --------------------------------------------------------------------------------------
echo "▶ running on $SESSION: ${SCRIPTS[*]}  (timeout ${MINUTES}m)"
SUITE_STARTED=1
bounded "$((MINUTES + 2))m" ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s < <(colab_suite_script "$RUN_DIR" "$MINUTES" "${SCRIPTS[@]}")
STATUS=$?
exit "$STATUS"
