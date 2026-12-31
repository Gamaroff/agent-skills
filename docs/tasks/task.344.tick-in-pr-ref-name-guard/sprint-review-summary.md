# Sprint Review Summary - tick-in-pr refuses a --base or --branch that is not a branch name

**Story/Task ID:** task.344
**Completed Date:** 2026-12-04
**Completed By:** Claude (via `/develop-next`, roadmap item T344)
**Pull Request:** [#1025](https://github.com/Gamaroff/agent-skills/pull/1025)

---

## Summary

`tick-in-pr.js` now refuses a `--base` or `--branch` value that is not a plain branch name. It answers `usage` (exit 2) before any git call. Before this, a refspec value such as `develop:refs/heads/main` made `git fetch` write a local ref, and a single-dash value such as `-m` was read as an option.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] F1: hostile values (refspec, forced refspec, `-m`, `a..b`, `foo.lock`, `a b`, `@{-1}`) answer `usage` at `needs-rebase --base`, `refusal --base` and `probe --branch`
- [x] F2: a refspec `--base` leaves no `refs/heads/main` in the clone
- [x] F3: `develop`, `feature/task.1.x`, `epic/1.2.x` and `hotfix/v0.73.1` are still accepted; existing suites pass
- [x] P1: the check is a pure string test; no git process added
- [x] Q1: each of the three named mutations turns the task.344 test red
- [x] Q2: `bundle:check` clean; `validate` passes for develop-next and develop-batch
- [x] Q3: PR CI green
- [x] Q4: the branch-name rule comes from `pipeline-answers.js` `isRefName`
- [x] M1: CHANGELOG `[Unreleased]` entry cites (task 344), with migration note

### Key Features Implemented

- **Parse-time ref-name guard**: `parseArgs` checks `--base` and `--branch` with `isRefName` before `run` builds its exec.

---

## Technical Details

### Files Modified/Created

- `shared/resources/tick-in-pr.js`: requires `isRefName`; guard loop in `parseArgs`
- `shared/resources/tests/tick-in-pr.test.mjs`: the task.344 test (7 hostile values × 3 commands, no ref written, legitimate controls)
- `skills/develop-{next,batch}/references/tick-in-pr.js`, `pipeline-answers.js`: refreshed bundled copies
- `CHANGELOG.md`: `[Unreleased]` › Changed entry

### Architecture/Design Decisions

The guard reuses the repository's one branch-name rule (`isRefName`), which is narrower than git (`[A-Za-z0-9._/-]`). That was a deliberate choice: one rule for every caller.

### Dependencies

- **New Dependencies Added:** None. The new require is in-repo.
- **Breaking Changes:** Narrow. A non-branch-name `--base`/`--branch` is now `usage`. Migration: pass the plain branch name.

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 1 new test in `shared/resources/tests/tick-in-pr.test.mjs`. Suites: tick-in-pr 28, blocks 37, batch-blocks 23, pipeline-answers 59.
- **Mutation proof:** 3 of 3 named mutations red.
- **Gate:** PASS, 100/100

### Code Review

- **Reviewers:** QA code reviewer (Step 3b), `/review-pr` conformance lens (Step 5c)
- **Approval Status:** ✅ APPROVE
- **Review Comments Addressed:** 1 advisory (CR-1, by design), routed to future work

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] Input validation implemented (the subject of the task)
- [x] Boundary probed: 35 candidates executed, 0 reproduced, 0 escaped
- [x] No secrets, no shell, no new dependency

### Compliance Review

Not applicable. This is a developer-tooling CLI guard.

---

## Documentation

- [x] CHANGELOG entry with migration note
- [x] Inline comment on the guard

---

## Demo Notes

### How to Verify

1. `command node shared/resources/tick-in-pr.js route --tick-via push --skill develop-next --branch 'develop:refs/heads/main' --json`
2. Expected: `usage`, exit 2, `--branch must be a branch name`
3. The same with `--branch feature/task.1.x` is accepted.

---

## Impact & Value

### User Impact

Pipelines can no longer be steered by a malformed base or branch value into writing local refs.

### Technical Impact

The two pipeline engines now share one branch-name rule.

---

## Known Limitations & Future Work

### Current Limitations

- `isRefName` refuses some git-valid names (`fix/a+b`, `feat/x@y`). This is by design.

### Suggested Follow-Up Stories

- A dedicated refusal reason or a documented character set for CR-1
- A ref-name sink in the security-input corpus

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
