# Task Review Report: Task 335 - develop-next ticks inside the item's own PR

**Reviewed:** 2026-11-30
**reviewed_blob:** dc51051cfcd7f85e47b2f39960ba5fa4ba67094f
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 6 Important recommendations implemented — 2026-11-30

---

## Executive Summary

A well-evidenced task whose design holds up: every engine anchor it cites was re-read, the cross-wording invariant was run, and nothing it plans exists yet. The findings were about where decisions live and which criteria can be graded before merge: the merge-refusal classification sat in prose no test can run, the consumer dry-run could not show what it was asked to show, and one performance criterion needed a real post-merge run.

**Critical Issues:** 0 🚨
**Important Issues:** 6 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 questions asked (run inside `/develop-task` Step 2; decisions taken autonomously and recorded below)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Run autonomously by `/develop-task` Step 2. No question needed the owner: the one open technical decision (the Bitbucket merge-refusal read) was one the task explicitly handed to review ("name the field in review before building on it").

**D1: Bitbucket merge-refusal read.** Bitbucket Cloud exposes no field equivalent to GitHub's `mergeStateStatus` that this repository already reads. Decision: on Bitbucket, `refusal` reads no forge field; it fetches the base and runs the engine's own `needs-rebase` (`stale` → `retick`, `fresh` → `halt`). This fails safe: a refusal that is not about the tick file HALTs instead of dropping a commit.

**D2: push-policy rule for `tick-in-pr`.** `reader`, the rule `tick` and `step8` use: it always answers `push`, which the head-SHA check needs.

---

## Pre-pass Summaries

- **PREPASS_B** (architecture alignment, axes from `prepass-axes.js`, `source: architecture`): `drift`. Axes checked: What this repo produces, Cross-skill resources, File naming, Platform branching, Validation before commit, Do not. The medium finding (a shared engine importing a skill script) became I6. The low findings: ShellCheck on `push-policy.sh` is already enforced by `.github/workflows/shellcheck.yml` (no change); platform resolution folded into I1; `shared/resources/tests/*.test.mjs` is this repository's established location for shared-engine tests (no change); Bitbucket read is I1/D1.
- **PREPASS_C** (codebase scan): `not-implemented`. `tick-in-pr.js`, `--wording`, `tickCommit` and the `tick-in-pr` push site are all absent; `TICK_MARKER_RE`, `leadFor` and `mergedPrNote` still read only the `merged` wording. No population diff (the task enumerates no engine call sites).

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Change Log, Progress Tracking and References present. OKF frontmatter complete (`type`, `description`, `tags`).
- `github_issue: 970` exists (OPEN); body link matches.
- Card preflight: 3 blocks resolve (`sync-jira-task.js --check-card`, exit 0).
- `doc-links.js`: 1 relative link resolves.
- Sign-off: not enabled. Change Log: present and current.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND (no hallucinations)

Anchors re-read: `roadmap-tick.js:88`, `:124`, `:394`; `registry-tick.js:1093-1094`; `select-next.mjs:500`, `:1643`; `select-next.test.mjs:1905-1925`; template `:13`, `:27`; `tick-pr.test.mjs:832`; `skill-shape.test.mjs:619`; `configuration.md:171`, `:320`; `develop-batch/SKILL.md:51`, `:647`; `push-policy.sh --list`. All hold.

**Invariant run (check 11):** `parseDepCell` reads neither wording as a dependency —
`command node -e 'import("./skills/develop-next/scripts/select-next.mjs").then(m=>{console.log(JSON.stringify(m.parseDepCell("task.66 · PR #289 accepted","task")))})'` → `[{"kind":"task","n":66}]`, identical to the `merged` form. Holds.

#### Important

- **I4 — Current Architecture described Step 4 as it was before task.337.** It said the roadmap arm "copies the format of an existing ✅ row"; since task.337 it is one `roadmap-tick.js` call. The plan's Overview said the same ("the roadmap arm's prose"), contradicting the task's own Rule of Three section. **Fixed** in both.
- **I6 — How the shared engine finds `select-next.mjs` was unnamed** (PREPASS_B, medium). The plan said "the import path of the bundled copy". The established mechanism is `locateSelector` from `registry-tick.js`, used by `roadmap-tick.js` (`:67`, `:510-512`). **Fixed**: the plan names it, and a selector that cannot be located is `unknown`, never `none`.

