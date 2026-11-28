# Sprint Review Summary - One engine writes the roadmap tick

**Task:** task.337 · **PR:** [#973](https://github.com/Gamaroff/agent-skills/pull/973) · **Issue:** [#972](https://github.com/Gamaroff/agent-skills/issues/972)
**Status:** ✅ Accepted · **Accepted:** 2026-11-28
**QA Gate:** PASS (100/100, cycle 5) · **PR Review:** APPROVE

---

## Summary

The roadmap tick used to be written twice in prose, in `develop-next` Step 4 and `develop-batch` Step 3.5. It ticks the row, records the acceptance, and appends a Change Log row with the next version. Task 335 would have added a third copy. That logic now lives in one engine, `shared/resources/roadmap-tick.js`. It is idempotent and both skills call it.

## What Was Delivered

### Acceptance Criteria Met

- ✅ Both SKILL.md roadmap arms call `roadmap-tick.js`; neither restates the row or Change Log format
- ✅ A re-tick never writes a second Change Log row (`already`)
- ✅ Two-column and versioned Change Log tables both append correctly, unreshaped
- ✅ `parseRoadmap` reads every row the engine writes as ticked (round trip, self-checked before write)
- ✅ Performance — not applicable (no timing bound)
- ✅ The test suite, `bundle:check` and `quick_validate` all pass
- ✅ Each § 8 mutation turns its named test red
- ✅ `CHANGELOG.md` `[Unreleased]` entry
- ✅ Tasks 335 and 336 name `roadmap-tick.js` as their write

### Key Features Implemented

- `roadmap-tick.js` CLI and module, with `ticked`, `already` and `completed` outcomes. It refuses with exit 1 and writes nothing on `no-row`, `duplicate-row`, `ticked-other`, `no-change-log` and `version-unparseable`.
- Cells are matched by header name, the next version is computed, and the Change Log locator skips code fences. Writes are atomic.
- `registry-tick.js` exports `locateSelector`, so the engine reads rows with the same parser the roadmap selector uses.

## Technical Details

### Files Modified/Created

- `shared/resources/roadmap-tick.js` (new), `shared/resources/tests/roadmap-tick.test.mjs` (new, 31 tests)
- `shared/resources/registry-tick.js` (`locateSelector` export)
- `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`, plus their bundled `references/` copies
- Tasks 335 and 336, `CHANGELOG.md`, `docs/contributing/traps.md`

### Architecture/Design Decisions

- A Change Log row is identified by the lead text the engine writes, not by `PR #n`. Only the engine's tick marker names the PR.
- `parseHeading` parses headings linearly. It gives exactly the same answers as the original regex, and an exhaustive differential test holds that.

### Dependencies

None added.

## Testing & Quality Assurance

### Test Coverage

31 engine tests, run on every PR. The fast gate passed 9086 tests with 0 failures. Five QA cycles raised 12 findings, and each fix is mutation-proven.

### Code Review

A diff review ran in every QA cycle. `/review-pr` gave APPROVE with one low finding, `pr_number`, which is now fixed.

## Security & Compliance

### Security Review

PASS. No secrets and no unsafe patterns. The boundary probe ran 22 cases (6 legitimate, 16 hostile), and every one held. Record: `task.337.dod.1.security.run.json`.

### Compliance Review

Not applicable (internal tooling).

## Documentation

### Updated Documentation

`CHANGELOG.md`, both SKILL.md arms, tasks 335 and 336, and the load-sensitive list in `docs/contributing/traps.md`.

### Documentation Links

- DoD: `task.337.dod.1.roadmap-tick-engine.md`
- QA: `task.337.qa.5.roadmap-tick-engine.md`, gate `task.337.gate.5.roadmap-tick-engine.yml`

## Demo Notes

### How to Verify

`command node --test shared/resources/tests/roadmap-tick.test.mjs`. On a copy of the roadmap, run `command node shared/resources/roadmap-tick.js --file <copy> --item <id> --pr <n> --pr-url <url> --change-file <file> --json` twice. The first run answers `ticked` and the second answers `already`.

### Screenshots/Visuals

Not applicable.

## Impact & Value

### User Impact

None directly. Ticking the roadmap behaves the same as before.

### Technical Impact

The tick format now has one writer. Tasks 335 and 336 build on it instead of adding a third copy.

## Known Limitations & Future Work

### Current Limitations

- `--pr-url` is written verbatim. A `)` in it could break the row's link. In practice the value comes from `gh`.
- A row ticked under the old prose without the engine's marker reads as `ticked-other`. There are none in the live roadmap.

### Suggested Follow-Up Stories

- Test cleanups CR-1 and CR-2 (the hash-length bound and the full terminator alphabet).
- CR-6: CRLF roadmaps. Also make `select-next.mjs` fence-aware (pre-existing).

## Metrics _(if applicable)_

- QA cycles: 5. Findings fixed: 12. Final score: 100/100.
