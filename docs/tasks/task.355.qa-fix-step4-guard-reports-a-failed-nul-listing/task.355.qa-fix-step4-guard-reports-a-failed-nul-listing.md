---
id: task.355
title: "qa-fix Step 4 guard reports a failed NUL listing"
type: task
description: "Close the could-not-look gap in the qa-fix Step 4 guard: the gate tests a separate newline listing as a proxy, so a failure of only the NUL-delimited listing that is actually parsed reads as clean."
tags: [qa-fix, develop-task, security, deferred-work]
category: refactoring
status: accepted
priority: Low
created: 2026-12-05
updated: 2026-12-07
completed_date: 2026-12-07
pr_number: 1037
estimated_effort_hours: 4
---

# Task 355: qa-fix Step 4 guard reports a failed NUL listing

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.355.review.1.qa-fix-step4-guard-reports-a-failed-nul-listing.md` implemented 2026-12-07

---

## 1. Overview

The qa-fix Step 4 guard refuses a changed directory when an untracked file could hide beneath a gitlink. Its helper `look_gitlinks` first runs `git ls-files -s` to see whether git can look at all, and then runs a second call, `git ls-files -s -z`, whose output it actually parses. Only the first call is checked. If the second call alone fails, the helper reads nothing, concludes there is no gitlink to look into, and the guard admits the directory.

Task 316 made this helper recursive, so the proxy now runs at every depth. The same two-call shape is in the base branch's outer block, so this is a pre-existing gap that task 316's QA gate 2 recorded as `recommendations.future` CR-1 (low severity, low confidence).

**Scope**: the could-not-look gate in `look_gitlinks` (`skills/qa-fix/SKILL.md`), its prose, and `tests/qa-fix-step4-guard.test.js`.

**Key deliverables**:

1. The helper reports a failed NUL-delimited listing itself, instead of testing a different call.
2. A scenario where only the NUL-delimited listing fails, refused in bash and zsh, and a mutant that restores the proxy.
3. A CHANGELOG entry under `[Unreleased]`.

**Outcome**: no input the guard can reach reads an untracked file as absent because one of its own listings failed.

---

## 2. Motivation

### Current Problems

1. **The check tests a different command from the one it relies on.** `skills/qa-fix/SKILL.md:932` (`git -C "$GL_ROOT" --literal-pathspecs ls-files -s -- "$GL_SPEC" >/dev/null || { echo 1; return; }`) is the gate. The listing that is parsed is `skills/qa-fix/SKILL.md:933` (`ls-files -s -z`), read through a pipe into `while IFS= read -r -d ''`. A pipe discards the producer's exit status, so nothing checks line 933.
2. **The gap is reproducible.** Measured on 2026-12-05: a repository with a gitlink `pkg2/sm` holding an untracked file, and a `git` shim on `PATH` that exits 128 only when its arguments contain `-s -z`. The unmodified Step 4 block run on `pkg2` exits **1** with the real `git` and exits **0** (admitted, no output) with the shim. A failing listing therefore reads clean.
3. **The recursion repeats the shape at every depth.** Line 943 calls `look_gitlinks` for each nested gitlink, and each call carries its own proxy.

### Benefits

- A listing that fails is refused as could-not-look, never read as clean.
- The check and the data it protects come from one call, so the two can no longer disagree.

---

## 3. Technical Background

### Current Architecture

Current-state names, each with its hit:

- `look_gitlinks` is defined at `skills/qa-fix/SKILL.md:931`; the proxy is line 932; the parsed listing is line 933; the recursion is line 943; the outer call is line 965 (`GLBAD=$(GL_ROOT=.; GL_SPEC=$p; GL_BASE=; GL_DEPTH=1; look_gitlinks)`); the cap is `GL_CAP=8` at line 930.
- The prose above the block says the NUL read goes through a pipe "since a shell variable cannot hold a NUL" (`skills/qa-fix/SKILL.md:900`). That is why the listing cannot simply be captured into a variable and its status read.
- The block is held by `tests/qa-fix-step4-guard.test.js` (1216 lines). Its could-not-look mutant is `the could-not-look test (a gitlink that is not checked out reads clean)` (line 1058), and the chain scenarios follow `GL_CAP` (line 769, `nested-gitlink-beyond-cap`).
- Shared code: `git grep -n 'ls-files -s' -- skills/qa-fix/SKILL.md` returns lines 900, 932 and 933 only, so there is no second copy of the helper.

### Target Architecture

`look_gitlinks` learns that the parsed listing failed from that listing's own status. The mechanism is a Phase 1 decision, measured before it is chosen, because the shape has two constraints that interact: a pipe hides the producer's status, and bash and zsh spell the pipe-status array differently (`PIPESTATUS` against `pipestatus`). The candidates Phase 1 measures, in both shells:

1. Write the listing to a temporary file, check its status, then read the file with the same `while read -d ''` loop.
2. Keep the pipe and have the producer group emit a failure sentinel on a separate file descriptor.
3. Keep the pipe and append a sentinel record to the stream that the reader recognises.

**The remedy is measured (Phase 1, 2026-12-07).** Each candidate was applied to a copy of the Step 4 block and run on `pkg2` under `bash --noprofile --norc` and `zsh -f`, in a repository whose gitlink holds an untracked file (dirty) and one whose gitlink is clean, with the real `git` and with the `-s -z` shim:

| Block | dirty, real | dirty, shim | clean, real | clean, shim |
| --- | --- | --- | --- | --- |
| unmodified (both shells) | refused (1) | **admitted (0)** | admitted (0) | admitted (0) |
| 1. temporary file (both shells) | refused | refused | admitted | refused |
| 2. sentinel on fd 3 (both shells) | refused | refused | admitted | refused |
| 3. sentinel record in the stream (both shells) | refused | refused | admitted | refused |

All three refuse the failure and admit the clean real case; none failed. "clean, shim" is refused because the listing really failed, which is correct. Candidate 3 was chosen: it needs no `mktemp` and no cleanup on every return path or signal (candidate 1), and no extra file descriptor threaded through the nested `$(…)` recursion (candidate 2). Its record, `could-not-look`, cannot be a real one, because every `ls-files -s` record holds a tab and it holds none. `2>/dev/null` stays on the parsed listing: a reader that stops early closes the pipe, and git's broken-pipe message would otherwise reach the output.

### Important Clarifications

- This is a **pre-existing** shape that task 316 repeated, not a regression task 316 introduced.
- The shim in the reproduction changes the failing call only. Real git failures that could trip this (an unreadable index, a path git cannot open) are rarer than the shim's, which is the reason the severity is low.

---

## 4. Scope

### In Scope

✅ The could-not-look gate in `look_gitlinks`, at every depth, and the prose that describes it.
✅ A scenario and mutant for a failed NUL-delimited listing, under bash and zsh.
✅ A CHANGELOG entry.

### Out of Scope

❌ The outer block's other listings (`ls-files --others` and the `xargs` listing): they already refuse on failure (`skills/qa-fix/SKILL.md:973`, `HALT: git ls-files could not look`).
❌ The depth cap, the NUL-delimited read itself, and the nested-path handling: held by task 315 and task 316.
❌ A real-gitlink probe in the security engine's fence form, which cannot build a gitlink (task 316's recorded limit).

---

## 5. Breaking Changes

None. The guard refuses strictly more inputs than before (only those where its own listing fails), and every input it admitted with a working listing is still admitted.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.355.plan.qa-fix-step4-guard-reports-a-failed-nul-listing.md](task.355.plan.qa-fix-step4-guard-reports-a-failed-nul-listing.md)

### Phase 1: Measure the mechanism and change the helper

**Risk:** Low
**Files:** `skills/qa-fix/SKILL.md`
**Dependencies:** none

- [x] Reproduce the defect with the `-s -z` shim against the unmodified block (exit 0 where real git exits 1), and keep the reproduction as the check the change must flip.
- [x] Measure the three candidate mechanisms in bash and zsh against that reproduction and against a clean gitlink; choose the one that refuses the failure and admits the clean case in both.
- [x] Change `look_gitlinks` so a failed parsed listing prints the could-not-look result, and remove the proxy call if the chosen mechanism makes it redundant.
- [x] Update the prose above the block to say the parsed listing reports its own failure.

### Phase 2: Scenario and mutant

**Risk:** Low
**Files:** `tests/qa-fix-step4-guard.test.js`
**Dependencies:** Phase 1

- [x] Add a direct-run scenario in which only the NUL-delimited listing fails (a `git` shim on `PATH`), refused under bash and zsh. A failed `look_gitlinks` surfaces through the `BOUNDARY` list, so the text printed is the boundary refusal (`sit below a symlink or a nested repository`, `BOUNDARY_REFUSAL` in the test file), not the outer block's `git ls-files could not look` HALT.
- [x] Add the clean twin: the same shim shape with a working listing is admitted.
- [x] Add a mutant that restores the proxy-only gate and turns the new scenario red.
- [x] Update the two existing mutants whose `from` text is the parsed-listing line itself (`the NUL-delimited gitlink read` and `the nested NUL-delimited read`, `tests/qa-fix-step4-guard.test.js` near line 1074, found by `git grep -n 'ls-files -s -z' -- tests/`): when the chosen mechanism rewrites that line, their `from` no longer matches and they fail as "from not found", not as a behaviour change.

### Phase 3: Documentation

**Risk:** Low
**Files:** `CHANGELOG.md`
**Dependencies:** Phase 2

- [x] Add a `[Unreleased]` `### Fixed` entry citing `(task 355)`.
- [x] Run `npm run validate -- skills/qa-fix/`.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. `skills/qa-fix/SKILL.md` — `look_gitlinks` (lines 930-947) and the prose at line 900.

