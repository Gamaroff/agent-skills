---
id: task.336
title: "develop-batch ticks inside the item's own PR"
type: task
description: "Let /develop-batch honour developNext.tickVia: in-task-pr by ticking each item after its existing per-item rebase, and add the batch tick reconcile that task.188 deferred."
tags: [develop-batch, tick, merge-gate, handoff]
category: infrastructure
status: accepted
priority: Medium
risk_level: medium
created: 2026-11-28
updated: 2026-12-03
assignee: Claude
estimated_effort_hours: 8
github_issue: 971
pr_number: 1004
completed_date: 2026-12-03
---

# Technical Task: develop-batch ticks inside the item's own PR

**GitHub Issue**: [#971](https://github.com/Gamaroff/agent-skills/issues/971)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.336.review.1.develop-batch-ticks-inside-the-item-pr.md` implemented 2026-12-02

---

## 1. Overview

Task 335 adds `tickVia: in-task-pr` to `/develop-next`, and `/develop-batch` falls back to `pr` with `batch-unsupported`. This task removes that fallback. In the serial finalize lane, each item is ticked on its own branch right after its existing rebase. Then each item is still merged and ticked as one unit.

**Scope**: `/develop-batch` Step 0 (tick reconcile) and Step 3 (the serial lane), plus `tick-in-pr.js route`, which stops returning `batch-unsupported`.

**Key deliverables:**

- the batch lane ticks after its rebase and before its verify block;
- Step 0 reconciles each item's tick, the item branch as well as the base. The `ticked` flag is not reconciled today (`skills/develop-batch/SKILL.md:150`);
- one Change Log row per item across a batch, including items whose rebase moved the roadmap.

**Expected outcome**: a batch of N items on a protected base costs N PRs, not 2N.

**Depends on**: task 335 (the engine, the push-policy site, the run-state field and the row template) and, through it, task 337 (`roadmap-tick.js`, the one roadmap write; batch restates no row format).

---

## 2. Motivation

### Current Problems

- **Under `pr`, a batch doubles its PRs.** Each item's tick PR is merged "before the next item's rebase" (`develop-batch/SKILL.md:647-652`), so the tick PRs also serialise the lane.
- **Batch never reconciles `ticked`.** "`ticked` is not reconciled here (a Future Improvement in task.188)" (`develop-batch/SKILL.md:150`). An in-PR tick without that reconcile would re-tick on resume.
- **After task 335, batch is the one caller left on the slower route.**

### Benefits of Solution

- N PRs per batch, not 2N.
- The rebase batch already does becomes the moment the tick's version is derived. No extra rebase is added.
- Batch resumes gain the reconcile that `develop-next` already has.

---

## 3. Technical Background

### Current Architecture

All grepped on 2026-11-28 at `c9faafd5c`:

- **Serial lane** (`develop-batch/SKILL.md:436`, `## Step 3 — Serial finalize lane`): 1. rebase on the current tip (`:450-457`, from the 2nd merge on); 2. verify green; … 5. record the acceptance on `<baseBranch>` in the main tree (`:640-680`).
- **Step 0 reconcile** (`:143-170`): advances `merged` from the PR's state only.
- **Under `pr`** (`:647-652`): `tick-pr.sh` `start`/`open`/`merge` is run per item before the next item's rebase.
- **Batch selects from the roadmap only today** (`:643-646`: "`--batch` selects from the roadmap only today, so every batch item is `roadmap`-sourced").
- **A rebased head rarely qualifies for tree-equivalence** (`:567`). The rebase already costs a full CI wait, so ticking after it adds no further wait.

### Target Architecture

The lane per item under `in-task-pr`:

1. rebase (unchanged; the first item is rebased too when `tick-in-pr.js needs-rebase` answers `stale`);
2. `probe` → tick if `none` → push (site `tick-in-pr`);
3. verify green on the new head;
4. merge. A conflicting merge runs one `drop`, rebase and re-tick, else HALT;
5. `merged: true, ticked: true`.

Step 0 runs `probe` on each non-terminal item's branch and records `tickCommit`. For items whose `merged` advanced, it reads `row_state` on the base. That is the same reconcile as `develop-next` Step 0.1, per item.

### Other code that does this job

- `develop-next` Step 0.1's reconcile. Batch **calls the same engine** and does not restate it. The SKILL.md cites `develop-next` for the answers' meaning, the way `:648` already does for `tickVia: pr`.

### Design constraints (review 1, 2026-12-02)

1. **Batch carries its own fenced blocks; the prose cites `develop-next`.** The engine calls are
   batch-specific (paths under `.agents/skills/develop-batch/references/`, a per-item state file), and a
   block test can only run a block that is in `skills/develop-batch/SKILL.md` (obs #258). "Cited, not
   restated" applies to what each engine answer *means*, not to the block that calls it.
2. **The in-PR tick runs in the item's worktree, and the state lives in the main tree.** The item
   branch is checked out in `<worktreeRoot>/batch-<slug>`, so the main tree cannot `git checkout` it
   (git refuses a branch checked out in another worktree). The block runs with the worktree as its
   cwd, as Step 3.1's rebase and the `ci-tree-equivalence.js` block already do. It binds
   `STATE_FILE` to the main tree's `.claude/state/develop-batch.state.json` (for example from
   `git rev-parse --git-common-dir`), and reads and writes the item by `id`
   (`(.items[] | select(.id == $id) | .tickCommit) = $sha`).
3. **Per-item run-state fields.** `tickCommit` (string or `null`) and `tickRetried` (boolean) are added to
   each `items[]` entry in the Run state schema. A missing field reads as `null` / `false`, so a v2
   state file resumes without migration.
4. **The base half of the Step 0 reconcile reads the row through an engine.** `develop-next`'s
   `row_state` is an inline shell function, not an engine. Prefer `roadmap-tick.js --check` on the base
   after the pull, as `develop-next` Step 4's in-task-pr block does (`already` → `ticked: true`;
   `would-tick` → the `pr` route). Either way, never a new row pattern.
