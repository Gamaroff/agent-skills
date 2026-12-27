#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/run-with-untracked-visible.sh. Regenerate via `npm run bundle`.
# run-with-untracked-visible.sh <dir> -- <command> [args…]
#
# Stage every untracked file under <dir> for the command's duration, then return
# each one to untracked.
#
# Why stage: an index-reading check (the doc-links corpus test) reads an
# untracked QA artifact as a dead link, so a fast gate went red on the cycle's
# own gate and report (obs #184, task 320 cycle 5).
# Why `git add` and not `git add -N`: an intent-to-add blob is empty, and the
# link check reads headings with `git show :<path>`.
# Why reset afterwards: the QA loop's step 0 reads `git diff --stat HEAD` to see
# whether qa-fix changed anything, and a file left staged there makes its
# no-change HALT unreachable (develop-pipeline-step-5-6-qa-loop.md, step 0:
# "After step 0, never before it").
#
# An intent-to-add file (`git add -N`) is staged the same way, because its index
# blob is empty, and is put back as intent-to-add.
#
# Exit: the command's own status; 2 = usage, or <dir> could not be listed
# (missing, or outside the repository), and the command did not run; 3 = the
# command succeeded but its files could not be returned and are still staged
# (their names are printed).
set -u

[ $# -ge 3 ] && [ "$2" = "--" ] \
  || { echo "usage: run-with-untracked-visible.sh <dir> -- <command> [args…]" >&2; exit 2; }
DIR=$1
shift 2
[ -d "$DIR" ] || { echo "run-with-untracked-visible: not a directory: $DIR" >&2; exit 2; }

LIST=$(mktemp) || exit 2
ITA=$(mktemp) || { rm -f "$LIST"; exit 2; }
# The `-s` guards are load-bearing: `git reset -q --` with no paths resets the
# whole index, and would unstage work this script never staged.
restore() {
  rc=$?
  failed=""
  if [ -s "$LIST" ]; then
    xargs -0 git --literal-pathspecs reset -q -- < "$LIST" || failed=1
  fi
  if [ -s "$ITA" ]; then
    { xargs -0 git --literal-pathspecs reset -q -- < "$ITA" \
      && xargs -0 git --literal-pathspecs add -N -- < "$ITA"; } || failed=1
  fi
  if [ -n "$failed" ]; then
    echo "run-with-untracked-visible: could not return these files; they are still staged:" >&2
    cat "$LIST" "$ITA" | tr '\0' '\n' >&2
    [ "$rc" -ne 0 ] || rc=3
  fi
  rm -f "$LIST" "$ITA"
  exit "$rc"
}
trap restore EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

git ls-files --others --exclude-standard -z -- "$DIR" > "$LIST" \
  || { echo "run-with-untracked-visible: could not list untracked files under $DIR" >&2; exit 2; }
# Listed before the `add` below, which would turn them into ordinary staged files.
git -C "$DIR" diff --no-renames --diff-filter=A --name-only --relative -z \
  | while IFS= read -r -d '' f; do printf '%s\0' "$DIR/$f"; done > "$ITA"
[ "${PIPESTATUS[0]}" -eq 0 ] \
  || { : > "$ITA"; echo "run-with-untracked-visible: could not list intent-to-add files under $DIR" >&2; exit 2; }
if [ -s "$LIST" ]; then
  xargs -0 git --literal-pathspecs add -- < "$LIST" || exit 2
fi
if [ -s "$ITA" ]; then
  xargs -0 git --literal-pathspecs add -- < "$ITA" || exit 2
fi

"$@"
