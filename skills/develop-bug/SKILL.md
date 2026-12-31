---
name: develop-bug
description: 'Automates the full end-to-end bug-fix lifecycle: takes an existing bug report and runs it from open to closed — create-branch → review-bug → investigate & fix → create-pr → verify & fix loop (up to 5 cycles) → finalise → commit-changes. Gates on a review-bug fix-readiness check (halts on a duplicate, already-fixed, or under-specified bug), then researches the root cause, reproduces, implements the fix plus a regression test, and writes the fix record (Investigation, Fix Implementation, QA Verification, Resolution Summary) back into the bug report file, closing the bug. Handles all three bug modes (story / task / general) and both branch models — a regular bugfix (off `develop`) or a production hotfix (off `main`). Crash-safe with resume; lite mode for low-severity bugs. Invoke with `/develop-bug [bug-file-path]` or "research and fix this bug end to end".'
invokes: [create-branch, review-bug, ensure-bug-jira-issue, ensure-bug-github-issue, develop, create-pr, qa-fix, finalise, commit-changes]
---

# Develop Bug — Automated Bug-Fix Lifecycle Orchestrator

This skill orchestrates the complete bug-fix lifecycle, calling each skill in sequence and maintaining an implementation report that records every significant decision and issue encountered along the way. It is the bug-anchored sibling of `develop-story` / `develop-task`: the **bug report file** is the primary input and the primary audit surface (in addition to the co-located implementation report).

The distinguishing gap this skill fills: no existing skill takes an open bug report all the way to a **closed, verified, documented** fix. `create-bug-report` creates the file; `qa-fix` writes an interim fix record but is PR-gated and stops at `ready-for-qa`. `develop-bug` runs the whole lifecycle and writes the `## Resolution Summary` that closes the bug.

## Setup — Pipeline Hooks (one-time, per project)

The pipeline runs hands-free when two Claude Code hooks (`PreCompact` for graceful pause; `Stop` for forced continuation) are registered in `.claude/settings.json`. **Strongly recommended** — without the `Stop` hook, the orchestrator relies on prose-level "never stop between steps" rules that have been observed to fail under context pressure.

**Install both with one command** (idempotent, preserves existing settings, `--dry-run` available):

```bash
bash .agents/skills/develop-bug/scripts/install-hooks.sh
```

The hooks are shared with `develop-story` / `develop-task` and are keyed off the pipeline lock's `skill` field — installing them once covers all three pipelines. **Full reference** — every hook, escape valves, interaction diagram, troubleshooting: [`references/develop-pipeline-hooks.md`](references/develop-pipeline-hooks.md). Deep PreCompact pause/resume semantics: [`references/develop-pipeline-pause.md`](references/develop-pipeline-pause.md). Lock-advance helper: [`references/advance-pipeline-lock.sh`](references/advance-pipeline-lock.sh).

Hooks noop outside pipeline runs — zero overhead when no `.claude/state/develop-pipeline.lock` is present.

## When to Use This Skill

- User says `/develop-bug <path>` or passes a bug report file path (`story.*.bug.*.md`, `task.*.bug.*.md`, or `docs/bugs/bug.*/bug.*.md`)
- User wants to research and fix a bug through the full automated pipeline without hand-holding each step
- User wants an audit trail of decisions made during bug investigation and the fix record written back into the bug file

**Do NOT use this skill to _file_ a bug** — that is `/create-bug-report`. `develop-bug` consumes a bug that already exists.

---

## Invocation Flags — Answer Up Front

`/develop-bug <path> [--defaults] [--branch-model bugfix|hotfix] [--base <branch>] [--target <branch>]`

- `--defaults` takes §0d's **(Recommended)** option for every question nothing else answers.
- `--branch-model` answers Q1; `--base` / `--target` must match it, or the question is asked with the
  conflict stated.
- `--mode` and `--skip` are refused here with the reason: this pipeline has its own lite rule and no QA
  gate to record a waiver in.

Resolution order: `references/develop-bug-step-0-resolve-bug.md` §0d. The engine it runs is
`references/pipeline-answers.js`.

---

## Phase 0: Resolve & Prepare

