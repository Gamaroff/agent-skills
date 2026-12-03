# Task Review Report: Task 336 - develop-batch ticks inside the item's own PR

**Reviewed:** 2026-12-02
**reviewed_blob:** d28fe7b48cb42e44c88b3320f663219d6585f94a
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 7 critical + important recommendations implemented — 2026-12-02

---

## Executive Summary

The task is well scoped, and every engine it relies on exists as task 335 left it. `route`'s `batch-unsupported` branch is at `shared/resources/tick-in-pr.js:82-88`, and its one pinned test row is `tick-in-pr.test.mjs:274`. The serial lane is at `skills/develop-batch/SKILL.md:436`. The review found one structural gap that the task did not mention. The batch item's branch is checked out in its worktree, so `develop-next`'s in-PR tick block cannot be transplanted as written: that block checks the branch out in the main tree, and its state file is single-item. The review also found a parity claim with no guard list, a resume change with no list of reconstruction states, and three pinning tests the task did not name. All of these were fixed in the document.

**Critical Issues:** 0 🚨
**Important Issues:** 7 ⚠️
**Optional Improvements:** 3 💡

**User Clarifications:** 0 questions asked (autonomous pipeline run, develop-task Step 2). Each was resolved with the recommended answer and recorded below.
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Autonomous run (`/develop-next` → `/develop-task --defaults`). No questions were asked, and the review made these decisions itself:

- **Cite or restate?** Batch carries its own fenced blocks with batch paths. Its prose cites `develop-next` for what each answer means. *Impact:* the block test the task demands needs an executable block in `skills/develop-batch/SKILL.md` (obs #258).
- **The base half of the Step 0 reconcile**: prefer the `roadmap-tick.js --check` engine to restating `row_state`, which is an inline shell function and not an engine. *Impact:* this matches the task's own rule, "calls the same engine and does not restate it".

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections are present, plus Progress Tracking and References. There are no placeholders.
- The OKF frontmatter is complete: `type: task`, `description` and `tags`.
- Tracker: `github_issue: 971` is OPEN, and the body link `[#971]` matches.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve; Breaking Changes has "+N more".
- Change Log: present, and current after this review.
- Sign-off: not enabled. Not checked.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

Pre-pass agents B and C were not dispatched. Architecture alignment and the codebase scan were done inline, so the independence of those two passes is lost. The cited symbols exist: `decideRoute`'s `batch-unsupported` branch, the `SKILLS` list, `tick-in-pr-blocks.test.mjs`, and `develop-next` Step 3's in-PR blocks.

#### Important

1. **The worktree and state-file shape is unaddressed (check 23, parity).** `develop-next`'s tick block runs `git checkout "$BRANCH"` in the main tree. A batch item's branch is checked out in `<worktreeRoot>/batch-<slug>`, and git refuses to check out a branch that is checked out in another worktree. The state is `develop-batch.state.json` `.items[]`, not a flat file. → Design constraints 2 and 3 were added.
2. **The parity claim has no guard list (check 23).** "As `develop-next` Step 3 says" had no enumeration. → Design constraint 5 lists each guard, read off develop-next's three Step 3 blocks, with a disposition: kept, different (the checkout) or dropped (the registry arm, which is out of scope).
3. **Cite or restate (obs #258).** The Key Patterns say "cited rather than restated", but Phase 1 asks for a test that extracts and runs batch's own blocks. → Design constraint 1 resolves this: batch keeps its own blocks, and its prose cites develop-next.
4. **`row_state` is not an engine.** The task says Step 0 "calls the same engine". → Design constraint 4 prefers `roadmap-tick.js --check`.

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (fixed)

#### Important

5. **Removed-literal and pinning-test sweep (checks 15 and 25).** The command was `git grep -n -e batch-unsupported -e "not reconciled here" -e "not supported in a batch" -- '*.test.*' 'evals/**' 'tests/**'`, and it gave one hit: `tick-in-pr.test.mjs:274`. Searching by file name found three more tests that react to new develop-batch blocks: `roadmap-tick-call-sites.test.mjs` (every tick block passes the log-file and change-log arrays; the floors are minima), `push-policy.test.mjs` (every push asks the policy), and `tick-in-pr-blocks.test.mjs` (hard-coded to develop-next). The `tick-in-pr` site row in `push-policy.sh:67` and `configuration.md:171,324` were not listed either. → All of them are now in § 7.
6. **Reconstruction states (check 19).** The resume rule changes, and § 8 named 3 states. → Design constraint 6 lists states (a)–(g), and § 8 tests each one.

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

#### Important

7. **Criteria held by named tests.** "N PRs and no `docs/*-tick-*` branch" named no test. "The tick adds no CI wait" relied on a live batch run that QA does not perform. → Both now name the worktree-shape block test and what it asserts. The CI criterion is restated as an ordering: the tick comes before verify, so CI reads the tick commit.

#### Optional

- The consumer test "`/develop-batch --dry-run` with `tickVia: in-task-pr`" cannot exercise the tick: dry-run stops at selection. It is kept as a smoke check only.
- Line anchors have drifted a little since `c9faafd5c`. Step 3.5 is now about `:601-700`, not `:640-680`. The claims hold.
- A copied test helper must keep `t.after` temp-dir removal (`scripts/test-tmpdir.mjs` ratchet, check 28). This is noted in § 7.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

The high risk is a re-tick on resume. It is mitigated by `probe` and the reconstruction-state tests. Rollback reverts the PR, which restores `batch-unsupported`. The partial rollback, which keeps the Step 0 reconcile, is sound.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

### Should Fix (Important) - 7 issues — all applied

1. The worktree cwd and main-tree state file: constraints 2 and 3.
2. The parity guard list: constraint 5.
3. Batch keeps its own blocks: constraint 1.
4. The base reconcile goes through an engine: constraint 4.
5. The pinning tests and doc sites: § 7.
6. Reconstruction states (a)–(g): constraint 6 and § 8.
7. Criteria held by named tests: § 9.

### Consider (Optional) - 3 items

1. Treat the dry-run consumer test as a smoke check only.
2. Refresh the line anchors when the SKILL.md is edited.
3. Keep temp-dir removal in any copied test helper.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 7/10 (before the fixes)
- Consistency: 8/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** Medium-High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** There are no critical issues. The seven important gaps were each resolvable without input from the owner, and all of them are now fixed in the task document.

---

## Review Metadata

- **Reviewer:** Claude (review-task, develop-task Step 2, autonomous)
- **Review Date:** 2026-12-02
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.develop-batch-ticks-inside-the-item-pr.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md, tech-stack.md, source-tree.md (always-load); skills/develop-next/SKILL.md Steps 0.1, 3 and 4; skills/develop-batch/SKILL.md
- **Pre-pass:** Agents B and C not dispatched. Both passes were done inline, so their independence was lost.
