---
name: develop-bug-step-0-resolve-bug
description: Phase 0 (resolve-and-prepare) for the develop-bug pipeline. Covers 0a bug-file resolution across the three modes (story/task/general), 0b pipeline lock state check, 0c upfront context reading + lite-mode detection, 0d upfront Q&A (branch model, base branch, PR target), 0e implementation report creation, and 0f pre-flight summary.
---

# Develop Bug Pipeline — Phase 0: Resolve & Prepare

Loaded by `/develop-bug` before Step 1. Run these sub-steps in order. Where a generic mechanic is identical to develop-task's, this document references the shared resource rather than duplicating it.

---

## 0a. Resolve the Bug File (three modes)

Accept any of: an absolute/relative bug file path, a bug directory, or a bare bug id. Dispatch a read-only Explore subagent (medium breadth) to resolve the file and detect its **mode** from the filename/location:

| Mode | Filename pattern | Location | `related` |
|------|------------------|----------|-----------|
| **story** | `story.{P}.{E}.{S}.bug.{n}.{name}.md` | co-located with the story file | link to parent story |
| **task** | `task.{id}.bug.{n}.{name}.md` | `docs/tasks/task.{id}.{name}/` | link to parent task |
| **general** | `bug.{N}.{name}.md` | `docs/bugs/bug.{N}.{name}/` | `None — cross-cutting` |

The subagent returns: absolute bug file path, bug directory, mode, **`{bug-prefix}`** and **`{bug-file-stem}`**. They are two different values and every consumer below names the one it means (TASK-125-BUG-18):

