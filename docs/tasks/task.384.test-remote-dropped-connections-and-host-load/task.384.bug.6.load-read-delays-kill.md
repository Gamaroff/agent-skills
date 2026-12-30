# Bug Report: Task 384 - The end-of-run load read delays the kill

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

On a red run `scripts/remote-test/run.sh` calls `host_load` before it kills the container and
releases the lock. `host_load` runs `docker ps` and has no overall bound.

## Steps to Reproduce

1. Fake `ssh`: the run exits 124 and the second load read sleeps 25 s.
2. Run `run.sh` and time the gap between the run call and `docker kill`.

## Expected Behavior

The kill is not held up by a diagnostic read.

## Actual Behavior

25 s gap (0 s when the read answers).

## Impact

On a saturated host the container and the lock stay for as long as `docker ps` takes.

## Recommendation

Kill first, or bound the read and leave `docker ps` out of it.

## Developer Fix Cycle

### Iteration 1 — 2026-12-30

**Fix**: both. The kill comes first, and the end load read reads `/proc/loadavg` alone, under a
20 s bound (`TEST_REMOTE_LOAD_END_S`, set by the tests only).

**Files**: `scripts/remote-test/run.sh`, `tests/test-remote-runner.test.js`.

**Testing**: the ordering test fails with a load read put back before the kill, and the bound test
fails with the bound removed.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | Ready for QA | qa-fix | Fix in cycle 2 |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.3.test-remote-dropped-connections-and-host-load.md |
