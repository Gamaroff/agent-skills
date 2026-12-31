# Bug Report: Task 394 - `--base` accepts a refspec and writes a local ref

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-7
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`pr-readiness.sh` refuses a base that starts with `-` and checks nothing else. `refs/heads/$BASE` with a colon is a refspec, so the fetch writes a local branch.

## Steps to Reproduce

`bash pr-readiness.sh --base 'develop:refs/heads/planted'`, then `git branch --list planted`.

## Expected Behavior

A usage error. `git check-ref-format` rejects the value.

## Actual Behavior

`reason: ready`, and the branch `planted` exists. The probe (44 runs, `git-ref-name`) scored `present-but-inert` on the `refspec-colon` case in bash and zsh.

## Impact

Low in practice: the base comes from the operator's own answer, and no real branch name holds a colon.

## Recommendation

Validate with `git check-ref-format "refs/heads/$BASE"`.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 1 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in QA fix cycle 1 |
| 2026-12-31 | Closed | qa-task | Verified in QA cycle 2 on 72ffcb60a: the four suites pass (134/134) and the reviewer re-probed the fix |

## Developer Fix Cycle 1

`--base` must pass `git check-ref-format "refs/heads/$BASE"`, else a usage error. Test: `pr-readiness.test.mjs` (red with the check removed).
