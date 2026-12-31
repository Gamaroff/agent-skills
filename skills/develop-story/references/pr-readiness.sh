#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/pr-readiness.sh. Regenerate via `npm run bundle`.
# pr-readiness.sh — make a branch ready before the push that starts its CI (task.394).
#
# Every push to a branch with an open PR starts the project's CI. A branch that is behind its base, or
# holds a stale generated file, or fails its own tests, costs one of those runs to find out. This script
# finds out first, on the developer's side.
#
# Usage:
#   pr-readiness.sh --base <branch> [--remote <name>]
#
# The pipeline lock's `reviewed_head` names the commit the review cleared (openPr: late). When it is set,
# `merged` and `overlap` cover every merge into the branch since that commit, not only this run's: a run
# that merged the base and then failed, or a conflict resolved by hand, would otherwise read as "nothing
# to review again" on the next run.
#
# A commit made on the branch after that review is `unreviewed-commits`, unless every file it changes is
# under the lock's `task_or_story_directory` (the pipeline's records) or holds content the pipeline itself
# commits after the review, named in the lock's `reviewed_blobs` ({path: [blob]}): the loop notes there the
# doc fixes it carried, and this script what prepareCommand changed. Content, not path, so an edit of
# your own to one of those files is still seen.
#
# Order: refuse a dirty tree; refuse unreviewed commits; fetch the base and merge it (unless pipeline.refreshBase is false); run
# pipeline.prepareCommand (regenerate generated files); run pipeline.affectedTestCommand. The first step
# that fails ends the run. The caller commits its own work BEFORE calling: the script never commits
# anything but the base merge, and never pushes.
#
# One JSON line on stdout. The commands' own output goes to stderr. Exit 0 for `ready` only, 1 for every
# other reason, 2 for a usage error.
#
#   reason                 what it means
#   ready                  merge, prepare and tests are done; push
#   dirty-tree             a tracked file is staged or modified (`paths`); commit it, then run again
#   unreviewed-commits     `paths` were committed after the review cleared; review again
#   base-unreadable        the base could not be fetched
#   base-conflict          git refused the merge; it was aborted and the tree is as it was
#   prepare-failed         prepareCommand exited non-zero
#   prepare-changed-files  prepareCommand changed files (`paths`); commit them, then run again
#   tests-failed           affectedTestCommand exited non-zero
#   config-invalid         skills-config.yaml at HEAD could not be read
#
#   merged       true when this run merged the base, or a merge landed since the reviewed commit
#   overlap      files a merge changed that the branch had changed too: a review of them is out of date
#   prepare/test {"command", "exit"}, "not-configured" (no command named, which is never a pass), or
#                "not-run" (an earlier step ended the run)
#
# Configuration is read at the HEAD commit by the engine beside this script, as push-policy.sh reads it,
# so an uncommitted edit cannot change what is run. It is read again after a merge, which may move it.
# Untracked files do not make the tree dirty: a merge that would overwrite one is refused by git itself
# and reported as base-conflict.
#
# The engine beside it (spelled out so the bundler ships it): shared/resources/ci-tree-equivalence.js
set -u

HERE="$(CDPATH='' cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENGINE="$HERE/ci-tree-equivalence.js"

usage() {
  echo "pr-readiness: $1" >&2
  echo "usage: pr-readiness.sh --base <branch> [--remote <name>]" >&2
  exit 2
}

BASE="" REMOTE=origin
while [ $# -gt 0 ]; do
  case "$1" in
    --base)   [ -n "${2:-}" ] || usage "--base needs a value"; BASE="$2"; shift 2 ;;
    --remote) [ -n "${2:-}" ] || usage "--remote needs a value"; REMOTE="$2"; shift 2 ;;
    --json)   shift ;; # the output is always one JSON line
    *) usage "unknown argument '$1'" ;;
  esac
done
[ -n "$BASE" ] || usage "--base is required"
case "$BASE" in -*) usage "--base '$BASE' is not a branch name" ;; esac
case "$REMOTE" in -*) usage "--remote '$REMOTE' is not a remote name" ;; esac
command -v node >/dev/null 2>&1 || usage "node is not on PATH"
# A colon makes `refs/heads/$BASE` a refspec, and the fetch would write a local ref.
git check-ref-format "refs/heads/$BASE" >/dev/null 2>&1 || usage "--base '$BASE' is not a branch name"

MERGED=false MERGE_CHANGED="" OVERLAP="" PATHS="" DETAIL=""
PREPARE_CMD="" PREPARE_EXIT="" PREPARE_STATE=not-run
TEST_CMD="" TEST_EXIT="" TEST_STATE=not-run

# Every merge on the branch's own line since the reviewed commit, this run's included.
since_review() {
  local m changed fork mine
  for m in $(git rev-list --first-parent --merges "$REVIEWED..HEAD"); do
    changed=$(git -c core.quotePath=false diff --name-only "$m^1" "$m")
    fork=$(git merge-base "$m^1" "$m^2") || continue
    mine=$(git -c core.quotePath=false diff --name-only "$fork" "$m^1")
    MERGED=true
    MERGE_CHANGED=$(printf '%s\n%s\n' "$MERGE_CHANGED" "$changed" | grep . | sort -u)
    OVERLAP=$(printf '%s\n%s\n' "$OVERLAP" \
      "$(printf '%s\n' "$mine" | grep -xF -f <(printf '%s\n' "$changed"))" | grep . | sort -u)
  done
}

