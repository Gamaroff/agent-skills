# QA Report: Task 326 - Task 320's accepted residual is closed (cycle 5)

**Task**: [task.326.task-320-accepted-residual.md](./task.326.task-320-accepted-residual.md)
**Gate File**: [task.326.gate.5.task-320-accepted-residual.yml](./task.326.gate.5.task-320-accepted-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: FAIL

---

## Executive Summary

Cycle 5 re-probed the whole branch. It is the last gate of the budget.

- **What holds.** The cycle-4 fixes hold. The probe plan runs 194 cases with 0 reproduced and 0 escaped. The corpus is clean, and CI is green.
- **What is open.**
  - The list-marker form of the T320-CR-603 rule takes a `2.` line that cannot start a list item as one, so it hides a fence that develop read (T326-CR-501, high, introduced on this branch).
  - Three more top-level YAML spellings read as the defaults (T326-CR-502 to 504). All are pre-existing and in the T320-CR-602 class.
- **Loop.** The limit is reached, and the pipeline escalates.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T326-CR-401: a list-item comment opener counts across a column-0 line | high | ✅ FIXED | The T326-CR-401 test passes; it fails with the engine reverted (M22) |
| T326-CR-402: a tagged or anchored merge key | high | ✅ FIXED on the named spellings | `!!merge <<`, `&m <<`, a verbatim tag and `? <<` are refused (M23). A quoted `"<<"` is still open: T326-CR-503 |

## New Findings This Cycle

- **[high]** `shared/resources/finalise-rerun-at-head.js:441` — T326-CR-501: an ordered marker that cannot interrupt a paragraph is taken as a list item.
- **[high]** `shared/resources/ci-tree-equivalence.js:546` — T326-CR-502: an anchor after a flow colon is missed.
- **[high]** `shared/resources/ci-tree-equivalence.js:525` — T326-CR-503: a quoted `"<<"` merge key.
- **[medium]** `shared/resources/ci-tree-equivalence.js:517` — T326-CR-504: the complex keys `? [ci]` and `? - ci`.

---

## Review Methodology

The tools were used directly. The single code-review subagent was an Explore reviewer that did not write the code: dispatched 16:18:14Z, `duration_ms` 266524.

- Diff review: code review.
- Re-review scope: unscoped. This is the safety re-probe: gate 4 failed on security, so the whole `origin/develop...HEAD` diff was reviewed. The SAFETY RE-PROBE directive was appended, together with the narrowed contract, and the reviewer was told to report only under-refusals this branch introduces, or defects in the change set's own code.
- `CI on be5734189e32: green`.
- Step 4b: not applicable.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | An opener inside an HTML block hides no fence | PASS | `holdsHtmlBlock` |
| 2 | A closed comment, indented 1–3 or in a list item, answers as column 0 | FAIL | T326-CR-501 |
| 3 | An exact `ci`/`pipeline` key in an unusual spelling is refused | FAIL | T326-CR-502 to 504 |
| 4 | DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked | PASS | Record below |
| 5 | Every T320-CR-501 assertion holds unchanged | PASS | Test passes |
| 6 | Every new test was red before its change | PASS | Red-first below |
| 7 | Reverting any one remedy turns a named test red | PASS | M1–M23 |
| 8 | `npm test` passes under `CI=true`; bundle clean | PASS | Fast gate 9392 pass, 0 fail |
| 9 | Corpus comparison with develop shows no changed answer | PASS | 5247 md and 1318 yml, 0 changed |
| 10 | CHANGELOG cites (task 326) | PASS | `cites (task 326)` |
| 11 | Task 320's bug 5 reads Closed | PASS | Unchanged |

**Criteria drift**: `clean` (base: review-commit).

### Record: DoD 2 probe plan (criterion 4)

Re-run at `be5734189` into a fresh scratch directory:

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

Run at qa-fix cycle 4: 5247 md and 1318 yml, 0 changed answers.

### Record: mutation table (criterion 7)

M1 to M21 are recorded in QA reports 2 to 4. Measured at qa-fix cycle 4, with each engine file reverted by `git stash`:

mutation-proven: the `under(column)` bound in `opensComment` (M22) → T326-CR-401 test → red · covered ·
mutation-proven: the merge-key test on the stripped `key` (M23) → T326-CR-303/305 test, `!!merge <<` case → red · covered ·

### Record: red-first (criterion 6)

The procedure was `red-first.js` (task 322): merge base `ecb918ec8`, head `be5734189`.

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an exact ci key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an alias key whose anchor is not a plain top-level key is refused, not read as the defaults (T326-CR-104) | red | asserts |  |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | a top-level ? key not written on its row, or a merge key, is refused, not read as the defaults (T326-CR-303, T326-CR-305) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an opener inside an HTML block starts no comment block, so the fence after it ends no section (T320-CR-601) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | a document that holds an HTML block is read whole, so no shape of block hides a section boundary (T326-CR-301 to 304) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block indented 1 to 3 spaces outside a list item, or a type-7 tag after a block that is no paragraph, still hides no fence (T326-CR-201, T326-CR-202) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | a closed comment holding a fence marker reads as closed at an indent of 1 to 3 and in a list item (T320-CR-603) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an indented or list-item comment opener counts only when every line up to its closer stays at its indent, so a column-0 fence ends it (T326-CR-401) | green | develop reads every indented opener as text, so it never hid this fence; the test guards the T320-CR-603 relaxation this branch added | M22 → covered |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block opened in a list item ends with the item, so it hides no heading after it (T326-CR-101) | green | develop models no HTML block, so it never ended one early | M17 → covered |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | the scan stays linear on a run of unclosed type-1 tags or indented comment openers (T326-CR-102, T326-CR-103) | green | the quadratic scans came in on this branch; the merge base is linear | M12 → covered |
| `shared/resources/tests/push-policy.test.mjs` | config: an exact pipeline key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/push-policy.test.mjs` | config: an alias key whose anchor is not a plain top-level key is refused (T326-CR-104) | red | asserts |  |

---

## Issues Found

Reproduced by QA (`qa5repro/probe5.mjs`):

| Case | develop | HEAD | Origin |
| --- | --- | --- | --- |
| T326-CR-501: `Text` then `2. <!-- c`, an indented fence and closer | scan-broken | **none-named** | this branch |
| control: `Text` then `1. <!-- c` (a real item) | scan-broken | none-named (correct) | |
| T326-CR-502: `b: {"x":&k ci}` then `*k :` | enabled=true | enabled=true | pre-existing |
| T326-CR-503: `!!merge "<<": *b` | enabled=true | enabled=true | pre-existing |
| T326-CR-504: `? [ci]` and `? - ci` | enabled=true | enabled=true | pre-existing |
| control: plain `ci:` | enabled=false | enabled=false | |

**Total Issues**: HIGH: 3, MEDIUM: 1, LOW: 0

---

## NFR Assessment

- **Security — FAIL.**
  - Evidence: measured.
  - Probes executed: 194, with 0 escaped.
  - Boundary: true. The signals are `refused` and `is refused`.
- **Performance — PASS.**
- **Reliability — PASS.**
- **Maintainability — CONCERNS.** `writtenKeys` refuses by listing spellings, and each cycle finds another.

---

## Code Review

Advisory, except that blocking resolves to true.

**Correctness bugs (4):**
- [high/high] `shared/resources/finalise-rerun-at-head.js:441` — an ordered marker that cannot start a list item. (promoted: T326-CR-501)
- [high/high] `shared/resources/ci-tree-equivalence.js:546` — an anchor after a flow colon. (promoted: T326-CR-502)
- [high/high] `shared/resources/ci-tree-equivalence.js:525` — a quoted merge key. (promoted: T326-CR-503)
- [medium/high] `shared/resources/ci-tree-equivalence.js:517` — complex `?` keys. (promoted: T326-CR-504)

**Cleanups (0):** none.

---

## Loop State

Gate 5 of 5: the loop limit is reached. Post-grant HIGH counts read 2, 3, so the convergence check has too few readings to trip. The escalation is the loop limit.

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 50/100
**Deployment Recommendation**: BLOCKED
**Next Steps**: escalate to the user.
