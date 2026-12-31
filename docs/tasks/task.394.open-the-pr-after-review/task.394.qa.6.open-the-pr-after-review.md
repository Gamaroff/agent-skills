# QA Report: Task 394 - Pipelines can open the PR after the review loop

**Task**: [Link to task document](./task.394.open-the-pr-after-review.md)
**Gate File**: [task.394.gate.6.open-the-pr-after-review.yml](./task.394.gate.6.open-the-pr-after-review.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 6 reviewed the cycle 5 fixes. The five items they set out to fix are fixed. The fixes added one medium and two low findings.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status |
|---|---|
| T394-C5-CR-1 unclosed fence turns the filter off | FIXED (refused, with the reason) |
| T394-C5-CR-2 stale `--scope` sentence in create-pr | FIXED |
| PR review PC-1 resume table lacks develop-bug | PARTIAL (see T394-C6-CR-1) |
| PR review PC-2 no pause-and-resume test | PARTIAL (see T394-C6-CR-2, T394-C6-CR-3) |
| PR review PC-3 Phase 1 scope item | FIXED |

---

## New Findings This Cycle

- **[medium]** `shared/resources/develop-pipeline-resume-contract.md:534` — a bug run stopped between its PASS verdict and its verification record resumes past the record ([task.394.bug.19](./task.394.bug.19.verify-pass-without-verification-record-resumes-past-it.md)).
- **[low]** `evals/shared/tests/open-pr-late-wiring.test.mjs:286` — the halt test leaves out the halt push that a real halt makes.
- **[low]** `evals/shared/tests/open-pr-late-wiring.test.mjs:302` — the no-PR assertion cannot fail.

---

## Testing Scope

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools, plus one read-only reviewer on the fix diff.

Re-review scope: files changed since gate 5 (head 7413bf0c9b98; 6 files) — default

The work item's records and the generated `references/` copies were left out of the patch. `SAFETY_REPROBE` is false: clause 1 is false, gate 5 held no high finding, and its gate was not FAIL.

Diff review: code review

CI on 492d0d6701e4: pending

Reviewer time: 107 s (completion notice), 14 tool calls.

Step 4b: the one changed bash block is `mutating` and was not executed. The execution failures the engine reports are in blocks that need a lock file or a git repository, which its temporary directory lacks.

---

## Implementation Verification

| Phase | Status |
|---|---|
| Phase 1 | PASS |
| Phase 2 | PASS |
| Phase 3 | CONCERNS |
| Phase 4 | PASS |
| Phase 5 | CONCERNS |

**Overall Phase Completion**: 5/5 implemented; 2 with a finding.

---

## Success Criteria Verification

Graded one by one in the gate's `criteria_grades`: ten PASS, and the CI criterion deferred to CI.

---

## Code Review

**Correctness bugs (3):**

- [medium/medium] `shared/resources/develop-pipeline-resume-contract.md:534` — T394-C6-CR-1. QA confirmed it: the refusal is held by a committed test, and the order of the two writes is in the verify loop document.
- [low/high] `evals/shared/tests/open-pr-late-wiring.test.mjs:286` — T394-C6-CR-2.
- [low/high] `evals/shared/tests/open-pr-late-wiring.test.mjs:302` — T394-C6-CR-3.

**Cleanups (0).**

Boundary: `pr-readiness.sh` `--base` probed again, 44/44, verdict engages (`task.394.qa.6.security.run.json`).

mutation-proven: restored the old fence fallback → `a fence that never closes is refused, wherever it sits` → covered
mutation-proven: dropped `open_pr` on restore → the two halt tests → covered
mutation-proven: dropped `open_pr` on pause clear → the two pause tests → covered

---

## Regression Testing

`npm run ci:fast` on the LAN server: 10374 tests, 10371 passed, 0 failed, 3 skipped. `lint:shell` clean. `bundle:check` 0 problems. PASS.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T394-C6-CR-1, or accept it.

### Short-term Actions (Non-Blocking)

1. Make the halt test run the whole HALT block, and name both tests after what they measure.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium finding is open.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: close or accept T394-C6-CR-1.
