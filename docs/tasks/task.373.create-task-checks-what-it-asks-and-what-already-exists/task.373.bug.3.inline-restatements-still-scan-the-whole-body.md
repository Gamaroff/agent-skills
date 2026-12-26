# Bug Report: Task 373 - Two skills still tell the agent to scan the whole body for integration keywords

**Task**: [Link](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Bug ID**: TASK-373-BUG-3
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

The rubric now counts an integration keyword only on a line that is neither a heading nor template text.
Two effort-estimate steps restate the old rule inline:

- `skills/create-task/SKILL.md:778`
- `skills/create-story/SKILL.md:420`

Both read "Scan body for integration keywords (...)" directly under "Apply the deterministic rubric".

## Steps to Reproduce

```bash
grep -n "Scan body for integration keywords" skills/*/SKILL.md
```

It prints the two lines above.

## Expected Behavior

Each step applies the rubric's counted-lines rule.

## Actual Behavior

An agent following the step's own bullet scans the whole body, so observation #180's defect (the
template heading `### Migration` scoring every new task as an integration) is still reached through
the two skills that write documents.

## Impact

The fix does not reach the two places where the estimate is computed at authoring time.

## Recommendation

Replace each restated bullet with a pointer to the rubric's "Which lines count" rule, without restating
it, and check no other skill restates the signal.

## Developer Fix Cycle

### Iteration 1 — 2026-12-26

**Root cause**: only the rubric was searched when the rule changed.

**Fix**: both bullets now point at the rubric's "Which lines count" rule.

**Testing**: `no SKILL.md restates the rubric's keyword list` in
`tests/effort-rubric-template-signal.test.js`; restoring the old bullet turns it red.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-26 | Ready for QA | qa-fix | Fixed in QA cycle 1 |
| 2026-12-26 | Closed | qa-task | Verified by task.373.qa.2 (cycle 2) |
