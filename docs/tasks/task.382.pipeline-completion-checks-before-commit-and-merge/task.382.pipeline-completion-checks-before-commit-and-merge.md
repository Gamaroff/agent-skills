---
id: task.382
title: "Pipeline completion checks run before commit and merge"
type: task
description: "Move five develop-pipeline checks to the point where their defect is introduced: the completeness guard before the Step 8 commit, a lock check before the develop-next merge, the skill-resolution check on every load, a logged plan-file lookup, and a byte-compared mutation revert on the inline path."
tags: [develop-task, develop-story, develop-bug, develop-next, finalise, observation]
category: refactoring
status: planned
priority: Medium
created: 2026-12-15
updated: 2026-12-15
assignee:
risk_level: medium
estimated_effort_hours: 16
github_issue: 1087
---

# Technical Task: Pipeline completion checks run before commit and merge

**Status:** Planned
**GitHub Issue**: [#1087](https://github.com/Gamaroff/agent-skills/issues/1087)

---

## 1. Overview

Five develop-pipeline checks run too late, or not at all, on some paths. Each one is described in the pipeline prose but fires one step after the defect it guards, or only on the path that happens to state it. This task moves each check to the step that writes what it checks, so a standalone run catches the defect, not just an orchestrated one.

**Scope**: the shared develop-pipeline step documents (Step 3, Step 8, the resume contract), `skill-resolution.md`, `file-write-rules.md`, the develop-next and develop-batch merge gates, the finalise Step 0 entry, and one behavioural test per check.

**Key deliverables**:

1. Step 8 runs `pipeline-completeness.js` on the report **before** `/commit-changes` (obs #226).
2. develop-next Step 3 refuses to merge while `.claude/state/develop-pipeline.lock` exists (obs #242).
3. The skill-resolution check runs on a resumed load and at finalise entry, not only on transition action 4 (obs #235).
4. Plan File Discovery logs the lookup command and its output, both when it finds a plan and when it finds none (obs #234).
5. The inline develop path names the mutation-revert rule where it runs mutations, and requires a `cmp` against the snapshot before any bundle or gate (obs #196).

**Expected outcome**: each of the five incidents behind these observations is caught at the step that introduced it, by a check that has a test.

---

## 2. Motivation

### Current Problems

1. **Step 8 commits before it checks the progress table** (obs #226). The Final Implementation Report Update asks for every row to read ✅ (`shared/resources/develop-pipeline-step-8-commit.md:21`), but the only reader of the table in Step 8 is check 4 of the Completion Checklist (`develop-pipeline-step-8-commit.md:212-236`, *`# 4. Every step row in the Pipeline Progress TABLE is finished`*). It runs after `/commit-changes` (`develop-pipeline-step-8-commit.md:54`, *`## Invoke /commit-changes`*). `pipeline-completeness.js` is not called anywhere in the Step 8 document (`grep -n pipeline-completeness shared/resources/develop-pipeline-step-8-commit.md` returns nothing). On task.348 (PR #999) the report was committed with steps 5–6, 7 and 8 at `⏳ Pending`. The defect surfaced only at develop-next Step 3, and the fix cost one more commit, push and CI round (`dcf9c9ec`).
2. **develop-next merges while the item's pipeline lock still exists** (obs #242). develop-next checks the lock only in Step 0 Preflight (`skills/develop-next/SKILL.md:256`, *`**Pipeline lock check.**`*), before an item is selected. The Step 3 merge gate reads the report through `pipeline-completeness.js` (`skills/develop-next/SKILL.md:417`) and nothing else about the pipeline's end state. The lock's one terminal remover is `advance-pipeline-lock.sh --complete`, at the end of the Step 8 Completion Checklist (`develop-pipeline-step-8-commit.md:305`). On task.359 a hand-run Step 8 skipped the checklist, the report read all ✅, and the PR merged with the lock at step 8.
3. **The skill-resolution check runs on one entry path only** (obs #235). It is written into transition action 4 of each orchestrator (`skills/develop-task/SKILL.md:183`, `skills/develop-story/SKILL.md:190`, `skills/develop-bug/SKILL.md:178`, *`**Invoke the next sub-skill**`*). A resume that enters at step N loads the sub-skill with no transition before it, so the check does not run. On the T351 resume, `/finalise` committed, pushed and posted before Step 7's Completion Checklist (`shared/resources/develop-pipeline-step-7-finalise.md:555`, *`skill-resolution.js loaded --name finalise`*) found no recorded load. finalise itself has no check: `skills/finalise/references/` does not bundle `skill-resolution.js`.
4. **The plan-file absence is asserted, not looked up** (obs #234). Plan File Discovery gives a `find` command (`shared/resources/develop-pipeline-step-3-develop-loop.md:104`, *`find {task-directory} -maxdepth 1 -name "task.{id}.plan.*.md"`*) and a log line for a hit (`:106`, *`Plan file found: {path}`*), but no log line for a miss: "proceed without it" (`:108`). On task 351 the inline route logged "No plan file exists" with `task.351.plan.finalise-gaps-from-consumer-run.md` committed in the directory (e0f7b0927).
5. **The inline path's hand mutations have no byte-compared revert at the point they run** (obs #196). The inline section (`develop-pipeline-step-3-develop-loop.md:145`, *`#### Inline implementation instead of /develop`*) says how files change (`:168`, *`**How files change on this path.**`*) but does not name mutation-revert. On task.330 a line-adding mutation in `shared/resources/ci-tree-equivalence.js` was reverted with an empty-`new_string` Edit that joined two lines, and `npm run bundle` copied the broken engine into nine skills before anyone saw it.

### Benefits

1. **Defects caught where they are written**: the completeness guard fires in the run that wrote the report, saving the extra commit, push and CI round task.348 paid.
2. **A merge cannot land on an unfinished run**: develop-next and develop-batch refuse while the lock that only `--complete` removes is still there.
3. **Every load is checked**: a shadowed `/finalise` is caught before Step 7 commits, pushes or posts, on fresh, resumed and standalone entries alike.
4. **An absent plan is a checkable claim**: the log shows the glob and that it matched nothing.
5. **A bad revert stops before it spreads**: `cmp` fails before `npm run bundle` copies the file into every skill that bundles it.

---

## 3. Technical Background

### Current Architecture

All current-state names below were grepped on `develop` at `7a6a97d2b`.

**Step 8 order** (`shared/resources/develop-pipeline-step-8-commit.md`): Final Implementation Report Update (`:14`) → Lint the report (`:35`, `report-lint.js`, call site (4) of four) → Invoke `/commit-changes` (`:54`) → Final Push (`:107`) → Completion Checklist (`:188`), whose check 4 (`:212-236`) reads the Pipeline Progress table with an `awk` and whose last action is `advance-pipeline-lock.sh --complete` (`:305`).

**`pipeline-completeness.js`** (`shared/resources/pipeline-completeness.js:51`, *`node pipeline-completeness.js --report <implementation-report.md> [--json]`*): exit 0 complete, 1 incomplete, 2 unreadable. Problem codes include `step-not-done`, `step-time-missing` (a ✅ row with an empty `Completed (UTC)` cell) and `row-missing` against `REQUIRED_STEPS` (`:62`, `1, 2, 3, 4, 5-6, 7, 8`). It is bundled into `develop-next` and `develop-batch` only (`ls skills/*/references/pipeline-completeness.js`). Its header says it "runs at merge time, in develop-next and develop-batch" (`:10-11`).

**The two checks over the same table, and how they relate.** Step 8 check 4 is an `awk` over the table that requires each row to read ✅ or `⏭️ Skipped`. `pipeline-completeness.js` is stricter: it also requires `Completed (UTC)` on ✅ rows and the presence of every required row, and it waives a `⏭️ Skipped` only for the documented `--skip review` case. The new pre-commit call **sits beside** check 4 and does not replace it. Check 4 is the post-commit re-read that check 5's clean-tree rule depends on, and removing it is out of scope. The pre-commit call is the one that can still change what gets committed.

**Premise run, not assumed**: Step 8 already writes Step 8's own row as `✅ Done` with its `Completed (UTC)` cell before the commit (`develop-pipeline-step-8-commit.md:21`), so a correct run passes the stricter guard at that point. Measured: `for f in $(git ls-files 'docs/tasks/task.35*/*implementation*.md' 'docs/tasks/task.36*/*implementation*.md'); do command node shared/resources/pipeline-completeness.js --report "$f" --json; done` gave `ok` on 18 of 21 reports. The other three are `incomplete` on task.358 and task.364 and `usage` (exit 2) on task.35, a report with no progress table. Re-measure with that command, and record the figure in the QA report, not here.

**The pipeline lock** is `.claude/state/develop-pipeline.lock`, a JSON object written at Step 1 with `skill`, `report_path`, `task_or_story_id`, `task_or_story_directory` and `current_step` (`shared/resources/develop-pipeline-step-1-create-branch.md:208-221`). develop-next reads it only at Step 0 (`skills/develop-next/SKILL.md:256`). develop-batch runs each pipeline in its own worktree, which holds its **own** lock (`skills/develop-batch/SKILL.md:139-141`). Its merge lane takes the completeness rule from develop-next "unchanged" (`skills/develop-batch/SKILL.md:731-734`).

**Skill resolution** (`shared/resources/skill-resolution.md:12`, *`## After every load`*): `skill-resolution.js check --name … --base-dir … --root …` answers `repo` (0), `shadowed` (1), `unreadable` (1) or `usage` (2). Inside a run it also records the load on the lock (`:35`, *`## The record`*). Outside a run it writes nothing. Run here against this checkout: a base directory under the repository answers `repo`. A base directory outside it answers `shadowed` when it exists and `unreadable` when it does not. **This bears on finalise**: a finalise installed only globally, in a repository with no `.agents/skills/finalise`, answers `shadowed`. A finalise self-check must therefore not HALT on `shadowed` outside a pipeline run.

**Plan File Discovery** (`develop-pipeline-step-3-develop-loop.md:81`) has a `find` per orchestrator (story `:96`, task `:104`). The inline route's precondition quotes the found-line (`:150`), and `shared/resources/tests/develop-loop-inline-branch.test.mjs:48` asserts the section still matches `/Plan file found/`. That log line must keep its wording.

**Mutation revert** has two statements that disagree on the restore. `shared/resources/file-write-rules.md:26` (*`### Mutation revert`*) step 4 says "`Edit` the line back, then `cmp <snapshot> <file>`". `shared/resources/mutation-proving.md:71` step 7 says "Restore from the snapshot. `cp …`". An Edit-back is safe for a one-line *change*. For a line *added* (obs #196), an empty-`new_string` Edit can join the neighbours. develop-task already cites the recipe in its general rules (`skills/develop-task/SKILL.md:316`), but not in the inline section where the mutations run.

**Existing mechanisms checked (obs #103)**: no function in the files this task touches already dedupes or reconciles any of these states. `report-lint.js` reads the report's shape, not its step statuses. `skill-resolution.js loaded` (`step-7-finalise.md:555`) is a post-hoc read of a record, and it stays as the backstop.

**Tests that hold current decisions (obs #156)**:
- `shared/resources/tests/pipeline-completeness.test.mjs:392-405` extracts the **first** bash block in develop-next `SKILL.md` that contains `pipeline-completeness.js`, and replaces the literal `node .agents/skills/develop-next/references/pipeline-completeness.js`. A new lock-check block must not contain that string, and the existing call must keep that exact spelling.
- `develop-loop-inline-branch.test.mjs:46-71` holds the inline precondition's quoted log lines. The new lookup log line must sit beside the `Plan file found:` line, not replace it.
- `shared/resources/tests/skill-resolution-reach.test.mjs:27` runs the `## After every load` command from each orchestrator's bundled rule. Adding prose to that section keeps the command block unchanged.

None of the seeded remedies overrides a verdict these tests hold. Two were **narrowed**:
- obs #242 offered putting the lock check inside `pipeline-completeness.js`. It goes in the merge gate instead. The engine is a pure report reader with no working-directory input, and develop-batch's lock lives in a different directory per item.
- obs #235's finalise self-check is limited to in-run loads, as above.

### Target Architecture

- **Step 8**: Final Update → Lint → **Completeness (`pipeline-completeness.js`, exit 1 = fix the rows and re-run, exit 2 = HALT)** → `/commit-changes` → Push → Completion Checklist (check 4 unchanged).
- **develop-next Step 3**: a **lock check** before the completeness block. If `.claude/state/develop-pipeline.lock` exists, HALT. When its `report_path` is the report being merged, the message names the Step 8 Completion Checklist block to run; otherwise it names the locked item. develop-batch applies the same rule to the item's worktree lock.
- **Skill resolution**: `skill-resolution.md § After every load` states that the first load after a resume is a load like any other. The resume contract's Phase 0b names the check for the sub-skill it re-enters at. finalise Step 0 runs `check --name finalise` against its own base directory **when a pipeline lock exists**, and follows `.agents/skills/finalise/SKILL.md` on `shadowed`, as the After-every-load table already says.
- **Plan File Discovery**: always logs `Plan file lookup: {command} → {output, or "no match"}`, then the found-line on a hit. The inline precondition requires the lookup line.
- **Inline path**: names `file-write-rules.md#mutation-revert`, and requires `cmp <snapshot> <file>` to print nothing before any `npm run bundle` or gate run. The recipe restores a line-adding or line-removing mutation with `cp` from the snapshot, matching `mutation-proving.md` step 7.

```mermaid
flowchart LR
  A[Step 8 final update] --> B[report-lint]
  B --> C{pipeline-completeness}
  C -- 1 --> A
  C -- 2 --> H[HALT]
  C -- 0 --> D[/commit-changes/]
  D --> E[push]
  E --> F[Completion Checklist]
  F --> G[--complete removes lock]
  G --> M{develop-next Step 3: lock present?}
  M -- yes --> H2[HALT: run Step 8 checklist]
  M -- no --> N[completeness, then merge]
```

### Important Clarifications

- The lock check refuses on **any** lock, not only one for the item being merged. develop-next is single-flight (Step 0 item 2 already refuses to select over a lock), so a lock at Step 3 is abnormal either way. The two cases differ only in the message.
- A halt snapshot (`develop-pipeline.last-halt.json`) is out of scope for the merge gate. A HALT stops develop-next before Step 3.

---

## 4. Scope

### In Scope

✅ **Step 8 completeness call** in `develop-pipeline-step-8-commit.md` (used by develop-task, develop-story and develop-bug), with `pipeline-completeness.js` bundled into those three skills.
✅ **Merge-gate lock check** in develop-next Step 3, and its worktree form in develop-batch Step 3.
✅ **Skill-resolution on every load**: `skill-resolution.md`, the resume contract's Phase 0b, and finalise Step 0 (with `skill-resolution.js` bundled into finalise).
✅ **Logged plan lookup** in Plan File Discovery (story and task variants).
✅ **Mutation revert on the inline path**: the inline section and the `file-write-rules.md` recipe.
✅ **One behavioural test per check**, each with a mutation proof.

### Out of Scope

❌ **Removing Step 8 check 4**. It stays as the post-commit re-read (see Technical Background).
❌ **Changing `pipeline-completeness.js`'s rules or exit codes**. It is called from a new site, unchanged.
❌ **develop-bug's Step 3** (`skills/develop-bug/references/develop-bug-step-3-investigate-fix.md`). It has no inline route or plan discovery (`grep -n 'inline\|plan' …` finds only a "Proposed Fix" line).
❌ **Self-checks in sub-skills other than finalise**. The resume-path rule covers them. finalise gets its own check because it commits, pushes and posts.

---

## 5. Breaking Changes

None. The API stays stable. The changes add checks to skill prose. A run that was already correct passes each new check, as measured for the Step 8 guard in Technical Background. A run that was incorrect now HALTs earlier, and that is the point of the task.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.382.plan.pipeline-completion-checks-before-commit-and-merge.md](task.382.plan.pipeline-completion-checks-before-commit-and-merge.md)

### Phase 1: Step 8 runs the completeness guard before the commit (obs #226)

**Risk Level**: Medium

**Files**: `shared/resources/develop-pipeline-step-8-commit.md`, `shared/resources/tests/step8-completeness-precommit.test.mjs` (new), bundled copies via `npm run bundle`

**Changes**:
- [ ] Add a `## Check completeness before the terminal commit` section between `## Lint the report before the terminal commit` and `## Invoke /commit-changes`. It holds a bash block that runs `pipeline-completeness.js --report "$REPORT" --json` with `rc` captured before a `case`: `0` continues, `1` prints "update the Pipeline Progress rows named above, then re-run this block" and exits 1, `2` HALTs as an unreadable report, and anything else HALTs as not runnable.
- [ ] Bundle `pipeline-completeness.js` into develop-task, develop-story and develop-bug (`npm run bundle`). Confirm `bundle:check` reports no `UNREACHED`.
- [ ] Add the test. It extracts that block, runs it against a fixture report with a `⏳ Pending` Step 7 row (exit 1, the problem named) and against a complete fixture (exit 0).

**Dependencies**: none.

### Phase 2: develop-next and develop-batch refuse to merge over a live lock (obs #242)

**Risk Level**: Medium

**Files**: `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`, `shared/resources/tests/develop-next-merge-lock.test.mjs` (new)

**Changes**:
- [ ] In develop-next Step 3, add a **Pipeline lock** bullet before **Pipeline completeness**. Its bash block exits 1 when `.claude/state/develop-pipeline.lock` exists. When the lock's `report_path` matches the report being merged, it names `develop-pipeline-step-8-commit.md § Completion Checklist` as the block to run. Otherwise it names the lock's `task_or_story_id`. The block must not contain the string `pipeline-completeness.js` (see the obs #156 note).
- [ ] In develop-batch Step 3, state the same rule against `<worktree>/.claude/state/develop-pipeline.lock`.
- [ ] Add the test. It runs the extracted block in a temp directory with a lock for the item (exit 1, message names the Step 8 Completion Checklist), with a lock for another item (exit 1, names that item), and with no lock (exit 0).

**Dependencies**: none (independent of Phase 1).

### Phase 3: the skill-resolution check runs on every load (obs #235)

**Risk Level**: Medium

**Files**: `shared/resources/skill-resolution.md`, `shared/resources/develop-pipeline-resume-contract.md`, `skills/finalise/SKILL.md`, bundled copies, `shared/resources/tests/skill-resolution-entry-paths.test.mjs` (new)

**Changes**:
- [ ] `skill-resolution.md § After every load`: one paragraph saying that a load reached with no transition before it (a resume entering at step N, a re-entry, a standalone run inside a lock) is still a load, and the check runs before acting on it.
- [ ] Resume contract Phase 0b: where it resumes at a step, name the check for the sub-skill that step loads, citing `skill-resolution.md#after-every-load`.
- [ ] finalise Step 0: a first bash block that runs `skill-resolution.js check --name finalise --base-dir "{Base directory line}"` **only when `.claude/state/develop-pipeline.lock` exists**. On `shadowed` it follows `.agents/skills/finalise/SKILL.md`, per the After-every-load table. With no lock it skips silently. Bundle `skill-resolution.js` into finalise.
- [ ] Add the test. It runs finalise's block with a lock and a shadowed base directory (`shadowed`, and the load recorded on the lock), with a lock and the repository copy (`repo`), and with no lock (no call, exit 0).

**Dependencies**: none.

### Phase 4: Plan File Discovery logs the lookup (obs #234)

**Risk Level**: Low

**Files**: `shared/resources/develop-pipeline-step-3-develop-loop.md`, `shared/resources/tests/develop-loop-inline-branch.test.mjs`

**Changes**:
- [ ] For both variants, replace the bare `find … | head -1` with a block that prints `Plan file lookup: find {dir} -maxdepth 1 -name "{pattern}" → {match, or "no match"}`. Tell the step to copy that line into the Decisions Log in both cases.
- [ ] Inline precondition 1: require the `Plan file lookup:` line beside `Plan file found:`. Keep the `Plan file found:` wording.
- [ ] Extend the test. It executes the block in a temp task directory with a plan (prints the path) and without one (prints `no match`), and asserts the precondition quotes the lookup line.

**Dependencies**: none.

### Phase 5: the inline path proves its reverts (obs #196)

**Risk Level**: Low

**Files**: `shared/resources/develop-pipeline-step-3-develop-loop.md`, `shared/resources/file-write-rules.md`, `shared/resources/tests/develop-loop-inline-branch.test.mjs`

**Changes**:
- [ ] Inline section, after **How files change on this path**: cite `file-write-rules.md#mutation-revert`, and require `cmp <snapshot> <file>` to print nothing for every mutated file before any `npm run bundle`, fast gate or test run that follows a revert.
- [ ] `file-write-rules.md` recipe step 4: a mutation that changed one line may be edited back. One that **added or removed** a line is restored with `cp <snapshot> <file>` (as `mutation-proving.md` step 7 says). Both end in `cmp`.
- [ ] Extend the test with a `cmp` block run against a restored file (exit 0) and against a file with two lines joined, the task.330 shape (exit non-zero).

**Dependencies**: Phase 4 (same section and test file; land them in order to avoid conflicting hunks).

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/develop-pipeline-step-8-commit.md`: pre-commit completeness block (Phase 1)
2. ✅ `skills/develop-next/SKILL.md`: Step 3 lock bullet (Phase 2)
3. ✅ `skills/develop-batch/SKILL.md`: Step 3 worktree lock rule (Phase 2)
4. ✅ `shared/resources/skill-resolution.md`: every load, not every transition (Phase 3)
5. ✅ `shared/resources/develop-pipeline-resume-contract.md`: Phase 0b names the check (Phase 3)
6. ✅ `skills/finalise/SKILL.md`: Step 0 in-run self-check (Phase 3)
7. ✅ `shared/resources/develop-pipeline-step-3-develop-loop.md`: logged lookup, inline revert rule (Phases 4–5)
8. ✅ `shared/resources/file-write-rules.md`: line-adding mutations restore with `cp` (Phase 5)

### Files to Modify (Tests)

9. ✅ `shared/resources/tests/step8-completeness-precommit.test.mjs` (new)
10. ✅ `shared/resources/tests/develop-next-merge-lock.test.mjs` (new)
11. ✅ `shared/resources/tests/skill-resolution-entry-paths.test.mjs` (new)
12. ✅ `shared/resources/tests/develop-loop-inline-branch.test.mjs`: lookup line and `cmp` cases

New test files under `shared/resources/tests/` are reached by the `'shared/resources/tests/*.test.mjs'` glob in `package.json`'s `test:suite` (`package.json:27`), so no glob change is needed.

### Files to Modify (Generated)

13. ✅ `skills/{develop-task,develop-story,develop-bug}/references/pipeline-completeness.js` (new bundled copies), `skills/finalise/references/skill-resolution.js` (new bundled copy), and every `references/` copy of the edited shared files, all via `npm run bundle`. Never edit them by hand.

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

**Scope**: each new check is run as the shipped bash block, extracted from the document that ships it, against fixtures. A grep for the text is not a test.

**Actions**:
- [ ] Step 8 block: incomplete fixture → exit 1, complete fixture → exit 0, unreadable fixture (no table) → exit 2 HALT.
- [ ] develop-next lock block: lock for the item, lock for another item, no lock.
- [ ] finalise Step 0 block: lock + shadowed, lock + repo, no lock.
- [ ] Plan lookup block: plan present, plan absent.
- [ ] `cmp` block: restored file, joined-line file.

**Mutation proofs** (each turns its own test red):
- Delete the `pipeline-completeness.js` call from the Step 8 block → the incomplete-fixture case reads exit 0.
- Delete the lock test from the develop-next block → the lock cases read exit 0.
- Remove the lock-presence guard in finalise's block → the no-lock case calls `check` and records nothing. The test asserts that no call ran.
- Print the found path only (drop the `no match` arm) → the plan-absent case prints nothing.
- Replace `cmp` with `git diff --quiet` → the joined-line case against an uncommitted file reads equal.

**Command**: `npm run test:remote` (LAN server), or `TEST_LOCAL=1 npm run test:remote` when it is down. Also run `CI=true` before push.

### Integration Tests

**Scope**: the existing guards still pass with the new prose.

**Actions**:
- [ ] `pipeline-completeness.test.mjs` still finds develop-next's completeness block (it uses the first block containing the engine's name).
- [ ] `skill-resolution-reach.test.mjs` still runs each orchestrator's After-every-load command.
- [ ] `npm run bundle:check` is clean, with no `UNREACHED` copies.

### Performance Tests

Not applicable. Each check is one sub-second command.

### Consumer Tests

**Scope**: a consumer-shaped install still runs the bundled blocks. The snippet tests need a consumer-shaped `cwd`, and `npm run test:clean-checkout` catches a gitignored-symlink pass.

---

## 9. Success Criteria

### Functional

- [ ] The Step 8 completeness block, extracted from `develop-pipeline-step-8-commit.md` and run against a report with a `⏳ Pending` row, exits 1 and names the row. Against a complete report it exits 0. It precedes `## Invoke /commit-changes` (Phase 1).
- [ ] develop-next's Step 3 lock block exits 1 when `.claude/state/develop-pipeline.lock` exists. Its message names the Step 8 Completion Checklist when the lock's `report_path` is the merged item's report. It exits 0 with no lock (Phase 2).
- [ ] develop-batch Step 3 states the same refusal against the item's worktree lock (Phase 2).
- [ ] finalise Step 0's block, run with a lock and a shadowed base directory, answers `shadowed` and records the load on the lock. Run with no lock, it calls nothing and exits 0 (Phase 3).
- [ ] The resume contract's Phase 0b names the skill-resolution check for the sub-skill it resumes at (Phase 3).
- [ ] Plan File Discovery's block prints `Plan file lookup: … → no match` for a directory with no plan, and the path for one with a plan. The inline precondition requires that line (Phase 4).
- [ ] The inline section cites `file-write-rules.md#mutation-revert`, and its `cmp` block fails on the joined-line fixture (Phase 5).

### Performance

- [ ] No new check adds a network call or a model call. Each one is a local command.
- [ ] Re-measured on the pipeline reports under `docs/tasks/task.35*` and `task.36*` with the command in Technical Background: every report that develop-next would merge also passes the Step 8 call. The figure is recorded in the QA report.

### Code Quality

- [ ] Each mutation in the Testing Strategy turns its named test red. The outcomes are recorded in the QA report.
- [ ] `npm run bundle:check` passes, with no `UNREACHED` copy.
- [ ] `npm run validate -- skills/develop-next/`, `skills/develop-batch/` and `skills/finalise/` pass.
- [ ] The full suite passes under `CI=true`.

### Migration

- [ ] The changes need no consumer action beyond a reinstall. The skill catalog is regenerated if any `description` changed (`npm run generate-catalog`).
- [ ] Observations #196, #226, #234, #235 and #242 are marked actioned once this merges.

---

## 10. Risk Assessment

### High Risk Areas

None identified.

### Medium Risk Areas

**1. The Step 8 guard is stricter than check 4**
- **Risk**: `pipeline-completeness.js` also refuses an empty `Completed (UTC)` cell and a `⏭️ Skipped` row without the review waiver. A run that check 4 passes could HALT at the new call.
- **Probability**: Low (18 of 21 recent reports already pass, measured with the Technical Background command. develop-next's merge gate refuses the other three as well).
- **Impact**: Major (a pipeline stops at Step 8).
- **Mitigation**: exit 1 tells the step to fix the rows and re-run, not to HALT. Only exit 2 HALTs. develop-next already enforces the same rule one step later, so no run that merges today is newly refused.
- **Rollback**: revert Phase 1's section.

**2. Breaking `pipeline-completeness.test.mjs`'s extraction**
- **Risk**: the test takes the first develop-next bash block containing the engine's name. A lock block that mentions the engine, or a respelled call, breaks it.
- **Probability**: Medium.
- **Impact**: Minor (a red test, caught in CI).
- **Mitigation**: the Phase 2 rule above, and run that test after Phase 2.

**3. finalise self-check in a repository without a local finalise**
- **Risk**: `check` answers `shadowed` for a global install (measured), and an unconditional HALT would break standalone `/finalise`.
- **Probability**: High if the lock guard is omitted.
- **Impact**: Major.
- **Mitigation**: the check runs only inside a lock, and `shadowed` follows the repository copy instead of halting. The no-lock test case holds this.

### Low Risk Areas

**1. Bundle drift**: an edit to a `references/` copy instead of the shared source is reverted by the next bundle. Edit the `shared/resources/` source only.

**2. A conflict between Phases 4 and 5**: both touch one section and one test file. Land them in order.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- A develop pipeline HALTs at the new Step 8 call on a run whose report develop-next would have accepted.
- Standalone `/finalise` stops or changes behaviour with no pipeline lock present.

**Steps**:
1. `git revert` the merge commit of this task's PR on `develop`.
2. Run `npm run bundle` and confirm `bundle:check` is clean.
3. Re-run the stopped pipeline from its resume path.

**Verification**: `grep -c pipeline-completeness shared/resources/develop-pipeline-step-8-commit.md` prints 0, and the suite passes.

### Partial Rollback (1-2 hours)

**When to Use**: one phase misbehaves and the others hold.

**Steps**:
1. Revert that phase's hunks only (each phase is a separate section).
2. Re-bundle, and run that phase's test file and the integration tests above.

### Forward Fix (< 4 hours)

**When to Use**: a message names the wrong block, or a fixture misses a report shape.

**Approach**: fix the message or the fixture, and add the missed shape as a test case.

### Rollback Triggers

**Critical (Immediate Rollback)**:
- A correct pipeline run cannot finish Step 8.
- develop-next refuses every merge, for example because the lock path is resolved against the wrong directory.

**Non-Critical (Forward Fix)**:
- Message wording, or a Decisions Log line format.

---

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
| ---- | ------- | ----------- | ------ |
| 2026-12-15 | 1.0 | Initial draft — cut from observations #196, #226, #234, #235, #242 | create-task |
<!-- change-log-end -->

## Progress Tracking

- [ ] Phase 1: Step 8 completeness before commit
- [ ] Phase 2: merge-gate lock check
- [ ] Phase 3: skill-resolution on every load
- [ ] Phase 4: logged plan lookup
- [ ] Phase 5: inline mutation revert

## References

- Observation #196 — Inline develop path runs hand mutations without the snapshot-and-cmp revert
- Observation #226 — develop-task Step 8 does not run the pipeline-completeness guard
- Observation #234 — develop-task inline route claimed no plan file without looking
- Observation #235 — Skill-resolution check skipped when a resumed pipeline enters at Step 7 and loads finalise directly
- Observation #242 — develop-next merges while the item's pipeline lock still exists (Step 8 --complete skipped by hand)
- Observation review: `skill-observations/reviews/2026-12-15-review.md`

## Notes

- QA report: `task.382.qa.{N}.pipeline-completion-checks-before-commit-and-merge.md`
- Bug reports: `task.382.bug.{N}.{name}.md`
- Quality gate: `task.382.gate.{N}.pipeline-completion-checks-before-commit-and-merge.yml` (co-located)
