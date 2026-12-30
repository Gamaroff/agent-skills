# QA Report: Task 384 - test:remote survives dropped connections and waits for a busy host

**Task**: [Link to task document](./task.384.test-remote-dropped-connections-and-host-load.md)
**Gate File**: [task.384.gate.4](./task.384.gate.4.test-remote-dropped-connections-and-host-load.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Testing Completed**: 2026-12-30
**Gate Status**: CONCERNS

---

## Executive Summary

The three cycle 3 faults are fixed, every § 8 mutation turns a test red, and CI is green on this
head. One medium fault is new: a server too slow to finish the SSH handshake is not waited for. The
long server measurements wait for that fix.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status       | Evidence                                                                  |
| ---------------- | ------------ | ------------------------------------------------------------------------- |
| C3-CR-1          | ✅ FIXED     | 110/0 with the caller's settings set; the old filter reds 8 tests         |
| C3-CR-2          | ✅ FIXED     | Without the bound, 3 tests go red                                         |
| C3-CR-3          | ✅ FIXED     | Held by the read-bound tests; the silent-heartbeat guard was shown in qa-fix |
| T384-CI-2        | ✅ FIXED     | CI on 12876ecd3b96: `test` green                                          |
| T384-MEAS-1      | ⚠️ PARTIAL   | #10 and the § 8 mutations taken; #3, #7, #11, #12 not                     |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Targeted tests passing
- [x] Code on feature branch with open PR (#1115)

### Testing Approach

- [x] Automated Testing (runner suite, evals, marker test, SEC tests)
- [x] Performance Testing (pre-sync overhead, SEC times)
- [x] Security Review (boundary probe)
- [x] Code Review

### Review Methodology

Direct tools and one read-only reviewer (measured: 75 s).

Re-review scope: files changed since gate 3 (head 829229533795; 3 code and guide files) — default.

Diff review: code review. `SAFETY_REPROBE` false (no security failure, no HIGH, no FAIL gate).

CI on 12876ecd3b96: green.

---

## New Findings This Cycle

- **[medium]** `scripts/remote-test/run.sh:389` — a server too slow to finish the SSH handshake is
  run on, not waited for ([bug.10](./task.384.bug.10.slow-handshake-runs-anyway.md)) → let the read
  bound decide
- **[low]** `tests/test-remote-runner.test.js:1958` — a 2 s read bound with no `NO_WAIT` can retry
  for minutes on a loaded machine → widen it and mark it load-sensitive (not reproduced)
- **[low]** `scripts/remote-test/run.sh:503` — the second container check has no time limit → bound it
  (not reproduced)

---

## Success Criteria Verification

| #     | Criterion                              | Status     | Notes                                                    |
| ----- | -------------------------------------- | ---------- | -------------------------------------------------------- |
| 1, 2  | Load gate and load lines               | PASS       | stub tests                                               |
| 3     | Frozen client, container gone          | UNVERIFIED | not measured on this head                                |
| 4–6   | Watchdog, `--reclaim`, refusals        | PASS       | stub tests                                               |
| 7     | SEC-1, SEC-1b 20/20 and mutation       | UNVERIFIED | the 20/20 figure is from `dc1af10a1`; mutations red here |
| 8     | push-held not reproducible, guard kept | PASS       | the two files are unchanged                              |
| 9     | Cleared-red observation                | PASS       | eval test                                                |
| 10    | Pre-sync overhead at most 5 s          | PASS       | 0.30 s, see Measurements                                 |
| 11    | Five consecutive `ci:fast` runs        | UNVERIFIED | not measured on this head                                |
| 12    | SEC times on an idle laptop            | UNVERIFIED | the laptop was not idle                                  |
| 13    | `npm run test:remote` passes           | PASS       | see Measurements                                         |
| 14–16 | lint, bundle, validate, marker test    | PASS       | run in this cycle                                        |
| 17    | Each § 8 mutation red                  | PASS       | see Code Review                                          |
| 18–20 | Guide, CHANGELOG, traps list           | PASS       | CHANGELOG cites task 384                                 |

Gate 3 graded #7 as passed. That was wrong: its figure is from `dc1af10a1`, and
`finalise-delta.js docs-only` answers `code-changed` for it.

**Criteria drift** (base: reviewed blob): #8 reworded with its approver. #11 and #12 carry appended
evidence notes; neither relaxes its bound.

---

## Measurements

Head `12876ecd3`, 2026-12-30.

- **#3 frozen client**: not measured; the runner changes in the next fix.
- **#7 SEC-1, SEC-1b 20/20 under load**: not measured on this head.
- **#10 pre-sync overhead**: five interleaved pairs, `develop` `c506ec1bf` / branch, seconds:
  2.13/2.37, 2.07/2.49, 2.09/2.39, 2.00/2.25, 1.97/2.29; medians 2.07/2.37, added 0.30 s. Server
  1-minute load beside the pairs 0.60, 0.63, 0.74, 0.84, 0.93. Command: `overhead.sh`, which times
  `bash scripts/remote-test/run.sh --run ci:fast` up to its first `rsync`, with a stand-in `rsync`
  that fails.
- **#11 five consecutive runs**: not measured on this head.
- **#12 SEC times**: five interleaved runs, `node --test --test-name-pattern="SEC-1"`: SEC-1
  1.06–1.07 s on both trees; SEC-1b 0.18–0.28 s. Laptop load 3.6–4.0 on 16 threads, so not the idle
  figure the criterion asks for.
- **#13 `npm run test:remote`**: exit 0 on the code of this head (qa-fix cycle 3): 10216 tests, 10213
  pass, 0 fail, 3 skipped. CI `test` on `12876ecd3` is green.

---

## Code Review

**Correctness bugs (3):**

- [medium/high] `scripts/remote-test/run.sh:389` — reproduced with real `ssh` against a silent
  loopback listener: `ConnectTimeout=10` → status 255 after 10 s; control `ConnectTimeout=30` →
  status 124 after 20 s. `origin: code-review, reproduced by QA`. Gate entry C4-CR-1.
- [low/medium] `tests/test-remote-runner.test.js:1958` — advisory, not reproduced.
- [low/medium] `scripts/remote-test/run.sh:503` — advisory, not reproduced.

**§ 8 mutation proofs** (scratch worktrees at this head):

mutation-proven: watcher's `docker kill` deleted in `remote-run.sh` → "remote-run.sh stops the container when its input ends" (7 red) → covered
mutation-proven: first token check removed in `lockctl.sh reclaim` → "lockctl reclaim leaves a lock whose owner is not the one judged" → covered
mutation-proven: second token check removed → "lockctl reclaim leaves the lock when it changes hands during the container removal" → covered
mutation-proven: host comparison dropped in `--reclaim` → "--reclaim refuses, removing nothing, what it cannot show to be dead" (3 red) → covered
mutation-proven: at the threshold treated as below → "a load at the threshold that stays is exit 75 before any lock take or sync" → covered
mutation-proven: open-entry check removed from `finalise` Step 6 → "one entry per file, and a file already named is not logged again" → covered
mutation-proven: group kill emptied in `ci-tree-equivalence.js` → "SEC-1: a checkCommand that times out leaves no child process running" → covered
mutation-proven: forwarded signal no longer stops the group → both "SEC-1b: an external SIG{TERM,INT} to the engine kills the check's whole process group" → covered

The push-held half of § 8 has no mutation: nothing was reproduced, and criterion #8 was amended.

**Cycle 3 fixes:**

mutation-proven: load read unbounded → "a container list that hangs does not hold the wait, and the load line read is kept" (3 red) → covered
mutation-proven: a timed-out first read no longer counts as busy → "a host that does not answer the first load read inside the bound is waited for" → covered
mutation-proven: old two-name environment filter → "no TEST_REMOTE_ setting of the caller's reaches a runner spawn" (8 red) → covered

**Boundary:** `boundary: true`. The lock script's run-directory name check: 24 executed, verdict
`engages`, 0 escaped (`task.384.qa.4.security.run.json`).

**Documented commands (Step 4b, `skills/finalise/SKILL.md`):** changed blocks 1, executed 0 (the block
is deny-listed, `rm -rf`). The eval test runs it from its fence. File-wide: 0 runnable, 3 placeholder,
53 mutating. The engine reports `zero-blocks-executed` and `changed-blocks-not-executed`.

---

## NFR Assessment

### Performance — PASS

0.30 s added before the sync.

### Reliability — CONCERNS

A server that cannot finish the handshake is run on.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 24

### Maintainability — PASS

One advisory low in the runner tests.

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true node --test tests/test-remote-runner.test.js      # 110/0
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

1. Fix C4-CR-1; take the two lows with it.
2. Then measure #3, #7, #11, #12 and re-take #10, #13 and the § 8 mutations on that code. The next
   gate is the last one.

### Short-term Actions (Non-Blocking)

The five follow-ups from cycle 2 stand (C2-CR-3, 5, 7, 8, 9).

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: no HIGH; one new medium fault, and four measured criteria are open.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: the open fault is fixed and the measurements recorded

---

**Next Steps**: qa-fix cycle 4, then QA cycle 5 with the measurements.
