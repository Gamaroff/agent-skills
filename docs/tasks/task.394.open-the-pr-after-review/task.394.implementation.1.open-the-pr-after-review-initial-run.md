# Implementation Report: Pipelines can open the PR after the review loop

**Task**: `task.394.open-the-pr-after-review.md`
**Run Number**: 1
**Started**: 2026-12-31 01:27
**Status**: Completed
**Report format**: 2

---

## Summary

Implement task 394: a readiness step before a PR's first push, `pipeline.openPr: early | late`, and a bug closing record that can follow the merge.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | medium                                                                     |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Board status        | In Progress ✅                                                             |
| Tracker Issue       | #1119 (GitHub)                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.394.*` exists in git                              | Branch created at `6b691b3ab` | — | 2026-12-31T01:27Z |
| 2. review-task             | ✅ Done    | `task.394.review.{N}.{name}.md` exists (or skip logged)               | review.1, READY 8/10, issue #1119 | — | 2026-12-31T03:54Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | 17/17; comment on #1119 | `.summaries/step-3-iteration-audit-1.json` | 2026-12-31T05:20Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1120: https://github.com/Gamaroff/agent-skills/pull/1120 | — | 2026-12-31T05:21Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.394.qa.{N}.*.md`; `task.394.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 8 cycles; gate 8 PASS (100); PR review APPROVE | —                    | 2026-12-31T12:57Z |
| 7. finalise                | ✅ Done    | `task.394.dod.{N}.*.md`; task `status: accepted`                      | DoD 1 accepted; issue #1119 closed; board already Done | — | 2026-12-31T13:25Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     |       | —                    | 2026-12-31T13:25Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-31

- Resolved `394` as task.394 (a bare number is a task id first).
- Feature branch base: develop — source: asked.
- PR target branch: develop — source: asked.
- Mode: standard — source: detector (risk_level medium). Skips: none.
- qa-planning gate: skipped (auto — no prompt).
- Dependency: the roadmap orders T394 after T381 and T382. T382 is still `planned`. Asked; the owner chose "Run T394 now".
- Phase 0 ran inline: no resolver, tracker-poller or lite-mode agents (the file was already resolved, no tracker issue is linked, and `risk_level: medium` rules out lite mode).
- Always-load files resolved: 3 files. Wireframe mapping: not configured.

### Step 2 — Review

- review-task output: Comprehensive report. Verdict READY TO IMPLEMENT (8/10 after fixes). Report: `task.394.review.1.open-the-pr-after-review.md`.
- Step 8.5 auto-answered: apply all critical + important fixes. Step 9 auto-answered: fixes complete → Ready for Development.
- Asked: what `develop-next` does with a bug under `late`. Owner: finalise in the PR.
- Asked: create a GitHub issue. Owner: yes. #1119 created; lock updated; work-started signal fired at Step 2.
- Reviewed document committed: `committed` (60afeebb9). The plan file's edits ride the Step 4 commit.
- Review comment posted to issue #1119 by review-task; the step's own comment skipped.

### Step 3 — Develop

- Plan file found: `task.394.plan.open-the-pr-after-review.md` — included as implementation context for /develop.
- Pre-develop surface map: 20 files identified in the pipeline step documents, push scripts, config reader and the QA/review skills.
- Step 3 inline — /develop not invoked: the plan names each change.
- Iteration audit counted by the orchestrator, not an Explore agent: 17/17 plan checkboxes (`.summaries/step-3-iteration-audit-1.json`).
- Five mutations, each turned a named test red and was reverted: skip the base merge; ignore the test exit code; let `qa-cycle` push under late; open the PR before the loop; keep a late HALT local.
- Fast gate (`ci:fast` on the LAN server), three runs: (1) format check, two new test files, fixed; (2) 6 tests failed (a `git` call with no `maxBuffer`, the no-PR block placed inside the PR Existence Check, one link in `develop-bug`), all fixed; (3) 10304 passed, 3 skipped, 1 failed: the fragment check read an unstaged target from the git index. With the file staged, `doc-links.test.mjs` passes 33/33 locally; the whole gate was not run a fourth time.
- Also run: `lint:shell` clean, `bundle:check` clean, `quick_validate` for each changed skill.

