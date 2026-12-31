# Bug Report: Task 387 - the exec detector misses quoted commands

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-4
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

`tests/lib/docs-reads.js:72` does not see an `exec` command when a quote stands before or around the
path.

## Steps to Reproduce

`readsDocsInSource` answers false for `execSync('git grep -n "foo" -- docs')`, for
`execSync("cat 'docs/a.md'")` and for ``execSync(`grep -r "x" docs`)``. It answers true for
`execSync("git grep -n foo -- docs")`.

## Expected Behavior

Each reads the repository's documents, so each answers true.

## Actual Behavior

The three quoted forms answer false.

## Impact

A new test written this way would be left out of the docs-only check while the guard passes. No
tracked test is left out today.

## Recommendation

Match the command up to its own closing delimiter, allowing the other quote characters, or narrow the
header's list and use the guard's `HAND` map.

## Developer Fix Cycle

### Iteration 1

#### Fix Implementation

**Date**: 2026-12-28

**Decision**: Narrow the promise (approved at the QA loop-limit escalation). The detector is unchanged.

**Fix Description**: The header of `tests/lib/docs-reads.js` now promises an `exec` command only when no
other quote stands before the path, and names the quoted forms as not looked for. A test written that
way is added to the guard's `HAND` map by hand.

**Testing**: A check of every listed form and named miss against the detector: 0 wrong.

## Status History

| Date       | Status       | Changed By | Notes                    |
| ---------- | ------------ | ---------- | ------------------------ |
| 2026-12-28 | New          | qa-task    | Found in QA cycle 5      |
| 2026-12-28 | Ready for QA | qa-fix     | Resolved by narrowing    |
| 2026-12-28 | Closed | qa-task | Verified by task.387.qa.6.docs-only-ci-check-time-limit.md |
