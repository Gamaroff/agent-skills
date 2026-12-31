# QA Report: Task 387 - The docs-only CI check fits its time limit and stops at it

**Task**: [Link to task document](./task.387.docs-only-ci-check-time-limit.md)
**Gate File**: [task.387.gate.5.docs-only-ci-check-time-limit.yml](./task.387.gate.5.docs-only-ci-check-time-limit.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 5 is the last of the five QA gates. It reviews the fix for the cycle 4 findings (`0411efe78`).
Those findings are fixed, every criterion is met and the check now has a timing at this head: a median
of 237 s against 285 s. An independent review found three further spellings the docs-read detector
misses, each reproduced. No tracked test loses its place in `test:docs` today.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] No breaking changes
- [x] Code on the feature branch with open PR #1105

### Review Methodology

Direct tools, one read-only diff reviewer and one read-only probe planner. The planner saw only the
detector's header text, never the implementation, the guard's samples or earlier probe records.

Diff review: code review. Step 4b: not applicable — no runnable prose changed since gate 4.

CI on 0411efe78f56: green

Re-review scope: files changed since gate 4 (head e8b2b9d9753b; `tests/docs-check-coverage.test.js`
and `tests/lib/docs-reads.js`, plus this directory's records) — default

---

## Re-Review Context

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| T387-QA4-1: criterion 5 had no timing at the head (bug 2) | FIXED | Record 1 |
| Gate 4 CR-1: a template with no step up counted | FIXED | mutation "own directory needs no step up" turns the detector test red |
| Gate 4 CR-2: `join` took any argument before `docs` | FIXED | mutation "join takes any argument before docs" turns it red |
| Gate 4 CR-3: `bash a b` listed both scripts | FIXED | `tests/docs-check-coverage.test.js:207` |
| Gate 4 CR-4: `$(dirname "$0")/../../docs` not seen | FIXED | the detector test holds the shell forms |
| Earlier probe sets (cycle 3, second DoD run, cycle 4) | still hold | 117 cases replayed: 0 wrong |

---

## New Findings This Cycle

- **[medium]** `tests/lib/docs-reads.js:77` — CR-1: the git detector misses a `:(glob)docs/…` pathspec, and an argument list with `]` before the path.
- **[medium]** `tests/lib/docs-reads.js:72` — CR-2: the `exec` detector misses a command with a quote before or around the path.
- **[medium]** `tests/lib/docs-reads.js:31` — CR-3: two inline shell own-directory forms are missed: a step up inside `cd`, and a redirect before `&& pwd`.
- **[low, cleanup]** `tests/docs-check-coverage.test.js:183` — CR-4: a negative sample is written twice.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: stop the check at its limit | PASS | Verified | Files unchanged since gate 3 |
| Phase 2: say why it did not pass | PASS | Verified | Files unchanged since gate 3 |
| Phase 3: the narrower check | CONCERNS | Verified | Detector gaps CR-1 to CR-3 |

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1-3 | Stop and reason criteria | PASS | code and tests unchanged since gate 3; CI green |
| 4 | Every test the guard classifies as a reader is in `test:docs` | PASS | `tests/docs-check-coverage.test.js:216` |
| 5 | Median of five runs at most 285 s | PASS | Record 1: 237 s |
| 6 | `npm run ci` passes | PASS | Record 3: CI green on `0411efe78` |
| 7 | `npm run bundle:check` passes | PASS | Record 3 |
| 8 | Skill validators pass | PASS | Record 3 |
| 9 | Each mutation turns a test red | PASS | Record 2 and the cycle 1 and 3 reports |
| 10, 11 | CHANGELOG and configuration reference | PASS | unchanged since gate 3 |

Criteria drift: clean. CHANGELOG: cites (task 387).

---

## Records

### Record 1 — timing

`npm run format:check && npm run test:docs && npm run eval:all` (the `checkCommand`), five times in a
row on the maintainer's laptop at `0411efe78`, 2026-12-28. `uptime` read `up 12 days, 1 user`
throughout.

| Run | Wall clock | Load before | Load after | Exit |
| --- | ---------- | ----------- | ---------- | ---- |
| 1 | 237 s | 0.40, 0.55, 1.74 | 1.39, 1.31, 1.80 | 0 |
| 2 | 236 s | 1.39, 1.31, 1.80 | 1.33, 1.50, 1.78 | 0 |
| 3 | 239 s | 1.33, 1.50, 1.78 | 1.60, 1.73, 1.81 | 0 |
| 4 | 236 s | 1.60, 1.73, 1.81 | 1.51, 1.69, 1.79 | 0 |
| 5 | 237 s | 1.51, 1.69, 1.79 | 1.30, 1.64, 1.75 | 0 |

Median of the five runs: **237 s**, against a bound of 285 s. No outliers: the runs span 3 s.

### Record 2 — mutations

At `0411efe78`, each on a copy of `tests/lib/docs-reads.js` swapped in by a preload, running
`the detectors see each spelling, and not a fixture's`. The unchanged copy stayed green.

mutation-proven: the detector as it was before `0411efe78` → `the detectors see each spelling, and not a fixture's` → covered

mutation-proven: each of the 14 detector lines removed, one at a time (lines 54, 55, 56, 63, 64, 65, 67, 68, 70, 71, 72, 74, 75, 77) → `the detectors see each spelling, and not a fixture's` (all 14) → covered

mutation-proven: bound names no longer read → `the detectors see each spelling, and not a fixture's` → covered

mutation-proven: seven single-arm mutants (join takes any argument, join allows no step up, join allows no `.`, own directory needs no step up, no quote before the slash, no `cd && pwd` form, no `${0%/*}` form) → `the detectors see each spelling, and not a fixture's` (all 7) → covered

mutation-proven: a `bash` call lists every operand → `a suite runs one script for each bash call, and every node --test file` → covered

The five mutations of the Testing Strategy are in the cycle 1 report (M1 to M5) and the cycle 3
report; their code and tests are unchanged.

### Record 3 — commands

- CI on PR #1105 at `0411efe78` (`qa-ci-read.sh`): `CI_STATE=SUCCESS`.
- LAN server, `npm run test:remote` (`ci:fast`), on the tree committed as `0411efe78`: exit 0, 10157 passed, 0 failed, 3 skipped.
- `CI=true node --test tests/docs-check-coverage.test.js shared/resources/tests/git-output-bounded.test.mjs`: 46 passed, 0 failed.
- `npm run bundle:check` at `0411efe78`: exit 0.
- `npm run validate` for `develop-next`, `develop-batch`, `develop-bug`, `develop-story`, `develop-task`, `finalise`, `qa-story`, `qa-task` at `0411efe78`: each exit 0.

---

## Breaking Changes Validation

None. The change since gate 4 is to two test files.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (3)

**Issue: the git detector misses two spellings (CR-1)**

- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.387.bug.3.git-spellings-missed.md](./task.387.bug.3.git-spellings-missed.md)