### Files to Modify (Tests)

2. `tests/qa-fix-step4-guard.test.js` — one scenario, its clean twin, one mutant, and the two existing mutants whose `from` is the parsed-listing line.

### Files to Modify (Dependencies)

None.

### Files to Modify (Documentation)

3. `CHANGELOG.md` — `[Unreleased]` entry.

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

- **Scope**: the Step 4 block, run directly under each shell in `SHELLS` (bash, and zsh when installed).
- **Actions**: a `git` shim on `PATH` that fails only when its arguments contain `-s -z`; a repository with a gitlink holding an untracked file.
- **Command**: `CI=true node --test tests/qa-fix-step4-guard.test.js`
- **Target**: every existing scenario still passes; the new scenario is red against the base block and green after Phase 1.

### Mutation proof

- Restore the proxy-only gate (revert the Phase 1 hunk) and confirm the new scenario goes red, and that it is the red that names the failed-listing scenario. Revert the whole hunk, not one line (`references/mutation-proving.md`).
- The test that turns red under that mutation is the one that defeats the first layer: the scenario fails only the parsed listing, so the proxy cannot mask it.

### Integration / Performance / Consumer Tests

Not applicable: no consumer code reads the block, and no performance criterion applies.

---

## 9. Success Criteria

### Functional

