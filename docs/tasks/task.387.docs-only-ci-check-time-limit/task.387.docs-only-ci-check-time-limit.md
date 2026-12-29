---
id: task.387
title: "The docs-only CI check fits its time limit and stops at it"
type: task
description: "The docs-only CI check in this repository cannot finish within its limit, and a test suite it starts keeps running after the engine kills it; stop the whole check and narrow it to what reads documentation."
tags: [develop-next, finalise, ci, observation]
category: infrastructure
status: ready-for-review
priority: Medium
created: 2026-12-28
updated: 2026-12-29
assignee:
estimated_effort_hours: 8
github_issue: 1104
pr_number: 1105
---

# Technical Task: The docs-only CI check fits its time limit and stops at it

**Status:** Ready for Review
**Review**: ✅ All review recommendations from `task.387.review.1.docs-only-ci-check-time-limit.md` implemented 2026-12-28

**GitHub Issue**: [#1104](https://github.com/Gamaroff/agent-skills/issues/1104)

---

## 1. Overview

Fix two faults in the docs-only CI shortcut (`ci-tree-equivalence.js` with `ci.docsOnly.checkCommand`): part of the check keeps running after its time limit, and in this repository the check cannot finish within that limit, so the shortcut never succeeds here.

**Scope**: how the engine stops the check, how it reports a check that did not pass, and this repository's `checkCommand`.

**Outcome**: a timed-out check leaves no suite running, and a docs-only commit can be cleared by a local check that finishes within the limit.

---

## 2. Motivation

### Current Problems

1. **A killed check keeps running.** On 2026-12-28 the engine answered `check-failed` at its 570 s limit, and its log kept growing afterwards: `wc -l .claude/state/ci-tree-eq.log` read 13,011 then 13,278 lines, ending in a passing test summary (`tests 10145`, `fail 0`). The run also left its `/tmp/agent-skills-test-*` directory behind (479 entries, `ls -A | wc -l`), because the wrapper that removes it had been killed. A second suite started meanwhile can false-fail.
2. **The check cannot fit.** The node tests alone took 787 s on the maintainer's laptop (`grep "ℹ duration_ms" .claude/state/ci-tree-eq.log`, same run), against a limit of 570 s.
3. **It could not pay off even with more time.** GitHub's `Test` job took 651 s on `develop` (`gh run list --branch develop --json name,startedAt,updatedAt`, one run, 2026-12-28).
4. **The reason is not shown.** The engine's `detail` field says `timed out after 570s`, but no call site prints it, so a timeout reads as a failing test.

### Benefits

1. No leftover suite loads the machine after a check ends.
2. A docs-only tail can be cleared without waiting for GitHub.
3. The log and the poll say why a check did not pass.

---

## 3. Technical Background

### Current Architecture

- **The kill.** `spawnCheck` starts the command `detached` (`shared/resources/ci-tree-equivalence.js:1293`), so the command leads its own process group. On timeout or on a forwarded signal, `killProcessGroup` sends `SIGKILL` to that group (`ci-tree-equivalence.js:1266`, called at `:1311` and `:1320`).
- **The escape.** `npm test` runs `scripts/test-tmpdir.mjs`, which starts the suite `detached` again (`scripts/test-tmpdir.mjs:262`). The suite is therefore in a second group. The wrapper forwards `SIGTERM` to it (`FORWARDED_SIGNALS`, `scripts/test-tmpdir.mjs:204`), but no process can forward `SIGKILL`.
- **Reproduced.** A `sleep` started as `sh -c '… && true'` in a detached group, then killed with `SIGKILL` on the group: none survived when run directly, one survived when run through `node scripts/test-tmpdir.mjs --`.
- **Remedy tried.** The same setup killed with `SIGTERM`: nothing survived. With a suite that ignores `SIGTERM`, one process survived even after a later `SIGKILL` on the outer group.
- **Second user of the kill.** `/finalise`'s re-run at head calls `spawnCheck` too (`shared/resources/finalise-rerun-at-head.js:659`).
- **The check.** `skills-config.yaml:64` sets `checkCommand: "npm run ci:fast && npm run eval:all"` and `:67` sets `checkTimeoutSeconds: 570`, kept under the 600 s tool timeout.
- **The reason.** The engine builds `detail` with the timeout message (`ci-tree-equivalence.js:1507`). The call sites in `skills/develop-next/SKILL.md:629`, `skills/develop-batch/SKILL.md:782` and `skills/finalise/SKILL.md:1726` read `greenSha` only, and the poll's `tree_equivalent` (`shared/resources/finalise-ci-poll.sh:190`) discards stderr and latches `check-failed` without saying why.
- **A claim that is not true today.** `docs/reference/configuration.md:484` says a timed-out check "leaves none behind".

### Which tests read documentation

Not yet classified. Two measurements give a starting set, out of 379 test files (`git ls-files '*.test.js' '*.test.mjs' '*.test.sh' | grep -v '/references/' | wc -l`). Neither is an upper bound:

- **182** name `docs/` or `CHANGELOG` anywhere, many of them fixtures: `git grep -lE "docs/|['\"]docs['\"]|CHANGELOG" -- '*.test.js' '*.test.mjs' '*.test.sh' ':!*/references/*' | wc -l`
- **44** join the repository root to `docs` or `CHANGELOG.md`, which misses other spellings: `git grep -lE "(join|resolve)\((ROOT|REPO|REPO_ROOT|repoRoot|root)\b[^)]*['\"](docs|CHANGELOG\.md)" -- '*.test.js' '*.test.mjs' ':!*/references/*' | wc -l`

Both greps miss a test that reaches a document without naming `docs`. `shared/resources/tests/open-coverage.test.mjs:561` reads the review reports under `docs/` through `git ls-files "*pr-review.*.md"` and matches neither. So the classification also covers every test that lists tracked files (`git grep -lE 'ls-files|git grep' -- '*.test.*'`).

**The task-registry drift test is not in `eval:all`.** `evals/shared/tests/*.test.mjs` (drift, numbering and corpus tests that read `docs/`) runs under `npm test` through `test:suite`; `eval:all` runs eval scenarios only. The comment above `checkCommand` (`skills-config.yaml:61`) and `docs/reference/configuration.md:466-469` both say otherwise. Once `npm test` leaves the check, those tests must be in `test:docs`, and both sentences corrected.

### Target Architecture

- On timeout or forwarded signal the engine sends `SIGTERM` to the group, waits a grace period longer than the wrapper's own 2 s reap (5 s), then sends `SIGKILL`.
- Every answer other than `tree-equivalent` writes `reason: detail` as one line on stderr, and the poll passes it on.
- This repository's `checkCommand` runs the format check, a new `test:docs` script and `eval:all`. `test:docs` holds the tests that read the repository's own `docs/` or `CHANGELOG.md`, and a guard test fails when a test it detects as reading them is missing from it.

### Important Clarifications

- **What the guard answers.** It reads test source, so it answers honest mistakes: a new test that reads `docs/` in one of the spellings in the guard's own test "the detectors see each spelling, and not a fixture's" and is not in `test:docs`. The detector (`tests/lib/docs-reads.js`) promises those samples and nothing else. A test that reads them any other way, among them one written to hide its read or one that reads through a script it runs, may go unseen and is added to the guard's hand list. (Narrowed 2026-12-28 and again 2026-12-29, both approved at a QA loop-limit escalation.)
- **What stays unfixed.** A suite that ignores `SIGTERM`, and an engine that is itself killed with `SIGKILL`, can still leave processes.

---

## 4. Scope

### In Scope

✅ `spawnCheck`'s stop sequence, and its tests
✅ The engine's one-line reason, and the poll passing it on
✅ `test:docs`, its guard, and this repository's `checkCommand`
✅ The sentences about the kill in `docs/reference/configuration.md` and the three `SKILL.md` files
✅ The sentences that describe this repository's `checkCommand` (`skills-config.yaml`, `docs/reference/configuration.md`)

### Out of Scope

❌ **Other group kills** (`security-probe.mjs`, `skills/session-handoff/scripts/handoff-verify.mjs`, `push-held.sh`): they stop different commands, and no escape has been seen there.
❌ **Changing `scripts/test-tmpdir.mjs`**: it already forwards `SIGTERM`.
❌ **The consumer default limit** (1500 s) and the rule that decides whether a tail is docs-only.
❌ **A suite that ignores `SIGTERM`** (see Important Clarifications).

---

## 5. Breaking Changes

None. A check that ignores `SIGTERM` now takes up to 5 s longer to be stopped.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.387.plan.docs-only-ci-check-time-limit.md](task.387.plan.docs-only-ci-check-time-limit.md)