**Issue: the exec detector misses quoted commands (CR-2)**

- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.387.bug.4.quoted-exec-missed.md](./task.387.bug.4.quoted-exec-missed.md)

**Issue: two shell own-directory forms are missed (CR-3)**

- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.387.bug.5.shell-forms-missed.md](./task.387.bug.5.shell-forms-missed.md)

### LOW Severity Issues (0)

CR-4 is a cleanup, listed under Code Review only.

**Total Issues**: HIGH: 0, MEDIUM: 3, LOW: 0

---

## NFR Assessment

### Performance — PASS

Median 237 s against 285 s (Record 1).

### Reliability — CONCERNS

A test written in one of the three missed forms would be left out of the docs-only check while the
guard stays green. No tracked test is left out today: 380 tracked test files were scanned.
`shared/resources/tests/gate-head-freshness.test.mjs` already reads the documents through a
`:(glob)` pathspec, and is listed only because another spelling in it is seen.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: measured
- **Probes executed**: 48
- The planned cases: 0 reproduced, 0 overblocked, 0 escaped. The three gaps came from the code
  review and were reproduced by hand, so they are not in that count. Cases and run record:
  `task.387.qa.5.security.cases.json`, `task.387.qa.5.security.run.json`.

### Maintainability — PASS

One rule for the root names. The header names forms (`exec` commands, `git ls-files`/`grep`,
`dirname "$0"`) that the patterns see only in part; that is CR-1 to CR-3.

---

## Code Review

boundary: true — `readsDocsInSource`. Anchors: `unchecked-text` (the findings were checked without
their `line_text`); each finding was confirmed by running it. Code review blocking: on.

**Correctness bugs (3)**, each `origin: code-review, reproduced by QA`:

- [medium/high] `tests/lib/docs-reads.js:77` — CR-1. Reproduced: `["ls-files", "-z", "--", ":(glob)docs/**/*.md"]` and `["grep", "-n", "^[a-z]", "--", "docs"]` answer false. Control: `["grep", "-n", "^a", "--", "docs"]` answers true.
- [medium/high] `tests/lib/docs-reads.js:72` — CR-2. Reproduced: `execSync('git grep -n "foo" -- docs')`, `execSync("cat 'docs/a.md'")` and ``execSync(`grep -r "x" docs`)`` answer false. Control: `execSync("git grep -n foo -- docs")` answers true.
- [medium/high] `tests/lib/docs-reads.js:31` — CR-3. Reproduced: `cat "$(cd "$(dirname "$0")/.." && pwd)/docs/a.md"` and the form with `>/dev/null 2>&1` before `&& pwd` answer false. Control: `cat "$(cd "$(dirname "$0")" && pwd)/../docs/a.md"` answers true.

**Cleanups (1)**:

- `tests/docs-check-coverage.test.js:183` — CR-4: delete the duplicate negative sample.

None is pre-existing: both files are new on this branch.

Shapes in the tracked tests, with `docs` or `CHANGELOG` after them and not seen: none. Shapes
anywhere in the tracked tests: `:(…)` pathspec magic in 8 files, an `exec` command with an inner
quote in 2, the inline step up inside `cd` in no shell test. The first two can be written here, so
the reviewer's severity stands.

---

## Regression Testing

The detector's verdicts over the tracked tests are what the guard asserts, and it passed in CI and on
the LAN run. PASS.

---

## Recommendations

### Immediate Actions (Blocking)

1. Decide how to close CR-1 to CR-3. This is the last gate, so no fix runs without a grant.

### Short-term Actions (Non-Blocking)

1. The detector has been widened three times and each pass found new spellings. State a shorter list
   of the forms it sees and send the rest to the guard's `HAND` map.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: every criterion is met; three reproduced gaps in the detector stay open.
**Quality Score**: 80/100
**Deployment Recommendation**: CONDITIONAL
**Conditions**: the three findings fixed, or accepted as a residual.

---

**QA Report**: co-located at `task.387.qa.5.docs-only-ci-check-time-limit.md`
**Gate File**: co-located at `task.387.gate.5.docs-only-ci-check-time-limit.yml`
**Next Steps**: loop limit reached; the owner chooses.
