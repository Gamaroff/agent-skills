---
type: bug
status: closed
severity: medium
priority: P2
task: task.345
updated: 2026-12-03
---

# Bug Report: Task 345 - Origin list marks an already-upstreamed pre-rebase copy `+`

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Bug ID**: TASK-345-BUG-1
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (qa-task cycle 1, code review CR-1, reproduced)
**Date Found**: 2026-12-03

## Description

The origin-side listing in the in-PR tick block's divergence HALT
(`skills/develop-next/SKILL.md:490`) excludes `^origin/$BASE`. That also removes the base's commits
from the `--cherry-mark` comparison. A branch commit that was already cherry-picked into the base is
dropped by the rebase, so its only copy on the local side is the base's. With the exclusion it has no
equivalent and lists as `+`, and the HALT then says someone else pushed it.

## Steps to Reproduce

1. Branch `feat` from `main` with commits `mine` and `mine2`; push.
2. On `main`, commit something else, then cherry-pick `mine`.
3. Clone, check out `feat`, `git rebase origin/main` (git skips `mine`), do not push.
4. `git log --oneline --cherry-mark --left-only origin/feat...HEAD ^origin/main`

## Expected Behavior

Both origin lines read `=`: both are pre-rebase copies of commits local carries.

## Actual Behavior

```
= 5898452 mine2
+ ed44448 mine
```

Without `^origin/main` on that line both read `=` (control).

## Impact

The owner is told to review a commit nobody else pushed, and is steered away from the force-push
that is the correct recovery. Fails safe (no force-push), but the HALT text is false.

## Recommendation

Drop `"^origin/$BASE"` from the origin (`--left-only`) line only. The left side never holds a base
commit after a rebase onto `origin/$BASE`, so the exclusion is only needed on the local line. Add a
test fixture with an already-upstreamed commit and assert `=` on the origin side.

## Developer Fix Cycle

### Iteration 1

**Root Cause**: `^origin/$BASE` on the origin line removed the base from the right-hand side of the
`--cherry-mark` comparison, so a pre-rebase copy whose only equivalent is in the base had nothing to
match.

**Fix Description**: The origin (`--left-only`) listing no longer excludes `origin/$BASE`. The left
side holds no base commit after a rebase onto `origin/$BASE`, so nothing new is listed; only the
comparison widens. The local list keeps the exclusion (CR-701).

**Files Modified**:

- `skills/develop-next/SKILL.md` — origin listing, its comment
- `shared/resources/tests/tick-in-pr-blocks.test.mjs` — new test: an already-upstreamed copy and an outside push in one origin list (`+ outside`, `= already`, `= work`)
- `CHANGELOG.md`, task § Target Architecture — restatements updated

**Testing**: suite 30/0. Mutation: `^origin/$BASE` restored on the origin line → the new test red (29/1), restored.

### Iteration 2

**QA Reopening Reason**: QA cycle 2 (T345-QA-4, bug 3): comparing the origin list with the base let
an outside commit matching any base commit read `=` and draw the force-push advice.

**Revised Approach**: Iteration 1 is reverted. The origin line excludes `origin/$BASE` again, so `=`
means a copy of one of local's own commits. An already-upstreamed copy now reads `+` on purpose: a
false `+` only asks for review, a false `=` advises a force-push. The bug's actual defect, the HALT
calling every `+` "a commit someone else pushed", is fixed in the wording: a `+` line "has no copy
among local's own commits — an outside push, a merge, or a commit the base took in another form —
and it needs review first" (T345-QA-5).

**Files Modified**: `skills/develop-next/SKILL.md` (origin line, comment, HALT `+` clause);
`shared/resources/tests/tick-in-pr-blocks.test.mjs` (the cycle-1 test now asserts `+ already`; CR-601
regex on the new wording); `CHANGELOG.md`, task § Target Architecture.

**Testing**: suite 32/0. Mutation: exclusion dropped from the origin line → this test and the
reverted-base test red (29/3 with the empty-list test), restored.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-03 | New | qa-task | Found by task.345.qa.1.develop-next-divergence-halt-listing.md |
| 2026-12-03 | Ready for QA | qa-fix | Fix cycle 1 |
| 2026-12-03 | Reopened | qa-task | Not fixed by task.345.qa.2.develop-next-divergence-halt-listing.md — remedy unsafe (T345-QA-4) |
| 2026-12-03 | Ready for QA | qa-fix | Fix cycle 2 — exclusion restored, + wording scoped |
| 2026-12-03 | Closed | qa-task | Verified by task.345.qa.3.develop-next-divergence-halt-listing.md |
