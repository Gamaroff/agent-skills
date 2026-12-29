# Task Review Report: Task 376 - qa-fix fixes in the safe direction

**Reviewed:** 2026-12-29
**reviewed_blob:** 6324314099a621e6cd3afca62256a75f70ec0065
**Review Depth:** Standard
**Task Status:** Planned
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ Both important recommendations implemented — 2026-12-29

---

## Executive Summary

The task is well grounded: its four incidents and its absence claims check out, and nothing of it is built yet. Two gaps were fixed: sibling task.375 merged after authoring and made **Scope the claim** need approval, and two success criteria would not have been gradable at acceptance.

**Critical Issues:** 0 🚨
**Important Issues:** 2 ⚠️ (both fixed)
**Optional Improvements:** 2 💡

**User Clarifications:** 0 (autonomous pipeline run)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

None asked. The run is autonomous: fixes were applied under the pipeline's Step 8.5 default. Open question 1 in the task's § Notes (a third Step 2.6 trigger) is already decided by § Scope, which puts it out of scope. It was not reopened.

## 1. Template Structure Compliance

**Status:** PASS. All 11 numbered sections present. Card preflight: 3 blocks resolve, no findings (`4 omitted`, `8 omitted`, `3 omitted` "+N more"). One relative link resolves (`doc-links.js`). Tracker issue #1085 exists and is open.

## 2. Technical Accuracy

**Status:** ACCURATE, anchors drifted.

Pre-pass B (architecture, axes from `prepass-axes.js`, `source: architecture`): `drift`, two low findings. Axes checked: Libraries, What this repo produces, SKILL.md authoring, File naming, Status lifecycle, Cross-skill resources, Plan files, Registries, Validation before commit, Do not, Contracts, Security.

- The refute directive is duplicated in `qa-task` and `qa-story` rather than shared. Pre-existing, and held by a parity test. No change.
- `npm run generate-catalog` is not listed. See Optional 2.

Pre-pass C (codebase): `not-implemented`. Both agents dispatched 07:40Z and returned (57 s and 87 s).

Verified: commits `add857d96`, `b370edc6c` and `7a6a97d2b` exist. The test glob `'tests/*.test.js'` is in `test:suite`, so the new suite runs. `git log --follow` has no existing hit in `skills/qa-fix`, the two QA skills or `shared/resources/*.md`, so the new test keys are not shared.

## 3. Implementation Plan Completeness

**Status:** COMPLETE after fixes.

- **Important 1 (fixed). Scope the claim now needs approval.** task.375 (PR #1103) made a narrowing need the owner's approval (`skills/qa-fix/SKILL.md` Step 2a; the Step 2.6 table rows say "Once approved"). The task routed an undecidable boundary to that move without saying so. A fixer could have read it as permission to narrow alone. Fixed in § Target Architecture, § 9 and the plan's wording guide.

## 4. Consistency & Completeness

**Status:** CONSISTENT after fixes.

- **Important 2 (fixed). Two criteria fit no grading kind.** "`npm run validate` … pass" and "the full suite passes through `npm run test:remote`" are now one CI-state criterion. "The posted template still renders" was a behaviour clause with no planned test; a render test is now named in § 6, § 9 and the plan.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. The named medium risk (concurrent edits with task.375) has already happened: task.375 is merged, and this branch starts after it, so no conflict remains.

---

## Summary of Recommendations

### Should Fix (Important) - 2 issues

1. State that Scope the claim needs approval. ✅
2. Make the two CI criteria gradable and name a test for the render clause. ✅

### Consider (Optional) - 2 items

1. Line anchors are stale after task.375 (not edited; the plan already says to re-find each by its quoted text): classifier probe `:814` → `:862`, table end `:823` → `:871`, writer anchor `:825` → `:873`, identity probe `:798` → `:846`, importer bullet `:702` → `:743`, `🔎` slot `:1156` → `:1270`, `qa-story` identity paragraph `:1148` → `:1159`, Step 2.6 "Two triggers" `:633` → `:674`. A new `📐 Contract` slot follows the `🔎` slot, and new Step 3 text follows the bullet list.
2. Run `npm run generate-catalog` in Phase 4. No skill description changes, so no catalog diff is expected.

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 9/10

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issue, and both important ones are fixed in the task and plan.

Not done in this review: the effort rubric was not recomputed against `estimated_effort_hours`.

---

## Review Metadata

- **Reviewer:** review-task (develop-task Step 2), with two Explore pre-pass agents
- **Review Date:** 2026-12-29
- **Task File:** `docs/tasks/task.376.qa-fix-fixes-in-the-safe-direction/task.376.qa-fix-fixes-in-the-safe-direction.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/tech-stack.md`, `docs/architecture/concepts/coding-standards.md`
