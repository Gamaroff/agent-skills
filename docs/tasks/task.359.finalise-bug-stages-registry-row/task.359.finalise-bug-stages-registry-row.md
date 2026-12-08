---
id: task.359
title: "finalise --bug stages the bug registry row"
type: task
description: "In bug mode, /finalise Step 7.4 stages the general bug's registry row with registry-tick.js --bug-status --stage, so the 6a acceptance commit never carries the bug report without its mirrored registry row."
tags: [finalise, observation, bug-registry, develop-bug]
category: refactoring
status: accepted
priority: Medium
created: 2026-12-08
updated: 2026-12-08
completed_date: 2026-12-08
assignee:
estimated_effort_hours: 8
github_issue: 1049
pr_number: 1050
---

# Technical Task: finalise --bug stages the bug registry row

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.359.review.1.finalise-bug-stages-registry-row.md` implemented 2026-12-08
**GitHub Issue**: [#1049](https://github.com/Gamaroff/agent-skills/issues/1049)

---

## 1. Overview

A general bug's status lives in two places: the bug file's frontmatter and its row in
`docs/bugs/bug-registry.md`. `bug-registry-drift.test.mjs` fails on any commit where the two
disagree. `/finalise --bug` 6a commits the bug report and the DoD file, and nothing else. When the
report's last status write and its mirrored row are both uncommitted, 6a ships the report without
the row, and CI reading 2 goes red on the acceptance head.

The task path already solves this. Step 7.4 runs `registry-tick.js --stage`, which puts **this
task's row** in the index without a whole-file add. This task gives bug mode the same call, using
`--bug-status --stage`.

**Scope**: `skills/finalise/SKILL.md` Step 7.4 (new call and bug-mode marker), 6a (its `EXPECTED`
and `REG_SUFFIX` lines and bug-mode note) and the skip table's `registry-tick` / `acceptance-commit`
rows; an executed test; bundled copies; CHANGELOG.

**Origin**: observation #240, from bug 26 (PR #1047).

---

## 2. Motivation

### Current Problems

1. **The acceptance head fails a guard the pipeline itself maintains.** On bug 26, commit
   `5d3d79b45` (`docs(bug.26): DoD verified — finalise --bug`) changed only the bug report and the DoD
   file (`git show --stat 5d3d79b45`). The report read `ready-for-qa`, but the committed registry row
   still read `reopened`. `bug-registry-drift` failed, and CI reading 2 was red.
2. **The recovery broke the publish boundary rule.** The rule says HALT
   `ci-not-green-on-acceptance-head`. Bug 26's session fixed forward instead, with commit `23d2fc38b`
   (`docs(bug.26): mirror registry row to ready-for-qa …`, registry only). The deviation is logged in
   the bug 26 implementation report's Issues Log.
3. **The mirror writer and the committer are different steps.** develop-bug and `/qa-fix` call
   `registry-tick.js --bug-status` at every status write. Only the working tree changes. Whether the
   row reaches a commit depends on which later commit happens to sweep it in.

### Benefits

1. **The report and its row travel together.** The acceptance commit carries both, by construction.
2. **Uses the existing engine.** `--bug-status --stage` already exists (task 245) and is already
   tested. No new writer is needed.
3. **No parallel-session leak.** `--stage` stages only this bug's row. Another session's
   uncommitted registry edit stays out of the commit (obs #127).
4. **Removes the need for a deviation**, so the HALT rule holds without exceptions.

---

## 3. Technical Background

### Current Architecture

- **Step 7.4, task path.** `skills/finalise/SKILL.md` § "Tick the task registry row" runs
  `registry-tick.js --file "{document-path}" --stage --json`. The bug-mode marker under it reads:
  *"Bug mode (`registry-tick`): run — call it exactly as above, unconditionally. It … answers
  `not-a-task` without touching any registry; the bug registry (or the parent story/task's Bug
  Reports table) is written by develop-bug Part B3, not here."*
- **6a, bug branch.** `ADD_PATHS=("{document-path}" "$DOD_PATH")` (plus security artefacts). The block
  comment says the task registry is not added, because 7.4 staged the row. The bug-mode note below
  the block says *"The registry check is a no-op because the tick answered `not-a-task`."*
- **Skip table.** `skills/finalise/SKILL.md` lists `acceptance-commit` as *"run — stages the DoD file
  and the bug report …"*. `evals/shared/tests/finalise-bug-mode.test.mjs` pins `"registry-tick": "run"`
  and checks that each table row has exactly one prose marker with a matching verb.
- **The engine.** `shared/resources/registry-tick.js`, header § "`--bug-status`" (task 219) and
  § "`--stage`" (task 245). Usage: `registry-tick.js --bug-status --stage --file <bug.md> --json`.
  It returns `not-a-general-bug` for a story or task bug, and it never writes `closed` unless the
  file already reads `closed`.
- **Who writes the row today.** Step 3 (`in-progress`, `ready-for-qa`) in
  `skills/develop-bug/SKILL.md`. Steps 5–6 (`reopened`, then `/qa-fix`'s writes) in
  `develop-bug-step-5-6-verify-loop.md` item 1. Step 7 Part B (`closed`) in
  `develop-bug-step-7-close-bug.md`, committed at Step 8 as `{extra-scope-paths}`.

### Property checked before it was written down (obs #161)

The property was checked in a scratch repository (2026-12-08). The repository held a copy of the
real registry and bug 26's report, with the row committed at `reopened` and the file moved to
`ready-for-qa`. A parallel row was appended to the working registry. Then:

```
registry-tick.js --bug-status --stage --file <bug26> --json
  → reason: mirrored, staged: true, stageReason: staged
  index row Status cell: ready-for-qa   (HEAD: reopened)
  parallel row in the index diff: 0 lines