### Phase 1: Stop the whole check

**Risk Level**: Medium

**Files**: `shared/resources/ci-tree-equivalence.js`, `shared/resources/tests/ci-tree-equivalence.test.mjs`

- [x] Write the failing test first: a check whose work runs in a second process group that forwards `SIGTERM` must leave nothing running after a timeout
- [x] Replace the single `SIGKILL` with `SIGTERM`, a grace period, then `SIGKILL`, on timeout and on a forwarded signal
- [x] Resolve only after the sequence has run, even when the shell exits during the grace period

**Dependencies**: none

### Phase 2: Say why

**Risk Level**: Low

**Files**: `shared/resources/ci-tree-equivalence.js`, `shared/resources/finalise-ci-poll.sh`

- [x] Write `reason: detail` to stderr for every answer other than `tree-equivalent`
- [x] Make the poll keep that line when it latches `check-failed`
- [x] Correct the sentences about the kill in `docs/reference/configuration.md` and in the `develop-next`, `develop-batch` and `finalise` `SKILL.md` files

**Dependencies**: Phase 1 (the corrected sentences describe it)

### Phase 3: A check that fits

**Risk Level**: Medium

**Files**: `package.json`, `skills-config.yaml`, a new guard under `tests/`

- [x] Classify every candidate test file, each with the line that shows it reads the repository's `docs/` or `CHANGELOG.md`, or why it does not; record the classification in the QA report
- [x] Cross-check the classification by running the tests in a scratch clone with `docs/` and `CHANGELOG.md` removed: every file that fails there is in `test:docs` or has a stated reason
- [x] Add `test:docs` and the guard test
- [x] Point `checkCommand` at the format check, `test:docs` and `eval:all`
- [x] Correct the comment above `checkCommand` and the passage in `docs/reference/configuration.md` that quotes it
- [x] Time it five times and record the runs

