---
id: task.357
title: "finalise on an already-merged PR: CI reading 2 and the resolver's body rung"
type: task
description: "Decide and implement what /finalise Step 6c's second CI reading means when the PR is already merged, and whether resolve-pr-number.sh's body rung may confirm a merged PR, on both forges; both fail closed today."
tags: [finalise, bitbucket, merged-pr, ci, resolve-pr-number]
category: infrastructure
status: accepted
priority: Low
created: 2026-12-07
updated: 2026-12-08
completed_date: 2026-12-08
pr_number: 1045
assignee:
estimated_effort_hours: 8
---

# Technical Task: finalise on an already-merged PR — CI reading 2 and the resolver's body rung

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.357.review.1.finalise-merged-pr-ci-and-body-rung.md` implemented 2026-12-08

---

## 1. Overview

Task 351 Phase 4 gave `/finalise` a route through a merged pull request on either forge: Step 0b reads its
state through `pr-read.sh`, Step 6c reads its head the same way, and `finalise-diff.sh` reads a merged
PR's change from its merge commit. Two questions it deferred need an owner decision before they can be
built, because each changes what acceptance means rather than how a fact is read.

**Scope**: `skills/finalise/SKILL.md` Steps 6a and 6c, `shared/resources/finalise-ci-poll.sh`,
`shared/resources/resolve-pr-number.sh`'s body rung and the bug-mode fix-evidence prompt, with tests,
docs and bundled copies.

**Origin**: task 351, review 1 (Q1), deferred during that task's Step 3. Consumer evidence: a merged
Bitbucket PR finalised by hand on 2026-12-03 (task 351 § Phase 4).

---

## 2. Motivation

### Current Problems

1. **CI reading 2 on a merged PR.** 6c pushes the acceptance commit to the PR's branch and reads CI on
   that head. A merged PR's branch no longer feeds the PR: the push lands on a branch nobody merges, the
   PR head stays the merged commit, and 6c HALTs on `PR head ≠ pushed acceptance head`. The consumer
   read CI by hand from `/pullrequests/{id}/statuses`, by key (`prs:**:develop`).
2. **The body rung on a merged PR.** `resolve-pr-number.sh` trusts a `PR #N` in the document only when
   PR N's head branch is the current branch. After the merge the operator is on the base branch, so the
   PR the document cites is refused, and the run reports no PR.

Both fail closed: nothing is accepted wrongly. They cost a hand route on every merged-PR finalise.

### Benefits

- A merged PR finalises without a hand route, on both forges.

---

## 3. Technical Background

### Current Architecture

- 6c: `pr_read --pr` (task 351), compared by 12-character prefix with `CI_HEAD_2`; HALT on mismatch.
- Resolver body rung: `pr_read --pr N`, accepted when `PR_READ_HEAD_BRANCH` is the current branch.
- `pr-read.sh` returns `PR_READ_STATE` and `PR_READ_MERGE_COMMIT` (task 351).

### Target Architecture

**Owner decisions (2026-12-08):**

- **CI reading 2 → option (b)**: read the PR's merge-commit CI and record that the acceptance commit
  itself was not gated.
- **Body rung → yes**: confirm a cited PR when `PR_READ_STATE` is `MERGED` and its merge commit is an
  ancestor of `HEAD`.
- **Where a merged story's or task's acceptance commit goes** (asked at review 1, Q1): stories and tasks
  finalised on a base branch take task 272's post-merge docs-branch route, exactly as bugs do.

**The design that implements them** (review 1, applied fixes):