5. **Parity with `develop-next` Step 3's in-PR tick: guard list.** Read off `skills/develop-next/SKILL.md`
   Step 3 (the route block, the tick block and the merge-refusal block). Each guard is **kept** in the
   batch block, unless a disposition says otherwise:
   - the input-substitution guard (`*'{'*` → HALT);
   - the `route` call (`--pr-base` / `--base`). Batch items always target `<baseBranch>` (bug.18), so
     `route` answers `in-task-pr` once `batch-unsupported` is gone;
   - the tracked-tree-clean check (in the worktree);
   - the branch checkout: **different**, because the worktree already has the branch checked out.
     Assert `HEAD` is the item branch, and HALT otherwise;
   - `probe`: a non-zero exit HALTs, and nothing is written unless it answers `none`;
   - the divergence check (`origin/<branch>` must be an ancestor of `HEAD`);
   - `needs-rebase`: rebase and `--force-with-lease` push only on `stale`, HALT on `unknown`;
   - `roadmap-tick.js --wording accepted` with the `CL_ARGS` / `LF_ARGS` / `CLT` arrays (task.341, task.348)
     and the partial-write HALT;
   - `on-branch` / `on-branch-unpushed`: fast-forward only;
   - the push through `push-policy.sh --site tick-in-pr`, then recording `tickCommit`;
   - the merge-refusal block: `refusal` → `wait` / `retick` / HALT, with `tickRetried` spent before
     `drop`, then the fetch, rebase and lease push, and `tickCommit` cleared;
   - the registry arm: **dropped**, because batch selects from the roadmap only (§ 4 Out of Scope).
6. **Reconstruction states the resume must hold in** (each one ends with one ticked row and one
   Change Log row per item):
   (a) a tick written and uncommitted in the worktree → `probe` answers `uncommitted` → HALT;
   (b) a tick committed and unpushed → `on-branch-unpushed` → push and record;
   (c) a tick pushed with `tickCommit` unrecorded → `on-branch` → record;
   (d) `tickCommit` recorded and the merge not yet run → the lane resumes at verify, with no re-tick;
   (e) a refusal whose retry is spent, with the run halted part-way through `drop` or the rebase →
       the next refusal HALTs (`tickRetried: true`);
   (f) merged on the platform, with `merged: false` → the existing Step 0 PR-state reconcile;
   (g) `merged: true, ticked: false` → the base read (constraint 4) → `ticked: true` and no re-tick.

---

## 4. Scope

### In Scope