**Dependencies**: none (independent of Phases 1 and 2)

---

## 7. Files Summary

### Core

1. ✅ `shared/resources/ci-tree-equivalence.js` - stop sequence; reason line
2. ✅ `shared/resources/finalise-ci-poll.sh` - keep the reason line
3. ✅ `package.json` - `test:docs`
4. ✅ `skills-config.yaml` - `checkCommand`

### Tests

5. ✅ `shared/resources/tests/ci-tree-equivalence.test.mjs`
6. ✅ `tests/docs-check-coverage.test.js` (new) - the guard
   `tests/lib/docs-reads.js` (new) - the guard's detector, importable so it can be probed
   `evals/shared/tests/finalise-6c-head-read.test.mjs` - the reading shows the poll's reason line

### Documentation

7. ✅ `docs/reference/configuration.md`
8. ✅ `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`, `skills/finalise/SKILL.md`
9. ✅ `CHANGELOG.md`

Bundled `references/` copies are regenerated with `npm run bundle`.

---

## 8. Testing Strategy

### Unit Tests

- [x] A timed-out check with a second process group leaves nothing running, and no `agent-skills-test-*` directory when it ran through the wrapper
- [x] A check that ignores `SIGTERM` in the engine's own group is still stopped (only this test fails if the `SIGKILL` step is removed)
- [x] An external `SIGTERM` or `SIGINT` to the engine stops the second group too
- [x] The existing timeout and signal tests stay green (`SEC-1`, `SEC-1b`, `CR2-7`)
- [x] A timeout writes a stderr line that names the timeout
- [x] A poll that latches `check-failed` prints the engine's `detail` to stderr, and its result line is unchanged
- [x] The guard fails when a listed test is removed from `test:docs`, and has a floor so an empty scan cannot pass
- [x] `finalise-rerun-at-head`'s tests stay green (the second user of `spawnCheck`)

The new stop-sequence tests run the real `spawnCheck`: `SEC-1` injects a synchronous spawn and so never reaches it.

