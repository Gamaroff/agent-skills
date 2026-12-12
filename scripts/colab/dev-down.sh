#!/usr/bin/env bash
# dev-down.sh — stop the Colab workstation that `npm run colab:up` started, unless that would lose work.
#
# Usage (via package.json):
#   npm run colab:down                       # check for unsaved work, then stop the VM
#   npm run colab:down -- --force            # stop it without checking
#
# Options: -s, --session NAME   the Colab session (default agent-skills)
#          --host ALIAS         the ssh host alias, for messages (default colab-dev)
#          --colab-config PATH  the colab CLI's session file, as given to colab:up
#          -i, --identity KEY   an ed25519 or ecdsa SSH key (default ~/.ssh/id_ed25519, id_ecdsa)
#          --force              skip the check and stop the VM anyway
#          -h, --help
#
# Stopping a Colab VM deletes /content. Before it stops one, this checks /content/agent-skills and its
# linked worktrees for modified, staged or untracked files, commits on no remote branch (detached HEADs
# included) and stashes (scripts/colab/audit-unsaved.sh). It does not check ignored files (.env,
# .claude/state/), files outside /content/agent-skills, or commits reachable only from a tag, and it
# cannot help when Colab itself reclaims an idle VM: push often.
#
# Exit status: 0 the VM is stopped, or was not running; 3 unsaved work found, VM left running; 1 the
# check or the stop could not finish, VM left running (an error is never read as "clean"); 2 a usage
# error.
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
# shellcheck source=scripts/colab/colab-lib.sh
source "$REPO_ROOT/scripts/colab/colab-lib.sh"

SESSION=agent-skills
HOST_ALIAS=colab-dev
CONFIG=""
IDENTITY=""
FORCE=0

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: colab:down [--session NAME] [--host ALIAS] [--colab-config PATH] [--identity KEY] [--force]" >&2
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

for tool in colab ssh timeout; do
  command -v "$tool" >/dev/null 2>&1 || usage_error "'$tool' is not installed; colab:down needs colab, ssh and timeout"
done
[ -z "$CONFIG" ] || COLAB_CLI+=(--config "$CONFIG")
SOCKET=$(colab_workstation_socket "$SESSION" "$CONFIG")
colab_ssh_args "$SOCKET"
STOP_CMD="$(printf '%q ' "${COLAB_CLI[@]}" stop -s "$SESSION")"
WORK_DIR=""
trap '[ -z "$WORK_DIR" ] || rm -rf "$WORK_DIR"' EXIT

# close_master — ends this session's connection and removes its one socket file. Never a glob: the
# /tmp/cm-colab-* sockets belong to running test:colab jobs.
close_master() {
  [ -e "$SOCKET" ] || return 0
  timeout -k 5s 15 ssh "${COLAB_SSH[@]}" -O exit "$COLAB_HOST" </dev/null >/dev/null 2>&1
  rm -f -- "$SOCKET"
}

# master_alive — a connection is open on the socket and answers. ProxyCommand=false: this can never
# start a VM.
master_alive() {
  [ -e "$SOCKET" ] && timeout -k 5s 10 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" true </dev/null >/dev/null 2>&1
}

# --- is there a VM at all? ----------------------------------------------------------------------
# Asked before any ssh: connecting to a session that has gone would create a new one.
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
      echo "  Stop it anyway with: npm run colab:down -- --force" >&2
      exit 1
    }
  fi
  echo "▶ checking $SESSION:$COLAB_WORKSTATION_DIR for unsaved work"
  timeout -k 10s 120 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s -- "$COLAB_WORKSTATION_DIR" \
    <"$REPO_ROOT/scripts/colab/audit-unsaved.sh"
  AUDIT=$?
  case "$AUDIT" in
    0) echo "▶ nothing unsaved" ;;
    3)
      {
        echo "✗ the work above would be lost; Colab session $SESSION was NOT stopped."
        echo "  Commit and push it from the VM (ssh $HOST_ALIAS, cd $COLAB_WORKSTATION_DIR), or drop it, then run colab:down again."
        echo "  To stop the VM and lose it: npm run colab:down -- --force"
      } >&2
      exit 3
      ;;
    *)
      {
        echo "✗ the check for unsaved work could not finish (status $AUDIT); Colab session $SESSION was left running."
        echo "  Stop it anyway, losing whatever is there: npm run colab:down -- --force"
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
