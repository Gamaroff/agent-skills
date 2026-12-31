---
id: task.394
title: "Pipelines can open the PR after the review loop"
type: task
description: "The develop pipelines can review and fix a change before its PR opens, on a branch that already holds the latest base and has run the affected tests, so a clean change costs one full CI run."
tags: [develop-bug, develop-task, develop-story, create-pr, ci]
category: refactoring
status: accepted
priority: High
risk_level: medium
created: 2026-12-30
updated: 2026-12-31
completed_date: 2026-12-31
pr_number: 1120
assignee:
estimated_effort_hours: 16
github_issue: 1119
---

# Technical Task: Pipelines can open the PR after the review loop

**Status:** Accepted
**GitHub Issue**: [#1119](https://github.com/Gamaroff/agent-skills/issues/1119)
**Review**: ✅ All review recommendations from `task.394.review.1.open-the-pr-after-review.md` implemented 2026-12-31

---

## 1. Overview

On a project that starts CI when a PR is open, every push to that PR starts a full run. The develop pipelines open the PR at Step 4 and review at Steps 5 and 6, so each review fix pays for another run. This task lets a project open the PR after the review loop instead, and makes sure the branch is ready before it does.

**Scope**: Steps 4 to 8 of `develop-bug`, `develop-task` and `develop-story`, the PR checks in the QA skills, and one new configuration key.

**Key deliverables**:

1. A readiness step before the PR's first push: merge the latest base, regenerate generated files, run the whole affected test suites.
2. `pipeline.openPr: early | late`. With `late`, the PR opens once, after the review loop passes.
3. A bug's closing record that can go in its own documentation PR after the merge.

**Expected outcome**: with `late`, a change whose review loop ends clean starts one full CI run before it merges.

---

## 2. Motivation

### Current Problems

1. **The PR opens before any review.** One consumer's bug fix took 4 full CI runs, about 64 minutes. The first ran for 23 minutes on code that two reviews then changed.
2. **Nothing brings the branch up to date before a push.** The second run of that fix failed after 3 minutes. The base had moved, and a generated count was stale in the merged result.
3. **An incomplete test run is not noticed.** The third run failed after 12 minutes on a guard test. The verify loop asks for the affected suite, but the run used a hand-picked list of spec files, and nothing checked that.
4. **The closing record is pushed to the code PR.** A documentation commit on a PR that holds code starts a full run on projects whose CI judges the whole PR.
5. **It is not one bad run.** Over that consumer's last 330 PR runs (138 PRs, 2026-12-15 to 2026-12-30) the average was 2.4 runs per PR and 5,274 runner-minutes in total. The highest was 19 runs on one PR. The causes of those other runs were not checked.

### Benefits

- One full CI run for a change whose review loop ends clean, instead of one per fix cycle.
- The two red runs above would have failed before the push, on the developer's side.
- Reviewers open a PR that has already been reviewed and fixed.
- Shared CI runners are free for other people's work.

---

## 3. Technical Background

### Current Architecture

- **The order is fixed.** `skills/develop-bug/SKILL.md` lists Step 4 `Create PR` before Steps 5–6 `Verify & Fix Loop`. `develop-task` and `develop-story` share `shared/resources/develop-pipeline-step-4-create-pr.md` and have the same order.
- **Pushes are decided in one place.** The site table in `shared/resources/push-policy.sh` gives `qa-cycle` the rule `delta`: push when a held commit changes a path that is not documentation. `qa-pre-5c`, `finalise-entry`, `finalise-accept` and `finalise-fix` are `reader`, and `step8` and `halt` are `end`. All of those push.
- **The QA skills stop without a PR.** `skills/qa-task/SKILL.md` (`### PR Existence Check`), `skills/qa-story/SKILL.md` (`requires an active pull request`) and `skills/qa-fix/SKILL.md` (`### PR Existence Check`) all halt. `/review-pr` halts too (`No pull request found for {target}`). `/review-code` works on any diff.
- **What they use the PR for** is narrow: a CI reading, which is advisory, and a place to post comments.
- **No step refreshes the base before a push.** A search of the three pipelines and `create-pr` for a merge or rebase of the base finds none.
- **The affected suite is asked for, not proved.** `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md` (`Affected suite + lint`) states it in prose. The fast gate runs only what `develop.fastGateCommand` names, which on the consumer above was formatting and a script lint.
- **A post-merge route exists.** `skills/finalise/SKILL.md` ends with `HALT: post-merge-docs-pr` when a bug's PR has already merged: the acceptance commit goes on a documentation branch.
- **Task 319 covers a different cost.** It stopped pushes that hold only records. A push that holds a code fix still starts a run, correctly, and those are the runs counted here.

### Target Architecture

1. **Readiness step**, in one shared script, run before the first push that will start CI. The pipeline commits its own work first, because the script refuses a dirty tree. The script fetches and merges the base, runs `pipeline.prepareCommand` (regenerate generated files), then runs `pipeline.affectedTestCommand`, and prints one `reason`. Any result except `ready` stops the PR from opening. Dirty means a staged or modified tracked file; an untracked file does not block, and a merge that git refuses for one is reported as a failed merge.

   Under `late`, the script also compares the branch with the commit the last passing review judged, merged with the base the branch now holds (`git merge-tree --write-tree`, git 2.38 or newer once the base has moved). The work item's own records, the doc fixes the review loop carried and what `prepareCommand` changed do not count. Any other difference is `unreviewed-commits`, which returns the run to one more review cycle. No passing review to compare with is `no-passing-review`, and a command that commits or leaves a tracked file modified is `command-changed-branch`; both halt.
2. **`pipeline.openPr`**. `early` is the default and keeps today's order. `late` moves the PR to after the review loop:

   | Step | `early` | `late` |
   | :-- | :-- | :-- |
   | 4 | commit, push, open the PR | commit only |
   | 5–6 | QA on the PR; code fixes are pushed | QA on `origin/{base}...HEAD`; nothing is pushed |
   | 5c | `/review-pr` on the PR | the same review on the same local range |
   | after the loop | nothing | readiness step, push, open the PR, post one review summary |
   | 7 | `/finalise` | unchanged; it needs the PR and its CI |

3. **Closing record**. With `late`, an attended `/develop-bug` run stops at Step 7 with the PR ready to merge. After the merge, a re-run continues `/finalise --bug` through the existing post-merge route. Under `/develop-next`, which merges for you, the bug closes inside the code PR as it does today (one more CI run).

### Important Clarifications

- **"No push" means no work commit is pushed.** Step 1 still pushes the new, empty branch, which starts no PR run.
- **The base is passed, never guessed.** A no-PR QA run takes the base from the pipeline. The `gh pr view … || echo develop` reads that the QA skills and the QA loop use today would pick `develop` for a run whose base is `main` or an epic branch.
- **A readiness result other than `ready` after the loop halts the run**: the branch is pushed, no PR opens. The exception is `unreviewed-commits`, which goes back to review (section 3).
- **The extra review cycle after a base merge counts against the loop's gate budget.** With no budget left, the run halts.

- `late` **suits a project that starts CI from the PR.** A project that runs CI on every branch push gains little.
- **A real CI failure still costs a second run.** This task does not promise one run for every change.
- **The local branch is the only copy until the PR opens.** The run says so at Step 4. A HALT under `late` pushes the branch without opening a PR, so the work is not lost; a bug run halted before Step 2b is the exception and stays local.

---

## 4. Scope

### In Scope

✅ The readiness script and its three configuration keys.
✅ `pipeline.openPr` in the three develop pipelines, including resume after a pause.
✅ A no-PR mode in `qa-task`, `qa-story`, `qa-fix` and `review-pr`, used only when a pipeline asks for it.
✅ The bug closing record after the merge, for an attended run.
✅ `develop-next`: it keeps a bug's close inside the code PR under `late`.
✅ Tests, `docs/reference/configuration.md`, CHANGELOG, `npm run bundle`.

### Out of Scope

❌ Changing the default to `late`. Decide that after consumers have used it.
❌ `develop-batch`, which rebases and merges several PRs. It refuses `late` with a message.
❌ Moving the story and task acceptance commit out of the code PR. `ci.skipMarker` already covers a head that holds only records.
❌ The project's own CI configuration.

---

## 5. Breaking Changes

None by default. `pipeline.openPr` is `early` when unset, and the readiness step does nothing until a project names its commands, except to merge the base.

The base merge is the one change that every project sees. It adds a merge commit when the base has moved. **Migration Path**: set `pipeline.refreshBase: false` to keep today's behaviour.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.394.plan.open-the-pr-after-review.md](task.394.plan.open-the-pr-after-review.md)

Phase 1 is useful alone, and would have caught both red runs in § 2. Ship it first.

### Phase 1: Readiness step - Low risk

- [x] Add `shared/resources/pr-readiness.sh`: merge the base, prepare, test, one `reason`.
- [x] Read the three keys (`refreshBase`, `prepareCommand`, `affectedTestCommand`) with the existing configuration reader.
- [x] Step 4: commit with the full `--scope` list (`/create-pr` then gets only the work-item directory, so it commits no code the checks did not see), run the leak check on that commit (a later merge commit would show it no files), then call the script, then `/create-pr`, which pushes and opens. A result other than `ready` halts with the failing command.
- [x] Record the commands and their exit codes in the implementation report.

### Phase 2: QA without a PR - Medium risk

- [x] `qa-task`, `qa-story` and `qa-fix`: accept `pr=none base=<branch>` from a pipeline; skip the CI reading and the PR comment, and say so in the report. Every `gh pr view` read (`grep -n "gh pr view" skills/qa-task/SKILL.md skills/qa-story/SKILL.md skills/qa-fix/SKILL.md shared/resources/develop-pipeline-step-5-6-qa-loop.md`) takes `base` or is skipped.
- [x] `review-pr`: accept a base and head range with the work item named, and write its report as usual.
- [x] A hand-run skill with no PR and no `pr=none` still halts.

### Phase 3: `pipeline.openPr: late` - High risk

- [x] Step 4: commit without pushing or opening a PR.
- [x] `push-policy.sh`: under `late` with no PR, `qa-cycle`, `qa-review-fix`, `qa-pre-5c` and `pause` answer `defer`, `pause` even under `pushRecordCommits: eager`.
- [x] QA loop with no PR: skip the per-cycle PR comments and the PR-state poll. Move the `in-review` and `ready-for-merge` tracker moments to after the PR opens, in that order.
- [x] After the loop: run the readiness step, push, open the PR, post one summary of the review cycles.
- [x] When the readiness step merged a base change that touches the reviewed files, run one more review cycle before opening.
- [x] Resume contract and resume detector: a run paused before the PR opened resumes in the loop, not at Step 4, and the Step 5–6 check asks for no PR comment. Cover these states: paused before the Step 4 commit; committed, no PR; mid-loop; loop passed, readiness not `ready`; pushed, no PR; PR open, `pr_url` not yet written.
- [x] HALT under `late`: push the branch, open no PR, name the branch in the message. `push-held.sh --site halt` today answers `kept local — no PR is recorded`, so it needs a `late` arm that pushes, and creates the branch on the remote if it is missing.

### Phase 4: Closing a bug after the merge - Low risk

- [x] `develop-bug` Step 7: with `late`, an attended run halts before finalise with the PR ready to merge, and the message says the PR's CI must be green before merging. The lock stays at step 7. A re-run after the merge continues through the post-merge route in `/finalise --bug`.
- [x] `develop-next`: it tells the pipeline to finalise in the PR, so its merge gate and tick work as today.

### Phase 5: Tests, bundle and docs - Low risk

- [x] Tests from § 8, `npm run bundle`, `docs/reference/configuration.md`, CHANGELOG.

---

## 7. Files Summary

### Core

1. `shared/resources/pr-readiness.sh` (new)
2. `shared/resources/push-policy.sh`
3. `shared/resources/ci-tree-equivalence.js`
4. `shared/resources/develop-pipeline-step-4-create-pr.md`
5. `shared/resources/develop-pipeline-step-5-6-qa-loop.md`
6. `shared/resources/develop-pipeline-resume-contract.md`
7. `skills/develop-bug/SKILL.md`
8. `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`
9. `skills/develop-bug/references/develop-bug-step-7-close-bug.md`
10. `skills/develop-task/SKILL.md`
11. `skills/develop-story/SKILL.md`
12. `skills/qa-task/SKILL.md`
13. `skills/qa-story/SKILL.md`
14. `skills/qa-fix/SKILL.md`
15. `skills/review-pr/SKILL.md`
16. `skills/develop-batch/SKILL.md`
17. `skills/develop-next/SKILL.md`
18. `shared/resources/push-held.sh`
19. `shared/resources/pipeline-resume-detector-prompt.md`
20. `shared/resources/develop-pipeline-on-precompact.sh` (check its comment step with no PR)

### Tests

21. `shared/resources/tests/pr-readiness.test.mjs` (new)
22. `shared/resources/tests/push-policy.test.mjs` (holds the `push-held.sh` cases too)
23. `evals/shared/tests/open-pr-late-wiring.test.mjs` (new)

### Documentation and generated

24. `docs/reference/configuration.md`
25. `CHANGELOG.md`
26. `skills/*/references/` copies, via `npm run bundle`

---

## 8. Testing Strategy

### Unit Tests

- `pr-readiness.sh`, in throwaway repositories: base unchanged; base moved and merges cleanly; base conflicts; prepare changes a file; a test command fails; no command configured. Each gives its own `reason`.
- `push-policy.sh`: under `late` with no PR, `qa-cycle` with a code commit answers `defer`. Under `early`, every site answers as it does today.

### Integration Tests

- Run the Step 4 and QA-loop blocks over a fixture with a fake forge that counts pushes and PR creations. Under `late`, two fix cycles give one push and one PR. Under `early`, the count is unchanged from today.
- Pause a `late` run in the loop and resume it: it returns to the loop.

### Performance Tests

- None before merge. See Notes, "After release".

### Consumer Tests

- `npm run test:remote`.
- **Mutation list**: skip the base merge, ignore the test command's exit code, let `qa-cycle` push under `late`, open the PR before the loop, keep a `late` HALT local. Each turns one named test red.
- Every throwaway repository is removed by the test that made it (`t.after` or `finally`); `scripts/test-tmpdir.mjs` fails a run that leaves one.

---

## 9. Success Criteria

### Functional

- [x] A pipeline that opens a PR merges the latest base first, unless `refreshBase` is `false` (Phase 1; `pr-readiness.test.mjs`, `open-pr-late-wiring.test.mjs`).
- [x] A failing `affectedTestCommand` gives `tests-failed` with the command and its exit code, and the Step 4 block stops before `/create-pr` (Phase 1; the same two tests).
- [x] Under `late`, no work commit is pushed and no PR opens before the review loop passes, and then one push and one PR (Phase 3; `open-pr-late-wiring.test.mjs`).
- [x] Under `late`, a HALT leaves the branch on the remote with no PR (Phase 3; `push-policy.test.mjs`).
      Except a bug run halted before Step 2b, whose branch stays local (approved by Lorien Gamaroff, 2026-12-31).
- [x] Under `late`, an attended bug run halts before finalise, and a re-run after the merge commits the closing record on a documentation branch; under `develop-next` it finalises in the code PR (Phase 4; `open-pr-late-wiring.test.mjs`).

### Performance

- [x] Under `late`, a fixture run with two fix cycles makes one push of work commits before the merge (`open-pr-late-wiring.test.mjs`).
- [x] With `openPr` unset, the number of pushes in the same fixture is the same as before this task (the same test).

### Code Quality

- [x] `npm run ci:fast`, `npm run lint:shell` and `npm run bundle:check` pass.
- [x] `npm run validate` passes for each changed skill.

### Migration

- [x] A project with none of the new keys keeps its step order.
- [x] `docs/reference/configuration.md` documents each new key and says which kind of CI setup `late` suits.

---

## 10. Risk Assessment

### High Risk

1. **Work is lost while the branch is local only.** Probability: Low. Impact: High. Mitigation: a HALT pushes the branch, and Step 4 says that nothing is on the remote yet. Rollback: set `openPr: early`.

### Medium Risk

1. **CI finds late what it used to find early.** Probability: Medium. Mitigation: the readiness step runs the affected suites first. Checks that only CI can run still arrive after the loop.
2. **The base merge changes reviewed code.** Probability: Medium. Mitigation: Phase 3 runs one more review cycle when the merge touches the reviewed files.
3. **Reviewers lose the per-cycle PR comments.** Probability: High. Mitigation: one summary comment, and the QA reports are in the branch.

### Low Risk

1. **A project names a slow command.** The command and its time are in the report.

---

## 11. Rollback Plan

### Immediate (< 1 hour)

- **Triggers**: a `late` run opens no PR, opens two, or cannot resume.
- **Steps**: set `pipeline.openPr: early` in the project. No release is needed.
- **Validation**: the next run opens its PR at Step 4.

### Partial

Each phase is one commit. Revert Phase 3 before Phase 2. Phases 1 and 4 revert alone.

### Forward Fix

Problems with a named command are fixed in the project's configuration.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-31
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.394.qa.8.open-the-pr-after-review.md](./task.394.qa.8.open-the-pr-after-review.md)
- **Gate File**: [task.394.gate.8.open-the-pr-after-review.yml](./task.394.gate.8.open-the-pr-after-review.yml)

