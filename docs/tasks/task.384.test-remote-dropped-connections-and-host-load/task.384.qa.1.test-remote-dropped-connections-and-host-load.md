# QA Report: Task 384 - test:remote survives dropped connections and host load

**Task**: [Link to task document](./task.384.test-remote-dropped-connections-and-host-load.md)
**Gate File**: [task.384.gate.1](./task.384.gate.1.test-remote-dropped-connections-and-host-load.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Testing Completed**: 2026-12-30
**Gate Status**: FAIL

---

## Executive Summary

The load gate, the reclaim command and the cleared-red record behave as described. The server
watchdog stops containers by the branch's name, so an old run can stop the next one (reproduced).
The PR is also red on the secret scan.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Targeted tests passing
- [x] Breaking changes documented (none; a run can now wait or exit 75)
- [x] Code on feature branch with open PR (#1115)

### Testing Approach

- [x] Manual Testing (server checks on .249)
- [x] Automated Testing (targeted suites)
- [x] Performance Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools, plus one read-only reviewer over the diff (task documents and generated copies left
out). Traceability mapper skipped: § 9 is a checklist, not a table. Diff review: code review.

CI on dc1af10a1901: 1 failed (0 pre-existing). `secret-scan` is red (green on `develop`); `test` was
pending at the read.

`boundary: true`. The lock script's run-directory name check, shared by `take`, `release`, `unlock`,
`describe`, `reclaim` and `prune`, was probed: 24 executed, verdict `engages`, 0 escaped
(`task.384.qa.1.security.run.json`). Two limits: `reclaimable` in `run.sh`, and the token check of
`reclaim`, need a fake `ssh` or `docker` on `PATH`, which no probe entry form provides. The runner
tests hold them.

---

## Implementation Verification

| Phase                          | Status   | Test Result | Notes                                                    |
| ------------------------------ | -------- | ----------- | -------------------------------------------------------- |
| 1: Host load                   | PASS     | Verified    |                                                          |
| 2: Watchdog                    | FAIL     | Partial     | CR-1                                                     |
| 3: Reclaim                     | PASS     | Verified    | CR-2 advisory                                            |
| 4: Load-sensitive tests        | CONCERNS | Partial     | push-held not reproduced                                 |
| 5: Record a cleared red        | PASS     | Verified    |                                                          |
| 6: Docs and changelog          | PASS     | Verified    |                                                          |

---

## Success Criteria Verification

| #     | Criterion (short)                    | Status     | Evidence                                                                 |
| ----- | ------------------------------------ | ---------- | ------------------------------------------------------------------------ |
| 1-2   | Load gate, red-run load lines        | PASS       | runner tests                                                             |
| 3     | Frozen client: container gone        | PASS       | measured at `dc1af10a1`, see Measurements                                |
| 4-6   | Watchdog stdin, reclaim, refusals    | PASS       | runner tests                                                             |
| 7     | SEC-1, SEC-1b 20/20 and mutation     | PASS       | see Measurements                                                         |
| 8     | push-held reproduced then fixed      | UNVERIFIED | not reproduced                                                           |
| 9     | One observation per cleared red      | PASS       | eval test                                                                |
| 10    | Idle-host overhead                   | PASS       | measured at `dc1af10a1`                                                  |
| 11    | Five consecutive `ci:fast` runs      | PASS       | runs 4-8                                                                 |
| 12    | SEC times on an idle laptop          | PASS       | same as `develop`; the criterion's "0.3–0.4 s" is wrong for SEC-1 (1.07 s on both) |
| 13-16 | Suite, lint:shell, bundle, marker    | PASS       | Test Commands, CI                                                        |
| 17    | Each § 8 mutation red                | UNVERIFIED | push-held mutation has no change to mutate; the five listed ones were run at develop, not re-run by QA |
| 18-20 | Guide, CHANGELOG, traps list         | PASS       | read                                                                     |

`changelog: cites (task 384)`.

### Measurements

- Frozen client, 2026-12-30 01:19, head `dc1af10a1`: `kill -STOP` of the ssh process; the container was gone after 114 s (limit 180 s); runner exit non-zero (137; an earlier version of this line said 0, which the check script had misread); lock released; `watchdog.log` held "the client sent nothing (end of input, or 120s of silence); stopped …"; load 2.95 1.53 1.85 on 8 cores.
- Pre-sync overhead, 2026-12-30 01:18, head `dc1af10a1`, five interleaved pairs old (`develop` `c506ec1bf`) / new in seconds: 2.04/2.05, 2.08/2.05, 2.11/2.09, 2.00/2.08, 2.11/2.07; medians 2.08/2.07; 1-minute load beside the pairs 0.35, 0.40, 0.45, 0.49, 0.61. Command: a script that times `run.sh --run ci:fast` up to its first `rsync`, with a stand-in `rsync` that fails.
- SEC tests on an idle laptop, head `dc1af10a1` and `develop`, five interleaved runs, `node --test --test-name-pattern="SEC-1"`: SEC-1 median 1.066 s / 1.065 s; SEC-1b 0.19–0.25 s / 0.19–0.28 s; load 0.51–0.66.
- From develop (2026-12-29, on the tree then committed as `dc1af10a1`):
  - SEC-1 and SEC-1b 20/20 pass at load about 21.5 on .249.
  - push-held 20/20 pass at load 13.6–21.1, and 20/20 again at load 3.8–35.2 beside a full run. Not reproduced, so `push-held.sh` is unchanged.
  - Five consecutive `ci:fast` runs (runs 4–8): each exit 0, 10204 pass, 3 skipped; load before 22.10, 1.18, 0.75, 1.25, 0.95. Runs 1 and 3 ended 124 at the 30-minute limit with no failing test, as other work raised the load (obs #285).
  - `kill -9` of ssh and runner on an idle host: container gone in 1 s, `--reclaim` exit 0, no lock or container left. On a saturated host an earlier try left the container for about 5.5 minutes and `--reclaim` exited 21; cause not proven.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: the watchdog can stop the next run's container** (CR-1)
- **Severity**: HIGH
- **Category**: Functional
- **Bug Report**: [task.384.bug.1](./task.384.bug.1.watchdog-stops-the-next-run.md)
- **Recommendation**: act on this run's own container id
- **Priority**: P1

### MEDIUM Severity Issues (4)

- `secret-scan` red on a false positive: [task.384.bug.2](./task.384.bug.2.secret-scan-is-red.md)
- Criteria #8, #11, #12 reworded without an approver: [task.384.bug.3](./task.384.bug.3.criteria-text-changed.md)

**Total Issues**: HIGH: 1, MEDIUM: 4, LOW: 0

---

## NFR Assessment

### Performance — PASS
No added time before the sync on an idle host.

### Reliability — FAIL
CR-1: a run can be stopped by an earlier run.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 24
- No new input reaches a remote command unchecked. CR-2 (two machines with one hostname) is advisory.

### Maintainability — PASS
CR-3: the hostname pipeline is written three times.

---

## Code Review

**Correctness bugs (2):**
- [high/high] `scripts/remote-test/remote-run.sh:65` — CR-1, the watchdog acts on the branch name → record and use the container id. Reproduced by QA with a fake `docker` (origin: code-review, reproduced by QA); control: no next run, nothing killed. In `top_issues[]`.
- [medium/medium] `scripts/remote-test/run.sh:281` — CR-2, short hostname plus an absent pid is taken as proof of death → stronger owner identity. Not reproduced; advisory. The plan chose this identity.

**Cleanups (1):**
- `scripts/remote-test/run.sh:400` — CR-3, `this_host` repeats the pipeline still inline here and in the take call → use `this_host`.

**Documented commands (Step 4b, `skills/finalise/SKILL.md`):** changed blocks 1, executed 0: the block at line 1795 is deny-listed (`rm -rf`). `evals/shared/tests/finalise-cleared-red-observation.test.mjs` runs it from its fence. File-wide: 56 blocks, 3 placeholder, 53 mutating, none runnable.

**Mutation proof by QA:**

mutation-proven: emptied `killProcessGroup` in `ci-tree-equivalence.js` (scratch worktree) → SEC-1 failed at its 15 s deadline, "the child of the timed-out check must be dead" → covered

---

## Regression Testing

Targeted suites: 348 pass, 0 fail (`CI=true`).

---

## Test Artifacts

### Files Reviewed
`scripts/remote-test/{run,remote-run,lockctl}.sh`, `skills/finalise/SKILL.md`, the changed tests, `docs/contributing/testing-remote.md`.

### Test Commands Executed
```bash
CI=true node --test tests/test-remote-runner.test.js shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/finalise-gaps-path.test.mjs shared/resources/tests/push-policy.test.mjs evals/shared/tests/finalise-cleared-red-observation.test.mjs tests/load-sensitive-marker.test.js   # 348 pass
npm run lint:shell        # pass
npm run bundle:check      # 130 skills, 0 problems
npm run validate -- skills/finalise/   # pass
prettier --check (changed .js/.mjs)    # pass
npm run lint:secrets      # FAIL: run.sh:263
```

The full suite was not re-run by QA; CI runs it on the PR.

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix CR-1, the secret scan and the criteria text.

### Short-term Actions (Non-Blocking)
1. CR-2 and CR-3.
2. Decide what to do with criterion #8 (push-held): defer it, or amend it with an approver.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: one high finding and four medium ones.
**Quality Score**: 70/100

**Deployment Recommendation**: BLOCKED

---

**Next Steps**: `/qa-fix`, then a second QA cycle.
