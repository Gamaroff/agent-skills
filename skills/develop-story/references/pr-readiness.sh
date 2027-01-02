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
#   pr-readiness.sh --record-carry
#
# Under `openPr: late` (the pipeline lock's `open_pr`) the review ran before any push, so this script also
# refuses a branch that holds anything no review saw. Nothing about that is stored and later cleared: the
# reviewed commit is read from the review's own record each time.
#
#   story/task  the `head:` of the newest gate in the lock's `task_or_story_directory`, which must read
#               PASS, CONCERNS or WAIVED
#   develop-bug which writes no gate: the `**Verified head**:` of the last decided QA Verification in the
#               bug report, whose decision must be Closed
#
# The branch must equal that commit merged with the base it holds (`git merge-tree --write-tree`, git 2.38
# or newer once the base has moved). One tree comparison covers later commits, merges of other branches,
# content added inside a merge commit and renames. A difference is `unreviewed-commits`, unless it is one
# of the work item's records or holds content the pipeline itself commits after the review, named in the
# lock's `reviewed_blobs` ({path: [blob]}): the doc fixes the review loop carried (`--record-carry`) and
# what prepareCommand changed. Content, not path, so an edit of your own to one of those files is still
# seen; `reviewed_blobs_at` ties the rows to one review, and a newer review makes them void. A file the two
# sides conflict in counts too, unless it is a record.
#
# A record is a file under the work item's directory that its name marks as one: a document, data or image
# extension, or a `.qa.{N}.` segment (QA writes probe scripts beside its report). Any other file there,
# such as a script, counts as it would anywhere else (task.395).
#
# `--record-carry` notes the staged fixes the loop carried. It records once per reviewed commit, so a
# re-run after a HALT does not take whatever is staged then for reviewed work.
#
# Order: refuse a dirty tree; fetch the base and merge it (unless pipeline.refreshBase is false); compare
# with the reviewed commit; refuse untracked files when a command is to run; run pipeline.prepareCommand
# (regenerate generated files); run pipeline.affectedTestCommand; refuse if a command moved HEAD or left a
# tracked file modified. The first step that fails ends the run. The caller commits its own work BEFORE
# calling: the script never commits anything but the base merge, moves no file, and never pushes.
#
# One JSON line on stdout. The commands' own output goes to stderr. Exit 0 for `ready`, `recorded` and
# `already` only, 1 for every other reason, 2 for a usage error.
#
#   reason                 what it means
#   ready                  merge, prepare and tests are done; push
#   dirty-tree             a tracked file is staged or modified (`paths`); commit it, then run again. With no
#                          `paths`, git itself failed (`detail`)
#   unreviewed-commits     `paths` differ from what the review cleared; review again
#   no-passing-review      `openPr: late` and no passing review names a commit (`detail`)
#   base-unreadable        the base could not be fetched
#   base-conflict          git refused the merge; it was aborted and the tree is as it was
#   untracked-files        a command is configured and `paths` are in no commit; no command was run
#   prepare-failed         prepareCommand exited non-zero
#   prepare-changed-files  prepareCommand changed files (`paths`); commit them, then run again
#   tests-failed           affectedTestCommand exited non-zero
#   command-changed-branch a command committed, or left a tracked file modified (`paths`)
#   config-invalid         skills-config.yaml at HEAD could not be read
#   recorded, already      --record-carry: the staged fixes are noted, or were noted before
#   no-late-lock           --record-carry: no lock of an `openPr: late` run
#
#   merged       true when this run merged the base, or the base moved into the branch since the review
#   overlap      files the base changed that the branch had changed too: a review of them is out of date
#   prepare/test {"command", "exit"}, "not-configured" (no command named, which is never a pass), or
#                "not-run" (an earlier step ended the run)
#
# Configuration is read at the HEAD commit by the engine beside this script, as push-policy.sh reads it,
# so an uncommitted edit cannot change what is run. It is read again after a merge, which may move it.
# An untracked file does not make the tree dirty: a merge that would overwrite one is refused by git itself
# and reported as base-conflict. It does stop the run when a command is configured, because a command that
# reads it can pass here and fail in CI, whose checkout has no such file. Ignored files, `.claude/` and this
# work item's records are left out; with no command configured nothing reads one, so nothing is asked.
#
# The files beside it (spelled out so the bundler ships them): shared/resources/ci-tree-equivalence.js,
# shared/resources/qa-cycle.sh
set -u

