# QA Report: Task 387 - The docs-only CI check fits its time limit and stops at it

**Task**: [Link to task document](./task.387.docs-only-ci-check-time-limit.md)
**Gate File**: [task.387.gate.7.docs-only-ci-check-time-limit.yml](./task.387.gate.7.docs-only-ci-check-time-limit.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-29
**Testing Completed**: 2026-12-29
**Gate Status**: PASS

---

## Executive Summary

Cycle 7 is the second extra gate the owner granted, and the last. It reviews the fix `78e6f019a`,
which changed only comments and documentation: the detector now promises the samples of the guard's
own test and nothing else. All 92 samples hold, every criterion is met, and the check's median time at
this head is 241 s against 285 s. No finding is open against what is promised.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] No breaking changes
- [x] Code on the feature branch with open PR #1105

### Review Methodology

Direct tools and one read-only diff reviewer.

Diff review: code review. Step 4b: not applicable — no runnable prose changed since gate 6.

CI on 78e6f019a79a: green

Re-review scope: files changed since gate 6 (head 6b3b69331ead; 17 files) — default

---

## Re-Review Context

The patterns are unchanged, so the shapes of gate 6 still answer false. They are closed because the
detector no longer promises them.

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| Gate 6 CR-1: git glob and quote forms (bug 6) | FIXED by narrowing | the header promises the guard's samples only; bug closed |
| Gate 6 CR-2: a two-line template command (bug 7) | FIXED by narrowing | the same; bug closed |
| Gate 6 CR-3: `fs` calls and `path.posix.join` | FIXED by narrowing | the header lists no family of calls |
| Gate 6 CR-4: a `./../` path in `require` | FIXED by narrowing | outside the samples |
| Gate 6 CR-5: a modified or split-quoted root variable | FIXED by narrowing | outside the samples |
| Gate 6 CR-6: samples do not test the wording's limits | FIXED | the wording is now the samples |

---

## New Findings This Cycle

- **[low, cleanup]** `tests/docs-check-coverage.test.js:252` — the floor test has to stay last in the
  file, or a lint pairs it with a later loop. Advisory.

No correctness bug. Searched: the five deliverable files changed since gate 6, the new wording of each
against the guard's samples.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: stop the check at its limit | PASS | Verified | Files unchanged since gate 3 |
| Phase 2: say why it did not pass | PASS | Verified | Files unchanged since gate 3 |
| Phase 3: the narrower check | PASS | Verified | Comments and documents changed since gate 6 |

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1-3 | Stop and reason criteria | PASS | code and tests unchanged since gate 3; CI green |
| 4 | Every test the guard classifies as a reader is in `test:docs` | PASS | `tests/docs-check-coverage.test.js:220` |
| 5 | Median of five runs at most 285 s | PASS | Record 1: 241 s |
| 6 | `npm run ci` passes | PASS | Record 3: CI green on `78e6f019a` |
| 7 | `npm run bundle:check` passes | PASS | Record 3 |
| 8 | Skill validators pass | PASS | Record 3 |
| 9 | Each mutation turns a test red | PASS | Record 2 |
| 10, 11 | CHANGELOG and configuration reference | PASS | `CHANGELOG.md:9`, `docs/reference/configuration.md:488` |

Criteria drift: clean. CHANGELOG: cites (task 387).

---

## Records

### Record 1 — timing

`npm run format:check && npm run test:docs && npm run eval:all` (the `checkCommand`), five times in a
row on the maintainer's laptop at `78e6f019a`, 2026-12-29, 07:25 to 07:45. `uptime` read
`up 12 days, 1 user` throughout. The head was `78e6f019a` before and after the runs. The read-only
diff reviewer (330 s) and a few read-only commands ran during the series.

| Run | Wall clock | Load before | Load after | Exit |
| --- | ---------- | ----------- | ---------- | ---- |
| 1 | 241 s | 0.72, 0.59, 1.05 | 1.47, 1.22, 1.21 | 0 |
| 2 | 238 s | 1.47, 1.22, 1.21 | 1.46, 1.47, 1.32 | 0 |
| 3 | 238 s | 1.46, 1.47, 1.32 | 1.94, 1.91, 1.53 | 0 |
| 4 | 243 s | 1.94, 1.91, 1.53 | 1.35, 1.84, 1.61 | 0 |
| 5 | 242 s | 1.35, 1.84, 1.61 | 2.11, 2.12, 1.79 | 0 |

