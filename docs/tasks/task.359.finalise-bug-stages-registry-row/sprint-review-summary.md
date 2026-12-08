# Sprint Review Summary - finalise --bug stages the bug registry row

**Story/Task ID:** task.359
**Completed Date:** 2026-12-08
**Pull Request:** [#1050](https://github.com/Gamaroff/agent-skills/pull/1050)
**Issue:** [#1049](https://github.com/Gamaroff/agent-skills/issues/1049)

---

## Summary

`/finalise --bug` now commits a general bug's registry row together with its report. Before this change, the acceptance commit could ship the report at one status and the registry row at another, which turned CI red (obs #240).

---

## What Was Delivered

### Acceptance Criteria Met

- [x] In bug mode, the 6a acceptance commit's registry row matches the bug file's status, even when the working row is behind HEAD's
- [x] A parallel session's uncommitted registry row and counter stay out of the acceptance commit
- [x] Story/task bugs answer `not-a-general-bug` and commit no registry change
- [x] Finalise never writes `closed`; it copies the status the file already has
- [x] The bug acceptance commit's subject reads `; registry mirrored`, never `; 5c review carried`
- [x] Task runs are unchanged (`; registry ticked`)
- [x] Step 7.4 holds exactly one offline `registry-tick.js --bug-status --stage` call; 6a never `git add`s the bug registry
- [x] Bundle check is clean, the CHANGELOG cites the task, and the 7.4/6a prose describes the new behaviour

### Key Features Implemented

- **Step 7.4 bug-registry stage**: an unconditional `registry-tick.js --bug-status --stage` call with an outcome table, including an "unstaged row" route that never hand-adds the registry
- **6a classification**: `BUG_REG` is set only on a `--bug` run of a `bug.{N}` stem, so the subject suffix is truthful on every other run

---

## Technical Details

### Files Modified/Created

- `skills/finalise/SKILL.md`: Step 7.4 block and table, 6a `BUG_REG`/`REG_SUFFIX`/`EXPECTED`, bug-mode notes, checklist
- `shared/resources/tests/finalise-6a-registry-staging.test.mjs`: 37 executed cases (bash + zsh)
- `CHANGELOG.md`: `[Unreleased]` entry (task 359)

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None (`registry-tick.js` unchanged)

---

## Testing & Quality Assurance

- **Tests:** 37 executed cases in `finalise-6a-registry-staging.test.mjs`; `finalise-bug-mode.test.mjs` unchanged and green
- **Mutation proofs:** M1–M6, recorded in QA reports 1–5
- **QA Gate:** PASS 95/100 after 5 cycles
- **CI:** SUCCESS on 6 checks

## Known Limitations and Future Work

Gate 5 recorded four follow-ups. Two are pre-existing: in task mode, finalising a general bug without `--bug` writes `accepted`, and the engine's `not-a-lifecycle-status` message reads "Fix the file's status". The other two are low-severity wording points: "warns" in the 7.4 row, and the 7.4 placeholder HALT.
