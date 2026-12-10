# QA Report: Task 360 - finalise bug-path follow-ups from task 359

**Task**: [task.360.finalise-bug-path-follow-ups.md](./task.360.finalise-bug-path-follow-ups.md)
**Gate File**: [task.360.gate.1.finalise-bug-path-follow-ups.yml](./task.360.gate.1.finalise-bug-path-follow-ups.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-10
**Testing Completed**: 2026-12-10
**Gate Status**: PASS

---

## Executive Summary

`/finalise <bug-report>` without `--bug` now stops in its first block, with nothing written. Both Step 7.4 registry calls refuse a missing path and stop on a crashed engine. Every criterion was checked by execution or by reading the line that holds it. Two low cleanups in one test file are open.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Review Methodology

- **Approach:** direct tools, plus one Explore reviewer over the whole branch diff (dispatched 2026-12-10T20:54:55Z; 61 s, `duration_ms` 60802).
- **Diff review:** code review.
- **CI:** `CI_SUMMARY=CI on 425a86e6d847: pending`.
- **Traceability:** internal mapping; the task has no Success Criteria table.
- **Step 4b:** the engine classified the four changed bash blocks as three `mutating` and one `placeholder`, so it executed none (`changed-blocks-not-executed`). The committed tests execute the Document-kind block and both 7.4 blocks in bash and zsh, and the probe below executes the Document-kind block. The fourth changed block is 6a, where only a comment changed. `develop-bug-step-7-close-bug.md` has no changed block.
- **Platform variance:** not applicable. The tests pass no environment-derived path to a validating consumer.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1 | PASS | Verified | Tests first; kind cases, stale-prose scan, executed 7.4 cases |
| Phase 2 | PASS | Verified | Kind-block HALT, 7.4 guards and tables, prose |
| Phase 3 | PASS | Verified | Bundle, validation, CHANGELOG, fast gate |

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| A bug path without `--bug` exits 1 with a HALT naming the re-run, bash and zsh | PASS | `the kind block, executed: …`; probe cases `kind.general-bug`, `kind.task-bug`, `kind.story-bug` |
| A `--bug` run and a story/task path resolve as before | PASS | the same executed test; probe cases `kind.task`, `kind.story`, `kind.near-miss-bug-dir` |
| Each 7.4 call HALTs on an unsubstituted path without running the engine | PASS | `7.4 task tick: an unsubstituted or empty …`, `7.4 bug registry stage: an unsubstituted or empty …` |
| Each 7.4 block exits 1 with a HALT on a non-zero engine exit | PASS | `7.4 task tick: an engine that exits non-zero …`, `7.4 bug registry stage: an engine that exits non-zero …` |
| Each 7.4 table has a non-zero-exit HALT row | PASS | `Step 7.4: each table says a non-zero exit HALTs, …` |
| Performance: none | PASS | no runtime path changed |
| `bundle:check` clean; mutation proofs recorded here, each naming its red test | PASS | `129 skill(s) checked, 0 problems`; table below |
| `npm run ci:fast` green | PASS | LAN server run of this tree: 9757 tests, 9754 pass, 0 fail, 3 skipped |
| CHANGELOG `[Unreleased]` cites (task 360) | PASS | `changelog-cites.sh task.360` prints `cites (task 360)`, exit 0 |
| The stale-prose scan finds none of its five phrases and flags all five in its non-vacuity case | PASS | `no finalise or develop-bug Step 7 prose describes hint-and-continue`; mutation M7 |

`criteria-drift.js`: `clean` against the reviewed document.

### Mutation proofs

Re-run by QA in this cycle, after the reviewer returned. Each behaviour was removed from `skills/finalise/SKILL.md` with the file-edit tool in one of two rounds, then put back. `cmp` against a snapshot printed nothing after each round, and the baseline was 156/156 again.

Command: `command node --test --test-reporter=tap evals/shared/tests/finalise-bug-mode.test.mjs shared/resources/tests/finalise-6a-registry-staging.test.mjs`

Round A (M1, M2, M5) gave 6 red and round B (M3, M4, M6/M7) gave 6 red. Every red test is named here, and no other test went red.

- M1. mutation-proven: the kind-block `exit 1` → `[bash]` and `[zsh] the kind block, executed: every non-bug input resolves to a DEFINED kind, and a bug path without --bug HALTs` → covered
- M2. mutation-proven: the task-tick placeholder guard → `[bash]` and `[zsh] 7.4 task tick: an unsubstituted or empty {document-path} HALTs before the engine runs` → covered
- M3. mutation-proven: the bug-registry placeholder guard → `[bash]` and `[zsh] 7.4 bug registry stage: an unsubstituted or empty {document-path} HALTs before the engine runs` → covered
- M4. mutation-proven: the task-tick non-zero-exit HALT → `[bash]` and `[zsh] 7.4 task tick: an engine that exits non-zero HALTs the block, with its stderr kept` → covered
- M5. mutation-proven: the bug-registry non-zero-exit HALT → `[bash]` and `[zsh] 7.4 bug registry stage: an engine that exits non-zero HALTs the block, with its stderr kept` → covered
- M6. mutation-proven: the `not-a-lifecycle-status` row text → `Step 7.4: each table says a non-zero exit HALTs, and the not-a-lifecycle-status row addresses the status owner` → covered
- M7. mutation-proven: a stale phrase put back (the same edit as M6, "the Document-kind block warns about") → `no finalise or develop-bug Step 7 prose describes hint-and-continue` → covered

---

## Breaking Changes Validation

### Breaking Change: `/finalise <bug-report>` without `--bug` HALTs

- Documented: Yes (task document, CHANGELOG, PR body)
- Migration path: Yes. The HALT message prints the command to run.
- Consumer code: `develop-bug` Step 7 already passes `--bug`, so no pipeline caller changes.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### LOW Severity Issues (2)

- **T360-QA-1** `shared/resources/tests/finalise-6a-registry-staging.test.mjs:116`: the new helper `tick74Block` is never called.
- **T360-QA-2** `shared/resources/tests/finalise-6a-registry-staging.test.mjs:728`: the comment and the test title below it describe a run this change now refuses.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

---

## NFR Assessment

### Performance — PASS

No runtime path changed.

### Reliability — PASS

A refused run stops before any agent or write. A malformed call or a crashed registry engine is routed instead of passing silently.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 14
- **Escaped**: 0
- **Boundary**: true. The Document-kind block refuses a run by its input.

### Maintainability — PASS

The two 7.4 blocks share one guard shape. Two low cleanups are open.

---

## Code Review

**Correctness bugs (0):** none. The reviewer also ran both test files (156/156) and probed the kind block in bash and zsh.

**Cleanups (2):**

- `shared/resources/tests/finalise-6a-registry-staging.test.mjs:116` — dead helper → delete it (CR-1, entered as T360-QA-1).
- `shared/resources/tests/finalise-6a-registry-staging.test.mjs:728` — stale comment and title → reword them (CR-2, entered as T360-QA-2).

QA confirmed both by reading and entered them as its own low findings, because they are leftovers of this change. A low finding does not change the verdict.

**Boundary probe.** `boundary: true`, `probes_executed: 14`, `escaped: 0`, verdict `engages`. Record: `task.360.qa.1.security.run.json`; cases: `task.360.qa.1.security.cases.json`. The two 7.4 guards sit inside a numbered list, and the `fence:` form reads only the first bash block under a heading, so the engine cannot reach them. The committed tests above execute them.

---

## Regression Testing

| Area | Result |
| --- | --- |
| 6a registry staging and the commit subject | PASS |
| `/finalise --bug` path | PASS |
| Story and task kinds, with near-miss names | PASS |

---

## Recommendations

### Short-term Actions (Non-Blocking)

1. Fix the two low cleanups.
2. File the Step 7.3 `status-history.js` block as its own item: it reads `$DOC_FILE` without binding it. It predates this branch and is out of scope here.

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED
**Next Steps**: fix the two low cleanups, then re-review
