# QA Report: Task 345 - develop-next's divergence HALT marks pre-rebase copies (cycle 5)

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Gate File**: [task.345.gate.5.develop-next-divergence-halt-listing.yml](./task.345.gate.5.develop-next-divergence-halt-listing.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 5 is the final gate in the budget: a refute pass over the whole branch diff. Cycle 4's fixes
hold. One new finding was reproduced: a clean, unpushed rebase can make the branch's own commit read
`+` on both sides, because a patch-id hashes context lines. The HALT's closed list of `+` causes then
tells the owner it is someone else's commit. The error points toward review, never toward a
force-push. The budget is spent, so the loop escalates.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (fix or accept T345-QA-11)

---

## Re-Review Context

| Previous issue | Status | Evidence |
| -------------- | ------ | -------- |
| T345-QA-8 (range-diff skips merges) | ✅ FIXED | Outside-merge test. Mutation H (caveat removed) turns 2 tests red. Bug 5 closed |
| T345-QA-9 (marker definitions only for origin) | ✅ FIXED | Wording scoped per list |
| T345-QA-10 ("every line `=`" claim) | ✅ FIXED | Phrase gone from the HALT, the CHANGELOG and the task |

---

## Testing Scope

### Review Methodology

- **Scope**: the whole branch diff (cycle 5, refute pass), 20 files.
- **Tools**: direct tools plus one read-only Explore subagent with the refute directive. It was dispatched at 23:02Z and returned in 70 s.
- **Mutation H**: run at this head during qa-fix cycle 4; the code is unchanged since.
- **Fast gate, cycle 4**: 9511 passed and 1 failed. The failure is a LOAD-SENSITIVE timing test, which passes when run alone.

---

## New Findings This Cycle

- **[medium]** `skills/develop-next/SKILL.md:503`: a context-shifted pre-rebase copy reads `+`, and the closed list of causes describes it as someone else's commit (T345-QA-11).
- **[low]** `CHANGELOG.md:13` and the task: "each of local's own commits reads `=`" overclaims in that case (T345-QA-12).

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --------- | ------ | -------- |
| F1 unpushed rebase: `=` lines, no base commit | PASS | CR-501 test: its base change is outside the context |
| F2 outside push marked `+`, review sentence | PASS | CR-601 test |
| F3 HALT condition and exit code unchanged | PASS | 34/0 |
| F4 CR-401 comments | PASS | Unchanged |
| M1 CHANGELOG entry | CONCERNS | T345-QA-12 |

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

**T345-QA-11** (medium):
- Bug report: [task.345.bug.6.context-shift-reads-plus.md](./task.345.bug.6.context-shift-reads-plus.md)
- Reproduced in a scratch repo: the origin list printed `+ f77af3d work` and the local list `+ a594cb5 work`.

---

## NFR Assessment

| Area | Status | Notes |
| ---- | ------ | ----- |
| Performance | PASS | |
| Reliability | CONCERNS | T345-QA-11 |
| Security | PASS | Reasoned; boundary false |
| Maintainability | PASS | |

---

## Code Review

Refute pass, `code_review_blocking=true`. Both findings were promoted:

- CR-1 (medium/high) → T345-QA-11, reproduced
- CR-2 (low/high) → T345-QA-12

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Next Steps**: The budget (5 gates) is spent, so the loop escalates and the owner decides: accept the residual, grant more cycles, or fix it by hand.
