---
id: task.357
title: "finalise on an already-merged PR: CI reading 2 and the resolver's body rung"
type: task
description: "Decide and implement what /finalise Step 6c's second CI reading means when the PR is already merged, and whether resolve-pr-number.sh's body rung may confirm a merged PR, on both forges; both fail closed today."
tags: [finalise, bitbucket, merged-pr, ci, resolve-pr-number]
category: infrastructure
status: draft
priority: Low
created: 2026-12-07
updated: 2026-12-07
assignee:
estimated_effort_hours: 4
---

# Technical Task: finalise on an already-merged PR — CI reading 2 and the resolver's body rung

**Status:** Draft

---

## 1. Overview

Task 351 Phase 4 gave `/finalise` a route through a merged pull request on either forge: Step 0b reads its
state through `pr-read.sh`, Step 6c reads its head the same way, and `finalise-diff.sh` reads a merged
PR's change from its merge commit. Two questions it deferred need an owner decision before they can be
built, because each changes what acceptance means rather than how a fact is read.

**Scope**: `skills/finalise/SKILL.md` Step 6c and `shared/resources/resolve-pr-number.sh`'s body rung,
with tests, docs and bundled copies.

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

Decided by the owner (§ 4). The options recorded at deferral:

- **CI reading 2**: (a) read CI on the base branch's commit that carries the acceptance (the commit the
  acceptance push lands on the base, when the base accepts it); (b) read the PR's merge-commit statuses
  (`/statuses` on Bitbucket, the merge commit's check runs on GitHub) and record that the acceptance
  commit itself was not gated; (c) keep the HALT and document the hand route.
- **Body rung**: confirm a cited PR when `PR_READ_STATE` is `MERGED` and its merge commit is an ancestor
  of `HEAD`, instead of the head-branch match.

### Important Clarifications

- Neither change may turn a fail-closed answer into a silent pass: an unreadable merged state stays
  unresolved.

---

## 4. Scope

### In Scope

- The owner's decision on each question, then its implementation, on both forges.
- Bug mode's PR read: `shared/resources/finalise-dod-fix-evidence-prompt.md` Step 2 still runs `gh pr view`
  for state and review decision. Give it the caller-passed inputs the AC prompt took in task 351.

### Out of Scope

- Anything task 351 shipped.

---

## 5. Breaking Changes

None expected; both routes are new answers where there is a HALT or a refusal today.

---

## 6. Implementation Plan

### Phase 1: decisions

- [ ] Owner picks the CI reading 2 option (a, b or c above)
- [ ] Owner decides whether the merged-PR body-rung confirmation is wanted

### Phase 2: implementation

- [ ] Implement the decisions, with stub-`gh`/`curl` tests under `CI=true` on both forges
- [ ] Docs, CHANGELOG, `npm run bundle`

---

## 7. Files Summary

1. `skills/finalise/SKILL.md` (Step 6c)
2. `shared/resources/resolve-pr-number.sh` and its test
3. Bundled copies under `skills/*/references/`

---

## 8. Testing Strategy

Executed-prose tests with stub forges, as task 351's `evals/shared/tests/finalise-6c-head-read.test.mjs`.

---

## 9. Success Criteria

### Functional

- [ ] A merged PR on Bitbucket and on GitHub finalises with no hand route, per the decisions
- [ ] An unreadable merged state stays unresolved (a test holds it)

---

## 10. Risk Assessment

### Medium Risk Areas

- CI reading 2 option (b) gates a different commit from the one carrying the acceptance; the record
  must say so.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

Revert the PR; both paths return to today's fail-closed answers.

---

## Progress Tracking

- [ ] Phase 1: decisions
- [ ] Phase 2: implementation

---

## References

- Task 351: `../task.351.finalise-gaps-from-consumer-run/task.351.finalise-gaps-from-consumer-run.md`

---

## Change Log

<!-- change-log-start -->

| Date       | Version | Description                                       | Author |
| ---------- | ------- | ------------------------------------------------- | ------ |
| 2026-12-07 | 1.0     | Filed from task 351 Step 3 (review 1 deferral)    | Claude |

<!-- change-log-end -->
