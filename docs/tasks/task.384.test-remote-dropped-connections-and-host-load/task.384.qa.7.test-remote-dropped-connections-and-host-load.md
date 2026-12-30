# QA Report: Task 384 - test:remote survives dropped connections and waits for a busy host

**Task**: [Link to task document](./task.384.test-remote-dropped-connections-and-host-load.md)
**Gate File**: [task.384.gate.7](./task.384.gate.7.test-remote-dropped-connections-and-host-load.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Gate Status**: PASS

---

## Executive Summary

The PR review's 13 findings are addressed by document edits and one amended criterion. No runner,
engine or test code changed since gate 6, so its measurements still describe this head. One low
limit is carried forward, on the owner's direction.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| C6-CR-1 | CARRIED | Waived to future work: the owner asked for it to stay recorded |
| C6-CR-2 | ✅ FIXED | The stale sentence is gone from `testing-remote.md` |
| PC-1 to PC-13 (`pr-review.1`) | ✅ FIXED | Criterion #6 amended with the owner's approval; the rest are document edits |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Code on feature branch with open PR (#1115)

### Review Methodology

Direct tools, with one read-only Explore subagent for the diff review (28 s by its completion
notice). Diff review: code review.

Re-review scope: files changed since gate 6 (head 780bc120950b) — default

CI on 8428f24b7179: pending

---

## New Findings This Cycle

None.

---

## Implementation Verification

All six phases pass, as at gate 6.

---

## Success Criteria Verification

All 20 criteria pass.

- **#6 (amended)**: the stale-lock refusal names `--unlock`, held by "a stale lock is refused by a run, which names --unlock and does not clear it itself".

**Criteria drift** (base: reviewed blob): #6 and #8 reworded with their approver. #11 and #12 carry
appended evidence notes; neither relaxes its bound.

---

## Measurements

Taken on `780bc1209` and recorded in [QA report 6](./task.384.qa.6.test-remote-dropped-connections-and-host-load.md). `git diff 780bc1209 8428f24b7` outside `docs/tasks` is `CHANGELOG.md`, one sentence of `testing-remote.md` and one citation in `skills/finalise/SKILL.md`.

---

## Code Review

No findings.

**Boundary:** `boundary: true`. The lock script's run-directory name check: 24 executed, verdict
`engages`, 0 escaped (`task.384.qa.7.security.run.json`).

---

## NFR Assessment

- **Security**: PASS (24 probes executed).
- **Performance**: PASS.
- **Reliability**: PASS. C6-CR-1 is the recorded limit.
- **Maintainability**: PASS.

---

## Test Artifacts

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60 --run ci:fast   # 10222 pass, 0 fail, 3 skipped
npm run lint:shell; npm run lint:secrets                # 0, 0
npm run bundle:check                                    # 130 skills, 0 problems
npm run validate -- skills/finalise/                    # passed
```

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. C6-CR-1: keep the load loop's "run anyway" arm apart from the container check's waits.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: No finding is open.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED
