# Sprint Review Summary - The bug template's own filler line stops halting finalise

**Story/Task ID:** task.386
**Completed Date:** 2026-12-25
**Pull Request:** [#1099](https://github.com/Gamaroff/agent-skills/pull/1099)

---

## Summary

The bug report template no longer writes an instruction line that nobody deletes, and `/finalise --bug` now names such a leftover line (with its line number) instead of halting on it without saying why.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] The shipped template and `qa-story`'s inline copy hold no filler line above the first iteration
- [x] A report that still holds either known filler answers `missing`, exit 1, with the line number
- [x] Text an author wrote above the first iteration still answers `ok`
- [x] `develop-bug` Step 3 and `qa-fix` tell the agent to delete the filler line
- [x] The fix-evidence prompt names `bug-iterations` as the only judge of that text
- [x] Both mutation proofs recorded; existing tests unchanged; CHANGELOG entry present

### Key Features Implemented

- **Template fix**: the filler line is gone from `bug-report-template.md` and from `qa-story`'s inline copy.
- **One judge**: `bug-iterations` in `finalise-preconditions.js` reports a leftover line, skipping fenced blocks and lines inside an iteration.
- **Instructions**: `develop-bug` Step 3 and two `qa-fix` sites say to delete the line.

---

## Technical Details

### Files Modified/Created

- `shared/resources/finalise-preconditions.js` - leftover-line detection and its rendering
- `shared/resources/tests/finalise-bug-iterations.test.mjs` - 9 new cases
- `skills/create-bug-report/assets/bug-report-template.md`, `skills/qa-story/SKILL.md` - filler removed
- `skills/develop-bug/references/develop-bug-step-3-investigate-fix.md`, `skills/qa-fix/SKILL.md` - delete-the-line instruction
- `shared/resources/finalise-dod-fix-evidence-prompt.md` - names the single judge
- `CHANGELOG.md` - Fixed entry

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None. A report that already carries the filler now fails the check; the CHANGELOG says to delete the named line.

---

## Testing & Quality Assurance

- **Unit Tests:** 9 new tests (15 in the file) in `shared/resources/tests/finalise-bug-iterations.test.mjs`
- **QA gate:** PASS, 100/100, one cycle; two mutation proofs (detection branch removed, template filler restored) both turned a test red
- **PR review:** APPROVE

## Security & Compliance

The change is a checker over a pipeline-written document; security review PASS (internal boundary, reason recorded); compliance not applicable.

---

## Known Limitations & Future Work

- The sentence "delete the filler line" appears at three sites (`develop-bug` Step 3, two in `qa-fix`); a later change could keep it in one place.
- One new test reads repo-relative paths from the working directory.

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
