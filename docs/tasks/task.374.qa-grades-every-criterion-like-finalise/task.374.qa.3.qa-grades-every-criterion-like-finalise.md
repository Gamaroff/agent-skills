# QA Report: Task 374 - QA grades every criterion like finalise

**Task**: [task.374.qa-grades-every-criterion-like-finalise.md](./task.374.qa-grades-every-criterion-like-finalise.md)
**Gate File**: [task.374.gate.3.qa-grades-every-criterion-like-finalise.yml](./task.374.gate.3.qa-grades-every-criterion-like-finalise.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: CONCERNS

---

## Executive Summary

The cycle-2 fixes hold on their named cases. One medium finding remains: the `internal` reason check
still accepts a disqualified entry written with a line and column suffix or with backslashes (5 of 31
probe cases). One low finding: two prose rules still describe the old match.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Affected tests passing (266 of 266)
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (the reviewed head is not pushed yet)

### Review Methodology

Direct tools plus one read-only reviewer (cycle 3, scoped). The dispatch added a note on how to rate
severity, which departs from the pass-the-prompt-verbatim rule; QA re-rated the reviewer's CR-1 from
low to medium, the rating gate 2 gave the same class of escape.

Re-review scope: files changed since gate 2 (head fea2de332898; generated `references/` copies and
the task's own documents left out of the reviewer's diff) — default.

CI on d2b83487f587: head mismatch (PR head fea2de332898).

Fast gate on the reviewed tree: 10054 pass, 1 fail. The failure is `call-sites.test.mjs` AC4, a
`LOAD-SENSITIVE` 2 s bound (3415 ms) in a file this change does not touch. The file alone passes
32 of 32.

## Re-Review Context

| Gate 2 finding | Status | How verified |
|---|---|---|
| QA-1 leading `_`, `-`, `@` | FIXED | the three cases refuse; G1 and G4 mutations go red |
| CR-1 headings-only criteria | FIXED | new test halts; G5 goes red |
| CR-2 route files and scripts refused | FIXED | three accept cases pass |
| CR-3 probe artefact accepted as a record | FIXED | new test; G8 and G9 go red |
| CR-4 quadratic comment strip | FIXED | timing test; G6 goes red |
| CR-5 quadratic blank-line pattern | FIXED | timing test; G7 goes red |

## New Findings This Cycle

| ID | Severity | Where | Finding |
|---|---|---|---|
| QA-1 | medium | `shared/resources/internal-boundary.js:42` | A disqualified entry with a line:column suffix or backslash separators passes; the pattern the last fix replaced refused both |
| CR-2 | low | `shared/resources/finalise-dod-security-prompt.md:90` | This rule and `skills/finalise/SKILL.md:1115` still say basename and export must be equal |

## Success Criteria Verification

All criteria hold except CI (deferred: the head is not pushed). Criterion 7 passes on the cases it
names; the other spellings are QA-1. Grades are in the gate.

### Performance record

Median 2385 ms over five runs at d2b83487f (2863, 2424, 2385, 2348, 2321 ms; load 16.3–17.9), all exit 0, on the LAN server: `node skills/qa-task/references/qa-read-back.js --doc docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md`.

### Mutation record

Each mutation was applied to a scratch copy at d2b83487f and the named test file went red.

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

`npm run validate -- <skill>` at d2b83487f:

- `skills/qa-task/` exit 0
- `skills/qa-story/` exit 0
- `skills/finalise/` exit 0

## Breaking Changes Validation

Both are documented in the task and the CHANGELOG.

## NFR Assessment

### Performance — PASS

The measured read-back time is above.

### Reliability — PASS

### Security — CONCERNS

`internalReasonProblems`: 31 cases run, 5 reproduce, 0 refused wrongly, 0 escaped
([cases](./task.374.qa.3.security.cases.json), [run](./task.374.qa.3.security.run.json)).

### Maintainability — PASS

CR-2 is a prose correction.

## Code Review

Reviewer: 2 findings, both reproduced or confirmed by reading. `boundary: true` —
`internalReasonProblems` is probed above.

## Recommendations

### Immediate Actions

- QA-1: end the per-spelling fixes. Compare the path as tokens, or refuse a path holding a backslash
  or a second `:digits` group.
- CR-2: reword both rules, with a `Probe:` block searched on the phrase they use.

## Final Assessment

CONCERNS. Fix in cycle 3.