Median of the five runs: **241 s**, against a bound of 285 s. No outliers: the runs span 5 s.

### Record 2 — mutations

The five mutations of the Testing Strategy. `git diff` from gate 3's head (`d58531aed`) names, outside
the task directory, only `CHANGELOG.md`, `docs/reference/configuration.md`, `skills-config.yaml`,
`tests/docs-check-coverage.test.js` and `tests/lib/docs-reads.js`. So M1 to M4, their code and their
tests are carried as recorded at gate 3. M5's test file did change, so M5 was run again at
`78e6f019a`. (Gate 6's report said M5's test was unchanged; it was not.)

mutation-proven: M1, single `SIGKILL` restored → the `task.387:` external `SIGINT`, external `SIGTERM`, second-signal and TMPDIR-wrapper-group tests → covered

mutation-proven: M2, `SIGKILL` step removed → `a timed-out check whose shell dies first is resolved only after SIGKILL ended the member ignoring SIGTERM` → covered

mutation-proven: M3, reason line removed → `every answer but tree-equivalent says its reason and detail on stderr, in one line` → covered

mutation-proven: M4, the poll's print removed → `the 6c poll shows why a local check did not pass, once, and its result line is unchanged` → covered

mutation-proven: M5, `tests/bundled-links.test.js` dropped from `test:docs` → `every test that reads docs/ or CHANGELOG.md is in test:docs` → covered

M5 ran 7 tests with 6 passing and 1 failing; `cmp` then showed `package.json` byte-identical to its
snapshot.

### Record 3 — commands

- CI on PR #1105 at `78e6f019a` (`qa-ci-read.sh`): `CI_STATE=SUCCESS`. Its `test` job: 10160 tests, 10158 passed, 0 failed, 2 skipped.
- LAN server, `npm run test:remote` on the fix before its commit: **no verdict**. It reached its 30-minute limit (exit 124) while another project's CI held the server at load 33. One load-sensitive test (`tests/bundle-missing-source.test.js`) failed before the cut-off and passed alone, 7 of 7.
- `CI=true node --test tests/docs-check-coverage.test.js` at `78e6f019a`: 7 passed, 0 failed.
- `npm run bundle:check` at `78e6f019a`: exit 0.
- `npm run validate` for `develop-next`, `develop-batch`, `develop-bug`, `develop-story`, `develop-task`, `finalise`, `qa-story`, `qa-task` at `78e6f019a`: each exit 0.

---

## Breaking Changes Validation

None. The change since gate 6 is to comments and documentation.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (0)

None.

### LOW Severity Issues (0)

None. The one cleanup is under Code Review.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0

---

## NFR Assessment

### Performance — PASS

Median 241 s against 285 s (Record 1).

### Reliability — PASS

Gate 6 recorded CONCERNS because shapes inside the promise were missed. No shape inside the promise is
missed now: 92 of 92. A new test that reads the documents in another shape would still be left out of
`test:docs` unless someone adds it to the guard's hand list. That limit is stated in the guard, the
detector's header, the CHANGELOG and the configuration reference, and the owner approved it. No
tracked test is left out today.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 92
- 0 reproduced, 0 overblocked, 0 escaped. The cases are the guard's own samples (68 read, 24 not
  read), so this shows the promise is held. It is not an independent search; cycle 6's planner, which
  saw only the header, was that search. Cases and run record: `task.387.qa.7.security.cases.json`,
  `task.387.qa.7.security.run.json`.

### Maintainability — PASS

The promise is now one list that a test enforces, so the description cannot drift from the patterns.

---

## Code Review

boundary: true — `readsDocsInSource`. Anchors checked with `finding-anchors.js`. Code review blocking:
on.

**Correctness bugs (0).**

**Cleanups (1)**:

- `tests/docs-check-coverage.test.js:252` — use the lint's `relationship-assertion-lint: allow`
  comment so the file no longer depends on test order.

---

## Regression Testing

Only comments changed in the two code files, so no verdict of the detector or the guard can have
changed; CI is green. PASS.

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. Widen the promise by adding a sample and its pattern together, when a real test needs a shape.
2. The output-size stop in `/finalise`'s re-run still sends `SIGKILL` at once (base behaviour,
   observation 268).

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: every criterion is met and no finding is open.
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.387.qa.7.docs-only-ci-check-time-limit.md`
**Gate File**: co-located at `task.387.gate.7.docs-only-ci-check-time-limit.yml`
**Next Steps**: PR conformance review (Step 5c).
