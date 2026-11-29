# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.5.review-evidence-is-complete-and-clean.yml](./task.322.gate.5.review-evidence-is-complete-and-clean.yml)
**Previous Review**: [task.322.qa.4.review-evidence-is-complete-and-clean.md](./task.322.qa.4.review-evidence-is-complete-and-clean.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Testing Completed**: 2026-11-29
**Gate Status**: FAIL

---

## Executive Summary

Cycle 5 re-reviews the cycle 4 fix (`e20c1184b`). It is the last gate in the budget, which allows 5 gates and 4 fixes. The three cycle 4 findings are fixed, and each fix is held by a test that goes red when it is reverted.

The re-review found one new high, which QA reproduced with a control. A `describe` whose callback throws over the merge base's source shows up in node's TAP as one failing suite line with no child tests. `readTap` drops suite lines, and the stream still reads as `finished`. So `tap` exits 0 and lists none of that suite's tests.

This is the usual case for a new test of an absent subject. It is the same "silent under-list" class as T322-QA-8 and T322-QA-11, reached through a new door: inside a finished stream, a suite that hid its tests.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T322-QA-11: an own-tree load failure listed nothing at exit 0 | ✅ FIXED | `own-load-failure`, exit 2. M13 (refusal off) reds `real node TAP: a file that fails to load in its own tree too → own-load-failure, …` |
| T322-QA-12: the dependency link covered one worktree | ✅ FIXED | `mutation-proving.md` now links dependencies into `$SCRATCH/base` and `$SCRATCH/head` (read). This is prose, so no test holds it |
| T322-QA-13: `check` did not say a proof is read as written | ✅ FIXED | The `ok` message and the procedure say so. M14 (note removed) reds `check's ok message says a proof is read as written, not rerun` |

---

## New Findings This Cycle

- **[high]** `shared/resources/red-first.js:413`: a failing suite line with no child tests is dropped, so a `describe` whose callback throws over the merge base hides all of its tests at exit 0 (T322-QA-14).

---

## Review Methodology

Re-review scope: files changed since gate 4 (head 8db18fda0964; 15 files) — default.

The Step 3b review used direct tools plus one read-only Explore subagent. It was dispatched at 2026-11-29T00:03:24Z and returned after 84371 ms (`duration_ms` from the completion notice).

QA's reproduction ran in its own `mktemp -d` directory. Mutations ran in a scratch worktree, `.claude/state/qa322-mut`, detached at HEAD, which was restored with `cmp` silent and then removed.

Fast gate on `e20c1184b`: 9118 tests, 0 failures, tmp-leak ratchet ok (qa-fix cycle 4).

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | CLI cases each red under a mutation (cycles 4 and 5) |
| 2 | The procedure's block lists the new tests of a repository made for the test | FAIL | T322-QA-14: a repository whose new `describe` calls an absent subject lists none of its tests |
| 3 | `qa-task` and `qa-story` each cite the procedure once and restate none of it | PASS | Unchanged |
| 4 | Every prompt that allows execution carries the process rule | PASS | Unchanged; M5 (cycle 4) |
| 5 | Not applicable | PASS | Not applicable |
| 6 | Every new test was red before its change | CONCERNS | Listing at this head: 29 new tests. M1–M3 were re-run here, and M13 and M14 in qa-fix cycle 4. The full table was not rebuilt, because this gate fails at the loop limit. Cycle 4's table (27/27 `ok`) is the last complete record |
| 7 | `npm run test:remote` passes | PASS | 9118 tests, 0 failures |
| 8 | `npm run bundle:check` passes | PASS | 129 skills, 0 problems |
| 9 | `npm run validate` passes for `qa-task` and `qa-story` | PASS | Unchanged since cycle 3 |
| 10 | `CHANGELOG.md` names both changes | PASS | Updated in cycle 4 |

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: T322-QA-14 (CR-1): a throwing `describe` hides its tests at exit 0**
- **Severity**: HIGH
- **Category**: Functional (silent under-list)
- **Observation**: Node reports a `describe` whose callback throws as `not ok 1 - s` with `type: 'suite'` and no child lines. `readTap` drops every suite line, and `streamState` reads the stream as `finished`. `tap` therefore lists the other tests and none of the suite's.
- **Reproduced by QA** (node 26): a head file with a `describe("s")` that calls `lib.newFn()`, absent on the base, before `test("a")` and `test("b")`, plus a top-level `test("c")` → rc 0, `["c"]`. Control: the same file with `newFn` present and `a` and `b` failing → rc 0, `["s > a", "s > b", "c"]`.
- **Impact**: the new tests of an absent subject, which is the most common shape of a red-first test, leave the list without a word.
- **Recommendation**: a failing suite line with no child test lines is a hidden-test signal and not a non-test. Classify the stream as `load-failure`, so the names come from the head's own tree, or refuse it. Add a real-node regression test for a throwing `describe` callback.
- **Priority**: P1

**Total Issues**: HIGH: 1, MEDIUM: 0, LOW: 0

---

## NFR Assessment

- **Security**: PASS. Boundary `internal`, unchanged.
- **Performance**: PASS. Unchanged.
- **Reliability**: FAIL. T322-QA-14.
- **Maintainability**: CONCERNS. The closed set of stream shapes covers whole streams, but not shapes inside a finished stream that hide tests. That needs a rule for "a failing node with no children", not another refusal.

---

## Code Review

**Correctness bugs (1):** [high/high] `shared/resources/red-first.js:413`: suite lines are dropped even when they are the only report of their tests → treat a failing childless suite as hidden tests. **Reproduced by QA** (see Issues). Promoted: `T322-QA-14`.

**Cleanups (0)**

Anchors: `finding-anchors.js --rev HEAD` → `ok`.

Provenance: added by this branch (the suite filter, T322-QA-9, cycle 3).

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: One reproduced high (T322-QA-14) at the last gate in the budget. No fix runs, and the loop escalates (loop limit).
**Quality Score**: 60/100

**Deployment Recommendation**: BLOCKED
**Conditions**: T322-QA-14 fixed and re-reviewed. That needs a granted re-entry.
