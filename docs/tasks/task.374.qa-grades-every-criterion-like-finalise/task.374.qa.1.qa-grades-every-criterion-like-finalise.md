# QA Report: Task 374 - QA grades every criterion like finalise

**Task**: [Task document](./task.374.qa-grades-every-criterion-like-finalise.md)
**Gate File**: [task.374.gate.1.qa-grades-every-criterion-like-finalise.yml](./task.374.gate.1.qa-grades-every-criterion-like-finalise.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: CONCERNS

---

## Executive Summary

The two new checks work on the cases the task names, and their tests and mutations hold. The review
found three ways they pass something they should not, and QA found one success criterion reworded
after review with no approver.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1102)

### Review Methodology

Direct tools, one read-only diff reviewer, and a security probe of `internalReasonProblems`. The
reviewed diff excluded the generated `skills/*/references/` copies (held by `bundle:check`) and
`docs/tasks/`. Diff review: code review.

CI on 5620a6a3f619: pending

**Step 4b (documented commands)**: no shell shape differed. One changed block in finalise's skill and
one in the step 5–6 doc are classified `mutating` and not executed by the engine
(`changed-blocks-not-executed`). Both are extracted and run by committed tests
(`qa-finalise-rules-wiring.test.mjs`, `record-criteria-dispatch.test.mjs`). Finalise's skill also
reports `zero-blocks-executed` for its file as a whole, which predates this change.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: `criteria-grades.js` | CONCERNS | 26 tests pass | BUG-1, CR-4, CR-5 |
| Phase 2: `internal-boundary.js` | CONCERNS | 5 tests pass | BUG-2 |
| Phase 3: read-back wiring | CONCERNS | passes | BUG-3 |
| Phase 4: skills and pipeline | PASS | passes | |

**Overall Phase Completion**: 4/4 implemented, 3 with findings

---

## Success Criteria Verification

Each criterion's grade and citations are in the gate's `criteria_grades`. The three records the
criteria name are below.

### Performance record (criterion 11)

Command, run on the LAN server `ci@192.168.1.249` over a copy of the working tree at head
`5620a6a3f619` plus this cycle's QA files (documentation only):
`node skills/qa-task/references/qa-read-back.js --doc docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md`,
timed with `date +%s%N` around each run.

- run 1: 2317 ms, uptime load 20.18, 18.11, 15.43, exit 0
- run 2: 2358 ms, uptime load 20.56, 18.23, 15.48, exit 0
- run 3: 2422 ms, uptime load 20.56, 18.23, 15.48, exit 0
- run 4: 2347 ms, uptime load 20.36, 18.22, 15.49, exit 0
- run 5: 2277 ms, uptime load 20.36, 18.22, 15.49, exit 0
- median 2347 ms (2.3 s), under the 10 s bound, with the server busy

### Mutation record (criterion 13)

Run at head `5620a6a3f619`, each on a scratch copy of `shared/resources/`:

- M1, coverage loop dropped: red, "a missing index is named, and grading all of them is clean"
- M2, empty `test_citation` accepted: red, "a behaviour PASS with an empty test_citation is a problem"
- M3, member status ignored: red, "a set criterion PASS with 7 of 10 members PASS names the other three"
- M4, citation resolve skipped: red, "a citation into an untracked file, or past the end, is a problem"
- M5, disqualified table not read: red, "an empty, a prose-led and a disqualified reason are refused"
- M6, read-back internal call removed: red, "task.374: boundary: internal with a prose-led reason halts"
- M7, story dispatch token dropped: red, "both variants' dispatches carry record_criteria"
- M8, verdict agreement dropped: red, "a FAIL grade beside a gate that leaves the loop is a problem"

### Validate record (criterion 14)

- `npm run validate -- skills/qa-task/`: exit 0
- `npm run validate -- skills/qa-story/`: exit 0
- `npm run validate -- skills/finalise/`: exit 0

---

## Breaking Changes Validation

A gate over a document with criteria now needs `criteria_grades`. Documented in the CHANGELOG entry
and the PR body; the halt message names each missing grade. PASS.

---

## Issues Found

### MEDIUM Severity Issues (4)

- [BUG-1](./task.374.bug.1.members-shapes-misread.md) (CR-1): some `members` YAML shapes hide a FAIL member or refuse a correct one.
- [BUG-2](./task.374.bug.2.disqualified-entry-bypass.md) (CR-2): a disqualified `internal` entry holds when quoted, bold or line-numbered.
- [BUG-3](./task.374.bug.3.unreadable-criteria-skipped.md) (CR-3): a criteria section with no readable entry is skipped as graded.
- [BUG-4](./task.374.bug.4.criterion-6-reworded.md) (QA-1): success criterion 6 reworded after review with no approver.

### LOW Severity Issues (2)

- CR-4: a `measured` PASS may cite any file but the implementation report.
- CR-5: a reversed line range is accepted.

**Total Issues**: HIGH: 0, MEDIUM: 4, LOW: 2

---

## NFR Assessment

### Performance — PASS

See the performance record.

### Reliability — CONCERNS

BUG-3: a silent skip reported as success. BUG-1: a parser shape decides the verdict.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: measured
- **Probes executed**: 15
- `boundary: true`. `internalReasonProblems` probed through `task.374.qa.1.security.internal-reason.js`:
  `present-but-inert`, 4 reproduced, 0 escaped (`task.374.qa.1.security.run.json`). `gradeProblems`
  reads only the gate and task document this pipeline writes; its unit tests and BUG-1 cover it.

### Maintainability — PASS

One rule file for records, one engine per check. Two cleanups below.

---

## Code Review

Reviewer anchors checked with `finding-anchors.js`: all 7 `ok`.

**Correctness bugs (5)**, each reproduced by QA with a control:

- [medium/high] `shared/resources/criteria-grades.js:61` — CR-1. Flow list and same-indent list with a FAIL member return no problem; control (nested block list) names the member.
- [medium/high] `shared/resources/internal-boundary.js:29` — CR-2. Four spellings hold; control `report-lint.js#lintReport reads our report` is refused.
- [medium/medium] `shared/resources/qa-read-back.js:351` — CR-3. Task 308 yields zero entries; control, this task yields 19.
- [low/high] `shared/resources/criteria-grades.js:187` — CR-4. `src/x.js:1` accepted; control, the implementation report is refused.
- [low/high] `shared/resources/criteria-grades.js:144` — CR-5. `a.js:999-1` accepted; control `a.js:11` is refused.

All five enter `top_issues[]` (`code_review_blocking=true`; CR-3 as reproduced by QA).

**Cleanups (2)**, advisory:

- `shared/resources/qa-read-back.js:360` — CR-6: memoise the citation resolver.
- `shared/resources/qa-read-back.js:336` — CR-7: export one table loader from `internal-boundary.js`.

---

## Regression Testing

244 tests over the affected files pass (`qa-read-back`, both new suites, dispatch, wiring, preflight,
two eval contracts, two block tests). `bundle:check`: 130 skills, 0 problems. `changelog-cites.sh`:
cites task 374. The full suite last ran on the LAN server before the PR (10048 pass, 1 fail, fixed);
PR CI runs it on this head.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix BUG-1 to BUG-4, CR-4 and CR-5.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: four MEDIUM findings, no HIGH.
**Quality Score**: 80/100
**Deployment Recommendation**: CONDITIONAL