finish() { # reason
  [ -z "$REVIEWED" ] || since_review
  R_REASON="$1" R_BASE="$BASE" R_MERGED="$MERGED" R_MERGE_CHANGED="$MERGE_CHANGED" \
    R_OVERLAP="$OVERLAP" R_PATHS="$PATHS" R_DETAIL="$DETAIL" \
    R_PREPARE_STATE="$PREPARE_STATE" R_PREPARE_CMD="$PREPARE_CMD" R_PREPARE_EXIT="$PREPARE_EXIT" \
    R_TEST_STATE="$TEST_STATE" R_TEST_CMD="$TEST_CMD" R_TEST_EXIT="$TEST_EXIT" \
    command node -e '
      const e = process.env;
      const list = (v) => v.split("\n").filter(Boolean);
      const step = (s, command, exit) => (s === "ran" ? { command, exit: Number(exit) } : s);
      process.stdout.write(JSON.stringify({
        reason: e.R_REASON,
        base: e.R_BASE,
        merged: e.R_MERGED === "true",
        mergeChanged: list(e.R_MERGE_CHANGED),
        overlap: list(e.R_OVERLAP),
        prepare: step(e.R_PREPARE_STATE, e.R_PREPARE_CMD, e.R_PREPARE_EXIT),
        test: step(e.R_TEST_STATE, e.R_TEST_CMD, e.R_TEST_EXIT),
        paths: list(e.R_PATHS),
        detail: e.R_DETAIL,
      }) + "\n");'
  [ "$1" = ready ]
  exit
}

