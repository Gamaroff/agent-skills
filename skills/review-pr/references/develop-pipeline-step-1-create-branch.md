---
name: develop-pipeline-step-1-create-branch
description: Step 1 (create-branch) shared by develop-story and develop-task. Covers pipeline lock collision check, pre-flight board/Jira verification, implementation report stash/restore, /create-branch invocation, post-branch steps, pipeline lock file creation, and failure handling. Story vs task variants are called out where they differ.
---
<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/develop-pipeline-step-1-create-branch.md. Regenerate via `npm run bundle`. -->

# Develop Pipeline — Step 1: Create Branch

## When This Document Applies

Loaded by `/develop-story` and `/develop-task` during Step 1. Story/task variants are called out in labeled sub-sections where they differ.

---

## Pipeline Lock Collision Check (mandatory — refuse to start if another pipeline active)

Only one `/develop-story` or `/develop-task` pipeline may run per repo at a time (single-path lock). Run this _before_ any branch-creation work — collision after `/create-branch` would orphan a branch.

```bash
# INPUTS, substituted into THIS block: {doc-directory} — this run's task or story directory;
# {start-fresh} — "yes" only when the operator chose "Start fresh" in Phase 0b for THIS
# document, otherwise "no". The block exits 1 on a collision: it is the HALT, not a hint at one.
LOCK=.claude/state/develop-pipeline.lock
SNAP=.claude/state/develop-pipeline.last-halt.json
DOC_DIR="{doc-directory}"
START_FRESH="{start-fresh}"
# An unsubstituted placeholder is a HALT, never a quiet "no": read as "no", a Start fresh the
# operator chose would be refused as a collision, and the run would not say why.
case "$DOC_DIR" in
  ""|*"{"*) echo "HALT: {doc-directory} was not substituted into this block (got '$DOC_DIR')"; exit 1 ;;
esac
case "$START_FRESH" in
  yes|no) ;;
  *) echo "HALT: {start-fresh} must be substituted with yes or no — the answer to Phase 0b's \"Start fresh\" question (got '$START_FRESH')"; exit 1 ;;
esac
if [ -f "$LOCK" ]; then
  LOCK_BRANCH=$(jq -r '.branch // ""' "$LOCK" 2>/dev/null)
  LOCK_DIR=$(jq -r '.task_or_story_directory // ""' "$LOCK" 2>/dev/null)
  LOCK_SKILL=$(jq -r '.skill // "develop-task"' "$LOCK" 2>/dev/null)
  LOCK_PAUSED=no
  jq -e '(.paused | type) == "object"' "$LOCK" >/dev/null 2>&1 && LOCK_PAUSED=yes
  if [ -n "$LOCK_BRANCH" ] && ! git show-ref --verify --quiet "refs/heads/$LOCK_BRANCH"; then
    echo "⚠️  stale pipeline lock: its branch '$LOCK_BRANCH' does not exist locally — removing it"
    rm -f "$LOCK"
  elif [ "$LOCK_PAUSED" = yes ] && [ "$LOCK_DIR" = "$DOC_DIR" ] && [ "$START_FRESH" = yes ]; then
    echo "the paused run for this document is being abandoned (Start fresh) — removing its lock and pause snapshot"
    rm -f "$LOCK"
    # An `if`, not `jq … && rm`: a snapshot with another reason would leave the block's exit
    # status at 1, and a caller reading that as the HALT would refuse a Start fresh that worked.
    if jq -e '.pause_reason == "precompact"' "$SNAP" >/dev/null 2>&1; then rm -f "$SNAP"; fi
  else
    echo "❌ Pipeline lock collision: another /develop-story or /develop-task pipeline is already active in this repo:"
    cat "$LOCK"
    if [ "$LOCK_PAUSED" = yes ]; then
      echo "That run is PAUSED (a context compaction stopped it); its lock is its live record."
      echo "  Resume it:   /$LOCK_SKILL $LOCK_DIR"
      echo "  Abandon it:  rm -f $LOCK"
    else
      echo "Resolve by completing or aborting the other run (and removing the lock) before continuing."
    fi
    exit 1
  fi
fi
```

Substitute both placeholders before running it: `{doc-directory}` is this run's task or story directory, and `{start-fresh}` is the answer kept from Phase 0b's previous-run question (`yes` only for "Start fresh"; `no` for a resume or when there was no previous run). The block refuses either one left unsubstituted.

If the block exits 1: **HALT immediately** — show the user its output and do NOT proceed to branch creation. A lock whose `branch` names no existing local branch is stale; the block warns and removes it, and the run proceeds.

**A lock that carries `paused`** (2026-11: the PreCompact hook keeps the lock and marks it instead of removing it) is a run stopped by a compaction, not one running now. It still collides — the exception is narrow, and the block above holds it:

- **This document, and the operator chose "Start fresh"** in Phase 0 — the paused run *is* the one being abandoned. The block removes the lock, and its pause snapshot only when that snapshot's `pause_reason` is `precompact`, then the run proceeds.
- **Another document** — the block HALTs and names the paused run: `/develop-<skill> <its task_or_story_directory>` resumes it, or the operator abandons it by removing the lock. Before 2026-11 the hook removed the lock at every pause, so a paused run of another item did not block a new one; it now does, because the lock is that run's live record.

---

> **Note (relocated):** the previous "Pre-flight Board Check" section has been removed. Tracker signalling no longer runs in Phase 0 — it now runs **after** branch + lock creation in this step (see "Signal Work Started" below). This avoids leaving the tracker stuck in `In Progress` if branch creation fails.

---

## Step 1: Stash, Create Story Branch, and Restore

Before invoking `/create-branch`, stash the implementation report to ensure a clean working directory:

#### develop-story

```bash
git stash push --include-untracked -m "develop-story: implementation report pre-branch" -- {implementation-report-path}
```

#### develop-task

```bash
git stash push --include-untracked -m "develop-task: implementation report pre-branch" -- {implementation-report-path}
```

### Invoke /create-branch

#### develop-story

Invoke the `/create-branch` skill with the story file path.

#### develop-task

Invoke the `/create-branch` skill with the task file path.

When `create-branch` asks which base branch to use, select the Q1 answer from Upfront Setup — do not prompt the user again.

- **develop-story**: Q1 answer is the branch chosen in Phase 0d (default `develop`)
- **develop-task**: Q1 answer is the branch chosen in Phase 0d

#### When the Q1 answer is an epic integration branch (develop-story only)

The Q1 answer may name a branch that **does not exist yet** — Phase 0d is deliberately side-effect-free,
so an epic integration branch chosen there has not been created. `/create-branch` Step 2b.5 creates it
from `develop` and pushes it before checking out a base; nothing extra is needed here.

Two consequences to verify after `/create-branch` returns:

```bash
git rev-parse --abbrev-ref HEAD                      # the STORY branch, not the epic branch
git rev-parse --abbrev-ref --symbolic-full-name @{u} # story branch tracks origin
```

If HEAD is the epic branch rather than the story branch, `/create-branch` stopped after creating the
integration branch — **HALT** and report it. Continuing would commit story work directly onto the epic
branch, which no PR would then isolate.

The integration branch must also exist on `origin` at this point. `/develop-batch` dispatches stories
into linked worktrees that cut from `origin/<base>`; a local-only integration branch makes every
subsequent story in the epic fail to branch, with an error that names the story rather than the real
cause. Verify once, cheaply:

```bash
git ls-remote --exit-code --heads origin "<epic-branch>" >/dev/null || echo "❌ integration branch not pushed"
```

### Restore the Stash (shared)

After `/create-branch` completes and the feature branch is checked out:

```bash
git stash pop
```

If stash pop fails, recover the report with:

```bash
git stash show -p stash@{0} | grep -A 9999 "^+++ b/{report-filename}" | tail -n +2 > {implementation-report-path}
git stash drop stash@{0}
```

If that also fails, run `git stash list` to find the stash index and `git stash show -p stash@{N}` to inspect it, then manually recreate the report file from the output. Log this in Decisions Log: "Implementation report stashed before branch creation, restored after (or manually recovered)."

---

## Post-Branch Steps (shared)

After the story branch is created:

- Record the branch name in the Decisions Log and in the **Branch** field of the Completion section
- Run `git log --oneline -1` to capture the initial commit hash; record it in the Pipeline Progress Notes: e.g. `Branch created at \`{hash}\``
- Update Pipeline Progress: ✅ 1. create-story-branch

---

## Write the Pipeline Lock File

Enables the PreCompact graceful-pause hook from this point onward. Collision was already checked above; the lock should not exist here.

Write the lock with the **file tool**, not a shell heredoc (`file-write-rules.md#the-rule`). Run
`mkdir -p .claude/state` and `date -u +%Y-%m-%dT%H:%M:%SZ` first, and put the printed timestamp in
`started_at`: the file tool does not expand `$(…)`, so the value is written in, never left as a
command.

#### develop-story

Write `.claude/state/develop-pipeline.lock` with this content (substitute every `{…}`):

```json
{
  "skill": "develop-story",
  "report_path": "{implementation-report-path}",
  "task_or_story_id": "{prd}.{epic}.{story}",
  "task_or_story_directory": "{story-directory}",
  "branch": "{branch-name}",
  "pr_url": "",
  "tracker": "{TRACKER}",
  "tracker_issue": "{TRACKER_ISSUE}",
  "current_step": 2,
  "started_at": "{the timestamp printed by date -u}"
}
```

The lock file is read by `.agents/skills/develop-story/scripts/on-precompact.sh` if compaction fires.

> ⚠️ **`current_step` is created at `2`, not `1`, and that is deliberate.** The field names the
> step that is **PENDING** — Step 1 has just finished by the time this lock is written, so the
> pending step is 2. This matches the Step Transition Protocol, which writes `{N+1}` after step N
> completes, and it is what `on-stop.sh` reads to decide which step to re-prompt. Creating it at
> `1` made the value mean "last completed step" here and "next pending step" everywhere else — one
> field, two conventions — and the Stop hook, having only one reader, skipped a step whenever it
> fired mid-step. Observed four times on one story before it was found.

