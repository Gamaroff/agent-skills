# Bug Report: Task 374 - A `members` list in some YAML shapes is misread

**Task**: [Link](./task.374.qa-grades-every-criterion-like-finalise.md)
**Bug ID**: TASK-374-BUG-1
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

`criteria-grades.js` reads `members` only when the gate parser returns a list of maps. A flow list
(`members: [{ … }]`) comes back as a string and a block list at its key's indent comes back as null,
so both read as "no members". Inline map items (`- { member, evidence, status }`, the shape both gate
templates describe) come back as strings and read as failing members.

## Steps to Reproduce

Parse each shape with `yaml-subset.js` and run `gradeProblems` on the result.

## Expected Behavior

A FAIL member is reported in every shape, or an unreadable shape is refused with a message that says
which form to write.

## Actual Behavior

The flow list and the same-indent list with a FAIL member return no problems. The inline-map list with
every member PASS is refused as `1 of 1 members are not PASS: (unnamed)`.

## Impact

A failing set member can pass the read-back. A correct grade can be halted.

## Recommendation

Refuse a present `members` value that is not a list of maps, naming the block form, and show that form
in both gate templates.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-26

**Root Cause**: `members` was read as empty, or as strings, whenever the gate reader did not return a list of maps.

**Fix Description**: A present `members` value that is not a block list of maps is refused, with a message naming the block form. Both gate templates show that form.

**Files Modified**: `shared/resources/criteria-grades.js`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`

**Testing**: a members value the gate reader did not read as a list of maps is refused

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-26 | New          | QA         | Filed by gate 1 |
| 2026-12-26 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-26 | Closed       | QA         | Verified by gate 2 |
