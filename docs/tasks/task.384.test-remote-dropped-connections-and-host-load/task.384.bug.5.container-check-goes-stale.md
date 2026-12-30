# Bug Report: Task 384 - The container check goes stale during the load wait

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

`scripts/remote-test/run.sh` checks for the branch's container, then may wait up to
`TEST_REMOTE_LOAD_WAIT_MIN` for the host, then takes the lock and syncs. It does not check again.

## Steps to Reproduce

1. Fake `ssh`: the first load reading is busy, and a container appears during the wait.
2. Run `run.sh`.

## Expected Behavior

The run is refused before any sync.

## Actual Behavior

The run takes the lock and calls `rsync` (with `--delete`) under the running container.

## Impact

A running test run's tree can be rewritten.

## Recommendation

Run the container check after the load wait, once the lock is held.

## Developer Fix Cycle

### Iteration 1 — 2026-12-30

**Fix**: the check before the load wait stays, so a taken name is refused at once. The run asks
again once it holds the lock, and refuses before any sync; the lock is given back.

**Files**: `scripts/remote-test/run.sh`, `tests/test-remote-runner.test.js`,
`docs/contributing/testing-remote.md`.

**Testing**: the new test (a container appears during the wait) fails with the second check off.
The lock test's `ssh` call count is 8, was 7. Success criterion #10 (time before the sync) is to be
measured again.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | Ready for QA | qa-fix | Fix in cycle 2 |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.3.test-remote-dropped-connections-and-host-load.md |
