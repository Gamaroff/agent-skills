# Bug Report: Task 381 - An unquoted gate path with a brace or comma is cut

**Task**: [Link](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Bug ID**: TASK-381-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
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

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 6 |
