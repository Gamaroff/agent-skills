# Bug Report: Task 363 - Shared-session work happens outside the VM lock

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-1
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (code review CR-1 and CR-3)
**Date Found**: 2026-12-11

## Description

A run that attaches to a session checks once, with `pgrep`, that no suite is running. The lock on the VM is taken only when the suite starts. The bootstrap, the tree sync, the `chown` and the decision to stop the VM all happen in between, with nothing held.

## Steps to Reproduce

1. Keep a session for a branch (`--keep`) and let it go idle.
2. Start two runs on it at nearly the same time. Both pass the idle check.
3. The faster run starts its suite while the slower one is still syncing.

## Expected Behavior

The second run is refused before it changes anything on the VM, and never stops a VM that another run is using.

## Actual Behavior

- The slower run's `rsync --delete` and `chown -R` change the tree under the live suite.
- With `--stop`, a slower run that fails its sync or gets Ctrl-C stops the VM under the live suite.

## Impact

A wrong test verdict, or a killed run. It needs two runs on one shared session; plain runs each have their own VM.

## Recommendation

Take the lock before the bootstrap and sync, hold it through the suite, and arm `--stop` only while holding it.

## Developer Fix Cycle

### Iteration 1 (2026-12-11)

**Root cause**: the lock covered only the suite, because the suite script itself took it. Everything before the suite relied on one earlier check.

**Fix**: `lock_vm` in `scripts/colab/run.sh` takes the VM's lock right after connecting (`colab_lock_command` in `scripts/colab/colab-lib.sh`) and holds it until the run ends, after any stop. A run that does not get it exits 1 and leaves the VM alone. `--stop` is armed only after that. An answer other than a clear "locked" counts as a failure.

**Tests** (`tests/test-colab-runner.test.js`, each red with its fix reverted):

- `a run holds the VM from before the bootstrap until after the stop, then frees it`
- `a VM another run holds, or whose suite outlived its run, is refused before anything is sent; --stop leaves it alone` (the refusal itself; not mutated on its own)
- `a lock that gives no clear answer is not read as held, and --stop does not stop that VM`

- `a run that never got an existing VM's lock prints no command to stop it`

**Live check** (2026-12-11, two pairs of runs on Colab, `--session t363-lock-check --run eval:all`): the first run of each pair took the lock on a real VM, exited 0 and stopped the VM. The second run, started with `--stop` during the first one's suite, exited 1, sent nothing and stopped nothing. Both times Colab closed its connection (`Connection closed by UNKNOWN port 65535`) before it reached the lock. **So the lock's own refusal is proven only offline.** Why Colab closed the connection is not known.

The first pair also found a defect: the refused run printed a command that would have stopped the VM under the other run. It no longer does.

**To verify**: run those tests.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 1 |
| 2026-12-11 | In Progress | qa-fix | Root cause found |
| 2026-12-11 | Ready for QA | qa-fix | One lock for the whole run; tests added |
| 2026-12-11 | Closed | qa-task | Verified by task.363.qa.2.colab-headless-test-and-agent-offload.md |
