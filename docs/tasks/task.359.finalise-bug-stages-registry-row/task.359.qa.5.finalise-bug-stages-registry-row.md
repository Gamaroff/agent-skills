# QA Report: Task 359 - finalise --bug stages the bug registry row

**Task**: [task.359.finalise-bug-stages-registry-row.md](./task.359.finalise-bug-stages-registry-row.md)
**Gate File**: [task.359.gate.5.finalise-bug-stages-registry-row.yml](./task.359.gate.5.finalise-bug-stages-registry-row.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-08
**Testing Completed**: 2026-12-08
**Gate Status**: PASS

---

## Executive Summary

The cycle-4 fixes hold. The 7.4 `not-a-lifecycle-status` row no longer offers a recovery it cannot deliver, and a mutation (M6) proves the test holds it. The scoped review found two low, medium-confidence wording points; neither gates, and both are recorded as follow-ups.

**Overall Assessment**: PASS
**Deployment Recommendation**: READY

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T359-QA-8: the `--bug` re-run advice cannot succeed | ✅ FIXED | Advice removed; M6 (restore it) → 2 red |
| T359-QA-9: the `already-staged` suffix claim; no table assertion | ✅ FIXED | Note tied to "differs from HEAD"; the task-mode case asserts the row |

Re-review scope: files changed since gate 4 (head 892ed92016c7; 5 files). This is the default.

---

## New Findings This Cycle

None gating. Two low (advisory) findings, recorded in `recommendations.future`:

- `skills/finalise/SKILL.md:2162`: "warns" overstates the Document-kind block, which hints and continues (cycle-5 CR-1).
- `shared/resources/registry-tick.js:832`: the engine message says "Fix the file's status", which the 7.4 table forbids inside finalise (cycle-5 CR-2; verified; the message predates this branch).

---

## Testing Scope

### Review Methodology

- **Approach:** direct tools, plus one Explore reviewer over the scoped diff, with the cycle-4 fix patch read first. It returned in 45 s (`duration_ms` 44954).
- **CI:** `CI_SUMMARY=CI on c638e6446445: 4 pass, 1 pending`.
- CR-2 was verified by reading `registry-tick.js` lines 825–836.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1 | PASS | Verified | 37 cases |
| Phase 2 | PASS | Verified | M5, M6 covered |
| Phase 3 | PASS | Verified | Bundle clean |

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| F1–F6, P1, Q1–Q3, M1, M2 | PASS | 37/37; six suites 314/314; fast gate 9732, 0 fail (qa-fix cycle 4) |

Criteria drift: `clean`. `boundary_signals`: `["never"]`.

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0 gating (2 advisory)

---

## NFR Assessment

### Performance — PASS

### Reliability — PASS

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: false (the `never` signal is about the staged status, not an input gate).

### Maintainability — PASS

---

## Code Review

**Correctness bugs (2, advisory):**

- [low/medium] `skills/finalise/SKILL.md:2162`: the cross-reference wording. Advisory, not promoted.
- [low/medium] `skills/finalise/SKILL.md:2162` versus the engine message. Advisory, not promoted; pre-existing.

---

## Recommendations

### Short-term Actions (Non-Blocking)

1. The two wording follow-ups above.
2. HALT a task-mode run of a `bug.{N}` stem before 7.2 (pre-existing).

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 95/100
**Deployment Recommendation**: READY

---

**Next Steps**: Step 5c `/review-pr`, then `/finalise`.
