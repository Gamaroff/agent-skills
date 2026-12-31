# Sprint Review Summary - tick-in-pr reads every registry PR note

**Story/Task ID:** task.346
**Completed Date:** 2026-12-06
**Completed By:** Claude (develop-task pipeline)
**Pull Request:** [#1032](https://github.com/Gamaroff/agent-skills/pull/1032)

---

## Summary

The in-PR tick probe now reads every `PR #N merged|accepted` note in a task-registry row, so a row that notes two PRs counts as ticked for each. Two resume paths of the in-PR tick block are now held by assertions.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] F1: the probe answers `on-branch` for PR 20 on a row noting PR 10 then PR 20
- [x] F2: `mergedPrNote` is unchanged for every prior case; `mergedPrNotes` returns every note
- [x] F3: an older selector keeps the first-note read without throwing
- [x] F4: a second refusal after the resume HALTs, and the one re-tick stays spent
- [x] F5: `tickCommit` equals the re-tick after the owner push
- [x] Q1-Q4, P1, M1-M2: mutation proofs, bundle and validate clean, CI green, CHANGELOG entry

### Key Features Implemented

- **`mergedPrNotes`** in `select-next.mjs`: one parser for every registry note; `mergedPrNote` is its first element
- **`hasTick` registry arm**: reads every note, with a fallback for an older selector
- **Block test assertions**: the CR-201 resume and CR-301 owner-push paths

---

## Technical Details

### Files Modified/Created

- `skills/develop-next/scripts/select-next.mjs` - `mergedPrNotes` added
- `shared/resources/tick-in-pr.js` - registry arm reads every note; `hasTick` exported
- `skills/develop-next/references/tick-in-pr.js`, `skills/develop-batch/references/tick-in-pr.js` - bundled copies
- `shared/resources/tests/tick-in-pr.test.mjs`, `shared/resources/tests/tick-in-pr-blocks.test.mjs`, `evals/develop-next/unit/select-next.test.mjs` - new tests and assertions
- `CHANGELOG.md` - `[Unreleased]` Fixed entry

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** none

---

## Testing & Quality Assurance

- **Tests:** 3 new tests and 2 added assertions; six mutations each turned their named test red
- **QA gate:** PASS, 98/100, 0 findings
- **PR review:** APPROVE (two low consistency findings: one fixed, one recorded)
- **CI:** all 6 checks green on `39ab38320`

---

## Security & Compliance

Not applicable: no input boundary and no personal data.

---

## Known Limitations

Review lenses and DoD agents ran inline in the orchestrating session, so independent subagent review did not run.
