---
id: task.360
title: "finalise bug-path follow-ups from task 359"
type: task
description: "Four follow-ups from task 359's QA gate 5: /finalise HALTs on a bug report run without --bug before writing anything, the 7.4 table stops calling the hint a warning and stops relaying the engine's fix-the-status advice, and both 7.4 registry calls refuse an unsubstituted {document-path} and route a non-zero exit."
tags: [finalise, bug-registry, follow-up]
category: refactoring
status: accepted
priority: Medium
created: 2026-12-08
updated: 2026-12-10
completed_date: 2026-12-10
pr_number: 1060
assignee:
estimated_effort_hours: 4
github_issue: 1051
---

# Technical Task: finalise bug-path follow-ups from task 359

**Status:** Accepted

**Review**: ✅ All important review recommendations from `task.360.review.1.finalise-bug-path-follow-ups.md` implemented 2026-12-10

**GitHub Issue**: [#1051](https://github.com/Gamaroff/agent-skills/issues/1051)

## 1. Overview

Task 359's last QA gate (`task.359.gate.5.finalise-bug-stages-registry-row.yml`,
`recommendations.future`) recorded four follow-ups on `/finalise`'s bug path. Two of them predate
task 359. This task closes all four in `skills/finalise/SKILL.md`, the one develop-bug reference that
repeats the old behaviour, and their tests.

**Key deliverables:**

1. `/finalise <bug-report>` without `--bug` HALTs in the Document-kind block, before any agent
   runs or anything is written, and names the `--bug` re-run. It no longer prints a hint and
   continues as a task.
2. The 7.4 `not-a-lifecycle-status` row describes what is still reachable (a bug-mode run on a bug
   whose status is outside the lifecycle). It no longer calls the hint a warning, and it says the
   engine's "Fix the file's status" advice is for the bug's status owner, not for `/finalise`.
3. Both 7.4 `registry-tick.js` calls refuse an unsubstituted `{document-path}`, and each block HALTs
   itself when the engine exits non-zero.

**Expected outcome:** a bug report run without `--bug` stops at the first block with nothing
written, and every 7.4 call either reports a `reason` or HALTs.

## 2. Motivation

### Current Problems

- **A run that cannot finish writes `accepted` first (pre-existing).** The Document-kind block
  (`skills/finalise/SKILL.md:76`, `echo "hint: … is a bug report — run \`/finalise --bug …\` …;
  continuing in $DOC_KIND mode as invoked"`) lets a bug report run as a task. Step 7.2 then writes
  `status: accepted`, which is not a bug status, and 6a commits and pushes it. Only 7.7's 6b block
  (`skills/finalise/SKILL.md:2813`, `bug.[0-9]*|*.bug.[0-9]*) [ "$DOC_KIND" = "bug" ] || { echo
  "HALT: STEM ${STEM} is a bug prefix but DOC_KIND is ${DOC_KIND} …`) refuses, after the bad commit
  is already on the branch. Since that 7.7 guard landed (task 125), no bug report run without
  `--bug` can complete, so the hint-and-continue path only produces a bad commit.
  _Corrected in QA cycle 2:_ this holds for a story or task bug, which passes Step 0b on its parent's
  gate and review. A general bug (`bug.{N}.…`) already stopped at Step 0b, with a usage message.
  _Corrected in the PR review:_ "no run can complete" is too strong. 7.7 refuses only when `STEM` is
  the bug prefix. A task-mode run that binds the parent's stem (`task.{id}`) passes that guard, so it
  could have published its verdict as the parent's (T360-QA-6).
- **The 7.4 row misdescribes the hint.** The `not-a-lifecycle-status` row says the task-mode path is
  "the unsupported path the Document-kind block warns about". The block prints a `hint:` line and
  continues. After item 1 the task-mode path no longer reaches 7.4 at all.
