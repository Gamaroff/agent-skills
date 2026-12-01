# Sprint Review Summary - roadmap-tick refuses a .git log path and a mis-cased none

**Story/Task ID:** task.342
**Completed Date:** 2026-12-01
**Completed By:** Claude (develop-task pipeline)
**Pull Request:** [#989](https://github.com/Gamaroff/agent-skills/pull/989)

---

## Summary

`roadmap-tick.js --change-log` now refuses two values as `usage` (exit 2) before any read or write: a path with a `.git` segment, whose log row git would never stage, and a case variant of `none` (`NONE`, `None`), which was read as a path.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] F1: `NONE`, `None` and `nOnE` answer `usage`, exit 2, and write nothing, under a run and under `--check`, even when a file named `NONE` exists
- [x] F2: a `.git` segment path (direct, nested, `.GIT`, through a symlink) is refused as `usage`
- [x] F3: `none`, an ordinary path, `.github/…`, `git/…` and `.gitignore-notes.md` behave as before
- [x] P1: no performance bound; the checks are a string compare and one `path.relative`
- [x] Q1: each § 8 mutation reddens only the test it names (5 of 5)
- [x] Q2: `bundle:check` clean; `validate` exits 0 on both skills
- [x] Q3: PR CI green (6 checks on `0e03ed357162`)
- [x] M1: `docs/reference/configuration.md` states both refusals
- [x] M2: `CHANGELOG.md` `[Unreleased]` entry cites `(task 342)`

### Key Features Implemented

- **Keyword guard**: a value whose lower-case form is `none` but is not `none` itself is refused.
- **`.git` segment guard**: after the containment check, the realish log path relative to the realish root is split into segments and compared lower-case against `.git`.

---

## Technical Details

### Files Modified/Created

- `shared/resources/roadmap-tick.js` - the two guards and the header `usage` line
- `shared/resources/tests/roadmap-tick.test.mjs` - Tests A–F
- `skills/develop-next/references/roadmap-tick.js`, `skills/develop-batch/references/roadmap-tick.js` - bundled copies
- `docs/reference/configuration.md` - `developNext.roadmapChangeLog` row
- `CHANGELOG.md` - `[Unreleased]` `### Changed` entry

### Architecture/Design Decisions

Both checks reuse the `realish` values the containment check already computes, so a symlink into `.git` is caught and no extra I/O is added. Segment equality (not prefix match) keeps `.github` and `.gitignore-notes.md` accepted.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** A `.git` path and a mis-cased `none` now exit 2. Migration: point the key at a tracked file, or write lower-case `none`.

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 6 tests added in `shared/resources/tests/roadmap-tick.test.mjs` (65/65 in the file)
- **Integration Tests:** `CI=true npm run test:remote`: 9383 tests, 9380 pass, 0 fail, 3 skipped
- **Test Coverage:** held by mutation proofs (5 of 5)

### Code Review

- **Reviewers:** QA cycle 1 code review subagent; Step 5c `/review-pr`
- **Approval Status:** ✅ Approved (gate PASS 100/100; review APPROVE, 0 findings)
- **Review Comments Addressed:** 0 open; 1 advisory carried (T342-CR-1)

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] Input validation implemented (both refusals before any read or write)
- [x] Boundary probed by execution: 11 cases at QA, 25 at DoD, 0 reproduced, 0 escapes
- [x] No sensitive data exposure; no secrets or unsafe patterns introduced
- [x] No dependency change

### Compliance Review

Not applicable — internal CLI validation; no personal, payment, UI or health data.

---

## Documentation

### Updated Documentation

- [x] `docs/reference/configuration.md` (`developNext.roadmapChangeLog`)
- [x] `CHANGELOG.md` `[Unreleased]`
- [x] Engine header `usage` line

---

## Demo Notes

### How to Verify

1. `command node --test shared/resources/tests/roadmap-tick.test.mjs` — 65 pass.
2. Run `roadmap-tick.js … --change-log NONE --json` in a repo: reason `usage`, exit 2, roadmap unchanged.
3. Run it with `--change-log .git/info/history.md`: reason `usage`, exit 2; with `.github/history.md`: ticked.

---

## Impact & Value

### User Impact

A misconfigured `developNext.roadmapChangeLog` now fails loudly instead of ticking with a log row that is never committed, or logging into a stray file named `NONE`.

### Technical Impact

Closes two silent-substitution paths in the tick engine found by the task.341 security review.

---

## Known Limitations & Future Work

### Current Limitations

- A whitespace-padded `none ` still takes the path branch (DoD security spec challenge).

### Suggested Follow-Up Stories

- T342-CR-1: correct the Test D comment's reason it is Linux-only.
- Consider trimming before the `none` keyword test.

---

## Metrics _(if applicable)_

- **Lines of Code Changed:** +170 / -7 (6 files, excluding task docs)

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
