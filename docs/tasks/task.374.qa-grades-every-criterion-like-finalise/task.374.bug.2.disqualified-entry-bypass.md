# Bug Report: Task 374 - A disqualified `internal` entry holds when quoted, bold or line-numbered

**Task**: [Link](./task.374.qa-grades-every-criterion-like-finalise.md)
**Bug ID**: TASK-374-BUG-2
**Severity**: MEDIUM
**Priority**: P1
**Status**: Ready for QA
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

`internal-boundary.js` takes everything before `#` as the path. A leading quote or `**`, or a `:12`
line suffix, stays in the file name and misses the disqualified table.

## Steps to Reproduce

Run the probe: `task.374.qa.1.security.run.json` records 4 of 15 cases reproducing
(`present-but-inert`).

## Expected Behavior

A disqualified entry is refused however it is written.

## Actual Behavior

`"report-lint.js#lintReport — pure"`, `'report-lint.js#lintReport'`, `**report-lint.js#lintReport**`
and `report-lint.js:12#lintReport` all hold.

## Impact

QA's read-back and finalise Step 3c accept `boundary: internal` for an entry a sink models.

## Recommendation

Restrict the path to file-name characters, or strip quotes, emphasis and line suffix before matching.
Add the four shapes to the tests.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-26

**Root Cause**: The path pattern accepted any non-space character, so a quote, bold marker or line suffix became part of the file name.

**Fix Description**: The path is now an accepted shape: directory segments, then a file name with an extension. Anything else is refused. The probe cases re-run with 0 of 15 reproducing.

**Files Modified**: `shared/resources/internal-boundary.js`

**Testing**: an empty, a prose-led and a disqualified reason are refused

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-26 | New          | QA         | Filed by gate 1 |
| 2026-12-26 | Ready for QA | qa-fix     | Fix implemented |