re-run → reason: already, stageReason: already-staged
```

The engine needs `skills/develop-next/scripts/select-next.mjs` reachable from the cwd, because it
imports the registry parser. Without it, the answer is `engine-unavailable`. The executed test must
provide it, as `finalise-6a-registry-staging.test.mjs` already does (`SELECTOR_REL`).

### Decisions the remedy touches (obs #156), and where it is narrowed

1. *"the bug registry … is written by develop-bug Part B3, not here"* (the 7.4 bug-mode marker).
   **Narrowed.** Finalise still never decides the bug's status. `--bug-status` copies the status the
   file **already** has, and the `closed` write stays with develop-bug Step 7 Part B. The marker is
   reworded to say that finalise stages the existing mirror, and that develop-bug still owns the close.
2. *`--bug-status` is an explicit flag so finalise "never writes the row before develop-bug Step 7
   decides to close it"* (the `registry-tick.js` header). **Kept.** Finalise's default call stays as
   it is and still answers `not-a-task`. The new call passes the flag explicitly, and a mirror of a
   non-closed status does not write `closed`.
3. *6a carries no whole-file registry add* (`finalise-6a-registry-staging.test.mjs`, "the 6a block
   carries no whole-file add of the task registry"). **Kept and extended**: the bug registry is
   staged through the engine too, never with `git add docs/bugs/bug-registry.md`.
4. `"registry-tick": "run"` in `finalise-bug-mode.test.mjs`. **Kept**: the verb stays `run`.

### Target Architecture

Step 7.4 runs two calls, both unconditionally:

```bash
node .agents/skills/finalise/references/registry-tick.js --file "{document-path}" --stage --json            # unchanged: not-a-task for a bug
node .agents/skills/finalise/references/registry-tick.js --bug-status --stage --file "{document-path}" --json  # new: mirrors a general bug's row
```

The second call is `mirrored` or `already` with `stageReason` `staged` or `already-staged` for a
general bug, and `not-a-general-bug` (`stageReason: not-attempted`) for a story or task bug and for a
story or task document. It is called **unconditionally**, like the first: the engine reads the
document's own kind, which is the 7.4 rule ("the guard belongs in the writer, where it is tested").
A caller-side `if [ "{DOC_KIND}" = "bug" ]` would skip the call silently if the placeholder were left
unsubstituted. Both answers were measured on 2026-12-08: `--bug-status --stage` on this task document
and on `task.110.bug.10.…` each returned `not-a-general-bug` / `not-attempted` and left the tree
clean. No outcome blocks acceptance. Any other `stageReason` is logged in the DoD file, the same rule
the task path follows.

**6a changes in two lines, not only its comments.** Its commit-message suffixes compare the index
against `docs/tasks/task-registry.md` only. `REG_SUFFIX` keys on that file being staged, and
`EXPECTED` (the artefacts that are not "carried") names it. A staged `docs/bugs/bug-registry.md`
would therefore read as 5c-carried content, and the bug acceptance commit would say
`; 5c review carried` when 5c carried nothing. So:

- `EXPECTED` also names `docs/bugs/bug-registry.md`, on a `--bug` run of a general bug (`bug.{N}`
  stem) only (QA cycles 1–3, T359-QA-2, T359-QA-5). In task mode 7.2 has already written `accepted`,
  so 7.4 stages nothing there;
- `REG_SUFFIX` reads `; registry ticked` when the task registry is staged, and `; registry mirrored`
  when such a run has the bug registry staged. On any other run, a staged bug registry is carried
  work and reads `; 5c review carried`.

### Important Clarifications

- **Parent Bug Reports tables are out of scope.** No drift guard compares a story or task bug with
  its parent's Bug Reports table. `git grep -l -i 'bug reports table' -- '*.test.*'` returned nothing
  on 2026-12-08, so there is no red head to prevent there.
- **Why fix it in finalise rather than in develop-bug's status writes.** The observation offers both.
  6a is the one commit that must be green, and the task path's precedent lives there. Making every
  develop-bug and `/qa-fix` status write commit its own mirror would touch many more sites.

---

## 4. Scope

### In Scope

✅ `skills/finalise/SKILL.md`: Step 7.4 call and marker, 6a `EXPECTED` / `REG_SUFFIX` lines and bug-mode note, skip-table row text, checklist line
✅ An executed test: the 7.4 bug-mode call plus the real 6a block in a scratch repo
✅ `npm run bundle` (finalise bundles `registry-tick.js` already); CHANGELOG

### Out of Scope

❌ Parent Bug Reports tables for story and task bugs (no guard, see § 3)
❌ Changing develop-bug Step 3, Steps 5–6 or `/qa-fix` status writes
❌ Changing `registry-tick.js` (the engine already does this)
❌ The `closed` write (develop-bug Step 7 Part B, Step 8)

---

## 5. Breaking Changes

None — API stable. A bug run's acceptance commit gains one staged registry line when the row is
behind the file; otherwise nothing changes.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.359.plan.finalise-bug-stages-registry-row.md](task.359.plan.finalise-bug-stages-registry-row.md)

### Phase 1: Executed test, red first

**Risk**: Low

- [x] Add a bug-mode case to `shared/resources/tests/finalise-6a-registry-staging.test.mjs`: the registry is committed at `reopened`, the bug file reads `ready-for-qa`, and the working registry carries a parallel row; run the 7.4 bug-mode block, then the real 6a block
- [x] Assert: `git show HEAD:docs/bugs/bug-registry.md` reads `ready-for-qa` on the bug's row, and the parallel row is absent from HEAD
- [x] Assert: the acceptance commit's subject is `docs(bug.90): DoD verified — finalise --bug; registry mirrored` — it does not say `5c review carried`
- [x] Confirm it fails on today's SKILL.md (the 7.4 block does not exist yet)

### Phase 2: The SKILL.md change

**Risk**: Low · **Depends on**: Phase 1

- [x] Step 7.4: add the unconditional `--bug-status --stage` call in a fenced block the test can slice
- [x] 6a: add `docs/bugs/bug-registry.md` to `EXPECTED`; make `REG_SUFFIX` say `; registry mirrored` when the bug registry is staged
- [x] Reword the 7.4 bug-mode marker (decision 1 in § 3)
- [x] Reword the 6a bug-mode note ("The registry check is a no-op …") and the `acceptance-commit` skip-table text
- [x] Checklist: a bug-mode line that mirrors the task line (`stageReason` read and logged)

### Phase 3: Controls and bundle

**Risk**: Low

- [x] Control: a story or task bug (`task.67.bug.3` shape) answers `not-a-general-bug`, and the acceptance commit carries no registry change
- [x] Control: with the new block removed, the bug-mode case goes red (mutation proof)
- [x] `npm run bundle`; `npm run bundle:check`; CHANGELOG `[Unreleased]` citing (task 359)

---

## 7. Files Summary

### Files to Modify (Core Implementation)
1. ✅ `skills/finalise/SKILL.md` — Step 7.4, 6a `EXPECTED` / `REG_SUFFIX` and note, skip table, checklist

### Files to Modify (Tests)
2. ✅ `shared/resources/tests/finalise-6a-registry-staging.test.mjs` — bug-mode cases
3. ✅ `evals/shared/tests/finalise-bug-mode.test.mjs` — run only; must stay green (verb `run` unchanged)
3a. ✅ `shared/resources/tests/finalise-post-merge-bug-route.test.mjs` and `acceptance-commit-carries-5c.test.mjs` — run only; they pin bug and carried subjects with no registry staged, so they must stay green unchanged

### Files to Modify (Documentation)
4. ✅ `CHANGELOG.md`
5. ✅ bundled `skills/*/references/` copies — regenerated by `npm run bundle` if any source changes

### Read, not changed
6. `shared/resources/registry-tick.js`, `evals/shared/tests/bug-registry-drift.test.mjs`, `skills/develop-bug/references/develop-bug-step-7-close-bug.md`

---

## 8. Testing Strategy

### Executed test (the main evidence)
- Slice the real 7.4 bug-mode block and the real 6a block out of `skills/finalise/SKILL.md`, and run them in bash and, where present, zsh, in a scratch repo built the way the existing task case builds one.
- Assert on what the commit contains, never on the prose.

### Controls (obs #176)
- **Same defect, different shape.** A general bug whose row is behind at `in-progress` while the file reads `ready-for-qa` is staged the same way.
- **A correct instance the rule must leave alone.** When the row already matches, the payload is `already`/`already-staged`, and the commit carries no extra registry line.
- **Out of population.** A task bug answers `not-a-general-bug`, and the registry is untouched.
- **Mutation.** Delete the new 7.4 block, and the bug-mode case goes red.

### Regression
- `finalise-bug-mode.test.mjs`, `finalise-6a-registry-staging.test.mjs` (existing task cases), `bug-registry-drift.test.mjs`, `registry-tick.test.mjs`.
- The full suite: `npm run test:remote`, then `CI=true`.

### Temp directories
Every scratch repo is removed in `finally`, as the existing cases do (obs #137).

---

## 9. Success Criteria

### Functional
- [x] In bug mode for a general bug whose working row is behind HEAD's, the 6a acceptance commit's registry row equals the bug file's status (Phase 1 executed test).
- [x] A parallel uncommitted registry row is not in the acceptance commit (Phase 1 executed test).
- [x] A story or task bug's run answers `not-a-general-bug`, and its acceptance commit carries no registry change (Phase 3 control).
- [x] Finalise never writes `closed`: a file at `ready-for-qa` stages `ready-for-qa` (Phase 1 assertion).
- [x] The bug acceptance commit's subject reads `; registry mirrored` and never `; 5c review carried` when only the bug row was staged (Phase 1 executed test).
- [x] A task run is unchanged: the new call answers `not-a-general-bug` and the existing task cases of `finalise-6a-registry-staging.test.mjs` stay green with subject `…; registry ticked` (Phase 3 control).

### Performance
- [x] Step 7.4 holds exactly one `registry-tick.js --bug-status` invocation, and it runs offline (the engine uses no network; asserted by the executed test counting the invocations in the sliced block).

### Code Quality
- [x] `finalise-bug-mode.test.mjs` stays green with `"registry-tick": "run"` unchanged.
- [x] No `git add docs/bugs/bug-registry.md` appears in the 6a block (asserted beside the existing task-registry assertion).
- [x] `npm run bundle:check` clean. The mutation proof is recorded in the QA report.

### Migration
- [x] CHANGELOG `[Unreleased]` cites (task 359).
- [x] The 7.4 marker and the 6a note describe the new behaviour; no prose still says the registry check is a no-op in bug mode.

---

## 10. Risk Assessment

### High Risk Areas
None.

### Medium Risk Areas
1. **The new block runs before the bug file's final pre-acceptance status is written.**
   - Probability: Low · Impact: a stale row is staged.
   - Mitigation: 7.4 runs after 7.3 (the Status History row) and before 6a. The test asserts the staged row equals the file at 6a time.

### Low Risk Areas
1. **`engine-unavailable` in a consumer without `select-next.mjs`.** This exits 0, so acceptance proceeds. The `stageReason` is logged, and the drift guard stays the backstop, the same as on the task path.
2. **Prose markers drift from the skip table.** `finalise-bug-mode.test.mjs` already fails on a marker without a row.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)
- **Triggers**: a bug-mode `/finalise` HALTs or stages the wrong row after merge.
- **Steps**: `git revert` the merge commit; `npm run bundle`; push.
- **Validation**: `finalise-6a-registry-staging.test.mjs` passes as at `bb37a3adb`.

### Partial Rollback
- Not applicable: one phase of behaviour.

### Forward Fix
- A wrong `stageReason` in some consumer shape: log it and add a test case; the drift guard still catches the head.

### Rollback Triggers
- **Critical**: a bug acceptance commit staging another bug's row.
- **Non-critical**: wording in the marker or note.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-08
**Quality Score**: 95/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.359.qa.5.finalise-bug-stages-registry-row.md](./task.359.qa.5.finalise-bug-stages-registry-row.md)
- **Gate File**: [task.359.gate.5.finalise-bug-stages-registry-row.yml](./task.359.gate.5.finalise-bug-stages-registry-row.yml)

### Test Coverage Summary
- **Tests Executed**: 37 (staging file, bash + zsh); six suites 314; fast gate 9732, 0 fail
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
- All gating findings from cycles 1–4 are fixed and mutation-proven.
- Two low, advisory wording follow-ups are recorded in the gate's `recommendations.future`.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.359.qa.5.finalise-bug-stages-registry-row.md`
**Gate File**: `task.359.gate.5.finalise-bug-stages-registry-row.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 95/100 (5 QA cycles)

✅ **Acceptance Criteria:** all 12 success criteria met, traced to `skills/finalise/SKILL.md` and executed tests
✅ **Tests:** `finalise-6a-registry-staging.test.mjs` (37 cases, bash + zsh) and `finalise-bug-mode.test.mjs`, run on every PR; mutation proofs M1–M6 recorded in the QA reports
✅ **PR Review:** PR #1050. No review is required; the Step 5c PR review was CONCERNS, and PC-1 was fixed
✅ **CI:** SUCCESS on 6 checks @ `68c9d721f003`
✅ **Documentation:** the CHANGELOG cites (task 359), and SKILL.md 7.4/6a describe the new behaviour
✅ **Security Review:** PASS (not a boundary deliverable)
✅ **Compliance Review:** not applicable

**Task marked as ACCEPTED on:** 2026-12-08

**Detailed Verification Log:** See `task.359.dod.1.finalise-bug-stages-registry-row.md` for complete verification evidence and timestamps.

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-08 | 1.0     | Initial draft — cut from observation #240     | create-task |
| 2026-12-08 | 1.1     | Review passed (8/10) — 7.4 call made unconditional; 6a `EXPECTED`/`REG_SUFFIX` added so the bug row is not misreported as 5c-carried | review-task |
| 2026-12-08 |         | Status → ready-for-development                | review-task |
| 2026-12-08 |         | Implemented — 3 files (finalise SKILL.md, 6a staging test, CHANGELOG), 16 test cases (bash + zsh) | develop |
| 2026-12-08 |         | QA gate CONCERNS (80/100) — 2 findings | qa-task |
| 2026-12-08 |         | QA findings fixed — cycle 1, 2 findings | qa-fix |
| 2026-12-08 |         | QA gate FAIL (70/100) — 2 findings | qa-task |
| 2026-12-08 |         | QA findings fixed — cycle 2, 2 findings | qa-fix |
| 2026-12-08 |         | QA gate CONCERNS (80/100) — 3 findings | qa-task |
| 2026-12-08 |         | QA findings fixed — cycle 3, 3 findings | qa-fix |
| 2026-12-08 |         | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-08 |         | QA findings fixed — cycle 4, 2 findings | qa-fix |
| 2026-12-08 |         | QA gate PASS (95/100) — 0 findings | qa-task |
| 2026-12-08 | 1.2 | DoD passed — accepted (PR #1050) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

- [x] Phase 1: Executed test, red first
- [x] Phase 2: The SKILL.md change
- [x] Phase 3: Controls and bundle

## Implementation Summary

**Completed:** 2026-12-08

- **Approach.** The test came first. `finalise-6a-registry-staging.test.mjs` gained a bug fixture
  (row committed behind the file, a parallel uncommitted row) and slices the real 7.4 block (by its
  `# --- 7.4 bug registry stage (task 359) ---` marker) and the real 6a block. 13 cases were red on
  the unchanged SKILL.md. Then `skills/finalise/SKILL.md` gained the unconditional
  `--bug-status --stage` call in Step 7.4, a bug-registry arm in 6a's `REG_SUFFIX` and `EXPECTED`,
  and reworded the marker, the note, two skip-table cells and the checklist.
- **Testing results.** The staging test passes 26/26 (bash and zsh). `finalise-bug-mode`,
  `finalise-post-merge-bug-route`, `acceptance-commit-carries-5c`, `bug-registry-drift` and
  `registry-tick` pass unchanged (303/303 across the six files). Mutation proof: dropping the 6a
  `REG_SUFFIX` bug line turned the main case red in both shells. Dropping `--bug-status` from the
  7.4 block turned 13 cases red. Both were restored with the file-edit tool.
- **Deferred work.** None.

---

## References

- Observation #240 — finalise --bug 6a omits the bug registry mirror, so the acceptance head fails bug-registry-drift
- Bug 26 implementation report: [`bug.26.implementation.1.git-output-default-maxbuffer.md`](../../bugs/bug.26.git-output-default-maxbuffer/bug.26.implementation.1.git-output-default-maxbuffer.md) — Issues Log, CI reading 2
- Task 245 — `registry-tick.js --stage`; task 219 — `--bug-status`

## Notes

- QA report: `task.359.qa.{N}.finalise-bug-stages-registry-row.md`; bugs: `task.359.bug.{N}.{name}.md`; gate: `task.359.gate.{N}.finalise-bug-stages-registry-row.yml` — all in this directory.
- Independent of task 358; either can land first.
