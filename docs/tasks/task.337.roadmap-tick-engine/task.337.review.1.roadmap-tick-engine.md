# Task Review Report: Task 337 - One engine writes the roadmap tick

**Reviewed:** 2026-11-28
**reviewed_blob:** 6406cdfac3d5927df84418b306b9de85cf44f325
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD (after fixes)

> **Implementation Status**: ✅ All 6 critical + important recommendations implemented — 2026-11-28

---

## Executive Summary

The task is a well-scoped Rule-of-Three extraction with accurate anchors and a clear reason table. One claim was falsified on this repository's own data: the `already` / `completed` decision keyed a Change Log row on "names PR #n", and two rows name T238 and PR #770. The task now identifies its own row by an engine-written lead. Five Important gaps were fixed in place.

**Critical Issues:** 1 🚨 (fixed)
**Important Issues:** 5 ⚠️ (fixed)
**Optional Improvements:** 2 💡 (1 fixed)

**User Clarifications:** 0 — run inside the autonomous `develop-task` pipeline (develop-next); every decision was taken from the codebase and recorded below.
**Implementation Readiness:** 8/10 (after fixes; 6/10 as submitted)
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

No questions were asked: the run is autonomous (`/develop-next` → `/develop-task --defaults`). Each fix below follows the codebase evidence and the task's own stated intent ("Behaviour does not change", "one definition").

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections present, plus Change Log, Progress Tracking, References, Notes. OKF `type: task`, `description`, `tags` present.
- Sign-off: `sign-off.enabled` not set — not checked.
- Change Log: present; now carries the review row and the status row.
- Tracker: `github_issue: 972` exists (OPEN); body link `[#972](…/issues/972)` matches.
- Card preflight (`sync-jira-task.js --check-card`): exit 0, 3 card blocks resolve; Breaking Changes "+3 more".

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

Anchors verified: `develop-next/SKILL.md:710-711`, `develop-batch/SKILL.md:654-655`, `select-next.mjs:419` and `:497`, the `git grep` count (4 lines, 2 files). `change-log.js` widening claim and `registry-tick.js` `already` shape are as stated.

#### Critical (falsified invariant, check 11) — fixed
- **"A Change Log row naming PR #n" is not unique.** Run over the real table:
  `node -e` filter over `^| 20` rows → `T238/770 id+PR rows: 2  marker rows: 1`; `T333/966 id+PR rows: 1  marker rows: 1`. Row `:257` (*Phase 18 opened with T238 … PR #770 …*) is not the tick row (`:258`). A crash between the row write and the Change Log write on such an item would answer `already` and lose the row.
  - **Fix:** the engine writes the lead `**<id> accepted + merged — PR #<n>**` (this repository's convention since T238) and recognises its row by that lead. Test case and mutation added (§ 8).

#### Important — fixed
- **Same-class mechanism (check 6):** `registry-tick.js:299` `locateSelector` already resolves `select-next.mjs` across source tree, `.agents/`, `.claude/` and bundled sibling. `develop-batch` bundles no selector, so the walk-up is load-bearing. The plan left the import form open. **Fix:** reuse it (export from `registry-tick.js`, whose CLI is behind `require.main === module`, `:1239`); no selector → `unreadable`, exit 1. Bundled-resolution test added.
- **Fallback template claim:** "With no `--detail`, this is today's fallback template" — today's fallback includes `, QA PASS S/100`. **Fix:** the arm passes `--detail "QA PASS S/100"`.

#### Optional — fixed
- Drifted anchors: Change Log heading `:124` → `:135`, header `:126` → `:137`; row count 171 → 172 (re-measured). Prose may sit between heading and table — stated.

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (fixed)

- **Important — doc sweep:** `develop-next/SKILL.md:96` ("Step 4's roadmap arm is not idempotent — a re-tick adds a second Change Log row") and the comment at `:146` become stale once the engine answers `already`. **Fix:** added to scope; the HALT on `unknown` / `uncommitted` is kept.
- **Important — criterion without a file:** § 9 Migration requires tasks 335/336 to name `roadmap-tick.js`, but no file was listed. **Fix:** added to Scope, Phase 2 and Files Summary.
- Effort 8h is consistent with 3 phases, ~12 criteria, medium risk.

## 4. Consistency & Completeness

**Status:** CONSISTENT (after fixes)

- **Removed-literal sweep (check 15):** `git grep -n "accepted-row\|Change Log row\|accepted + merged\|copy an existing" -- '*.test.*' 'evals/**' 'tests/**'` — no assertion pins the arm prose. Pinned and kept: arm headings at `evals/develop-next/protocol/skill-shape.test.mjs:339` and `evals/develop-batch/protocol/skill-shape.test.mjs:416`. The `03-tick-and-cleanup` replay fixture uses a versioned `| Version | Date | … |` table — matches the planned column-order control. Recorded in Phase 2.
- **Runner reach (check 18):** `shared/resources/tests/*.test.mjs` is in `test:suite`.
- **Temp dirs (check 28):** removal in `t.after` is stated.
- **Record location (check 22):** mutation results now name the QA report.
- **Important — Change Log section header (fixed in § 3):** table found as first header row after the heading.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Risk Medium is right. The `unreadable` HALT for a missing selector is visible and preserves `merged: true, ticked: false`. Rollback by revert is realistic.

- **Optional (not fixed):** a `roadmap-tick.js` bundled-presence test like `evals/develop-next/protocol/skill-shape.test.mjs:430` would catch a missing bundle; `bundle:check` already covers it.

---

## Summary of Recommendations

### Must Fix (Critical) — 1, fixed
1. Identify the engine's Change Log row by its own lead, not by `PR #n`.

### Should Fix (Important) — 5, fixed
1. Reuse `locateSelector`; no second resolver.
2. Fallback `--detail "QA PASS S/100"`.
3. Reword `develop-next/SKILL.md:96`, `:146`.
4. Tasks 335/336 in Files Summary.
5. Table located after optional prose.

### Consider (Optional) — 2
1. Anchors re-measured (fixed).
2. Bundled-presence test (left; `bundle:check` covers).

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 9/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** The one falsified claim and every Important gap are fixed in the document, with tests and mutations named for each.

---

## Review Metadata

- **Reviewer:** Claude (review-task, inside develop-task Step 2)
- **Review Date:** 2026-11-28
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.337.roadmap-tick-engine/task.337.roadmap-tick-engine.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md (via devLoadAlwaysFiles), docs/reference/anti-patterns.md (enumeration class)
- **Pre-pass:** run inline (no Explore subagents) — independence loss recorded; codebase checks done directly with grep/node.
