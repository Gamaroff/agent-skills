# Bug Report: Task 381 - An unquoted gate path with a brace or comma is cut

**Task**: [Link](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Bug ID**: TASK-381-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`repeat-subject.mjs` reads gate entries through `readTopIssues` since `6c40f7729`. That reader stops an unquoted value at `,`, `{` or `}`, on block lines too.

## Steps to Reproduce

Run `repeat-subject.mjs --severity high` with the same gate as both inputs, holding `file: app/{id}/route.ts` on a block line, and `--changed 'app/{id}/route.ts'`.

## Expected Behavior

`subjects` holds `app/{id}/route.ts`, as it does at `fed89ac62` and with the path quoted.

## Actual Behavior

`subjects` is empty.

## Impact

The design-decision halt and the structural-move offer do not fire for such a file, with no message.

## Developer Fix Cycle

### Iteration 1

**Root cause**: the module was moved onto a reader that ends an unquoted value at a flow character on every line.
**Fix**: the line-based reader is back; only a one-line `{…}` entry is split into its pairs. The quoted-value change to `qa-diminishing-returns.js` is reverted.
**Files**: `shared/resources/repeat-subject.mjs`, `shared/resources/qa-diminishing-returns.js`; test `gateFiles keeps an unquoted block path that holds a comma or braces` (red before the fix).

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 6 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed |
| 2026-12-31 | Closed | qa-task | Verified by task.381.qa.7.qa-loop-escalates-designs-and-owner-only-entries.md |
