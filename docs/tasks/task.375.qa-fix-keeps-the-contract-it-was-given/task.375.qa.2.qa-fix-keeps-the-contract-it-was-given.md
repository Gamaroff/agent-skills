# QA Report 2: Task 375 - qa-fix keeps the contract it was given

**Task**: [Link to task document](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate File**: [task.375.gate.2.qa-fix-keeps-the-contract-it-was-given.yml](./task.375.gate.2.qa-fix-keeps-the-contract-it-was-given.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-27
**Testing Completed**: 2026-12-27
**Gate Status**: CONCERNS

---

## Executive Summary

All eleven findings of cycle 1 are fixed, and each new test goes red when its fix is reverted. The
refute pass found three new medium defects and two low ones in the fixes and the text around them.
None is high.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Finding (gate 1) | Status | How it was checked |
| --- | --- | --- |
| T375-CR-1 failed reset exits 0 | FIXED | test red under mutation |
| T375-CR-2 gate command loses quotes | FIXED | test red under mutation |
| T375-CR-3 tick not authorised | FIXED | Step 5 list read |
| T375-CR-5 false escalation claim | FIXED | text corrected; a smaller residue is T375-CR2-5 |
| T375-CR-6 narrowing edits outside Step 5 | FIXED | text read |
| T375-QA-1 narrowing search can miss | FIXED | the Expected outcome is now always read |
| T375-QA-2 Step 5a cannot be probed | FIXED | probed: 32 runs, engages |
| T375-CR-8 intent-to-add stays empty | FIXED | test red under mutation |
| T375-CR-9 crash read as no criteria | FIXED | test red under mutation |
| T375-CR-10 empty gate HALTs | FIXED | test red under mutation |
| T375-QA-3 absolute words | FIXED | text read |

---

## New Findings This Cycle

- **[medium]** `shared/resources/run-with-untracked-visible.sh:58` — a killed run leaves the files staged for good → persist the list and restore leftovers (T375-CR2-2)
- **[medium]** `skills/qa-fix/SKILL.md:1107` — evidence placed above an existing note is refused → say it goes after the last indented line (T375-CR2-4)
- **[medium]** `shared/resources/develop-pipeline-step-5-6-qa-loop.md:992` — no prompt asks for the pick the sentence records → say the user names it in their reply (T375-CR2-1)
- **[low]** `skills/qa-fix/SKILL.md:619` — "does not escalate on its own" overlooks the loop limit (T375-CR2-5)
- **[low]** `skills/qa-fix/SKILL.md:1044` — the gate slot is repeated in a comment, so a two-line command runs outside the guards (T375-CR2-7)

---

## Implementation Verification

All six phases are done. Phases 1 to 5 carry one of the findings above.

---

## Success Criteria Verification

The grades are in the gate's `criteria_grades`. Criteria 14 and 15 wait for CI.

### Replay re-check against the changed rules

Cycle 1 ran the four replays. The fixes changed the Step 2a and Step 2b text, so each result was read
again against the new words.

- task.328: the fix removes a word criterion 4 quotes. It makes no failing criterion true and nobody approved it, so it is still a conflict. Criterion 2 holds.
- task.328 control: T360-QA-2 touches no quoted wording and no described behaviour, so it still enters the fix plan.
- task.335: Step 3's re-read is unchanged. Criterion 4 holds.
- task.322: the three clauses are still `not built` against the `failureType` diff, and the absolute word is now a clause of its own. Criterion 6 holds.
- task.322 control: commit `a25526723` gives every clause `built`.
- task.324: the Expected outcome is now read whether or not a fragment hits it, so line 43 at `ac180f046` is listed. Criterion 8 holds.

### Mutations of the cycle 1 fixes

Each was applied in a scratch worktree at `329257dfc`, one at a time, and reverted.

- mutation-proven: failed reset keeps the command's status → "a reset that fails is reported, and a passing command does not exit 0" → covered
- mutation-proven: intent-to-add not restored → "an intent-to-add file has its content during the run, and is intent-to-add after it" → covered
- mutation-proven: `no-criteria` answer not checked → "Step 5a halts on an engine that crashes" → covered
- mutation-proven: gate heredoc replaced by double quotes → "Step 4's wrapper block keeps the gate command's quoting" → covered
- mutation-proven: empty gate HALTs → "an empty gate command is a recorded skip" → covered

---

## Breaking Changes Validation

None.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (3)

| Id | Bug report | Finding |
| --- | --- | --- |
| T375-CR2-2 | [bug 8](./task.375.bug.8.killed-gate-leaves-files-staged.md) | A killed gate run leaves the QA files staged |
| T375-CR2-4 | [bug 9](./task.375.bug.9.evidence-above-a-note-is-refused.md) | Evidence above an existing note is refused |
| T375-CR2-1 | [bug 10](./task.375.bug.10.nothing-records-the-chosen-step.md) | No prompt asks for the pick the sentence records |

### LOW Severity Issues (2)

- T375-CR2-5: the escalation sentence overlooks the loop limit.
- T375-CR2-7: the gate slot repeated in a comment.

**Total Issues**: HIGH: 0, MEDIUM: 3, LOW: 2

---

## NFR Assessment

### Performance — PASS

The gate still runs once, through the wrapper.

### Reliability — CONCERNS

T375-CR2-2 and T375-CR2-4.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 48, escaped 0
- `boundary: true`. Both scripts refuse on repository state. `criterion-evidence-shape.sh` and `run-with-untracked-visible.sh` were each probed with `shell-argv:` under bash and zsh, and both engage. Cases and record: `task.375.qa.2.security.*` beside this report.
- Criteria signals "never" and "refuses".

### Maintainability — CONCERNS

T375-CR2-1 and T375-CR2-5.

---

## Code Review

Diff review: code review, refute pass over the whole branch diff (task documents and generated copies left out).

**Correctness bugs (7 from the reviewer).** Every anchor checked `ok`.

- [medium/high] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:992` — nothing records the pick (T375-CR2-1)
- [medium/high] `shared/resources/run-with-untracked-visible.sh:58` — killed run leaves files staged (T375-CR2-2; reproduced: `A  item/qa.md` after a re-run; control `kill -TERM` leaves it untracked)
- [medium/medium] `skills/qa-fix/SKILL.md:1052` — with no gate command Step 4 reports a skip and the lint and test commands are only described as what a gate holds (CR-3; advisory: a reading of the text, not reproduced)
- [medium/high] `skills/qa-fix/SKILL.md:1107` — evidence placement (T375-CR2-4; reproduced: `#1 reworded`, exit 1; control after the note exits 0)
- [low/high] `skills/qa-fix/SKILL.md:619` — escalation sentence (T375-CR2-5)
- [low/medium] `skills/qa-fix/SKILL.md:579` — Step 2a, Step 3 and Step 5 word the approved-rewording rule differently (CR-6; advisory)
- [low/medium, reproduced by QA] `skills/qa-fix/SKILL.md:1044` — gate slot in a comment (T375-CR2-7; reproduced: the second line of a two-line value ran; control: a one-line value stays a comment)

**Cleanups (0).**

---

## Regression Testing

`tests/qa-fix-*.test.js`, the wrapper test and `qa-loop-stage-before-gate.test.mjs`: PASS.

---

## Test Artifacts

### Review Methodology

Direct tools, with one read-only subagent for the diff review.

CI on 329257dfc5e8: pending

Step 4b: the snippet engine classifies the three changed blocks in `skills/qa-fix/SKILL.md` as
mutating and runs none. The Step 4 wrapper block and the Step 5a block are executed by committed
tests; the third is the Step 7 summary template, which posts to the PR.

### Test Commands Executed

```bash
npm run test:remote   # on the content of 329257dfc: 10,125 tests, 10,122 pass, 0 fail, 3 skipped
command node --test tests/qa-fix-*.test.js shared/resources/tests/run-with-untracked-visible.test.mjs tests/qa-loop-stage-before-gate.test.js   # 157 pass, 0 fail
npm run validate -- skills/qa-fix/          # pass
npm run bundle:check                        # exit 0
npm run format:check                        # exit 0
shellcheck shared/resources/run-with-untracked-visible.sh shared/resources/criterion-evidence-shape.sh   # exit 0
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix the three medium findings; take the two low ones and the two advisory ones in the same pass.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Three medium findings, no high.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: the medium findings are fixed and re-reviewed.

---

**Next Steps**: qa-fix, then QA cycle 3.
