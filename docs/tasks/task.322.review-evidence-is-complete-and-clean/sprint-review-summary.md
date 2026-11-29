# Sprint Review Summary - QA lists every new test, and reviewers end only their own processes

**Story/Task ID:** task.322
**Completed Date:** 2026-11-29
**Completed By:** Lorien Gamaroff (via /develop-next → /develop-task)
**Pull Request:** [#976](https://github.com/Gamaroff/agent-skills/pull/976)

---

## Summary

QA now checks a red-first criterion against the full list of tests a branch adds, not a sample QA picked. Read-only reviewers now end only the processes they started, by the pid they recorded.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] Every row of the § 8 table holds in a test that drives the `red-first.js` CLI
- [x] The procedure's listing block, extracted and run under bash and zsh, lists the new tests of a test repository
- [x] `qa-task` and `qa-story` each cite the procedure once and restate none of it
- [x] Every prompt that allows execution carries the process rule, and a prompt without it turns a test red
- [x] Performance: not applicable
- [x] Every new test was red before its change (35 rows, made by the task's own procedure)
- [x] `npm run test:remote`, `bundle:check` and `validate` pass
- [x] `CHANGELOG.md` `[Unreleased]` names both changes

### Key Features Implemented

- **`red-first.js tap`**: names come only from the head's own-tree TAP run; the run over the merge base only gives results. An own run that does not pass in full is refused.
- **`red-first.js check`**: checks the QA report's red-first table against that list. It reports `missing`, `unproven` or `no-tests`.
- **The process rule**: `code-review-prompt.md` and `qa-docs-only-review-prompt.md` tell a reviewer to end a process only by its recorded pid, never `pkill` or `killall`.

---

## Technical Details

### Files Modified/Created

- `shared/resources/red-first.js`: new CLI, `tap` and `check`
- `shared/resources/tests/red-first.test.mjs`: 32 tests, including real node TAP and the bash and zsh listing block
- `shared/resources/mutation-proving.md`: § "Red-first evidence for every new test"
- `shared/resources/code-review-prompt.md`, `shared/resources/qa-docs-only-review-prompt.md`: the process rule
- `tests/explore-prompts-no-write.test.js`: the process-rule guard, with a mutation and a control
- `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`: cite the procedure
- `CHANGELOG.md`

### Architecture/Design Decisions

The list of new tests is read from what the runner reports, not from the source. A run that could hide tests (one that fails, or one that does not load) is refused rather than trusted.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 35 new tests across `red-first.test.mjs` and `explore-prompts-no-write.test.js`, each red-first proven (M1–M28)
- **Full suite:** 9124 tests, 0 failures

### Code Review

- **Reviewers:** the QA code reviewer ran every cycle (9 gates). The 5c conformance review read CONCERNS with no coverage finding, and its doc findings were fixed.
- **Approval Status:** gate WAIVED by the owner. Residual T322-QA-22 was moved to task 338.

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**: no secrets, no shell exec, no dependency change. The `tap` and `check` controls were probed with 30 cases, and none reproduced.

### Compliance Review

✅ Not applicable: internal tooling only.

---

## Documentation

- [x] `mutation-proving.md` procedure
- [x] QA skills cite it
- [x] CHANGELOG entries

---

## Demo Notes

### How to Verify

1. Run `env -u NODE_TEST_CONTEXT node --test shared/resources/tests/red-first.test.mjs`.
2. Read the red-first table in `task.322.qa.9.review-evidence-is-complete-and-clean.md`.
3. Expected: 32 tests pass, and the table has 35 rows that `check` reads as ok.

---

## Impact & Value

### Technical Impact

A QA pass can no longer prove red-first on a hand-picked sample, and a reviewer can no longer kill another session's processes.

---

## Known Limitations & Future Work

### Current Limitations

- T322-QA-22: a subtest declared after a runtime `t.skip()` in a test that already ran a subtest is not listed.

### Suggested Follow-Up Stories

- task 338: keep every skipped or todo entry out of base subtraction.

---

## Metrics

- **Lines of Code Changed:** +8442 / -39 (bundled copies included)
- **QA cycles:** 9

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