### Step 4 — Create PR

- Scope paths: `.claude/state/step4-scope-paths.txt` (work item, CHANGELOG.md, docs/reference, evals/shared/tests, shared/resources and the changed skills). Nothing untracked outside it. Commit `95679144a`; leak check OK.
- Readiness step: `ready`; `merged: false` (branch not behind develop); `prepare: not-configured`; `test: not-configured`.
- PR #1120 into develop. PR body written by the orchestrator, not the Explore summariser.
- Post-PR state check: OPEN, read with `gh pr view` (no poller agent).
- Issue comment posted. GitHub board: in-review → stage-disabled.

### Steps 5–6 — QA loop

- Mapper skipped: the success criteria are checkboxes, not a table.
- QA-start board re-assert → stage-disabled. QA Cycle 1 — changes-requested: stage-disabled.
- qa-task dispatched with one read-only code reviewer; the probe engine ran on `pr-readiness.sh --base` (44 runs).
- Gate comment qa-gate-1: posted by qa-task (dry run of the loop's check answers `dry-run`, so the marker was not read back).
- Owner-decision check: `has-dev-entry`, no halt.
- qa-fix cycle 1: the findings ingester and codebase-mapping subagents were not dispatched; the findings and files were already in context.
- qa-fix cycle 1: user decision on CR-4 — a `develop-bug` run halted before Step 2b stays local (criterion 4 amended, approved by Lorien Gamaroff).
- QA cycle 3: halted on design decision. Design decision: shared/resources/develop-pipeline-step-5-6-qa-loop.md — replace by Lorien Gamaroff
- Re-entry at 5b on gate 3, cycle 3. QA Cycle 3 — changes-requested: stage-disabled.
- qa-fix cycle 3: `develop-bug` writes no gate, so the reviewed commit is read from a `**Verified head**` line in the bug report's QA Verification — accepted by Lorien Gamaroff over writing a gate file or storing it on the lock.
- QA residual accepted at the loop-limit escalation (cycle 5): gate.5 recorded as WAIVED (T394-C5-CR-1, T394-C5-CR-2); approved by Lorien Gamaroff on 2026-12-31 — residual accepted at the loop-limit escalation: two low findings, T394-C5-CR-1 and T394-C5-CR-2. Recorded by accept-qa-residual; the run resumes at Step 5c.

- Step 7: CI reading 1: SUCCESS @ `cb7bd44b72d4`; CI reading 2: SUCCESS @ `819128aaf8bd` (6 checks).
- Step 7: the CI-2 poll ran without the docs-only engine argument, so the head's own CI decided and no suite ran on the laptop.
- Step 7: the docs check failed first (low: two reference docs did not describe `openPr: late`). Fixed documentation only, re-checked, carried in the acceptance commit. Not Step 8a: a docs finding has no test to mutation-prove. No QA cycle re-read the two edits.
- Step 7: security spec challenges for the owner (DoD § Recommendations for the owner): code under the work item's directory is outside the reviewed-tree comparison; an untracked file imported by the affected tests can give `ready` while CI fails.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

### Design Decision Required — 2026-12-31
**Subject**: shared/resources/develop-pipeline-step-5-6-qa-loop.md
**Mechanism**: how a late run knows which work no review saw: `reviewed_head` on the lock, recorded after the loop, cleared to force another cycle, and checked by walking the commits since.
**Edge cases**: gate 2: a commit made after the review keeps the old `reviewed_head` and passes; gate 3: clearing `reviewed_head` leaves a resume that records HEAD as reviewed (the same gate shows the commit walk missing merges and renames in `pr-readiness.sh`).
**Simpler alternative**: store nothing to clear. Take the reviewed commit from the last passing gate's `head:`, and compare trees: HEAD must equal that commit merged with the base (`git merge-tree --write-tree`), apart from the work item's records and the content the pipeline committed itself. One comparison covers commits, side merges, merge-commit edits and renames.
**Recommended**: replace. Two fix cycles patched this mechanism and each left another route to an unreviewed PR.

### QA Loop Limit Reached — 2026-12-31

The pipeline ran 5 qa-task gates and 4 qa-fix cycles. The last gate reads PASS but holds two open low findings, and no fix cycle is left.

**Final gate status**: PASS
**HIGH findings per cycle**: 3, 2, 2, 1, 0 — falling
**Remaining issues** (from final gate file):
- T394-C5-CR-1, low, `shared/resources/pr-readiness.sh`: one unclosed code fence in a bug report turns the fence filter off for the whole file.
- T394-C5-CR-2, low, `skills/create-pr/SKILL.md`: the `--scope` paragraph still says the orchestrators pass changed code paths.

**What was attempted per cycle**:
- Cycle 1: 8 findings fixed
- Cycle 2: 7 findings and the post-merge close sequence fixed
- Cycle 3: 3 findings fixed; the unreviewed-work check replaced by a tree comparison
- Cycle 4: 4 findings fixed
- Cycle 5: gate only

**Likely root cause**: none. The findings fell each cycle; the two left are small and new.

**Third-strike files**: none

**Owner decisions pending**: none (`classifyOwnerOnly`: has-dev-entry; `repeat-subject.mjs --severity high`: no subject)

**Recommended next steps**:
1. Accept the residual: waive the two low findings, then `/review-pr` and `/finalise`.
2. Or grant one more cycle to fix both.
3. Or fix both by hand and re-run QA.

### QA Loop Limit Reached — 2026-12-31 (via review)

The owner accepted gate 5's two low findings, and Step 5c ran. It returned CONCERNS with two open coverage findings, which the pipeline treats as REQUEST CHANGES. All 5 cycles are used, so the findings are handed over unfixed.

**Final gate status**: WAIVED
**HIGH findings per cycle**: 3, 2, 2, 1, 0
**Remaining issues** (from `task.394.pr-review.1`):
- PC-1, medium, `shared/resources/develop-pipeline-resume-contract.md`: the `openPr: late` resume rules do not cover how a `/develop-bug` run records its verify cycles.
- PC-2, medium, task document: the promised pause-and-resume test for a late run does not exist.
- PC-3, low, task document: the Phase 1 item on `--scope` is out of date.

**Likely root cause**: 5c had not run before the last cycle, so its findings arrive with no budget left.

**Recommended next steps**:
1. Grant one more cycle: fix all three, gate, then `/review-pr` again (recommended).
2. Or fix them by hand and re-run QA.
3. Or leave the PR open and take them as a follow-up.

### QA Loop Limit Reached — 2026-12-31 (gate 6)

The pipeline ran 6 qa-task gates and 5 fix cycles. The owner granted the fifth fix cycle. Gate 6 reads CONCERNS: the fixes hold and brought three new findings, which are handed over unfixed.

**Final gate status**: CONCERNS
**HIGH findings per cycle**: 3, 2, 2, 1, 0, 0
**Remaining issues** (from final gate file):
- T394-C6-CR-1, medium, `shared/resources/develop-pipeline-resume-contract.md`: a `develop-bug` late run stopped after its PASS verdict and before its verification record resumes past that record, and readiness refuses it each time.
- T394-C6-CR-2, low, `evals/shared/tests/open-pr-late-wiring.test.mjs`: the halt test leaves out the halt push that a real halt makes.
- T394-C6-CR-3, low, same file: the no-PR assertion cannot fail.

**What was attempted per cycle**:
- Cycle 1: 8 findings fixed
- Cycle 2: 7 findings and the post-merge close sequence fixed
- Cycle 3: 3 findings fixed; the unreviewed-work check replaced by a tree comparison
- Cycle 4: 4 findings fixed
- Cycle 5: the PR review's 3 findings and gate 5's 2 lows fixed
- Cycle 6: gate only

**Likely root cause**: each fix adds a small amount of new text or test, and the next gate reads it. All three are in the cycle 5 fixes.

**Third-strike files**: none

**Owner decisions pending**: none

**Recommended next steps**:
1. Grant one more cycle: all three are small (one table row and two tests), then gate and `/review-pr`.
2. Or accept the residual: waive the three, then `/review-pr` and `/finalise`.
3. Or fix by hand and re-run QA.

### QA Loop Limit Reached — 2026-12-31 (gate 7)

The pipeline ran 7 qa-task gates and 6 fix cycles. The owner granted the sixth fix cycle. Gate 7 reads CONCERNS: the gate 6 findings are fixed, and the fixes brought two new ones.

**Final gate status**: CONCERNS
**HIGH findings per cycle**: 3, 2, 2, 1, 0, 0, 0
**Remaining issues** (from final gate file):
- T394-C7-CR-1, medium, `evals/shared/tests/open-pr-late-wiring.test.mjs`: the pause case cannot fail on a push; the rule itself is held by `push-policy.test.mjs`.
- T394-C7-CR-2, medium, `shared/resources/develop-pipeline-resume-contract.md`: the bug-run mid-loop condition does not require a Verify Cycle entry.

**What was attempted per cycle**:
- Cycles 1 to 5: as in the entries above
- Cycle 6: the three gate 6 findings fixed
- Cycle 7: gate only

**Likely root cause**: since cycle 4 each gate's findings are in the text and tests of the fix before it.

**Third-strike files**: none

**Owner decisions pending**: none

**Recommended next steps**:
1. Accept the residual: waive the two findings, `/review-pr`, `/finalise`, and take them as a follow-up task (recommended).
2. Or grant one more cycle.
3. Or fix by hand and re-run QA.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-31
**Gate Result**: FAIL
**Issues Found**: 8 — bug close never reached after the merge; documented config block rejected; readiness re-run loses the merge record; late bug Step 2 halt pushes; ready-to-merge halt pushes; post-merge close on the bugfix branch; `--base` accepts a refspec; batch refusal swallows config errors
**HIGH findings**: 3
**MEDIUM findings**: 4
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

- All 8 findings fixed (CR-8 is a comment); each of the other seven and SEC-1 has a test that goes red with its fix removed.
- CR-4 conflicted with success criterion 4; the user chose "Keep it local". The criterion carries the approved exception.
- The adversarial pass found that the first CR-6 fix would have halted on a real post-merge re-run (tracked report, stale local base). Fixed, with the test reproducing it.
- First whole gate: 1 failure (the new test reads `docs/`, so it belongs in `test:docs:suite`). Added.

### QA Cycle 2 — 2026-12-31
**Gate Result**: FAIL
**Issues Found**: 7 — late resume can open the PR without readiness; a fix after a readiness halt goes unreviewed; a second post-merge halt loses its snapshot; detector exception sentence inverts; closed or unread PR reads as ready to merge; no base-read population test; quoted command keeps escapes
**HIGH findings**: 2
**MEDIUM findings**: 3
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5); HIGH count fell 3 → 2, no owner or design decision

