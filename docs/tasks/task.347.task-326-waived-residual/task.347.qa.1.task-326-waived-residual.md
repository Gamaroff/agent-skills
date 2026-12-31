# QA Report: Task 347 - Task 326's waived residual is closed

**Task**: [task.347.task-326-waived-residual.md](./task.347.task-326-waived-residual.md)
**Gate File**: [task.347.gate.1.task-326-waived-residual.yml](./task.347.gate.1.task-326-waived-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Testing Completed**: 2026-12-07
**Gate Status**: PASS

---

## Executive Summary

The change makes a `skills-config.yaml` document marker that carries content on its row (`--- {…}`, `... x`) a refusal instead of a silent read of the defaults. Phase 1 classified the `1. <!-- c` finding and filed it as bug.24. Every success criterion is verified, and the boundary was probed with 30 executed cases. One LOW finding was reproduced: the refusal also reaches the finalise path, which has no test and no documentation.

**Overall Assessment**: PASS (one open LOW)
**Deployment Recommendation**: CONDITIONAL — T347-CR-101 fixed or accepted

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3/3)
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1040)

### Testing Approach

- [x] Automated Testing (unit, corpus, probe engine)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools: 3 phases, a single module, Low risk. The diff review ran as one read-only Explore subagent on the code route (dispatched 15:25Z; `duration_ms` 97760). Step 4b: not applicable, because there is no runnable prose in the change set.

CI on fbd396318847: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Classify the `1. <!-- c` finding | PASS | Probe re-run | Cause named (`criteria-section.js:28`); wrong answer, fix not local, so filed as bug.24 |
| Phase 2: Refuse a marker row with content | PASS | 182/182 | `RE_MARKER_WITH_CONTENT` in `writtenKeys` (`ci-tree-equivalence.js:498`) |
| Phase 3: Docs and changelog | PASS | Read | `configuration.md` paragraph and CHANGELOG Breaking (narrow) entry |

**Overall Phase Completion**: 3/3

### Phase 1 probe table (re-run at `952492faa`)

A scratch copy of `finalise-rerun-at-head.test.mjs` was used and then removed. The config has `finalise.rerunAtHead: [echo a]`, and the document has a `## AC1 x` heading listing `` `echo a` `` outside the criteria section.

| `{block}` in the criteria section | Answer |
| --- | --- |
| `1. <!-- c` / two-space fence | `none-named` |
| `1. text` / two-space fence (no comment) | `none-named` |
| `1. <!-- c` / three-space fence | `none-named` |
| `1. text` (no fence) | `none-named` |
| `- <!-- c` / two-space fence | `scan-broken` |
| (empty) | `scan-broken` |
| column-0 `<!-- c` / fence | `scan-broken` |
| `` 1. `echo a` passes `` (control) | `ran` |

**Decision.** `none-named` is wrong. The engine's own fallback treats an AC heading that holds criteria as a place criteria stand, and here a listed command shown as a criterion is never run. Cause: `RE_NUMBERED` (`criteria-section.js:28`, read at `:107`) makes `entries` non-empty, so the AC-heading branch (`finalise-rerun-at-head.js:1106-1107`) is skipped. The comment and fence play no part. The fix is not local, so it is filed as [bug.24](../../bugs/bug.24.rerun-misses-ac-heading-command/bug.24.rerun-misses-ac-heading-command.md).

---

## Success Criteria Verification

| Criterion | Target | Actual | Status | Evidence |
| --- | --- | --- | --- | --- |
| F1: every ❌ row refused, both `---` and `...` | refused (UsageError) | 11/11 refused | PASS | Tests `a document marker that carries content on its row is refused…` in both suites; per-case run below |
| F2: bare `---`, bare `...`, `--- # comment` read as today | read | 12/12 controls read as configured | PASS | Same tests; probe legitimate cases |
| F3: `1. <!-- c` fixed or closed with decision and probe table | recorded | Closed → bug.24, table above | PASS | This report |
| Q1: every new test red before its change | red runs recorded | Recorded below | PASS | Red run and per-case run |
| Q2: reverting the pattern turns a named test red | red | Both new tests red | PASS | Mutation 1 |
| Q3: `npm test` under `CI=true`; bundle leaves no diff | green, no diff | 9630/0; `bundle:check` 0 | PASS | `CI=true npm run test:remote` (`ci:fast`) |
| M1: corpus shows no changed answer | 0 changed | 1370 files, 0 changed | PASS | `corpus347.cjs` before/after |
| M2: CHANGELOG cites task 347, names spelling and migration | present | `changelog-cites.sh task.347` → cites | PASS | `CHANGELOG.md` `[Unreleased]` |
| M3: configuration.md lists the row | present | Present | PASS | `docs/reference/configuration.md` refused-rows paragraph |

Criteria drift: `clean` (base: reviewed-blob).

### Red-first evidence