HERE="$(CDPATH='' cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENGINE="$HERE/ci-tree-equivalence.js"

usage() {
  echo "pr-readiness: $1" >&2
  echo "usage: pr-readiness.sh --base <branch> [--remote <name>] | --record-carry" >&2
  exit 2
}

BASE="" REMOTE=origin CARRY=""
while [ $# -gt 0 ]; do
  case "$1" in
    --base)   [ -n "${2:-}" ] || usage "--base needs a value"; BASE="$2"; shift 2 ;;
    --remote) [ -n "${2:-}" ] || usage "--remote needs a value"; REMOTE="$2"; shift 2 ;;
    --record-carry) CARRY=1; shift ;;
    --json)   shift ;; # the output is always one JSON line
    *) usage "unknown argument '$1'" ;;
  esac
done
command -v node >/dev/null 2>&1 || usage "node is not on PATH"
if [ -z "$CARRY" ]; then
  [ -n "$BASE" ] || usage "--base is required"
  case "$BASE" in -*) usage "--base '$BASE' is not a branch name" ;; esac
  case "$REMOTE" in -*) usage "--remote '$REMOTE' is not a remote name" ;; esac
  # A colon makes `refs/heads/$BASE` a refspec, and the fetch would write a local ref.
  git check-ref-format "refs/heads/$BASE" >/dev/null 2>&1 || usage "--base '$BASE' is not a branch name"
fi

# A path is bytes. In a UTF-8 locale these tools drop, reject or merge a name that is not valid UTF-8.
# Set here and not exported, so the configured commands keep the caller's locale.
grep() { LC_ALL=C command grep "$@"; }
sort() { LC_ALL=C command sort "$@"; }
cut() { LC_ALL=C command cut "$@"; }
awk() { LC_ALL=C command awk "$@"; }
tr() { LC_ALL=C command tr "$@"; }
sed() { LC_ALL=C command sed "$@"; }

MERGED=false MERGE_CHANGED="" OVERLAP="" PATHS="" DETAIL=""
PREPARE_CMD="" PREPARE_EXIT="" PREPARE_STATE=not-run
TEST_CMD="" TEST_EXIT="" TEST_STATE=not-run

# Run git and print its NUL-separated output (every caller passes -z) one field per line, a newline inside
# a name as U+001E. Without -z git quotes a name that holds a double quote, a backslash or a control
# character, and the quoted text is not the name. Fails when git does.
names() {
  (set -o pipefail; git "$@" | tr '\n\000' '\036\n')
}

finish() { # reason
  # The path lists go on stdin: one environment string is capped (128 KiB on Linux), and a list past it
  # would end the run with no reason at all.
  printf '%s\0' "$MERGE_CHANGED" "$OVERLAP" "$PATHS" \
    | R_REASON="$1" R_BASE="$BASE" R_MERGED="$MERGED" R_DETAIL="$DETAIL" \
    R_PREPARE_STATE="$PREPARE_STATE" R_PREPARE_CMD="$PREPARE_CMD" R_PREPARE_EXIT="$PREPARE_EXIT" \
    R_TEST_STATE="$TEST_STATE" R_TEST_CMD="$TEST_CMD" R_TEST_EXIT="$TEST_EXIT" \
    command node -e '
      const e = process.env;
      const list = (v) => v.split("\n").filter(Boolean).map((p) => p.replaceAll("\x1e", "\n"));
      const [mergeChanged, overlap, paths] = require("fs").readFileSync(0, "utf8").split("\0").map(list);
      const step = (s, command, exit) => (s === "ran" ? { command, exit: Number(exit) } : s);
      process.stdout.write(JSON.stringify({
        reason: e.R_REASON,
        base: e.R_BASE,
        merged: e.R_MERGED === "true",
        mergeChanged,
        overlap,
        prepare: step(e.R_PREPARE_STATE, e.R_PREPARE_CMD, e.R_PREPARE_EXIT),
        test: step(e.R_TEST_STATE, e.R_TEST_CMD, e.R_TEST_EXIT),
        paths,
        detail: e.R_DETAIL,
      }) + "\n");'
  case "$1" in ready|recorded|already) exit 0 ;; *) exit 1 ;; esac
}

