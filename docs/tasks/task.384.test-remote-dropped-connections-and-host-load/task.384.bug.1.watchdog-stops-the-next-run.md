# Bug Report: Task 384 - An old run's watchdog can stop the next run's container

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-1
**Severity**: HIGH
**Priority**: P1
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

`scripts/remote-test/remote-run.sh` finds and stops its container by name. The name is the branch's,
so the next run on the same branch reuses it. The watcher's retry loop (up to 600 tries while the old
`docker run` client is alive) and the kill after `wait` both act on that name.

## Steps to Reproduce

1. Put a fake `docker` on `PATH`: `run` sleeps 8 s (a client that lingers), `ps` prints an id only once
   a marker file exists (the next run's container), `kill` succeeds only then and logs it.
2. Run `remote-run.sh agent-skills-test-x agent-skills-test:abc 1 1 ci:fast </dev/null`.
3. After 3 s create the marker file.

Result at `dc1af10a1`: the log reads `KILLED the next run's container (agent-skills-test-x)`.
Control: without the marker file, nothing is killed.

## Expected Behavior

A run stops only the container it started.

## Actual Behavior

It stops whatever container holds the branch's name.

## Impact

After a dropped session the laptop kills the old container and releases the lock. A new run started
while the old `docker run` client is still alive can be killed by the old watcher, and reads as a red
run.

## Recommendation

Record this run's own container id (`docker run --cidfile`, outside the synced tree) and act only on
that id.

## Developer Fix Cycle

### Iteration 1 — 2026-12-30

**Fix**: `remote-run.sh` starts the container with `--cidfile` in a `mktemp -d` directory and runs
`docker kill RUN_DIR` only while docker shows a container with that id. The kill stays by name, as
success criterion #4 says, so a window of milliseconds remains between the two docker calls.

**Files**: `scripts/remote-test/remote-run.sh`, `tests/test-remote-runner.test.js`.

**Testing**: two new tests (the next run's container is left; a container created after the client is
gone is still stopped), each red with its guard removed. Runner tests: 103 pass. Frozen client on
.249 with real docker: the container was gone after 114 s, the watchdog recorded it, no lock or
container was left.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.2.test-remote-dropped-connections-and-host-load.md |
