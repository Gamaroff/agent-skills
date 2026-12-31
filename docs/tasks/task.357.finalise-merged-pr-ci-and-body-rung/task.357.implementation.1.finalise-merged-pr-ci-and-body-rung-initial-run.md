# Implementation Report: finalise on an already-merged PR: CI reading 2 and the resolver's body rung

**Task**: `task.357.finalise-merged-pr-ci-and-body-rung.md`
**Run Number**: 1
**Started**: 2026-12-08 07:46
**Status**: Completed
**Report format**: 2

---

## Summary

Implement the owner's two decisions: /finalise Step 6c reads a merged PR's merge-commit CI (option b), and resolve-pr-number.sh's body rung confirms a cited merged PR whose merge commit is an ancestor of HEAD.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | not set                                                                    |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Board status        | N/A (no issue linked)                                                      |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.357.*` exists in git                              | Branch created at `32cf21416` | —                    | 2026-12-08T05:47Z |
| 2. review-task             | ✅ Done    | `task.357.review.{N}.{name}.md` exists (or skip logged)                | review.1, READY 8/10 after fixes; Draft → Ready for Development; committed `2b31b0b14` | —                    | 2026-12-08T06:31Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | 1 iteration; audit 7/7, ready-for-review; fast gate green on run 3 (9,682 pass, 0 fail of 9,685) | —                    | 2026-12-08T07:16Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1045: https://github.com/Gamaroff/agent-skills/pull/1045 (no issue — comment skipped) | —                    | 2026-12-08T07:18Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.357.qa.{N}.*.md`; `task.357.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 3 cycles; gate.3 PASS 100/100; 5c APPROVE (pr-review.1) | —                    | 2026-12-08T09:43Z |
| 7. finalise                | ✅ Done    | `task.357.dod.{N}.*.md`; task `status: accepted`                       | dod.1 HALTed at CI reading 2 (bug 26); after the rebase, dod.2 ACCEPTED: CI reading 1 SUCCESS @ b77f70953f84, CI reading 2 SUCCESS @ 35b122e73988 | —                    | 2026-12-08T13:28Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-12-08T13:29Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-08

- Invoked by `/develop-next` (registry fallback, task-registry) with `--defaults`.
- Feature branch base: develop — source: recommended
- PR target branch: develop — source: recommended
- Mode: standard — source: detector (Phase 0 run inline; risk_level absent, phase_count 2, single_module false: finalise skill + shared resolver)
- Skips: none. Refused: none. AskUserQuestion not called (0 open questions).
- qa-planning gate: skipped (auto — no prompt)
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Task status at start: Draft — Step 2 (/review-task) validates and promotes.
- Owner decisions (task Phase 1), given by the owner on 2026-12-08 through develop-next before dispatch: (1) CI reading 2 on a merged PR → option (b), read the merge commit's statuses/check runs and record that the acceptance commit itself was not gated; (2) body rung → yes, confirm a cited PR when `PR_READ_STATE` is `MERGED` and its merge commit is an ancestor of `HEAD`; an unreadable merged state stays unresolved. Recorded in the task document on the item branch before Step 2.
- Branch: `feature/task.357.finalise-merged-pr-ci-and-body-rung` from `develop` (`32cf21416`), pushed. Report stashed before branch creation, restored after.
- Tracker: no `github_issue` — work-started signal skipped.

### Step 2 — review-task

