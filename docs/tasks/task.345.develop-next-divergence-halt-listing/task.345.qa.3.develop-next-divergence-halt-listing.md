# QA Report: Task 345 - develop-next's divergence HALT marks pre-rebase copies (cycle 3)

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Gate File**: [task.345.gate.3.develop-next-divergence-halt-listing.yml](./task.345.gate.3.develop-next-divergence-halt-listing.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 3 was a refute pass over the whole branch diff. Cycle 2's fixes hold: `=` is restricted to
local's own commits, an empty list HALTs, and the `+` wording is scoped. One residue remains, and it
was reproduced: `=` is a patch-id match. Patch-ids ignore whitespace and pair all empty commits, so
an outside indentation-only amend still draws the force-push advice. `git range-diff` tells the two
apart.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| -------------- | ------ | -------- |
| T345-QA-4 (outside commit `=` against the base) | ✅ FIXED | Reverted-base test. Mutation E (exclusion dropped) turns 3 tests red. Bug 3 closed |
| T345-QA-5 (`+` overclaims) | ✅ FIXED | The CR-601 regex pins the scoped wording |
| T345-QA-1 (upstreamed copy `+`) | ✅ RESOLVED (scoped) | Reads `+` by design, and the wording covers it. Bug 1 closed |

---

## Testing Scope

### Review Methodology

- **Scope**: the whole branch diff (cycle 3, refute pass), 14 files.
- **Tools**: direct tools, plus one read-only Explore subagent for the refute review.
  - Dispatched 20:57Z; returned in 123 s (`duration_ms` 123268).
  - The reviewer ran the suite: 32/0.
  - The reviewer ran git probes: merges read `+`; a mode-only amend reads `+`; an indentation-only amend reads `=`; an outside empty commit reads `=`.
- **Step 4b**: changed blocks are `mutating` (`git push` deny-list). The committed suite runs them as written under `bash -u`.
- **Mutation proofs for cycle 2's code**: these were recorded at this head during qa-fix cycle 2 (implementation report) and were not re-run this cycle; the code is unchanged since. Results: E turned 3 tests red; F turned the empty-list test red.

CI on 7b5f4c1b5fcf: pending

---

## New Findings This Cycle

- **[medium]** `skills/develop-next/SKILL.md:501` — an origin `=` is a patch-id match. That ignores whitespace and pairs empty commits, so the force-push advice can discard an outside whitespace-only or empty commit. Fix: gate the advice on `git range-diff` (T345-QA-6).
- **[low]** `shared/resources/tests/tick-in-pr-blocks.test.mjs:527` — the comment names the wrong listing as the one that fails (T345-QA-7).

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --------- | ------ | -------- |
| F1 unpushed rebase: `=` lines, no base commit | PASS | CR-501 test |
| F2 outside push marked `+`, review sentence | CONCERNS | An outside whitespace-only amend reads `=` (T345-QA-6) |
| F3 HALT condition and exit code unchanged | PASS | 32/0 |
| F4 CR-401 comments | PASS | Unchanged |
| Q1 mutations red their named tests | PASS | Cycle-2 proofs at this head |
| Q2 `npm run validate -- skills/develop-next` | PASS | exit 0 (qa-fix cycle 2) |
| Q3 PR CI green | Unverified | CI pending on 7b5f4c1b5fcf |
| M1 CHANGELOG entry | PASS | Updated in cycle 2 |

Criteria drift: `clean` (base: reviewed-blob).

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: patch-id `=` is not identical text (T345-QA-6)**
- **Severity**: MEDIUM
- **Category**: Reliability
- **Bug Report**: [task.345.bug.4.patch-id-equal-is-not-identical.md](./task.345.bug.4.patch-id-equal-is-not-identical.md)
- **Observation**: Reproduced in a scratch repo. After the outside indentation-only amend, the origin list shows only `= work`. `git range-diff` shows `!`.
- **Recommendation**: give the force-push advice only on a clean range-diff.

### LOW Severity Issues (1)

- **T345-QA-7**: stale test comment.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

- **Performance**: PASS
- **Reliability**: CONCERNS (T345-QA-6)
- **Security**: PASS (reasoned)
  - Boundary: false. The listing and its advice are text; no new predicate gates an action.
  - `probe-boundary-signals.mjs` returned `[]`.
- **Maintainability**: PASS

---

## Code Review

Refute pass. `code_review_blocking=true`.

- [medium/high] CR-1: whitespace-only amend reads `=`. Promoted as T345-QA-6 (reproduced).
- [low/medium] CR-2: empty commits pair. Folded into T345-QA-6; the same range-diff check covers it, because range-diff compares the commit message too.
- [low/medium] CR-3 (cleanup): stale test comment. Promoted as T345-QA-7.

---

## Recommendations

### Immediate Actions
1. T345-QA-6: give the force-push advice only on a clean `git range-diff`; add an indentation-only amend test.
2. T345-QA-7: correct the test comment.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: One MEDIUM, reproduced, in the force-push advice.
**Quality Score**: 90/100

---

**Next Steps**: `/qa-fix` cycle 3, then re-review.
