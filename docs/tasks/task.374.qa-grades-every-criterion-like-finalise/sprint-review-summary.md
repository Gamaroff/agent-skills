# Sprint Review Summary - QA grades every criterion the way finalise does

**Story/Task ID:** task.374
**Completed Date:** 2026-12-27
**Completed By:** develop-task pipeline
**Pull Request:** [#1102](https://github.com/Gamaroff/agent-skills/pull/1102)

---

## Summary

QA now grades every acceptance criterion with the same definitions `/finalise` uses. A gate that skips or wrongly passes a criterion is refused while there is still time to fix it.

---

## What Was Delivered

### Key Features Implemented

- **Criterion grades:** every QA gate carries a `criteria_grades` block with one grade per criterion.
- **Read-back checks:** the gate is refused for an ungraded criterion, a behaviour pass with no test, a set criterion with an unmapped member, a missing record, or a verdict that disagrees with its grades.
- **`boundary: internal` check:** an invalid reason for skipping a security probe is refused, by QA and by `/finalise`.
- **Story dispatches:** the story pipeline now passes the record-criteria listing to QA, as the task pipeline does.

---

## Technical Details

### Files Modified/Created

- `shared/resources/criteria-grades.js` - new grading engine
- `shared/resources/internal-boundary.js` - new reason check
- `shared/resources/qa-read-back.js` - calls both engines
- `shared/resources/qa-record-criteria.md` - the record rule, stated once
- `skills/qa-task/`, `skills/qa-story/`, `skills/finalise/` - `SKILL.md` updates
- Tests under `shared/resources/tests/`, `evals/shared/tests/` and `tests/`

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** a QA gate now needs a `criteria_grades` block. This affects work in flight when it merges.

---

## Testing & Quality Assurance

- **Full suite:** 10060 tests, 10057 pass, 0 fail, 3 skipped (on `c8a3f942b`)
- **CI:** all 6 checks green on `1afc2ef47`
- **QA:** 7 cycles; final gate PASS (100/100)
- **PR review:** APPROVE

---

## Security & Compliance

- Security checks pass. 59 probe cases ran; none reproduced a defect.
- Compliance: not applicable.

---

## Demo Notes

### How to Verify

1. Write a QA gate that leaves one criterion out of `criteria_grades`.
2. Run `node skills/qa-task/references/qa-read-back.js --doc <task file>`.
3. It exits 1 and names the missing criterion.

---

## Known Limitations & Future Work

- A header comment in `record-criteria-dispatch.test.mjs` is stale.
- Not every word of the set-criterion flag has its own test.
- An internal-boundary reason of a bare `path#export`, with no sentence, is accepted.

---

**Status:** ✅ **ACCEPTED**