- [ ] A changed directory over a gitlink holding an untracked file is refused as could-not-look when only the NUL-delimited listing fails, in bash and zsh, held by a committed scenario.
- [ ] The same shim shape with a working listing is admitted, held by a committed scenario.
- [ ] Every scenario that passed before this change still passes.

### Performance

- [ ] No performance criterion applies: the block runs once per fix cycle, and the change adds no listing beyond the one already made.

### Code Quality

- [ ] A mutant that restores the proxy-only gate turns the new scenario red, named by its title in the QA report.
- [ ] `npm run validate -- skills/qa-fix/` and `npm run ci:fast` pass.

### Migration

- [ ] `CHANGELOG.md` `[Unreleased]` cites `(task 355)`.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **Shell portability of the status check**
   - Risk: a mechanism that works in bash reads wrong in zsh (`PIPESTATUS` against `pipestatus`; word splitting).
   - Probability: Medium
   - Impact: the guard refuses a clean directory in one shell, or admits a failing one.
   - Mitigation: Phase 1 measures every candidate in both shells before choosing; the scenario runs under both.
   - Rollback: revert the Phase 1 hunk.

### Low Risk Areas

1. **A temporary file left behind** (candidate 1 only): mitigated by removing it in the same function, and a scenario that checks none remains.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: the guard refuses a clean directory in either shell, or `ci:fast` goes red on an unrelated guard test.
- **Steps**: `git revert` the merge commit of this task; the guard returns to its task 316 behaviour.
- **Validation**: `CI=true node --test tests/qa-fix-step4-guard.test.js` passes.

### Partial Rollback (1-2 hours)

- **When to use**: the scenario is sound and the mechanism is not.
- **Steps**: revert `skills/qa-fix/SKILL.md` only and keep the scenario marked as a known-failing expectation until a second mechanism lands.

### Forward Fix (< 4 hours)

