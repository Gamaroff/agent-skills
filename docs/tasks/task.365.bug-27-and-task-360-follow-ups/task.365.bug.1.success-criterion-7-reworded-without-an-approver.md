# Bug Report: Task 365 - Success criterion 7 was reworded to fit the evidence, with no approver

**Task**: [Link](./task.365.bug-27-and-task-360-follow-ups.md)
**Bug ID**: TASK-365-BUG-1
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-14

## Description

The reviewed criterion read: "The full suite passes, and `npm run lint:shell` and `npm run validate -- skills/finalise` pass".
During develop it became: "The full suite passes (9,912 passed, 2 failed; the two failures are already red on `origin/develop`, `tests/test-colab-runner.test.js`, outside this task), and …".

The added parenthesis states a failure inside a claim that the suite passes. That moves the criterion to fit the evidence, which `qa-task` forbids: the evidence moves, the criterion does not. `criteria-drift.js` reports it as `reworded`, `approved: false`.

## Steps to Reproduce

```bash
command node .agents/skills/qa-task/references/criteria-drift.js \
  --doc docs/tasks/task.365.bug-27-and-task-360-follow-ups/task.365.bug-27-and-task-360-follow-ups.md \
  --base-from-review develop --json
```

## Expected Behavior

The criterion carries its reviewed wording, or its change carries `approved by <name>`.

## Actual Behavior

`changed` holds criterion `#7`, `kind: reworded`, `approved: false`.

## Impact

The criterion as reviewed is not met on the server: the gate run had 9,912 passed and 2 failed, and a clean `origin/develop` worktree gave 9,906 passed and the same 2 failed. `/finalise` fails an unapproved edit and would fail the unedited criterion for the same reason.

## Recommendation

The owner chooses one of:

1. Restore the reviewed wording, then record the two failures as a deferred item or a bug, and approve the exception by name.
2. Keep the wording and add `approved by <name>` to it.

Never edit the criterion back without the owner: the remedy belongs to them.

## Developer Fix Cycle

### Iteration 1

#### Fix Implementation (New → Ready for QA)

**Date**: 2026-12-14

**Decision**: The owner (Lorien Gamaroff) chose option 2 when asked in the develop-next run: keep the wording and add the approval. Recorded as a Decisions Log entry in the implementation report.

**Fix**: Criterion 7 in the task document now ends `… pass (approved by Lorien Gamaroff, 2026-12-14)`. No other word of the criterion changed.

**Verification for QA**: run the Steps to Reproduce command. Expected: criterion `#7` is `reworded` with `approved: true` and `approver: "Lorien Gamaroff"`. Measured after the edit: `{"reason":"drift","changed":[{"id":"#7","kind":"reworded","approved":true,"approver":"Lorien Gamaroff"}]}`.

**Not fixed here, and filed separately:** the two `tests/test-colab-runner.test.js` failures that the parenthesis names. They are red on a clean `origin/develop`, so they are outside this task's diff.

## Status History

| Date       | Status       | Changed By | Notes                                             |
| ---------- | ------------ | ---------- | ------------------------------------------------- |
| 2026-12-14 | New          | qa-task    | Filed from QA cycle 1                             |
| 2026-12-14 | Ready for QA | qa-fix     | Owner approved the wording by name (option 2)     |
| 2026-12-14 | Closed | qa-task | Verified by task.365.qa.2.bug-27-and-task-360-follow-ups.md |
