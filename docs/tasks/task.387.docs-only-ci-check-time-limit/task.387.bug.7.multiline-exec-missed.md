# Bug Report: Task 387 - a multi-line template command is not seen

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-7
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

The header of `tests/lib/docs-reads.js` promises true for `exec` or `execSync` on one command string
where the document follows a space or `=`. The pattern stops at a newline.

## Steps to Reproduce

`readsDocsInSource` answers false for a template literal written over two lines:

```js
execSync(`set -e
cat docs/a.md`);
```

It answers true for ``execSync(`cat docs/a.md`);``.

## Expected Behavior

One command string is seen however many lines it spans, or the header says the document must be on
its first line.

## Actual Behavior

The header promises it; the pattern answers false.

## Impact

A new test written this way would be left out of the docs-only check while the guard passes. No
tracked test is left out today.

## Recommendation

As for bug 6: make the promise the set the suite enumerates, or widen the pattern.

## Developer Fix Cycle

### Iteration 1

#### Fix Implementation

**Date**: 2026-12-29

**Decision**: Narrow the promise (approved at the QA loop-limit escalation). The detector is unchanged.

**Fix Description**: The header of `tests/lib/docs-reads.js` no longer promises `exec` forms in
general. It promises only the sources the guard test asserts; a command over two lines is not one.

**Testing**: The code of the two `.js` files is unchanged; the guard test passes 7 of 7.

## Status History

| Date       | Status       | Changed By | Notes                 |
| ---------- | ------------ | ---------- | --------------------- |
| 2026-12-28 | New          | qa-task    | Found in QA cycle 6   |
| 2026-12-29 | Ready for QA | qa-fix     | Resolved by narrowing |
| 2026-12-29 | Closed | qa-task | Closed by narrowing; verified by task.387.qa.7.docs-only-ci-check-time-limit.md |
