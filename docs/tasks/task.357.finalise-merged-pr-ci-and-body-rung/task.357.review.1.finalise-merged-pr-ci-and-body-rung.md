# Task Review Report: Task 357 - finalise on an already-merged PR: CI reading 2 and the resolver's body rung

**Reviewed:** 2026-12-08
**reviewed_blob:** 92747283c11d4b323143a5fe59d79a7cdecc6692
**Review Depth:** Standard
**Task Status:** Draft
**Overall Assessment:** NEEDS IMPROVEMENT (before fixes) → GOOD (after Step 8.5 fixes)

> **Implementation Status**: ✅ All 9 critical + important recommendations implemented — 2026-12-08

---

## Executive Summary

The task records two owner decisions but carried no implementable plan for either. Running the owner's
body-rung rule shows it confirms almost any merged PR on the base branch (Critical). It also never says
where the acceptance commit of a merged story or task goes. Both are fixed in the document. The fix for
the second came from an owner decision asked during this review.

**Critical Issues:** 2 🚨
**Important Issues:** 7 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 1 question asked and answered (plus the 2 owner decisions given before dispatch)
**Implementation Readiness:** 8/10 after fixes (4/10 before)
**Recommendation:** READY TO IMPLEMENT (after the Step 8.5 fixes)

---

## User Decisions & Clarifications

### Before review (owner, 2026-12-08, through develop-next)

**D1: CI reading 2 on a merged PR**
- **User Decision**: option (b): read the PR's merge-commit CI and record that the acceptance commit itself was not gated.
- **Impact**: 6c gains a merged-PR arm. The plan now states the read, the floor, the docs-only rule and the head check for it.

**D2: Body rung on a merged PR**
- **User Decision**: yes, confirm a cited PR when it is `MERGED` and its merge commit is an ancestor of `HEAD`.
- **Impact**: kept, with a stricter guard this review adds (C1). A stricter guard stays fail-closed, so it needs no new decision.

### Question Point 3: Completeness & Safety

**Q1: Where does a merged story's or task's acceptance commit go?** (C2)
- **User Decision**: extend task 272's post-merge docs-branch route to stories and tasks, exactly as bugs take it.
- **Impact**: new Phase 2 item. The control test `a task on the base branch is untouched by the route` inverts.

---

## 1. Template Structure Compliance

**Status:** ISSUES FOUND (fixed)

#### Important
- **No `## 8. Testing Strategy` detail and no Files Summary for tests.** Testing named one existing file
  as a pattern only. Fixed: every behaviour now names its test file.
- **Owner-decision text overreached (my own edit before review).** The recorded decisions named an
  endpoint (`/commit/{merge}/statuses`) and "records in the DoD". The owner chose neither, and the DoD
  carries CI reading 1, not reading 2 (finalise 6c's own design: reading 2 is recorded off-commit, on the
  PR comment and in the implementation report). Fixed: the decision lines say only what was chosen. The
  mechanics moved into the plan.

#### Optional
- No `estimated_effort_hours` drift check needed: 4h was set before the scope grew. Raised to 8h after
  fixes (three mechanisms, two forges).

Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve, no findings.
Sign-off: not enabled in `skills-config.yaml`, not checked. Change Log: present and current.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

### Critical

- **C1 — The owner's body-rung rule confirms the wrong PR (check 11, falsified invariant).**
  - **Location:** § 3 Target Architecture, body rung.
  - **Issue:** the rung reads the **first** `PR #N` in the document. On the base branch, "`MERGED` and
    its merge commit is an ancestor of `HEAD`" holds for nearly every merged PR in history. A task that
    cites another item's PR first (the obs #184 pattern: task.146 resolved #472, task.147 #207) would be
    confirmed against that PR. The head-branch match is what prevented this today.
  - **Evidence:** `git merge-base --is-ancestor 32cf21416 HEAD; echo $?` → `0` on this branch.
    `32cf21416` is PR #1044's merge commit, unrelated to task 357.
  - **Fix applied:** the merged arm also requires `PR_READ_HEAD_BRANCH` to be this item's own branch by
    create-branch's naming: `feature/<doc stem>` for a story or task, `bugfix/<doc stem>` for a bug. A
    merge commit the local clone lacks, or one `git rev-parse --verify` cannot resolve (Bitbucket's
    12-character hash), stays unresolved. The rule is stricter than the owner's, so it stays fail-closed.

- **C2 — Where the acceptance commit of a merged story or task goes is unspecified.**
  - **Location:** § 9 Success Criteria ("finalises with no hand route") against finalise 6a.
  - **Issue:** task 272's docs-branch route is bug-only (`A story or task never takes this route`). Once
    the resolver confirms a merged task's PR from `develop`, 6a would commit and push `status: accepted`
    and the registry tick straight to the base branch. Today the run HALTs earlier, on "no PR". From the
    merged feature branch, the commit lands on a branch nobody merges.
  - **Fix applied (owner decision Q1):** stories and tasks finalised on a base branch take the same
    docs-branch route bugs take. 6c's merged arm is then the feature-branch case only.

### Important

- **I1 — GitHub: `statusCheckRollup` on a merged PR reads the PR head, not the merge commit (check 10).**
  The poll's `rollup()` is `gh pr view --json statusCheckRollup`, the PR head's checks. Option (b) needs a
  commit-level read. The plan now names one:
  `gh api graphql` → `repository.object(oid:)` → `statusCheckRollup.contexts`. Its nodes have the same
  shape (CheckRun `status/conclusion/name`, StatusContext `state/context`), so the same jq program
  reduces it. `test.yml` runs on `push: [main, develop]`, so a merge commit on `develop` gets checks.
