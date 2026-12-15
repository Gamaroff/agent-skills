---
id: task.371
title: "Close the low findings carried from task 370"
type: task
description: "Record an in-repo cases file as repo-relative when the repository root is reached through a symlink, and say in probe-boundary-rule.md §3.3 that a control's executed counts (case, shell) runs."
tags: [security-probe, probe-boundary-rule, qa-task, finalise]
category: testing
status: accepted
priority: Low
created: 2026-12-15
updated: 2026-12-15
completed_date: 2026-12-15
assignee:
estimated_effort_hours: 2
github_issue: 1078
pr_number: 1079
---

# Close the low findings carried from task 370

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.371.review.1.task-370-probe-follow-ups.md` implemented 2026-12-15
**GitHub Issue**: [#1078](https://github.com/Gamaroff/agent-skills/issues/1078)

---

## 1. Overview

**Description**: Task 370 (PR #1077) carried two low findings out of its QA cycle 3 gate. This task fixes both, plus one test-comment cleanup from the same gate.

**Scope**: `casesSourceFor` in `shared/resources/security-probe.mjs`, its test, and one paragraph of `shared/resources/probe-boundary-rule.md` §3.3. Bundled copies are regenerated.

**Key deliverables**:

- T370-CR-4: an in-repo cases file is recorded as a repo-relative path when `repoRoot` is a symlinked spelling of the repository.
- T370-CR-5: §3.3 says that a control's `executed` counts (case, shell) runs, not cases.
- Gate 3 advisory cleanup: the test comments that still describe the pre-cycle-2 behaviour say what the code does now.

**Expected outcome**: a run record's `cases_source.path` is relative for every cases file inside the repository, however the root is spelled. A reader of §3.3 no longer compares `executed` with `cases_source.count` one to one.

## 2. Motivation

### Current Problems

- **CR-4.** `casesSourceFor` (`shared/resources/security-probe.mjs:5116`, `export function casesSourceFor`) compares `resolve(casesFile)` with `resolve(repoRoot)` by text (`isWithin`). `resolve` builds on the process's physical cwd. When `repoRoot` is a symlinked spelling of the same directory, the text check fails and the file is recorded with an absolute path. Reproduced on 2026-12-15 from a scratch tree (`real/t/x.json`, `link -> real`, cwd `real`): `repoRoot: link` gives `/…/real/t/x.json`; `repoRoot: real` gives `t/x.json`.
- **CR-5.** §3.3 (`shared/resources/probe-boundary-rule.md:179`, "`executed` and `declined` say how many of them ran") reads as if `executed` counts cases. For a shell form it counts (case, shell) runs: task 370's agent-names run held 46 cases and executed 92 (bash and zsh). The rule already says so elsewhere (`probe-boundary-rule.md:357`, "each (case, shell) run is one executed probe"), but not where a reader compares the two numbers.
- **Cleanup.** Test comments at `shared/resources/tests/security-probe.test.mjs:11242` ("A file outside the repository root keeps the path it was given") and `:11256` ("keep the path as given") describe the behaviour before T370-CR-2. The code now records an outside path resolved and absolute.

### Benefits of the change

- A record's relative path always means "inside the repository", for any spelling of the root, so `/finalise` can re-run the cases QA ran.
- Reviewers read coverage correctly for shell-form controls.

## 3. Technical Background

### Current Architecture

`casesSourceFor` resolves the file and the root with `resolve`, then calls `isWithin(root, file)` (imported from `qa-execute-snippets.mjs`, `security-probe.mjs:399`). `realpathSync` is already imported (`security-probe.mjs:373`) and used for containment elsewhere (`security-probe.mjs:2448`, `if (!isWithin(root, realpathSync(abs)))`).

The shipped call sites pass `$(git rev-parse --show-toplevel)`, which is physical, so the symlinked-root defect does not reach them today. It shows only for a caller that passes a symlinked root.

One shape does change for the shipped call sites: a cases file that is an in-repo symlink to a file outside the repository. Today it is recorded relative (the text check sees an in-repo path); after this change it is recorded absolute. That is the intended change (Target Architecture, third bullet). Measured on 2026-12-15 by running the before and after logic on a scratch tree: `real/t/y.json -> outside/y.json` with `repoRoot: real` gives `t/y.json` before and `/…/real/t/y.json` after.

### Target Architecture

- Containment is decided on real paths: `realpathSync` of the root and of the file, each falling back to `resolve` when `realpathSync` throws (a path that does not exist). The relative path is computed between the two real paths.
- A path outside the repository is still recorded as `resolve(casesFile)`, absolute, as today.
- A symlink inside the repository whose target is outside it is **outside**: the bytes that ran live outside the repository, so the record says so with an absolute path.

### Important Clarifications

- No existing function in `security-probe.mjs` normalises a cases path. This change extends `casesSourceFor`; it adds no second mechanism.
- The existing tests use paths that do not exist (`join(dir, "repo")`). The `resolve` fallback keeps their results unchanged.

## 4. Scope

### In Scope

- ✅ `casesSourceFor` containment on real paths, with tests in both directions.
- ✅ One or two sentences in §3.3 about `executed` and `declined`.
- ✅ Rewording the stale test comments.
- ✅ `npm run bundle` and a CHANGELOG line.

### Out of Scope

- ❌ Changing `executed` or `declined` themselves. Only the wording changes.
- ❌ Other path-recording sites in the engine. CR-4 names `casesSourceFor` only.

## 5. Breaking Changes

None for callers. Records written by the shipped call sites are unchanged for every cases file that is not a symlink, because those call sites already pass a physical root.

One record shape changes on purpose: a cases file that is an in-repo symlink to a file outside the repository is now recorded with an absolute path instead of a relative one (Technical Background). No reader of `cases_source.path` parses it; `/finalise` and reviewers read it as a location. No tracked cases file is such a symlink (`git ls-files -s -- '*cases*.json' | grep -c '^120000'` → 0 of 704 files, 2026-12-15).

## 6. Implementation Plan

> Detailed implementation guide: [task.371.plan.task-370-probe-follow-ups.md](task.371.plan.task-370-probe-follow-ups.md)

### Phase 1: Real-path containment in `casesSourceFor` (T370-CR-4)

**Risk**: Low

- [x] Add a local `real(p)` helper: `realpathSync(p)`, falling back to `resolve(p)` when it throws
- [x] Decide containment and the relative path on `real(root)` and `real(file)`
- [x] Keep `resolve(casesFile)` as the recorded path when the file is outside
- [x] Update the JSDoc above `casesSourceFor`

### Phase 2: §3.3 wording (T370-CR-5)

**Risk**: Low

- [x] Say that `executed` and `declined` count (case, shell) runs rather than cases, and that `declined_cases` lists each declined run (the planned "`declined` lists the cases" was inaccurate: in the run record `declined` is a count)

### Phase 3: Tests, cleanup and bundle

**Risk**: Low

- [x] Test: symlinked root, in-repo file → relative path, for every mix of spellings: file and root both through the link, file physical with root through the link (the CR-4 reproduction), file through the link with the physical root
- [x] Test: in-repo symlink to an outside file → absolute path
- [x] Mutation proof: put the `resolve`-only comparison back and confirm the symlinked-root test goes red (the mixed-spelling calls fail; the both-through-the-link call passes either way)
- [x] Reword the stale comments in the existing test: "keeps the path it was given" and "keep the path as given"
- [x] `npm run bundle`; CHANGELOG entry under `[Unreleased]`

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/security-probe.mjs` — `casesSourceFor`
2. ✅ `shared/resources/probe-boundary-rule.md` — §3.3

