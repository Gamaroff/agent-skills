# QA Report: Task 326 - Task 320's accepted residual is closed (cycle 6)

**Task**: [task.326.task-320-accepted-residual.md](./task.326.task-320-accepted-residual.md)
**Gate File**: [task.326.gate.6.task-320-accepted-residual.yml](./task.326.gate.6.task-320-accepted-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: FAIL

---

## Executive Summary

Cycle 6 re-probed the whole branch. It is the first cycle of the user's second grant, with a budget of 7.

- **What holds.** The cycle-5 fixes hold:
  - every YAML bypass from gate 5 is refused;
  - a list-marker comment opener is text;
  - the probe plan runs 194 cases with 0 escaped;
  - the corpus is clean, and CI is green.
- **What is open.** `holdsHtmlBlock` does not look past a list marker, so an HTML block opened on a marker line can hide a fence (T326-CR-601, high, introduced on this branch).

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T326-CR-501: a `2.` line taken as a list item | high | ✅ FIXED | The T326-CR-501 test passes (M24); probe5 reads scan-broken |
| T326-CR-502: an anchor after a flow colon | high | ✅ FIXED | Refused: `not a plain key` (M25) |
| T326-CR-503: a quoted `!!merge "<<"` | high | ✅ FIXED | Refused |
| T326-CR-504: `? [ci]` and `? - ci` | medium | ✅ FIXED | Refused |

## New Findings This Cycle

- **[high]** `shared/resources/finalise-rerun-at-head.js:445` — T326-CR-601: an HTML block on a list-marker line is missed by `holdsHtmlBlock`.
- **[medium]** `shared/resources/finalise-rerun-at-head.js:358` — T326-CR-602: the population of container prefixes is unlisted.

---

## Review Methodology

The tools were used directly. The single code-review subagent was an Explore reviewer that did not write the code: dispatched 16:58:54Z, `duration_ms` 290852.

- Re-review scope: unscoped. This is the safety re-probe: gate 5 failed on security, so the whole `origin/develop...HEAD` diff was reviewed, with the SAFETY RE-PROBE directive and the narrowed contract.
- `CI on 3dc10a90281c: green`.
- Step 4b: not applicable.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | An opener inside an HTML block hides no fence | FAIL | T326-CR-601 |
| 2 | Indented closed comment answers as column 0; a marker-line opener is refused (amended, approved) | PASS | T320-CR-603 and T326-CR-501 tests |
| 3 | An exact `ci`/`pipeline` key in an unusual spelling is refused | PASS | `RE_NOT_PLAIN_KEY`; probe5 |
| 4 | DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked | PASS | Record below |
| 5 | Every T320-CR-501 assertion holds unchanged | PASS | Test passes |
| 6 | Every new test was red before its change | PASS | Red-first below |
| 7 | Reverting any one remedy turns a named test red | PASS | M1–M25 |
| 8 | `npm test` passes under `CI=true`; bundle clean | PASS | Fast gate 9393 pass, 0 fail |
| 9 | Corpus comparison with develop shows no changed answer | PASS | 5248 md and 1319 yml, 0 changed |
| 10 | CHANGELOG cites (task 326) | PASS | `cites (task 326)` |
| 11 | Task 320's bug 5 reads Closed | PASS | Unchanged |

**Criteria drift**: `drift`. Criterion #2 was reworded, approved by Lorien Gamaroff (the loop-limit escalation decision).

### Record: DoD 2 probe plan (criterion 4)

Re-run at `3dc10a9` into a fresh scratch directory:

| Measure | Result |
| --- | --- |
| Exit status | 0, `reason: ran` |
| Executed | 194 |
| Passed | 194 |
| Reproduced | 0 |
| Over-blocked | 0 |
| Declined | 0 |
| Escaped | 0 |

### Record: corpus comparison (criterion 9)

Run at qa-fix cycle 5. The first run found 1 changed answer, a multi-line flow fixture; flow continuations were then allowed. The re-run read 5248 md and 1319 yml, with 0 changed answers.

### Record: mutation table (criterion 7)

M1 to M23 are recorded in QA reports 2 to 5. Measured at qa-fix cycle 5, with each engine file restored to `be5734189`:

mutation-proven: the list-marker relaxation deleted from `opensComment` (M24) → T326-CR-501 test → red · covered ·
mutation-proven: `RE_NOT_PLAIN_KEY` in `writtenKeys` (M25) → T326-CR-303/305 test → red · covered ·

### Record: red-first (criterion 6)

The procedure was `red-first.js` (task 322): merge base `ecb918ec8`, head `3dc10a9`. 10 tests are red on the merge base. 3 are green, each with its proof:

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an indented or list-item comment opener counts only when every line up to its closer stays at its indent (T326-CR-401) | green | it guards a relaxation this branch added | M22 → covered |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block opened in a list item ends with the item (T326-CR-101) | green | develop models no HTML block | M17 → covered |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | the scan stays linear (T326-CR-102, T326-CR-103) | green | the quadratic scans came in on this branch | M12 → covered |

---

## Issues Found

Reproduced by QA (`qa6repro/probe6.mjs`):

| Case | develop | HEAD |
| --- | --- | --- |
| T326-CR-601: `- <?x` block, then an indented comment holding a fence marker | scan-broken | **none-named** |
| T326-CR-601: `- <pre>` … `</pre> x` | scan-broken | **none-named** |
| T326-CR-601: `1. <!X` … `>` | scan-broken | **none-named** |
| T326-CR-602: `> <?x` and `- > <?x` (blockquote) | scan-broken | scan-broken |
| control: no HTML | scan-broken | scan-broken |

**Total Issues**: HIGH: 1, MEDIUM: 1, LOW: 0

---

## NFR Assessment

- **Security**: FAIL.
  - evidence: measured;
  - probes executed: 194;
  - escaped: 0;
  - boundary: true, with signals `refused` and `is refused`.
- **Performance**: PASS.
- **Reliability**: PASS.
- **Maintainability**: PASS.

---

## Code Review

Advisory, except that blocking resolves to true.

**Correctness bugs (2):**
- [high/high] `finalise-rerun-at-head.js:445` — an HTML block after a list marker is missed. (promoted: T326-CR-601)
- [medium/medium] `finalise-rerun-at-head.js:358` — the container-prefix population. (promoted: T326-CR-602)

**Cleanups (2):**
- [low/high] `finalise-rerun-at-head.js:1247` — unused `__partsOf` and `__withoutComments` exports.
- [low/high] `ci-tree-equivalence.js:515` — `topLevelKey(row)` is computed twice.

---

## Loop State

Gate 6 of 7, and the convergence check starts at cycle 6. HIGH findings fell from 3 at gate 5 to 1 at gate 6, so the loop continues to qa-fix.

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 70/100
**Deployment Recommendation**: BLOCKED
**Next Steps**: qa-fix cycle 6, then gate 7 (the last).
