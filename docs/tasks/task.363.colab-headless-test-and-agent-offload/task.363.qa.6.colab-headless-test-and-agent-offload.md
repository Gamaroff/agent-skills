# QA Report: Task 363 - Headless Colab CLI test and agent offload route (test:colab)

**Task**: [Link to task document](./task.363.colab-headless-test-and-agent-offload.md)
**Gate File**: [task.363.gate.6.colab-headless-test-and-agent-offload.yml](./task.363.gate.6.colab-headless-test-and-agent-offload.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-11
**Gate Status**: CONCERNS

---

## Executive Summary

Both findings of cycle 5 are fixed. The review found three narrower cases of the same question: which run owns the VM behind a shared session name. One is medium and two are low.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Cycle 5 finding | Status | Evidence |
| --- | --- | --- |
| T363-C5-1 (a run leaves its own VM running) | ✅ FIXED | `a run keeps its claim on the VM it made when another VM takes the name while it connects` |
| T363-C5-2 (a printed stop command goes by name) | ✅ FIXED | `the stop command a run prints names the VM it used, whoever has the session name by then` |

Bug 2 is reopened for the three new findings.

---

## New Findings This Cycle

- **[medium]** `scripts/colab/run.sh:350` — a refused create is followed by a stop by name, which can end another's VM → warn instead (T363-C6-1)
- **[low]** `scripts/colab/run.sh:393` — a missing name is read as an ended VM → look for the endpoint (T363-C6-2)
- **[low]** `scripts/colab/run.sh:203` — a run that owns two VMs stops one → stop the recorded endpoint too (T363-C6-3)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`, all plan boxes ticked
- [x] Tests passing
- [x] Breaking changes: none
- [x] PR #1061 open to `develop`

### Review Methodology

Direct tools, plus one read-only subagent for the diff review. This cycle was granted by the owner after the loop-limit escalation at gate 5.

- Diff review: code review. Reviewer time: 108 s (`duration_ms` 108092). It used stubs in a scratch copy.
- Re-review scope: files changed since gate 5 (head 2f73a63ccbf6; 12 files) — default
- Safety re-probe: not triggered. Gate 5's security status was PASS with measured evidence, no finding was high, and the gate was not FAIL.
- CI on b6ef86c16666: pending
- Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` changed).
- Traceability: the task has no Success Criteria table; criteria are mapped below.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 0: Colab probe | PASS | Results below |
| 1: Shared sync helper | PASS | Unchanged since gate 5 |
| 2: Bootstrap and library | PASS | Unchanged since cycle 2 |
| 3: Runner | CONCERNS | Works; T363-C6-1 to T363-C6-3 |
| 4: Tests | PASS | 49 offline tests |
| 5: Docs | PASS | One row of the guide updated |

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

The acceptance runs above are carried over from cycle 2. The code has changed since they were made: the fixes of cycles 2 to 5 were tested offline only, and no live run was made on this head.

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Throwaway green run | PASS | Acceptance runs, criterion 1 |
| 2 | Red runs stay red and clean up | PASS | Acceptance runs, criterion 2 |
| 3 | Shell and awk parity | PASS | Acceptance runs, criterion 3 |
| 4 | Argument and key guards | PASS | Tests: `bad arguments exit 2 …`, `only an RSA key, no key …`, `TEST_LOCAL=1 runs each script here …`; probes below |
| 5 | Parallel isolation | PASS | Acceptance runs, criterion 5; test `--colab-config reaches every session call …` |
| 6 | Overlapping runs are safe | PASS | The stated tests pass: `two plain runs use different sessions, …` and `a VM another run holds, … is refused before anything is sent …`. T363-C6-1 is a case outside them |
| 7 | No VM without an owner | PASS | The stated tests pass: a signal during `colab new`, one `ssh` call that can reach `colab`, an expired session refused. T363-C6-2 and T363-C6-3 are cases outside them |
| 8 | LAN runner regression-free | PASS | `tests/test-remote-runner.test.js` green; wording approved by the owner |
| 9 | Warm session skips setup | PASS | Acceptance runs, criterion 9 |
| 10 | Laptop does transport only | PASS | Acceptance runs, criterion 10 |
| 11 | ShellCheck and file ceiling | PASS | `npm run lint:shell`: 157 source scripts, clean; ceiling 200 |
| 12 | `format:check`, `test`, `eval:all`, `lint:secrets` | PASS | `format:check` and `lint:secrets` exit 0; `ci:fast` on this tree on the LAN server: 9788 pass, 0 fail, 3 skipped; `eval:all` exit 0 in runs 5 and 6 |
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

