# QA Report: Task 387 - The docs-only CI check fits its time limit and stops at it (cycle 2)

**Task**: [Link to task document](./task.387.docs-only-ci-check-time-limit.md)
**Gate File**: [task.387.gate.2.docs-only-ci-check-time-limit.yml](./task.387.gate.2.docs-only-ci-check-time-limit.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: CONCERNS

---

## Executive Summary

All eleven success criteria still hold at head `80b792675`, and the check runs in a median 242 s against
a 285 s budget. The refute review found that the guard's detector, made importable after the first
finalise run, misses four ordinary spellings of a documents read. That is one medium finding, and two
low ones go with it.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status |
| --- | --- |
| Gate 1 CR-1 (low cleanup): `sayWhy` sits between `run()`'s doc comment and `run()` | NOT FIXED, advisory |
| Finalise gap (dod.1): the guard's classifier was not exported, so the security probe ran nothing | FIXED: `tests/lib/docs-reads.js`, probed with 35 cases |

---

## Testing Scope

### Review Methodology

Re-review, cycle 2: the whole branch diff, reviewed to refute by one read-only Explore reviewer, plus
direct tools. Head reviewed: `80b792675fe55373bcfea5a860a9e8abb887f687`.

- Diff review: code review. The patch left out `skills/*/references/**` (generated, held by
  `bundle:check`) and `docs/tasks/**` (this task's own records).
- CI on 80b792675fe5: green
- Reviewer: 785 s (`duration_ms` of its completion notice).
- Re-review scope: unscoped, cycle 2 refute pass. `SAFETY_REPROBE=false`.
- Step 4b: `skills/finalise/SKILL.md` 55 blocks, one changed, not executed (mutating); the engine exits
  1 on the same two records as cycle 1, about placeholder blocks this change does not touch.
  `develop-next` 26 and `develop-batch` 19, none changed.

---

## New Findings This Cycle

- **[medium]** `tests/lib/docs-reads.js:15` — the detector answers `false` for four ordinary spellings
  of a documents read → recognise them and add each as a sample.
- **[low]** `shared/resources/ci-tree-equivalence.js:1373` — a forwarded signal now waits up to 5 s
  before `SIGKILL` → document what a stopper must allow.
- **[low]** `tests/lib/docs-reads.js:34` — a fixture directory bound under `__dirname` is counted as the
  repository → require the bound path to be only `..` segments.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| 1: Stop the whole check | PASS | Verified | Unchanged since cycle 1 |
| 2: Say why | PASS | Verified | Unchanged since cycle 1 |
| 3: A check that fits | CONCERNS | Verified | Passes at this head; the detector gap above |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Nothing left running after a timeout | PASS | `ci-tree-equivalence.js:1286`; test at `ci-tree-equivalence.test.mjs:3799` |
| 2 | The same after external `SIGTERM` / `SIGINT` | PASS | `ci-tree-equivalence.js:1366`; test at `:3863` |
| 3 | Reason on stderr, shown by the poll | PASS | `ci-tree-equivalence.js:1445`; tests at `:1541` and `:2711` |
| 4 | `test:docs` holds every test the guard classifies | PASS | `package.json:28`; `tests/docs-check-coverage.test.js:125` |
| 5 | At most 285 s | PASS | median 242 s, Record 1 |
| 6 | `npm run ci` passes | PASS | CI on `80b792675` green, all six checks, Record 3 |
| 7 | `npm run bundle:check` passes | PASS | Record 3 |
| 8 | Three skills validate | PASS | Record 3 |
| 9 | Each mutation turns a test red | PASS | Record 2 |
| 10 | CHANGELOG updated | PASS | `CHANGELOG.md:9` |
| 11 | configuration.md states what the kill reaches | PASS | `docs/reference/configuration.md:487` |

Amendment check: `criteria-drift.js` answers `clean` against the reviewed blob. CHANGELOG citation:
`changelog-cites.sh task.387` answers `cites (task 387)`.

### Record 1 — timings of the new check

Command, five times on the maintainer's laptop at head `80b792675`:
`CI=true sh -c 'npm run format:check && npm run test:docs && npm run eval:all'`. Load read before each
run. The only uncommitted change in the tree was the implementation report.

| Run | Load (1, 5, 15 min) | Wall | Exit |
| --- | ------------------- | ---- | ---- |
| 1 | 1.31, 0.89, 1.02 | 242 s | 0 |
| 2 | 3.73, 2.46, 1.64 | 238 s | 0 |
| 3 | 3.43, 3.21, 2.15 | 245 s | 0 |
| 4 | 7.24, 5.20, 3.19 | 250 s | 0 |
| 5 | 6.76, 6.63, 4.31 | 238 s | 0 |

Median 242 s, budget 285 s. Run 4 (250 s) is the one outlier, at the highest load.

### Record 2 — mutations

M1-M4 are recorded in the cycle 1 report's Record 2; the engine, the poll and their tests have not
changed since. Re-run at `80b792675` in a detached worktree:

mutation-proven: `task-registry-drift.test.mjs` dropped from `test:docs:suite` → `every test that reads docs/ or CHANGELOG.md is in test:docs` → covered

mutation-proven: the bound-root clause removed from `readsDocsInSource` → `the detectors see each spelling, and not a fixture's` → covered

### Record 3 — commands

- `npm run test:remote` (LAN server, `ci:fast`): **inconclusive**. The run hit its 30-minute limit
  (status 124) with 9493 tests passed and none failed. The server's load was 16-18 from another
  project's test runs.
- CI on the PR head `80b792675`: green. `test`, `validate`, `shellcheck`, `secret-scan`, `link-check`
  and the branch policy check pass; between them they run the steps of `npm run ci`.
- `npm run bundle:check`: exit 0, "130 skill(s) checked, 0 problems".
- `npm run validate -- skills/develop-next/`, `skills/develop-batch/`, `skills/finalise/`: each exit 0.

---

## Breaking Changes Validation

None declared beyond timing. The low finding on the forwarded signal adds a consequence that
`configuration.md` does not yet state.

**Overall Breaking Changes Assessment:** CONCERNS

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: the docs-read detector misses ordinary spellings**
- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.387.bug.1.detector-misses-spellings.md](./task.387.bug.1.detector-misses-spellings.md)
- **Observation**: four source spellings answer `false`
- **Impact**: a new test written that way can be left out of the docs-only check with nothing failing
- **Recommendation**: see the bug report
- **Priority**: P2

### LOW Severity Issues (2)

The forwarded-signal grace window (CR-2) and the fixture root counted as the repository (CR-3), both in
Code Review below.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 2

---

## NFR Assessment

### Performance — PASS

Median 242 s against 285 s (Record 1).

### Reliability — CONCERNS

The guard can pass while a test that reads the documents is missing from `test:docs`. CI on `develop`
still runs everything.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 35
- `boundary: true`: `readsDocsInSource` (`tests/lib/docs-reads.js`). The probe answers
  `present-but-inert`: four legitimate reads rejected, one fixture read accepted, nothing escaped. The
  input is this repository's own test source, so these are correctness findings (above), with no
  outside attacker. Cases: `task.387.qa.2.security.cases.json`; record:
  `task.387.qa.2.security.run.json`.

### Maintainability — PASS

The detector is now a module of its own with its contract in its header.

---

## Code Review

Blocking resolves to true (`code_review_blocking=true`). All findings are the reviewer's, confidence
unchanged, anchors checked (`ok`).

**Correctness bugs (3):**

- [medium/high] `tests/lib/docs-reads.js:15` — CR-1: four spellings answer `false` → accept them and
  add samples. Reproduced by the probe (origin: code-review, reproduced by QA). Gate
  `TASK387-QA2-001`. The reviewer's search found no current test missed; a narrower grep run by QA
  found one match, under `docs/`, which the guard counts by location.
- [low/high] `shared/resources/ci-tree-equivalence.js:1373` — CR-2: a stopper that force-kills the
  engine within 5 s of its signal now strands the check's group; base killed it at once → document it.
  Reproduced by the reviewer on head and base with `timeout -k 1 1`, not by QA. Gate `TASK387-QA2-002`.
- [low/high] `tests/lib/docs-reads.js:34` — CR-3: `const root = path.join(__dirname, "fixtures")`
  counts as the repository → require `..` segments only. Reproduced by the probe. Gate
  `TASK387-QA2-003`.

**Cleanups (1):**

- `shared/resources/ci-tree-equivalence.js:1445` — CR-4: `sayWhy` sits between `run()`'s doc comment and
  `run()` (cycle 1's CR-1, unchanged) → move it above.

---

## Regression Testing

- CI on the PR head: PASS.
- LAN server run: inconclusive (Record 3).

---

## Test Artifacts

### Files Reviewed

The 14 non-generated, non-record files of the branch diff, including `tests/lib/docs-reads.js` and
`tests/docs-check-coverage.test.js`.

### Test Commands Executed

See Records 1-3.

### Coverage Report

No coverage tool is configured in this repository.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix `TASK387-QA2-001`.

### Short-term Actions (Non-Blocking)

1. Document the 5 s window for a stopper (`TASK387-QA2-002`); narrow the bound root
   (`TASK387-QA2-003`); move `sayWhy` (CR-4).

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: every criterion has evidence at this head; one medium defect in the guard is open.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: `TASK387-QA2-001` fixed and re-reviewed.

---

**Next Steps**: qa-fix, then QA cycle 3.
