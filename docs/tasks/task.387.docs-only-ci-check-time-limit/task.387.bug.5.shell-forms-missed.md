# Bug Report: Task 387 - two shell own-directory forms are missed

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

`tests/lib/docs-reads.js:31` does not see the test's own directory when the step up is inside the
`cd`, or when a redirect stands before `&& pwd`.

## Steps to Reproduce

`readsDocsInSource` answers false for `cat "$(cd "$(dirname "$0")/.." && pwd)/docs/a.md"` and for
`cat "$(cd "$(dirname "$0")" >/dev/null 2>&1 && pwd)/../docs/a.md"`. It answers true for
`cat "$(cd "$(dirname "$0")" && pwd)/../docs/a.md"`, and for the same paths held in a `HERE` or
`ROOT` variable first.

## Expected Behavior

Both read the repository's documents, so both answer true.

## Actual Behavior

Both answer false.

## Impact

A new shell test written this way would be left out of the docs-only check while the guard passes. No
tracked shell test uses either inline form.

## Recommendation

Accept a step up inside the `cd` and redirects before `&& pwd`, or narrow the header's list and use the
guard's `HAND` map.

## Developer Fix Cycle

### Iteration 1

#### Fix Implementation

**Date**: 2026-12-28

**Decision**: Narrow the promise (approved at the QA loop-limit escalation). The detector is unchanged.

**Fix Description**: The header of `tests/lib/docs-reads.js` now lists the three shell own-directory
forms it sees and names a step up or a redirect inside the `cd` as not looked for. A shell test written
that way is added to the guard's `HAND` map by hand.

**Testing**: A check of every listed form and named miss against the detector: 0 wrong.

## Status History

| Date       | Status       | Changed By | Notes                    |
| ---------- | ------------ | ---------- | ------------------------ |
| 2026-12-28 | New          | qa-task    | Found in QA cycle 5      |
| 2026-12-28 | Ready for QA | qa-fix     | Resolved by narrowing    |
| 2026-12-28 | Closed | qa-task | Verified by task.387.qa.6.docs-only-ci-check-time-limit.md |