Every test that creates a temporary directory removes it with `t.after`.

### Mutation checks

Restore the single `SIGKILL`; remove the `SIGKILL` step; remove the reason line; remove the poll's print; drop one file from `test:docs`. Each must turn a named test red.

---

## 9. Success Criteria

### Functional

- [x] After a timeout, no process the check started that ends on `SIGTERM`, or that shares the engine's process group, is running, including a suite started through `scripts/test-tmpdir.mjs`
- [x] After an external `SIGTERM` or `SIGINT` to the engine, the same holds
- [x] A check that does not pass writes its reason and detail to stderr, and the `/finalise` poll shows that line
- [x] `test:docs` contains every test the guard classifies as reading the repository's `docs/` or `CHANGELOG.md`

### Performance

- [x] The new `checkCommand` takes at most 285 s, half the limit: the median of five runs on the maintainer's laptop, `uptime` beside each, outliers reported; the runs are recorded in the QA report

### Code Quality

- [x] `npm run ci` passes
- [x] `npm run bundle:check` passes
- [x] `npm run validate -- skills/develop-next/`, `skills/develop-batch/` and `skills/finalise/` pass
- [x] Each mutation in the Testing Strategy turns a test red, recorded in the QA report

### Migration

- [x] `CHANGELOG.md` updated under `[Unreleased]`
- [x] `docs/reference/configuration.md` states what the kill does and does not reach, and that stopping can add up to 5 s after `checkTimeoutSeconds`

---

## 10. Risk Assessment

### High Risk Areas

**1. `test:docs` misses a test**
- **Risk**: a docs-only commit is cleared although a full run would fail
- **Probability**: Medium · **Impact**: Major
- **Mitigation**: per-file classification, the guard, and CI on `develop` still runs everything
- **Rollback**: set `checkCommand` back

### Medium Risk Areas

**1. The grace period delays or changes the signal tests**
- **Risk**: an existing test expects an immediate kill
- **Mitigation**: run the engine's suite before and after; the grace applies only on timeout or signal

**2. The narrowed check does not fit either**
- **Risk**: the docs-reading set is large enough to exceed 285 s
- **Mitigation**: measure before changing the config; if it does not fit, stop and ask the owner

### Low Risk Areas

**1. Windows**: the engine already sends no group signal there; unchanged.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**: a check reports `tree-equivalent` for a commit that CI then fails; the engine hangs after a timeout.

**Steps**:
1. Revert the merge commit
2. Run `npm run bundle`
3. Confirm with `npm run ci`

### Partial Rollback

Revert only `skills-config.yaml` to restore the old check; Phases 1 and 2 stand on their own.

### Forward Fix

A test missing from `test:docs` is added to it and to the guard's cases.

---

## Implementation Summary

**Completed**: 2026-12-28

- **Stop.** A timeout or a forwarded signal now sends `SIGTERM` to the check's group, waits up to 5 s, then sends `SIGKILL`. The answer is held until that has run.
- **Reason.** Every answer but `tree-equivalent` writes one stderr line; the `/finalise` poll passes it on for `check-failed`.
- **Check.** `checkCommand` runs the format check, `test:docs` (69 test files) and `eval:all`. `tests/docs-check-coverage.test.js` holds the set.
- **Left out of `test:docs`.** `tests/test-colab-runner.test.js` and `tests/test-remote-runner.test.js` use git only to list ignored paths, so a documentation edit cannot change their result. The first alone takes 436 s.

**Testing results.** `npm run ci` passed on the LAN server (10155 passed, 0 failed, 3 skipped). The new check passed five times on the laptop: median 237 s. Timings, classification and mutations are in the implementation report.

**Deferred work.** `finalise-rerun-at-head.js` still ends a check whose output outgrows its limit with an immediate `SIGKILL`, so a second process group would survive that path. It is outside this task.

---

## QA Testing Results

**QA Status**: CONCERNS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-28
**Quality Score**: 80/100
**Gate Decision**: CONCERNS

### QA Report

- **Full Report**: [task.387.qa.6.docs-only-ci-check-time-limit.md](./task.387.qa.6.docs-only-ci-check-time-limit.md)
- **Gate File**: [task.387.gate.6.docs-only-ci-check-time-limit.yml](./task.387.gate.6.docs-only-ci-check-time-limit.yml)

