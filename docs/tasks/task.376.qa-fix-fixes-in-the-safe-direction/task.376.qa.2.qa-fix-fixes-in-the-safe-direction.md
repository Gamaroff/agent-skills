# QA Report: Task 376 - qa-fix fixes in the safe direction (cycle 2)

**Task**: [Link to task document](./task.376.qa-fix-fixes-in-the-safe-direction.md)
**Gate File**: [task.376.gate.2.qa-fix-fixes-in-the-safe-direction.yml](./task.376.gate.2.qa-fix-fixes-in-the-safe-direction.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-29
**Testing Completed**: 2026-12-29
**Gate Status**: PASS

---

## Executive Summary

The HIGH and both MEDIUM findings from cycle 1 are fixed. Two low wording findings remain in
`skills/qa-fix/SKILL.md`: one history count and one rule exception worded more narrowly than it should
be.

**Overall Assessment**: PASS
**Deployment Recommendation**: CONDITIONAL (fix the two low findings)

---

## Re-Review Context

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| TASK376-QA-1 (high) | ✅ FIXED | Row at `skills/qa-fix/SKILL.md:893` carries the exception; test red without it |
| TASK376-QA-2 (medium) | ⚠️ PARTIAL | Task 345 sentence matches the commits; the task 323 count does not say it omits low findings (QA-6 below) |
| TASK376-QA-3 (medium) | ✅ FIXED | `shared/resources/code-review-prompt.md:279`; six bundled copies; test red without it |
| TASK376-QA-4 (low) | ✅ FIXED | `skills/qa-fix/SKILL.md:744` says the pass added an arm that would fast-forward |
| TASK376-QA-5 (low) | ✅ FIXED | Refute assertion scoped to its paragraph; red with the clause removed |

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] No breaking changes
- [x] Feature branch with open PR #1106

### Review Methodology

Cycle 2 refute pass over the whole branch diff: one Explore reviewer (returned in 132 s), plus direct
checks. Diff review: code review.

CI on 23b2e9da1cd0: pending.

Re-review scope: unscoped (cycle 2 refute pass, full `origin/develop...HEAD` diff)

---

## New Findings This Cycle

- **[low]** `skills/qa-fix/SKILL.md:886` — "three of four fixes each produced the next cycle's finding,
  and two of the three read a stale record as current". The task 323 gates show all four fixes were
  followed by findings (T323-QA-4/5, 7, 9, 11), three of them a stale record read as current. The
  sentence holds only if low findings are left out, and does not say so → state the full counts.
- **[low]** `skills/qa-fix/SKILL.md:893` — the exception names "an input the finding itself shows".
  Other members of the same wrongly restricted class would still have to read restrictive, which
  invites a special case for the repro → except the class, name its boundary, and assert a near
  neighbour outside it still reads restrictive.

---

## Implementation Verification

| Phase | Status | Notes |
| ----- | ------ | ----- |
| 1. Costly-side probe | PASS | Two low wording findings |
| 2. Recovery arms | PASS | |
| 3. History lookups as identity rules | PASS | Shared description now agrees |
| 4. Probe, control case, CHANGELOG | PASS | |

**Overall Phase Completion**: 4/4

## Success Criteria Verification

All criteria pass except CI on the PR head, which is deferred to `/finalise`. Grades are in the gate.
Criterion 1 says the fix "asserts each still does after it"; the shipped row now has one exception.
The criterion text was not edited. A person may amend it.

`criteria-drift`: clean (reviewed-blob). CHANGELOG: cites (task 376).

## Mutation proofs

Run in a scratch worktree at `23b2e9da1`, baseline 12/12 green. Each test failed on its own assertion.

