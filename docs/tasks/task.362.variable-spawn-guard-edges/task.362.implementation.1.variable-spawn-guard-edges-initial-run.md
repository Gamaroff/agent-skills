# Implementation Report: Close three edges of the variable-command spawn guard

**Task**: `task.362.variable-spawn-guard-edges.md`
**Run Number**: 1
**Started**: 2026-12-15 17:32
**Status**: In Progress
**Report format**: 2

---

## Summary

Widen the variable-command spawn guard to template-literal commands, read one options argument, and make its stdio calibration discriminate (task 358 gate 5 follow-ups).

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
| Tracker Issue       | #1055 (GitHub)                                                             |
| Board status        | work-started → transitioned ✅                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.362.*` exists in git                              | Branch created at `ed587fd7a` | —                    | 2026-12-15T17:33Z |
| 2. review-task             | ✅ Done    | `task.362.review.{N}.{name}.md` exists (or skip logged)                | review.1 — READY TO IMPLEMENT 8/10; Planned → Ready for Development | —                    | 2026-12-15T17:35Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | 1 iteration (inline); fast gate 9961/0 | —                    | 2026-12-15T17:59Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.362.qa.{N}.*.md`; `task.362.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.362.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-15

- Dispatched by `/develop-next` (item T362, source task-registry) with `--defaults`.
- Feature branch base: develop — source: recommended (auto-answered by `--defaults`)
- PR target branch: develop — source: recommended (auto-answered by `--defaults`)
- Mode: standard — source: detector (Phase 0 run inline, no Agent 3: risk_level absent → risk_ok true; phase_count 3 → not < 3; single_module true → standard)
- Skips: none. Refused flags: none. Questions asked: 0 (`--defaults`, no conflict).
- qa-planning gate: skipped (auto — no prompt)
- Status at start: Planned — Step 2 `/review-task` validates and promotes.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Wireframe: none (`ui.wireframeMap` unset).
- Branch: `feature/task.362.variable-spawn-guard-edges` from `develop` (pushed with tracking). Report stashed before branch creation, restored after.
- Lock written at current_step 2; resolved answers persisted.
- Tracker: work-started comment posted on #1055; GitHub board: work-started → transitioned. Priority-default block not run (task carries priority Low from create-task).

### Step 2 — review-task — 2026-12-15

- review-task invoked; output: Comprehensive report (pipeline default). Step 8.5 auto-answered "Yes, apply all critical + important fixes"; Step 9 auto-answered "Yes, fixes complete".
- Review report: docs/tasks/task.362.variable-spawn-guard-edges/task.362.review.1.variable-spawn-guard-edges.md — READY TO IMPLEMENT, 8/10, 0 Critical / 3 Important / 2 Optional, all applied.
- Planned promoted to Ready for Development by review-task.
- Assumed (not confirmed): a template starting with `` `git `` stays the direct-call scan's.
- Pre-pass agents B/C not dispatched; passes performed inline — independent pre-pass review did not run.
- Tracker key unchanged (#1055) — no work-started re-fire. Review outcome comment skipped — review-task reported posted (stage review-task-1).
- Reviewed document committed: committed (`770881352`).

### Step 3 — develop — 2026-12-15

- Pre-develop surface map: 2 files identified in shared/resources/tests — `git-output-bounded.test.mjs` (the guard: VARIABLE_SPAWN 438, stripComments 484, numericNames 626, hasLiteralBound 651, lastOptionValues 669, ignoresStdio 695, unboundedVariableSpawns 702, calibration 732–955, live scan 975) and `jira-sync-card-summary.test.mjs` (template execSync at 943, 977). Mapped inline from the Step 2 reads, no Explore dispatch: the surface is two named files (independent mapping did not run).
- Plan file found: docs/tasks/task.362.variable-spawn-guard-edges/task.362.plan.variable-spawn-guard-edges.md — included as implementation context for /develop. Its Phase 1 calibration uses `` `git log ${x}` `` templates; superseded by the reviewed task: a `` `git `` template stays the direct-call scan's, so the calibration uses a non-git command and adds a git-template ownership case.
- Step 3 inline — /develop not invoked: plan file plus surface map cover every hunk of a two-file, test-only change.
- Fast gate precondition: `ci:fast` is defined.
- Each phase calibration-first: Phase 1 test red before the matcher change ("a template with an interpolation and no bound"); Phase 2 test red before the reader change ("the bound sits in an argument Node ignores").
- Widened matcher found exactly the two expected tracked calls (`jira-sync-card-summary.test.mjs:943`, `:977`); both bounded with `maxBuffer: 64 * 1024 * 1024`. No tracked call has two object-literal arguments (live scans green).
- Mutation proofs (each reverted with the file-edit tool and the suite re-run green after): M1 `ignoresStdio` → old text match: all 5 stdio refusal cases red (probe, one line per case), and the control `{ 'stdio': 'ignore', cwd }` red too; M2 old backtick-skipping matcher → "a template with an interpolation and no bound"; M3 drop the one-options rule → "the bound sits in an argument Node ignores", and probed alone the stdio and direct-git second-argument cases each read 0 (want 1); M4 drop the `git` exclusion → "a git template is left to the direct-call scan"; M5 every template variable → "a template with no interpolation is a literal command"; M6 drop escape handling → "an escaped \${ is not an interpolation".
- `prettier --write` applied to the guard file; `prettier --check` on both .mjs files clean.
- Fast gate (`npm run test:remote` → ci:fast on the LAN server): TEST_EXIT=0, 9961 pass, 0 fail.
- Loop audit performed inline (no Explore dispatch — independent audit did not run): status ready-for-review, 12/12 implementation-plan items ticked, 3/3 phases → exit loop after iteration 1.
- CHANGELOG placement: bullets below the first release heading 1026 → 1026; the new entry sits under `## [Unreleased]` → ### Fixed.
- Development completion comment posted to github issue 1055 (develop-complete: posted).

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.362.variable-spawn-guard-edges
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
