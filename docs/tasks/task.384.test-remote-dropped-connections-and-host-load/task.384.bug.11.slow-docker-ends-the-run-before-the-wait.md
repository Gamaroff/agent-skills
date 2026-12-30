# Bug Report: Task 384 - A slow docker daemon ends the run before the load wait

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-11
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

The first container check in `scripts/remote-test/run.sh` (`EXISTING=$(named_containers) ||
check_failed`) runs before the load wait. Cycle 4 bounded it at 20 s. A saturated server whose
`docker ps` takes longer now ends the run with exit 1, "could not check", instead of being waited for
or ending 75 `host-busy`. The same check runs again after the lock is taken.

## Steps to Reproduce

Run `run.sh` with a stub `ssh` whose `docker ps -a` sleeps 25 s and then answers.

## Expected Behavior

A server too busy to answer counts as busy: the run waits, and after the wait exits 75.

## Actual Behavior

| Code | Exit | Time | rsync calls |
| --- | --- | --- | --- |
| `12876ecd3` (before cycle 4) | 0 | 50 s | 3 |
| `b587b043c` | 1 | 21 s | 0 |

The head prints "✗ could not check … for a running or stale container named …".

## Impact

The load wait does not happen in one of the cases it exists for. Nothing is synced, so no tree is at
risk; the run has to be started again by hand.

## Recommendation

Treat status 124 or 137 from the container check as a busy server that shares the load wait, and exit
75 when the wait ends. Never sync without a successful check. Hold it with a stub test.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | New | qa-task | Reproduced, with a control on `12876ecd3` |
