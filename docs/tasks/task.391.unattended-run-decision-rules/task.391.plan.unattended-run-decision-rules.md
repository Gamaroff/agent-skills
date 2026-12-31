---
id: task.391.plan
title: "Implementation Plan: Rules for what an unattended run may decide"
type: plan
task-ref: task.391.unattended-run-decision-rules.md
---

# Implementation Plan: Rules for what an unattended run may decide

> Requirements and success criteria: [task.391.unattended-run-decision-rules.md](task.391.unattended-run-decision-rules.md)

## Overview

Two commits. Phase 1 is prose in `develop-bug`. Phase 2 is one engine arm, one fenced block, and a citation.

## Phase-by-Phase Implementation Guide

### Phase 1: develop-bug lite review

**`develop-bug-step-0-resolve-bug.md`, §0c** (`**Lite-mode detection**`). Keep the severity and priority rule. Add: "This makes the run **eligible** to skip the diff review. Step 5a decides, per cycle, from the fix itself."

**`develop-bug-step-5-6-verify-loop.md`, §5a.** Replace the `> Standard vs lite:` note with:

> Standard vs lite: `Blocker`/`Critical`/`Major` bugs always run all three signals. A lite-eligible bug runs signals 1 and 2, and **skips signal 3 only when the whole PR diff (`git diff "origin/{PR_TARGET}...HEAD"`) does neither**:
>
> 1. **Tells a user what to run**: adds, changes or removes a command that a person runs or pastes (a printed message, or a command in a skill, step document, README or runbook).
> 2. **Changes a safety behaviour**: when something is refused, halted, locked, validated, deleted, reset, unstaged, pushed or merged, or how a secret or permission is handled.
>
> When you cannot tell, run it. Severity describes the bug, not the risk of the fix.

The whole PR diff is checked each cycle, so a trigger that fired once still fires. No state is stored.

Add `**Diff review**: run ({trigger}, {file}) | skipped (neither trigger)` to the three record templates that carry `**Code review**:` (near `:81`, `:101`) and to the summary placeholder near `:151` (`{code-review clean / lite-mode signals only}`).

**`develop-bug-step-3-investigate-fix.md`, "Fix, test-first".** Add item 5:

> **Search for sentences the fix made false.** For each behaviour the fix removes or changes, `git grep -n` the changed module or skill, its scripts and their documents for the words that describe the old behaviour. Update each hit, or say why it stays true. Put the search terms and the hit count on the Fix Implementation "Testing" line.

**`SKILL.md`**, table under `### Skill-specific defaults (develop-bug only)`: add a row "Lite-eligible bug whose fix changes a command a user runs, or a safety behaviour" → "Run `/review-code` (Step 5a)".

### Phase 2: merge-gate re-run

**`shared/resources/finalise-delta.js`.**

```
finalise-delta.js merge-rerun-eligible --head <rev> --pr-base <rev> --attempts <n>
    --failed-list <json file> [--obs-log-dir <dir>] [--gate-log <file>]
    [--workspace-root <dir>] [--json]
```

`--failed-list` holds `[{"file": "…", "test": "…", "record": "…"}]`. It is a file because test titles hold quotes and backticks; nothing of them is substituted into a shell block. Unreadable or not that shape: exit 2.

- `parseArgs`: accept the command. It takes no `--base`. Add the reasons `not-on-record`, `record-closed`, `gate-not-run`, `gate-not-passed` to `REASONS`, `USAGE` and the header.
- `decide`: branch out **before** `readConfigAtCommit`, so `ci.docsOnly.enabled: false` does not answer `disabled` for this arm.
- Reuse, do not copy: `canonicalFile`, the regular-file (`ls-tree`) check, and the PR-diff computation (`merge-base` + `diffNames`). Extract the last two into functions both arms call. Run the existing tests unchanged after the extraction.
- Branch order: `already-rerun` → `no-failed-file` (empty list) → `bad-failed-file` → `unverifiable` → `in-diff` → `not-on-record` → `record-closed` → `gate-not-run` (no `--gate-log`) → `gate-not-passed` → `eligible`. Every listed failure must pass each check.

Name match:

```js
function namesTest(text, { file, test }) {
  if (text.includes(test)) return true;
  const label = /^([A-Z][A-Z0-9]*-\d+[a-z]?):/.exec(test)?.[1];
  if (!label) return false;
  return (
    new RegExp(`(^|[^A-Za-z0-9-])${label}(?![A-Za-z0-9-])`).test(text) &&
    text.includes(path.posix.basename(file))
  );
}
```

Record kinds, decided from the path:

- **Observation**: the real path is inside `--obs-log-dir` (including `archive/`) and ends `.md`. Read from disk.
- **Bug report**: basename matches `^bug\.\d+\.[^.]+\.md$` or `\.bug\.\d+\.[^.]+\.md$`. Read with `git show <pr-base>:<path>`; search the whole text.
- **Task document**: basename matches `^task\.\d+\.[^.]+\.md$`. Read the same way; search only the frontmatter `title` and `description` and the `## … Overview` and `## … Motivation` sections.
- Anything else (plan, QA report, gate, implementation report) → `not-on-record`.

**A record counts only while its fix has not merged** (owner decision, 2026-12-29); otherwise `record-closed`:

