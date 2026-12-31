# Bug Report: Task 387 - the git detector misses two spellings

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-3
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

`tests/lib/docs-reads.js:77` does not see a `git ls-files` or `git grep` call that names the documents
with pathspec magic, or whose argument list holds a `]` before the path.

## Steps to Reproduce

`readsDocsInSource` answers false for `["ls-files", "-z", "--", ":(glob)docs/**/*.md"]` and for
`["grep", "-n", "^[a-z]", "--", "docs"]`. It answers true for `["grep", "-n", "^a", "--", "docs"]`.

## Expected Behavior

Both read the repository's documents, so both answer true.

## Actual Behavior

Both answer false.

## Impact

A new test written this way would be left out of the docs-only check while the guard passes. No
tracked test is left out today.

## Recommendation

Allow pathspec magic before the path and stop using `]` as the boundary inside quoted arguments, or
narrow the header's list and use the guard's `HAND` map.

## Developer Fix Cycle

### Iteration 1

#### Fix Implementation

**Date**: 2026-12-28

**Decision**: Narrow the promise (approved at the QA loop-limit escalation). The detector is unchanged.

**Fix Description**: The header of `tests/lib/docs-reads.js` now lists only the forms the detector
sees and names pathspec magic and a `]` before the path as not looked for. A test written either way
is added to the guard's `HAND` map by hand.

**Testing**: A check of every listed form and named miss against the detector: 0 wrong.

## Status History

| Date       | Status       | Changed By | Notes                    |
| ---------- | ------------ | ---------- | ------------------------ |
| 2026-12-28 | New          | qa-task    | Found in QA cycle 5      |
| 2026-12-28 | Ready for QA | qa-fix     | Resolved by narrowing    |
| 2026-12-28 | Closed | qa-task | Verified by task.387.qa.6.docs-only-ci-check-time-limit.md |