- review-task invoked; output: Comprehensive report (pipeline default). Branch setup auto-skipped (already on `feature/task.357.*`).
- Pre-pass (Phase 1.5) performed inline, not by the two Explore agents — independent review did not run for the architecture and already-implemented axes.
- Tracker sync not offered: no autonomous default for creating a remote issue, and tasks 352–356 are unlinked too. Run `/sync-github-task` later if wanted.
- Review question Q1 (asked of the owner, 2026-12-08): where a merged story's/task's acceptance commit goes → "Extend the docs route" (task 272's post-merge docs-branch route applies to stories and tasks on a base branch).
- Critical C1 (check 11, run): the owner's body-rung rule alone confirms any merged PR on the base branch (`git merge-base --is-ancestor 32cf21416 HEAD` → 0). Fixed with a stricter guard: the PR's head branch must be the item's own (`feature/<stem>` / `bugfix/<stem>`). Stricter → stays fail-closed; no new owner decision needed.
- Step 8.5 auto-answered: Yes, apply all critical + important fixes. Step 9 auto-answered: Yes, fixes complete → Draft promoted to Ready for Development.
- Review report: `docs/tasks/task.357.finalise-merged-pr-ci-and-body-rung/task.357.review.1.finalise-merged-pr-ci-and-body-rung.md` (stamped, `reviewed_blob` written). Reviewed document committed: committed (`2b31b0b14`).
- Review outcome comment: skipped (no tracker issue).

### Step 3 — develop

- Pre-develop surface map: 12 files identified in finalise (SKILL 3a/3b/6a/6c), shared resolver, CI poll, DoD prompts, preconditions — carried from the Step 2 inline pre-pass (no Explore re-run; independence loss already recorded at Step 2).
- Plan file: none (optional). Fast-gate precondition: `ci:fast` resolves.
- Planned/Draft gate: not reached (status ready-for-development). Alignment: greenfield for every merged arm (no existing MERGED handling in the rung or 6c).
- Loop: 1 iteration via `/develop`; audit (Explore) → `ready-for-review`, 7/7, last commit `2b31b0b14` (work uncommitted, committed by `/create-pr`).
- Fast gate (`npm run test:remote`, LAN server): run 1 red — Prettier on 6 new/changed test files; run 2 red — 5 existing shape guards (publish-boundary ×3 pin the 6c head-writer line and the reader guard's position; ci-tree-equivalence reads the first `CI reading 2` echo; unbound-default-reads flagged `${PR_READ_MERGE_COMMIT:-…}`), fixed by keeping the pinned lines and adding the merged arm beside them; run 3 green (9,682 pass, 0 fail of 9,685).
- Mutation proofs: 10, each red then restored from a `cp` snapshot (list in the task doc's Implementation Notes).
- Plan deviation: the poll test lives at `shared/resources/tests/finalise-ci-poll.test.mjs` (plan said `evals/shared/tests/`); bug-mode dispatch passes Step 3a's PR state, not Step 0b's (the same read the AC agent uses). Both recorded in the task doc.
- Gap: the PR canonical comment's `HEAD_DESC` override on a merged PR has no direct test.
- CHANGELOG placement check: ok (released-region bullets 1026 → 1026). Development completion comment: skipped (no tracker issue).

### Step 4 — create-pr

- SCOPE_PATHS: `docs/tasks/task.357.finalise-merged-pr-ci-and-body-rung`, `CHANGELOG.md`, `evals/shared/tests`, `shared/resources`, `shared/resources/tests`, `skills/develop-batch/references`, `skills/develop-next/references`, `skills/finalise/references`, `skills/finalise`. Pre-flight guard: nothing held (the only untracked file was the report, in scope). Report links: 0 relative, ok.
- Commits: `cb4fe8a0a` feat(task.357) — code, tests, bundled copies, CHANGELOG; `e793717a4` docs(task.357) — task doc + this report (first commit). Leak check: OK.
- PR created: https://github.com/Gamaroff/agent-skills/pull/1045 (base develop). PR body written in main context, not by the diff-summariser agent (the diff was this session's own and fully known).
- Post-PR state check (inline `gh pr view`, not the poller subagent): OPEN, head `e793717a49d2` = local HEAD. GitHub board / issue comment: skipped (no tracker issue).
- Lock `pr_url` set; develop-next state `prNumber: 1045`.

### Step 5–6 — QA loop

- Loop setup: QA_MAX_CYCLES 5 (no `qa_max_cycles` in lock). No tracker issue — in-qa / board re-assert skipped.
- Traceability mapper skipped: Success Criteria is a checklist, not a table (HAS_SUCCESS_CRITERIA_TABLE=false).
- Record-criteria preflight: ok, 0 listed.

### Step 7 — finalise

- dod.1: AC 6/6 PASS (full scope, AC YAML extracted and verified); security PASS (probe plan run by /finalise, 30 executed, 0 reproduced, 0 escaped); compliance NOT_APPLICABLE; docs PASS. Preconditions ok; record preflight ok; re-run at head not-configured.
- CI reading 1: SUCCESS @ 6cc9d6581b9b over 6 checks → ACCEPTED. Registry row ticked (draft → accepted, staged). 5c review report carried into the acceptance commit.
- Acceptance commit `811ddfe6e` pushed; 6b assertions ok (document, DoD, sprint review and AC record are tracked and on origin, `status: accepted`).
- CI reading 2: FAILURE @ 811ddfe6e6ad over 6 checks after 60s → **HALT `ci-not-green-on-acceptance-head`**. No PR canonical comment and no merge. There is no tracker issue. 6d was checked anyway: the CHANGELOG cites (task 357).

### Step 7 — finalise, resumed (run 2, after the HALT)

- Owner decision ("go ahead"): file the ENOBUFS defect as a bug and fix it in its own PR to develop, then rebase this branch and re-run /finalise. Filed as bug 26. It was fixed and closed through /develop-bug, and PR #1047 merged into develop as `37284c5ad`.
- The branch was rebased onto `origin/develop`. One conflict, in `evals/shared/tests/finalise-6c-head-read.test.mjs`, was resolved by keeping this task's `g` helper and adding `maxBuffer: 256 MiB` to it. After the rebase:
  - `git-output-bounded` passes, and so do the 6c head-read, relationship-assertion-lint and bug-registry-drift tests (63/0);
  - `bundle:check` and `prettier --check .` are clean;
  - the tree's `git ls-files` output is 1,049,078 bytes, which is over 1 MiB.
  
  The branch was force-pushed with a lease, and the lock was restored from the halt snapshot at step 7.
- Run 1's body DoD block was retitled as historical and superseded, so the document never carries two unmarked PASSED banners.
- /finalise run 2 (dod.2). The re-run scope was **full (head-not-ancestor)**, so all 6 criteria were re-judged. Results:
  - AC: 6/6 PASS, with the AC YAML extracted and verified.
  - Security: PASS. A fresh probe plan was extracted (it corrects three spec_refs) and run: 30 executed, 0 reproduced, 0 escapes.
  - Compliance: NOT_APPLICABLE. Docs: PASS. The #4 advisory is carried unchanged.
- CI reading 1: SUCCESS @ b77f70953f84 over 6 checks → ACCEPTED. Change Log row 1.4. Registry tick `already`. A run-2 note was added to the sprint review.
- Acceptance commit `35b122e73` pushed; 6b assertions ok.
- CI reading 2: SUCCESS @ 35b122e73988 over 6 checks after 210s. 6d: the CHANGELOG cites (task 357) twice.
- PR canonical comment posted: issuecomment-7518464551. Tracker: N/A, because no GitHub issue exists for task.357. Lock advanced 7 → 8 by finalise.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **2026-12-08, Step 7 6c: CI reading 2 is red on the acceptance commit (HALT, escalated).** The run is `test` (48033621245). It has 6 failures, all `spawnSync git ENOBUFS` from `execFileSync("git", ["ls-files", …])` called with no `maxBuffer`, in `tests/bundled-links.test.js`, `tests/orchestration-instrument-reads.test.js`, `tests/ci-tool-skips.test.js` and `tests/test-runner-reach.test.js`.
  - The tracked-file list is now 1,048,677 bytes (11,247 files), just over Node's default 1 MiB `maxBuffer` (1,048,576). The previous head `6cc9d6581` measured 1,047,900 bytes and was green, and develop measures 1,046,458 bytes.
  - The cause is a latent repo-wide defect that the acceptance commit's new files tipped over the limit. Task 357's code is not involved. Any further commit on develop would also go red.
  - Per finalise 6c, the acceptance commit was not reverted and nothing was posted. A human decides the remedy.
  - **Resolved 2026-12-08.** Bug 26 (#1047) bounds every git call. The branch was rebased onto it, and /finalise run 2 accepted with both CI readings green (see Step 7, resumed).

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-08
**Gate Result**: CONCERNS
**Issues Found**: 2 — T357-QA-1 merged arm accepts a ref name as the merge commit (reproduced by QA); T357-QA-2 boundary has no executed probe
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)
- Fixed T357-QA-1 and T357-QA-2: `pr_read_merge_commit_ok` in `pr-read.sh`, called by the resolver's merged arm and 6c before `git rev-parse`; refused-case tests (resolver 6 shapes × 2 shells, 6c 3); shell-fn probe 30 executed, `engages` (calibrated `absent` on a mutant).
- Mutation: predicate gutted → 15/15 new tests red; restored.
- Fast gate: attempts 1 and 2 timed out at 30 min (124) under .249 load ~28; owner chose a third .249 run — 9,700 tests, 0 fail.
- Commit 4c09e429c (gate.1 + qa.1 carried); push-policy `push`; PR head confirmed; PR comment issuecomment-7511858465.
- Left open: `finalise-diff.sh` has the same unchecked rev-parse (task 351, guarded by its second-parent check) — follow-up.

### QA Cycle 2 — 2026-12-08
**Gate Result**: CONCERNS
**Issues Found**: 2 — T357-QA-3 Step 7 labels an unbound CI_HEAD_2 as the merge commit (reproduced); T357-QA-4 poll `--commit` hash check is line-oriented (reproduced, low)
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5). Cycle 1 findings both FIXED; refute reviewer 85 s; probe 30 executed `engages`.

#### qa-fix (5b)
- T357-QA-3: Step 7 merged branch binds `CI_HEAD_2` from the 6c head file, HALT on missing/acceptance. T357-QA-4: whole-value `--commit` check.
- Tests: Step 7 cut executed (3 cases), 6 refused `--commit` shapes; both mutation-proven.
- repeat-subject: none. Fast gate: 9,704 tests, 0 fail (first attempt, load ~17).
- Commit 2a7931d76 (gate.2 + qa.2 + probe record); pushed; PR comment issuecomment-7512766958.

### QA Cycle 3 — 2026-12-08
**Gate Result**: PASS
**Issues Found**: 0 — T357-QA-3 and T357-QA-4 FIXED; scoped reviewer (44 s) returned 1 low/low bug and 1 cleanup, both advisory (recommendations.future)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE — task.357.pr-review.1.finalise-merged-pr-ci-and-body-rung.md (conformance lens, `--effort medium --no-code`; 0 findings; PR comment issuecomment-7512897684). Staged for the acceptance commit; carry list empty. ready-for-merge not signalled (no tracker issue).
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review). Gate + report committed 6cc9d6581 and pushed (qa-pre-5c).

---

## Completion

**Finished**: 2026-12-08T13:29Z
**Final Status**: Completed
**Branch**: `feature/task.357.finalise-merged-pr-ci-and-body-rung`
**PR**: [#1045](https://github.com/Gamaroff/agent-skills/pull/1045)
**QA Iterations**: 3
**DoD Summary**: `task.357.dod.2.finalise-merged-pr-ci-and-body-rung.md` (ACCEPTED; dod.1 superseded)
**Tracker debt**: none (task.357 has no tracker issue)

**Completion Summary:** Implemented the owner's two decisions:
- on a merged PR, `/finalise` 6c reads the merge commit's CI on both forges and records that the acceptance commit itself was not gated;
- `resolve-pr-number.sh`'s body rung confirms the item's own merged PR when its merge commit is an ancestor of HEAD.

It also routes stories and tasks on a base branch to a docs branch, and stops the bug-mode fix-evidence prompt from reading the PR itself. Three QA cycles fixed four findings (T357-QA-1 to QA-4), and 5c approved. Run 1's acceptance hit an unrelated repo-wide ENOBUFS. That was fixed as bug 26 (#1047), the branch was rebased onto the fix, and run 2 accepted with both CI readings green.