### Test Coverage Summary
- **Tests Executed**: 10374 (`ci:fast`; 0 failed, 3 skipped)
- **Phases Verified**: 5/5
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
Both gate 7 findings are fixed. No critical issues identified.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

- ✅ **Acceptance criteria:** 11 of 11
- ✅ **QA:** [gate 8](./task.394.gate.8.open-the-pr-after-review.yml) PASS (100/100) after 8 cycles; bugs 1 to 19 closed
- ✅ **PR review:** [pr-review.2](./task.394.pr-review.2.open-the-pr-after-review.md) APPROVE (PR #1120)
- ✅ **CI:** green on `cb7bd44b72d4`
- ✅ **Security:** 101 probes, none got through
- ✅ **Documentation:** CHANGELOG and reference docs updated
- **Compliance:** not applicable

**Accepted on:** 2026-12-31. Full evidence: [DoD verification](./task.394.dod.1.open-the-pr-after-review.md).
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-30 | 1.0     | Initial draft, from the measured CI cost of one consumer's fix | create-task |
| 2026-12-30 | 1.1     | Ordering: runs before task 388, on the owner's request         | Claude      |
| 2026-12-31 | 1.2     | Review passed (8/10): commit before readiness, held HALT push, passed base, tracker order, bug close under develop-next | review-task |
| 2026-12-31 |         | Status → ready-for-development                                 | review-task |
| 2026-12-31 |         | Implemented — 63 files (bundled copies included), 3 new test files | develop |
| 2026-12-31 |         | QA gate FAIL (70/100) — 8 findings | qa-task |
| 2026-12-31 |         | QA findings fixed (8), criterion 4 exception approved by Lorien Gamaroff | qa-fix |
| 2026-12-31 |         | QA gate FAIL (80/100) — 7 findings | qa-task |
| 2026-12-31 |         | QA findings fixed (7 and the post-merge close sequence): unreviewed commits, resume rows, close halts | qa-fix |
| 2026-12-31 |         | QA gate FAIL (80/100) — 3 findings | qa-task |
| 2026-12-31 |         | QA findings fixed (3): unreviewed work is now found by comparing trees with the reviewed commit, design decision by Lorien Gamaroff | qa-fix |
| 2026-12-31 |         | QA gate FAIL (90/100) — 4 findings | qa-task |
| 2026-12-31 |         | QA findings fixed (4): a command that changes the branch halts, create-pr gets the work-item directory only, the bug loop stages its applied fixes | qa-fix |
| 2026-12-31 |         | QA gate PASS (100/100) — 2 low findings | qa-task |
| 2026-12-31 |         | QA gate WAIVED (100/100) — 2 low findings accepted by Lorien Gamaroff | qa-task |
| 2026-12-31 |         | QA findings fixed (5): late resume rules cover develop-bug, pause-and-resume test added, an unclosed fence in a bug report is refused | qa-fix |
| 2026-12-31 |         | QA gate CONCERNS (80/100) — 3 findings (1 medium, 2 low) | qa-task |
| 2026-12-31 |         | QA findings fixed (3): a bug run's PASS counts only with its verification record; the halt and pause tests state what they measure | qa-fix |
| 2026-12-31 |         | QA gate CONCERNS (80/100) — 2 findings (2 medium), gate 7 | qa-task |
| 2026-12-31 |         | QA findings fixed (2): the pause test reaches its push decision; the bug-run mid-loop row needs a verify entry | qa-fix |
| 2026-12-31 |         | QA gate PASS (100/100) — 0 findings, gate 8 | qa-task |
| 2026-12-31 | 1.3 | DoD passed — accepted (PR #1120) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

- [x] Phase 1: readiness step
- [x] Phase 2: QA without a PR
- [x] Phase 3: `openPr: late`
- [x] Phase 4: closing a bug after the merge
- [x] Phase 5: tests, bundle, docs

---

## References

- [Task 319](../task.319.ci-runs-only-where-needed/task.319.ci-runs-only-where-needed.md): record-only pushes
- `shared/resources/push-policy.sh`: the push site table

---

## Notes

### The four measured runs

| Run | Result | Minutes | Pushed because | What would have avoided it |
| :-- | :-- | --: | :-- | :-- |
| 1 | pass | 23 | the PR opened before any review | `late` |
| 2 | fail | 3 | fixes from the first review; the base had moved | the base merge, or `late` |
| 3 | fail | 12 | fixes from the second review; a guard test was not run | the affected suites, or `late` |
| 4 | pass | 24 | the fix for run 3 | this is the one run needed |

### After release

- Run one real bug fix under `late` in a consumer project and record its number of full CI runs.

### Ordering

- **Run before task 382** on the owner's request (2026-12-31); task 382 rebases its resume-contract edits on this one.
- **Task 381** edits the QA loop document and **task 382** edits the resume contract. The roadmap runs this task after both.
- **Task 388** also edits the QA loop document. It runs after this task and builds on its changes.

---

**Status:** Accepted

**Next Steps**: merge [PR #1120](https://github.com/Gamaroff/agent-skills/pull/1120).
