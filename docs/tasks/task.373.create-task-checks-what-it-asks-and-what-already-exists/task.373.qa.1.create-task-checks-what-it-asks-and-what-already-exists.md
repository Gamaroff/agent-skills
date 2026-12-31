# QA Report: Task 373 - create-task checks what it asks and what already exists

**Task**: [Link to task document](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Gate File**: [task.373.gate.1](./task.373.gate.1.create-task-checks-what-it-asks-and-what-already-exists.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: CONCERNS

---

## Executive Summary

All four phases are implemented. The two new functions pass their tests, 55 security probes and six
mutation proofs. Three medium defects remain in the new `create-task` rule text, and one low one.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing (targeted suites and GitHub CI)
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1100)

### Testing Approach

- [x] Automated Testing (unit, integration)
- [x] Performance Testing
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools plus one read-only code reviewer (first review, four phases, one area).

Diff review: code review. The patch left out `docs/tasks/` and the four generated rubric copies, which
`bundle:check` holds identical to their source.

CI on 94c4aa8ec1f2: green

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| 1: Per-task seed (obs #241) | CONCERNS | Tests pass | T373-QA-1 (amend path) |
| 2: Effort signal (obs #180) | CONCERNS | Tests pass | T373-QA-3 (stale restatements) |
| 3: Duplicate check (obs #219) | CONCERNS | Tests pass | T373-QA-2 (Allowed writes) |
| 4: Authoring rules (obs #181, #204, #215) | CONCERNS | Read | T373-QA-4 (failed sync) |

**Overall Phase Completion**: 4/4 implemented; 0 without a finding.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| `planSeedRuns` one run per task, refuses each defect | PASS | `skills/create-task/tests/from-observation.test.js`; mutation 1 |
| Both new blocks read a file, and a test runs each | PASS | `skills/create-task/tests/overlapping-tasks.test.js` |
| Two seed runs park only their own task | PASS | `skills/create-task/tests/seed-step-block.test.js` |
| Restated `has_integration` rule scores as stated | PASS | `tests/effort-rubric-template-signal.test.js`; mutations 4 and 6 |
| `findOverlappingTasks` lists and excludes as stated | PASS | `skills/create-task/tests/overlapping-tasks.test.js`; mutations 2 and 3 |
| § 5 recorded-answer step | PASS | `skills/create-task/SKILL.md:892` (see T373-QA-4) |
| § 3.5 third-copy item; § 1 and § 1.1 threat question | PASS | `skills/create-task/SKILL.md:645`, `:172`, `:343` |
| qa-task Step 9 concealment rule | PASS | `skills/qa-task/SKILL.md:1276` |
| Overlap search under 2 s | PASS | Record below |
| No new dependency | PASS | `git diff origin/develop...HEAD -- package.json` is empty |
| `npm run test:remote` passes, Mutation Proof recorded | NOT VERIFIED | Record below; cycle 2 re-runs it |
| `bundle:check` | PASS | `130 skill(s) checked, 0 problems` |
| `validate` for create-task and qa-task | PASS | both `✓` |
| CHANGELOG names the six observations | PASS | `changelog-cites.sh task.373`: `cites (task 373)` |
| No `estimated_effort_hours` change elsewhere | PASS | Record below |

### Record: overlap search timing

Head `94c4aa8ec1f2be47976ff88b5b2cb2c9f24c3041`, on the laptop, 386 task directories. Command:

```bash
time command node -e 'require("./skills/create-task/scripts/lib.js").findOverlappingTasks({terms:["create-task"],tasksRoot:"docs/tasks",registryText:require("fs").readFileSync("docs/tasks/task-registry.md","utf8")})'
```

```text
 11:33:20 up 9 days, 17:11,  1 user,  load average: 4.01, 1.91, 1.31   real 0.115s
 11:33:20 up 9 days, 17:11,  1 user,  load average: 4.01, 1.91, 1.31   real 0.123s
 11:33:20 up 9 days, 17:11,  1 user,  load average: 4.01, 1.91, 1.31   real 0.123s
 11:33:21 up 9 days, 17:11,  1 user,  load average: 4.01, 1.91, 1.31   real 0.119s
 11:33:21 up 9 days, 17:11,  1 user,  load average: 4.01, 1.91, 1.31   real 0.113s
```

Median 0.119 s against the 2 s bound. The call returns one open task (373), so the walk is not empty.

### Record: estimated_effort_hours

```bash
git diff origin/develop...HEAD -- docs/tasks ':!docs/tasks/task.373.*' | grep -c '^[-+]estimated_effort_hours'
```

```text
0
```

### Record: full suite

```bash
npm run test:remote
```

```text
▶ server load before the run:
 11:35:28 up 3 days, 12:46,  3 users,  load average: 19.82, 14.59, 10.09
...
ok 4644 - what push-held stops is the push and its hook, ...
✗ the run ended with status 124 (its 30-minute limit, a kill, or a dropped ssh session)
```

**Not completed.** The LAN server was running another project's CI, and the run hit its 30-minute limit.
No `not ok` line appears up to test 4644. GitHub CI on the same head is green.

### Record: Mutation Proof

Run on a copy of the head outside the repository, one change at a time, baseline 66 of 66 green.

mutation-proven: overlap refusal removed from `planSeedRuns` → `planSeedRuns: every partition defect is refused, naming the id or task`, `the § 1.1 split block refuses an id in two tasks` → covered

mutation-proven: status filter removed → `lists every open task holding a term, ...`, `the § 1 block reads its terms from the file, ...` → covered

mutation-proven: only the registry title searched → the same two tests → covered

mutation-proven: template exclusion removed from the test's rule → `an empty template scores has_integration false, and only because of the exclusion`, `a ticked template criterion is still the template's text` → covered

mutation-proven: term alphabet check removed → `an empty term list and a term outside the alphabet are refused`, `the § 1 block refuses a term holding a quote, and runs nothing` → covered

mutation-proven: template paths removed from the rubric → `tests/effort-rubric-template-signal.test.js` fails at load ("the rubric names the task and story templates") → covered

---

## Breaking Changes Validation

None stated, and none found. `seedFromObservations` is unchanged.

---

## Issues Found

### MEDIUM Severity Issues (3)

**Issue: the seed step ignores the destination task**
- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.373.bug.1](./task.373.bug.1.seed-step-ignores-the-destination-task.md)
- **Recommendation**: take the destination's number at step 3
- **Priority**: P2

**Issue: new writes are outside Allowed writes**
- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.373.bug.2](./task.373.bug.2.new-writes-are-outside-allowed-writes.md)
- **Recommendation**: add them to the list
- **Priority**: P2

**Issue: two skills still scan the whole body**
- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.373.bug.3](./task.373.bug.3.inline-restatements-still-scan-the-whole-body.md)
- **Recommendation**: point both at the rubric's rule
- **Priority**: P2

### LOW Severity Issues (1)

T373-QA-4: § 5 step 0 has no accepted tracker answer for a sync that was chosen and failed or was
deferred, while § 4.5 says such a failure never halts.

**Total Issues**: HIGH: 0, MEDIUM: 3, LOW: 1

---

## NFR Assessment

### Performance — PASS
Median 0.119 s for the overlap search.

### Reliability — CONCERNS
The amend path (T373-QA-1) can park an observation on a number with no task.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 55
- `findOverlappingTasks` terms (43 cases) and `planSeedRuns` selection (12 cases): every hostile case
  refused, every legitimate case accepted, 0 escapes. The second argument of `planSeedRuns` is held by
  unit tests, not by these probes.

### Maintainability — CONCERNS
The rubric rule has two stale restatements (T373-QA-3).

---

## Code Review

Anchors checked by `finding-anchors`: all seven `ok`.

**Correctness bugs (6):**

- [medium/high] `skills/create-task/SKILL.md:294` — step 3 seeds with the next number on the amend path → T373-QA-1
- [medium/high] `skills/create-task/SKILL.md:214` — amend, supersede and scratch writes are outside Allowed writes → T373-QA-2
- [medium/high] `skills/create-task/SKILL.md:778` — inline restatement of the keyword scan, also `skills/create-story/SKILL.md:420` → T373-QA-3
- [low/medium] `skills/create-task/SKILL.md:894` — a failed sync has no recordable tracker answer → T373-QA-4
- [low/medium] `skills/create-task/SKILL.md:264` — the reserved range counts amended destinations → fixed with T373-QA-1
- [low/medium] `skills/create-task/SKILL.md:267` — selection and split come from one file, so an entry omitted from both is never seeded → advisory (the plan's design)

**Cleanups (1):**

- `tests/effort-rubric-template-signal.test.js:72` — the test does not guard the rubric's heading and checkbox sentences → advisory

**Boundary**: `true`. `planSeedRuns` and `findOverlappingTasks` refuse input. Run record:
`task.373.qa.1.security.run.json`; cases: `task.373.qa.1.security.cases.json` and
`task.373.qa.1.security.seed-split.cases.json`.

**Step 4b**: the two changed `create-task` blocks are classed as mutating and were not executed by the
snippet engine; `overlapping-tasks.test.js` extracts and runs both. `qa-task` has no changed block.

---

## Regression Testing

| Area | Result |
| --- | --- |
| create-task suites and the rubric test | PASS (66 of 66) |
| `seedFromObservations` and the seed block | PASS (unchanged, covered by the suites above) |
| Bundled rubric copies | PASS (`bundle:check`) |
| GitHub CI on the head | PASS |

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test 'skills/create-task/tests/*.test.js' tests/effort-rubric-template-signal.test.js
npm run test:remote   # did not finish, see the record above
npm run -s bundle:check
npm run -s validate -- skills/create-task/
npm run -s validate -- skills/qa-task/
```

Coverage is not collected in this repository.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T373-QA-1 to T373-QA-4.

### Short-term Actions (Non-Blocking)

1. Consider guarding the rubric's two exclusion sentences in the rubric test.
2. Note that the duplicate check reads single-line frontmatter values only (0 of 386 documents use another form).

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: three medium rule-text defects; no high finding and no failing test.
**Quality Score**: 70/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T373-QA-1 to T373-QA-3 fixed and re-reviewed; a completed `npm run test:remote` recorded.

**Next Steps**: `/qa-fix`, then re-review.
