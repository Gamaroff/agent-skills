# QA Report: Task 384 - test:remote survives dropped connections and waits for a busy host

**Task**: [Link to task document](./task.384.test-remote-dropped-connections-and-host-load.md)
**Gate File**: [task.384.gate.5](./task.384.gate.5.test-remote-dropped-connections-and-host-load.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Gate Status**: CONCERNS

---

## Executive Summary

Every criterion that needed a measurement now has one on this head, and every § 8 mutation turns a
test red. Two medium faults are open. The cycle 4 fix introduced one: a server whose docker daemon is
slow to answer ends the run with exit 1 before the load wait (criterion #1). The loaded runs found
the other, already on `develop`: a signal right after the check starts leaves it running (criterion
#7). This is the fifth and last gate of the loop.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| C4-CR-1 | ✅ FIXED | With the connect limit back at 10, "ssh's connect limit is past the read bound" goes red |
| T384-MEAS-1 | ✅ FIXED | #3, #7, #11 and #12 are recorded below; #7 fails |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Code on feature branch with open PR (#1115)

### Review Methodology

Direct tools, with one read-only Explore subagent for the diff review (116 s by its completion
notice). Diff review: code review.

Re-review scope: files changed since gate 4 (head 12876ecd3b96; 12 files) — default

CI on b587b043c7af: green

---

## New Findings This Cycle

- **[medium]** `scripts/remote-test/run.sh:351` — the first container check runs before the load wait
  and is bounded at 20 s, so a slower docker daemon ends the run with exit 1 → treat a timed-out check
  as a busy server.
- **[medium]** `shared/resources/ci-tree-equivalence.js:1342` — the signal handlers are installed
  after the check is spawned, so a signal in between leaves the check running → install them first.
- **[low]** `scripts/remote-test/run.sh:282` — `--reclaim` identifies the machine by short hostname
  alone (already listed as C2-CR-3).
- **[low]** `tests/test-remote-runner.test.js:2025` — a 2 s bound also applies to the earlier
  container check, so a loaded machine could fail the test.
- **[low]** `scripts/remote-test/run.sh:337` — the comment says every server read is bounded; three
  are not.

---

## Implementation Verification

| Phase | Status | Notes |
| ----- | ------ | ----- |
| 1. Load check | CONCERNS | C5-CR-1 |
| 2. Watchdog | PASS | Frozen-client measurement below |
| 3. Reclaim | PASS | |
| 4. Load-sensitive tests | CONCERNS | T384-SEC1B-1 |
| 5. Cleared-red observation | PASS | |
| 6. Docs | PASS | |

**Overall Phase Completion**: 6/6 delivered, 2 with concerns.

---

## Success Criteria Verification

All criteria pass except #1 and #7.

- **#7 SEC-1, SEC-1b under load**: 18 of 20; see Measurements.
- **#1 busy host exits 75**: fails when the docker daemon is also slow. Stand-in `ssh`, load 20.00
  on 8 cores, `TEST_REMOTE_LOAD_WAIT_MIN=0`: with `docker ps` answering at once, exit 75
  `host-busy`; with it answering after 25 s, exit 1 "could not check" after 21 s. No lock take and no
  rsync in either.

**Criteria drift** (base: reviewed blob): #8 reworded with its approver. #11 and #12 carry appended
evidence notes; neither relaxes its bound.

---

## Measurements

Head `b587b043c`, 2026-12-30.

- **#3 frozen client**: PASS. `ssh` stopped with `kill -STOP` 60 s after the container was up; the container was gone 119 s later (limit `TEST_REMOTE_HEARTBEAT_S` + 60 = 180 s). The server's `watchdog.log` names the silence; no lock and no container were left; the runner exited 137.
- **#7 SEC-1, SEC-1b 20/20 under load**: FAIL. 20 `yes` on 8 cores, 20 runs of `--test-name-pattern="SEC-1"`: 18 pass, 2 fail, at loads 15.80 to 26.80. Both failures are SEC-1b, "the check's child must die with the engine": `SIGINT` at load 18.44, `SIGTERM` at 20.31 ([bug 12](./task.384.bug.12.signal-before-handlers-orphans-the-check.md)).
- **#8 push-held under load** (a further attempt, not a measurement the criterion needs): 14 of 15 runs passed at loads up to 35.04; the fifteen runs used the 28-minute cap before the last five. Run 3, at load 32.56, was cut off by the 300 s per-run cap with no assertion failure, so it shows neither a pass nor a failure.
- **#10 pre-sync overhead**: PASS. Five interleaved pairs, `develop` `c506ec1bf` / branch, seconds: 1.91/2.31, 1.86/2.19, 1.99/2.24, 2.04/2.38, 2.06/2.42; medians 1.99/2.31, added 0.32 s. Server 1-minute load beside the pairs 2.56 to 3.10 on 8 cores.
- **#11 five consecutive runs**: PASS. Five full `ci:fast` runs on this code all exit 0, each 10218 tests, 10215 pass, 0 fail, 3 skipped. Test durations 1209, 1539, 1253, 1503 and 2559 s. All ran with `--timeout-min 60`; the fifth, at 43 minutes, would have hit the 30-minute default (obs #285).
- **#12 SEC times**: PASS. Five interleaved runs against `develop` `c506ec1bf`: SEC-1 1.06–1.08 s there and 1.06–1.07 s here; SEC-1b 0.18–0.21 s there and 0.18–0.25 s here. The laptop was not idle (load 3.9–4.9 on 16 threads), so this compares the two trees under one load.
- **#13 `npm run test:remote`**: PASS, the five runs above. CI on `b587b043c` is green.

---

## Code Review

**Correctness bugs (4):**

- [medium/high] `shared/resources/ci-tree-equivalence.js:1342` — reproduced: a 1 s block after the spawn and before the handlers fails both SEC-1b cases; after the handlers, both pass. `origin: loaded runs, reproduced by QA`; the engine code is unchanged from `develop`. Gate entry T384-SEC1B-1.
- [medium/medium] `scripts/remote-test/run.sh:351` — reproduced with a stand-in `ssh` whose `docker ps -a` sleeps 25 s: `12876ecd3` exit 0 after 50 s with 3 rsync calls; `b587b043c` exit 1 after 21 s with none. `origin: code-review, reproduced by QA`. Gate entry C5-CR-1.
- [low/medium] `scripts/remote-test/run.sh:282` — advisory, not reproduced.
- [low/medium] `tests/test-remote-runner.test.js:2025` — advisory, not reproduced.

**Cleanups (1):**

- `scripts/remote-test/run.sh:337` — the "every read is bounded" comment is false.

**§ 8 mutation proofs** (scratch worktree at this head):

mutation-proven: watcher's `docker kill` deleted in `remote-run.sh` → "remote-run.sh stops the container when its input ends" (7 red) → covered
mutation-proven: first token check removed in `lockctl.sh reclaim` → "lockctl reclaim leaves a lock whose owner is not the one judged" → covered
mutation-proven: second token check removed → "lockctl reclaim leaves the lock when it changes hands during the container removal" → covered
mutation-proven: host comparison dropped in `--reclaim` → "--reclaim refuses, removing nothing, what it cannot show to be dead" (3 red) → covered
mutation-proven: at the threshold treated as below → "a load at the threshold that stays is exit 75 before any lock take or sync" → covered
mutation-proven: open-entry check removed from `finalise` Step 6 → "one entry per file, and a file already named is not logged again" → covered
mutation-proven: group kill emptied in `ci-tree-equivalence.js` → "SEC-1: a checkCommand that times out leaves no child process running" → covered
mutation-proven: forwarded signal no longer stops the group → both "SEC-1b" signal tests red → covered

The push-held half of § 8 has no mutation: nothing was reproduced, and criterion #8 was amended.

**Cycle 4 fixes:**

mutation-proven: a timed-out first read no longer counts as busy → "a host that does not answer the first load read inside the bound is waited for" → covered
mutation-proven: connect limit back at 10 → "ssh's connect limit is past the read bound" → covered
mutation-proven: container check unbounded → "a container check that gets no answer" and the connect-limit test → covered
mutation-proven: `timeout` removed from `load_ssh` → 4 tests red → covered

**Boundary:** `boundary: true`. The lock script's run-directory name check: 24 executed, verdict
`engages`, 0 escaped (`task.384.qa.5.security.run.json`).

**Documented commands (Step 4b, `skills/finalise/SKILL.md`):** changed blocks 1, executed 0 (the block
is deny-listed, `rm -rf`). The eval test runs it from its fence. File-wide: 0 runnable, 3 placeholder,
53 mutating. The engine reports `zero-blocks-executed` and `changed-blocks-not-executed`.

---

## NFR Assessment

### Performance — PASS

0.32 s added before the sync.

### Reliability — CONCERNS

A server with a slow docker daemon is not waited for, and a badly timed signal leaves the check
running.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 24

### Maintainability — PASS

One false comment and one timing-dependent test, both advisory.

---

## Test Artifacts

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60 --run ci:fast     # five times; exit 0
CI=true node --test tests/test-remote-runner.test.js      # 112/0
CI=true node --test tests/load-sensitive-marker.test.js   # 5/0
CI=true node --test evals/shared/tests/finalise-cleared-red-observation.test.mjs   # 3/0
CI=true node --test --test-name-pattern="SEC-1" shared/resources/tests/ci-tree-equivalence.test.mjs   # 3/0
npm run lint:shell; npm run lint:secrets                  # 0, 0
npm run bundle:check                                      # 130 skills, 0 problems
npm run validate -- skills/finalise/                      # passed
./node_modules/.bin/prettier --check scripts tests evals/shared/tests   # clean
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix C5-CR-1 ([bug 11](./task.384.bug.11.slow-docker-ends-the-run-before-the-wait.md)).
2. Fix T384-SEC1B-1 ([bug 12](./task.384.bug.12.signal-before-handlers-orphans-the-check.md)), then
   take #7 again.

### Short-term Actions (Non-Blocking)

1. Use a 5 s bound in the runner test, and correct the comment on `load_ssh`.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Two reproduced medium faults on the last gate.
**Quality Score**: 90/100
**Deployment Recommendation**: CONDITIONAL
**Conditions**: C5-CR-1 and T384-SEC1B-1 are fixed, or their residual is accepted.
