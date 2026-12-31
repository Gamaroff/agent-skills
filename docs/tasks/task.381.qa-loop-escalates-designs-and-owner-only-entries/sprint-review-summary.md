# Sprint Review Summary - The QA loop escalates designs and owner-only entries

**Story/Task ID:** task.381
**Completed Date:** 2026-12-31
**Completed By:** Lorien Gamaroff (develop-next pipeline run)
**Pull Request:** [#1118](https://github.com/Gamaroff/agent-skills/pull/1118)

---

## Summary

The automated review-and-fix loop now stops and asks the owner when only the owner can decide, instead of spending more cycles on it.

---

## What Was Delivered

### Acceptance Criteria Met

All 16 success criteria, each cited in `task.381.dod.2.ac.json`.

### Key Features Implemented

- **Owner-decision halt**: a gate whose open entries are all owner-only halts for the owner.
- **Design-decision halt**: a HIGH finding on the same file in two consecutive gates asks the owner to keep, replace or waive.
- **Accept the residual**: offered only when the writer would accept the gate (`accept-qa-residual.js --check`).
- **Gate comment**: a `qa-gate-{N}` tracker comment is posted if missing after every gate the loop reads.

---

## Technical Details

### Files Modified/Created

See § 7 of the task document.

### Architecture/Design Decisions

The resume refusal is measured against the commit the gate judged, in its own script (`owner-change-since-gate.sh`).

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** none for consumers; the loop halts in two new cases

---

## Testing & Quality Assurance

- **Tests:** 10,274 pass, 0 fail, 3 skipped on the LAN server; CI green
- **QA:** 7 gates, final PASS (100/100)
- **PR review:** APPROVE (`task.381.pr-review.3`)

---

## Security & Compliance

- Security: PASS. Three low cases in the gate reader were found and fixed during finalise.
- Compliance: not applicable.

---

## Documentation

`CHANGELOG.md`, the QA loop document, the resume contract, `docs/runbooks/qa-flow.md`, both `develop-*` READMEs.

---

## Demo Notes

### How to Verify

1. Run `command node --test evals/shared/tests/qa-owner-decision-wiring.test.mjs`.
2. Read "How the loop ends" in `docs/runbooks/qa-flow.md`.

---

## Impact & Value

### User Impact

The owner is asked once, early, instead of after the cycle budget is spent.

### Technical Impact

Halt choices match what the writer will accept.

---

## Known Limitations & Future Work

- `--severity`: a `#` comment on a severity line drops the severity (T381-CR-701).
- Only one-line gate entries with bare keys are read; quoted keys or an entry wrapped over two lines are not.
- The CHANGELOG does not mention that flow-style NFR statuses are now read.

---

**Status:** ✅ **ACCEPTED**
