# QA Report: Task 363 - Headless Colab CLI test and agent offload route (test:colab)

**Task**: [Link to task document](./task.363.colab-headless-test-and-agent-offload.md)
**Gate File**: [task.363.gate.9.colab-headless-test-and-agent-offload.yml](./task.363.gate.9.colab-headless-test-and-agent-offload.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-11
**Gate Status**: PASS

---

## Executive Summary

Both medium findings of cycle 8 are fixed. QA showed it again with the real `ssh` client and with both kinds of `timeout`, and the old runner still fails the same check. Two low findings are new. Neither leaves a VM running.

**Overall Assessment**: PASS
**Deployment Recommendation**: CONDITIONAL on a green `test` job, which was still running at this gate

---

## Re-Review Context

| Cycle 8 finding | Status | Evidence |
| --- | --- | --- |
| T363-C8-1 (an interrupted run frees its VM before it stops it) | ✅ FIXED | The real-client table under Code Review; `a Ctrl-C does not free the VM before the run has stopped it` |
| T363-CI-1 (a runner test fails with CI's `timeout`) | ✅ FIXED | The failure was reproduced with the uutils `timeout` before the fix, and the whole file passed with it after the fix. CI's own job was still running |

Bugs 6 and 7 are closed. No bug report is open.

---

## New Findings This Cycle

- **[low]** `scripts/colab/run.sh:407` — a signal sent by process id to the lock's `timeout` frees the lock early → record it as a known limit (T363-C9-1)
- **[low]** `scripts/colab/run.sh:313` — a Ctrl-\ during the stop makes the run say, wrongly, that it could not stop the VM → ignore QUIT in the cleanup too (T363-C9-2)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`, all plan boxes ticked
- [x] Tests passing on the laptop and the LAN server
- [ ] Tests passing on CI: the `test` job was still running; the other four jobs passed
- [x] Breaking changes: none
- [x] PR #1061 open to `develop`

### Review Methodology

Direct tools, plus one read-only subagent for the diff review. This is the first of the two cycles that the owner granted after gate 8.

- Diff review: code review. Reviewer time: 478 s (`duration_ms` 478400). It probed the real `ssh` client with both kinds of `timeout`. It could not create files, so it ran neither the test suite nor a whole run over `sshd`; QA did both.
- Re-review scope: files changed since gate 8 (head 520d6bcd8b2c; 13 files) — default
- Safety re-probe: not triggered. Gate 8's security status was PASS with measured evidence, no finding was high, and the gate was not FAIL.
- CI on 2a102882f4b0: pending
- Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` changed).
- Traceability: the task has no Success Criteria table; criteria are mapped below.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 0: Colab probe | PASS | Results below |
| 1: Shared sync helper | PASS | Unchanged since gate 5 |
| 2: Bootstrap and library | PASS | Unchanged since gate 8 |
| 3: Runner | PASS | The lock outlives a signal to the run |
| 4: Tests | PASS | 62 offline tests, green with both kinds of `timeout` |
| 5: Docs | PASS | The rule in `testing-colab.md` line 73 now holds for an interrupted run |

---

## Acceptance runs

Runs 1 to 4 were made on 2026-12-11 from the linked worktree, on the code later committed as `a7305f22d`. Runs 5 and 6 were made on the code later committed as `be573dc61`. All used Colab CPU VMs, with the owner's go-ahead.

| # | Command (`npm run test:colab -- …`) | Start → end (UTC) | Exit | Result |
| --- | --- | --- | --- | --- |
| 1 | `--run ci:fast` | 05:19:54 → 05:45:57 | 0 | 9777 tests: 9775 pass, 0 fail, 2 skipped. VM stopped |
| 2 | `--run eval:develop-next`, with a temporary failing test added | 05:45:59 → 05:48:28 | 1 | 1 fail of 247: `1001 !== 0`. VM stopped |
| 3a | `--colab-config a.json --session t363-a --run validate:all` | 05:48:30 → 05:51:18 | 0 | 129 skills passed. VM stopped |
| 3b | `--colab-config b.json --session t363-b --run eval:all`, at the same time as 3a | 05:48:30 → 05:51:27 | 0 | All scenarios passed. VM stopped |
| 4a | `--keep --run validate:all` | 05:51:30 → 05:54:21 | 0 | VM left running; its stop command printed |
| 4b | `--keep --run eval:all`, same VM | 05:54:23 → 05:54:57 | 0 | Bootstrap and `npm ci` skipped |
| 5 | `--session t363-lock-check --run eval:all`, and a second run on it with `--stop` | 06:23 → 06:26 | 0 and 1 | First run passed and stopped its VM. The second sent and stopped nothing |
| 6 | The same pair again | 06:28 → 06:31 | 0 and 1 | The same |

**Limit of runs 5 and 6**: both times Colab closed the second run's connection (`Connection closed by UNKNOWN port 65535`) before it reached the lock. The lock's own refusal is therefore shown only by the offline tests, which run the real lock command. Why Colab closes the connection is not known.

### Criterion 1: throwaway green run

```text
▶ creating Colab session colab-as-feature-task-363-colab-headless-test-and-01d7cb1c-4050497
bootstrap: ready (node v22.23.5, npm 11.21.3, git version 2.56.1, jq-1.7, shellcheck 0.11.0, Python 3.13.18, user colabrunner uid=1001 gid=1001)
▶ sending the tree to colab-as-…-4050497:/content/agent-skills-test-feature-task-363-colab-headless-test-and-01d7cb1c
phase: npm run ci:fast
```

Exit 0. `colab sessions` afterwards: "No active sessions found on server".

### Criterion 2: red run

```text
    1001 !== 0
✗ npm run eval:develop-next failed (exit 1)
▶ stopped Colab session colab-as-feature-task-363-colab-headless-test-and-01d7cb1c-4164490
[colab] No active sessions found on server.
```

Exit 1. The `1001` also shows that the suite does not run as root.

### Criterion 3: shells, awk and PyYAML

Run 1 names 1096 `[zsh]` lines and 2 each of `[gawk]` and `[mawk]`. Its 2 skipped tests are the opt-in live-network case and the BSD-only `mktemp` case; neither is about a missing tool. The strict frontmatter check is `quick_validate.py`, which run 3a ran over every skill: 129 passed, 0 failed. The bootstrap refuses to finish unless `colabrunner` can `import yaml`.

### Criterion 5: parallel isolation

Runs 3a and 3b overlapped from 05:48:30 to 05:51:18 with their own `--colab-config` files. Each stopped only its own session (`t363-a`, `t363-b`). After 3a, `colab sessions` listed one `[?]` session: 3b's, still running.

### Criterion 9: warm session

```text
▶ using the running Colab session colab-as-feature-task-363-colab-headless-test-and-01d7cb1c
phase: bootstrap skipped (stamp valid)
phase: npm ci skipped (package-lock.json unchanged)
```

The whole warm run took 34 s. The bootstrap phase alone was not timed.

### Criterion 10: laptop load

Recorded with `ps` and `uptime` on the laptop.

| Run | Sampling | What it showed |
| --- | --- | --- |
| 1 | 53 samples, 30 s apart | 0 local `node --test` processes in each. 1-minute load: average 1.4, peak 4.17 |
| 5 | about once a second, the runner's own descendants | Only `ssh`, `rsync`, `colab`, and the `timeout` and `bash` that wrap them; 0 `node` lines. 1-minute load during the suite: 2.21 (1.99 before) |
| 6 | the same | The same programs, 0 `node` lines. Load during the suite: 1.45 (2.06 before) |

The samples of runs 5 and 6 cover the runner's process tree, not every process on the laptop.

### Criterion 14: fault injection

Each mutation was edited in and back; the suite was green again after each.

- mutation-proven: the `--run` name check removed → `bad arguments exit 2 before any colab, ssh or rsync call` → covered
- mutation-proven: the final `exit "$STATUS"` replaced with `exit 0` → 5 red, among them `a plain run creates a VM, runs the suite, stops the VM and exits with the suite's status` → covered
- mutation-proven: an attached session always stopped → 2 red, among them `an existing session is not created, and is stopped only with --stop` → covered
- mutation-proven: the "still running" notice limited to a finished suite → `a run that ends early and leaves its VM running says how to stop it` → covered

Cycle 1's fixes were proven the same way during the fix: eight further mutations, each of which turned its named test red. They are listed in the bug reports.

### Phase 0 probe (run by the owner, 2026-12-10, CPU session)

```text
x86_64
PRETTY_NAME="Ubuntu 24.04.5 LTS"
uid=0(root) gid=0(root) groups=0(root)
nproc: 2
Mem: 12Gi total, 11Gi available; Swap: 0B
node v22.23.5; npm 11.21.3; git 2.43.0; jq-1.7; mawk 1.3.4; rsync 3.2.8
runuser from util-linux 2.39.3; Python 3.13.18; pyyaml 6.0.4
zsh, gawk, shellcheck: MISSING
runuser -u nobody -- id: uid=65534(nobody) gid=65534(nogroup)
git candidate from ppa:git-core/ppa: 1:2.56.1-0ppa1~ubuntu24.04.1
```

---

## Success Criteria Verification

The acceptance runs above are carried over from cycle 2. The code has changed since they were made: the fixes of cycles 2 to 8 were tested without Colab only, and no live run was made on this head.

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Throwaway green run | PASS | Acceptance runs, criterion 1 |
| 2 | Red runs stay red and clean up | PASS | Acceptance runs, criterion 2 |
| 3 | Shell and awk parity | PASS | Acceptance runs, criterion 3 |
| 4 | Argument and key guards | PASS | Tests: `bad arguments exit 2 …`, `only an RSA key, no key …`, `TEST_LOCAL=1 runs each script here …`; probes below |
| 5 | Parallel isolation | PASS | Acceptance runs, criterion 5; test `--colab-config reaches every session call …` |
| 6 | Overlapping runs are safe | PASS | The stated tests pass, and so does the case of cycle 8: `a Ctrl-C does not free the VM before the run has stopped it` |
| 7 | No VM without an owner | PASS | Tests for a signal during `colab new`, during the cleanup and at the end of the run; an expired session refused |
| 8 | LAN runner regression-free | PASS | `tests/test-remote-runner.test.js` green; wording approved by the owner |
| 9 | Warm session skips setup | PASS | Acceptance runs, criterion 9 |
| 10 | Laptop does transport only | PASS | Acceptance runs, criterion 10 |
| 11 | ShellCheck and file ceiling | PASS | `npm run lint:shell` clean; ceiling 200 |
| 12 | `format:check`, `test`, `eval:all`, `lint:secrets` | PASS | Prettier on the changed test file and `lint:secrets` exit 0; `ci:fast` on this tree on the LAN server: 9801 pass, 0 fail, 3 skipped; `eval:all` exit 0 in runs 5 and 6. CI's `test` job was still running |
| 13 | No new temp-leak entries | PASS | `tests/tmp-leak-ratchet.json` is not in the diff |
| 14 | Three mutations | PASS | Acceptance runs, criterion 14 |
| 15 | Changelog | PASS | `changelog-cites.sh`: cites (task 363) |
| 16 | Guide written and linked | PASS | `docs/contributing/testing-colab.md`; links in `AGENTS.md` and the contributing index |
| 17 | Standalone bootstrap CLI | PASS | Tests: `the bootstrap survives children that read stdin …`, `the bootstrap refuses an unknown argument …` |

criteria-drift: drift (base: reviewed-blob). Criterion #8 reworded, approved by the owner.

---

## Breaking Changes Validation

None. `npm run test:remote` keeps its arguments and output. It no longer sends nested clones or a nested `.git`, and the LAN guide says so.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (0)

None.

### LOW Severity Issues (2)

- **T363-C9-1**: a canceller that signals every process of the run by its id, not by group, can still free the lock before the VM is stopped. It matters only when a second run asks for the same session name in those seconds. GNU `timeout` passes a TERM on to its command, so this follows from how the fix works.
- **T363-C9-2**: a Ctrl-\ in the seconds in which the cleanup stops the VM gives a false warning. The VM is stopped.

---

## NFR Assessment

### Performance — PASS

Unchanged. `ci:fast` used about 23 of its 30 minutes in cycle 2, so the margin is thin.

### Reliability — PASS

An interrupted run keeps the VM's lock until the VM is stopped. In both live checks Colab closed the second run's connection before it reached the lock, so the lock's refusal has been seen only without Colab.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 50 (run record: `task.363.qa.9.security.run.json`), escaped: 0
- The argument guards hold.

### Maintainability — PASS

The tests no longer depend on which `timeout` is installed. ShellCheck and Prettier clean.

---

## Code Review

**Boundary**: true (criteria signal: "refused", "is refused"). The `--run` and `--session` guards were probed through `run.sh` itself, with `--help` after the value: 28 and 22 executions under bash and zsh, all as required.

**Correctness bugs (3)**. All anchors were checked: ok.

- [low/high] `scripts/colab/run.sh:407` — a signal by process id ends the lock's `ssh` → T363-C9-1, in the gate
- [low/high] `scripts/colab/run.sh:313` — QUIT is not ignored in the cleanup → T363-C9-2, in the gate
- [low/low] `scripts/colab/run.sh:317` — on a VM that stays up, a bootstrap can go on after an interrupted run and overlap the next one → not reproduced; the same gap as CR-6 of cycle 2; in the gate's `recommendations.future`

**The fix of T363-C8-1, checked by QA** with the real `ssh` client over a local `sshd` and a stub `colab`. The signal goes to the run's whole process group during the bootstrap, and the stub's `stop` asks for the lock:

| Runner | `timeout` | INT | TERM | HUP |
| --- | --- | --- | --- | --- |
| Before the fix (control) | GNU 9.12 | lock free at the stop | lock free | lock free |
| This head | GNU 9.12 | lock held | lock held | lock held |
| This head | uutils 0.10.0 | lock held | lock held | lock held |

In every case the lock was free after the run and no VM was left.

**T363-C9-2, reproduced**: the cleanup's own construct, with a stand-in stop command that takes 1 second. QUIT to the group gave `rc=131 out=stopped`. The control, INT to the group, gave `rc=0 out=stopped`. QUIT to a whole run during its bootstrap stopped the VM and kept the lock until then, so QUIT does not leave a VM behind.

**T363-C9-1** was reproduced by the reviewer, not again by QA: a TERM to GNU `timeout` alone ended the real client.

**Cleanups**: none.

**Mutations, cycle 8's fixes**, run at this head in a scratch worktree. The two tests were green before the first and after the last:

- mutation-proven: the lock's `ssh` without `timeout 0` → `a Ctrl-C does not free the VM before the run has stopped it` → covered
- mutation-proven: `timeout --foreground 0` → the same test → covered
- mutation-proven: no `-k` on the stop → `a command of the cleanup that hangs and ignores TERM is ended, so the run ends` → covered
- mutation-proven: no `-k` on `ssh -O exit` → the same test → covered

The fix step proved two more the same way: no `-k` on `colab sessions` and on the remote kill. They were not repeated here.

---

## Regression Testing

`tests/test-remote-runner.test.js` passes. The fast gate for this commit ran through `npm run test:remote` itself.

---

## Test Artifacts

```bash
CI=true command node --test tests/test-colab-runner.test.js tests/test-remote-runner.test.js   # 111 pass, 0 fail (laptop)
command npm run lint:shell      # clean
./node_modules/.bin/prettier --check tests/test-colab-runner.test.js   # exit 0
command npm run lint:secrets    # exit 0
command npm run test:remote     # in the fix step, on the tree committed as this head: 9804 tests, 9801 pass, 0 fail, 3 skipped
```

`npm run validate -- skills/…` not run: no skill changed. Coverage is not measured for shell scripts.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: no high and no medium finding; two low findings.
**Quality Score**: 100/100. The score counts failed and doubtful axes; the two low findings do not lower it.
**Deployment Recommendation**: CONDITIONAL on a green `test` job
**Next Steps**: the PR review, then the final check, which reads CI.
