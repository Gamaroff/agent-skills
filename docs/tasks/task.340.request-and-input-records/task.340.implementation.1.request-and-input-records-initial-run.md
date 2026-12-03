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
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1008: https://github.com/Gamaroff/agent-skills/pull/1008 | —                    | 2026-12-03T10:18Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.340.qa.{N}.*.md`; `task.340.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 3 cycles, gate 3 PASS (95); 2 qa-fix cycles (CR-1, CR2-1/2); PR review APPROVE (PC-1 carried) | —                    | 2026-12-03T11:36Z |
| 7. finalise                | ✅ Done    | `task.340.dod.{N}.*.md`; task `status: accepted`                       | DoD 1 ACCEPTED; acceptance commit `b89e4a0a2`; CI readings 1 and 2 SUCCESS; #950 closed | —                    | 2026-12-03T11:52Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-12-03T11:52Z |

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
- Commits (inline, not via /commit-changes; scoped `git add`): `61c510451` feat(doc-id) code, tests, standard, CHANGELOG and bundled copies; `cb7a459f8` docs(task.340) task, review and report. Leak check: every path in scope. Pushed; local HEAD equals origin.
- PR body written inline (no summariser subagent: 8 source files).
- PR created: https://github.com/Gamaroff/agent-skills/pull/1008 (base develop, Closes #950). Post-PR state: OPEN, checked with `gh pr view` inline, no poller subagent.
- Tracker: in-review comment `posted`; GitHub board: in-review → stage-disabled.
- develop-next run state: prNumber 1008.
- Step 7: `/finalise` loaded with the Skill tool (repository copy, `skill-resolution.js check`: repo; `loaded`: recorded). Preconditions ok; record criteria ok (#4 confirmed in qa.1); re-run at head not-configured; scope full (no prior record). Four DoD agents ran in parallel: AC PARTIAL (#5 deferred to CI), security PASS, compliance NOT_APPLICABLE, docs PASS. AC YAML and probe plan both extracted byte-exact from the agents' transcripts.
- Step 7 security: boundary declared; 2 controls probed (`isWorkItemDocument`, `doc-id.js#parse`), 20 executed, 0 reproduced, 0 escapes, 0 refusals. Record `task.340.dod.1.security.run.json`. One spec challenge for the owner (a non-canonical `prd.6.request.vendor-questions.md` parses; refused only through the whole-name branch).
- DoD summary: docs/tasks/task.340.request-and-input-records/task.340.dod.1.request-and-input-records.md
- CI reading 1: SUCCESS @ 8ed2ef24afbed1f413bb366f143dfd821cbac082 (6 checks; it graded #5 PASS, AC_OVERALL re-folded to PASS); CI reading 2: SUCCESS (tree-equivalent to 0596450ae830) @ b89e4a0a29ecd7202ec0e7f59a910342588167fb over 6 checks after 30s.
- Acceptance commit `b89e4a0a2` (`docs(task.340): accept — DoD, sprint review; registry ticked; 5c review carried`): it carries the PR review report and the gate 2 PC-1 fix staged at 5c. Pushed; 6b assertions passed; the CHANGELOG cites task 340 (6d).
- PR canonical comment: https://github.com/Gamaroff/agent-skills/pull/1008#issuecomment-7377259396
- DoD body posted to PR — comment URL: https://github.com/Gamaroff/agent-skills/pull/1008#issuecomment-7377276826
- Tracker: issue #950's Document link re-pointed. It pointed at the pre-renumbering `task.326` path; it now points at `task.340.request-and-input-records.md` on develop. `done` comment `posted` by /finalise; the orchestrator's own `done` comment not sent, because the stage marker already holds it and a second call answers `already`.
- GitHub Issue #950 — close: CLOSED ✅ (checked with `gh issue view`, not the poller subagent).
- GitHub Issue #950 — board: done → already.
- Task registry: row 340 ticked `planned` → `accepted`, staged into the acceptance commit.
- Accept gap: journal empty — no tracker debt.
- Task completed.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 3, fast gate run 2: exit 124. It hit `test:remote`'s 30-minute default with no verdict, at test 4473. Server load average was 54.28 (`uptime` on .249) while tinker-city CI containers ran beside it. Not a test result: re-run with `--timeout-min 60`.
- Step 5a, QA `test:remote` (`--timeout-min 60`): exit 124 at test 5753, 0 failures, .249 load 38. Not a verdict. The test criterion was read from PR CI's `test` job, green on `cb7a459f8` (run 47084756945).
- Step 5a, cycle 2: gate 2's `updated:` reads `2026-12-03T12:05:00Z`. That value was typed, not taken from `date -u`, and the real time was about 11:2xZ. The freshness check keys on `head:`, so nothing reads it. 5c (PC-1) then set it to `11:30:16Z`, the author time of the commit that carried it, which is its real upper bound. Gate 3's time was taken from `date -u`.
- Step 3, fast gate run 3 (`--timeout-min 60`): 9460 pass, 2 fail. `ci-tree-equivalence.test.mjs` "SEC-1b: an external SIGTERM … kills the check's whole process group" and `setup-consumer-agent-links.test.mjs` "Ctrl-C in the list leaves autowrap on and links nothing" are signal and terminal-timing tests, and this change touches neither file nor its subject. Run alone on the laptop (`node --test` on both files): 153 pass, 0 fail. Read as load flakes from the shared server, not a verdict on this change. The §6 guard that failed in run 1 passed in run 3. PR CI and the merge gate's `npm run ci` re-run the full suite.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-03
**Gate Result**: PASS (95/100), head `cb7a459f8`
**Issues Found**: 1 open: CR-1 (low). The `isCoLocatedArtifact` exclusion matches the word in any dot segment, so `task.139.qa.1.input.md` is refused. Reproduced against `origin/develop`.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: mapped (internal)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken (route classifier: `continue`, high-counts-missing, cycle 1)
**Action**: Running qa-fix (cycle 1 of 5)

**qa-fix cycle 1**: CR-1 fixed in `shared/resources/finalise-fix-and-recheck.mjs`. `isCoLocatedArtifact` now excludes on the kind doc-id parses (`NOT_FINALISED_ARTIFACTS`: bug, request, input). A name doc-id reads no kind from keeps the whole-segment test. New test "isCoLocatedArtifact excludes on the kind doc-id reads…" failed before the fix (`task.139.qa.1.input.md`) and passes after. Mutations, each reverted:
  - drop the null-kind fallback → the new test is red (`task.139.request.md`);
  - drop `request` from the list → the new test and the task.340 refusal test are red;
  - drop `input` from the list → the same two are red.
Behaviour also widens for `task.139.qa.1.bug.md`, now admitted as a QA report. The only writer reading this is finalise's 8a admission, which edits QA, DoD and review reports. Every importing suite passes (303/303), and `bundle:check` reports 0 problems. Findings were ingested inline from the gate this run wrote, with no ingester subagent, so independence was lost. Pre-fix mapping was also done inline.

### QA Cycle 2 — 2026-12-03
**Gate Result**: CONCERNS (80/100), head `7e102cee9`
**Issues Found**: CR-1 closed. Two new findings:
  - CR2-1 (medium): the cycle-1 fix admits a record word that stands before an admitted kind (`task.139.request.qa.1.x.md`). Reproduced.
  - CR2-2 (low): non-canonical names ignore a trailing record word.
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: mapped (internal)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken (CONCERNS with an open entry; cycle 2 is too early for the diminishing-returns exit)
**Action**: Running qa-fix (cycle 2 of 5)

**qa-fix cycle 2**: the record word may now stand only as the canonical trailing slug of an admitted kind. Every other segment is tested, and a non-canonical name is tested whole (`RECORD_SEGMENT_RE`). New should-refuse cases cover both shapes, plus a sub-story pair. Mutations, each reverted:
  - always test the whole name → red on `task.139.qa.1.input.md`;
  - skip the segment test when a kind parses (the cycle-1 code) → red on `task.139.request.qa.1.x.md`.
Importing suites pass 409/409, and `bundle:check` reports 0 problems. Narrowing residue: `isCoLocatedArtifact`, flagged by the repeat-subject trigger on the second gate. Move: narrow the contract. The word is admitted in exactly one position, and every other shape is refused, rather than adding another rule.

### QA Cycle 3 — 2026-12-03
**Gate Result**: PASS (95/100), head `0596450ae`
**Issues Found**: none open. CR-1, CR2-1 and CR2-2 are closed. Refute pass: about 80 names, and a 3,855-pair tree scan with 0 differences from develop. N1 and CR-2 are routed to future.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: mapped (internal)
**PR Review**: APPROVE — `task.340.pr-review.1.request-and-input-records.md`. One low trail finding, PC-1: gate 2's typed `updated:`. Carried as a doc-only fix: set to the authoring commit's time, its real upper bound.
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review)

---

## Completion

**Finished**: 2026-12-03T11:52Z
**Final Status**: Completed
**Branch**: feature/task.340.request-and-input-records
**PR**: https://github.com/Gamaroff/agent-skills/pull/1008
**QA Iterations**: 3 (2 qa-fix cycles)
**DoD Summary**: docs/tasks/task.340.request-and-input-records/task.340.dod.1.request-and-input-records.md
**Tracker debt**: none

**Completion Summary**: `request` and `input` were added to doc-id's artifact vocabulary. `finalise` (`isCoLocatedArtifact`) and `tracker-reconcile` now read both records as artifacts they never edit, and the naming standard and CHANGELOG say so. QA took 3 cycles. Cycle 1 found the exclusion matching the word in any segment (CR-1). Its fix, which keyed on the parsed kind, let a record word before an admitted kind through (CR2-1/CR2-2), so cycle 2 narrowed the word to the canonical trailing slug. Every fix was mutation-proved. Gate 3 passed at 95, and the PR review approved. The DoD probed both admission predicates (20 candidates, 0 reproduced) and graded the suite criterion from CI. Future work: N1 (a null-slug guard) and CR-2 (derive the hand-kept artifact lists from `ARTIFACTS`).
