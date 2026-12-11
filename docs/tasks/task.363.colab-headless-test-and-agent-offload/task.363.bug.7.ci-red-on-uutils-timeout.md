# Bug Report: Task 363 - A runner test fails on CI, where `timeout` is the uutils version

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-7
**Severity**: MEDIUM
**Priority**: P1
**Status**: New
**Found By**: QA Engineer (CI read of cycle 8)
**Date Found**: 2026-12-11

## Description

The fix of cycle 7 makes the cleanup ignore signals. A command that `timeout` starts then depends on which `timeout` is installed. GNU `timeout` gives its command the default TERM back. The uutils version, which Ubuntu 26.04 ships, does not, so the command ignores TERM.

The test `a plain run creates a VM, runs the suite, stops the VM and exits with the suite's status` asserts that the stop does not ignore TERM. It fails on CI, which runs on Ubuntu 26.04. The laptop (Arch) and the LAN container (Debian) have GNU `timeout`, so the fast gate passed there.

## Steps to Reproduce

Run the test on a system whose `timeout --version` says `uutils`. CI run: <https://github.com/Gamaroff/agent-skills/actions/runs/48784448117>

## Expected Behavior

The PR's `test` job is green.

## Actual Behavior

1 of 9837 tests fails.

## Impact

The PR cannot be accepted or merged while the job is red. The runner itself still keeps its limits. Measured with a command that should end after 1 second, when the caller ignores TERM:

| `timeout` | without `-k` | with `-k 2s` |
| --- | --- | --- |
| GNU 9.12 | ends after 1 s | ends after 1 s |
| uutils 0.10.0 | never cut short (6 s) | ends after 3 s |

Every `timeout` in the cleanup has `-k 10s`, so a stop that hangs ends 10 seconds later than planned.

## Recommendation

Give the CLI the default TERM again, or replace the assertion with one on the result: a stop that hangs and ignores TERM is ended by `-k`. The second also needs a stub `timeout` that acts like uutils, so that the laptop and the LAN server can show it.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 8 |