1. **Body rung, merged arm.** A cited `PR #N` that fails today's head-branch match is confirmed when
   all of these hold:
   - `PR_READ_STATE` is `MERGED`;
   - `PR_READ_MERGE_COMMIT` resolves locally (`git rev-parse --verify "<hash>^{commit}"`; Bitbucket may
     give 12 characters) and is an ancestor of `HEAD` (`git merge-base --is-ancestor`);
   - **`PR_READ_HEAD_BRANCH` is this item's own branch** by create-branch's naming:
     `feature/<doc stem>` for a story or task, `bugfix/<doc stem>` for a bug. `<doc stem>` is the
     document's file name without `.md`.

   The third condition is stricter than the owner's rule, and that is what keeps the rung fail-closed.
   On the base branch nearly every merged PR is an ancestor of `HEAD`
   (`git merge-base --is-ancestor 32cf21416 HEAD` → 0, PR #1044's merge commit, unrelated to this
   task), and the rung reads the **first** `PR #N` in the document, which is often another item's PR
   (obs #184). A merge commit the clone lacks, an unresolvable hash, or an empty state, merge commit
   or head branch leaves the rung unresolved, with a `miss` line naming which.
2. **6a, post-merge docs route for every kind.** The task 272 block in 6a switches to
   `docs/${STEM}-dod` when the checkout is `develop`, `main` or `master`, whatever `DOC_KIND` is. The
   `if [ "$DOC_KIND" = "bug" ]` guard around it goes. A re-run on the docs branch resolves the docs PR
   through the branch rung and runs 6b–6c on that open PR, as a bug's re-run does today.
3. **6c, merged arm (option b).** Taken only when the PR read reads `MERGED`. In practice that is a
   story or task finalised on its merged feature branch, since a base-branch checkout took the docs
   route in 6a.
   - The head check compares nothing with `CI_HEAD_2`. The PR head no longer follows the branch. It
     resolves `PR_READ_MERGE_COMMIT` to a full SHA (`MERGE_SHA`) and HALTs when it cannot.
   - The poll reads that commit's CI, not the PR's: `finalise-ci-poll.sh … --commit <MERGE_SHA>`.
     - **GitHub**: `gh api graphql`, `repository.object(oid:) { ... on Commit { statusCheckRollup {
       contexts { nodes { CheckRun name/status/conclusion, StatusContext context/state } } } } }`. The
       nodes are reduced by the same jq program as `rollup()` (a test holds the two equal).
       `gh pr view --json statusCheckRollup` is the PR head's checks, so it cannot be used here.
     - **Bitbucket**: `/repositories/{ws}/{repo}/commit/<MERGE_SHA>/statuses`, reduced by
       `ci-tree-equivalence.js --reduce-bitbucket --destination <PR_READ_BASE>`. The reducer keeps
       every non-`prs:` key, so a branch pipeline's statuses on the merge commit count.
     - The **check floor is 0**: a push run on the base starts a different set of checks from the PR's
       (path-filtered workflows start fewer). The stable-count rule still applies.
     - The **docs-only rule is off** (no engine is passed): the merge commit's first-parent ancestors
       are the base's history, not the PR's.
     - The sampled "head" is `MERGE_SHA`. The later-turn reader compares `CI_HEAD_READ` with the
       commit recorded in `.claude/state/finalise-ci-head-2.txt`, which this arm writes as `MERGE_SHA`.
   - `NONE` (no CI on the merge commit) and every other non-`SUCCESS` stay a HALT
     (`ci-not-green-on-acceptance-head`), as today.
   - Recorded as `CI reading 2: {state} @ {MERGE_SHA} (merge commit of PR #N; the acceptance commit
     {CI_HEAD_2} itself was not gated)`, in the implementation report and the PR canonical comment,
     where reading 2 is recorded today. The DoD carries reading 1, as before.
4. **Bug mode's PR read.** `finalise-dod-fix-evidence-prompt.md` Step 2 stops running
   `gh pr view`. It takes `<PR_STATE>` and `<PR_REVIEW_DECISION>` from the caller, as
   `finalise-dod-ac-prompt.md` does since task 351. finalise's Step 3b bug dispatch passes Step 0b's
   `PR_STATE` / `REVIEW_DECISION`.

The options recorded at deferral:

- **CI reading 2**: (a) read CI on the base branch's commit that carries the acceptance (the commit the
  acceptance push lands on the base, when the base accepts it); (b) read the PR's merge-commit statuses
  (`/statuses` on Bitbucket, the merge commit's check runs on GitHub) and record that the acceptance
  commit itself was not gated; (c) keep the HALT and document the hand route.
- **Body rung**: confirm a cited PR when `PR_READ_STATE` is `MERGED` and its merge commit is an ancestor
  of `HEAD`, instead of the head-branch match.

### Important Clarifications

- Neither change may turn a fail-closed answer into a silent pass: an unreadable merged state stays
  unresolved.
- The open-PR arms are unchanged: the body rung's head-branch match, 6c's `PR head ≠ pushed acceptance
  head` check and the PR-rollup poll all behave as today when the PR is not `MERGED`.
- Same-class mechanisms (check 6): the merged arm **extends** the body rung (no new rung); the 6a change
  **extends** task 272's route (no second route); the merged poll is a mode of `finalise-ci-poll.sh`
  (no second poll script).

---

## 4. Scope

### In Scope

- The owner's decision on each question, then its implementation, on both forges.
- 6a's post-merge docs route, extended to stories and tasks (review 1, Q1).
- Bug mode's PR read: `shared/resources/finalise-dod-fix-evidence-prompt.md` Step 2 still runs `gh pr view`
  for state and review decision. Give it the caller-passed inputs the AC prompt took in task 351.

### Out of Scope

- Anything task 351 shipped.
- Opening the docs PR for the docs route (it stays an operator step, as for bugs).
- A live Bitbucket run: the Bitbucket arm is held by stubbed `curl` only.

---

## 5. Breaking Changes

One behaviour change: a story or task finalised on `develop`, `main` or `master` now takes the docs-branch
route and HALTs with `post-merge-docs-pr` instead of committing to the base branch. Committing
`status: accepted` straight to a base branch was never a supported route. The control test that pinned it
(`a task on the base branch is untouched by the route`) inverts. Every other change is a new answer where
there is a HALT or a refusal today.

---

## 6. Implementation Plan

### Phase 1: decisions

- [x] Owner picks the CI reading 2 option (a, b or c above) — (b), 2026-12-08
- [x] Owner decides whether the merged-PR body-rung confirmation is wanted — yes, 2026-12-08

### Phase 2: implementation

- [x] **2a — Resolver merged arm** (`shared/resources/resolve-pr-number.sh`): the body rung's merged
  arm, per § 3 design 1. Tests in `shared/resources/tests/resolve-pr-number.test.mjs` (stub `gh` and
  stub `curl`, a real temporary git repo for the ancestry check).
- [x] **2b — 6a docs route for every kind** (`skills/finalise/SKILL.md` 6a, the block's `DOC_KIND`
  guard and the prose under it; `finalise-preconditions.js` if its post-merge line names bugs only).
  Tests in `shared/resources/tests/finalise-post-merge-bug-route.test.mjs`: the task control test
  inverts, and a story case is added.
- [x] **2c — 6c merged arm** (`skills/finalise/SKILL.md` 6c) and the poll's merged-commit mode
  (`shared/resources/finalise-ci-poll.sh --commit <sha>`), per § 3 design 3. Tests in
  `evals/shared/tests/finalise-6c-head-read.test.mjs` (the 6c block) and
  `shared/resources/tests/finalise-ci-poll.test.mjs` (the poll, both forges; the plan's
  `evals/shared/tests/` path was wrong — the file lives under `shared/resources/tests/`).
- [x] **2d — Bug-mode PR read** (`shared/resources/finalise-dod-fix-evidence-prompt.md` Step 2 and
  finalise's Step 3b bug dispatch), per § 3 design 4. Test: a prompt test asserting the prompt runs no
  `gh pr view` and names `<PR_STATE>` / `<PR_REVIEW_DECISION>`, beside the AC prompt's own test.
  The dispatch passes Step 3a's `$PR_STATE` / `$PR_REVIEW_DECISION` (the read the AC agent uses),
  not Step 0b's: Step 3a's read runs in bug mode too.
- [x] **2e — Docs, CHANGELOG, `npm run bundle`.** Run every test above under `CI=true`.

---

## 7. Files Summary

1. `shared/resources/resolve-pr-number.sh` and `shared/resources/tests/resolve-pr-number.test.mjs`
2. `skills/finalise/SKILL.md` (Steps 3b bug dispatch, 6a, 6c)
3. `shared/resources/finalise-ci-poll.sh` and `shared/resources/tests/finalise-ci-poll.test.mjs`
4. `evals/shared/tests/finalise-6c-head-read.test.mjs`
5. `shared/resources/tests/finalise-post-merge-bug-route.test.mjs`
6. `shared/resources/finalise-dod-fix-evidence-prompt.md` and its test,
   `shared/resources/tests/finalise-dod-pr-state-inputs.test.mjs` (new; covers both DoD prompts)
7. `shared/resources/finalise-preconditions.js` and `evals/shared/tests/finalise-preconditions.test.mjs`
   (the post-merge route line for a merged story or task)
8. `CHANGELOG.md` (`[Unreleased]`)
9. Bundled copies under `skills/*/references/` (`npm run bundle`): `finalise-ci-poll.sh` (finalise,
   develop-next, develop-batch), `resolve-pr-number.sh`, `finalise-preconditions.js`,
   `finalise-dod-fix-evidence-prompt.md` (finalise)

### Implementation Notes (develop, 2026-12-08)

- **Shape kept where guards pin it.** The 6c head writer stays the exact line
  `printf '%s\n' "$CI_HEAD_2" > .claude/state/finalise-ci-head-2.txt` (`finalise-publish-boundary`
  pins it). On a merged PR an `if` just after it overwrites the file with the merge commit and writes
  `.claude/state/finalise-ci-merged.txt` (`<PR> <acceptance head>`). The reader's "not recorded"
  guard stays on the two lines after `CI_HEAD_2=${CI_HEAD_2:-…}`, and the merged record is read below
  it. The open-PR `echo "CI reading 2:` line stays first (`ci-tree-equivalence` reads the first).
- **The merged poll's jq reduction is rollup()'s**, held equal by a test that strips the
  merged prefix (`(… .contexts.nodes // []) as $nodes | {statusCheckRollup: $nodes} |`).
- **Mutation proofs (10):** resolver head-branch condition, ancestry condition; 6a kind guard;
  preconditions kind condition; poll Bitbucket target, GitHub merged rollup, floor-0 forcing; 6c merged
  arm, 6c reader merged record; fix-evidence prompt `gh pr view`. Each turned its tests red and was
  restored from a `cp` snapshot.
- **Not covered by a test:** the PR canonical comment's `HEAD_DESC` override on a merged PR (the
  reader prints the same wording, which is tested).
- **Fast gate:** `npm run test:remote` (ci:fast, LAN server) — 9,685 tests, 9,682 pass, 0 fail (3 did not run), after
  two red runs: Prettier on six test files, then five shape guards (publish-boundary ×3,
  ci-tree-equivalence reader, unbound-default-reads) that the first layout broke.
- **QA cycle 1 fix (T357-QA-1, T357-QA-2).** `pr-read.sh` gains `pr_read_merge_commit_ok` (7–40
  lowercase hex). The resolver's merged arm and 6c call it before `git rev-parse`, which would
  otherwise resolve `HEAD`, `@` or a branch name given as the merge commit. Refused cases added to
  `resolve-pr-number.test.mjs` (6 shapes × 2 shells) and `finalise-6c-head-read.test.mjs` (3). The
  predicate is probed with `security-probe.mjs` (`shell-fn:`,
  `tests/fixtures/shell-fn/pr-read-merge-commit.cases.json`): 30 executed, verdict `engages`,
  calibrated `absent` on a predicate that accepts everything. `finalise-diff.sh` (task 351) has the
  same unchecked `rev-parse`, but its second-parent check guards it; it is left to a follow-up.
- **QA cycle 2 fix (T357-QA-3, T357-QA-4).** Step 7's merged branch now binds `CI_HEAD_2` from
  6c's head file in its own block and HALTs when that file is missing or names the acceptance
  commit, so the record cannot label the acceptance hash as the merge commit. `finalise-ci-poll.sh
  --commit` checks the whole value (7–40 lowercase hex), not each line. Tests: Step 7 cut executed
  (1 pass case, 2 HALT cases) and six refused `--commit` shapes; both mutation-proven.

---

## 8. Testing Strategy

Executed-prose tests with stub forges, as task 351's `evals/shared/tests/finalise-6c-head-read.test.mjs`:
the test extracts the real block from `skills/finalise/SKILL.md` and runs it against a stub `gh` or stub
`curl` and a temporary git repository. Every new test file sits under an existing `package.json` glob
(`shared/resources/tests/*.test.mjs`, `evals/shared/tests/*.test.mjs`), so no runner edit is needed.

**Differential oracle for the widened body rung.** The merged arm admits a new shape, so the tests also
pin the shapes it must still refuse, which are refused today:
- a merged PR whose head branch is another item's branch (the obs #184 case);
- a merged PR whose merge commit is not in the clone, or does not resolve;
- a PR whose state is empty or `CLOSED` / `DECLINED`;
- an open PR on another branch.

**Removed or changed literals (check 15)**, searched with `git grep` over the test tree:
- `pushed acceptance head`: `evals/shared/tests/finalise-6c-head-read.test.mjs:153,186` and
  `evals/shared/tests/finalise-publish-boundary.test.mjs:156-190`. Kept: the open arm is unchanged.
- `but its head branch is`: `shared/resources/tests/resolve-pr-number.test.mjs:195`. Kept.
- `a task on the base branch is untouched by the route`:
  `shared/resources/tests/finalise-post-merge-bug-route.test.mjs:212`. Inverts (§ 5).
- `A story or task never takes this route` (finalise 6a prose): no test pins it.

Mutation-prove each new branch: remove the head-branch condition, the ancestry condition, the docs
route's kind change and the poll's merged mode one at a time, and confirm a test goes red each time.

---

## 9. Success Criteria

### Functional

- [x] The body rung confirms a cited merged PR whose merge commit is an ancestor of `HEAD` and whose
  head branch is the item's own (`resolve-pr-number.test.mjs`)
- [x] The body rung still refuses another item's merged PR, an unresolvable merge commit and an
  unreadable state (`resolve-pr-number.test.mjs`)
- [x] A story or task finalised on a base branch takes the docs-branch route and never commits to the
  base branch (`finalise-post-merge-bug-route.test.mjs`)
- [x] On a merged PR, 6c reads CI on the merge commit on both forges and records that the acceptance
  commit was not gated; `NONE` and `FAILURE` on the merge commit HALT (`finalise-6c-head-read.test.mjs`,
  `finalise-ci-poll.test.mjs`) — `NONE` and `FAILURE` are poll results that 6c's existing table
  HALTs on; the poll tests pin those results on both forges
- [x] On an open PR, 6c and the poll behave as before (the existing cases in the same two files stay
  green)
- [x] The bug-mode fix-evidence prompt runs no `gh pr view` and reads the caller's `<PR_STATE>` and
  `<PR_REVIEW_DECISION>` (its prompt test)

---

## 10. Risk Assessment

### Medium Risk Areas

- CI reading 2 option (b) gates a different commit from the one carrying the acceptance; the record
  must say so.
- The body rung's merged arm widens what a guard accepts. Mitigation: the head-branch condition and
  the differential oracle in § 8.
- The docs route now catches stories and tasks on a base branch. Mitigation: it is the route bugs
  already take, and it HALTs before any side effect beyond its own docs-branch push.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

Revert the PR; both paths return to today's fail-closed answers.

---

## Progress Tracking

- [x] Phase 1: decisions
- [x] Phase 2: implementation

---

## References

- Task 351: `../task.351.finalise-gaps-from-consumer-run/task.351.finalise-gaps-from-consumer-run.md`

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-08
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.357.qa.3.finalise-merged-pr-ci-and-body-rung.md](./task.357.qa.3.finalise-merged-pr-ci-and-body-rung.md)
- **Gate File**: [task.357.gate.3.finalise-merged-pr-ci-and-body-rung.yml](./task.357.gate.3.finalise-merged-pr-ci-and-body-rung.yml)