- **The engine's advice contradicts the table (pre-existing).** `registry-tick.js:832` ends its
  `not-a-lifecycle-status` message with "Fix the file's status". The 7.4 table says "never edit the
  status (finalise does not own a bug's status)". An agent reading the payload gets two instructions.
- **The 7.4 calls have no input guard.** Both `registry-tick.js` calls in 7.4
  (`skills/finalise/SKILL.md:2074-2075`, the task tick, and `:2146-2147`, the bug-registry stage)
  pass `--file "{document-path}"` with no unsubstituted-placeholder HALT. The 6a, 6b, 6d and 7.7 blocks
  carry one. Run on the literal placeholder, both calls exit 2 with empty stdout (measured 2026-12-10). Neither table has a row for a non-zero exit or an empty payload (task 359 cycle-2
  CR-4).

### Benefits

- A mistaken run stops before any DoD agent runs and before anything is committed.
- One instruction per outcome in 7.4. The table and the engine no longer disagree.
- 7.4 fails loudly on a bad call instead of logging a `reason` that was never printed.

## 3. Technical Background

### Current Architecture

- **Document-kind block** (`skills/finalise/SKILL.md`, § "Document kind — story, task, or bug"): it
  resolves `DOC_KIND` from `--bug` or the basename. A basename matching `(^|\.)bug\.[0-9]+\.`
  without the flag prints the hint (`:76`) and keeps `DOC_KIND=task` (or `story` for
  `story.….bug.N.…`). The prose under it says "`--bug` is opt-in, and the hint is all the path check
  does" (`:81`).
- **Test held decision:** `evals/shared/tests/finalise-bug-mode.test.mjs:348-392` runs the block in
  bash and zsh over a case table (`{ args: ["docs/bugs/bug.14.x/bug.14.name.md"], kind: "task",
  hint: true }`, `{ args: ["docs/x/story.7.4.bug.4.name.md"], kind: "story", hint: true }`). It
  asserts that every input resolves to a defined kind and that only a bug path without `--bug`
  hints. This task changes that decision, by the owner's choice (2026-12-08, recorded in the Change
  Log): the bug-path cases become HALT cases.
- **7.7 guard** (`skills/finalise/SKILL.md:2813`): it stays, as the backstop for a block run with a
  stale kind.
- **Engine message** (`shared/resources/registry-tick.js:832`): ``message: `bug ${bugId} reads
  \`${status || "(no status)"}\` — outside the bug lifecycle (…). Fix the file's status` ``. The
  other caller, develop-bug (`skills/develop-bug/SKILL.md:278`, "set the
  `docs/bugs/bug-registry.md` row to `closed` with the same `registry-tick.js --bug-status` call"),
  owns the bug's status, so the advice is right for that caller. No test asserts the message text
  (`git grep -n "Fix the file's status" -- '*.test.*'` returns nothing). **Decision:** the engine is
  not changed. The 7.4 table says the advice is addressed to the status owner.
- **Existing 7.4 tests** (`shared/resources/tests/finalise-6a-registry-staging.test.mjs`): the QA-5
  case at `:722-726` ("a general bug finalised without --bug (DOC_KIND=task, 7.2 accepted)") runs
  the 7.4 and 6a blocks on a task-mode bug. It asserts that the row action matches `/unstaged row/`
  and `/never edit the status/` and does not match `/re-run/`. After item 1 that path is unreachable
  through the documented flow, but the case still guards the 6a classification for a hand-run block,
  so it stays. Its row assertions must still hold against the rewritten row.
- **Second pin on the hint** (`finalise-bug-mode.test.mjs:1447-1459`): "SKILL.md resolves the kind once
  and hints on a bug path without --bug" asserts `/hint: .*bug report/`. It goes red when the hint goes.
- **Shape pins on the 7.4 stage block** (`finalise-6a-registry-staging.test.mjs:444-481`): the block
  starts at the marker `# --- 7.4 bug registry stage (task 359) ---`, holds exactly one `--bug-status`
  call, and contains neither the word `if` nor `DOC_KIND`. `payload()` reads the engine's JSON from the
  block's stdout. The task-tick block has no marker and no slicer, so nothing executes it today.
- **Second copy of the old behaviour**
  (`skills/develop-bug/references/develop-bug-step-7-close-bug.md:43`): "`/finalise <bug-file>` without
  `--bug` runs the story/task DoD, prints a hint naming the mode, and would then try to write…". The file
  is develop-bug's own source, not a generated copy. No test pins that sentence.

### Target Architecture

- The Document-kind block replaces the hint with
  `echo "HALT: $(basename "$DOC_FILE") is a bug report — re-run as /finalise --bug $DOC_FILE"; exit 1`
  for a bug basename without the flag. A story or task basename is unchanged, as is any `--bug` run.
- The `:81` prose says the path check refuses a bug report without `--bug`, and why: 7.2 would write
  a non-bug status that 7.7 then refuses.
- The 7.4 `not-a-lifecycle-status` row reads: the bug file's status is outside the bug lifecycle →
  the **unstaged row** case. Never edit the status. The engine's "Fix the file's status" is advice
  for the bug's status owner (develop-bug), not an action for `/finalise`.
- Both 7.4 calls bind `DOC_PATH="{document-path}"` first, then
  `case "$DOC_PATH" in *'{'*|'') echo "HALT: …"; exit 1 ;; esac`, the shape the other guarded Step 7
  blocks use. Each call then ends `|| { echo "HALT: …"; exit 1; }`, so a non-zero exit HALTs in the block
  itself and the engine's stderr stays visible (owner's choice, 2026-12-10).
