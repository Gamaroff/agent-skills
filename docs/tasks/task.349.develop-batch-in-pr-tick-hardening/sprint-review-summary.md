# Sprint Review Summary — Task 349

**Task:** develop-batch in-PR tick hardening
**Status:** ✅ Accepted — 2026-12-05
**PR:** [#1031](https://github.com/Gamaroff/agent-skills/pull/1031) · **Issue:** [#1006](https://github.com/Gamaroff/agent-skills/issues/1006)

---

## Summary

Task 336 taught `/develop-batch` to tick each roadmap item inside its own PR. Its QA left three low
advisories. This task closes them, so a batch cannot lose or double a run-state write, and cannot
tick a roadmap row for an item that is not a roadmap item.

## Success Criteria Met

| # | Criterion | Verified by |
| --- | --- | --- |
| F1 | The CR-4 test scans every bash block and names the one exception | a fifth deriving block turns it red |
| F2 | A non-roadmap item is neither reconciled nor ticked; a legacy item with no `source` still is | block tests with a legacy control |
| F3 | Each per-item write HALTs, state untouched, when the id matches zero or two entries | block tests at every write site |
| P1 | No new network call | a test logs `gh`, `curl`, `wget`, `ssh` and `nc` on every guard path; an injected `curl` turns it red |
| Q1, Q2, M1 | Mutation-proved fixes; remote gate green; CHANGELOG entry | QA report; CI; `CHANGELOG.md` |

## Key Features

- **One entry per id.** A `one_entry` helper and an inline count guard HALT before a per-item write, with the message `HALT: run state holds {n} entries for {id} — nothing written`.
- **Roadmap items only.** Step 0.1's reconcile and Step 3.1a's route and tick skip any other source and say so.
- **A test that scans everything.** The CR-4 test reads every bash block, so a new block that derives the main tree is caught without anyone editing it.

## Technical Details

**Files:** `skills/develop-batch/SKILL.md` (Steps 0.1, 3.1a, 3.3, 3.5), `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs` (30 tests), `CHANGELOG.md`. `tick-in-pr.js` is unchanged.

## Testing & QA

- 1 QA cycle: gate PASS 100/100. Step 5c PR review: APPROVE.
- Remote `CI=true` gate: 9575 pass, 0 fail, before the P1 test was added. The PR's own CI is green with it.
- 12 mutations applied and reverted, each red in the predicted test.

## What went wrong, and what it cost

- `/finalise` run 1 ended on two gaps: no test held P1, and the security agent found no engine form that can probe the guards. The P1 test closed the first. The second is recorded as an owner override naming the block test as execution evidence, which is not an engine-counted result.
- A positional parameter in the first helper was rejected by the remote gate and replaced.

## Known Limitations and Follow-up

- The Step 3.5 confirm block is not gated on the item source. It is latent while `--batch` selects roadmap items only.
- `fence:` probe entries cannot carry `--fixture-setup`, so guard blocks inside shared headings stay outside the probe engine.
