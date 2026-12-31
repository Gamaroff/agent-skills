---
id: task.362
title: "Close three edges of the variable-command spawn guard"
type: task
description: "Make the variable-command spawn guard read template-literal commands and options by argument position, and make its stdio calibration cases discriminate, as deferred from task 358's QA gate 5."
tags: [testing, bounded-spawn, guard, task-358-follow-up]
category: testing
status: accepted
priority: Low
created: 2026-12-10
updated: 2026-12-15
completed_date: 2026-12-15
assignee:
estimated_effort_hours: 4
github_issue: 1055
pr_number: 1084
---

# Technical Task: Close three edges of the variable-command spawn guard

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.362.review.1.variable-spawn-guard-edges.md` implemented 2026-12-15
**GitHub Issue**: [#1055](https://github.com/Gamaroff/agent-skills/issues/1055)

---

## 1. Overview

Task 358 added a guard, in `shared/resources/tests/git-output-bounded.test.mjs`, that fails when a synchronous spawn with a variable command has no output bound. Its QA gate 5 (PASS, 100) closed with two low findings open and one cleanup, because the loop's five gates were spent. The owner deferred them on 2026-12-10. This task fixes them as one shippable unit: the guard's blind spots, and the calibration cases that are meant to prove it.

**Scope**: the guard file, two tracked calls it cannot see, and its own calibration test. No shipped runtime code changes.

---

## 2. Motivation

### Current Problems

1. **A template-literal command is invisible (T358-CR-9).** `VARIABLE_SPAWN` skips every call whose first argument starts with a backtick. The direct-call scan's `SHELL_CALL` does read a template, but only one that starts with `` `git `` (calibration case `shellBad`, line 293), so a template running any other command is read by neither scan. ``execSync(`ls ${dir}`, { encoding: "utf8" })`` reports 0 offenders, where `execSync(cmdVar, { encoding: "utf8" })` reports 1. The header's NOT-covered note does not list the shape.
2. **Two real calls sit in that blind spot.** ``execSync(`ls ${repoRoot}/docs/tasks/task.*/task.*.md`, { encoding: "utf8" })`` and ``execSync(`find ${repoRoot}/docs …`, { encoding: "utf8" })`` in `jira-sync-card-summary.test.mjs` capture output with no `maxBuffer`. They list file names, so the output is far below 1 MiB today.
3. **A later argument is read as the options (T358-CR-10).** `lastOptionValues` reads every top-level object argument. Node ignores everything after the options, so `spawnSync(cmd, args, { encoding: "utf8" }, { maxBuffer: 1 << 28 })` counts as bounded and `spawnSync(cmd, args, { encoding: "utf8" }, { stdio: "ignore" })` counts as exempt. No tracked call has this shape.
4. **Two calibration cases prove nothing.** `{ stdio }` and `{ "stdio": "ignore", ["stdio"]: "pipe" }` still pass with the old text match restored, so they do not guard the structural reading.

### Benefits of the Fix

1. **The guard says what it covers.** A template-literal command is either flagged or named in the NOT-covered note.
2. **No unbounded captured spawn hides behind a backtick.** The two real calls carry a bound.
3. **A call cannot pass on an argument Node never reads.** An ambiguous argument shape reads as unbounded, as every other ambiguous shape already does.
4. **The calibration is evidence.** Each stdio case turns red when the structural reading is reverted.
5. **One cost cleanup.** Comment stripping runs once per source string instead of once per match.

---

## 3. Technical Background

### Current Architecture