### Files to Modify (Tests)

3. ✅ `shared/resources/tests/security-probe.test.mjs` — two cases plus comment rewording

### Files to Modify (Dependencies)

None.

### Files to Modify (Documentation)

4. ✅ `CHANGELOG.md`
5. ✅ Bundled copies, regenerated by `npm run bundle`: `skills/{finalise,qa-story,qa-task,review-security}/references/security-probe.mjs` and `skills/{qa-story,qa-task}/references/probe-boundary-rule.md` (measured with `git grep -l 'casesSourceFor' -- 'skills/*/references/*'` and `git grep -l 'A closed allow-list needs its own cases' -- 'skills/*/references/*.md'`)

### Files to Delete

None.

## 8. Testing Strategy

### Unit Tests

- Scope: `casesSourceFor` with a real temp tree holding a symlink (removed in a `finally`).
- Pairs: should merge (a symlinked root and its real root give the same relative path for one in-repo file); should not merge (an in-repo symlink to an outside file stays absolute).
- Command: `command node --test shared/resources/tests/security-probe.test.mjs`

### Integration Tests

Not needed: the record writer calls `casesSourceFor` unchanged.

### Performance Tests

Not applicable.

### Consumer Tests

`npm run bundle:check` and the full fast gate (`npm run test:remote`).

## 9. Success Criteria

### Functional

- [ ] With `repoRoot` a symlink to the repository root and a cases file inside it, `casesSourceFor(...).path` is the repo-relative path whether the file is spelled through the link or physically, and so it is with the physical root and the file spelled through the link (Phase 1; new test in `security-probe.test.mjs`)
- [ ] A cases file that is an in-repo symlink to a file outside the repository is recorded with an absolute path (Phase 1)
- [ ] The existing `casesSourceFor` test assertions pass unchanged
- [ ] §3.3 says that `executed` and `declined` count (case, shell) runs rather than cases, and that `declined_cases` lists each declined run (corrected at develop: in the run record `declined` is a count and `declined_cases` the list, `security-probe.mjs:5198`). Approved by Lorien Gamaroff.

