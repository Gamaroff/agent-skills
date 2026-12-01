# QA Report: Task 326 - Task 320's accepted residual is closed

**Task**: [task.326.task-320-accepted-residual.md](./task.326.task-320-accepted-residual.md)
**Gate File**: [task.326.gate.1.task-320-accepted-residual.yml](./task.326.gate.1.task-320-accepted-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: FAIL

---

## Executive Summary

QA cycle 1 for PR #996, judged at head `5418aec43dcc`.

- **What holds:** the three findings the task set out to close are fixed. Task 320's probe plan now runs 194 cases with 0 reproduced and 0 over-blocked. The corpus answers exactly as it does at `develop`. CI is green.
- **What fails:** the independent diff review found the same class of bypass in two shapes the plan does not cover:
  - an HTML block that starts in a list item hides a criteria heading (high);
  - alias keys whose anchor has a tag, sits in a flow or nested value, or is redefined (medium).
- **Also found:** two of the new scans are quadratic on hostile input (medium).

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3/3 ticked)
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#996)

### Testing Approach

- [x] Automated testing (unit suites, ci:fast)
- [x] Regression testing (corpus comparison with develop)
- [x] Security review (probe plan, measured)
- [x] Code review (independent Explore reviewer)

### Review Methodology

Direct tools, plus one Explore subagent for the diff review. This is a small task (3 phases, low risk) on its first review.

- **Diff review route:** code review. The change set holds `.js` engine code, so it is not docs-only. The diff was scoped to the two engines and three test suites. The bundled `skills/*/references/` copies were left out because they are byte copies (`npm run bundle:check`: 0 problems).
- **Reviewer timing:** dispatched 13:26Z; returned after 753028 ms (`duration_ms`).
- **Step 4b:** not applicable. There is no runnable prose in the change set: no `SKILL.md`, and no `shared/resources/*.md` with a changed fenced bash block.
- **Traceability:** skipped (no Success Criteria table; the criteria are a checklist).

CI on 5418aec43dcc: green

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Comment blocks by Markdown's rule | CONCERNS | Verified | T320-CR-601 and 603 fixed. The list-item HTML block bypass (T326-CR-101) and the quadratic scans (T326-CR-102, 103) were found |
| Phase 2: Keys behind `?` with a comment, and alias keys | CONCERNS | Verified | T320-CR-602 fixed for plain anchors. Tagged, flow, nested and redefined anchors are missed (T326-CR-104) |
| Phase 3: Verify and close | PASS | Verified | Probe 194/0/0, corpus 0 changed answers, bug 5 Closed, CHANGELOG cites (task 326) |

**Overall Phase Completion**: 1/3 phases passed cleanly; 2 with findings.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | HTML block holding a `<!--`, then a fence with `## `, then a named command, is refused | PASS | T320-CR-601 test in `finalise-rerun-at-head.test.mjs`. The list-item shape is not covered: see T326-CR-101 |
| 2 | Closed comment, indented 1–3 or in a list item, answers as column 0 | PASS | T320-CR-603 test |
| 3 | Exact `ci`/`pipeline` key behind `?` with a comment, or as an alias, is refused | CONCERNS | T320-CR-602 tests in both suites. Alias forms with a tag, flow, nested or redefined anchor are still read as the defaults (T326-CR-104) |
| 4 | DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked, recorded in the QA report | PASS | Record below |
| 5 | Every T320-CR-501 assertion holds unchanged | PASS | T320-CR-501 test passes, and its assertions are unchanged in the diff |
| 6 | Every new test was red before its change; red runs in the QA report | PASS | Red-first listing below |
| 7 | Reverting any one remedy turns a named test red; table in the QA report | PASS | Mutation table below, measured at Step 3 |
| 8 | `npm test` passes under `CI=true`; `npm run bundle` leaves no diff | PASS | `CI=true npm run test:remote` (ci:fast) 9387 tests, 0 fail. `bundle:check` 0 problems. CI on PR green |
| 9 | Corpus comparison with develop shows no changed answer, recorded in the QA report | PASS | Record below |
| 10 | CHANGELOG `[Unreleased]` cites (task 326) and names the refused spellings | PASS | `changelog-cites.sh task.326` → `cites (task 326)` |
| 11 | Task 320's bug 5 reads Closed, citing this task | PASS | `task.320.bug.5…md` reads `**Status**: Closed`, with a 2026-12-01 Status History row citing task 326 |

**Criteria drift**: `criteria-drift.js --base-from-review develop` returned `clean` (base: review-commit).

### Record: DoD 2 probe plan (criterion 4)

```bash
S=$(mktemp -d .../scratchpad/qa1probe.XXXX)
cp docs/tasks/task.320.task-319-leftover-findings/task.320.dod.2.security.cases.*.json "$S/"
command node .agents/skills/finalise/references/security-probe-plan.mjs \
  --plan docs/tasks/task.320.task-319-leftover-findings/task.320.dod.2.security.plan.json \
  --record "$S/run.json" --cases-base "$S/task.320.dod.2.security.cases" \
  --repo-root "$(git rev-parse --show-toplevel)" --json
```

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