TOP=$(git rev-parse --show-toplevel 2>/dev/null) || usage "not inside a git work tree"
cd "$TOP" || usage "cannot enter $TOP"
REVIEWED="" RECORDS="" CLEARED=""
LOCK=.claude/state/develop-pipeline.lock
if [ -f "$LOCK" ]; then
  # reviewed_head, the work item's directory, then one "blob<TAB>path" row per reviewed_blobs entry.
  LOCKED=$(command node -e '
    const l = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const rows = Object.entries(l.reviewed_blobs || {})
      .flatMap(([p, shas]) => [].concat(shas).map((sha) => sha + "\t" + p));
    process.stdout.write([l.reviewed_head || "", l.task_or_story_directory || "", ...rows].join("\n") + "\n");' \
    "$LOCK" 2>/dev/null) || usage "the pipeline lock $LOCK could not be read"
  REVIEWED=$(printf '%s\n' "$LOCKED" | sed -n 1p)
  RECORDS=$(printf '%s\n' "$LOCKED" | sed -n 2p)
  CLEARED=$(printf '%s\n' "$LOCKED" | sed -n '3,$p')
fi

# Files the branch's own commits since the review changed, less the records and the named content.
unreviewed() {
  local c meta path sha prefix=""
  local spec=(. ':(exclude,top).claude/state')
  # Repo-relative, asked of git: empty at the repository root, where an exclusion would hide everything.
  [ -z "$RECORDS" ] || prefix=$(git -C "$RECORDS" rev-parse --show-prefix 2>/dev/null) || prefix=""
  [ -z "$prefix" ] || spec+=(":(exclude,top,literal)$prefix")
  for c in $(git rev-list --first-parent --no-merges "$REVIEWED..HEAD"); do
    # A commit that cannot be read is reported, never skipped as clean.
    { git -c core.quotePath=false diff-tree -r --no-renames --no-commit-id "$c" -- "${spec[@]}" \
        || printf 'x\tunreadable commit %s\n' "$c"; } |
      while IFS=$'\t' read -r meta path; do
        sha=$(printf '%s' "$meta" | awk '{print $4}')
        printf '%s\n' "$CLEARED" | grep -qxF -- "$sha"$'\t'"$path" || printf '%s\n' "$path"
      done
  done | sort -u
}

# Note what prepareCommand left, so the commit of it is not taken for unreviewed work.
remember() { # newline-separated paths
  printf '%s\n' "$1" | while IFS= read -r p; do
    p=${p#\"}
    p=${p%\"}   # git status quotes a path with a space
    [ -n "$p" ] || continue
    if [ -e "$p" ]; then printf '%s\t%s\n' "$(git hash-object -- "$p")" "$p"; else printf '%040d\t%s\n' 0 "$p"; fi
  done | command node -e '
    const fs = require("fs");
    const file = process.argv[1];
    const lock = JSON.parse(fs.readFileSync(file, "utf8"));
    const blobs = { ...lock.reviewed_blobs };
    for (const row of fs.readFileSync(0, "utf8").split("\n").filter(Boolean)) {
      const [sha, path] = row.split("\t");
      blobs[path] = [...new Set([].concat(blobs[path] || [], sha))];
    }
    fs.writeFileSync(file + ".readiness", JSON.stringify({ ...lock, reviewed_blobs: blobs }, null, 2) + "\n");
    fs.renameSync(file + ".readiness", file);' "$LOCK"
}

if [ -n "$REVIEWED" ]; then
  # A commit that is not behind HEAD says nothing about what was merged since the review.
  REVIEWED=$(git rev-parse --verify --quiet --end-of-options "$REVIEWED^{commit}") \
    && git merge-base --is-ancestor "$REVIEWED" HEAD \
    || usage "the lock's reviewed_head is not a commit in HEAD's history: review again, then clear it"
fi

# The pipeline's own state under .claude/ is never the project's work.
status() { git -c core.quotePath=false status --porcelain "$@" | grep -v '^...\.claude/' || true; }
everything() { status --untracked-files=all; }

DIRTY=$(status --untracked-files=no)
if [ -n "$DIRTY" ]; then
  PATHS=$(printf '%s\n' "$DIRTY" | cut -c4-)
  finish dirty-tree
fi

if [ -n "$REVIEWED" ]; then
  PATHS=$(unreviewed)
  [ -z "$PATHS" ] || finish unreviewed-commits
fi

CONFIG=""
read_config() {
  local err rc=0
  err=$(mktemp) || { DETAIL="mktemp failed"; finish config-invalid; }
  CONFIG=$(command node "$ENGINE" --push-policy 2>"$err") || rc=$?
  DETAIL=$(head -1 "$err")
  rm -f "$err"
  [ "$rc" -eq 0 ] || { [ -n "$DETAIL" ] || DETAIL="the engine exited $rc"; finish config-invalid; }
  DETAIL=""
}
config() {
  printf '%s' "$CONFIG" | command node -e '
    const v = JSON.parse(require("fs").readFileSync(0, "utf8"))[process.argv[1]];
    process.stdout.write(v === null || v === undefined ? "" : String(v));' "$1"
}

read_config
if [ "$(config refreshBase)" != false ]; then
  if ! FETCH_OUT=$(GIT_TERMINAL_PROMPT=0 git fetch --quiet --no-tags "$REMOTE" "refs/heads/$BASE" 2>&1); then
    DETAIL=$(printf '%s' "$FETCH_OUT" | tail -1)
    finish base-unreadable
  fi
  BASE_SHA=$(git rev-parse --verify --quiet "FETCH_HEAD^{commit}") \
    || { DETAIL="the fetch of $BASE left no commit"; finish base-unreadable; }
  if ! git merge-base --is-ancestor "$BASE_SHA" HEAD; then
    PRE=$(git rev-parse HEAD)
    FORK=$(git merge-base "$PRE" "$BASE_SHA") \
      || { DETAIL="no merge base with $REMOTE/$BASE (a shallow clone, or unrelated history)"; finish base-unreadable; }
    if ! MERGE_OUT=$(git merge --no-edit -m "Merge $BASE into $(git rev-parse --abbrev-ref HEAD)" "$BASE_SHA" 2>&1); then
      PATHS=$(git -c core.quotePath=false diff --name-only --diff-filter=U)
      DETAIL=$(printf '%s' "$MERGE_OUT" | tail -3 | tr '\n' ' ')
      if git rev-parse --verify --quiet MERGE_HEAD >/dev/null; then git merge --abort; fi
      finish base-conflict
    fi
    MERGED=true
    MERGE_CHANGED=$(git -c core.quotePath=false diff --name-only "$PRE" HEAD)
    OVERLAP=$(git -c core.quotePath=false diff --name-only "$FORK" "$PRE" \
      | grep -xF -f <(printf '%s\n' "$MERGE_CHANGED") || true)
    read_config
  fi
fi

PREPARE_CMD=$(config prepareCommand)
TEST_CMD=$(config affectedTestCommand)
[ -n "$PREPARE_CMD" ] || PREPARE_STATE=not-configured
[ -n "$TEST_CMD" ] || TEST_STATE=not-configured

if [ -n "$PREPARE_CMD" ]; then
  BEFORE=$(everything)
  PREPARE_EXIT=0
  bash -c "$PREPARE_CMD" </dev/null >&2 || PREPARE_EXIT=$?
  PREPARE_STATE=ran
  [ "$PREPARE_EXIT" -eq 0 ] || finish prepare-failed
  AFTER=$(everything)
  if [ "$AFTER" != "$BEFORE" ]; then
    PATHS=$(printf '%s\n' "$AFTER" | grep -vxF -f <(printf '%s\n' "$BEFORE") | cut -c4- || true)
    # A lock that cannot be written only costs a review: the commit then reads as unreviewed.
    [ -z "$REVIEWED" ] || remember "$PATHS" || echo "pr-readiness: reviewed_blobs was not written" >&2
    finish prepare-changed-files
  fi
fi

if [ -n "$TEST_CMD" ]; then
  TEST_EXIT=0
  bash -c "$TEST_CMD" </dev/null >&2 || TEST_EXIT=$?
  TEST_STATE=ran
  [ "$TEST_EXIT" -eq 0 ] || finish tests-failed
fi

finish ready
