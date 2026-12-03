# Sprint Review Summary - qa-fix Step 4 guard reads quoted gitlink paths

**Story/Task ID:** task.315
**Completed Date:** 2026-12-03
**Completed By:** develop-task pipeline (develop-next run, item T315)
**Pull Request:** [#1014](https://github.com/Gamaroff/agent-skills/pull/1014)

---

## Summary

Before this change, the qa-fix Step 4 guard refused a clean, checked-out gitlink for the wrong reason whenever its path held a non-ASCII byte, a double quote or a backslash. Git C-quotes such a path, so `cd` could not follow it. The guard now reads the gitlink listing NUL-delimited, so it sees the raw path.

---

## What Was Delivered

### Acceptance Criteria Met

- ✅ A clean gitlink at a non-ASCII path is admitted, under bash and zsh
- ✅ A clean gitlink whose path holds a double quote is admitted
- ✅ A clean gitlink whose path holds a backslash is admitted
- ✅ A non-ASCII gitlink holding an untracked file is refused
- ✅ The NUL-delimited read has a mutant that turns a committed scenario red
- ✅ `validate` and `ci:fast` pass (CI green at the head)
- ✅ The CHANGELOG `[Unreleased]` entry cites (task 315)

### Key Features Implemented

- The Step 4 fenced block reads `git ls-files -s -z` through a pipe. Bash drops NUL bytes from a command substitution, so the read cannot go through one.
- The first listing stays in place as the could-not-look gate, so git's exit status is still checked.

---

## Technical Details

### Files Modified/Created

- `skills/qa-fix/SKILL.md`: Step 4 block and the prose above it
- `tests/qa-fix-step4-guard.test.js`: 4 scenarios and 1 new mutant; the listing mutant is re-anchored
- `CHANGELOG.md`: `[Unreleased]` Fixed entry

### Architecture/Design Decisions

- Chose `-z` over `core.quotePath=false`, because only `-z` covers the double-quote and backslash cases.

### Dependencies

None.

---

## Testing & Quality Assurance

### Test Coverage

- Guard suite: 52/52 pass under bash and zsh. Full `ci:fast` run: 9172 tests, exit 0.

### Code Review

- QA gate 1: PASS 100/100. The diff review raised 4 advisory items (CR-1 to CR-4), carried in the gate's `recommendations.future`.
- 5c PR conformance review: APPROVE.

---

## Security & Compliance

### Security Review

- The probe engine engaged on the changed fence: 36 cases executed, 0 reproduced, 0 escaped.

### Compliance Review

- Not applicable. This is an internal guard fix.

---

## Documentation

### Updated Documentation

- The qa-fix Step 4 prose now explains the pipe and why the gate listing is kept.

### Documentation Links

- DoD: `task.315.dod.1.qa-fix-step4-guard-reads-quoted-gitlink-paths.md`
- QA report: `task.315.qa.1.qa-fix-step4-guard-reads-quoted-gitlink-paths.md`

---

## Demo Notes

### How to Verify

- Run `CI=true node --test tests/qa-fix-step4-guard.test.js` and look for the scenarios `clean-gitlink-*-under-dir` and `gitlink-non-ascii-under-dir`.

---

## Impact & Value

### User Impact

- A consumer whose submodule path is non-ASCII or quoted is no longer blocked at qa-fix Step 4.

### Technical Impact

- The guard's refusal reasons are now accurate for every path git can quote.

---

## Known Limitations & Future Work

### Current Limitations

- CR-1 (low confidence): if the second, piped listing fails after the first one succeeded, the guard reads it as "no bad gitlink".

### Suggested Follow-Up Stories

- CR-1/CR-3: use one git call that carries its own failure through the pipe.
- CR-2: make the refused non-ASCII scenario prove that the look inside actually runs.
- CR-4: bind `TAB` once instead of setting it on every record.
