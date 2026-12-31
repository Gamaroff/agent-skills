# Bug Report: Task 374 - A disqualified `internal` entry holds when quoted, bold or line-numbered

**Task**: [Link](./task.374.qa-grades-every-criterion-like-finalise.md)
**Bug ID**: TASK-374-BUG-2
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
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

### Iteration 2

**Date**: 2026-12-26

**Root Cause**: One pattern answered two questions: is the reason well formed, and is its entry disqualified. Tightening it refused valid paths; loosening it let marks hide an entry.

**Fix Description**: The two are now separate. Any `path#export` is well formed. The disqualified table is matched on the file name and export with punctuation, line suffix and extension ignored.

**Files Modified**: `shared/resources/internal-boundary.js`

**Testing**: an empty, a prose-led and a disqualified reason are refused; a path#export is accepted whatever its path holds. The 26 probe cases: 0 reproduce, 0 refused wrongly.

### Iteration 3

**Date**: 2026-12-26

**Root Cause**: The check parsed the path to find a file name, so each new spelling of a path was a new way past it.

**Fix Description**: The path is no longer parsed. A listed entry is matched when the path holds its file name and the text after `#` holds its export, on letters and digits only.

**Files Modified**: `shared/resources/internal-boundary.js`, `shared/resources/finalise-dod-security-prompt.md`, `skills/finalise/SKILL.md`

**Testing**: an empty, a prose-led and a disqualified reason are refused; a path#export is accepted whatever its path holds. The 31 probe cases: 0 reproduce, 0 refused wrongly.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-26 | New          | QA         | Filed by gate 1 |
| 2026-12-26 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-26 | Reopened     | QA         | A leading `_`, `-` or `@` still holds, and valid route files are refused (gate 2 QA-1, CR-2) |
| 2026-12-26 | Ready for QA | qa-fix     | Iteration 2 |
| 2026-12-26 | Reopened | qa-task | A line:column suffix or backslashes still pass (gate 3 QA-1) |
| 2026-12-26 | Ready for QA | qa-fix | Iteration 3 |
| 2026-12-26 | Closed | qa-task | Verified by gate 4 |