**Session Start (obs #157).** If the `observe-work` skill is installed and its Session Start Protocol has not run this session, run it now, once, before the first tool call below. Skip silently when the skill is not installed.

See [`references/develop-bug-step-0-resolve-bug.md`](references/develop-bug-step-0-resolve-bug.md) for the full resolve-and-prepare protocol: bug-file resolution across the three modes (0a), pipeline lock state check (0b), upfront context reading — severity/priority/status/related/reproduction, plus lite-mode detection (0c), upfront prompts via AskUserQuestion (0d — **Q1 branch model** bugfix-vs-hotfix, **Q2 base branch**, **Q3 PR target**, each with an auto-derived recommended option), implementation report creation (0e), and pre-flight summary (0f).

> The bug's **severity/priority** drives lite-mode detection and fix urgency; the bug's **mode** (story/task/general) drives where the fix record and parent linkage are written. Both are resolved here, once.

---

## Phase 1: Pipeline Execution

### Context Compression Recovery (CRITICAL — read this first)

If context was compressed while this pipeline was running (i.e., the conversation was summarized and you are now resuming), follow this sequence exactly — do not improvise:

**Step 0 — Re-read the full skill file before anything else:**

```bash
# The skill instructions in the system reminder are TRUNCATED after compression.
# Improvising steps from memory produces wrong artifacts and misses required invocations.
cat .agents/skills/develop-bug/SKILL.md
```

Output: "⚠️ Context recovery — re-reading full skill file before resuming."

**Step 0-lock — Restore the lock if a HALT removed it (task.124, obs #123):**

**After a `🛑 PIPELINE-PAUSE-SIGNAL` the lock is kept** (2026-11): the PreCompact hook marks it `paused` instead of removing it, and the paused step's first lock call (`advance-pipeline-lock.sh <N>`, `set-waiting-on.sh`) clears the mark and re-arms the `Stop` hook — a session carrying on after a compaction needs nothing from this paragraph. Every terminal HALT **removes the lock**. A session that continues in place after a HALT — this one, if you are reading this after a HALT rather than after a fresh `/develop-bug` invocation — has no step that puts it back: Step 1 is the lock's only ordinary writer and a resume skips it. Without the lock every `advance-pipeline-lock.sh <n>` below is an error (no longer a silent no-op) and the `Stop` hook is inert. When resume contract § Restore the lock (both resume paths) says the restore runs here — and only then — run this **before** any step advances:

```bash
bash .agents/skills/develop-bug/references/advance-pipeline-lock.sh --restore {bug-directory}
```

It rebuilds the lock from the halt snapshot (`.claude/state/develop-pipeline.last-halt.json`) or an orphaned `.lock.pausing.<pid>` claim — newest candidate **for this document** wins; one for another document is refused — keeps `current_step` at the halted step, strips the halt/pause fields and any `waiting_on`, and consumes the candidates. **The same call belongs on the re-invocation path**: Phase 0b's "Resume from last completed step" also skips Step 1, so when the detector's `source` is `halt_snapshot` or `orphaned_claim` and resume contract § Restore the lock (both resume paths) says the restore runs there, run `--restore {bug-directory}` before Phase 0b verification (step-0 §0b Shared Resume Logic; task.124 QA cycle 2, CR-2). Which snapshots restore and which wait is that section's to say; this paragraph carries no copy of the rule (task.130). "lock present — nothing to restore" (exit 0) means the lock survived and nothing was needed; "lock present and paused — pause cleared in place" (exit 0) means it survived a compaction pause, and the mark is now gone. Exit 1 with "no halt snapshot … and no orphaned claim" means there is nothing to restore from: treat the run as Phase 0b's fresh-start case. Exit 1 with `legacy-snapshot: …` is a **different** state — a pre-task.123 snapshot with no directory that the helper refuses to guess about; restore it deliberately with `--restore --accept-legacy` or delete it (hooks reference, troubleshooting), never a fresh start.

**Step 0a — Dispatch stale-context detector:**

Dispatch a read-only Explore subagent using [`references/pipeline-resume-detector-prompt.md`](references/pipeline-resume-detector-prompt.md). The subagent reads `.claude/state/develop-pipeline.lock`, lists `.summaries/step-*.json` in the bug directory, and diffs artifact mtimes. It returns `recommended_step`, `deltas_since_pause`, and `blocking_issues`. Surface its output and wait for confirmation. If `blocking_issues` is non-empty: **HALT**. See [`references/develop-pipeline-resume-contract.md`](references/develop-pipeline-resume-contract.md) — Phase 0a. Stale snapshots the detector reports (a `deltas_since_pause` object whose `concern` is exactly `stale-snapshot: PR merged` — the two `stale-snapshot check skipped …` notes share the prefix and are never deleted on) are deleted **here**, by the orchestrator, and verified absent before Phase 0b — the loop is the resume contract § Consume Output; do not copy it (task.130).

**Step 1 — Recover pipeline state from the implementation report:**

```bash
# Either shape a run has written: `{bug-prefix}.implementation.*.md` (the prefix
# this skill specifies) or `{bug-prefix}.{name}.implementation.*.md` (the full
# filename stem earlier runs used). `find -name` with quoted patterns rather than
# two globs: zsh aborts a command whose glob matches nothing, and one of the two
# shapes is always absent (TASK-125-BUG-13).
# Ordered by the report NUMBER, not the path: with both shapes on disk a plain sort
# picks an older full-stem report over a newer short one (TASK-125-BUG-14).
find {bug-directory} -maxdepth 1 \( -name "{bug-prefix}.implementation.*.md" -o -name "{bug-prefix}.*.implementation.*.md" \) 2>/dev/null \
  | sed -E 's/^(.*\.implementation\.)([0-9]+)(\..*)$/\2 \1\2\3/' | sort -n | tail -1 | cut -d' ' -f2-
```

1. Read the implementation report. Find the last ✅ step in the Pipeline Progress table.
   **Exception — a record at step 8 (read before items 2–4, which it overrides).** When the lock's `current_step` (surviving or restored) or the snapshot's `halt_step` is 8, the Step 8 row is not evidence and items 2–3 do not verify it: the record means Step 8's Completion Checklist had not passed, and the detector recommends 8 for it. Resume from the first unfinished row at or below Step 7 if there is one (`/finalise` moves the lock to 8 on an accepted DoD, before Step 7's tail completes); that row wins over `recommended_step` 8. Otherwise re-run Step 8 from the start, whatever the Step 8 row says (`references/develop-pipeline-resume-contract.md` Phase 0b states the rule once).
2. **Verify each ✅ step's artifact exists up to `recommended_step - 1`** (see [`references/develop-pipeline-resume-contract.md`](references/develop-pipeline-resume-contract.md) — Phase 0b). Steps at or after `recommended_step` are treated as ⏳ Pending.
3. Output: "⚠️ Context recovery — last verified step: Step {recommended_step - 1}. Resuming from recommended step {recommended_step}."
4. Continue from `recommended_step` — do NOT re-run verified steps, do NOT skip pending steps. For a record at step 8, the exception under item 1 names the step. **Past Step 2, first ask whether Step 2b ran** — the lock's `tracker_step` and `tracker_issue`, read by the resume contract's § develop-bug Step 2b re-entry, which states the six states and the rule once. When it did not, run 2b before `recommended_step`.

**This recovery is mandatory even if the user did not explicitly re-invoke `/develop-bug`.** If you are in a conversation where `develop-bug` was previously running and context was then compressed, you are still the develop-bug orchestrator and must complete all remaining steps. A summary saying "next step: create-pr" means Step 4 is next, and Steps 5–8 still follow.

### Graceful Pause on Imminent Compaction (CRITICAL — read this second)

This complements the recovery above. **Pre**-compaction graceful pause requires the `PreCompact` hook (see Setup). When the hook fires it appends a "Pipeline Paused" entry to the report, commits it (pushed only under `pipeline.pushRecordCommits: eager`), posts a PR/issue comment (all best-effort), **keeps** the lock and marks it `paused` (2026-11; the `Stop` hook allows the halt while the mark is set), and emits `🛑 PIPELINE-PAUSE-SIGNAL` as a `<system-reminder>`.

**When you observe `🛑 PIPELINE-PAUSE-SIGNAL`:**

1. **Stop everything.** Do not invoke any sub-skill. Do not edit the report (the hook already did).
2. **Output the pause banner**: `═══ DEVELOP-BUG PIPELINE: PAUSED — CONTEXT COMPACTION IMMINENT ═══`
3. **Output the user-facing summary** using the template in the signal's `additionalContext`. Repeat the two comment outcomes the signal reports (`PR comment:` / `Tracker issue comment:`) verbatim — `deferred` means the consumer's `access.tracker` held, `no-credentials` on a Jira issue means the Jira side was not commented on.
4. **HALT.** On next `/develop-bug <path>`, Phase 0b detects the paused run, clears the mark (`--restore {bug-directory}`) and resumes cleanly. If instead the session **continues in place** after the compaction, carry on with the paused step: its first lock call clears the mark — the signal's own summary names `advance-pipeline-lock.sh <N>`.

For the full lock-file format, hook contract, and half-done step recovery semantics, see [`references/develop-pipeline-pause.md`](references/develop-pipeline-pause.md).

### Context Management Rule (CRITICAL)

After EVERY step completes, before moving to the next step:

1. Retain only: step outcome (pass/fail), key decisions made, file paths of artifacts produced
2. Release all intermediate file contents from active consideration
3. Summarize the step result in ≤5 bullet points in the implementation report, then treat the step as closed

When a step dispatches subagents, persist their summaries per [`references/subagent-summary-artifact.md`](references/subagent-summary-artifact.md) and update the report's `Subagent summary ref` column in the same write.

**Never stop between steps.** This pipeline runs hands-free from Step 1 to Step 8. Never output a "done" message and stop unless a step explicitly results in HALT or the pipeline has reached Step 8. Completing Step 4 (create-pr) is NOT a terminal state — Step 5 must follow immediately.

**Step Transition Protocol (mandatory — prevents orchestrator stalls).**

> ```
> SUB-SKILL RETURNS → [Bash advance] → [Edit ✅] → [Status + Banner] → [Skill]
>                          ↑
>                FIRST. ALWAYS. NO PROSE BEFORE.
> ```

Every step ends with the same four actions, executed _in order, with no text output between them_:

1. **Bash tool call** advancing the lock to the next step: `bash .agents/skills/develop-bug/references/advance-pipeline-lock.sh {N+1}`. **This must be the first call** — it anchors the orchestrator into "still working" mode and signals the `Stop` hook that the pipeline advanced. After Step 8, issue `--complete` instead of a number (a numeric advance with no lock is an error): Step 8's Completion Checklist already ran `--complete` as its last action, so this one is a no-op — the helper exits 0 when there is no lock (task 161). Idempotent — a sub-skill normally self-advances the lock, so this re-advance noops. **Except after Step 7: read its outcome first.** Run Step 7's completion check before this call, and issue `8` only when `/finalise --bug` returned no gaps. On a gaps outcome the step HALTs with the lock at 7, where `/finalise` held it; a numeric `8` here would undo that hold and the resume would read Step 7 as done (task 222).
2. **Edit the implementation report** Pipeline Progress row for the just-completed step (`✅ Done`) — and, when its `Completed (UTC)` cell is empty, write `date -u +%Y-%m-%dT%H:%MZ` into it; a resumed step keeps the time it first finished, so never overwrite a filled cell (task.201); every other time written into the report (a Notes cell, a Decisions Log entry) comes from `date -u` or a completion notice's `duration_ms`, else `(not measured)` (obs #6) — then **read it back**. **After Step 8 this edit is a no-op:** Step 8 set its own row to `✅ Done` before its commit (step-8 doc § Final Implementation Report Update), and the Completion Checklist's check 5 has already required a clean tree, so any change here would be uncommitted dirt. Confirm the row is finished by check 4's own test (its Status cell starts with `✅`, or reads `⏭️ Skipped`) and change nothing (task 160). A row that fails that test after Step 8 is a **HALT, not an edit**: the Completion Checklist should have refused it, so something wrote the report after the checklist ran. The read-back is lint call site (1) of the four the report-lint contract names, and it is a tool call, not prose:

   ```bash
   command node .agents/skills/develop-bug/references/report-lint.js --file "{implementation-report-path}" --json; rc=$?
   case $rc in
     0) ;;
     1) echo "HALT: report failed lint — the Edit above corrupted it; repair by hand (see the problems listed), nothing has been committed"; exit 1 ;;
     2) echo "HALT: report-lint usage error (rc 2) — the call site is wrong, not the report; causes: develop-pipeline-step-8-commit.md § report-lint usage error"; exit 1 ;;
     *) echo "HALT: report-lint.js not runnable (rc $rc) — check the bundled path"; exit 1 ;;
   esac
   ```

   A `problems` result is a HALT with nothing committed — the protocol edits, it does not commit, so the corruption is caught where the Edit introduced it rather than at the next commit boundary. task.117's report was doubled and spliced mid-line by exactly such an Edit and shipped in the HALT commit because nothing read it back (obs #115). The linter never repairs.
3. **Emit the Remaining Work Status block, then the Step {N+1} banner** (or the Phase 2 Completion banner if N=8) — one contiguous output, nothing between them:

   ```
   ═══ REMAINING WORK STATUS ═══
   Pipeline position:  Step {N}/8 — {STEP-NAME} ✅ complete

   Pipeline steps still ahead:
     - Step {N+1}: {name}
     - ...
     - Step 8: commit-changes + push

   ═══ DEVELOP-BUG PIPELINE: STEP {N+1}/8 — {STEP-NAME} ═══
   ```

   The status block is **required at every transition**, not optional garnish — it is what makes pipeline position legible after compaction and to a user reading the log later. Canonical format, the other firing points (each continuing develop-loop iteration, each QA/verify cycle, every HALT) and the "Remaining fix phases" middle block that shows while Step 3 is open: [`references/develop-pipeline-remaining-work-banner.md`](references/develop-pipeline-remaining-work-banner.md).
4. **Invoke the next sub-skill** via the Skill tool in the same assistant turn. Do NOT pause for user acknowledgement, do NOT summarise progress, do NOT print "Returning to orchestrator". **Then check what loaded**: the Skill result's `Base directory for this skill:` line must name this repository's copy. Run `references/skill-resolution.js` as [`references/skill-resolution.md#after-every-load`](references/skill-resolution.md#after-every-load) sets out, before acting on the loaded text; on `shadowed`, follow `.agents/skills/<name>/SKILL.md` instead and log it.

Two structural defences back this up: each pipeline sub-skill self-advances the lock as its last inline action; and the `Stop` hook re-prompts the orchestrator if it tries to stop mid-pipeline.

**Step banners (required).** Before starting each step, output: `═══ DEVELOP-BUG PIPELINE: STEP {N}/8 — {STEP-NAME} ═══`

**Lock file `current_step` update (required, Steps 2–8).** Per the Step Transition Protocol, this is **action #1** — the first tool call after a sub-skill returns (after Step 7, only once `/finalise --bug` returned no gaps; see action 1):

```bash
bash .agents/skills/develop-bug/references/advance-pipeline-lock.sh {N+1}
```

For Step 8 → completion: `... advance-pipeline-lock.sh --complete` — a no-op by then, because Step 8 already ran it as its Completion Checklist's last action, after checks 2–5 passed (task 161). Skip this for Step 1 (the lock is created at the _end_ of Step 1, after the branch exists).

After each step: update the Pipeline Progress table (✅ Done / ❌ Failed / ⚠️ Needs Attention / ⏸️ Paused) and log decisions before moving on. After Step 8 this is a no-op — Step 8 set its own row before its commit; see the Step Transition Protocol, action 2.

### The 8 Steps

| Step | Name                                    | Reference                                                                                              |
| ---- | --------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1    | **Create Branch**                       | shared step-1 (see §"Step 1" below) + branch-model deltas                                              |
| 2    | **Review Bug** (+ 2b: open the tracker issue) | [`references/develop-bug-step-2-review.md`](references/develop-bug-step-2-review.md); 2b in §"Step 2b" below |
| 3    | **Investigate & Fix** (reproduce + fix) | [`references/develop-bug-step-3-investigate-fix.md`](references/develop-bug-step-3-investigate-fix.md) |
| 4    | **Create PR**                           | shared step-4 (see §"Step 4" below) + branch-model deltas                                              |
| 5–6  | **Verify & Fix Loop**                   | [`references/develop-bug-step-5-6-verify-loop.md`](references/develop-bug-step-5-6-verify-loop.md)     |
| 7    | **Finalise & Close Bug**                | [`references/develop-bug-step-7-close-bug.md`](references/develop-bug-step-7-close-bug.md)             |
| 8    | **Commit Changes**                      | shared step-8 (see §"Step 8" below)                                                                    |

### Step 1: Create Branch

Follow the generic mechanics in [`references/develop-pipeline-step-1-create-branch.md`](references/develop-pipeline-step-1-create-branch.md) (use the **develop-task variant** for stash/restore, lock-collision, post-branch, and lock-file creation), with these **bug substitutions**:

- **work item** = the bug file; **work-item dir** = the bug directory; **id** = the bug prefix (`story.{P}.{E}.{S}.bug.{n}` / `task.{id}.bug.{n}` / `bug.{N}`).
- **Branch base and type** come from Phase 0d:
  - **Bugfix** (default) → invoke `/create-branch` with the bug file; select `develop` as the base when asked (Q2 answer). The branch is `bugfix/{bug file stem}` (create-branch's **Bugfix** row, e.g. `bugfix/task.110.bug.1.whitelist-admits-mutating-shapes`): never a shortened or re-separated form.
  - **Hotfix** (Q1 = production hotfix) → invoke `/create-branch --hotfix v{X.Y.Z}` (branch off `main`). The version is the Q-derived next patch; if unknown, ask once during Step 1.
- **No push.** Decline `/create-branch`'s optional push (its "Push Branch (Optional)" step). Step 2 may halt, and a halted bug branch stays local, holding `review-bug`'s report; Step 2b pushes it once the bug is ready to fix. This holds under `openPr: late` too: the HALT's `push-held.sh` keeps a bug branch local until Step 2b has run.
- **No tracker write.** Step 1 creates no tracker issue and signals nothing: both wait for Step 2's READY TO FIX, in Step 2b. A bug that is already fixed, a duplicate, or under-specified then leaves no issue to close, no card to move back and no pushed branch to delete (obs #220 — bug.16's run opened issue #522 and moved its card to in-progress for a bug `review-bug` then found STALE).
- **Lock file**: write `"skill": "develop-bug"`, `"task_or_story_id": "{bug-prefix}"`, `"task_or_story_directory": "{bug-directory}"`, `"tracker_issue": ""`, with **no** `tracker_step` field — Step 2b writes both. The lock is read by `.agents/skills/develop-bug/scripts/on-precompact.sh`, which posts no pause comment while `tracker_issue` is empty.

### Step 2: Review Bug

See [`references/develop-bug-step-2-review.md`](references/develop-bug-step-2-review.md): invoke `/review-bug` in **validate-and-apply** mode against the bug file. review-bug checks fix-readiness — template/frontmatter compliance, reproducibility _from the report_, severity/priority correctness, mode/linkage — and runs two read-only pre-pass scans (duplicate; already-fixed/stale). Gate on its recommendation: **READY TO FIX** → Step 2b, then Step 3; **NEEDS DETAIL** (after auto-applied fixes), **DUPLICATE**, or **STALE (already fixed)** → **HALT** and surface, naming the local bug branch and the review report. Nothing was pushed or posted, and the halt deletes nothing: the branch holds the report that is the verdict's evidence, so keeping or deleting it is the operator's call. This is the bug analogue of `develop-task` Step 2 (review-task) and mirrors its NEEDS-REVISION halt.

### Step 2b: Open the Tracker Issue

Runs once, after Step 2 returns **READY TO FIX** and before Step 3 — never on a halt. It is the tail of Step 2, not a step of its own: the lock moves `2 → 3` when it finishes, and the 8-step numbering is unchanged.

1. **Push the branch**: `git push -u origin HEAD`. Step 1 deferred it; the work-started comment names the branch, so it must exist on the remote first.
2. **Ensure a tracker issue.** Branch on `TRACKER`:
   - `TRACKER=jira` → invoke `ensure-bug-jira-issue` with `BUG_FILE_PATH={bug file}`. On return `BUG_JIRA_KEY` is a key or empty.
   - `TRACKER=github` → invoke `ensure-bug-github-issue` with `BUG_FILE_PATH={bug file}`. On return `BUG_ISSUE_NUM` is a number or empty.

   Set `TRACKER_ISSUE` to whichever came back. **Non-blocking**: an empty return is a degraded run, not a halt — the create may have failed, or been *deferred* by a restricted `access.tracker`, in which case the handover checklist carries the action and the next run converges. Never invent a placeholder key or number: a wrong one defeats the dedup search that stops the next run creating a duplicate. A bug that already carries `github_issue`/`jira_key` returns that issue (the sub-routines dedup on the frontmatter first), so moving the call here changes when it runs, not what it creates.

   This used to read *"most general/story/task bugs will not [have a tracker issue] — skip silently when empty"*. That described the gap rather than a design choice: there was no bug equivalent of `sync-jira-*`/`sync-github-*`, so bug cards were only ever created by hand through the generic `/create-issue` path — with no link embedding and no parent linkage. The sub-routines above close it.
3. **Record it on the lock — one write, both fields:**

   ```bash
   # INPUT: {TRACKER_ISSUE}, substituted — the key or number item 2 returned, or empty.
   LOCK=.claude/state/develop-pipeline.lock
   TMP=$(mktemp "$LOCK.XXXXXX") || { echo "HALT: cannot write the lock"; exit 1; }
   jq --arg t "{TRACKER_ISSUE}" '.tracker_issue = $t | .tracker_step = "opened"' "$LOCK" > "$TMP" \
     && mv "$TMP" "$LOCK" \
     || { rm -f "$TMP"; echo "HALT: the lock was not updated with tracker_issue"; exit 1; }
   ```

   `tracker_step: "opened"` is what tells a resume that this step ran, **including** when it returned no issue: a resume that read only `tracker_issue` could not tell "2b has not run" from "2b ran and the create was deferred", and would re-run the create on every resume. The six resume states are the resume contract's § develop-bug Step 2b re-entry.
4. **Signal Work Started** (`references/develop-pipeline-step-0-resolve-and-prepare.md` §"0c-reg. Signal Work Started"): runs when `TRACKER_ISSUE` is non-empty, which is the normal case. Skip silently when empty.

### Step 3: Investigate & Fix (reproduce + fix)

> **Bug reports use `## Status History`, not a Change Log.** They are the one document type
> deliberately excluded from the canonical Change Log — the per-iteration record this step already
> writes is richer than a log row, and adding a second history would mean maintaining two. Nothing
> in this pipeline appends a Change Log row to a bug file. See
> [document-change-log.md](references/document-change-log.md) §Exclusions.

See [`references/develop-bug-step-3-investigate-fix.md`](references/develop-bug-step-3-investigate-fix.md): set bug status `new → in-progress` and open `### Iteration 1`; **reproduce** the failure (run the failing test / repro, establishing the fails-without property) and **locate the root cause** via Explore; implement the fix + a **regression test that fails without the fix** (a fix that widens what a shared parser accepts also audits every importer that writes from its output: item 4 in that file) → write **Investigation** and **Fix Implementation** into the bug's Developer Fix Cycle → add a Status History row → set bug status `ready-for-qa`. **General bug:** every status write here (`in-progress`, `ready-for-qa`) is mirrored into the `docs/bugs/bug-registry.md` row's Status cell by `node .agents/skills/develop-bug/references/registry-tick.js --bug-status --file "{bug-file}" --json`, which reads the registry's vocabulary and answers `not-a-general-bug` for a story or task bug — the row is a second copy of the status and a consumer drift guard compares the two on every push, so a file that moves without its row is a red `guards` lane from the first code push to the close commit (three occurrences before this rule). Same rule at `reopened` (Step 5–6) and `closed` (Step 7). Bounded loop + test-failure triage as in [`references/develop-pipeline-step-3-develop-loop.md`](references/develop-pipeline-step-3-develop-loop.md). If the bug proves **not reproducible** here (despite review-bug passing), HALT — do not fabricate a fix.

### Step 4: Create PR

Follow the generic mechanics in [`references/develop-pipeline-step-4-create-pr.md`](references/develop-pipeline-step-4-create-pr.md) (**develop-task variant**: scope staging, pre-flight guard, leak check), with these **bug substitutions**:

- `--base {Q3_answer}`: `develop` for a bugfix; `main` for a hotfix.
- `--issue`: pass `${TRACKER_ISSUE}` when it is non-empty and `TRACKER=github`; omit otherwise. Step 2b ensures the issue, so a bug normally has one — an empty value means the create failed or was deferred, not that bugs do not get issues.
- **Hotfix note**: a hotfix PR targets `main`. After merge, the fix must also land on `develop` — record this in the implementation report's Issues Log as a follow-up (`hotfix: merge-back to develop required`) so it is not lost. The version tag is created by the human/release process on merge to `main`.
- **`pipeline.openPr: late`** (lock `open_pr`): Step 4 commits and stops there, exactly as the shared step file says — no readiness run, no push, no PR. Step 2b's push of the branch is unchanged: it carries review records only.

### Step 5–6: Verify & Fix Loop

See [`references/develop-bug-step-5-6-verify-loop.md`](references/develop-bug-step-5-6-verify-loop.md): QA verifies the **bug scenario is gone** and no regressions were introduced. On PASS → write the **QA Verification (✅ Fixed)** subsection into the current iteration and mark the bug for close. On FAIL → write `#### QA Verification` (`**Decision**: Reopened`) on the current iteration, **reopen** (`status: reopened`), append `### Iteration N+1` with `#### Re-Investigation`, invoke `/qa-fix` (a PR now exists, so qa-fix's bug-update machinery applies cleanly), commit per cycle (pushed unless `push-policy.sh` answers `defer`). Defaults to 5 cycles (`verify_cycle_limit` in the lock, default 5); owner-granted extensions are recorded via [`references/grant-verify-cycles.sh`](references/grant-verify-cycles.sh) (bundled as `references/grant-verify-cycles.sh`), and returning from a `/finalise --bug` DoD-gaps halt after a code change goes through [`references/reenter-verify-after-finalise.sh`](references/reenter-verify-after-finalise.sh) (bundled as `references/reenter-verify-after-finalise.sh`). Step 3a's fast gate is classified by
`references/fast-gate-outcome.sh` — not measured or attributable — and only an attributable red
re-enters the fix loop (task.238).

### Step 7: Finalise & Close Bug

See [`references/develop-bug-step-7-close-bug.md`](references/develop-bug-step-7-close-bug.md): invoke `/finalise --bug` against the bug file for the fix-evidence DoD (the mode skips the Change Log row, `status: accepted` and the sprint review by a list stated once in `finalise`), then run the **bug-close routine** — write `## Resolution Summary` (Final Status, Total Iterations, Time to Resolution, Final Fix Details, Lessons Learned), set bug frontmatter `status: closed` + body `**Status:** ✅ Closed`, add the final Status History row, and update parent linkage per mode:

- **Story bug** → move the bug to **Closed Bugs** in the parent story's `## Bug Reports`; if it was the parent's only open bug, restore the parent story status from `Reopened`.
- **Task bug** → mark the bug ✅ Closed in the parent task's Bug Reports list.
- **General bug** → set the `docs/bugs/bug-registry.md` row to `closed` with the same `registry-tick.js --bug-status` call (commit the registry bump atomically with the bug file) — the last of the row's mirrored writes; Steps 3 and 5–6 already moved it through `in-progress` / `ready-for-qa` / `reopened`.

**Lite mode applies to Step 5 only.** Step 7 (finalise + Resolution Summary + parent/registry update + any tracker close) runs in full in every mode.

### Step 8: Commit Changes

Follow [`references/develop-pipeline-step-8-commit.md`](references/develop-pipeline-step-8-commit.md) with **work-item dir = bug directory** and **`{extra-scope-paths}` = `docs/bugs/bug-registry.md` for a general bug** (Step 7 B3 edits that row, outside the bug directory; empty for a story or task bug): final implementation-report update (Finished, Final Status, QA/fix iterations, Completion Summary, and every Pipeline Progress row ✅ **including Step 8's own**, all before the commit — nothing edits the report after it), `/commit-changes --scope {bug-directory}` (plus `--scope docs/bugs/bug-registry.md` for a general bug), final push, and the Step 8 Completion Checklist, whose last action (`advance-pipeline-lock.sh --complete`, once checks 2–5 pass) removes the lock.

---

## Phase 2: Completion

Output the final status:

```
✅ Bug Fix Complete

Bug:                   {bug filename}
Mode:                  {story | task | general}
Branch:                {branch name}  ({bugfix → develop | hotfix → main})
PR:                    {PR URL}
Fix Iterations:        {N}
Bug Status:            closed
Implementation Report: {report file path}

All pipeline steps completed. The bug is fixed, verified, and closed, with the fix record written into the bug report.
```

For any other halt:

```
⚠️ Bug Fix Paused — Human Input Required

Bug:                   {bug filename}
Paused at:             Step {N} — {step name}
Reason:                {concise reason}
Implementation Report: {report file path}

The implementation report has a full account of what was completed and what needs attention.
```

---

## Autonomous Decision Defaults

Every default applied must be recorded in the Decisions Log. See [`references/develop-pipeline-autonomous-defaults.md`](references/develop-pipeline-autonomous-defaults.md) for the shared autonomous-mode default-behavior table.

### Skill-specific defaults (develop-bug only)

| Situation                                                                        | Default                                                                                                                                                    |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| review-bug (Step 2) returns **READY TO FIX**                                     | Run Step 2b (push, open the tracker issue, signal work started), then proceed to Step 3 autonomously.                                                     |
| review-bug returns **NEEDS DETAIL** after auto-applying critical+important fixes | **HALT** — the report lacks reproducibility detail only a human can supply. Name the local bug branch and the review report; nothing was pushed or posted. |
| review-bug returns **DUPLICATE**                                                 | **HALT** — surface the duplicate; do not fix. Name the local bug branch and the review report; nothing was pushed or posted.                              |
| review-bug returns **STALE (already fixed)**                                     | **HALT** — recommend closing the bug; do not fabricate a fix. Name the local bug branch and the review report; nothing was pushed or posted.             |
| Bug proves not reproducible in Step 3                                            | **HALT** — do not fabricate a fix for a bug you cannot reproduce. Surface the reproduction attempt to the user.                                            |
| Bug severity `Blocker`/`Critical`                                                | Never run in lite mode — full QA verification in Steps 5–6 regardless of size.                                                                             |
| Branch model ambiguous (Phase 0d Q1)                                             | Default **bugfix off `develop`**. Choose hotfix only when the bug is explicitly a production regression (frontmatter/desc says so) or the user selects it. |
| Bug already `closed` at Phase 0                                                  | HALT — nothing to do; report the existing Resolution Summary to the user.                                                                                  |
| The bug still fails on the last of `MAX_ITER` verify gates (default 5 from lock `verify_cycle_limit`; qa-fix ran at most `MAX_ITER − 1` times) | HALT — escalate; the fix approach is not converging. Offer `grant-verify-cycles.sh` on resume if the owner grants extra cycles. |

If a situation arises that is not in this table or the shared defaults table and the stakes are non-trivial, **HALT and ask the user**. Log the question and the answer in the Decisions Log.

---

## Error Recovery Principles

- **Never silently continue past a failed step.** Every failure is logged and surfaced.
- **Always use `/commit-changes` to commit** — never raw `git commit`.
- **Commit the report before any halt.** Invoke `/commit-changes` for the report before surfacing any HALT so the audit trail is in git even when the pipeline doesn't complete — and **lint it first** (call site (2) of four): `command node .agents/skills/develop-bug/references/report-lint.js --file "{implementation-report-path}" --json; rc=$?; case $rc in 0) ;; 1) echo "⚠️ report failed lint — HALT commit skipped; repair {implementation-report-path} by hand" ;; 2) echo "⚠️ report-lint usage error (rc 2) — the call site is wrong, not the report; causes: develop-pipeline-step-8-commit.md § report-lint usage error; HALT commit skipped" ;; *) echo "⚠️ report-lint.js not runnable (rc $rc) — HALT commit skipped" ;; esac`. A report that fails the linter is **not committed** by this rule, and the HALT **still proceeds** to the snapshot and lock removal below — the same decision the PreCompact hook makes, because the snapshot and the lock removal are what resume depends on and a lint failure must not strand the lock (task.124 QA cycle 2, CR-5). The corruption stays in the working tree, named, for a human to repair before the next commit. The HALT commit is the one most likely to carry a half-written report, because it is written under the pressure that caused the halt.
- **Every push asks `push-policy.sh` first.** A commit with code is pushed at once; a record-only commit rides the next push, unless a step that reads the remote runs first or the run ends. The script's site table is the contract; no step decides for itself, and a `defer` is logged in the Decisions Log with the site that deferred. `pipeline.pushRecordCommits: eager` restores a push after every commit. The script: `references/push-policy.sh`.
- **The implementation report is the primary recovery tool.** Always include its path in halt messages.
- **Push what the run held, then snapshot and remove the lock file, before every terminal HALT** (same protocol as develop-task):

  Run **this one block** — once a PR is open it pushes the record commits the run was holding, whichever step halts except the "ready to merge" halt, which keeps them local (repeat a `halt: kept local` or `halt: not pushed` line in the HALT message); then it writes the snapshot, removes the lock and the transient test logs, and is idempotent. Run it **before** the HALT message, never after (a HALT that only printed its message left the lock in place with no snapshot on three runs, obs #49). `--step` defaults to the lock's `current_step`; a non-zero exit means nothing was halted:

  ```bash
  bash .agents/skills/develop-bug/references/push-held.sh --site halt
  bash .agents/skills/develop-bug/references/advance-pipeline-lock.sh --halt --reason "{halt_reason}" --step {halt_step} {bug-directory}
  ```

  The script owns the glob-free log sweep (`find -delete`, never an `rm` with a glob: an unmatched glob aborts the whole command under zsh, obs #111). The rule: [`docs/reference/anti-patterns.md`](../../docs/reference/anti-patterns.md) § "Never put a must-succeed path and a glob in one `rm` argv".

- **Signal `blocked` on a terminal HALT** (when `TRACKER=jira`, `TRACKER_ISSUE` is set **and the halt comes after Step 2b**). After the snapshot above, before surfacing the HALT:

  ```bash
  node .agents/skills/develop-bug/references/jira-stage.js \
    --issue {TRACKER_ISSUE} --stage blocked --json
  ```

  **Never on a halt at or before Step 2.** A Step 2 verdict (NEEDS DETAIL, DUPLICATE, STALE) comes before the gate that every tracker write waits for. A bug that already carries a `jira_key` has `TRACKER_ISSUE` bound from Phase 0c, but the run has not touched its card yet, and moving it to Blocked would be the pre-gate write Step 2b exists to prevent. The Step 2 halt messages say "nothing was pushed or posted", and this rule keeps that true (task.200 QA cycle 1).

  **Only for a real blockage after the gate** — five QA cycles without a clean gate, a merge conflict, a root cause that cannot be reproduced. Do **not** fire it when the halt is an _interruption_: plan mode, a denied permission, a compaction pause, or the user stopping the run. Those are pauses in the operator's attention, not states of the work, and a card parked in Blocked misreports the second as the first to everyone reading the board.

  `blocked` is **off by default** and opted into per issue type in the workflow record. Expect `reason: "stage-disabled"` until a project turns it on, and `skip (no-transition)` on boards that have the status but do not offer it from where the card currently sits — many workflows only allow Blocked from a testing column. Both are correct outcomes; the CLI exits 0 and the HALT proceeds either way.

- If a sub-skill cannot be found, log the error and tell the user to verify it is installed in `.agents/skills/`.

---

## File References

- Story bug: `{story-dir}/story.{P}.{E}.{S}.bug.{n}.{name}.md` (co-located with the story)
- Task bug: `docs/tasks/task.{id}.{name}/task.{id}.bug.{n}.{name}.md`
- General bug: `docs/bugs/bug.{N}.{name}/bug.{N}.{name}.md` (+ `docs/bugs/bug-registry.md`)
- Implementation report: `{bug-directory}/{bug-prefix}.implementation.{N}.{descriptive-name}.md` — `{bug-prefix}` is the **short** id **Step 0 defines** (`bug.14`, `task.67.bug.3`; `bug-doc.js` `bug_id`), never the bug file's full stem, which is `{bug-file-stem}` (TASK-125-BUG-18). Runs before task.125 wrote `{bug-file-stem}.implementation.{N}.*.md` too, so every reader of the report (Step 0's resume lookup above, `finalise` 6a/6b, `bug-doc.js`) accepts both shapes; a writer uses the short id (TASK-125-BUG-13).
- Bug template (section shapes the fix record fills): `assets/bug-report-template.md` in `create-bug-report`

## Related Skills

- `/create-bug-report` — files the bug (upstream; produces the file this skill consumes)
- `/create-branch` — Step 1
- `/review-bug` — Step 2 (fix-readiness gate; also runnable standalone before this pipeline)
- `/qa-fix` — Step 6 (fix engine within the verify loop; also updates the bug file)
- `/finalise --bug` — Step 7
- `/commit-changes` — Step 8
- `/develop-task`, `/develop-story` — sibling orchestrators for tasks and stories
