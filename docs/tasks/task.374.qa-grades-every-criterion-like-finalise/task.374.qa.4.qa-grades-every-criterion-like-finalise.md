# QA Report: Task 374 - QA grades every criterion like finalise

**Task**: [task.374.qa-grades-every-criterion-like-finalise.md](./task.374.qa-grades-every-criterion-like-finalise.md)
**Gate File**: [task.374.gate.4.qa-grades-every-criterion-like-finalise.yml](./task.374.gate.4.qa-grades-every-criterion-like-finalise.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: CONCERNS

---

## Executive Summary

The cycle-3 fix holds: no spelling tried gets a listed entry past the check (35 of 35 probe cases
behave). The review found two medium and two low faults next to it: a mistyped table row is dropped
silently, the reason file can be left over from an earlier item, and two prose rules are loose.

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

Direct tools plus one read-only reviewer, given the shared review prompt verbatim.

Re-review scope: files changed since gate 3 (head d2b83487f587; generated `references/` copies and
the task's own documents left out of the reviewer's diff) — default.

CI on 0d868bb6d016: pending.

Fast gate on the reviewed tree (LAN server): 10055 pass, 0 fail.

## Re-Review Context

| Gate 3 finding | Status | How verified |
|---|---|---|
| QA-1 line:column and backslash spellings | FIXED | 35 of 35 probe cases behave; M5 goes red |
| CR-2 two rules describe the old match | FIXED | both reworded; the contract test pins them |

## New Findings This Cycle

| ID | Severity | Where | Finding |
|---|---|---|---|
| CR-1 | medium | `shared/resources/internal-boundary.js:53` | A table row that does not parse is dropped, so its entry is no longer disqualified |
| CR-2 | medium | `skills/finalise/SKILL.md:1123` | The reason file has a fixed path and is never removed, so a skipped write reads an earlier item's reason |
| CR-3 | low | `skills/finalise/SKILL.md:1345` | Step 6 still judges the reason by eye |
| CR-4 | low | `shared/resources/internal-boundary.js:75` | Only the first word after `#` is compared, which the rule does not say |

CR-1 reproduced with three row shapes against a well-formed control. CR-4 reproduced with two
spellings. CR-2 and CR-3 confirmed by reading.

## Success Criteria Verification

All criteria hold except CI, which is still running. Grades are in the gate.

### Performance record

Median 2357 ms over five runs at 0d868bb6d (1944, 2357, 2296, 2392, 2368 ms; load 15.8–17.6), all exit 0, on the LAN server: `node skills/qa-task/references/qa-read-back.js --doc docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md`.

### Mutation record

Each mutation was applied to a scratch copy at 0d868bb6d and the named test file went red.

| Mutation | Test that went red |
|---|---|
| M1 coverage loop removed | a missing index is named, and grading all of them is clean |
| M2 empty `test_citation` accepted | a behaviour PASS with an empty test_citation is a problem |
| M3 member status ignored | a set criterion PASS with 7 of 10 members PASS names the other three |
| M4 citation resolve removed | a citation into an untracked file, or past the end, is a problem |
| M5 disqualified table ignored | an empty, a prose-led and a disqualified reason are refused |
| M6 read-back `internal` call removed | task.374: boundary: internal with a prose-led reason halts |
| M7 story dispatch token removed | both variants' dispatches carry record_criteria |
| M8 verdict agreement removed | a FAIL grade beside a gate that leaves the loop is a problem |

### Validate record

`npm run validate -- <skill>` at 0d868bb6d:

- `skills/qa-task/` exit 0
- `skills/qa-story/` exit 0
- `skills/finalise/` exit 0

## Breaking Changes Validation

Both are documented in the task and the CHANGELOG.

## Issues Found

- [BUG-5](./task.374.bug.5.table-row-dropped.md) (medium, CR-1)
- [BUG-6](./task.374.bug.6.stale-reason-file.md) (medium, CR-2)

## NFR Assessment

### Performance — PASS

The measured read-back time is above.

### Reliability — CONCERNS

CR-1 and CR-2 are ways for the check to pass without having looked.

### Security — PASS

`internalReasonProblems`: 35 cases run, 0 reproduce, 0 refused wrongly, 0 escaped
([cases](./task.374.qa.4.security.cases.json), [run](./task.374.qa.4.security.run.json)).

### Maintainability — PASS

## Code Review

Reviewer: 4 findings. `boundary: true` — `internalReasonProblems` is probed above.

## Recommendations

### Immediate Actions

- CR-1: halt on any table row that does not parse.
- CR-2: remove the reason file after the check.
- CR-3 and CR-4: say what the code does.

## Final Assessment

CONCERNS. Fix in cycle 4; one gate remains after this one.
