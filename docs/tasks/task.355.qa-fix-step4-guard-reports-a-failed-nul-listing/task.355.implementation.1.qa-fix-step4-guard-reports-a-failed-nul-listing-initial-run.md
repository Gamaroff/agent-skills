# Implementation Report: qa-fix Step 4 guard reports a failed NUL listing

**Task**: `task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md`
**Run Number**: 1
**Started**: 2026-12-07 08:06
**Status**: In Progress
**Report format**: 2

---

## Summary

Make `look_gitlinks` in the qa-fix Step 4 guard refuse as could-not-look when the parsed NUL-delimited listing fails, instead of gating on a separate newline listing.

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
| 1. create-branch           | ✅ Done    | Branch `feature/task.355.*` exists in git                              | Branch created at `3b66025e8` | —                    | 2026-12-07T08:07Z |
| 2. review-task             | ✅ Done    | `task.355.review.{N}.{name}.md` exists (or skip logged)                | READY TO IMPLEMENT 8/10; 2 Important fixed; committed `b0195d05f` | —                    | 2026-12-07T08:08Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline, 1 iteration; fast gate (`ci:fast` on .249) 9595 pass / 0 fail; loop audit inline (3/3 phases) | —                    | 2026-12-07T08:31Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.355.qa.{N}.*.md`; `task.355.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.355.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-07

- Invoked by develop-next (roadmap item T355) with `--defaults`; autonomous run.
- Feature branch base: develop — source: recommended (on `develop`)
- PR target branch: develop — source: recommended
- Mode: standard — source: detector
- Skips: none
- Questions asked: 0 (`--defaults`, `questions[]` empty)
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 run inline (no 0a-parallel agents dispatched); lite-mode inputs derived from the document: risk_level absent, phase_count 3, single_module true → standard (phase_count not < 3).
- Status at start: Planned — Step 2 `/review-task` validates and promotes.
- Tracker: github, no `github_issue` linked — tracker signals skipped.
- Branch: `feature/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing` from `develop` (pushed); report stashed before branch creation, restored after.
- Tracker signal (work-started): skipped — no `github_issue` linked.
- review-task output: Comprehensive report — required for pipeline audit trail. Step 8.5 auto-answered "Yes, apply all critical + important fixes"; Step 9 auto-answered "Yes, fixes complete". Planned promoted to Ready for Development by review-task.
- Review report: docs/tasks/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing/task.355.review.1.qa-fix-step4-guard-reports-a-failed-nul-listing.md (0 critical, 2 important fixed, 1 optional). Pre-pass agents not dispatched — performed inline (independence loss).
- Tracker sync offer (review-task check 5): not taken — autonomous run makes no unrequested remote changes; task stays unlinked (roadmap T355). Review outcome comment: skipped (no issue).
- Reviewed document committed: committed (`b0195d05f`). The plan file edit rides the next commit.
- Pre-develop surface map: 3 files identified in qa-fix + its guard test — `skills/qa-fix/SKILL.md` (Step 4 block, `look_gitlinks` lines 930–947, prose line 900), `tests/qa-fix-step4-guard.test.js` (`runDirect` 442, `SHELLS` 412, mutants ~1046–1130, `BOUNDARY_REFUSAL`), `CHANGELOG.md` (`[Unreleased]`). Inline fallback — Explore not dispatched (scope is one helper; independence loss recorded).
- Plan file found: docs/tasks/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing/task.355.plan.qa-fix-step4-guard-reports-a-failed-nul-listing.md — included as implementation context for /develop
- Step 3 inline — /develop not invoked: the plan names every hunk and the change is one helper, its prose and its test file.
- Fast-gate precondition: `develop.fastGateCommand` = `npm run ci:fast`, defined — ok.
- Phase 1 measurement: defect reproduced (shim → exit 0, real → exit 1, bash and zsh). All three candidates refused the shim failure and admitted the clean real case in both shells; candidate 3 (in-stream `could-not-look` record) chosen — no mktemp/cleanup, no fd threading through the recursion. Table recorded in the task's Technical Background. Advisor consulted before the live edit.
- `2>/dev/null` kept on the parsed listing (deliberate): an early `break` closes the pipe and git's EPIPE message would otherwise reach the output.
- Tests: +3 scenarios (`failed-nul-listing`, `failed-nul-listing-nested`, `working-nul-listing-with-shim`), +4 mutants (proxy-only gate ×2 depths, producer clause, reader clause), 2 existing NUL-read mutants re-pointed. `runDirect` gained an optional `pathOf` (shim at `<tmpdir>-shim`, removed in its `finally`). Local run: 77/77 (was 70).
- Mutation proof: whole hunk reverted to the proxy shape → `failed-nul-listing` and `failed-nul-listing-nested` red on behaviour (6 mutants red as "line not present"); clean twin green; restored, `cmp` identical.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md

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
**Branch**: feature/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
