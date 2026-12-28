# QA Report: Task 387 - The docs-only CI check fits its time limit and stops at it

**Task**: [Link to task document](./task.387.docs-only-ci-check-time-limit.md)
**Gate File**: [task.387.gate.3.docs-only-ci-check-time-limit.yml](./task.387.gate.3.docs-only-ci-check-time-limit.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: PASS

---

## Executive Summary

Third QA cycle, at head `d58531aed`. The three findings of cycle 2 and the `sayWhy` cleanup are
fixed. The detector was probed with 45 cases and classified each correctly. The check's median is
241 s against a 285 s budget. One review finding concerns a file this branch does not change.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| TASK387-QA2-001 (medium): detector misses four spellings | ✅ FIXED | Probe: the four answer `true`; samples in the detector test; eight mutants each red |
| TASK387-QA2-002 (low): stopper must allow more than 5 s | ✅ FIXED | `docs/reference/configuration.md:487`, and the CHANGELOG entry |
| TASK387-QA2-003 (low): fixture root counted as the repository | ✅ FIXED | Negative samples; probe cases `fixture-under-dirname` and `fixture-mixed-up` |
| Cycle 1 CR-1 (cleanup): `sayWhy` above the wrong comment | ✅ FIXED | `shared/resources/ci-tree-equivalence.js:1441` |

## New Findings This Cycle

One advisory, outside this task's scope (see Code Review): the output-size stop in
`finalise-rerun-at-head.js` still kills at once. No new finding in the five files changed since gate 2.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Code on feature branch with open PR #1105

### Review Methodology

Direct tools plus one read-only diff reviewer (429 s).

Re-review scope: files changed since gate 2 (head 80b792675fe5; 20 files) — default. Bundled copies
and the work item's own records were left out of the reviewer's patch, which held five files.

Diff review: code review. Step 4b: not applicable this cycle — no `SKILL.md` or shared prompt changed
since gate 2.

CI on d58531aed0b9: green

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: Stop the whole check | PASS | Verified | Engine unchanged since cycle 2 apart from a moved function |
| Phase 2: Say why | PASS | Verified | `sayWhy` moved above `run()`'s comment |
| Phase 3: A check that fits | PASS | Verified | Detector rewritten around one root rule |

**Overall Phase Completion**: 3/3 phases passed

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | No process left after a timeout | PASS | `ci-tree-equivalence.js:1286`; engine test |
| 2 | Same after a signal | PASS | `ci-tree-equivalence.js:1366`; engine test |
| 3 | Reason on stderr, shown by the poll | PASS | `ci-tree-equivalence.js:1441`; engine test |
| 4 | `test:docs` holds every classified reader | PASS | guard test, 6 of 6 |
| 5 | Median at most 285 s | PASS | Record 1 |
| 6 | `npm run ci` passes | PASS | Record 3 |
| 7 | `bundle:check` passes | PASS | Record 3 |
| 8 | Skills validate | PASS | Record 3 |
| 9 | Each mutation turns a test red | PASS | Record 2 |
| 10 | CHANGELOG updated | PASS | `CHANGELOG.md:9` |
| 11 | configuration.md states what the kill reaches | PASS | `docs/reference/configuration.md:487` |

`criteria-drift.js`: `clean` against the reviewed blob. `changelog-cites.sh`: `cites (task 387)`.

### Record 1 — timings of the check

`CI=true sh -c 'npm run format:check && npm run test:docs && npm run eval:all'`, five times on the
maintainer's laptop at head `d58531aed`, load read before each run. The only uncommitted files were
this cycle's probe records and the implementation report. Each run: 2420 passed, 0 failed.

| Run | Load (1, 5, 15 min) | Wall | Exit |
| --- | ------------------- | ---- | ---- |
| 1 | 2.69, 2.82, 3.09 | 239 s | 0 |
| 2 | 3.70, 3.45, 3.29 | 245 s | 0 |
| 3 | 4.25, 3.86, 3.51 | 241 s | 0 |
| 4 | 2.91, 3.97, 3.69 | 240 s | 0 |
| 5 | 3.90, 3.38, 3.47 | 242 s | 0 |

Median 241 s, budget 285 s. No outlier. The diff review, the probe and the skill validators ran on the
same machine during some of these runs, which can only have slowed them.

### Record 2 — mutations

The engine and poll mutations are in the cycle 1 report's Record 2; their code and tests are unchanged
apart from the moved function. At `d58531aed`:

mutation-proven: `jira-sync-card-summary.test.mjs` dropped from `test:docs:suite` in a detached worktree → `every test that reads docs/ or CHANGELOG.md is in test:docs` → covered

mutation-proven: eight separate clauses of the detector removed or loosened, one at a time in `tests/lib/docs-reads.js` in a detached worktree (HERE/here, the dirname expression, the climb-and-name string, `readFileSync`, `new URL`, the bound root, the template read, a named folder in the climb) → `the detectors see each spelling, and not a fixture's` (each of the eight) → covered

### Record 3 — commands

- CI on the PR head `d58531aed`: green (`test` 10m13s, `validate`, `shellcheck`, `secret-scan`,
  `link-check`, branch policy). Between them they run the steps of `npm run ci`. The suite was not run
  on the LAN server this cycle.
- `npm run test:docs` and `eval:all` under `CI=true`: 2420 passed, 0 failed (each timed run).
- `npm run bundle:check`: exit 0.
- `npm run validate` for `develop-next`, `develop-batch`, `develop-bug`, `develop-story`,
  `develop-task`, `finalise`, `qa-story`, `qa-task`: each exit 0.

---

## Breaking Changes Validation

None declared beyond timing, and `configuration.md` now states the consequence for a stopper.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0

---

## NFR Assessment

### Performance — PASS

Median 241 s against 285 s. The detector's patterns stay linear: under 3 ms at 16 000 repetitions.

### Reliability — PASS

The guard sees the spellings it missed. Its stated limit stands: a read made by a script a test runs,
or a path assembled in more than one step, needs an entry in the guard's hand list.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 45
- `readsDocsInSource` is a classifier over this repository's own test source. Cases:
  `task.387.qa.3.security.cases.json`. 0 reproduced, 0 overblocked, 0 escaped.

### Maintainability — PASS

One rule for the root replaces a list of accepted names; the module header states the limits.

---

## Code Review

**Correctness bugs (1):**

- [medium/medium] `shared/resources/finalise-rerun-at-head.js:667` — the output-size stop of a re-run
  command sends `SIGKILL` at once, so a command whose wrapper started its own process group can leave
  that group running → give it the same stop sequence as the timeout.

Advisory: medium confidence, found by reading, not reproduced, so it does not enter `top_issues[]`.
It is also the base branch's behaviour: the file is unchanged here, and `killProcessGroup`, which this
branch's engine exports to it, is identical to `develop`'s. This task's criteria cover how the
docs-only check stops, not the output bound of `/finalise`'s re-run. Recorded as observation #268 and
in the gate's future recommendations.

**Cleanups (0).**

---

## Regression Testing

The full CI run on the head is green. The engine's callers are the docs-only check and the `/finalise`
re-run; only a function moved in the engine since cycle 2.

---

## Test Artifacts

### Files Reviewed

`tests/lib/docs-reads.js`, `tests/docs-check-coverage.test.js`,
`shared/resources/ci-tree-equivalence.js`, `docs/reference/configuration.md`, `CHANGELOG.md`.

### Test Commands Executed

```bash
CI=true sh -c 'npm run format:check && npm run test:docs && npm run eval:all'
npm run bundle:check
npm run validate -- skills/<name>/
command node --test tests/docs-check-coverage.test.js
```

### Coverage Report

Not measured: this repository reports no coverage figure.

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. Give the output-size stop in `finalise-rerun-at-head.js` the graceful stop sequence.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: every criterion has evidence at this head, and no open finding belongs to this change.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.387.qa.3.docs-only-ci-check-time-limit.md`
**Gate File**: co-located at `task.387.gate.3.docs-only-ci-check-time-limit.yml`
**Next Steps**: PR review (Step 5c)
