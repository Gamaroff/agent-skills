# Sprint Review Summary - roadmap-tick refuses a none carrying an invisible character

**Story/Task ID:** task.356
**Completed Date:** 2026-12-07
**Completed By:** develop-task pipeline (develop-next run)
**Pull Request:** [#1038](https://github.com/Gamaroff/agent-skills/pull/1038)

---

## Summary

A `--change-log` value that reads as `none` but carries an invisible format character (U+200B and the rest of the Cf class) used to be read as a file path. `roadmap-tick.js` now refuses it as a usage error.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] F1: `none` with U+200B/200C/200D/2060/00AD (leading, trailing or inside the word) answers usage, exits 2, and writes nothing, under a run and under `--check`
- [x] F2: plain `none` still ticks without a log row; `none.md` and a path carrying U+200B still tick as paths
- [x] P1: no performance bound is claimed
- [x] Q1: each Section 8 mutation turns its named tests red, with the names recorded in the QA reports
- [x] Q2: `bundle:check` and `validate` are clean
- [x] Q3: PR CI is green on the head (6/6 checks)
- [x] M1: `docs/reference/configuration.md` documents the refusal
- [x] M2: the CHANGELOG `[Unreleased]` entry cites (task 356)

### Key Features Implemented

- **Keyword fold**: the `none` check deletes `\p{Cf}`, trims and lower-cases the value before comparing. The value itself is never rewritten.

---

## Technical Details

### Files Modified/Created

- `shared/resources/roadmap-tick.js` - keyword fold beside the guard
- `shared/resources/tests/roadmap-tick.test.mjs` - Test H (inputs written as `\u{…}` escapes)
- `docs/reference/configuration.md` - the `developNext.roadmapChangeLog` row names invisible characters
- `CHANGELOG.md` - `[Unreleased]` entry (narrow breaking change)
- `skills/develop-next/references/roadmap-tick.js`, `skills/develop-batch/references/roadmap-tick.js` - bundled copies

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** Narrow. A value that folds to `none` past an invisible character is now usage (exit 2). Migration: pass plain `none` or a real path.

---

## Testing & Quality Assurance

- **Unit Tests:** Test H added; `roadmap-tick.test.mjs` passes 86/86
- **QA:** 2 cycles. Gate 2 is PASS 100/100 and the 5c `/review-pr` APPROVE has 0 findings
- **Security:** an executed probe ran 9 cases with 0 reproduced and 0 escaped

---

## Known Limitations and Future Work

- The comment at `roadmap-tick.js:827` wrongly lists U+FEFF among the characters `trim()` leaves in place (advisory CR-1, gate 2 `recommendations.future`).
- Non-Cf default-ignorable characters (U+034F, U+FE0F, U+3164) are not folded (gate 1 CR-1, pre-existing).
- A value made only of format characters, and Cyrillic look-alikes, are still read as paths (spec challenges recorded in the DoD; they are owner decisions).
