# QA Report: Task 384 - test:remote survives dropped connections and host load (cycle 2)

**Task**: [Link to task document](./task.384.test-remote-dropped-connections-and-host-load.md)
**Gate File**: [task.384.gate.2](./task.384.gate.2.test-remote-dropped-connections-and-host-load.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Testing Completed**: 2026-12-30
**Gate Status**: CONCERNS

---

## Executive Summary

All five cycle 1 findings are fixed. A second, refuting review found three medium faults in the new
runner code and one low fault in a new test, all reproduced. CI's `test` job is red on this head
because GitHub lost contact with the runner. Criterion #8 is still not met, and the timed
measurements are from an older commit.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Finding                          | Status | Evidence                                                                                      |
| -------------------------------- | ------ | --------------------------------------------------------------------------------------------- |
| CR-1 watchdog stops the next run | FIXED  | Mutation: the `dc1af10a1` `remote-run.sh` turns "leaves the next run's container" red         |
| T384-CI-1 secret scan red        | FIXED  | `secret-scan` passes on `bf5c7dbba`; `npm run lint:secrets` exit 0                            |
| T384-DRIFT-8, -11, -12           | FIXED  | `criteria-drift.js`: all three are `appended` evidence notes; no bound widened                |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] Targeted tests passing
- [x] Code on feature branch with open PR (#1115)

### Testing Approach

- [x] Automated Testing (targeted suites, mutation proof, platform variance)
- [x] Security Review (boundary probe)
- [x] Code Review (refute pass)

### Review Methodology

Direct tools, plus one read-only reviewer asked to refute the change. Diff review: code review.

CI on bf5c7dbbaacb: 1 failed (0 pre-existing). The `test` job failed with "The hosted runner lost
communication with the server". Its log ends about three minutes into the suite with no failing test.
The same job passed on `dc1af10a1` in 16 minutes. The cause is not known.

`boundary: true`. The lock script's run-directory name check was probed again: 24 executed, verdict
`engages`, 0 escaped (`task.384.qa.2.security.run.json`).

---

## New Findings This Cycle

| ID      | Severity | Finding                                                                                     | Bug report                                                       |
| ------- | -------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| C2-CR-1 | MEDIUM   | When `docker run` ends and leaves its container, one failed kill loses it, with no record    | [bug.4](./task.384.bug.4.left-container-not-retried.md)          |
| C2-CR-2 | MEDIUM   | The load wait sits between the container check and the sync, so `rsync --delete` can hit a live run | [bug.5](./task.384.bug.5.container-check-goes-stale.md)          |
| C2-CR-4 | MEDIUM   | On a red run the laptop's kill and lock release wait behind an unbounded load read           | [bug.6](./task.384.bug.6.load-read-delays-kill.md)               |
| C2-CR-6 | LOW      | The new finalise test fails when the temp directory is under `$HOME` (macOS default)         | none (low)                                                       |
| CI-2    | MEDIUM   | CI `test` job red on the head                                                                | [bug.7](./task.384.bug.7.ci-test-job-lost-runner.md)             |
| AC-8    | MEDIUM   | Criterion #8 is not met: the push-held failure was not reproduced                            | [bug.8](./task.384.bug.8.evidence-outstanding.md)                |
| MEAS-1  | MEDIUM   | Criteria #3, #10, #11, #12, #13 and #17 have no evidence for this head                       | [bug.8](./task.384.bug.8.evidence-outstanding.md)                |

---

## Success Criteria Verification

| #     | Criterion (short)                   | Status     | Evidence                                             |
| ----- | ----------------------------------- | ---------- | ---------------------------------------------------- |
| 1-2   | Load gate, red-run load lines       | PASS       | runner tests                                         |
| 3     | Frozen client: container gone       | UNVERIFIED | re-measure                                           |
| 4-6   | Watchdog stdin, reclaim, refusals   | PASS       | runner tests                                         |
| 7     | SEC-1, SEC-1b 20/20 and mutation    | PASS       | cycle 1 report; the SEC engine is unchanged          |
| 8     | push-held reproduced then fixed     | UNVERIFIED | not reproduced                                       |
| 9     | One observation per cleared red     | PASS       | eval test (see C2-CR-6)                              |
| 10-12 | Overhead, five runs, SEC times      | UNVERIFIED | re-measure                                           |
| 13    | `ci:fast` passes                    | UNVERIFIED | CI `test` job lost its runner                        |
| 14-16 | lint:shell, bundle, validate, marker | PASS      | Test Commands                                        |
| 17    | Each § 8 mutation red               | UNVERIFIED | not re-run by QA                                     |
| 18-20 | Guide, CHANGELOG, traps list        | PASS       | read                                                 |

`changelog: cites (task 384)`.

### Measurements

- Criteria #3, #10, #11, #12: the cycle 1 figures are from `dc1af10a1`. `finalise-delta.js docs-only --base dc1af10a1 --head HEAD` answers `code-changed`, so they do not count for `bf5c7dbba`. Re-measure once the code is final.
- push-held, one more attempt on `bf5c7dbba`: one core, 100 busy loops, load 101.7 on the server. The test passed in 383 s (about 26 s on an idle host). Not reproduced.

---

## Code Review

**Correctness bugs (8), cleanups (1).** All anchors resolve at `bf5c7dbba`. Commands: fake `docker`,
`ssh` and `rsync` on `PATH`, each case with a control.

- [medium/high] `scripts/remote-test/remote-run.sh:99` — C2-CR-1. Reproduced: first kill fails → `kills=1 container_left=yes watchdog_log=absent`. Control: `container_left=no watchdog_log=present`. On `develop` nothing stops the container at all, but stopping it is this task's scope. In `top_issues[]`.
- [medium/high] `scripts/remote-test/run.sh:370` — C2-CR-2. Reproduced: a container appears during the wait → exit 0, 3 `rsync` calls. Call order: `docker ps -a`, load, load, lock take, rsync, rsync, run. New with the load wait. In `top_issues[]`.
- [medium/medium] `scripts/remote-test/run.sh:535` — C2-CR-4. Reproduced: the end load read hangs 25 s → 25 s from run to kill. Control: 0 s. New with the load read. In `top_issues[]`.
- [low/high] `evals/shared/tests/finalise-cleared-red-observation.test.mjs:118` — C2-CR-6. Reproduced: `TMPDIR="$HOME/.cache" node --test …` → 1 of 3 fails. Control: default `TMPDIR` passes. New file. In `top_issues[]`.
- [medium/medium] `scripts/remote-test/run.sh:281` — C2-CR-3, owner identity is host name plus pid. Not reproduced (needs two machines with one name). Advisory, as in cycle 1; the plan chose this identity.
- [low/medium] `scripts/remote-test/remote-run.sh:59` — C2-CR-5, the kill is by branch name. The laptop-side kill is the same on `develop` (pre-existing); the server-side window was not reproduced. Advisory.
- [low/low] `scripts/remote-test/run.sh:291` — C2-CR-7, a forward clock step could make a live owner look dead. Not reproduced. Advisory.
- [low/medium] `scripts/remote-test/remote-run.sh:106` — C2-CR-8, the watcher's docker calls have no timeout. Not reproduced. Advisory.
- [cleanup] `scripts/remote-test/run.sh:400` — C2-CR-9, `this_host` is not used for the token. Advisory.

**Documented commands (Step 4b, `skills/finalise/SKILL.md`):** changed blocks 1, executed 0 (the block
is deny-listed, `rm -rf`). The eval test runs it from its fence. 56 blocks file-wide, none runnable.

**Mutation proof by QA:**

mutation-proven: put the `dc1af10a1` `remote-run.sh` back (scratch copy) → "remote-run.sh leaves the next run's container, which has the same name" and "remote-run.sh starts the named container with the limit inside it" failed → covered

The scratch copy has no git repository, so one `run.sh` test failed there before and after the mutation.

---

## NFR Assessment

### Performance — CONCERNS
C2-CR-4 delays the kill on a red run.

### Reliability — CONCERNS
C2-CR-1 and C2-CR-2.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 24

### Maintainability — PASS
C2-CR-9 only.

---

## Test Artifacts

### Test Commands Executed
```bash
CI=true node --test tests/test-remote-runner.test.js shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/finalise-gaps-path.test.mjs shared/resources/tests/push-policy.test.mjs evals/shared/tests/finalise-cleared-red-observation.test.mjs tests/load-sensitive-marker.test.js   # 350 pass, 0 fail
TMPDIR="$HOME/.cache/…" CI=true node --test <the same, without the eval test>   # 347 pass, 0 fail
npm run lint:shell                      # exit 0
npm run lint:secrets                    # exit 0
npm run bundle:check                    # exit 0, 130 skills, 0 problems
npm run validate -- skills/finalise/    # exit 0
```

The full suite was not re-run by QA.

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix C2-CR-1, C2-CR-2, C2-CR-4 and C2-CR-6, and get a green CI `test` job.
2. Owner: defer, amend or waive criterion #8.
3. When the code is final, re-measure #3, #10, #11, #12 and run the § 8 mutations.

### Short-term Actions (Non-Blocking)
1. C2-CR-3, C2-CR-5, C2-CR-7, C2-CR-8, C2-CR-9.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: no high finding; six medium ones and one low one.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL

---

**Next Steps**: `/qa-fix`, then a third QA cycle.
