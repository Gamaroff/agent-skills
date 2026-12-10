# Implementation Report: finalise bug-path follow-ups from task 359

**Task**: `task.360.finalise-bug-path-follow-ups.md`
**Run Number**: 1
**Started**: 2026-12-10 20:15
**Status**: In Progress
**Report format**: 2

---

## Summary

First run. Closes the four `/finalise` bug-path follow-ups recorded by task 359's gate 5.

---

## Pipeline Configuration

| Setting             | Value                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Feature branch base | develop                                                                                                                                                      |
| PR target           | develop                                                                                                                                                      |
| qa-planning gate    | skipped (auto)                                                                                                                                               |
| Task risk level     | not set                                                                                                                                                      |
| Pipeline mode       | standard                                                                                                                                                     |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Board status        | In Progress ✅                                                                                                                                                     |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done | Branch `feature/task.360.*` exists in git                             | Existing branch used, at `207e5a99e`; pushed to origin | —                    | 2026-12-10T20:16Z |
| 2. review-task             | ✅ Done | `task.360.review.{N}.{name}.md` exists (or skip logged)               | Skipped — already reviewed (`task.360.review.1`) | —                    | 2026-12-10T20:16Z |
| 3. develop                 | ✅ Done | Task status == `Ready for Review`                                      | 12/12 plan items; fast gate green on the second run | —                    | 2026-12-10T20:53Z |
| 4. create-pr               | ✅ Done | PR URL; issue comment posted                                           | PR #1060: https://github.com/Gamaroff/agent-skills/pull/1060 | —                    | 2026-12-10T20:54Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.360.qa.{N}.*.md`; `task.360.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 3 cycles, PASS 100, PR review APPROVE | — | 2026-12-10T21:35Z |
| 7. finalise                | ✅ Done | `task.360.dod.{N}.*.md`; task `status: accepted`                      | Accepted; CI green on the acceptance commit; issue closed, board Done | —                    | 2026-12-10T21:59Z |
| 8. commit-changes          | ✅ Done | All artifacts committed and pushed                                     | Report only; the acceptance files went out at Step 7 | —                    | 2026-12-10T22:00Z |

---

## Decisions Log

### Pipeline Startup — 2026-12-10

- Feature branch base: develop — source: asked
- PR target branch: develop — source: asked
- qa-planning gate: skipped (auto — no prompt)
- Mode: standard — source: detector. Phase 0 ran inline, no subagents: `risk_level` absent, 3 phases, one module judged false (two skills are touched).
- Input `360` resolved as task.360 (a bare number is a task id first).
- Always-load files resolved: 3 files — coding-standards.md, tech-stack.md, source-tree.md
- The run is in the linked worktree `.worktrees/task-360`. The worktree had no `.agents/skills` link, so `npm ci` was run; its `prepare` step created the link.
- The branch already existed in this worktree, cut from develop and holding the review commit, so `/create-branch` had nothing to create and was not invoked. No stash was taken.
- The lock-collision block was not run: this worktree's `.claude/state` was empty, so there was no lock to collide with.

### Steps 1–2

- Signal work started: comment `posted`; GitHub board `Todo → In Progress` (verified). Priority was already `P2 Medium`, so the default was not applied.
- review-task skipped — task status is `Ready for Development` and a review report exists at `task.360.review.1.finalise-bug-path-follow-ups.md`. Its `reviewed_blob` equals the document's current blob (`1796a2c3e`).
- Reviewed document committed: already-committed (`207e5a99e`). Review notice comment: `posted`.

### Step 3 — develop