### Test Coverage Summary
- **Tests Executed**: 107
- **Phases Verified**: 2/2
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
All four QA findings (T357-QA-1 to T357-QA-4) are fixed and mutation-proven. Cycle 3 left one low-confidence edge and one cleanup as advisory follow-ups.

## Definition of Done — run 1 (historical, superseded by dod.2)

> Superseded: run 1's acceptance commit failed CI reading 2. Four test files hit `spawnSync git ENOBUFS` (bug 26). The branch was rebased onto develop after bug 26's fix merged, and run 2 (dod.2) re-judged every criterion on the rebased head. This block is history, not evidence.

**Status (run 1):** ACCEPTED, withdrawn at CI reading 2

### QA Report Summary

**QA Report**: `task.357.qa.3.finalise-merged-pr-ci-and-body-rung.md`
**Gate File**: `task.357.gate.3.finalise-merged-pr-ci-and-body-rung.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100 (3 QA cycles)
**PR Review (5c)**: ✅ APPROVE — `task.357.pr-review.1.finalise-merged-pr-ci-and-body-rung.md`

All Definition of Done criteria have been verified:

✅ **Success Criteria:** all 6 met, each with a code citation and a test that runs on every PR (`npm test`)
✅ **PR & Tests:** PR #1045; CI reading 1 SUCCESS @ `6cc9d6581b9b` over 6 checks
✅ **Documentation:** `skills/finalise/SKILL.md`, the fix-evidence prompt and two CHANGELOG entries updated
✅ **Security Review:** ✅ PASS — `pr_read_merge_commit_ok` probed (30 executed, 0 reproduced, 0 escaped)
✅ **Compliance Review:** NOT_APPLICABLE — internal tooling, no personal, payment, health or UI data

**Advisory:** criterion #4 carries an appended evidence note that is not approved (`criteria_drift` relaxes: false). Owner approval would close the ambiguity.

**Task marked as ACCEPTED on:** 2026-12-08

**Detailed Verification Log:** See `task.357.dod.1.finalise-merged-pr-ci-and-body-rung.md` for complete verification evidence and timestamps.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED (run 2, after the rebase onto develop)

### QA Report Summary

**QA Report**: `task.357.qa.3.finalise-merged-pr-ci-and-body-rung.md`
**Gate File**: `task.357.gate.3.finalise-merged-pr-ci-and-body-rung.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100 (3 QA cycles)
**PR Review (5c)**: ✅ APPROVE — `task.357.pr-review.1.finalise-merged-pr-ci-and-body-rung.md` (pre-rebase diff)

