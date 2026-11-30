# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 4)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.4.ci-skip-exclusions-and-guard.yml](./task.324.gate.4.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Gate Status**: FAIL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-7: a step that names the classifier counts as a runner | ⚠️ FIXED, but the fix is unsafe | The shellcheck sibling now passes. The precision that made it pass also opens TASK-324-QA-9 |
| TASK-324-QA-8: every `run:` unquoted | ✅ FIXED | Test `a YAML-only escape in a sibling step's run: does not refuse the file`, mutation-proven |

---

## Executive Summary

Cycle 3 replaced a substring count with a parser of shell invocations. Every form the parser misses drops a real runner out of the count, so the guard can read the wrong step and pass. This is the third cycle in a row to refine the same selection. The fix must change its shape. Parsing may add refusals, but it may never change which step is chosen.

---

## Testing Scope

- **Re-review scope**: scoped to the 3 files changed since gate 3's head `bd2d1d2`. The diff is 127 lines.
- **Reviewer**: an independent Explore agent, which returned after 101 s.
- **CI**: the PR head is `0b5af29`, but the local head is `ae3bd3c`. PR CI does not apply. The local fast gate at `ae3bd3c` passed: 9,264 tests, 9,261 pass, 0 fail.

---

## New Findings This Cycle

- **[high]** `check-ci-skip.mjs:658`: a runner `invokes()` misses drops out of the count, which allows a false pass. **TASK-324-QA-9**
- **[low]** `check-ci-skip.mjs:613`: the comment strip does not handle quotes. Reproduced only as a refusal. **TASK-324-QA-10**
- **[low]** `ci-docs-only-skip.md:369`: the runbook's "cannot disagree" is false. **TASK-324-QA-11**

---

## Issues Found

### HIGH (1)

**TASK-324-QA-9**: reproduced with `repro3.mjs c4` (session scratchpad):
```
C4 CR-1 preview + filter(if-form, bad env): exit 0 :: ok: every rule passed
C4 CR-1 control: preview + filter(plain, bad env): exit 2 :: … 2 steps of the changes job run classify-changes.sh …
C4 CR-1 control: filter(if-form, bad env) alone: exit 2 :: … 0 steps of the changes job run classify-changes.sh …
```

### LOW (2)

**TASK-324-QA-10**: reproduced only as a refusal:
```
C4 CR-2 quoted # hides runner: exit 2 :: … 0 steps of the changes job run classify-changes.sh …
```
The heredoc decoy was not reproduced.

**TASK-324-QA-11**: see the HIGH finding.

**Total**: HIGH 1, MEDIUM 0, LOW 2

---

## Code Review

- [high/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:658`: **Promoted: TASK-324-QA-9** (reproduced, controls behave)
- [medium/medium] `docs/examples/ci/github-actions/check-ci-skip.mjs:613`: the quote-unaware strip. **Promoted as low: TASK-324-QA-10**. Reproduced only as fail-safe, so it is graded low
- [low/high] `docs/runbooks/ci-docs-only-skip.md:369`: **Promoted: TASK-324-QA-11**
- [cleanup] `check-ci-skip.mjs:613`: reuse `stripComment`. Folded into TASK-324-QA-10

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 70/100
**Deliberate trade for the fix**: the gate-3 QA-7 case, a `shellcheck` sibling in the changes job, will be refused again (exit 2). A refusal costs the user a moved lint step. A false pass costs them skipped tests. The runbook will state the rule.
**Next Steps**: `/qa-fix` cycle 4, the last fix the budget allows, then QA cycle 5.
