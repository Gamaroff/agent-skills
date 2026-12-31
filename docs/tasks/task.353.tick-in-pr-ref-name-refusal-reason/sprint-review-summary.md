# Sprint Review Summary - tick-in-pr answers a refused ref name with a reason of its own

**Story/Task ID:** task.353
**Completed Date:** 2026-12-06
**Pull Request:** [#1035](https://github.com/Gamaroff/agent-skills/pull/1035)

---

## Summary

`tick-in-pr.js` now answers a `--base` or `--branch` that its ref-name check refuses with the reason `ref-name-refused` (exit 2, unchanged) and a message that names the accepted character set. Before, such a name read as a plain usage error, including a name git accepts such as `fix/a+b`.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A refused name answers `ref-name-refused` at all three call sites, and a generic malformed call still answers `usage`.
- [x] The message names the accepted set, from one rule text (`REF_NAME_RULE`) shared with `pipeline-answers.js`.
- [x] The `conflictFor` message is byte-identical to before.
- [x] No git process was added; the guard stays a pure string check.
- [x] CHANGELOG entry marked Breaking (narrow), with a migration line; doc sweep recorded.

### Key Features Implemented

- **`ref-name-refused` reason**: a `RefNameRefused` error class with a single throw site, mapped in `run`.
- **Shared rule text**: `REF_NAME_RULE` exported from `pipeline-answers.js` and used by both refusal sites.

---

## Technical Details

### Files Modified/Created

- `shared/resources/tick-in-pr.js` - new error class, reason mapping, message with the rule
- `shared/resources/pipeline-answers.js` - exports `REF_NAME_RULE`; `conflictFor` uses it
- `shared/resources/tests/tick-in-pr.test.mjs`, `shared/resources/tests/pipeline-answers.test.mjs` - new and tightened tests
- `CHANGELOG.md` - Breaking (narrow) entry
- 7 generated `skills/*/references/` copies (via `npm run bundle`)

### Architecture/Design Decisions

The ref-name check stays narrower than git on purpose; only the reason and message changed. The new tests use exact equality and `endsWith`, because an `includes` check let a hand-written copy of the rule that extended it slip through.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** Narrow. A caller that matched `reason == "usage"` for this refusal must match `ref-name-refused` or test the exit code. No in-repo caller does.

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 91 in the two touched files; the full fast gate ran 9585 tests, 0 failures.
- **Mutation proofs:** 3 of 3 turn a committed test red; the fourth site is recorded as "no test, by construction".

### Code Review

- **Reviewers:** PR conformance review (inline), verdict APPROVE
- **Approval Status:** ✅ Approved
- **Review Comments Addressed:** none open

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] The accept/reject predicate is unchanged by this diff
- [x] Probe run: 17 candidates executed, 0 reproduced, 0 escaped
- [x] No new dependencies

### Compliance

Not applicable (an internal CLI error-reason rename).

---

## Documentation

- CHANGELOG `[Unreleased]` entry citing (task 353); the doc sweep found no other document restating the refusal reason.

---

## Known Limitations / Future Work

- The security corpus has no ref-name sink, so the predicate has to be probed with inline cases (noted in the gate).
