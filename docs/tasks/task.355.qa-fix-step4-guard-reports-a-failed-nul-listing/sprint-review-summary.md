# Sprint Review Summary - qa-fix Step 4 guard reports a failed NUL listing

**Story/Task ID:** task.355
**Completed Date:** 2026-12-07
**Completed By:** develop-next autonomous pipeline (develop-task)
**Pull Request:** [#1037](https://github.com/Gamaroff/agent-skills/pull/1037)

---

## Summary

The qa-fix Step 4 guard now refuses a changed directory when the git listing it actually parses fails. Before this change it checked a separate proxy listing, so a failure of only the parsed listing was read as clean.

---

## What Was Delivered

### Success Criteria Met

- [x] A gitlink holding an untracked file is refused when only the NUL listing fails, under bash and zsh, at depth 1, at depth 2, and after a partial record
- [x] The same shim shape with a working listing is admitted, by a committed scenario
- [x] Every scenario that passed before this change still passes (79/79)
- [x] No performance criterion applies; the helper now runs one listing per depth where it ran two
- [x] A mutant that restores the proxy-only gate turns the new scenario red, and the QA report names it
- [x] `validate` and `ci:fast` pass (PR CI green at `9994d059f462`)
- [x] `CHANGELOG.md` `[Unreleased]` cites `(task 355)`

### Key Features Implemented

- **In-stream failure record**: when `git ls-files -s -z` fails, `look_gitlinks` appends `\0could-not-look\0` to the stream and the reader refuses on it. The pipe hides git's exit status, so the stream itself carries the failure.
- **Leading NUL** (QA cycle 1, T355-QA-1): a record that git cuts off before its own NUL can no longer swallow the failure record.

---

## Technical Details

### Files Modified/Created

- `skills/qa-fix/SKILL.md` - the `look_gitlinks` helper in Step 4 and its prose
- `tests/qa-fix-step4-guard.test.js` - 4 new scenarios, 5 new mutants, 2 mutants re-pointed, and a `git` shim harness
- `CHANGELOG.md` - the `[Unreleased]` Fixed entry

### Architecture/Design Decisions

Phase 1 measured three remedies against a reproduction. The in-stream record was chosen because it needs no temp file and no extra file descriptor threaded through the recursion.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

- **Tests:** 79 in the guard file; 181 across the related suites
- **QA:** 2 cycles; gate 2 PASS 100/100. LOW T355-QA-2 (no git diagnostic on failure) was carried to `recommendations.future`
- **PR review (5c):** APPROVE, 0 conformance findings

---

## Security & Compliance

- **Security:** PASS. The fence-form probe ran 36 cases with 0 reproduced and 0 escaped
- **Compliance:** not applicable (an internal guard)

---

## Known Limitations and Future Work

- T355-QA-2: a failed listing prints only the boundary HALT, with no git stderr diagnostic
- CR-2: the test shim passes `partial` to printf as a format string (advisory cleanup)
