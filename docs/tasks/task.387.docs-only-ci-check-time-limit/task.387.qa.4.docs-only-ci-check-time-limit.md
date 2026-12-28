# QA Report: Task 387 - The docs-only CI check fits its time limit and stops at it

**Task**: [Link to task document](./task.387.docs-only-ci-check-time-limit.md)
**Gate File**: [task.387.gate.4.docs-only-ci-check-time-limit.yml](./task.387.gate.4.docs-only-ci-check-time-limit.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 4 reviews the fix for the eight spellings the second Definition of Done run found (`e8b2b9d97`).
All eight are fixed. A fresh probe plan and an independent review found four further gaps in the
detector and its guard, all low, and the timing criterion has no measurement at this head.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Review Methodology

Direct tools, one read-only diff reviewer and one read-only probe planner. The planner saw the
detector's header and the task's threat line, never the guard's samples or earlier probe records.

Diff review: code review. Step 4b: not applicable — no runnable prose changed since gate 3.

CI on e8b2b9d9753b: pending

Re-review scope: files changed since gate 3 (head d58531aed0b9; `tests/docs-check-coverage.test.js`
and `tests/lib/docs-reads.js`, plus this directory's records) — default

---

## Re-Review Context

Gate 3 had no issues. The second Definition of Done run then found the detector missing eight
spellings.

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| Eight missed or wrongly seen spellings (`task.387.dod.2.docs-only-ci-check-time-limit.md`) | FIXED | its 27 cases replayed at this head: 0 wrong |
| Cycle 3 probe set | still holds | its 45 cases replayed: 0 wrong |

---

## New Findings This Cycle

- **[low]** `tests/lib/docs-reads.js:53` — CR-1: `${__dirname}/docs/a.md` counts as a repository read with no step up. Require a step up.
- **[low]** `tests/lib/docs-reads.js:43` — CR-2: `join(REPO_ROOT, "tests", "fixtures", "docs")` counts as a repository read. Require the document to follow the root.
- **[low]** `tests/docs-check-coverage.test.js:83` — CR-3: `bash a.test.sh b.test.sh` lists both, and bash runs only the first.
- **[low]** `tests/lib/docs-reads.js:53` — CR-4: `$(dirname "$0")/../../docs/…` is not seen.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: stop the check at its limit | PASS | Verified | Files unchanged since gate 3 |
| Phase 2: say why it did not pass | PASS | Verified | Files unchanged since gate 3 |
| Phase 3: the narrower check | CONCERNS | Verified | Detector gaps CR-1 to CR-4 |

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1-3 | Stop and reason criteria | PASS | code and tests unchanged since gate 3 |
| 4 | Every detected reader is in `test:docs` | PASS | `tests/docs-check-coverage.test.js:173`; LAN run below |
| 5 | Median of five runs at most 285 s | UNVERIFIED | cycle 3's figure is from `d58531aed`; code changed since. Re-measure |
| 6 | `npm run ci` passes | DEFERRED-CI | the `test` job on `e8b2b9d97` was still running |
| 7 | `npm run bundle:check` passes | PASS | Record 3 |
| 8 | Skill validators pass | PASS | Record 3 |
| 9 | Each mutation turns a test red | PASS | Record 2 and the cycle 1 report |
| 10, 11 | CHANGELOG and configuration reference | PASS | unchanged since gate 3 |

Criteria drift: clean. CHANGELOG: cites (task 387).

---

## Records

### Record 1 — timing

Not taken this cycle. The fix for the findings above changes the code again, so the five runs are
taken at the fixed head.

### Record 2 — mutations

At `e8b2b9d97`, each on a copy of `tests/lib/docs-reads.js` swapped in by a preload, running
`the detectors see each spelling, and not a fixture's`. The unchanged copy stayed green.

mutation-proven: the detector as it was before `e8b2b9d97` → `the detectors see each spelling, and not a fixture's` → covered

mutation-proven: each of the 12 detector lines removed, one at a time (lines 43, 44, 45, 52, 53, 54, 56, 57, 58, 60, 61, 63) → `the detectors see each spelling, and not a fixture's` (all 12) → covered

mutation-proven: bound names no longer read → `the detectors see each spelling, and not a fixture's` → covered

The five mutations of the Testing Strategy are in the cycle 1 report (M1 to M5) and the cycle 3
report; their code and tests are unchanged.

### Record 3 — commands

- LAN server, `format:check`, `test:docs`, `eval:all`, on the tree committed as `e8b2b9d97`: exit 0, 2420 passed, 0 failed.
- `CI=true node --test tests/docs-check-coverage.test.js shared/resources/tests/git-output-bounded.test.mjs`: 45 passed, 0 failed.
- `npm run bundle:check` at `e8b2b9d97`: exit 0.
- `npm run validate` for `develop-next`, `develop-batch`, `develop-bug`, `develop-story`, `develop-task`, `finalise`, `qa-story`, `qa-task` at `e8b2b9d97`: each exit 0.

---

## Breaking Changes Validation

None. The change is to two test files.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (1)

**Issue: criterion 5 has no measurement at this head**

- **Severity**: MEDIUM
- **Category**: Performance
- **Bug Report**: [task.387.bug.2.timing-not-measured.md](./task.387.bug.2.timing-not-measured.md)
- **Recommendation**: take five timed runs at the fixed head.

### LOW Severity Issues (4)

CR-1 to CR-4, described under New Findings and Code Review.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 4

---

## NFR Assessment

### Performance — CONCERNS

No timing at this head.

### Reliability — CONCERNS

CR-3 and CR-4 let the guard pass while a test that reads the documents does not run in the
docs-only check. No tracked test uses either form today: all 380 tracked test files were scanned.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: measured
- **Probes executed**: 45
- One case reproduced (`dirname-template-no-climb`, CR-1); none overblocked, none escaped. Cases and
  run record: `task.387.qa.4.security.cases.json`, `task.387.qa.4.security.run.json`.

### Maintainability — PASS

One rule for the root names. The comment at line 51 states a rule line 53 does not keep (CR-1).

---

## Code Review

boundary: true — `readsDocsInSource`. All four anchors checked: ok. Code review blocking: on.

**Correctness bugs (4)**, each `origin: code-review, reproduced by QA`:

- [low/high] `tests/lib/docs-reads.js:53` — CR-1. Reproduced: `` readFileSync(`${__dirname}/CHANGELOG.md`) `` answers true. Control: `__dirname + "/CHANGELOG.md"` answers false.
- [low/medium] `tests/lib/docs-reads.js:43` — CR-2. Reproduced: `join(REPO_ROOT, "tests", "fixtures", "docs")` and `resolve(ROOT, tmp, "docs")` answer true. Control: `join(REPO_ROOT, "docs", "tasks")` should and does.
- [low/medium] `tests/docs-check-coverage.test.js:83` — CR-3. Reproduced: the guard's listing pattern takes `a.test.sh` and `b.test.sh` from `bash a.test.sh b.test.sh`; bash run that way runs the first and passes the second as an argument.
- [low/low] `tests/lib/docs-reads.js:53` — CR-4. Reproduced: `cat "$(dirname "$0")/../../docs/a.md"` answers false. Control: `cat "$ROOT/docs/a.md"` answers true.

**Cleanups (0)**.

None is pre-existing: both files are new on this branch.

---

## Regression Testing

The detector's verdicts over the tracked tests are what the guard asserts, and it passed on the LAN
run. PASS.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix CR-1 to CR-4 and take the five timed runs.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: no high finding; one missing measurement, and a probe case that reproduces.
**Quality Score**: 70/100
**Deployment Recommendation**: CONDITIONAL
**Conditions**: the findings above fixed and re-reviewed.

---

**QA Report**: co-located at `task.387.qa.4.docs-only-ci-check-time-limit.md`
**Gate File**: co-located at `task.387.gate.4.docs-only-ci-check-time-limit.yml`
**Next Steps**: `/qa-fix`, then cycle 5.
