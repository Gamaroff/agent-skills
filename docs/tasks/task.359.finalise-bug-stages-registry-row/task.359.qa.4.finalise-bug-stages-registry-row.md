# QA Report: Task 359 - finalise --bug stages the bug registry row

**Task**: [task.359.finalise-bug-stages-registry-row.md](./task.359.finalise-bug-stages-registry-row.md)
**Gate File**: [task.359.gate.4.finalise-bug-stages-registry-row.yml](./task.359.gate.4.finalise-bug-stages-registry-row.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-08
**Testing Completed**: 2026-12-08
**Gate Status**: CONCERNS

---

## Executive Summary

The cycle-3 fixes hold, and M5 is mutation-proven. One new claim is false: the 7.4 row for `not-a-lifecycle-status` tells a task-mode general-bug run to re-run with `--bug`. That re-run cannot succeed, because the file already reads `accepted`. The path itself is on the base unchanged and is routed as a follow-up.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T359-QA-5: the general bug in task mode claim | ✅ FIXED | `BUG_REG` gated on `DOC_KIND=bug`; the replaced test applies 7.2; M5 → 2 red |
| T359-QA-6: the `not-a-lifecycle-status` action edits the status | ⚠️ PARTIAL | No status edit any more, but the re-run advice is new and false (T359-QA-8) |
| T359-QA-7: stale prose and titles | ✅ FIXED (one residue: T359-QA-9) | |

Re-review scope: files changed since gate 3 (head 415d9ab73e83; 6 files). This is the default.

---

## New Findings This Cycle

- **[medium]** `skills/finalise/SKILL.md:2162`: T359-QA-8. The task-mode re-run advice cannot succeed. Bug mode skips 7.2 (skip table, line 108), so the file stays `accepted`, and the engine answers `not-a-lifecycle-status` on `accepted` (reproduced in QA cycle 3). → Drop the advice and route the case to the log.
- **[low]** T359-QA-9: the `already-staged` suffix claim; no routing assertion for the rewritten row.

---

## Testing Scope

### Review Methodology

- **Approach:** direct tools, plus one Explore reviewer over the scoped diff, with the cycle-3 fix patch read first. It returned in 73 s (`duration_ms` 72740).
- **CI:** not re-read this cycle. The CI read runs once per gate; the last reading was `pending` on 415d9ab73e83. CI is gated at `/finalise`.
- **Provenance:** the Document-kind hint ("is a bug report — run `/finalise --bug`… continuing in $DOC_KIND mode as invoked") is on `origin/develop`, and this branch's diff does not touch it. The task-mode `accepted` write is therefore pre-existing, and it is routed to `recommendations.future` with `provenance: pre-existing`.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1 | PASS | Verified | 37 cases |
| Phase 2 | CONCERNS | Verified | T359-QA-8 |
| Phase 3 | PASS | Verified | Bundle clean |

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| F1–F6, P1, Q1–Q3, M1, M2 | PASS | 37/37; fast gate 9732, 0 fail (qa-fix cycle 3) |

Criteria drift: `clean`. `boundary_signals`: `["never"]`.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

T359-QA-8, as above.

### LOW Severity Issues (1)

T359-QA-9.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS

### Reliability — CONCERNS

T359-QA-8.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: false (the `never` signal is about the staged status, not an input gate).

### Maintainability — PASS

---

## Code Review

**Correctness bugs (2):**

- [medium/high] `skills/finalise/SKILL.md:2162`: the re-run advice cannot succeed. Promoted to T359-QA-8 (origin: code-review CR-1, reproduced by QA).
- [low/medium] `skills/finalise/SKILL.md:2434`: `already-staged` does not always add the suffix. T359-QA-9.

**Cleanups (1):**

- `shared/resources/tests/finalise-6a-registry-staging.test.mjs:742`: no table assertion for `not-a-lifecycle-status`. T359-QA-9.

---

## Recommendations

### Immediate Actions (Blocking)

1. T359-QA-8.

### Short-term Actions (Non-Blocking)

1. HALT a task-mode run of a `bug.{N}` stem before 7.2 (pre-existing, follow-up).

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Deployment Recommendation**: CONDITIONAL

---

**Next Steps**: `/qa-fix` cycle 4, then QA cycle 5.
