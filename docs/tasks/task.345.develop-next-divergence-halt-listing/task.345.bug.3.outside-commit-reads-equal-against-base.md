---
type: bug
status: closed
severity: high
priority: P1
task: task.345
updated: 2026-12-03
---

# Bug Report: Task 345 - An outside commit reads `=` against the base and draws the force-push advice

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Bug ID**: TASK-345-BUG-3
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer (qa-task cycle 2 refute pass, CR-1, reproduced)
**Date Found**: 2026-12-03

## Description

QA cycle 1's fix for bug 1 dropped `^origin/$BASE` from the origin listing, so the `--cherry-mark`
comparison now includes every base commit. A commit someone else pushed to the branch reads `=`
whenever its patch matches any base commit since the fork point, even one the base later reverted.
If that is the only origin line besides pre-rebase copies, the HALT says every line is `=` and
advises a force-push, which discards the outside commit.

## Steps to Reproduce

1. `feat` from `develop` with `work`; push.
2. On `develop`: commit `feature` (adds `f`), then `git revert` it; push.
3. Someone else commits `reapply feature` (adds `f`, same patch) on `feat` and pushes.
4. Locally: `git rebase origin/develop`, no push.
5. `git log --oneline --cherry-mark --left-only origin/feat...HEAD`

## Expected Behavior

`reapply feature` reads `+`: local does not carry its change.

## Actual Behavior

```
= a947728 reapply feature
= c39a6ce work
```

HEAD lacks `f`. With `^origin/develop` (cycle 0's listing) the line reads `+` (control). An
outsider's empty commit (for example a CI retrigger) also reads `=` once the base holds any empty
commit (reviewer's reproduction).

## Impact

The HALT's advice, followed as written, force-pushes over someone else's work. Rare, but the failure
direction is data loss.

## Recommendation

Restore `^origin/$BASE` on the origin line, so `=` means "a copy of one of local's own commits", and
reword the `+` clause so it no longer claims every `+` is someone else's push (it may also be a merge
of the base, or a commit the base already took). A false `+` only asks for review; a false `=`
advises a force-push. Add a test where an outside commit matches a reverted base commit and assert
it reads `+`.

## Developer Fix Cycle

### Iteration 1

**Root Cause**: QA cycle 1 dropped `^origin/$BASE` from the origin listing, widening the
`--cherry-mark` comparison to every base commit.

**Fix Description**: The exclusion is restored, so an origin `=` line is a copy of one of local's own
commits and nothing else. With the exclusion back the origin list can be empty (origin moved only
onto base commits local lacks); `[ -n "$ORIGIN_ONLY" ]` joins the capture chain, so an empty list
HALTs with the "could not be listed outside origin/$BASE … compare by hand" message rather than
meeting "every line is =" vacuously.

**Files Modified**:

- `skills/develop-next/SKILL.md` — origin line, empty-list check, comment, HALT wording
- `shared/resources/tests/tick-in-pr-blocks.test.mjs` — new tests: outside `reapply feature` matching a reverted base commit reads `+`; origin reset to a newer base → the distinct HALT, no force-push advice

**Testing**: suite 32/0. Mutations: exclusion dropped → 3 red (incl. the reverted-base test);
`[ -n "$ORIGIN_ONLY" ]` dropped → the empty-list test red. Both restored, `cmp` clean.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-03 | New | qa-task | Found by task.345.qa.2.develop-next-divergence-halt-listing.md |
| 2026-12-03 | Ready for QA | qa-fix | Fix cycle 2 |
| 2026-12-03 | Closed | qa-task | Verified by task.345.qa.3.develop-next-divergence-halt-listing.md |
