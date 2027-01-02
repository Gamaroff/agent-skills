---
name: develop-pipeline-step-4-create-pr
description: Step 4 (create-PR) shared by develop-story and develop-task. Covers scope-based staging (build SCOPE from work-item dir + changed-code paths, pre-flight guard for out-of-scope untracked files, --scope flags passed to /commit-changes), leak verification, the openPr early/late branch, the readiness step (base merge, prepare, affected tests), /create-pr with the tracker-conditional --issue flag, restore of held files, post-PR steps (Decisions Log, lock pr_url update), Jira tracker update (PR-opened comment + In Review transition), pipeline continuation banner, and failure handling. Story vs task variants called out where they differ.
---
<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/develop-pipeline-step-4-create-pr.md. Regenerate via `npm run bundle`. -->

# Develop Pipeline — Step 4: Create PR

## When This Document Applies

Loaded by `/develop-story` and `/develop-task` during Step 4. Story/task variants are called out in labeled sub-sections where they differ.

---

## PR Target by Skill (Q2 Derivation)

The PR base branch (`--base {Q2_answer}`) is derived in Phase 0d and differs by skill:

| Skill           | Q2 source                   | Default   | Why                                                                                                                                                                                                                       |
| --------------- | --------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `develop-story` | Asked via `AskUserQuestion` | `develop` | Story branches are cut from `develop` and PR back to `develop` (standard Gitflow feature branches); user may redirect (e.g. `main` for a hotfix story). See Phase 0d in `develop-pipeline-step-0-resolve-and-prepare.md`. |
| `develop-task`  | Asked via `AskUserQuestion` | `develop` | Tasks are standalone; user picks the base (typically `develop`, sometimes `main` for hotfixes).                                                                                                                           |

`{Q2_answer}` is resolved before Step 4 runs — Step 4 just consumes the variable. If `{Q2_answer}` is empty here, that is a Phase 0d bug; HALT with `Step 4: missing Q2_answer (PR base branch)`.

---

## Build Staging Scope

Before invoking `/create-pr`, build the set of paths that should be staged in the auto-commit. Start with the work-item dir, then add the directory of every **tracked** file this branch changed, **committed or not**. A new untracked file in a directory with no tracked change is not in that set. The Pre-flight Guard below holds it out of the commit, so pass its directory as an extra `--scope`, or commit it before Step 4.

```bash
# SCOPE_PATHS: always include the work-item dir
SCOPE_PATHS=("{work-item-dir}")

# Scope-derivation: the committed diff since the base PLUS the uncommitted tracked diff.
# On a normal run nothing is committed before Step 4, so the committed diff alone yields only
# {work-item-dir} — and /commit-changes --scope stages nothing outside SCOPE_PATHS, so every code
# edit would be left out of the PR (obs #142; task.147 review 1).
CHANGED=$( { git diff --name-only "{Q2_answer}...HEAD"; git diff --name-only HEAD; } | sort -u )
while IFS= read -r f; do
  [[ -z "$f" ]] && continue
  dir=$(dirname "$f")
  # A root-level file (CHANGELOG.md, package.json) is scoped by its own path. Skipping "." dropped
  # it from every Step 4 commit (task.146 named its CHANGELOG by hand to get it in).
  [[ "$dir" == "." ]] && dir="$f"
  # Under .claude/ the directory is the pipeline's own state (lock, step4 records): scope the
  # changed file itself, never the directory, or the Step 4 commit would carry that state where
  # .claude/ is not gitignored (task.147 QA-3, CR-5).
  case "$dir" in .claude|.claude/*) dir="$f";; esac
  # avoid adding a dir that is already under {work-item-dir}, or one already in the array
  case "$dir" in "{work-item-dir}"*) continue;; esac
  case " ${SCOPE_PATHS[*]} " in *" $dir "*) continue;; esac
  # A path the branch deleted in an earlier commit is in neither the working tree nor the index,
  # and a pathspec `git add` on it exits 128 and stages nothing (task.147 QA-1, CR-6). An
  # UNCOMMITTED deletion is still in the index and is kept, so its removal is staged.
  [ -e "$dir" ] || git ls-files --error-unmatch -- "$dir" >/dev/null 2>&1 || continue
  SCOPE_PATHS+=("$dir")
done <<< "$CHANGED"

# Persist it. Every fenced block runs in its own shell, so the Pre-flight Guard and the leak check
# below cannot see this array. They read this file instead (task.147 QA-1, CR-4).
mkdir -p .claude/state
printf '%s\n' "${SCOPE_PATHS[@]}" > .claude/state/step4-scope-paths.txt
```

