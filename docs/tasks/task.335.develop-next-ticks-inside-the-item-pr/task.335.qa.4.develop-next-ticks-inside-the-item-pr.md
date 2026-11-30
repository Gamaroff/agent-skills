# QA Report: Task 335 - develop-next ticks inside the item PR (cycle 4)

**Task**: [task.335.develop-next-ticks-inside-the-item-pr.md](./task.335.develop-next-ticks-inside-the-item-pr.md)
**Gate File**: [task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml](./task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Gate Status**: PASS

---

## Executive Summary

Cycle 4 reviewed the files changed since gate 3's head (55bf0a2dc). T335-CR-301 is fixed, and the reviewer checked every claim against `tick-in-pr.js` and the Step 0.1 resume route. The only new finding is a low wording cleanup.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T335-CR-301 — refusal-recovery comments overclaimed; no recovery for a post-rebase HALT | ✅ FIXED | Comments bounded. The force-push HALT names `git push --force-with-lease origin HEAD:<branch>`. The test "a HALT after a successful rebase (the force-push refused)…" asserts `unknown`, no move, origin unchanged, then one re-tick (`none`) on the rebased commit. Mutation-proved in qa-fix: probe's ancestry guard disabled → that test red. |
| CR-302 (advisory) spent-retry HALT text | ✅ FIXED (wording) | It no longer claims a completed re-tick. The automatic re-entry remains a future design choice. |
| CR-303, CR-304 (advisory) wording | ✅ FIXED | Reviewer: claims match the blocks. |

## New Findings This Cycle

- **[low, cleanup]** `skills/develop-next/SKILL.md:723`: "a HALT at `drop`" should read "a crash after `drop`". A refused drop resets nothing, so local stays at the tick (CR-401, future).

---

## Testing Scope

### Review Methodology

Direct tools plus one independent Explore subagent for the diff review.

- Re-review scope: files changed since gate 3 (head 55bf0a2dc1b4; 5 files) — default. Safety clause 1: false.
- Diff review: code review. Reviewer dispatched 13:25:43Z, `duration_ms` 62326. Anchor: line 723 read back and it matches.
- Reviewer ran both affected tests under a `mktemp` TMPDIR: pass.
- Step 4b: the changed blocks are classed `mutating`, unchanged. They are run by `tick-in-pr-blocks.test.mjs`.
- CI on f4b2fc315fc0: pending. `link-check`, `secret-scan`, `shellcheck` and `validate` pass, and `test` is pending.

---

## Success Criteria Verification

Criteria drift `clean`. CHANGELOG `cites (task 335)`. Boundary signals `["never"]`, boundary `true`, measured (10 probes, 0 escaped).

---

## NFR Assessment

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10 (escaped 0)

### Reliability — PASS

Every merge-refusal recovery path fails closed and is named, and the two resume paths are tested.

### Performance — PASS

### Maintainability — PASS

---

## Code Review

**Correctness bugs (0).**

**Cleanups (1):**

- `skills/develop-next/SKILL.md:723` — "a HALT at `drop`" → "a crash after `drop`" (also line 461).

mutation-proven (qa-fix cycle 3): probe ancestry guard disabled → "a HALT after a successful rebase…" red → covered

---

## Regression Testing

Full suite on the tree committed as f4b2fc315 (`CI=true npm run test:remote`, LAN): 9,335 tests, 9,332 pass, 0 fail, 3 skipped.

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED
**Next Steps**: Step 5c `/review-pr`.
