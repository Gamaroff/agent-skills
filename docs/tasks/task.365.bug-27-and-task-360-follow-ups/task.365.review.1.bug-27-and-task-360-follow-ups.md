# Task Review Report: Task 365 - Close the follow-ups from bug 27 and task 360

**Reviewed:** 2026-12-14
**reviewed_blob:** 78297a70b3611115875256b0ca3917ab3991bab1
**Review Depth:** Standard
**Task Status:** planned (promoted to ready-for-development by this review)
**Overall Assessment:** GOOD (after fixes)

> **Implementation Status**: ✅ All 1 critical and 3 optional recommendations implemented — 2026-12-14

---

## Executive Summary

The task is well written and most of it checks out against the tree: the six `$DOC_FILE` blocks, the two unbound ones, the double-`0` from `grep -c … || echo 0`, the `--prune-images` and `--unlock` wording and the card preflight. One claim did not hold: Phase 1 asks for a check in `scripts/remote-test/run.sh` that task 363 (PR #1061, merged the same day this task was filed) already put in `scripts/lib/sync-worktree.sh`. The review rescoped Phase 1 to a test.

**Critical Issues:** 1 🚨 (fixed)
**Important Issues:** 0 ⚠️
**Optional Improvements:** 3 💡 (fixed)

**User Clarifications:** 0 questions asked (pipeline run; ambiguities resolved from the code, see below)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

No question was put to the user: this review ran inside `develop-task` with `--defaults`, and every finding was settled by reading the code. One judgement call, recorded here so it can be overturned:

- **Phase 1 kept as a test-only phase, not dropped.** Dropping it would leave `run.sh`'s own behaviour (exit 1, no `rsync`, lock released) untested at the runner: `tests/test-colab-runner.test.js` holds only the shared function. A characterization test is proven by mutating the two checks it targets.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections present, no placeholders, frontmatter has `type`, `description`, `tags`, `github_issue: 1064`.
- Tracker linkage: issue #1064 exists (open); the body link `[#1064]` matches. Board priority self-healed (P2).
- Change Log present with four columns, current.
- Sign-off and change-log enforcement are not configured in `skills-config.yaml`; no finding.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve; summary, success criteria and breaking changes each report a `+N more` link (information, not a defect).

---

## 2. Technical Accuracy

**Status:** ONE CRITICAL FINDING (fixed)

### Critical

- **Phase 1 changes code that no longer needs changing.** Success criterion 1, Current Problem 1, Benefit 1, Key deliverable 1, the Phase 1 changes, the plan's "Exact changes" snippet and the first mutation check all describe adding a check to `run.sh` after `EXCLUDES=$(mktemp)`.
  - **Evidence:** `grep -n 'ls-files\|EXCLUDES' scripts/remote-test/run.sh` finds no `ls-files` and no `$EXCLUDES`. The sync moved to `scripts/lib/sync-worktree.sh` in `7f851bbce` (task 363, 2026-12-11). `sync_worktree_to_remote` there reads `unsent_path_patterns`' status (`:94-98`) and returns 1 with `✗ could not list the gitignored files, so nothing was sent`; `run.sh:319` ends on it with `|| exit 1`. `tests/test-colab-runner.test.js:1575` holds the shared function.
  - **Why it matters:** a developer following the plan would find no line to edit, or add a second check beside the real one.
  - **Fix applied:** Phase 1 is now a test through `run.sh` plus two mutations (one per existing check); overview, problem, benefit, scope, files summary, success criterion, risks, rollback and the plan were updated. A note says that a red test on the unmodified tree is a defect task 363 missed and must be reported, not patched here.

### Verified as written

- `grep -cE … file || echo 0` on a file with no match prints `0` twice (run: `[0\n0]`), as the task says.
- Six bash blocks read `$DOC_FILE`; the unbound two open at `SKILL.md:347` (`PRIOR_DOD=`) and `:2059` (the Step 7.3 `status-history.js` call). The Step 8 block at `:3495` binds and checks, as the plan says.
- `testing-remote.md:26`, `:45`, `:54` and `run.sh:201` hold the quoted wording. `CHANGELOG.md:182` (task 360's entry) is under `[Unreleased]`.
- No test pins the wording being removed: `git grep -n 'could never\|only then would\|can never finish' -- tests evals` finds only unrelated comments. The HALT's opening words stay, as the task says.
- Plan helper names exist: `makeRepo`, `makeStubs` (`tests/test-remote-runner.test.js`), `kindBlock`, `gapsCommentBlock`, `SHELLS` (`evals/shared/tests/finalise-bug-mode.test.mjs`).
- Pre-pass agents B and C were not dispatched; both passes were run inline above (independent review did not run).

### Optional (fixed)

- Line anchors drifted (`run.sh:207` → `:201`; `CHANGELOG.md:103` → `:182`). Corrected; the quoted text remained the anchor throughout. **Correction made at develop:** this review first also "corrected" `SKILL.md:347`, `:2059` and `:3495` to the content lines (`:349`, `:2060`, `:3496`). Those three numbers were the blocks' opening-fence lines, which is what the task meant and what the population test reports; they had not moved, and the review's edit was reverted.
- Success criterion 2 listed no case for an unreadable file, which the testing strategy and plan do. Added.
- `skills/qa-task/SKILL.md:226` has the same `grep -c … || echo 0` shape as `PRIOR_DOD`. Recorded as out of scope with the command that finds it.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE. Phases 2 and 3 name files, blocks, helper functions and the text to write; the plan gives the exact replacement block for `PRIOR_DOD` and the text table for the wording.

## 4. Consistency & Completeness

**Status:** CONSISTENT after the fix. Success criteria name tests, and the mutation record lands in the QA report (a committed location). The population test carries a non-vacuity assertion.

## 5. Risk & Rollback

**Status:** ADEQUATE. Phases are independent, so partial rollback is real. The Phase 1 risk was rewritten: a characterization test that is green on arrival is only evidence once its mutations turn it red.

---

## Summary of Recommendations

### Must Fix (Critical) - 1 (done)

1. Rescope Phase 1 to a test through `run.sh`, mutation-proven against the existing checks.

### Consider (Optional) - 3 (done)

1. Re-read the line anchors.
2. Add the unreadable-file case to success criterion 2.
3. Note the `qa-task` `grep -c … || echo 0` site as out of scope.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 9/10
- Technical Accuracy: 7/10 before the fix, 9/10 after
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 8/10

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** the one defect was a plan written against a tree that moved the same day; it is corrected and the rest was verified against the code.

---

## Review Metadata

- **Reviewer:** Claude (review-task, pipeline mode)
- **Review Date:** 2026-12-14
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.365.bug-27-and-task-360-follow-ups/task.365.bug-27-and-task-360-follow-ups.md
- **Architecture Docs Consulted:** none needed (shell and docs only)
