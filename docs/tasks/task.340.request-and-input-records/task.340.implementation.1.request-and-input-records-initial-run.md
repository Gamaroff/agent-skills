# Implementation Report: doc-id reads request and input records

**Task**: `task.340.request-and-input-records.md`
**Run Number**: 1
**Started**: 2026-12-03 08:51
**Status**: In Progress
**Report format**: 2

---

## Summary

Add `request` and `input` to doc-id's artifact vocabulary, and keep `finalise` from editing either record.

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
| Tracker Issue       | #950 (GitHub)                                                              |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.340.*` exists in git                              | Branch created at `9960254dd`; pushed with tracking | —                    | 2026-12-03T08:52Z |
| 2. review-task             | ✅ Done    | `task.340.review.{N}.{name}.md` exists (or skip logged)                | `task.340.review.1.request-and-input-records.md` — READY TO IMPLEMENT 9/10; Planned → Ready for Development | —                    | 2026-12-03T08:54Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline, 1 iteration; 3/3 phases; tracker-reconcile list added beyond the plan | —                    | 2026-12-03T10:17Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.340.qa.{N}.*.md`; `task.340.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.340.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-03

- Invoked by `/develop-next` (roadmap item T340) with `--defaults`; Phase 0d asked 0 questions.
- Feature branch base: develop — source: recommended
- PR target branch: develop — source: recommended
- Mode: standard — source: detector (risk_level low, phase_count 3, single_module false → standard). Phase 0 ran inline; the three inputs were derived from the document directly, no Agent 3 dispatched.
- Skips: none; refused: none
- qa-planning gate: skipped (auto — no prompt)
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Task status at start: Planned — Step 2 review will promote it.
- Branch: `feature/task.340.request-and-input-records` from `develop` at `9960254dd`. The implementation report was stashed before branch creation and restored after.
- Tracker: work-started comment posted on #950. GitHub board: work-started moved it to In Progress (a re-read answered `already` from In Progress).


### Step 2 — review-task

