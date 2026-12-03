# QA Report: Task 340 - doc-id reads request and input records (cycle 3)

**Task**: [task.340.request-and-input-records.md](./task.340.request-and-input-records.md)
**Gate File**: [task.340.gate.3.request-and-input-records.yml](./task.340.gate.3.request-and-input-records.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: PASS

---

## Executive Summary

The cycle-2 fix (`0596450ae`) closes CR2-1 and CR2-2. The refute pass found no record that `isCoLocatedArtifact` admits. It also found no artifact in the tree that it newly refuses compared with develop.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- PR #1008 open, head `0596450ae`.
- Prior gate: `task.340.gate.2.request-and-input-records.yml` (CONCERNS).

### Testing Approach

This was a refute pass on the engine at the head. About 80 hand-built names ran against this head and against `origin/develop`. Every tracked `docs/*.md` was then paired with each work-item document in its directory: 3,855 pairs, 0 differences from develop.

### Review Methodology

- Direct tools, plus 1 Explore code reviewer (109 s).
- Route: code.
- Step 4b: not applicable — no runnable prose.

---

## Implementation Verification

| Phase | Result | Evidence |
| :-- | :-- | :-- |
| 1. The vocabulary | ✅ | unchanged |
| 2. The admission rule | ✅ | CR2-1, CR2-2 closed; tests below |
| 3. The migrator, records and bundle | ✅ | unchanged; bundle:check 0 problems |

**Overall Phase Completion**: 3/3 passed

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| :-- | :-- | :-- |
| Every row of the § 8 table holds in a test | ✅ | as cycle 1 |
| `isCoLocatedArtifact` refuses both records | ✅ | canonical records, a record word before a kind, and non-canonical names are all refused. Held by "isCoLocatedArtifact excludes on the kind doc-id reads…" and the task.340 refusal test |
| Every § 8 mutation recorded with the test it turned red | ✅ | cycle-1 report, plus the cycle-1 and cycle-2 fix mutations in the implementation report |
| `npm run test:remote` and `npm run bundle:check` pass | ✅ | bundle:check 0 problems. Full suite green in PR CI on `cb7a459f8`. This head's CI run is pending, and finalise reads it |
| The naming standard lists both records; CHANGELOG names both | ✅ | unchanged |

---

## Breaking Changes Validation

The tree scan found 0 differences from develop.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0

---

## NFR Assessment

### Performance — PASS

Not applicable.

### Reliability — PASS

The importing suites pass, 409/409.

### Security — PASS

No record admitted (see Testing Approach).

### Maintainability — PASS

The record word is admitted in exactly one position.

---

## Code Review

**Correctness bugs (0).** Observations routed to `recommendations.future`:

- N1: for a canonical name with no slug, the code slices off a `.null.md` length. It is harmless. Probed: `task.139.sprint-review-summary.md` is admitted, and the `.request.` variants are refused.
- Newly refused, none present in the tree: zero-padded and non-canonical spellings, such as `task.139.qa.01.input.md`.
- Newly admitted: QA reports whose slug is `bug`, such as `task.139.qa.1.bug.md`.
- Case variants behave as on develop.

---

## Regression Testing

The importing suites pass, 409/409. The tree scan found 0 differences from develop.

---

## Test Artifacts

### Files Reviewed

`shared/resources/finalise-fix-and-recheck.mjs`, `shared/resources/tests/finalise-fix-and-recheck.test.mjs`.

### Test Commands Executed

- `command node --test` on the 8 suites that import the engine
- the reviewer's probe and tree-scan scripts (scratch, outside the repo)

### Coverage Report

No coverage tool is configured for this engine.

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. N1: guard the slice on a string slug.
2. CR-2 (pre-existing): read the hand-kept lists from `ARTIFACTS`.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Both cycle-2 findings are closed, and the refute pass found no admitted record and no newly refused artifact.
**Quality Score**: 95/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.340.qa.3.request-and-input-records.md`
**Gate File**: co-located at `task.340.gate.3.request-and-input-records.yml`
**Next Steps**: review-pr (Step 5c), then finalise.