### Performance

- [ ] Not applicable: one `realpathSync` per path per run

### Code Quality

- [ ] Putting the `resolve`-only comparison back turns the symlinked-root test red; recorded in the QA report
- [ ] `npm run bundle:check` passes
- [ ] The fast gate passes with `CI=true`

### Migration

- [ ] CHANGELOG entry under `[Unreleased]` cites task 371

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

None.

### Low Risk Areas

1. **A non-existent path mixes real and logical spellings**
   - Risk: when one of the two paths does not exist, the fallback compares a physical path with a logical one.
   - Probability: Low. `casesSourceFor` runs after the cases file has been read, so the file exists.
   - Impact: Low. The record shows an absolute path, which is today's behaviour.
   - Mitigation: the existing non-existent-path tests keep their results.

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- Triggers: a probe run fails or a record writes a wrong path.
- Steps: revert the merge commit and re-run `npm run bundle`.
- Validation: `npm run bundle:check` and the security-probe suite pass.

### Partial Rollback (1-2 hours)

- When to use: only the code change misbehaves. Revert Phase 1 and keep the §3.3 wording.

### Forward Fix (< 4 hours)

- When to use: a path case the tests did not cover. Add the case and fix forward.

### Rollback Triggers

- Critical: any shipped call site records a different path than before for a cases file that is not a symlink.
- Non-critical: wording questions on §3.3.

## Dev Agent Record

**Implementation Summary**: `casesSourceFor` decides containment on real paths; §3.3 says what `executed` and `declined` count; the stale test comments are reworded; one new test holds CR-4 in both directions.

**Start Date**: 2026-12-15 · **Completion Date**: 2026-12-15

**Implementation Approach**:

- A local `real(p)` (`realpathSync`, falling back to `resolve` for a path that does not exist) is applied to the root and the file; the relative path is computed between the two real paths. An outside file is still recorded as `resolve(casesFile)`, absolute.
- §3.3: the planned wording "`declined` lists the cases that did not run" was inaccurate. In the run record `declined` is a count (`security-probe.mjs:5198`) and `declined_cases` is the list, and both count per (case, shell) for a shell form (`id@shell`, `security-probe.mjs:3041`). The rule and the success criterion now say that.

**Testing Results**:

- New test `cases source: containment is decided on real paths…` (four spellings of one in-repo file, plus an in-repo link to an outside file). Existing `casesSourceFor` assertions pass unchanged.
- Mutation proof: with `const root = resolve(repoRoot); const target = file;` put back, the new test fails on the first mixed-spelling call (`actual: '<tmp>/real/t/x.json'`, `expected: 't/x.json'`); restored, it passes.
- Fast gate `CI=true npm run test:remote` (LAN server): 9934 pass, 0 fail. `npm run bundle:check`: 130 skills, 0 problems.

**File List**: `shared/resources/security-probe.mjs`, `shared/resources/probe-boundary-rule.md`, `shared/resources/tests/security-probe.test.mjs`, `CHANGELOG.md`, and the six bundled copies listed in Files Summary.

**Deferred Work**: none.

**QA fix cycle 1** (gate 1):

- T371-QA-2 is fixed. The local `real()` helper is replaced by the module's `realpathSafe`, which resolves a missing path through its deepest existing ancestor, so a missing cases file under a symlinked root stays relative. The T370-CR-4 test gains two missing-file assertions: one for an existing directory and one for a directory that does not exist. Mutation proof: with a `realpathSync`-or-unresolved fallback put back, that test fails. After the restore, `cmp` against the snapshot prints nothing and 25/25 pass.
- T371-QA-1 is left open. Criterion #4 needs the owner's approval or the reviewed wording restored, and qa-fix may not edit a criterion.

**QA fix cycle 2** (gate 2):