#### Optional

- **O1 — Drifted SKILL.md anchors** (task.337 shifted lines): Step 3 `:294-625` → `:295-626`; Step 4 `:626-795` → `:627-828`; roadmap arm `:708-720` → `:709-752`; registry arm `:722-783` → `:754-815`; bug arm `:785-791` → `:817-827`; non-ff retry `:719` → `:751`; `registry-tick.js:519` → `:520`. **Fixed.**

---

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND → fixed

- **I1 — The merge-refusal classification lived in prose** (obs #258). Target Architecture step 7 mapped `DIRTY`/`BEHIND`/`BLOCKED` in a diagram, and § 8 promised tests that `BLOCKED` never drops — but no test can execute a diagram, and the Bitbucket arm was "UNVERIFIED". **Fixed**: a fifth subcommand, `tick-in-pr.js refusal` → `retick | wait | halt`, with unit tests (stubbed `gh` on `PATH`, as `tick-pr.test.mjs:79` does), the Bitbucket rule from D1, and two new mutations. A failed read is `halt`, never `retick`.
- **I5 — The tests that enumerate push-policy sites were unnamed** (check 25). `push-policy.test.mjs:548` hard-codes the reader/end site ids, and `:522` (T319-CR-113) scans every authored block for `push-policy.sh --site` calls and requires the `= defer` form. **Fixed**: Phase 2 names both and the rule (`reader`, D2).

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND → fixed

- **I2 — The consumer test could not show what it asked for** (check 10). `/develop-next --dry-run` stops at Step 1 (`SKILL.md:17`, `:254`), before Step 3 decides the route. **Fixed**: the consumer check is now one `tick-in-pr.js route` run on this repository, recorded in the QA report.
- **I3 — A performance criterion could only be met after merge** (check 4). "develop-next's gate is satisfied by the docs-only rule… (shown in the consumer run's report line)" needs a real `in-task-pr` merge on a real base. **Fixed**: the criterion now grades the precondition this task controls (the tick commit touches only the tick file, held by the `drop` and `needs-rebase` tests); the real CI saving moved to Notes as observed after merge.

Test reach (check 18): `shared/resources/tests/*.test.mjs` is globbed by `package.json`. Temp dirs (check 28): removal named (`t.after`). Removed literals (check 15): none removed; the `merged` wording stays the default.

#### Optional

- **O2 — Effort.** 16h is consistent with 5 phases at medium risk; no change.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Double-tick on resume is the named high risk, with `probe`, three resume tests and a cross-wording matrix. The Bitbucket refusal now fails safe (D1). Rollback falls through to `pr`, which is untouched.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

### Should Fix (Important) - 6 issues (all fixed)

1. I1 — `refusal` subcommand; classification in the engine; Bitbucket via `needs-rebase`
2. I2 — consumer check via `tick-in-pr.js route`, not `--dry-run`
3. I3 — performance criterion rescoped to the precondition; real saving to Notes
4. I4 — Step 4 description and plan Overview brought up to task.337
5. I5 — push-policy enumerating tests named; rule `reader`
6. I6 — `locateSelector` named for the parser import

### Consider (Optional) - 2 items

1. O1 — anchors re-measured (fixed)
2. O2 — effort unchanged

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues; every Important finding was fixed in the task and plan during this review, and the design's central invariant was run rather than read.

---

## Next Steps

Task is ready for implementation. Follow the plan phase by phase, tests first, and mutation-prove each fix.

---

## Review Metadata

- **Reviewer:** Claude (review-task, invoked by develop-task Step 2)
- **Review Date:** 2026-11-30
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.335.develop-next-ticks-inside-the-item-pr/task.335.develop-next-ticks-inside-the-item-pr.md
- **Architecture Docs Consulted:** via PREPASS_B (docs/architecture/concepts/)
- **Review Duration:** (not measured)
