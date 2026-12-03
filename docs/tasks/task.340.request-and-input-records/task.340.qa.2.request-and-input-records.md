# QA Report: Task 340 - doc-id reads request and input records (cycle 2)

**Task**: [task.340.request-and-input-records.md](./task.340.request-and-input-records.md)
**Gate File**: [task.340.gate.2.request-and-input-records.yml](./task.340.gate.2.request-and-input-records.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2 reviewed the cycle-1 fix for CR-1 (`7e102cee9`). That fix closes CR-1 but opens CR2-1. Keying the exclusion on the parsed kind admits a record whose word stands before an admitted kind, such as `task.139.request.qa.1.x.md`. doc-id reads that word as the document slug. The old substring test refused these names.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- PR #1008 open, head `7e102cee9`.
- Prior gate: `task.340.gate.1.request-and-input-records.yml` (PASS, 1 open low).

### Testing Approach

This was a refute pass over the fix delta only (`git diff cb7a459f8 7e102cee9`). It probed concrete names against the engine at the head.

### Review Methodology

- Direct tools, plus 1 Explore code reviewer (40 s) on the delta. It reproduced each finding by running the engine.
- Route: code.
- Step 4b: not applicable — no runnable prose.

---

## Implementation Verification

| Phase | Result | Evidence |
| :-- | :-- | :-- |
| 1. The vocabulary | ✅ | unchanged since cycle 1 |
| 2. The admission rule | ⚠️ CR2-1 | see below |
| 3. The migrator, records and bundle | ✅ | unchanged since cycle 1 |

**Overall Phase Completion**: 3/3, with one issue in Phase 2.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| :-- | :-- | :-- |
| `isCoLocatedArtifact` refuses both records | ⚠️ | canonical record names are refused. A record word before an admitted kind is admitted (CR2-1) |
| Every other criterion | ✅ | unchanged since cycle 1 |

---

## Breaking Changes Validation

Unchanged since cycle 1.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**Issue: a record word before an admitted kind is admitted (CR2-1)**

- **File**: `shared/resources/finalise-fix-and-recheck.mjs`, `isCoLocatedArtifact`
- **Reproduced**: at `7e102cee9`, these return `true` and returned `false` on `cb7a459f8`:
  - `task.139.request.qa.1.x.md`
  - `task.139.input.review.1.notes.md`
  - `task.139.bug.qa.1.x.md`
  - `story.1.2.3A.request.qa.1.x.md`
- **Fix**: the word may stand only as the canonical trailing slug of an admitted kind.

### LOW Severity Issues (1)

**Issue: non-canonical names ignore a trailing record word (CR2-2)**

- **Reproduced**: `task.139.qa.request.md`, `task.139.dod.input.md` and `task.139.qa.bug.md` return `true`.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS

Not applicable.

### Reliability — PASS

Every importing suite passes at the head.

### Security — CONCERNS

CR2-1 lets finalise admit a record for editing.

### Maintainability — PASS

Unchanged.

---

## Code Review

**Correctness bugs (2):** CR2-1, CR2-2, both above. The reviewer also confirmed these behave correctly:

- canonical record names, including sub-story ones, are refused;
- the null-kind fallback refuses `task.139.request.md`;
- admitted kinds whose slug is the word are admitted.

---

## Regression Testing

The suites that import the engine pass at `7e102cee9`: 303/303.

---

## Test Artifacts

### Files Reviewed

`shared/resources/finalise-fix-and-recheck.mjs`, `shared/resources/tests/finalise-fix-and-recheck.test.mjs`.

### Test Commands Executed

- `git diff cb7a459f8 7e102cee9`
- `command node -e` probes against the engine at the head

### Coverage Report

No coverage tool is configured for this engine.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix CR2-1 and CR2-2.

### Short-term Actions (Non-Blocking)

1. CR-2 (pre-existing), as in cycle 1.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: The cycle-1 fix admits a record shape the original code refused.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: CR2-1 fixed

---

**QA Report**: co-located at `task.340.qa.2.request-and-input-records.md`
**Gate File**: co-located at `task.340.gate.2.request-and-input-records.yml`
**Next Steps**: `/qa-fix` cycle 2, then QA cycle 3.
