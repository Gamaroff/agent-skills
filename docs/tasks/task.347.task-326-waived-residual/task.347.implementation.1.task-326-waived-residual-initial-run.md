# Implementation Report: Task 326's waived residual is closed

**Task**: `task.347.task-326-waived-residual.md`
**Run Number**: 1
**Started**: 2026-12-07 14:55
**Status**: Completed
**Report format**: 2

---

## Summary

Refuse a `skills-config.yaml` document-marker row that carries content (`--- {pipeline: …}`) on both the `ci` and `pipeline` paths, and classify the unconfirmed `1. <!-- c` criteria-scan finding.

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
| Board status        | In Progress ✅                                                              |
| Tracker Issue       | #997 (GitHub)                                                              |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done | Branch `feature/task.347.*` exists in git                             | Branch created at `db55d1657` | —                    | 2026-12-07T14:56Z |
| 2. review-task             | ✅ Done | `task.347.review.{N}.{name}.md` exists (or skip logged)               | review.1 — READY TO IMPLEMENT 9/10; committed `952492faa` | —                    | 2026-12-07T14:58Z |
| 3. develop                 | ✅ Done | Task status == `Ready for Review`                                      | Inline; 3/3 phases; ci:fast 9630/0; commits `93f13343e`, `8ab5e7c02`; Phase 1 → bug.24 | —                    | 2026-12-07T15:23Z |
| 4. create-pr               | ✅ Done | PR URL; issue comment posted                                           | PR #1040: https://github.com/Gamaroff/agent-skills/pull/1040 | —                    | 2026-12-07T15:24Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.347.qa.{N}.*.md`; `task.347.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 4 QA cycles, 3 fixes; gate 4 PASS 100; 5c APPROVE (pr-review.1); bug.25 filed | —                    | 2026-12-07T17:22Z |
| 7. finalise                | ✅ Done | `task.347.dod.{N}.*.md`; task `status: accepted`                      | dod.1 GAPS (link-check red), fixed `44440cdf1`; dod.2 ACCEPTED, acceptance commit `37671e899`; CI 1 & 2 SUCCESS; #997 closed | —                    | 2026-12-07T18:27Z |
| 8. commit-changes          | ✅ Done | All artifacts committed and pushed                                     | Report only (acceptance artefacts rode 6a) | —                    | 2026-12-07T18:28Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-07

- Invoked by `/develop-next` (registry fallback, T347) with `--defaults`; no previous run detected (no branch, PR or report).
- Feature branch base: develop — source: recommended (`--defaults`, resolved by pipeline-answers.js; 0 questions asked)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector (Phase 0 run inline: risk_level low, phase_count 3 (not < 3), single_module true → standard)
- Skips: none; refused: none
- qa-planning gate: skipped (auto — no prompt)
- Task status `planned` → proceed; Step 2 `/review-task` validates and promotes.
- Always-load files resolved: 3 files — from skills-config.yaml `devLoadAlwaysFiles`
- No wireframe block; WIREFRAME_OPEN=[]

### Step 1 — create-branch

- Branch `feature/task.347.task-326-waived-residual` cut from `develop` at `db55d1657`, pushed with tracking. Report stashed/restored around branch creation.
- Lock written (`current_step: 2`), answers persisted.
- Tracker work-started comment: posted. GitHub board: work-started → transitioned (In Progress). Priority already set (P3 Low) — left alone.

### Step 2 — review-task

