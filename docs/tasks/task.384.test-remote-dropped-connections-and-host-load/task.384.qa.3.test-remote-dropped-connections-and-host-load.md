# QA Report: Task 384 - test:remote survives dropped connections and waits for a busy host

**Task**: [Link to task document](./task.384.test-remote-dropped-connections-and-host-load.md)
**Gate File**: [task.384.gate.3](./task.384.gate.3.test-remote-dropped-connections-and-host-load.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Testing Completed**: 2026-12-30
**Gate Status**: CONCERNS

---

## Executive Summary

The three runner faults and the eval test from cycle 2 are fixed, each held by a test that goes red
without its fix. Three new faults are reproduced, one medium and two low. The server measurements are
still not taken on this code.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status        | Evidence                                                                 |
| ---------------- | ------------- | ------------------------------------------------------------------------ |
| C2-CR-1          | ✅ FIXED      | Mutation m1 reds two tests                                               |
| C2-CR-2          | ✅ FIXED      | Mutation m2 reds the late-container test                                 |
| C2-CR-4          | ✅ FIXED      | Mutations m3 and m4 each red one test                                    |
| C2-CR-6          | ✅ FIXED      | Mutation m5 reds the workspace test under `TMPDIR=$HOME/.cache`          |
| T384-CI-2        | ⚠️ NOT SHOWN  | The fix commit is not pushed, so CI has no run on this head              |
| T384-AC-8        | ✅ FIXED      | Criterion #8 amended, approved by the owner; the guard files are unchanged |
| T384-MEAS-1      | ❌ NOT FIXED  | No server measurement on this code                                       |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Targeted tests passing
- [x] Code on feature branch with open PR (#1115)

### Testing Approach

- [x] Automated Testing (runner suite, eval, marker test)
- [x] Security Review (boundary probe)
- [x] Code Review

### Review Methodology

Direct tools and one read-only reviewer (measured: 181 s).

Re-review scope: files changed since gate 2 (head bf5c7dbbaacb; 19 files) — default. The patch given
to the reviewer held the five code and guide files; the task directory's own documents were read by
QA.

Diff review: code review. `SAFETY_REPROBE` false (no security failure, no HIGH, no FAIL gate).

CI on 8292295337d9: head mismatch (PR head bf5c7dbbaacb).

No full suite was run in this cycle. The last server run is on this code: 10210 pass, 1 fail, 3
skipped. The failure is the 20 s file budget of `tests/test-clean-checkout.test.js` (31.5 s), a file
this branch does not change; it passes alone (13/13, 3.7 s).

---

## New Findings This Cycle

- **[medium]** `tests/test-remote-runner.test.js:114` — the tests inherit the caller's `TEST_REMOTE_*`
  settings ([bug.9](./task.384.bug.9.runner-tests-inherit-test-remote-settings.md)) → drop them in
  `baseEnv()`
- **[low]** `scripts/remote-test/run.sh:363` — the load poll's `docker ps` has no time limit, so a hung
  daemon holds the wait past `TEST_REMOTE_LOAD_WAIT_MIN` → bound the call
- **[low]** `tests/test-remote-runner.test.js:2018` — the read-timeout guard can never be true → keep
  the failing read's own status

---

## Success Criteria Verification

| #     | Criterion                              | Status     | Notes                                                        |
| ----- | -------------------------------------- | ---------- | ------------------------------------------------------------ |
| 1, 2  | Load gate and load lines               | PASS       | stub tests                                                   |
| 3     | Frozen client, container gone          | UNVERIFIED | re-measure: the runner changed since the last figure          |
| 4–6   | Watchdog, `--reclaim`, refusals        | PASS       | stub tests                                                   |
| 7     | SEC-1, SEC-1b 20/20 and mutation       | PASS       | QA report 1                                                  |
| 8     | push-held not reproducible, guard kept | PASS       | diff of the two files is empty; attempts in QA reports 1, 2  |
| 9     | Cleared-red observation                | PASS       | eval test                                                    |
| 10    | Pre-sync overhead at most 5 s          | UNVERIFIED | re-measure: one ssh call was added                           |
| 11    | Five consecutive `ci:fast` runs        | UNVERIFIED | re-measure                                                   |
| 12    | SEC times on an idle laptop            | UNVERIFIED | re-measure: the figure is from another commit                 |
| 13    | `npm run test:remote` passes           | UNVERIFIED | last run had one load-budget failure                         |
| 14–16 | lint, bundle, validate, marker test    | PASS       | run in this cycle                                            |
| 17    | Each § 8 mutation red                  | UNVERIFIED | to re-run on the final code                                  |
| 18–20 | Guide, CHANGELOG, traps list           | PASS       | CHANGELOG cites task 384                                     |

**Criteria drift** (base: reviewed blob): #8 reworded with its approver. #11 and #12 carry appended
evidence notes; neither relaxes its bound.

---

## Code Review

**Correctness bugs (3):** all reproduced by QA, each with a control.

- [medium/high] `tests/test-remote-runner.test.js:114` — the table in bug.9; control 107/0.
- [low/medium] `scripts/remote-test/run.sh:363` — a fake ssh that answers the load and then sleeps 20 s,
  with a 0-minute wait: exit 75 after 20 s. Control, no sleep: exit 75 after 0 s.
  `origin: code-review, reproduced by QA`.
- [low/high] `tests/test-remote-runner.test.js:2018` — `while read -t 1 …; done; echo $?` after a
  timeout prints 0; the same `read` alone prints 142.

**Mutation proofs** (scratch worktree at this head):

mutation-proven: one stop at the end of the run → "records a container left behind that it cannot stop", "stops a container its docker run left behind" → covered
mutation-proven: second container check disabled → "a container that appears while the run waits …" → covered
mutation-proven: end load read moved before the kill → "the container is stopped before the end load is read …" → covered
mutation-proven: end load read unbounded → "a host that is slow to answer the end load read …" → covered
mutation-proven: refused workspace from `TMPDIR` → "a workspace that cannot be used is said …" → covered

**Boundary:** `boundary: true`. The lock script's run-directory name check was probed again: 24
executed, verdict `engages`, 0 escaped (`task.384.qa.3.security.run.json`).

**Documented commands (Step 4b, `skills/finalise/SKILL.md`):** changed blocks 1, executed 0 (the block
is deny-listed, `rm -rf`). The eval test runs it from its fence. File-wide: 0 runnable, 3 placeholder,
53 mutating. The engine reports `zero-blocks-executed` and `changed-blocks-not-executed`.

---

## NFR Assessment

### Performance — PASS

The end-of-run read no longer delays the container stop.

### Reliability — CONCERNS

The load poll can wait past its limit on a hung daemon.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 24

### Maintainability — CONCERNS

Two faults in the runner tests.

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true node --test tests/test-remote-runner.test.js      # 107/0
CI=true node --test tests/load-sensitive-marker.test.js   # 5/0
TMPDIR="$HOME/.cache" CI=true node --test evals/shared/tests/finalise-cleared-red-observation.test.mjs   # 3/0
npm run lint:shell; npm run lint:secrets                  # 0, 0
npm run bundle:check                                      # 130 skills, 0 problems
npm run validate -- skills/finalise/                      # passed
./node_modules/.bin/prettier --check scripts tests evals/shared/tests   # clean
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix the three findings.
2. Then re-measure #3, #10, #11, #12, #13 and re-run the § 8 mutations on that code.

### Short-term Actions (Non-Blocking)

The five follow-ups from cycle 2 stand (C2-CR-3, 5, 7, 8, 9).

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: no HIGH; one new medium fault, and the measured criteria are open.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: the open findings are fixed and the measurements recorded

---

**Next Steps**: qa-fix cycle 3, then QA cycle 4 with the measurements.