- `{bug-prefix}` is the **short id** — `story.8.5.3.bug.1`, `task.44.bug.2`, `bug.7` — what `bug-doc.js --file <bug> --json` reports as `bug_id`. It keys every artefact this pipeline *writes* beside the bug (the implementation report, the DoD that `/finalise --bug` writes as `${STEM}.dod.{N}.*`, the lock's `task_or_story_id`, the `docs({bug-prefix}):` commit scopes) — the same value `finalise` binds as `STEM`.
- `{bug-file-stem}` is the **full filename stem** before `.md` — `story.8.5.3.bug.1.cache-leak`, `task.44.bug.2.perf`, `bug.7.stale-token` — `bug-doc.js`'s `bug_stem`. It addresses the bug file itself (the `./{bug-file-stem}.md` links Step 7 writes).

Until task.125 this file defined `{bug-prefix}` as the full stem while `SKILL.md`, `finalise` and `bug-doc.js` meant the short id, so runs wrote `.implementation.` and `.review.` files in both shapes; readers of those artefacts accept both shapes for that reason, and new writers use the short id. Exclude any file whose name contains `.implementation.` or `.review.` (those are reports, not the bug).

**HALT** if no bug file resolves: `Bug file not found for "{input}". Provide a path to a story/task/general bug report, or file one first with /create-bug-report.`

Record in the Decisions Log: `Bug resolved: {path} (mode={mode}, prefix={bug-prefix})`.

---

## 0b. Pipeline Lock State Check

Check for an active pipeline lock (single-path lock, shared across develop-story/task/bug):

```bash
[ -f .claude/state/develop-pipeline.lock ] && cat .claude/state/develop-pipeline.lock
[ -f .claude/state/develop-pipeline.last-halt.json ] && cat .claude/state/develop-pipeline.last-halt.json
```

- **Active lock for THIS bug** (`task_or_story_id` matches `{bug-prefix}`) → this is a resume. Enter the Context Compression Recovery path in `SKILL.md` (Phase 0a/0b resume-detector) and continue from the recommended step. Do NOT re-run Phase 0d prompts.
- **Active lock for a DIFFERENT work item** → **HALT**: another pipeline is active; show the lock and instruct the user to finish/abort it first. A lock carrying `paused` (a compaction pause; since 2026-11 the PreCompact hook keeps the lock and marks it) is the same HALT: name the paused item — `/<its skill> <its task_or_story_directory>` resumes it — rather than treating it as a run in progress.
- **`last-halt.json` snapshot for this bug, no active lock** → branch on the halt state before calling `--restore` (see [`references/develop-pipeline-resume-contract.md`](develop-pipeline-resume-contract.md)):
  - **Step 7 DoD-gaps halt** (`halt_step` is `7` and the bug's newest `{bug-prefix}.dod.{N}.*.md` reads `**Final Status:** ❌ GAPS`): offer **"Re-enter verify loop" (Recommended)**, "Resume at Step 7 (document-only fix)", or "Start fresh". On **"Re-enter verify loop"**, run:
    ```bash
    bash .agents/skills/develop-bug/references/reenter-verify-after-finalise.sh "{bug-directory}" "{implementation-report-path}"
    ```
    The script measures committed non-docs code movement since the newest DoD commit and lowers `current_step` from 7 to 5 atomically, recording `verify_reentry` and updating `verify_cycle_limit` (never lowering it). On a `no-code-moved` refusal (document-only fix), resume at Step 7 with `advance-pipeline-lock.sh --restore --allow-dod-gaps "{bug-directory}"`. Never resume at Step 7 over `uncommitted-fix` or `git-unreadable`.
  - **Step 5 verify-loop limit halt** (`halt_step` is `5` and `halt_reason` matches `loop-limit`): offer **"Grant {k} more verify cycles" (Recommended, default k = 2)** alongside the halt message's options and "Start fresh". On accept, run:
    ```bash
    bash .agents/skills/develop-bug/references/grant-verify-cycles.sh "{bug-directory}" {k} --by "$(git config user.name)" "{implementation-report-path}"
    ```
    The script restores the lock from the halt snapshot, raises `verify_cycle_limit` (never lowering an existing limit), and appends `{added, limit, by, at}` to `verify_cycle_grants[]`. On resume inside Steps 5–6, reconstruct the next verify cycle number from the distinct `### Verify Cycle {N}` entries in the implementation report and read `verify_cycle_limit` from the lock.
  - **Any other halt snapshot** → offer "Resume from {halt_step}" (restoring via `advance-pipeline-lock.sh --restore "{bug-directory}"`) or "Start fresh" (fresh deletes the snapshot).
- **No lock, no snapshot** → fresh run; proceed to 0c.

The lock is created at the end of Step 1 (after the branch exists), not here.

---

## 0c. Read Bug Context + Lite-Mode Detection

Read the bug file frontmatter and body. Extract and record in the implementation report:

- `status` (bug lifecycle: `new | in-progress | ready-for-qa | closed | reopened`), `severity`, `priority`, `created`, `related`, `description`
- `github_issue` / `jira_key` if present (most general/story/task bugs have none — that is expected; `TRACKER_ISSUE` = empty then)
- Reproduction Steps, Expected vs Actual behaviour, the Criteria/Scope Violation section, and any existing Developer Fix Cycle iterations

**Status guards:**

| Bug `status` | Action |
|--------------|--------|
| `new` | Proceed. Step 2 will move it to `in-progress`. |
| `reopened` | Proceed — Step 3 appends a new iteration rather than starting Iteration 1. |
| `in-progress` | Proceed — a prior run may have started; resume-aware. |
| `ready-for-qa` | Proceed directly toward Steps 5–6 verification if a fix already exists; else re-verify the fix record. |
| `closed` | **HALT** — nothing to do. Report the existing `## Resolution Summary` to the user. |

**Lite-mode detection** (see [`references/develop-pipeline-lite-mode.md`](develop-pipeline-lite-mode.md) for the shared heuristic). For bugs, lite mode is allowed **only** when severity is `Minor`/`Trivial` AND priority is `Low`/`Medium`. `Blocker`/`Critical`/`Major` bugs always run full QA in Steps 5–6. Record the decision: `Lite mode: {on/off} — severity={severity}, priority={priority}`.

`TRACKER`/`VCS` are resolved via [`references/resolve-platform.sh`](resolve-platform.sh) (source it before any tracker branch).

---

## 0d. Upfront Prompts (AskUserQuestion)

Ask all branch decisions upfront, once, so Steps 1 and 4 run without further prompts. Each question carries an auto-derived **recommended** default (first option, labelled "(Recommended)").

**Q1 — Branch model.** Recommended default derived from the bug: **hotfix** only if the bug is explicitly a production regression (frontmatter/description says "production", "regression", "hotfix", or severity `Blocker` on a released area); otherwise **bugfix**.

- **Regular bugfix (Recommended, default)** → branch off `develop`, PR back to `develop`.
- **Production hotfix** → branch off `main`; PR merges to `main` (+ merge-back to `develop`); version tag on merge.

**Q2 — Base branch.** Auto-set from Q1: `develop` for bugfix, `main` for hotfix. Only surface as a question if the repo's default integration branch is non-standard; otherwise apply the Q1-derived value and log it.

**Q3 — PR target.** Auto-set from Q1: `develop` for bugfix, `main` for hotfix. This becomes `--base` in Step 4.

**Answer resolution — ask only what nothing answers (task.201).** The same contract as the story and
task pipelines' §0d, over this question set: **flag → recommendation → ask**, each flag validated
against the branch model. `--branch-model bugfix|hotfix` answers Q1, `--base` / `--target` answer Q2 /
Q3 (and must match the branch model, or the question is asked with the conflict stated), and
`--defaults` takes the Recommended option for every question still open. `--mode` and `--skip` are
**refused** here, with the reason: this pipeline has its own lite rule and no QA gate to hold a waiver.

```bash
mkdir -p .claude/state
command node .agents/skills/develop-bug/references/pipeline-answers.js resolve \
  --pipeline bug --args-stdin \
  --branch-model-derived "{Q1's Recommended option: bugfix or hotfix}" \
  --persisted-file .claude/state/develop-pipeline.lock \
  --invoker "$(git config user.name)" --json > .claude/state/pipeline-answers.json <<'ARGS' \
  || { echo "HALT: pipeline-answers.js could not resolve the up-front answers"; exit 1; }
{the skill's arguments, verbatim}
ARGS
jq -c '{answers, sources, questions: [.questions[].id], refused}' .claude/state/pipeline-answers.json
```

Ask exactly `questions[]` (with no flags that is Q1 alone; Q2 and Q3 report `derived-from-Q1` and are
set from the Q1 answer as above). Log every `refused[]` entry with its reason. Step 1 writes the answers
into the lock, so a resume asks nothing they settle.

Store the answers as `BRANCH_MODEL`, `BASE_BRANCH`, `PR_TARGET`. Log all three in the Decisions Log with each one's source (`flag`, `persisted`, `recommended`, `derived-from-Q1`, `asked`). An autonomous run (a batch or loop) passes `--defaults`, which records `recommended` per row — it never restates the answers in prose.

---

## 0e. Create the Implementation Report

Create a co-located implementation report `{bug-directory}/{bug-prefix}.implementation.{N}.{descriptive-name}.md` (N = next available; scan the bug dir). Seed it with:

```markdown
---
type: implementation-report
status: in-progress
bug: '{bug-prefix}'
mode: '{story|task|general}'
started: '{YYYY-MM-DDTHH:MM:SSZ}'
---

# Implementation Report — {bug-prefix}

**Started:** {timestamp}
**Finished:** —
**Final Status:** In Progress
**Branch model:** {BRANCH_MODEL} (base: {BASE_BRANCH}, PR target: {PR_TARGET})
**Severity / Priority:** {severity} / {priority}
**Lite mode:** {on|off}
**Fix Iterations:** 0

## Pipeline Progress

| Step | Skill | Status | Notes | Subagent summary ref | Completed (UTC) |
|------|-------|--------|-------|----------------------|-----------------|
| 1 | create-branch | ⏳ Pending | | | |
| 2 | review-bug | ⏳ Pending | | | |
| 3 | investigate-fix | ⏳ Pending | | | |
| 4 | create-pr | ⏳ Pending | | | |
| 5–6 | verify-fix loop | ⏳ Pending | | | |
| 7 | finalise-close | ⏳ Pending | | | |
| 8 | commit-changes | ⏳ Pending | | | |

## Decisions Log

- {timestamp} — Bug resolved: {path} (mode={mode})

## Issues Log

## Completion

**Branch:** —
**PR:** —
**DoD Summary:** —
```

The report is stashed around branch creation in Step 1 (see shared step-1) and committed in Step 8.

---

## 0f. Pre-flight Summary

Output a compact pre-flight banner and proceed straight into Step 1 (do NOT wait for user acknowledgement on a fresh run — the Phase 0d answers are the only interactive gate):

```
═══ DEVELOP-BUG PIPELINE: STEP 1/8 — CREATE BRANCH ═══
Bug:      {bug-prefix} ({mode}) — {severity}/{priority}
Model:    {BRANCH_MODEL} → base {BASE_BRANCH}, PR to {PR_TARGET}
Lite:     {on|off}
Report:   {report path}
```
