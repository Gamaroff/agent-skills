# QA Report: Task 326 - Task 320's accepted residual is closed (cycle 7)

**Task**: [task.326.task-320-accepted-residual.md](./task.326.task-320-accepted-residual.md)
**Gate File**: [task.326.gate.7.task-320-accepted-residual.yml](./task.326.gate.7.task-320-accepted-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 7 re-probed the whole branch. It is the last gate of the grant.

- **Holds:** every cycle-6 fix, and nothing this branch introduced is open.
- **Probe plan:** 194 cases, 0 escaped.
- **Corpus:** 0 changed answers.
- **CI:** green.
- **One medium remains, and it is pre-existing:** a document-start row that carries its node (`--- {pipeline: …}`) reads as the pipeline defaults (T326-CR-701). It goes to a follow-up task.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: READY, with the follow-up recorded

---

## Re-Review Context

| Previous finding | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T326-CR-601: an HTML block behind a list marker | high | ✅ FIXED | The T326-CR-601/602 test passes (M26); probe6 reads scan-broken on all shapes |
| T326-CR-602: the container-prefix population | medium | ✅ FIXED | `RE_CONTAINER_MARKER` strips any run; the test walks the list, blockquote and nested forms |

## New Findings This Cycle

- **[medium]** `shared/resources/ci-tree-equivalence.js:496`: T326-CR-701, a document-marker row with content reads as the pipeline defaults. It is pre-existing.

---

## Review Methodology

The tools were used directly. The single code-review subagent was an Explore reviewer that did not write the code. It was dispatched at 17:28:17Z, `duration_ms` 427921, and compared 1320 tracked YAML files between HEAD and develop.

- **Re-review scope:** unscoped. Gate 6 failed on security, so this was a safety re-probe of the whole `origin/develop...HEAD` diff.
- **CI:** `CI on b8204461a8d1: green`.
- **Step 4b:** not applicable.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | An opener inside an HTML block hides no fence | PASS | `holdsHtmlBlock` with container stripping; probe6 |
| 2 | An indented closed comment answers as column 0; a marker-line opener is refused (amended, approved) | PASS | T320-CR-603 and T326-CR-501 tests |
| 3 | An exact `ci`/`pipeline` key behind `?` with a comment, or as an alias, is refused | PASS | `RE_NOT_PLAIN_KEY`. T326-CR-701 is a document-marker shape outside this criterion's wording, and pre-existing |
| 4 | DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked | PASS | Record below |
| 5 | Every T320-CR-501 assertion holds unchanged | PASS | Test passes |
| 6 | Every new test was red before its change | PASS | Red-first below |
| 7 | Reverting any one remedy turns a named test red | PASS | M1–M26 |
| 8 | `npm test` passes under `CI=true`; bundle clean | PASS | Fast gate: 9394 pass, 0 fail |
| 9 | Corpus comparison with develop shows no changed answer | PASS | 5249 md, 1320 yml, 0 changed |
| 10 | CHANGELOG cites (task 326) | PASS | `cites (task 326)` |
| 11 | Task 320's bug 5 reads Closed | PASS | Unchanged |

**Criteria drift**: `drift`. Criterion #2 was reworded, approved by Lorien Gamaroff.

### Record: DoD 2 probe plan (criterion 4)

Re-run at `b820446` into a fresh scratch directory:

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

Run at qa-fix cycle 6, with the instrument fixed to work on a copy of the engines: 5249 md, 1320 yml, 0 changed answers. The gate-7 reviewer independently compared the 1320 YAML files and found 0 changed answers.

### Record: mutation table (criterion 7)

M1 to M25 are recorded in QA reports 2 to 6.

mutation-proven: container-marker stripping in `holdsHtmlBlock` (M26) → T326-CR-601/602 test → red · covered ·

### Record: red-first (criterion 6)

The procedure was `red-first.js` (task 322), from merge base `ecb918ec8` to head `b820446`. 10 tests are red at the merge base. 4 are green, and each has a mutation proof:

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an indented or list-item comment opener counts only when every line up to its closer stays at its indent (T326-CR-401) | green | It guards a relaxation added on this branch | M22 → covered |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block behind a list marker or a blockquote is seen, so the document is read whole (T326-CR-601, T326-CR-602) | green | develop reads every marker-line opener as text, so it never hid these fences; the test guards this branch's indent relaxation | M26 → covered |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block opened in a list item ends with the item (T326-CR-101) | green | develop models no HTML block | M17 → covered |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | the scan stays linear (T326-CR-102, T326-CR-103) | green | The quadratic scans came in on this branch | M12 → covered |

---

## Issues Found

QA reproduced T326-CR-701 on both engines:

| Case | develop | HEAD |
| --- | --- | --- |
| `--- {pipeline: {pushRecordCommits: eager}}` (parsePipelineConfig) | `batched` (default) | `batched` (default) |
| control: `pipeline:` written plainly | `eager` | `eager` |
| `--- {ci: …}` (parseConfig) | refused | refused |

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 0

---

## NFR Assessment

- **Security: CONCERNS.**
  - Evidence: measured.
  - Probes executed: 194, with 0 escaped.
  - Boundary: true. The signals are `refused` and `is refused`.
  - The one open bypass is pre-existing.
- **Performance: PASS.**
- **Reliability: PASS.**
- **Maintainability: PASS.**

---

## Code Review

Advisory, except that blocking resolves to true.

**Correctness bugs (1):**
- [medium/high] `ci-tree-equivalence.js:496` — a document-marker row with content. (promoted: T326-CR-701, pre-existing)

**Cleanups (0):** none.

---

## Loop State

Gate 7 of 7. There is no HIGH finding, so the loop exits on CONCERNS to Step 5c `/review-pr`. The post-grant HIGH counts read 1, then 0.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Deployment Recommendation**: READY. T326-CR-701 and the `withoutComments` shape go to a follow-up task.
**Next Steps**: Step 5c `/review-pr`, then `/finalise`.
