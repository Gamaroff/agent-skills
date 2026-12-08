# Implementation Report: finalise --bug stages the bug registry row

**Task**: `task.359.finalise-bug-stages-registry-row.md`
**Run Number**: 1
**Started**: 2026-12-08 14:38
**Status**: Completed
**Report format**: 2

---

## Summary

Give `/finalise --bug` Step 7.4 a `registry-tick.js --bug-status --stage` call so the 6a acceptance commit carries the general bug's mirrored registry row.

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
| Tracker Issue       | #1049 (GitHub)                                                             |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.{id}.*` exists in git                             | Branch created at `c38467e0d` | —                    | 2026-12-08T14:39Z |
| 2. review-task             | ✅ Done    | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | READY TO IMPLEMENT 8/10; 2 Important fixed; Planned → Ready for Development; committed `eea337327` | —                    | 2026-12-08T14:42Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline (plan + map); 3/3 phases; ci:fast 9721 tests, 0 fail (attempt 2; attempt 1 timed out on .249 load) | —                    | 2026-12-08T15:36Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1050: https://github.com/Gamaroff/agent-skills/pull/1050 | —                    | 2026-12-08T15:37Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.{id}.qa.{N}.*.md`; `task.{id}.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | Gate 5 PASS 95 (5 cycles); 5c CONCERNS, no coverage finding | —                    | 2026-12-08T17:27Z |
| 7. finalise                | ✅ Done    | `task.{id}.dod.{N}.*.md`; task `status: accepted`                      | ACCEPTED; dod.1; acceptance commit `f4d1a09ca` | —                    | 2026-12-08T17:48Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Implementation report committed | —                    | 2026-12-08T17:48Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-08

- Invoked by `/develop-next` (roadmap item T359) with `--defaults`; the AUTONOMOUS RUN directive applies.
- Feature branch base: develop — source: recommended (`--defaults`, no conflict)
- PR target branch: develop — source: recommended (`--defaults`, no conflict)
- Mode: standard — source: detector (computed inline; Agent 3 not dispatched: risk_level absent → risk_ok true; phase_count 3 → not < 3; single_module false → standard)
- Skips: none; refused: none; errors: none
- Questions asked: 0 (`--defaults`, nothing in conflict)
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 run inline (no Explore fan-out): the path was given exactly; tracker: github, issue #1049.
- Always-load files resolved: 3 files — coding-standards.md, tech-stack.md, source-tree.md
- Task status `Planned` at start — Step 2 (`/review-task`) validates and promotes.
- Branch: `feature/task.359.finalise-bug-stages-registry-row` from `develop` at `c38467e0d`, pushed with tracking. Implementation report stashed before branch creation, restored after.
- Lock written at step 2; answers persisted into it.
- Tracker: work-started comment `posted`; GitHub board: work-started → transitioned (board reads In Progress). Priority-default block not run: the board already reads `P2 Medium`.

### Step 2 — review-task

