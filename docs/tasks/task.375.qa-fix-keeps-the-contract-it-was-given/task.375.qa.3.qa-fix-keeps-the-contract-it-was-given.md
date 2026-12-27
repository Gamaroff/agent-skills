# QA Report: Task 375 - qa-fix keeps the contract it was given

**Task**: [task.375](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate File**: [task.375.gate.3](./task.375.gate.3.qa-fix-keeps-the-contract-it-was-given.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: CONCERNS

---

## Executive Summary

All five cycle 2 findings are fixed. One new medium defect: when the gated command deletes one
intent-to-add file, the wrapper leaves the others plain untracked and reports the wrong thing. One
low test gap: the wrapper's root-relative listing is held by no test.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1103)

### Testing Approach

- [x] Automated testing (unit)
- [x] Mutation testing
- [x] Security review (probes executed)
- [x] Code review

### Review Methodology

Direct tools plus one read-only code review subagent (273 s).

Re-review scope: files changed since gate 2 (head 329257dfc5e8; 30 files) — default

Diff review: code review.

CI on 26c37a35e18b: pending

Step 4b: `skills/qa-fix/SKILL.md` — 16 bash blocks, none runnable (3 placeholder, 13 mutating); 3
changed blocks, all mutating, none executed. The wrapper and Step 5a blocks are run by
`tests/qa-fix-contract.test.js` and `tests/qa-fix-criteria-evidence.test.js`.
`shared/resources/develop-pipeline-step-5-6-qa-loop.md` — no changed block.

---

## Re-Review Context

| Finding | Cycle 2 severity | Now | Evidence |
| --- | --- | --- | --- |
| T375-CR2-1 nothing records the chosen step | medium | ✅ FIXED | the step doc says the user names it in reply to the halt or with the resume request; removing that sentence turns the contract test red |
| T375-CR2-2 killed gate leaves files staged | medium | ✅ FIXED | killed-run tests; disabling recovery, the staged-as-new filter or the live-process check each turns a test red |
| T375-CR2-4 evidence above a note refused | medium | ✅ FIXED | restoring the old refusal message turns "evidence above an existing note" red |
| T375-CR2-5 escalation claim | low | ✅ FIXED | Step 2b now says the finding can keep the loop running until the limit escalates |
| T375-CR2-7 slot repeated in a comment | low | ✅ FIXED | putting the braces back turns "a two-line gate runs each line once" red |
| CR-3 gate command and fallback (advisory) | — | ✅ FIXED | Step 4 names `develop.fastGateCommand`, else lint and test |
| CR-6 approved-rewording wording (advisory) | — | ✅ FIXED | Step 3 and Step 5 now point at Step 2a |

**A labelling error in the cycle 2 fix summary.** The PR comment gave `CR-3` to the root-relative
listing and `CR-6` to the gate command. In cycle 2's report, CR-3 is the gate command and CR-6 is
the approved-rewording wording. Both were fixed; the root-relative listing is part of the wrapper
rewrite and answers no finding.

## New Findings This Cycle

- **[medium]** `shared/resources/run-with-untracked-visible.sh:53` — a deleted intent-to-add file
  makes `git add -N` fail for the whole list → leave deleted files out of the list, and add a test.
- **[low]** `shared/resources/tests/run-with-untracked-visible.test.mjs:72` — no test runs the
  wrapper from a subdirectory, so removing `--full-name` leaves all 30 passing → add one.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: criterion conflicts and re-read | PASS | Verified | unchanged triggers |
| Phase 2: approved options | PASS | Verified | |
| Phase 3: approved narrowing | PASS | Verified | |
| Phase 4: criterion evidence and Step 5a | PASS | Verified | |
| Phase 5: gate wrapper | CONCERNS | Partial | T375-CR3-1 |
| Phase 6: docs and bundle | PASS | Verified | `bundle:check` clean |

**Overall Phase Completion**: 6/6 delivered, 1 with a concern.

---

## Success Criteria Verification

The per-criterion grades are in the gate's `criteria_grades`. Criteria 14 and 15 wait on CI.

**Criteria 2, 4, 6 and 8 (replays).** Carried from cycle 2's report. Since then Step 2a is
unchanged, and Steps 2b and 3 changed only the sentence after their rule, not a trigger.

**Criterion 11, re-run on this head.** Cycle 2 rewrote the wrapper, so all nine mutations of the
Testing Strategy table were run again, each as a copy over the tracked file in a scratch worktree.

| Mutation | Named test | Result |
| --- | --- | --- |
| Drop the `trap` | "`git diff --stat HEAD` prints nothing after the run" | red |
| Drop the `git add` | "listed during the run" | red |
| `git add -N` in place of `git add` | "a fragment link into an untracked bug report resolves" | red |
| Reset every path | "a file already staged stays staged" | red |
| Exit 0 regardless | "the command's exit status is the script's" | red |
| Step 5a allows `reworded` | "evidence on the criterion line → exit 1" | red |
| Step 5a ignores `approved` | "approved rewording → exit 0" | red |
| Step 5a passes every `no-criteria` answer | "a removed criteria section → exit 1" | red |
| Drop the empty-list guard | "with nothing untracked, a staged file stays staged" | red |

**CHANGELOG**: cites task 375.

**Criteria drift**: clean against the reviewed text.

---

## Breaking Changes Validation

None. The changes are skill text and two scripts.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (1)

**Issue: A deleted intent-to-add file strands the others (T375-CR3-1)**

- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.375.bug.11](./task.375.bug.11.deleted-intent-to-add-file-strands-the-others.md)
- **Observation**: the run exits 3, prints that both files are still staged, and the surviving file
  is plain untracked
- **Impact**: a passing gate reads as failed, and an intent-to-add mark is lost
- **Recommendation**: filter the list by existence in the restore path
- **Priority**: P1

### LOW Severity Issues (1)

**T375-CR3-2** — the root-relative listing is held by no test. With `--full-name` and
`diff.relative=false` removed, the suite passes 30 of 30, while a run from a subdirectory exits 2
with `pathspec 'item/q.md' did not match any files`.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS

The gate still runs once, through the wrapper.

### Reliability — CONCERNS

T375-CR3-1.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 48, escaped 0, both scripts under bash and zsh
- Boundary: yes — `criterion-evidence-shape.sh` refuses an edit, and the wrapper refuses a
  directory it cannot list.

### Maintainability — PASS

The rules agree with each other. One test gap, rated low.

---

## Code Review

Diff review: code review, over the files changed since gate 2.

**Correctness bugs (2 from the reviewer).** Both anchors checked `ok`.

- [medium/high] `shared/resources/run-with-untracked-visible.sh:53` — a failed `add -N` batch
  (T375-CR3-1)
- [low/low] `skills/qa-fix/SKILL.md:1045` — a killed gate that is not rerun leaves the files
  staged at step 0 (CR-2; advisory: qa-fix iterates its gate until it passes, and each run recovers
  first)

**Reproduction of T375-CR3-1** (origin: code-review, reproduced by QA):

```
$ bash run-with-untracked-visible.sh item -- rm item/one.md
fatal: pathspec 'item/one.md' did not match any files
run-with-untracked-visible: could not return these files; they are still staged:
exit=3
?? item/two.md
```

Control: `-- true` leaves both files intent-to-add and exits 0. The script does not exist on the
base branch, so the defect is this change's.

**Cleanups (0).**

mutation-proven: recovery call disabled → "the next run returns what a killed run left staged" → covered
mutation-proven: staged-as-new filter removed → "a killed run's file that was committed since keeps its staged edit" → covered
mutation-proven: live-process check removed → "a running wrapper's record is not taken for a killed one" → covered
mutation-proven: braces back in the gate comment → "a two-line gate runs each line once" → covered
mutation-proven: old refusal message in the bundled script → "evidence above an existing note" → covered
mutation-proven: the "no prompt offers" sentence removed → "the QA loop passes the approved text to qa-fix on a re-entry" → covered
mutation-proven: `--full-name` and `diff.relative=false` removed → none → no-red-untested

---

## Regression Testing

| Area | Result |
| --- | --- |
| Full gate on the LAN server, on the tree committed as `26c37a35e` | PASS — 10,135 tests, 10,132 pass, 0 fail, 3 skipped |
| qa-fix, wrapper and QA-loop suites | PASS — 170 of 170 |
| `validate skills/qa-fix/`, `bundle:check`, shellcheck | PASS |

---

## Test Artifacts

### Files Reviewed

`shared/resources/run-with-untracked-visible.sh`, `shared/resources/criterion-evidence-shape.sh`,
`skills/qa-fix/SKILL.md`, `shared/resources/develop-pipeline-step-5-6-qa-loop.md`, their tests.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 75
node --test tests/qa-fix-*.test.js shared/resources/tests/run-with-untracked-visible.test.mjs shared/resources/tests/qa-loop-stage-before-gate.test.mjs
npm run validate -- skills/qa-fix/
npm run bundle:check
shellcheck shared/resources/run-with-untracked-visible.sh shared/resources/criterion-evidence-shape.sh
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T375-CR3-1 and add the test for T375-CR3-2.

### Short-term Actions (Non-Blocking)

1. CR-2: if a killed gate is not rerun, the next wrapper run is what returns the files.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium defect in the wrapper.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: the medium finding is fixed and re-reviewed

---

**QA Report**: co-located at `task.375.qa.3.qa-fix-keeps-the-contract-it-was-given.md`
**Gate File**: co-located at `task.375.gate.3.qa-fix-keeps-the-contract-it-was-given.yml`
**Next Steps**: qa-fix cycle 3