- Plan file found: task.360.plan.finalise-bug-path-follow-ups.md — included as implementation context for /develop
- Pre-develop surface map: 5 files identified in finalise, develop-bug and their tests (`skills/finalise/SKILL.md`, `skills/develop-bug/references/develop-bug-step-7-close-bug.md`, `evals/shared/tests/finalise-bug-mode.test.mjs`, `shared/resources/tests/finalise-6a-registry-staging.test.mjs`, `CHANGELOG.md`). Inline fallback: the review's two pre-pass agents had already mapped the surface, so no independent Explore pass ran.
- Searched for other tests that pin the 7.4 call text (`{document-path}`, the `not-a-lifecycle-status` row): none reads it from finalise's 7.4.
- Step 3 inline — /develop not invoked: the plan names every hunk.
- Red first: 15 cases failed on the unchanged skill. Then 7 behaviours were removed in two rounds, and only the tests that hold each one went red (table in the task's Implementation Summary).
- Loop audit, done inline (no independent subagent): status Ready for Review, 12/12.
- Fast gate (`npm run test:remote`, LAN server): 9754 pass, 0 fail, 3 skipped. CHANGELOG entry sits under `[Unreleased]`, above the first release heading.

### Step 4 — create-pr

- Staging scope: the task directory, `CHANGELOG.md`, `evals/shared/tests`, `shared/resources/tests`, `skills/develop-bug/references`, `skills/finalise`. No untracked file was out of scope.
- `/commit-changes` and `/create-pr` were followed from this worktree's own `skills/` copies, not loaded through the Skill tool, which resolves to the main checkout.

### Steps 5–6 — QA loop

- Gate 3 left the loop by route 2b: its one LOW finding (T360-QA-6) is carried, not fixed.
- PR review: conformance lens only, over all 23 files. `ready-for-merge`: `stage-disabled`.
- The commit message file failed to update a second time in cycle 3. It was checked before the commit, so no wrong message was used.

### Step 7 — finalise

- Task completed. `status: accepted` in the acceptance commit `844959a50`, which also carries the 5c review report.
- DoD summary: `docs/tasks/task.360.finalise-bug-path-follow-ups/task.360.dod.1.finalise-bug-path-follow-ups.md`
- CI reading 1: SUCCESS after one re-run @ `8e66c41c6799`. CI reading 2: SUCCESS @ `844959a50d21` (6 checks).
- DoD body posted to PR — comment URL: https://github.com/Gamaroff/agent-skills/pull/1060#issuecomment-7601872004. Canonical summary: https://github.com/Gamaroff/agent-skills/pull/1060#issuecomment-7601871313
- Completion comment on issue #1051: `posted`. The Document link already pointed at `develop`, so it was not rewritten.
- GitHub Issue #1051 — close: CLOSED ✅ (read back with `gh`, not by the poller subagent).
- GitHub Issue #1051 — board: done → already (the close had moved the card to Done).
- The first reading 2 poll was stopped and restarted without its tree-equivalence option, which can run the full suite on this laptop. No local suite had started.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **Step 3, fast gate run 1 was red** (1 of 9757): `tests/bundle-comment-origin.test.js` §2. A comment in the new test code named `registry-tick.js` by its full shared path, which the bundler reads as a dependency. Fixed by using the bare filename. The triage was done inline from the log, not by a subagent.
- **Step 3, process slip:** the new block in `finalise-6a-registry-staging.test.mjs` was appended with a quoted shell heredoc instead of the file-edit tool, against the file-write rules. The content was checked afterwards and is intact. Every later edit used the file-edit tool.
- **QA cycle 1, process slip:** commit `5c00896ef` was made and pushed with the first commit's message (details in the QA Cycle 1 entry). Not rewritten; the PR comment names the mistake.
- **Step 7, CI reading 1 was red on its first attempt** (run 48652738858): `lockctl take is atomic: of eight simultaneous takes exactly one wins` had two winners. The PR does not touch that code, and the one permitted re-run passed. It is a real defect, not a flake: `scripts/remote-test/lockctl.sh` relies on an atomic `mkdir`, and `task.320.qa.1` measured more than one winner in 259 of 300 rounds on uutils coreutils 0.10.0. No bug or task was found for it. Recorded on observation #223.
- **Step 7, no task list:** `/finalise` Step 0 asks for one through `TaskCreate`, which this session does not have.
- **Carried, not fixed:** T360-QA-6 (low), and the 7.3 `status-history.js` block in `/finalise`, which reads an unbound `$DOC_FILE` (pre-existing).

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-10
**Gate Result**: PASS (100/100)
**Issues Found**: 2 low — a test helper nothing calls; a test comment and title describing a run this change refuses
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

**Fixes Applied**: removed the unused `tick74Block` helper; reworded the QA-5 comment and test title to say 7.4 and 6a are run by hand with a stale `DOC_KIND`. Assertions unchanged.
**Fast gate**: green on the LAN server (9757 tests, 9754 pass, 0 fail, 3 skipped).
**Commit**: `5c00896ef`. It carries the first commit's message by mistake: the write of the new message file failed and the commit ran in the same batch. The branch was already pushed, so it was not rewritten (that needs a force-push). The change itself is this cycle's fix, gate 1 and QA report 1.

### QA Cycle 2 — 2026-12-10
**Gate Result**: PASS (100/100)
**Issues Found**: 3 low — the CHANGELOG and SKILL.md misstated what a general bug run without `--bug` used to do (it stopped at Step 0b, never reaching `accepted`); the 7.4 table said the registry is never at fault
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 2)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)

**Fixes Applied**: both cases stated in the CHANGELOG, the `--bug` paragraph, the develop-bug Step 7 reference, the `KIND_CASES` comment, the task document and the PR body. The HALT text now says a story or task run can never finish on a bug report. Both 7.4 tables name an unreadable registry as a cause, and both HALT messages point at stderr without guessing.
**Fast gate**: green on the LAN server (9757 tests, 9754 pass, 0 fail, 3 skipped).
**Commit**: `8b07fd62e`

### QA Cycle 3 — 2026-12-10
**Gate Result**: PASS (100/100)
**Issues Found**: 1 low — T360-QA-6: "could never finish" is too strong; the 7.7 guard passes when a task run binds the parent's stem
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 3)
**PR Review**: APPROVE — `task.360.pr-review.1.finalise-bug-path-follow-ups.md`; 1 low finding (PC-1, the Motivation repeats the T360-QA-6 claim), fixed in the task document
**Carried to 6a**: the PR review report and the task document
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 3 with HIGH 0 for cycles 2 and 3; all 1 open findings are LOW and are carried to the gate's recommendations.future by id (T360-QA-6). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Proceeding to 5c (PR conformance review)

---

## Completion

**Finished**: 2026-12-10T22:00Z
**Final Status**: Completed
**Branch**: feature/task.360.finalise-bug-path-follow-ups
**PR**: https://github.com/Gamaroff/agent-skills/pull/1060
**QA Iterations**: 3
**DoD Summary**: `docs/tasks/task.360.finalise-bug-path-follow-ups/task.360.dod.1.finalise-bug-path-follow-ups.md`
**Tracker debt**: none

### Completion Summary

Implemented the four `/finalise` bug-path follow-ups from task 359. A bug report run without `--bug` now HALTs before any agent runs or anything is written. The Step 7.4 registry calls refuse a placeholder or an empty path and HALT on a non-zero engine exit. The 7.4 tables and the `develop-bug` Step 7 reference say the same. QA took 3 cycles, all PASS: cycles 1 and 2 fixed five low findings, and cycle 3 carried one (T360-QA-6). The PR review approved. The PR is open and not merged.
