# QA Report: Task 373 - create-task checks what it asks and what already exists (cycle 4)

**Task**: [Link to task document](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Gate File**: [task.373.gate.4](./task.373.gate.4.create-task-checks-what-it-asks-and-what-already-exists.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: PASS
**Head**: `928e5638b2c29071f7cbc4c76347e24a56853139`

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T373-QA-10 (`Initial draft` row on an amended task) | FIXED | § 1.1 step 5 words the row `Amended from observation #N` |

## New Findings This Cycle

One low-severity advisory finding (see Code Review). No finding gates.

---

## Executive Summary

All findings from cycles 1 to 3 are closed. The full suite passes at this head.

**Overall Assessment**: PASS
**Deployment Recommendation**: READY

---

## Testing Scope

### Review Methodology

Direct tools plus one read-only code reviewer. Diff review: code review. Reviewer duration_ms 145634.
CI on 928e5638b2c2: green.

---

## Implementation Verification

4/4 phases implemented.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| Functional criteria 1-8 | PASS | As in [task.373.qa.1](./task.373.qa.1.create-task-checks-what-it-asks-and-what-already-exists.md) |
| Overlap search under 2 s | PASS | Record: overlap search timing |
| No new dependency | PASS | `package.json` unchanged |
| `npm run test:remote` passes, Mutation Proof recorded | PASS | Records: full suite, Mutation Proof |
| `bundle:check` | PASS | `130 skill(s) checked, 0 problems` |
| `validate` for create-task and qa-task | PASS | both `✓` |
| CHANGELOG names the six observations | PASS | As in [task.373.qa.1](./task.373.qa.1.create-task-checks-what-it-asks-and-what-already-exists.md) |
| No `estimated_effort_hours` change elsewhere | PASS | Record: estimated_effort_hours |

### Record: overlap search timing

Head `928e5638b2c29071f7cbc4c76347e24a56853139`, on the laptop, 386 task directories. Command:

```bash
time command node -e 'require("./skills/create-task/scripts/lib.js").findOverlappingTasks({terms:["create-task"],tasksRoot:"docs/tasks",registryText:require("fs").readFileSync("docs/tasks/task-registry.md","utf8")})'
```

```text
 12:27:11 up 9 days, 18:04,  1 user,  load average: 1.57, 1.96, 1.90   real 0.101s
 12:27:11 up 9 days, 18:04,  1 user,  load average: 1.57, 1.96, 1.90   real 0.112s
 12:27:11 up 9 days, 18:05,  1 user,  load average: 1.57, 1.96, 1.90   real 0.111s
 12:27:11 up 9 days, 18:05,  1 user,  load average: 1.57, 1.96, 1.90   real 0.109s
 12:27:11 up 9 days, 18:05,  1 user,  load average: 1.57, 1.96, 1.90   real 0.106s
```

Median 0.109 s.

### Record: estimated_effort_hours

```bash
git diff origin/develop...HEAD -- docs/tasks ':!docs/tasks/task.373.*' | grep -c '^[-+]estimated_effort_hours'
```

```text
0
```

### Record: full suite

`npm run test:remote -- --timeout-min 75`, started at head
`928e5638b2c29071f7cbc4c76347e24a56853139`, run on the LAN server.

```text
phase: npm run ci:fast
# tests 10013
# pass 10010
# fail 0
# cancelled 0
# skipped 3
# todo 0
# duration_ms 2478807.742752
TEST_EXIT=0
```

### Record: Mutation Proof

Each run on a copy outside the repository, one change at a time. The first six ran at
`94c4aa8ec` (baseline 66 of 66 green), the seventh at `984de62c0`. `lib.js` and the rubric are
unchanged since `94c4aa8ec`; the only later change to these tests is one added test.

mutation-proven: overlap refusal removed from `planSeedRuns` → `planSeedRuns: every partition defect is refused, naming the id or task`, `the § 1.1 split block refuses an id in two tasks` → covered

mutation-proven: status filter removed → `lists every open task holding a term, ...`, `the § 1 block reads its terms from the file, ...` → covered

mutation-proven: only the registry title searched → the same two tests → covered

mutation-proven: template exclusion removed from the test's rule → `an empty template scores has_integration false, and only because of the exclusion`, `a ticked template criterion is still the template's text` → covered

mutation-proven: term alphabet check removed → `an empty term list and a term outside the alphabet are refused`, `the § 1 block refuses a term holding a quote, and runs nothing` → covered

mutation-proven: template paths removed from the rubric → `tests/effort-rubric-template-signal.test.js` fails at load → covered

mutation-proven: old keyword bullet restored in `create-story` → `no SKILL.md restates the rubric's keyword list` → covered

---

## Breaking Changes Validation

None.

---

## Issues Found

None that gate.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0

---

## NFR Assessment

### Performance — PASS

### Reliability — PASS

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 55, 0 escapes

### Maintainability — PASS

---

## Code Review

**Correctness bugs (1):**

- [low/medium] `skills/create-task/SKILL.md:349` — § 1.1 step 3's section seeding does not say an
  amended task takes only the requested change → advisory, `recommendations.future`

**Cleanups**: none.

**Boundary**: `true`. Run record: `task.373.qa.4.security.run.json`.

---

## Regression Testing

Full suite: 10010 passed, 0 failed, 3 skipped.

---

## Recommendations

1. State in § 1.1 step 3 what an amended task takes from the seed.

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Next Steps**: PR conformance review, then `/finalise`.
