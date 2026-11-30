# QA Report: Task 335 - develop-next ticks inside the item PR (cycle 3)

**Task**: [task.335.develop-next-ticks-inside-the-item-pr.md](./task.335.develop-next-ticks-inside-the-item-pr.md)
**Gate File**: [task.335.gate.3.develop-next-ticks-inside-the-item-pr.yml](./task.335.gate.3.develop-next-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 3 reviewed the files changed since gate 2's head (5b83044c0). T335-CR-201 is fixed for the drop, fetch and rebase-abort HALTs, and a committed test that QA mutation-proved covers it. One medium, high-confidence finding is open: the new comments overclaim, because a HALT after a successful rebase reads as `unknown` and the fast-forward never runs (T335-CR-301).

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (T335-CR-301)

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T335-CR-201 — resume strands after a refusal-block HALT past `drop` | ⚠️ PARTIAL | Fixed for the drop, fetch and rebase-abort HALTs, with the test "a resume after the refusal block HALTed past `drop`…". It does not hold for a HALT after a successful rebase (T335-CR-301). |
| CR-202 (advisory) registry fallback wording | ✅ FIXED, wording refined further as CR-303 |
| CR-203 (advisory) "only writer" wording | ✅ FIXED, refinement CR-304 |

## New Findings This Cycle

- **[medium]** `skills/develop-next/SKILL.md:720`: the comments claim any pre-push HALT fast-forwards, but a post-rebase push failure reads as `unknown` → bound the claim, document the recovery, test it (T335-CR-301).
- **[medium/medium, advisory]** `skills/develop-next/SKILL.md:711`: a resume after a transient fetch failure re-arms the old tick and then HALTs on the spent retry, and the HALT text claims a re-tick that never happened (CR-302).
- **[low/medium, advisory]** `skills/develop-next/SKILL.md:835`: the registry sentence assumes a protected base (CR-303).
- **[cleanup]** `skills/develop-next/SKILL.md:685`: "read on the base" overstates the by-id match (CR-304).
- **[cleanup]** `shared/resources/tests/tick-in-pr-blocks.test.mjs:410`: no `defer` variant and no follow-on refusal run (CR-305).

---

## Testing Scope

### Review Methodology

Direct tools plus one independent Explore subagent for the diff review.

- Re-review scope: files changed since gate 2 (head 5b83044c0094; 5 files) — default. Safety clause 1: false (gate 2 security PASS).
- Diff review: code review. Reviewer dispatched 12:54:20Z, `duration_ms` 112154. Anchors `ok` on all 5.
- Step 4b: the changed blocks are classed `mutating` (unchanged from cycle 2). The tick block is run by `tick-in-pr-blocks.test.mjs`.
- CI on 55bf0a2dc1b4: pending.

---

## Success Criteria Verification

Criteria drift `clean`. CHANGELOG `cites (task 335)`. Boundary signals `["never"]`, boundary `true`, measured.

---

## NFR Assessment

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10 (escaped 0). No engine code changed this cycle.

### Reliability — CONCERNS

Recovery after a merge refusal is still partial (T335-CR-301, CR-302). Both fail closed.

### Performance — PASS

### Maintainability — PASS

---

## Code Review

**Correctness bugs (3):**

- [medium/high] `skills/develop-next/SKILL.md:720` — comment overclaims; a post-rebase HALT reads `unknown` → bound it, document the recovery, test it. Promoted: **T335-CR-301**.
- [medium/medium] `skills/develop-next/SKILL.md:711` — a fetch-failure resume re-arms the old tick and HALTs on the spent retry; the message misleads.
- [low/medium] `skills/develop-next/SKILL.md:835` — registry sentence assumes a protected base.

**Cleanups (2):**

- `skills/develop-next/SKILL.md:685` — "read on the base" overstates the by-id match.
- `shared/resources/tests/tick-in-pr-blocks.test.mjs:410` — add a `defer` variant and a follow-on refusal run.

mutation-proven: tick block fast-forward target `"$SHA"` → `HEAD` (scratch worktree) → test "a resume after the refusal block HALTed past `drop`…" red → covered

---

## Regression Testing

Full suite on the tree committed as 55bf0a2dc (`CI=true npm run test:remote`, LAN): 9,334 tests, 9,331 pass, 0 fail, 3 skipped.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 80/100
**Deployment Recommendation**: CONDITIONAL (T335-CR-301)
**Next Steps**: `/qa-fix` cycle 3.
