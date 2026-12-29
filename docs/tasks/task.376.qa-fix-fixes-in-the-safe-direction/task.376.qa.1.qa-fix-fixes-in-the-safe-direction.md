# QA Report: Task 376 - qa-fix fixes in the safe direction

**Task**: [Link to task document](./task.376.qa-fix-fixes-in-the-safe-direction.md)
**Gate File**: [task.376.gate.1.qa-fix-fixes-in-the-safe-direction.yml](./task.376.gate.1.qa-fix-fixes-in-the-safe-direction.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-29
**Testing Completed**: 2026-12-29
**Gate Status**: FAIL

---

## Executive Summary

All five functional criteria are met as written and the three changed test files pass (25/25). The
new costly-side rule has one real flaw: its first row cannot be satisfied by a fix for a
false-restrictive finding. Two history claims in the new prose are false, and one statement of the
refute directive was missed.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1106)

### Testing Approach

- [ ] Manual Testing
- [x] Automated Testing (unit)
- [ ] Performance Testing
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools, with one read-only Explore reviewer for the diff (342150 ms). Cycle 1, whole branch
diff. Diff review: code review (the change set holds skill files and tests).

CI on e54ab3a5d53e: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: costly-side probe | CONCERNS | Verified | Row 1 is wrong for a false-restrictive finding (QA-1) |
| Phase 2: HALT on shared state | CONCERNS | Verified | The task 335 claim is false (QA-4) |
| Phase 3: history-following lookups | CONCERNS | Verified | A third statement of the directive was missed (QA-3) |
| Phase 4: tests and CHANGELOG | CONCERNS | Verified | One assertion is not position-scoped (QA-5) |

**Overall Phase Completion**: 4/4 implemented, all with findings.

---

## Success Criteria Verification

| # | Criterion | Status | Notes |
| --- | --- | --- | --- |
| 1 | Costly-side rule after the classifier probe | PASS | As written; the wording itself is QA-1 |
| 2 | Data-loss direction asserted; undecidable boundary scoped with approval | PASS | |
| 3 | New recovery on shared state defaults to HALT | PASS | |
| 4 | `Recovery arms:` renders from the assignment | PASS | The test runs the assignment |
| 5 | History lookups named as identity rules, with a should-not-merge example | PASS | |
| 6 | Control case recorded | PASS | Record below |
| 7 | Performance: not applicable | PASS | No runtime code in the diff |
| 8 | New tests mutation-proven | UNVERIFIED | Record below; re-proven after QA-5 is fixed |
| 9 | Refute parity test passes | PASS | |
| 10 | CI on the PR head | DEFERRED-CI | Pending at review time |
| 11 | CHANGELOG cites task 376 | PASS | `changelog-cites.sh` answers `cites (task 376)` |
| 12 | Probe block with each hit's disposition | FAIL | One hit had no disposition (QA-3) |

### Control case record (criterion 6)

Chosen recent fixes, judged against the three new rules:

| Case | Rule | Verdict | What it asked |
| --- | --- | --- | --- |
| task.375 `26c37a35e`: a killed run's staged files are unstaged automatically | HALT on shared state | Fires | What rules out another actor? Nothing does: a `git add` by the owner after the kill also reads "staged as new". Reproduced with a scratch repository: after `SIGKILL` the status reads `A  f.txt`; the owner runs `git add`; the next wrapper run leaves `?? f.txt`. Observation #278. |
| task.357 `b6af62cb1`: refuse a merge commit that is not a hash | Costly side | Fires | Can the rule decide this boundary? A hex-shape check cannot tell a hash from a ref named in hex (branch `deadbeef` resolves to its own tip). Contrived here: the value comes from the forge. |
| task.352 `1591a4e5d`: remove `jq` from the engine, unset `CDPATH` | All three | None fires | Leave-alone instance: no asymmetric rule, no new recovery, no history lookup. |
| task.375 `26c37a35e` | History lookup | Does not fire | Added 2026-12-29 (DoD 1). Its `git diff` calls pass `--no-renames`, so no two paths are read as one document. |
| task.357 `b6af62cb1` | History lookup | Does not fire | Added 2026-12-29 (DoD 1). The change checks one commit hash and follows no history. |

### Mutation-proof record (criterion 8)

Run while developing, on committed tests, all reverted:

