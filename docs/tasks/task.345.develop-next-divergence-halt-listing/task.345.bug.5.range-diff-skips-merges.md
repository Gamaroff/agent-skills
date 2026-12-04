---
type: bug
status: closed
severity: medium
priority: P2
task: task.345
updated: 2026-12-04
---

# Bug Report: Task 345 - The range-diff the HALT names cannot see merge commits

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Bug ID**: TASK-345-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (qa-task cycle 4 refute pass, CR-1, reproduced)
**Date Found**: 2026-12-03

## Description

The HALT tells the owner to run `git range-diff origin/$BASE origin/$BRANCH HEAD` before any
force-push. It says to force-push only when origin holds nothing but local's own commits,
unchanged. But `git range-diff` compares only non-merge commits. An outside merge on origin never
appears in its output, so a fully `=` range-diff can hide a merge that the force-push would
discard.

## Steps to Reproduce

1. `feat` with `work`; push. Move `develop`.
2. Someone else merges `origin/develop` into `feat`, adds `evil.txt` in the merge, and pushes.
3. Locally: `git rebase origin/develop`, no push.
4. Run the listing, then `git range-diff origin/develop origin/feat HEAD`.

## Expected Behavior

The named check shows the merge, or the HALT says it cannot.

## Actual Behavior

The listing shows `+ d30f73e Merge develop` and `= 03ef636 work`, but range-diff prints only
`1:  03ef636 = 1:  1dc0bed work`.

## Impact

An owner who trusts the named comparison force-pushes the merge, and its content, away.

## Recommendation

State in the HALT that range-diff skips merges, so every `+` line, merges included, is reviewed on
its own before any force-push. Add a merge case to the tests.

## Developer Fix Cycle

### Iteration 1

**Root Cause**: The HALT named range-diff as the whole comparison, but range-diff compares only
non-merge commits.

**Fix Description**: The HALT now says that `git range-diff … HEAD` "skips merge commits, so review
every + line on its own too". An outside merge already lists as `+`, so the listing points the owner
at it.

**Files Modified**:

- `skills/develop-next/SKILL.md`: HALT sentence
- `shared/resources/tests/tick-in-pr-blocks.test.mjs`: new test where an outside merge adds `evil.txt`. Expects `+ Merge develop`, the caveat, and that local lacks the file
- `CHANGELOG.md`, task § Target Architecture

**Testing**: suite 34/0. Mutation: removing the caveat turns the merge test and CR-501 red (2 tests). Restored.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-03 | New | qa-task | Found by task.345.qa.4.develop-next-divergence-halt-listing.md |
| 2026-12-04 | Ready for QA | qa-fix | Fix cycle 4 |
| 2026-12-04 | Closed | qa-task | Verified by task.345.qa.5.develop-next-divergence-halt-listing.md |
