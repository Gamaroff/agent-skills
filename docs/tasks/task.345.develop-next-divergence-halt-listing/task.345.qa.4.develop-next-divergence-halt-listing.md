# QA Report: Task 345 - develop-next's divergence HALT marks pre-rebase copies (cycle 4)

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Gate File**: [task.345.gate.4.develop-next-divergence-halt-listing.yml](./task.345.gate.4.develop-next-divergence-halt-listing.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 4 was a refute pass over the whole branch diff. Cycle 3's fixes hold: the HALT no longer
certifies a force-push on `=` and names `git range-diff` instead. The new finding is that the named
check cannot see merge commits. This was reproduced: an outside merge lists as `+` but is absent
from range-diff. The two other findings are low-severity wording issues.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| -------------- | ------ | -------- |
| T345-QA-6 (`=` is patch-id, not identical) | ✅ FIXED | Indentation-only amend test. Mutation G (old certifying sentence) reds 2 tests. Bug 4 closed |
| T345-QA-7 (stale test comment) | ✅ FIXED | Comment corrected |

---

## Testing Scope

### Review Methodology

- Re-review scope: the whole branch diff (cycle 4, refute pass).
- Tools: direct tools, plus one read-only Explore subagent with the refute directive.
  - Dispatched 22:22Z; returned in 125 s (`duration_ms` 125248).
  - The reviewer ran the suite (33/33) and range-diff probes.
- Mutation G for cycle 3's code was recorded at this head during qa-fix cycle 3 and was not re-run; the code is unchanged.
- Fast gate cycle 3: 9510 passed, 0 failed.

CI on 167ba187f07e: not read this cycle (the next fix pushes a new head).

---

## New Findings This Cycle

- **[medium]** `skills/develop-next/SKILL.md:503`: the named range-diff skips merge commits, so an outside merge is invisible to it. Remedy: say so, and have every `+` line reviewed on its own (T345-QA-8).
- **[low]** `skills/develop-next/SKILL.md:503`: the `=`/`+` definitions read only for origin lines (T345-QA-9).
- **[low]** `CHANGELOG.md:13`, task doc: "every line reads `=`" after an unpushed rebase is false for an upstreamed copy, which the suite pins as `+ already` (T345-QA-10).

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --------- | ------ | -------- |
| F1 unpushed rebase: `=` lines, no base commit | PASS | CR-501 test |
| F2 outside push marked `+`, review sentence | PASS | CR-601 test. An outside merge also reads `+` (reproduced) |
| F3 HALT condition and exit code unchanged | PASS | 33/0 |
| F4 CR-401 comments | PASS | Unchanged |
| Q1 mutations red their named tests | PASS | Cycle-3 proof at this head |
| M1 CHANGELOG entry | CONCERNS | Claim wording (T345-QA-10) |

Criteria drift: `clean`.

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: range-diff skips merges (T345-QA-8)**
- **Bug Report**: [task.345.bug.5.range-diff-skips-merges.md](./task.345.bug.5.range-diff-skips-merges.md)
- **Observation**: Reproduced. The listing shows `+ Merge develop`, `= work`. range-diff shows only `1: … = 1: … work`.
- **Recommendation**: state the limitation in the HALT; add a merge test.

### LOW Severity Issues (2)

- T345-QA-9: marker definitions scoped to origin lines.
- T345-QA-10: "every line reads `=`" overclaims.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 2

---

## NFR Assessment

- Performance PASS.
- Reliability CONCERNS (T345-QA-8).
- Security PASS (reasoned, boundary false, `probe-boundary-signals.mjs` → `[]`).
- Maintainability PASS.

---

## Code Review

Refute pass. `code_review_blocking=true`. Three findings, all promoted:

- CR-1 (medium/high) → T345-QA-8, reproduced
- CR-2 (low/high) → T345-QA-9
- CR-3 (low/high) → T345-QA-10

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100

**Next Steps**: `/qa-fix` cycle 4, then the final re-review (cycle 5 of 5).
