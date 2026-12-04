# Task Review Report: Task 344 - tick-in-pr refuses a --base or --branch that is not a branch name

**Reviewed:** 2026-12-04
**reviewed_blob:** 6f79bd62b71cb46540cffe2d6feb0abc164e4949
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 4 recommendations implemented — 2026-12-04

---

## Executive Summary

A small, well-evidenced task: one parse-time check in `tick-in-pr.js` that reuses `isRefName`. Every technical claim held when re-measured; the review found one criterion no test can hold as written and three stale details.

**Critical Issues:** 0 🚨
**Important Issues:** 1 ⚠️
**Optional Improvements:** 3 💡

**User Clarifications:** 0 questions asked (autonomous `develop-task` run, `/develop-next` T344 — fixes auto-applied per the pipeline defaults)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

None asked. Run inside the `develop-task` pipeline: output format = Comprehensive report, Step 8.5 = apply all critical + important fixes, Step 9 = fixes complete (all auto-answered).

Pre-pass Agents B and C were **not dispatched**; both passes ran inline in this session (independence loss recorded). Architecture axes: the task touches one shared engine and its bundles; the alignment checked is the repository's own rules (one definition of a rule, bundling via sibling `require`, `command node`). Codebase status: not implemented (`parseArgs` still has only the `/^--/` guard).

---

## 1. Template Structure Compliance

**Status:** PASS

All 11 numbered sections present, plus Change Log, Progress Tracking, References. YAML frontmatter with `type: task` and `description`. No placeholders. `github_issue: 992` exists (OPEN); body link `[#992]` matches. Board Priority self-healed (P3). Sign-off not enabled. Card preflight: 3 blocks resolve (`+N more` on Summary 5, Success Criteria 4, Breaking Changes 1 — information only). `doc-links.js`: 1 relative link resolves.

---

## 2. Technical Accuracy

**Status:** ACCURATE (anchors drifted)
**Hallucinations Detected:** 0

- **Invariant run (check 11):** `isRefName` over the task's values —
  `command node -e 'const {isRefName}=require("./shared/resources/pipeline-answers.js"); …'` →
  `false` for `develop:refs/heads/main`, `+develop:refs/heads/main`, `-m`, `a..b`, `foo.lock`, `a b`,
  `@{-1}`; `true` for `develop`, `feature/task.1.x`, `epic/1.2.x`, `hotfix/v0.73.1` and the real
  branch `feature/task.344.tick-in-pr-ref-name-guard`. The claim holds.
- **Outcome reachability (check 10):** `run` calls `parseArgs` before `makeExec` (`:528–542`), and a
  `UsageError` returns `usage` / exit 2. A check placed in `parseArgs` reaches that branch for every
  command, so F1's outcome is reachable. `refusal` requires `--pr`, `--base`, `--file`; `probe`
  requires `--branch`, `--source`, `--file`, `--item`, `--pr` — the test must pass the others valid,
  which the plan does.
- **`pipeline-answers.js` side effects:** `main` runs only under `require.main === module` (`:849`);
  its only requires are `node:fs` (`:730`, `:776`). Confirmed.
- **Test reach (check 18):** `shared/resources/tests/*.test.mjs` is in `test:suite`. Reached.

#### Optional
- **Drifted line anchors** (obs #22): task.336 (`cdfa5a112`) moved `tick-in-pr.js` by six lines. Every
  cited path was right; the numbers were not (`:498`→`:492`, `:486`→`:480`, `:175`→`:169`,
  `:256`→`:250`, `:507–521`→`:500–516`, `:539–550`→`:528–542`, plan `:484`→`:478`). **Fixed** in task
  and plan.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Two phases, exact code given in the plan, mutation table per check, red-first evidence step. Effort 2h (owner amendment) — not re-flagged.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

#### Important
- **Q4 is a negative-content criterion no test holds** (obs #7): "`tick-in-pr.js` defines no
  branch-name regex of its own" is a claim over the file's content that nothing enumerates per PR.
  **Fixed:** rescoped to a documentation criterion (the file says `require("./pipeline-answers.js")`
  and calls `isRefName` for `o.base` / `o.branch`), with the behaviour held by § 8's third mutation.

#### Optional
- **F3 omitted `tick-in-pr-batch-blocks.test.mjs`**, the suite task.336 added after this task was
  written. **Fixed:** named in F3.
- **Notes said whichever of task.336 / task.344 merges second rebases.** task.336 has merged.
  **Fixed:** note updated.

Criteria classification: F1/F2/F3 behaviour, held by the new test and existing suites; P1 explicit
"no bound claimed" (test-free); Q1 process (recorded in the QA report's mutation table); Q2/Q3
measured/CI-state, recorded in the QA report; Q4 documentation; M1 documentation. Every criterion
fits a finalise kind and names its record's location.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

The change narrows what a refuse-by-default engine accepts (it does not widen a guard), so no
differential oracle is owed; the controls (`epic/1.2.x`, `hotfix/v0.73.1`) cover the false-refusal
risk L1. Rollback is a revert.

Check 25 (new member of an enumerated class): `pipeline-answers.js` joins `skills/develop-{next,batch}/references/`. It is reached by a sibling `require`, so `bundle:check` will not report it `UNREACHED`; the plan already says to commit both copies.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 1
1. Rescope Q4 to a documentation criterion held by the third mutation — ✅ applied.

### Consider (Optional) - 3
1. Re-anchor line citations in task and plan — ✅ applied.
2. Name `tick-in-pr-batch-blocks.test.mjs` in F3 — ✅ applied.
3. Update the task.336 note — ✅ applied.

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 10/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues; the one important finding was a criterion's wording and is fixed.

---

## Next Steps

Develop Phase 1 test-first (red on the unchanged engine), then the check, then bundle and CHANGELOG.

---

## Review Metadata

- **Reviewer:** Claude (review-task, inside develop-task)
- **Review Date:** 2026-12-04
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.344.tick-in-pr-ref-name-guard/task.344.tick-in-pr-ref-name-guard.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md (rules restated in CLAUDE.md)
- **Review Duration:** (not measured)
