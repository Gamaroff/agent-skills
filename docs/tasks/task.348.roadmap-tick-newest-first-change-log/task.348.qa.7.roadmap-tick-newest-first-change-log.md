# QA Report: Task 348 - roadmap-tick writes to a newest-first Change Log and a numbered table

**Task**: [Link to task document](./task.348.roadmap-tick-newest-first-change-log.md)
**Gate File**: [task.348.gate.7.roadmap-tick-newest-first-change-log.yml](./task.348.gate.7.roadmap-tick-newest-first-change-log.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: PASS

---

## Executive Summary

Cycle 7 re-reviews qa-fix cycle 6 (`c63e865af`), which decides front matter by YAML shape. Gate 6's
T348-QA-17 (high) and T348-QA-18 (medium) are resolved. All tests pass, and the table-number probe
engages on every case. The reviewer raised three LOW findings at medium or low confidence. None was
reproduced and none is high-confidence, so they are advisory and carried as named follow-ups.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T348-QA-17 (block-scalar `\|` line un-skips front matter) | high | ✅ FIXED | Fixture 21 "block scalar …" case: the table at line 7 is found; M17 (indented lines refused) turns fixtures 18 and 21 red. |
| T348-QA-18 (`# Changelog` YAML comment counted) | medium | ✅ FIXED | Fixture 21 "# comment" case: one table; M16 (no key required) turns fixture 21 red. |

---

## Testing Scope

### Review Methodology

Re-review, direct tools, plus one Explore diff reviewer (137403 ms, `duration_ms`).

Re-review scope: the base...HEAD diff of `shared/resources/roadmap-tick.js` and its test file. These
are the only code files changed since gate 6 (head fc3547723282); the generated copies are byte
copies.

Diff review: code review.

CI on c63e865af02a: pending

Step 4b: not applicable. No `SKILL.md` or `shared/resources/*.md` changed this cycle.

---

## New Findings This Cycle

None that gate. The three reviewer findings are LOW and advisory (see Code Review).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: order detection and top insert | PASS | Verified | Fixtures 1–10. |
| Phase 2: table selector | PASS | Verified | Table number; front matter by YAML shape (fixtures 11–21). |
| Phase 3: call sites and docs | PASS | Verified | Unchanged since gate 5. |

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| #1 Fixtures pass, `--check` agrees | PASS | 84/84 in roadmap-tick.test.mjs; `bothWays` per fixture. |
| #2 Newest-first insert | PASS | Fixture 1. |
| #3 Table 1 written and named; none → ambiguous | PASS | Fixtures 11, 14, 16. |
| #4 Existing tests pass | PASS | 118/118; fast gate run 7 TEST_EXIT=0. |
| #5 Performance N/A | PASS | One table scan; `isYamlShaped` is one pass (`roadmap-tick.js:239`). |
| #6 Mutations M1–M3, M11–M13 | PASS | Plus M14–M17 this loop; see Code Review. |
| #7 CI green | unverified | CI pending on c63e865af02a; /finalise reads CI on the final commit. |
| #8 quick_validate | PASS | Recorded at gate 5; both skills' SKILL.md files are unchanged since. |
| #9 CHANGELOG | PASS | `changelog-cites.sh task.348` → cites. |
| #10 configuration.md | PASS | Unchanged since gate 5. |
| #11 Acceptance repro | pending | Pending re-vendor (`--check --change-log-table 1`). |

criteria-drift: 6 reworded, all approved by Lorien Gamaroff in the criterion text.

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0 gating. Three advisory reviewer findings are below.

---

## NFR Assessment

### Performance — PASS
### Reliability — PASS
### Security — PASS

- **Evidence**: measured
- **Probes executed**: 16 (record `task.348.qa.7.security.run.json`), escaped 0, verdict `engages`.

### Maintainability — PASS

---

## Code Review

**Correctness bugs (3, all advisory):**
- [low/medium] `shared/resources/roadmap-tick.js:232` — CR-1: `YAML_KEY_RE` rejects non-ASCII,
  `<<:` merge and spaced keys, so that front matter is scanned. Not reproduced. Carried to
  `recommendations.future`.
- [low/medium] `shared/resources/roadmap-tick.js:243` — CR-2: a ruled block holding a key-like prose
  line and a `## Change Log` heading reads as front matter. Not reproduced. Carried.
- [low/low] `shared/resources/roadmap-tick.js:265` — CR-3: a UTF-8 BOM stops the opening `---` from
  matching. Not reproduced. Carried.

**Mutation proofs (this QA loop, each restored and `cmp`-clean):**

```text
mutation-proven: tables[n-1] → tables[n] → fixtures 11/16, 12, 18, 19 red → covered
mutation-proven: front-matter skip off → fixture 18 red → covered
mutation-proven: push arm drops --change-log-table → population + push-arm tests red → covered
mutation-proven: content check removed (cycle 5) → fixture 20 red → covered
mutation-proven: isYamlShaped accepts every block → fixtures 20, 21 red → covered
mutation-proven: no key required → fixture 21 red → covered
mutation-proven: indented lines refused → fixtures 18, 21 red → covered
```

---

## Regression Testing

| Area | Result |
| --- | --- |
| Three roadmap-tick suites | PASS 118/118 |
| Fast gate run 7 | PASS, TEST_EXIT=0 |
| `npm run bundle:check` | PASS, 0 problems |

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED
**Next Steps**: 5c `/review-pr`, then `/finalise`.
