# QA Report: Task 363 - Headless Colab CLI test and agent offload route (test:colab)

**Task**: [Link to task document](./task.363.colab-headless-test-and-agent-offload.md)
**Gate File**: [task.363.gate.8.colab-headless-test-and-agent-offload.yml](./task.363.gate.8.colab-headless-test-and-agent-offload.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-11
**Gate Status**: CONCERNS

---

## Executive Summary

The three findings of cycle 7 are fixed. Two new medium findings are open. An interrupted run frees its VM before it has stopped it, so a second run on the same session name can be let in and lose its VM. And one runner test fails on CI, where `timeout` is a different program from the one on the laptop and the LAN server.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Cycle 7 finding | Status | Evidence |
| --- | --- | --- |
| T363-C7-1 (a second Ctrl-C loses the run's own VM) | ✅ FIXED | `a second Ctrl-C, which reaches every process of the run, does not make it lose the VM it made` |
| T363-C7-2 (a VM that the list misses is called stopped) | ✅ FIXED | `a VM that Colab's list misses is asked for again, and is never called stopped while it may run` |
| T363-C7-3 (an empty session file is refused) | ✅ FIXED | `a session file that is empty for good is a store with no sessions` |

Bugs 4 and 5 are closed. Bugs 6 and 7 are new.

---

## New Findings This Cycle

- **[medium]** `scripts/colab/run.sh:404` — a Ctrl-C ends the `ssh` that holds the VM lock, so the lock is free while the run still stops its VM → start that `ssh` in a process group of its own (T363-C8-1)
- **[medium]** `tests/test-colab-runner.test.js:459` — a test fails on CI, because uutils `timeout` lets its command ignore TERM and GNU `timeout` does not → give the CLI the default TERM, or assert the result (T363-CI-1)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`, all plan boxes ticked
- [x] Tests passing on the laptop and the LAN server
- [ ] Tests passing on CI: 1 of 9837 fails
- [x] Breaking changes: none
- [x] PR #1061 open to `develop`

### Review Methodology

Direct tools, plus one read-only subagent for the diff review. This is the second of the two cycles that the owner granted after gate 6, and the last gate.

- Diff review: code review. Reviewer time: 729 s (`duration_ms` 728892). It used the real `ssh` client over a local `sshd`, with a stub `colab`.
- Re-review scope: files changed since gate 7 (head ee81223081a8; 13 files) — default
- Safety re-probe: not triggered. Gate 7's security status was PASS with measured evidence, no finding was high, and the gate was not FAIL.
- CI on 520d6bcd8b2c: 1 failed (0 pre-existing)
- Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` changed).
- Traceability: the task has no Success Criteria table; criteria are mapped below.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 0: Colab probe | PASS | Results below |
| 1: Shared sync helper | PASS | Unchanged since gate 5 |
| 2: Bootstrap and library | PASS | The session file is read as the CLI reads it |
| 3: Runner | CONCERNS | Works; T363-C8-1 |
| 4: Tests | CONCERNS | 60 offline tests; one is red on CI, T363-CI-1 |
| 5: Docs | PASS | `testing-colab.md` line 73 states the rule that T363-C8-1 breaks; the fix belongs in the script |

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

The acceptance runs above are carried over from cycle 2. The code has changed since they were made: the fixes of cycles 2 to 7 were tested without Colab only, and no live run was made on this head.

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Throwaway green run | PASS | Acceptance runs, criterion 1 |
| 2 | Red runs stay red and clean up | PASS | Acceptance runs, criterion 2 |
| 3 | Shell and awk parity | PASS | Acceptance runs, criterion 3 |
| 4 | Argument and key guards | PASS | Tests: `bad arguments exit 2 …`, `only an RSA key, no key …`, `TEST_LOCAL=1 runs each script here …`; probes below |
| 5 | Parallel isolation | PASS | Acceptance runs, criterion 5; test `--colab-config reaches every session call …` |
| 6 | Overlapping runs are safe | CONCERNS | The stated tests pass. T363-C8-1 is a case outside them: the first run is interrupted before its suite starts |
| 7 | No VM without an owner | PASS | Tests for a signal during `colab new`, during the cleanup and at the end of the run; an expired session refused |
| 8 | LAN runner regression-free | PASS | `tests/test-remote-runner.test.js` green; wording approved by the owner |
| 9 | Warm session skips setup | PASS | Acceptance runs, criterion 9 |
| 10 | Laptop does transport only | PASS | Acceptance runs, criterion 10 |
| 11 | ShellCheck and file ceiling | PASS | `npm run lint:shell` clean; ceiling 200 |
| 12 | `format:check`, `test`, `eval:all`, `lint:secrets` | CONCERNS | `format:check` and `lint:secrets` exit 0; `ci:fast` on this tree on the LAN server: 9799 pass, 0 fail, 3 skipped; `eval:all` exit 0 in runs 5 and 6. `test` fails on CI: T363-CI-1 |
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

### MEDIUM Severity Issues (2)

- **T363-C8-1**: an interrupted run frees its VM before it stops it. Bug report: [task.363.bug.6.interrupt-frees-vm-lock-early.md](./task.363.bug.6.interrupt-frees-vm-lock-early.md)
- **T363-CI-1**: a runner test fails on CI. Bug report: [task.363.bug.7.ci-red-on-uutils-timeout.md](./task.363.bug.7.ci-red-on-uutils-timeout.md)

### LOW Severity Issues (0)

None.

---

## NFR Assessment

### Performance — PASS

Unchanged. `ci:fast` used about 23 of its 30 minutes in cycle 2, so the margin is thin.

### Reliability — CONCERNS

T363-C8-1 needs two runs on one session name, and a Ctrl-C in the first before its suite starts on the VM. The second must ask for the lock in the seconds in which the first stops the VM. The second run then fails; no VM is left running and no third run is touched. In both live checks Colab closed the second run's connection before it reached the lock, so this has not been seen on Colab.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 50 (run record: `task.363.qa.8.security.run.json`), escaped: 0
- The argument guards hold.

### Maintainability — CONCERNS

One test depends on which `timeout` is installed. ShellCheck and Prettier clean.

---

## Code Review

**Boundary**: true (criteria signal: "refused", "is refused"). The `--run` and `--session` guards were probed through `run.sh` itself, with `--help` after the value: 28 and 22 executions under bash and zsh, all as required.

**Correctness bugs (1)**, in the gate. Its anchor was checked: ok.

- [medium/high] `scripts/colab/run.sh:404` — the lock's `ssh` ends on a signal to the process group → T363-C8-1

**Reproduction by QA**, with the real `ssh` client over a local `sshd` and a stub `colab`, against this head. Run B's request for the lock was held back until run A began to stop its VM:

| Case | Run A | Run B |
| --- | --- | --- |
| Ctrl-C to run A's whole process group | exit 130, VM stopped | gets the lock, loses its VM during its work, exit 0 from the stub suite |
| Control: the signal goes to run A's runner only | exit 130, VM stopped | refused: "another run is using Colab session mine", exit 1 |

The real `ssh` client that shares a connection ended with 255 at once on INT, TERM and HUP, both with the default handling and with the signals ignored when it started.

**Origin.** T363-C8-1 is older than cycle 7: the lock's `ssh` has always been in the run's process group. The `ssh` stub is a shell script, which does ignore a signal that was ignored at its start, so no test could show it.

**T363-CI-1, measured.** A command that should end after 1 second, started by a shell that ignores TERM: GNU `timeout` 9.12 ends it after 1 s. uutils `timeout` 0.10.0 (the LAN host, Ubuntu 26.04) does not cut it short without `-k`, and ends it after 3 s with `-k 2s`. Every `timeout` in the cleanup has `-k 10s`, so the runner keeps its limits.

**Cleanups**: none.

**Mutations, cycle 7's fixes**, run at this head in a scratch worktree. The tests named here were green before the first one, and each file was restored and compared after its run:

- mutation-proven: the cleanup catches signals again → `a second Ctrl-C, …` and `signals during the cleanup, …` → covered
- mutation-proven: one try instead of three → `a VM that Colab's list misses is asked for again, …` → covered
- mutation-proven: "already stopped" again → the same test → covered
- mutation-proven: an empty file is an error again → `a session file that is empty for good …` and `a stored endpoint is read by the exact name, …` → covered
- mutation-proven: a cut-off file is no longer an error → `a stored endpoint is read by the exact name, …` → covered
- mutation-proven: a kept VM that is not listed is not named → `a kept VM that ended while the run connected …` → covered
- mutation-proven: the signal handler leaves the cleanup to `exit` → `a first signal that lands just as the run ends …` → covered
- mutation-proven: one end of each pipe is opened after `ssh` starts → `a run whose lock command dies before it has opened its pipes …` → covered

---

## Regression Testing

`tests/test-remote-runner.test.js` passes. The fast gate for this commit ran through `npm run test:remote` itself.

---

## Test Artifacts

```bash
CI=true command node --test tests/test-colab-runner.test.js tests/test-remote-runner.test.js   # 109 pass, 0 fail (laptop)
command npm run lint:shell      # clean
command npm run format:check    # exit 0
command npm run lint:secrets    # exit 0
command npm run test:remote     # ci:fast, on the tree committed as this head: 9802 tests, 9799 pass, 0 fail, 3 skipped
# CI, job test, Ubuntu 26.04: 9837 tests, 9834 pass, 1 fail, 2 skipped
```

`npm run validate -- skills/…` not run: no skill changed. Coverage is not measured for shell scripts.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings, none high.
**Quality Score**: 80/100
**Deployment Recommendation**: CONDITIONAL on the open findings
**Next Steps**: this was the last gate, so the owner decides: more cycles, or accept the residual. A red CI job cannot be accepted: it stops the final check.
