# Sprint Review Summary - Close the follow-ups from bug 27 and task 360

**Story/Task ID:** task.365
**Completed Date:** 2026-12-14
**Pull Request:** [#1073](https://github.com/Gamaroff/agent-skills/pull/1073)

---

## Summary

Held the remote test runner's stop-on-failure with a test, fixed an unbound `DOC_FILE` in two `/finalise` shell blocks, and corrected three documentation statements that were too strong or incomplete.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A runner test shows the run stops, releases its lock and syncs nothing when `git ls-files` fails
- [x] The `PRIOR_DOD` block gives one number, and halts on an empty, unsubstituted or unreadable `DOC_FILE`
- [x] The bug-mode Status History block halts the same way and leaves the bug report unchanged
- [x] A population test fails when a bash block reads `$DOC_FILE` unbound
- [x] Every mutation in section 8 turned a test red, recorded in the QA report
- [x] Full suite, `lint:shell` and `validate` pass in CI (criterion 7 reworded with the owner's approval)
- [x] `testing-remote.md` states the `--unlock` gap and the unreadable-lock refusal
- [x] No "never removed" or "never finish" claims remain in the three named files
- [x] `CHANGELOG.md` cites the task under `[Unreleased]`

### Key Features Implemented

- **Runner characterisation test**: pins the stop when git cannot list ignored files.
- **`DOC_FILE` binding**: both `/finalise` blocks bind and check their own input.
- **Population test**: finds every bash block that reads `$DOC_FILE` and requires a binding before the first read.

---

## Technical Details

### Files Modified/Created

- `tests/test-remote-runner.test.js` - the runner stop-on-failure test
- `skills/finalise/SKILL.md` - `DOC_FILE` binding and guards in two blocks; wording corrected
- `evals/shared/tests/finalise-bug-mode.test.mjs` - executed-block and population tests
- `docs/contributing/testing-remote.md` - the `--unlock` gap and unreadable-lock refusal
- `CHANGELOG.md` - two entries under `[Unreleased]`

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

- **QA gate:** PASS, 95/100, after two cycles (three cycle-1 findings closed)
- **Pipeline review:** APPROVE
- **Known red tests:** two colab tests also fail on `develop`; filed as bug 28 and not caused by this task

---

## Security & Compliance

- **Security review:** PASS — probe run of the `PRIOR_DOD` guard, 12 candidates, 0 reproduced
- **Compliance:** not applicable

---

## Known Limitations

- The bug-mode Status History block cannot be reached by the fence probe form (no heading of its own); its guard is covered by the executed-block test only.
