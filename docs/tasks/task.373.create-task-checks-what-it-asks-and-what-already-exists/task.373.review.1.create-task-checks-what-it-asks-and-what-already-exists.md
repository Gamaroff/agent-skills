# Task Review Report: Task 373 - create-task checks what it asks and what already exists

> **Implementation Status**: ✅ All 8 recommendations implemented — 2026-12-26

**Reviewed:** 2026-12-26
**reviewed_blob:** ca8506f89b30d39347c9e4ad313e916796ff9e68
**Review Depth:** Standard
**Task Status:** Planned
**Overall Assessment:** GOOD

---

## Executive Summary

The task is well sourced: every line anchor checked resolves, the one relative link resolves, the card preflight is clean,
and the rubric rule scores tasks 321, 322, 323 and 362 false when run. The gaps were in how the two new SKILL.md blocks
receive their input, one missing terminal status, and three success criteria `/finalise` could not have graded.

**Critical Issues:** 0
**Important Issues:** 5
**Optional Improvements:** 3

**User Clarifications:** 0 asked. Unattended run: every choice took the recommended option and is listed below.
**Implementation Readiness:** 9/10 after fixes
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

| Question | Choice taken (unattended, recommended) |
| --- | --- |
| Apply fixes? | All critical and important, plus the three optional ones |
| Remainders that parking closes (author question in Notes) | Scope unchanged; a carrier observation holds them |
| Fixes complete? | Yes |

---

## 1. Template Structure Compliance

**Status:** PASS. All 11 mandatory sections present. Card preflight: 3 blocks resolve, no findings. Tracker linkage:
`github_issue: 1088`, board priority P2.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed). No hallucinations.

Pre-pass: architecture `drift` (2 findings, both fixed; axes: Libraries, What this repo produces, SKILL.md authoring, File
naming, Status lifecycle, Cross-skill resources, Plan files, Registries, Validation before commit, Do not, Contracts,
Security; axes source: `architecture`). Codebase scan: `not-implemented`.

### Important

1. **The duplicate-check block could not refuse a quote.** The function refuses `'`, but a term substituted into a
   single-quoted shell slot ends the quoting first. Both new blocks now read a file written with the file tool, and a test
   runs each.
2. **`superseded` was missing** from the terminal statuses the duplicate check excludes (`document-status-lifecycle.md`).
3. **`--from-observation` order was unstated:** when the check runs, and where the entries go when the author amends.

### Optional

- The rubric compared template lines exactly, so a ticked template criterion would have counted as the author's text.
- The bundled rubric named templates by sibling-relative paths; now installed paths.
- The risk figure "1 of 372" was stale: 14 of 386 are non-terminal today (census of frontmatter `status:`).

## 3. Implementation Plan Completeness

**Status:** COMPLETE after fixes. New test files sit inside existing `test:suite` globs.

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

### Important

4. **Negative-content criterion with no evidence:** "no existing `estimated_effort_hours` is rewritten" now names its
   command and record.
5. **Two criteria `/finalise` could not grade:** the wall-clock bound named no command; the qa-task criterion read as
   behaviour ("records") and is prose ("states").

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE.

---

## Implementation Readiness Assessment

**Score:** 9/10. Template 10, accuracy 9, clarity 9, consistency 9, risk 9.

**Recommendation:** ✅ READY TO IMPLEMENT

## Review Metadata

- **Reviewer:** review-task (unattended, develop-next)
- **Task File:** `task.373.create-task-checks-what-it-asks-and-what-already-exists.md`
- **Docs consulted:** `docs/architecture/concepts/tech-stack.md`, `coding-standards.md`, `document-status-lifecycle.md`
- **Diagram:** one flowchart, checked inline against § 3 (matches); `mermaid-architect` not invoked.
