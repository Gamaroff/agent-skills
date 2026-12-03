# Implementation Report: CI skip guard: task 324 residuals and is_docs under zsh

**Task**: `task.339.ci-skip-guard-residuals-and-zsh.md`
**Run Number**: 1
**Started**: 2026-12-03 12:28
**Status**: In Progress
**Report format**: 2

---

## Summary

Close task 324's three accepted QA residuals (QA-27..29) in the CI skip guard and make `is_docs` agree with bash under zsh in both classifier templates.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | low                                                                        |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Board status        | N/A (no issue linked)                                                      |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done | Branch `feature/task.{id}.*` exists in git                             | Branch created at `0da60eb1f` | —                    | 2026-12-03T12:29Z |
| 2. review-task             | ✅ Done | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | READY TO IMPLEMENT 8/10; 3 Important + 1 Optional fixed; Planned → Ready for Development (`0b5b01738`) | —                    | 2026-12-03T12:31Z |
| 3. develop                 | ✅ Done | Task status == `Ready for Review`                                      | Inline, 1 iteration; fast gate 9473 tests / 0 fail (2nd run, after Prettier); `da218106d` | —                    | 2026-12-03T12:52Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.{id}.qa.{N}.*.md`; `task.{id}.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.{id}.dod.{N}.*.md`; task `status: accepted`                      |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-03

- Invoked by develop-next (autonomous, `--defaults`); roadmap item T339.
- Phase 0 run inline (no 0a-parallel subagents): document path given explicitly; no tracker issue (`github_issue` absent).
- Lite-mode inputs derived inline: risk_level=low, phase_count=3, single_module=true → PIPELINE_MODE=standard (phase_count not < 3).
- Feature branch base: develop — source: recommended (`--defaults`)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector; skips: none; refused: none; questions asked: 0
- qa-planning gate: skipped (auto — no prompt)
- Status at start: Planned — Step 2 `/review-task` will validate and promote.
- Branch: `feature/task.339.ci-skip-guard-residuals-and-zsh` cut from `develop` at `0da60eb1f` and pushed; created inline with `git checkout -b` + `git push -u` (the `/create-branch` naming rule for a task off `develop`) rather than by loading the skill. Report stashed before and restored after.
- No tracker issue linked — 0c-reg work-started signal skipped.
- review-task output: Comprehensive report — required for pipeline audit trail. Step 8.5 auto-answered "Yes, apply all critical + important fixes"; Step 9 auto-answered "Yes, fixes complete". Planned promoted to Ready for Development by review-task.
- Review report: docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.review.1.ci-skip-guard-residuals-and-zsh.md (pre-pass agents B/C not dispatched; passes run inline — independence loss recorded in the report).
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md

### Step 3 — Develop

- Plan file found: docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.plan.ci-skip-guard-residuals-and-zsh.md — included as implementation context.
- Pre-develop surface map: done inline during Step 2 (anchors at `check-ci-skip.mjs:56,618-622,730-757`, `classify-changes.sh:74`/`:44`, test helpers `wf`/`withSibling`/`withStepEnv`, zsh probe pattern `command -v`).
- Step 3 inline — /develop not invoked: the plan names every hunk and the surface map was taken at review; the Task Completion Checklist items are met below.
- Phase 1: `walk(n, parentKey)`; any-case only when `parentKey === "env"`; `NOT_THE_NAME` message for a named non-exact key outside the any-case match.
- Phase 2: `LIMITS` entry + runbook sentence under "What the guard promises".
- Phase 3: `[ -z "${ZSH_VERSION:-}" ] || emulate -L sh` as the first line of `is_docs`, both templates (bodies identical — `diff` of the two function bodies is empty). Chosen over a file-level `emulate sh` because `-L` keeps it out of a caller that sources the file; a test pins that the caller's `shwordsplit`/`noglob`/`globsubst` are unchanged.
- Mutations (all on scratch copies via `CHECK_CI_SKIP_GUARD`, or edit-and-restore on the templates): drop `isEnvMap &&` → "a lower-case pattern name as a with: input of a sibling step passes" red; `MISSPELT` for every non-exact key → "DOCS_PATTERNS-x … not told to use upper case" red; `isEnvMap = false` → "still refused" + existing "spelt in any case" red; drop the `LIMITS` entry → "limits … Linux or macOS" red; remove the zsh guard → the zsh test red in both suites.
- Probe re-run (task 324 plan entries 0–1, scratch record): `totals {executed 48, reproduced 0, escaped 0}`; each `is_docs` entry `overblocked 0` (task 324's record: 4 each).
- CHANGELOG placement check: bullets below the first release heading 1015 at merge base and now — placement ok.
- ShellCheck (`npm run lint:shell`): clean.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 3, fast gate run 1 (`npm run test:remote`): exit 1 on `prettier --check` — 3 test files unformatted. Fixed with `prettier --write`; run 2: 9473 tests, 9470 pass, 0 fail, 3 skipped, exit 0.
- Commits in Steps 2–3 made with `git commit` directly rather than via `/commit-changes` (conventional messages, explicit paths staged).

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.339.ci-skip-guard-residuals-and-zsh
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
