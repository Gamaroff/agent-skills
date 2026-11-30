# QA Report: Task 335 - develop-next ticks inside the item PR (cycle 6)

**Task**: [task.335.develop-next-ticks-inside-the-item-pr.md](./task.335.develop-next-ticks-inside-the-item-pr.md)
**Gate File**: [task.335.gate.6.develop-next-ticks-inside-the-item-pr.yml](./task.335.gate.6.develop-next-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Testing Completed**: 2026-11-30
**Gate Status**: FAIL

---

## Executive Summary

Cycle 6 reviewed the T335-CR-501 fix (commit `ab5aa23ca`). The diverged case now HALTs as intended. The fast-forward arm the same fix added is unsafe: a branch behind origin with no tick is one someone else pushed to, and the block ticks on top of those commits, so they reach the merge unreviewed. This is the last gate in the QA budget (6), so the loop escalates.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Status |
| --- | --- |
| T335-CR-501: a crash between the pre-tick rebase and its push strands the run | ✅ FIXED for the diverged case ("a crash between the pre-tick rebase and its push…" test; mutation-proved). The fix introduced CR-601. |

## New Findings This Cycle

- **[high]** `skills/develop-next/SKILL.md:447` — T335-CR-601: the ff-only arm carries outside commits into the merge → drop it; HALT unless `origin/$BRANCH` is an ancestor of HEAD.
- **[low]** `skills/develop-next/SKILL.md:448` — CR-602: the diverged HALT always advises a force-push, which would discard someone else's commits → print both sides; advise the force-push only for an unpushed rebase.

---

## Testing Scope

### Review Methodology

Direct tools (re-review), plus one Explore subagent for the diff review. Dispatched 15:34:51Z; `duration_ms` 73554 from the completion notice.

Re-review scope: files changed since gate 5 (head 8294b1f66553; 2 files outside the task directory: `skills/develop-next/SKILL.md`, `shared/resources/tests/tick-in-pr-blocks.test.mjs`) — default.

Diff review: code review.

CI on ab5aa23cae90: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 3: Step 3 in-PR block | FAIL | Partial | CR-601 in the new ff-only arm |
| Other phases | PASS | Verified | Unchanged |

---

## Success Criteria Verification

Unchanged since gate 5, except Phase 3's reliability. The full suite on the LAN server (`CI=true npm run test:remote`) at `ab5aa23ca`'s content gave tests 9342, pass 9339, fail 0. `criteria-drift.js`: clean.

---

## Breaking Changes Validation

No new breaking change. **Overall:** PASS.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: T335-CR-601 — the in-PR tick can carry unreviewed commits into the merge**
- **Severity**: HIGH
- **Category**: Reliability (integrity of what is merged)
- **Observation**: On probe `none`, a local branch that is an ancestor of `origin/$BRANCH` is fast-forwarded (`git merge --ff-only origin/$BRANCH`). The pipeline's own pushes never leave local behind origin, so the extra commits are someone else's. The tick is written on them and pushed. The head-SHA check (SKILL.md, "the PR's source commit must equal `git rev-parse HEAD`") then passes, because both sides moved together.
- **Impact**: commits no QA cycle or code review read can merge. Before cycle 5 the plain tick push was rejected and the run HALTed.
- **Recommendation**: drop the ff-only arm and HALT unless `origin/$BRANCH` is an ancestor of HEAD. Change the "local behind origin" test to expect the HALT.
- **Priority**: P1

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

CR-602 (confidence medium): the diverged HALT's advice. Recorded in `recommendations.future`.

**Total Issues**: HIGH: 1, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
No change.

### Reliability — CONCERNS
CR-601.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10
- No engine change since gate 5; the cycle-5 run record (`task.335.qa.5.security.run.json`) stands.

### Maintainability — PASS

---

## Code Review

**Correctness bugs (2):**
- [high/high] `skills/develop-next/SKILL.md:447` — T335-CR-601 (above). **Promoted to gate `top_issues` (code_review_blocking).**
- [low/medium] `skills/develop-next/SKILL.md:448` — CR-602 (above). Advisory.

**Cleanups (0).**

---

## Regression Testing

`CI=true npm run test:remote` (LAN server .249): tests 9342, pass 9339, fail 0.

---

## Test Artifacts

### Files Reviewed
`skills/develop-next/SKILL.md`, `shared/resources/tests/tick-in-pr-blocks.test.mjs`, `shared/resources/tick-in-pr.js` (probe)

### Test Commands Executed
```bash
CI=true npm run test:remote
command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 983
```

### Coverage Report
Not instrumented.

---

## Recommendations

### Immediate Actions (Blocking)
1. T335-CR-601 (P1).

### Short-term Actions (Non-Blocking)
1. CR-602 and the earlier `recommendations.future` items.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: a high-confidence integrity defect in the cycle-5 fix. This is the sixth and last gate in the budget, so the loop escalates rather than running another fix.
**Quality Score**: 80/100

**Deployment Recommendation**: BLOCKED
**Conditions**: T335-CR-601 fixed and gated

---

**QA Report**: co-located at `task.335.qa.6.develop-next-ticks-inside-the-item-pr.md`
**Gate File**: co-located at `task.335.gate.6.develop-next-ticks-inside-the-item-pr.yml`
**Next Steps**: loop-limit escalation; the owner decides whether to grant one more fix and gate.
