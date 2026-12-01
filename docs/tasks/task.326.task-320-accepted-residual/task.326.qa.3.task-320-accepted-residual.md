# QA Report: Task 326 - Task 320's accepted residual is closed (cycle 3)

**Task**: [task.326.task-320-accepted-residual.md](./task.326.task-320-accepted-residual.md)
**Gate File**: [task.326.gate.3.task-320-accepted-residual.yml](./task.326.gate.3.task-320-accepted-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: FAIL

---

## Executive Summary

Cycle 3 re-probed the whole branch, because gate 2 failed on security. Cycle 2's three fixes hold on the shapes they name. The re-probe still found more shapes of the same class.

- **partsOf.** The hand-rolled CommonMark block tracking in `partsOf` is still open.
  - Cycle 2's `RE_NO_PARAGRAPH` reads a `===` line with no paragraph above it as a setext underline. A type-7 tag after it then hides the criteria heading (T326-CR-301, high, introduced in cycle 2).
  - The paragraph state is wrong after indented code and after a multi-line type 3–5 block (T326-CR-302, high, pre-existing).
- **ci-tree-equivalence.** A `?` key written on the next line reads as no key (T326-CR-303, high, pre-existing, T320-CR-602 class).
- **The loop.** HIGH counts across gates 1 to 3 read 1, 1, 3, so the convergence check trips. `finalise-rerun-at-head.js` has carried a HIGH on all three gates, which is the third strike.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T326-CR-201: document-level indented HTML block ends early | high | ✅ FIXED | A leading-space `<div>` and `<details>`, and a `<table>` indented 3 after a paragraph, give scan-broken. The T326-CR-201/202 test was red on the merge base. M13 turns it red. |
| T326-CR-202: type-7 tag after a one-line comment or thematic break | medium | ✅ FIXED on the named shapes | `<!-- a -->`, `***` and `===` after a paragraph, each followed by `<span>`, give scan-broken. M14 turns the test red. The new mechanism opened T326-CR-301. |
| T326-CR-203: anchor on a multi-line or `ci:x` value | low | ✅ FIXED | Both shapes are refused as unknown anchors. M16 turns the test red. |

## New Findings This Cycle

- **[high]** `shared/resources/finalise-rerun-at-head.js:429` — T326-CR-301: a `===` line with no paragraph above it is read as a setext underline → count it only when a paragraph was open.
- **[high]** `shared/resources/finalise-rerun-at-head.js:395` — T326-CR-302: the paragraph state is true after indented code and after a type 3–5 closer → derive it from the block structure.
- **[high]** `shared/resources/ci-tree-equivalence.js:514` — T326-CR-303: a `?` key on the next line, or behind a comment or a block-scalar indicator, reads as no key → refuse it.
- **[medium]** `shared/resources/finalise-rerun-at-head.js:365` — T326-CR-304: the list-marker regex matches a thematic break. Not separated by QA.
- **[medium]** `shared/resources/ci-tree-equivalence.js:514` — T326-CR-305: a top-level merge key `<<: *b` reads as no key.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`
- [x] All implementation phases completed
- [x] Tests passing (fast gate 9389 pass, 0 fail; CI green on `517d0567c`)
- [x] Breaking changes documented (CHANGELOG `[Unreleased]` → Changed)
- [x] Code on feature branch with open PR #996

### Review Methodology

The tools were used directly. The single code-review subagent was an Explore reviewer that did not write the code: dispatched about 15:00Z, `duration_ms` 193535.

- Diff review: code review.
- Re-review scope: unscoped. This is the safety re-probe: gate 2 failed on security, so the whole `origin/develop...HEAD` diff was reviewed (6 files, 481 insertions and 19 deletions, with bundled copies and docs excluded). The SAFETY RE-PROBE directive was appended.
- `CI on 517d0567c718: green`.
- Step 4b: not applicable. There is no runnable prose in the change set.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | An opener inside an HTML block hides no fence | FAIL | T326-CR-301 and T326-CR-302 |
| 2 | A closed comment, indented 1–3 or in a list item, answers as column 0 | PASS | T320-CR-603 test |
| 3 | An exact `ci`/`pipeline` key behind `?` with a comment, or as an alias, is refused | FAIL | T326-CR-303: a `?` with only a comment, and the key on the next line, reads as no key |
| 4 | DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked | PASS | Record below |
| 5 | Every T320-CR-501 assertion holds unchanged | PASS | Test passes, and its assertions are unchanged |
| 6 | Every new test was red before its change | PASS | Red-first record below |
| 7 | Reverting any one remedy turns a named test red | PASS | M1–M16; M13–M16 in the implementation report's qa-fix cycle 2 record |
| 8 | `npm test` passes under `CI=true`; `npm run bundle` leaves no diff | PASS | Fast gate 9389 pass, 0 fail; bundle clean |
| 9 | Corpus comparison with develop shows no changed answer | PASS | 5245 md and 1316 yml, 0 changed answers (at qa-fix cycle 2) |
| 10 | CHANGELOG cites (task 326) | PASS | `changelog-cites.sh task.326` → `cites (task 326)` |
| 11 | Task 320's bug 5 reads Closed, citing this task | PASS | Unchanged |

**Criteria drift**: `criteria-drift.js --base-from-review develop` returned `clean` (base: review-commit).

### Record: DoD 2 probe plan (criterion 4)

The cycle-2 command was re-run at head `517d0567c` into a fresh scratch directory, with the same plan and cases.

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
| Verdicts | 21 `engages`, 1 `unverifiable` (`pipeline qa.6`, from the plan) |

### Record: corpus comparison (criterion 9)

Run at qa-fix cycle 2: the working-tree engines against develop's copies.

| Input | Count | Changed answers |
| --- | --- | --- |
| Tracked `*.md` | 5245 | 0 |
| Tracked YAML | 1316 | 0 |

No tracked document or YAML file has any cycle-3 shape.

### Record: mutation table (criterion 7)

Cycle 2's QA report records M1 to M12. Measured at qa-fix cycle 2, with each edit reverted using the Edit tool:

mutation-proven: bound by list-item context (M13) → T326-CR-201/202 test, leading-space `<div>` → red · covered ·
mutation-proven: `RE_NO_PARAGRAPH` (M14) → T326-CR-201/202 test, `<!-- a -->` case → red · covered ·
mutation-proven: lazy-line clause on ending the item (M15) → T326-CR-201/202 test, lazy-line control → red · covered ·
mutation-proven: one-scalar anchor resolution (M16) → T326-CR-104 test, multi-line `ci` case → red · covered ·

### Record: red-first (criterion 6)

The procedure was `red-first.js` (task 322):

- merge base `ecb918ec8`, head `517d0567c`;
- scratch worktrees;
- the head's test file was run over the merge base's source.

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an exact ci key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an alias key whose anchor is not a plain top-level key is refused, not read as the defaults (T326-CR-104) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an opener inside an HTML block starts no comment block, so the fence after it ends no section (T320-CR-601) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block indented 1 to 3 spaces outside a list item, or a type-7 tag after a block that is no paragraph, still hides no fence (T326-CR-201, T326-CR-202) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | a closed comment holding a fence marker reads as closed at an indent of 1 to 3 and in a list item (T320-CR-603) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block opened in a list item ends with the item, so it hides no heading after it (T326-CR-101) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | the scan stays linear on a run of unclosed type-1 tags or indented comment openers (T326-CR-102, T326-CR-103) | green | the quadratic scans came in on this branch; the merge base is linear | M12 → covered |
| `shared/resources/tests/push-policy.test.mjs` | config: an exact pipeline key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/push-policy.test.mjs` | config: an alias key whose anchor is not a plain top-level key is refused (T326-CR-104) | red | asserts |  |

---

## Issues Found

### HIGH Severity Issues (3)

**T326-CR-301: a `===` line with no paragraph above it ends a paragraph that is not there**

- Origin: code review CR-1 (high/high), reproduced by QA.
- Introduced by cycle 2.
- Reproduction (`qa3repro/probe.mjs`): `## Notes`, `Text`, a blank line, `===`, `<span>`, then the criteria section.

  | Case | develop | `36fe4aea4` | HEAD |
  | --- | --- | --- | --- |
  | bug shape | scan-broken | scan-broken | **none-named** |
  | control: a real setext underline | scan-broken | scan-broken | none-named (correct: the heading is inside the block) |

**T326-CR-302: the paragraph state after indented code or a type 3–5 closer**

- Origin: code review CR-2 (high/high), reproduced by QA.
- Pre-existing: none-named at develop, at `36fe4aea4` and at HEAD for both `    code` then `<span>`, and `<?x` / `?>` then `<span>`.
- Control: `Text` then `<span>` gives none-named, which is correct.
- Kept in scope because it is the same class as T326-CR-202.

**T326-CR-303: a `?` key that is not on its row**

- Origin: code review CR-4 (high/high), reproduced by QA.
- Each of `?` / `  ci`, `? # c` / `  ci` and `? >-` / `  ci` returns `enabled=true` (the defaults) at develop, at `36fe4aea4` and at HEAD. The `ci:` control returns `false`.
- Pre-existing. Criterion 3 names this class.

### MEDIUM Severity Issues (2)

- **T326-CR-304**: the list-marker regex matches `* * *`. Not separated by QA: the reviewer's shape and the control where Markdown keeps the block open both give none-named at develop, `36fe4aea4` and HEAD. Gated on the reviewer's high-confidence claim.
- **T326-CR-305**: a top-level `<<: *b` returns the defaults at develop, `36fe4aea4` and HEAD. Reproduced by QA; pre-existing.

**Total Issues**: HIGH: 3, MEDIUM: 2, LOW: 0

---

## NFR Assessment

- **Security — FAIL.**
  - Evidence: measured.
  - Probes executed: 194, with 0 escaped.
  - Boundary: true. The signals are `refused` and `is refused`.
  - Three bypasses outside the plan are open: T326-CR-301, 302 and 303.
- **Performance — PASS.** The linearity test passes.
- **Reliability — PASS.** The corpus shows 0 changed answers, and the fast gate is green.
- **Maintainability — CONCERNS.** Three cycles have each patched `partsOf`'s block tracking, and each patch opened a new shape of the same class.

---

## Code Review

Advisory, except that blocking resolves to true (`code_review_blocking=true`).

**Correctness bugs (5):**
- [high/high] `shared/resources/finalise-rerun-at-head.js:429` — `===` with no paragraph above it is read as a setext underline. (promoted: T326-CR-301)
- [high/high] `shared/resources/finalise-rerun-at-head.js:395` — paragraph state after indented code or a type 3–5 closer. (promoted: T326-CR-302)
- [medium/high] `shared/resources/finalise-rerun-at-head.js:365` — the list-marker regex matches a thematic break. (promoted: T326-CR-304)
- [high/high] `shared/resources/ci-tree-equivalence.js:514` — a `?` key not on its row reads as no key. (promoted: T326-CR-303)
- [medium/medium] `shared/resources/ci-tree-equivalence.js:514` — a top-level merge key reads as no key. (promoted: T326-CR-305, reproduced by QA)

**Cleanups (0):** none.

Each anchor was checked against HEAD, and each line holds the quoted text.

---

## Loop State

- **Convergence check.** HIGH findings per gate read 1, 1, 3. `HIGH_3 > 0`, `HIGH_1 > 0`, `3 >= 1` and `1 >= 1`, so the check trips. The loop escalates rather than running qa-fix cycle 3.
- **Third strike.** `finalise-rerun-at-head.js` carries HIGH findings in gates 1, 2 and 3. The struck mechanism is the hand-rolled CommonMark block-structure tracking in `partsOf` (list items, HTML blocks, paragraph state). It may not be patched again: replace it, narrow the contract, or waive the residual.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: three high-severity findings. The loop is not converging on `partsOf`.
**Quality Score**: 50/100

**Deployment Recommendation**: BLOCKED
**Next Steps**: escalate to the user.
