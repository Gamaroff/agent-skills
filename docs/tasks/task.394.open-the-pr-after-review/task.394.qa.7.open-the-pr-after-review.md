# QA Report: Task 394 - Pipelines can open the PR after the review loop

**Task**: [Link to task document](./task.394.open-the-pr-after-review.md)
**Gate File**: [task.394.gate.7.open-the-pr-after-review.yml](./task.394.gate.7.open-the-pr-after-review.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 7 reviewed the cycle 6 fixes. The three gate 6 findings are fixed. The fixes added two medium findings and one low note. None lets unreviewed work reach a PR.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status |
|---|---|
| T394-C6-CR-1 PASS without a record resumes past it (bug 19) | FIXED; bug 19 closed |
| T394-C6-CR-2 halt test skips the halt push | FIXED |
| T394-C6-CR-3 assertion that cannot fail | FIXED |

---

## New Findings This Cycle

- **[medium]** `evals/shared/tests/open-pr-late-wiring.test.mjs:298` — in the pause case the fixture report fails the report linter, so the hook makes no commit and no push whatever the late rule says.
- **[medium]** `shared/resources/develop-pipeline-resume-contract.md:534` — the new bug-run condition also matches a run with no verify yet.
- **[low, not in the gate]** `shared/resources/develop-pipeline-resume-contract.md:536` — a late run stopped after `pr_url` is written and before the lock leaves step 5 matches no row.

---

## Testing Scope

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools, plus one read-only reviewer on the fix diff.

Re-review scope: files changed since gate 6 (head 492d0d6701e4; 2 files) — default

`SAFETY_REPROBE` is false: clause 1 is false, gate 6 held no high finding, and its gate was not FAIL.

Diff review: code review

Reviewer time: 94 s (completion notice), 16 tool calls.

---

## Implementation Verification

| Phase | Status |
|---|---|
| Phase 1 | PASS |
| Phase 2 | PASS |
| Phase 3 | CONCERNS |
| Phase 4 | PASS |
| Phase 5 | CONCERNS |

---

## Success Criteria Verification

Graded one by one in the gate's `criteria_grades`: ten PASS, and the CI criterion deferred to CI.

---

## Code Review

**Correctness bugs (3):**

- [medium/high] `evals/shared/tests/open-pr-late-wiring.test.mjs:298` — T394-C7-CR-1. QA reproduced it: `report-lint.js` on the fixture report answers `variant-undetected`. Control: the run's own report answers `ok`. The rule itself is held by `push-policy.test.mjs:1798`.
- [medium/medium] `shared/resources/develop-pipeline-resume-contract.md:534` — T394-C7-CR-2. QA confirmed it by reading the table.
- [low/medium] `shared/resources/develop-pipeline-resume-contract.md:536` — recorded under `recommendations.future`.

**Cleanups (0).**

Boundary: `pr-readiness.sh` `--base` probed again, 44/44, verdict engages (`task.394.qa.7.security.run.json`).

mutation-proven: made `push-held.sh` keep a late branch local → the two halt tests → covered

---

## Regression Testing

`npm run ci:fast` on the LAN server: 10374 tests, 10371 passed, 0 failed, 3 skipped. `bundle:check` 0 problems. PASS.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T394-C7-CR-1 and T394-C7-CR-2, or accept them.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings are open.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
