# QA Report: Task 374 - QA grades every criterion like finalise

**Task**: [task.374.qa-grades-every-criterion-like-finalise.md](./task.374.qa-grades-every-criterion-like-finalise.md)
**Gate File**: [task.374.gate.6.qa-grades-every-criterion-like-finalise.yml](./task.374.gate.6.qa-grades-every-criterion-like-finalise.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-27
**Testing Completed**: 2026-12-27
**Gate Status**: CONCERNS

---

## Executive Summary

The two record gaps from the exit review are closed. A claim check of the change set found one real
fault: the set flag misses a parity criterion worded "matches the dry run"
([bug 7](./task.374.bug.7.set-flag-misses-matches.md)). Two low record errors came with it.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL on bug 7

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools plus one read-only reviewer.

Diff review: docs-only claim check (every changed path matches ci.docsOnly.patterns).

Re-review scope: files changed since gate 5 (head c647a4136e04; 10 files) — default.

CI on 9e60e908c35d: head mismatch (PR head 5e63060b7277; the push is deferred).

Fast gate on the reviewed tree (LAN server): 10056 pass, 0 fail.

Step 4b: no runnable prose changed since gate 5.

## Re-Review Context

| Earlier finding | Status | How verified |
|---|---|---|
| PR review PC-1: `uptime` beside each run | FIXED | qa.5 addendum, five runs, one reading each |
| PR review PC-2: flag definition, command, count | FIXED | qa.5 addendum; the reviewer re-ran it and got 64 of 220 |
| PR review PC-3: cycle 5 status row | FIXED | the row holds a template value |
| Gate 5 CR-1, CR-2 (low, `finalise` Step 3c) | NOT FIXED | left as future actions |

## New Findings This Cycle

| ID | Severity | Where | Finding |
|---|---|---|---|
| QA6-1 | medium | `shared/resources/criteria-grades.js:39` | The set flag misses "matches the dry run"; its control test also says "agrees" |
| QA6-2 | low | task document, Current Architecture | Three `skills/qa-task/SKILL.md` line numbers are wrong at `7a6a97d2b` |
| QA6-3 | low | implementation report, escalation entry | Says both record gaps were in every cycle; `uptime` was recorded in cycles 1 and 2 |

## Success Criteria Verification

All criteria hold except CI, which has not run on this head. Grades are in the gate.

### Performance record

The figures are in the addendum of [qa.5](./task.374.qa.5.qa-grades-every-criterion-like-finalise.md):
median 1059 ms over five runs at `5e63060b7`, one `uptime` reading per run, command named. Since that
commit only documentation has changed (`finalise-delta.js docs-only` answered `tree-equivalent`).

### Mutation record

Measured at `c647a4136`; no engine or test has changed since.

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

`npm run validate -- <skill>` at `9e60e908c`:

- `skills/qa-task/` exit 0
- `skills/qa-story/` exit 0
- `skills/finalise/` exit 0

## Breaking Changes Validation

Both are documented in the task and the CHANGELOG.

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: the set flag misses "matches"**

- **Bug Report**: [task.374.bug.7.set-flag-misses-matches.md](./task.374.bug.7.set-flag-misses-matches.md)
- **Recommendation**: flag the word, test the bare sentence, re-record the definition and count.

### LOW Severity Issues (2)

QA6-2 and QA6-3, above.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 2

## NFR Assessment

### Performance — PASS

The measured read-back time is above.

### Reliability — PASS

No engine changed since gate 5.

### Security — PASS

`internalReasonProblems`, re-run this cycle: 39 cases run, 0 reproduce, 0 refused wrongly, 0 escaped
([cases](./task.374.qa.6.security.cases.json), [run](./task.374.qa.6.security.run.json)).

### Maintainability — CONCERNS

Bug 7: a control the task names is not really tested.

## Code Review

Claim check, 3 findings, all confirmed by QA. `boundary: true` — `internalReasonProblems` is probed above.

- [medium/medium] `docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md:412` — the named control does not hold. Promoted as QA6-1 after QA reproduced it (`false true`, see bug 7).
- [low/high] `docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.implementation.1.qa-grades-every-criterion-like-finalise-initial-run.md:133` — QA6-3. `grep -n -i uptime` over qa.1 to qa.4 shows per-run lines in qa.1 and qa.2 only.
- [low/high] `docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md:99` — QA6-2. `git show 7a6a97d2b:skills/qa-task/SKILL.md` has the three headings at 1850, 1452 and 1605.

## Regression Testing

The fast gate passed on the reviewed tree.

## Recommendations

### Immediate Actions (Blocking)

1. Fix bug 7.

### Future Actions

- Gate 5 CR-1: have Step 3c tell a failed load from an invalid reason.
- Gate 5 CR-2: add the bug-prefix form to the placeholder.

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Deployment Recommendation**: CONDITIONAL
**Conditions**: bug 7 fixed and re-gated.
