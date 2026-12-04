---
type: bug
status: closed
severity: medium
priority: P2
task: task.345
updated: 2026-12-03
---

# Bug Report: Task 345 - An origin `=` line is a patch-id match, not identical text

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Bug ID**: TASK-345-BUG-4
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (qa-task cycle 3 refute pass, CR-1 and CR-2, reproduced)
**Date Found**: 2026-12-03

## Description

`--cherry-mark` pairs commits by patch-id. Patch-ids ignore whitespace, and every empty commit has the
same one. So an outside amend that changes only indentation, or an outside empty commit when local
has one, reads `=` on the origin side. If every origin line reads `=`, the HALT advises a force-push,
which then discards the outside change.

## Steps to Reproduce

1. `feat` with `work` adding `a.py` (`if x:` / `  y()` / `z()`); push. Move `develop`.
2. Someone else amends `work` to indent `z()` under the `if`, and force-pushes.
3. Locally: `git rebase origin/develop`, no push.
4. `git log --oneline --cherry-mark --left-only origin/feat...HEAD ^origin/develop`

## Expected Behavior

The owner is sent to review: local's `work` differs from origin's.

## Actual Behavior

`= 2786fc9 work`. `git range-diff origin/develop origin/feat HEAD` shows `1: 2786fc9 ! 1: daf8686 work`
with the indentation change. HEAD's `a.py` ends `z()` unindented.

## Impact

The force-push advice discards a meaning-changing edit in whitespace-significant files (Python, YAML,
Makefile), or an outside empty commit's message.

## Recommendation

Give the force-push advice only when `git range-diff origin/$BASE origin/$BRANCH HEAD` pairs every
origin commit with an identical local one (no `<` or `!` line). Otherwise ask for review and name the
command.

## Developer Fix Cycle

### Iteration 1

**Root Cause**: The HALT certified a force-push ("if every origin line is marked =, the owner
force-pushes") on a patch-id match, and a patch-id cannot decide that two commits are identical.

**Fix Description**: The claim is scoped rather than sharpened. The HALT now says a `=` line matches
one of local's own commits by patch-id. A patch-id ignores whitespace and pairs empty commits, so the
line is a hint and not proof. Before any force-push the owner compares the two sides with
`git range-diff origin/$BASE origin/$BRANCH HEAD`, and force-pushes only when origin holds nothing but
local's own commits, unchanged. The owner is sent to compare, as Expected Behavior asks. The
recommended computed range-diff verdict was not built: it would be another rule with its own edges,
such as merges, binary changes and a failed invocation.

**Files Modified**:

- `skills/develop-next/SKILL.md`: the HALT sentence, the comment
- `shared/resources/tests/tick-in-pr-blocks.test.mjs`: new test (an indentation-only outside amend reads `=`; the HALT names the range-diff comparison and no longer certifies). The CR-501 regex now matches the new wording
- `CHANGELOG.md`, task § Target Architecture

**Testing**: suite 33/0. Mutation: the old certifying sentence restored → the new test and CR-501 red (2 tests), then restored.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-03 | New | qa-task | Found by task.345.qa.3.develop-next-divergence-halt-listing.md |
| 2026-12-03 | Ready for QA | qa-fix | Fix cycle 3 |
| 2026-12-03 | Closed | qa-task | Verified by task.345.qa.4.develop-next-divergence-halt-listing.md |
