# QA Report: Task 345 - develop-next's divergence HALT marks pre-rebase copies (cycle 2)

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Gate File**: [task.345.gate.2.develop-next-divergence-halt-listing.yml](./task.345.gate.2.develop-next-divergence-halt-listing.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: FAIL

---

## Executive Summary

Cycle 2, a refute pass over the whole branch diff. Cycle 1's fixes for T345-QA-2 and T345-QA-3 hold
and are mutation-proven. Its fix for T345-QA-1 does not: comparing the origin list with the base
lets an outside commit read `=`, and the HALT then advises a force-push that discards it
(reproduced). Cycle 0's listing erred the other way, and that direction only asks for review.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous issue | Status | Evidence |
| -------------- | ------ | -------- |
| T345-QA-1 (upstreamed copy read `+`) | ⚠️ PARTIAL | The symptom is gone, but the remedy is unsafe (T345-QA-4). Bug 1 reopened |
| T345-QA-2 (failed listing met the force-push rule) | ✅ FIXED | New test; mutation D (`|| true`) reds it. Bug 2 closed |
| T345-QA-3 (stale develop-batch scope line) | ✅ FIXED | Task § Out of Scope corrected |

---

## Testing Scope

### Review Methodology

Re-review scope: whole branch diff (cycle 2, refute pass) — 12 files.

Direct tools, plus one read-only Explore subagent for the diff review with the refute directive.
Reviewer dispatched 20:32Z, returned in 151 s (`duration_ms` 151334). Diff review: code review.

Step 4b: `qa-execute-snippets.mjs --diff-base <merge-base>` on `skills/develop-next/SKILL.md` —
changed blocks 2, executed 0, both `mutating` (`git push` deny-list). The committed block suite runs
both as written under `bash -u`; the reviewer also checked the `&& … || { … }` capture under zsh
(a failed second assignment takes the `||` branch; an empty `LOCAL_ONLY` returns 0).

Mutation proofs ran in a scratch worktree.

CI on 3358f5b7125b: pending

---

## New Findings This Cycle

- **[high]** `skills/develop-next/SKILL.md:493` — the origin listing compares with the base, so an outside commit matching a base commit (even a reverted one) reads `=` and the force-push advice discards it → restore `^origin/$BASE`; scope the `+` wording instead (T345-QA-4)
- **[low]** `skills/develop-next/SKILL.md:498` — "a line marked + on origin is a commit someone else pushed" is false for a squash-upstreamed branch commit and for a merge of the base → reword `+` (T345-QA-5)

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: listing + tests | FAIL | Verified | T345-QA-4 |
| Phase 2: CR-401 comments | PASS | Verified | Unchanged since cycle 1 |
| Phase 3: CHANGELOG | PASS | Verified | Entry updated in cycle 1; will need the T345-QA-4 wording |

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --------- | ------ | -------- |
| F1 unpushed rebase: `=` lines, no base commit | PASS | CR-501 test |
| F2 outside push marked `+`, review sentence | FAIL | An outside push matching a base commit reads `=` (T345-QA-4) |
| F3 HALT condition and exit code unchanged | PASS | `merge-base --is-ancestor` line unchanged; 30/30 |
| F4 CR-401 comments | PASS | Unchanged |
| P1 two `git log` calls | PASS | `skills/develop-next/SKILL.md:493-494` |
| Q1 mutations red their named tests | PASS | Table below |
| Q2 `npm run validate -- skills/develop-next` | PASS | exit 0 |
| Q3 PR CI green | Unverified | CI pending on 3358f5b7125b; fast gate cycle 1 GATE_EXIT=0 (998 s, implementation report) |
| M1 CHANGELOG entry | PASS | `changelog-cites.sh task.345` → `cites (task 345)` |

Criteria drift: `clean` (base: reviewed-blob).

---

## Breaking Changes Validation

None.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: An outside commit reads `=` against the base (T345-QA-4)**
- **Severity**: HIGH (reviewer: medium; raised by QA — the failure direction is data loss)
- **Category**: Reliability
- **Bug Report**: [task.345.bug.3.outside-commit-reads-equal-against-base.md](./task.345.bug.3.outside-commit-reads-equal-against-base.md)
- **Observation**: Reproduced. Base commits `feature` and reverts it; an outsider pushes `reapply feature` to the branch; local rebases without pushing. Origin list: `= reapply feature`, `= work`; HEAD lacks the change. With `^origin/develop`: `+ reapply feature` (control).
- **Impact**: Following the HALT's advice discards the outside commit.
- **Recommendation**: Restore the exclusion; scope the `+` wording.

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

- **T345-QA-5**: the `+` clause overclaims (squash-upstreamed copy, merge of the base). Conservative direction.

**Total Issues**: HIGH: 1, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
Unchanged.

### Reliability — FAIL
T345-QA-4.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: false — no new predicate gates an action; the listing and advice are text the owner reads. `probe-boundary-signals.mjs` → `[]`.

### Maintainability — PASS
Comments describe the code.

---

## Code Review

Refute pass. `code_review_blocking=true`.

**Correctness bugs (2):**
- [medium/high] `skills/develop-next/SKILL.md:493` — outside commit reads `=` against the base → restore the exclusion. Promoted: T345-QA-4 (raised to high, reproduced).
- [low/high] `skills/develop-next/SKILL.md:498` — `+` overclaims "someone else pushed" → reword. Promoted: T345-QA-5.

**Cleanups (0)**

**Mutation proofs** (scratch worktree at 3358f5b71, snapshot restore, `cmp` clean):

- mutation-proven: `^origin/$BASE` restored on the origin line → the already-upstreamed / outside-push test red (29/1) → covered
- mutation-proven: listing failure branch replaced with `|| true` → the missing-base test red (29/1) → covered

---

## Regression Testing

Block suite 30/0. Fast gate (ci:fast) green on cycle 1's fix.

---

## Test Artifacts

### Test Commands Executed
```bash
npm run validate -- skills/develop-next                       # exit 0
command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs   # 30/0 (29/1 under each mutation)
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1019   # pending
```

---

## Recommendations

### Immediate Actions (Blocking)
1. T345-QA-4: restore `^origin/$BASE` on the origin line; add an outside-commit-matches-reverted-base test.
2. T345-QA-5: reword the `+` clause.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: One HIGH, reproduced, in the HALT advice.
**Quality Score**: 80/100

**Deployment Recommendation**: BLOCKED

---

**Next Steps**: `/qa-fix` cycle 2, then re-review.
