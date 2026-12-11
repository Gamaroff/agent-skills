# Bug Report: Task 363 - An interrupted run frees its VM before it stops it

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (code review CR-1 of cycle 8)
**Date Found**: 2026-12-11

## Description

A run holds its VM through an `ssh` process that keeps a lock on the VM. That process is in the run's own process group, so a Ctrl-C in the terminal reaches it too. The real `ssh` client ends on INT, TERM and HUP, even when they were ignored when it started. The lock is then free while the cleanup is still stopping the VM. The script and the guide say that the run holds the VM until it ends.

## Steps to Reproduce

With a stub `colab`, and the real `ssh` client over a local `sshd`:

1. Run A makes a VM with `--session mine`.
2. Run B starts with the same name, and is connected but has not asked for the lock yet.
3. Press Ctrl-C in A before its suite starts on the VM. B asks for the lock while A stops the VM.

## Expected Behavior

B is refused, because A still has the VM.

## Actual Behavior

B gets the lock and starts its work. A stops the VM under it. B then says that the VM is still running.

Control: the signal goes to the runner of A only, not to the whole group. B is refused.

## Impact

B loses its run. It needs two runs on one session name, and B's request in the seconds in which A stops the VM. In both live checks Colab closed B's connection before it reached the lock, so the case has not been seen on Colab. No third run's VM is stopped, and nothing is left running.

## Recommendation

Start the lock's `ssh` in a process group of its own, so that only closing descriptor 8 ends it. macOS has no `setsid`; `timeout` without `--foreground` also makes a group, with a limit longer than the run. Add a test that signals the whole group, with a stub `ssh` that ends on a signal as the real one does.

## Developer Fix Cycle

### Iteration 1 (2026-12-11)

**Root cause**: the lock's `ssh` was started straight from the script, so it was in the run's process group. The main connection was not exposed: it starts under `timeout`, which gives it a group of its own. The `ssh` stub is a shell script, and bash keeps an ignored signal ignored, so no test could show the fault.

**Fix** (`scripts/colab/run.sh`, `lock_vm`): the lock's `ssh` starts under `timeout 0`, which gives it a process group of its own and sets no limit. A signal to the run's process group no longer ends it. Known limit, found in QA cycle 9 (T363-C9-1): a signal sent to it by process id still does.

**Tests** (`tests/test-colab-runner.test.js`): `a Ctrl-C does not free the VM before the run has stopped it` signals the whole group with INT, TERM and HUP, and reads the lock at the stop. It is red without the fix, and with `timeout --foreground`. The `ssh` stub now ends on the three signals, as the real client does.

**With the real `ssh` client and a local `sshd`**: the old code had the lock free at the stop for INT, TERM and HUP. The new code holds it, and it is free after the run. The result is the same with GNU and uutils `timeout`.

**To verify**: run that test.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 8 |
| 2026-12-11 | In Progress | qa-fix | Root cause found |
| 2026-12-11 | Ready for QA | qa-fix | Fixed in QA cycle 8 |
| 2026-12-11 | Closed | qa-task | Verified by task.363.qa.9.colab-headless-test-and-agent-offload.md |
