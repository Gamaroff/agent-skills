# Bug Report: Task 384 - Three success criteria were reworded after review

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-3
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

The develop step put result notes in front of the text of criteria #8, #11 and #12 in § 9.
`criteria-drift.js` compares against the reviewed blob and reports each as reworded, with no approver.

## Steps to Reproduce

`command node .agents/skills/qa-task/references/criteria-drift.js --doc <task file> --base-from-review develop --json`

## Expected Behavior

The reviewed criteria are unchanged; results are recorded elsewhere.

## Actual Behavior

Three criteria differ from the reviewed text.

## Impact

`/finalise` fails an unapproved edit to a criterion.

## Recommendation

Restore the three criteria to their reviewed text and move the notes to the Implementation Summary.

## Developer Fix Cycle

### Iteration 1 — 2026-12-30

**Fix**: the reviewed text of #8, #11 and #12 is restored; each note is an indented line under its
criterion.

**Testing**: `criteria-drift.js` against the reviewed blob reports all three as `appended`.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.2.test-remote-dropped-connections-and-host-load.md |
