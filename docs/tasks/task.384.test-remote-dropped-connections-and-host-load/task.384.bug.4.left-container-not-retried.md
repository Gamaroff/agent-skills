# Bug Report: Task 384 - A left-behind container is not retried or recorded

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-4
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

`scripts/remote-test/remote-run.sh` kills its watcher after `docker run` ends and then tries
`stop_own` once. A failed kill leaves the container, with nothing written.

## Steps to Reproduce

1. Fake `docker`: `run` writes the cidfile and exits 1, leaving the container; the first `kill` fails.
2. Run `remote-run.sh` with stdin open.

## Expected Behavior

The kill is retried within a bound, and a container still there is recorded in `watchdog.log`.

## Actual Behavior

One `kill` call, the container stays, no `watchdog.log`.

## Impact

The next run on the branch is refused for the existing container.

## Recommendation

Retry the post-wait stop within a bound and record a failure.

## Developer Fix Cycle

### Iteration 1 — 2026-12-30

**Fix**: one bounded routine, `stop_own_retried`, stops the container for both the watcher (600
tries) and the end of the run (30 tries). A container that cannot be confirmed stopped is recorded
in `watchdog.log`.

**Files**: `scripts/remote-test/remote-run.sh`, `tests/test-remote-runner.test.js`.

**Testing**: with one `stop_own` call put back, the left-behind test (two failed kills, input open)
and the new record test both fail. Runner tests: 107 pass.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | Ready for QA | qa-fix | Fix in cycle 2 |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.3.test-remote-dropped-connections-and-host-load.md |