All Definition of Done criteria have been verified on the rebased head `b77f70953f84`:

✅ **Success Criteria:** all 6 met, re-judged in full (head-not-ancestor); each cites code and a test that runs on every PR
✅ **PR & Tests:** PR #1045; CI reading 1 SUCCESS @ `b77f70953f84` over 6 checks, on a tree whose `git ls-files` output is over 1 MiB
✅ **Documentation:** `skills/finalise/SKILL.md`, the fix-evidence prompt and two CHANGELOG entries
✅ **Security Review:** ✅ PASS — `pr_read_merge_commit_ok` probed (30 executed, 0 reproduced, 0 escapes)
✅ **Compliance Review:** NOT_APPLICABLE — internal tooling

**Advisory:** criterion #4 still carries an appended evidence note that is not approved. Owner approval would close the ambiguity.

**Task marked as ACCEPTED on:** 2026-12-08

**Detailed Verification Log:** See `task.357.dod.2.finalise-merged-pr-ci-and-body-rung.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-07 | 1.0     | Filed from task 351 Step 3 (review 1 deferral)    | Claude |
| 2026-12-08 | 1.1     | Owner decisions recorded: CI reading 2 option (b); body rung confirms a merged PR whose merge commit is an ancestor of HEAD | Claude |
| 2026-12-08 | 1.2     | Review 1 (8/10 after fixes): body rung also requires the item's own head branch (the owner's rule alone confirmed any merged PR); docs route extended to stories and tasks (owner, Q1); 6c merged arm, poll mode, bug-mode PR read and tests specified | review-task |
| 2026-12-08 |         | Status → ready-for-development | review-task |
| 2026-12-08 |  | Implemented — 13 files, 47 tests (body rung merged arm, docs route for every kind, 6c merged-commit CI, bug-mode PR inputs) | develop |
| 2026-12-08 |  | QA gate CONCERNS (80/100) — 2 findings | qa-task |
| 2026-12-08 |  | QA findings fixed — merge-commit hash check + probe (T357-QA-1, T357-QA-2), 1 iteration | qa-fix |
| 2026-12-08 |  | QA gate CONCERNS (80/100) — 2 findings | qa-task |
| 2026-12-08 |  | QA findings fixed — Step 7 binds the merge-commit head; whole-value `--commit` check (T357-QA-3, T357-QA-4), 1 iteration | qa-fix |
| 2026-12-08 |  | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-08 | 1.3 | DoD passed — accepted (PR #1045) | finalise |
| 2026-12-08 | 1.4 | DoD re-verified after rebase onto develop (bug 26 fix) — accepted (PR #1045), run 2 | finalise |
<!-- change-log-end -->

