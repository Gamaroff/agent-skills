# Implementation Report: Close the follow-ups from bug 27 and task 360

**Task**: `task.365.bug-27-and-task-360-follow-ups.md`
**Run Number**: 1
**Started**: 2026-12-14 08:15
**Status**: In Progress
**Report format**: 2

---

## Summary

Run `/develop-task` end to end on task 365: make `test:remote` stop when git cannot build its exclude list, bind `DOC_FILE` in the two `/finalise` blocks that use it unset, and correct three over-strong statements in the docs.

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
| Board status        | pending (set in Step 1)                                                    |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done | Branch `feature/task.{id}.*` exists in git                             | Branch created at `06263d2a9` | —                    | 2026-12-14T06:16Z |
| 2. review-task             | ✅ Done | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | READY TO IMPLEMENT 8/10; 1 critical fixed (Phase 1 rescoped to a test) | —                    | 2026-12-14T06:20Z |
| 3. develop                 | ✅ Done | Task status == `Ready for Review`                                      | Inline; 3 phases; all mutations red; gate 9,912 pass, 2 fail already red on develop | —                    | 2026-12-14T08:46Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.{id}.qa.{N}.*.md`; `task.{id}.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.{id}.dod.{N}.*.md`; task `status: accepted`                      |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-14

- Feature branch base: develop — source: recommended (`--defaults`, invoked by develop-next)
- PR target branch: develop — source: recommended (`--defaults`)
- Pipeline mode: standard — source: detector (risk_level absent → ok; phase_count 3, not < 3; single_module false) — Phase 0 run inline, no Agent 3 dispatched
- Skips: none; `develop.defaultMode` and `develop.skippable` unset
- qa-planning gate: skipped (auto — no prompt)
- Questions asked: 0 (`questions[]` empty under `--defaults`)
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Tracker: github, issue #1064 (open). Tracker poller not dispatched; Phase 0 run inline.
- Stale-state note: `develop-next` cleared a stale T358 run state before this run; unrelated to task 365.

### Step 2 — Review — 2026-12-14

- review-task invoked in pipeline mode: output "Comprehensive report" — required for pipeline audit trail; Step 8.5 auto-answered "Yes, apply all critical + important fixes"; Step 9 auto-answered "Yes, fixes complete" — pipeline proceeds autonomously.
- Review report: `docs/tasks/task.365.bug-27-and-task-360-follow-ups/task.365.review.1.bug-27-and-task-360-follow-ups.md` — READY TO IMPLEMENT, 8/10.
- Planned promoted to Ready for Development by review-task.
- Review pre-pass Agents B and C not dispatched; both passes ran inline. Independent review did not run for them.
- Phase 1 rescoped (Critical): the exclude-list check already exists in `scripts/lib/sync-worktree.sh` since task 363 (PR #1061). Phase 1 is now a characterization test through `run.sh`, mutation-proven against the two existing checks. If that test is red on the unmodified tree, stop and report it.
- Reviewed document committed: `committed` (`9aeb6ddfc`). The plan file's edits are not in that commit (the helper commits only the document and its report); they ride a later commit.
- Review outcome comment: posted by review-task (stage `review-task-1`); the orchestrator did not post a second one.
- work-started: board moved Todo → In Progress; pipeline-start comment posted (Step 1).

### Step 3 — Develop — 2026-12-14

- Plan file found: `docs/tasks/task.365.bug-27-and-task-360-follow-ups/task.365.plan.bug-27-and-task-360-follow-ups.md` — included as implementation context for /develop (it was rewritten in Step 2 and is read fresh this run).
- Pre-develop surface map: 8 files identified in `scripts/lib`, `scripts/remote-test`, `skills/finalise`, `tests`, `evals/shared/tests`, `docs/contributing`, `CHANGELOG.md`. Built from direct reads, no Explore subagent dispatched; independent review did not run.
- Step 3 inline — /develop not invoked: the plan names every hunk and the surface map is complete, which is the inline path's two-fact precondition. **Process note:** both entries above were written after the work began, not before it. The precondition held on the facts; the order was wrong.
- Always-load files read in Phase 0 (3 files); no conflicts found.
- Phase 1 (test only): `tests/test-remote-runner.test.js` — one characterization test through `run.sh` (stubbed `git` exits 128 on `ls-files`). It was green on arrival, as the review expected, so it was mutation-proven: dropping the `|| { … return 1; }` in `scripts/lib/sync-worktree.sh` → red (status assertion); `|| exit 1` → `|| true` in `run.sh:319` → red. Both put back, `git diff` on `scripts/` clean after each.
- Phase 2 (test first): population test + two executed-block tests under bash and zsh (5 tests) — red on the unmodified SKILL.md, then `DOC_FILE=` bound in the `PRIOR_DOD` block and the Step 7.3 block. Mutation-proven: remove either binding → 3 red each; `|| true` → `|| echo 0` → 2 red (the one-number assertion). All put back.
- Phase 2 anchors: the task's `:347` and `:2059` are the blocks' opening-fence lines, which is also what the population test reports. Step 2 had wrongly "corrected" them to `:349` / `:2060`; reverted in the task, plan and review report (the review report carries a correction note).
- Phase 3: wording in `scripts/remote-test/run.sh` (exit 32), `docs/contributing/testing-remote.md` (`--unlock` gap, both `--prune-images` passages), `skills/finalise/SKILL.md` (HALT reason + `--bug` paragraph; the HALT's opening words kept), `CHANGELOG.md` (task 360's entry corrected — it is still under `[Unreleased]` — plus one `Fixed` and one `Changed` entry for this task). The "7.7 passes when the run binds the parent's stem" claim is from QA T360-QA-6 (task 360), not re-run here.
- `prettier --write` applied to the new test file (additions only: 158 insertions, 0 deletions). `npm run bundle` changed nothing; `bundle:check` 130 skills, 0 problems.
- Remote gate (`CI=true npm run test:remote`, CI-parity container on the LAN server), four runs. Run 0: my foreground call hit my own 590 s `timeout` (exit 143), killed. Run 1: 4 failures. One was mine: the existing 8.3 test found its block by `BUG_STATUS="{` from the top of the file, and my new Step 7.3 block now has that string too. It passed locally only because I had run just the `task.365` tests. Fixed by searching from the Step 8 heading; the whole `finalise-bug-mode.test.mjs` file then passed locally, 111 of 111. Run 2: hit the runner's 30-minute ceiling (exit 124), no failure before the cut; the server was slower than run 1's 22 minutes. Run 3, limit raised to 60: 9,917 tests, 9,912 pass, 2 fail.
- The two remaining failures are in `tests/test-colab-runner.test.js` ("a session name has one lock per store file…", "the suite script runs npm in the synced tree…"), a file this task does not touch. They pass locally, and fail on the server on every run. **Baseline:** the same gate on a clean `origin/develop` worktree (`06263d2a9`) gave 9,911 tests, 9,906 pass, the same 2 fail. So they are already red on `develop` on the server, and this task adds 6 tests, all passing. Cause not investigated; the file was last changed by task 367 (#1071).
- Also run: `npm run lint:shell` clean; `npm run validate -- skills/finalise` passes; `changelog-cites.sh task.365` exits 0.
- Task document set to `ready-for-review`; develop Change Log rows added; success criteria ticked except "each mutation … recorded in the QA report", which is QA's to write.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 2: review-task passed `blocking=1` (its critical count) to the tracker comment, so the posted lead says "Some things need answering before work can start" although the one critical finding was fixed in the same run. Cosmetic; the comment body states the fix. Not changed.
- Step 3: `tests/test-colab-runner.test.js` has 2 tests red on `origin/develop` on the LAN server (pass locally). Not caused by or fixed in this task. Needs its own bug or task; see the Step 3 Decisions Log entry for the evidence.
- Step 3: the inline-path preconditions were logged after the work began, not before. Facts held; order was wrong.
- Step 1: the report's Step 1 row was edited with `sed -i`, which the user's global rules prefer to avoid (Edit tool only). The result was read back and linted clean.

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.365.bug-27-and-task-360-follow-ups
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