- review-task output: Comprehensive report — required for pipeline audit trail (auto-answered).
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes. Step 9 auto-answered: Yes, fixes complete.
- Review report: `docs/tasks/task.340.request-and-input-records/task.340.review.1.request-and-input-records.md`. READY TO IMPLEMENT, 9/10: 0 critical, 1 important (applied), 2 optional.
- Planned promoted to Ready for Development by review-task. `reviewed_blob` stamped.
- Pre-pass agents B/C were not dispatched: the reviewer ran both passes inline, including running the § 3 name table against a scratch copy of `doc-id.js`. Independent review did not run.
- Review outcome comment skipped: review-task posted its own (`review-task-1`, `posted`).
- Tracker key unchanged (#950) — no work-started re-fire needed.

### Step 3 — develop

- Pre-develop surface map: 9 files identified in shared/resources (doc-id, finalise-fix-and-recheck, migrate-doc-numbering) and docs — `shared/resources/doc-id.js` (ARTIFACTS, :48), `shared/resources/finalise-fix-and-recheck.mjs` (WORK_ITEM_ARTIFACT_RE :199, isCoLocatedArtifact :241), `shared/resources/migrate-doc-numbering.mjs` (classify :240, unclassified-document :653), `shared/resources/tests/doc-id.test.mjs`, `shared/resources/tests/finalise-fix-and-recheck.test.mjs`, `shared/resources/tests/migrate-doc-numbering.test.mjs`, `docs/standards/file-naming.md`, `CHANGELOG.md`, bundled `skills/*/references/` copies. Mapped inline (no Explore subagent: a two-word change whose files the review had already read); independence loss recorded.
- Plan file found: `docs/tasks/task.340.request-and-input-records/task.340.plan.request-and-input-records.md` — included as implementation context for /develop.
- Always-load files read: coding-standards, tech-stack, source-tree.
- Fast-gate precondition: `npm run ci:fast` is defined.
- Step 3 inline — /develop not invoked: the plan names every hunk (two list words, one regex, tests and the standard).
- Tests written first and seen red (3 of 3 new tests failed before the change; the migrator test failed with both words removed from `ARTIFACTS`).
- Mutations, each applied with the file-edit tool, run against `doc-id.test.mjs` + `finalise-fix-and-recheck.test.mjs`, then reverted:
  - `request` removed from `ARTIFACTS` → 3 red (the parse test, the isCoLocatedArtifact test, the isWorkItemDocument test);
  - `input` removed → the same 3 red;
  - admission exclusion without `request` → 1 red (`isCoLocatedArtifact refuses a request or an input record`);
  - admission exclusion without `input` → the same 1 red.
- Migrator: `task.340: a request or an input record beside a numbered PRD is not an unclassified document` fails with both words removed (the record is `unclassified-document`), passes with them; a `security-override` control is still flagged.
- `npm run bundle`: `doc-id.js` and `finalise-fix-and-recheck.mjs` copies refreshed; `npm run bundle:check` → 0 problems. Prettier reformatted the two new test blocks.
- Fast gate 1 (`npm run test:remote`, `ci:fast` on .249): 9461 pass, **1 fail**: `tests/work-item-artifact-naming.test.js` §6 "registered artifact segments are never read as the work-item document". The naming standard now registers `request` and `input`, and the guard found `tracker-reconcile`'s `workItemDocFor` hand-kept list missing both: it would pick `task.1.request.1.a-artifact.md` as the work item and write its Change Log row there.
- **Decision (beyond the plan):** added `request|input` to `workItemDocFor`'s exclusion in `skills/tracker-reconcile/scripts/tracker-reconcile.js` rather than allow-listing the guard (obs #5: an allow-list is not the fix for new code). § 4 puts *making the hand-kept lists read `ARTIFACTS`* out of scope; adding the two words to this one list is the smallest change that keeps a record from being written to, the same reason as the `finalise` exclusion. The guard's red run above is its mutation proof. `bug-doc.js` and `finalise-preconditions.js` keep their own lists, untouched (no guard reads them for these words).
- Loop audit (inline, no Explore subagent; independence loss recorded): status `ready-for-review`, 3/3 phases, every Implementation Plan box ticked. Exit after iteration 1.
- CHANGELOG placement check: 1015 bullets below the first release heading at the merge base and now; the new entry is in `[Unreleased]`.
- Development completion comment posted to github issue 950 (`develop-complete`, posted).

### Step 4 — create-pr

- SCOPE_PATHS (48): the work-item dir, `CHANGELOG.md`, `docs/standards`, `shared/resources`, `shared/resources/tests`, `skills/tracker-reconcile/scripts`, and 42 `skills/*/references` dirs (the bundled copies).
- Pre-flight guard: no untracked file outside the scope; nothing held.
- Report links: `doc-links.js` exit 0 on the report, the review report, the task and `file-naming.md`.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 3, fast gate run 2: exit 124. It hit `test:remote`'s 30-minute default with no verdict, at test 4473. Server load average was 54.28 (`uptime` on .249) while tinker-city CI containers ran beside it. Not a test result: re-run with `--timeout-min 60`.
- Step 3, fast gate run 3 (`--timeout-min 60`): 9460 pass, 2 fail. `ci-tree-equivalence.test.mjs` "SEC-1b: an external SIGTERM … kills the check's whole process group" and `setup-consumer-agent-links.test.mjs` "Ctrl-C in the list leaves autowrap on and links nothing" are signal and terminal-timing tests, and this change touches neither file nor its subject. Run alone on the laptop (`node --test` on both files): 153 pass, 0 fail. Read as load flakes from the shared server, not a verdict on this change. The §6 guard that failed in run 1 passed in run 3. PR CI and the merge gate's `npm run ci` re-run the full suite.

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.340.request-and-input-records
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
