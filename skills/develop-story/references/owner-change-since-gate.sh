#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/owner-change-since-gate.sh. Regenerate via `npm run bundle`.
# owner-change-since-gate.sh <doc-dir> — did anything change since the owner-decision halt?
#
# Prints one line, and exits with it:
#   OWNER_CHANGE=changed         0   the resume may re-enter
#   OWNER_CHANGE=unchanged       1   refuse: the gate would halt again on the same tree
#   OWNER_CHANGE=could-not-look  2   refuse: a check that did not run is not a yes
# Caller: the resume contract's "Re-entry after an owner-decision or design-decision halt".
#
# The base is the commit that last wrote the newest gate, not the gate's `head:`: the halt commits
# that gate, the QA report and the document in one commit, after that head.
# The working tree is compared, so an uncommitted edit counts. Not seen: an untracked new file, and
# an owner's commit that also writes the gate, which becomes the base itself.
# The implementation report is left out: the resume itself writes it.
set -u

answer() {
  echo "OWNER_CHANGE=$1"
  exit "$2"
}
could_not_look() {
  echo "⚠️  owner-change-since-gate: $1" >&2
  answer could-not-look 2
}

[ "$#" -eq 1 ] || could_not_look "usage: owner-change-since-gate.sh <doc-dir>"
DIR=${1%/}
case "$DIR" in '' | *'{'*) could_not_look "the work item directory is not substituted" ;; esac
[ -d "$DIR" ] || could_not_look "no such directory: '$DIR'"

GATE=$(bash "$(dirname "$0")/qa-cycle.sh" "$DIR" --path gate) ||
  could_not_look "no single newest gate in '$DIR'"
TOP=$(git -C "$DIR" rev-parse --show-toplevel 2>/dev/null) ||
  could_not_look "'$DIR' is not in a git repository"
PREFIX=$(git -C "$DIR" rev-parse --show-prefix 2>/dev/null) ||
  could_not_look "'$DIR' is not in a git working tree"
BASE=$(git -C "$DIR" log -1 --format=%H -- "./${GATE##*/}" 2>/dev/null) ||
  could_not_look "git log failed"
[ -n "$BASE" ] || could_not_look "${GATE##*/} was never committed"

git -C "$TOP" diff --quiet "$BASE" -- . ":(exclude)${PREFIX}*.implementation.*" 2>/dev/null
case $? in
  0) answer unchanged 1 ;;
  1) answer changed 0 ;;
  *) could_not_look "git diff failed" ;;
esac
