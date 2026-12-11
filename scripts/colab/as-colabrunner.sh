#!/usr/bin/env bash
# as-colabrunner.sh — run root npm scripts ON the Colab workstation, as the unprivileged user the CI
# permission tests need, in a copy of this checkout.
#
# Usage (on the VM, from /content/agent-skills or a worktree of it, as root):
#   bash scripts/colab/as-colabrunner.sh                 # ci:fast
#   bash scripts/colab/as-colabrunner.sh test eval:all   # any root scripts, in order
#
# Options: --timeout-min N   limit for the scripts (default 30; 75 when one is `ci`)
#          -h, --help
#
# Why a copy: the workstation is used as root, and root owns the checkout. Run there as colabrunner,
# git refuses the repository ("detected dubious ownership") and the suites cannot write. So the
# checkout as git sees it, uncommitted edits included and ignored files left out (as CI does), is synced
# to /content/agent-skills-check, given to colabrunner, and the scripts run there with the command and
# the VM lock of `npm run test:colab` (scripts/colab/colab-lib.sh). The lock also keeps this from
# overlapping a test:colab run on the same VM. The checkout itself is never chowned.
#
# `npm run test:colab` is no substitute here: it tests the laptop's tree, not the VM's.
#
# Exit status: the scripts' own (0 green, the failing script's code on red, 124 on the timeout); 2 a
# usage error, not root, or no colabrunner (run colab:up first); 75 another run holds the VM; 1 the copy
# failed.
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
# shellcheck source=scripts/colab/colab-lib.sh
source "$REPO_ROOT/scripts/colab/colab-lib.sh"
# shellcheck source=scripts/lib/sync-worktree.sh
source "$REPO_ROOT/scripts/lib/sync-worktree.sh"

# Both set beforehand by tests only.
CHECK_DIR="${COLAB_CHECK_DIR:-/content/agent-skills-check}"
LOCK="${COLAB_CHECK_LOCK:-$COLAB_VM_LOCK}"

SCRIPTS=()
TIMEOUT_MIN=""

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: as-colabrunner.sh [--timeout-min N] [SCRIPT...]" >&2
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --timeout-min)
      [ -n "${2:-}" ] || usage_error "--timeout-min needs a number of minutes"
      TIMEOUT_MIN="$2"
      shift 2
      ;;
    -h | --help)
      awk 'NR > 1 { if ($0 !~ /^#/) exit; print }' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    -*) usage_error "unknown argument '$1'" ;;
    *)
      # Spliced into the suite script, as with test:colab --run: only a plain script name passes.
      [[ "$1" =~ ^[A-Za-z0-9:._-]+$ ]] || usage_error "'$1' is not an npm script name"
      SCRIPTS+=("$1")
      shift
      ;;
  esac
done
[ "${#SCRIPTS[@]}" -gt 0 ] || SCRIPTS=("ci:fast")
if [ -z "$TIMEOUT_MIN" ]; then
  TIMEOUT_MIN=30
  for s in "${SCRIPTS[@]}"; do
    [ "$s" = ci ] && TIMEOUT_MIN=75
  done
fi
MINUTES=$(base10 "$TIMEOUT_MIN") && [ "$MINUTES" -gt 0 ] \
  || usage_error "timeout '$TIMEOUT_MIN' must be a positive whole number of minutes (1 to 9999)"

[ "$(id -u)" = 0 ] || usage_error "run as root on the Colab workstation (ssh colab-dev), not as $(id -un 2>/dev/null)"
id -u "$COLAB_RUNNER" >/dev/null 2>&1 || usage_error "no user $COLAB_RUNNER on this VM; run npm run colab:up from the laptop first"
for tool in git rsync flock runuser timeout pgrep; do
  command -v "$tool" >/dev/null 2>&1 || usage_error "'$tool' is not installed; run npm run colab:up from the laptop first"
done
SRC=$(git rev-parse --show-toplevel 2>/dev/null) || usage_error "run this from inside the checkout (cd $COLAB_WORKSTATION_DIR)"
case "$CHECK_DIR" in
  "$SRC" | "$SRC"/*) usage_error "the copy $CHECK_DIR must not be inside the checkout $SRC" ;;
esac

# The VM's lock, the one test:colab takes, held by descriptor 9 until this script and its suite end. A
# suite still running from a run that lost its connection holds the VM too.
mkdir -p "${LOCK%/*}" && exec 9>"$LOCK" || {
  echo "✗ could not open the VM lock $LOCK" >&2
  exit 1
}
if ! flock -n 9 || pgrep -u "$COLAB_RUNNER" -f scripts/remote-test/container.sh >/dev/null 2>&1; then
  echo "✗ another run (test:colab or as-colabrunner.sh) is using this VM; wait for it" >&2
  exit "$COLAB_BUSY_STATUS"
fi

echo "▶ copying $SRC to $CHECK_DIR"
sync_worktree_to_remote "$SRC" "$CHECK_DIR" || exit 1

echo "▶ running as $COLAB_RUNNER in $CHECK_DIR: ${SCRIPTS[*]}  (timeout ${MINUTES}m)"
bash -s < <(colab_suite_script "$CHECK_DIR" "$MINUTES" "${SCRIPTS[@]}")
STATUS=$?
exit "$STATUS"
