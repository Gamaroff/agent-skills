---
id: task.336
title: "develop-batch ticks inside the item's own PR"
type: task
description: "Let /develop-batch honour developNext.tickVia: in-task-pr by ticking each item after its existing per-item rebase, and add the batch tick reconcile that task.188 deferred."
tags: [develop-batch, tick, merge-gate, handoff]
category: infrastructure
status: planned
priority: Medium
risk_level: medium
created: 2026-11-28
updated: 2026-12-01
assignee: Claude
estimated_effort_hours: 8
github_issue: 971
---

# Technical Task: develop-batch ticks inside the item's own PR

**GitHub Issue**: [#971](https://github.com/Gamaroff/agent-skills/issues/971)

**Status:** Planned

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

- [ ] Batch-shaped integration tests in `shared/resources/tests/tick-in-pr.test.mjs`: two items whose roadmap rows are adjacent, merged serially, end with exactly two Change Log rows and two ticked rows; a resume after item 1's tick commit writes no second row
- [ ] `route --skill develop-batch --tick-via in-task-pr` → `in-task-pr`, which goes red against task 335's engine
- [ ] A block test for develop-batch, in the style of `shared/resources/tests/tick-in-pr-blocks.test.mjs` (which extracts develop-next's fenced `tick-in-pr.js` blocks and runs them with `bash -u` against a temporary repo with a bare `origin`). It extracts the new Step 0 reconcile block and Step 3 in-PR tick block from `skills/develop-batch/SKILL.md` and runs them as written, asserting on the repo, not on the SKILL.md text (task.335 gate 7: the develop-batch block "is executed by no committed test")

### Phase 2: Engine and lane

**Risk**: Medium. **Depends on**: Phase 1.

- [ ] `route`: remove `batch-unsupported`
- [ ] `develop-batch/SKILL.md` Step 3: the in-PR item after the rebase, each block with the input guard; the tick itself is written with `roadmap-tick.js` (task 337), as task 335's in-PR route does
- [ ] Step 0: the per-item `probe` and `row_state` reconcile; replace the "`ticked` is not reconciled here" sentence

### Phase 3: Docs and release

**Risk**: Low. **Depends on**: Phase 2.

- [ ] Config table `:51`, `configuration.md` fallback list, `CHANGELOG.md` `[Unreleased]`, `npm run bundle`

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

### Files to Modify (Documentation)

5. ✅ `docs/reference/configuration.md`, `CHANGELOG.md`

### Generated

6. ✅ `skills/develop-batch/references/tick-in-pr.js` (`npm run bundle`)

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

### Consumer Tests

- `/develop-batch --dry-run` with `tickVia: in-task-pr` in a scratch config

---

## 9. Success Criteria

### Functional

- [ ] Under `in-task-pr`, a batch of N roadmap items opens N PRs and no `docs/*-tick-*` branch
- [ ] Every resume case in § 8 ends with one Change Log row per item
- [ ] `push`/`pr` batch behaviour unchanged: the existing batch suites pass
- [ ] Every `tick-in-pr.js` block in `skills/develop-batch/SKILL.md` is run as written by a committed block test that asserts on the repo state and fails when it extracts no blocks (task.335 gate 7 future item)

### Performance

- [ ] The tick adds no CI wait beyond the one the rebase already costs (the QA report notes the CI line per item)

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

## Change Log

<!-- change-log-start -->
| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-28 | 1.0 | Initial draft — split from task 335 (develop-batch support) with the owner | create-task |
| 2026-12-01 | 1.1 | Added a block test for develop-batch's `tick-in-pr.js` blocks (Phase 1, § 8, a Functional criterion, Files). It is folded in from task.335 gate 7's future item, "develop-batch SKILL.md changed block is executed by no committed test", because this task replaces that block (approved by the owner) | owner amendment |
<!-- change-log-end -->

## Progress Tracking

- [ ] Phase 1: tests first
- [ ] Phase 2: engine and lane
- [ ] Phase 3: docs and release

## References

- Task 335: develop-next ticks inside the item's own PR
- `skills/develop-batch/SKILL.md` Steps 0 and 3; task.188 (the deferred batch tick reconcile)

## Notes

- QA artifacts co-locate here: `task.336.qa.{N}…`, `task.336.gate.{N}….yml`.