The `unverifiable` verdict is `pipeline qa.6`, `no-legitimate-evidence`: its cases file holds only hostile cases. Step 3's run gives the same verdict, so it comes from the plan, not from this change. The baseline at head `ecb918ec8`, before the change, was 194 executed, 6 reproduced, 2 over-blocked.

### Record: corpus comparison (criterion 9)

At Step 3 (implementation report, Step 3), a script compared base copies (`git show develop:`) with the working copies.

| Input | Count | Parsed through | Changed answers |
| --- | --- | --- | --- |
| Tracked `*.md` | 5241 | `partsOf`, on the body and on the comment-stripped body | 0 |
| Tracked YAML | 1314 | `parseConfig` and `parsePipelineConfig` | 0 |

Result: `{"md":5241,"mdDiff":[],"yml":1314,"ymlDiff":[]}`.

- **Calibration:** the compare reported the T320-CR-601 `<div>` shape as different before it was trusted.
- **One real case found first:** an unclosed `<script>` in `probe-boundary-rule.md` (×3 copies). It was fixed, and a test now pins it.
- **Not run here:** the CR-101 list-item shape and the CR-104 tagged anchor. No tracked document has either shape, so the corpus cannot see them.

### Record: mutation table (criterion 7)

Measured at Step 3; reverting each remedy one at a time:

mutation-proven: trailing-comment strip in `writtenKeys` (M1) → T320-CR-602 tests (ci + pipeline) → red · covered ·
mutation-proven: alias resolution (M2) → T320-CR-602 tests (ci + pipeline) → red · covered ·
mutation-proven: HTML block tracking in `partsOf` (M3) → T320-CR-601 test → red · covered ·
mutation-proven: indented / list-item opener (M4) → T320-CR-603 test → red · covered ·
mutation-proven: blank-line bound on that opener (M5) → T320-CR-501 test → red · covered ·
mutation-proven: type-1 needs a later closer (M6) → T320-CR-601 test, unclosed `<script>` case → red · covered ·
mutation-proven: type 1 `<pre>` (M7) → T320-CR-601 test, `<pre>` case → red · covered ·
mutation-proven: type 7 cannot interrupt a paragraph (M8) → T320-CR-601 test, after its first case was rewritten → red · covered ·

### Record: red-first (criterion 6)

The procedure was `red-first.js` (task 322), run in scratch worktrees:

- merge base `ecb918ec8`, head `5418aec43`;
- the head's test file run over the merge base's source;
- test names taken from the head's own tree.

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/ci-tree-equivalence.test.mjs` | an exact ci key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | an opener inside an HTML block starts no comment block, so the fence after it ends no section (T320-CR-601) | red | asserts |  |
| `shared/resources/tests/finalise-rerun-at-head.test.mjs` | a closed comment holding a fence marker reads as closed at an indent of 1 to 3 and in a list item (T320-CR-603) | red | asserts |  |
| `shared/resources/tests/push-policy.test.mjs` | config: an exact pipeline key behind `?` with a comment, or as an alias, is refused, not read as the defaults (T320-CR-602) | red | asserts |  |

---

## Breaking Changes Validation

### Breaking Change: exact `ci`/`pipeline` key spellings refused

- **Documented:** yes. Task Breaking Changes section; CHANGELOG `### Changed`; PR body.
- **Migration path provided:** yes. Write the key plainly, as `ci:` or `pipeline:`.
- **Migration tested:** yes. Plain `ci:` blocks are the accepted controls in both T320-CR-602 tests.
- **Consumer code updated:** N/A. No tracked YAML uses these spellings; the corpus showed 0 changed answers.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: An HTML block opened in a list item outlives the item (T326-CR-101)**
- **Severity**: HIGH
- **Category**: Security (bypass of the criteria scan)
- **Observation:**
  1. The input is `- wrap output in`, then `  <pre>`, in a `## Notes` section.
  2. The same document later mentions `</pre>` on another line.
  3. The block runs past the item and hides `## Success Criteria`, so the scan answers `none-named`. At develop it answers `scan-broken`.
  4. Without the later `</pre>`, the answer stays `scan-broken`.
  5. `- item`, then `  <div>`, then `## Success Criteria`, flips in the same way.
- **Impact**: a criteria section that names a listed command is not re-run, and nothing reports it. This is the silent pass task 326 exists to close.
- **Recommendation**: bound an HTML block opened from an indented or list-item line to its container. It ends at the first blank line, or at a column-0 line that is not a lazy continuation.
- **Priority**: P1

### MEDIUM Severity Issues (3)

