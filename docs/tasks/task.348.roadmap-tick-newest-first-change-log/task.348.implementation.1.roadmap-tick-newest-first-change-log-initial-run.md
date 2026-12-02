# Implementation Report: roadmap-tick writes to a newest-first Change Log and a named table

**Task**: `task.348.roadmap-tick-newest-first-change-log.md`
**Run Number**: 1
**Started**: 2026-12-01 20:51
**Status**: Complete
**Report format**: 2

---

## Summary

Run the task through the full pipeline: newest-first Change Log ordering, the top insert, and the `--change-log-heading` selector in `roadmap-tick.js`, threaded through `develop-next` as `developNext.roadmapChangeLogHeading`.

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
| Tracker Issue       | #998 (GitHub)                                                              |
| Board status        | work-started → transitioned ✅                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done | Branch `feature/task.348.*` exists in git                             | Branch created at `a00cc2f8f`; pushed with tracking | —                    | 2026-12-01T20:52Z |
| 2. review-task             | ✅ Done | `task.348.review.{N}.{name}.md` exists (or skip logged)               | `task.348.review.1.roadmap-tick-newest-first-change-log.md` — READY TO IMPLEMENT 8/10; Planned → Ready for Development | —                    | 2026-12-01T20:54Z |
| 3. develop                 | ✅ Done | Task status == `Ready for Review`                                      | Inline (plan names every hunk); 114/114; M1–M6 red; fast gate green on iteration 1 (2nd run — 1st failed Prettier only) | —                    | 2026-12-01T21:30Z |
| 4. create-pr               | ✅ Done | PR URL; issue comment posted                                           | [PR #999](https://github.com/Gamaroff/agent-skills/pull/999); in-review comment on #998 `posted` | —                    | 2026-12-01T21:31Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.348.qa.{N}.*.md`; `task.348.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 7 gates (budget extended twice by the owner); gate 7 PASS 100/100; 5c `task.348.pr-review.1.*` APPROVE | —                    | 2026-12-02T06:27Z |
| 7. finalise                | ✅ Done | `task.348.dod.{N}.*.md`; task `status: accepted`                      | `task.348.dod.1.*` ACCEPTED; one fix-and-recheck (`edf7b8812`); acceptance commit `f41146ebe`; CI reading 2 SUCCESS | —                    | 2026-12-02T06:54Z |
| 8. commit-changes          | ✅ Done | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-12-02T07:02Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-01

- Invoked by `/develop-next` (roadmap item T348) with `--defaults`; autonomous run.
- Feature branch base: develop — source: recommended (`--defaults`; on `develop`)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector (computed inline: risk_level `medium` is not in {low, absent}, so lite is off; Agent 3 not dispatched, inputs read from the document directly)
- Skips: none — source: none
- Questions asked: 0 (`--defaults`, nothing in conflict) — AskUserQuestion call skipped
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 ran inline (no Explore fan-out): the path was given exactly; tracker poller not dispatched (issue #998 read from frontmatter)
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Task status at start: `planned` — Step 2 (`/review-task`) promotes it
- No previous run: no `feature/task.348.*` branch, no PR, no implementation report, no lock
- Branch: `feature/task.348.roadmap-tick-newest-first-change-log` from `develop` at `a00cc2f8f`. Implementation report stashed before branch creation, restored after.
- Tracker: work-started comment posted on #998 (`posted`); GitHub board: work-started → transitioned.

### Step 2 — review-task

- review-task output: Comprehensive report — required for pipeline audit trail (auto-answer).
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously.
- review-task Step 9 auto-answered: Yes, fixes complete — pipeline proceeds autonomously.
- Review report: `docs/tasks/task.348.roadmap-tick-newest-first-change-log/task.348.review.1.roadmap-tick-newest-first-change-log.md` — READY TO IMPLEMENT, 8/10, 0 critical / 2 important / 1 optional, all applied. `reviewed_blob` stamped.
- Planned promoted to Ready for Development by review-task.
- Review pre-pass agents B and C not dispatched; checks done inline (independence lost).
- Review outcome comment skipped at Step 2 — review-task reported `posted` (stage `review-task-1`).
- Tracker key unchanged (`998` at Step 1 and after the review); no work-started re-fire.

### Step 3 — develop

- Plan file found: `task.348.plan.roadmap-tick-newest-first-change-log.md` — names every hunk (Phases 1–3).
- Pre-develop surface map: done inline from the plan and the review's anchor checks (Explore not dispatched; independence lost).
- Step 3 inline — /develop not invoked: the plan names every hunk and its code; iteration 1 implemented by the orchestrator.
- Phase 1: `nextVersion` replaced by `logOrder` (order from the ends; Date column under 2 versions); newest-first rows inserted at `headerLine + 2`; `order` returned in the facts.
- Phase 2: `headingAnchors`, `changeLogByAnchor`, `changeLogAnchors`; `--change-log-heading` with its usage guards (no path, `none`, the roadmap's own path, empty, whitespace).
- Phase 3: `CLH` bound in the three develop-next engine blocks; key row and sentence in develop-next; develop-batch sentence; configuration.md example and row; CHANGELOG `[Unreleased] ### Added`.
- Deviation from the plan: the population test is scoped to blocks that also call `roadmap-tick.js` — a fourth block (Step 3 in-PR merge refusal) binds `CL` but never calls the engine. Behaviour tests added in `tick-in-pr-blocks.test.mjs` for the Step 3 tick block and the Step 4 in-task-pr block, so all three sites are run, not only grepped.
- Tests: 114/114 across `roadmap-tick`, `roadmap-tick-call-sites`, `tick-in-pr-blocks` (fixtures 1–17 plus headingAnchors unit).
- Mutations, each reverted: M1 (insert forced to `lastLine+1`) → fixtures 1, 3, 6, 8, 9, 11/16, 12, 17 red; M2 (whole-column monotonic check) → 1, 3, 4/5, 9, 10, 11/16, 12, 17 red; M3 (newest-end parse rule off) → fixture 10 and the T337-QA-9 control red; M4 (no `-N` suffix) → 12, 13, headingAnchors red; M5 (no Change Log heading check) → 13 red; M6 (push arm drops `--change-log-heading`) → population and push-arm behaviour tests red.
- `npm run bundle` → `bundle:check` 129 skills, 0 problems.
- Fast gate run 1 (`CI=true npm run test:remote`, log `.claude/state/test-output-1-fast.log`): failed on Prettier only (3 files); formatted with Prettier, re-bundled. Run 2 (`test-output-2-fast.log`): TEST_EXIT=0.
- CHANGELOG placement: new bullets at line 7, above the first `## [v` heading (48).
- `quick_validate.py`: develop-next ✓, develop-batch ✓.
- Tracker: develop-complete comment posted on #998 (`posted`).

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1

- **Gate**: CONCERNS 90/100 — `task.348.gate.1.roadmap-tick-newest-first-change-log.yml` (head `4350b2b8ae6d`)
- **Findings**: T348-QA-1 (medium, configuration.md roadmap-own-path claim), T348-QA-2 (low, anchor collision); both reproduced by QA from code-review CR-1/CR-2. CR-3 (by design), CR-4, CR-5 advisory.
- **Security probe**: 12 executed, 0 reproduced, 0 escaped (`--change-log-heading`, cli form).
- **Diff reviewer**: Explore subagent, returned after 125 s (completion notice).
- **Comments**: PR #999 comment posted; #998 `qa-gate-1` posted.
- **qa-fix cycle 1** (`0076cfcbd`): T348-QA-1 doc corrected in configuration.md and develop-next (plus the stale `ambiguous-change-log` sibling found by the population probe, population 2); T348-QA-2 github-slugger rule with both-direction tests. Mutation of the collision loop → 3 tests red, restored. Ingester subagent not dispatched: the two findings were already in the orchestrator's context (independence lost). PR comment and #998 `qa-fix-1` posted.

### QA Cycle 2 (refute pass)

- **Gate**: FAIL 70/100 — `task.348.gate.2.roadmap-tick-newest-first-change-log.yml` (head `0076cfcbd4c3`), committed `468d89d8b`.
- **Findings**: T348-QA-3 (high, anchors from raw Markdown write the wrong table — reproduced by CLI run; bug `task.348.bug.1`), T348-QA-4 (low, HALT timing under in-task-pr — reproduced, rc=2). T348-QA-2 resolved; T348-QA-1 partial.
- **Diff reviewer**: Explore subagent, returned after 197 s (completion notice).
- **Advisor** consulted on the fix shape: narrow the contract, not stripping rules.
- **qa-fix cycle 2** (`eb64d339d`): Step 2.6 trigger (b) fired (`repeat-subject.mjs`: roadmap-tick.js, configuration.md) → move: narrow the contract. `undecidableHeadingLine` + `selectChangeLogByAnchor` (also folds CR-3); slug keeps `\p{M}`. Fixtures 18 (11 shapes × 3 anchors refuse, byte-identical) and 19 (must still leave alone). Mutations M7 (markup off) and M8 (setext off) → fixture 18 red; restored. Fast gate run 3 TEST_EXIT=0. PR comment and #998 `qa-fix-2` posted.
- **Not edited**: task doc Risk #2 (outside qa-fix's authorised sections); its premise now holds by construction.

### QA Cycle 3

- **Gate**: FAIL 50/100 (head `eb64d339d55a`), committed `e1850ccbd`. T348-QA-5 (high, HTML block), T348-QA-6 (high, container/indented headings), both reproduced by CLI; T348-QA-7 (medium), T348-QA-8 (low). Bug 1 reopened. Diff reviewer returned after 130 s.
- **qa-fix cycle 3** (`0e0c23af1`): deny-list → allow-list (`firstUnacceptedLine`, Step 2.6 consolidate, obs #276). Fixtures 18/19 extended; M9, M10 red then restored; fast gate run 4 TEST_EXIT=0.

### QA Cycle 4 — escalated

- **Gate**: FAIL 70/100 (head `0e0c23af19a8`), committed `d9ba90340`. T348-QA-9 (high): a fence line inside accepted front matter opens a fence only the engine sees, reproduced by CLI (version 2.1, wrong table). T348-QA-5..8 resolved.
- **Third strike**: HIGH on one mechanism (deciding GitHub anchors from source) at gates 2, 3, 4. Per qa-fix Step 2.5 no further patch. Budget used: 4/5 gates, 3/4 fixes. Pipeline halted for a human decision (delete / replace / waive).
- **Owner decision (2026-12-02)**: "Replace: pick by order". The table is selected by a 1-based number counted by the engine; no GitHub-equivalence claim. Task summary, § 9 and risk 2 amended with the approval noted.
- **qa-fix cycle 4** (`dc8e34e0f`): `--change-log-table <n>` / `developNext.roadmapChangeLogTable`; anchor code deleted; leading front matter opaque in `fencedLines`; result carries `table: { n, line, heading }`. M11–M13 red then restored; 116/116; fast gate run 5 TEST_EXIT=0. Comments posted (PR #999, issue #998 `qa-fix-4`). Budget used: 4/5 gates, 4/4 fixes.

### QA Cycle 5 — budget exhausted

- **Gate**: CONCERNS 20/100 (head `dc8e34e0f6d6`), committed `c349dab4b`. **HIGH findings**: 0. T348-QA-9 resolved, bug 1 closed. T348-QA-10 (medium, bug 2): a leading `---` rule with a later `---` is read as front matter and hides a table. Reviewer CR-1, reproduced by QA against a control, new in `dc8e34e0f`. T348-QA-11..16 (medium): `criteria-drift.js` reads six reworded criteria as unapproved, because the owner's approval sits in a note above § 9 and not in each criterion's text. Table-number probe: 16 executed, 0 reproduced, 0 escaped. Diff reviewer: 142518 ms.
- **Loop exit**: none applies. A CONCERNS gate with open mediums takes neither route 2 nor 2b. Budget used: 5/5 gates, 4/4 fixes. Pipeline halted for the owner's decision.
- **Owner decision (2026-12-02)**: "One more round": the budget is extended by one fix and one gate.
- **qa-fix cycle 5** (`fc3547723`): `fencedLines` skips the leading block only when it holds no Change Log heading or `|` row (fixture 20; M14 red then restored). The six criteria now carry inline approval marks. CR-3 note corrected. 117/117; fast gate run 6 TEST_EXIT=0.

### QA Cycle 6 — extended budget exhausted

- **Gate**: FAIL 50/100 (head `fc354772`), committed `d2cd19d50`. **HIGH findings**: 1. T348-QA-10 and QA-11..16 resolved; bug 2 closed. T348-QA-17 (high, bug 3): the content check is a deny-list, and an indented `|` block-scalar line un-skips real YAML front matter, so its fence hides every table. T348-QA-18 (medium): a `#` YAML comment counts as a heading. Both reproduced against `dc8e34e0f`. Diff reviewer: 71580 ms.
- Budget used: 6/6 gates, 5/5 fixes. Halted for the owner.
- **Owner decision (2026-12-02)**: "Allow-list by YAML shape": budget extended by one fix and one gate.
- **qa-fix cycle 6** (`c63e865af`): `isYamlShaped` allow-list; fixture 21; M15–M17 red then restored; 118/118; fast gate run 7 TEST_EXIT=0.

### QA Cycle 7

- **Gate**: PASS 100/100 (head `c63e865af02a`), committed `ef10655c2`. **HIGH findings**: 0. T348-QA-17/-18 resolved; bug 3 closed. Three LOW reviewer findings (non-ASCII or spaced YAML keys, a `#` heading in a ruled block, a UTF-8 BOM), not reproduced, carried to `recommendations.future`. Diff reviewer: 137403 ms.
- **Action**: Proceeding to 5c (PR conformance review).
- **PR Review**: ✅ APPROVE (conformance lens only, `--no-code`) — `task.348.pr-review.1.roadmap-tick-newest-first-change-log.md`. PC-1 and PC-2 (low, consistency: "named table" → "numbered table"; § 1 Deliverables still named the heading selector) fixed in the task doc, the registry row, PR #999's title and issue #998's title. Exit to Step 7.

### Step 7 — Finalise

- **DoD**: ✅ ACCEPTED, recorded in `task.348.dod.1.roadmap-tick-newest-first-change-log.md`. The four DoD agents ran in parallel:
  - Acceptance criteria: 9/11 at first pass.
  - Security: PASS; the probe plan ran 16 cases with 0 reproduced.
  - Compliance: not applicable.
  - Docs: PASS.
- **Fix-and-recheck (Step 8a)**: AC #1 FAIL (low). Fixture 15 never ran its usage refusals with `--check`.
  - Fixed in `edf7b8812` by adding a `--check` assertion per case.
  - M18 mutation: `--check` skipping the number validation turned fixture 15 red; the file was restored byte for byte.
  - Fast gate run 8: TEST_EXIT=0 (9,416 pass, 0 fail).
  - Evaluator exit 0 before the commit and with `--git-base ef10655c24be` after it.
- **Decisions Log**: CI reading 1: SUCCESS @ `edf7b8812eef` (fix head); CI reading 2: SUCCESS (tree-equivalent to `edf7b8812eef`) @ `f41146ebef99`.
- **Acceptance commit**: `f41146ebe` (DoD, sprint review, registry tick, 5c review carried).
- **Side-effects**: canonical PR comment posted; issue #998 done comment posted and issue closed; board `done` → `already`.

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.348.roadmap-tick-newest-first-change-log
**PR**: [#999](https://github.com/Gamaroff/agent-skills/pull/999)
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
