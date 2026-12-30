# Bug Report: Task 381 - The resume refusal cannot be probed

**Task**: [Link](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Bug ID**: TASK-381-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

The owner-decision resume refusal is a fenced bash block in the resume contract. It decides on repository state, so it is a boundary. The `fence:` probe form cannot build a git repository, so no legitimate case can run and no probe can score it.

## Steps to Reproduce

Read the block under **Re-entry after an owner-decision or design-decision halt**: its `changed` and `unchanged` answers both need a commit that wrote the gate.

## Expected Behavior

The refusal is reachable by a probe form that can set up a repository.

## Actual Behavior

It is reachable only by the committed wiring test.

## Impact

The boundary the criteria name has no probe, and the DoD security check would fail on it.

## Recommendation

Move the check into a script and probe it with the `shell-argv:` form and a fixture setup.

## Developer Fix Cycle

### Iteration 1

**Root cause**: the refusal was a fenced block, which the probe engine cannot give a repository.

**Fix**: moved to `shared/resources/owner-change-since-gate.sh <doc-dir>`, which finds the newest
gate itself. Exit 0 re-enters; 1 and 2 refuse. The `shell-argv:` form reaches it with a fixture setup.

**Files modified**: the new script, `shared/resources/develop-pipeline-resume-contract.md`,
`evals/shared/tests/qa-owner-decision-wiring.test.mjs`.

**Testing**: mutations. Implementation report no longer excluded, and `unchanged` answered as
`changed`: each turns the refused-resume test red.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | New | qa-task | Found in QA cycle 1 |
| 2026-12-30 | Ready for QA | qa-fix | Extracted to a script |
| 2026-12-30 | Closed | qa-task | Verified in QA cycle 2: probe engages |
