---
type: qa-report
task: task.323
cycle: 3
gate: CONCERNS
head: 176e16dfd5d25a6874de3783940ede9dcc3bc09e
updated: 2026-11-29
---

# QA Report — Task 323, Cycle 3

**Gate:** CONCERNS (80/100) · **Head:** `176e16dfd` · **Gate file:** [task.323.gate.3.pipeline-inputs-and-loads-have-a-check.yml](task.323.gate.3.pipeline-inputs-and-loads-have-a-check.yml)

## Summary

Cycle 2's fix closes T323-QA-4, -5 and -6: an unreadable or untimed pause no longer blocks loads, and the lifecycle test holds it. But the fix moves the shared `last_pause_at` back one second, and that can revive another skill's record made before a pause in the same second (T323-QA-7, medium). The engine doc overstates the guarantee (T323-QA-8, low). T323-QA-2 is still open for the owner.

## Review Methodology

- Re-review scope: files changed since gate 2 (head `be48a8376297`; 4 source files outside the generated copies and the task directory) — default. `SAFETY_REPROBE=false`.
- Code review: one read-only Explore subagent over the scoped diff (878 lines), with four named probes. Dispatched 11:38:54Z; returned before 11:41:56Z (duration 161 s per its completion notice). Anchors (`finding-anchors.js`, rev `176e16dfd`): CR-1 ok, CR-2 ok, CR-3 unchecked-text (clean).
- `CI_SUMMARY=CI on 176e16dfd5d2: pending`
- Boundary signals: none. CHANGELOG: cites. Step 4b: no runnable prose changed.

## Re-Review Context

| Finding | Status |
| --- | --- |
| T323-QA-4 (high) — unreadable pause blocks every load | ✅ FIXED — lifecycle test, 11 shapes, first load records |
| T323-QA-5 (medium) — clearing load refused once | ✅ FIXED — same test, no-`at` mark case |
| T323-QA-6 (low) — no lifecycle test | ✅ FIXED |
| T323-QA-2 (medium) — criterion reworded, no approver | ❌ NOT FIXED — owner decision |

## New Findings This Cycle

- **[medium]** `shared/resources/skill-resolution.js:230` — T323-QA-7, below.
- **[low]** `shared/resources/skill-resolution.md:53` — T323-QA-8: "always clears" and "stays stale" are not kept.

### T323-QA-7 — a same-second pause revives an earlier record

Reproduction (scratch repo with skills `a` and `b`, lock `{"current_step":7}`): `check a`; the hook writes `paused.at` = now; `check b`; then `loaded a`.

| Run | `a.at` | `b.at` | `last_pause_at` after | `loaded a` |
| --- | --- | --- | --- | --- |
| same second | 11:41:56Z | 11:41:56Z | 11:41:55Z | **recorded** |
| control, `b` 2 s later | 11:41:56Z | 11:41:58Z | 11:41:56Z | not-recorded |

`a` was loaded before the pause and must read stale. The repair moved the time every record is judged against, rather than marking the one record it was writing.

## Code Review

- [medium/high] `shared/resources/skill-resolution.js:230` — CR-1 → T323-QA-7 (reproduced by QA).
- [low/medium] `shared/resources/skill-resolution.js:248` — CR-2: unlocked read-modify-write can erase a pause written between the read and the rename. Not reproduced by QA; advisory, in `recommendations.future`.
- [low/high] `shared/resources/skill-resolution.md:53` — CR-3 → T323-QA-8.

## Mutation proofs (record criterion)

The three lock changes were not touched this cycle (`advance-pipeline-lock.sh` unchanged since gate 2's head `be48a8376`). Their proofs in [QA report 2](task.323.qa.2.pipeline-inputs-and-loads-have-a-check.md#mutation-proofs-record-criterion-each-lock-change-reverted-alone-turns-a-named-test-red) still describe this head's code.

## Testing

- Fast gate at `176e16dfd` (qa-fix cycle 2, .249): 9,170 pass, 0 fail.

## NFR

Security PASS (reasoned) · Performance PASS · Reliability CONCERNS · Maintainability CONCERNS.

## Recommendations

- Immediate: fix T323-QA-7 per record; correct T323-QA-8; owner decision on T323-QA-2.
- Future: CR-2 locking; `criteria-drift.js` fallback; cycle 1 advisories.
