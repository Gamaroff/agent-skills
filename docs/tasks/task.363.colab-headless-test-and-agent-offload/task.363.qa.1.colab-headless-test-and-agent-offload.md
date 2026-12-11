# QA Report: Task 363 - Headless Colab CLI test and agent offload route (test:colab)

**Task**: [Link to task document](./task.363.colab-headless-test-and-agent-offload.md)
**Gate File**: [task.363.gate.1.colab-headless-test-and-agent-offload.yml](./task.363.gate.1.colab-headless-test-and-agent-offload.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-11
**Gate Status**: CONCERNS

---

## Executive Summary

The route does its job on live Colab VMs: green, red, parallel and warm runs all gave the right exit status and left no VM behind. The code review found three medium races that need two runs on one shared session, and QA found two gaps in the criteria record.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`, 22 of 22 plan boxes ticked
- [x] Tests passing
- [x] Breaking changes: none
- [x] PR #1061 open to `develop`

### Review Methodology

Direct tools, plus one read-only subagent for the diff review.

- Diff review: code review (whole branch diff). Reviewer time: 123 s (`duration_ms` 123251). It read the code and ran nothing.
- CI on a7305f22d338: pending
- Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` changed).
- Traceability: the task has no Success Criteria table; criteria are mapped below.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 0: Colab probe | PASS | Results below |
| 1: Shared sync helper | PASS | `scripts/lib/sync-worktree.sh`; the LAN runner sources it |
| 2: Bootstrap and library | PASS | Pinned and checked downloads; stamp written last |
| 3: Runner | CONCERNS | Works; races on a shared session (CR-1 to CR-3) |
| 4: Tests | PASS | 35 offline tests |
| 5: Docs | PASS | `testing-colab.md`, linked from `AGENTS.md` and the contributing index |

---

## Acceptance runs

Run on 2026-12-11 from the linked worktree, on the code later committed as `a7305f22d`, on Colab CPU VMs, with the owner's go-ahead.

| # | Command (`npm run test:colab -- …`) | Start → end (UTC) | Exit | Result |
| --- | --- | --- | --- | --- |
| 1 | `--run ci:fast` | 05:19:54 → 05:45:57 | 0 | 9777 tests: 9775 pass, 0 fail, 2 skipped. VM stopped |
| 2 | `--run eval:develop-next`, with a temporary failing test added | 05:45:59 → 05:48:28 | 1 | 1 fail of 247: `1001 !== 0`. VM stopped |
| 3a | `--colab-config a.json --session t363-a --run validate:all` | 05:48:30 → 05:51:18 | 0 | 129 skills passed. VM stopped |
| 3b | `--colab-config b.json --session t363-b --run eval:all`, at the same time as 3a | 05:48:30 → 05:51:27 | 0 | All scenarios passed. VM stopped |
| 4a | `--keep --run validate:all` | 05:51:30 → 05:54:21 | 0 | VM left running; its stop command printed |
| 4b | `--keep --run eval:all`, same VM | 05:54:23 → 05:54:57 | 0 | Bootstrap and `npm ci` skipped |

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

53 samples, 30 s apart, during run 1: 0 local `node --test` processes in each. 1-minute load: average 1.4, peak 4.17. The samples did not list the other processes, so "only transport processes" is **not recorded** (T363-QA-2).

### Criterion 14: fault injection

Each mutation was edited in and back; the suite was green again after each.

- mutation-proven: the `--run` name check removed → `bad arguments exit 2 before any colab, ssh or rsync call` → covered
- mutation-proven: the final `exit "$STATUS"` replaced with `exit 0` → 5 red, among them `a plain run creates a VM, runs the suite, stops the VM and exits with the suite's status` → covered
- mutation-proven: an attached session always stopped → 2 red, among them `an existing session is not created, and is stopped only with --stop` → covered
- mutation-proven: the "still running" notice limited to a finished suite → `a run that ends early and leaves its VM running says how to stop it` → covered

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

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Throwaway green run | PASS | Acceptance runs, criterion 1 |
| 2 | Red runs stay red and clean up | PASS | Acceptance runs, criterion 2 |
| 3 | Shell and awk parity | PASS | Acceptance runs, criterion 3 |
| 4 | Argument and key guards | PASS | Tests: `bad arguments exit 2 …`, `only an RSA key, no key …`, `TEST_LOCAL=1 runs each script here …`; probes below |
| 5 | Parallel isolation | PASS | Acceptance runs, criterion 5; test `--colab-config reaches every session call …` |
| 6 | Overlapping runs are safe | CONCERNS | The stated tests pass; CR-1 and CR-3 are the window they do not cover |
| 7 | No VM without an owner | CONCERNS | The stated tests pass; CR-2 is another run's VM |
| 8 | LAN runner regression-free | CONCERNS | Suite green; the wording changed without an approver (T363-QA-1) |
| 9 | Warm session skips setup | PASS | Acceptance runs, criterion 9 |
| 10 | Laptop does transport only | CONCERNS | Part recorded (T363-QA-2) |
| 11 | ShellCheck and file ceiling | PASS | `npm run lint:shell`: 157 source scripts, clean; ceiling 200 |
| 12 | `format:check`, `test`, `eval:all`, `lint:secrets` | PASS | `format:check` and `lint:secrets` run now, exit 0; `ci:fast` and `eval:all` exit 0 on Colab |
| 13 | No new temp-leak entries | PASS | `tests/tmp-leak-ratchet.json` is not in the diff; the ratchet passed in run 1 |
| 14 | Three mutations | PASS | Acceptance runs, criterion 14 |
| 15 | Changelog | PASS | `changelog-cites.sh`: cites (task 363) |
| 16 | Guide written and linked | PASS | `docs/contributing/testing-colab.md`; links in `AGENTS.md` and the contributing index |
| 17 | Standalone bootstrap CLI | PASS | Tests: `the bootstrap survives children that read stdin …`, `the bootstrap refuses an unknown argument …` |

