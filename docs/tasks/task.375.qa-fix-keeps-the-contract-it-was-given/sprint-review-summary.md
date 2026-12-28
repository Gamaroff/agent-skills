# Sprint Review Summary - qa-fix keeps the contract it was given

**Story/Task ID:** task.375
**Completed Date:** 2026-12-28
**Pull Request:** #1103
**Issue:** #1092

---

## Summary

`qa-fix` now checks its own fixes against the contract it was given: the success criteria, the option the user approved, and the files its gate can see.

---

## What Was Delivered

### Acceptance Criteria Met

All 17 criteria are met. In short:

- [x] A finding whose fix would contradict a success criterion is left open and reported, not fixed.
- [x] After applying fixes, every criterion the diff touches is re-read.
- [x] An approved option is built as worded, or the unbuilt clauses are reported.
- [x] An approved narrowing is applied where `qa-fix` may edit, and listed elsewhere.
- [x] Step 5a refuses an unapproved change to a criterion's text.
- [x] The fast gate runs with the work item's untracked files visible.

### Key Features Implemented

- **Criterion conflict check** (Step 2b).
- **`criterion-evidence-shape.sh`**: refuses unapproved criterion changes.
- **`run-with-untracked-visible.sh`**: shows untracked files to the gate, then restores them.

---

## Technical Details

### Files Modified/Created

- `skills/qa-fix/SKILL.md` - the new rules in Steps 2a, 2b, 3, 4, 5, 5a and 7
- `shared/resources/criterion-evidence-shape.sh` - new
- `shared/resources/run-with-untracked-visible.sh` - new
- `shared/resources/develop-pipeline-step-5-6-qa-loop.md` - passes an approved option to `qa-fix` word for word
- `tests/qa-fix-contract.test.js`, `tests/qa-fix-criteria-evidence.test.js`, `shared/resources/tests/run-with-untracked-visible.test.mjs` - new tests

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** none; no consumer action needed

---

## Testing & Quality Assurance

- QA gate 8: PASS (100/100) after 8 cycles.
- CI on PR #1103: all 6 checks green.
- Security: 70 probes on the new scripts and the Step 5a guard, none reproduced.

---

## Known Limitations and Future Work

- Any new `approved by <name>` text counts as approval; the name is not checked.
- An indented note added under a criterion can relax it and still passes Step 5a.
- An unindented line directly under a criterion is not read.
- The wrapper's nine mutations were recorded before its last one-line change and were not re-run.
- Open low findings are listed under Deferred Work in the task document.
