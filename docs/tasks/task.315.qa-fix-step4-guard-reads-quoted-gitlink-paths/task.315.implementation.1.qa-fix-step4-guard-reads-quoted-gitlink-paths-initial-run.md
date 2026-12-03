# Implementation Report: qa-fix Step 4 guard reads quoted gitlink paths

**Task**: `task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths.md`
**Run Number**: 1
**Started**: 2026-12-03 14:15
**Status**: In Progress
**Report format**: 2

---

## Summary

Read the qa-fix Step 4 gitlink listing NUL-delimited so a clean gitlink at a C-quoted path (non-ASCII, double quote, backslash) is admitted, and hold it with scenarios and a mutant.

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
| 1. create-branch           | ✅ Done    | Branch `feature/task.{id}.*` exists in git                             | Branch created at `30d739691` | —                    | 2026-12-03T14:15Z |
| 2. review-task             | ✅ Done    | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | `task.315.review.1.…md` — READY TO IMPLEMENT 8/10; Planned → Ready for Development | —                    | 2026-12-03T14:17Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline, 1 iteration; fast gate green (9172 tests) | —                    | 2026-12-03T15:49Z |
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

- Invoked by `/develop-next` (roadmap item T315) with `--defaults`; no `AskUserQuestion` call (0 questions open).
- Feature branch base: develop — source: recommended (auto-answered by `--defaults`)
- PR target branch: develop — source: recommended (auto-answered by `--defaults`)
- Mode: standard — source: detector (Phase 0 run inline, no subagents: risk_level absent → risk_ok true; phase_count 3 → not < 3; single_module true → standard)
- Skips: none; refused flags: none
- qa-planning gate: skipped (auto — no prompt)
- Task status at start: `planned` — Step 2 (`/review-task`) validates and promotes it.
- Tracker: GitHub, no `github_issue` in frontmatter — tracker references skipped.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Wireframe: `ui.wireframeMap` unset — 0c-wire skipped.
- Branch: `feature/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths` from `develop` (`30d739691`), pushed with tracking. Implementation report stashed before branch creation, restored after.
- Tracker signal (0c-reg): skipped — no tracker issue linked.

### Step 2 — review-task

- review-task output: Comprehensive report — required for pipeline audit trail (auto-answered).
- Review report: `docs/tasks/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths/task.315.review.1.qa-fix-step4-guard-reads-quoted-gitlink-paths.md` — READY TO IMPLEMENT, 8/10, 0 critical / 2 important (both applied) / 1 optional.
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes. Step 9 auto-answered: Yes, fixes complete — Planned promoted to Ready for Development.
- Pre-pass agents B/C not dispatched; both passes performed inline (independence loss recorded in the review report).
- Key finding carried to Step 3: the `-z` listing must be read through a pipe (bash drops NUL from `$(…)`, measured); keep the existing `GLIST=$(…)` line as the could-not-look gate.
- Tracker re-read: no `github_issue` after review — no tracker comment.

### Step 3 — develop

- Plan file found: `docs/tasks/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths/task.315.plan.qa-fix-step4-guard-reads-quoted-gitlink-paths.md` — included as implementation context.
- Pre-develop surface map: 2 files identified in qa-fix Step 4 and its test — `skills/qa-fix/SKILL.md` (Step 4 fenced block, lines ~939-950, and the prose paragraph above it), `tests/qa-fix-step4-guard.test.js` (`gitlinkAt` :480, ADMITTED :502, REFUSED :628, DIRECT_MUTANTS :810). Mapped inline, no Explore subagent: the task and the review had already read every anchor (independence loss recorded).
- Step 3 inline — /develop not invoked: the plan names every hunk and the surface map is two files.
- Fast gate precondition: `develop.fastGateCommand` = `npm run ci:fast`, resolves.
- Deviation from the plan: the could-not-look gate is `git … ls-files -s -- "$p" >/dev/null || {…}` rather than the unchanged `GLIST=$(…)` line — the variable became unused once the loop reads its own `-z` listing; behaviour (git's exit status, stderr passed through) is the same. No test pinned `GLIST`.
- The listing mutant's `from` moved to the new `case "$rec" in 160000\ *)` filter line; a new mutant restores the newline-delimited read and turns `clean-gitlink-non-ascii-under-dir` red (that mutant is the committed mutation proof).
- `CI=true node --test tests/qa-fix-step4-guard.test.js`: 52 pass, 0 fail (bash + zsh).
- Probe engine re-run (`security-probe.mjs`, `fence:` entry, task 286 dod.3 cases): verdict `engages` (`hostile-rejected-legitimate-accepted`).
- `npm run bundle`: no copy changed (`skills/qa-fix/SKILL.md` is not bundled elsewhere). `npm run validate -- skills/qa-fix/`: ✓.
- Fast gate (`npm run test:remote` → `ci:fast` on the LAN server): iter 1 red on `prettier --check` (`tests/qa-fix-step4-guard.test.js`, one mutant line), rewrapped with the Edit tool. Iter 2 SIGKILLed at test 3087 (0 `not ok`; server load avg ~11, another project's Actions runner and `npm install` active); rerun hit the 30-minute limit (exit 124, 4481 tests, 0 `not ok`); rerun with `--timeout-min 55`: **exit 0, 9172 tests, 0 fail**. The two kills were environment, not test verdicts.
- Loop audit performed inline (no Explore subagent): every Implementation Plan checkbox `[x]`, Progress Tracking 3/3, task status set `ready-for-review` → exit loop after iteration 1.
- CHANGELOG placement: bullets below the first release heading base=1015, head=1015 — new entry is under `[Unreleased]`.
- Change Log row written by the inline path (one row).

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
**Branch**: feature/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
