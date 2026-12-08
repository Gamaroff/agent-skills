# Implementation Report: Bounded spawn helper for wrapper-routed child processes

**Task**: `task.358.bounded-spawn-helper.md`
**Run Number**: 1
**Started**: 2026-12-08 19:27
**Status**: In Progress
**Report format**: 2

---

## Summary

Add one bounded synchronous spawn helper, move the variable-command wrappers onto it, and widen the git-output-bounded guard to cover non-literal sync spawns (develop-next autonomous run, roadmap T358).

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
| Tracker Issue       | #1048 (GitHub)                                                             |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.358.*` exists in git                             | Branch created at `44aae5ecd` | —                    | 2026-12-08T19:28Z |
| 2. review-task             | ✅ Done    | `task.358.review.{N}.{name}.md` exists (or skip logged)               | READY TO IMPLEMENT 8/10; 0C/4I/3O, all I fixed; Planned → Ready for Development | —                    | 2026-12-08T19:31Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline; 4/4 phases; fast gate green on iter 3 (9,742 tests); `fb31b1e3d`, `dbd0150c7` | —                    | 2026-12-08T21:26Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.358.qa.{N}.*.md`; `task.358.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.358.dod.{N}.*.md`; task `status: accepted`                      |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-08

- Feature branch base: develop — source: recommended (`--defaults`; develop-next autonomous run)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector (Phase 0 run inline, Agent 3 not dispatched: risk_level absent → risk_ok true; phase_count 4 → not < 3; single_module false — touches shared/resources, skills/, evals/, tests/)
- Skips: none — source: none
- Questions asked: 0 (`--defaults`, nothing in conflict); refused: none; errors: none
- qa-planning gate: skipped (auto — no prompt)
- Phase 0b: no previous run (no branch, no PR, no report, no halt snapshot) — fresh start
- Phase 0c: status `Planned` — proceed; Step 2 `/review-task` validates and promotes
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Tracker: github, issue #1048
- Branch: `feature/task.358.bounded-spawn-helper` from `develop` at `44aae5ecd`, pushed; report stashed before branch creation and restored after
- Pipeline-start comment: posted. GitHub board: work-started → transitioned (In Progress). Priority default block not run (issue already carries Priority from create-task)

### Step 2 — review-task

- review-task output: Comprehensive report — required for pipeline audit trail
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously
- review-task Step 9 auto-answered: Yes, fixes complete — pipeline proceeds autonomously
- Review report: docs/tasks/task.358.bounded-spawn-helper/task.358.review.1.bounded-spawn-helper.md (READY TO IMPLEMENT, 8/10)
- Planned promoted to Ready for Development by review-task
- Pre-pass B aligned (source architecture); pre-pass C not-implemented
- Key fix: helper bound is `opts.maxBuffer ?? MAX_BUFFER` (a spread copied `maxBuffer: undefined` over the bound — verified with `node -e`)
- Tracker key unchanged (#1048) — no work-started re-fire
- Reviewed document committed: committed (`1bd7054ef`)
- Review outcome comment skipped — review-task reported posted (stage review-task-1)
- Plan file edits (helper source, test case) left uncommitted; they ride the Step 3 commits

### Step 3 — develop

- Surface map run inline (a scratch scan over the tracked tree: 522 files, 333 variable-command sync spawns before migration, 311 after), not by an Explore subagent: the plan file and § 3 already named the sites. Independent mapping did not run.
- Implemented inline by the orchestrator (plan file present, surface map present).
- Migrated to the helper: `makeExec` in `tick-in-pr.js` and `gh-stage.js`; the four test helpers; `finalise-rerun-at-head.js`, `handover-verify.js`, `security-probe.mjs`, `tracker-reconcile.js` (via its bundled `references/bounded-spawn.js`, which handover-verify's closure brings in), `bundled-parity.mjs`; test sites in `ci-tree-equivalence`, `finding-anchors`, `security-probe` tests.
- `run-loop.mjs:1054` migrated to the helper via `../references/bounded-spawn.js`; the bundler added the copy to loop-supervisor (closure +1), as Phase 2 expected. Loop-supervisor unit evals 288/288. `run-loop.mjs:633` and four `ci-tree-equivalence` spawns pass as `stdio: "ignore"` — a rule in the guard with calibration (the string form only; an stdio array still pipes).
- Allow-listed with reasons: `install-hooks-behavior.test.mjs`, `lint-secrets.test.mjs`, `lint-shell-absent-binary.test.mjs`.
- **Correction to the review**: Node reads `maxBuffer: undefined` as *no limit*, not 1 MiB (measured on Node 26: 1.1 MB returned). The `??` still matters (it keeps the bound), but the `undefined` case can't be told apart by a spawn, so the test asserts `withBound`'s options; task § and helper header corrected.
- **Criterion re-scoped**: the task named `npm run lint`, which does not exist; replaced by `lint:shell` + `lint:secrets` (both clean).
- Mutation proofs (each reverted): helper without the bound → 2 helper tests red; `tick-in-pr` makeExec back to bare `spawnSync` → guard red naming it; `lint-secrets` allow-list entry removed → guard red naming it; `??` replaced by `{maxBuffer, ...o}` spread → the `undefined` test red.
- Affected suites 681/681 locally; `bundle:check` clean; prettier applied.
- Fast gate iter 1 (.249): exit 124, the 30-minute limit, with .249 at load ~22 (tinker-city tests running); 1,639 tests had run with 0 `not ok`. That is not a verdict. Iter 2 re-runs on the final tree (after the `run-loop.mjs` migration) with `--timeout-min 60`.
- Fast gate iter 2: 9,744 tests, 5 failures. Three were real and came from this change: `gh-stage.test.mjs` pins gh-stage's sibling requires (added `./bounded-spawn.js`), `bundle-comment-origin` flagged a `shared/resources/` literal in a guard comment (changed to the bare filename), and `test-harness-concurrency` flagged a `timeout:` literal in a calibration string (replaced with `cwd`). Two were load-sensitive budget overruns (`bundle-missing-source`, `test-clean-checkout`). All five pass locally (132/132). Iter 3 (.249, `ci:fast`): TEST_EXIT=0, 9,742 tests, 0 fail, helper and guard tests present in the log.
- Committed `fb31b1e3d` (code, bundles, CHANGELOG) and `dbd0150c7` (task, plan). The report is kept out until Step 8.
- Change Log row written by the orchestrator (inline path), Version blank.
- Development completion comment posted to github issue 1048.
- CHANGELOG placement: release-region bullet count 1026 at the merge base and 1026 now. The new entry sits in [Unreleased].

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 3: the fast gate hit the server's 30-minute limit under shared load (exit 124, no failures). Re-run with a 60-minute ceiling.

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.358.bounded-spawn-helper
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
