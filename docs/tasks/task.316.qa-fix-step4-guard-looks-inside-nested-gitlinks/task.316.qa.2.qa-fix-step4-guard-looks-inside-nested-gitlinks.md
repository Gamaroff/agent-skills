# QA Report: Task 316 - qa-fix Step 4 guard looks inside nested gitlinks (cycle 2)

**Task**: [Link to task document](./task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks.md)
**Gate File**: [task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml](./task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-04
**Testing Completed**: 2026-12-04
**Gate Status**: PASS

---

## Executive Summary

Cycle 2 re-reviewed the whole branch diff to refute it. Both cycle 1 findings are closed, and the refute pass found nothing that gates: one low-confidence note, which repeats a cycle 1 recommendation and has a shape already on the base branch.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1028)

### Review Methodology

Re-review, cycle 2: one read-only Explore subagent over the whole branch diff (`origin/develop...HEAD`: SKILL.md, the guard test, CHANGELOG.md), with the refute directive. Reviewer dispatched 18:50:43Z, returned in 52 s (`duration_ms` 52027). The qa-task Step 4b engine refuses the changed block as unparseable (fail-closed, the same as cycle 1), so the committed fence harness and the probe engine stand in for it.

Re-review scope: whole branch diff (cycle 2 is always a full refute pass).

CI on b69f20f66: not read here; CI is gated once at `/finalise`.

Diff review: code review.

---

## New Findings This Cycle

- **[low/low]** `skills/qa-fix/SKILL.md:943` — the recursion's verdict is read from stdout only, and a failure of only the second (`-z`) listing would read clean → same two-call shape as the base branch; recorded as the cycle 1 recommendation, not a new defect.

---

## Re-Review Context

| Cycle 1 finding | Status |
| --- | --- |
| T316-QA-1 (medium): six criteria reworded without an approver | FIXED. `criteria-drift.js` reports `clean`. |
| T316-QA-2 (low): cap value 8 not pinned | FIXED. A committed test pins `GL_CAP` to 8 and to the number the prose names. |

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: recursive look in the guard | PASS | Verified | one helper, each clause once |
| Phase 2: scenarios and mutants | PASS | Verified | 70 of 70 under bash and zsh |
| Phase 3: docs and CHANGELOG | PASS | Verified | `changelog-cites.sh` reports `cites (task 316)` |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

The task has no Success Criteria table. The criteria are a checklist, and `criteria-drift.js` reports them as reviewed (`clean`, base `reviewed-blob`).

---

## Breaking Changes Validation

None.

---

## Issues Found

HIGH: 0, MEDIUM: 0, LOW: 0 open.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0

---

## NFR Assessment

### Performance — PASS
One extra listing per gitlink, capped at 8 levels.

### Reliability — PASS
A gitlink that cannot be looked into, and a chain past the cap, are refused as could-not-look.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 36
- `boundary: true`. `boundary_signals: ['refused', 'is refused']`. Run record: `task.316.qa.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.security.run.json` (`executed 36, reproduced 0, escaped 0`; 36 passed, 0 overblocked, 0 declined, verdict `engages`). Command: `command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate' --slot '{changed-paths}' --cases-file docs/tasks/task.286.qa-fix-step4-guard-looks-beneath-gitlinks/task.286.dod.3.security.cases.json --repo-root "$PWD" --record <run.json> --json`.

### Maintainability — PASS
The cap value is pinned by a committed test.

---

## Code Review

Diff review: code review (refute pass; reviewer read the guard block, ran the test file, probed the cap, could-not-look refusals, NUL handling, empty versus absent gitlink, and the pin against the prose).

**Correctness bugs (1):**
- [low/low] `skills/qa-fix/SKILL.md:943` — the recursion's verdict is read from stdout only; a failure of only the `-z` listing (line 932) after the plain listing (line 931) succeeded would read clean → have the helper report a failed NUL listing itself. Anchor check: ok. Provenance: the same two-call shape is at lines 943-944 of the base file, so it is `pre-existing`; it stays out of `top_issues[]` and goes to `recommendations.future` as CR-1. Severity and confidence are as returned.

**Cleanups (0):** none.

mutation-proven: set the on-disk `GL_CAP=8` to `GL_CAP=7` in `skills/qa-fix/SKILL.md` → "Step 4 guard: the depth cap is the recorded decision, 8, and the prose names the same number" went red, and it was the only red (69 pass, 1 fail) → covered. SKILL.md restored from a `cp` snapshot; `cmp` printed nothing.

---

## Regression Testing

Guard test file 70 of 70 (`CI=true node --test tests/qa-fix-step4-guard.test.js`). `npm run validate -- skills/qa-fix/` passes. The full `ci:fast` on the LAN server passed at the develop step (9536 tests, 0 failed); the only change since is the pin test and the task documents.

---

## Test Artifacts

### Test Commands Executed
```bash
CI=true node --test tests/qa-fix-step4-guard.test.js
npm run validate -- skills/qa-fix/
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate' ...
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.316
```

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. CR-1: have the helper report a failed NUL listing itself (pre-existing shape).

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: both cycle 1 findings are closed and verified; the refute pass found nothing that gates.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.316.qa.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.md`
**Gate File**: co-located at `task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml`
**Next Steps**: PR review (Step 5c), then `/finalise`.
