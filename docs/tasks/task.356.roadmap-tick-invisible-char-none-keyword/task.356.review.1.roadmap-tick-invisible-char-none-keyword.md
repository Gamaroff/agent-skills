# Task Review Report: Task 356 - roadmap-tick refuses a none carrying an invisible character

**Reviewed:** 2026-12-07
**reviewed_blob:** e0b51bfce8516d096f94bc1d3742739d000733f9
**Review Depth:** Standard
**Task Status:** Planned
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 1 recommendations implemented — 2026-12-07

---

## Executive Summary

A small, well-anchored task: every `file:line` citation resolves, the proposed fold was run on the task's own inputs and behaves as claimed, and the plan reuses the Test G helpers. One Important finding: mutation proof 4 predicts that Test A goes red, but Test A holds no plain-`none` control, so it stays green, while Test B and every test that ticks with `--change-log none` go red.

**Critical Issues:** 0 🚨
**Important Issues:** 1 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 questions asked (autonomous run inside `/develop-task` Step 2, dispatched by `/develop-next`; no finding needed the author's intent)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

None. The review ran inside the develop pipeline (Step 0 output format: Comprehensive report, auto; Step 8.5: apply all critical + important fixes, auto). The one Important finding has a single correct fix, measured below, so no question was needed.

Pre-pass agents B and C were **not dispatched**: the task touches one engine function, one test file and two docs, and both passes were done inline (architecture: Node ES module engine + `node:test`, as in `docs/architecture/concepts/tech-stack.md`; codebase: the guard at `roadmap-tick.js:829` still has the `trim().toLowerCase()` form, so nothing is implemented yet). Independence loss recorded: no reviewer other than this one read the plan.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections present; frontmatter has `type: task`, `description`, `tags`, `github_issue: 1034` (issue OPEN, body link `[#1034](…/issues/1034)` matches).
- No placeholders. File name follows `task.{N}.{slug}.md`.
- Card preflight (`sync-jira-task.js --check-card`): "No problems found. 3 card blocks resolve".
- Relative links (`doc-links.js`): 1 link, resolves.
- Change Log present; currency fine at `planned` (Step 8.5 adds the review row).
- Sign-off: not configured (`skills-config.yaml` has no `sign-off:` block) — not checked.

---

## 2. Technical Accuracy

**Status:** ACCURATE (one falsified prediction, see Section 4)
**Hallucinations Detected:** 0

Anchors checked by reading the lines:

| Citation | Holds? |
| --- | --- |
| `shared/resources/roadmap-tick.js:829` — `String(o.changeLog).trim().toLowerCase() === "none"` | yes |
| `.agents/skills/develop-next/SKILL.md:1024` — `case "$CL" in ""\|none) ;;` | yes |
| `shared/resources/tests/roadmap-tick.test.mjs:1492` — Test G | yes |
| `shared/resources/tests/roadmap-tick.test.mjs:1423` — Test A | yes |

**Check 11 (invariant run on the plan's inputs).** The proposed fold, run with `command node -e`:

```
const f=v=>String(v).replace(/\p{Cf}/gu,"").trim().toLowerCase();
```

refuses (`v !== "none" && f(v) === "none"`) `none`+U+200B, U+200C, U+200D, U+2060, U+00AD, U+200E, a leading U+200B, an interior `no​ne` and a leading U+FEFF; it does **not** refuse `hist​ory.md`, `none.md`, plain `none`, or Cyrillic `nоne`. Every outcome matches F1, F2 and the Out of Scope line.

**Check 15 (removed literal).** The message's `with no surrounding spaces` is reworded. `git grep -n 'no surrounding spaces' -- '*.test.*' 'tests/**' 'evals/**'` → 0 hits; Tests A and G match `/lower-case none/` only, which the plan keeps. The only other hit is the task.343 CHANGELOG entry, which is history and stays.

**Check 18 (runner reach).** Test H goes into the existing `roadmap-tick.test.mjs`; no new file.

**Check 26 (banned names).** Fixture literals (`none`, `none.md`, `hist​ory.md`) carry no consumer name.

**Check 28 (temp dirs).** Test H uses `withHistory(t, …)`, which builds on `sandbox(t, …)` as Tests A–G do.

**CHANGELOG placement (obs #30).** The plan puts the entry under `[Unreleased]` → `### Changed`; `grep -n "^## \[" CHANGELOG.md` puts `[Unreleased]` at line 5 and the first release at line 111, and `### Changed` sits at line 20, where the task.343 entry already is.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Three phases, each with files and concrete changes; the plan file gives before/after code. Estimate (2h) is consistent with the rubric for 3 phases, low risk.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND

#### Important

- **Mutation proof 4 predicts the wrong red set.** Section 8 says dropping the `!== "none"` exactness turns "Test A and Test H" red "and the plain-`none` control". Test A (`roadmap-tick.test.mjs:1423`) asserts only that `NONE`, `None`, `nOnE` and a file named `NONE` are refused, which stays true when plain `none` is refused too, so Test A stays green. What goes red is Test B (`:1435`, `--change-log none` → `ticked-no-log`), Test H's plain-`none` control, and every other test that ticks with `--change-log none` (for example the test at `:1140`). Q1 then says each mutation turns red "only the tests it names", which mutation 4 cannot meet. A QA cycle grading Q1 would fail on the document, not the code.
  - **Fix applied:** mutation 4 now names Test B, Test H's plain-`none` control and the other `--change-log none` ticks, and says Test A stays green; Q1 reads "turns red the tests it names, and the QA report records the red test names".

#### Optional

- Write Test H's values with `\u` escapes (`"none​"`) rather than literal invisible characters, so the test source shows what it tests. Added to the plan file.
- A value made only of format characters (`"​"`) is not empty by `trim()` and folds to `""`, so it is read as a path. Not in scope and not raised by the challenge; noted for the owner.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

The task widens a refusal, so the differential oracle asked for by Step 7 is the control set (F2: plain `none`, `none.md`, `hist​ory.md` still tick), which the plan already holds.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

### Should Fix (Important) - 1 issue

1. Correct mutation proof 4 and Q1's wording (applied).

### Consider (Optional) - 2 items

1. `\u` escapes in Test H (added to the plan file).
2. A Cf-only value stays a path (owner note).

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 10/10
- Implementation Clarity: 9/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues; the one Important finding is fixed in the document.

---

## Next Steps

Task is ready for implementation: follow the three phases, run the four mutation proofs and record the red test names in the QA report.

---

## Review Metadata

- **Reviewer:** Claude (review-task, inside develop-task Step 2)
- **Review Date:** 2026-12-07
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.356.roadmap-tick-invisible-char-none-keyword/task.356.roadmap-tick-invisible-char-none-keyword.md
- **Architecture Docs Consulted:** docs/architecture/concepts/tech-stack.md, coding-standards.md
- **Review Duration:** (not measured)