All names below were grepped on the task 358 branch at `52affc48e`, and re-verified on `develop` at `ed587fd7a` (PR #1052 merged) with the same line numbers.

- `VARIABLE_SPAWN` — `shared/resources/tests/git-output-bounded.test.mjs:438` (`const VARIABLE_SPAWN =`). Its pattern ``(?!["'`])`` skips a first argument that starts with a quote or a backtick, so a template-literal command is never matched.
- `lastOptionValues(call, key)` — same file, line 669 (`function lastOptionValues`). It walks every top-level argument of the call and keeps each one that is an object literal. It is the one reader of the options object that both `hasLiteralBound` (line 651) and `ignoresStdio` (line 695) go through.
- `unboundedVariableSpawns(src, exempt)` — line 702 (`export function unboundedVariableSpawns`). It calls `hasLiteralBound` and then `ignoresStdio` before it reports an offender.
- The header's NOT-covered note — line 29 (``// NOT covered: async `exec` / `execFile` ``). It does not name a template-literal command.
- `stripComments(text)` — line 484; `numericNames(src)` — line 626, which calls `stripComments(src)` on every iteration of its scan.
- The calibration cases — the test named "variable-spawn calibration: the scanner flags the pre-bug-26 makeExec and passes its bounded forms" (line 732); the two non-discriminating cases are at lines 933 and 934.
- The two real calls — `shared/resources/tests/jira-sync-card-summary.test.mjs:943` and `:977`. `shared/resources/jira-sync.js:428` and its bundled copies also use a template-literal `execSync`, but set `stdio: "ignore"` and capture nothing.

**Measured, not recalled.** Command for the template-literal population: ``git grep -n -E "(execFileSync|spawnSync|execSync)\(\s*`" -- '*.js' '*.mjs' '*.sh'``, with bundled copies (`skills/*/references/`) excluded. At `52affc48e` it returns the two `jira-sync-card-summary.test.mjs` calls plus `jira-sync.js:428`. Re-run it before the first phase: the count is the definition's output on the day, not a promise.

**Property run, not claimed.** On Node v26.14.0, `spawnSync(process.execPath, big, { encoding: "utf8" }, { maxBuffer: 10 })` returned the full 5000 bytes (the fourth argument was ignored), while the same `maxBuffer: 10` in the third argument raised `ENOBUFS`; a fourth-argument `{ stdio: "ignore" }` still captured 5000 bytes.

**Mutation evidence behind item 4.** With `ignoresStdio(call)` replaced by the old `/\bstdio\s*:\s*["']ignore["']/.test(call)`, the cases for a later spread, a later duplicate key and a comment fail, and `{ stdio }` and the computed-key case still pass. Recorded in `task.358.qa.5.bounded-spawn-helper.md`.

### Target Architecture

- A template literal with an interpolation (`${…}`) is a variable command: `VARIABLE_SPAWN` matches it, and it is flagged unless bounded or exempt. A template with no interpolation is a literal command and is left to the literal-command scans. A template that starts with `` `git `` stays the direct-call scan's, as a `"git"` literal already does ("a literal command belongs to the direct-call scan"), so one call is never judged by both scans.
- `lastOptionValues` reads one options argument. A call with more than one top-level object-literal argument is unreadable and reads as unbounded (the narrowed contract: every ambiguous shape reads as unbounded and the caller bounds it plainly). `hasLiteralBound` is shared with the direct-call scan (`unboundedGitCalls`), so the rule applies to a direct git call too.
- Each calibration case for the stdio exemption fails when `ignoresStdio` is reverted to the text match.

### Important Clarifications

- The guard stays a test-suite scan. It gates no runtime input and no shipped code path.
- `execFileSync(file, args, options)` allows `args` to be omitted, so the options position is not fixed. That is why the plan refuses a second object argument instead of reading a fixed position.

---

## 4. Scope

### In Scope

✅ Template-literal command matching in `VARIABLE_SPAWN`, with the NOT-covered note updated either way.
✅ Bounding the two `jira-sync-card-summary.test.mjs` calls.
✅ The second-object-argument rule in `lastOptionValues`.
✅ Replacing the two non-discriminating calibration cases, and the cached comment strip (CR-2 from gate 4).

### Out of Scope

❌ Async `exec` / `execFile`, which the header already excludes.
❌ A parser for JavaScript call text: the guard stays a text reader, and ambiguous shapes read as unbounded.
❌ The shipped bounded-spawn helper, which task 358 delivered and which is unchanged.

---

## 5. Breaking Changes

None. The guard is a test. A tracked call that the widened matcher newly flags is bounded in the same change, so the suite stays green.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.362.plan.variable-spawn-guard-edges.md](task.362.plan.variable-spawn-guard-edges.md)

### Phase 1: Template-literal commands

**Risk**: Low

**Files**: `shared/resources/tests/git-output-bounded.test.mjs`, `shared/resources/tests/jira-sync-card-summary.test.mjs`

- [x] Re-run the population command in § 3 and record its output in the QA report.
- [x] Add a calibration pair first: a template command with an interpolation and no bound is flagged, and the same call with a literal bound passes.
- [x] Change `VARIABLE_SPAWN` so a template literal with `${` matches, and one without does not. A template starting with `` `git `` is not matched (the direct-call scan owns it); a calibration case holds that.
- [x] Bound the two `jira-sync-card-summary.test.mjs` calls with a literal `maxBuffer`.
- [x] Update the header's NOT-covered note to say what is and is not covered.

### Phase 2: One options argument

**Risk**: Low

**Files**: `shared/resources/tests/git-output-bounded.test.mjs`

- [x] Add calibration cases first: a second object argument carrying a bound reads as unbounded, and a second object argument carrying `stdio: "ignore"` reads as not exempt. Add the same second-argument bound case to the direct-call scan's calibration (`unboundedGitCalls`), which reads the bound through the same `hasLiteralBound`.
- [x] Make `lastOptionValues` return nothing when the call has more than one top-level object-literal argument.
  - Superseded in QA cycle 1 (T362-CR-1): the shipped rule reads options only from the argument Node takes as options — `arg[1]` for `exec`/`execSync`; for `execFile(Sync)`/`spawn(Sync)`, `arg[1]` when it is an object, else `arg[2]` — and only when that argument is an object literal.
- [x] Run the live-tree scans and confirm no tracked call trips the new rule; bound any that does.

### Phase 3: Calibration that discriminates

**Risk**: Low

**Files**: `shared/resources/tests/git-output-bounded.test.mjs`

- [x] Replace the `{ stdio }` case with one the old text match would accept, such as `{ stdio, /* stdio: "ignore" */ cwd }`.
- [x] Replace the computed-key case with `{ stdio: "ignore", ["stdio"]: "pipe" }`.
- [x] Strip comments once per source string and reuse the result in `numericNames` (CR-2, gate 4).
- [x] Prove each case by reverting `ignoresStdio` to the text match and running the cases one at a time.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. `shared/resources/tests/git-output-bounded.test.mjs` — the guard: matcher, options reader, header note and calibration cases.

### Files to Modify (Tests)

2. `shared/resources/tests/jira-sync-card-summary.test.mjs` — bound the two captured `execSync` calls (lines 943 and 977).

### Files to Modify (Documentation)

3. `CHANGELOG.md` — one `[Unreleased]` entry citing (task 362).

---

## 8. Testing Strategy

### Unit Tests

- Scope: `unboundedVariableSpawns` over the new template-literal, second-argument and stdio shapes, each with a control the guard must leave alone.
- Command: `CI=true command node --test shared/resources/tests/git-output-bounded.test.mjs`
- Target: every new case fails when its behaviour is reverted.

### Integration Tests

- The live-tree scans in the same file run over every tracked script and must stay green after the two calls are bounded.

### Performance Tests

- Not applicable beyond a check that the live-tree scans do not slow noticeably; no bound is claimed.

### Consumer Tests

- `shared/resources/tests/jira-sync-card-summary.test.mjs` still passes with its two calls bounded.

---

## 9. Success Criteria

### Functional

- [ ] A template-literal command with an interpolation and no bound is flagged, and the same call with a literal bound is not (Phase 1 calibration).
- [ ] A call with a second top-level object argument reads as unbounded and as not exempt (Phase 2 calibration).
- [ ] The two `jira-sync-card-summary.test.mjs` calls carry a literal `maxBuffer`, and the live-tree scan flags nothing.

### Performance

- Not applicable: no runtime bound is claimed, and the guard is a test.

### Code Quality

- [ ] Each new or replaced calibration case turns red when its behaviour is reverted, recorded in the QA report with the test that went red.
- [ ] Every stdio calibration case fails when `ignoresStdio` is reverted to the old text match, checked case by case.
- [ ] `npm run bundle:check` is clean, and `prettier --check` on the two changed `.mjs` files is clean (`.prettierignore` excludes `*.md`, so the CHANGELOG is not a prettier target).

### Migration

- [ ] CHANGELOG `[Unreleased]` cites (task 362).
- [ ] The guard header states what it covers and what it leaves out.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **A new refusal flags a tracked call nobody expected.**
   - Probability: Low. Impact: a red suite until the call is bounded.
   - Mitigation: Phase 2 runs the live-tree scan before the rule is committed, and bounds any call it names.

### Low Risk Areas

1. **A template-literal matcher misreads a nested template.** A template inside an interpolation could end the match early; an unreadable shape reads as unbounded. (The nested calibration case was dropped in QA cycle 3: `templateHasInterpolation` returns at the first `${`, so no nested-handling mutation could turn it red. A bounded call with a nested template still reads as unbounded — T362-CR-4, a fail-safe false red.)

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: the suite is red on `develop` after merge, or the guard flags a call that cannot be bounded.
- **Steps**: revert the merge commit; the guard returns to its task 358 state.
- **Validation**: `CI=true command node --test shared/resources/tests/git-output-bounded.test.mjs` passes.

### Partial Rollback (1-2 hours)

- Revert Phase 2 alone if the second-argument rule trips a call that cannot be bounded; Phases 1 and 3 stand on their own.

### Forward Fix (< 4 hours)

- A matcher shape the calibration missed is fixed forward with a new calibration case.

### Rollback Triggers

- **Critical**: the guard fails on `develop` for a reason the change introduced.
- **Non-critical**: a calibration case is found non-discriminating, which is fixed forward.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-15
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report

- **Full Report**: [task.362.qa.3.variable-spawn-guard-edges.md](./task.362.qa.3.variable-spawn-guard-edges.md)
- **Gate File**: [task.362.gate.3.variable-spawn-guard-edges.yml](./task.362.gate.3.variable-spawn-guard-edges.yml)

### Test Coverage Summary

- **Tests Executed**: 39 (guard suite) plus the fast gate
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings

Cycle 3 closes the two finalise DoD gaps: each of the 27 calibration cases is its own test and goes red under a mutation aimed at it (recorded in qa.3 with the test that went red), the unfalsifiable nested-template case is removed, and the header names the backtick `git` argv shape. No new findings.

## Definition of Done - Gaps Identified — run 1 (historical, superseded by run 2 below)

**Status:** SUPERSEDED — both gaps closed in QA cycle 3, accepted in DoD run 2

### QA Gate Status

**QA Report**: `task.362.qa.2.variable-spawn-guard-edges.md`
**Gate File**: `task.362.gate.2.variable-spawn-guard-edges.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

### Missing Criteria:

- [ ] #4 (medium): each new or replaced calibration case needs its own mutation record, naming the test that went red, in a QA report. Unmapped cases are at `git-output-bounded.test.mjs` lines 1021, 1028, 1034, 1040, 1046, 1071, 1077, 1090, 1103, 1117, 1127, 1131, 1141, 1147, 1153–1170 and 1180. The nested-template case (1034) cannot fail and must be reworked or removed. The 4th-argument cases (1103, 1117) were proven only against the replaced `objects.length > 1` rule.
- [ ] #8 (low): the guard header's NOT-covered note (`git-output-bounded.test.mjs:33-37`) must name the backtick `` `git` `` argv shape, which neither scan reads (T362-CR-3).

### Next Steps:

- [ ] Fix the header note (#8). It is a code path, so the fix re-enters QA at 5a.
- [ ] Rework the nested-template case so it can fail, then mutation-prove each unmapped case and record each red test in the next QA report (#4).
- [ ] Re-run `/finalise`.

**Estimated Effort:** Medium (1–2 hours)

**Gap Report Generated:** 2026-12-15
**QA Gate Reference**: See `task.362.gate.2.variable-spawn-guard-edges.yml` for full details

**Detailed Verification Log:** See `task.362.dod.1.variable-spawn-guard-edges.md` for complete verification evidence and timestamps. Security passed with a recorded owner override on the probe engine's array-scoring artefact (see its Step 3).

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.362.qa.3.variable-spawn-guard-edges.md`
**Gate File**: `task.362.gate.3.variable-spawn-guard-edges.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review**: `task.362.pr-review.2.variable-spawn-guard-edges.md` — ✅ APPROVE

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 8/8 met. Run 1's gaps #4 (per-case mutation records, qa.3) and #8 (the header names the backtick `git` argv shape) are closed.
✅ **Tests:** each calibration case is its own `test()`. The suite is green in the PR's `test` job (CI reading 1: SUCCESS @ `b1e329418`).
✅ **PR Review:** PR #1084, conformance review APPROVE. Both low findings were fixed and carried into this acceptance commit.
✅ **Documentation:** CHANGELOG `[Unreleased]` cites (task 362). The guard header documents what it covers and what it leaves out.
✅ **Security Review:** PASS. The owner override for the probe engine's array-scoring artefact applies, with direct-call evidence: 3 hostile cases flagged, 3 legitimate cases clean.
⚠️ **Compliance Review:** not applicable (an internal test-suite change).

**Task marked as ACCEPTED on:** 2026-12-15

**Detailed Verification Log:** See `task.362.dod.2.variable-spawn-guard-edges.md` for complete verification evidence and timestamps.

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-10 | 1.0     | Initial draft — cut from task 358 QA gate 5 (T358-CR-9, T358-CR-10, cleanups)   | create-task |
| 2026-12-15 | 1.1     | Review passed (8/10): corrected the template example (the direct scan reads a `git` template), fixed git-template ownership, Phase 2 covers the direct scan, prettier scope narrowed to .mjs | review-task |
| 2026-12-15 |         | Status → ready-for-development                                                   | review-task |
| 2026-12-15 |         | Implemented — 3 files (guard, 2 bounded calls, CHANGELOG), 2 new calibration tests + 2 rewritten cases; 6 mutations each red | develop |
| 2026-12-15 |         | QA gate CONCERNS (80/100) — 2 findings                                           | qa-task     |
| 2026-12-15 |         | QA findings fixed — T362-CR-1 (options read only at Node's position), T362-CR-2 (git template exclusion is execSync's only), 1 iteration | qa-fix |
| 2026-12-15 |         | QA gate PASS (100/100) — 2 low findings open                                     | qa-task     |
| 2026-12-15 |  | DoD incomplete — 2 gaps identified | finalise |
| 2026-12-15 |  | QA gate PASS (100/100) — 0 findings; DoD gaps #4 and #8 closed, 27 calibration cases mutation-proven | qa-task |
| 2026-12-15 | 1.2 | DoD passed — accepted (PR #1084) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

- [x] Phase 1: Template-literal commands
- [x] Phase 2: One options argument
- [x] Phase 3: Calibration that discriminates

---

## References

- Task 358 QA gate 5: `docs/tasks/task.358.bounded-spawn-helper/task.358.gate.5.bounded-spawn-helper.yml` (on the task 358 branch until PR #1052 merges).
- Task 358 QA report 5: `docs/tasks/task.358.bounded-spawn-helper/task.358.qa.5.bounded-spawn-helper.md`.
- Deferred by the owner on 2026-12-10, because task 358's five QA gates were spent.
