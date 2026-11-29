---
type: qa-report
task: task.323
cycle: 6
gate: PASS
head: f573b6246ad06d8ef9d41fa8d1a9856e7dea20c4
updated: 2026-11-29
---

# QA Report — Task 323, Cycle 6

**Gate:** PASS (100/100) · **Head:** `f573b6246` · **Gate file:** [task.323.gate.6.pipeline-inputs-and-loads-have-a-check.yml](task.323.gate.6.pipeline-inputs-and-loads-have-a-check.yml)

## Summary

The owner granted this cycle after the loop limit. Two things are resolved:

- **T323-QA-11.** Reverting the cycle 4 identity change fixed it, and the engine code now matches `d18186ba8`. A load made under an uncleared mark reads stale once the mark is cleared, even after a repeat compaction.
- **T323-QA-2.** The owner approved the reworded criterion.

Two low doc-wording cleanups are advisory.

## Review Methodology

- **Re-review scope:** the 3 source files changed since gate 5 (head `9bf1fe64f`). `SAFETY_REPROBE=false`.
- **Code review:** one read-only Explore subagent over a scoped diff of 999 lines. It was dispatched at 15:24:52Z and took 279 s, according to its completion notice.
- `CI_SUMMARY=CI on f573b6246ad0: pending`
- **Criteria drift:** `drift`. Functional #3 was `reworded` and is `approved: true` (the owner, 2026-11-29).

## Probes (reviewer, real writers)

| Sequence | Result |
| --- | --- |
| Load with the helper, then a pause, then the clear | `not-recorded` ✅ |
| Load with no helper under a mark, then a repeat compaction (no write), then the clear | `not-recorded` ✅. With the 9bf1fe64f engine as control: `recorded` |
| Then one more load with the helper | `recorded` ✅ |
| Pause in the same second as the load | `not-recorded` ✅ |
| Mark with no `at` | `not-recorded` ✅ |
| `--restore` on a paused lock | `not-recorded` ✅ |
| Two loads, no pause | `recorded` ✅ |
| Load after a real clear in the same second; load after a no-at clear; load after `--restore` from a snapshot | `recorded` ✅ |
| Double pause with the same `at` | `recorded` (the documented collapse) |

## Re-Review Context

| Finding | Status |
| --- | --- |
| T323-QA-11 (medium): repeat compaction reads current | ✅ FIXED by revert; regression test and control |
| T323-QA-2 (medium): criterion reworded with no approver | ✅ RESOLVED (owner approval) |

## Advisory

- **[cleanup] CR-1**, `skill-resolution.js:53` and `.md:53`: the hook's repeat branch writes nothing *to the lock*, but it does refresh the snapshot.
- **[cleanup] CR-2**, `skill-resolution.js:57`: the header cites T323-QA-10 as "accepted". The basis is the task doc's §10 Medium Risk #2, and no gate records the acceptance.

## Testing

- Fast gate at `f573b6246` (.249): 9,172 pass, 0 fail.
- Mutation proof: with the cycle 4 engine swapped in, the new test (#16) goes red.

## NFR

Security PASS (reasoned) · Performance PASS · Reliability PASS · Maintainability PASS.