#### qa-fix (5b)

- All 7 findings and the advisory post-merge sequence fixed (bugs 8–12 Ready for QA). Each new rule has a test that went red with the rule removed.
- `unreviewed-commits` is new: the work item's directory and the pipeline's own post-review content (`reviewed_blobs`) pass; other work sends the run back to 5a.
- Repeat subjects: close-bug block, patch (forge read moved to `pr-read.sh`); `ci-tree-equivalence.js`, narrow the contract (quoted escapes refused, not unescaped).
- First whole `ci:fast` hit the 30-minute limit after one failure (`run-with-untracked-visible` calibration, a `git clone` under load; 48/48 locally). Rerun with `--timeout-min 75`.
- Rerun green: 10,344 tests, 0 failures; `lint:shell` and `eval:all` green. Committed and pushed `be6728da0`; PR and issue comments posted.

### QA Cycle 3 — 2026-12-31
**Gate Result**: FAIL
**Issues Found**: 3 — a resume during the extra review cycle opens the PR; a merge made after the review passes readiness; a base rename hides an overlap
**HIGH findings**: 2
**MEDIUM findings**: 1
**Traceability**: skipped (not re-run — cycle 3)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

#### qa-fix (5b)

- All 3 findings fixed and bug 9 with them (bugs 9, 13, 14, 15 Ready for QA), by replacing the mechanism as the design decision set out. `reviewed_head` and the commit walk are gone; `pr-readiness.sh` compares HEAD with the reviewed commit merged with the base.
- Approved option: every clause built. `develop-bug` writes no gate, so it reads `**Verified head**` from the bug report (my reading of the option). Addition: a conflicted file always counts.
- Found in the adversarial pass and fixed: `merge-tree` stderr mixed into its output; content noted against an earlier review still allowed (`reviewed_blobs_at`).
- 11 mutations of the new script each turned a test red. CR-4 (low, advisory) not changed.
- `ci:fast` green on the LAN server: 10,358 tests, 0 failures, 3 skipped. `lint:shell` and `eval:all` green.

