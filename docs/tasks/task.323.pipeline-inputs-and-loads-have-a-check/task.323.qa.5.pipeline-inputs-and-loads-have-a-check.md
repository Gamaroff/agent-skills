---
type: qa-report
task: task.323
cycle: 5
gate: CONCERNS
head: 9bf1fe64face780eefd759c89c8861fae59933c3
updated: 2026-11-29
---

# QA Report — Task 323, Cycle 5

**Gate:** CONCERNS (80/100) · **Head:** `9bf1fe64f` · **Gate file:** [task.323.gate.5.pipeline-inputs-and-loads-have-a-check.yml](task.323.gate.5.pipeline-inputs-and-loads-have-a-check.yml)

## Summary

The cycle 4 fix for T323-QA-10 opened T323-QA-11 (medium). The scenario:

1. A load is made while a pause mark stands and the helper cannot clear it.
2. The PreCompact hook then runs again on the already-paused lock, and writes nothing to the lock.
3. The mark is cleared.

After step 3 the load reads `recorded`. The gate-4 engine reads `not-recorded` on the same steps.

T323-QA-2 is still open for the owner. This is the last cycle in the budget, so the loop escalates (loop limit).

## Review Methodology

- Re-review scope: files changed since gate 4 (head `d18186ba8`; 3 source files), the default. `SAFETY_REPROBE=false`.
- Code review: one read-only Explore subagent, scoped diff (1,017 lines). Dispatched 14:02:04Z; returned by 14:05:10Z (166 s per its completion notice).
- `CI_SUMMARY=CI on 9bf1fe64face: pending`
- Boundary signals: none. Step 4b: no runnable prose changed.

## Re-Review Context

| Finding | Status |
| --- | --- |
| T323-QA-10 (low): a record made while the clear could not run goes stale | ✅ FIXED as specified, but the fix caused T323-QA-11 |
| T323-QA-9 (low): two pauses with the same stamp collapse | ✅ DOCUMENTED. The claim is too narrow (CR-2) |
| T323-QA-2 (medium): criterion reworded with no approver | ❌ NOT FIXED. Needs the owner's decision |

## Reproduction (T323-QA-11, in-line, this head)

Setup: the mark was at `2026-11-29T10:00:00Z`. A no-helper engine copy ran `check finalise`. The repeat compaction wrote nothing to the lock (the hook's already-paused branch). Then `advance-pipeline-lock.sh --clear-pause` ran, followed by `loaded finalise`.

| Engine | `after_pause` | `last_pause_at` | Under standing mark | After clear |
| --- | --- | --- | --- | --- |
| HEAD `9bf1fe64f` | `"2026-11-29T10:00:00Z"` | `"2026-11-29T10:00:00Z"` | `recorded` | `recorded` ❌ |
| gate 4 `d18186ba8` | `null` | `"2026-11-29T10:00:00Z"` | `recorded` | `not-recorded` |

Both engines read `recorded` while the mark stands, because a single mark cannot show two compactions. Cycle 4 makes that misreading persist past the clear.

## Other findings

- **[cleanup]** `shared/resources/skill-resolution.js:53` and `skill-resolution.md:53` (CR-2): "two marks stamped with the same `at` … **only** for two compactions inside one wall-clock second". A repeat compaction on a paused lock also leaves the same value. Advisory.

## Third-strike comparison (gates 3, 4, 5)

`high_files` was calibrated on gate 2 (it printed `shared/resources/skill-resolution.js`). Over gates 3, 4 and 5 it finds no file struck and no file one strike from the rule.

## Testing

- Fast gate at `9bf1fe64f` (qa-fix cycle 4, .249): 9,172 pass, 0 fail. No test covers the repeat-compaction path.

## NFR

Security PASS (reasoned) · Performance PASS · Reliability CONCERNS · Maintainability PASS.
