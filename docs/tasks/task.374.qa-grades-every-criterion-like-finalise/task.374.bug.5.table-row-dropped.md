# Bug Report: Task 374 - A mistyped disqualified-table row is silently dropped

**Task**: [Link](./task.374.qa-grades-every-criterion-like-finalise.md)
**Bug ID**: TASK-374-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

`readDisqualified` halts only when no row parses. A row that does not parse beside good ones is
skipped.

## Steps to Reproduce

Add `new-thing.js#Parser.parse` in backticks, or a row without backticks, to the table and check a
reason naming it.

## Expected Behavior

The check halts and names the row.

## Actual Behavior

The row is dropped and the reason holds.

## Impact

An entry a maintainer believes is disqualified can be recorded as `boundary: internal`.

## Recommendation

Halt on any table body row that does not parse, and test a bad row beside good ones.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-26

**Root Cause**: The reader kept the rows it could parse and ignored the rest.

**Fix Description**: Every row from the delimiter to the first blank line must give an entry. A bad row, a missing delimiter or a table split by a blank line throws.

**Files Modified**: `shared/resources/internal-boundary.js`

**Testing**: a row that gives no entry throws rather than dropping out of the list

## Status History

| Date | Status | By | Note |
| --- | --- | --- | --- |
| 2026-12-26 | New | qa-task | Gate 4 CR-1 |
| 2026-12-26 | Ready for QA | qa-fix | Iteration 1 |
| 2026-12-26 | Closed | qa-task | Verified by gate 5 |
