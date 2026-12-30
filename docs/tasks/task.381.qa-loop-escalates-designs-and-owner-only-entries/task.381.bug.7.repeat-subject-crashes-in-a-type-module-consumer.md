# Bug Report: Task 381 - repeat-subject.mjs crashes under `"type": "module"`

**Task**: [Link](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Bug ID**: TASK-381-BUG-7
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

Since `6c40f7729` the module imports `qa-diminishing-returns.js`, a CommonJS file. Under a package of `"type": "module"` Node loads that file as ESM.

## Steps to Reproduce

Copy the three bundled files beside a `package.json` holding `{"type":"module"}` and run `repeat-subject.mjs`.

## Expected Behavior

It prints its JSON, as the `fed89ac62` version does in the same directory.

## Actual Behavior

`SyntaxError: The requested module './qa-diminishing-returns.js' does not provide an export named 'default'`.

## Impact

The command fails at load in such a consumer project.

## Developer Fix Cycle

### Iteration 1

**Root cause**: a self-contained ESM script was given an import of a CommonJS file.
**Fix**: the import is gone.
**Files**: `shared/resources/repeat-subject.mjs`; test `the script runs alone in a consumer whose package is type: module` (red before the fix).

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 6 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed |
| 2026-12-31 | Closed | qa-task | Verified by task.381.qa.7.qa-loop-escalates-designs-and-owner-only-entries.md |
