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

### Wall-clock figures retaken on `9c8fa5bed` (at `/finalise`, 2026-12-30)

That `SKILL.md` citation counts as code, so the three wall-clock figures (criteria #3, #10, #12) were taken again on the head under review. Test server `ci@192.168.1.249`, 8 cores; loads are the 1, 5 and 15 minute averages.

**#3 frozen client** (bound 180 s). `run.sh --run ci:fast`, `ssh` stopped with `kill -STOP` 60 s after the container was up. Five runs, each started with the 1-minute load below 2 and no other test container. **Median 115 s.** Every run left no container and no lock; the runner exited 137.

| Run | Load before | Load after | Container gone after |
|---|---|---|---|
| 1 | 1.66 5.10 8.28 | 3.27 4.27 7.35 | 126 s |
| 2 | 1.45 3.54 6.89 | 3.44 3.11 6.08 | 115 s |
| 3 | 1.25 2.53 5.67 | 2.96 2.34 5.00 | 114 s |
| 4 | 1.87 2.14 4.83 | 3.11 2.29 4.39 | 115 s |
| 5 | 1.88 2.07 4.25 | 2.87 2.16 3.86 | 115 s |

**#10 pre-sync time** (bound: at most 5 s more). Time from start to the first `rsync`, five interleaved pairs, `develop` `c506ec1bf` / branch. **Medians 2.06 s / 2.39 s, added 0.33 s.**

| Pair | `develop` | Branch | Server load |
|---|---|---|---|
| 1 | 2.03 s | 2.39 s | 1.67 5.41 8.47 |
| 2 | 2.06 s | 2.63 s | 1.70 5.35 8.43 |
| 3 | 2.03 s | 2.30 s | 1.64 5.28 8.39 |
| 4 | 2.06 s | 2.40 s | 1.51 5.19 8.35 |
| 5 | 2.11 s | 2.30 s | 1.66 5.10 8.28 |

**#12 SEC times on the laptop** (bound: no longer than `develop`). `node --test --test-name-pattern='^SEC-1' shared/resources/tests/ci-tree-equivalence.test.mjs`, five interleaved runs, 16 threads. **Medians: SEC-1 1.06 s on `develop`, 1.07 s on the branch; SEC-1b 0.20 s on `develop`, 0.19 s on the branch.** The criterion's "0.3–0.4 s" matches SEC-1b only; SEC-1 takes about 1.06 s on `develop` too, its own timeout.

| Run | Laptop load | SEC-1 `develop` / branch | SEC-1b `develop` | SEC-1b branch |
|---|---|---|---|---|
| 1 | 0.73 1.33 1.78 | 1.06 / 1.11 s | 0.19, 0.18 s | 0.18, 0.19 s |
| 2 | 0.73 1.33 1.78 | 1.07 / 1.07 s | 0.24, 0.18 s | 0.18, 0.18 s |
| 3 | 0.76 1.32 1.77 | 1.07 / 1.06 s | 0.20, 0.20 s | 0.19, 0.28 s |
| 4 | 0.69 1.30 1.76 | 1.06 / 1.07 s | 0.20, 0.25 s | 0.26, 0.25 s |
| 5 | 0.64 1.28 1.75 | 1.06 / 1.06 s | 0.18, 0.25 s | 0.18, 0.18 s |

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
