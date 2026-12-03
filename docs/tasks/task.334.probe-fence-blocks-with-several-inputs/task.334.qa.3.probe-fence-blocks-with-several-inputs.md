# QA Report: Task 334 - Probe fenced blocks that take several inputs (cycle 3)

**Task**: [Link to task document](./task.334.probe-fence-blocks-with-several-inputs.md)
**Gate File**: [task.334.gate.3.probe-fence-blocks-with-several-inputs.yml](./task.334.gate.3.probe-fence-blocks-with-several-inputs.yml)
**Previous Report**: [task.334.qa.2.probe-fence-blocks-with-several-inputs.md](./task.334.qa.2.probe-fence-blocks-with-several-inputs.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: CONCERNS

---

## Executive Summary

Third QA review of PR #1002 at `260be99e6`, after qa-fix cycle 2. All gate 2 findings are closed. The refute pass found two defects, both reproduced against a control. One is in the original placeholder scan, which the earlier cycles did not touch. The other is a partial-shadowing case that the cycle 2 never-matched check does not reach.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Gate 2 Findings

| ID | Status | Evidence |
| --- | --- | --- |
| TASK-334-004 | Closed | One-pass test passes; mutation G1 (sequential binding) turns it red. |
| TASK-334-005 | Closed | Overlap test and not-matched test pass; mutations G1 and G2 turn them red. |
| TASK-334-006 | Closed | `{`-value test passes; mutation G3 turns it red. |

## Testing

- Probe test file plus create-task seed test: 342/342.
- format:check, lint:shell, lint:secrets, bundle:check: rc 0 (qa-fix cycle 2 run, same head).
- CI on `260be99e6`: `CI_STATE=NONE` (no checks reported). Read again at `/finalise`.

## Code Review (refute pass)

One read-only reviewer over the full branch diff (3,834 lines). It checked the bind code against real placeholder blocks in finalise, develop-next and review-story. QA reproduced each finding in a scratch root (`repro-c3.mjs`):

| CR | Gate ID | Reproduction | Control |
| --- | --- | --- | --- |
| CR-1 | TASK-334-007 | `T="docs/{roadmap}-tick"`, no bind: 4 cases run, verdict `absent` (false: every case hit the block's own HALT) | `T="{roadmap}"`: declined `unbound-placeholder`, 0 run |
| CR-2 | TASK-334-008 | binds `<ab=1`, `b>=2` on `X="<ab>"; Y="b>"`: runs with no decline; X becomes `1>` | — (the defect is the missing decline) |

## NFR Assessment

- Security: PASS (reasoned, internal). Performance: PASS. Reliability: CONCERNS. Maintainability: PASS.

## Recommendation

Widen the placeholder pattern to any `{` in a quoted assignment value that is not preceded by `$`, and calibrate it on both sides: `${X}`, an unquoted brace list and a case pattern stay legal. Decline a token whose hit count differs from its occurrence count.
