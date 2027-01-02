# QA Report: Task 395 - The readiness step checks what the PR will hold

**Task**: [Link to task document](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Gate File**: [task.395.gate.7.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.7.readiness-checks-what-the-pr-will-hold.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2027-01-02
**Testing Completed**: 2027-01-02
**Gate Status**: PASS

---

## Executive Summary

The six findings of cycle 6 are fixed, each checked again in bash and zsh where it can be run. The review of the
fixes found one low problem in the resume table. It repeats a comment and two signals, and in a `develop-bug` run
it can leave small fixes uncommitted in the working tree, with a warning.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Finding of cycle 6 | Status | Evidence |
| ------------------ | ------ | -------- |
| T395-CR6-1 (medium, bug 14) | ✅ FIXED | the guard stops and names `mine/create-pr`; test `step-4-leak-check.test.mjs:1105`; probe |
| T395-CR6-2 (medium, bug 15) | ✅ FIXED | after the re-entry the report holds 1 entry of 1 recorded, so the PASS is not counted and the run matches "mid-loop", `develop-pipeline-resume-contract.md:543`. Read from the contract: no resume was run |
| T395-CR6-3 (low) | ✅ FIXED | the guard stops and names `common/new.md`; same test; probe |
| T395-CR6-4 (low) | ✅ FIXED | the run goes on; test `step-4-leak-check.test.mjs:1136`; probe |
| T395-CR6-5 (low) | ✅ FIXED | the run goes on; same test; probe |
| T395-CR6-6 (low) | ✅ FIXED | the run goes on; same test; probe |

Re-review scope: files changed since gate 6 (head a71b0c3b27ef; 34 files) — default

---

## New Findings This Cycle

- **[low]** `shared/resources/develop-pipeline-resume-contract.md:545` (T395-CR7-1) — the row also matches a run that went back to the loop from Step 7 with its PR open, and passed again → tell the two states apart.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1136)

### Testing Approach

- [x] Automated Testing (unit, integration)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools, plus one independent read-only reviewer for the diff (1044 s by its completion notice). It says it
read the patch in full and ran 13 hold and restore layouts in scratch repositories. Diff review: code review.

CI on 114de887e29d: green

Step 4b: no fenced block changed since gate 6, so the snippet engine had nothing to run.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: The record rule | PASS | Verified | |
| Phase 2: The untracked reason | PASS | Verified | |
| Phase 3: The pipelines act on it | PASS | Verified | one low finding, in the resume table |
| Phase 4: Docs and bundles | PASS | Verified | the develop skills, `qa-task` and `review-pr` pass `validate` |

**Overall Phase Completion**: 4/4 phases passed.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Non-record file gives `unreviewed-commits` | PASS | test `pr-readiness.test.mjs:501`; probe |
| 2 | Records give `ready` | PASS | test `pr-readiness.test.mjs:516`; probe |
| 3 | Untracked file gives `untracked-files`, no command runs | PASS | test `pr-readiness.test.mjs:576`; probe |
| 4 | The table says what to do, and to restore on every exit | PASS | `develop-pipeline-step-4-create-pr.md:218` |
| 5 | Files of a second guard run are restored | PASS | test `step-4-leak-check.test.mjs:239`, bash and zsh |
| 6 | Each command runs once | PASS | test `pr-readiness.test.mjs:914` |
| 7 | A path is judged by its name alone | PASS | test `pr-readiness.test.mjs:531` |
| 8 | Each new behaviour is mutation-proved | PASS | the table below, and those in QA reports 1 to 6 |
| 9 | CI is green on the PR head | DEFERRED-CI | green at this head; `/finalise` reads the final one |
| 10 | Both breaking changes are in the changelog | PASS | `CHANGELOG.md:9`, `CHANGELOG.md:16` |
| 11 | `configuration.md` states both rules | PASS | `configuration.md:529`, `configuration.md:534` |

`criteria-drift`: clean against the reviewed document. `changelog-cites.sh`: cites (task 395).

### Mutation proofs of the cycle 6 fixes

19 mutants ran on scratch copies of the content that was committed, and the control was green. Every mutant turns
at least one committed test red.

| Reverted | Mutants | Outcome |
| -------- | ------- | ------- |
| The stop itself, and following a path link by link | 8 | covered |
| The walk: where it starts, directories, link ends, held entries, the project, each directory once | 9 | covered |
| A circular entry reads as leading nowhere | 1 | covered |
| Where `.claude/state` leads stays in the tree | 1 | covered |

The resume rule is an instruction, so it has no test.

---

## Breaking Changes Validation

### Breaking Change: an untracked file stops the PR when a command is configured

Documented: Yes. Migration Path Provided: Yes. Migration Tested: Yes, all three ways out.

### Breaking Change: code in the work item's directory needs review under `openPr: late`

Documented: Yes. Migration Path Provided: Yes, nothing to change. Migration Tested: N/A.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (0)

None.

### LOW Severity Issues (1)

T395-CR7-1, as listed under New Findings This Cycle.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS

Each configured command runs once. A hold is one rename for each path. The walk reads each directory once.

### Reliability — PASS

The guard stops before a skill goes out of reach, and a run that owes a verify goes back to the loop.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 66
- **Escaped**: 0
- `boundary: true`. Three controls ran, each verdict `engages`: `pr-readiness.sh` (12 cases, bash and zsh),
  `step4-hold.js hold` (30) and `step4-hold.js restore` (12). Six `hold` cases are new, for cycle 6's fixes.
- `boundary_signals`: none in the criteria.

### Maintainability — PASS

One walk replaces a rule for each layout, and the resume contract says once when a `develop-bug` PASS counts.

---

## Code Review

One finding, with a verified anchor.

**Correctness bugs (1):**

- [low/medium] `shared/resources/develop-pipeline-resume-contract.md:545` (CR-1) — after `reenter-verify-after-finalise.sh` and one more PASS, the lock reads step 5 with `pr_url` set, and 2 entries of 1 recorded: the row matches, although the steps after the PR ran before. Control: before that PASS, 1 of 1, no counted PASS. Origin: code review, state reproduced by QA. What a resume then does is read from the contract: it repeats the `in-review` and `ready-for-merge` signals and the summary comment. A `develop-bug` run also skips the commit of the non-blocking fixes its last cycle applied. Step 8 commits the bug's directory only, so a fix elsewhere stays in the working tree, the PR does not hold it, and check 5 prints a warning. It is low because it needs a stop between that PASS and Step 7, and nothing blocking is left out. The row on `develop` asks for an empty `pr_url`, so it does not match.

**Cleanups (0):** none.

---

## Regression Testing

PASS. The fast gate on the content of `114de887e` ran on the LAN server: 10524 tests, 10521 passed, 0
failed, 3 skipped. Only the implementation report was edited after it.

---

## Test Artifacts

### Files Reviewed

The 34 files changed since gate 6, as they differ from `develop`, the bundled copies excepted.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60
npm run validate -- skills/develop-bug/
npm run validate -- skills/develop-story/
npm run validate -- skills/develop-task/
```

The probe's commands, cases and verdicts are in `task.395.qa.7.security.run.json`.

### Coverage Report

Not measured: the repository has no coverage command.

---

## Recommendations

### Immediate Actions

None.

### Future

1. T395-CR7-1 (low): tell a run that went back to the loop from one that stopped after opening its PR.
2. T395-CR4-1 (high, the same on `develop`): file a general bug, the pre-flight guard holds the project's own
   configuration. The owner agreed to it.
3. T395-CR5-4 (low, the same on `develop`): check 5 of Step 8 skips a link that leads nowhere.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: No high or medium finding. One low finding is open.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**Next Steps**: the PR review (5c).
