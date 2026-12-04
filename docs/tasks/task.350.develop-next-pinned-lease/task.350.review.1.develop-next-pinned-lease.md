# Task Review Report: Task 350 - develop-next pins every force-push lease to the SHA it checked

**Reviewed:** 2026-12-04
**reviewed_blob:** 352be373e03fe434d803f8ba686eec84028bdc04
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 4 critical + important recommendations implemented — 2026-12-04

---

## Executive Summary

A tight, well-sourced task: it ports develop-batch's pinned force-push lease into develop-next Step 3, with a
mutation-proved race test per push site. Its citations predated task 345's merge, so its line numbers and
its "Before" listing no longer matched the code, and one test that pins the refusal HALT's literal was not
listed. All four were fixed in place.

**Critical Issues:** 0 🚨
**Important Issues:** 3 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions asked (run autonomously inside `/develop-task` Step 2; every decision is a recorded default below)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Run inside `/develop-task` (invoked by `/develop-next` with `--defaults`), so no question was put to a human.
Each point that would have been a question was settled by the evidence below and recorded here.

- **Listing source after T345 (I-2):** keep task 345's `--cherry-mark` listing format and swap its
  `origin/$BRANCH` for `$LEASE`, so the listing names the SHA the guard checked. This is the reading consistent
  with both the Target Architecture ("lists the leased SHA") and Out of Scope ("the listing format is T345's").
- **Race injection point (I-3):** use the `push-policy.sh` stub, as develop-batch's `raceOnPush` does, rather
  than the plan's fallback `git` shim. The stub is already called immediately before each push, so no new
  mechanism is needed.

---

## 1. Template Structure Compliance

**Status:** PASS

All 11 numbered sections present; YAML frontmatter with `type: task`, `description`, `tags`; `github_issue: 1007`
with a matching body link (`#1007`, issue OPEN). Change Log present. Card preflight: 3 card blocks resolve.
`doc-links.js`: 1 relative link, resolves. Sign-off not enabled in `skills-config.yaml` — not checked.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

Pre-pass agents were not dispatched; both axes were checked inline (independence loss recorded).
Every claim about develop-batch was confirmed against `skills/develop-batch/SKILL.md` (`:527`, `:632–647`,
`:871–872`), and the race-test prior art against `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`
(`raceOnPush` `:674`, `runRecovery` `:705`, the three pinned-lease tests `:721–783`).

#### Important

- **I-1 — Citations predate task 345's merge.** The task cited `develop` `69cbbaa0c`; T345 (PR #993) has merged
  and moved every site. `git grep -n 'force-with-lease' skills/develop-next/SKILL.md` at `80807f783` returns
  `:503`, `:518`, `:519`, `:815`, `:816` (task said `:490`, `:505`, `:506`, `:800`, `:801`). Test anchors moved
  too: recovery replays at `:391`/`:773` (task said `:382`/`:583`), refusal test at `:656` (task said `:466`).
  **Fixed:** all anchors re-measured, the T345 overlap section rewritten as merged, the merge-conflict risk
  marked moot.
- **I-2 — The "Before" listing and Target Architecture contradict the merged code and the task's own scope.**
  The plan showed the pre-T345 `HEAD..origin/$BRANCH` listing and the Target Architecture said "lists
  `HEAD..$LEASE`", while Out of Scope leaves the listing format to T345, which replaced it with two
  `--cherry-mark` listings over `"origin/$BRANCH...HEAD" "^origin/$BASE"`. **Fixed:** the listings keep T345's
  format and read `"$LEASE...HEAD"`; the divergence HALT replaces only "--force-with-lease to origin/$BRANCH".
- **I-3 (check 15, removed literal) — a pinned literal was unlisted.** `tick-in-pr-blocks.test.mjs:761` matches
  `the rebased branch could not be pushed — the owner pushes it`, which the new develop-batch wording removes.
  Sweep: `git grep -n 'owner pushes it\|force-with-lease to origin\|could not be pushed' -- '*.test.*' 'tests/**' 'evals/**'`
  → `:374` and `:761` in this file only (develop-batch's file excluded). **Fixed:** `:761` added to the test list;
  `:585`/`:607` (no lease in the empty-listing HALTs) named as must-stay-green.

#### Optional

- **O-1 — Race injection mechanism left open.** The plan offered a `git` shim "if the window cannot be reached";
  it can, through the `push-policy.sh` stub the fixture already writes. **Fixed** (named in § 3 and § 8 and the plan).

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Three phases, each with files and checkboxes; Phase 2 independently revertable. Effort 8h is in line with the
rubric for 3 phases and 9 criteria at low risk.

Refusal-block pin to `$SHA` verified reachable: `tickCommit` is recorded only after the tick-in-PR push
succeeds (or is deferred by `push-policy.sh`, in which case the force-push is deferred too), and is cleared
only after the refusal block's push, so origin is expected to hold `$SHA` exactly when the block pushes.

---

## 4. Consistency & Completeness

**Status:** CONSISTENT

- F1–F4 are behaviour criteria, each named against a planned test (the two race tests, the existing `:308` and
  `:656` tests). Q1 names its record location (the QA report). P1 is a documentation/inspection criterion
  (no new fetch); held by the race tests running the block. M1 is a documentation criterion.
- Check 18: no new test file; the existing file is already reached by the runner.
- Check 28: new cases use the file's `fixture(t)` helper, which removes its temp directory.
- Check 26: fixture literals (`feature/task.1.x`, `example.invalid`) pass the banned-name guard.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Low risk: the behavioural change is a refusal where an overwrite used to happen. Rollback is a revert, Phase 2
alone revertable. The calibration step guards the race test against passing for the wrong reason.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

### Should Fix (Important) - 3 issues (all applied)

1. Re-measure every citation after T345's merge (I-1).
2. Keep T345's `--cherry-mark` listing, reading `$LEASE` (I-2).
3. List the `:761` literal pin (I-3).

### Consider (Optional) - 1 item (applied)

1. Name the `push-policy.sh` stub as the race injection point (O-1).

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 7/10 (stale anchors, now fixed)
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues; every important finding was a drift from task 345's merge and is fixed in
the document and plan.

---

## Review Metadata

- **Reviewer:** review-task (autonomous, inside `/develop-task` Step 2)
- **Review Date:** 2026-12-04
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.350.develop-next-pinned-lease/task.350.develop-next-pinned-lease.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md (shell/test conventions)
- **Pre-pass:** Agents B and C not dispatched — both axes performed inline; independent review did not run.