**Fixes Applied**: one tree comparison with the reviewed commit replaces the stored `reviewed_head` and the commit walk
**Commit**: `ea8ed0a0c` (pushed; PR and issue comments posted)
**PR state after push**: OPEN, mergeable (read inline with `gh pr view`; no poller subagent)

### QA Cycle 4 — 2026-12-31
**Gate Result**: FAIL
**Issues Found**: 4 — a fix applied on a passing verify is left unstaged; a command that changes the branch still gives ready; an untracked file in a scoped directory reaches the PR; a `#` line inside a fence cuts the verification block
**HIGH findings**: 1
**MEDIUM findings**: 2
**Traceability**: skipped (not re-run — cycle 4)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 4 of 5)

#### qa-fix (5b)

- All 4 gate 4 findings fixed (bugs 16, 17, 18 Ready for QA): `command-changed-branch`; `/create-pr` gets the work-item directory only; the bug carry block stages the applied fixes; fenced text in a bug report is ignored.
- Narrowing residue: `shared/resources/pr-readiness.sh` (repeat subject). Move: patch — separate defects; the command check is one test of the end state.
- Found in the adversarial pass and fixed: a first regex for fences could hide a later `Reopened` verification; replaced by a line tracker that keeps the text when a fence never closes.
- Mutations each turned a test red. One (inline backticks) first stayed green; its test case was corrected.
- `ci:fast` green on the LAN server: 10,368 tests, 0 failures, 3 skipped (the first run failed on Prettier formatting). `lint:shell` and `eval:all` green.
- Not edited: the implementation-plan item that says `/create-pr` gets the commit step's scopes (outside what a fix cycle may edit).

