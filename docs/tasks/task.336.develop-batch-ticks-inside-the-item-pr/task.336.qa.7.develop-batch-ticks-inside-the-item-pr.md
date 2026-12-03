# QA Report: Task 336 - develop-batch ticks inside the item PR

**Task**: [task.336.develop-batch-ticks-inside-the-item-pr.md](./task.336.develop-batch-ticks-inside-the-item-pr.md)
**Gate File**: [task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml](./task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: PASS

---

## Executive Summary

Cycle 7 re-enters QA after `/finalise` run 1 (`task.336.dod.1`) found two gaps. One of them, criterion 7, needed code: no test held the CR-4 fix. This cycle adds one block test. Reverting CR-4 turns exactly that test red. Criterion 6's evidence (the remote suite on `8801b1716`) is recorded in the implementation report and needs no code.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous item | Source | Status |
| --- | --- | --- |
| Criterion 7: CR-4 has no mutation proof | `task.336.dod.1` | ✅ FIXED — new test, mutation-proved (below) |
| Criterion 6: no recorded green remote run | `task.336.dod.1` | ✅ FIXED (docs) — implementation report, "After the halt" |
| Gate 6 `top_issues` | gate 6 | none were open |

## New Findings This Cycle

- **[low]** `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs:366` — the test scans the six named blocks only. A main-tree derivation added elsewhere in SKILL.md would go unchecked. → scan `allBlocks()` and require the four named blocks exactly. Advisory, routed to `recommendations.future`.

---

## Testing Scope

### Review Methodology

Direct tools (re-review, one file). Adaptive strategy: re-review, focused scope.

Re-review scope: files changed since gate 6 (head 8801b1716ed4; 1 code file, plus the task's own documents) — default

Diff review: code review. One read-only Explore reviewer, dispatched 04:34:36Z, returned in 54 s (`duration_ms` 54022).

Step 4b: not applicable — no runnable prose changed since gate 6 (the SKILL.md blocks are unchanged; the new test runs them).

CI on 34fce3b7ef42: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1–3 | PASS | Verified | Unchanged since gate 6; this cycle adds a test |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| #6 test:remote (plain, `CI=true`), bundle:check, quick_validate | PASS (record) | Remote suite on `8801b1716`: 9459 tests, 0 fail, both modes (implementation report). `bundle:check` clean on `34fce3b7e`. `quick_validate skills/develop-batch` passes. The re-run on the final head is a merge-gate condition. |
| #7 each fix mutation-proved | PASS | CR-4 now covered (below); every other fix has a proof from cycles 1–5 |
| All others | PASS | Unchanged since gate 6 |

CHANGELOG: `cites (task 336)`.

---

## Breaking Changes Validation

None. This cycle adds a test.

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1 (advisory CR-1)

---

## NFR Assessment

### Performance — PASS
50 tests over two files pass locally.

### Reliability — PASS
The CR-4 guard has a committed test that fails when the guard is reverted.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10 (cycle 1 record; the probed engine is unchanged)
- The new test executes the Step 3 main-tree guard outside a repository.

### Maintainability — PASS
One low cleanup (CR-1).

---

## Code Review

**Correctness bugs (1):**

- [low/medium] `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs:366` — the scan covers the six named blocks, not every block. The other `--git-common-dir` use at `skills/develop-batch/SKILL.md:257` writes `info/exclude` and does not derive the main tree, so it is not a gap today. → scan `allBlocks()` with named exceptions. Advisory: not high-confidence, not reproduced.

**Cleanups (0).**

The reviewer confirmed the test cannot pass vacuously: the premise probe runs under the fixture's own environment, the exit code and the anchored HALT line must both match, and the floor equals today's four guarded derivations.

mutation-proven: CR-4 reverted at all four SKILL.md sites (the old `cd "$(git rev-parse --git-common-dir)/.."` form) → "each block that derives the main tree HALTs outside a repository, never reading it as / (CR-4)" went red, alone (22 pass, 1 fail; route block printed `HALT: tick-in-pr.js route failed`) → covered. Restored from a `cp` snapshot; `git diff` clean; 23/23 green. The run was on the test's committed content before a Prettier-only reformat.

---

## Regression Testing

`tick-in-pr-batch-blocks.test.mjs` and `tick-in-pr.test.mjs`: 50/50 pass. The full remote suite runs on the final head before the merge.

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/tick-in-pr-batch-blocks.test.mjs shared/resources/tests/tick-in-pr.test.mjs
python skills/create-skill/scripts/quick_validate.py skills/develop-batch
./node_modules/.bin/prettier --check shared/resources/tests/tick-in-pr-batch-blocks.test.mjs
npm run bundle:check
```

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. CR-1: widen the CR-4 test's scan to every block.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: The one code gap from finalise run 1 is closed by a mutation-proved test. No open findings.
**Quality Score**: 95/100

**Deployment Recommendation**: APPROVED

---

**Next Steps**: Step 5c `/review-pr`, then `/finalise` run 2.
