# Implementation Report: Let colab-workstation install a choice of agent CLIs

**Task**: `task.369.colab-agent-cli-choice.md`
**Run Number**: 1
**Started**: 2026-12-14 13:03
**Status**: In Progress
**Report format**: 2

---

## Summary

Replace the agy-only `--install-agy` path in colab-workstation with an agent table (agy, claude, codex) chosen by `--agent` or `colab.agents`, and have the skill ask which to install when none is configured.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | feature/task.369.colab-agent-cli-choice                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | Medium                                                                     |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Tracker Issue       | #1074 (GitHub)                                                             |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.{id}.*` exists in git                             | Existing authoring branch at `221f3cd7d`; pushed with upstream | —                    | 2026-12-14T13:04Z |
| 2. review-task             | ✅ Done    | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | Skipped — already reviewed (review.1) | —                    | 2026-12-14T13:04Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline from plan; 12 files, 13 tests; gate: 2 pre-existing unrelated failures | `.summaries/step-3-test-triage-1.json` | 2026-12-14T13:41Z |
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

- Feature branch base: feature/task.369.colab-agent-cli-choice — source: asked; the branch already holds the task, plan and review docs (one commit ahead of develop, unpushed)
- PR target branch: develop — source: asked
- Mode: standard — source: detector (computed inline, no Agent 3 dispatch: risk_level Medium → risk_ok false; 5 phases; multi-file scope)
- Skips: none — source: none
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 run inline (no subagent fan-out): document resolved directly at `docs/tasks/task.369.colab-agent-cli-choice/`; tracker GitHub issue #1074
- Previous-run check: branch exists (authoring branch), no PR, no implementation report, no lock or halt snapshot → fresh start
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Questions asked: Q1 (branch base) → feature/task.369.colab-agent-cli-choice; Q2 (PR target) → develop

### Step 1 — create-branch

- The feature branch already existed (authoring branch, checked out, contains origin/develop); /create-branch's "branch already exists → switch to it" path, the user's Q1 answer naming it. Pushed with `-u` to origin.
- Implementation report stashed before and restored after.
- Lock written at current_step 2 with the resolved answers.
- Tracker comment (work-started): posted. GitHub board: work-started → transitioned (In Progress). Priority default block not run (ensure-task-github-issue sets the board Priority at creation; not re-checked this run).

### Step 2 — review-task

- review-task skipped — task status is `Ready for Development` and review report exists at `task.369.review.1.colab-agent-cli-choice.md`
- Reviewed document committed: already-committed (`221f3cd7d`, stamp `3239c411`)
- Skip notice posted to #1074 (stage review): posted

### Step 3 — develop

- Plan file found: docs/tasks/task.369.colab-agent-cli-choice/task.369.plan.colab-agent-cli-choice.md — included as implementation context
- Pre-develop surface map: 5 core files (inline fallback, no Explore dispatch — the plan names every file and line): bootstrap.sh, resolve-colab-config.sh, dev-up.sh, SKILL.md, colab-workstation.test.js; plus 6 doc files and skills-config.yaml from the task's § 7. Independence loss recorded: the map was made by the implementer.
- Step 3 inline — /develop not invoked: the plan names every hunk and the surface map was recorded; the Task Completion Checklist items are discharged below.
- Deviation: no `npm prefix -g` fallback for codex (binary must be on PATH or in /root/.local/bin; else die naming it).
- Deviation: dev-up checks names right after argument parsing, before token/preflight/ssh.
- Test isolation: bootstrap tests hide host `agy`/`claude`/`codex` from PATH (this laptop has `/usr/bin/claude` and `/usr/bin/codex`, which made cases 1 and 5 skip the stub installer on the first run).
- Tests: 13 new cases; colab-workstation.test.js 32/32, with tests/test-colab-workstation.test.js 73/73; also CI=true. 10 mutations + the second-layer case each red, all restored (list in the task's Implementation Summary).
- shellcheck -S warning clean; quick_validate pass; bundle + bundle:check pass (130 skills, 0 problems); catalog unchanged (description truncated there).
- Fast gate iter 1 (npm run test:remote): red on prettier for the test file only; formatted, re-run.
- Fast gate iter 1 re-run: TEST_EXIT=1, triage 0 real / 0 flaky / 2 unrelated (`.summaries/step-3-test-triage-1.json`). Both in `tests/test-colab-runner.test.js` hard-code the `agent-skills` checkout basename; the container's checkout is `/work`. Reproduced on origin/develop from a worktree named `work` (2/2 fail), so pre-existing and not caused by this change. Proceeding.
- Task status → Ready for Review; Change Log row written (inline path); CHANGELOG cites (task 369).

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 3: `npm run test:remote` is red on develop itself — two tests in `tests/test-colab-runner.test.js` (`:1295`, `:1660`) assume the checkout directory is named `agent-skills`; the remote container checks out to `/work`. Not caused by this task; needs its own bug.

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: {populated after Step 1}
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