TOP=$(git rev-parse --show-toplevel 2>/dev/null) || usage "not inside a git work tree"
cd "$TOP" || usage "cannot enter $TOP"
OPEN_PR="" SKILL="" ITEM="" RECORDS="" CARRIED="" BLOBS_AT="" CLEARED="" REVIEWED=""
LOCK=.claude/state/develop-pipeline.lock
if [ -f "$LOCK" ]; then
  # open_pr, skill, task_or_story_id, task_or_story_directory, carry_recorded, reviewed_blobs_at, then
  # one "blob<TAB>path" row per reviewed_blobs entry. JSON holds text and a name is bytes, so a key there
  # is latin1: one character for each byte of the name.
  LOCKED=$(command node -e '
    const l = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const rows = Object.entries(l.reviewed_blobs || {})
      .flatMap(([p, shas]) => [].concat(shas).map((sha) => sha + "\t" + p));
    const head = [l.open_pr, l.skill, l.task_or_story_id, l.task_or_story_directory, l.carry_recorded,
      l.reviewed_blobs_at];
    const text = (fields) => fields.map((v) => (v || "") + "\n").join("");
    process.stdout.write(Buffer.concat([Buffer.from(text(head)), Buffer.from(text(rows), "latin1")]));' \
    "$LOCK" 2>/dev/null) || usage "the pipeline lock $LOCK could not be read"
  OPEN_PR=$(printf '%s\n' "$LOCKED" | sed -n 1p)
  SKILL=$(printf '%s\n' "$LOCKED" | sed -n 2p)
  ITEM=$(printf '%s\n' "$LOCKED" | sed -n 3p)
  RECORDS=$(printf '%s\n' "$LOCKED" | sed -n 4p)
  CARRIED=$(printf '%s\n' "$LOCKED" | sed -n 5p)
  BLOBS_AT=$(printf '%s\n' "$LOCKED" | sed -n 6p)
  CLEARED=$(printf '%s\n' "$LOCKED" | sed -n '7,$p')
fi

# The commit the last passing review judged, read from that review's own record.
reviewed_commit() {
  local gate verdict sha
  if [ "$SKILL" = develop-bug ]; then
    sha=$(command node -e '
      const fs = require("fs");
      const path = require("path");
      const [dir, id] = process.argv.slice(1);
      const fail = (why) => { process.stdout.write(why); process.exit(1); };
      if (!dir || !id) fail("the lock names no bug directory or id");
      // What a code fence holds (TAP output in the Notes) is neither a heading nor a record. After a
      // fence that never closes, a record and an example cannot be told apart: null, and it is refused.
      const unfenced = (text) => {
        let open = "";
        const kept = text.split("\n").filter((line) => {
          const m = line.match(/^ {0,3}(`{3,}|~{3,})([^\n]*)$/);
          if (!open) {
            if (!m || (m[1][0] === "`" && m[2].includes("`"))) return true;
            open = m[1];
          } else if (m && m[1].startsWith(open) && !m[2].trim()) {
            open = "";
          }
          return false;
        });
        return open ? null : kept.join("\n");
      };
      const decided = fs.readdirSync(dir)
        .filter((n) => n.startsWith(id + ".") && n.endsWith(".md") && !n.includes(".implementation."))
        .map((n) => {
          const text = fs.readFileSync(path.join(dir, n), "utf8");
          const read = unfenced(text);
          if (read === null && /^#### QA Verification/m.test(text))
            fail(n + " has a code fence that never closes; close it, so its records can be read");
          return (read ?? "").split(/^(?=#{1,4} )/m)
            .filter((b) => b.startsWith("#### QA Verification") && /^\*\*Decision\*\*:/m.test(b));
        })
        .filter((blocks) => blocks.length);
      if (decided.length !== 1) fail("no one bug report of " + id + " holds a decided QA Verification");
      const last = decided[0].at(-1);
      if (!/^\*\*Decision\*\*:\s*Closed/m.test(last)) fail("the last QA Verification is not a pass");
      const head = last.match(/^\*\*Verified head\*\*:\s*`?([0-9a-f]{40})\b/m);
      if (!head) fail("the last QA Verification names no Verified head");
      process.stdout.write(head[1]);' "$RECORDS" "$ITEM" 2>/dev/null) \
      || { DETAIL=${sha:-"the bug report could not be read"}; return 1; }
  else
    gate=$(bash "$HERE/qa-cycle.sh" "$RECORDS" --path gate 2>&1) || { DETAIL=$gate; return 1; }
    verdict=$(sed -nE "s/^gate:[[:space:]]*['\"]?([A-Z]+).*/\1/p" "$gate" | head -1)
    case "$verdict" in
      PASS|CONCERNS|WAIVED) ;;
      *) DETAIL="$gate reads gate: ${verdict:-nothing}"; return 1 ;;
    esac
    sha=$(sed -nE "s/^head:[[:space:]]*['\"]?([0-9a-f]{40})['\"]?([[:space:]].*)?$/\1/p" "$gate" | head -1)
    [ -n "$sha" ] || { DETAIL="$gate names no head:"; return 1; }
  fi
  REVIEWED=$(git rev-parse --verify --quiet "$sha^{commit}") \
    || { DETAIL="the reviewed commit $sha is not in this checkout"; return 1; }
  # Content noted against an earlier review allows nothing now: this review read the branch since.
  [ "$BLOBS_AT" = "$REVIEWED" ] || CLEARED=""
}

# Add "blob<TAB>path" rows from stdin to the lock's reviewed_blobs, which belong to the reviewed commit;
# rows of an earlier review are dropped. "carried" also notes that this review's carry is recorded.
add_blobs() {
  command node -e '
    const fs = require("fs");
    const [file, at, carried] = process.argv.slice(1);
    const lock = JSON.parse(fs.readFileSync(file, "utf8"));
    const blobs = lock.reviewed_blobs_at === at ? { ...lock.reviewed_blobs } : {};
    for (const row of fs.readFileSync(0, "latin1").split("\n").filter(Boolean)) {
      const tab = row.indexOf("\t"); // the first one: a name can hold another
      const [sha, path] = [row.slice(0, tab), row.slice(tab + 1)];
      blobs[path] = [...new Set([].concat(blobs[path] || [], sha))];
    }
    const next = { ...lock, reviewed_blobs: blobs, reviewed_blobs_at: at,
      ...(carried && { carry_recorded: at }) };
    fs.writeFileSync(file + ".readiness", JSON.stringify(next, null, 2) + "\n");
    fs.renameSync(file + ".readiness", file);' "$LOCK" "$REVIEWED" "${1:-}"
}

# Note what prepareCommand left, so the commit of it is not taken for unreviewed work.
remember() { # paths, as names() prints them
  local file
  printf '%s\n' "$1" | while IFS= read -r p; do
    [ -n "$p" ] || continue
    file=${p//$'\036'/$'\n'}
    if [ -e "$file" ]; then printf '%s\t%s\n' "$(git hash-object -- "$file")" "$p"; else printf '%040d\t%s\n' 0 "$p"; fi
  done | add_blobs
}

if [ -n "$CARRY" ]; then
  [ "$OPEN_PR" = late ] || { DETAIL="$LOCK is not the lock of an openPr: late run"; finish no-late-lock; }
  reviewed_commit || finish no-passing-review
  [ "$CARRIED" != "$REVIEWED" ] || finish already
  # A ":<mode> <mode> <oid> <oid> <status>" line, then the path on its own.
  names diff -z --cached --raw --no-renames --abbrev=40 \
    | awk 'NR % 2 { split($0, meta, " "); next } { print meta[4] "\t" $0 }' \
    | add_blobs carried || usage "the pipeline lock $LOCK was not written"
  finish recorded
fi

if [ "$OPEN_PR" = late ]; then reviewed_commit || finish no-passing-review; fi

# The pipeline's own state under .claude/ is never the project's work. Fails when git does: an empty
# answer from a git that could not look is not a clean tree.
status() {
  local rows
  rows=$(names status -z --porcelain --no-renames "$@") || return 1
  printf '%s\n' "$rows" | grep -v -e '^...\.claude/' -e '^$' || true
}
everything() { status --untracked-files=all; }
unreadable() { DETAIL="git status or git diff failed, so the tree could not be checked"; PATHS=""; finish dirty-tree; }

DIRTY=$(status --untracked-files=no) || unreadable
if [ -n "$DIRTY" ]; then
  PATHS=$(printf '%s\n' "$DIRTY" | cut -c4-)
  finish dirty-tree
fi

# The files two commits differ in, never pairing a delete with an add: a rename hides the old name.
changed() { names diff -z --name-only --no-renames "$1" "$2"; }
both() { grep -xF -f <(printf '%s\n' "$2") <<<"$1" | grep . || true; }
# What the base changed, and which of those files the branch had changed too.
moved() { # from, to (the base's side), from, to (the branch's side)
  local ours
  MERGE_CHANGED=$(changed "$1" "$2") && ours=$(changed "$3" "$4") \
    || { DETAIL="git diff could not list what the base changed"; finish base-unreadable; }
  OVERLAP=$(both "$MERGE_CHANGED" "$ours")
}

# Repo-relative, asked of git: empty at the repository root, where every file would be a record.
PREFIX=""
[ -z "$RECORDS" ] || PREFIX=$(git -C "$RECORDS" rev-parse --show-prefix 2>/dev/null) || PREFIX=""

# A pipeline record, by its path alone: the file may be deleted, and nothing opens it.
is_record() { # a repo-relative path
  [ -n "$PREFIX" ] || return 1
  case "$1" in "$PREFIX"*) ;; *) return 1 ;; esac
  case "${1##*/}" in *.md|*.yml|*.yaml|*.json|*.txt|*.svg|*.png|*.jpg|*.jpeg|*.gif) return 0 ;; esac
  [[ "${1##*/}" =~ \.qa\.[0-9]+\. ]]
}

# What the branch holds that no review saw: HEAD against the reviewed commit merged with the base.
compare() { # the base commit the branch holds
  local held=$1 expected fork merge rc conflicted="" rows
  local spec=(. ':(exclude,top).claude/state')
  if git merge-base --is-ancestor "$held" "$REVIEWED"; then
    expected="$REVIEWED^{tree}"
  else
    fork=$(git merge-base "$REVIEWED" "$held") \
      || { DETAIL="no merge base of the reviewed commit and $BASE"; finish base-unreadable; }
    MERGED=true
    moved "$fork" "$held" "$fork" "$REVIEWED"
    rc=0
    merge=$(names merge-tree -z --write-tree "$REVIEWED" "$held") || rc=$?
    [ "$rc" -le 1 ] \
      || { DETAIL="git merge-tree --write-tree failed (it needs git 2.38 or newer)"; finish no-passing-review; }
    expected=$(printf '%s\n' "$merge" | head -1)
    # "<mode> <oid> <stage><TAB>path" rows, up to the blank line before git's messages.
    conflicted=$(printf '%s\n' "$merge" | awk 'NR > 1 { if ($0 == "") exit; print }' | cut -f2-)
  fi
  # A tree that cannot be compared is reported, never skipped as clean.
  rows=$(names diff-tree -z -r --no-renames "$expected" HEAD -- "${spec[@]}") \
    || { DETAIL="HEAD could not be compared with the reviewed commit"; finish no-passing-review; }
  PATHS=$({
    printf '%s\n' "$rows" | while IFS= read -r meta && IFS= read -r path; do
      [ -n "$path" ] || continue
      ! is_record "$path" || continue
      sha=$(printf '%s' "$meta" | awk '{print $4}')
      printf '%s\n' "$CLEARED" | grep -qxF -- "$sha"$'\t'"$path" || printf '%s\n' "$path"
    done
    # A resolved conflict was never reviewed, and the resolution can match git's own tree (a file the base
    # deleted, kept).
    printf '%s\n' "$conflicted" | while IFS= read -r path; do
      case "$path" in (""|.claude/state/*) continue ;; esac   # the "(" is for bash 3.2, inside $(…)
      is_record "$path" || printf '%s\n' "$path"
    done
  } | sort -u)
}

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
REFRESH=$(config refreshBase)
BASE_SHA=""
# The comparison with the reviewed commit needs the base too, even when it is not to be merged.
if [ "$REFRESH" != false ] || [ -n "$REVIEWED" ]; then
  if ! FETCH_OUT=$(GIT_TERMINAL_PROMPT=0 git fetch --quiet --no-tags "$REMOTE" "refs/heads/$BASE" 2>&1); then
    DETAIL=$(printf '%s' "$FETCH_OUT" | tail -1)
    finish base-unreadable
  fi
  BASE_SHA=$(git rev-parse --verify --quiet "FETCH_HEAD^{commit}") \
    || { DETAIL="the fetch of $BASE left no commit"; finish base-unreadable; }
fi

if [ "$REFRESH" != false ] && ! git merge-base --is-ancestor "$BASE_SHA" HEAD; then
  PRE=$(git rev-parse HEAD)
  FORK=$(git merge-base "$PRE" "$BASE_SHA") \
    || { DETAIL="no merge base with $REMOTE/$BASE (a shallow clone, or unrelated history)"; finish base-unreadable; }
  if ! MERGE_OUT=$(git merge --no-edit -m "Merge $BASE into $(git rev-parse --abbrev-ref HEAD)" "$BASE_SHA" 2>&1); then
    PATHS=$(names diff -z --name-only --diff-filter=U)
    DETAIL=$(printf '%s' "$MERGE_OUT" | tail -3 | tr '\n' ' ')
    if git rev-parse --verify --quiet MERGE_HEAD >/dev/null; then git merge --abort; fi
    finish base-conflict
  fi
  MERGED=true
  moved "$PRE" HEAD "$FORK" "$PRE"
  read_config
fi

if [ -n "$REVIEWED" ]; then
  HELD=$(git merge-base HEAD "$BASE_SHA") \
    || { DETAIL="no merge base with $REMOTE/$BASE (a shallow clone, or unrelated history)"; finish base-unreadable; }
  compare "$HELD"
  [ -z "$PATHS" ] || finish unreviewed-commits
fi

# The commit the commands run on, and the one the PR must still hold when they are done.
CHECKED=$(git rev-parse HEAD)

PREPARE_CMD=$(config prepareCommand)
TEST_CMD=$(config affectedTestCommand)
[ -n "$PREPARE_CMD" ] || PREPARE_STATE=not-configured
[ -n "$TEST_CMD" ] || TEST_STATE=not-configured

# A command must run on what the PR will hold, and an untracked file is in no commit. git lists .claude
# without a slash when it is a link.
if [ -n "$PREPARE_CMD$TEST_CMD" ]; then
  UNTRACKED=$(names ls-files -z --others --exclude-standard) \
    || { DETAIL="git ls-files could not list the untracked files"; finish untracked-files; }
  PATHS=$(printf '%s\n' "$UNTRACKED" | while IFS= read -r path; do
    case "$path" in (""|.claude|.claude/*) continue ;; esac
    is_record "$path" || printf '%s\n' "$path"
  done)
  [ -z "$PATHS" ] || finish untracked-files
fi

if [ -n "$PREPARE_CMD" ]; then
  BEFORE=$(everything) || unreadable
  PREPARE_EXIT=0
  bash -c "$PREPARE_CMD" </dev/null >&2 || PREPARE_EXIT=$?
  PREPARE_STATE=ran
  [ "$PREPARE_EXIT" -eq 0 ] || finish prepare-failed
  AFTER=$(everything) || unreadable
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

# A command that commits, or a test that rewrites a tracked file, leaves a branch nothing checked.
LEFT=$(status --untracked-files=no) || unreadable
COMMITTED=$(changed "$CHECKED" HEAD) || unreadable
PATHS=$({ printf '%s\n' "$COMMITTED"; printf '%s\n' "$LEFT" | cut -c4-; } | sort -u)
[ "$(git rev-parse HEAD)" = "$CHECKED" ] && [ -z "$PATHS" ] || finish command-changed-branch

finish ready
