# QA Report: Task 360 - finalise bug-path follow-ups from task 359 (cycle 2)

**Task**: [task.360.finalise-bug-path-follow-ups.md](./task.360.finalise-bug-path-follow-ups.md)
**Gate File**: [task.360.gate.2.finalise-bug-path-follow-ups.yml](./task.360.gate.2.finalise-bug-path-follow-ups.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-10
**Testing Completed**: 2026-12-10
**Gate Status**: PASS

---

## Executive Summary

The refusal and the Step 7.4 guards work as specified, and both cycle-1 findings are fixed. The refute pass read the whole branch to find a false claim, and found three. All are about what used to happen, or why an engine fails. None changes what the code does.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T360-QA-1: unused helper `tick74Block` | ✅ FIXED | removed; both test files still pass 156/156 |
| T360-QA-2: stale comment and test title | ✅ FIXED | the case now says 7.4 and 6a are run by hand with a stale kind; assertions unchanged |

Re-review scope: whole branch diff, reviewed to refute (cycle 2). `SAFETY_REPROBE=false`.

---

## New Findings This Cycle

- **[low]** T360-QA-3 `CHANGELOG.md:87`: the old behaviour is wrong for a general bug → state both cases
- **[low]** T360-QA-4 `skills/finalise/SKILL.md:84`: the `--bug` paragraph, the HALT text and a test comment repeat it → state both cases
- **[low]** T360-QA-5 `skills/finalise/SKILL.md:2113`: "The registry is not at fault" is not always true → name an unreadable registry as a cause

---

## Testing Scope

### Review Methodology

- **Approach:** direct tools, plus one Explore reviewer with the refute directive (dispatched 2026-12-10T21:13:30Z; 76 s, `duration_ms` 76449).
- **Diff review:** code review.
- **CI:** `CI_SUMMARY=CI on 5c00896efaed: pending`.
- **Step 4b:** no bash block changed since cycle 1, so that result stands.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1 | PASS | Verified | 156/156 |
| Phase 2 | PASS | Verified | Behaviour holds; three wording findings |
| Phase 3 | PASS | Verified | Fast gate on this content: 9757 tests, 9754 pass, 0 fail, 3 skipped |

---

## Success Criteria Verification

All criteria read PASS, as in [cycle 1](./task.360.qa.1.finalise-bug-path-follow-ups.md), which holds the evidence table and the mutation proofs. `skills/finalise/SKILL.md` has not changed since, so those proofs still describe this head. `criteria-drift.js`: `clean`.

---

## Breaking Changes Validation

Documented with a migration path. T360-QA-3 corrects the "before" half of the description; the migration itself is right.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 3 (listed above)

---

## NFR Assessment

- **Performance — PASS**: no runtime path changed.
- **Reliability — PASS**: an unreadable registry also reaches the new HALT, which is the right outcome.
- **Security — PASS**: evidence measured; probes executed 14, escaped 0. Record: `task.360.qa.2.security.run.json`.
- **Maintainability — PASS**: three wording findings open.

---

## Code Review

**Correctness bugs (3, all low severity, high confidence).** QA reproduced each in a scratch repository, with a control.

- `CHANGELOG.md:87` (CR-1) and `skills/finalise/SKILL.md:84` (CR-2). With a gate, a review and an open PR all supplied:

  | Document, `--kind task` | `finalise-preconditions.js check` |
  | --- | --- |
  | `bug.14.name.md` | `usage — bug.14.name.md is not a task document name`, exit 2 |
  | `task.67.bug.3.name.md` | `ok (task task.67)`, exit 0: it reads the parent's gate |
  | `task.67.x.md` (control) | `ok (task task.67)`, exit 0 |

  The engine is byte-identical on the base, so this is how it behaved before the branch too.
- `skills/finalise/SKILL.md:2113` (CR-3). With `docs/tasks/task-registry.md` as a directory, `registry-tick.js` throws `EISDIR` and exits 2 with no payload. Control: the same call with no registry answers `no-registry`, exit 0.

**Cleanups (0):** none.

`boundary: true`, `probes_executed: 14`, `escaped: 0`, verdict `engages`.

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED
**Next Steps**: correct the three statements, then re-review
