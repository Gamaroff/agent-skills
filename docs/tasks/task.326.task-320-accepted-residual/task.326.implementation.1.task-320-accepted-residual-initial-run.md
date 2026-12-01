# Implementation Report: Task 320's accepted residual is closed

**Task**: `task.326.task-320-accepted-residual.md`
**Run Number**: 1
**Started**: 2026-12-01 11:50
**Status**: In Progress
**Report format**: 2

---

## Summary

Close task 320's three accepted findings: an HTML-block comment opener hiding a fence (T320-CR-601), indented or list-item closed comments refused (T320-CR-603), and `?`-with-comment or alias `ci`/`pipeline` keys read as defaults (T320-CR-602). Dispatched by `/develop-next` (roadmap T326).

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
| Board status        | In Progress (issue #995, linked at Step 2)                                 |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.326.*` exists in git                              | Branch created at `ecb918ec8`, pushed | —                    | 2026-12-01T11:51Z |
| 2. review-task             | ✅ Done    | `task.326.review.{N}.{name}.md` exists (or skip logged)                | READY TO IMPLEMENT 8/10; 7 Important fixed; Planned → Ready for Development; issue #995 created | —                    | 2026-12-01T12:01Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline (plan + map); 1 iteration; ci:fast 9387/9387 after one guard fix | —                    | 2026-12-01T13:23Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.326.qa.{N}.*.md`; `task.326.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.326.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-01

- Feature branch base: develop — source: recommended (`--defaults`, autonomous run from `/develop-next`)
- PR target branch: develop — source: recommended (`--defaults`)
- Speed mode: standard — source: detector. Phase 0 ran inline (no Agent 3): risk_level `low`, phase_count 3 (not < 3), so `standard`
- Skips: none — source: none
- qa-planning gate: skipped (auto — no prompt)
- Upfront questions asked: 0 (`--defaults`, nothing in conflict)
- Phase 0 run inline: resolver not dispatched (path given by the selector), tracker poller not dispatched (no `github_issue`/`jira_key` on the task), lite-mode inputs derived from the document
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Status at start: `planned` — Step 2 `/review-task` validates and promotes it
- Branch: `feature/task.326.task-320-accepted-residual` from `develop` (`ecb918ec8`); implementation report stashed before branch creation, restored after
- Tracker signal (work-started): skipped — the task has no `github_issue` or `jira_key`

### Step 2: review-task — 2026-12-01

- Gate: status `planned`, no review report → run `/review-task`
- review-task output: Comprehensive report — required for pipeline audit trail
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously
- review-task Step 9 auto-answered: Yes, fixes complete — pipeline proceeds autonomously
- Review report: `docs/tasks/task.326.task-320-accepted-residual/task.326.review.1.task-320-accepted-residual.md` (READY TO IMPLEMENT, 8/10, 0 Critical / 7 Important / 1 Optional, all applied); `reviewed_blob` stamped
- Key fixes:
  - Indented and list-item openers open a block only when their `-->` comes before the next blank line, so every T320-CR-501 assertion holds.
  - `<pre>` is type 1.
  - The probe command is fixed. The old one refused every entry and still exited 0.
  - The probe criterion now requires 0 reproduced and 0 over-blocked.
  - A corpus criterion was added.
- Pre-pass ran inline: no Explore subagents were dispatched for it, so independent review did not run.
- Probe baseline at head: 194 executed, 6 reproduced, 2 over-blocked
- Planned promoted to Ready for Development by review-task
- Tracker sync: recommended "Sync to GitHub" taken. The dedup search found none, so issue #995 was created, added to the board (P3, 4h) and written to the frontmatter.
- work-started re-fired at Step 2: the review created issue 995, and the lock was updated. The comment posted, the board move reported `transitioned`, and Priority was already set (P3), so no default was applied.
- Review outcome comment skipped — review-task reported `posted` for its `review-task-1` stage (review 1)

### Step 3: develop — 2026-12-01

- Pre-develop surface map: 7 files identified in shared/resources (the two engines, three test suites, CHANGELOG, task 320 bug 5). The map was built inline from the Step 2 review, which had already read every one of these files. No Explore agent was dispatched, so independent review did not run.
- Plan file found: `docs/tasks/task.326.task-320-accepted-residual/task.326.plan.task-320-accepted-residual.md` — included as implementation context for /develop
- Step 3 inline — /develop not invoked: the plan names every hunk, and the review had already mapped every file the change touches
- Fast gate precondition: `develop.fastGateCommand` = `npm run ci:fast`, defined
- Phase 2 (T320-CR-602), test-first:
  - The new tests were red at first: ci and pipeline each failed with `Missing expected exception: tracker: github`.
  - Fix in `writtenKeys`: strip a trailing comment (quote-aware), and resolve an alias key against the anchors on top-level rows.
  - One control was moved before the alias row. The YAML subset stops at an alias row, so a block written after one is refused by its row count, at develop as here.
- Phase 1 (T320-CR-601, 603), test-first:
  - The new tests were red: `<details> / <!-- note -->`, and ` <!-- x`.
  - Fix in `partsOf`: HTML blocks of types 1, 6 and 7 are tracked. An indented or list-item opener counts only when its `-->` comes before the next blank line.
- Found beyond the plan, by the corpus comparison: `probe-boundary-rule.md` (×3 copies) holds `` `bash\n  <script>` ``, a type-1 tag that nothing closes. It hid the document's last two sections. A type-1 tag with no later closing tag now opens no block, mirroring the comment rule, and a test pins it.
- Reuse: the existing `HTML_BLOCK` list (used by `RE_BLOCK_START`) was moved up and shared, as bug 5 recommends. `HTML_RAW` is the one type-1 list. The rebuilt regex sources are identical to the literals they replace.
- Probe plan (cases files copied to scratch): 194 executed, 0 reproduced, 0 over-blocked. The baseline at head was 6 reproduced and 2 over-blocked.
- Corpus vs `develop`: 5241 tracked `*.md` through `partsOf` (body and comment-stripped), 1314 tracked YAML files through both parses — 0 differ. The check was calibrated first: it reports the 601 div shape as different.
- Mutation table (each remedy reverted, the named test goes red):

  | # | Remedy reverted | Test that goes red |
  | --- | --- | --- |
  | M1 | trailing-comment strip in `writtenKeys` | T320-CR-602 (ci + pipeline) |
  | M2 | alias resolution | T320-CR-602 (ci + pipeline) |
  | M3 | HTML block tracking | T320-CR-601 |
  | M4 | indented / list-item opener | T320-CR-603 |
  | M5 | blank-line bound on that opener | T320-CR-501 |
  | M6 | type-1 needs a later closer | T320-CR-601 (unclosed `<script>` case) |
  | M7 | type 1 (`<pre>`) | T320-CR-601 (`<pre>` case) |
  | M8 | type 7 cannot interrupt a paragraph | T320-CR-601. The first assertion survived this mutation and was rewritten so the two readings differ |

- Three suites: 225/225. `npm run bundle:check`: 0 problems.
- CHANGELOG `[Unreleased]`: an entry under Fixed (601, 603) and one under Changed (602, breaking). Task 320 bug 5 set to Closed, citing task 326.
- Fast gate run 1 (`CI=true npm run test:remote`, .249): failed 1 of 9387 — `tests/bundle-comment-origin.test.js` §2. A test comment cited `shared/resources/probe-boundary-rule.md` by path, which the bundler reads as a dependency. Changed it to the bare filename. Run 2: 9387/9387 pass, exit 0.
- Loop audit: done inline, with no Explore agent dispatched (independence loss). Status `ready-for-review`, all 3 phases ticked → exit the loop after 1 iteration.
- CHANGELOG placement: bullets below the first release heading went 1012 → 1012, so the new entries sit in `[Unreleased]`.
- Development completion comment posted to github issue 995 (`posted`).
- Process slip: two test appends and one scratch script were written with a quoted heredoc, and one mutation was applied with `sed -i` and restored. All other edits used the Edit tool. Content was verified by the test runs.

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
**Branch**: feature/task.326.task-320-accepted-residual
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
