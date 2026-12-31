# Bug Report: Task 394 - A bug run stopped before its verification record resumes past it

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-19
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

The `develop-bug` rows of the `openPr: late` resume table read the Verify Cycle **Verdict** in the implementation report. The verify loop logs that verdict at 5a, and only then does **On PASS** write the `#### QA Verification` record, with its `**Verified head**`, into the bug report.

## Steps to Reproduce

1. A `develop-bug` run under `openPr: late` logs `**Verdict**: PASS`.
2. The run stops before **On PASS** writes the bug report record.
3. Resume. The table sends the run to **When a verify passes** step 1.

## Expected Behavior

The resume goes back to the step that writes the record.

## Actual Behavior

The readiness script refuses with `no-passing-review`, and each later resume takes the same route. Nothing unreviewed is permitted.

The refusal is held by the test `a bug run with no passing verification that names a commit is not ready`; the order of the two writes is read from the verify loop document.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.7.open-the-pr-after-review.md |
