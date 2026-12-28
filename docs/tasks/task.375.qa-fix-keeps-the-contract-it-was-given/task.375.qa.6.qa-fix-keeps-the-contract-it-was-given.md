# QA Report: Task 375 - qa-fix keeps the contract it was given

**Task**: [Link to task document](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate File**: [task.375.gate.6.qa-fix-keeps-the-contract-it-was-given.yml](./task.375.gate.6.qa-fix-keeps-the-contract-it-was-given.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: CONCERNS

---

## Executive Summary

The 14 edits the owner approved are in, and no test or criterion changed. The work item still states some of the old, wider promises. QA also reproduced a small defect in the test wrapper that earlier probes missed.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools, one read-only code reviewer, and one read-only audit of the work item against the shipped code.

CI on ebad0c176ef7: head mismatch (PR head e91246d1e11e). The fix commit is documentation only and is not pushed yet.

Re-review scope: files changed since gate 5 (head 170f0aee5bb6; 11 files) — default

Diff review: code review (the branch holds code).

Step 4b: the snippet engine classifies the three changed blocks in `skills/qa-fix/SKILL.md` as mutating and runs none; it reports `zero-blocks-executed` for the file. `skills/qa-fix/SKILL.md` has not changed since gate 5.

---

## Re-Review Context

| Previous finding | Status |
| --- | --- |
| T375-CR5-1 (rollback check names one script) | FIXED in qa-fix cycle 5 |

## New Findings This Cycle

- **[medium]** the work item — old promises still stated (T375-CR6-1) → owner decides between correcting the sentences and declaring the document a plan record.
- **[low]** `shared/resources/run-with-untracked-visible.sh:112` — directory passed to git without `--literal-pathspecs` (T375-CR6-2) → add the flag and a test.

---

## Implementation Verification

Phases 1 to 6 verified in earlier cycles; no code or test changed since gate 5.

---

## Success Criteria Verification

Grades are in the gate. Criteria 14 and 15 wait for CI. The audit notes that criterion 9 says the script accepts a continuation-line note, while a note placed above an existing indented line is refused. Its text is the owner's to change.

---

## Breaking Changes Validation

The work item records none that need a migration.

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: The work item states more than shipped (T375-CR6-1)**

- **Severity**: MEDIUM
- **Category**: Quality
- **Observation**: the frontmatter description says a claim is narrowed everywhere it is stated and the artifacts are never left staged. The audit marked about thirty further sentences as differing from the shipped behaviour and about fifteen more as borderline. Lines it named: 30, 34, 36, 37, 40, 57, 58, 60, 84, 86, 87, 88, 90, 114, 132, 157, 175, 178, 220, 242, 248, 279, 340, 354, 380, 396 and 501.
- **Impact**: a reader of the task document, or of its tracker card, gets a wider promise than the skill keeps. No behaviour is affected.
- **Recommendation**: one note at the top saying the document records the plan and the shipped skill and scripts override it, plus a corrected description. Correcting every sentence has not converged over three reviews.
- **Priority**: P2

### LOW Severity Issues (1)

T375-CR6-2. Reproduction: in an empty repository with one commit, make a directory named `:(top)` holding one file and a second file outside it, then run the wrapper on `:(top)` with the command `git diff --cached --name-only`. Both files are listed. The control, a directory named `item`, lists only its own file. After the run both are untracked again. No directory under `docs/tasks`, `docs/bugs` or `docs/prd` has such a name. A limit of the earlier probe: its `:(top)` case had no such directory, so the wrapper refused it before reaching git.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS

The gate runs once, through the wrapper.

### Reliability — PASS

No script changed since gate 4.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 48
- Both scripts engage under bash and zsh; none escaped.

### Maintainability — CONCERNS

The work item differs from the shipped behaviour in places.

---

## Code Review

**Correctness bugs (2):**

- [medium/high] `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:5` — old promises left in the description and at the rollback trigger → qualify each. Promoted to T375-CR6-1.
- [low/medium] `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa.5.security.wrapper-cases.json:19` — the pathspec-magic probe never reaches git → give it a fixture. Following it up found T375-CR6-2.

**Cleanups (0):** none.

No mutation proof: no code or test was fixed this cycle.

---

## Regression Testing

The full project gate passed on this commit: 10,143 tests, 10,140 pass, 0 fail, 3 skipped. PASS.

---

## Test Artifacts

### Files Reviewed

The work item, the 11 files changed since gate 5, and the two scripts.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 75
command node --test tests/qa-fix-contract.test.js tests/qa-fix-criteria-evidence.test.js
npm run validate -- skills/qa-fix/
```

The probe commands and cases are in the run record `task.375.qa.6.security.run.json` beside this report.

---

## Recommendations

### Immediate Actions (Blocking)

1. Owner decision on T375-CR6-1.

### Short-term Actions (Non-Blocking)

1. Fix T375-CR6-2.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium finding is open.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T375-CR6-1 decided and T375-CR6-2 fixed.
