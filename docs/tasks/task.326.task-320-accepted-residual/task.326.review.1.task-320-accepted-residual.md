# Task Review Report: Task 326 - Task 320's accepted residual is closed

**Reviewed:** 2026-12-01
**reviewed_blob:** c205f0cbe3865fb4972b82aa6afb80f0451780f0
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 7 recommendations (Important) implemented — 2026-12-01

---

## Executive Summary

The task is well scoped and its three findings reproduce at the head exactly as it says. The review
found one design gap that would have reopened the T320-CR-501 bypass. It also found a probe command
that runs nothing and still reports success, and a probe criterion that the 603 fix could pass while
broken. All three are fixed in the document and the plan.

**Critical Issues:** 0 🚨
**Important Issues:** 7 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions asked. This is an autonomous run (develop-next → develop-task Step 2),
so each question was resolved from the code and the CommonMark spec and recorded below as an assumption.
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

No human was asked. These are the assumptions, each resolved from the code:

- **A1 — the end rule for an indented or list-item opener.** CommonMark ends a list item's comment with
  the item. The task's principle is "open a comment only where Markdown does", and the T320-CR-501 test
  must still hold. On that basis the document now bounds such an opener: it opens a block only when its
  `-->` comes before the next blank line. Both 603 fixtures close two lines on, so they are covered. The
  mechanism is left to develop, and the bound is a constraint it must meet.
- **A2 — tracker sync.** Took the recommended "Sync to GitHub". The dedup search found no match, so issue
  [#995](https://github.com/Gamaroff/agent-skills/issues/995) was created, added to the board (Priority
  P3, Estimate 4h) and written to the frontmatter.

---

## 1. Template Structure Compliance

**Status:** PASS (after fixes)

- All 11 numbered sections are present, plus Change Log, Progress Tracking, References and Notes.
- OKF `type: task` and `description` are present.
- No placeholders.
- Sign-off is not enabled in `skills-config.yaml`. Change Log is present and current.
- Card preflight: 3 card blocks resolve. `doc-links.js`: 5 relative links resolve.

#### Important
- **No tracker linkage.** Fixed: #995 was created and linked (A2).

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND, all fixed
**Hallucinations Detected:** 0

The pre-pass ran inline. No Explore subagents were dispatched for it, so independent review of the
architecture and codebase axes did not run. Axes from `prepass-axes.js` (`source: architecture`):
What this repo produces; SKILL.md authoring; File naming; Status lifecycle; Cross-skill resources;
Platform branching; Plan files; Registries; Validation before commit; Do not. There is no drift: both
engines live in `shared/resources/`, and the bundle is refreshed by `npm run bundle`.

**Verified by running (check 11):**

- **602 reproduces.** `parseConfig` and `parsePipelineConfig` return the defaults for `? ci # c`,
  `? pipeline # c`, `a: &k ci` / `*k :` and `a: &k pipeline` / `*k :`.
- **The existing refusal covers both arms.** A bare `? ci` is refused by `parseConfig`, and a bare
  `? pipeline` by `parsePipelineConfig`, through the written-versus-read count at `:593`. So once
  `writtenKeys` reads a key, both arms refuse it. No extra step is needed for `pipeline`.
- **The probe baseline.** The DoD 2 probe plan, run against the unchanged head (16 s): 194 executed,
  6 reproduced, 2 over-blocked. The failing controls are plan entries 19, 20 and 21.

#### Important
- **The probe command does not do what the plan says (check 31).** The plan's
  `--cases-base <scratch>/cases` refuses all 22 entries with `plan-entry-cases-file-missing`. It still
  exits 0 with `reason: ran` and `probes_executed: 0`, so it would read as "0 reproduced". Fixed: §8 now
  carries the working command, which copies the cases files to a scratch directory first, and a warning
  never to point `--cases-base` at task 320's directory.
