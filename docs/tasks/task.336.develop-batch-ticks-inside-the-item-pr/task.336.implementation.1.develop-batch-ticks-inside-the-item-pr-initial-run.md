# Implementation Report: develop-batch ticks inside the item's own PR

**Task**: `task.336.develop-batch-ticks-inside-the-item-pr.md`
**Run Number**: 1
**Started**: 2026-12-02 22:17
**Status**: In Progress
**Report format**: 2

---

## Summary

Let `/develop-batch` honour `developNext.tickVia: in-task-pr` by ticking each item after its per-item rebase, and add the batch tick reconcile task.188 deferred.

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
| Tracker Issue       | #971 (GitHub)                                                              |
| Board status        | work-started → transitioned ✅                                              |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.336.*` exists in git                              | Branch created at `089ecec52`; pushed with upstream | —                    | 2026-12-02T22:18Z |
| 2. review-task             | ✅ Done    | `task.336.review.{N}.{name}.md` exists (or skip logged)                | `task.336.review.1.develop-batch-ticks-inside-the-item-pr.md` — READY TO IMPLEMENT 8/10; 7 Important fixes applied; Planned → Ready for Development | —                    | 2026-12-02T22:31Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Engine + develop-batch Steps 0/3 in-PR tick; 15-test block suite; 7 mutations proved; `test:remote` green plain and `CI=true` (9,449 pass, 0 fail) | —                    | 2026-12-02T23:21Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.336.qa.{N}.*.md`; `task.336.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.336.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-02

- Invoked by `/develop-next` (roadmap item T336) with `--defaults` — autonomous run.
- Feature branch base: develop — source: recommended (`--defaults`)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector. Phase 0 ran inline (no Agent 3): risk_level `medium` → risk_ok false, so standard regardless of phase_count (3) / single_module.
- Skips: none. Refused flags: none. Questions asked: 0 (`--defaults`, no conflicts).
- qa-planning gate: skipped (auto — no prompt)
- Task status at start: `planned` — proceeds; Step 2 (`/review-task`) validates and promotes.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- No previous run detected (no branch, no PR, no implementation report) — fresh start.
- Step 1: branch `feature/task.336.develop-batch-ticks-inside-the-item-pr` cut from `develop` (`089ecec52`) and pushed with upstream; created inline with the Gitflow name `/create-branch` derives (base answered by Q1). Report stashed before, restored after. Lock written at `current_step: 2` with the resolved answers.
- Tracker: work-started comment `posted` on #971; GitHub board: work-started → transitioned. Priority default block not run (the issue carries its own priority).
- Step 2: no review report existed and status was `planned`, so `/review-task` ran. review-task output: Comprehensive report (required for the pipeline's audit trail). Step 8.5 was auto-answered "Yes, apply all critical + important fixes", and Step 9 was auto-answered "Yes, fixes complete" (the pipeline proceeds autonomously).
- Review report: `docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.review.1.develop-batch-ticks-inside-the-item-pr.md`, which records READY TO IMPLEMENT at 8/10 with 0 Critical, 7 Important and 3 Optional findings. All 7 Important fixes were applied. Status moved Planned → Ready for Development, and `reviewed_blob` was stamped (`written`).
- Pre-pass agents B and C were not dispatched; both passes were done inline, so their independence was lost.
- Review outcome comment skipped: review-task already posted its own (`review-task-1` → `posted`). Lock advanced 2 → 3 by review-task.
- Key design constraints for Step 3, now in the task's § 3: the batch keeps its own fenced blocks; the in-PR tick runs in the item worktree with a main-tree state file; `tickCommit` / `tickRetried` are per-item fields; the base reconcile goes through `roadmap-tick.js --check`; a parity guard list; reconstruction states (a)–(g).

### Step 3: develop — 2026-12-03

- Plan file found (`task.336.plan.develop-batch-ticks-inside-the-item-pr.md`) and followed. The pre-develop Explore surface map was done inline, and so was the implementation, so it had no independent read. The independent read comes at Step 5c.
- Engine: `decideRoute` no longer special-cases develop-batch, so `route` answers `in-task-pr` for it. The CLI now needs `--pr-base` and `--base` for **any** `route --tick-via in-task-pr`. Before, only develop-next needed them: a batch call without them would have read as `in-task-pr`, even for an epic-integration PR.
- develop-batch SKILL.md:
  - Config rows were added for `tickVia`, `roadmapChangeLog` and `roadmapChangeLogTable`.
  - The run state gained `tickCommit` and `tickRetried`.
  - Step 0.1 gained a tick reconcile on the item branch. It probes per item from the item's worktree, records `tickCommit`, and halts only that item on `uncommitted` or `unknown`. The probe reads `</dev/null`, so it cannot swallow the loop's item list.
  - Step 3.1's rebase still runs under every `tickVia`. A first draft skipped it under in-task-pr and let `needs-rebase` decide, but that reads only the tick file. An earlier item merged without an in-PR tick would then leave the next item gated on a tree without that earlier item's code. An advisor review caught this before commit.
  - New item 1a (route, then the tick block) runs in the worktree. It asserts that HEAD is the item branch rather than checking it out.
  - Step 3.3 gained a merge-refusal block with a per-item retry.
  - Step 3.5's `batch-unsupported` paragraph was replaced by a `roadmap-tick.js --check` confirm.
- **Deviation from the task:** the two-item integration tests and the resume tests live in the new `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs` (12 tests), not in `tick-in-pr.test.mjs`. They run the SKILL.md blocks as written, with `bash -u`, against a main tree, a bare origin and two linked worktrees. That exercises more than the engine alone would. The file has 15 tests and took about 11s with the machine idle; it runs under the per-spawn budget and has no whole-file budget. Reconstruction states (a) to (g) each have a case. State (f) runs the unchanged Step 0 merge reconcile and then the confirm. The two-item test runs Step 3.1's rebase and expects `fresh`, and a separate first-item case holds `stale`.
- `roadmap-tick-call-sites.test.mjs`'s CLT population test now covers develop-batch too, with a floor of 2.
- Mutation proofs (each restored with the Edit tool, then green again):
  - The Step 0 `tickCommit` write removed → (b) and (c) red.
  - The `stale` rebase removed → the first-item `stale` case red. This was re-proved after the two-item test moved to the 3.1 rebase.
  - A stdin-reading command added to the reconcile loop → (a), (c) and the two-item reconcile case red.
  - The batch confirm block's CLT line removed → the CLT population test red.
  - The base requirement narrowed back to develop-next → the route test red.
  - `batch-unsupported` restored → the route test red (the red-first run).
- Docs:
  - The `push-policy.sh` `tick-in-pr` site row names develop-batch.
  - `configuration.md` lists two fallbacks, not three.
  - `workflows.md` has a batch line.
  - `CHANGELOG.md` has an [Unreleased] Added entry.
  - `npm run bundle` refreshed 8 references copies; `bundle:check` is clean, and `quick_validate` passes.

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
**Branch**: feature/task.336.develop-batch-ticks-inside-the-item-pr
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
