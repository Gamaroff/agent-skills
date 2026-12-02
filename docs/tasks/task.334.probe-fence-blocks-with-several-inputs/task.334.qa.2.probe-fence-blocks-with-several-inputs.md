# QA Report: Task 334 - Probe fenced blocks that take several inputs (cycle 2)

**Task**: [Link to task document](./task.334.probe-fence-blocks-with-several-inputs.md)
**Gate File**: [task.334.gate.2.probe-fence-blocks-with-several-inputs.yml](./task.334.gate.2.probe-fence-blocks-with-several-inputs.yml)
**Previous Report**: [task.334.qa.1.probe-fence-blocks-with-several-inputs.md](./task.334.qa.1.probe-fence-blocks-with-several-inputs.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: CONCERNS

---

## Executive Summary

Second QA review of PR #1002 at `7481a237f`, after qa-fix cycle 1. All three gate 1 findings are closed. The cycle 2 refute pass reviewed the whole branch diff and found three new defects in how binds are applied; QA reproduced each against a control. One of them (TASK-334-004) interacts with the cycle 1 fix: the new record key sorts the binds, but the bound block depends on their order.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Gate 1 Findings

| ID | Status | Evidence |
| --- | --- | --- |
| TASK-334-001 | Closed | New test "unnamed controls with different binds are two record entries…" passes; mutations F1 (binds dropped from the key) and F1b (sort dropped) each turn it red. |
| TASK-334-002 | Closed | Criterion reworded with the owner's approval. `npm run lint:shell`, `npm run lint:secrets` and `npm run format:check` all rc 0 at `7481a237f`. `criteria-drift.js` reports `#7 reworded, approved: true`. |
| TASK-334-003 | Closed | New test "a bind that changes how often the slot occurs declines bad-bind…" passes; mutation F2 (check removed) turns it red. |

## Testing

- `node --test shared/resources/tests/security-probe.test.mjs skills/create-task/tests/seed-step-block.test.js`: 338 tests, 338 pass, 0 fail.
- `npm run bundle:check`: rc 0.
- CI on `7481a237f`: no checks reported yet (`qa-ci-read.sh`: `CI_STATE=NONE`). The previous head `7871cd38f` passed "Validate Skills". Not a gating input for this cycle; `/finalise` reads CI on the final head.

## Code Review (Step 3b, refute pass)

One read-only reviewer over `git diff origin/develop...HEAD` (3,228 lines). Four findings; QA reproduced each bug in a scratch root (`repro-c2.mjs`) whose guard admits only when the slot is `ok` and the bound value is the intended one, so the verdict shows what the binds produced.

| CR | Gate ID | Reproduction | Control |
| --- | --- | --- | --- |
| CR-1 | TASK-334-004 | `--bind "<a>=<b>" --bind "<b>=Y"` → `engages`; same binds reversed → `unverifiable / rejects-every-input`. `bindsKey` gives both one key. | `<a>=Y`, `<b>=Z` → `engages` |
| CR-2 | TASK-334-005 | `<P>=7` then `<outer <P> end>=O` → `rejects-every-input`, no `bad-bind` | outer first → `engages` |
| CR-3 | TASK-334-006 | `{json}={"k":1}` → declined `unbound-placeholder` | `{json}=plain` → not declined |
| CR-4 | (future) | Cleanup: `defaultControlName` shows binds in given order, the key sorts them. | — |

## Success Criteria

Unchanged from cycle 1 except criterion #7 (code quality), now verified: `lint:shell`, `lint:secrets`, `format:check` pass. The criteria that cover `--bind` behaviour still hold for the shapes they name; the three new findings are edge shapes outside them.

## NFR Assessment

- **Security**: PASS (reasoned, boundary internal; unchanged from gate 1).
- **Performance**: PASS.
- **Reliability**: CONCERNS (TASK-334-004 to -006).
- **Maintainability**: PASS.

## Recommendation

Fix TASK-334-004 and -005 with one refusal (no bind token or value may overlap another bind token or the slot), which also subsumes the cycle 1 slot-count check's purpose. Fix -006 by scanning with the tokens neutralised. Each needs a test and a mutation proof.