- **Red run** (before the regex existed): both new tests failed and the two neighbour controls (CR5-1, CR6-3) passed. The pipeline test failed with `Missing expected exception` on `--- {pipeline: {pushRecordCommits: eager}}`.
- **Per-case run against develop `db55d1657`**:
  - ci alone was already refused by `assertMapping` (the test expects that message).
  - The other 4 ci cases read `enabled: true` (the defaults).
  - All 6 pipeline cases read `batched` (the defaults).
  - All 12 controls read as configured.

  On the branch, all 11 hostile cases are refused and the 12 controls are unchanged.

### Mutation proofs

```
mutation-proven: RE_MARKER_WITH_CONTENT test disabled in writtenKeys → both new tests ("a document marker that carries content on its row is refused…" in ci-tree-equivalence.test.mjs and push-policy.test.mjs) went red → covered
mutation-proven: (?!#) lookahead dropped from the plan's regex → no test red → no-red-dead (significantLines drops `--- # c` first; the lookahead was not shipped)
```

---

## Breaking Changes Validation

### Breaking Change: a document marker with content on its row is refused

- Documented: Yes (CHANGELOG `[Unreleased]`, `configuration.md`)
- Migration path provided: Yes (put the content on its own lines under a bare `---`)
- Migration tested: Yes (bare-marker controls)
- Consumer code updated: N/A. No tracked YAML has the shape (grep: 0 files).
- Notes: the CHANGELOG and docs name the `ci` and `pipeline` paths only. The finalise path also changed (T347-CR-101).

**Overall**: PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

**T347-CR-101: the refusal reaches the finalise path, which is untested and undocumented.** `writtenKeys` has four consumers. On the branch, `parseRerunList` (`finalise-rerun-at-head.js:189`) throws "document marker with content" for `--- {finalise: {rerunAtHead: [x]}}\nother: 1`. On develop it read that input as `[]`. The new behaviour is correct, because it fails closed, but `finalise-rerun-at-head.test.mjs` has no case for it, and CHANGELOG.md:49 and configuration.md name only `ci` and `pipeline`. `statedMergeStrategy` (developNext) returns `null` before and after, so nothing changed there. Origin: code-review CR-1 (low/medium), reproduced by QA. Reproduction: the base engine (`git show db55d1657:shared/resources/…`) against the working tree, same three inputs. A bare-marker control reads `["x"]` on both.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
One anchored regex test per top-level row.

### Reliability — PASS
The change fails closed with a message naming the row and the migration. The corpus is unchanged.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 30 (escaped 0, reproduced 0)
- `boundary: true`: `writtenKeys` refuses rows. `boundary_signals`: `refused`, `is refused`.
- Command:

  ```
  node .agents/skills/qa-task/references/security-probe.mjs --sink template-render --entry 'shared/resources/ci-tree-equivalence.js#{parsePipelineConfig|parseConfig}' --cases-file task.347.qa.1.security.cases-pipeline.json --name {pipeline|config} --record task.347.qa.1.security.run.json --json
  ```

- Cases: 7 hostile (including CRLF and a BOM) and 8 legitimate (including a `---` inside a block scalar and CRLF on a bare marker).

### Maintainability — PASS
One named constant, with a comment saying why it needs no comment exception. The tests are table-driven with controls.

---

## Code Review

Diff review: code review. Reviewed: 12 files, 733 patch lines; the bundled copies match the source.

**Correctness bugs (1):**
- [low/medium] `CHANGELOG.md:49`: the refusal also changes `parseRerunList` (finalise), but only `ci` and `pipeline` are tested and documented. Add finalise-path tests and name the path. Reproduced by QA and promoted to gate `T347-CR-101` (5d).

**Cleanups (0)**

The reviewer also probed these shapes, which are refused or read the same at the head and the merge base: CRLF, a lone CR, a BOM, trailing spaces, markers inside a block scalar, nested blocks, list rows, a `---x` key, and a whole-file indent. No legitimate YAML is newly refused.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `ci-tree-equivalence.test.mjs` + `push-policy.test.mjs` | 182/182 PASS |
| Full `ci:fast` under `CI=true` (LAN server) | 9630 tests, 0 failures |
| YAML corpus (1370 tracked files, both parses) | 0 answers changed |
| `npm run bundle:check` | exit 0 |

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/push-policy.test.mjs
CI=true npm run test:remote
node .agents/skills/qa-task/references/security-probe.mjs … (above)
node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc task.347…md --json
node .agents/skills/qa-task/references/criteria-drift.js --doc task.347…md --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.347
npm run bundle:check
```

Standards-named validation: `npm run validate`, which validates `skills/*`, was not run: no `SKILL.md` changed (only generated `references/` copies). `ci:fast` covers formatting and tests.

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. T347-CR-101: add finalise-path tests and name the path in the docs.
2. bug.24 (filed): the AC-heading gap in `finalise-rerun-at-head.js`.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: every criterion is verified with executed evidence. One LOW finding is open.
**Quality Score**: 100/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T347-CR-101 fixed or accepted

---

**QA Report**: co-located at `task.347.qa.1.task-326-waived-residual.md`
**Gate File**: co-located at `task.347.gate.1.task-326-waived-residual.yml`
**Next Steps**: run `/qa-fix` for T347-CR-101, then re-review.
