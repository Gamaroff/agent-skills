# Task Review Report: Task 362 - Close three edges of the variable-command spawn guard

**Reviewed:** 2026-12-15
**reviewed_blob:** 273e8950702203bcbe4ff674c6885a3f10724dd8
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 4 recommendations implemented — 2026-12-15

---

## Executive Summary

The task is small, well-scoped and mostly accurate: every code anchor resolves on `develop` at `ed587fd7a`, and the Node property and both calibration claims reproduce when run. One factual error in the problem statement (the direct-call scan does read a template that starts with `git `) and two plan gaps that follow from it were fixed in the document.

**Critical Issues:** 0 🚨
**Important Issues:** 3 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 questions asked (autonomous develop-task pipeline run; decisions recorded below)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Run inside `/develop-task` (dispatched by `/develop-next`, `--defaults`): no questions were asked. The one design choice the review had to make is recorded here as an assumption, not a confirmation.

- **Assumed — ownership of a `git` template.** A template literal that starts with `` `git `` stays the direct-call scan's, matching the existing rule that "a literal command belongs to the direct-call scan". The alternative (both scans judge it) double-counts one call and changes both non-vacuity floors.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Progress Tracking and References present; OKF `type: task`, `description`, `tags` present; no placeholders.
- Change Log present and current (rows added this review). Sign-off not enabled.
- Tracker: `github_issue: 1055` exists (OPEN); body link `[#1055]` matches.
- Card preflight: `No problems found. 3 card blocks resolve` (Breaking Changes: 2 omitted → "+N more").
- Doc links: `1 relative link(s) … resolve`.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

Anchors verified on `develop` (`grep -n`): `VARIABLE_SPAWN` 438, NOT-covered note 29, `stripComments` 484, `numericNames` 626, `hasLiteralBound` 651, `lastOptionValues` 669, `ignoresStdio` 695, `unboundedVariableSpawns` 702, calibration test 732, cases 933–934; `jira-sync-card-summary.test.mjs` 943 and 977; `jira-sync.js:428`.

Population command (check 7), re-run at `ed587fd7a` with bundled copies excluded: `jira-sync.js:428`, `jira-sync-card-summary.test.mjs:943`, `:977`, plus the guard's own calibration fixture `git-output-bounded.test.mjs:293` (NOT_SCANNED).

Invariants run (check 11), Node v26.14.0:

- `spawnSync(process.execPath, big, {encoding:"utf8"}, {maxBuffer:10})` → 5000 bytes, no error; same bound in the 3rd argument → `ENOBUFS`. Claim holds.
- Old text match `/\bstdio\s*:\s*["']ignore["']/` exempts: `{ stdio }` false, `{ "stdio": "ignore", ["stdio"]: "pipe" }` false (so both current cases read 1 under old and new — non-discriminating, as claimed); proposed `{ stdio, /* stdio: "ignore" */ cwd }` true and `{ stdio: "ignore", ["stdio"]: "pipe" }` true (both discriminate). Claim holds.
- `SHELL_CALL.test("execSync(`git log ${x}`, …)")` → **true**.

### Important

- **[I-1] The problem statement's example is wrong.** Motivation item 1 said the literal-git scan does not read a template and gave ``execSync(`git log ${x}`, …)`` as reporting 0 offenders. `SHELL_CALL` (line 238) matches a backtick followed by `git `, and the calibration case `shellBad` (line 293) holds it. The real blind spot is a template running any other command. **Fixed:** example changed to ``execSync(`ls ${dir}`, …)`` and the scope of the blind spot stated.
- **[I-2] Phase 1 left a `git` template to both scans.** Widening `VARIABLE_SPAWN` to any interpolated template would also match `` `git log ${x}` ``, already judged by the direct-call scan. **Fixed (assumed, see above):** Target Architecture and Phase 1 now say a `` `git `` template stays the direct-call scan's, with a calibration case.
- **[I-3] Phase 2 changes the direct-call scan too, unstated.** `hasLiteralBound` (shared by `unboundedGitCalls`, line 273) reads through `lastOptionValues`, so the one-options-argument rule applies to direct git calls. **Fixed:** Target Architecture says so; Phase 2 adds the second-argument bound case to the direct-call calibration.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE — three phases, each with files, calibration-first ordering, and a revert proof. Effort 4h is consistent with the rubric (8 criteria, ~14 plan items, Low risk).

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

- **[Important, check 30 — counted under I-3's batch as the third Important] `prettier --check` on the changed files** included `CHANGELOG.md`, which `.prettierignore` excludes (`*.md`): that part of the criterion could not fail. **Fixed:** scoped to the two changed `.mjs` files.

  (Counts: I-1, I-2/I-3 are one finding family on the matcher; the prettier scope is the third Important. I-2 and I-3 are recorded separately above for traceability.)

- Criteria name their records (check 22): the QA report for the population output and the mutation proofs.
- No new test file (check 18 n/a); no temp directories (28 n/a); no removed literal pinned elsewhere — the two replaced calibration literals occur only in the guard file (check 15).

### Optional

- **[O-1] Stale provenance note.** § 3 said the guard is not on `develop` until PR #1052 merges. **Fixed:** re-verified on `develop` at `ed587fd7a`.
- **[O-2] Nested template risk** (§ 10 Low) — the calibration's one nested case is the right hold; an interpolation containing a backtick should read as unbounded rather than end the match early. No change needed.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. The change widens what a guard refuses (no new exemption), so no differential oracle is required; Phase 2's live-tree scan is the mitigation for a newly flagged tracked call.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 3 (all applied)

1. Correct the template example and scope of the blind spot (I-1).
2. Decide `git`-template ownership and calibrate it; state that Phase 2 reaches the direct-call scan and calibrate that (I-2, I-3).
3. Scope `prettier --check` to the `.mjs` files.

### Consider (Optional) - 2

1. Provenance note refreshed (applied).
2. Nested template handled by the existing risk note.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 7/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT** — the factual error and its plan consequences are fixed in the document; nothing open blocks development.

---

## Review Metadata

- **Reviewer:** review-task (Claude), inside develop-task Step 2
- **Review Date:** 2026-12-15
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.362.variable-spawn-guard-edges/task.362.variable-spawn-guard-edges.md
- **Architecture Docs Consulted:** none beyond the guard's own header contract (test-only change)
- **Pre-pass:** Agents B and C not dispatched; both passes performed inline (independent pre-pass review did not run). Codebase status: not implemented (all four defects reproduce on `develop`).
