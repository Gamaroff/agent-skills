---
type: bug
status: closed
severity: medium
priority: P2
task: task.345
updated: 2026-12-03
---

# Bug Report: Task 345 - A failed listing reads as "every origin line is `=`"

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Bug ID**: TASK-345-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (qa-task cycle 1, code review CR-2, premise reproduced)
**Date Found**: 2026-12-03

## Description

The divergence HALT's two `git log` listings (`skills/develop-next/SKILL.md:490-491`) are not
checked. When one fails, its list prints empty. The HALT's force-push rule is "if every origin line
is marked =", which an empty origin list meets vacuously. So "could not list" reads the same as "all
pre-rebase copies", and the owner may force-push over commits someone else pushed.

## Steps to Reproduce

`git log --oneline --cherry-mark --left-only origin/feat...HEAD ^origin/nope` in any clone: prints
`fatal: bad revision '^origin/nope'` on stderr and exits 128, with nothing on stdout. Control: the
same call with an existing base ref lists the commits.

## Expected Behavior

A listing that fails HALTs with its own message, and the force-push advice applies only to a
non-empty origin list whose every line is `=`.

## Actual Behavior

The block prints `Only on origin/<branch>:` with nothing under it, then the HALT whose force-push
condition the empty list satisfies.

## Impact

A missing or unfetched ref is unlikely in a normal run, but the failure direction is a force-push.

## Recommendation

Capture each listing, check its exit status, and HALT with a distinct "could not list" message on
failure. Word the advice as "a non-empty origin list where every line is `=`".

## Developer Fix Cycle

### Iteration 1

**Root Cause**: The two `git log` calls printed straight to stdout with their exit status unread.

**Fix Description**: Both listings are captured first (`ORIGIN_ONLY=$(…) && LOCAL_ONLY=$(…) || { HALT }`).
If either fails, the block HALTs with "git log could not list the two sides … compare them by hand
before any force-push", and prints neither list nor the force-push advice. When git succeeds the
origin list cannot be empty: the HALT branch is reached only when `origin/$BRANCH` is not an
ancestor of HEAD, so at least that commit is on the left side.

**Files Modified**:

- `skills/develop-next/SKILL.md` — captured listings, failure HALT
- `shared/resources/tests/tick-in-pr-blocks.test.mjs` — new test: `{baseBranch}` bound to a base with no remote ref → the distinct HALT, no `--force-with-lease`, no list
- `CHANGELOG.md` — entry names the failure HALT

**Testing**: suite 30/0. Mutation: the failure branch replaced with `|| true` → the new test red (29/1), restored.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-03 | New | qa-task | Found by task.345.qa.1.develop-next-divergence-halt-listing.md |
| 2026-12-03 | Ready for QA | qa-fix | Fix cycle 1 |
| 2026-12-03 | Closed | qa-task | Verified by task.345.qa.2.develop-next-divergence-halt-listing.md |
