# QA Report: Task 373 - create-task checks what it asks and what already exists (cycle 3)

**Task**: [Link to task document](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Gate File**: [task.373.gate.3](./task.373.gate.3.create-task-checks-what-it-asks-and-what-already-exists.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: CONCERNS

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T373-QA-5 (id slot) | FIXED | Step 3 fills both slots per destination |
| T373-QA-6 (amend route) | PARTIAL | The route exists; its Change Log wording is wrong (T373-QA-10) |
| T373-QA-7 (concealment precedence) | FIXED | Stated at the Step 3b gate mapping |
| T373-QA-8 (ordering note) | FIXED | Allowed writes cites § 1 and § 1.2 |
| T373-QA-9 (`[]`) | FIXED | Says which fields are searched |

## New Findings This Cycle

T373-QA-10 (medium), and one advisory finding on `--from-observation` step 4.

---

## Executive Summary

One medium defect on the amend route. No high finding in three cycles.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Review Methodology

Direct tools plus one read-only code reviewer, scoped to the three files changed since gate 2.
Diff review: code review. Reviewer duration_ms 127458. CI on 15ba0c45eb50: pending.

---

## Implementation Verification

4/4 phases implemented. Phase 3 carries T373-QA-10.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| Functional criteria 1-8 | PASS | As in [task.373.qa.1](./task.373.qa.1.create-task-checks-what-it-asks-and-what-already-exists.md) |
| Overlap search under 2 s | PASS | Record below |
| `npm run test:remote` passes, Mutation Proof recorded | NOT VERIFIED | Not yet completed; proofs in [task.373.qa.2](./task.373.qa.2.create-task-checks-what-it-asks-and-what-already-exists.md) |
| `bundle:check`, `validate`, CHANGELOG, no new dependency | PASS | As in cycle 2 |

### Record: overlap search timing

Head `15ba0c45eb50b31eb74930c301d9fda4f9fccf43`, command as in cycle 2.

```text
 12:21:01 up 9 days, 17:58,  1 user,  load average: 7.02, 3.17, 2.12   real 0.115s
 12:21:01 up 9 days, 17:58,  1 user,  load average: 7.02, 3.17, 2.12   real 0.128s
 12:21:01 up 9 days, 17:58,  1 user,  load average: 7.02, 3.17, 2.12   real 0.110s
 12:21:01 up 9 days, 17:58,  1 user,  load average: 7.02, 3.17, 2.12   real 0.115s
 12:21:01 up 9 days, 17:58,  1 user,  load average: 7.02, 3.17, 2.12   real 0.110s
```

Median 0.115 s.

---

## Breaking Changes Validation

None.

---

## Issues Found

T373-QA-10, MEDIUM: an amended task gains an `Initial draft` Change Log row.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 0

---

## NFR Assessment

### Performance — PASS

### Reliability — PASS

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 55, 0 escapes

### Maintainability — CONCERNS

---

## Code Review

**Correctness bugs (2):**

- [medium/high] `skills/create-task/SKILL.md:363` — amend route writes `Initial draft` → T373-QA-10
- [low/medium] `skills/create-task/SKILL.md:221` — step 4 and the amend skip list → advisory

**Cleanups**: none.

**Boundary**: `true`. Run record: `task.373.qa.3.security.run.json`.

---

## Regression Testing

Targeted suites: 74 of 74 at the cycle 2 fix.

---

## Recommendations

1. Fix T373-QA-10.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Next Steps**: `/qa-fix`, then re-review.
