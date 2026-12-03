# Sprint Review Summary - develop-batch ticks inside the item's own PR

**Story/Task ID:** task.336
**Epic:** none (standalone task)
**Completed Date:** 2026-12-03
**Completed By:** Claude (develop-task pipeline, via develop-next)
**Pull Request:** [#1004](https://github.com/Gamaroff/agent-skills/pull/1004)

---

## Summary

`/develop-batch` now honours `developNext.tickVia: in-task-pr`. Each roadmap item's tick is now the last commit of its own PR, written in that item's worktree, so a batch no longer opens a separate tick branch and PR for each item.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A batch of N `in-task-pr` items opens N PRs and no `docs/*-tick-*` branch (#1).
- [x] Every resume case, states (a)–(g), yields exactly one ticked row and one Change Log row per item (#2).
- [x] `push` and `pr` batch behaviour is unchanged, and the existing batch suites pass (#3).
- [x] Every `tick-in-pr.js` block in the develop-batch SKILL.md is run as written by a block test (#4).
- [x] The tick adds no extra CI wait: it sits before verify-green, and the pushed head is the tick (#5).
- [x] `test:remote` passes, both plain and under `CI=true`. `bundle:check` is clean and `quick_validate` passes (#6).
- [x] Each fix is mutation-proved (#7).
- [x] `configuration.md` no longer lists batch as a fallback, and the CHANGELOG has an entry (#8).

### Key Features Implemented

- **`tick-in-pr.js route`**: answers `in-task-pr` for develop-batch and requires both `--base` and `--pr-base`.
- **develop-batch Step 0 reconcile**: on resume, reconciles ticks that were half-written, through the engine.
- **develop-batch Step 3 in-PR tick**: Step 3.1 rebases and pushes the item with a pinned lease and an ancestry guard. Step 3.1a then ticks in the item's worktree. Step 3.3 drops and re-ticks the item once when a merge is refused.
- **Run-state fields**: per-item `tickCommit` and `tickRetried`.

---

## Technical Details

### Files Modified/Created

- `shared/resources/tick-in-pr.js` (and its bundled copies): changes to the route and its bases.
- `shared/resources/push-policy.sh`: a new `batch-rebase` site.
- `skills/develop-batch/SKILL.md`: Steps 0 and 3, the config table and the run-state fields.
- `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`: a new block test that runs the shipped SKILL.md blocks against a real repository with worktrees.
- `docs/reference/configuration.md`, `docs/operations/workflows.md`, `CHANGELOG.md`

### Architecture/Design Decisions

The batch keeps its own fenced blocks rather than sharing develop-next's, and each block runs in the item's worktree. Every force-push and every printed recovery command is pinned to the SHA it checked, so a push can never delete a commit that exists only on origin.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None (`push` and `pr` are unchanged)

---

## Testing & Quality Assurance

- **QA:** 7 cycles. Gate 7 is PASS (95/100) with 0 open findings.
- **Remote suite:** passed on the final head, plain and under `CI=true` (9,460 tests, 9,457 pass, 0 fail).
- **CI:** green on `829eca198` (6 checks).
- **Review:** the PR review (Step 5c, pr-review.3) returned CONCERNS. Its findings were doc-only and are fixed.

---

## Security & Compliance

- **Security:** PASS. The probe plan ran 24 hostile and legitimate candidates against three controls, and none reproduced.
- **Compliance:** not applicable (internal tooling).

---

## Known Limitations and Future Work

- CR-1: widen the CR-4 test so it scans every block.
- Pin the develop-next lease the same way the batch now pins its leases.
- CR-2 and CR-3, from gate 7's future recommendations.
- No real multi-item batch has run yet, so the "per-item CI line" for criterion #5 is still unobserved.
