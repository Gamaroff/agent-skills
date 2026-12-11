# Bug Report: Task 363 - A changed endpoint claims another run's VM

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Ready for QA
**Found By**: QA Engineer (code review CR-2)
**Date Found**: 2026-12-11

## Description

After it connects, a run on a kept or attached session compares the session's endpoint with the one it read before. A difference is taken to mean that the CLI made a new VM for this connection, and the run stops that VM. A second cause gives the same difference: another run created its own VM under the same name.

## Steps to Reproduce

1. With no session running, start two `--keep` runs on one branch at nearly the same time.
2. Both find no session and both call `colab new` with the same name. The second entry replaces the first in the CLI's store.
3. The first run connects and then reads the second run's endpoint.

## Expected Behavior

A run stops only a VM that it created.

## Actual Behavior

The first run stops the second run's VM. Its own VM is left running with no name, listed as `[?]`.

## Impact

One run is killed and one VM keeps using compute units with no printed stop command.

## Recommendation

Let one run at a time find or create a shared session, and claim a new VM only when this run's own connection log shows that it was created.

## Developer Fix Cycle

### Iteration 1 (2026-12-11)

**Root cause**: a changed endpoint has two causes, and the run acted as if there were one. Nothing stopped two runs from creating the same name at once.

**Fix** (`scripts/colab/run.sh`):

- `lock_session_name` lets one run at a time find or create a session with a fixed name. It is held until the run has the VM, so the run that made a VM cannot lose it to the next one.
- After a changed endpoint, the run stops the VM only when its own connection log holds the CLI's `Creating runtime` line. Otherwise it leaves the VM running and prints the stop command.

**Known limit**: the name lock needs `flock` on the local machine. macOS has none, and there the runs are not serialised (said in `docs/contributing/testing-colab.md`).

**Tests** (`tests/test-colab-runner.test.js`, each red with its fix reverted):

- `two runs that start together on one new name make one VM, and the run that made it keeps it`
- `a VM another run made in place of an expired session is left running, and named`

**To verify**: run those tests.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 1 |
| 2026-12-11 | In Progress | qa-fix | Root cause found |
| 2026-12-11 | Ready for QA | qa-fix | Name lock, and a claim only on this run's own log; tests added |
