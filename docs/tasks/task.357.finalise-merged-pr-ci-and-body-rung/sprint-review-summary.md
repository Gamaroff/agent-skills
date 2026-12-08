# Sprint Review Summary - finalise on an already-merged PR: CI reading 2 and the resolver's body rung

**Story/Task ID:** task.357
**Completed Date:** 2026-12-08
**Completed By:** develop-task pipeline (develop-next)
**Pull Request:** [#1045](https://github.com/Gamaroff/agent-skills/pull/1045)

---

## Summary

`/finalise` can now finish a task whose PR has already merged. It confirms the item's own merged PR, reads CI reading 2 on the PR's merge commit, and commits the acceptance to a docs-only branch rather than to the base branch. Before this change, both paths failed closed.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] #1 — The resolver's body rung confirms a cited merged PR. The PR's head branch must be the item's own, and its merge commit must be a hash that is an ancestor of HEAD.
- [x] #2 — The body rung still refuses another item's merged PR, a merge commit that does not resolve or is not a hash, a CLOSED or DECLINED PR, and an unreadable state.
- [x] #3 — A story or task finalised on a base branch takes the docs-branch route and never commits to the base.
- [x] #4 — On a merged PR, 6c reads CI on the merge commit on both forges. The record says the acceptance commit itself was not gated. NONE and FAILURE HALT.
- [x] #5 — On an open PR, 6c and the poll behave as before.
- [x] #6 — The bug-mode fix-evidence prompt runs no `gh pr view` and reads the PR state and review decision from Step 3a.

### Key Features Implemented

- **Merged arm of the body rung** (`resolve-pr-number.sh`): fail-closed confirmation of a merged PR.
- **Merge-commit CI reading** (`finalise-ci-poll.sh --commit`): reads one commit's CI through GitHub GraphQL or Bitbucket commit statuses. The floor is 0 and there is no docs-only engine.
- **`pr_read_merge_commit_ok`** (`pr-read.sh`): a whole-value hash predicate, checked before every `git rev-parse` of a forge-supplied merge commit.
- **Docs route for every kind** (`finalise/SKILL.md` 6a, `finalise-preconditions.js`).

---

## Technical Details

### Files Modified/Created

- `shared/resources/resolve-pr-number.sh` — merged arm
- `shared/resources/finalise-ci-poll.sh` — `--commit` merged mode
- `shared/resources/pr-read.sh` — `pr_read_merge_commit_ok`
- `shared/resources/finalise-preconditions.js` — post-merge route stated for every kind
- `shared/resources/finalise-dod-fix-evidence-prompt.md` — reads PR state from the caller
- `skills/finalise/SKILL.md` — 3a/3b inputs, 6a route, 6c merged arm, Step 7 merged label
- Tests: `resolve-pr-number`, `finalise-ci-poll`, `finalise-6c-head-read`, `finalise-post-merge-bug-route`, `finalise-preconditions`, `finalise-dod-pr-state-inputs`; fixture `tests/fixtures/shell-fn/pr-read-merge-commit.cases.json`

### Architecture/Design Decisions

The owner chose option (b): on a merged PR, CI reading 2 is the merge commit's CI, and the record states that the acceptance commit itself was not gated. The owner also extended the post-merge docs route to stories and tasks.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 107 targeted tests across the suites above. The fast gate passed 9,704 tests with 0 failures.
- **Security probe:** 30 cases per run against `pr_read_merge_commit_ok`, 0 reproduced, 0 escaped.

### Code Review

- **Reviewers:** the QA code reviewer (3 cycles) and the Step 5c `/review-pr` conformance lens
- **Approval Status:** ✅ Approved (QA gate PASS 100/100; PR review APPROVE)
- **Review Comments Addressed:** all 4 QA findings fixed (T357-QA-1 to T357-QA-4)

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] Merge-commit values checked as whole hashes before reaching `git rev-parse`
- [x] Forge values passed to GraphQL as variables, never interpolated
- [x] No secrets introduced

### Compliance Review

✅ **Not applicable** — internal tooling only

---

## Documentation

### Updated Documentation

- [x] `skills/finalise/SKILL.md`
- [x] `shared/resources/finalise-dod-fix-evidence-prompt.md`
- [x] `CHANGELOG.md` (two `[Unreleased]` entries)

---

## Demo Notes

### How to Verify

1. Run `node --test shared/resources/tests/resolve-pr-number.test.mjs shared/resources/tests/finalise-ci-poll.test.mjs evals/shared/tests/finalise-6c-head-read.test.mjs`.
2. Expected: every case passes, including the merged-PR arms on both forges and the refused ref-name shapes.

---

## Impact & Value

### User Impact

A task or story that was merged by hand can now be finalised without someone hand-writing its acceptance.

### Technical Impact

The fail-closed paths are now defined behaviour, and each refusal names its reason.

---

## Known Limitations & Future Work

### Current Limitations

- On an `epic/*` base, the merged arm can confirm a PR while 6a diverts only `develop`, `main` and `master`. This has not been reproduced.
- The merged reading-2 line does not record the accepted check count.

### Suggested Follow-Up Stories

- `finalise-diff.sh` should call `pr_read_merge_commit_ok` before its `rev-parse`.
- `finalise-ci-poll.sh --commit` could share the predicate rather than repeat it.

---

**Status:** ✅ **ACCEPTED** (run 2, `task.357.dod.2.finalise-merged-pr-ci-and-body-rung.md`)

> Run 1's acceptance commit failed its second CI reading on `spawnSync git ENOBUFS` (bug 26), which was unrelated to this task. Bug 26 was fixed in #1047. The branch was rebased onto that fix and re-verified in full. CI reading 1 passed on the rebased head `b77f70953f84`.

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