- No prior review report → `/review-task` ran. Output format auto-answered: Comprehensive report; Step 8.5 auto-answered: apply all critical + important fixes; Step 9 auto-answered: Yes, fixes complete.
- Review report: `docs/tasks/task.347.task-326-waived-residual/task.347.review.1.task-326-waived-residual.md` — READY TO IMPLEMENT, 9/10, 0 critical / 1 important (fixed) / 3 optional (2 fixed).
- Planned promoted to Ready for Development by review-task. Reviewed blob stamped (stored).
- Pre-pass agents B/C not dispatched; checks done inline (independence loss recorded in the review report).
- Reviewed document committed: committed (`952492faa`). Review outcome comment skipped here — review-task posted `review-task-1` (posted).
- Tracker key unchanged since Step 1 (#997) — no re-fire.

### Step 3 — develop

- Pre-develop surface map: 9 files across `shared/resources/` (ci-tree-equivalence.js, criteria-section.js, finalise-rerun-at-head.js, two test suites), `docs/reference/configuration.md`, `CHANGELOG.md` and the bundled `references/` copies. Done inline, not by an Explore subagent: the task names every file. Independence loss recorded.
- Plan file found: `task.347.plan.task-326-waived-residual.md` — included as implementation context.
- Step 3 inline — /develop not invoked: the plan names every hunk, and the surface map is above.
- Fast gate precondition: `develop.fastGateCommand` = `npm run ci:fast`, which is defined.
- **Phase 1 probe** (scratch copy of `finalise-rerun-at-head.test.mjs` at `952492faa`, removed afterwards, tree clean): `1. <!-- c`/2sp → none-named; `1. text`/2sp (no comment) → none-named; `1. <!-- c`/3sp → none-named; `- <!-- c`/2sp → scan-broken; empty → scan-broken; column-0 `<!-- c` → scan-broken; `1. text` with no fence → none-named; `` 1. `echo a` passes `` → ran.
- **Phase 1 decision:** wrong answer (by the engine's own AC-heading model), fix not local, so it was filed as general bug.24 (`docs/bugs/bug.24.rerun-misses-ac-heading-command/`). Cause: `RE_NUMBERED` (`criteria-section.js:28`), read at `:107`. Advisor consulted: it flagged that "correct behaviour" would contradict the plan's own "silently dropped = wrong" sentence. Recorded as wrong + not local.
- **YAML corpus**: 1370 tracked files through `parseConfig` and `parsePipelineConfig`. The baseline was taken before any code change (`shared/` identical to develop `db55d1657`), then re-run after: **0 changed answers**. Before and after: ci throws 0, pipeline throws 2 (pre-existing). Shape grep (`^(---|\.\.\.)[[:space:]]+[^[:space:]#]`) over the tracked YAML: 0 files.
- **Red run** (before the regex): both new tests ✖. The ci test failed on its first case (the alone-in-file case, already refused by `assertMapping`, so the test was corrected to expect that message). The pipeline test failed on `--- {pipeline: …}` with "Missing expected exception". 2 pass (CR5-1, CR6-3 controls), 2 fail.
- **Per-case red/green** (each case of both new tests, against the develop `db55d1657` engine and then the branch). On develop: ci alone → refused (assertMapping); the other 4 ci cases → READ `enabled: true` (defaults); all 6 pipeline cases → READ `batched` (defaults); 12 controls → READ as configured. On the branch: all 11 refused cases → REFUSED (10 by the new rule, ci-alone still by assertMapping); 12 controls unchanged.
- **Green**: `ci-tree-equivalence.test.mjs` + `push-policy.test.mjs` = 182/182 pass.
- **Mutation 1** (rule disabled): both new tests ✖, controls ✔ → the rule is held.
- **Mutation 2** (`(?!#)` dropped, the plan's predicted red): all 4 ✔. The lookahead is held by no input, because `significantLines` drops `--- # c` first. **Decision: ship without `(?!#)`.** The task § 3 Target Architecture and the code comment now say so. The plan's mutation prediction was wrong; the plan file is left as the record of intent.
- Docs: `configuration.md` refused-rows paragraph and CHANGELOG `[Unreleased]` → Changed, Breaking (narrow) entry. `npm run bundle`: 8 `references/` copies refreshed.
- Fast gate: `CI=true npm run test:remote` → TEST_EXIT=0, 9630 tests, 0 failures (run 2, after the prettier fix). CHANGELOG placement: 1026 bullets below the first release heading at the merge base and on the branch, so nothing was added inside a shipped release. `changelog-cites.sh task.347` → cites.
- Commits via /commit-changes: `93f13343e` (feat: engine, tests, bundle, docs, CHANGELOG) and `8ab5e7c02` (docs: task record + bug.24 + registry). The implementation report was excluded.
- Development completion comment posted to github issue 997 (develop-complete).

### Step 4 — create-pr

- SCOPE_PATHS: the task dir, CHANGELOG.md, docs/bugs (+ bug.24 dir), docs/reference, shared/resources (+ tests), 8 skills/*/references. Nothing held (the only untracked file was the report, which is in scope).
- Report links: doc-links ok (0 relative). Report first commit `fbd396318`. Pushed.
- PR #1040 created: https://github.com/Gamaroff/agent-skills/pull/1040 (base develop, Closes #997). The body was written inline from the commits, not by the Explore summariser: the diff is small and fully described in the task record.
- Leak check: OK. Lock `pr_url` set. Post-PR state check (inline `gh pr view`, not the poller subagent): PR #1040 state = OPEN, errors = 0.
- Issue comment in-review: posted. GitHub board: in-review → stage-disabled.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 2: the plan-file anchor fix was committed with a raw `git commit` (`e01d95761`), not `/commit-changes`. The commit is correct and scoped to one file; recorded as a process deviation.
- Step 3, fast gate run 1 (`CI=true npm run test:remote` → `ci:fast` on .249): TEST_EXIT=1 at `prettier --check`. `shared/resources/tests/push-policy.test.mjs` was not formatted (the multi-line `assert.throws`). Fixed with `prettier --write` on the three changed source files; the local `prettier --check .` is clean. Gate re-run.
- Step 7, /finalise dod.1, first AC pass (at `56549f2d6`): #4 FAIL (medium) because the T347-CR-201 tests had no red-run record, and #7 FAIL (low) because the corpus was last measured on the cycle-1 engine. Per the record-criteria rule both were measured and written into qa.4 § "Records added at /finalise (dod.1)", committed `772cc4418`. CR-201 is red on the cycle-1 engine and green at HEAD. The corpus is 1374 files with 0 changed. The AC re-run gave 8/9 PASS, with #6 CI-deferred.
- Step 7, /finalise dod.1, **DoD gaps → HALT.** CI reading 1 = FAILURE @ `772cc44180a3`, from `link-check` alone: `mailto:yaml@2.9.0 → Status: 400`, a bare `yaml@2.9.0` at `task.347.qa.3…md:35` that markdown-link-check autolinks as an email address. It has been red since `418d7e18c` (gate 4 PASS and 5c APPROVE never read remote CI). `test` (run 47879826834) and `validate` are green. Step 8a does not apply: its docs-link clause needs `doc-links.js` to reproduce the red, and that engine checks relative links only, exiting 0. Security: 108 probes, 0 reproduced. Observations #236 and #237 logged. Fix (docs-only, resume at step 7): backtick the token, commit, push, re-run `/finalise`.
- Step 7, resumed (develop-next): the fix was committed as `44440cdf1` (markdown-link-check exits 0). /finalise dod.2 ran a scoped re-run (#6 re-judged, 8 carried). The probe plan was reused from dod.1: 108 probes, 0 reproduced. CI reading 1: SUCCESS @ `44440cdf15b8` (6 checks), so #6 → PASS and the DoD was ACCEPTED. The acceptance commit `37671e899` also carries the untracked dod.1 artefacts and the 5c carry. CI reading 2: SUCCESS @ `37671e899292` over 6 checks after 210s. 6d cites (task 347). The canonical PR comment is posted. #997: comment posted and CLOSED; board `done` → already. Registry ticked (staged into 6a).

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-07
**Gate Result**: PASS
**Issues Found**: 1 — T347-CR-101 (LOW): the refusal also reaches `parseRerunList` (finalise); untested and undocumented. Code-review CR-1, reproduced by QA.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

- Findings ingested inline: one finding, already in context. The ingester subagent was not dispatched.
- T347-CR-101 fixed:
  - New test `finalise: a document marker that carries content on its row is refused, not read as no list (T347-CR-101)` in `finalise-rerun-at-head.test.mjs`: 4 refused cases, 6 controls.
  - CHANGELOG entry and `configuration.md` now name the `finalise` path, and note that `developNext.mergeStrategy` reads such a file as not stated, as before.
- mutation-proven: rule disabled → the T347-CR-101 test went red → covered (reverted; the `git diff` of the engine is empty).
- Probe: `git grep -F -i 'document marker that carries content'` over executed docs. Population 0 executed documents: the rule is stated only in `docs/reference/configuration.md` and `CHANGELOG.md`, and both were updated. The task document's § Scope line describes the original scope and is left as written.
- changes-requested stage: stage-disabled.
- Fast gate: `CI=true npm run test:remote` (`ci:fast`) → TEST_EXIT=0, 9631 tests, 0 failures.
- Commit `e2b9de60b` (fix + gate 1 + QA report 1 + probe record); push-policy `qa-cycle` → push (code changed); pushed. The PR comment and the tracker `qa-fix-1` comment were posted.

### QA Cycle 2 — 2026-12-07
**Gate Result**: CONCERNS
**Issues Found**: 3. T347-CR-201 (MEDIUM): the rule refuses `--- !!map` / `--- &a` before a block mapping, which develop read correctly; this is the task's own named Medium risk, realised. T347-CR-202 (LOW): the CHANGELOG developNext "as before" claim is false. T347-CR-203 (LOW): the CHANGELOG example, alone in the file, was already refused. T347-CR-101 is fixed.
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (not re-run — cycle 2)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)

- **T347-CR-201**: added `RE_MARKER_PROPERTIES_ONLY` (`---` followed only by `!tag` / `&anchor` tokens and an optional comment). `writtenKeys` skips such a row before the marker refusal.
  - Still refused: `--- !!map {…}`, `--- &a x` and `... !!map`.
  - New controls: two tests (ci and pipeline) and finalise cases.
  - Mutation-proven: with the skip disabled, all 3 tests went red. The engine diff was reverted clean.
  - Linear: 40k properties take 11 ms.
- **T347-CR-202 / T347-CR-203**: CHANGELOG reworded.
  - The example now has a second key, and the text says a marker row alone was already refused as not a mapping.
  - It now says the push-policy read stops before `developNext.mergeStrategy`. This replaces the false "as before" claim, which the cycle-1 qa-fix bullet above also repeated.
  - `configuration.md` names the node-properties shape.
- **CR-4** (future): the task doc anchor now reads `:1181 (as of 27531e201)`.
- Step 2.6 trigger (b): no repeat subject. Cycle 1 named the finalise test; cycle 2 names the engine and CHANGELOG. → patch.
- Probe: `git grep -i 'mergeStrategy.*as before|null before and after'` matched only the gate 1 history and the implementation report. Both are records, and they stay as written; QA report 2 records the correction.
- Fast gate: `CI=true npm run test:remote` → TEST_EXIT=0, 9633 tests, 0 failures.
- Commit `52377ac02`. Push-policy `qa-cycle` decided push, and it was pushed. The PR comment and the tracker `qa-fix-2` comment were posted.

### QA Cycle 3 — 2026-12-07
**Gate Result**: CONCERNS
**Issues Found**: 4, all reproduced by QA.
- T347-CR-301 (MEDIUM): the property-token grammar admitted `--- !!map{…}` / `--- &r{…}`, which silently gave the defaults.
- T347-CR-302 (MEDIUM): a properties-only marker stayed rows[0], so a file indented whole silently gave the defaults.
- T347-CR-303 (LOW): the CHANGELOG pipeline-path sentence is false.
- T347-CR-304 (LOW): an NBSP inside an anchor name is refused.

T347-CR-201..203 are fixed.
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (not re-run — cycle 3)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

#### qa-fix (5b)

- **Narrowing residue**: the marker-row boundary, with a finding in three cycles running (finalise path, then valid YAML refused, then the grammar admitting nodes). Trigger (b) (`repeat-subject.mjs`): cycle 2 named `ci-tree-equivalence.js` and the cycle-2 fix changed it, so the subject repeats.
- **Move: narrow the contract.** The property-token grammar is replaced by an allow-list:
  - Admitted: `!!map`, `!<tag:yaml.org,2002:map>`, and `&[A-Za-z0-9_-]+`, then an optional comment.
  - Everything else on a `---` row is refused. This settles T347-CR-304 as a deliberate refusal, now documented.
  - Properties-only rows are filtered out of `rows` before the indent reference is taken (T347-CR-302).
- **Must-refuse cases added on three paths:** flow-adjacent `!!map{…}`, `&r{…}` and `&r[1]`; `!foo`; `!!str`; an NBSP anchor; and on the pipeline path, the indented-whole file under `---`, `--- !!map` and `--- &root`.
- **Mutation-proven:**
  - Restoring the token grammar → 3 tests red.
  - Restoring the in-loop skip in place of the filter → the pipeline test red on the indented case.
  - Both reverted; `grep MUTATION` finds 0.
- **Linear:** 90k-character property rows take 5 ms.
- **CHANGELOG (T347-CR-303):** the "already refused" sentence is scoped to ci and finalise, and says the pipeline path read the file as defaults. The CHANGELOG and `configuration.md` both state the allow-list.
- Gate-3 PR comment and tracker `qa-gate-3` comment were posted.
- Fast gate:
  - Attempt 1: TEST_EXIT=1, failing only the doc-links corpus. Gate 3 and QA report 3 were untracked and linked from the task doc (stage-before-gate).
  - After staging them, the test passed locally, and attempt 2 gave TEST_EXIT=0 (9633 tests, 0 failures).
- Commit `418d7e18c`, pushed under push-policy `qa-cycle`. PR comment and tracker `qa-fix-3` comment were posted.

### QA Cycle 4 — 2026-12-07
**Gate Result**: PASS
**Issues Found**: 0 open. T347-CR-301 to 304 are fixed. The reviewer's 3 further findings were reproduced on develop `db55d1657` and are pre-existing:
- CR-1, a mid-file indented second document read as defaults: filed as bug.25.
- CR-2, repeated properties read: `recommendations.future`.
- CR-3, `significantLines` and `writtenKeys` disagree, both refuse: `recommendations.future`.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 4)
**PR Review**: APPROVE
**Loop exit**: route 1 (clean gate): `classifyLoopRoute` → continue (`no-open-residue`), which is route 1's clean gate.
**Action**: Proceeding to 5c
- 5c: `/review-pr --effort medium --comment --no-code` → `task.347.pr-review.1.task-326-waived-residual.md`, verdict ✅ APPROVE.
  - Findings: two low doc findings, PC-1 (Files Summary item 5) and PC-2 (allow-list not described). Both anchors were verified against `56549f2d6`.
  - Both were classified doc-only and fixed in the task document, then carried, staged, into the 6a acceptance commit.
  - The 5c edits were made before the classify block by mistake. They were saved aside, the file was restored to HEAD and classified, and the edits were re-applied.
  - The summary PR comment was posted, and `ready-for-merge` returned stage-disabled.

Decision: the advisor was consulted before routing. Provenance was verified against the base engine copy, not taken from the reviewer's confidence.

---

## Completion

**Finished**: 2026-12-07T18:28Z
**Final Status**: Completed
**Branch**: feature/task.347.task-326-waived-residual
**PR**: #1040 https://github.com/Gamaroff/agent-skills/pull/1040
**QA Iterations**: 4 (3 fixes); gate 4 PASS 100/100
**DoD Summary**: `task.347.dod.2.task-326-waived-residual.md` — ACCEPTED (dod.1 GAPS, superseded)
**Tracker debt**: none

### Completion Summary

Implemented the refusal of a `skills-config.yaml` document-marker row that carries content on the ci, pipeline and finalise paths. The final form is an allow-list of root properties (`!!map`, `&anchor`), dropped before the indent reference. The `1. <!-- c` finding was filed as bug.24. QA took 4 cycles: each of cycles 1–3 found a new edge in the marker grammar, so cycle 3 narrowed the contract to an allow-list instead of patching again. /finalise dod.1 halted on a CI `link-check` red: a bare `yaml@2.9.0` in qa.3 was autolinked as `mailto:`. The fix was docs-only, and dod.2 accepted with CI SUCCESS on both readings.
