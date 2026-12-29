# Sprint Review Summary - The docs-only CI check fits its time limit and stops at it

**Story/Task ID:** task.387
**Completed Date:** 2026-12-29
**Completed By:** develop-task pipeline
**Pull Request:** [#1105](https://github.com/Gamaroff/agent-skills/pull/1105)

---

## Summary

The shortcut that lets a documentation-only change skip a full CI wait now works in this repository. It stops
everything it started when it runs out of time, and it says why it did not pass.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A timed-out or signalled check stops its whole process group: `SIGTERM`, up to 5 s, then `SIGKILL`
- [x] A check that does not pass writes its reason, and the `/finalise` poll shows that line
- [x] The repository's check runs the format check, the documentation-reading tests and the evals
- [x] Median run time 241 s, against a 285 s bound (half the limit)
- [x] A guard test fails when a documentation-reading test drops out of that list
- [x] `CHANGELOG.md`, the configuration reference and three skill documents updated

---

## Technical Details

### Files Modified/Created

- `shared/resources/ci-tree-equivalence.js` - stop sequence and reason line
- `shared/resources/finalise-ci-poll.sh` - prints the reason when the check fails
- `package.json` - `test:docs` and `test:docs:suite`
- `skills-config.yaml` - narrower `checkCommand`
- `tests/lib/docs-reads.js`, `tests/docs-check-coverage.test.js` - the detector and its guard

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** none. Stopping a check can now add up to 5 s after its time limit.

---

## Testing & Quality Assurance

- Seven QA cycles: five budgeted and two extra, granted by the owner. The last gate is PASS, 100/100.
- PR conformance review: APPROVE.
- All six CI checks green on `da4763b57`.
- Security probe: 92 cases from the guard's own samples, none reproduced.

---

## Demo Notes

1. Run `npm run test:docs`.
2. Run `npm run format:check && npm run test:docs && npm run eval:all` and time it.
3. Set `ci.docsOnly.checkTimeoutSeconds` very low and confirm the check leaves no process behind.

---

## Known Limitations & Future Work

- The guard promises only the source forms its own test asserts. Other forms are listed by hand in the test.
- A process that leaves the check's process group, with nothing forwarding the signal to it, is not stopped.
- A check stopped for producing too much output is still killed at once, without the grace period (observation #268).

---

**Status:** ✅ **ACCEPTED**
