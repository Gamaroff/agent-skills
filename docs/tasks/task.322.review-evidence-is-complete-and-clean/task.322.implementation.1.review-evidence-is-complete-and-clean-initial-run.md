# Implementation Report: QA lists every new test, and reviewers end only their own processes

**Task**: `task.322.review-evidence-is-complete-and-clean.md`
**Run Number**: 1
**Started**: 2026-11-28 21:21
**Status**: In Progress
**Report format**: 2

---

## Summary

First pipeline run: add `red-first.js` and its procedure, cite it from both QA skills, and add the process-ending rule to both reviewer prompts that allow execution.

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
| Tracker Issue       | #942 (GitHub)                                                              |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.322.*` exists in git                             | Branch created at `b00e26242`; pushed with tracking | —                    | 2026-11-28T21:23Z |
| 2. review-task             | ✅ Done    | `task.322.review.{N}.{name}.md` exists (or skip logged)               | `task.322.review.1.review-evidence-is-complete-and-clean.md` — READY TO IMPLEMENT 8/10; Planned → Ready for Development | —                    | 2026-11-28T21:25Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline (plan names every hunk); 13/13 plan items; fast gate green on run 3 (9107 tests, 0 fail); develop-complete comment posted | —                    | 2026-11-28T22:14Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.322.qa.{N}.*.md`; `task.322.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.322.dod.{N}.*.md`; task `status: accepted`                      |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-11-28

- Dispatched by `/develop-next` (item T322, source task-registry) with `--defaults`; AUTONOMOUS RUN directive applied.
- Phase 0 run inline: no subagents dispatched (resolver not needed — path given; tracker poller and lite-mode detector derived inline from the document).
- Pipeline mode: standard — source: detector (risk_level low, phase_count 4, single_module n/a; 4 ≥ 3 fails lite).
- Feature branch base: develop — source: recommended (`--defaults`; on `develop`)
- PR target branch: develop — source: recommended (`--defaults`)
- Skips: none. Refused flags: none. Questions asked: 0 (`--defaults`, no conflict).
- qa-planning gate: skipped (auto — no prompt)
- Task status at start: `planned` — Step 2 `/review-task` validates and promotes it.
- Implementation report stashed before branch creation, restored after.
- Branch: feature/task.322.review-evidence-is-complete-and-clean (from develop at `b00e26242`).
- Tracker: work-started comment → posted; GitHub board: work-started → In Progress (already on re-read). Priority-default block not run (issue already carries Priority Medium in frontmatter).
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md

### Step 2 — review-task

- review-task invoked (no report existed; status `planned`). Output: Comprehensive report — required for pipeline audit trail.
- Pre-pass agents B/C not dispatched; passes done inline — the review is not independent of the orchestrator.
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously. 4 fixes applied, 0 skipped.
- review-task Step 9 auto-answered: Yes, fixes complete — Planned promoted to Ready for Development.
- Review report: docs/tasks/task.322.review-evidence-is-complete-and-clean/task.322.review.1.review-evidence-is-complete-and-clean.md (`reviewed_blob` stamped).
- Tracker key unchanged (#942) — no work-started re-fire.
- Review outcome comment skipped — review-task reported `posted` (stage `review-task-1`, matches report 1).

### Step 3 — develop

- Plan file found: `task.322.plan.review-evidence-is-complete-and-clean.md` — used as the implementation guide.
- Pre-develop surface map gathered inline (no Explore subagent): the plan names every hunk and file; the map is not independent of the orchestrator.
- Step 3 inline — `/develop` not invoked: the plan names every hunk.
- Design: `red-first.js` has three commands, not one. `tap` turns runner TAP into the names list and `table` writes the report rows, so the rows `check` reads come from one writer. `tap` exits 3 (`needs-own-tap`) on a load failure so the procedure block can branch without parsing text.
- Design: the procedure block takes `{red-first}` as a placeholder, not a `shared/resources/` literal, so the bundler adds `red-first.js` only to qa-task and qa-story (closure +1 each, all other skills +0, checked in the bundle output).
- Measured TAP escaping on node v26.13.0 before writing the unescape: backslash → two, newline → `\\n`, tab → `\\t`, `#` → `\#`. A literal backslash-n in a name reads back as a newline (known, documented in the engine).
- Trap met: a `node --test` run inside a test inherits `NODE_TEST_CONTEXT` (even empty) and runs no files. The block test runs its shell with the variable deleted. A QA run is not inside a runner, so the shipped block needs nothing.
- Red-first: the block test was red (empty list) until the trap above was fixed; the CLI cases were written with the engine but each is held by a mutation (below).
- Mutation-prove (each reverted, the named test went red, restored green):
  - drop the file from the key → `two tests of one name in two files, one row → missing` → red · covered
  - accept any proof token → `a green entry whose row names a proof token other than covered → unproven` → red · covered
  - drop the fence rule → `a row inside a fenced block is not a row → missing` → red · covered
  - return ok on an empty list → `an empty list → no-tests` and both shells' `no-tests` block tests → red · covered
  - process rule: the population test's own mutation case removes the sentence from a copy of each prompt and asserts the check goes red (committed).
- Guards run locally with `CI=true`: fence-balance, unbound-default-reads, fenced-bash-optional-file-globs, payload-heredoc-ratchet, zsh-flag-expansion-guard, bundled-links, test-tmpdir, gating-rule-restatements, qa-re-review-scope-parity — 123/123 pass. `bundle:check` 0 problems; `quick_validate` passes for qa-task and qa-story.
- Fast gate (`npm run test:remote`, LAN server): run 1 failed on Prettier (3 files, formatted); run 2 failed on `doc-links.test.mjs` (the anchor check reads the target from the git index, so the new heading was invisible until staged — staged) and `test-harness-concurrency.test.js` (a hard-coded spawn timeout — now `spawnBudget("RED_FIRST")`); run 3 green — 9107 tests, 9104 pass, 0 fail, tmp-leak ratchet ok.
- Task status → Ready for Review.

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
**Branch**: feature/task.322.review-evidence-is-complete-and-clean
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
