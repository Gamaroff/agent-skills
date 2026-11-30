# QA Report: Task 335 - develop-next ticks inside the item PR (cycle 7, granted)

**Task**: [task.335.develop-next-ticks-inside-the-item-pr.md](./task.335.develop-next-ticks-inside-the-item-pr.md)
**Gate File**: [task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml](./task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Testing Completed**: 2026-11-30
**Gate Status**: PASS

---

## Executive Summary

Cycle 7 reviewed the CR-601 fix (commit `add857d96`). On probe `none`, the in-PR tick block now HALTs whenever origin carries commits local lacks, and prints both sides. It no longer fast-forwards. The reviewer traced every healthy path and none reaches the HALT. One low cleanup remains, which is advisory.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Status |
| --- | --- |
| T335-CR-601 (high): the ff-only arm merges outside commits unreviewed | ✅ FIXED: test "…commits pushed to origin from elsewhere: HALT, never a fast-forward…"; mutation-proved |
| CR-602 (low): the diverged HALT always advises a force-push | ✅ FIXED: the HALT prints both sides and advises the force-push only for an unpushed rebase |

## New Findings This Cycle

- **[low, cleanup]** `skills/develop-next/SKILL.md:451` — CR-701: after an unpushed rebase, the "Only on local" list also shows the base commits the rebase brought in. → use `--cherry-mark --left-right` (future).

---

## Testing Scope

### Review Methodology

Direct tools (re-review), plus one Explore subagent for the diff review. Dispatched 15:58:03Z; `duration_ms` 119295 from the completion notice.

Re-review scope: files changed since gate 6 (head ab5aa23cae90; 2 files: `skills/develop-next/SKILL.md`, `shared/resources/tests/tick-in-pr-blocks.test.mjs`) — default.

Diff review: code review.

CI on add857d967a5: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| All phases (0–4) | PASS | Verified | CR-601 closed |

---

## Success Criteria Verification

Unchanged since gate 5, and all met. The full suite on the LAN server (`CI=true npm run test:remote`) at `add857d96`'s content gave tests 9342, pass 9339, fail 0. `criteria-drift.js`: clean.

---

## Breaking Changes Validation

None new. **Overall:** PASS.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

CR-701 (cleanup), recorded in `recommendations.future`.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS

### Reliability — PASS
No healthy path reaches the new HALT (traced by the reviewer: the first tick, the resume after the block's own push, the refusal retick, and the pre-tick stale rebase and push). `probe`'s fetch makes `origin/$BRANCH` fresh.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10
- No engine change since gate 5 (`task.335.qa.5.security.run.json`).

### Maintainability — PASS

---

## Code Review

**Correctness bugs (0).**

**Cleanups (1):**
- `skills/develop-next/SKILL.md:451` — CR-701 (above).

mutation-proven: the ff-only arm restored (`… && ! { git merge-base --is-ancestor HEAD origin/$BRANCH && git merge -q --ff-only … }`) → "the tick block on `none` with commits pushed to origin from elsewhere: HALT, never a fast-forward — nothing ticked, origin untouched (task.335 QA cycle 6, CR-601)" → covered

---

## Regression Testing

`CI=true npm run test:remote` (LAN server .249): tests 9342, pass 9339, fail 0. Blocks suite 22/22.

---

## Test Artifacts

### Files Reviewed
`skills/develop-next/SKILL.md`, `shared/resources/tests/tick-in-pr-blocks.test.mjs`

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
None.

### Short-term Actions (Non-Blocking)
1. CR-701 and the earlier `recommendations.future` items.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: the last open finding is closed and mutation-proved; no new defect was found.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.335.qa.7.develop-next-ticks-inside-the-item-pr.md`
**Gate File**: co-located at `task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml`
**Next Steps**: Step 5c PR review, then `/finalise`.
