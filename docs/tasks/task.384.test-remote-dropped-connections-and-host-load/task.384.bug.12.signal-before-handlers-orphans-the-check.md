# Bug Report: Task 384 - A signal right after the check starts leaves it running

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-12
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

`spawnCheck` in `shared/resources/ci-tree-equivalence.js` starts the check in its own process group
and only then installs the handlers that forward `SIGTERM` and `SIGINT` to that group. A signal that
arrives between the two ends the engine by default, and the check runs on. The window is very short
on an idle host; a loaded host widens it. The engine code is the same on `develop`; this task changed
only its test.

## Steps to Reproduce

Criterion #7, on the test server: 20 `yes` processes on 8 cores, then 20 runs of
`node --test --test-name-pattern="SEC-1" shared/resources/tests/ci-tree-equivalence.test.mjs`.

## Expected Behavior

SEC-1 and SEC-1b pass 20 of 20.

## Actual Behavior

18 of 20. Run 3 (load 18.44) failed SEC-1b on `SIGINT`, run 4 (load 20.31) on `SIGTERM`: "the
check's child must die with the engine".

Cause shown in a scratch worktree of `b587b043c`: a 1 s block added after the spawn and before the
handlers fails both SEC-1b cases with that message; the same block added after the handlers passes
both.

## Impact

`timeout … node ci-tree-equivalence.js` can leave an `npm run ci:fast` running beside the real gate,
and criterion #7 is not met.

## Recommendation

Install the signal handlers before the spawn, and have them stop the group once its id is known. Hold
it with the delayed-spawn case, not with load.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-30

**Root Cause**: `spawnCheck` installed its signal handlers after the spawn.

#### Fix (In Progress → Ready for QA)

**Date**: 2026-12-30

**Change**: the handlers are installed before the spawn; they run only after the spawn has returned,
when the group's id is known. A spawn that throws removes them. The engine is bundled into eight
skills, rebuilt with `npm run bundle`.

**Tests**: `SEC-1c` raises `SIGTERM`, `SIGINT` and `SIGHUP` from inside the spawn. All three failed
before the fix with "must not outlive the engine", and pass after it (147/147 in the file). Criterion
#7's loaded runs are taken again by QA.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | New | qa-task | Found by the loaded runs; cause shown with a control |
| 2026-12-30 | In Progress | qa-fix | Root cause: handlers installed after the spawn |
| 2026-12-30 | Ready for QA | qa-fix | Fixed, cycle 5 |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.6 |
