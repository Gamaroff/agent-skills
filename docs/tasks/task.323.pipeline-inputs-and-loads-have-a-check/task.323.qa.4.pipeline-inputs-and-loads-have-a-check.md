---
type: qa-report
task: task.323
cycle: 4
gate: CONCERNS
head: d18186ba89b2ba1cba3c805d739e565606d5e103
updated: 2026-11-29
---

# QA Report — Task 323, Cycle 4

**Gate:** CONCERNS (90/100) · **Head:** `d18186ba8` · **Gate file:** [task.323.gate.4.pipeline-inputs-and-loads-have-a-check.yml](task.323.gate.4.pipeline-inputs-and-loads-have-a-check.yml)

## Summary

Cycle 3 replaced the shared-time rewrite with a per-record `after_pause` marker, and it holds. The reviewer ran real `check` / `loaded` / `--clear-pause` / `--restore` calls and confirmed these must-match cases:

- two loads with no pause between them;
- a load after `--restore`;
- null and absent `last_pause_at` treated alike;
- legacy and marker records on one lock.

Two low edges remain (T323-QA-9, -10). T323-QA-2, the criterion reworded with no approver, is the only medium and needs the owner.

## Review Methodology

- Re-review scope: files changed since gate 3 (head `176e16dfd5d2`; 4 source files) — default. `SAFETY_REPROBE=false`.
- Code review: one read-only Explore subagent, scoped diff (945 lines), named collision and lifecycle probes. Dispatched 12:42:50Z, returned 12:46:24Z (187 s per its completion notice). Anchors (`finding-anchors.js`, rev `d18186ba8`): CR-1 ok, CR-2 ok, CR-3 unchecked-text.
- `CI_SUMMARY=CI on d18186ba89b2: pending`
- Boundary signals: none. CHANGELOG: cites. Step 4b: no runnable prose changed.

## Re-Review Context

| Finding | Status |
| --- | --- |
| T323-QA-7 (medium) — same-second pause revives an earlier record | ✅ FIXED — per-record `after_pause`; regression test; reviewer re-probed |
| T323-QA-8 (low) — doc overstates the guarantee | ✅ FIXED — scoped to the helper running |
| T323-QA-2 (medium) — criterion reworded, no approver | ❌ NOT FIXED — owner decision |

## New Findings This Cycle

- **[low]** `shared/resources/skill-resolution.js:288` — T323-QA-9: two pauses with the same stamped `at` read as one. The hook can produce this only with two compactions and a load inside one wall-clock second.
- **[low]** `shared/resources/skill-resolution.js:233` — T323-QA-10: a record made while the clear could not run goes stale when that same pause is later cleared. It errs toward stale.
- **[cleanup]** `shared/resources/skill-resolution.md:51` — CR-3: the lead-in names one writer; there are two. Advisory.

## Mutation proofs (record criterion)

`advance-pipeline-lock.sh` is unchanged since gate 2's head. The three lock-change proofs in [QA report 2](task.323.qa.2.pipeline-inputs-and-loads-have-a-check.md#mutation-proofs-record-criterion-each-lock-change-reverted-alone-turns-a-named-test-red) still describe this head.

## Testing

- Fast gate at `d18186ba8` (qa-fix cycle 3, .249): 9,171 pass, 0 fail.

## NFR

Security PASS (reasoned) · Performance PASS · Reliability PASS · Maintainability PASS.