- Both "Every outcome exits 0" sentences (`:2126`, `:2154`) say what that covers: every `reason` exits 0
  and never blocks acceptance. A non-zero exit is not an outcome. It means the call was malformed or the
  engine crashed, and the block HALTs. Each table gains a row saying the same. The same row covers a
  payload with no `reason`, as an instruction only: exit 0 with `--json` always prints one.
- `develop-bug-step-7-close-bug.md:43` says `/finalise <bug-file>` without `--bug` HALTs at its first
  block with nothing written.

### Important Clarifications

- **The remedies came from a gate and are marked `remedy: unverified` (obs #86).** Item 1's "HALT it
  before 7.2" is narrowed here to the Document-kind block, by the owner's choice. Item 2's two
  options (change the engine or note the exception) are settled on the table note, for the reason
  above. Run the Phase 1 red tests before building on either.

## 4. Scope

### In Scope

✅ The Document-kind block, its `:68-70` comment and its `:81` prose
✅ `develop-bug-step-7-close-bug.md:43`, which repeats the hint-and-continue behaviour
✅ The 7.4 `not-a-lifecycle-status` row
✅ The placeholder guard and the non-zero-exit HALT for both 7.4 calls, and the two "Every outcome
exits 0" sentences
✅ `finalise-bug-mode.test.mjs` and `finalise-6a-registry-staging.test.mjs` cases, and the CHANGELOG
entry

### Out of Scope

❌ Changing `registry-tick.js` or its message: develop-bug relies on it
❌ Removing the 7.7 guard: it stays as the stale-kind backstop
❌ Other skills' handling of bug paths
❌ The 7.3 `status-history.js` block (`skills/finalise/SKILL.md:2055-2059`). It reads `$DOC_FILE` without
binding it and has no placeholder guard. It is the same class of defect, found by this task's review; an
empty `--file` exits 2 there, so it fails loudly. File it separately.

## 5. Breaking Changes

**`/finalise <bug-report>` without `--bug` now HALTs.** Before, it printed a hint and continued: a
general bug stopped at Step 0b, and a story or task bug ran the DoD, committed `status: accepted` and
HALTed at 7.7. After, both HALT at the first block with nothing written. **Migration:** re-run with `--bug`, as the HALT says. develop-bug already passes `--bug`
(`skills/develop-bug/SKILL.md:274`), so no pipeline caller changes.

## 6. Implementation Plan

> Detailed implementation guide: [task.360.plan.finalise-bug-path-follow-ups.md](task.360.plan.finalise-bug-path-follow-ups.md)

### Phase 1: Red tests first (Risk: Low)

- [x] `finalise-bug-mode.test.mjs`: turn the bug-path-without-flag cases into HALT cases (exit 1,
      `^HALT: .*--bug` on stdout, no `DOC_KIND` resolved). Keep the non-bug and `--bug` cases as they
      are. Run them: red.
- [x] `finalise-bug-mode.test.mjs:1447`: retitle the second pin and assert the HALT text in place of
      `/hint: .*bug report/`. Run it: red.
- [x] `finalise-bug-mode.test.mjs`: add the stale-prose scan, "no finalise or develop-bug Step 7 prose
      describes hint-and-continue", over the two files with the five phrases the plan lists. Its
      non-vacuity case feeds it the five pre-change sentences, and each must be flagged. Run it: red.
- [x] `finalise-6a-registry-staging.test.mjs`: add executed cases for each 7.4 call with an
      unsubstituted `{document-path}` (expect HALT, engine never run) and with an engine that exits 2
      (expect HALT, exit 1). Add a marker and a slicer for the task-tick block. Add a row-text assertion that
      the not-a-lifecycle-status row does not say "warns" and names the status owner. Run them: red.

### Phase 2: The SKILL.md changes (Risk: Medium)

- [x] Document-kind block: hint → HALT; rewrite the `:68-70` comment and the `:81` paragraph.
- [x] 7.4: placeholder guard and `|| { echo "HALT: …"; exit 1; }` on both calls, inside the marker's
      block and without the word `if`. Add the non-zero-exit row to each table and reword `:2126` and `:2154`.
- [x] 7.4 `not-a-lifecycle-status` row rewritten. The QA-5 case's `/unstaged row/` and
      `/never edit the status/` assertions still hold.
- [x] `develop-bug-step-7-close-bug.md:43`: the flagless run HALTs.
- [x] Sweep the other prose that describes hint-and-continue (the 6a `BUG_REG` comment, the
      bug-mode note, the Step 7 checklist) with the plan's sweep command, which also covers
      develop-bug's own docs, the runbooks and the standards.

### Phase 3: Bundle, mutation proofs, CHANGELOG (Risk: Low)

- [x] `npm run bundle`; `npm run bundle:check` clean. `npm run validate -- skills/finalise/` and
      `npm run validate -- skills/develop-bug/` pass.
- [x] Mutation-prove: restore the hint → the HALT cases go red; drop each placeholder guard → its
      case goes red; drop each `|| { … }` → its engine-exits-2 case goes red; put one stale phrase back →
      the scan goes red.
- [x] CHANGELOG `[Unreleased]` entry citing (task 360).

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/finalise/SKILL.md`: Document-kind block and prose, 7.4 blocks and tables, swept prose
2. ✅ `skills/develop-bug/references/develop-bug-step-7-close-bug.md`: the `:43` sentence

### Files to Modify (Tests)

3. ✅ `evals/shared/tests/finalise-bug-mode.test.mjs`: bug-path cases become HALT cases, the second pin, the stale-prose scan
4. ✅ `shared/resources/tests/finalise-6a-registry-staging.test.mjs`: placeholder-guard and engine-exits-2 cases, the task-tick slicer, row text

### Files to Modify (Documentation)

5. ✅ `CHANGELOG.md`
6. ✅ `skills/*/references/` bundled copies, via `npm run bundle` only

### Read, not changed

- `shared/resources/registry-tick.js`, `skills/develop-bug/SKILL.md`

## 8. Testing Strategy

### Unit / executed tests

- The Document-kind block, run in bash and zsh, over the existing case table with the bug-path cases
  flipped to HALT. Control: a `--bug` bug path and a plain task path still resolve.
- Both 7.4 blocks sliced and run in a scratch repo with `{document-path}` left in place: exit 1 and
  a HALT line; the engine is never invoked. Control: the substituted block still answers `reason`.
- Both 7.4 blocks run with a stub engine that exits 2: exit 1 and a HALT line.
- The stale-prose scan, with its five pre-change sentences as the non-vacuity case.
- Temp directories are removed with `t.after` or the file's existing helper (`scripts/test-tmpdir.mjs`
  rejects new leaking prefixes).

### Regression

- The full `finalise-bug-mode.test.mjs` and `finalise-6a-registry-staging.test.mjs`, plus
  `npm run ci:fast` on the LAN server.

## 9. Success Criteria

### Functional

- [x] `/finalise` on a bug report path without `--bug` exits 1 in the Document-kind block with a HALT
      naming `/finalise --bug <path>`, in bash and zsh (executed test).
- [x] A `--bug` run and a story/task path resolve as before (executed test).
- [x] Each 7.4 `registry-tick.js` call HALTs on an unsubstituted `{document-path}` without running the
      engine (executed test).
- [x] Each 7.4 block exits 1 with a HALT when `registry-tick.js` exits non-zero (executed test, stub
      engine exiting 2).
- [x] Each 7.4 table in `skills/finalise/SKILL.md` has a row saying a non-zero exit is a HALT.

### Performance

- [x] None: no runtime path changes.

### Code Quality

- [x] `npm run bundle:check` clean. The mutation proofs are recorded in the QA report, each naming
      the test that went red.
- [x] `npm run ci:fast` green.

### Migration

- [x] CHANGELOG `[Unreleased]` cites (task 360).
- [x] The stale-prose scan in `finalise-bug-mode.test.mjs` finds none of its five hint-and-continue
      phrases in `skills/finalise/SKILL.md` or `develop-bug-step-7-close-bug.md`, and flags all five in its
      non-vacuity case. Other wordings are outside its claim.

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **A caller relies on hint-and-continue.** Probability: low; develop-bug passes `--bug`. Impact:
   that caller HALTs. Mitigation: grep for `/finalise` invocations on bug paths in Phase 2. Rollback:
   revert the block change.
2. **A prose sweep misses a stale sentence.** Mitigation: the stale-prose scan, the plan's
   sweep command, and the QA gate.
3. **A 7.4 HALT stops a run after 7.2 wrote `accepted`.** Probability: low; only a malformed call or an
   engine crash exits non-zero. Impact: the edit is uncommitted, because 6a has not run. Mitigation: the
   HALT names the cause; substitute the path and run the block again.

### Low Risk Areas

1. The QA-5 case's row assertions break when the row is rewritten. Mitigation: Phase 2 keeps both
   phrases.

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers:** a pipeline HALTs at the Document-kind block on a run that passed `--bug`.
- **Steps:** revert the task's merge commit on `develop`, `npm run bundle`, push.
- **Validation:** `finalise-bug-mode.test.mjs` green at the reverted head.

### Partial Rollback

- Revert only the Document-kind change. The 7.4 guards and row text are independent.

### Forward Fix

- Wording issues in the swept prose are fixed forward.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-10
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.360.qa.3.finalise-bug-path-follow-ups.md](./task.360.qa.3.finalise-bug-path-follow-ups.md)
- **Gate File**: [task.360.gate.3.finalise-bug-path-follow-ups.yml](./task.360.gate.3.finalise-bug-path-follow-ups.yml)

### Test Coverage Summary
- **Tests Executed**: 156 in the two changed files; 9757 in the fast gate
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No critical issues. One low finding, carried to Deferred Work: "can never finish" is too strong, because the Step 7.7 guard passes when a task run binds the parent's stem.

## Deferred Work

- **T360-QA-6** (LOW) — carried to gate 3 `recommendations.future` (route 2b, cycle 3): the HALT text, the `--bug` paragraph and the CHANGELOG say a flagless story or task bug run could never finish, which is not true when the run binds the parent's stem

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.360.qa.3.finalise-bug-path-follow-ups.md`
**Gate File**: `task.360.gate.3.finalise-bug-path-follow-ups.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

✅ **Acceptance Criteria:** 10 of 10 met
✅ **Tests:** 156 in the two changed test files; every behaviour change is mutation-proven (QA report 1)
✅ **PR Review:** PR #1060, `task.360.pr-review.1.finalise-bug-path-follow-ups.md`, APPROVE
✅ **Documentation:** CHANGELOG cites (task 360); the finalise skill and the develop-bug Step 7 reference are updated
✅ **Security Review:** 24 probes executed on the Document-kind block, 0 reproduced
✅ **Compliance Review:** not applicable
✅ **CI:** SUCCESS after one re-run. Attempt 1 failed on the `lockctl take is atomic` test, which this PR does not touch

**Carried:** T360-QA-6 (low, wording), in Deferred Work.

**Task marked as ACCEPTED on:** 2026-12-10

**Detailed Verification Log:** See `task.360.dod.1.finalise-bug-path-follow-ups.md` for the evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-08 | 1.0     | Initial draft. Carded from task 359 gate 5 `recommendations.future` (4 items). Owner chose the Document-kind block as the HALT site. | create-task |
| 2026-12-10 | 1.1 | Review passed (9/10): ready for development. Added the develop-bug Step 7 reference and the second hint test to scope; the 7.4 non-zero-exit HALT moved into the bash block (owner choice); the stale-prose criterion is held by a scan test. | review-task |
| 2026-12-10 |  | Status → ready-for-development | review-task |
| 2026-12-10 |  | Implemented — 5 files (finalise SKILL.md, develop-bug Step 7 reference, 2 test files, CHANGELOG), 15 new test cases and 3 rewritten (bash + zsh) | develop |
| 2026-12-10 |  | QA gate PASS (100/100) — 2 low findings | qa-task |
| 2026-12-10 |  | QA findings fixed — cycle 1, 2 findings | qa-fix |
| 2026-12-10 |  | QA gate PASS (100/100) — cycle 2, 3 low findings | qa-task |
| 2026-12-10 |  | QA findings fixed — cycle 2, 3 findings | qa-fix |
| 2026-12-10 |  | QA gate PASS (100/100) — cycle 3, 1 low finding carried to Deferred Work | qa-task |
| 2026-12-10 | 1.2 | DoD passed — accepted (PR #1060) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1
- [x] Phase 2
- [x] Phase 3

## Implementation Summary

**Completed:** 2026-12-10

- **Approach.** The tests came first: 15 cases were red on the unchanged skill. The Document-kind block
  now HALTs on a bug basename without `--bug`. Both Step 7.4 `registry-tick.js` calls bind `DOC_PATH`,
  refuse a placeholder or an empty path, and HALT on a non-zero exit. The 7.4 tables, the 6a comment and
  develop-bug's Step 7 reference say the same.
- **Testing results.** `finalise-bug-mode.test.mjs` and `finalise-6a-registry-staging.test.mjs` pass
  156/156 in bash and zsh. Each mutation was made and reverted with the file-edit tool:

  | Behaviour removed | Tests that went red |
  | --- | --- |
  | The kind-block HALT (hint restored) | `the kind block, executed: …` (bash, zsh); `SKILL.md resolves the kind once and HALTs …` |
  | The task-tick placeholder guard | `7.4 task tick: an unsubstituted or empty {document-path} HALTs …` (bash, zsh) |
  | The bug-registry placeholder guard | `7.4 bug registry stage: an unsubstituted or empty {document-path} HALTs …` (bash, zsh) |
  | The task-tick non-zero-exit HALT | `7.4 task tick: an engine that exits non-zero HALTs …` (bash, zsh) |
  | The bug-registry non-zero-exit HALT | `7.4 bug registry stage: an engine that exits non-zero HALTs …` (bash, zsh) |
  | The row text ("warns" put back) | `Step 7.4: each table says a non-zero exit HALTs, and the not-a-lifecycle-status row …` |
  | One stale phrase put back | `no finalise or develop-bug Step 7 prose describes hint-and-continue` |

- **Deferred work.** The 7.3 `status-history.js` block reads an unbound `$DOC_FILE` (§4, Out of Scope).
  It needs its own item.

## References

- `docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.gate.5.finalise-bug-stages-registry-row.yml` (`recommendations.future`)
- `docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.qa.5.finalise-bug-stages-registry-row.md`

## Notes

- QA artifacts will be co-located here: `task.360.qa.{N}.*.md`, `task.360.gate.{N}.*.yml`, and bug
  reports `task.360.bug.{N}.*.md`.