- T371-QA-3 is fixed. The file side of `casesSourceFor` now uses a new `realpathProvable` (the narrow-the-contract move). It returns `null` when a path segment exists as a name but cannot be resolved (a dangling link, a loop, or a dangling directory link above the file), and also for any lstat failure other than ENOENT/ENOTDIR. Such a file is recorded absolute. A truly absent file still stays relative. `realpathSafe` is unchanged for its other callers. The T370-CR-4 test gains three unresolvable-link assertions and one absent-file control.
- Mutation proof: two mutants each made that test fail. In the first, the file side used `realpathSafe` again; in the second, the lstat-success branch no longer returned `null`. The EACCES/"could not look" branch has no fixture (`no-red-untested`).
- The CHANGELOG entry now states the rule. Probe: there are no restatements in executed docs (phrases `recorded absolute`, `casesSourceFor`, `cases_source`). `probe-boundary-rule.md` describes `cases_source` without the relative/absolute rule, so it is unaffected.
- T371-QA-1 is still left for the owner.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-15
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.371.qa.4.task-370-probe-follow-ups.md](./task.371.qa.4.task-370-probe-follow-ups.md)
- **Gate File**: [task.371.gate.4.task-370-probe-follow-ups.yml](./task.371.gate.4.task-370-probe-follow-ups.yml)

### Test Coverage Summary
- **Tests Executed**: 25
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
- T371-QA-1 is resolved: the owner approved the reworded criterion #4.
- T371-QA-4 and T371-QA-5 (low, open): two line citations into `security-probe.mjs` have drifted.

## Deferred Work

- **T371-QA-4** (LOW): carried to gate 4 `recommendations.future` (route 2b, cycle 4). The Dev Agent Record cites `security-probe.mjs:5198` and `:3041`; the correct lines are now 5229 and 3071.
- **T371-QA-5** (LOW): carried to gate 4 `recommendations.future` (route 2b, cycle 4). The citation `security-probe.mjs:5198` in criterion #4 should now be 5229.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.371.qa.4.task-370-probe-follow-ups.md`
**Gate File**: `task.371.gate.4.task-370-probe-follow-ups.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 9/9 met. #1–#6 and #9 have per-PR tests or committed records. #7 (`bundle:check`) and #8 (fast gate) pass on CI reading 1.
✅ **PR Review:** PR #1079. The host requires no reviews. The 5c `/review-pr` report reads ⚠️ CONCERNS: PC-2 was fixed and PC-1 is recorded.
✅ **CI:** reading 1 is SUCCESS @ `f9912040`, over 6 checks.
✅ **Documentation:** CHANGELOG cites task 371, and the §3.3 wording and its bundled copies are updated.
✅ **Security Review:** PASS. `boundary: false`, with no secrets and no unsafe patterns.
⚠️ **Compliance Review:** not applicable; this is internal developer tooling.

**Task marked as ACCEPTED on:** 2026-12-15

**Detailed Verification Log:** See `task.371.dod.1.task-370-probe-follow-ups.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — carried from task 370 QA gate 3 (T370-CR-4, T370-CR-5, test-comment cleanup) | create-task |
| 2026-12-15 |         | GitHub issue created (#1078) | sync-github-task |
| 2026-12-15 | 1.1     | Review passed (8/10) — added the CR-4 mixed-spelling test calls, stated the one record shape that changes (in-repo symlink to an outside file), named the second stale comment | review-task |
| 2026-12-15 |         | Status → ready-for-development | review-task |
| 2026-12-15 |         | Implemented — 4 source files (+6 bundled copies), 1 new test; §3.3 criterion wording corrected (`declined` is a count) | develop |
| 2026-12-15 |         | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-15 |         | QA findings fixed — cycle 1, 1 of 2 findings (T371-QA-1 is the owner's) | qa-fix |
| 2026-12-15 |         | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-15 |         | QA findings fixed — cycle 2, 1 of 2 findings (T371-QA-1 is the owner's) | qa-fix |
| 2026-12-15 |         | QA gate CONCERNS (90/100) — 1 finding | qa-task |
| 2026-12-15 |         | Criterion #4 rewording approved by owner (T371-QA-1) | Lorien Gamaroff |
| 2026-12-15 |         | QA gate PASS (100/100) — 2 low findings | qa-task |
| 2026-12-15 | 1.2 | DoD passed — accepted (PR #1079) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Real-path containment in `casesSourceFor` (T370-CR-4)
- [x] Code
- [x] JSDoc

### Phase 2: §3.3 wording (T370-CR-5)
- [x] Wording

### Phase 3: Tests, cleanup and bundle
- [x] Tests and mutation proof
- [x] Comments, bundle, CHANGELOG

---

## References

- Source gate: `docs/tasks/task.370.probe-closed-name-allow-lists/task.370.gate.3.probe-closed-name-allow-lists.yml` (`recommendations.future`: T370-CR-4, T370-CR-5, cycle-3 CR-3 cleanup)
- Task 370: `docs/tasks/task.370.probe-closed-name-allow-lists/task.370.probe-closed-name-allow-lists.md`, PR #1077

## Notes

QA artefacts will land in this directory: `task.371.qa.{N}.*.md`, `task.371.gate.{N}.*.yml`, and any `task.371.bug.{N}.*.md`.
