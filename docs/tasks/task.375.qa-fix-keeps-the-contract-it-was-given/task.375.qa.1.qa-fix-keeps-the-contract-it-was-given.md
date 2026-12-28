# QA Report: Task 375 - qa-fix keeps the contract it was given

**Task**: [Link to task document](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate File**: [task.375.gate.1.qa-fix-keeps-the-contract-it-was-given.yml](./task.375.gate.1.qa-fix-keeps-the-contract-it-was-given.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-27
**Testing Completed**: 2026-12-27
**Gate Status**: CONCERNS

---

## Executive Summary

The five rules and the wrapper are in place and their tests pass. All nine mutations turn their named
test red. Review found seven medium defects and four low ones, none high.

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

- [ ] Manual Testing
- [x] Automated Testing
- [ ] Performance Testing
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools, with two read-only subagents: the diff reviewer and the four prose-rule replays. No
traceability matrix (the task has no Success Criteria table).

Diff review: code review (first review, whole branch diff, task documents and bundled copies left out).

CI on cc2df4765258: pending

Step 4b: run by the committed tests, not the snippet engine. `qa-fix-criteria-evidence.test.js` and
`qa-fix-step4-guard.test.js` execute the new and the neighbouring block; the Step 4 wrapper block was
also run by hand (below).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| 1: wrapper | CONCERNS | 20/20 | failed reset exits 0 |
| 2: Step 4 | CONCERNS | guard test passes | gate command quoting |
| 3: Step 2a, 2b, 3 | CONCERNS | contract tests pass | rule gaps |
| 4: Step 5, 5a, 7 | CONCERNS | 17/17 | authorisation, probe reach |
| 5: QA loop text | PASS | stage-before-gate passes | |
| 6: CHANGELOG and checks | PASS | checks pass | |

**Overall Phase Completion**: 6/6 done, 4 with findings.

---

## Success Criteria Verification

The grades are in the gate's `criteria_grades`. Criteria 14 and 15 wait for CI.

### Replay: task.328 (criterion 2)

- Recorded: finding CR3-1 against criterion 4 gives `Criterion conflict` (its fix removes the quoted word "re-measure"); the finding is left open. Source: task.328 gate 3, commit `77c4e7dcc`; the later restore is `5fbd51264`.
- Control: T360-QA-2 (LOW, stale test comment, task.360 gate 1) touches no quoted wording or described behaviour, so it enters the fix plan.

### Replay: task.335 (criterion 4)

- Recorded: the post-fix re-read catches it. Fix `8294b1f66` (rebase only on `stale`) made criterion 11's "exactly one" rebase-and-re-tick false, although the finding quoted criterion 12. Step 3's re-read covers every criterion the diff touches, and criterion 11 names the changed command and states.
- Slack: "exactly one" can be read as "no more than one", and reverting the hunk would break criterion 12.

### Replay: task.322 (criterion 6)

- Recorded: the approved text splits into "stop inferring names from the merge-base run", "always take names from the head's own tree" and "use the merge-base run only for results". Against the `failureType`-keyed rule all three are `not built`.
- Control: commit `a25526723` gives all three `built`.
- Limit: the `failureType` diff is not a commit; it was marked from its description in the implementation report. The rule does not say that "always" or "at all" must be kept as clauses (finding T375-QA-3).

### Replay: task.324 (criterion 8)

- Recorded: the narrowing search lists the Expected outcome line (line 43 at commit `ac180f046`) when the phrase is `merge untested code` or `fails a check`.
- Limit: the phrase `opens a way to merge` returns nothing because the line wraps (finding T375-QA-1).

Disclosure: one search by the replay agent printed a CHANGELOG line about task 375 from the QA diff
file. It did not read the task.375 documents or the contract test.

### Mutations (criterion 11)

Each was applied in a scratch worktree at `cc2df4765`, one at a time, and reverted.

- mutation-proven: exit-trap reset removed → "`git diff --stat HEAD` prints nothing after the run, and each file is untracked again" → covered (four other tests also red)
- mutation-proven: `git add` removed → "the artifacts are listed during the run" → covered (the fragment-link test also red)
- mutation-proven: `git add -N` → "a fragment link into an untracked bug report resolves during the run" → covered
- mutation-proven: whole-index reset → "a file already staged stays staged" → covered
- mutation-proven: exit status forced to 0 → "the command's exit status is the script's" → covered
- mutation-proven: Step 5a allows `reworded` → "evidence on the criterion line → exit 1" → covered (the changed-bound test also red)
- mutation-proven: Step 5a ignores `approved` → "approved rewording → exit 0" → covered
- mutation-proven: Step 5a passes every `no-criteria` → "a removed criteria section → exit 1" → covered
- mutation-proven: empty-list guard removed → "with nothing untracked, a staged file stays staged" → covered

---

## Breaking Changes Validation

None.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (7)

| Id | Bug report | Finding |
| --- | --- | --- |
| T375-CR-1 | [bug 1](./task.375.bug.1.failed-reset-exits-zero.md) | A failed reset leaves QA files staged and exits 0 |
| T375-CR-2 | [bug 2](./task.375.bug.2.gate-command-loses-its-quotes.md) | The substituted gate command loses its quotes |
| T375-CR-3 | [bug 3](./task.375.bug.3.ticking-a-criterion-is-not-authorised.md) | Step 5 does not authorise the tick it orders |
| T375-CR-5 | [bug 4](./task.375.bug.4.conflict-escalation-claim-is-false.md) | A non-HIGH conflict is not escalated |
| T375-CR-6 | [bug 5](./task.375.bug.5.narrowing-edits-unauthorised-places.md) | The narrowing rule orders edits Step 5 forbids |
| T375-QA-1 | [bug 6](./task.375.bug.6.narrowing-search-can-miss-the-promise.md) | The narrowing search can miss the promise |
| T375-QA-2 | [bug 7](./task.375.bug.7.step-5a-guard-cannot-be-probed.md) | The Step 5a guard cannot be probed |

### LOW Severity Issues (4)

- T375-CR-8: an intent-to-add file stays empty in the index during the gate.
- T375-CR-9: a crashed engine exits 1 and is read as "no criteria section".
- T375-CR-10: an unset gate command HALTs, where step 0a records a skip.
- T375-QA-3: the approved-option rule does not keep "always" and "at all" as clauses.

**Total Issues**: HIGH: 0, MEDIUM: 7, LOW: 4

---

## NFR Assessment

### Performance — PASS

The gate runs once, through the wrapper.

### Reliability — CONCERNS

T375-CR-1 and T375-CR-2.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: true`: the Step 5a block refuses on repository state. No engine form reaches it (T375-QA-2), so nothing was probed. The wrapper's directory check also refuses; its error and staging paths were exercised by its tests and by hand.
- Criteria signals "never" and "refuses".

### Maintainability — CONCERNS

T375-CR-3 and T375-CR-6: the skill's text contradicts itself.

---

## Code Review

**Correctness bugs (10 from the reviewer).** Every anchor checked `ok`.

- [medium/high] `shared/resources/run-with-untracked-visible.sh:31` — failed reset exits 0 → report and exit non-zero (T375-CR-1; reproduced: `exit=0`, `A  item/qa.md`; control `?? item/qa.md`)
- [medium/high] `skills/qa-fix/SKILL.md:1033` — gate command loses quotes → single-quoted heredoc (T375-CR-2; reproduced: glob expanded, control kept it)
- [medium/high] `skills/qa-fix/SKILL.md:1088` — tick not authorised (T375-CR-3)
- [medium/medium] `skills/qa-fix/SKILL.md:605` — "removes or changes behaviour that a criterion describes" also catches the fix a failing criterion needs → define a conflict as a fix after which the criterion no longer holds (CR-4; advisory, a text finding with nothing to execute)
- [medium/high] `skills/qa-fix/SKILL.md:612` — escalation claim is false below HIGH (T375-CR-5)
- [medium/high] `skills/qa-fix/SKILL.md:572` — narrowing edits outside Step 5 (T375-CR-6)
- [low/medium] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:989` — no step records which recommended step the user chose (CR-7; advisory)
- [low/high] `skills/qa-fix/SKILL.md:1027` — intent-to-add entries stay empty (T375-CR-8; reproduced: 0 bytes)
- [low/high] `skills/qa-fix/SKILL.md:1168` — exit 1 also means a crash (T375-CR-9)
- [low/medium, reproduced by QA] `skills/qa-fix/SKILL.md:1035` — empty gate command HALTs (T375-CR-10; control `true` exits 0)

**Cleanups (0).**

---

## Regression Testing

`tests/qa-fix-*.test.js`, the wrapper test and `qa-loop-stage-before-gate.test.mjs`: PASS.

---

## Test Artifacts

### Files Reviewed

`skills/qa-fix/SKILL.md`, `shared/resources/run-with-untracked-visible.sh`,
`shared/resources/develop-pipeline-step-5-6-qa-loop.md`, `CHANGELOG.md`, the three test files.

### Test Commands Executed

```bash
npm run test:remote   # during develop, same code as cc2df4765: 10,110 tests, 10,107 pass, 0 fail
command node --test shared/resources/tests/run-with-untracked-visible.test.mjs tests/qa-fix-*.test.js shared/resources/tests/qa-loop-stage-before-gate.test.mjs   # 145 pass, 0 fail
npm run validate -- skills/qa-fix/          # pass
npm run bundle:check                        # exit 0
npm run format:check                        # exit 0
shellcheck --severity=warning shared/resources/run-with-untracked-visible.sh   # exit 0
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix the seven medium findings; take the low ones and CR-4 in the same pass.

### Short-term Actions (Non-Blocking)

1. CR-7: record the chosen recommended step so the re-entry pass-through has a writer.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Seven medium findings, no high.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: the medium findings are fixed and re-reviewed.

---

**Next Steps**: qa-fix, then QA cycle 2.
