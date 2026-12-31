# Sprint Review Summary - Close three edges of the variable-command spawn guard

**Story/Task ID:** task.362
**Completed Date:** 2026-12-15
**Completed By:** Claude (develop-next / develop-task pipeline)
**Pull Request:** [#1084](https://github.com/Gamaroff/agent-skills/pull/1084)

---

## Summary

The test guard that catches child-process calls able to overflow Node's 1 MiB output buffer now reads template-literal commands. It reads options only from the argument Node actually uses, and its stdio calibration cases now tell a correct reader from a wrong one. This closes the edges deferred from task 358's QA gate 5 (T358-CR-9, T358-CR-10).

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A template-literal command with an interpolation and no bound is flagged. The same call with a literal bound is not.
- [x] Options in a second top-level object argument, which Node ignores, read as unbounded and as not exempt.
- [x] The two `jira-sync-card-summary.test.mjs` calls carry a literal `maxBuffer`, and the live-tree scan flags nothing.
- [x] Each new or replaced calibration case goes red when its behaviour is reverted, recorded in qa.3 with the test that went red.
- [x] Every stdio calibration case fails when `ignoresStdio` is reverted to the old text match.
- [x] `npm run bundle:check` and `prettier --check` are clean.
- [x] CHANGELOG `[Unreleased]` cites (task 362).
- [x] The guard header states what it covers and what it leaves out.

### Key Features Implemented

- **Template-literal reading**: `templateHasInterpolation` makes an interpolated template a variable command. A template with no interpolation is left to the literal-command scans.
- **Positional options reader**: options are read from `arg[1]` for `exec`/`execSync`, and for `execFile(Sync)`/`spawn(Sync)` from `arg[1]` when it is an object, else from `arg[2]`. They are read only when that argument is an object literal.
- **One test per calibration case**: a `calibrationCases` helper, so a mutation run names every case it turns red.

---

## Technical Details

### Files Modified/Created

- `shared/resources/tests/git-output-bounded.test.mjs` - scanner changes, calibration cases, header coverage notes
- `shared/resources/tests/jira-sync-card-summary.test.mjs` - literal `maxBuffer` on two `execSync` calls
- `CHANGELOG.md` - `[Unreleased]` entry

### Architecture/Design Decisions

The guard reads options by position, because that is what Node does. This replaced the planned "more than one object argument" rule in QA cycle 1 (T362-CR-1). Each scan owns one shape, so a call is never judged by both.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None (test-only change)

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 27 calibration cases, each its own test, plus the live-tree scans (39 tests in the file)
- **Test Coverage:** every calibration case is mutation-proven (qa.3 mutation table)

### Code Review

- **Reviewers:** `/review-pr` conformance review (pr-review.1, pr-review.2), QA code review in 3 cycles
- **Approval Status:** ✅ Approved (APPROVE)
- **Review Comments Addressed:** All. The QA gate closed with 0 open findings.

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] No secrets or unsafe patterns introduced
- [x] Boundary probed (6 cases). The owner override was recorded for the engine's array-scoring artefact, with direct-call evidence.
- [x] No new dependencies

### Compliance Review

✅ **Not applicable**: an internal test-suite change with no personal, payment, UI or health data.

---

## Documentation

### Updated Documentation

- [x] Guard header coverage and NOT-covered notes
- [x] CHANGELOG entry

### Documentation Links

- DoD: `task.362.dod.2.variable-spawn-guard-edges.md`
- QA: `task.362.qa.3.variable-spawn-guard-edges.md`

---

## Demo Notes

### How to Verify

1. `command node --test shared/resources/tests/git-output-bounded.test.mjs`
2. Expect 39/39 passing, including each `template calibration:` and `options calibration:` case.

---

## Impact & Value

### Technical Impact

A child-process call whose output can exceed 1 MiB is now caught in CI even when its command is a template literal, or its options sit in an argument Node ignores. That makes silent output truncation less likely.

---

## Known Limitations & Future Work

### Current Limitations

- T362-CR-3: a backtick `git` in the argv shape (`execFileSync(\`git\`, [...])`) is read by neither scan. The header documents this.
- T362-CR-4: a bounded call with a nested template reads as unbounded. This is a fail-safe false red.

### Suggested Follow-Up Stories

- Let `ARGV_CALL` accept a backtick `git` with no interpolation.
- Give the probe engine length-based scoring for array-returning classifiers, so no override is needed.

---

## Metrics _(if applicable)_

- **Lines of Code Changed:** +298 / -29 (code and CHANGELOG)
- **QA Cycles:** 3 (CONCERNS 80, PASS 100, PASS 100)

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
