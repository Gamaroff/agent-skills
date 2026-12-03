# Sprint Review Summary - red-first.js lists subtests declared after a runtime t.skip()

**Story/Task ID:** task.338
**Completed Date:** 2026-12-02
**Completed By:** develop-task pipeline (via /develop-next)
**Pull Request:** [#1003](https://github.com/Gamaroff/agent-skills/pull/1003)

---

## Summary

`red-first.js tap` now keeps every skipped or todo entry out of base subtraction, so a subtest declared after a runtime `t.skip()` is listed and needs a red-first proof instead of being silently dropped.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] The § 3 reproduction lists `rs` with result `green`
- [x] A real-node TAP test covers the runtime `t.skip()`-then-return shape, and was red on the merge base
- [x] Restoring `l.directive && l.childless` turns that test red (recorded in the QA report)
- [x] `npm run test:remote`, `npm run bundle:check` and `prettier --check` pass
- [x] `mutation-proving.md` and `CHANGELOG.md` state the rule

### Key Features Implemented

- **Skip-subtraction rule**: `newTests` uses `Boolean(l.directive)`, so a skipped or todo entry is never cancelled against the base, children or not.

---

## Technical Details

### Files Modified/Created

- `shared/resources/red-first.js` - the `unseen` condition and the header doc
- `shared/resources/tests/red-first.test.mjs` - the runtime `t.skip()` real-node TAP test
- `shared/resources/mutation-proving.md` - the rule's prose
- `CHANGELOG.md` - Fixed entry (task 338)
- 8 bundled `skills/*/references/` copies (regenerated)

### Architecture/Design Decisions

Over-listing an unchanged skipped test is accepted by design: an extra row needs a proof, while a missing row is invisible.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 1 test added in `shared/resources/tests/red-first.test.mjs`
- **Full suite:** 9437 tests, 0 failures (LAN server, `CI=true`)
- **Mutation proof:** the old condition turns only the new test red (32 pass, 1 fail)

### Code Review

- **Reviewers:** QA diff reviewer (2 low advisory findings); `/review-pr` conformance lens (APPROVE, 0 findings)
- **QA Gate:** PASS 100/100, 1 cycle

---

## Security & Compliance

- Security: PASS — not a boundary; no secrets, unsafe patterns or dependency changes
- Compliance: not applicable (internal tooling)

---

## Known Limitations and Future Work

- CR-2 (advisory): state in `mutation-proving.md` and the `newTests` comment that the children of a todo test carry `# TODO` and are listed too.
