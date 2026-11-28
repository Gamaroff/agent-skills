# Implementation Report: One engine writes the roadmap tick

**Task**: `task.337.roadmap-tick-engine.md`
**Run Number**: 1
**Started**: 2026-11-28 15:27
**Status**: In Progress
**Report format**: 2

---

## Summary

Extract the roadmap tick into one idempotent `roadmap-tick.js` engine and move the develop-next Step 4 and develop-batch Step 3.5 roadmap arms onto it.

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
| Tracker Issue       | #972 (GitHub)                                                              |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.337.*` exists in git                             | Branch `feature/task.337.roadmap-tick-engine` created at `57c075645`, pushed | —                    | 2026-11-28T15:28Z |
| 2. review-task             | ✅ Done    | `task.337.review.{N}.{name}.md` exists (or skip logged)               | `task.337.review.1.roadmap-tick-engine.md` — READY TO IMPLEMENT 8/10; 1 Critical + 5 Important fixed; Planned → Ready for Development | —                    | 2026-11-28T15:33Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline; `roadmap-tick.js` + 19 tests; 4 mutations proved; fast gate 9071/0 (run 2, after a Prettier fix) | —                    | 2026-11-28T15:57Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.337.qa.{N}.*.md`; `task.337.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.337.dod.{N}.*.md`; task `status: accepted`                      |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-11-28

- Invoked by `/develop-next` (roadmap item T337, source: roadmap) with `--defaults` — autonomous run.
- Feature branch base: develop — source: recommended (on `develop`; `--defaults`)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector (risk_level: medium → not lite)
- Skips: none — source: none
- Upfront questions asked: 0 (`pipeline-answers.js` returned `questions: []`; `--defaults`, nothing in conflict)
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 run inline (no 0a-parallel subagents): path supplied directly by the selector; lite-mode inputs derived from the document (risk_level medium, 3 phases, multi-module) → standard.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Task status `planned` at start — Step 2 (`/review-task`) validates and promotes.
- Wireframe: `ui.wireframeMap` unset — 0c-wire skipped.
- Branch: `feature/task.337.roadmap-tick-engine` (from `develop` at `57c075645`). Implementation report stashed before branch creation, restored after.
- review-task invoked (Planned, no report). Output format: Comprehensive report — required for pipeline audit trail. Step 8.5 auto-answered: Yes, apply all critical + important fixes. Step 9 auto-answered: Yes, fixes complete. Pre-pass Explore agents not dispatched — checks run inline (independence loss).
- Review report: docs/tasks/task.337.roadmap-tick-engine/task.337.review.1.roadmap-tick-engine.md. Critical fixed: the `already` predicate "a Change Log row names PR #n" was falsified on the real roadmap (T238/PR #770 matches 2 rows) → engine-written lead. Planned promoted to Ready for Development by review-task.
- Tracker key unchanged at Step 2 (972). Review outcome comment posted by review-task (`review-task-1`: posted) — Step 2 orchestrator comment skipped (one event, one writer).
- Tracker: work-started comment `posted`; GitHub board: work-started → transitioned (now `In Progress`, re-read `already`). Priority-default block not run (issue already carries a priority on creation; non-blocking).

### Step 3 — Develop

- Plan file found: `task.337.plan.roadmap-tick-engine.md` — included as implementation context.
- Pre-develop surface map (inline, no Explore subagent): `shared/resources/registry-tick.js` (`locateSelector`, exports), `skills/develop-next/scripts/select-next.mjs` (`parseRoadmap`), `skills/develop-next/SKILL.md` Step 4 roadmap arm and Step 0.1 b, `skills/develop-batch/SKILL.md` Step 3.5, tasks 335/336, `CHANGELOG.md`.
- Step 3 inline — `/develop` not invoked: the plan names every hunk, and the session already held the surface.
- Engine: `shared/resources/roadmap-tick.js` (CommonJS, pure core `tickRoadmap(text, opts, parseRoadmap)` + thin CLI). Beyond the task's reason list it adds `would-complete` (`--check` in the crash state) and `self-check-failed` (the built text must read back as `already`, else nothing is written) — both exit as their families do.
- `{detail}` in the develop-next block is single-quoted, not double: a detail carrying a backticked merge SHA would otherwise run as a command substitution.
- Tests: `shared/resources/tests/roadmap-tick.test.mjs`, 19 tests, green; `registry-tick.test.mjs` 98/98 unchanged; develop-next/develop-batch protocol + step-isolation 72/72.
- Mutations (each reverted after): drop the `already` check → 11 red (incl. re-tick); fill columns by position → 9 red (incl. the column-order control); `upsertChangeLog` → 5 red (incl. two-column); detect by `PR #n` instead of the lead → 4 red (incl. the `:257`-shape test and re-tick).
- Fast gate (`CI=true npm run test:remote`, .249): run 2 green — 9071 pass, 0 fail. CHANGELOG placement block: ok (987 = 987 bullets below the first release heading).
- Change Log row "Implemented — …" written inline (one row); status → ready-for-review.
- Development completion comment posted to github issue 972 (`posted`).
- Integration test first asserted every old Change Log row had two cells; one existing row (`T92`) holds pipes inside a code span, so the assertion was narrowed to: header and appended row two cells, exactly one line added, only two lines differ.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **Fast gate run 1 failed on `prettier --check`** (3 files: `registry-tick.js`, `roadmap-tick.js`, `roadmap-tick.test.mjs`). The background task reported exit 0 because the command ended in an `echo`; the log's `✗ npm run ci:fast failed (exit 1)` line was the evidence. Fixed with `prettier --write`, re-bundled (`bundle:check` clean), re-ran the gate with the exit status propagated.

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.337.roadmap-tick-engine
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
