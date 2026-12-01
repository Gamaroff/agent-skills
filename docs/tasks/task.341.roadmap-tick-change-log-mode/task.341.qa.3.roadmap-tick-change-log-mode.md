# QA Report: Task 341 - The roadmap tick works without a Change Log in the roadmap (cycle 3)

**Task**: [Link to task document](./task.341.roadmap-tick-change-log-mode.md)
**Gate File**: [task.341.gate.3.roadmap-tick-change-log-mode.yml](./task.341.gate.3.roadmap-tick-change-log-mode.yml)
**Previous**: [task.341.qa.2.roadmap-tick-change-log-mode.md](./task.341.qa.2.roadmap-tick-change-log-mode.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Gate Status**: CONCERNS

---

## Executive Summary

QA cycle 3 over PR #986 at head `e991f8b91986`. This was a refute pass over the full branch diff, starting from the cycle-2 fixes. The four cycle-2 findings are closed. One new medium finding is in the test harness, not the engine: the cycle-2 fix rooted only the containment test, so under a TMPDIR inside a git repository nine path-mode tests resolve `--change-log` against the outer repository and fail (T341-QA-9). Q1 stays 5/5.

---

## Review Methodology

- Step 3b: one read-only Explore reviewer over the full branch diff (4770 lines), with the cycle-2 diff traced first. It was asked to trace the `partial-write` recovery at Step 4, at the Step 3 in-PR block and under `tickVia: pr`, and the self-named path. It raised nothing there.
- QA reproduced the one finding: `git init D; mkdir D/tmp; TMPDIR=D/tmp node --test shared/resources/tests/roadmap-tick.test.mjs` → 49 pass, 9 fail. With the default TMPDIR: 58/58.
- Q1: no engine line in the § 8 mutation sites changed in cycle 2 apart from `findChangeLog`'s signature. The cycle-2 run (re-run at `3983a7b0d`) is carried: 5/5, recorded in [qa.2](./task.341.qa.2.roadmap-tick-change-log-mode.md#q1-record--mutations-this-cycle).
- Fast gate at `e991f8b91`: 9376 tests, 9373 pass, 0 fail.

---

## Cycle-2 Findings

| ID | Status |
| --- | --- |
| T341-QA-5 | Closed: both arms mutation-proven. |
| T341-QA-6 | Closed for its own test; the same cause remains in every other path-mode test (T341-QA-9). |
| T341-QA-7 | Closed: the reviewer traced the recovery at each call site and raised nothing. |
| T341-QA-8 | Closed. |

---

## Issues Found

### MEDIUM Severity Issues (1)

**T341-QA-9: path-mode tests are not rooted in their sandbox.** `sandbox()` makes no `.git`, so `repoRoot` walks up past the sandbox. Under a TMPDIR inside a git repository, the root is that repository: `--change-log docs/development/roadmap-history.md` resolves outside the sandbox, and 9 path-mode tests fail, including the crash-state and T341-QA-7 recovery tests. Remedy: create `.git` in `sandbox()`.

---

## Final Assessment

**Gate**: CONCERNS (90/100). One medium finding, in the test harness, with a one-line remedy.