- **I2 — Check floor (check 27).** Reading 1's count is the PR's checks. A merge commit's push run
  starts a different set: path-filtered workflows (`docs-link-check.yml`) start fewer. The plan sets the
  floor to 0 for the merged read and keeps the stable-count rule.
- **I3 — Docs-only rule.** A merge commit's first-parent ancestors are the base's history, not the PR's.
  The plan switches the tree-equivalence engine off for the merged read (`ENGINE` empty).
- **I4 — Poll head semantics.** The poll compares the sampled head with an expected PR head. The merged
  mode samples a fixed commit, so its "head" is the resolved merge commit, and the reader's
  `CI_HEAD_READ` check compares against that, not against `CI_HEAD_2`.
- **I5 — Bitbucket key filter (check 21).** `--reduce-bitbucket --destination` keeps every non-`prs:`
  key (`ci-tree-equivalence.js:1659`), so a merge commit's branch-pipeline statuses are counted. A merge
  commit with no status reduces to `NONE`, which stays a HALT. The plan names the endpoint
  (`/commit/{merge}/statuses`) and requires stubs for both key shapes.
- **I6 — Removed-literal sweep (check 15).** Literals the plan changes, with hits:
  - `PR head … ≠ pushed acceptance head`: `evals/shared/tests/finalise-6c-head-read.test.mjs:153,186`,
    `evals/shared/tests/finalise-publish-boundary.test.mjs:156-190`. Kept: the open-PR arm is unchanged.
  - body-rung refusal `but its head branch is`: `shared/resources/tests/resolve-pr-number.test.mjs:195`.
    Kept for the open arm; the merged arm adds its own message.
  - `A story or task never takes this route` / `a task on the base branch is untouched by the route`:
    `shared/resources/tests/finalise-post-merge-bug-route.test.mjs:212`. **Inverts** under Q1. Listed
    in the plan.
- **I7 — Bug-mode PR read in scope but unplanned.** `shared/resources/finalise-dod-fix-evidence-prompt.md`
  Step 2 still runs `gh pr view <PR_NUMBER> --json state,reviewDecision,url` (line 42). § 4 named it
  in scope, but no phase did. Added to Phase 2.

### Optional

- Test reach (check 18): every named test sits under an existing `package.json` glob
  (`shared/resources/tests/*.test.mjs`, `evals/shared/tests/*.test.mjs`, `shared/resources/pr-read.test.sh`).
  A new file in those directories needs no runner edit.
- Fixture literals (check 26): use generic branch and PR names (`feature/task.9.fx`, PR #77).

Pre-pass: **performed inline, not by Phase 1.5's two Explore agents.** Independent review did not run
for the architecture and already-implemented axes. Architecture axes checked inline: bash 3.2/zsh
portability of the new shell, the `pr-read.sh` output contract, bundling of `shared/resources/`.
Already-implemented scan: no merged-PR arm exists in 6c or the body rung (`grep -n MERGED`).

---

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (fixed)

#### Critical
- (C1, C2 above.)

#### Important
- Phase 2 was one line ("Implement the decisions"). Fixed: it now has one item per mechanism, each with
  its file, its behaviour and its test.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

#### Important
- Success criteria named no tests (check 4: behaviour criteria). Fixed: each criterion names its test.
- "A merged PR on Bitbucket and on GitHub finalises with no hand route" was not reachable as worded: on
  a base branch the docs route still ends in a HALT asking for a docs PR, by design. Reworded per route.

---

## 5. Risk & Rollback Assessment

**Status:** GAPS FOUND (fixed)

#### Important
- The body-rung change widens what a guard accepts (Step 7 check 1). The plan now names a differential
  oracle: shapes the merged arm must still refuse (another item's merged PR, an open PR on another
  branch, an unresolvable merge commit, an unreadable state), compared with today's refusals.

---

## Summary of Recommendations

### Must Fix (Critical) - 2 issues
1. C1: the merged body-rung arm also requires the PR's head branch to be the item's own branch.
2. C2: extend the docs-branch route to stories and tasks on a base branch (owner decision Q1).

### Should Fix (Important) - 7 issues
1. I1–I5: specify the merged-commit CI read per forge: endpoint, floor 0, docs-only rule off, head semantics, NONE as a HALT.
2. I6: list the literal sweep, including the inverting control test.
3. I7: plan the bug-mode `gh pr view` replacement.
4. Correct the owner-decision text; name tests per criterion; state the differential oracle.

### Consider (Optional) - 2 items
1. Raise `estimated_effort_hours` to 8.
2. Generic fixture literals.

---

## Implementation Readiness Assessment

**Score:** 8/10

**Scoring Breakdown:**

- Template Compliance: 9/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** Medium. The Bitbucket arm can be held only by stubs:
no live Bitbucket run is available here.

**Recommendation:** ✅ **READY TO IMPLEMENT** (after the Step 8.5 fixes)

**Justification:** Both Critical findings are fixed in the document, one by a stricter guard that keeps
the owner's rule fail-closed, the other by the owner's answer to Q1.

---

## Next Steps

1. Implement Phase 2 in order: resolver, 6a route, 6c merged arm and poll, bug-mode PR read.
2. Run the named tests under `CI=true`, then `npm run ci:fast` on the LAN server.
3. Bundle (`npm run bundle`) and add a CHANGELOG entry.

---

## Review Metadata

- **Reviewer:** Claude (review-task, invoked by develop-task Step 2)
- **Review Date:** 2026-12-08
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.357.finalise-merged-pr-ci-and-body-rung/task.357.finalise-merged-pr-ci-and-body-rung.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md, tech-stack.md, source-tree.md (always-load); skills/finalise/SKILL.md Steps 0b, 6a–6c; shared/resources/pr-read.sh, resolve-pr-number.sh, finalise-ci-poll.sh, ci-tree-equivalence.js
- **Review Duration:** (not measured)