| Mutation | Test that went red |
| --- | --- |
| Costly-side lead replaced | placement, rows, scope/waive |
| Costly-side block moved below the writer probe lead | placement, rows, scope/waive |
| Step 3 bullet lead replaced | shared-state HALT |
| History clause removed from qa-fix's identity probe | qa-fix both-directions probe |
| Refute clause removed from `qa-story` only | parity, qa-story identity entry |
| `Recovery arms:` line removed from the template | render test, structural-move slot list |
| Its backticks left unescaped | render test |

Re-run in this QA cycle:

mutation-proven: removed the history clause from qa-fix's identity probe → `qa-fix Step 3.5 probes both directions of an identity rule` → covered

mutation-proven: moved that clause to the end of Step 3.5 → no test went red → no-red-untested

`cmp` against the snapshot printed nothing after the revert.

Red-first listing (each of the five new tests run over the merge base's source):

| File | Test | On the merge base | Why |
| :-- | :-- | :-- | :-- |
| `tests/qa-fix-safe-direction.test.js` | the costly-side probe sits in Step 3.5, after the classifier probe | red | subject absent |
| `tests/qa-fix-safe-direction.test.js` | the costly-side probe names its population and carries its three rows | red | subject absent |
| `tests/qa-fix-safe-direction.test.js` | an undecidable boundary is scoped with approval, and a safe-side low may be waived | red | subject absent |
| `tests/qa-fix-safe-direction.test.js` | Step 3 makes a new recovery on shared state a HALT unless evidence rules out another actor | red | subject absent |
| `tests/qa-fix-safe-direction.test.js` | the Step 7 fix summary renders its Recovery arms line with literal backticks | red | subject absent |

### Population probe (criterion 12)

`Probe:` the Step 3.5 population command, run for each subject.

- `identity rule` (3 files): `qa-fix`, `qa-task`, `qa-story` `SKILL.md`, all updated.
- `identity.rule` (adds the hyphenated spelling): `shared/resources/code-review-prompt.md:280`
  restates the population without history lookups, and six generated `references/` copies carry it.
  **Not updated — QA-3.**
- `Step 2.6` (2 files): `qa-fix/SKILL.md` updated;
  `shared/resources/develop-pipeline-step-5-6-qa-loop.md` unaffected (cites it, restates nothing).
- `recovery` (40 files): `qa-fix/SKILL.md` updated; the rest use the word for resume, error or
  railway recovery.

---

## Breaking Changes Validation

None. Prose and tests only. **PASS**

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: QA-1 — the costly-side row blocks a fix for a false-restrictive finding**
- **Severity**: HIGH
- **Category**: Functional
- **Bug Report**: [task.376.bug.1.costly-side-row-blocks-false-restrictive-fix.md](./task.376.bug.1.costly-side-row-blocks-false-restrictive-fix.md)
- **Observation**: `skills/qa-fix/SKILL.md:892` requires every input that read restrictive before the fix to stay restrictive. A false-stale or false-refusal finding names an input that must stop reading restrictive.
- **Impact**: a fixer following the rule cannot close that class of finding.
- **Recommendation**: add a carve-out for the input the finding itself shows was wrongly restricted, with the reason stated. Change the skill prose only; criterion 1's wording stays.
- **Priority**: P1

### MEDIUM Severity Issues (2)

**Issue: QA-2 — the task 345 history claim is false**
- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.376.bug.2.task-345-history-claim-false.md](./task.376.bug.2.task-345-history-claim-false.md)
- **Observation**: `skills/qa-fix/SKILL.md:887` says three cycles tightened the marker. Cycle 1 (`3358f5b71`) loosened it, cycle 2 (`7b5f4c1b5`) restored it, cycle 3 (`167ba187f`) stopped certifying.
- **Impact**: the rule's worked example teaches a history that did not happen.
- **Recommendation**: restate as the commits show. The task 323 sentence beside it also overstates "each fix" (gate 2's QA-4 and QA-5 were wrongly-restrictive).
- **Priority**: P2

**Issue: QA-3 — a third statement of the refute directive was missed**
- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.376.bug.3.shared-refute-description-omits-history-lookups.md](./task.376.bug.3.shared-refute-description-omits-history-lookups.md)
- **Observation**: `shared/resources/code-review-prompt.md:280` lists the identity-rule population without history lookups. The probe searched `identity rule` and the line says `identity-rule`.
- **Impact**: two statements of one directive now disagree.
- **Recommendation**: add the clause to the shared source, run `npm run bundle`, assert it in the existing shared-description test.
- **Priority**: P2

### LOW Severity Issues (2)

