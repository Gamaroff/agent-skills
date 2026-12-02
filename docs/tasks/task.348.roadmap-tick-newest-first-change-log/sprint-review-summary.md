# Sprint Review Summary - roadmap-tick writes to a newest-first Change Log and a numbered table

**Task:** task.348 · **PR:** [#999](https://github.com/Gamaroff/agent-skills/pull/999) · **Issue:** [#998](https://github.com/Gamaroff/agent-skills/issues/998) · **Accepted:** 2026-12-02

## Summary

`roadmap-tick.js` now handles a consumer's history file in which the live log is a newest-first table
and is the first of three Change Log tables. The engine reads a table's order from where its newest
row sits, and inserts a newest-first row directly under the separator. A new key,
`developNext.roadmapChangeLogTable`, passed to the engine as `--change-log-table <n>`, picks one table
by number. Without the key, a multi-table file is still refused as ambiguous.

## What Was Delivered

### Acceptance Criteria Met

11 of 11 success criteria (§ 9). Criterion #11, the owner's acceptance repro, is recorded as
pending re-vendor, which the criterion allows.

### Key Features Implemented

- Newest-first order detection, read from where the newest row sits, with a top insert at
  `headerLine + 2`.
- The `--change-log-table <n>` selector. It accepts a strict positive integer, refuses any number
  past the last table, and names the table it wrote.
- Front matter is skipped by YAML shape. A fence or `#` heading inside it is never counted, and a
  leading `---` rule above prose is not front matter.

## Technical Details

### Files Modified/Created

- `shared/resources/roadmap-tick.js`, plus its bundled copies in `skills/develop-{next,batch}/references/`
- `shared/resources/tests/roadmap-tick.test.mjs`, `roadmap-tick-call-sites.test.mjs` and `tick-in-pr-blocks.test.mjs`
- `skills/develop-next/SKILL.md` (key table and three call sites), `skills/develop-batch/SKILL.md`
- `docs/reference/configuration.md`, `CHANGELOG.md`

### Architecture/Design Decisions

- The table is chosen by number, not by GitHub heading anchor. Owner-approved on 2026-12-02 after
  three QA strikes: a source reader cannot reproduce GitHub's anchors.

### Dependencies

None added.

## Testing & Quality Assurance

### Test Coverage

- 118/118 across the three roadmap-tick suites. The fast gate passed 9,416 tests with 0 failures.
- Mutation proofs M1–M3 and M11–M18 each turned their named test red.

### Code Review

- 7 QA gates; the last is PASS 100/100. The 5c PR review is APPROVE.
- `/finalise` made one fix-and-recheck, adding `--check` coverage to fixture 15.

## Security & Compliance

### Security Review

PASS. The `--change-log-table` probe ran 16 cases, with 0 reproduced and 0 escaped.

### Compliance Review

Not applicable: internal tooling.

## Documentation

### Updated Documentation

- `docs/reference/configuration.md`: the key row, the counting rule and the example.
- The develop-next key table, and the `CHANGELOG.md` `[Unreleased]` entry.

### Documentation Links

- [Task document](./task.348.roadmap-tick-newest-first-change-log.md)
- [DoD log](./task.348.dod.1.roadmap-tick-newest-first-change-log.md)

## Demo Notes

### How to Verify

Run this against a three-table history file. It should answer `would-tick` and name table 1:

`command node shared/resources/roadmap-tick.js --file <roadmap> --item T<n> --pr <n> --pr-url <url> --change-log <history.md> --change-log-table 1 --check --json`

### Screenshots/Visuals

N/A (CLI).

## Impact & Value

### User Impact

A consumer whose live history log is newest-first, and the first of several tables, can now use the
path mode instead of ticking by hand.

### Technical Impact

The duplicate-version guard is kept: a newest-first insert still rejects `max + 1` collisions.

## Known Limitations & Future Work

### Current Limitations

Four low-severity, unreproduced advisories from QA:

- Non-ASCII, spaced or merge YAML keys are not recognised as front matter.
- A heading inside a ruled `---` block is hidden.
- A UTF-8 BOM is not stripped.
- A nested heading is counted twice.

### Suggested Follow-Up Stories

- One task to harden `isYamlShaped` and table numbering for the four advisories above.

## Metrics _(if applicable)_

- QA cycles: 7, against the original budget of 5 gates and 4 fixes, extended twice by the owner.
