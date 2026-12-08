# QA Report: Task 359 - finalise --bug stages the bug registry row

**Task**: [task.359.finalise-bug-stages-registry-row.md](./task.359.finalise-bug-stages-registry-row.md)
**Gate File**: [task.359.gate.3.finalise-bug-stages-registry-row.yml](./task.359.gate.3.finalise-bug-stages-registry-row.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-08
**Testing Completed**: 2026-12-08
**Gate Status**: CONCERNS

---

## Executive Summary

The cycle-2 fix for T359-QA-3 holds: no 7.4 action adds the bug registry, and this is mutation-proven. The cycle-2 fix for T359-QA-4 rests on a state the flow never reaches. In task mode, 7.2 writes `status: accepted` before 7.4 runs, so the engine stages nothing, and 7.7 refuses that combination anyway. The 7.4 row for `not-a-lifecycle-status` tells the agent to rewrite that status.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T359-QA-3: the 7.4 by-hand route whole-file adds the registry | ✅ FIXED | Per-reason table; the guard goes red when a `git add` action is restored (M4, qa-fix cycle 2) |
| T359-QA-4: a general bug without `--bug` mislabels its row | ❌ NOT FIXED (wrong premise) | T359-QA-5 below |

Re-review scope: files changed since gate 2 (head 55d6ea7d36c4; 6 files). This is the default.

---

## New Findings This Cycle

- **[medium]** `skills/finalise/SKILL.md:2355`: T359-QA-5. In task mode, 7.4 never stages a general bug's row, because 7.2 has already written `accepted`. The stem-keyed `BUG_REG` only mislabels a stray stage. → key on `DOC_KIND=bug` plus a bug stem; correct the claims; test with 7.2 applied.
- **[medium]** `skills/finalise/SKILL.md:2162`: T359-QA-6. The `not-a-lifecycle-status` action edits a status finalise does not own. → route it to the unstaged-row log and the `--bug` re-run.
- **[low]** T359-QA-7: stale prose and test titles (the 6a bug-mode note, "HEAD" versus the index, two test titles).

---

## Testing Scope

### Review Methodology

- **Approach:** direct tools, plus one read-only Explore reviewer over the scoped diff, with the cycle-2 fix patch read first. Dispatched about 16:36Z; it returned in 108 s (`duration_ms` 108188).
- **CI:** `CI_SUMMARY=CI on 415d9ab73e83: pending`.
- **Step 4b:** the same two changed blocks, refused by design and executed by the committed test.
- **Reproduction:** scratch repo, `bug.90` at `status: accepted` with a registry row at `reopened`:

  ```text
  "reason": "not-a-lifecycle-status",
  "stageReason": "not-attempted"
  ```

  Control: the same file at `ready-for-qa` answers `mirrored` / `staged` (the cycle-2 QA-4 test and the main case).
- **7.7:** line 2807 HALTs when `STEM` is a bug prefix and `DOC_KIND` is not `bug`.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1 | PASS | Verified | 37 cases |
| Phase 2 | CONCERNS | Verified | T359-QA-5, T359-QA-6 |
| Phase 3 | PASS | Verified | bundle clean |

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| F1–F6, P1, Q1–Q3, M1, M2 | PASS | As cycle 2. 37/37 in the staging file; fast gate 9732, 0 fail (qa-fix cycle 2) |

Criteria drift: `clean` (reviewed-blob). `boundary_signals`: `["never"]`, not an input gate.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

T359-QA-5 and T359-QA-6, as above. Both were reproduced by running the engine, with a control.

### LOW Severity Issues (1)

T359-QA-7.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS

### Reliability — CONCERNS

T359-QA-5, T359-QA-6.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: false (the `never` signal is about the staged status, not an input gate).

### Maintainability — PASS

---

## Code Review

**Correctness bugs (6):**

- [medium/high] `skills/finalise/SKILL.md:2355`: the general-bug-without-`--bug` claim is false. Promoted to T359-QA-5 (origin: code-review CR-1, reproduced by QA).
- [medium/high] `skills/finalise/SKILL.md:2162`: the `not-a-lifecycle-status` action edits the status. Promoted to T359-QA-6 (origin: code-review CR-2, reproduced by QA).
- [medium/high] `shared/resources/tests/finalise-6a-registry-staging.test.mjs:719`: the QA-4 test skips 7.2. Folded into T359-QA-5.
- [low/high] `skills/finalise/SKILL.md:2429`: the bug-mode note is unconditional. T359-QA-7.
- [low/medium] `shared/resources/tests/finalise-6a-registry-staging.test.mjs:694`: the test title overclaims. T359-QA-7.
- [low/medium] `shared/resources/tests/finalise-6a-registry-staging.test.mjs:663`: the test title is stale. T359-QA-7.

**Cleanups (1):**

- `skills/finalise/SKILL.md:2171`: "HEAD" should be "the index" (the engine reads `git show :path`). T359-QA-7.

---

## Regression Testing

| Area | Status |
| --- | --- |
| Staging suite | PASS (37/37) |
| Fast gate | PASS (9732, 0 fail) |

---

## Recommendations

### Immediate Actions (Blocking)

1. T359-QA-5, T359-QA-6.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 80/100
**Deployment Recommendation**: CONDITIONAL

---

**Next Steps**: `/qa-fix` cycle 3, then QA cycle 4.