- **T326-CR-102:** for each unclosed type-1 opener, `htmlBlockStart` rescans the rest of the document. 40,000 lines take 32.6 s at head and 0.73 s at base.
- **T326-CR-103:** for each indented opener, `opensComment` scans forward to the next blank line. 40,000 lines take 54.6 s at head and 0.29 s at base.
- **T326-CR-104:** the alias resolution in `writtenKeys` misses tagged, flow, nested and redefined anchors, so those spellings are read as the defaults. Fail closed on an alias it cannot resolve.

### LOW Severity Issues (0)

**Total Issues**: HIGH: 1, MEDIUM: 3, LOW: 0

No bug files were raised. All four findings are in this branch's own new code and go straight to `/qa-fix` in this loop. Each is fully specified in the gate's `top_issues[]`.

---

## NFR Assessment

### Performance — CONCERNS
The scan is linear at base. Two new paths are quadratic on hostile input (T326-CR-102, T326-CR-103). Normal documents are not affected: the corpus run over 5241 files finished at the usual speed.

### Reliability — PASS
The corpus answers are unchanged, and the ci:fast suite is green (9387 tests).

### Security — FAIL

- **Status**: FAIL
- **Evidence**: measured
- **Probes executed**: 194, with 0 escaped. The run record is copied in criterion 4 above.
- **Boundary**: true. Both engines decide whether to refuse. `boundary_signals: ["refused", "is refused"]`.
- **Result**:
  - The plan's 194 cases all pass.
  - The diff review found two bypasses of the same class that the plan does not reach: T326-CR-101 (high) and T326-CR-104 (medium).

### Maintainability — PASS
The existing `HTML_BLOCK` list is reused, as bug 5 asked, and the rebuilt regex sources are identical to the old literals.

---

## Code Review

**Correctness bugs (4):**
- [high/high] `shared/resources/finalise-rerun-at-head.js:404` — An HTML block opened inside a list item is not ended by the item's end. A later `</pre>` therefore hides `## Success Criteria`, and the scan returns none-named where develop returns scan-broken. → Fix: bound the block to its container. Add the list-item `<pre>` and `<div>` cases. (promoted: T326-CR-101)
- [medium/high] `shared/resources/finalise-rerun-at-head.js:404` — The type-1 closer lookup rescans the rest of the document, which is quadratic. → Fix: precompute the last index of each closing tag. (promoted: T326-CR-102)
- [medium/high] `shared/resources/finalise-rerun-at-head.js:425` — The before-blank scan for each indented opener is quadratic. → Fix: compute it in one backward pass. (promoted: T326-CR-103)
- [medium/high] `shared/resources/ci-tree-equivalence.js:503` — The anchor map misses tagged, flow, nested and redefined anchors. → Fix: refuse an unresolved alias key, fail-closed. (promoted: T326-CR-104)

**Cleanups (0):** none.

`finding-anchors.js --rev HEAD`: `ok`. All four anchors are `ok`.

The reviewer reproduced each finding by running the real CLI or `parseConfig` at head and at base `1de74ff6c`. QA did not reproduce them again: each is high-confidence and maps to the gate under `code_review_blocking=true`.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `finalise-rerun-at-head` | PASS — T320-CR-501 and every earlier test unchanged and green |
| `ci-tree-equivalence` / `push-policy` | PASS — existing refusals unchanged |
| Corpus | PASS — 0 changed answers |
| Full `ci:fast` (.249, `CI=true`) | PASS — 9387 tests |

---

## Test Artifacts

### Files Reviewed
- `shared/resources/finalise-rerun-at-head.js`
- `shared/resources/ci-tree-equivalence.js`
- `shared/resources/tests/finalise-rerun-at-head.test.mjs`
- `shared/resources/tests/ci-tree-equivalence.test.mjs`
- `shared/resources/tests/push-policy.test.mjs`

### Test Commands Executed
```bash
command node --test shared/resources/tests/finalise-rerun-at-head.test.mjs shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/push-policy.test.mjs
CI=true npm run test:remote
npm run bundle:check
command node .agents/skills/finalise/references/security-probe-plan.mjs --plan ... --json
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.326
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 996
```

### Coverage Report
Not measured. This repository's suites run under `node --test` with no coverage tool.

---

## Recommendations

### Immediate Actions (Blocking)
1. T326-CR-101: bound list-item and indented HTML blocks to their container (P1).
2. T326-CR-104: refuse an alias key that does not resolve, fail-closed (P2).
3. T326-CR-102 and T326-CR-103: make both lookups linear (P2).

### Short-term Actions (Non-Blocking)
None.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: one high-confidence correctness bug in this branch's own new code (T326-CR-101), plus three medium findings. The code-review-and-fix loop is on.
**Quality Score**: 70/100

**Deployment Recommendation**: BLOCKED

---

**QA Report**: co-located at `task.326.qa.1.task-320-accepted-residual.md`
**Gate File**: co-located at `task.326.gate.1.task-320-accepted-residual.yml`
**Next Steps**: `/qa-fix` for the four findings, then QA cycle 2 (refute pass).
