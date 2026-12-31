# Task Review Report: Task 394 - Pipelines can open the PR after the review loop

**Reviewed:** 2026-12-31
**reviewed_blob:** cb9c78935cfcb48e839e0097b91f062abf8adade
**Review Depth:** Standard
**Task Status:** Planned at review; Ready for Development after fixes
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 13 recommendations implemented — 2026-12-31

---

## Executive Summary

The goal and the design are sound. The plan had one step that would have failed on every run, one success criterion the current code cannot meet, and several pull-request reads it did not cover. All are now in the task and plan.

**Critical Issues:** 1 🚨
**Important Issues:** 9 ⚠️
**Optional Improvements:** 3 💡

**User Clarifications:** 1 question asked and answered
**Implementation Readiness:** 8/10 (after fixes)
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

**Q1: Under `late`, a bug run stops before finalise so a person can merge. What should `/develop-next`, which merges by itself, do?**

- **User Decision**: Finalise in the PR.
- **Impact**: only an attended `/develop-bug` run stops at the merge. `develop-next` keeps today's close, at one more CI run. `skills/develop-next/SKILL.md` is now in scope.

---

## 1. Template Structure Compliance

**Status:** PASS. All sections present. Card preflight: 3 blocks resolve. Links resolve in the task and the plan. 

#### Important

- No linked GitHub issue at review time. Fixed: the owner approved, and issue #1119 was created and linked.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

Architecture pre-pass: `aligned` on Libraries, Patterns, Contracts, Security (axes source: `architecture`). Codebase pre-pass: not implemented.

#### Critical

- **The readiness step would always answer `dirty-tree`.** The plan put it before `/create-pr`, but the Step 4 commit is made by `/create-pr` through `/commit-changes`, so the tree is dirty at that point. Fixed: Step 4 commits and checks for leaks first, then runs the script.

#### Important

- **A `late` HALT would keep the commits local.** Reproduced in a scratch repository with a bare remote: `push-held.sh --site halt`, lock `pr_url: ""`, one unpushed commit, printed `halt: kept local — no PR is recorded`, and `git ls-remote` showed no branch. `push-held.sh` was not in the Files Summary. Fixed.
- **The base would be guessed.** `gh pr view … || echo develop` appears in `qa-task`, `qa-story`, `qa-fix` and the QA loop document (`grep -c "gh pr view"`: 9, 10, 2, 2 lines). With no PR it picks `develop`. Fixed: `pr=none base=<branch>`.
- **Tracker moments would fire with no PR.** `in-review` is re-asserted before the first QA cycle and `ready-for-merge` fires at 5c. Fixed: both move to after the PR opens.
- **The `pause` push site was not held.** Under `pushRecordCommits: eager` it pushes, against "no push". Fixed.

---

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (fixed)

#### Important

- QA-loop PR reads beyond the CI reading (PR comments, PR-state poll, the resume contract's `PR comment posted` check) had no `late` behaviour. Without the last, Step 5–6 could never verify on resume. Fixed.
- The resume rule listed no reconstruction states. Fixed: six states.
- The extra review cycle after a base merge did not say how it counts against the gate budget, or what a failed readiness step after the loop does. Fixed.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

#### Important

- The bug closing record had no behaviour under `develop-next`, and "may stop" left the attended case open. Fixed per Q1.
- Several behaviour criteria named no test, and planned throwaway repositories named no removal. Fixed.

#### Optional

- "No push before the loop passes" conflicted with Step 1 pushing the empty branch. Clarified.
- ShellCheck (`npm run lint:shell`) added to Code Quality.
- The consumer-project measurement cannot happen before merge. Moved to Notes.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. Phased commits revert alone, and `openPr: early` is the immediate rollback.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 9/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** Medium. Phase 3 touches many PR reads; the grep in Phase 2 is a floor, not the whole population.

**Recommendation:** ✅ **READY TO IMPLEMENT**

---

## Next Steps

Run `/develop-task`. The roadmap ordered task 382 first; the owner chose to run 394 now.

---

## Review Metadata

- **Reviewer:** review-task (pipeline run)
- **Task File:** docs/tasks/task.394.open-the-pr-after-review/task.394.open-the-pr-after-review.md
- **Architecture Docs Consulted:** docs/architecture/concepts/tech-stack.md, coding-standards.md
