# Bug Report: Task 384 - Success criteria without evidence for this head

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-8
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

- Criterion #8: the push-held failure was not reproduced, so it is not met. This needs the owner's
  decision: defer, amend with an approver, or waive. No code change fixes it.
- Criteria #3, #10, #11, #12: measured on `dc1af10a1`; the code has changed since.
- Criterion #13: no `ci:fast` result for this head. Criterion #17: the mutations were not re-run.

## Steps to Reproduce

`command node .agents/skills/qa-task/references/finalise-delta.js docs-only --base dc1af10a1 --head HEAD --json` → `code-changed`.

## Expected Behavior

Each criterion has evidence for the head, or an owner's decision.

## Actual Behavior

Seven criteria have neither.

## Impact

`/finalise` fails them.

## Recommendation

Get the owner's decision on #8. Re-measure the rest when the code is final.

## Developer Fix Cycle

### Iteration 1 — 2026-12-30

**Fix (#8 only)**: the owner approved amending criterion #8 to "not reproducible; guard kept". The
criterion now says so, and Key deliverable 4 and § 4 Scope say the same. No code changed for it.

**Still open**: criteria #3, #10, #11, #12, #13 and #17 need measuring on the final code, so this bug
stays open.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | In Progress | qa-fix | #8 amended; measurements outstanding |
| 2026-12-30 | Closed | qa-task | Every criterion now has evidence for the head (task.384.qa.5); #1 and #7 fail and are bugs 11 and 12 |