- review-task run (status Planned, no review report). Output: Comprehensive report (pipeline default). Step 8.5 auto-answered "Yes, apply all critical + important fixes". Step 9 auto-answered "Yes, fixes complete".
- Review report: `task.359.review.1.finalise-bug-stages-registry-row.md`. READY TO IMPLEMENT, 8/10. 0 Critical, 2 Important (both fixed), 1 Optional (fixed).
- I-1: 6a's `EXPECTED` / `REG_SUFFIX` name only the task registry, so a staged bug row would read as `; 5c review carried`. The task and plan now change both lines.
- I-2: the 7.4 call is now unconditional. The engine answers `not-a-general-bug` for every other document kind (run on this task and on `task.110.bug.10`).
- Pre-pass agents B and C not dispatched; the checks ran inline, so there was no independent pre-pass.
- Planned promoted to Ready for Development by review-task. `reviewed_blob` stamped (`written`). Reviewed document committed: `committed` (`eea337327`).
- Review outcome comment skipped in the orchestrator: review-task reported `posted` (stage `review-task-1`). Tracker key unchanged (#1049).

### Step 3 — develop

- Pre-develop surface map: 6 files identified, by the Step 2 review's inline reads (no Explore agent, so no independent map): `skills/finalise/SKILL.md` (7.4 at ~2066, 6a at ~2231), `shared/resources/tests/finalise-6a-registry-staging.test.mjs`, `shared/resources/registry-tick.js` (read only), `evals/shared/tests/finalise-bug-mode.test.mjs`, `shared/resources/tests/finalise-post-merge-bug-route.test.mjs`, `shared/resources/tests/acceptance-commit-carries-5c.test.mjs` (both run only).
- Plan file found: `task.359.plan.finalise-bug-stages-registry-row.md` — included as implementation context for /develop.
- Step 3 inline — /develop not invoked: the plan names every hunk and the surface map was already read in Step 2.
- Fast gate precondition: `develop.fastGateCommand` = `npm run ci:fast`, which is defined.
- Test first: 13 new cases red on the unchanged SKILL.md (bash + zsh), then green after the change. One fixture defect was fixed on the way: the DoD file was committed in the base, so 6a had nothing to commit. It is now written after the base, as 7.2 writes it.
- Mutation proof: dropping 6a's bug-registry `REG_SUFFIX` line turned the main case red (2 fails). Dropping `--bug-status` from the 7.4 block turned 13 cases red. Both were restored with Edit. Final: 26/26 in the staging file, and 303/303 across the six affected files.
- `npm run bundle` + `bundle:check`: 129 skills, 0 problems. CHANGELOG `[Unreleased]` › Fixed cites (task 359), and `changelog-cites.sh` exits 0.
- Fast gate attempt 2 (`npm run test:remote`): TEST_EXIT=0, 9721 tests, 9718 pass, 0 fail; tmp-leak ratchet ok.
- Loop audit inline (no Explore agent, so no independent audit): status `ready-for-review`, Implementation Plan 12/12 boxes ticked, 0 open. Exit after iteration 1.
- Development completion comment posted to github issue 1049 (`posted`).

### Step 4 — create-pr

- SCOPE_PATHS: the task dir, `CHANGELOG.md`, `shared/resources/tests`, `skills/finalise`. Pre-flight held nothing. doc-links on the report: 0 links, ok.
- Commit `4c312d9ea` (scoped add; pre-commit bundle in sync), pushed. Leak check: OK (6 files, all in scope).
- PR created: https://github.com/Gamaroff/agent-skills/pull/1050 (base develop, `Closes #1049`). Post-PR state check: PR #1050 state = OPEN, errors = 0 (checked inline with `gh pr view`, no poller subagent).
- Issue comment `in-review`: `posted`. GitHub board: in-review → stage-disabled.
- Lock `pr_url` set; develop-next run state `prNumber: 1050`.
- Step 7 /finalise: ACCEPTED. The four DoD agents returned AC PASS (12/12, YAML extract verified), security PASS (`boundary: false`), compliance not applicable and docs PASS. Re-run at head `not-configured`; re-run scope full (no prior record). Registry tick `ticked`/`staged`; the bug-status call answered `not-a-general-bug`. 6d: cites (task 359).
- CI reading 1: SUCCESS @ 68c9d721f003 over 6 checks; CI reading 2: SUCCESS @ f4d1a09ca524 over 6 checks after 60s.
- Acceptance commit `f4d1a09ca`: "docs(task.359): accept — DoD, sprint review; registry ticked; 5c review carried" (it carried the 5c PR review report and the `pr_number` fix).
- Side-effects: PR canonical comment issuecomment-7525792295; tracker `done` comment `posted`; issue #1049 CLOSED (verified); board `done` → `already`.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **Step 3, fast gate attempt 1 (`npm run test:remote` on .249):** exit 124. The run hit its 30-minute limit with the server's load average at about 14 (`uptime`; the host is shared). Before the kill, one subtest failed: `merge-delete-branch-guard.test.mjs` "develop-next Step 0.1 reconciliation, executed". It is a `bash never produced an answer` timeout after 141 s, not an assertion, and it is in develop-next prose this task does not touch. Run alone, the file passes 96/96 in 6.4 s. The gate was re-run.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-08
**Gate Result**: CONCERNS (80/100)
**Issues Found**: 2 medium, both reproduced by QA. T359-QA-1: the 7.4 stageReason rule reads `not-attempted` as fine for a general bug. T359-QA-2: 6a counts the bug registry as expected on every run kind (a stray stage on a task run reads `; registry mirrored`).
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (mapper not dispatched; qa-task internal mapping, success criteria verified one by one in the QA report)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

- changes-requested: stage-disabled. Findings ingester not dispatched: the two findings were in context from this session's own QA run (no independent ingest).
- **T359-QA-2:** 6a binds `BUG_REG` only when `DOC_KIND=bug` and `STEM` matches `bug.[0-9]*`. `EXPECTED` and the `; registry mirrored` suffix read it, so a stray bug-registry stage on any other run reads `; 5c review carried`. New executed cases (bash + zsh): a task run, and a task-bug run.
- **T359-QA-1:** Step 7.4 now has a `reason` → action table. `not-attempted` is harmless only beside `not-a-general-bug`; every general-bug failure reason is routed to "log, fix by hand, git add". The checklist line matches. New executed case: a general bug with no row; the test looks up the emitted reason in the table and asserts it is not routed to "nothing".
- Mutation proofs: M1 (`BUG_REG` unconditional) → 4 red (both stray cases in both shells), covered. M2 (the "anything else" row's action reads "nothing") → 2 red (the no-row case in both shells), covered. Both restored from `cp` snapshot (`cmp` clean).
- Probe: `not-attempted` population = 2 (finalise SKILL.md, updated; develop-batch SKILL.md:1025, unaffected, since it is about the task tick). `registry mirrored` population = 1 (finalise SKILL.md, updated). Also updated: task § 3 (line 155) and the CHANGELOG entry. Move: patch, because these are two distinct defects in the deliverable.
- Local: staging file 32/32; six suites 309/309; `bundle:check` 0 problems; `validate` ✓.
- Fast gate (`npm run test:remote`): GATE_EXIT=0, 9727 tests, 0 fail.

**Fixes Applied**: T359-QA-1, T359-QA-2
**Commit**: `55d6ea7d3` (with gate.1 and qa.1; the implementation report is excluded). Pushed, since push-policy `qa-cycle` = push. PR comment issuecomment-7522729295; tracker `qa-fix-1` `posted`. PR #1050 state after the fix: OPEN.

### QA Cycle 2 — 2026-12-08
**Gate Result**: FAIL (70/100)
**Issues Found**: 1 high, 1 medium, both reproduced by QA with a control, both introduced by the cycle-1 fixes together.
- T359-QA-3: the 7.4 by-hand route whole-file adds the bug registry, and 6a hides the swept parallel row as `; registry mirrored`.
- T359-QA-4: `BUG_REG` keyed on `DOC_KIND` misses a general bug run without `--bug`.
**HIGH findings**: 1
**MEDIUM findings**: 2
**Traceability**: skipped (internal mapping, success criteria verified one by one in the QA report)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

- Full-diff refute pass (cycle 2): one Explore reviewer, returned in 71 s. Mutation spot-check (`BUG_REG` unconditional) → 4 red, covered. Run in a scratch worktree, then removed.
- Third strike: none (HIGH on gate 2 only). PR comment issuecomment-7522895583; tracker `qa-gate-2` `posted`.

#### qa-fix (5b)

- changes-requested: stage-disabled. Findings ingester not dispatched: the findings were in context from this session's QA run (no independent ingest).
- Narrowing residue: `skills/finalise/SKILL.md` (trigger: repeat subject; `repeat-subject.mjs` → `["skills/finalise/SKILL.md"]`).
  Move: narrow the contract. Finalise never `git add`s the bug registry. The engine cannot stage a row HEAD lacks: re-run after a hand add answered `already` / `row-not-in-index`. So an unstaged row is logged and left out, with `bug-registry-drift` as the backstop.
- **T359-QA-3:**
  - The 7.4 table gives each reason its own action: `no-registry` → nothing; `not-a-lifecycle-status` → fix the file and re-run; `row-malformed` / `ambiguous-row` → repair the row and re-run; `no-row` / `engine-unavailable` → the unstaged-row case.
  - The checklist line matches.
  - New: an executed no-row case with parallel row 91, where row 91 and the counter stay out and the subject claims no mirror; and a guard that no 7.4 table row contains `git add`. The executed case shows the route's outcome. It would also pass on the old prose, because it does not execute prose; the guard holds the instruction.
- **T359-QA-4:** `BUG_REG` is decided by the stem alone (`bug.{N}`, the engine's population); the `DOC_KIND` gate is gone. New executed case: a general bug with DOC_KIND=task reads `; registry mirrored` and row 91 stays out.
- Mutation proofs:
  - M3: re-adding the `DOC_KIND=bug` gate turned the DOC_KIND=task case red (2). Covered.
  - M4: routing `no-row` to "add the row by hand and `git add` the registry" turned the guard red (1). Covered.
  - Both were restored from a `cp` snapshot (`cmp` clean).
- Probe: `` git add` the registry ``, `staged by hand` and `DOC_KIND=bug` each gave a population of 1 (`skills/finalise/SKILL.md`), with hits at lines 2080 (task tick), 2367 (operator note), 56 and 3574 (Document-kind block). All are unaffected. Updated: the 7.4 table, the checklist, the 6a comment, the CHANGELOG entry and task § 3.
- Local: staging file 37/37; six suites 314/314; `bundle:check` 0 problems; `validate` ✓; `changelog-cites` ok.
- Fast gate: GATE_EXIT=0, 9732 tests, 0 fail.

**Fixes Applied**: T359-QA-3, T359-QA-4
**Commit**: `415d9ab73` (with gate.2 and qa.2; the implementation report is excluded). Pushed. PR comment issuecomment-7523886611; tracker `qa-fix-2` `posted`. PR #1050 state: OPEN.

### QA Cycle 3 — 2026-12-08
**Gate Result**: CONCERNS (80/100)
**Issues Found**: 2 medium and 1 low, reproduced by running the engine.
- T359-QA-5: cycle 2's QA-4 premise is false. In task mode 7.2 writes `accepted` before 7.4, so the engine answers `not-a-lifecycle-status` and stages nothing.
- T359-QA-6: the `not-a-lifecycle-status` action edits a status finalise does not own.
- T359-QA-7: stale prose and test titles.
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (internal mapping)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

- Scoped re-review (files since gate 2's head, 6 files). The reviewer returned in 108 s. PR comment issuecomment-7523984562; tracker `qa-gate-3` `posted`.

#### qa-fix (5b)

- changes-requested: stage-disabled. Findings were in context (no independent ingest).
- **T359-QA-4 withdrawn.** Its cycle-2 reproduction ran 7.4 on a file still at `ready-for-qa`, skipping 7.2, which writes `accepted` before 7.4 in task mode. It proved a state the flow never reaches, and that cost one full fix-and-QA cycle.
- Narrowing residue: `skills/finalise/SKILL.md` (trigger: repeat subject). Move: narrow the contract. 6a classifies only a `--bug` run of a general bug as a mirror and no longer models the task-mode path, where 7.4 stages nothing.
- **T359-QA-5:** `BUG_REG` is gated again on `DOC_KIND=bug`, keeping the stricter stem pattern. The 6a comment, the CHANGELOG and task § 3 drop "with or without `--bug`". The QA-4 test is replaced: it applies 7.2's `accepted` write, then asserts 7.4 answers `not-a-lifecycle-status` / `not-attempted` and a stray staged registry reads `; 5c review carried`.
- **T359-QA-6:** `not-a-lifecycle-status` → the unstaged-row case; never edit the status; in task mode, re-run as `/finalise --bug`.
- **T359-QA-7:** the bug-mode note is limited to `staged` / `already-staged`. "HEAD" became "the index" (verified: `stageRow` reads `git show :path`, registry-tick.js ~1227). Two test titles were corrected, and the QA-1 test now also asserts the `no-row` action names the unstaged-row case.
- Mutation M5: removing the `DOC_KIND` gate turned the QA-5 case red in bash and zsh (2). Covered. Restored from a `cp` snapshot (`cmp` clean). This replaces cycle 2's M3, which ran in the opposite direction.
- Probe:
  - `without --bug` / `` without `--bug` ``: develop-bug step-7 doc is unaffected (it says the flag is required); finalise SKILL.md is updated at the 7.4 row.
  - `DOC_KIND=task`: finalise SKILL.md lines 67 and 71 are the Document-kind block, unaffected.
  - `fix the file`: finalise line 904 and ensure-bug-jira-issue are unrelated, unaffected.
  - Also updated: the CHANGELOG and task § 3.
- Local: 37/37; six suites 314/314; `bundle:check` 0; `validate` ✓; criteria drift `clean`.
- Fast gate: GATE_EXIT=0, 9732 tests, 0 fail.
- PR body refreshed (`gh pr edit 1050 --body-file`) to describe the current diff before 5c.

**Fixes Applied**: T359-QA-5, T359-QA-6, T359-QA-7
**Commit**: `892ed9201` (with gate.3 and qa.3; the implementation report is excluded). Pushed. PR comment issuecomment-7524504339; tracker `qa-fix-3` `posted`. PR #1050 state: OPEN.

### QA Cycle 4 — 2026-12-08
**Gate Result**: CONCERNS (90/100)
**Issues Found**: 1 medium, 1 low
- T359-QA-8: the 7.4 advice to re-run a task-mode general bug as `/finalise --bug` cannot succeed. The file already reads `accepted`, and bug mode skips 7.2.
- T359-QA-9: the `already-staged` suffix claim; no table assertion for `not-a-lifecycle-status`.
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (internal mapping)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 4 of 5)

- Scoped re-review (files since gate 3's head, 6 files). The reviewer returned in 73 s. PR comment issuecomment-7524573945; tracker `qa-gate-4` `posted`.
- Provenance: the Document-kind hint-and-continue path is on `origin/develop`, untouched by this branch. Its task-mode `accepted` write is pre-existing and goes to `recommendations.future` (`provenance: pre-existing`).

#### qa-fix (5b)

- Narrowing residue: `skills/finalise/SKILL.md` (trigger: repeat subject). Move: narrow the contract. The 7.4 row only names the unsupported path and routes it to the log; it gives no recovery that it cannot deliver.
- **T359-QA-8:** removed the re-run advice. The row now says this is the unsupported path the Document-kind block warns about and 7.7 refuses.
- **T359-QA-9:** the bug-mode note says the suffix appears when the staged registry differs from HEAD. The QA-5 case asserts the `not-a-lifecycle-status` table row: unstaged row, never edit the status, no re-run.
- Mutation M6: restoring the re-run advice turned the QA-5 case red in bash and zsh (2). Covered; restored (`cmp` clean).
- Probe: `re-run as` → only the removed clause; no other hits in canonical sources. PR body updated to match.
- Local: 37/37; six suites 314/314; `bundle:check` 0; `validate` ✓.
- Fast gate: GATE_EXIT=0, 9732 tests, 0 fail.

**Fixes Applied**: T359-QA-8, T359-QA-9
**Commit**: `c638e6446`. Pushed. PR comment issuecomment-7525115848; tracker `qa-fix-4` `posted`.

### QA Cycle 5 — 2026-12-08
**Gate Result**: PASS (95/100)
**Issues Found**: 0 gating; 2 low advisory points (cycle-5 CR-1 wording, CR-2 engine message, the latter pre-existing), recorded in `recommendations.future`.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (internal mapping)
**PR Review**: next — Step 5c
**Loop exit**: PASS at cycle 5 of 5
**Action**: Step 5c `/review-pr`

- Scoped re-review (since gate 4's head, 5 files); the reviewer returned in 45 s. CR-2 was verified against `registry-tick.js:832`. CI on c638e6446: 4 pass, 1 pending. PR comment issuecomment-7525171424; tracker `qa-gate-5` `posted`.

### Step 5c — PR Review — 2026-12-08
**Verdict**: ⚠️ CONCERNS (conformance lens only, `--no-code`)
**Report**: task.359.pr-review.1.finalise-bug-stages-registry-row.md (`reviewed_gate`: gate.5; selector `current`)
- PC-1 (consistency, medium/high): no `pr_number:` in the frontmatter. Verified: 7 of the 8 sibling tasks carry one. Fixed: `pr_number: 1050` added (documentation only; rides the acceptance commit).
- PC-2 (consistency, low/low): section 9 checkboxes unticked. Left for /finalise.
- No `category: coverage` finding → exit to Step 7.
- Anchors checked against 68c9d721f003 (head-branch): PC-1 `no-line` (ref is a frontmatter field, recorded verbatim), PC-2 `unchecked-text`. `--comment` not passed: no PR comment.
**Action**: Proceeding to Step 7 /finalise

---

## Completion

**Finished**: 2026-12-08T17:48Z
**Final Status**: Completed
**Branch**: feature/task.359.finalise-bug-stages-registry-row
**PR**: https://github.com/Gamaroff/agent-skills/pull/1050
**QA Iterations**: 5 (gate 5 PASS 95)
**DoD Summary**: task.359.dod.1.finalise-bug-stages-registry-row.md — ACCEPTED
**Tracker debt**: none
