# QA Report: Task 342 - roadmap-tick refuses a .git log path and a mis-cased none

**Task**: [task.342.roadmap-tick-change-log-value-guards.md](./task.342.roadmap-tick-change-log-value-guards.md)
**Gate File**: [task.342.gate.1.roadmap-tick-change-log-value-guards.yml](./task.342.gate.1.roadmap-tick-change-log-value-guards.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: PASS

---

## Executive Summary

First review of the two `--change-log` refusals in `roadmap-tick.js`. Both refusals were run through
the probe engine against the real CLI, the five § 8 mutations were re-run against the committed tests,
and the diff was reviewed by an independent subagent. Nothing is open. One advisory cleanup: a test
comment gives the wrong reason.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete (status `ready-for-review`)
- [x] All implementation phases completed (10/10 checkboxes)
- [x] Tests passing
- [x] Breaking changes documented (§ 5, CHANGELOG `### Changed`)
- [x] Code on feature branch with open PR (#989, OPEN)

### Testing Approach

- [ ] Manual Testing
- [x] Automated Testing (unit)
- [ ] Performance Testing
- [x] Regression Testing
- [x] Security Review (probe engine, measured)
- [x] Code Review

### Review Methodology

Direct tools. This is a small task: 3 phases, one module, low risk. The traceability matrix came from
the pipeline's mapper (`.summaries/qa-traceability-matrix.md`).

Diff review: code review (`shared/resources/roadmap-tick.js` is not documentation), one read-only
Explore subagent. Dispatched 2026-12-01T09:28:11Z. Returned in 46619 ms (`duration_ms` from the completion notice).

Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` and no
`shared/resources/*.md` in the diff).

CI on 0464096ed9bb: pending

---

## Implementation Verification

| Phase                               | Status | Test Result | Notes                                                    |
| ----------------------------------- | ------ | ----------- | -------------------------------------------------------- |
| Phase 1: mis-cased keyword refused  | PASS   | Verified    | `roadmap-tick.js` right after the empty-value check; header `usage` line |
| Phase 2: `.git` segment refused     | PASS   | Verified    | After containment, on `realRoot`/`realLog`, lower-cased |
| Phase 3: docs and bundle            | PASS   | Verified    | `configuration.md` row, CHANGELOG `### Changed`, both bundled copies |

**Overall Phase Completion**: 3/3 phases passed

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| F1 mis-cased `none` → `usage`, nothing written, incl. a file named `NONE` | Test A (`assertRefused`: reason, exit 2, message, roadmap and target unchanged, run and `--check`); probe cases `t342-none-*` rejected | PASS |
| F2 `.git` segment (direct, nested, `.GIT`, symlink) → `usage`, nothing written | Tests C, D, E; probe cases `t342-git-*` rejected (symlink held by Test E only) | PASS |
| F3 controls unchanged | Tests B, F; probe legitimate cases accepted (exit 0); existing task.341 path-mode tests green (65/65) | PASS |
| P1 no bound claimed | `roadmap-tick.js`: one string compare, one `path.relative` | PASS (read) |
| Q1 each mutation reddens only its test | Mutation table below, re-run this cycle | PASS |
| Q2 `bundle:check` clean; `validate` on both skills exits 0; bare `validate` exits 1 | `npm run bundle:check`: 129 skills, 0 problems; `npm run validate -- skills/develop-next` rc 0; `-- skills/develop-batch` rc 0; bare `npm run validate` exits 1 with `Usage: python quick_validate.py <skill_directory>` (review report § 2) | PASS |
| Q3 PR CI green; pre-push `test:remote` recorded | `CI=true npm run test:remote` (`ci:fast`): 9383 tests, 9380 pass, 0 fail, 3 skipped (run 2; run 1 failed `format:check`, fixed). PR CI: pending at this read | Pending (PR half graded at finalise) |
| M1 `configuration.md` states both refusals | `docs/reference/configuration.md` `developNext.roadmapChangeLog` row | PASS |
| M2 CHANGELOG entry citing `(task 342)` | `changelog-cites.sh task.342` → `cites (task 342)`, rc 0 | PASS |

`criteria-drift.js`: `clean` against the reviewed blob (`49c4be0c…`).
`probe-boundary-signals.mjs`: no signal phrases in the criteria. The boundary is recorded `true` on the code's own shape (a refusal predicate).

---

## Breaking Changes Validation

### Breaking Change: a `.git` path and a mis-cased `none` now exit 2
Documented: Yes (§ 5, CHANGELOG `### Changed`, configuration row)
Migration Path Provided: Yes (point the key at a tracked file, or write lower-case `none`)
Migration Tested: Yes (probe: `none` and ordinary paths accepted)
Consumer Code Updated: N/A (call sites compare `none` literally; no change needed, per task § 3)

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1, advisory)

- `shared/resources/tests/roadmap-tick.test.mjs:1441`: the Test D comment says `mkdirSync` would
  throw EEXIST on a case-insensitive filesystem. It does not, because `recursive: true` never throws
  on an existing directory. That was verified by running it. Carried to `recommendations.future` as T342-CR-1.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1 (advisory)

---

## NFR Assessment

### Performance — PASS
Two in-memory checks per call. No I/O added.

### Reliability — PASS
Both refusals come before the log file is read and before any write. Every refusal test asserts no write.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 11 (`totals.executed` of `task.342.qa.1.security.run.json`)
- **Escaped**: 0
- Boundary: true. The probe ran in `cli:` form against `shared/resources/roadmap-tick.js`, with
  `--argv` holding `--change-log {input}`, `--cases-file .summaries/qa-1-probe-cases.json` (6
  hostile, 5 legitimate, each with a git-rooted fixture), and `--fixture-copy` of
  `skills/develop-next/scripts/select-next.mjs` and `skills/develop-next/references/doc-id.js`
  (the selector the engine imports). Verdict: `engages`.
- **Calibration**: the same cases against the `origin/develop` engine read `absent`. All 6 hostile
  cases were accepted there (`NONE`/`None` exit 1, the others exit 0), matching the task's § 3 probe.
  So the probe can fail.
- Limit: a symlink into `.git` cannot be written as a fixture file. Test E holds it, and it is
  mutation-proven (`abs` in place of `realish` reddens Test E only).

### Maintainability — PASS
`realish` results bound once for both checks. The header `usage` line is current. The bundled copies match.

---

## Code Review

**Correctness bugs (0):** none.

**Cleanups (1):**
- `shared/resources/tests/roadmap-tick.test.mjs:1441`: the Test D comment's EEXIST reason is wrong
  (`recursive: true` does not throw on an existing directory). → Correct the comment, or skip the
  test when `.GIT` resolves to `.git`. Advisory. Anchor check: `ok`.

boundary: true — `--change-log` value predicate in `roadmap-tick.js` CLI entry; `probes_executed: 11`, `escaped: 0`.

Mutation proofs, applied with the edit tool, run against the committed tests, and reverted
(`cmp` against the snapshot is identical; `git diff` on the file is empty; baseline 65/65 after):

mutation-proven: keyword refusal never matches → Test A only → covered
mutation-proven: segment check never matches → Tests C, D, E → covered
mutation-proven: segments compared without lower-casing → Test D only → covered
mutation-proven: `.git` matched as a prefix → Test F only → covered
mutation-proven: check on unresolved `abs` → Test E only → covered

5 of 5 § 8 mutations proven.

Platform variance: `TMPDIR=<a directory inside this git checkout> node --test shared/resources/tests/roadmap-tick.test.mjs`
gave 64 pass, 1 fail. The failure is the pre-existing "no selector reachable" test (T341-QA-10, unchanged from
`develop`), so it is attributed `pre-existing`. All six task.342 tests pass under that TMPDIR.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `roadmap-tick.test.mjs` (65 tests, incl. task.341 path mode) | PASS |
| Full `ci:fast` under `CI=true` (LAN server) | PASS (9380/0/3) |

---

## Test Artifacts

### Files Reviewed
- `shared/resources/roadmap-tick.js`
- `shared/resources/tests/roadmap-tick.test.mjs`
- `skills/develop-next/references/roadmap-tick.js`, `skills/develop-batch/references/roadmap-tick.js`
- `docs/reference/configuration.md`, `CHANGELOG.md`

### Test Commands Executed
```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs
command node --test --test-name-pattern='task.342' shared/resources/tests/roadmap-tick.test.mjs   # per mutation
command node .agents/skills/qa-task/references/security-probe.mjs --sink path --entry 'cli:shared/resources/roadmap-tick.js' --name change-log-value --argv '[... "--change-log","{input}","--json"]' --cases-file docs/tasks/task.342.roadmap-tick-change-log-value-guards/.summaries/qa-1-probe-cases.json --fixture-copy skills/develop-next/scripts/select-next.mjs --fixture-copy skills/develop-next/references/doc-id.js --record docs/tasks/task.342.roadmap-tick-change-log-value-guards/task.342.qa.1.security.run.json --json
npm run bundle:check
npm run validate -- skills/develop-next
npm run validate -- skills/develop-batch
CI=true npm run test:remote
bash .agents/skills/qa-task/references/changelog-cites.sh task.342
```

### Coverage Report
Not measured (the repository has no coverage tooling for `shared/resources`). Coverage is held by the mutation proofs above.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. T342-CR-1: correct the Test D comment.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: No open findings. Both guards are measured by execution, the probe was calibrated
against the base, and each mutation reddens only its named test.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED
**Conditions**: None

---

**QA Report**: co-located at `task.342.qa.1.roadmap-tick-change-log-value-guards.md`
**Gate File**: co-located at `task.342.gate.1.roadmap-tick-change-log-value-guards.yml`
**Next Steps**: PR conformance review (Step 5c), then finalise.
