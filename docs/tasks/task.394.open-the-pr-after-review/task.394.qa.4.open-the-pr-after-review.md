# QA Report: Task 394 - Pipelines can open the PR after the review loop (cycle 4)

**Task**: [Link to task document](./task.394.open-the-pr-after-review.md)
**Gate File**: [task.394.gate.4.open-the-pr-after-review.yml](./task.394.gate.4.open-the-pr-after-review.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: FAIL

---

## Executive Summary

The three cycle 3 findings are fixed. The review of the whole change found one new high finding and two medium ones, all reproduced in throwaway clones.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Finding | Bug | Status | Evidence |
| --- | --- | --- | --- |
| T394-C3-CR-1, resume during the extra review | bug.13 | ✅ FIXED | `reviewed_head` is gone; the tree comparison holds the answer. No executed document names it |
| T394-C3-CR-2, merge after the review | bug.14 | ✅ FIXED | `pr-readiness.test.mjs` side-branch and merge-edit tests; mutations turn them red |
| T394-C3-CR-3, base rename hides overlap | bug.15 | ✅ FIXED | `--no-renames` test; mutation turns it red |
| Fix after a readiness halt never reviewed | bug.9 | ✅ FIXED | Any commit after the reviewed one is compared |

## New Findings This Cycle

- **[HIGH]** `develop-bug-step-5-6-verify-loop.md:85`: a fix applied on a passing verify is left unstaged (bug.16).
- **[MEDIUM]** `pr-readiness.sh`: a command that changes the branch still gives `ready` (bug.17).
- **[MEDIUM]** `pr-readiness.sh`: an untracked file in a scoped directory reaches the PR (bug.18).
- **[LOW]** `pr-readiness.sh`: a `#` line inside a fence in the Notes cuts the verification block.

---

## Testing Scope

### Testing Approach

- [x] Automated testing (unit, integration)
- [x] Security review (boundary probe)
- [x] Code review (independent reviewer, then reproduction)

### Review Methodology

Direct tools plus one reviewer subagent. Safety re-probe: the last gate failed on boundary findings, so the review was not narrowed to the fixes. Diff review: code review, whole branch diff without the generated `references/` copies and the work item's records.

CI on ea8ed0a0c10a: pending

The full suite was not re-run this cycle. It last ran remotely on this code before commit `ea8ed0a0c`: 10,358 tests, 0 failed.

Step 4b: no changed block was executed by the engine. The readiness blocks are run by `open-pr-late-wiring.test.mjs`.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1 Readiness step | CONCERNS | bug.17, bug.18 |
| 2 Configuration | PASS | |
| 3 Late pushes and PR | PASS | |
| 4 Bug pipeline | CONCERNS | bug.16 |
| 5 Documentation | PASS | |

**Overall Phase Completion**: 3/5 phases passed

---

## Success Criteria Verification

Criteria 1 to 7, 9, 10 and 11 pass. Criterion 8 (`ci:fast`, `lint:shell`, `bundle:check`) is deferred to CI. Grades and citations are in the gate. Criterion 4 gained one exception, approved by Lorien Gamaroff.

## Breaking Changes Validation

None. With no new keys the step order is unchanged.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: A fix applied on a passing verify is left unstaged**
- **Bug Report**: [task.394.bug.16](./task.394.bug.16.unstaged-verify-fix-costs-a-second-verify.md)

### MEDIUM Severity Issues (2)

- [task.394.bug.17](./task.394.bug.17.command-changes-after-the-checks-still-ready.md)
- [task.394.bug.18](./task.394.bug.18.untracked-file-in-a-scoped-directory.md)

### LOW Severity Issues (1)

A `# ` line inside a fence, such as TAP output in the Notes, makes a passing bug run answer `no-passing-review`.

**Total Issues**: HIGH: 1, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
No new unbounded loop. The configured commands still have no timeout.

### Reliability — CONCERNS
One wasted verify on a clean bug run, and two routes for unreviewed content.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 44 (0 escaped)
- The corpus covers the `--base` name only.

### Maintainability — PASS
10 mutations of the comparison rules each turn a test red; the unmutated copy is green.

---

## Code Review

Reviewer findings, confidence as returned. It could not create files, so QA did the reproductions.

**Correctness bugs (8):**
- [high/medium] `develop-bug-step-5-6-verify-loop.md:85` — reproduced: unstaged fix gives `dirty-tree`, then `unreviewed-commits`. Control: staged fix gives `ready`. In the gate.
- [medium/high] `pr-readiness.sh:357` — reproduced three ways; control with a silent command is clean. In the gate.
- [medium/medium] `pr-readiness.sh:231` — reproduced; control committed file gives `unreviewed-commits`. In the gate.
- [low/high] `pr-readiness.sh:161` — reproduced; control without the `#` line gives `ready`. In the gate.
- [low/medium] `pr-readiness.sh:159` — sibling artefacts are read as bug reports; errs toward a halt. Advisory.
- [low/medium] `develop-bug-step-5-6-verify-loop.md:35` — "commits and pushes nothing" can be misread. Advisory.
- [low/medium] `develop-pipeline-step-4-create-pr.md:259` — prints HALT for `unreviewed-commits`. Advisory.
- [low/medium] `pr-readiness.sh:128` — no lock reads as early. Advisory.

**Cleanups (0).**

mutation-proven: ten comparison rules in `pr-readiness.sh`, on a scratch copy → at least one test red for each → covered

---

## Regression Testing

`pr-readiness`, `push-policy`, `stale-snapshot-delete` and the late-wiring tests: 172/172. `bundle:check`: 130 skills, 0 problems. `validate`: the 11 changed skills pass.

---

## Test Artifacts

### Test Commands Executed
```bash
TMPDIR=/tmp command node --test shared/resources/tests/pr-readiness.test.mjs shared/resources/tests/push-policy.test.mjs shared/resources/tests/stale-snapshot-delete.test.mjs evals/shared/tests/open-pr-late-wiring.test.mjs
npm run bundle:check
npm run validate -- skills/{each changed skill}/
```

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix bug.16, bug.17 and bug.18.

### Short-term Actions (Non-Blocking)
1. The advisory items above.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: one high finding.
**Quality Score**: 90/100

**Deployment Recommendation**: BLOCKED

---

**Next Steps**: qa-fix cycle 4, then the last gate.
