# Sprint Review Summary - qa-fix Step 4 guard looks inside nested gitlinks

**Story/Task ID:** task.316
**Completed Date:** 2026-12-04
**Pull Request:** [#1028](https://github.com/Gamaroff/agent-skills/pull/1028)

---

## Summary

The `qa-fix` Step 4 guard now looks inside a gitlink nested inside a gitlink, to a depth cap of 8. Before, an untracked file two levels down read as clean.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] An untracked file in a nested gitlink under a changed directory is refused in bash and zsh, naming the path.
- [x] The same shape, clean, is admitted.
- [x] A chain deeper than the cap is refused as "could not look"; one exactly at the cap is admitted when clean.
- [x] A quoted non-ASCII nested gitlink is handled both ways.
- [x] Each new clause has a mutant that turns a committed test red.
- [x] `validate` and `ci:fast` pass; CHANGELOG entry cites task 316.

### Key Features Implemented

- **Recursive look**: one helper (`look_gitlinks`) reads each level NUL-delimited, each level in its own subshell so zsh cannot clobber variables.
- **Depth cap**: `GL_CAP=8`, pinned by a committed test to the number the prose names.

---

## Technical Details

### Files Modified/Created

- `skills/qa-fix/SKILL.md` - Step 4 prose and the guard's fenced block
- `tests/qa-fix-step4-guard.test.js` - 5 refused and 4 admitted scenarios, 8 mutants, the cap pin
- `CHANGELOG.md` - entry under `[Unreleased]`
- `docs/development/project-completion-roadmap.md` - two roadmap rows (T353, T354) that rode in on the branch

---

## Testing & QA

QA gate 2 PASS, 100/100. 70 of 70 guard tests under bash and zsh. The security probe ran 36 cases with 0 reproduced.

### Security Review

Boundary held. A text fixture cannot build a real gitlink, so the recursion itself rests on the committed scenarios and mutants, not on the probe.

### Compliance Review

Not applicable.

---

## Known Limitations and Future Work

CR-1 (pre-existing shape, low confidence): the could-not-look gate runs a separate non-NUL listing as a proxy for the NUL listing it parses. Consider having the helper report a failed NUL listing itself.
