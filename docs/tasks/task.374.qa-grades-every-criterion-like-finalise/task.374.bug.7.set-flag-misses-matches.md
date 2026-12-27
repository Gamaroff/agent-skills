# Bug Report: Task 374 - The set flag misses a parity criterion worded "matches"

**Task**: [task.374.qa-grades-every-criterion-like-finalise.md](./task.374.qa-grades-every-criterion-like-finalise.md)
**Bug ID**: TASK-374-BUG-7
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
**Found By**: QA Engineer (code review, reproduced by QA)
**Date Found**: 2026-12-27

## Description

`SET_SIGNAL` in `shared/resources/criteria-grades.js` decides which criteria must be graded member by
member. It does not flag a parity criterion worded "matches".

## Steps to Reproduce

From the repository root:

```bash
command node -e 'const {SET_SIGNAL}=require("./shared/resources/criteria-grades.js"); console.log(SET_SIGNAL.test("The live output matches the dry run."), SET_SIGNAL.test("The live output agrees with the dry run."))'
```

Output: `false true`. The second sentence is the control.

## Expected Behavior

The task's testing strategy names a control: a parity criterion worded "matches the dry run" with no
flag name is flagged.

## Actual Behavior

It is not flagged. The committed test passes only because its input also says "agrees with".

## Impact

QA can grade such a criterion PASS with no members, which is the gap observation #227 reported.

## Recommendation

Flag the word "match" or "matches", test the bare sentence, and re-record the flag's definition and count.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-27 | New | qa-task | Found in QA cycle 6 |
