# Bug Report: Task 376 - the shared refute description omits history lookups

**Task**: [Link](./task.376.qa-fix-fixes-in-the-safe-direction.md)
**Bug ID**: TASK-376-BUG-3
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-29

## Description
`shared/resources/code-review-prompt.md:280` restates the cycle-2 identity-rule population and was
not widened.

## Steps to Reproduce
`git grep -n -i 'identity.rule' -- ':!docs'`

## Expected Behavior
Every statement of the population names history-following lookups.

## Actual Behavior
The shared description names keys, normalisers and equality predicates only.

## Impact
Two statements of one directive disagree.

## Recommendation
Add the clause to the shared source, run `npm run bundle`, and assert it in the existing
shared-description test.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-29

**Root cause**: the population was searched as "identity rule", which misses the hyphenated "identity-rule" in the shared description.

**Fix**: the clause is in `shared/resources/code-review-prompt.md`; `npm run bundle` refreshed six copies.

**Testing**: `tests/identity-rule-probe.test.js` asserts it in the identity bullet; it went red with the clause removed.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-29 | New | qa-task | Found in QA cycle 1 |
| 2026-12-29 | In Progress | qa-fix | Investigation started |
| 2026-12-29 | Ready for QA | qa-fix | Fix implemented |
| 2026-12-29 | Closed | qa-task | Verified by task.376.qa.2.qa-fix-fixes-in-the-safe-direction.md |