criteria-drift: drift (base: reviewed-blob). Criterion #8 reworded, not approved.

---

## Breaking Changes Validation

None. `npm run test:remote` keeps its arguments and output; its tests pass.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (5)

- **T363-CR-1, T363-CR-3**: the tree sync and the `--stop` decision happen before this run holds a lock on the VM. Bug report: [task.363.bug.1.shared-session-work-outside-the-lock.md](./task.363.bug.1.shared-session-work-outside-the-lock.md)
- **T363-CR-2**: a run can stop a VM that another run created under the same name. Bug report: [task.363.bug.2.changed-endpoint-claims-another-runs-vm.md](./task.363.bug.2.changed-endpoint-claims-another-runs-vm.md)
- **T363-QA-1**: criterion #8 reworded without an approver. A document gap, so no bug file.
- **T363-QA-2**: criterion #10 recorded in part. An evidence gap, so no bug file.

### LOW Severity Issues (2)

- **T363-CR-4**: a script's own exit 75 is reported as a busy session.
- **T363-CR-5**: a signal during the sync waits for the current `rsync`.

---

## NFR Assessment

### Performance — PASS

A warm run took 34 s. `ci:fast` used about 23 of its 30 minutes, so the margin is thin.

### Reliability — CONCERNS

Two runs on one shared session can harm each other (CR-1 to CR-3).

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 50 (run record: `task.363.qa.1.security.run.json`), escaped: 0

### Maintainability — PASS

One sync helper for both routes. ShellCheck and Prettier clean.

---

## Code Review

**Boundary**: true (criteria signal: "refused", "is refused"). The `--run` and `--session` guards were probed through `run.sh` itself, with `--help` after the value so that an accepted value ends the run at once: 28 and 22 executions under bash and zsh, all as required.

Other guards, not in the probe count: the minutes check (`base10`) could not be reached by an engine form with plain text input, and is held by `the limit defaults to 30m …` and `bad arguments exit 2 …`. The key check is held by `only an RSA key, no key …`.

**Correctness bugs (5), all from the reviewer, all promoted to the gate:**

- [medium/high] `scripts/colab/run.sh:360` — the sync runs outside the suite lock, so a second run can rewrite the tree under a live suite → hold one lock from before the sync (T363-CR-1)
- [medium/high] `scripts/colab/run.sh:323` — a changed endpoint is always claimed, also when another run made that VM → claim it only on evidence (T363-CR-2)
- [medium/high] `scripts/colab/run.sh:351` — `--stop` is armed before the run holds the VM → arm it under the lock (T363-CR-3)
- [low/high] `scripts/colab/run.sh:369` — status 75 has two meanings → signal the lock out of band (T363-CR-4)
- [low/high] `scripts/lib/sync-worktree.sh:39` — foreground `rsync` delays a signal → run it in the background and wait (T363-CR-5)

**Cleanups (1):**

- `scripts/colab/run.sh:135` — the `TEST_LOCAL` block and the default limits are copied from the LAN runner → share them (advisory)

---

## Regression Testing

`tests/test-remote-runner.test.js` passes. `npm run test:remote` with `ci:fast` and `eval:all` exited 0 from this worktree in Step 3, on the extracted helper.

---

## Test Artifacts

```bash
CI=true command node --test tests/test-colab-runner.test.js tests/test-remote-runner.test.js   # 84 pass, 0 fail
command npm run lint:shell      # 157 scripts, clean
command npm run format:check    # exit 0
command npm run lint:secrets    # clean
```

`npm run validate -- skills/…` not run: no skill changed. Coverage is not measured for shell scripts.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: five medium findings, none high.
**Quality Score**: 80/100
**Deployment Recommendation**: CONDITIONAL on the open findings
**Next Steps**: `/qa-fix`, then re-review.