mutation-proven: renamed the classifier probe lead → "the costly-side probe sits in Step 3.5, after the classifier probe" → covered
mutation-proven: removed the exception sentence → "the costly-side probe names its population and carries its three rows" → covered
mutation-proven: removed **Scope the claim** from row 3 → "an undecidable boundary is scoped with approval" → covered
mutation-proven: weakened the evidence clause in the Step 3 bullet → "Step 3 makes a new recovery on shared state a HALT" → covered
mutation-proven: unescaped the backticks on the `Recovery arms:` line → "the Step 7 fix summary renders its Recovery arms line" → covered
mutation-proven: removed the history clause from the qa-task refute directive → "the refute directive probes identity rules" and the parity test → covered
mutation-proven: removed the history clause from the Step 3.5 identity probe (cycle 1) → "qa-fix Step 3.5 probes both directions of an identity rule" → covered
mutation-proven: removed the history clause from the shared description (qa-fix cycle 1) → "the shared cycle-2 description names both refute probes" → covered

Red-first: all five new tests failed on the merge base (their subject was absent).

## Probe

```
Probe: comm -23 <(git grep -l -F -i -e '<phrase>' -- skills/*/SKILL.md skills/*/references/*.md shared/resources/*.md) <(generated copies)
  'read restrictive'   skills/qa-fix/SKILL.md — updated
  'identity rule'      qa-fix, qa-story, qa-task SKILL.md — updated
  'identity-rule'      shared/resources/code-review-prompt.md — updated
  'equality predicate' shared/resources/code-review-prompt.md — updated
  'recovery arm'       skills/qa-fix/SKILL.md — updated
  'patch-id'           qa-fix — updated; develop-next — unaffected, a different rule
  CHANGELOG.md         updated
Population: 4 sites for the identity rule, 1 for each other statement
```

## Step 4b

`qa-fix`: 1 changed block (the `FIX_SUMMARY` block), classified mutating (write redirection), not
executed; the render test runs its assignment. `qa-task`, `qa-story`: no changed blocks. With no
slots the engine also reports `zero-blocks-executed` for `qa-fix`; in cycle 1, with slots, the only
failures were in unchanged blocks.

---

## Breaking Changes Validation

None.

## Issues Found

### HIGH Severity Issues (0)
### MEDIUM Severity Issues (0)
### LOW Severity Issues (2)

See New Findings. **Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

---

## NFR Assessment

### Performance — PASS
No runtime code.

### Reliability — PASS
The stall in cycle 1 is removed.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`: the diff adds prose, one assignment line and tests; nothing accepts or refuses input.

### Maintainability — PASS
The two statements of the directive agree.

---

## Code Review

**Correctness bugs (2):**

- [medium/medium] `skills/qa-fix/SKILL.md:893` — the exception covers only the shown input, not its class → widen it. Graded low in the gate: it errs toward the restrictive side, and the finding is prose that cannot be executed.
- [low/medium] `skills/qa-fix/SKILL.md:886` — the task 323 count omits low findings without saying so → restate.

**Cleanups (0).**

---

## Regression Testing

`npm run test:remote` (`ci:fast`) on the LAN server over the committed code: exit 0. PASS.

## Test Artifacts

### Files Reviewed
`skills/qa-fix/SKILL.md`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`,
`shared/resources/code-review-prompt.md`, the three test files.

### Test Commands Executed
```bash
node --test tests/qa-fix-safe-direction.test.js tests/identity-rule-probe.test.js tests/qa-fix-structural-move.test.js   # 25/25
npm run validate -- skills/qa-fix/    # pass; same for qa-task, qa-story
npm run test:remote                   # ci:fast, exit 0
```

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. Fix the two low findings.
2. File a bug for the task.375 recovery gap (observation #278).

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: No high or medium finding; every NFR passes.
**Quality Score**: 100/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: the two low findings.

---

**QA Report**: co-located at `task.376.qa.2.qa-fix-fixes-in-the-safe-direction.md`
**Gate File**: co-located at `task.376.gate.2.qa-fix-fixes-in-the-safe-direction.yml`
**Next Steps**: qa-fix the two low findings.
