# Task Review Report: Task 346 - tick-in-pr reads every registry PR note

**Reviewed:** 2026-12-06
**reviewed_blob:** bc4b40a5fb2411e3ba13de0398e7e257677c50af
**Review Depth:** Standard
**Task Status:** Planned (promoted to Ready for Development by this review)
**Overall Assessment:** EXCELLENT

> **Implementation Status**: ✅ All 2 recommendations implemented — 2026-12-06

---

## Executive Summary

The task is well-scoped and accurate. Its defect (T335-CR-204) reproduces on the current `develop`
head, its fix honours the repository's one-parser rule, and every success criterion names a planned
test or a recorded command. Two Optional findings were applied in this review: line anchors that had
drifted since the cited base, and the global-regex wording for `mergedPrNotes`.

**Critical Issues:** 0 🚨
**Important Issues:** 0 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 questions asked (autonomous pipeline run; nothing needed a decision)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

**Independence note:** the two pre-pass Explore subagents (architecture alignment, codebase scan) did
not run. Both passes were done inline by the orchestrating session, so no independent read of the
architecture or the codebase backs this review. The checks below are the reviewer's own.

---

## User Decisions & Clarifications

None. The pipeline answered the two standing prompts autonomously (output format: comprehensive
report; fixes: apply all critical and important, which here is none, plus the two Optional anchors).

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 mandatory sections present; no placeholders; `type: task`, `description`, `tags` present.
- File name follows `task.346.<slug>.md`.
- Tracker linkage: `github_issue: 994`, body link present and matching.
- Tracker-card preflight: `node .agents/skills/sync-jira-task/scripts/sync-jira-task.js --file … --check-card` →
  3 card blocks resolve (Summary 4 omitted, Success Criteria 7 omitted, Breaking Changes 1 omitted,
  each with a "+N more" link). No finding.
- Change Log present with 2 rows; `sign-off` and `change-log` are not configured in
  `skills-config.yaml`, so sign-off is skipped and the Change Log is advisory.
- Effort: `estimated_effort_hours: 4` was set by the owner in Change Log row 1.1; not re-flagged.

---

## 2. Technical Accuracy

**Status:** ACCURATE
**Hallucinations Detected:** 0

- **Pre-pass B (architecture alignment), inline:** `prepass-axes.js --arch docs/architecture` →
  `source: architecture`, 10 axes. `aligned`: the plan keeps the one-parser rule stated in
  `shared/resources/tick-in-pr.js` (rows are read by the selector's parsers, never a second
  pattern) and adds no regex over a registry row to `tick-in-pr.js`. Measured against those axes
  by the reviewer alone (the subagent did not run).
- **Pre-pass C (already implemented), inline:** `grep -n mergedPrNotes skills/develop-next/scripts/select-next.mjs`
  → no hits; `module.exports` of `tick-in-pr.js` does not export `hasTick`. Not implemented.
- **Check 11 (invariant run):** CR-204 was reproduced at `86d44608c` against the real
  `hasTick` source and the real selector, with a synthetic one-row registry
  (`/tmp/claude-1000/s/318010136151/scratchpad/repro346.mjs`):

  ```
  one note, PR10      rows=1 hasTick=true     (control)
  two notes, first    rows=1 hasTick=true
  two notes, second   rows=1 hasTick=false    (PR #10 merged · PR #20 accepted, ask 20)
  two notes, 20 merged rows=1 hasTick=false
  ```

  The control proves the row is found and parsed, so the `false` lines are the first-note read.
- **Check 11 (planned regex run):** `[...s.matchAll(/\bPR #(\d+) (merged|accepted)\b/g)]` returns both
  phrases in order for `PR #10 merged · PR #20 accepted`, `[]` for `PR #12 opened` and `[]` for
  `PR #3 acceptedly`. A shared module-level `/g` regex with `.exec` returns `undefined` on the second
  call (measured), so the inline-literal `matchAll` the plan file already uses is the right form.
- **Check 1/2 (existence and anchors):** `hasTick` (`tick-in-pr.js:211`), `mergedPrNote`
  (`select-next.mjs:1645`) and its frontier use (`:1752`), `registry-tick.js` `notesHas` (`:1109`) all
  resolve. Several line numbers drifted (finding O-1).
- **Check 14 (call-site population):** not applicable; the task lists no engine call sites.
- **Check 15 (removed literals):** not applicable; nothing is removed or renamed.
- **Check 18 (test file reached):** all tests are added to existing files the runner already reaches.
- **Check 25 (new member of an enumerated class):** not applicable; no new file is added.
- **Check 27 (async reads):** not applicable.
- **Check 28 (temp directories):** the planned tests reuse the existing fixtures, which already clean up.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Three phases, each with files, checkboxes and risk. Phase 1 starts with the red test, Phase 2 is
independent, Phase 3 follows Phase 1. The plan file (167 lines) matches the task and already uses
`matchAll` on an inline literal.

---

## 4. Consistency & Completeness

**Status:** CONSISTENT

- Success criteria F1–F5, Q1–Q4 and M1–M2 each name a planned test, a recorded command or the QA
  report as the record's location. Q1–Q3 name the QA report; none relies on the implementation
  report alone.
- The § 8 mutation table gives each mutation a named test that turns red. The plan's two-way
  mutations (first-note read, drop the PR match) are paired with the `--pr 77` control.
- The out-of-scope `defer` variant is argued from `push-policy.sh` behaviour and the existing
  `push-policy.test.mjs` pin; accepted.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. Low risk throughout; the version-skew risk is covered by the fallback and its
stub test with a mutation. Rollback is a single revert, with Phase 2 independently revertible.

---

## Issues

### Optional

- **O-1 (anchors drifted).** The task cites `develop` `b90998e01`; the tree is 204 commits later.
  The symbols are right, the numbers moved: probe test `:375`→`:442`, CR-301 test `:551`→`:931`,
  CR-201 test `:648`→`:1029`, `SKILL.md` `:505`→`:541` and `:770–772`→`:807–808`, `push-policy.sh`
  `:67`/`:192`→`:68`/`:193`, `module.exports` `:588`→`:590`. **Fixed:** an "Anchors re-read" note in § 3.
- **O-2 (global regex wording).** § 3 said `mergedPrNotes` used "the same regex with the `g` flag".
  Read as a module-level regex it would keep `lastIndex`. **Fixed:** § 3 now specifies `matchAll` on an
  inline literal.

---

## Summary of Recommendations

### Must Fix (Critical) - 0
### Should Fix (Important) - 0
### Consider (Optional) - 2, both applied

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 9/10 (anchors had drifted; fixed)
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** the defect reproduces, the fix honours the one-parser rule, and each criterion is
held by a named test whose mutation turns it red.

---

## Next Steps

Develop in plan order: the red probe test first, then `mergedPrNotes`, then the `hasTick` registry arm
and its export, then the two CR-305 assertions, then `npm run bundle` and the CHANGELOG entry.

---

## Review Metadata

- **Reviewer:** review-task (autonomous, inside the develop-task pipeline)
- **Review Date:** 2026-12-06
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.346.tick-in-pr-registry-notes-and-resume-tests/task.346.tick-in-pr-registry-notes-and-resume-tests.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md, tech-stack.md (via `prepass-axes.js`)