- **`<pre>` is CommonMark type 1, not 6 or 7 (check 11).** Type 1 ends at the line holding `</pre>`, not
  at a blank line. The task's Target architecture listed it with the blank-line types; the plan already
  had it right. If the blank-line rule were applied to `<pre>`, a blank line inside the block would let
  an opener in it hide a fence: 601 again. Fixed in Target architecture and Phase 1, with a `<pre>` case
  that has a blank line inside it. Checked against the spec text; no CommonMark parser is installed to
  execute it.
- **The 601 rule's sibling mechanism was not named (check 6).** `withoutComments` also decides where a
  comment opens. Fixed: it is named as sitting beside `partsOf`, unchanged, with the reason that its
  wide reading fails closed.

#### Optional
- **Drifted anchors.** `topLevelKeys` is at `:509` (not `:471`) and `writtenKeys` at `:492`. Fixed in
  the task and the plan.

---

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND, fixed

#### Important
- **Phase 1 widens the opener without an end rule, and that flips pinned assertions to fail open
  (check 15, Step 7 guard widening).** The T320-CR-501 test (`finalise-rerun-at-head.test.mjs:1308`)
  expects `scan-broken` for `- item\n\n  <!-- x` and ``A `span\n  <!-- x` here``, each closed only by
  `<!-- note -->` under `## Other`. Read the way a column-0 opener is read, either one hides the fence,
  `## y` splits the part, and the answer becomes `none-named`. A probe confirms that a column-0 opener
  closed only by that later comment answers `none-named` today. That is the T320-CR-501 bypass.
  Fixed:
  - an end rule (A1);
  - a hostile control (a list-item opener whose closer stands after the item);
  - the CR-501 test named as the differential oracle, with every assertion unchanged;
  - a success criterion that holds it.

The corpus check cannot serve as that oracle: no tracked document has these shapes.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND, fixed

#### Important
- **The probe criterion could pass with 603 unfixed.** The run's eight failures are 6 reproduced and
  2 over-blocked, and the two over-blocked ones are the 603 legitimate cases. "0 reproduced" alone
  passes without them. Fixed: the criterion now reads "194 cases with 0 reproduced and 0 over-blocked,
  recorded in the QA report". The Overview's "eight … reproduce" is reworded the same way.
- **The corpus check held no criterion (check 22).** The risk mitigation rested on it. Fixed: a Code
  quality criterion, recorded in the QA report.
- **Breaking Changes named only one of the two refused spellings.** Fixed: the alias spelling is added.

Criteria classification:

- **Functional:** each is a behaviour criterion held by a named suite.
- **Probe and corpus:** process criteria with a named record.
- **Migration:** documentation criteria. Bug 5's status is set before merge, so it can be met at finalise.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE (after fixes)

- **Phase 1's risk is Medium,** which is right for a guard widening. It now names its differential
  oracle (the CR-501 test).
- **Rollback by phase** works: the two engines are independent.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 7 (all applied)

1. Bound the indented and list-item opener; the CR-501 test is the oracle; add a hostile control and a criterion.
2. Replace the probe command with the working form (copy the cases files first).
3. Make the probe criterion 0 reproduced **and** 0 over-blocked.
4. Make `<pre>` type 1, ending at `</pre>`; add the case with a blank line inside the block.
5. Name `withoutComments` and its disposition.
6. Add a corpus criterion with a record location.
7. Link a GitHub issue (#995).

### Consider (Optional) - 1 (applied)

1. Re-grepped anchors (`:509`, `:492`).

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 9/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** Medium-High. The comment rule is fiddly, and the
CR-501 oracle is what keeps it honest.

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** There are no critical issues. Every important finding was resolvable from the code
and the spec, and has been applied to the task and the plan.

---

## Review Metadata

- **Reviewer:** review-task (autonomous, develop-task Step 2)
- **Review Date:** 2026-12-01
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md
- **Architecture Docs Consulted:** docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/coding-standards.md
- **Pre-pass:** run inline, so independence was lost (no Explore agents were dispatched)
