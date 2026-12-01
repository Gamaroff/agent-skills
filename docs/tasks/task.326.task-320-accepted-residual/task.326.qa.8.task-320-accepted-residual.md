# QA Report: Task 326 - Task 320's accepted residual is closed

**Task**: [task.326.task-320-accepted-residual.md](./task.326.task-320-accepted-residual.md)
**Gate File**: [task.326.gate.8.task-320-accepted-residual.yml](./task.326.gate.8.task-320-accepted-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: PASS

---

## Executive Summary

Cycle 8 re-enters QA after `/finalise` DoD 1 found two low gaps. It reviews the two fixes: the dead trailing-comment strip removed from `writtenKeys`, and the configuration reference updated. The removal changes no behaviour, and the docs now state the refusal.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Source | Status |
| --- | --- | --- |
| DoD 1 criterion #7: the strip at `ci-tree-equivalence.js:510` has no red test | `task.326.dod.1` | ✅ FIXED — strip removed (`4feab2e82`) |
| DoD 1 docs: `configuration.md:471` understates the refusal | `task.326.dod.1` | ✅ FIXED — paragraph rewritten (`4feab2e82`) |
| T326-CR-701 (medium, pre-existing) | gate 7 | WAIVED — unchanged, follow-up task |

## New Findings This Cycle

- **[low cleanup]** `docs/reference/configuration.md:471`: the summary sentence says "any top-level row that is not a plain key is refused", but a quoted key and a list row under a key are accepted. The forms listed after it are accurate. Advisory, routed to `recommendations.future`.

---

## Testing Scope

### Review Methodology

Direct tools (re-review of a small fix). Re-entry after a finalise DoD-gaps halt (`reenter-qa-after-finalise.sh`, budget 9).

Re-review scope: files changed since gate 7 (head b8204461a8d1; 2 files, plus 8 generated `references/` copies) — default

Diff review: code review — one Explore subagent (dispatched 18:32:30Z, `duration_ms` 72786).

Step 4b: not applicable — no runnable prose in the change set.

CI on 9bd9ff822: 6 checks, all pass (link-check, secret-scan, shellcheck, test, validate, branch rule).

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 1: HTML-block contract | PASS | Unchanged this cycle |
| Phase 2: `writtenKeys` refusal | PASS | Strip removed; `RE_NOT_PLAIN_KEY` unchanged |
| Phase 3: docs and changelog | PASS | `configuration.md:471` rewritten |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| #7 every new rule is mutation-proven | PASS | The one unproven rule is gone. Mutation below: reinstating it reds nothing, as dead code should |
| #3 non-plain top-level keys refused | PASS | `ci-tree-equivalence.test.mjs`, `push-policy.test.mjs`: 180/180 at head |
| #4 probe plan | PASS | 220 executed, 0 reproduced, 0 escaped at 9bd9ff8 (`task.326.qa.8.security.run.json`) |
| #8 CI green | PASS | PR #996, 6 checks pass on 9bd9ff822 |
| #10 CHANGELOG | PASS | `changelog-cites.sh task.326` → cites (task 326) |

Criteria drift: `drift` vs the review commit; one entry, #2 reworded, approved by Lorien Gamaroff. Boundary signals: `refused`, `is refused`; `boundary: true`.

---

## Breaking Changes Validation

### Breaking Change: every non-plain top-level key is refused

Documented: Yes (`configuration.md:471`, task §5 item 2)
Migration Path Provided: Yes (write the key plainly)
Consumer Code Updated: N/A

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1 (the docs cleanup above)

---

## NFR Assessment

### Performance — PASS
The per-row character scan is gone.

### Reliability — PASS
Fast gate on .249 (`CI=true npm run test:remote`): 9397 tests, 9394 pass, 0 fail, 3 skipped.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 220
- DoD 1 probe plan re-run at head: 220 executed, 0 reproduced, 0 escaped, 0 refusals. The first attempt omitted `--repo-root` and the runner exited 0 having written nothing; it was re-run with the flag and the record checked.

### Maintainability — PASS
Dead code removed; an inline comment says why no strip is needed.

---

## Code Review

**Correctness bugs (0):** None. The reviewer ran the old and new `writtenKeys` side by side on 23 chosen rows (`k #c:`, `ci #: x`, `? k # c`, `<<  # c`, comment-only, tab and NBSP comments) and 300k random rows. Every row gave the same keys or the same refusal.

**Cleanups (1):**

- `docs/reference/configuration.md:471` — the general claim says more than the code does (a quoted key and a list row under a key are accepted) → narrow the wording.

mutation-proven: reinstated `withoutTrailingComment` (from `c44e9e749`) in a scratch worktree → no test red (180/180) → no-red-dead (the expected outcome: the change is a dead-code removal)

---

## Regression Testing

Fast gate 9394/0 and PR CI green. No other consumer of the removed function (`grep` found one call site).

---

## Test Commands Executed

```bash
CI=true npm run test:remote
command node --test shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/push-policy.test.mjs
command node .agents/skills/finalise/references/security-probe-plan.mjs --plan task.326.dod.1.security.plan.json --record task.326.qa.8.security.run.json --cases-base task.326.qa.8.security.cases --repo-root . --json
```

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED

**Next Steps**: `/review-pr` (Step 5c), then re-run `/finalise`.