**Fixes Applied**: the readiness step checks the branch after its commands; `/create-pr` commits no code; the bug loop stages its applied fixes
**Commit**: `7413bf0c9` (pushed; PR and issue comments posted)

### QA Cycle 5 — 2026-12-31
**Gate Result**: PASS
**Issues Found**: 2 low — an unclosed fence in a bug report turns the fence filter off; one stale sentence in `create-pr`
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 5)
**PR Review**: CONCERNS — 2 open coverage findings ([pr-review.1](./task.394.pr-review.1.open-the-pr-after-review.md)); counts as REQUEST CHANGES, and no cycle is left
**Loop exit**: residual accepted by Lorien Gamaroff on 2026-12-31 (accept-qa-residual)
**Action**: Proceeding to 5c (PR conformance review)

#### qa-fix (5b)

- QA loop re-entry: 1 extra cycles granted; 0 cycle(s) run outside the loop back-filled from disk.
- Approved option: fix all three plus the 2 accepted lows.
- Fixed PC-1, PC-2, PC-3, T394-C5-CR-1 and T394-C5-CR-2 in commit 492d0d670 (pushed).
- T394-C5-CR-1: refused instead of the suggested tail restore, which would have let an unclosed fence hide a real failure.
- Fast gate: `npm run ci:fast` on the LAN server passed (10374 tests, 0 fail, 3 skipped); the first run failed on Prettier only. `lint:shell` clean.
- Mutation proofs: restoring the old fence fallback, and dropping `open_pr` on restore and on pause clear, each turned the new tests red.

