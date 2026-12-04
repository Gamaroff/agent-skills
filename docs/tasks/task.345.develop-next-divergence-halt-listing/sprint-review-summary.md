# Sprint Review Summary - develop-next's divergence HALT marks pre-rebase copies

**Story/Task ID:** task.345
**Completed Date:** 2026-12-04
**Completed By:** Claude (develop-next / develop-task pipeline)
**Pull Request:** [#1019](https://github.com/Gamaroff/agent-skills/pull/1019)

## Summary

`/develop-next` stops when the remote branch has commits the local branch lacks. Before this change, its message listed both sides as plain `git log` output, base-branch commits included. That made a harmless leftover from a rebase that was never pushed look like someone else's work. The listing now marks each commit, leaves out the base's commits, and tells the owner which comparison to run before any force-push.

## What Was Delivered

### Acceptance Criteria Met

- F1–F4, P1, Q1–Q3 and M1: 9/9 met (see `task.345.dod.1.develop-next-divergence-halt-listing.md`)

### Key Features Implemented

- `--cherry-mark` listings of each side, without `origin/<base>`. `=` marks a likely pre-rebase copy and `+` marks a commit that needs review.
- The HALT no longer vouches for a force-push. It names `git range-diff origin/<base> origin/<branch> HEAD` and says that range-diff skips merge commits.
- A listing that git cannot produce, or an empty origin list, now HALTs on its own.
- Two comments that blamed a refused `drop` for leaving local behind origin now name the real cause, a crash after a successful `drop`.

## Technical Details

### Files Modified/Created

- `skills/develop-next/SKILL.md`: the divergence HALT block and two comments
- `shared/resources/tests/tick-in-pr-blocks.test.mjs`: 34 tests, including new cases for reverted-base, empty-origin, whitespace-only amend and outside merge
- `CHANGELOG.md`: the `[Unreleased]` entry

### Architecture/Design Decisions

- `=` is a patch-id hint, never proof, so the owner decides on a force-push after running range-diff (QA cycle 3).

### Dependencies

None.

## Testing & Quality Assurance

### Test Coverage

- `tick-in-pr-blocks.test.mjs`: 34/0. Mutations A–H are recorded in QA reports 1–5.
- The fast gate on the LAN server was green apart from load-sensitive timing tests, which pass when run alone. PR CI is green at `b00d6e57da89`.

### Code Review

- QA ran 5 gates (refute passes). Gate 5 is WAIVED: T345-QA-11/12 are wording-only, and the owner accepted them.
- 5c PR review: CONCERNS, with doc-only findings fixed.

## Security & Compliance

### Security Review

PASS. The change is not a boundary, and the HALT decision is unchanged.

### Compliance Review

Not applicable.

## Documentation

### Updated Documentation

- `CHANGELOG.md` `[Unreleased]` (task 345)
- `skills/develop-next/SKILL.md`

### Documentation Links

- Task: `task.345.develop-next-divergence-halt-listing.md`

## Demo Notes

### How to Verify

Run `node --test shared/resources/tests/tick-in-pr-blocks.test.mjs`. Its CR-501 and CR-601 cases build an unpushed rebase and an outside push in temporary repositories, then assert the marked listing.

### Screenshots/Visuals

None (terminal output).

## Impact & Value

### User Impact

The owner can now tell a stale pre-rebase copy from someone else's push without digging through git history.

### Technical Impact

The HALT condition and exit code are unchanged. Only the advice text changed.

## Known Limitations & Future Work

### Current Limitations

- When the base edits lines next to a branch commit's change, a clean rebase makes both copies read `+`. The HALT presents its list of `+` causes as complete, but this case is missing from it (bug 6, waived T345-QA-11/12). The error points toward review, never toward a force-push.

### Suggested Follow-Up Stories

- Fix bug 6: make the `+` cause list non-exhaustive.
- Apply the marked listing to the divergence HALTs in `develop-batch`.

**Status:** ✅ **ACCEPTED**
