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
# blob is empty, and is put back as intent-to-add. One the command deleted stays unstaged.
#
# A killed run (SIGKILL) cannot restore anything. So the names are recorded in the
# git directory BEFORE they are staged, and the next run names what a dead run may
# have left: each recorded file that is still staged as new, with the command that
# returns it. It unstages none of them, because `git add` of an already-staged file
# changes nothing in the index: the dead run's staging and the owner's read the same.
#
# Exit: the command's own status; 2 = usage, or <dir> could not be listed
# (missing, or outside the repository), and the command did not run; 3 = the
# command succeeded but its files could not be returned and are still staged
# (their names are printed; the next run names each one again, with the command that returns it).
set -u

[ $# -ge 3 ] && [ "$2" = "--" ] \
  || { echo "usage: run-with-untracked-visible.sh <dir> -- <command> [args…]" >&2; exit 2; }
DIR=$1
shift 2
[ -d "$DIR" ] || { echo "run-with-untracked-visible: not a directory: $DIR" >&2; exit 2; }
TOP=$(git rev-parse --show-toplevel) \
  || { echo "run-with-untracked-visible: not inside a git work tree" >&2; exit 2; }
GITDIR=$(git rev-parse --absolute-git-dir) \
  || { echo "run-with-untracked-visible: cannot find the git directory" >&2; exit 2; }
# One record per running wrapper, named <process id>.<random>, so a run given a dead run's id
# does not overwrite its record. Paths in it are relative to $TOP,
# NUL-delimited: `new` = untracked before the run, `ita` = intent-to-add before the run.
RECORDS=$GITDIR/run-with-untracked-visible

# Return a record's files to what they were, then drop the record. The `-s` guards are
# load-bearing: `git reset -q --` with no paths resets the whole index, and would unstage
# work this script never staged.
# One `add -N` takes every intent-to-add name, so a name it cannot mark fails them all: a file
# deleted since is left unstaged, and `-f` marks an ignored file that was marked before.
unstage() {
  local ok=1 p
  if [ -s "$1/new" ]; then
    xargs -0 git -C "$TOP" --literal-pathspecs reset -q -- < "$1/new" || ok=0
  fi
  if [ -s "$1/ita" ]; then
    : > "$1/mark"
    while IFS= read -r -d '' p; do
      if [ -f "$TOP/$p" ] || [ -L "$TOP/$p" ]; then printf '%s\0' "$p" >> "$1/mark"; fi
    done < "$1/ita"
    { xargs -0 git -C "$TOP" --literal-pathspecs reset -q -- < "$1/ita" \
      && { [ ! -s "$1/mark" ] \
        || xargs -0 git -C "$TOP" --literal-pathspecs add -f -N -- < "$1/mark"; }; } || ok=0
  fi
  [ "$ok" -eq 1 ] || return 1
  rm -f "$1/new" "$1/ita" "$1/mark"
  rmdir "$1" 2>/dev/null
  return 0
}

# A path as one word of a command the owner pastes. zsh reads a leading `=` as "the path of this
# command" (`=ls` becomes /usr/bin/ls), and bash's %q leaves it bare.
quote_path() {
  local q
  q=$(printf '%q' "$1")
  case $q in =*) q="\\$q" ;; esac
  printf '%s' "$q"
}

# A record whose process is gone was left by a killed run. Name each file still staged as new,
# with the command that returns it, and change nothing: the owner may have staged it since. The
# record stays, so the notice repeats, until none of its files is staged as new.
report_killed() {
  local rec pid kind p q left git_cmd
  git_cmd="git -C $(printf '%q' "$TOP") --literal-pathspecs"
  for rec in "$RECORDS"/*; do
    [ -d "$rec" ] || continue
    pid=${rec##*/}
    pid=${pid%%.*}
    [ "$pid" != "$$" ] && kill -0 "$pid" 2>/dev/null && continue
    left=0
    for kind in new ita; do
      [ -f "$rec/$kind" ] || continue
      while IFS= read -r -d '' p; do
        git -C "$TOP" --literal-pathspecs diff --cached --quiet --no-renames --diff-filter=A -- "$p" \
          && continue
        left=1
        q=$(quote_path "$p")
        echo "run-with-untracked-visible: a killed run may have left this staged. It is kept; if you did not stage it, run:" >&2
        if [ "$kind" = ita ] && { [ -f "$TOP/$p" ] || [ -L "$TOP/$p" ]; }; then
          printf '  %s reset -q -- %s && %s add -f -N -- %s\n' "$git_cmd" "$q" "$git_cmd" "$q" >&2
        else
          printf '  %s reset -q -- %s\n' "$git_cmd" "$q" >&2
        fi
      done < "$rec/$kind"
    done
    [ "$left" -eq 1 ] && continue
    rm -f "$rec/new" "$rec/ita" "$rec/mark"
    rmdir "$rec" 2>/dev/null
  done
}
report_killed

REC=$RECORDS/$$.$RANDOM$RANDOM
mkdir -p "$REC" \
  || { echo "run-with-untracked-visible: cannot write $REC" >&2; exit 2; }
restore() {
  rc=$?
  if ! unstage "$REC"; then
    echo "run-with-untracked-visible: could not return these files; they are still staged:" >&2
    cat "$REC/new" "$REC/ita" | tr '\0' '\n' >&2
    [ "$rc" -ne 0 ] || rc=3
  fi
  rmdir "$RECORDS" 2>/dev/null
  exit "$rc"
}
trap restore EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

git --literal-pathspecs ls-files --others --exclude-standard --full-name -z -- "$DIR" > "$REC/new" \
  || { : > "$REC/new"; echo "run-with-untracked-visible: could not list untracked files under $DIR" >&2; exit 2; }
# Listed before the `add` below, which would turn them into ordinary staged files.
git -C "$DIR" -c diff.relative=false diff --no-renames --diff-filter=A --name-only -z -- . > "$REC/ita" \
  || { : > "$REC/ita"; echo "run-with-untracked-visible: could not list intent-to-add files under $DIR" >&2; exit 2; }
if [ -s "$REC/new" ]; then
  xargs -0 git -C "$TOP" --literal-pathspecs add -- < "$REC/new" || exit 2
fi
if [ -s "$REC/ita" ]; then
  xargs -0 git -C "$TOP" --literal-pathspecs add -- < "$REC/ita" || exit 2
fi

"$@"
