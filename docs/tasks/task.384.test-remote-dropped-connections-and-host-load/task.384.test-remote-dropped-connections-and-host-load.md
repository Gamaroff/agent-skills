---
id: task.384
title: "test:remote survives dropped connections and host load"
type: task
description: "A dropped ssh connection no longer leaves an orphan container and a live lock on the LAN server, a busy host is reported as host-busy instead of a red verdict, and two load-sensitive tests stop false-failing under load."
tags: [test-remote, develop-task, develop-next, ci-tree-equivalence-tests, finalise, observation]
category: infrastructure
status: accepted
priority: Medium
created: 2026-12-15
updated: 2026-12-30
completed_date: 2026-12-30
assignee:
estimated_effort_hours: 16
github_issue: 1090
pr_number: 1115
---

# test:remote survives dropped connections and host load

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.384.review.1.test-remote-dropped-connections-and-host-load.md` implemented 2026-12-29

**GitHub Issue**: [#1090](https://github.com/Gamaroff/agent-skills/issues/1090)

---

## 1. Overview

`npm run test:remote` runs the suites on the shared LAN server. This task makes it survive the two things that turn its runs red or stuck without any code failure: a dropped ssh connection, and a host that another job has saturated. It also fixes two of the three tests whose verdict depends on machine load (the third did not reproduce), and has `/finalise` keep a record when a re-run clears a red outside the diff.

**Scope**: the runner (`scripts/remote-test/run.sh`, `scripts/remote-test/lockctl.sh`, one new server-side script), its guide (`docs/contributing/testing-remote.md`), one load-sensitive test file (`ci-tree-equivalence.test.mjs`) and the engine it tests (`ci-tree-equivalence.js`, signal handling only), and the one-re-run arm of `skills/finalise/SKILL.md` Step 6.

**Key deliverables**:

1. A run whose ssh client vanishes stops its container on the server by itself, within a bounded time.
2. A dead run from this laptop can be reclaimed (container and lock) in one command, and every refusal names that command.
3. The runner reads the host's load before a run and reports `host-busy` rather than starting on a saturated host. A red run prints the load at its start and end.
4. SEC-1 and SEC-1b no longer fail on a loaded host, and still fail on the defect each one guards. The push-held failure was not reproducible, so that test and its bound are unchanged.
5. A red cleared by `/finalise`'s one re-run leaves an observation, not only a DoD line.

---

## 2. Motivation

### Current Problems

1. **A dropped connection leaves work only a person can clear** (obs #201). On 2026-11-27 a run lost its connection mid-run ("No route to host", status 255). Its container stayed on the server and so did its lock, the next run refused, and both had to be removed by hand. The laptop-side kill on 255 (`scripts/remote-test/run.sh:344` *(`if [ "$STATUS" -eq 124 ] || … -eq 255 ]`)*) is itself an ssh call, so it cannot reach a host that just became unreachable.
2. **The recovery the tool names cannot help.** `lock_state` reads any container of the run's name as `live` (`scripts/remote-test/lockctl.sh:55` *(`[ -n "$c" ] && { echo live; return; }`)*), so `--unlock` answers 32 until the orphan exits, and then for a 10-minute margin. The container refusal (`run.sh:227` *(`Wait for it, or remove a stale one with: ssh $HOST docker rm -f $RUN_DIR`)*) names only the container, and the troubleshooting row (`docs/contributing/testing-remote.md:72`) names only `--unlock`.
3. **A busy host produces a red that reads as a code verdict** (obs #231). On 2026-12-04 the server ran at a load of 15–21 on 8 cores, and three gate runs went red with no code failure: an exit-124 timeout, a 26 s file over its 20 s budget (3.5 s alone), and a SIGKILL. Each cost 17–20 minutes, and the merge rule halted the run. The runner prints `uptime` (`run.sh:232`) but has no threshold and no result for "the host is busy".
4. **Three tests fail under load and pass alone.** SEC-1b (obs #197) gives a killed engine's child 20 × 50 ms = 1 s to die (`shared/resources/tests/ci-tree-equivalence.test.mjs:3649`). It false-failed on .249 and three times on hosted CI, once putting a red X on a release commit. Its sibling SEC-1 uses the same 1 s window (`:3580`). The push-held test (obs #189, `shared/resources/tests/push-policy.test.mjs:1519`) failed once in a fast gate at load ≈ 20 (139 s) and passed alone in 26 s.
5. **A red cleared by re-run leaves no trace outside one DoD file** (obs #223). `/finalise` Step 6 allows one re-run of a red outside the diff (`skills/finalise/SKILL.md:1728`), and records it only in that work item's DoD running summary. The lockctl atomicity red was cleared twice this way before anyone connected the two.

### Benefits

1. **No manual cleanup after a network drop**: the server stops the orphan itself, and a person who does want it gone sooner has one command.
2. **A red means the code**: a saturated host gives `host-busy`, not a 20-minute run that ends in a misleading red.
3. **Evidence stays with the result**: a red run says what the load was, so a reader can tell an environment failure from a code failure without asking.
4. **Fewer re-run-it-away reds**: two load-sensitive tests stop training readers to dismiss red gates, including the real ones (obs #189 Principle).
5. **Recurring flakes become visible**: each cleared red lands in the observation log, where a second occurrence is found by a scan, not by memory.

---

## 3. Technical Background

### Current Architecture

Every name below was grepped on `develop` at `7a6a97d2b`.

**The run and the dropped connection.**

- The container is started by one ssh command, `REMOTE_CMD` (`scripts/remote-test/run.sh:336`), which runs `docker run --rm --init --name $RUN_DIR … timeout -k 30s ${TIMEOUT_MIN}m bash scripts/remote-test/container.sh …`. The local side is `timeout --foreground -k 1m "$((TIMEOUT_MIN + 1))m" ssh … "$REMOTE_CMD"` (`run.sh:339`). No ssh keep-alive option is passed (`git grep -n ServerAlive -- scripts` returns nothing).
- On 124, 137 or 255 the laptop calls `kill_remote_container` (`run.sh:265` *(`ssh … "docker kill $RUN_DIR"`)*, called at `run.sh:346`). A test holds that: `tests/test-remote-runner.test.js:570` *("a dropped ssh session (255) kills the named container")*. That kill is a new ssh connection. When the host is unreachable it fails, and when the laptop process itself dies (power loss, SIGKILL) it never runs.
- On the server, `sshd` has no `ClientAliveInterval` or `TCPKeepAlive` line (`ssh ci@192.168.1.249 'grep -rhi "^ *ClientAlive\|^ *TCPKeepAlive" /etc/ssh/sshd_config /etc/ssh/sshd_config.d/'` → exit 1, no output, 2026-12-15). With the defaults, sshd notices a client that vanished without a FIN only through kernel TCP keep-alive, which is about two hours. Until then the remote shell, and `docker run` with it, keep running. **The observation's remedy, a `trap … HUP` around `docker run`, is therefore unverified**: a non-pty ssh command is not sent SIGHUP when its client vanishes, and sshd has not noticed yet anyway. Phase 2 measures this before it builds on it, and the design below does not depend on HUP.
- `server_ready` (`scripts/remote-test/server-lib.sh:12`) is the reachability probe.

**The lock and the refusals.**

- The lock is the file `~/RUN_DIR.lock/owner`, made with `ln` (`lockctl.sh:99`, bug 27). The owner file already records `start`, `timeout_min`, `token` and `owner` (`lockctl.sh:94`), and the owner value is already the laptop's short host name and pid: `"$(hostname -s …)/pid-$$"` (`run.sh:279`). The token is `host-pid-epoch` (`run.sh:239` *(`LOCK_TOKEN=`)*). So obs #201's "record the laptop's host and pid in it" is already done; what is missing is a reader that acts on it.
- `lock_state` (`lockctl.sh:44`) answers `live | stale | unknown`; a container of the run's name makes it `live` (`:55`). `unlock` (`lockctl.sh:120`) removes only a `stale` lock, exit 32 otherwise, 33 for an owner file that cannot be judged.
- Two refusals before the sync: a container of the run's name exists (`run.sh:220`–`229`, message at `:226`–`227`), and the lock is held (`run.sh:283`–`306`, messages at `:298`–`302`). Neither names a single command that clears a dead run.
- `release_lock` (`run.sh:244`) and `cleanup` (`run.sh:271`) run on every exit path of a live laptop process. They do not run after a SIGKILL or power loss, and their ssh fails while the host is unreachable.

**Host load.**

- `run.sh:231`–`232` prints `uptime` and `docker ps` before the lock is taken. Nothing reads the figure. The server has 8 cores (`nproc` on .249, 2026-12-15).
- The guide's host rule says "If the host is loaded, wait" (`docs/contributing/testing-remote.md:61`), which only a person reading the output can apply.
- Whole-file time budgets come from `fileBudgetMs()` (`shared/resources/spawn-budget.mjs:128`, default 20 s at `:42`); a busy host can push a file over it, as `tests/test-clean-checkout.test.js` did on 2026-12-04.

**The load-sensitive tests.**

- SEC-1b (`shared/resources/tests/ci-tree-equivalence.test.mjs:3598`) kills the engine and then waits `for (let i = 0; i < 20 && alive(pid); i += 1) await sleep(50)` (`:3649`) before asserting the child is dead. SEC-1 (`:3580`) uses the same 20 × 50 ms loop after a timed-out check. The file already imports `spawnBudget` and `loadSensitive` (`:33`) and has `CLI_BUDGET = spawnBudget("CI_TREE_EQ")` (`:40`).
- The push-held test (`push-policy.test.mjs:1519`) runs `shared/resources/push-held.sh` in fixtures through `heldIn` (`:1432`). `push-held.sh` bounds every local git question and the `push-policy.sh` call with `LOCAL_SECONDS=5` (`push-held.sh:48`, used at `:121` *(`local_git()`)* and `:187`–`188`). That constant has no test override, unlike `ASK_SECONDS` and `PUSH_SECONDS` (`:46`–`47`, `PUSH_HELD_SECONDS`). On a host at load 20, a real git call that overruns 5 s answers "the history could not be read (no answer in 5 s)" (`:126`), which is a different line from the one the test expects. **This is the leading hypothesis, not a measured cause**: the 2026-11-26 failure recorded the test and its time (`docs/tasks/task.329.git-name-probe-sink/task.329.qa.1.git-name-probe-sink.md:77`) but not the assertion message. Phase 4 reproduces it first.
- The test's own timeout cases need the 5 s bound to stay 5 s: a fake git that sleeps 25 s must answer "no answer in 5 s" (`push-policy.test.mjs:1591`–`1607`). A guard reads the bound literals: `push-policy.test.mjs:1872`–`1880` sums `bound("LOCAL_SECONDS=")` and the `PUSH_SECONDS=` literals.
- The load-sensitive marker is built by `loadSensitive()` (`spawn-budget.mjs:165`). Every file that carries it is listed in `docs/contributing/traps.md:174` § Load-sensitive tests, and `tests/load-sensitive-marker.test.js` holds the list and the code equal. `ci-tree-equivalence.test.mjs` is on that list (`traps.md:190`); `push-policy.test.mjs` is not.

**The lockctl atomicity red (obs #223).** Its cause, `mkdir` not being exclusive under uutils coreutils, was fixed by bug 27 (commit `694b58ab9`, 2026-12-11): `lockctl take` now wins by `ln` (`lockctl.sh:99`), and `tests/test-remote-runner.test.js:1277` holds it with a stand-in `mkdir` that always succeeds. That part of obs #223 is not in this task. What remains is its second ask: `/finalise`'s re-run arm (`skills/finalise/SKILL.md:1728`, engine call at `:1746`, `finalise-delta.js rerun-eligible`) records a cleared red only in the DoD running summary.

**Existing mechanisms this task extends, not duplicates** (obs #103):

- Laptop-side kill on 255 (`kill_remote_container`, `run.sh:265`) stays. The server-side watchdog (Phase 2) sits beside it: the laptop kill is the fast path when the host is reachable, the watchdog covers the case the laptop cannot reach.
- `--unlock` (`run.sh:194`, `lockctl.sh unlock`) stays as it is, the safe remover of a stale lock. `--reclaim` (Phase 3) sits beside it for the one case `--unlock` refuses by design: a lock whose run is dead but whose container is still running.
- `spawnBudget` (`spawn-budget.mjs:90`) is the existing tunable time budget; the SEC-1/SEC-1b deadlines derive from it rather than adding a new constant.
- `observation-log.js write` (`shared/resources/observation-log.js`, the only writer of the log) is the writer Phase 5 calls. Nothing new writes the log directly.

### Target Architecture

- **Server-side watchdog.** The container is started by a new tracked script, `scripts/remote-test/remote-run.sh`, which travels with the sync like `container.sh`. It starts `docker run` and a watcher. The watcher reads heartbeat lines from the ssh session's stdin, which the laptop writes every 30 s. On EOF or on no heartbeat for `TEST_REMOTE_HEARTBEAT_S` (default 120 s) it runs `docker kill $RUN_DIR`. The laptop also passes `-o ServerAliveInterval=15 -o ServerAliveCountMax=4`, so its own ssh exits within about a minute of a silent drop and takes the 255 path at once. The exit status is still `docker run`'s.
- **Reclaim.** `npm run test:remote -- --reclaim` removes this branch's container and lock in one server call, only when the lock's owner names this laptop's host and its pid is not a live process here (or is a live process that started after the lock's `start`). A new `lockctl.sh reclaim` op does the server half and re-checks that the owner file did not change between the judgement and the removal, as `unlock` already does (`lockctl.sh:131`–`138`). The two pre-sync refusals name `--reclaim` when it applies, and both commands in one line when it does not; a lock that is already stale, with no container left, names `--unlock`.
- **Host load.** Before taking the lock, the runner reads the server's 1-minute load and core count in the probe it already makes. At or above `TEST_REMOTE_MAX_LOAD` (default: the core count), it re-samples every 60 s for up to `TEST_REMOTE_LOAD_WAIT_MIN` (default 10), then exits **75** with a line that starts `✗ host-busy:`, holding no lock and having synced nothing. On every non-zero exit after the run starts, it prints the load at the start and at the end. Each load read and container check is given 20 s; one that does not answer in that time is a busy host and shares the same wait. The container check runs again after the lock is taken, and at most three more waits are spent while the run holds the lock.
- **Tests.** SEC-1 and SEC-1b poll until a deadline derived from `CLI_BUDGET` rather than for a fixed 1 s; a child that never dies still fails, at the deadline. The push-held bound was to become overridable by the tests if its failure reproduced under load; it did not, so `push-held.sh` and `push-policy.test.mjs` are unchanged.
- **Cleared reds are logged.** After a green second attempt, `/finalise` Step 6 writes one observation through `observation-log.js write` when the observation workspace resolves, unless an open entry already names the same test file. Where the workspace does not resolve, the DoD says so and nothing else changes.

### Important Clarifications

- **Category of obs #201's claims.** Two parts of the observation are narrower on `develop` than written: the laptop does kill the container on 255 (`run.sh:344`–`346`), and the owner file already records host and pid (`run.sh:279`). The task keeps what is still true: the laptop kill cannot reach an unreachable host and never runs after a laptop crash, and nothing reads the host and pid.
- **`develop-next`'s handling of `host-busy` is out of scope.** No shipped skill invokes `test:remote` (`git grep -n "test:remote" -- 'skills/*/SKILL.md' 'shared/resources/*.md'` returns nothing); it reaches `develop-next` only through this repository's own `qualityGateCommand` choice. The runner's own bounded wait is the fix; a skill-level "wait or ask" on exit 75 is a follow-up if the wait proves too short.
- **No sshd change.** The host is shared and the host rules forbid global changes; the watchdog needs no root and no sshd configuration.

---

## 4. Scope

### In Scope

✅ **Dropped connection**: server-side watchdog script, ssh keep-alive options, the existing 255 path kept.
✅ **Reclaim**: `--reclaim` flag, `lockctl.sh reclaim` op, both pre-sync refusals and the guide's troubleshooting rows.
✅ **Host load**: pre-run load threshold with bounded wait and exit 75 `host-busy`; start/end load on a red run.
✅ **Load-sensitive tests**: SEC-1 and SEC-1b deadlines; the push-held reproduction attempt (not reproducible, so no change).
✅ **CI-equivalence signals** (added in the QA loop, bug 12): the engine installs its signal handlers before it starts its command, held by the SEC-1c tests.
✅ **Cleared-red record**: `/finalise` Step 6 writes one observation after a green second attempt.
✅ **Docs**: `docs/contributing/testing-remote.md`, `docs/contributing/traps.md` (only if the marker list changes), `CHANGELOG.md`.

### Out of Scope

❌ **The lockctl atomicity defect** — fixed by bug 27 (`694b58ab9`).
❌ **sshd configuration on .249** — a shared host; the watchdog needs none.
❌ **`develop-next` treating exit 75 as "wait or ask"** — see Clarifications.
❌ **A cross-branch load lock** — the lock stays per branch; two branches can still load the host together. The threshold is the only cross-run guard.
❌ **`test:colab`** — a separate route with its own VM lifecycle.
❌ **Repairing obs #201's empty `skill:` item** — task 385 (obs-log writer defect #257).

---

## 5. Breaking Changes

None to an API or a setting. `test:remote` is a repository-local developer route, not shipped in any skill. One shipped file changed: the CI-equivalence engine (`ci-tree-equivalence.js`, bundled into the skills that use it) now takes signals before it starts its command, so a `SIGTERM` or `SIGINT` in that moment no longer leaves the command running. No call changes.

Two behaviour changes a user of the route will notice:

- **A run can now exit 75 before it starts** when the host is busy. Migration: none needed; the message names the load, the threshold and `TEST_REMOTE_MAX_LOAD` to override it.
- **The container is started by `scripts/remote-test/remote-run.sh`** rather than by an inline command string. A run from an older checkout of a branch syncs its own copy of the scripts, so mixed versions on one server do not interact.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.384.plan.test-remote-dropped-connections-and-host-load.md](task.384.plan.test-remote-dropped-connections-and-host-load.md)

### Phase 1: Host load threshold and load evidence

**Risk Level**: Low

**Files**:
- `scripts/remote-test/run.sh`
- `tests/test-remote-runner.test.js`

**Changes**:
- [x] Replace the `uptime` print (`run.sh:231`–`232`) with a sample of `/proc/loadavg` and `nproc` in the same ssh call, still printed for the reader.
- [x] At or above `TEST_REMOTE_MAX_LOAD` (default `nproc`), re-sample every 60 s up to `TEST_REMOTE_LOAD_WAIT_MIN` (default 10); then exit 75 with `✗ host-busy: load {L} on {N} cores, at or above {T} for {W}m; nothing was synced. Wait, or set TEST_REMOTE_MAX_LOAD.` The check runs before the lock take, so a busy exit holds no lock.
- [x] A sample that cannot be read is reported and does not block a run that has not had to wait (the route already proved the host reachable). A read the 20 s bound ends, or one that fails after a busy reading, is waited for. Known limit (C6-CR-1): after a container-check wait, a read that fails for another reason is waited for too.
- [x] *(Added in the QA loop.)* The container check has the same 20 s bound, is waited for as a busy host, and runs again after the lock is taken, with at most three more waits.
- [x] After the run, on any non-zero status, print `host load at start: …` and `host load at end: …` (the end sample is best-effort: a dropped host prints `unreadable`).
- [x] Stub tests: load below, at and above the threshold; wait then clear; wait then give up; unreadable sample; red run prints both loads; green run does not.

**Dependencies**: None.

---

### Phase 2: Server-side watchdog for a vanished client

**Risk Level**: Medium

**Files**:
- `scripts/remote-test/remote-run.sh` (new)
- `scripts/remote-test/run.sh`
- `tests/test-remote-runner.test.js`

**Changes**:
- [x] *(Measured 2026-12-29, after the code: the server saw nothing until the 120 s window expired; container gone 105 s after the freeze.)* First, measure on .249 what the remote side sees when the client goes silent: start a run, `kill -STOP` the local ssh, and record whether the remote shell gets HUP, EOF or nothing, and for how long. Record the commands and the result in the QA report. Proceed with the heartbeat design whatever the answer; the measurement sets the default for `TEST_REMOTE_HEARTBEAT_S`.
- [x] Add `remote-run.sh RUN_DIR IMAGE TIMEOUT_MIN HEARTBEAT_S SCRIPT...`: validate its arguments as `lockctl.sh` does, refuse a `HEARTBEAT_S` under 60 in `run.sh` (at or below the 30 s send interval it kills healthy runs), start `docker run` (the arguments of today's `REMOTE_CMD`, unchanged) in the background, start a watcher on stdin, and on EOF or a missed heartbeat run `docker kill RUN_DIR`. Exit with `docker run`'s status.
- [x] In `run.sh`, feed the ssh session a heartbeat line every 30 s, pass `-o ServerAliveInterval=15 -o ServerAliveCountMax=4`, and call `remote-run.sh` in place of the inline `REMOTE_CMD`. Keep the 124/137/255 laptop-side kill.
- [x] Tests run `remote-run.sh` locally with a fake `docker` on PATH: stdin closed → `docker kill` called; heartbeats stop → `docker kill` within the window; heartbeats continue → no kill, and the script exits with the fake `docker run`'s status; `docker kill` is still called when nobody reads the script's stderr.
- [x] Update the runner tests the move breaks: the stub `ssh` case and every `container.sh` lookup follow the new remote command, and the docker-flag and `timeout -k 30s` assertions move to the `remote-run.sh` cases (the list is in the plan).

**Dependencies**: None (independent of Phase 1).

---

### Phase 3: Reclaim a dead run from this laptop

**Risk Level**: Medium

**Files**:
- `scripts/remote-test/lockctl.sh`
- `scripts/remote-test/run.sh`
- `docs/contributing/testing-remote.md`
- `tests/test-remote-runner.test.js`

**Changes**:
- [x] `lockctl.sh reclaim RUN_DIR SEEN_TOKEN`: refuse (new exit code) unless the owner file's token equals `SEEN_TOKEN`; then `docker rm -f RUN_DIR` and `drop_lock`, re-checking the owner file between the two as `unlock` does at `lockctl.sh:131`–`138`. If the container is still there after `docker rm -f`, or docker cannot be read, keep the lock and exit 21: never report a reclaim that did not happen.
- [x] `run.sh --reclaim` (stands alone, like `--unlock`): read the owner via `lockctl take`'s describe output or a read-only `describe` op, and proceed only when the owner's host equals this host's name, sanitised the same way the owner string is (`tr`, which turns the trailing newline into `-`) and its pid is not live here (or is live and started after the lock's `start`). Otherwise refuse and say which condition failed.
- [x] Both pre-sync refusals (`run.sh:226`–`227` and `:298`–`302`) name `npm run test:remote -- --reclaim` when the owner is this host with a dead pid, and otherwise name both manual commands (container and lock) in one line; a stale lock names `--unlock`.
- [x] Guide: a `--reclaim` option row, step 4's "What the lock does not hold" paragraph, and troubleshooting rows for the container refusal and the dead-owner lock.
- [x] Tests: a lock from this host with a dead pid is reclaimed (container and lock gone); a lock from another host is refused; a lock from this host with a live pid is refused; a lock whose token changed between read and remove is left alone.

**Dependencies**: Phase 2 (the refusal text and the guide describe the watchdog).

---

### Phase 4: Load-sensitive tests

**Risk Level**: Low

**Files**:
- `shared/resources/tests/ci-tree-equivalence.test.mjs`
- `shared/resources/tests/push-policy.test.mjs`
- `shared/resources/push-held.sh`
- `docs/contributing/traps.md` (only if `push-policy.test.mjs` gains the marker)

**Changes**:
- [x] SEC-1 (`:3616`) and SEC-1b (`:3659`): poll `alive(pid)` every 50 ms until a deadline of `min(CLI_BUDGET.timeoutMs, 15000)` ms rather than 20 iterations. Keep the assertion and its message.
- [x] *(Run 2026-12-29: not reproduced, 20/20 passes at load 13.6–21.1.)* push-held: reproduce the failure under load first (the test in a loop beside a CPU load at about 2.5× the core count, on .249), and record the failing assertion's message in the QA report.
- [x] *(Not triggered: nothing was reproduced, so `push-held.sh` is unchanged.)* If the reproduced message is the `no answer in 5 s` line: read `LOCAL_SECONDS` from `PUSH_HELD_LOCAL_SECONDS` when set (as `push-held.sh:46`–`47` read `PUSH_HELD_SECONDS`), keep the default literal `LOCAL_SECONDS=5` so the bound guard at `push-policy.test.mjs:1872`–`1880` still reads it, and have `heldIn` pass a generous value everywhere except the two timeout cases at `:1591`–`1607`, which keep 5 s.
- [x] *(Not triggered, for the same reason.)* If the reproduced message is something else, fix that dependency instead and say so in the implementation report. If a timing dependence remains after the fix, wrap its message with `loadSensitive()` and add the file to `traps.md` § Load-sensitive tests.

**Dependencies**: None.

---

### Phase 5: Record a red that a re-run cleared

**Risk Level**: Low

**Files**:
- `skills/finalise/SKILL.md` (canonical source; bundled copies regenerate)
- `evals/shared/tests/finalise-cleared-red-observation.test.mjs` (new)

**Changes**:
- [x] After "Accept only on a green second attempt" (`skills/finalise/SKILL.md:1784`), add one block, run for each failing test file: resolve the observation workspace (`source … resolve-observation-workspace.sh || …`); on success, `observation-log.js scan --json` and skip when an `open` or `parked` entry's title already names the file; else `observation-log.js write` with title `CI red cleared by one re-run: {test file}` and a body that holds the CI re-run line, the run id and the head. On `possible-duplicate` (two such titles overlap), re-run the write with `--not-duplicate-of` the candidates, which the scan has shown do not name this file.
- [x] Where the workspace does not resolve, or the write does not answer `ok`, the DoD running summary says `observation not logged: {reason}` and acceptance proceeds unchanged.
- [x] `npm run bundle` for the finalise closure; confirm the bundler's `closure M (±K)` line names only the observation-log engine and its resolver.
- [x] Test: the block, run against a scratch workspace outside `/tmp` (the resolver refuses `/tmp`), writes one entry; run again with that entry open, writes none; a second test file writes a second entry; with a refused workspace, writes none and prints the reason.

**Dependencies**: None.

---

### Phase 6: Docs and changelog

**Risk Level**: Low

**Files**:
- `docs/contributing/testing-remote.md`
- `CHANGELOG.md`

**Changes**:
- [x] Guide step 5 (`:46`) describes the watchdog; host rule `:61` describes the threshold and exit 75; a troubleshooting row for `host-busy`.
- [x] `CHANGELOG.md` `[Unreleased]` entry naming task 384 and observations #189, #197, #201, #223, #231.

**Dependencies**: Phases 1–5.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `scripts/remote-test/run.sh` - load threshold and evidence, heartbeat and keep-alive, `--reclaim`, refusal text
2. ✅ `scripts/remote-test/lockctl.sh` - `reclaim` op and its exit codes in the header
3. ➖ `shared/resources/push-held.sh` - not changed: Phase 4's reproduction did not name it
4. ✅ `skills/finalise/SKILL.md` - Step 6 cleared-red observation block
- ✅ `shared/resources/ci-tree-equivalence.js` - signal handlers before the check starts (added in the QA loop, bug 12)

### Files to Create

5. ✅ `scripts/remote-test/remote-run.sh` - server-side launcher with the heartbeat watchdog

### Files to Modify (Tests)

6. ✅ `tests/test-remote-runner.test.js` - Phases 1, 2, 3
7. ✅ `shared/resources/tests/ci-tree-equivalence.test.mjs` - SEC-1, SEC-1b deadlines; the SEC-1c signal tests
8. ➖ `shared/resources/tests/push-policy.test.mjs` - not changed: the failure did not reproduce
9. ✅ `evals/shared/tests/finalise-cleared-red-observation.test.mjs` (new) - the Phase 5 block, run from its fence, as `evals/shared/tests/finalise-bug-mode.test.mjs` runs finalise fences

### Files to Modify (Documentation)

10. ✅ `docs/contributing/testing-remote.md` - options, step 4, step 5, host rules, troubleshooting
11. ✅ `docs/contributing/traps.md` - `tests/test-remote-runner.test.js` joins the load-sensitive list
12. ✅ `CHANGELOG.md` - `[Unreleased]`

### Generated

13. ✅ `skills/*/references/` copies regenerated by `npm run bundle` after the finalise and `ci-tree-equivalence.js` changes

---

## 8. Testing Strategy

### Unit Tests

**Scope**: `run.sh`, `lockctl.sh` and `remote-run.sh` against the stub `ssh`, `docker` and `rsync` the runner suite already uses (`tests/test-remote-runner.test.js:42` *(`makeStubs`)*, `:1169` *(`makeCtl`)*).

**Actions**:
- [x] Load threshold: below, at, above; wait-then-clear; wait-then-give-up (exit 75, no `take` call, no rsync call); unreadable sample.
- [x] Red run prints start and end load; green run prints neither.
- [x] `remote-run.sh`: stdin EOF → kill; heartbeat stops → kill within the window; heartbeats continue → no kill; exit status passes through.
- [x] `reclaim`: same host, dead pid → reclaimed; other host → refused; same host, live pid → refused; token changed → left alone.
- [x] Refusal text names `--reclaim` only when it would succeed.

**Command**: `command node --test tests/test-remote-runner.test.js`

### Integration Tests

**Scope**: one real run on .249 per behaviour that the stubs cannot show.

**Actions**:
- [x] Start a run, `kill -STOP` the local ssh, and confirm the container is gone from `docker ps` within the heartbeat window plus one minute. Record the commands, timings and `docker ps` output in the QA report.
- [x] Start a run, `kill -9` the local `run.sh` and its ssh, then run `npm run test:remote -- --reclaim` and confirm the container and the lock are gone and the next run starts.

### Load-sensitive tests

**Scope**: SEC-1, SEC-1b and push-held under load.

**Actions**:
- [x] Each test run 20 times on .249 beside a CPU load of about 2.5× the core count, with `uptime` beside each run; report passes, failures and outliers (none dropped). Record in the QA report.
- [x] *(SEC-1b half done, red at its deadline (QA report 6). The push-held half does not apply: nothing was reproduced, so there is no change to mutate, and criterion #8 was amended on 2026-12-30.)* Mutation: make the engine leave its child alive (skip the group kill) → SEC-1b fails at its deadline. Make the test's bound mutation (`PUSH_HELD_LOCAL_SECONDS` ignored) → the push-held test fails under the same load.

### Mutation list (each must turn a named test red)

- [x] Delete the watcher's `docker kill` in `remote-run.sh` → the stdin-EOF test fails. This is the only test that defeats the laptop-side 255 kill, so it is the one that proves the server-side layer stands alone (obs #154).
- [x] Remove the token re-check in `lockctl.sh reclaim` → the token-changed test fails.
- [x] Drop the host comparison in `--reclaim` → the other-host test fails.
- [x] Treat "at the threshold" as below → the at-threshold test fails.
- [x] Remove the Phase 5 open-entry check → the second-run test writes a duplicate and fails.

### Consumer Tests

**Scope**: `/finalise` Step 6 is shipped; the bundled copies must match. `npm run bundle:check` and `npm run validate -- skills/finalise/`.

---

## 9. Success Criteria

### Functional

- [x] With the host's 1-minute load at or above `TEST_REMOTE_MAX_LOAD`, after the wait, `npm run test:remote` exits 75, prints a line starting `✗ host-busy:`, and makes no lock `take` call and no rsync call (Phase 1 adds the branch; stub test).
- [x] A red run prints `host load at start:` and `host load at end:`; a green run prints neither (Phase 1).
- [x] With the ssh client silenced (`kill -STOP`), the run's container is gone from `docker ps` on .249 within `TEST_REMOTE_HEARTBEAT_S` + 60 s, with no laptop action (Phase 2). Measured once on .249 and recorded in the QA report.
- [x] `remote-run.sh` with its stdin closed calls `docker kill RUN_DIR`; with heartbeats arriving it does not, and it exits with `docker run`'s status (Phase 2; stub test).
- [x] `npm run test:remote -- --reclaim` removes this branch's container and lock in one command when the owner is this host with a dead pid, and refuses, removing nothing, for another host or a live pid (Phase 3).
- [x] The container refusal and the lock refusal each name `--reclaim` when it would succeed. Otherwise they name both manual commands in one line, except a lock refusal for a stale lock (no container left), which names `--unlock` (Phase 3). Amended 2026-12-30, approved by Lorien Gamaroff.
- [x] SEC-1 and SEC-1b each pass 20 of 20 runs on .249 at a load of at least 2× the core count, and each still fails when the engine leaves its child alive (Phase 4). Runs, loads and the mutation result recorded in the QA report.
- [x] The push-held test's under-load failure was not reproducible, so its guard is kept as it was: `push-held.sh` and `push-policy.test.mjs` are unchanged (Phase 4). The attempts, their loads and their results are recorded in the QA reports. Amended 2026-12-30, approved by Lorien Gamaroff.
  Evidence: 20/20 at load 13.6–21.1 and 20/20 at load 3.8–35.2 beside a full run (QA report 1); one run on one core at load 101.7 passed in 383 s (QA report 2).
- [x] After a green second attempt, `/finalise` Step 6 writes exactly one observation naming the failing test file, writes none when an open entry already names it, and records `observation not logged: {reason}` when the workspace does not resolve (Phase 5).

### Performance

- [x] A run on an idle host spends no more than 5 s longer before its sync than today. Measured as the median of five runs each way on .249, interleaved, with `uptime` beside each; recorded in the QA report.
- [x] The heartbeat adds no failed runs: five consecutive full `ci:fast` runs on .249 with the watchdog in place finish with the same status as without it. Recorded in the QA report.
  Evidence: runs 4–8 passed. Runs 1 and 3 hit the 30-minute limit while other work loaded the server (obs #285).
  Retaken on `780bc1209` after the QA fixes: five runs, all exit 0 (QA report 6).
- [x] SEC-1 and SEC-1b on an idle laptop take no longer than today's 0.3–0.4 s each (the deadline is a ceiling, not a wait).
  Evidence: same as `develop`: SEC-1 1.06 s on both, its own timeout; SEC-1b 0.2–0.3 s.

### Code Quality

- [x] `npm run test:remote` (`ci:fast`) passes.
- [x] `npm run lint:shell` passes, including the new `remote-run.sh` (picked up by `git ls-files '*.sh'` in `scripts/lint-shell.sh:38`).
- [x] `npm run bundle:check` reports 0 problems, and `npm run validate -- skills/finalise/` passes.
- [x] `tests/load-sensitive-marker.test.js` passes (the traps list and the marker usage agree).
- [x] Each mutation in § 8 turns its named test red; recorded in the QA report.

### Migration

- [x] `docs/contributing/testing-remote.md` describes `--reclaim`, the watchdog, the load threshold, exit 75 and the new troubleshooting rows.
- [x] `CHANGELOG.md` `[Unreleased]` names task 384 and observations #189, #197, #201, #223, #231.
- [x] `docs/contributing/traps.md` § Load-sensitive tests lists `push-policy.test.mjs` if, and only if, it carries the marker.

---

## 10. Risk Assessment

### High Risk Areas

**1. The watchdog kills a live run**
- **Risk**: a heartbeat delayed by laptop load or a slow network trips the watcher and kills a healthy run.
- **Probability**: Low
- **Impact**: Major (a lost 20-minute gate run that reads as a failure)
- **Mitigation**: window of 120 s against a 30 s heartbeat (four missed beats); Phase 2's measurement sets the default; the kill prints `watchdog: no heartbeat for {N}s` on the server's output so the reason is not mistaken for a test failure.
- **Rollback**: set `TEST_REMOTE_HEARTBEAT_S` high, or revert Phase 2 alone.

### Medium Risk Areas

**1. Reclaim removes another run's lock**
- **Risk**: pid reuse on the laptop, or two clones of one branch on one laptop.
- **Probability**: Low
- **Impact**: Major
- **Mitigation**: compare the token as well as host and pid; treat a live pid as live unless it started after the lock's `start`; the server re-checks the token immediately before removal.
- **Rollback**: revert Phase 3; `--unlock` and the manual commands still work.

**2. The threshold blocks every run on a host that is always busy**
- **Risk**: the shared gaming PC sits above 8 for long periods.
- **Probability**: Medium
- **Impact**: Minor (a clear exit 75 instead of a misleading red)
- **Mitigation**: `TEST_REMOTE_MAX_LOAD` and `TEST_REMOTE_LOAD_WAIT_MIN` are overridable, and the message names them.

**3. The push-held cause is not the 5 s bound**
- **Risk**: the hypothesis in § 3 is wrong.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: Phase 4 reproduces first and fixes what the message names.

### Low Risk Areas

**1. Phase 5 writes noise to the log**
- **Risk**: a flaky test cleared often fills the log.
- **Mitigation**: one open entry per test file; later clears are skipped while it is open.

**2. Bundle closure drift**
- **Risk**: the finalise block makes the bundler copy more than the two observation-log files into finalise.
- **Mitigation**: Phase 5 checks the bundler's closure line; cite, do not depend, where only a mention is needed.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- A run on an idle host is killed by the watchdog.
- `--reclaim` removes a lock whose run was alive.
- `test:remote` exits 75 on a host whose load is below the threshold.

**Steps**:
1. `git revert` the phase's commit on `develop`.
2. Re-run `npm run test:remote` on an idle host and confirm it completes.
3. If a live run lost its lock, tell its owner; the run itself is not affected by a lost lock.

**Verification**: an idle-host run exits with the suite's status, and `ssh ci@192.168.1.249 docker ps` shows no stray `agent-skills-test-*` container.

### Partial Rollback (1-2 hours)

**When to Use**: one phase misbehaves and the others are sound. Phases 1, 2, 4 and 5 are independent; Phase 3 depends on Phase 2 only for its wording.

**Steps**:
1. Revert the one phase's commit.
2. Re-run `tests/test-remote-runner.test.js` and the affected test file.

### Forward Fix (< 4 hours)

**When to Use**: a default is wrong (heartbeat window, load threshold, test deadline). Change the default; each is one value.

### Rollback Triggers

**Critical (Immediate Rollback)**:
- A healthy run is killed or loses its lock.

**Non-Critical (Forward Fix)**:
- A default that is too strict or too loose.
- Message wording.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-30
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report

- **Full Report**: [task.384.qa.7](./task.384.qa.7.test-remote-dropped-connections-and-host-load.md)
- **Gate File**: [task.384.gate.7](./task.384.gate.7.test-remote-dropped-connections-and-host-load.yml)

### Test Coverage Summary

- **Tests Executed**: 130
- **Phases Verified**: 6/6
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings

All 20 criteria are met and no finding is open. One low limit is kept on the owner's direction
(C6-CR-1): after a slow container check, a load that cannot be read is waited for instead of passed
over.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

**QA**: gate 7 PASS, 100/100 ([QA report 7](./task.384.qa.7.test-remote-dropped-connections-and-host-load.md), [gate](./task.384.gate.7.test-remote-dropped-connections-and-host-load.yml))

✅ **Acceptance criteria:** 20 of 20 met
✅ **Tests and PR:** CI green on PR #1115 at `9c8fa5bed`; [PR review 2](./task.384.pr-review.2.test-remote-dropped-connections-and-host-load.md) APPROVE
✅ **Documentation:** CHANGELOG, `testing-remote.md`, `traps.md`
✅ **Security review:** 84 boundary probes, none reproduced, none escaped
⚠️ **Compliance review:** not applicable (developer test tooling)

**Detailed verification log:** [task.384.dod.1](./task.384.dod.1.test-remote-dropped-connections-and-host-load.md)

**Accepted on:** 2026-12-30

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — cut from observations #189, #197, #201, #223, #231 | create-task |
| 2026-12-29 | 1.1     | Review passed (9/10) — fixed the watchdog's stdin and kill order, the heartbeat delay, the broken runner tests, reclaim's false success, and the observation block's duplicate handling | review-task |
| 2026-12-29 |         | Status → ready-for-development | review-task |
| 2026-12-30 |         | Implemented — 15 files, about 45 tests; push-held flake not reproduced | develop |
| 2026-12-30 |         | QA gate FAIL (70/100) — 5 findings (1 high, 4 medium) | qa-task |
| 2026-12-30 |         | QA findings fixed — 5 of 5, cycle 1 | qa-fix |
| 2026-12-30 |         | QA gate CONCERNS (80/100) — 7 findings (6 medium, 1 low) | qa-task |
| 2026-12-30 |         | QA findings fixed — 5 of 7, cycle 2; criterion #8 amended (approved by Lorien Gamaroff); CI result and measurements still open | qa-fix |
| 2026-12-30 |         | QA gate CONCERNS (80/100) — 5 findings (3 medium, 2 low) | qa-task |
| 2026-12-30 |         | QA findings fixed — 3 of 5, cycle 3; CI result and measurements still open | qa-fix |
| 2026-12-30 |         | QA gate CONCERNS (90/100) — 2 findings (2 medium) | qa-task |
| 2026-12-30 |         | QA findings fixed — 1 of 2, cycle 4; measurements still open | qa-fix |
| 2026-12-30 |         | QA gate CONCERNS (90/100) — 2 findings (2 medium) | qa-task |
| 2026-12-30 |         | QA findings fixed — 2 of 2, cycle 5 (2 extra cycles granted); measurements to be taken again | qa-fix |
| 2026-12-30 |         | QA gate PASS (100/100) — 2 findings (2 low) | qa-task |
| 2026-12-30 |         | PR review findings fixed — 13 of 13, cycle 6; criterion #6 amended, approved by Lorien Gamaroff | qa-fix |
| 2026-12-30 |         | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-30 | 1.2 | DoD passed — accepted (PR #1115) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Host load threshold and load evidence
- [x] Load sample and threshold
- [x] Exit 75 `host-busy`
- [x] Start/end load on a red run
- [x] Tests

### Phase 2: Server-side watchdog
- [x] Measure the silent-client behaviour on .249
- [x] `remote-run.sh`
- [x] Heartbeat and keep-alive in `run.sh`
- [x] Tests

### Phase 3: Reclaim
- [x] `lockctl.sh reclaim`
- [x] `--reclaim`
- [x] Refusal text and guide
- [x] Tests

### Phase 4: Load-sensitive tests
- [x] SEC-1, SEC-1b deadlines
- [x] push-held reproduce, then fix *(not reproduced; no fix)*

### Phase 5: Cleared-red observation
- [x] Step 6 block
- [x] Bundle
- [x] Test

### Phase 6: Docs and changelog
- [x] Guide
- [x] CHANGELOG

---

## Implementation Summary

**Completed**: 2026-12-29

**Approach**: built from the reviewed plan. The server-side part is a new script, `scripts/remote-test/remote-run.sh`; the laptop side feeds it a line every 30 s. Live checks on the server changed three things the stub tests had passed: the watchdog now follows the container and not the `docker run` client, a runner killed alone stops its heartbeat, and a server that stops answering after a busy reading is still waited for.

**Testing Results** (server figures; the commands are in the implementation report):

- `ci:fast` on the server: 10204 pass, 0 fail, 3 skipped, five runs in a row. Two earlier runs hit the 30-minute limit on a loaded server.
- Runner suite: 101 pass.
- Frozen client: container gone after 105 s. Killed client: gone after 1 s; `--reclaim` removed the lock.
- Pre-sync overhead, median of five interleaved pairs: 0.00 s added.
- SEC-1 and SEC-1b: 20/20 at load about 21.5.

**Deferred work**:

- The `push-held` flake (observation #189) did not reproduce, so `push-held.sh` is unchanged. Success criterion #8 was amended on 2026-12-30 to record that.
- Known limit (C6-CR-1): after a container-check wait, a load that cannot be read for a reason other than the time bound is waited for, and the run can end 75.
- The 30-minute default limit is close to the suite's duration on the server (observation #285).
- `shared/resources/tests/finalise-gaps-path.test.mjs` was edited although the Files Summary did not list it: it picked the lock block by a string the new observation block also carries.

---

## References

- Observation #189 — push-policy push-held test fails under suite load and passes alone
- Observation #197 — SEC-1b post-kill liveness window (1s) false-fails under .249 load and blocks the merge gate
- Observation #201 — test:remote: a dropped ssh connection leaves a running container and a live lock only manual work can clear
- Observation #223 — lockctl atomicity test failed once in CI with two winners; cleared by re-run, not investigated
- Observation #231 — Shared LAN gate host saturated by another job turned three gate runs red with no code failure; the runner never checks load
- **Related Documentation**: `docs/contributing/testing-remote.md`, `docs/contributing/traps.md` § Load-sensitive tests
- **Related work**: task 295 (the route), task 296 (the lock), bug 27 (`ln` lock take), task 385 (obs-log writer defect #257)

---

## Notes

### Important Reminders

- The server is shared and is a gaming PC. Never prune Docker globally, never write to C:, never change sshd.
- Phase 2's measurement and Phase 4's reproduction come before the code they inform.
- Edit `skills/finalise/SKILL.md` and `shared/resources/push-held.sh`, never their bundled copies.

### Known Issues

**Open** (Non-blocking):
- ⚠️ obs #201's frontmatter `skill:` list holds one empty item; repaired by task 385, not here.

### Future Improvements

- `develop-next` could treat exit 75 from its quality gate as "wait or ask" rather than a HALT.
- A cross-branch load lock if the threshold alone proves too coarse.

---

**Status:** Accepted

**Next Steps**:
1. Implement according to the implementation plan (`/develop-task`)
2. Mark checkboxes as completed
3. Hand off to QA when complete
4. QA will create:
   - QA Report: `task.384.qa.{N}.test-remote-dropped-connections-and-host-load.md`
   - Bug Reports (if needed): `task.384.bug.{N}.{name}.md`
   - Quality Gate: `task.384.gate.{N}.test-remote-dropped-connections-and-host-load.yml`