- **QA-4** `skills/qa-fix/SKILL.md:744`: "a qa-fix pass fast-forwarded onto commits someone else had pushed" is false. qa-fix 5 added an arm that would; gate 6 found it by reading (task.335 implementation report, line 144).
- **QA-5** `tests/identity-rule-probe.test.js:134`: the history-lookup assertion searches all of Step 3.5 (line 82: the whole refute block), so it passes with the clause moved. Measured above.

**Total Issues**: HIGH: 1, MEDIUM: 2, LOW: 2

---

## NFR Assessment

### Performance — PASS
No runtime code changes.

### Reliability — CONCERNS
The rule as written can stall a fix loop (QA-1).

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- The diff adds prose and tests. No predicate or classifier is added.

### Maintainability — CONCERNS
False worked examples (QA-2, QA-4) and a directive restated in two disagreeing forms (QA-3).

---

## Code Review

Anchor check: `ok` (CR-3 and CR-4 `unchecked-text`, they quote no line).

**Correctness bugs (7):**

- [high/high] `skills/qa-fix/SKILL.md:892` — CR-1, the costly-side row. Gate QA-1.
- [medium/high] `skills/qa-fix/SKILL.md:887` — CR-2, task 345 claim. Gate QA-2.
- [low/high] `skills/qa-fix/SKILL.md:744` — CR-3, task 335 claim. Gate QA-4.
- [low/medium] `skills/qa-fix/SKILL.md:744` — CR-4, "so the next gate checks each one" has no reader. Checked: `Recovery arms` appears nowhere in `qa-task` or `qa-story`. Advisory; reword to "so a reviewer can check each one".
- [low/medium] `skills/qa-fix/SKILL.md:886` — CR-5, "each fix turned a stale case current" overstated. Checked against task.323 gate 2. Advisory; fix with QA-2.
- [low/medium] `skills/qa-task/SKILL.md:637` — CR-6, the shared description omits history lookups. Confirmed by `git grep -i 'identity.rule'`. Gate QA-3.
- [low/high] `tests/identity-rule-probe.test.js:134` — CR-7, unscoped assertion. Gate QA-5.

**Cleanups (0).**

**Boundary**: `false`. Candidates checked: the diff adds prose, one assignment line and tests; no
function or fenced block that accepts or refuses anything is added.

---

## Regression Testing

- `tests/qa-fix-safe-direction.test.js`, `tests/identity-rule-probe.test.js`, `tests/qa-fix-structural-move.test.js`: 25/25 PASS.
- `npm run validate` for `qa-fix`, `qa-task`, `qa-story`: PASS.
- Full suite: the `ci:fast` run on the LAN server before the commit (10162 passed, 0 failed, 3 skipped).

---

## Documented Commands (Step 4b)

| File | Changed blocks | Executed | Refused as mutating |
| --- | --- | --- | --- |
| `skills/qa-fix/SKILL.md` | 1 (line 1255) | 0 | 1 (write redirection) |
| `skills/qa-task/SKILL.md` | 0 | 0 | 0 |
| `skills/qa-story/SKILL.md` | 0 | 0 | 0 |

- `changed-blocks-not-executed` on line 1255 (medium confidence): the committed render test runs
  that assignment and reads the result.
- With slots and variables bound, qa-fix has 3 runnable and 13 mutating blocks, under bash and zsh.
  Lines 1435 and 1475 exit 1. Both are unchanged blocks: 1435 refuses as designed with no body file;
  1475 ends on a test that is false on the normal path.

---

## Test Artifacts

### Files Reviewed
`skills/qa-fix/SKILL.md`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, the three test files, `CHANGELOG.md`.

### Test Commands Executed
```bash
command node --test tests/qa-fix-safe-direction.test.js tests/identity-rule-probe.test.js tests/qa-fix-structural-move.test.js
npm run validate -- skills/qa-fix/
npm run validate -- skills/qa-task/
npm run validate -- skills/qa-story/
```

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix QA-1, then QA-2 and QA-3.

### Short-term Actions (Non-Blocking)
1. Take CR-4 and CR-5 while editing the same lines.
2. File a bug for the task.375 recovery gap (observation #278).

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: one high-severity finding in the rule the task exists to add.
**Quality Score**: 80/100

**Deployment Recommendation**: BLOCKED

---

**QA Report**: co-located at `task.376.qa.1.qa-fix-fixes-in-the-safe-direction.md`
**Gate File**: co-located at `task.376.gate.1.qa-fix-fixes-in-the-safe-direction.yml`
**Next Steps**: `/qa-fix`