- Observation: frontmatter `status` is `open` or `parked`, and the file is not under `archive/`. When `parked_until` holds `task.<N>`, read that task's document at `<pr-base>`; `accepted` closes the record. A named task that cannot be found closes it too.
- Bug report: `status` at `<pr-base>` is not `closed` or `cancelled`.
- Task document: `status` at `<pr-base>` is not `accepted`, `cancelled` or `superseded`.

Slugs hold no dots, so the patterns exclude `task.N.plan.…`, `.qa.`, `.implementation.`. Check `tests/doc-id-chokepoint.test.js` stays green.

Gate log: take the last `GATE_HEAD=` and last `GATE_EXIT=` lines. Pass only when the exit is `0` and the head equals the resolved `--head` (full SHA).

**Gate block (task 383's `QG_LOG`).** Add `echo "GATE_HEAD=$(git rev-parse HEAD)" >> "$QG_LOG"` in the same compound as the `GATE_EXIT` line. In the scratch-worktree form it runs inside `"$QG"`. Re-read task 383's merged block first: its variable names are planned, not shipped.

**`develop-next` Step 3, the block.** Before it, the agent reads `gh run view <run-id> --log-failed`, finds the record (`grep -rlw <label> "$OBS_LOG_DIR"`, then `git grep -lw <label> origin/<base> -- docs/`), and writes `.claude/state/ci-rerun-failed.json` with the Write tool. List **every** failing test. A failure that is not a named test (lint, build, crash, timeout) leaves the list empty.

```bash
# Step 3, one re-run of a flaky CI test. INPUTS, substituted into THIS block: every {…}.
PR="{pr}"; BASE="{baseBranch}"; STATE_FILE="{stateFile}"; ITEM="{id}"; REFS="{refs}"
GATE_LOG="{gateLog}"   # empty before the quality gate has run
```

Then, in order:

1. Refuse an unsubstituted input. `git fetch -q origin "$BASE"`.
2. From `gh pr view "$PR" --json statusCheckRollup`, count checks whose `conclusion` or `state` is `FAILURE`, `ERROR`, `TIMED_OUT`, `STARTUP_FAILURE` or `ACTION_REQUIRED`. Not exactly 1 → HALT.
3. Read `RUN_ID` and `JOB_ID` from its `detailsUrl` (`/actions/runs/<run>/job/<job>`). Either empty → HALT.
4. `gh run view "$RUN_ID" --json status,attempt`. Not `completed` → print `WAIT` and exit 0 without spending: `gh run rerun` refuses a running run.
5. `ATTEMPTS`: 0 when `ciRerun` is null for this item, else 1.

```bash
ATTEMPTS=$(jq -r --arg id "$ITEM" \
  '(if has("items") then (.items[] | select(.id == $id) | .ciRerun) else .ciRerun end)
   | if . == null then 0 else 1 end' "$STATE_FILE")
OBS_ARGS=(); GATE_ARGS=()   # arrays, never ${X:+…} (zsh)
if source "$REFS/resolve-observation-workspace.sh"; then OBS_ARGS=(--obs-log-dir "$OBS_LOG_DIR"); fi
[ -z "$GATE_LOG" ] || GATE_ARGS=(--gate-log "$GATE_LOG")
```

6. Call the engine. `gate-not-run` → print `RUN-GATE`, exit 0. `eligible` (and exit 0) → write `ciRerun` (`head`, `runId`, `jobId`, previous attempt, the failed list) **before** `gh run rerun --job "$JOB_ID"`. Anything else → `HALT:` with the reason.
7. Wait in the background until the run's `attempt` has grown and `status` is `completed`, then read the rollup with the existing query. Store `result` in `ciRerun`. Not `SUCCESS` → HALT.

A crash between the write and the re-run resumes with the spend recorded: a still-red head answers `already-rerun`.

Run-report line, on merge and on HALT:

```
CI re-run: {job} run {runId} @ {sha12} — {test} ({file}); on record: {record}; quality gate green on the same head; attempt 2 {SUCCESS|FAILURE}
```

Say in the prose that the rule is GitHub only, and that a record this run wrote does not count.

**`develop-batch` Step 3.** One bullet under item 2: "A failed CI test: run `develop-next` Step 3's one-re-run block in the item's worktree, with `STATE_FILE` = the main tree's `develop-batch.state.json`, `ITEM` = the item id, `REFS` = `$MAIN/.agents/skills/develop-batch/references`. A HALT halts this item." Name `references/finalise-delta.js` and `references/resolve-observation-workspace.sh` there so the bundler copies both.

## Key Patterns and References

- Exit and reason contract: `finalise-delta.js` `exitCodeFor` (0 means one thing).
- Spend before acting: `develop-next` Step 3's `tickRetried`.
- Fenced blocks run as separate shells: bind every input inside the block.
- Never run the gate beside another suite (Step 3, obs #149).

## Testing Approach

- Extend `shared/resources/tests/finalise-delta.test.mjs`; reuse `mkRepo`, `commit`, `git`, `cleanup`.
- The block test creates its repository, state file and `gh` stub in a temporary directory and removes it in `t.after`.
- Cut the block by its first comment line, as other `evals/shared/tests` fence tests do.
- Mutations: drop each engine branch; move the state write after `gh run rerun`; delete each trigger sentence.