Log the final `SCOPE_PATHS` array in the Decisions Log before proceeding. `.claude/state/step4-scope-paths.txt` is its one copy on disk, and the Pre-flight Guard, the Commit step and the leak check all read it.

> **What this scope can and cannot tell apart.** It includes every tracked modification in the
> checkout, because an uncommitted edit carries no record of which session made it. So in a
> checkout another session is editing, Step 4 still stages that session's tracked edits, exactly as
> the whole-tree `git add -u` did before. What scoping buys is at Step 8, whose scope is the work
> item alone, and at the merge. A tracked edit that should **not** ride here must be committed,
> stashed or reverted by its owner before Step 4 runs.

---

## Pre-flight Guard

With the scope set determined, detect any untracked paths in the working tree that fall outside every scope dir. Move them to a temporary hold dir before the PR so they are not accidentally staged; restore them after.

```bash
# The scope, from the file the Build Staging Scope block wrote. A fresh shell has no SCOPE_PATHS.
# Its first line is always {work-item-dir}; a file whose first line is anything else is a stale record
# from another work item, never this run's scope (task.147 QA-2, CR-7).
[ -s .claude/state/step4-scope-paths.txt ] || { echo "Pre-flight: run the Build Staging Scope block first — .claude/state/step4-scope-paths.txt is missing"; exit 1; }
[ "$(head -1 .claude/state/step4-scope-paths.txt)" = "{work-item-dir}" ] || { echo "Pre-flight: .claude/state/step4-scope-paths.txt is a stale record for another work item — re-run the Build Staging Scope block"; exit 1; }
SCOPE_PATHS=()
while IFS= read -r p; do [ -n "$p" ] && SCOPE_PATHS+=("$p"); done < .claude/state/step4-scope-paths.txt

# The Restore Held Files block runs in another shell, so HOLD_DIR travels in a record. A record that
# names an existing directory is REUSED: a second guard run (a retry after a failed /create-pr) finds
# the first run's files already moved, and a fresh directory would overwrite the record and strand
# them (task.147 QA-2, CR-3).
HOLD_DIR=$(cat .claude/state/step4-hold-dir.txt 2>/dev/null)
if [ -z "$HOLD_DIR" ] || [ ! -d "$HOLD_DIR" ]; then
  HOLD_DIR=$(mktemp -d /tmp/pipeline-hold-XXXXXX)
  printf '%s\n' "$HOLD_DIR" > .claude/state/step4-hold-dir.txt
fi
# Every path this guard holds is recorded for Step 8, which checks each one still present: a held
# file of the run's own that is still uncommitted there must fail the step, not pass as another
# session's dirt (task.147 QA-2, CR-1). Same first-line rule as the scope file, and appended to,
# never truncated, so a retry keeps the first run's list.
[ "$(head -1 .claude/state/step4-held-paths.txt 2>/dev/null)" = "{work-item-dir}" ] \
  || printf '%s\n' "{work-item-dir}" > .claude/state/step4-held-paths.txt
HELD=()

# NUL-separated, so a name with a space is one name: split on spaces, it was never held.
while IFS= read -r -d '' f; do
  case "$f" in "?? "*) f="${f#???}";; *) continue;; esac
  # The pipeline's own state is never held. In a repo that does not gitignore .claude/, it is an
  # untracked out-of-scope path, and holding it would move the lock and these records away
  # (task.147 QA-2, CR-2).
  case "$f" in .claude|.claude/*) continue;; esac
  IN_SCOPE=false
  for sp in "${SCOPE_PATHS[@]}"; do
    case "$f" in "${sp}"*) IN_SCOPE=true; break;; esac
  done
  if [ "$IN_SCOPE" = false ]; then
    # The first run's files are still held on a re-run, and `mv` would replace one or nest in it. A
    # directory is named with a trailing slash, which would hide a held file of that name.
    at="$HOLD_DIR/${f%/}"
    if [ -e "$at" ] || [ -L "$at" ]; then
      echo "HALT: $f is already held in $HOLD_DIR, and it is back in the tree. Run Restore Held Files, then decide which version stays"; exit 1
    fi
    mkdir -p "$(dirname "$at")"
    if ! mv -- "$f" "$at"; then
      echo "HALT: $f could not be held in $HOLD_DIR. Run Restore Held Files, then move $f away by hand"; exit 1
    fi
    HELD+=("$f")
    printf '%s\n' "$f" >> .claude/state/step4-held-paths.txt
  fi
done < <(git status --porcelain -z --untracked-files=normal) # whatever status.showUntrackedFiles says

# Printed, not written to disk: copy these lines into the report's Issues Log. A `tee -a Issues Log`
# here wrote untracked files named `Issues` and `Log` at the repo root, which a guard re-run then
# held and Step 8 failed on (task.147 QA-3, CR-1).
if [ ${#HELD[@]} -gt 0 ]; then
  echo "Pre-flight: ${#HELD[@]} out-of-scope file(s) held in $HOLD_DIR"
  printf '  - %s\n' "${HELD[@]}"
fi
```

