# Sprint Review Summary - develop-next pins every force-push lease to the SHA it checked

**Story/Task ID:** task.350
**Completed Date:** 2026-12-04
**Completed By:** Claude (develop-next pipeline), owner Lorien Gamaroff
**Pull Request:** [#1024](https://github.com/Gamaroff/agent-skills/pull/1024)

---

## Summary

`/develop-next` Step 3 force-pushes the item branch twice: once in the tick block's stale arm and once in the refusal block. Both pushes, and every recovery command their HALTs print, now name the exact SHA origin is expected to hold. A push made after the fetch is now refused rather than silently overwritten. This matches what develop-batch has done since task 336.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] F1: no `force-with-lease` in `skills/develop-next/SKILL.md` is bare. Each of the five sites names `<branch>:<sha>`.
- [x] F2: in the stale arm, an outside commit pushed after the guard survives. The push is refused, and so is the printed recovery.
- [x] F3: the same holds for the refusal block's push.
- [x] F4: with no outside push, both flows behave as before.
- [x] P1: no new fetch or network call is made; `LEASE` is a local `rev-parse`. A test now holds this.
- [x] Q1: each push site is mutation-proved by its race test.
- [x] Q2: `test:remote` passes plain and under `CI=true`; `bundle:check` and `quick_validate` pass.
- [x] M1: the CHANGELOG entry cites `(task 350)`.

### Key Features Implemented

- **Pinned leases**: `LEASE=$(git rev-parse "origin/$BRANCH")` is read at the divergence guard. The stale push, the guard and every HALT use it. The refusal block pins to `$SHA`, the tick it checked.
- **Race tests**: a push-policy stub pushes a "race" commit from another clone just before the block force-pushes. The test then asserts that the racer's commit survives and that the pasted recovery is refused.

---

## Technical Details

### Files Modified/Created

- `skills/develop-next/SKILL.md`: Step 3 tick and refusal blocks, plus the prose rule (+17/−10)
- `shared/resources/tests/tick-in-pr-blocks.test.mjs`: 2 race tests and 1 network-call test (P1), with assertions updated (+194/−5)
- `CHANGELOG.md`: `[Unreleased]` entry

### Architecture/Design Decisions

The SHA the guard checks is the SHA the push leases. The ancestry check and the lease can therefore never name different commits.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 3 new tests in `shared/resources/tests/tick-in-pr-blocks.test.mjs` (37 in the file). Each was mutation-proved.
- **Full suite:** 9517 tests, plain and `CI=true` (QA cycle 1). GitHub CI is SUCCESS on the fix head.

### Code Review

- **Reviewers:** QA diff review (cycle 1) and Step 5c `/review-pr` (APPROVE, 0 findings). No human review is required on this repo.
- **Approval Status:** ✅ Approved
- **Review Comments Addressed:** CR-1 and CR-2 are advisory and routed to follow-up.

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] No secrets, no unsafe patterns, no dependency changes
- [x] Every force-push is pinned (F1)
- [x] Probe zero-guard: no engine form reaches these blocks. The owner waived it, citing the mutation-proved race tests.

### Compliance Review

Not applicable. The change touches no personal data, payments, UI or health data.

---

## Documentation

### Updated Documentation

- [x] `skills/develop-next/SKILL.md` Step 3 states the pinned-lease rule
- [x] CHANGELOG `[Unreleased]`

---

## Demo Notes

### How to Verify

1. Run `command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs`. All 37 tests pass.
2. Revert either push to a bare `--force-with-lease="$BRANCH"`. Its race test goes red.

---

## Impact & Value

### User Impact

A teammate's push to an item branch is no longer silently deleted when `/develop-next` rebases and force-pushes it.

### Technical Impact

develop-next and develop-batch now follow one rule for force-pushes.

---

## Known Limitations & Future Work

### Current Limitations

- The P1 test rejects only network calls that name the item branch, so a bare `git fetch` would still pass it.
- No probe-engine form reaches blocks inside the Step 3 numbered list.

### Suggested Follow-Up Stories

- A `fence:` block selector, so these blocks can be probed
- CR-1: name branch protection in the HALT wording, and check `ls-remote` first
- CR-2: share the race helpers between the two block-test files
- Widen the P1 test to the exact set of the blocks' own network calls

---

## Metrics _(if applicable)_

- **Lines of Code Changed:** +222 / −15 (code, tests, CHANGELOG)

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
