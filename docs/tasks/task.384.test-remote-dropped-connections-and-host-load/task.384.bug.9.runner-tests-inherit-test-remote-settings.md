# Bug Report: Task 384 - The runner tests inherit the caller's TEST_REMOTE settings

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-9
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

`baseEnv()` in `tests/test-remote-runner.test.js` removes only `TEST_LOCAL` and
`TEST_REMOTE_TIMEOUT_MIN`. The three settings this task adds reach every spawned `run.sh`, so a
shell that sets one of them fails the suite. The guide tells a user to set `TEST_REMOTE_MAX_LOAD`
after exit 75.

## Steps to Reproduce

`TEST_REMOTE_MAX_LOAD=64 node --test tests/test-remote-runner.test.js`

## Expected Behavior

107 pass, whatever the caller's `TEST_REMOTE_*` settings are.

## Actual Behavior

| Setting                       | Pass | Fail |
| ----------------------------- | ---- | ---- |
| none (control)                | 107  | 0    |
| `TEST_REMOTE_MAX_LOAD=64`     | 102  | 5    |
| `TEST_REMOTE_LOAD_WAIT_MIN=1` | 105  | 2    |
| `TEST_REMOTE_HEARTBEAT_S=300` | 106  | 1    |

## Impact

A red suite that depends on the caller's shell, not on the code.

## Recommendation

Drop every `TEST_REMOTE_*` variable in `baseEnv()`.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-30

**Root Cause**: `baseEnv()` removed two named variables. Each setting added later reached the runner.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-30

**Fix Description**: `baseEnv()` drops `TEST_LOCAL` and every `TEST_REMOTE_` name.

**Files Modified**:

- `tests/test-remote-runner.test.js`

**Testing**: new test `no TEST_REMOTE_ setting of the caller's reaches a runner spawn`; it fails with the
old two-name filter. 110 pass with no settings, and 110 pass with `TEST_REMOTE_MAX_LOAD=64`,
`TEST_REMOTE_LOAD_WAIT_MIN=1` and `TEST_REMOTE_HEARTBEAT_S=300` set together.

## Status History

| Date       | Status       | Changed By | Notes             |
| ---------- | ------------ | ---------- | ----------------- |
| 2026-12-30 | In Progress  | qa-fix     | Reproduced by QA  |
| 2026-12-30 | Ready for QA | qa-fix     | Fixed, cycle 3    |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.4.test-remote-dropped-connections-and-host-load.md |