### QA Cycle 6 — 2026-12-31

**Gate Result**: CONCERNS
**Issues Found**: 1 medium, 2 low — a bug run stopped before its verification record resumes past it; two new tests claim more than they measure
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (not re-run — cycle 6)
**PR Review**: not run (the gate did not clear)
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached

#### qa-fix (5b)

- QA loop re-entry: 1 extra cycles granted; 0 cycle(s) run outside the loop back-filled from disk.
- Approved option: Lorien Gamaroff, 2026-12-31, "One more cycle": fix all three, run QA and the PR review again, then finalise. No merge.
- T394-C6-CR-1 (bug 19): the resume table counts a bug run's PASS only with its verification record.
- T394-C6-CR-2: the halt test runs the whole HALT block and expects its one push.
- T394-C6-CR-3: both tests renamed to what they measure; the no-PR assertion dropped.
- Mutation proof: making `push-held.sh` keep a late branch local turns the halt test red (both shells).
- Probe: `git grep -F "Verify Cycle"` over the hand-authored skill docs (9 files) — resume contract updated; the others restate cycle numbering or entry templates, not this resume rule. Detector prompt line 231 cites the section: unaffected.

### QA Cycle 7 — 2026-12-31

**Gate Result**: CONCERNS
**Issues Found**: 2 medium — half of the new pause test cannot fail; the new resume condition overlaps two other rows
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (not re-run — cycle 7)
**PR Review**: not run (the gate did not clear)
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached

#### qa-fix (5b)

- QA loop re-entry: 1 extra cycles granted; 0 cycle(s) run outside the loop back-filled from disk.
- Approved option: Lorien Gamaroff, 2026-12-31, "One more cycle": fix both, run QA and the PR review, then finalise. No merge.
- T394-C7-CR-1: the pause test uses a report that passes the linter, asserts the pause commit, and sets `pushRecordCommits: eager`.
- T394-C7-CR-2: the bug-run mid-loop cell requires a `### Verify Cycle` entry.
- Mutation proof: dropping `pause` from the late hold in `push-policy.sh` turns the pause test red (both shells).
- Probe: the edited cell exists only in the resume contract (and its bundled copies).

### QA Cycle 8 — 2026-12-31

**Gate Result**: PASS
**Issues Found**: none
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 8)
**PR Review**: APPROVE — 1 low consistency finding ([pr-review.2](./task.394.pr-review.2.open-the-pr-after-review.md)), no coverage finding
**Carried to 6a**: task.394.pr-review.2.open-the-pr-after-review.md; task.394.open-the-pr-after-review.md (PC-1 fixed: section 3 describes the tree comparison)
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review)

---

## Completion

**Finished**: 2026-12-31T13:25Z
**Final Status**: Completed
**Branch**: `feature/task.394.open-the-pr-after-review`
**PR**: https://github.com/Gamaroff/agent-skills/pull/1120 (open, not merged)
**QA Iterations**: 8
**DoD Summary**: [task.394.dod.1](./task.394.dod.1.open-the-pr-after-review.md) — accepted
**Tracker debt**: none

### Completion Summary

Implemented a readiness step before a PR's first push, `pipeline.openPr: early | late`, `/review-pr --range`, and a bug closing record that can follow the merge. QA took 8 cycles (19 bugs, all closed), with four loop-limit or design halts, each decided by the owner. The default behaviour is unchanged. Accepted by `/finalise` with CI green on the acceptance commit.