### MEDIUM Severity Issues (1)

- **T363-C6-1**: a run whose create is refused can stop another's VM. Bug report, reopened: [task.363.bug.2.changed-endpoint-claims-another-runs-vm.md](./task.363.bug.2.changed-endpoint-claims-another-runs-vm.md)

### LOW Severity Issues (2)

- **T363-C6-2**: a kept VM that lost its name is left running with no message. Recorded in the same bug report.
- **T363-C6-3**: a run that owns two VMs stops only one. Recorded in the same bug report.

---

## NFR Assessment

### Performance — PASS

Unchanged. `ci:fast` used about 23 of its 30 minutes in cycle 2, so the margin is thin.

### Reliability — CONCERNS

Each open finding needs a second creator of the same session name at one moment. On Linux, runs of this script are kept apart by the name lock, so that creator is a manual `colab new` with the same name. On macOS it can also be a second run. A plain run has a name of its own and is not affected.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 50 (run record: `task.363.qa.6.security.run.json`), escaped: 0
- The argument guards hold. The sync is unchanged since gate 5.

### Maintainability — PASS

One function decides what a VM is called in a stop. ShellCheck and Prettier clean.

---

## Code Review

**Boundary**: true (criteria signal: "refused", "is refused"). The `--run` and `--session` guards were probed through `run.sh` itself, with `--help` after the value: 28 and 22 executions under bash and zsh, all as required.

**Correctness bugs (3)**, all in the gate:

- [medium/high] `scripts/colab/run.sh:350` — stop by name after a refused create → T363-C6-1
- [low/high] `scripts/colab/run.sh:393` — a missing name is read as an ended VM → T363-C6-2
- [low/medium] `scripts/colab/run.sh:203` — one stop target for two VMs → T363-C6-3

**Reproduction by QA**, with stubs, in a scratch checkout of this head. Every run used `--session mine`:

| Case | Exit | `colab stop` | Left running |
| --- | --- | --- | --- |
| The create is refused, and a rival has made `mine` meanwhile | 1 | `mine` | nothing: the rival's VM is gone |
| Control: refused, no rival | 1 | `mine`, "already stopped" | nothing |
| `--keep`; the name is taken and given up while the run connects | 1 | none | the run's own VM, not mentioned |
| Control: `--keep`; the VM ended | 1 | none | nothing |
| The name is lost, and the connection makes a replacement | 1 | `mine` | the run's first VM, not mentioned |
| Control: the name is kept | 0 | its own endpoint | nothing |

QA also read the CLI: `colab new` stores the name only after the server has assigned a VM, so a refused create never owns the name. The timing on a real Colab VM was not tested.

**Origin.** T363-C6-1 and T363-C6-3 are older than cycle 5. T363-C6-2 is in a line that cycle 5 added; before it, the same run was silent too.

**Pattern.** Cycles 1, 2, 4, 5 and 6 each found a case of one question in this file: whose VM has this name now. Each fix was right for its case. A lasting fix replaces the mechanism: under a shared name, stop only endpoints that this run has recorded as its own.

**Cleanups**: none new. The advisory of cycle 4 about "already stopped" stands.

**Mutations, cycle 5's fixes.** Run during the fix, in two rounds; the suite was green again after.

- mutation-proven: the claim always given up → `a run keeps its claim on the VM it made when another VM takes the name while it connects` → covered
- mutation-proven: the notice put back to the name → `the stop command a run prints names the VM it used, whoever has the session name by then` → covered
- mutation-proven: the guard for an unknown endpoint removed → `a run that could not tell which VM it made does not stop another by the name` → covered
- mutation-proven: an ended VM still counted as up → `a kept VM that ended while the run connected is not reported as running` → covered

---

## Regression Testing

`tests/test-remote-runner.test.js` passes. The fast gate for this commit ran through `npm run test:remote` itself.

---

## Test Artifacts

```bash
CI=true command node --test tests/test-colab-runner.test.js tests/test-remote-runner.test.js   # 98 pass, 0 fail
command npm run lint:shell      # 157 scripts, clean
command npm run format:check    # exit 0
command npm run lint:secrets    # exit 0
command npm run test:remote     # ci:fast, on the tree committed as this head: 9791 tests, 9788 pass, 0 fail, 3 skipped
```

`npm run validate -- skills/…` not run: no skill changed. Coverage is not measured for shell scripts.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium and two low findings, none high.
**Quality Score**: 90/100
**Deployment Recommendation**: CONDITIONAL on the open findings
**Next Steps**: this was gate 6 of 6, so the loop stops here. The owner accepts the residual or grants more cycles.
