# Sprint Review Summary - Task 320's accepted residual is closed

**Story/Task ID:** task.326
**Completed Date:** 2026-12-01
**Completed By:** Lorien Gamaroff (develop-task pipeline)
**Pull Request:** [#996](https://github.com/Gamaroff/agent-skills/pull/996)

---

## Summary

Closes the three findings accepted at task 320's QA loop limit. The re-run criteria scan now reads comment blocks the way Markdown does, and the CI config reader refuses every top-level key it cannot read plainly instead of falling back to the defaults.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] #1 A column-0 comment opener inside an HTML block no longer hides a fenced heading: a document that holds any HTML block is searched whole, and a listed command in it is refused (`scan-broken`)
- [x] #2 An indented closed comment answers as a column-0 one; an opener on a list-marker line is refused (criterion amended, approved)
- [x] #3 An exact `ci` or `pipeline` key behind `?` with a comment, or as an alias, is refused
- [x] #4 Task 320's DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked
- [x] #5 Every T320-CR-501 assertion holds unchanged
- [x] #6 Every new test was red before its change (14 tests, recorded)
- [x] #7 Reverting any one remedy turns a named test red (the one dead remedy was removed)
- [x] #8 `npm test` passes under `CI=true`; `npm run bundle` leaves no diff
- [x] #9 Corpus comparison with `develop`: 5249 Markdown and 1320 YAML files, 0 changed answers
- [x] #10 CHANGELOG `[Unreleased]` cites (task 326) and names the refused spellings
- [x] #11 Task 320's bug 5 reads Closed, citing this task

### Key Features Implemented

- **HTML-block-aware criteria scan**: `holdsHtmlBlock` and `opensComment` in `finalise-rerun-at-head.js` follow Markdown's comment and HTML-block rules.
- **Not-plain-key refusal**: `RE_NOT_PLAIN_KEY` in `ci-tree-equivalence.js` refuses any top-level row that starts with a YAML indicator or is a merge key.

---

## Technical Details

### Files Modified/Created

- `shared/resources/finalise-rerun-at-head.js` - comment-block and HTML-block handling
- `shared/resources/ci-tree-equivalence.js` - `writtenKeys` refusal; dead trailing-comment strip removed
- `shared/resources/tests/finalise-rerun-at-head.test.mjs`, `ci-tree-equivalence.test.mjs`, `push-policy.test.mjs` - 14 new tests
- `docs/reference/configuration.md` - the refusal documented
- `CHANGELOG.md` - two `[Unreleased]` entries
- `skills/*/references/` - regenerated bundled copies

### Architecture/Design Decisions

At the third QA strike the contract was narrowed (user decision): rather than track every HTML block precisely, a document that holds one is searched whole, which fails toward refusal.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** A `skills-config.yaml` whose top-level `ci` or `pipeline` key is written with `?`, an alias, an anchor, a tag, a flow collection, a block scalar or a merge key is now refused. Migration: write the key plainly.

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 14 new tests across three suites; 180/180 in the two engine suites at head
- **Security probes:** 220 executed, 0 reproduced, 0 escaped
- **Test Coverage:** every remedy has a named test that goes red on its revert

### Code Review

- **Reviewers:** `/review-pr` (APPROVE, pr-review.2); diff code review on every QA cycle
- **Approval Status:** ✅ Approved
- **Review Comments Addressed:** all (PC-1 and PC-2 closed)

---

## Security & Compliance

### Security Review

✅ **Security Review Completed** — boundary probed, held at head 7966d6f00.

### Compliance Review

Not applicable: internal parsers only.

---

## Documentation

- [x] `docs/reference/configuration.md:471` updated
- [x] CHANGELOG updated

---

## Demo Notes

### How to Verify

1. Run `command node --test shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/push-policy.test.mjs`.
2. Expected: 180 pass, 0 fail.

---

## Known Limitations and Future Work

- T326-CR-701 (medium, pre-existing; waived at gate 7 by Lorien Gamaroff) and the `1. <!-- c` withoutComments shape go to one follow-up task.
- The QA loop needed 8 cycles, with three budget extensions approved by the owner.
