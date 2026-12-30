---
id: task.394
title: "Pipelines can open the PR after the review loop"
type: task
description: "The develop pipelines can review and fix a change before its PR opens, on a branch that already holds the latest base and has run the affected tests, so a clean change costs one full CI run."
tags: [develop-bug, develop-task, develop-story, create-pr, ci]
category: refactoring
status: planned
priority: High
risk_level: medium
created: 2026-12-30
updated: 2026-12-30
assignee:
estimated_effort_hours: 16
---

# Technical Task: Pipelines can open the PR after the review loop

**Status:** Planned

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

1. **Readiness step**, in one shared script, run before the first push that will start CI. It fetches and merges the base, runs `pipeline.prepareCommand` (regenerate generated files), then runs `pipeline.affectedTestCommand`, and prints one `reason`. Any result except `ready` stops the PR from opening.
2. **`pipeline.openPr`**. `early` is the default and keeps today's order. `late` moves the PR to after the review loop:

   | Step | `early` | `late` |
   | :-- | :-- | :-- |
   | 4 | commit, push, open the PR | commit only |
   | 5–6 | QA on the PR; code fixes are pushed | QA on `origin/{base}...HEAD`; nothing is pushed |
   | 5c | `/review-pr` on the PR | the same review on the same local range |
   | after the loop | nothing | readiness step, push, open the PR, post one review summary |
   | 7 | `/finalise` | unchanged; it needs the PR and its CI |

3. **Closing record**. With `late`, a bug run may stop after the code PR merges and continue `/finalise --bug` through the existing post-merge route.

### Important Clarifications

- `late` **suits a project that starts CI from the PR.** A project that runs CI on every branch push gains little.
- **A real CI failure still costs a second run.** This task does not promise one run for every change.
- **The local branch is the only copy until the PR opens.** The run says so at Step 4. A HALT under `late` pushes the branch without opening a PR, so the work is not lost.

---

## 4. Scope

### In Scope

✅ The readiness script and its three configuration keys.
✅ `pipeline.openPr` in the three develop pipelines, including resume after a pause.
✅ A no-PR mode in `qa-task`, `qa-story`, `qa-fix` and `review-pr`, used only when a pipeline asks for it.
✅ The bug closing record after the merge.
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

- [ ] Add `shared/resources/pr-readiness.sh`: merge the base, prepare, test, one `reason`.
- [ ] Read the three keys (`refreshBase`, `prepareCommand`, `affectedTestCommand`) with the existing configuration reader.
- [ ] Call it in Step 4 before `/create-pr`; a result other than `ready` halts with the failing command.
- [ ] Record the commands and their exit codes in the implementation report.

### Phase 2: QA without a PR - Medium risk

- [ ] `qa-task`, `qa-story` and `qa-fix`: accept `pr=none` from a pipeline; skip the CI reading and the PR comment, and say so in the report.
- [ ] `review-pr`: accept a base and head range with the work item named, and write its report as usual.
- [ ] A hand-run skill with no PR and no `pr=none` still halts.

### Phase 3: `pipeline.openPr: late` - High risk

- [ ] Step 4: commit without pushing or opening a PR.
- [ ] `push-policy.sh`: hold every QA-loop site while no PR is open under `late`.
- [ ] After the loop: run the readiness step, push, open the PR, post one summary of the review cycles.
- [ ] When the readiness step merged a base change that touches the reviewed files, run one more review cycle before opening.
- [ ] Resume contract: a run paused before the PR opened resumes in the loop, not at Step 4.
- [ ] HALT under `late`: push the branch, open no PR, name the branch in the message.

### Phase 4: Closing a bug after the merge - Low risk

- [ ] `develop-bug` Step 7: with `late`, stop at the merge, then continue through the post-merge route in `/finalise --bug`.

### Phase 5: Tests, bundle and docs - Low risk

- [ ] Tests from § 8, `npm run bundle`, `docs/reference/configuration.md`, CHANGELOG.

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

### Tests

17. `shared/resources/tests/pr-readiness.test.mjs` (new)
18. `shared/resources/tests/push-policy.test.mjs`
19. `evals/shared/tests/open-pr-late-wiring.test.mjs` (new)

### Documentation and generated

20. `docs/reference/configuration.md`
21. `CHANGELOG.md`
22. `skills/*/references/` copies, via `npm run bundle`

---

## 8. Testing Strategy

### Unit Tests

- `pr-readiness.sh`, in throwaway repositories: base unchanged; base moved and merges cleanly; base conflicts; prepare changes a file; a test command fails; no command configured. Each gives its own `reason`.
- `push-policy.sh`: under `late` with no PR, `qa-cycle` with a code commit answers `defer`. Under `early`, every site answers as it does today.

### Integration Tests

- Run the Step 4 and QA-loop blocks over a fixture with a fake forge that counts pushes and PR creations. Under `late`, two fix cycles give one push and one PR. Under `early`, the count is unchanged from today.
- Pause a `late` run in the loop and resume it: it returns to the loop.

### Performance Tests

- Run one real bug fix under `late` in a consumer project and record its number of full CI runs.

### Consumer Tests

- `npm run test:remote`.
- **Mutation list**: skip the base merge, ignore the test command's exit code, let `qa-cycle` push under `late`, open the PR before the loop. Each turns one named test red.

---

## 9. Success Criteria

### Functional

- [ ] A pipeline that opens a PR merges the latest base first, unless `refreshBase` is `false` (Phase 1).
- [ ] A failing `affectedTestCommand` stops the PR from opening, and the report names the command and its exit code (Phase 1).
- [ ] Under `late`, no push and no PR happen before the review loop passes, and then one of each (Phase 3).
- [ ] Under `late`, a HALT leaves the branch on the remote with no PR (Phase 3).
- [ ] A bug's closing record can land in a documentation PR after its code PR merged (Phase 4).

### Performance

- [ ] Under `late`, a fixture run with two fix cycles starts one CI run before the merge.
- [ ] With `openPr` unset, the number of pushes in the same fixture is the same as before this task.

### Code Quality

- [ ] `npm run ci:fast` and `npm run bundle:check` pass.
- [ ] `npm run validate` passes for each changed skill.

### Migration

- [ ] A project with none of the new keys keeps its step order.
- [ ] `docs/reference/configuration.md` documents each new key and says which kind of CI setup `late` suits.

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

## Change Log

<!-- change-log-start -->
| Date       | Version | Description                                                    | Author      |
| ---------- | ------- | -------------------------------------------------------------- | ----------- |
| 2026-12-30 | 1.0     | Initial draft, from the measured CI cost of one consumer's fix | create-task |
| 2026-12-30 | 1.1     | Ordering: runs before task 388, on the owner's request         | Claude      |
<!-- change-log-end -->

---

## Progress Tracking

- [ ] Phase 1: readiness step
- [ ] Phase 2: QA without a PR
- [ ] Phase 3: `openPr: late`
- [ ] Phase 4: closing a bug after the merge
- [ ] Phase 5: tests, bundle, docs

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

### Ordering

- **Task 381** edits the QA loop document and **task 382** edits the resume contract. The roadmap runs this task after both.
- **Task 388** also edits the QA loop document. It runs after this task and builds on its changes.

---

**Status:** Planned

**Next Steps**: run `/review-task`, then `/develop-task`. QA artifacts land beside this file.
