# QA Report: Task 326 - Task 320's accepted residual is closed (cycle 2)

**Task**: [task.326.task-320-accepted-residual.md](./task.326.task-320-accepted-residual.md)
**Gate File**: [task.326.gate.2.task-320-accepted-residual.yml](./task.326.gate.2.task-320-accepted-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: FAIL

---

## Executive Summary

Cycle 2 re-reviewed the whole branch as a refute pass, aimed first at cycle 1's fixes.

- **What holds.**
  - Cycle 1's fixes for T326-CR-101 (list items), T326-CR-102/103 (linear scans) and T326-CR-104 (alias keys) work on the shapes they name.
  - The probe plan runs 194 cases: 0 reproduced, 0 over-blocked, 0 escaped.
  - The corpus answers as develop does, and CI is green.
- **What fails.**
  - The T326-CR-101 fix decides that a line is "in a list item" from its leading spaces alone. An HTML block indented 1 to 3 spaces at document level now ends too early, and the comment opener after it hides the fence again. That undoes T320-CR-601 for those shapes (T326-CR-201, high).
  - A second shape of the same class is pre-existing at develop: a type-7 tag after a one-line comment or a thematic break (T326-CR-202, medium).

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T326-CR-101: an HTML block in a list item outlives the item | high | ✅ FIXED | List-item `<pre>` and `<div>` give scan-broken at HEAD and none-named at `5418aec43`. The T326-CR-101 test was red on the merge base. Mutation M9 turns it red. |
| T326-CR-102: the type-1 closer lookup is quadratic | medium | ✅ FIXED | `lookAhead` does one backward pass. The linearity test takes about 6 s at HEAD and timed out at `5418aec43` (M12). The reviewer timed the CLI at 50k and 200k lines: linear. |
| T326-CR-103: the before-blank scan is quadratic | medium | ✅ FIXED | Same pass and the same test. |
| T326-CR-104: tagged, flow, nested and redefined anchors are missed | medium | ✅ FIXED | Refused fail-closed in both suites. M10 and M11 turn the tests red. |

## New Findings This Cycle

- **[high]** `shared/resources/finalise-rerun-at-head.js:364` — T326-CR-201: the cycle-1 fix regresses T320-CR-601 for HTML blocks indented 1 to 3 spaces at document level → bound blocks by list-item context.
- **[medium]** `shared/resources/finalise-rerun-at-head.js:374` — T326-CR-202: after a one-line HTML block or a thematic break, `paragraph` is wrongly true, so a type-7 tag opens no block. Pre-existing and in scope.
- **[low]** `shared/resources/ci-tree-equivalence.js:519` — T326-CR-203: an anchor on a multi-line or colon-bearing value resolves to `ci`. Loud, and it hides nothing.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`
- [x] All implementation phases completed
- [x] Tests passing (fast gate 9388/9391, 0 fail, 3 skipped; CI green on `36fe4aea4`)
- [x] Breaking changes documented (CHANGELOG `[Unreleased]` → Changed)
- [x] Code on feature branch with open PR #996

### Testing Approach

- [x] Automated Testing (fast gate on .249, targeted suites)
- [x] Regression Testing (corpus comparison with develop)
- [x] Security Review (probe plan, measured)
- [x] Code Review (refute pass)

### Review Methodology

The tools were used directly. The single code-review subagent was an Explore reviewer that did not write the code: dispatched 14:28:09Z, returned 14:39:24Z (`duration_ms` 648069).

- Diff review: code review.
- Re-review scope: unscoped. This is cycle 2, so the whole `origin/develop...HEAD` diff was reviewed as a REFUTE PASS: 13 files, 1573 lines, bundled copies excluded.
- `CI on 36fe4aea4a7d: green`.
- Step 4b: not applicable. There is no runnable prose in the change set (no `SKILL.md`, and no `shared/resources/*.md` with fenced bash).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: finalise-rerun-at-head (T320-CR-601, 603) | FAIL | Verified | T326-CR-201 regresses 601 for document-level indented blocks; T326-CR-202 leaves a pre-existing 601 shape open |
| Phase 2: ci-tree-equivalence (T320-CR-602) | PASS | Verified | T326-CR-104 fixed; T326-CR-203 is low and loud |
| Phase 3: Verify and close | PASS | Verified | Probe 194/0/0, corpus 0 changed answers, CHANGELOG cites (task 326) |

**Overall Phase Completion**: 2/3 phases passed

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | An opener inside an HTML block hides no fence | FAIL | T326-CR-201: a leading-space `<div>`, a three-space `<table>` and a leading-space `<details>…</details>` each give none-named at HEAD. T326-CR-202: a `<span>` after `<!-- a -->` or `***` gives none-named |
| 2 | A closed comment, indented 1–3 or in a list item, answers as column 0 | PASS | T320-CR-603 test |
| 3 | An exact `ci`/`pipeline` key behind `?` with a comment, or as an alias, is refused | PASS | T320-CR-602 and T326-CR-104 tests in both suites |
| 4 | DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked, recorded in the QA report | PASS | Record below |
| 5 | Every T320-CR-501 assertion holds unchanged | PASS | The T320-CR-501 test passes, and its assertions are unchanged |
| 6 | Every new test was red before its change; red runs in the QA report | PASS | Red-first record below: 7 red, 1 green with a `covered` proof |
| 7 | Reverting any one remedy turns a named test red; table in the QA report | PASS | Mutation record below |
| 8 | `npm test` passes under `CI=true`; `npm run bundle` leaves no diff | PASS | Fast gate run 3, 9388 pass, 0 fail. The bundle pre-commit hook reported every skill in sync |
| 9 | Corpus comparison with develop shows no changed answer, recorded in the QA report | PASS | Record below |
| 10 | CHANGELOG `[Unreleased]` cites (task 326) and names the refused spellings | PASS | `changelog-cites.sh task.326` → `cites (task 326)` |
| 11 | Task 320's bug 5 reads Closed, citing this task | PASS | Unchanged since cycle 1 |

**Criteria drift**: `criteria-drift.js --base-from-review develop` returned `clean` (base: review-commit).

### Record: DoD 2 probe plan (criterion 4)

```bash
S=$(mktemp -d .../scratchpad/qa2probe.XXXX)
cp docs/tasks/task.320.task-319-leftover-findings/task.320.dod.2.security.cases.*.json "$S/"
command node .agents/skills/finalise/references/security-probe-plan.mjs \
  --plan docs/tasks/task.320.task-319-leftover-findings/task.320.dod.2.security.plan.json \
  --record "$S/run.json" --cases-base "$S/task.320.dod.2.security.cases" \
  --repo-root "$(git rev-parse --show-toplevel)" --json
```

Run at head `36fe4aea4`:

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
| Verdicts | 21 `engages`, 1 `unverifiable` |

The `unverifiable` verdict is `pipeline qa.6`, reason `no-legitimate-evidence`. Its cases file holds only hostile cases, so the verdict comes from the plan, not this change. The plan's cases do not include the T326-CR-201 or T326-CR-202 shapes.

### Record: corpus comparison (criterion 9)

Run after cycle 1's fix: the working-tree engines (`36fe4aea4` content) against develop's copies.

| Input | Count | Parsed through | Changed answers |
| --- | --- | --- | --- |
| Tracked `*.md` | 5244 | `partsOf`, on the body and on the comment-stripped body | 0 |
| Tracked YAML | 1315 | `parseConfig` and `parsePipelineConfig` | 0 |

Result: `{"md":5244,"mdDiff":[],"yml":1315,"ymlDiff":[]}`. The compare was calibrated at Step 3: it reported the T320-CR-601 `<div>` shape as different. No tracked document has the T326-CR-201 shape, so the corpus could not see it.

### Record: mutation table (criterion 7)

Each line names the remedy reverted and the committed test that went red.

Measured at Step 3 (M1–M8):

mutation-proven: trailing-comment strip in `writtenKeys` (M1) → T320-CR-602 tests (ci + pipeline) → red · covered ·
mutation-proven: alias resolution (M2) → T320-CR-602 tests (ci + pipeline) → red · covered ·
mutation-proven: HTML block tracking in `partsOf` (M3) → T320-CR-601 test → red · covered ·
mutation-proven: indented / list-item opener (M4) → T320-CR-603 test → red · covered ·
mutation-proven: blank-line bound on that opener (M5) → T320-CR-501 test → red · covered ·
mutation-proven: type-1 needs a later closer (M6) → T320-CR-601 test, unclosed `<script>` case → red · covered ·
mutation-proven: type 1 `<pre>` (M7) → T320-CR-601 test, `<pre>` case → red · covered ·
mutation-proven: type 7 cannot interrupt a paragraph (M8) → T320-CR-601 test, after its first case was rewritten → red · covered ·

Measured at qa-fix cycle 1 (M9–M12; each edit was reverted with the Edit tool):

mutation-proven: column-0 end of an indented HTML block (M9) → T326-CR-101 test, `- item` / `<div>` case → red · covered ·
mutation-proven: refusal of an alias on an unknown anchor (M10) → T326-CR-104 tests (ci + pipeline) → red · covered ·
mutation-proven: a later non-plain definition overwrites the anchor (M11) → T326-CR-104 tests, redefinition case → red · covered ·
mutation-proven: `lookAhead` lookups, reverted to the forward scans of `5418aec43` (M12) → linearity test (T326-CR-102, T326-CR-103) → red (spawn budget exceeded) · covered ·

One more mutation was dropped. At qa-fix, an indented type-1 opener whose closer comes after its container ends was made to open nothing. Mutating that rule turned no test red: M9 already covers it, so the rule was removed as dead code.

### Record: red-first (criterion 6)

The procedure was `red-first.js` (task 322):

- run in scratch worktrees;
- merge base `ecb918ec8`, head `36fe4aea4`;
- the head's test file was run over the merge base's source;
- test names came from the head's own tree;
- all 8 new tests on the branch were listed.

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an exact ci key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an alias key whose anchor is not a plain top-level key is refused, not read as the defaults (T326-CR-104) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an opener inside an HTML block starts no comment block, so the fence after it ends no section (T320-CR-601) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | a closed comment holding a fence marker reads as closed at an indent of 1 to 3 and in a list item (T320-CR-603) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an HTML block opened in a list item ends with the item, so it hides no heading after it (T326-CR-101) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | the scan stays linear on a run of unclosed type-1 tags or indented comment openers (T326-CR-102, T326-CR-103) | green | the quadratic scans came in on this branch; the merge base is linear | M12 → covered |
| `shared/resources/tests/push-policy.test.mjs` | config: an exact pipeline key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/push-policy.test.mjs` | config: an alias key whose anchor is not a plain top-level key is refused (T326-CR-104) | red | asserts |  |

---

## Breaking Changes Validation

### Breaking Change: exact `ci` / `pipeline` keys in unusual spellings are refused
Documented: Yes (CHANGELOG `[Unreleased]` → Changed)
Migration Path Provided: Yes ("write the key plainly, `ci:` or `pipeline:`")
Migration Tested: Yes (the plain-key controls pass)
Consumer Code Updated: N/A (no tracked YAML uses these spellings; corpus 0 changed answers)

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: The cycle-1 list-item fix regresses T320-CR-601 for document-level indented HTML blocks (T326-CR-201)**
- **Severity**: HIGH
- **Category**: Security (a bypass of the criteria scan)
- **Origin**: code review CR-1 (high/high), reproduced by QA
- **Observation**: `bounded = /^\s/.test(line)` treats a block opened 1 to 3 spaces in as being inside a list item, so it ends at the next line at column 0. The `<!-- x` there then opens a comment block that hides the fence holding `## y`. Each document below is `## Success Criteria`, `- x`, BLOCK, a fence holding `## y`, then `` - `echo a` passes ``, with `<!-- note -->` later:

  | BLOCK | develop | `5418aec43` | HEAD |
  | --- | --- | --- | --- |
  | `<div>` + `<!-- x` (control) | none-named | scan-broken | scan-broken |
  | ` <div>` + `<!-- x` | none-named | scan-broken | **none-named** |
  | `   <table>` + `<!-- x` | none-named | scan-broken | **none-named** |
  | ` <details>` + `<!-- x` + `</details>` | none-named | scan-broken | **none-named** |
  | list item `- item` / `  <div>`, then heading (control) | scan-broken | none-named | scan-broken |

  The reviewer's CommonMark reference (markdown-it) parses ` <div>\n<!-- x` as one html_block followed by a fence.
- **Impact**: a criteria section that names a listed command is not re-run, and nothing says so. The cycle-1 fix summary called this direction "refusing". That was wrong: ending the block early is what lets the later opener hide the fence.
- **Recommendation**: bound a block by list-item context (the marker line and its content column), not by leading whitespace. Add the three shapes to the T320-CR-601 test.
- **Priority**: P1

### MEDIUM Severity Issues (1)

**Issue: a type-7 tag after a one-line HTML block or a thematic break opens no block (T326-CR-202)**
- **Severity**: MEDIUM
- **Category**: Security (a bypass of the criteria scan)
- **Origin**: code review CR-2 (medium/high), reproduced by QA
- **Observation**: `paragraph` is true after any non-blank line that is not a heading. `<!-- a -->` then `<span>` then `<!-- x`, and `***` then `<span>` then `<!-- x`, both give none-named at develop, `5418aec43` and HEAD. The control, `Text` then `<span>`, correctly opens no block.
- **Provenance**: the same output at develop, so the branch did not introduce it. It is kept, not routed to future work, because the task's scope is the T320-CR-601 class.
- **Recommendation**: clear `paragraph` after one-line HTML or comment blocks, thematic breaks and setext underlines.
- **Priority**: P2

### LOW Severity Issues (1)

- **T326-CR-203**, `shared/resources/ci-tree-equivalence.js:519`: an anchor on a multi-line or colon-bearing plain value resolves to `ci`. The resulting UsageError names a key YAML reads differently. It is loud, so nothing is hidden.

**Total Issues**: HIGH: 1, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS
T326-CR-102 and 103 are closed. The reviewer timed `HTML_TYPE_7` (up to 256k), `writtenKeys` (up to 160k rows) and the CLI (50k vs 200k lines). All are linear.

### Reliability — PASS
The corpus shows 0 changed answers, and each new UsageError reaches the CLI as `usage`, exit 2.

### Security — FAIL

- **Status**: FAIL
- **Evidence**: measured
- **Probes executed**: 194 (escaped 0)
- **Boundary**: true. The signals are `refused` and `is refused`.
- Two bypasses of the criteria scan are open: T326-CR-201 (high, introduced in cycle 1) and T326-CR-202 (medium, pre-existing).

### Maintainability — PASS
Cycle 1 removed a rule that survived its mutation as dead code.

---

## Code Review

Advisory, except that blocking resolves to true (`code_review_blocking=true`). CR-1 and CR-2 were also reproduced by QA.

**Correctness bugs (3):**
- [high/high] `shared/resources/finalise-rerun-at-head.js:364` — `bounded` is set from leading whitespace alone, so a document-level indented HTML block ends early and a later opener hides the fence → bound by list-item context. (promoted: T326-CR-201)
- [medium/high] `shared/resources/finalise-rerun-at-head.js:374` — `paragraph` is true after a one-line HTML block or a thematic break, so a type-7 tag opens no block → clear it after block starts. (promoted: T326-CR-202)
- [low/high] `shared/resources/ci-tree-equivalence.js:519` — an anchor on a multi-line or colon-bearing value resolves to `ci` → resolve only a single-line plain scalar. (promoted: T326-CR-203)

**Cleanups (0):** none.

`finding-anchors.js`: all three anchors were checked against HEAD. Lines 364 and 374 hold `bounded = /^\s/.test(line);` and `paragraph =`, and line 519 holds the `onValue` regex.

Reproduction (QA): `node .../scratchpad/qa2repro/probe.mjs <engine>`, run on the develop, `5418aec43` and HEAD engines. The table above is its output.

---

## Regression Testing

| Area | Result |
| --- | --- |
| T320-CR-501, 601, 603, 602 tests | PASS |
| Corpus vs develop | PASS: 0 changed answers |
| Full suite (fast gate, `CI=true`) | PASS: 9388 pass, 0 fail |

---

## Test Artifacts

### Test Commands Executed
```bash
CI=true npm run test:remote                       # fast gate, .249
node --test --test-name-pattern="T326" shared/resources/tests/finalise-rerun-at-head.test.mjs
command node .agents/skills/finalise/references/security-probe-plan.mjs --plan ... --json
command node .agents/skills/qa-task/references/red-first.js table --names .../rf.qa2/names.json
node .../scratchpad/qa2repro/probe.mjs <engine>   # CR-1 / CR-2 reproduction
```

---

## Recommendations

### Immediate Actions (Blocking)
1. T326-CR-201: bound HTML blocks by list-item context (P1).
2. T326-CR-202: paragraph state after one-line HTML blocks and thematic breaks (P2).

### Short-term Actions (Non-Blocking)
1. T326-CR-203: anchor resolution for multi-line or colon-bearing values. The fix only makes the message accurate.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: a high-severity bypass of the criteria scan, introduced by cycle 1's fix.
**Quality Score**: 80/100

**Deployment Recommendation**: BLOCKED

---

**QA Report**: co-located at `task.326.qa.2.task-320-accepted-residual.md`
**Gate File**: co-located at `task.326.gate.2.task-320-accepted-residual.yml`
**Next Steps**: qa-fix cycle 2. `finalise-rerun-at-head.js` has now carried a HIGH on two consecutive gates, so a third would trigger the third-strike rule.