✅ `/develop-batch` Step 0 tick reconcile (`probe` per item, `row_state` for merged items)
✅ `/develop-batch` Step 3 in-PR tick after the rebase
✅ `tick-in-pr.js route`: drop the `batch-unsupported` answer, and update its test
✅ The batch config table (`:51`) and `configuration.md`'s fallback list

### Out of Scope

❌ Registry-sourced batch items (batch selects from the roadmap only)
❌ Anything in `/develop-next`; task 335 owns it
❌ Reconciling `ticked` under `push`/`pr` for batch. It could reuse the same reconcile, but it is not needed for this route. Note it as a follow-up if it is not covered for free.

---

## 5. Breaking Changes

None. API stable. Opt-in. Under `push` and `pr`, batch behaves as before.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.336.plan.develop-batch-ticks-inside-the-item-pr.md](task.336.plan.develop-batch-ticks-inside-the-item-pr.md)

### Phase 1: Tests first

**Risk**: Low. **Depends on**: task 335 merged.

- [x] Batch-shaped integration tests: two items whose roadmap rows are adjacent, merged serially, end with exactly two Change Log rows and two ticked rows; a resume after item 1's tick commit writes no second row. **Deviation:** written in `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`, not `tick-in-pr.test.mjs`, because they run the SKILL.md blocks themselves rather than the engine alone
- [x] `route --skill develop-batch --tick-via in-task-pr` → `in-task-pr`, which goes red against task 335's engine
- [x] A block test for develop-batch, in the style of `shared/resources/tests/tick-in-pr-blocks.test.mjs` (which extracts develop-next's fenced `tick-in-pr.js` blocks and runs them with `bash -u` against a temporary repo with a bare `origin`). It extracts the new Step 0 reconcile block and Step 3 in-PR tick block from `skills/develop-batch/SKILL.md` and runs them as written, asserting on the repo, not on the SKILL.md text (task.335 gate 7: the develop-batch block "is executed by no committed test")

### Phase 2: Engine and lane

**Risk**: Medium. **Depends on**: Phase 1.

- [x] `route`: remove `batch-unsupported`
- [x] `develop-batch/SKILL.md` Step 3: the in-PR item after the rebase, each block with the input guard; the tick itself is written with `roadmap-tick.js` (task 337), as task 335's in-PR route does
- [x] Step 0: the per-item `probe` reconcile, with the base half through `roadmap-tick.js --check` (design constraint 4) rather than `row_state`; replace the "`ticked` is not reconciled here" sentence

### Phase 3: Docs and release

**Risk**: Low. **Depends on**: Phase 2.

- [x] Config table `:51`, `configuration.md` fallback list, `CHANGELOG.md` `[Unreleased]`, `npm run bundle`

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/develop-batch/SKILL.md`: Step 0 (`:143-170`), Step 3 (`:436-680`), config table (`:51`)
2. ✅ `shared/resources/tick-in-pr.js`: `route`

### Files to Modify (Tests)

3. ✅ `shared/resources/tests/tick-in-pr.test.mjs`
4. ✅ `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs` (new, or a develop-batch section in `tick-in-pr-blocks.test.mjs` sharing its extract-and-run helpers)

### Tests that pin the touched documents (read before editing)

- `evals/develop-batch/protocol/*.test.mjs` and `evals/develop-batch/unit/*.test.mjs`: grep for `ticked`, `tickVia` and `tick-pr`
- Removed-literal sweep (review 1; `git grep -n -e batch-unsupported -e "not reconciled here" -e "not supported in a batch" -- '*.test.*' 'evals/**' 'tests/**'`): `shared/resources/tests/tick-in-pr.test.mjs:274` (`[0, "pr", "batch-unsupported"]`) is the only hit, and it is updated in Phase 1
- `shared/resources/tests/roadmap-tick-call-sites.test.mjs`: reads **every** bash block of develop-batch's SKILL.md. Each new block that calls `roadmap-tick.js` or a file-reading `tick-in-pr.js` command must pass the `CL_ARGS` / `LF_ARGS` arrays and bind `CLT` (floors 3 and 4 are minima, so the new blocks raise the counts)
- `shared/resources/tests/push-policy.test.mjs`: every `git push` in develop-batch's SKILL.md must ask `push-policy.sh` or be exempt. The new pushes ask `--site tick-in-pr`, and the `tick-in-pr` row of `shared/resources/push-policy.sh`'s site table (`:67`, which names develop-next only) gains develop-batch
- `shared/resources/tests/tick-in-pr-blocks.test.mjs`: hard-codes develop-next's SKILL.md. Reuse its extract-and-run helpers for the batch test rather than copying them; copied helpers must keep its `t.after` temp-dir removal (`scripts/test-tmpdir.mjs` ratchet)
- `docs/reference/configuration.md`: `:171` (the example comment) and `:324` (the `developNext.tickVia` row: "`in-task-pr` (task.335, `develop-next` only)" and "`develop-batch` (until task 336)")

### Files to Modify (Documentation)

5. ✅ `docs/reference/configuration.md` (`:171`, `:324`), `CHANGELOG.md` (`[Unreleased]`, above `## [v0.74.0]`)
6. ✅ `shared/resources/push-policy.sh`: the `tick-in-pr` site row names develop-batch too

### Generated

7. ✅ `skills/develop-batch/references/tick-in-pr.js` and other bundled copies (`npm run bundle`)

---

## 8. Testing Strategy

### Unit Tests

- `route` for batch → `in-task-pr` (mutation: restore `batch-unsupported` → red)

### Integration Tests

- Two-item serial batch, adjacent roadmap rows → two rows, two Change Log rows, no conflict left behind
- Resume after item 1's tick commit, before its flag → no second row
- Resume after item 1's merge, before its flag → Step 0 reads `row_state` on the base → `ticked: true`, and no re-tick
- Control: a roadmap Change Log with no Version column, with the same counts
- Block test: develop-batch's Step 0 and Step 3 `tick-in-pr.js` blocks are extracted from `skills/develop-batch/SKILL.md` and run as written (bash `-u`, stubbed `gh`, `push-policy.sh` and `resolve-platform.sh`, real engines). The test fails when it extracts zero blocks (a non-vacuity floor), and a mutation in a block turns it red
- Block test, worktree shape (design constraint 2): the Step 3 tick block runs with an item **worktree** as its cwd and a main-tree state file holding two items. It asserts that the tick commit is the worktree branch's `HEAD` and is pushed to `origin`, that only that item's `tickCommit` is written, and that no `docs/*-tick-*` branch exists locally or on `origin`
- Reconstruction states (a)–(g) of design constraint 6: one case each, asserting one ticked row and one Change Log row per item

### Consumer Tests

- `/develop-batch --dry-run` with `tickVia: in-task-pr` in a scratch config

---

## 9. Success Criteria

### Functional

- [ ] Under `in-task-pr`, a batch of N roadmap items opens N PRs and no `docs/*-tick-*` branch. Held by the two-item integration test and the worktree-shape block test (§ 8), which assert that no `docs/*-tick-*` branch exists
- [ ] Every resume case in § 8 ends with one Change Log row per item, including reconstruction states (a)–(g) of design constraint 6
- [ ] `push`/`pr` batch behaviour unchanged: the existing batch suites pass
- [ ] Every `tick-in-pr.js` block in `skills/develop-batch/SKILL.md` is run as written by a committed block test that asserts on the repo state and fails when it extracts no blocks (task.335 gate 7 future item)

### Performance

- [ ] The tick adds no CI wait beyond the one the rebase already costs. In Step 3 the in-PR tick block sits before the verify-green step, so the head that CI and the quality gate read is the tick commit and only one CI run covers both. Held by the worktree-shape block test, which asserts the pushed head is the tick commit, and by the QA report's per-item CI line

### Code Quality

- [ ] `npm run test:remote` passes, also under `CI=true`; `npm run bundle:check` clean; `quick_validate.py skills/develop-batch` passes
- [ ] Each fix is mutation-proved

### Migration

- [ ] `configuration.md` no longer lists batch as a fallback; `CHANGELOG.md` entry

Results are recorded in the QA report and the gate file.

---

## 10. Risk Assessment

### High Risk Areas

1. **A re-tick on a batch resume.** Mitigation: Step 0 per-item `probe` and `row_state`; the § 8 resume tests.

### Medium Risk Areas

1. **One item's merge conflict sinking the rest.** Mitigation: the existing rule that one item's HALT does not sink the batch (`:403`). The item HALTs with its `tickCommit` recorded.

### Low Risk Areas

1. Wording and report lines.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: a duplicate row; a tick without its work on the base
- **Steps**: revert the PR, which restores `batch-unsupported`; batch falls back to `pr`
- **Validation**: batch suites green; a dry run shows `pr`

### Partial Rollback

- Keep the Step 0 reconcile (useful on its own) and revert the Step 3 in-PR item.

### Forward Fix

- Report lines and docs.

### Rollback Triggers

- **Critical**: a duplicate tick. **Non-critical**: wording.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-03
**Quality Score**: 95/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.336.qa.7.develop-batch-ticks-inside-the-item-pr.md](./task.336.qa.7.develop-batch-ticks-inside-the-item-pr.md)
- **Gate File**: [task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml](./task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml)

### Test Coverage Summary
- **Tests Executed**: 50
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
Cycle 7 closes finalise run 1's criterion-7 gap: a new block test holds CR-4 and goes red when CR-4 is reverted. One low, advisory cleanup (CR-1: widen the test's scan to every block).

## Definition of Done — run 1 gaps (historical, superseded by run 2 below)

**Status (run 1):** IN PROGRESS — both gaps were closed by QA cycle 7 and the final-head remote suite

### QA Gate Status

**QA Report**: `task.336.qa.6.develop-batch-ticks-inside-the-item-pr.md`
**Gate File**: `task.336.gate.6.develop-batch-ticks-inside-the-item-pr.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 95/100

### Missing Criteria:

- [ ] Success criterion 6: no committed record shows `npm run test:remote` green, plain and under `CI=true`, on the code at the PR head, and `npm run bundle:check` was last recorded clean only at QA cycle 1.
- [ ] Success criterion 7: the cycle-1 CR-4 fix (main-tree derivation with `--path-format=absolute --git-common-dir` and the non-empty check) has no mutation proof on record.

### Next Steps:

- [ ] Record the remote suite result (plain and `CI=true`) on the current code, and a fresh `bundle:check`, in a committed artifact.
- [ ] Mutation-prove CR-4: revert its hunk and confirm a test that exercises the derivation goes red. If no test goes red, add one (a code change that re-enters QA).
- [ ] Re-run `/finalise`.

**Estimated Effort:** Small, if a test already holds CR-4. Medium, if one must be written.

**Gap Report Generated:** 2026-12-03

**Detailed Verification Log:** See `task.336.dod.1.develop-batch-ticks-inside-the-item-pr.md` for the full verification evidence.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.336.qa.7.develop-batch-ticks-inside-the-item-pr.md`
**Gate File**: `task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 95/100
**PR Review (5c)**: `task.336.pr-review.3.develop-batch-ticks-inside-the-item-pr.md`, CONCERNS. The findings were doc-only and are fixed.

All Definition of Done criteria have been verified (run 2):

✅ **Acceptance Criteria:** 8/8 met. Criteria #6 and #7, the run 1 gaps, are closed:
- #6: the final-head `test:remote` passed plain and under `CI=true`.
- #7: the CR-4 block test was mutation-proved.

✅ **Tests & PR:** PR #1004. No reviews are required, so the Step 5c review report stands in. CI is green on `829eca198` (6 checks).
✅ **Documentation:** CHANGELOG (task 336), `configuration.md`, `workflows.md` and the develop-batch SKILL.md are updated.
✅ **Security Review:** PASS. The probe plan ran 24 candidates and none reproduced, so the boundary held.
✅ **Compliance Review:** Not applicable (internal tooling).

**Task marked as ACCEPTED on:** 2026-12-03

**Detailed Verification Log:** See `task.336.dod.2.develop-batch-ticks-inside-the-item-pr.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-28 | 1.0 | Initial draft — split from task 335 (develop-batch support) with the owner | create-task |
| 2026-12-01 | 1.1 | Added a block test for develop-batch's `tick-in-pr.js` blocks (Phase 1, § 8, a Functional criterion, Files). It is folded in from task.335 gate 7's future item, "develop-batch SKILL.md changed block is executed by no committed test", because this task replaces that block (approved by the owner) | owner amendment |
| 2026-12-02 | 1.2 | Review passed (8/10). Added design constraints (batch keeps its own blocks, which run in the item worktree; per-item `tickCommit` / `tickRetried`; the base reconcile goes through an engine; a parity guard list; reconstruction states a–g), the pinning tests found by the removed-literal sweep, the worktree-shape block test, and test-backed wording for two criteria | review-task |
| 2026-12-02 |  | Status → ready-for-development | review-task |
| 2026-12-03 |  | Implemented: `route` answers `in-task-pr` for develop-batch and needs both bases; develop-batch Steps 0 and 3 tick in each item's PR from its worktree; block test `tick-in-pr-batch-blocks.test.mjs`. Status → ready-for-review | develop |
| 2026-12-03 |  | QA gate FAIL (80/100) — 1 finding (T336-CR-1: Step 3.1's rebase is never pushed). Status → in-progress | qa-task |
| 2026-12-03 |  | QA findings fixed — cycle 1, 1 iteration. T336-CR-1: Step 3.1 is now a fenced block that rebases and pushes (new push-policy site `batch-rebase`), and the two-item test runs that block. CR-4: the main-tree path is derived from an absolute `--git-common-dir` with a non-empty check. Status → ready-for-review | qa-fix |
| 2026-12-03 |  | QA gate FAIL (80/100), cycle 2 refute: T336-CR-1 closed. New finding T336-CR-5: Step 3.1's force-push can delete commits that exist only on origin | qa-task |
| 2026-12-03 |  | QA findings fixed — cycle 2, 1 iteration. T336-CR-5: Step 3.1 halts when origin/<branch> is not an ancestor of HEAD, and pins the lease to the SHA it checked. CR-6: it names a rebase left in progress. Both are tested and mutation-proven | qa-fix |
| 2026-12-03 |  | QA gate CONCERNS (90/100), cycle 3: T336-CR-5 closed. New finding T336-CR-7 (medium): the push-failure recovery commands lease bare | qa-task |
| 2026-12-03 |  | QA findings fixed — cycle 3, 1 iteration. T336-CR-7: every batch force-push and every printed recovery is pinned to the SHA origin should hold, with a race test at each push site and a resume test. The skill-shape phrase is restored | qa-fix |
| 2026-12-03 |  | QA gate CONCERNS (90/100), cycle 4: T336-CR-7 closed. New findings: T336-CR-8 (medium), the race tests do not hold the push-site pin; T336-CR-9 (low), the 1a HALT lists the base's commits as the item's own | qa-task |
| 2026-12-03 |  | QA findings fixed — cycle 4, 1 iteration. The race tests now refresh the worktree's tracking ref after the race, so each push site's pin is held; with all three pushes reverted to bare leases, all three tests go red. The 1a HALT lists origin/<base>..HEAD, and a new 1a resume test covers it | qa-fix |
| 2026-12-03 |  | QA gate PASS (95/100), cycle 5: T336-CR-8 and T336-CR-9 closed, no new findings | qa-task |
| 2026-12-03 |  | QA findings fixed — cycle 6, 1 iteration. PR review PC-1: the § 8 consumer test (`/develop-batch --dry-run` under a scratch `tickVia: in-task-pr` config) was run read-only and recorded in the implementation report. PC-2 is left to this cycle's QA run | qa-fix |
| 2026-12-03 |  | QA gate PASS (95/100), cycle 6: PR review PC-1 and PC-2 closed, 0 open findings (1 advisory cleanup) | qa-task |
| 2026-12-03 |  | DoD incomplete — 2 gaps identified (criteria 6 and 7) | finalise |
| 2026-12-03 |  | QA re-entered after finalise gaps (cycle 7): a block test now holds CR-4 and was mutation-proved | develop-task |
| 2026-12-03 |  | QA gate PASS (95/100), cycle 7: finalise criterion-7 gap closed, 0 open findings (1 advisory cleanup) | qa-task |
| 2026-12-03 | 1.3 | DoD passed — accepted (PR #1004), run 2: criteria 6 and 7 closed | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: tests first
- [x] Phase 2: engine and lane
- [x] Phase 3: docs and release

## References

- Task 335: develop-next ticks inside the item's own PR
- `skills/develop-batch/SKILL.md` Steps 0 and 3; task.188 (the deferred batch tick reconcile)

## Notes

- QA artifacts co-locate here: `task.336.qa.{N}…`, `task.336.gate.{N}….yml`.