> **Alternative (halt-and-ask):** Replace the `mv` block with a HALT if you prefer to prompt the user to move out-of-scope files manually before resuming, rather than holding them automatically.

---

## Check the Report's Links

The implementation report's first commit is this step's, and nothing checks its links before it. A
fast gate run earlier passes whatever the report contains, because the doc-links corpus guard walks
`git ls-files` and the report is still untracked. So the push is the first link check: task.152's
report quoted a link shape inline, and PR #495 went red on `link-check` and cost a QA cycle
(obs #198). `qa-task`, `qa-story` and `review-pr` check each report they write the same way. The
engine resolves against the index, so stage first:

```bash
git add "{implementation-report-path}"
node .agents/skills/{develop-story|develop-task|develop-bug}/references/doc-links.js --file "{implementation-report-path}"
```

Exit 1 → fix the quotation (put it in a fence, or break the `[..](..)` shape so it no longer reads
as a link) and re-run until it exits 0. Exit 2 is a usage error: fix the call. `git add` only
stages, and the commit below carries the report anyway.

---

## Commit

Commit the work **before** anything pushes it. Invoke `/commit-changes` with one `--scope` flag per line of `.claude/state/step4-scope-paths.txt` (the `SCOPE_PATHS` the Build Staging Scope block derived):

```
/commit-changes --scope {work-item-dir} --scope {code-dir-1} ...
```

(`--scope {work-item-dir}` alone is always the minimum.) Then verify no out-of-scope path leaked into the commit. The check reads `HEAD`, so run it now: the readiness step below can add a merge commit, and a merge commit shows it no files.

```bash
# The scope, from the file the Build Staging Scope block wrote. This block runs after the Commit step,
# in a fresh shell: an empty SCOPE_PATHS here judged every committed file a LEAK (task.147 QA-1, CR-4).
[ -s .claude/state/step4-scope-paths.txt ] || { echo "Leak check: .claude/state/step4-scope-paths.txt is missing — cannot judge scope"; exit 1; }
[ "$(head -1 .claude/state/step4-scope-paths.txt)" = "{work-item-dir}" ] || { echo "Leak check: .claude/state/step4-scope-paths.txt is a stale record for another work item"; exit 1; }
SCOPE_PATHS=()
while IFS= read -r p; do [ -n "$p" ] && SCOPE_PATHS+=("$p"); done < .claude/state/step4-scope-paths.txt

git diff-tree --no-commit-id --name-only -r HEAD | while IFS= read -r f; do
  [[ -z "$f" ]] && continue
  IN_SCOPE=false
  for sp in "${SCOPE_PATHS[@]}"; do
    case "$f" in "${sp}"*) IN_SCOPE=true; break;; esac
  done
  [ "$IN_SCOPE" = false ] && echo "LEAK: $f"
done | grep -q 'LEAK' && echo "LEAK DETECTED" || echo "OK"
```

`git diff-tree --no-commit-id --name-only -r` prints the commit's file names and nothing else. Never parse `git log` output by position: its header and message have variable length, and `git log -1 --name-only HEAD | tail -n +3` fed the `Date:` line and every message line into this loop as paths, so every commit reported a LEAK (obs #141). Step 4's commit is never a merge, and `diff-tree` on a merge would print nothing without `-m`.

If the verification prints any LEAK lines, note them in the Issues Log (does not warrant a halt — investigate before the next pipeline run).

### The implementation report IS committed here — and only here does its first commit belong

Stage the report in this commit. Steps 5–6 then exclude its **updates** from each `fix(...)` commit,
and Step 8 commits its final state. That ordering is deliberate, and the two halves are different
things: this step commits **the file**, Steps 5–6 defer **changes to a file that already exists**.

Withholding the file itself until Step 8 was the previous behaviour and it had two costs, one of
which is close to invisible:

- **A reviewer cannot read the audit trail while the PR is under review.** The report is the record
  of what the pipeline decided and why. Between Step 4 and Step 8 — which spans the entire QA loop,
  the part of the run most worth reviewing — it did not exist in the branch at all.
- **Any document that links to the report acquires a dangling relative link, and it fails only in
  CI.** Consumers reasonably cross-reference the report from the work item; the file is present in
  the working tree (untracked), so a link checker run locally resolves it, while CI checks out only
  tracked files and does not. The result is a red build that cannot be reproduced by running the same
  command in the same directory, which is the most expensive shape a defect can take.

> **If you are diagnosing a link failure that reproduces in CI and not locally, check the tracked
> tree, not the working tree:** `git worktree add --detach /tmp/probe HEAD` and run the gate there.
> A dirty working tree hides exactly this class of failure.

Its final state is captured in the dedicated Step 8 commit.

---

## Open the PR Now, or After the Review Loop

```bash
# openPr, from the lock Step 1 wrote (task.394). No lock, or no field: early.
OPEN_PR=$(jq -r '.open_pr // "early"' .claude/state/develop-pipeline.lock 2>/dev/null)
case "$OPEN_PR" in
  late) echo "STEP4=commit-only (openPr: late)" ;;
  *)    echo "STEP4=readiness-then-create-pr (openPr: early)" ;;
esac
```

**`STEP4=readiness-then-create-pr`** (the default): carry on with the Readiness Step below.

**`STEP4=commit-only`** (`pipeline.openPr: late`): **push nothing and open no PR.** Skip the Readiness Step,
`/create-pr`, Post-PR Steps and both tracker updates; the QA loop runs on the local branch and runs
those after it passes (`develop-pipeline-step-5-6-qa-loop.md#after-the-loop-open-the-pr-openpr-late`).
Leave the lock's `pr_url` empty. Then:

- Run **Restore Held Files** below.
- Record in the Decisions Log: "openPr: late — Step 4 committed {sha}; nothing pushed, no PR. The local
  branch is the only copy of this work until the PR opens." Say the same to the user.
- Update Pipeline Progress: ✅ create-pr, Notes `committed {sha}; PR opens after the review loop`.

---

## Readiness Step

Before the push that starts the PR's first CI run, make the branch ready: merge the latest base
(unless `pipeline.refreshBase: false`), run `pipeline.prepareCommand`, then run
`pipeline.affectedTestCommand`. The script decides; this step reads its `reason`.

Run this block **in the background** (`run_in_background`) and mark the wait first —
`bash .agents/skills/{develop-story|develop-task|develop-bug}/references/set-waiting-on.sh "readiness step" --kind task --budget-minutes {M}`
— because a whole test suite can outlast a foreground call. Clear it when the notification arrives.
Make no edit between the commit and this block: the script refuses a tree with modified tracked files.

```bash
# Readiness step (task.394). INPUTS, substituted into THIS block: {Q2_answer} — the PR base.
mkdir -p .claude/state
bash .agents/skills/{develop-story|develop-task|develop-bug}/references/pr-readiness.sh --base "{Q2_answer}" \
  > .claude/state/pr-readiness.json 2> .claude/state/pr-readiness.log
RC=$?
cat .claude/state/pr-readiness.json
[ "$RC" -eq 0 ] || { echo "HALT: the branch is not ready for a PR (rc $RC); output in .claude/state/pr-readiness.log"; exit 1; }
```

| `reason` | Do this |
| --- | --- |
| `ready` | Go on to `/create-pr` |
| `prepare-changed-files` | Commit the listed `paths` with `/commit-changes --scope <path> …`, then run the block again. A second `prepare-changed-files` in a row is a HALT: the command does not settle |
| `dirty-tree` | Commit the listed `paths` if they are this run's work, then run the block again; otherwise HALT |
| `untracked-files` | A command is configured and `paths` are in no commit, so it could pass here and fail in CI. Commit the ones that are this run's work with `/commit-changes --scope <path> …`, hold the rest with the [Pre-flight Guard](#pre-flight-guard), then run the block again. A second `untracked-files` in a row is a HALT naming the `paths`: the guard leaves a file inside the Step 4 scope where it is. With no `paths`, the listing itself failed: HALT with `detail`. Under `openPr: late` no review has read such a commit, so the next run answers `unreviewed-commits`. Run **Restore Held Files** on every way out: once the PR is open, before going back to the review, and before a HALT |
| `unreviewed-commits` | `openPr: late` only: `paths` differ from what the review cleared. Not a HALT: go back to the review, as the loop's **After the loop** step 3 sets out |
| `no-passing-review` | `openPr: late` only: no passing review names the commit it judged. HALT with `detail` |
| `base-conflict` | HALT. The merge was aborted and the tree is as it was; name the conflicting `paths` |
| `base-unreadable`, `config-invalid` | HALT with `detail` |
| `prepare-failed`, `tests-failed` | HALT with the failing command and its exit code (`prepare` / `test` in the record) |
| `command-changed-branch` | HALT: `prepareCommand` or `affectedTestCommand` committed, or left the tracked `paths` modified, so the PR would not be what was checked |

**Any reason but `ready` stops here: `/create-pr` is not invoked.** Run **Restore Held Files** before
halting. Either way, record in the Decisions Log each command and its exit code, the `reason`, and
`merged`; write `not-configured` as it stands, never as passed.

---

## Invoke /create-pr

Invoke the `/create-pr` skill passing `--base {Q2_answer}`, `--scope {work-item-dir}`, and conditionally `--issue`. The work is already committed, so it pushes and opens the PR. **Pass no code directory as a scope**: a file still uncommitted in one was in no commit the run checked (under `openPr: late`, in none the review saw), and `/create-pr` would commit it. Branch on tracker platform for the `--issue` flag:

- **GitHub** (`TRACKER=github`): also pass `--issue {TRACKER_ISSUE}` — `create-pr` will add `Closes #N` to the PR body and comment on the GitHub issue.
- **Jira** (`TRACKER=jira`): omit `--issue` — `create-pr` handles Bitbucket PR creation natively; Bitbucket Issues are not enabled for this project, so passing `--issue` would cause a failed comment attempt.

#### develop-story (Jira note)

The PR body will reference the story file which contains `jira_key`.

#### develop-task (Jira note)

The PR body will reference the task file which contains `jira_key`.

This pre-supplies the target branch via create-pr's Step 0, skipping the interactive prompt entirely. Do not wait for create-pr to ask — Q2 is already resolved.

#### develop-story invocation

```
/create-pr --base {Q2_answer} --issue {TRACKER_ISSUE} --scope {work-item-dir}
```

#### develop-task invocation

```
/create-pr --base {Q2_answer} --issue {TRACKER_ISSUE} --scope {work-item-dir}
```

(Omit `--issue` when `TRACKER=jira` per the rule above.)

---

## Restore Held Files

After PR creation (under `openPr: late`, after the commit, and again when the Readiness Step's `untracked-files` row held files; on a readiness HALT, before halting), restore any files the pre-flight guard moved aside:

```bash
# HOLD_DIR, from the record the Pre-flight Guard wrote. A fresh shell has none, and restoring from an
# unset HOLD_DIR restores nothing and strands the held files in /tmp.
HOLD_DIR=$(cat .claude/state/step4-hold-dir.txt 2>/dev/null)
if [ -n "$HOLD_DIR" ] && [ -d "$HOLD_DIR" ] && [ -n "$(ls -A "$HOLD_DIR" 2>/dev/null)" ]; then
  # A held file never replaces a different one that came back under its name: both copies stay. A link
  # is the same version only as a link with the same target: `cmp` would compare what they point at.
  CLASH=() SAME=()
  while IFS= read -r -d '' p; do
    t="./${p#"$HOLD_DIR"/}"
    [ -e "$t" ] || [ -L "$t" ] || continue
    if [ -L "$p" ] && [ -L "$t" ]; then
      [ "$(readlink "$p")" = "$(readlink "$t")" ]
    else
      [ ! -L "$p" ] && [ ! -L "$t" ] && [ -f "$p" ] && [ -f "$t" ] && cmp -s "$p" "$t"
    fi && SAME+=("$p") || CLASH+=("${t#./}")
  done < <(find "$HOLD_DIR" ! -type d -print0)
  if [ ${#CLASH[@]} -gt 0 ]; then
    echo "HALT: held files not restored from $HOLD_DIR: the tree has another version of these. Move one version of each away, then run this block again"
    printf '  - %s\n' "${CLASH[@]}"
    exit 1
  fi
  # What a run cut off here had already copied back is not copied again: a read-only file would refuse it.
  for p in "${SAME[@]}"; do rm -f "$p"; done
  cp -RP "$HOLD_DIR"/. . || { echo "HALT: the held files could not all be copied back; what the tree lacks is still in $HOLD_DIR"; exit 1; }
  rm -rf "$HOLD_DIR"
  echo "Restored held files from $HOLD_DIR"
fi
rm -f .claude/state/step4-hold-dir.txt
```

---

## Post-PR Steps (shared)

After the PR is created:

- Record the PR URL in the Decisions Log and in the **PR** field of the Completion section
- Update Pipeline Progress Notes: `PR #{N}: {url}` — e.g. `PR #42: https://github.com/org/repo/pull/42`
- Update Pipeline Progress: ✅ create-pr
- **Update the lock file with the PR URL** so the PreCompact hook can post pause comments:
  ```bash
  jq --arg url "{PR_URL}" '.pr_url = $url' .claude/state/develop-pipeline.lock \
    > .claude/state/develop-pipeline.lock.tmp && mv .claude/state/develop-pipeline.lock.tmp .claude/state/develop-pipeline.lock
  ```

### Post-PR State Verification (shared — uses tracker state poller)

Invoke the tracker state poller (see `references/tracker-state-poller-subagent.md`) via an Explore subagent with `PR_NUMBER={PR_NUMBER}` and `ISSUE_KEY=` (empty). Verify:

- `result.pr.state == "OPEN"` → proceed normally
- `result.pr.state == "MERGED"` or `"CLOSED"` → log warning in Issues Log: "PR #{PR_NUMBER} unexpectedly {state} after creation — possible auto-merge or branch policy"; proceed (non-blocking)
- `result.errors | length > 0` → log each error in Issues Log; proceed (non-blocking)

Log in Decisions Log: "Post-PR state check: PR #{PR_NUMBER} state = {state}. errors = {error_count}."

---

## GitHub Board Update (when `TRACKER=github` and `TRACKER_ISSUE` is set)

> **MUST execute — pipeline action, not optional sync.** This is the GitHub Projects counterpart to the Jira "In Review" transition below. `create-pr` already posts the PR-opened `gh issue comment`; this step additionally moves the issue's board column.

After the PR URL is confirmed, **signal the `in-review` stage** — run the deterministic CLI:

```bash
node .agents/skills/{develop-story|develop-task|develop-bug}/references/gh-stage.js \
  --issue {TRACKER_ISSUE} --stage in-review --json
```

The column this lands in comes from `pipeline.in-review` in `tracker-workflow.yaml`. Run `gh-stage.js --probe-board` to see your board's real options and which moment each resolves to. Engine source: `references/gh-stage.js` (bundled into each skill as `references/gh-stage.js`).

Read `reason` from the JSON. The CLI has already resolved the target column, mutated it and re-read the result; it exits 0 for `already`, `stage-disabled`, `no-option`, `not-on-board` and `would-regress` alike, all of which are correct outcomes on some boards. Log its line and move on.

Log in Decisions Log: "GitHub board: in-review → {landed / already / no-option / would-regress}."

---

## Jira Tracker Update (when `TRACKER=jira` and `TRACKER_ISSUE` is set)

> **MUST execute — pipeline action, not optional sync.** Do not skip on the basis of any user memory that says "Jira sync is manual" (e.g. `feedback_jira_sync_manual_only.md`). That rule applies only to `/create-epic`, `/create-story`, `/create-task` — never to develop-pipeline steps. This is the symmetric Jira counterpart to the GitHub `gh issue comment` posted by `create-pr` in the `TRACKER=github` path.

After extracting the PR URL from `create-pr`'s output:

1. **Post PR-opened comment** — one call, both trackers:

   Run `mkdir -p .claude/state`, then write `.claude/state/comment-body.md` with the **file tool**
   (one line: `PR opened — {PR_URL}`, URL substituted), and post it in a later call
   (`file-write-rules.md#fresh-body-post`):

   ```bash
   node .agents/skills/{develop-story|develop-task|develop-bug}/references/tracker-comment.js \
     --issue {TRACKER_ISSUE} --body-file .claude/state/comment-body.md \
     --stage in-review \
     --slot pr="{PR_URL}" \
     --json
   ```

   > **`pr` is the only slot `in-review` reads.** Pass the full PR **URL**, not the number: the lead
   > renders it parenthetically ("submitted for review (…)") for a reader who is not going to look up
   > `#412` in a repository they may not have open. `PR_URL` is bound by `/create-pr` immediately above
   > this call, which is the earliest point at which it exists.

> Engine source: `references/tracker-comment.js` (bundled into each skill as `references/tracker-comment.js`). Contract: `references/tracker-comment-contract.md`.


   Read `reason` and act per the table in [`references/tracker-comment-contract.md`](tracker-comment-contract.md) — `posted`/`already`/`deferred` need nothing, `unverifiable` is logged and never posted over, and `no-credentials` is the one case that may fall back to MCP.

2. **Signal the `in-review` stage** — run the deterministic CLI:

   ```bash
   node .agents/skills/{develop-story|develop-task|develop-bug}/references/jira-stage.js \
     --issue {TRACKER_ISSUE} --stage in-review --json
   ```

   On `reason: "no-credentials"`, **fall back** to `references/jira-transition-protocol.md` with `candidates = ["In Review", "Code Review", "Ready for Review", "Waiting for Review", "Peer Review", "Review"]` and `terminal = false`. The protocol's MUST-NOT clauses are binding: if no transition matches, log the skip and return without calling `transitionJiraIssue`. Do NOT fall back to `To Do`, `In Progress`, or any other transition — the issue must remain `In Progress` through QA when no review state exists in the workflow.

   > **On a board whose review transition demands time logged.** Some workflows put a validator on the review transition ("Please enter the time spent…"). Validators are invisible to the transitions API, so this cannot be predicted — it surfaces as a 400 on the attempt. The CLI retries once with a worklog **only** when the project has opted in via `jira.worklogTimeSpent` in `skills-config.yaml`, and it never invents a duration. If the log shows that 400 and no retry, that setting is missing. The MCP fallback path cannot satisfy such a validator at all; move the card by hand.

Log in Decisions Log: "Jira {TRACKER_ISSUE} — PR comment posted; status: {landed status, or the skip reason}."

---

## On Failure

#### develop-story

Log in Issues Log. Invoke the `/commit-changes` skill to commit the report (suggested message: `docs(story.{P}.{E}.{S}): implementation report — create-pr failure`), push, then HALT.

#### develop-task

Log in Issues Log. Invoke the `/commit-changes` skill to commit the report (suggested message: `docs(task.{id}): implementation report — create-pr failure`), push, then HALT.

---

## Pipeline Continuation (CRITICAL — PIPELINE DOES NOT END HERE)

Steps 5–8 are mandatory. Do NOT emit a "Step 4 COMPLETE" banner here — that competes with the Step Transition Protocol banner in SKILL.md and creates ambiguity at the boundary. The only output at this transition is the Step Transition Protocol's own action 3 — the Remaining Work Status block followed by the Step 5 banner (`═══ DEVELOP-{STORY,TASK} PIPELINE: STEP 5/8 — QA REVIEW ═══`), both emitted by the orchestrator _after_ the lock-advance Bash call.

Record `PR created: {PR URL}` in the implementation report's Decisions Log only — not as a user-facing banner.
