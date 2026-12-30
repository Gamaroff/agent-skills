# QA Report: Task 384 - test:remote survives dropped connections and waits for a busy host

**Task**: [Link to task document](./task.384.test-remote-dropped-connections-and-host-load.md)
**Gate File**: [task.384.gate.6](./task.384.gate.6.test-remote-dropped-connections-and-host-load.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Gate Status**: PASS

---

## Executive Summary

Both faults from cycle 5 are fixed, and every measured criterion has a figure on head `780bc1209`.
One low fault is open and recorded: after a slow container check, a load that cannot be read is
waited for when it should be passed over. It errs on the side of not running.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| C5-CR-1 | ✅ FIXED | With the busy arm removed from `check_containers`, 5 runner tests go red |
| T384-SEC1B-1 | ✅ FIXED | With the handlers installed after the spawn, the three `SEC-1c` cases go red; 20 of 20 under load |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Code on feature branch with open PR (#1115)

### Review Methodology

Direct tools, with one read-only Explore subagent for the diff review (78 s by its completion
notice). Diff review: code review.

Re-review scope: files changed since gate 5 (head b587b043c7af) — default

CI on 780bc120950b: green

Two background runs were stopped by Claude Code for low laptop memory (another session's Android
emulator and tests). The server's watchdog stopped the container both times, and `--reclaim` cleared
the lock left behind. The runs were then carried on from the last finished step.

---

## New Findings This Cycle

- **[low]** `scripts/remote-test/run.sh:416` — the wait counter is shared with the container check,
  so after one container-check wait a load that fails for a reason other than the time bound is waited
  for and ends 75 → track a busy load reading apart from the counter.
- **[low]** `docs/contributing/testing-remote.md:68` — the last sentence of the host rule says an
  unanswered container check stops the run; it is waited for → correct the sentence.

---

## Implementation Verification

| Phase | Status | Notes |
| ----- | ------ | ----- |
| 1. Load check | PASS | One low fault, below |
| 2. Watchdog | PASS | Frozen-client measurement below |
| 3. Reclaim | PASS | |
| 4. Load-sensitive tests | PASS | |
| 5. Cleared-red observation | PASS | |
| 6. Docs | PASS | One stale sentence |

**Overall Phase Completion**: 6/6.

---

## Success Criteria Verification

All 20 criteria pass.

- **#1 busy host exits 75**: the stub test "a load at the threshold that stays is exit 75 before any
  lock take or sync" passes, and a server whose container check is slow now ends 75 as well.
- **#7, #3, #10, #11, #12**: see Measurements.

**Criteria drift** (base: reviewed blob): #8 reworded with its approver. #11 and #12 carry appended
evidence notes; neither relaxes its bound.

---

## Measurements

Head `780bc1209`, 2026-12-30. Test server `ci@192.168.1.249`, 8 cores.

- **#3 frozen client**: PASS. `run.sh --run ci:fast` started, `ssh` stopped with `kill -STOP` 60 s after the container was up; the container was gone 125 s later (limit `TEST_REMOTE_HEARTBEAT_S` + 60 = 180 s). The server's `watchdog.log` names the silence; no lock and no container were left; the runner exited 137.
- **#7 SEC-1, SEC-1b 20/20 under load**: PASS. 40 `yes` processes, 20 runs of `node --test --test-name-pattern="SEC-1" shared/resources/tests/ci-tree-equivalence.test.mjs` in the test container: 20 pass, 0 fail, at loads 16.09 to 20.34 (at least 2× the 8 cores). Each still fails when the engine leaves its child alive: see § 8 mutation proofs. A first set of 20 also passed, but its first three runs started below 16 and it is not counted.
- **#10 pre-sync overhead**: PASS. Time from start to the first `rsync`, five interleaved pairs, `develop` `c506ec1bf` / branch, seconds: 1.92/2.33, 2.03/2.41, 1.92/2.29, 1.89/2.26, 1.96/2.27; medians 1.92/2.29, added 0.37 s. Server 1-minute load beside the pairs 0.12 to 0.48.
- **#11 five consecutive runs**: PASS. Five full `npm run test:remote -- --timeout-min 60 --run ci:fast` runs all exit 0, each 10225 tests, 10222 pass, 0 fail, 3 skipped. Test durations 1094, 1076, 1175, 999 and 1108 s. Between the third and the fourth, one run was stopped on the laptop by the memory reaper partway through; it has no status and is not counted.
- **#12 SEC times**: PASS. Five interleaved runs against `develop` `c506ec1bf` on the laptop (load 1.9–2.3 on 16 threads): SEC-1 1.06–1.07 s on both; SEC-1b 0.18–0.22 s there and 0.18–0.25 s here.
- **#13 `npm run test:remote`**: PASS, the five runs above. CI on `780bc1209` is green.

---

## Code Review

**Correctness bugs (1):**

- [low/high] `scripts/remote-test/run.sh:416` — reproduced with a stub test: `STUB_LOAD_FAIL=1` with a container check that answers at once exits 0 ("running anyway"); with the first check late it exits 75 `host-busy`. Introduced by the cycle 5 fix. `origin: code-review, reproduced by QA`. Gate entry C6-CR-1.

**Cleanups (1):**

- `docs/contributing/testing-remote.md:68` — the stale sentence.

**§ 8 mutation proofs** (scratch worktree at this head):

mutation-proven: watcher's `docker kill` deleted in `remote-run.sh` → "remote-run.sh stops the container when its input ends" (7 red) → covered
mutation-proven: first token check removed in `lockctl.sh reclaim` → "lockctl reclaim leaves a lock whose owner is not the one judged" → covered
mutation-proven: second token check removed → "lockctl reclaim leaves the lock when it changes hands during the container removal" → covered
mutation-proven: host comparison dropped in `--reclaim` → "--reclaim refuses, removing nothing, what it cannot show to be dead" (3 red) → covered
mutation-proven: at the threshold treated as below → "a load at the threshold that stays is exit 75 before any lock take or sync" → covered
mutation-proven: open-entry check removed from `finalise` Step 6 → "one entry per file, and a file already named is not logged again" → covered
mutation-proven: group kill emptied in `ci-tree-equivalence.js` → "SEC-1: a checkCommand that times out leaves no child process running" → covered
mutation-proven: forwarded signal no longer stops the group → both "SEC-1b" signal tests and the three "SEC-1c" red → covered

The push-held half of § 8 has no mutation: nothing was reproduced, and criterion #8 was amended.

**Cycle 5 fixes:**

mutation-proven: a timed-out container check no longer counts as busy → 5 runner tests red → covered
mutation-proven: the cap on waits under the lock raised from three to four → "a wait spent holding the lock is at most three" → covered
mutation-proven: the load loop starts its own wait budget → "the container check and the load read share one wait budget" → covered
mutation-proven: signal handlers installed after the spawn → the three "SEC-1c" tests → covered

**Boundary:** `boundary: true`. The lock script's run-directory name check: 24 executed, verdict
`engages`, 0 escaped (`task.384.qa.6.security.run.json`).

**Documented commands (Step 4b, `skills/finalise/SKILL.md`):** changed blocks 1, executed 0 (the block
is deny-listed, `rm -rf`). The eval test runs it from its fence. File-wide: 0 runnable, 2 placeholder,
54 mutating. The engine reports `zero-blocks-executed` and `changed-blocks-not-executed`. Unchanged
since gate 5.

---

## NFR Assessment

### Performance — PASS

0.37 s added before the sync.

### Reliability — PASS

A slow server is waited for and a badly timed signal stops the check's group. The one open fault
ends a run that could have gone ahead, with nothing synced.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 24

### Maintainability — PASS

One stale sentence in the guide.

---

## Test Artifacts

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60 --run ci:fast     # five times; exit 0
CI=true node --test tests/test-remote-runner.test.js      # 116/0
CI=true node --test tests/load-sensitive-marker.test.js   # 5/0
CI=true node --test evals/shared/tests/finalise-cleared-red-observation.test.mjs   # 3/0
CI=true node --test --test-name-pattern="^SEC-1" shared/resources/tests/ci-tree-equivalence.test.mjs   # 6/0
npm run lint:shell; npm run lint:secrets                  # 0, 0
npm run bundle:check                                      # 130 skills, 0 problems
npm run validate -- skills/finalise/                      # passed
./node_modules/.bin/prettier --check scripts tests evals/shared/tests   # clean
```

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. C6-CR-1: keep the load loop's "run anyway" arm apart from the container check's waits.
2. Correct the stale sentence in `testing-remote.md`.
3. Raise the 30-minute default or note it on a shared server (obs #285).

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: No high or medium fault is open; all four NFR axes pass.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.384.qa.6.test-remote-dropped-connections-and-host-load.md`
**Gate File**: co-located at `task.384.gate.6.test-remote-dropped-connections-and-host-load.yml`
**Next Steps**: PR review (5c), then finalise.
