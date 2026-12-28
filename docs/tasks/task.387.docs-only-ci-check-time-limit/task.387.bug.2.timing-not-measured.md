# Bug Report: Task 387 - criterion 5 has no timing at the reviewed head

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

Success criterion 5 bounds the median of five runs of the docs-only check. The last five runs were
taken at `d58531aed`. Code changed after it (`e8b2b9d97`), so those figures are not evidence for the
head under review.

## Expected Behavior

Five timed runs at the head the gate judges, with the load beside each, recorded in the QA report.

## Actual Behavior

No run is recorded at this head.

## Impact

Finalise would grade the criterion as failed.

## Recommendation

Take the five runs after the cycle 4 fixes, and record them in the cycle 5 QA report.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-28

The runs in the record predate the last code change. There is no code defect to find.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-28

Took five runs of `npm run format:check && npm run test:docs && npm run eval:all` on the laptop at
`0411efe78`, the head with the cycle 4 fixes. All exited 0.

| Run | Time | 1-minute load before → after |
| --- | ---- | ---------------------------- |
| 1 | 237 s | 0.40 → 1.39 |
| 2 | 236 s | 1.39 → 1.33 |
| 3 | 239 s | 1.33 → 1.60 |
| 4 | 236 s | 1.60 → 1.51 |
| 5 | 237 s | 1.51 → 1.30 |

Median 237 s, limit 285 s. No outliers.

**Verification Steps for QA**: record these figures in the cycle 5 QA report, and confirm no code
changed after `0411efe78`.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-28 | New | qa-task | Found in QA cycle 4 |
| 2026-12-28 | In Progress | qa-fix | Investigation started |
| 2026-12-28 | Ready for QA | qa-fix | Five runs taken at `0411efe78` |
| 2026-12-28 | Closed | qa-task | Verified by task.387.qa.5.docs-only-ci-check-time-limit.md |
