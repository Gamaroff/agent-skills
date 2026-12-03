# QA Report: Task 334 - Probe fenced blocks that take several inputs (cycle 4)

**Task**: [Link to task document](./task.334.probe-fence-blocks-with-several-inputs.md)
**Gate File**: [task.334.gate.4.probe-fence-blocks-with-several-inputs.yml](./task.334.gate.4.probe-fence-blocks-with-several-inputs.yml)
**Previous Report**: [task.334.qa.3.probe-fence-blocks-with-several-inputs.md](./task.334.qa.3.probe-fence-blocks-with-several-inputs.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: CONCERNS

---

## Executive Summary

Fourth QA review of PR #1002 at `40d8e8e25`. Gate 3's findings are closed. The refute pass ran the placeholder pattern over every fenced block in the shipped docs and found that cycle 3's widening over-blocks: it declines the real CHANGELOG-placement block because of its awk program. The classifier has now been wrong in both directions, so the fix scopes the claim instead of moving it again.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Gate 3 Findings

| ID | Status | Evidence |
| --- | --- | --- |
| TASK-334-007 | Closed | Mid-value test passes; mutation H2 turns it red. Its over-reach is TASK-334-009. |
| TASK-334-008 | Closed | Partial-match test passes; mutation H1 turns it red. |

## Testing

- Probe file plus seed test: 344/344 at `40d8e8e25`.
- Full suite on the LAN server (`CI=true npm run test:remote`) at the cycle 3 fix: 9431 pass, 3 skipped, 1 fail. The failure was the work-item link guard reading untracked gate 3 / QA 3 files; it cleared after `git add -N`.
- CI on `40d8e8e25`: no checks reported.

## Code Review (refute pass)

| CR | Disposition | Evidence |
| --- | --- | --- |
| CR-1 | TASK-334-009 (medium) | `unboundPlaceholders(block, "{base}")` on the shipped CHANGELOG-placement block returns `REGION` (block line 30). Control, the awk text removed: `[]`. (`repro-c4.mjs`) |
| CR-2 | Not a defect | Tokens `xa`, `aa` on `xaaaa`: split counts 2 and the pass matches 1, so the bind is declined. The two tokens share text in the block, so the block has two readings; declining is the contract. Recorded in `recommendations.future`. |
| CR-3 | Cleanup | Calibration test title and comment still described the leading-only rule; folded into the fix. |

## NFR Assessment

- Security: PASS (reasoned, internal). Performance: PASS. Reliability: CONCERNS. Maintainability: PASS.

## Recommendation

Scope the mid-value rule to a NAME-shaped `{word}` not after `$` or `{`, keep the leading rule, state the limit in both directions, and test against the shipped block. Survey every shipped fenced block after the change.
