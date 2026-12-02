# QA Report: Task 326 - Task 320's accepted residual is closed (cycle 4)

**Task**: [task.326.task-320-accepted-residual.md](./task.326.task-320-accepted-residual.md)
**Gate File**: [task.326.gate.4.task-320-accepted-residual.yml](./task.326.gate.4.task-320-accepted-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: FAIL

---

## Executive Summary

Cycle 4 re-probed the whole branch after cycle 3 narrowed the contract (the user's decision at the convergence escalation).

- **What holds.** The narrowed HTML rule works: every cycle-3 shape fails closed, and no tracked document changes answer.
- **What is open (two HIGHs).**
  - The list-item comment rule from T320-CR-603 hides a column-0 fence that ends the item (T326-CR-401). It came in with this branch's first implementation.
  - The cycle-3 merge-key refusal runs before tag and anchor stripping (T326-CR-402).

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T326-CR-301: `===` read as a setext underline | high | ✅ FIXED | `holdsHtmlBlock` reads the document whole; `qa3repro` gives scan-broken. M17 turns the test red |
| T326-CR-302: paragraph state after indented code or a type 3–5 closer | high | ✅ FIXED | Both shapes give scan-broken. M18 covers the `<?` openers |
| T326-CR-303: a `?` key not on its row | high | ✅ FIXED | Bare `?`, `? # c`, `? >-` and `? \|` are refused. M20 turns the test red |
| T326-CR-304: list marker matches a thematic break | medium | ✅ FIXED | The list-item tracking is deleted; the shape gives scan-broken |
| T326-CR-305: top-level merge key | medium | ⚠️ PARTIAL | A plain `<<:` is refused (M21), but tagged and anchored spellings are not: T326-CR-402 |

## New Findings This Cycle

- **[high]** `shared/resources/finalise-rerun-at-head.js:424` — T326-CR-401: a list-item comment opener counts as closed across a column-0 line → bound it by the item's content column.
- **[high]** `shared/resources/ci-tree-equivalence.js:521` — T326-CR-402: merge-key refusal before the tag and anchor strip → test the stripped key.

---

## Review Methodology

The tools were used directly. The single code-review subagent was an Explore reviewer that did not write the code: dispatched 15:45:23Z, `duration_ms` 203314.

- Diff review: code review.
- Re-review scope: unscoped. This is the safety re-probe: gate 3 failed on security, so the whole `origin/develop...HEAD` diff was reviewed (6 files, 502 insertions and 20 deletions, with bundled copies and docs excluded). The SAFETY RE-PROBE directive was appended, together with the narrowed contract (over-refusal accepted; under-refusal is the bug class).
- `CI on ff2249bac3f2: green`.
- Step 4b: not applicable.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | An opener inside an HTML block hides no fence | PASS | `holdsHtmlBlock`; the T326-CR-301 to 304 test |
| 2 | A closed comment, indented 1–3 or in a list item, answers as column 0 | FAIL | T326-CR-401: the rule also fires when the comment does not stay in the item |
| 3 | An exact `ci`/`pipeline` key in an unusual spelling is refused | FAIL | T326-CR-402 |
| 4 | DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked | PASS | Record below |
| 5 | Every T320-CR-501 assertion holds unchanged | PASS | Test passes |
| 6 | Every new test was red before its change | PASS | Red-first record below |
| 7 | Reverting any one remedy turns a named test red | PASS | M1–M21 |
| 8 | `npm test` passes under `CI=true`; bundle clean | PASS | Fast gate 9391 pass, 0 fail |
| 9 | Corpus comparison with develop shows no changed answer | PASS | 5246 md and 1317 yml, 0 changed; fallback impact 0 of 26 |
| 10 | CHANGELOG cites (task 326) | PASS | `cites (task 326)` |
| 11 | Task 320's bug 5 reads Closed | PASS | Unchanged |

**Criteria drift**: `clean` (base: review-commit).

### Record: DoD 2 probe plan (criterion 4)

Re-run at `ff2249bac` into a fresh scratch directory:

| Measure | Result |
| --- | --- |
| Exit status | 0, `reason: ran` |
| Controls | 22 |
| Executed | 194 |
| Passed | 194 |
| Reproduced | 0 |
| Over-blocked | 0 |
| Declined | 0 |
| Escaped | 0 |
| Verdicts | 21 `engages`, 1 `unverifiable` (from the plan) |

### Record: corpus comparison (criterion 9)

| Input | Count | Changed answers |
| --- | --- | --- |
| Tracked `*.md` (`partsOf`) | 5246 | 0 |
| Tracked YAML | 1317 | 0 |
| Tracked `*.md` holding an HTML block whose answer the whole-document fallback can change | 26 hold one | 0 |

The fallback counter (`html-impact.js`) was calibrated on the T326-CR-301 shape, which it counts.

### Record: mutation table (criterion 7)

M1 to M16 are recorded in QA reports 2 and 3. Measured at qa-fix cycle 3:

mutation-proven: whole-document fallback in `where` (M17) → T326-CR-301 to 304 test, T320-CR-601 test → red · covered ·
mutation-proven: type 3–5 openers in `holdsHtmlBlock` (M18) → T326-CR-301 to 304 test, `<?x` case → red · covered ·
mutation-proven: type 1 needs a later closer (M19) → T326-CR-301 to 304 test, `bash <script>` control → red · covered ·
mutation-proven: refusal of a `?` key not on its row (M20) → T326-CR-303/305 test → red · covered ·
mutation-proven: refusal of a top-level merge key (M21) → T326-CR-303/305 test → red · covered ·

### Record: red-first (criterion 6)

The procedure was `red-first.js` (task 322): merge base `ecb918ec8`, head `ff2249bac`.

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an exact ci key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an alias key whose anchor is not a plain top-level key is refused, not read as the defaults (T326-CR-104) | red | asserts |  |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | a top-level ? key not written on its row, or a merge key, is refused, not read as the defaults (T326-CR-303, T326-CR-305) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an opener inside an HTML block starts no comment block, so the fence after it ends no section (T320-CR-601) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | a document that holds an HTML block is read whole, so no shape of block hides a section boundary (T326-CR-301 to 304) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block indented 1 to 3 spaces outside a list item, or a type-7 tag after a block that is no paragraph, still hides no fence (T326-CR-201, T326-CR-202) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | a closed comment holding a fence marker reads as closed at an indent of 1 to 3 and in a list item (T320-CR-603) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block opened in a list item ends with the item, so it hides no heading after it (T326-CR-101) | green | develop models no HTML block, so it never ended one early; since cycle 3 this test guards the regression class | M17 → covered |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | the scan stays linear on a run of unclosed type-1 tags or indented comment openers (T326-CR-102, T326-CR-103) | green | the quadratic scans came in on this branch; the merge base is linear | M12 → covered |
| `shared/resources/tests/push-policy.test.mjs` | config: an exact pipeline key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/push-policy.test.mjs` | config: an alias key whose anchor is not a plain top-level key is refused (T326-CR-104) | red | asserts |  |

---

## Issues Found

### HIGH Severity Issues (2)

**T326-CR-401: a list-item comment opener counts as closed across a column-0 line**

- Origin: code review CR-1 (high/high), reproduced by QA (`qa4repro/probe.mjs`).

  | Case | develop | `36fe4aea4` | HEAD |
  | --- | --- | --- | --- |
  | `- <!-- c`, column-0 fence, `-->` | scan-broken | **none-named** | **none-named** |
  | nested `  - <!-- c`, column-0 fence | scan-broken | **none-named** | **none-named** |
  | control: indented fence and closer | scan-broken | scan-broken | scan-broken |

**T326-CR-402: a tagged or anchored merge key is not refused**

- Origin: code review CR-2 (high/high), reproduced by QA.

  | Case | develop | `36fe4aea4` | HEAD |
  | --- | --- | --- | --- |
  | `!!merge <<: *d` | enabled=true | enabled=true | **enabled=true** |
  | `&m <<: *d` | enabled=true | enabled=true | **enabled=true** |
  | control: `<<: *d` | enabled=true | enabled=true | refused |

**Total Issues**: HIGH: 2, MEDIUM: 0, LOW: 0

---

## NFR Assessment

- **Security — FAIL.**
  - Evidence: measured.
  - Probes executed: 194, with 0 escaped.
  - Boundary: true. The signals are `refused` and `is refused`.
  - T326-CR-401 and 402 are open.
- **Performance — PASS.**
- **Reliability — PASS.**
- **Maintainability — PASS.** Cycle 3 deleted the HTML block tracking.

---

## Code Review

Advisory, except that blocking resolves to true (`code_review_blocking=true`).

**Correctness bugs (2):**
- [high/high] `shared/resources/finalise-rerun-at-head.js:424` — the list-item comment opener is not bounded by the item. (promoted: T326-CR-401)
- [high/high] `shared/resources/ci-tree-equivalence.js:521` — merge-key refusal before the strip. (promoted: T326-CR-402)

**Cleanups (0):** none.

---

## Loop State

- **Convergence.** The grant set `convergence_from_cycle: 4`. Gate 4 is the first post-grant reading (HIGH 2), so the check cannot trip yet.
- **Budget.** Gate 4 of 5. One qa-fix runs, and gate 5 is the last.
- **Third strike.** `finalise-rerun-at-head.js` carries a HIGH in gates 2, 3 and 4. The struck mechanism is the HTML-block and list-item context modelling in `partsOf`, which cycle 3 replaced. T326-CR-401 is in `opensComment`'s T320-CR-603 list-item rule. That is the same family (list-item context), so qa-fix 4 must narrow it, not patch it: when the opener is not provably inside its item up to `-->`, fall back to develop's reading.

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 60/100
**Deployment Recommendation**: BLOCKED
**Next Steps**: qa-fix cycle 4, then gate 5 (the last).
