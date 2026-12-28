# QA Report: Task 375 - qa-fix keeps the contract it was given (cycle 8)

**Task**: [Link to task document](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate File**: [task.375.gate.8.qa-fix-keeps-the-contract-it-was-given.yml](./task.375.gate.8.qa-fix-keeps-the-contract-it-was-given.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: PASS

---

## Executive Summary

The cycle 7 commit corrects the work item sentences that overstated what shipped. No code changed
since gate 7. One low finding remains: a clause added in cycle 7 is wider than the wrapper.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools, one read-only code reviewer on the diff of the work item and bug 12 since gate 7.

Re-review scope: files changed since gate 7 (head 06af36c1f0ad; the work item, bug 12, and the QA
artifacts of cycle 7) — default.

Diff review: code review (the branch change set holds code). Reviewer duration: 446 s.

CI on d2198a0d9689: head mismatch (the pull request head is ac0bccb41; the cycle 7 commit is held by
the push policy and rides the next push).

Step 4b: the three changed blocks in `skills/qa-fix/SKILL.md` are classified as mutating and none
runs in the snippet engine; the committed tests run them. With its variables bound, one unchanged
block (the tracker-comment input block, line 1447) exits 1 in bash and zsh; it ends with a test
that is false on the ordinary path, and `develop` has the same line.

## Re-Review Context

| Previous finding | Status | Evidence |
|---|---|---|
| T375-CR6-1 (medium): lines 100, 148 and 190 overstate or misstate | ✅ FIXED | The three lines were corrected, with the further lines a full read-only audit found |

## New Findings This Cycle

- **[low]** `task.375.qa-fix-keeps-the-contract-it-was-given.md:243` — the clause "so a file a killed
  run's record names is not kept" is wider than the wrapper: it returns a recorded file only while
  it is still staged as new → narrow the clause.

Searched: the diff of the work item and bug 12 since gate 7, each changed claim against the two
scripts, their tests, `skills/qa-fix/SKILL.md` and the loop document.

## Implementation Verification

| Phase | Status | Notes |
|---|---|---|
| Phases 1 to 6 | PASS | No code changed since gate 7 |

## Success Criteria Verification

The grades are in the gate's `criteria_grades`. They are unchanged from gate 7: no code, test or
criterion changed since. Criterion 9 reads as `reworded`, approved by Lorien Gamaroff. Criteria 14
and 15 stay `DEFERRED-CI`.

## Breaking Changes Validation

The task's breaking-changes section says none. It was read against the skill and is accurate.

## Issues Found

### LOW Severity Issues (1)

- **T375-CR8-1** — line 243, above. No bug file.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

## NFR Assessment

### Performance — PASS

The gate runs once, through the wrapper. Unchanged.

### Reliability — PASS

Only documents changed since gate 7. The two low findings gate 4 carried stay in Deferred Work.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 48 (32 for the Step 5a script, 16 for the wrapper), escaped 0

### Maintainability — PASS

T375-CR6-1 is fixed. One low wording finding and a repeated rollback step remain.

## Code Review

**Correctness bugs (1):**

- [low/high] `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:243` — the killed-run clause is too wide → narrow it. Promoted to the gate as T375-CR8-1 (`code_review_blocking=true`). The committed test "a killed run's file that was committed since keeps its staged edit" is the control.

**Cleanups (1):**

- `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:387` — rollback step 3 repeats the `bundle:check` of step 2 → drop one.

mutation-proven: no code fix was made this cycle → none → not-run

## Regression Testing

Full suite on the LAN server over the tree committed as d2198a0d9: 10,145 tests, 10,142 pass, 0 fail,
3 skipped — PASS. `npm run validate -- skills/qa-fix/` and `npm run bundle:check` pass.

## Test Artifacts

### Files Reviewed

- the work item and bug 12
- `shared/resources/run-with-untracked-visible.sh`, `shared/resources/criterion-evidence-shape.sh`
- `skills/qa-fix/SKILL.md`

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 75
npm run validate -- skills/qa-fix/
npm run bundle:check
node .agents/skills/qa-task/references/security-probe.mjs   # both scripts, shell-argv
node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/qa-fix/SKILL.md
```

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. Narrow the clause on line 243 and drop the repeated rollback step.

## Final Assessment

**Gate Status**: PASS
**Rationale**: no high or medium finding; no NFR concern.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.375.qa.8.qa-fix-keeps-the-contract-it-was-given.md`
**Gate File**: co-located at `task.375.gate.8.qa-fix-keeps-the-contract-it-was-given.yml`
**Next Steps**: PR review
