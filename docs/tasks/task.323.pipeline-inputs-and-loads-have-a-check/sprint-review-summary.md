# Sprint Review Summary - The QA loop's globs have a command, and a skill load leaves a record

**Story/Task ID:** task.323
**Completed Date:** 2026-11-29
**Completed By:** Lorien Gamaroff (pipeline: /develop-next → /develop-task)
**Pull Request:** [#978](https://github.com/Gamaroff/agent-skills/pull/978)

---

## Summary

The QA loop's `qa.testArtifactGlobs` input now has one reader that prints the array or refuses with a reason. Each sub-skill load is recorded on the pipeline lock, so a step that ran from remembered text instead of a fresh load is caught.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] Every shape of the globs table holds in a test that drives the CLI
- [x] Both QA-loop blocks bind the value by the command; no table asks for a hand-made value
- [x] The existing narrowing-wiring cases keep their outcome (reworded in development, owner-approved)
- [x] Every row of the load-record table holds
- [x] The Step 7 and Step 8 checklists each name a command that exits non-zero when no record exists
- [x] Performance: not applicable (one small JSON write per load)
- [x] Reverting each of the three lock changes alone turns a named test red
- [x] `npm run test:remote`, `bundle:check`, `shellcheck` and `validate` pass
- [x] CHANGELOG and `configuration.md` name the changes

### Key Features Implemented

- **`qa-test-globs.js`**: one reader for `qa.testArtifactGlobs`. A block list and `[]` are read; an inline list, a scalar, a non-string entry or an unreadable file is refused with exit 2.
- **`skill-resolution.js loaded --name`**: records `skill_loads.<name>` on the lock at each `check`. The record goes stale after a pause, a halt (`--restore`) or a gaps hold.
- **Pipeline checklists**: Step 7, Step 8 and develop-bug Step 7 require `loaded` to exit 0.

---

## Technical Details

### Files Modified/Created

- `shared/resources/qa-test-globs.js` (new) and its tests: the globs reader
- `shared/resources/skill-resolution.js` / `.md`: the load record and the `loaded` command
- `shared/resources/advance-pipeline-lock.sh`: `clear_pause` keeps `last_pause_at`; `--restore` and the gaps hold drop records
- `shared/resources/develop-pipeline-step-5-6-qa-loop.md`, `-step-7-finalise.md`, `-step-8-commit.md`, `-hooks.md`, `-pause.md`; `skills/develop-bug/references/develop-bug-step-7-close-bug.md`
- `docs/reference/configuration.md`, `CHANGELOG.md`
- 35 authored files changed (+3,546 / −117), plus regenerated bundled copies

### Architecture/Design Decisions

A load is valid when it follows the lock's last pause by identity (`after_pause`), not by clock. When the clear cannot run, a load reads stale and is made again. This errs toward safe, on purpose: QA cycle 5 reverted the cycle 4 alternative, which could read a pre-compaction load as current.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** `qa.testArtifactGlobs` in inline-list form is now refused; use a block list

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** CLI tests for every globs shape; 18+ skill-resolution cases; 14 lock-test cases in bash and zsh
- **Fast gate:** 9,172 pass, 0 fail (`test:remote` on .249)
- **QA:** 6 cycles (the 6th granted by the owner); final gate PASS 100/100

### Code Review

- **Reviewers:** QA-loop code reviewer each cycle; `/review-pr` at 5c
- **Approval Status:** No review required on this host; `/review-pr` CONCERNS, with two doc-only findings, both fixed
- **Review Comments Addressed:** All

---

## Security & Compliance

- **Security:** PASS. /finalise probed the globs reader and the `loaded` predicate: 20 candidates executed, 0 reproduced, no sandbox escapes.
- **Owner recommendation:** a legacy record (no `after_pause`) with a future `at` would stay valid. The record does not claim to resist forgery.
- **Compliance:** not applicable

---

## Known Limitations and Future Work

- Option B: the PreCompact hook could restamp `last_pause_at` on a repeat compaction (offered as a separate task)
- Two doc-wording cleanups and the `criteria-drift.js` merge-base fallback, from the gate 6 recommendations
- No test pins the three checklist lines themselves
