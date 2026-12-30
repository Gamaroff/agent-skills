# Task Review Report: Task 381 - The QA loop escalates designs and owner-only entries

**Reviewed:** 2026-12-30
**reviewed_blob:** 89b9d94e4dec46e35db77573381458d0ba113682
**Review Depth:** Standard
**Task Status:** Planned (before review)
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All critical and important recommendations implemented — 2026-12-30

---

## Executive Summary

The task is well grounded: its gate measurements and engine probes reproduce on today's tree, and nothing it plans is already built. One planned rule could never work (the owner-decision resume refusal) and is corrected. Five smaller gaps are fixed.

**Critical Issues:** 1 (fixed)
**Important Issues:** 5 (fixed)
**Optional Improvements:** 1 (noted in the task)

**User Clarifications:** 0 — unattended pipeline run; the three open questions are kept as the author wrote them.
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

None asked. The run is unattended (`develop-next`, `--defaults`). The task's three open questions (halt or ask; whether `sm` is owner-only; whether the design trigger covers any file) are kept as written. They are the owner's to change before merge.

---

## 1. Template Structure Compliance

**Status:** PASS. Card preflight resolves all three blocks. Both relative-link checks pass. `type`, `description`, `tags` and `github_issue: 1096` are present. Sign-off is not enabled.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)

Reproduced on `789468a97`:

- `readTopIssues` on task.371 gates 1 to 3 returns the entries the task describes, without `suggested_owner`. All four NFR statuses read `pass`.
- `repeat-subject.mjs` on task.348 gates 2 and 3 with `--changed shared/resources/roadmap-tick.js` prints that one subject.
- The strike sequences of task.348 and task.322 match § 2.

Pre-pass B (architecture): `drift`, axes checked: Libraries, Patterns, Contracts, Security (source: architecture). Both findings confirmed below. Pre-pass C (codebase): `not-implemented`.

#### Critical

- **The resume refusal could never fire.** The task compared `git diff --quiet <gate N head> HEAD`. The halt commits gate N, QA report N and the task document's QA section after `head:`, so the diff is never empty. Evidence: `git diff --stat 2396728a dbd5a6bc` for task.371 gate 3 lists those three files. It also missed an uncommitted owner edit. **Fixed:** compare the working tree with the commit that last wrote gate N, excluding the implementation report.

#### Important

- **The fix-commit lookup was unscoped.** `git log --grep="qa-fix cycle N-1"` matches any work item's commit, and cycle 1 matches cycle 10. **Fixed:** this item's own subject, on this branch.
- **The design decision used a new prompt form.** Since task.375 the loop passes a chosen move as `Approved option:`. **Fixed.**
- **`npm run validate` takes one directory**, not four (`quick_validate.py` requires exactly one argument). **Fixed.**
- **A `.sh` file is edited with no ShellCheck criterion.** `ci:fast` does not run `lint:shell`. **Fixed.**

#### Optional

- Line anchors into the step-5-6 document and three skills moved since authoring. A note in § 3 says to find each by identifier.

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (fixed)

#### Important

- **Resume rules changed with no list of states.** **Fixed:** a states table in § 3.
- **Behaviour criteria with no named test** (resume refusal, `--check` offer gate, call count, budget). Counted with the item above; **fixed** in § 8 and § 9.

## 4. Consistency & Completeness

**Status:** CONSISTENT after the fixes.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. Phases 1, 2 and 4 do not depend on Phase 3, which has its own rollback.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 7/10
- Implementation Clarity: 8/10
- Consistency: 9/10
- Risk Management: 8/10

**Confidence:** Medium. The change is mostly prose that a test must extract and run.

**Recommendation:** ✅ READY TO IMPLEMENT

---

## Review Metadata

- **Reviewer:** review-task (develop-task pipeline)
- **Task File:** `docs/tasks/task.381.qa-loop-escalates-designs-and-owner-only-entries/task.381.qa-loop-escalates-designs-and-owner-only-entries.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/coding-standards.md`, `docs/architecture/concepts/tech-stack.md`
