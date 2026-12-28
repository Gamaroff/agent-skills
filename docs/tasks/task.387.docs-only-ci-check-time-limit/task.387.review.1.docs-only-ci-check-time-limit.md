# Task Review Report: Task 387 - The docs-only CI check fits its time limit and stops at it

**Reviewed:** 2026-12-28
**reviewed_blob:** 3c880214cabf2e5cc8f027d473fa651a24da4887
**Review Depth:** Standard
**Task Status:** Planned at review start
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 5 important recommendations implemented — 2026-12-28

---

## Executive Summary

The design is sound and the code claims hold against the source. The weak part was Phase 3: its classification method would have missed tests that read `docs/`, and two existing sentences say `eval:all` holds a test it does not run. All five important findings are fixed in the task and plan documents.

**Critical Issues:** 0
**Important Issues:** 5 (all fixed)
**Optional Improvements:** 3
**User Clarifications:** 0 (autonomous run under `/develop-task`)
**Implementation Readiness:** 7/10 before fixes, 9/10 after
**Recommendation:** READY TO IMPLEMENT

---

## 1. Template Structure Compliance

**Status:** PASS

All sections present, no placeholders, file name and frontmatter conform. Card preflight: 3 blocks resolve, no findings. `github_issue: 1104` exists and is open; the body link matches. Sign-off is not enabled. The Change Log is current. Two relative links resolve.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)

Checked against source: `spawnCheck` and `killProcessGroup` in `shared/resources/ci-tree-equivalence.js`, `FORWARDED_SIGNALS` and `reapGroup` in `scripts/test-tmpdir.mjs`, the poll's `tree_equivalent`, the second caller in `finalise-rerun-at-head.js`, and `checkCommand` / `checkTimeoutSeconds` in `skills-config.yaml`.

Architecture alignment (pre-pass): aligned; axes checked: libraries, patterns, contracts, security (axis source: this repository's architecture documents). Already implemented: nothing (pre-pass codebase scan).

- **Important 1.** The two candidate greps were called a bound on the set and are not. `shared/resources/tests/open-coverage.test.mjs:561` reads review reports under `docs/` through `git ls-files "*pr-review.*.md"` and matches neither.
- **Important 2.** `skills-config.yaml:61` and `docs/reference/configuration.md:466-469` say the task-registry drift test is in `eval:all`. It is not: `eval:all` runs scenario directories only, and `test:suite` runs `evals/shared/tests/*.test.mjs`. A narrowed check built on that belief would drop it.
- **Important 3.** `docs/reference/configuration.md:467` quotes this repository's `checkCommand`, and the plan listed only the kill sentences for that file. No test pins the removed literals (`git grep -F` over the old command and the kill sentences found no test file).

## 3. Implementation Plan Completeness

**Status:** COMPLETE after fixes

`estimated_effort_hours: 8` is reasonable for three phases.

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

- **Important 4.** Success criterion 1 said no process started by the check is running, while section 3 says a suite that ignores `SIGTERM` can survive. The criterion is now bounded to what the design delivers.
- **Important 5.** The poll half of criterion 3 had no planned test. One is now planned, with a mutation.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

The high risk (a test missing from `test:docs`) has a guard, a full CI run on `develop` and a one-line rollback. The scratch-clone run added by Important 1 is a second, behavioural check on the classification.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

None.

### Should Fix (Important) - 5 issues

1. Widen the Phase 3 candidate set and cross-check it by running tests with `docs/` removed — done.
2. Put the `evals/shared/tests` docs readers in scope for `test:docs` and correct the two sentences — done.
3. Add the quoted `checkCommand` passage to the sentences to correct — done.
4. Bound success criterion 1 — done.
5. Plan the poll's test and its mutation — done.

### Consider (Optional) - 3 items

1. Stopping adds up to 5 s past `checkTimeoutSeconds` (575 s against the 600 s tool timeout). Added to the Migration criterion.
2. A subset run through `scripts/test-tmpdir.mjs` prints "leaked nothing here" notices for ratchet prefixes it did not exercise. They do not fail the run, but should not be read as a reason to tighten `tests/tmp-leak-ratchet.json`.
3. `SEC-1` injects a synchronous spawn, so it does not exercise the new stop sequence. Noted in Testing Strategy.

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High for Phases 1 and 2. Phase 3 depends on a measurement: if the docs-reading set does not fit in 285 s, the task says to stop and ask.

**Recommendation:** ✅ **READY TO IMPLEMENT**

---

## Review Metadata

- **Reviewer:** review-task (Claude), under `/develop-task`
- **Review Date:** 2026-12-28
- **Task File:** `docs/tasks/task.387.docs-only-ci-check-time-limit/task.387.docs-only-ci-check-time-limit.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/tech-stack.md`, `docs/architecture/concepts/coding-standards.md`
