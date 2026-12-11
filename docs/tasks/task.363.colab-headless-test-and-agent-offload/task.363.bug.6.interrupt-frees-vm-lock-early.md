# Bug Report: Task 363 - An interrupted run frees its VM before it stops it

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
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

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 8 |
