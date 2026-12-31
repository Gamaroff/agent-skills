# QA Report: Task 373 - create-task checks what it asks and what already exists (cycle 2)

**Task**: [Link to task document](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Gate File**: [task.373.gate.2](./task.373.gate.2.create-task-checks-what-it-asks-and-what-already-exists.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: CONCERNS

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T373-QA-1 (seed step and amend path) | PARTIAL | Step 3 takes the right number; its id slot is still wrong (T373-QA-5) |
| T373-QA-2 (Allowed writes) | PARTIAL | The new entries are present; the § 1.2 note is missing (T373-QA-8) |
| T373-QA-3 (restated keyword scan) | FIXED | Both bullets cite the rubric; a test fails on a restated list |
| T373-QA-4 (failed tracker sync) | FIXED | `skills/create-task/SKILL.md` § 5 step 0 accepts it |

## New Findings This Cycle

T373-QA-6 (amend has no route), T373-QA-7 (concealment precedence), T373-QA-9 (`[]` overstated).

---

## Executive Summary

The full-diff refute pass found four medium rule-text defects and one low one. Two are gaps in cycle 1's
own fixes. Probes, targeted suites and timing pass.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Targeted tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1100)

### Review Methodology

Direct tools plus one read-only code reviewer told to refute, over the whole branch diff (cycle 2).
The patch left out `docs/tasks/` and the four generated rubric copies.

Diff review: code review (not docs-only). Reviewer duration_ms 276721.

CI on 984de62c07af: pending

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1: Per-task seed | CONCERNS | T373-QA-5 |
| 2: Effort signal | PASS | |
| 3: Duplicate check | CONCERNS | T373-QA-6, T373-QA-8, T373-QA-9 |
| 4: Authoring rules | CONCERNS | T373-QA-7 |

**Overall Phase Completion**: 4/4 implemented.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| Functional criteria 1-8 | PASS | As in [task.373.qa.1](./task.373.qa.1.create-task-checks-what-it-asks-and-what-already-exists.md); findings above are outside their wording |
| Overlap search under 2 s | PASS | Record below |
| No new dependency | PASS | `git diff origin/develop...HEAD -- package.json` prints 0 lines |
| `npm run test:remote` passes, Mutation Proof recorded | NOT VERIFIED | Records below |
| `bundle:check`, `validate`, CHANGELOG | PASS | `130 skill(s) checked, 0 problems` |
| No `estimated_effort_hours` change elsewhere | PASS | Record below |

### Record: overlap search timing

Head `984de62c07af498fa3348816b2d9481e3465e431`, on the laptop, 386 task directories. Command:

```bash
time command node -e 'require("./skills/create-task/scripts/lib.js").findOverlappingTasks({terms:["create-task"],tasksRoot:"docs/tasks",registryText:require("fs").readFileSync("docs/tasks/task-registry.md","utf8")})'
```

```text
 12:10:51 up 9 days, 17:48,  1 user,  load average: 1.51, 1.41, 1.80   real 0.114s
 12:10:52 up 9 days, 17:48,  1 user,  load average: 1.51, 1.41, 1.80   real 0.109s
 12:10:52 up 9 days, 17:48,  1 user,  load average: 1.51, 1.41, 1.80   real 0.113s
 12:10:52 up 9 days, 17:48,  1 user,  load average: 1.51, 1.41, 1.80   real 0.109s
 12:10:52 up 9 days, 17:48,  1 user,  load average: 1.51, 1.41, 1.80   real 0.117s
```

Median 0.113 s.

### Record: estimated_effort_hours

```bash
git diff origin/develop...HEAD -- docs/tasks ':!docs/tasks/task.373.*' | grep -c '^[-+]estimated_effort_hours'
```

```text
0
```

### Record: Mutation Proof

mutation-proven: overlap refusal removed from `planSeedRuns` → `planSeedRuns: every partition defect is refused, naming the id or task`, `the § 1.1 split block refuses an id in two tasks` → covered

mutation-proven: status filter removed → `lists every open task holding a term, ...`, `the § 1 block reads its terms from the file, ...` → covered

mutation-proven: only the registry title searched → the same two tests → covered

mutation-proven: template exclusion removed from the test's rule → `an empty template scores has_integration false, and only because of the exclusion`, `a ticked template criterion is still the template's text` → covered

mutation-proven: term alphabet check removed → `an empty term list and a term outside the alphabet are refused`, `the § 1 block refuses a term holding a quote, and runs nothing` → covered

mutation-proven: template paths removed from the rubric → `tests/effort-rubric-template-signal.test.js` fails at load → covered

mutation-proven: old keyword bullet restored in `create-story` → `no SKILL.md restates the rubric's keyword list` → covered

---

## Breaking Changes Validation

None stated, and none found.

---

## Issues Found

| Id | Severity | Bug report |
| --- | --- | --- |
| T373-QA-5 | MEDIUM | [task.373.bug.4](./task.373.bug.4.seed-step-fills-the-id-slot-with-every-entry.md) |
| T373-QA-6 | MEDIUM | [task.373.bug.5](./task.373.bug.5.amend-choice-has-no-route.md) |
| T373-QA-7 | MEDIUM | [task.373.bug.6](./task.373.bug.6.concealment-rule-conflicts-with-the-gate-mapping.md) |
| T373-QA-8 | MEDIUM | [task.373.bug.7](./task.373.bug.7.ordering-note-is-outside-allowed-writes.md) |
| T373-QA-9 | LOW | none |

**Total Issues**: HIGH: 0, MEDIUM: 4, LOW: 1

---

## NFR Assessment

### Performance — PASS
Median 0.113 s.

### Reliability — CONCERNS
A split run can still park every entry on one task.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 55, 0 escapes

### Maintainability — CONCERNS
Two closed lists and one precedence rule are incomplete.

---

## Code Review

Anchors checked by `finding-anchors` at `984de62c0`: all nine `ok`.

**Correctness bugs (8):**

- [medium/high] `skills/create-task/SKILL.md:301` — every id in the id slot → T373-QA-5
- [medium/high] `skills/create-task/SKILL.md:354` — amend has no route → T373-QA-6
- [medium/high] `skills/qa-task/SKILL.md:1279` — concealment precedence → T373-QA-7
- [medium/high] `skills/create-task/SKILL.md:94` — § 1.2 note not allowed → T373-QA-8
- [medium/high] `shared/resources/effort-estimation-rubric.md:35` — a template label still counts → **not gated**
- [low/high] `skills/create-task/SKILL.md:225` — `[]` overstated → T373-QA-9
- [low/medium] `skills/create-task/SKILL.md:218` — supersede edit: body status and timing → advisory, fixed with T373-QA-6
- [low/low] `skills/create-task/scripts/lib.js:536` — `completed` synonym → advisory

**Cleanups (1):** `overlapping-tasks.test.js:176`, a marker assertion that cannot fail → advisory.

**Why the label finding is not gated.** The reviewed task document, § Technical Background (lines
185-186), says a filled `**Migration Path**:` line is the author's text and still counts, and
`a keyword the author wrote counts` asserts it. It is a question for the owner, not a defect.

**Boundary**: `true`. Run record: `task.373.qa.2.security.run.json`.

---

## Regression Testing

| Area | Result |
| --- | --- |
| create-task suites, rubric test, bundled-links | PASS (74 of 74) |
| Bundled rubric copies | PASS (`bundle:check`) |

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T373-QA-5 to T373-QA-9.
2. Complete `npm run test:remote` at the final head.

### Short-term Actions (Non-Blocking)

1. Owner question: should a template line's fixed label be ignored by the effort signal?

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 60/100
**Deployment Recommendation**: CONDITIONAL
**Next Steps**: `/qa-fix`, then re-review.
