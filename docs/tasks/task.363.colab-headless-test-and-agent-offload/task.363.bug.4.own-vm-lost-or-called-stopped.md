# Bug Report: Task 363 - A run can lose its own VM, or call it stopped while it runs

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-4
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (code review CR-1 and CR-2 of cycle 7)
**Date Found**: 2026-12-11

## Description

Two ways in which a run ends with its own VM still running, and does not say so clearly.

- **T363-C7-1**: the cleanup reads the new VM's endpoint in a subshell. A subshell puts the signal handlers back to their defaults, so a second Ctrl-C ends that read. The run then does not know its own VM.
- **T363-C7-2**: the CLI answers `Session '…' not found.` when the server's list does not show the endpoint. That is so when the VM has ended, and also when the list misses a VM that was made a moment ago. The run reads both as "already stopped".

## Steps to Reproduce

With stubs that act like `google-colab-cli` 0.8.1:

1. Run with `--session mine`. Send Ctrl-C to the process group during `colab new`, and again while the cleanup reads the session file.
2. Run with no options and end it with TERM during `colab new`, while the server's list does not show the VM yet. Or run with `--session mine` and let the list be empty after the connection.

## Expected Behavior

The run stops its own VM. When it cannot be sure of that, it says so and prints the stop command with the endpoint.

## Actual Behavior

1. The VM runs on. The run says only that a listed session "may be one that this run asked for".
2. The VM runs on. The run says that the session "is already stopped", and prints no stop command.

## Impact

A VM keeps using compute units. In the second case the user is told that it does not.

## Recommendation

1. Start that subshell with the signals caught, as `stop_vm` does, and keep `node` away from the terminal's signals.
2. Try the stop again a few times. If the answer stays "not found", say that Colab does not list the VM and print the stop command. Make the `colab` stub's `stop` by endpoint use the same list as its `sessions`.

## Developer Fix Cycle

### Iteration 1 (2026-12-11)

**Root cause**: the cleanup caught signals instead of ignoring them. A caught signal is reset in every subshell and command, so each needed its own protection, and one had none. Separately, the run treated the CLI's "not found" as proof that the VM had ended.

**Fix** (`scripts/colab/run.sh`):

- The cleanup ignores INT, TERM, HUP and PIPE, and everything it starts inherits that. Every `timeout` in it has `-k`, so it can still end a command that ignores TERM.
- After "not found" the run asks three times. If the answer stays, it says that Colab does not list the VM and prints the stop command. It no longer says "already stopped".

**Two more ways to lose the VM**, found by a review before the commit and fixed here. Both are older than cycle 7:

- A first signal in the moment between the end of the run and the start of the cleanup skipped the cleanup. The signal handler now runs the cleanup itself, and it runs once.
- A signal during the handshake for the VM's lock could kill `ssh` before it had opened its pipes. The run then waited without a limit. The run now opens both ends of both pipes before it starts `ssh`.

**Tests** (`tests/test-colab-runner.test.js`, each red with its fix reverted):

- `a second Ctrl-C, which reaches every process of the run, does not make it lose the VM it made`
- `a VM that Colab's list misses is asked for again, and is never called stopped while it may run`
- `a first signal that lands just as the run ends does not skip the cleanup`
- `a run whose lock command dies before it has opened its pipes ends, and stops its VM`

The handshake was also run under timed signals: 4 of 120 runs hung with the old code, 0 of 120 with the new.

**Not changed**: a plain run could also try its session name when the endpoint is not found. That needs a list that lags for seconds, which nobody has seen, and the run prints the stop command.

**To verify**: run those tests.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 7 |
| 2026-12-11 | In Progress | qa-fix | Root cause found |
| 2026-12-11 | Ready for QA | qa-fix | Fixed in QA cycle 7 |
| 2026-12-11 | Closed | qa-task | Verified by task.363.qa.8.colab-headless-test-and-agent-offload.md |
