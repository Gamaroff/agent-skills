# Task Review Report: Task 354 - A git-ref-name sink in the security-input corpus

**Reviewed:** 2026-12-06
**reviewed_blob:** 465bb15d36a6893be27339220c37eb15f087130d
**Review Depth:** Standard
**Task Status:** Planned (promoted to Ready for Development by this review)
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 1 critical recommendation implemented — 2026-12-06

---

## Executive Summary

The task is specific, measured and well anchored: every line anchor, the `isRefName` behaviour, the 17 hostile and 5
legitimate cases, the floors and the enumeration population were checked and hold. One claim fails when run in a
fresh repository: `@{-1}` is git-valid only where a previous checkout exists, so Control A as drafted would not
reproduce `reflog-previous` on a fresh CI clone. Fixed in the document and plan.

**Critical Issues:** 1 🚨 (fixed)
**Important Issues:** 0 ⚠️
**Optional Improvements:** 3 💡

**User Clarifications:** 0 questions (autonomous pipeline run; no ambiguity needed a decision)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT (after the Critical fix, applied in Step 8.5)

**Review method note:** the Phase 1.5 pre-pass ran **inline** (no Explore subagents), so the architecture and
codebase passes were not independent of the review itself. Pre-pass B/C findings: no drift against the architecture
documents; the sink is not already implemented (`git grep 'git-ref-name'` outside the task dir returns nothing).

---

## User Decisions & Clarifications

None. Pipeline mode auto-answers: output format "Comprehensive report"; Step 8.5 "Yes, apply all critical + important
fixes"; Step 9 "Yes, fixes complete".

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Change Log (with markers), Progress Tracking and References are present. OKF frontmatter
  (`type`, `description`, `tags`) is present.
- Card preflight (`sync-jira-task.js --check-card`): exit 0, 3 card blocks resolve (+N more links for Summary,
  Success Criteria and Breaking Changes: information, not a defect).
- Relative links (`doc-links.js`): 3 resolve in the task, 1 in the plan.
- No placeholders found. `sign-off` not enabled. Change Log is current (a row is added by this review).

## 2. Technical Accuracy

**Status:** ONE ISSUE (fixed)

Verified against the tree:

| Claim | Result |
| --- | --- |
| `SINKS` at `security-input-corpus.mjs:29`, `"git-name"` at `:34`, `GIT_NAME` `:677`, `CORPUS` `:1282` (`git-name` `:1287`), description map `:1386`, `renderCorpusTables` `:1403`, `CONTROL` `:1336` | holds |
| `FLOORS` `"git-name": { hostile: 17, legitimate: 9 }` in the corpus test (`:63`) | holds |
| `pipeline-answers.js` `isRefName` has no local `require` (two `node:fs` reads), exported at `:869` | holds |
| `isRefName` refuses all 17 hostile inputs and accepts all 5 legitimate ones | holds (ran it) |
| `:429` line "The eight sinks are a judgement and a ninth will be wanted." | holds; no test pins it (`git grep` finds only the document and task documents) |
| Enumerations: `security-review-prompt.md:79/88/93`, `finalise-dod-security-prompt.md:97/160/166`, `probe-boundary-rule.md:208` | hold; the population of `git-name` outside tasks and bundled copies is exactly the task's list plus the corpus files |
| 17 hostile cases counted in the § 3 table | 17 |

#### Critical (invariant falsified by running it — check 11)

- **`@{-1}` git-validity is environment-dependent.** § 3 says `reflog-previous` is "git-valid: yes", and Phase 3's
  Control A (a predicate that calls `git check-ref-format --branch`) must reproduce it.
  - **Evidence:** `git init` (fresh) → `git check-ref-format --branch '@{-1}'` exit 128; outside any repository exit
    128; after `git checkout -b other && git checkout -` exit 0, prints `other`. `+develop` exit 0 and `-m` exit 128
    in the fresh repository. Git 2.56.1.
  - **Impact:** a Control A run from the test's working directory in a fresh CI clone would not reproduce
    `reflog-previous`, so the success criterion would pass on the author's machine and fail on CI.
  - **Fix applied:** § 3 table cell and a fourth fact; Phase 3 (plan) runs Control A in a scratch repository with one
    checkout-and-back, removed in a `finally`; the success criterion and the testing-strategy line say so.

## 3. Implementation Plan Completeness

**Status:** COMPLETE. Phases are specific, files named with anchors, dependencies stated.

#### Optional

- Mutation granularity: `isRefName`'s `endsWith` line carries three terms (`/`, `.`, `.lock`) in one statement, and
  the `.every(...)` line carries two component tests. Removing a whole line removes all its terms, so the measured
  table will list the union. The plan already says to measure, not to read; state in the test which terms a row
  removes if a single term is needed.
- `estimated_effort_hours: 8` against the rubric: not recomputed; within the same order for a four-phase low-risk
  task.

## 4. Consistency & Completeness

**Status:** CONSISTENT

- Success criteria are classified: behaviour criteria name tests (engages, controls, reach/exactness); the
  performance subsection states "no bound" explicitly; CI-state and re-run criteria are named.
- Check 25 (new member of an enumerated class): the tests that react to a new sink are named (floors,
  document parity, prompt enumeration).
- Check 28 (temp directories): the scratch copy is removed in a `finally`; the new Control A scratch repository
  carries the same requirement. A prefix removed on every run does not enter `scripts/test-tmpdir.mjs`'s ratchet.
- Check 18: the tests are added to files the runner already reaches; the control fixture must not be named
  `*.test.*` (added to the plan).

#### Optional

- Known Issue (`isRefName("HEAD")` true) is correctly left out of both directions and out of scope.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. The medium risk (a mutation table written from reading) has a measure-first mitigation and a
partial rollback. The rollback plan covers every phase.

---

## Summary of Recommendations

### Must Fix (Critical) - 1 issue

1. Run Control A in a scratch repository that has a previous checkout (applied).

### Should Fix (Important) - 0 issues

### Consider (Optional) - 3 items

1. State in the reach test which terms each row's removed line carries.
2. Recompute `estimated_effort_hours` against the rubric if PM tooling depends on it.
3. Keep the control fixture's file name free of `.test.`.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 7/10 (one falsified environment claim, fixed)
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** The one Critical issue was a documentation claim, fixed in this review; nothing else blocks.

---

## Next Steps

Implement phase by phase (the plan's order). Measure the mutation table before writing it. Run Control A against the
scratch repository. Record the real probe run in the QA report.

---

## Review Metadata

- **Reviewer:** Claude (develop-task pipeline, Step 2)
- **Review Date:** 2026-12-06
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.354.ref-name-corpus-sink/task.354.ref-name-corpus-sink.md
- **Architecture Docs Consulted:** none needed beyond the task's own anchors (pre-pass ran inline)