- **Approach**: switch to another Phase 1 candidate if one shell misreads the chosen one.

### Rollback Triggers

- **Critical**: the guard admits a directory it refused before.
- **Non-critical**: a wording change in the prose; fix forward.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-07
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.355.qa.2.qa-fix-step4-guard-reports-a-failed-nul-listing.md](./task.355.qa.2.qa-fix-step4-guard-reports-a-failed-nul-listing.md)
- **Gate File**: [task.355.gate.2.qa-fix-step4-guard-reports-a-failed-nul-listing.yml](./task.355.gate.2.qa-fix-step4-guard-reports-a-failed-nul-listing.yml)

### Test Coverage Summary
- **Tests Executed**: 79
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
T355-QA-1 (cycle 1) is fixed. One LOW is open (T355-QA-2): the parsed listing discards git's stderr, so a git failure gives no diagnostic.

## Definition of Done - Accepted ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.355.qa.2.qa-fix-step4-guard-reports-a-failed-nul-listing.md`
**Gate File**: `task.355.gate.2.qa-fix-step4-guard-reports-a-failed-nul-listing.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR review (5c)**: ✅ APPROVE (`task.355.pr-review.1.qa-fix-step4-guard-reports-a-failed-nul-listing.md`)

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 7/7 met. #6 is graded from the PR head's CI (SUCCESS @ `9994d059f462`)
✅ **Tests:** 79/79 in the guard file, 181/181 in the related suites; mutation-proven (proxy-only gate, producer, reader, leading NUL)
✅ **PR:** #1037, OPEN, no required reviews; 5c conformance review APPROVE
✅ **Documentation:** qa-fix Step 4 prose updated; CHANGELOG `[Unreleased]` cites task 355
✅ **Security Review:** PASS. The probe ran 36 cases with 0 reproduced and 0 escaped (record `task.355.dod.1.security.run.json`)
✅ **Compliance Review:** NOT_APPLICABLE (an internal guard)

**Task marked as ACCEPTED on:** 2026-12-07

**Detailed Verification Log:** See `task.355.dod.1.qa-fix-step4-guard-reports-a-failed-nul-listing.md` for the full verification evidence and timestamps.

## Deferred Work

- **T355-QA-2** (LOW): carried to gate 2 `recommendations.future` (route 2b, cycle 2). A failed parsed listing gives no git diagnostic, because its stderr goes to /dev/null.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-05 | 1.0     | Initial draft — cut from task 316 QA gate 2 `recommendations.future` CR-1; the defect reproduced with a `git` shim, the remedy left to a measured Phase 1 decision | create-task |
| 2026-12-07 | 1.1     | Review passed (8/10) — added the two existing mutants that pin the parsed-listing line to Phase 2 and the Files Summary; named the boundary refusal as the text a failed listing prints | review-task |
| 2026-12-07 |         | Status → ready-for-development | review-task |
| 2026-12-07 |         | Implemented — 3 files (qa-fix Step 4 helper + prose, guard test, CHANGELOG); +3 scenarios, +4 mutants, 2 mutants re-pointed (77 tests) | develop |
| 2026-12-07 |         | Status → ready-for-review | develop |
| 2026-12-07 |         | QA gate PASS (100/100) — 1 finding (LOW, T355-QA-1) | qa-task |
| 2026-12-07 |         | QA findings fixed — T355-QA-1 (failure record opens with a NUL; +1 scenario, +1 mutant, 79 tests), 1 iteration | qa-fix |
| 2026-12-07 |         | QA gate PASS (100/100) — 1 finding (LOW, T355-QA-2) | qa-task |
| 2026-12-07 | 1.2 | DoD passed — accepted (PR #1037) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Measure the mechanism and change the helper

- [x] Reproduce, measure, change, update the prose

### Phase 2: Scenario and mutant

- [x] Scenario, clean twin, mutant

### Phase 3: Documentation

- [x] CHANGELOG entry, validate

---

## References

- Task 316 QA gate 2: `docs/tasks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks/task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml` (`recommendations.future` CR-1)
- Task 316 (the recursion): `docs/tasks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks.md`
- Task 315 (the NUL-delimited read): `docs/tasks/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths.md`

---

## Notes

QA artifacts will be created in this directory: `task.355.qa.{N}.*.md`, `task.355.gate.{N}.*.yml`, bug reports `task.355.bug.{N}.*.md`.
