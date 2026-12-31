#!/usr/bin/env bash
# dev-down.sh — stop the Colab workstation that dev-up.sh started, unless that would lose work.
#
# Usage:
#   bash .agents/skills/colab-workstation/scripts/dev-down.sh
#   bash .agents/skills/colab-workstation/scripts/dev-down.sh --force
#
# Options: -s, --session NAME   the Colab session (default from skills-config.yaml or <repo>)
#          --host ALIAS         the ssh host alias, for messages (default colab-<repo>)
#          --remote-dir PATH    remote clone directory to audit (default /content/<repo>)
#          --colab-config PATH  the colab CLI's session file, as given to dev-up.sh
#          -i, --identity KEY   an ed25519 or ecdsa SSH key (default ~/.ssh/id_ed25519, id_ecdsa)
#          --force              skip the check and stop the VM anyway
#          -h, --help
#
# Exit status: 0 the VM is stopped, or was not running; 3 unsaved work found, VM left running; 1 the
# check or the stop could not finish, VM left running (an error is never read as "clean"); 2 a usage
# error or invalid config.
set -uo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=skills/colab-workstation/scripts/resolve-colab-config.sh
source "$SCRIPT_DIR/resolve-colab-config.sh" || exit $?

SESSION="$COLAB_SESSION"
HOST_ALIAS="$COLAB_HOST_ALIAS"
REMOTE_DIR="$COLAB_WORKSTATION_DIR"
CONFIG=""
IDENTITY=""
FORCE=0

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: dev-down.sh [--session NAME] [--host ALIAS] [--remote-dir PATH] [--colab-config PATH] [--identity KEY] [--force]" >&2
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
    -s | --session)
      colab_valid_name "${2:-}" || usage_error "--session needs a plain name, got '${2:-}'"
      SESSION="$2"
      shift 2
      ;;
    --host)
      colab_valid_name "${2:-}" || usage_error "--host needs a plain alias, got '${2:-}'"
      HOST_ALIAS="$2"
      shift 2
      ;;
    --remote-dir)
      _rdir="${2:-}"
      while [[ "$_rdir" == */ && "$_rdir" != "/" ]]; do _rdir="${_rdir%/}"; done
      case "$_rdir" in
        /) usage_error "--remote-dir must not be '/'" ;;
        /*) ;;
        *) usage_error "--remote-dir must be an absolute path, got '${2:-}'" ;;
      esac
      case "/$_rdir/" in
        */../*) usage_error "--remote-dir must not contain '..' segments, got '${2:-}'" ;;
      esac
      colab_config_safe "$_rdir" || usage_error "--remote-dir holds unsafe characters: '${2:-}'"
      REMOTE_DIR="$_rdir"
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
    --force)
      FORCE=1
      shift
      ;;
    -h | --help)
      awk 'NR > 1 { if ($0 !~ /^#/) exit; print }' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *) usage_error "unknown argument '$1'" ;;
  esac
done

COLAB_WORKSTATION_DIR="$REMOTE_DIR"

for tool in colab ssh timeout; do
  command -v "$tool" >/dev/null 2>&1 || usage_error "'$tool' is not installed; dev-down.sh needs colab, ssh and timeout"
done
[ -z "$CONFIG" ] || COLAB_CLI+=(--config "$CONFIG")
SOCKET=$(colab_workstation_socket "$SESSION" "$CONFIG")
colab_ssh_args "$SOCKET"
STOP_CMD="$(printf '%q ' "${COLAB_CLI[@]}" stop -s "$SESSION")"
WORK_DIR=""
trap '[ -z "$WORK_DIR" ] || rm -rf "$WORK_DIR"' EXIT

close_master() {
  [ -e "$SOCKET" ] || return 0
  timeout -k 5s 15 ssh "${COLAB_SSH[@]}" -O exit "$COLAB_HOST" </dev/null >/dev/null 2>&1
  rm -f -- "$SOCKET"
}

master_alive() {
  [ -e "$SOCKET" ] && timeout -k 5s 10 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" true </dev/null >/dev/null 2>&1
}

# --- is there a VM at all? ----------------------------------------------------------------------
colab_session_state "$SESSION"
case "$COLAB_STATE" in
  running) ;;
  absent)
    close_master
    echo "▶ Colab session $SESSION is not running; nothing to stop"
    exit 0
    ;;
  *)
    echo "✗ could not ask Colab about session $SESSION (signed out, or no network); nothing was stopped" >&2
    echo "  Check with: $(printf '%q ' "${COLAB_CLI[@]}") status -s $SESSION" >&2
    exit 1
    ;;
esac

# --- the check --------------------------------------------------------------------------------
if [ "$FORCE" = 1 ]; then
  echo "▶ --force: the check for unsaved work was skipped"
else
  if ! master_alive; then
    close_master
    colab_resolve_key "$IDENTITY" || {
      echo "✗ cannot connect to check for unsaved work; the VM was left running. Stop it anyway with --force" >&2
      exit 1
    }
    WORK_DIR=$(mktemp -d) || exit 1
    colab_master_args "$SOCKET" "$SESSION" "$COLAB_KEY" "$WORK_DIR/proxy.log"
    timeout -k 10s 3m ssh "${COLAB_MASTER[@]}" "$COLAB_HOST" </dev/null >"$WORK_DIR/connection.log" 2>&1 || {
      echo "✗ could not connect to Colab session $SESSION to check for unsaved work; the VM was left running:" >&2
      cat "$WORK_DIR/connection.log" >&2
      echo "  Stop it anyway with: dev-down.sh --force" >&2
      exit 1
    }
  fi
  echo "▶ checking $SESSION:$COLAB_WORKSTATION_DIR for unsaved work"
  timeout -k 10s 120 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" \
    "bash -s -- $(printf '%q' "$COLAB_WORKSTATION_DIR")" \
    <"$SCRIPT_DIR/audit-unsaved.sh"
  AUDIT=$?
  case "$AUDIT" in
    0) echo "▶ nothing unsaved" ;;
    3)
      {
        echo "✗ the work above would be lost; Colab session $SESSION was NOT stopped."
        echo "  Commit and push it from the VM (ssh $HOST_ALIAS, cd $COLAB_WORKSTATION_DIR), or drop it, then run dev-down.sh again."
        echo "  To stop the VM and lose it: dev-down.sh --force"
      } >&2
      exit 3
      ;;
    *)
      {
        echo "✗ the check for unsaved work could not finish (status $AUDIT); Colab session $SESSION was left running."
        echo "  Stop it anyway, losing whatever is there: dev-down.sh --force"
      } >&2
      exit 1
      ;;
  esac
fi

# --- stop ---------------------------------------------------------------------------------------
OUT=$(timeout -k 10s 120 "${COLAB_CLI[@]}" stop -s "$SESSION" </dev/null 2>&1)
RC=$?
if [ "$RC" -ne 0 ] && [[ "$OUT" != *"Session '$SESSION' not found."* ]]; then
  echo "✗ could not stop Colab session $SESSION (status $RC)${OUT:+: $OUT}" >&2
  echo "  It may still use compute units. Stop it with: $STOP_CMD" >&2
  exit 1
fi
close_master
echo "▶ stopped Colab session $SESSION"
exit 0