### Test Coverage Summary

- **Tests Executed**: CI green on `6b3b69331`; `ci:fast` on the LAN server, 10157 passed, 0 failed, 3 skipped
- **Phases Verified**: 2/3
- **Critical Issues**: 0
- **NFR Status**: Security: CONCERNS, Performance: PASS, Reliability: CONCERNS, Maintainability: PASS

### Key Findings

Every criterion is met; the check's median time is 237 s against 285 s. The docs-read detector's description still promises five spellings its patterns miss, two of them medium (bugs 6 and 7). No tracked test is left out today. This was the extra gate the owner granted.

---

## Definition of Done - Gaps Identified

**Status:** IN PROGRESS

### QA Gate Status

**Gate File**: `task.387.gate.3.docs-only-ci-check-time-limit.yml` — PASS (100/100). PR review: APPROVE. All 11 success criteria pass, and CI is green.

### Missing Criteria:

- ⚠️ Security: the guard's detector (`readsDocsInSource` in `tests/lib/docs-reads.js`) misses 8 spellings of a docs read, 4 medium and 4 low. No test in the repository uses one today.

### Next Steps:

- Widen the detector, starting with `repoRoot` and `REPO` in template strings. This changes code, so it goes back through QA.
- Or narrow what the detector claims to answer. That changes the specification, so it needs the owner's approval.

**Estimated Effort:** Small

**Detailed Verification Log:** `task.387.dod.2.docs-only-ci-check-time-limit.md` (the first run's gap, an unprobeable classifier, is closed; see `dod.1`)
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-28 | 1.0     | Initial draft — cut from observation #267 | create-task |
| 2026-12-28 | 1.1     | Review passed (9/10): classification widened, drift-test claim corrected, criterion 1 bounded, poll test added | review-task |
| 2026-12-28 |         | Status → ready-for-development           | review-task |
| 2026-12-28 |         | Implemented — 12 files, 14 tests         | develop     |
| 2026-12-28 |         | QA gate PASS (100/100) — 0 findings      | qa-task     |
| 2026-12-28 |  | DoD incomplete — 1 gap identified | finalise |
| 2026-12-28 |  | QA gate CONCERNS (90/100) — 3 findings | qa-task |
| 2026-12-28 |  | QA findings fixed — 3 findings and the sayWhy cleanup, cycle 2 | qa-fix |
| 2026-12-28 |  | QA gate PASS (100/100) — 0 findings, cycle 3 | qa-task |
| 2026-12-28 |  | QA gate CONCERNS (70/100) — 5 findings, cycle 4 | qa-task |
| 2026-12-28 |  | DoD incomplete — 1 gap identified (run 2) | finalise |
| 2026-12-28 |  | QA findings fixed — 4 code findings in the docs-read detector and its guard, cycle 4 | qa-fix |
| 2026-12-28 |  | QA gate CONCERNS (80/100) — 3 findings, cycle 5 | qa-task |
| 2026-12-28 |  | QA findings resolved — the guard's promise narrowed to the forms it sees (bugs 3 to 5), duplicate sample removed, cycle 5 | qa-fix |
| 2026-12-28 |  | QA gate CONCERNS (80/100) — 5 findings, cycle 6 | qa-task |
| 2026-12-29 |  | QA findings resolved — the guard now promises only its own samples (bugs 6, 7 and three low findings), cycle 6 | qa-fix |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Stop the whole check
- [x] Failing test
- [x] Stop sequence

### Phase 2: Say why
- [x] Reason line and poll
- [x] Corrected sentences

### Phase 3: A check that fits
- [x] Classification
- [x] `test:docs`, guard, config
- [x] Timing

---

## References

- Observation #267 — Docs-only CI shortcut: a check that outlives checkTimeoutSeconds reads as a failed check
- [task.172](../task.172.ci-docs-only-tree-equivalence/) — the rule this check belongs to
- `docs/reference/configuration.md` (`ci.docsOnly.*`)

---

## Notes

The observation first read the fault as "a timeout is reported as a failure". The engine does name the timeout in `detail`; what is missing is that the call sites print it.
