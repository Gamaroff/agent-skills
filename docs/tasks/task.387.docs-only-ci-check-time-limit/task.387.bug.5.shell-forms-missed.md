# Bug Report: Task 387 - two shell own-directory forms are missed

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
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