#### develop-task

Write `.claude/state/develop-pipeline.lock` with this content (substitute every `{…}`):

```json
{
  "skill": "develop-task",
  "report_path": "{implementation-report-path}",
  "task_or_story_id": "{task_id}",
  "task_or_story_directory": "{task-directory}",
  "branch": "{branch-name}",
  "pr_url": "",
  "tracker": "{TRACKER}",
  "tracker_issue": "{TRACKER_ISSUE}",
  "current_step": 2,
  "started_at": "{the timestamp printed by date -u}"
}
```

The lock file is read by `.agents/skills/develop-task/scripts/on-precompact.sh` if compaction fires.

### Persist the resolved answers (shared)

Write §0d's answers into the lock the moment it exists, so a resume reuses them instead of asking
again (task.201). They live in the **lock**, not in an orchestrator's run state, because the lock is
what this pipeline's resume reads:

```bash
if [ -f .claude/state/pipeline-answers.json ]; then
  jq --slurpfile a .claude/state/pipeline-answers.json \
     '. + {answers: $a[0].answers, answer_sources: $a[0].sources, waiver: $a[0].waiver}' \
     .claude/state/develop-pipeline.lock > .claude/state/develop-pipeline.lock.tmp \
    && mv .claude/state/develop-pipeline.lock.tmp .claude/state/develop-pipeline.lock \
    && rm -f .claude/state/pipeline-answers.json
fi
```

`advance-pipeline-lock.sh` rewrites the lock with `jq` and `--restore` deletes only the halt/pause
fields and `waiting_on`, so `answers` survives every advance, pause and restore. The `waiver` written
is always the one §0d resolved: on a resume the resolver already carries the lock's waiver and its
approver forward, and when a resume withdraws a skip (the allow-list no longer lists it, or no one can
approve it) the resolved waiver is `null` — keeping the old one would demand a `WAIVED` gate for a
step that ran (gate 3, CR-1). A lock written before
task.201 has no `answers`; §0d then asks as it always did.

### Record when the PR opens (shared)

`pipeline.openPr` (`early`, the default, or `late`) is read **once**, here, and kept on the lock as
`open_pr`: the push scripts and every later step read the lock, so an edit to the configuration while a
run is going cannot switch its mode (task.394).

```bash
ENGINE=.agents/skills/{develop-story|develop-task|develop-bug}/references/ci-tree-equivalence.js
if RECORD=$(command node "$ENGINE" --push-policy 2>.claude/state/open-pr.err); then
  OPEN_PR=$(printf '%s' "$RECORD" | jq -r '.openPr // "early"')
elif grep -q 'openPr' skills-config.yaml 2>/dev/null; then
  echo "HALT: skills-config.yaml sets openPr and cannot be read: $(head -1 .claude/state/open-pr.err)"; exit 1
else
  echo "warning: the pipeline settings could not be read ($(head -1 .claude/state/open-pr.err)); openPr: early"
  OPEN_PR=early
fi
rm -f .claude/state/open-pr.err
jq --arg v "$OPEN_PR" '.open_pr = $v' .claude/state/develop-pipeline.lock > .claude/state/develop-pipeline.lock.tmp \
  && mv .claude/state/develop-pipeline.lock.tmp .claude/state/develop-pipeline.lock
echo "OPEN_PR=$OPEN_PR"
```

Under `late`, record in the Decisions Log: "openPr: late — the PR opens after the review loop passes."

### Shared note

From Step 2 onward, the per-step banner directive updates `current_step`. The step that opens the PR (Step 4, or the end of the QA loop under `openPr: late`) writes `pr_url`.

---

## Signal Work Started (mandatory — runs after lock written)

Now that the branch and lock both exist, signal the tracker. Execute the **0c-reg procedure** defined in `references/develop-pipeline-step-0-resolve-and-prepare.md` §"0c-reg. Signal Work Started" — both Jira and GitHub paths. The procedure body is unchanged; only the timing has moved here.

Rationale for the move:

- If branch creation fails, the tracker is **not** left stuck `In Progress` (previous behaviour leaked state on early HALT).
- The branch name passed in the comment body (`Pipeline started — branch: {branch-name}`) is now guaranteed to exist on the remote after Step 1.
- Failure semantics unchanged — every action remains non-blocking; warnings go to the Issues Log.

Run the procedure exactly once per pipeline. On resume, the resume-detector subagent's `summaries_seen` includes the post-condition log line; if absent and Step 1 is otherwise ✅, re-run the signal (idempotent — comment is benign duplicate, transition is no-op when already in target state).

---

## On Failure

Update Pipeline Progress ❌, log in Issues Log. **Do not commit the report** — no feature branch exists yet and committing on the base branch would pollute it. Save the report file to disk and tell the user its path so they can recover manually. Do **not** write the lock file (no branch = hook can't safely commit). Then HALT with the error details.
