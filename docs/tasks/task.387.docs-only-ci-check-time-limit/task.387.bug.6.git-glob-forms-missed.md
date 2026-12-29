# Bug Report: Task 387 - git glob forms the header promises are not seen

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

The header of `tests/lib/docs-reads.js` promises true for a `git ls-files` or `git grep` call whose
argument array holds a quoted path that starts with `docs` or is a `*.md` glob. The pattern sees fewer
than that.

## Steps to Reproduce

`readsDocsInSource` answers false for each of:

- `git(["ls-files", "--", "docs*"]);`
- `git(["ls-files", "--", "**/task.*.md"]);`
- `git(["grep", "-l", "x", "--", "*/*/*.md"]);`
- ``git([`ls-files`, `docs/a.md`]);``
- a `grep` call with more than 200 characters between the verb and the path

It answers true for `git(["ls-files", "--", "docs"]);`.

## Expected Behavior

The header and the pattern agree on which spellings are seen.

## Actual Behavior

The header promises all five; the pattern answers false. The 200-character limit is not stated.

## Impact

A new test written this way would be left out of the docs-only check while the guard passes. No
tracked test is left out today.

## Recommendation

Make the promise the set the suite enumerates: the header promises true for the positive samples of
`tests/docs-check-coverage.test.js` and describes them, no more. The alternative is another widening of
the pattern.

## Developer Fix Cycle

### Iteration 1

#### Fix Implementation

**Date**: 2026-12-29

**Decision**: Narrow the promise (approved at the QA loop-limit escalation). The detector is unchanged.

**Fix Description**: The header of `tests/lib/docs-reads.js` no longer describes forms. It promises
only the sources the guard test "the detectors see each spelling, and not a fixture's" asserts. None
of the spellings above is one of them, so none is promised.

**Testing**: The code of the two `.js` files is unchanged (every changed line is a comment); the guard
test passes 7 of 7.

## Status History

| Date       | Status       | Changed By | Notes                 |
| ---------- | ------------ | ---------- | --------------------- |
| 2026-12-28 | New          | qa-task    | Found in QA cycle 6   |
| 2026-12-29 | Ready for QA | qa-fix     | Resolved by narrowing |
| 2026-12-29 | Closed | qa-task | Closed by narrowing; verified by task.387.qa.7.docs-only-ci-check-time-limit.md |
