# Bug Report: Task 375 - Evidence placed above an existing note is refused

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-9
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

Step 5 tells qa-fix to put evidence "on an indented line under" the criterion. When the criterion
already has an indented note, a line placed directly under the criterion reads as `reworded`.

## Steps to Reproduce

Commit a criterion with one indented note. Add an evidence line between the criterion and the note.
Run `criterion-evidence-shape.sh --base HEAD <file>`.

## Expected Behavior

Either the line is accepted, or the text says it must go after the last indented line.

## Actual Behavior

`#1 reworded`, exit 1, with the advice "move the text to a continuation line". Control: the same line
after the note exits 0.

## Impact

An agent that follows Step 5 is refused and told to do what it already did.

## Recommendation

Say in Step 5, Step 5a and the script's message that the evidence goes after the criterion's last
indented line, and add a test with an existing note.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: "on an indented line under it" allowed a place the engine reads as a rewording.

**Fix Description**: Step 5, Step 5a and the script message now say the evidence goes after the
criterion's last indented line; the example shows an existing note.

**Files Modified**: `skills/qa-fix/SKILL.md`, `shared/resources/criterion-evidence-shape.sh`, the
evidence test and the bundled copy.

**Testing**: a new case with an existing note; red when the old message is put back.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 2 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.3.qa-fix-keeps-the-contract-it-was-given.md |
