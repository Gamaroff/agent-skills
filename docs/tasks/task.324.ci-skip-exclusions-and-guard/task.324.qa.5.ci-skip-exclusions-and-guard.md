# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 5)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.5.ci-skip-exclusions-and-guard.yml](./task.324.gate.5.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Gate Status**: FAIL (last gate in the budget; loop escalates)

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-9: an unrecognised runner form drops out of the count | ✅ FIXED for the case named | The `if bash …; then` + preview case now exits 2. Test `exit 2: a second runner in a form the reader does not recognise is still counted`, mutation-proven |
| TASK-324-QA-10: quote-unaware comment strip | ✅ FIXED | Test `a quoted # before the call does not hide it`, mutation-proven |
| TASK-324-QA-11: "cannot disagree" | ✅ FIXED in wording | The runbook states the rule. TASK-324-QA-16 says it describes the rule imprecisely |

---

## Executive Summary

The monotone rule is right as written. The two things it stands on are not:

- The **name** count reads a step's raw source, and that source leaves out the step's first line.
- A name match **never connects the chosen step to the step that feeds `outputs.code`**.

Each one gives a false pass, reproduced with controls. Cycles 2 to 5 each closed one way of picking the wrong step, and each review found the next. Picking the step by name does not converge. The fix is to pick by the job's `outputs:` reference.

This is gate 5 of 5. No fix runs, and the loop escalates.

---

## Testing Scope

- **Re-review scope**: scoped to the 3 files changed since gate 4's head `ae3bd3c` (195-line diff).
- **Reviewer**: an independent Explore agent, which returned after 267 s. Its prompt asked explicitly for any exit-0 false pass.
- **CI**: the PR head is `0b5af29`, and the local head is `8f2ec14`, so PR CI does not apply. Local fast gate at `8f2ec14`: 9,265 pass. One load-sensitive timing failure passed when re-run alone (see the implementation report).

---

## New Findings This Cycle

- **[high]** `check-ci-skip.mjs:659`: step `raw` leaves out the dash line, which gives a false pass. **TASK-324-QA-12**
- **[medium]** `check-ci-skip.mjs:658`: the chosen step is not tied to `outputs:`, which gives a false pass. **TASK-324-QA-13**
- **[medium]** `ci-docs-only-skip.md:365`: other ways to set the patterns are not read or listed. **TASK-324-QA-14** (not reproduced)
- **[low]** `check-ci-skip.mjs:612`: quote-unaware segment split, and folded blocks. **TASK-324-QA-15** (not reproduced)
- **[low]** `ci-docs-only-skip.md:369`: path versus basename, and the accepted forms are not all listed. **TASK-324-QA-16**

---

## Issues Found

### HIGH (1)

**TASK-324-QA-12**: reproduced with `repro3.mjs c5` (session scratchpad):
```
C5 CR-1 dash-line runner (bad env) + preview: exit 0 :: ok: every rule passed
C5 CR-1 control: dash-line runner (bad env) alone: exit 2 :: … 0 steps of the changes job name classify-changes.sh …
C5 CR-1 control: normal runner (bad env) alone: exit 1 :: rule 4 never docs: .github/workflows/ci.yml reads as docs | …
```

### MEDIUM (2)

**TASK-324-QA-13**: reproduced:
```
C5 CR-2 filter=make (bad env) + preview runner: exit 0 :: ok: every rule passed
C5 CR-2 control: filter=make (bad env) alone: exit 2 :: … 0 steps of the changes job name classify-changes.sh …
```

**TASK-324-QA-14**: the reviewer's finding. QA did not reproduce it.

### LOW (2)

TASK-324-QA-15 and -16, as in the gate.

**Total**: HIGH 1, MEDIUM 2, LOW 2

---

## Code Review

- [high/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:659`: **Promoted: TASK-324-QA-12**. Reproduced; controls behave.
- [medium/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:658`: **Promoted: TASK-324-QA-13**. Reproduced; control behaves.
- [medium/medium] `docs/runbooks/ci-docs-only-skip.md:365`: **TASK-324-QA-14**. Not reproduced, so carried as the reviewer reported it.
- [low/medium] `docs/examples/ci/github-actions/check-ci-skip.mjs:612`: **TASK-324-QA-15**. Not reproduced.
- [low/medium] `docs/runbooks/ci-docs-only-skip.md:369`: **TASK-324-QA-16**.

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 50/100
**Deployment**: BLOCKED
**Next Steps**: loop limit reached. See the escalation entry in the implementation report. A person decides whether to grant cycles for outputs-based selection or to narrow the guard's claim.
