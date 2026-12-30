# Bug Report: Task 384 - A host too slow to finish the SSH handshake is not waited for

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-10
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

`load_ssh` in `scripts/remote-test/run.sh` bounds each load read at 20 s with `timeout`, but also
passes `-o ConnectTimeout=10` to `ssh`. A server that accepts the connection and is too slow to
finish the handshake makes `ssh` exit 255 at 10 s, before the outer bound. The load loop treats only
124 and 137 as "no answer", so a first read ending 255 prints "could not read the host's load;
running anyway".

## Steps to Reproduce

1. Listen on a loopback port, accept, and send nothing.
2. Run `timeout --foreground -k 5 20 ssh -o ConnectTimeout=10 -p PORT probe@127.0.0.1 true`.

## Expected Behavior

As `docs/contributing/testing-remote.md` says: "a server that does not answer in time counts as
busy".

## Actual Behavior

`ssh` exits 255 after 10 s. Control: with `ConnectTimeout=30` the same read ends 124 after 20 s.

## Impact

The run is synced to a server that is too loaded to answer, which is the case the wait exists for.
The window is narrow: the run's earlier `ssh` calls must have succeeded.

## Recommendation

Make the connect timeout at least the read bound (`TEST_REMOTE_LOAD_READ_S`), so the outer bound
decides, and hold it with a test.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-30

**Root Cause**: `ssh`'s 10 s connect limit was shorter than the 20 s read bound, so it ended first.

#### Fix (In Progress → Ready for QA)

**Date**: 2026-12-30

**Change**: `load_ssh` sets `ConnectTimeout` 10 s past the read bound. The test `ssh's connect limit
is past the read bound` fails with the limit back at 10. The fixed `load_ssh`, run with real `ssh`
against the silent listener, ends 124 after 20 s.

## Status History

| Date       | Status       | Changed By | Notes            |
| ---------- | ------------ | ---------- | ---------------- |
| 2026-12-30 | In Progress  | qa-fix     | Reproduced by QA |
| 2026-12-30 | Ready for QA | qa-fix     | Fixed, cycle 4   |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.5 |
