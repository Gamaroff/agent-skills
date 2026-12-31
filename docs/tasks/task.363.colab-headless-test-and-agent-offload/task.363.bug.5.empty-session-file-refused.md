# Bug Report: Task 363 - An empty session file is refused

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (code review CR-3 of cycle 7)
**Date Found**: 2026-12-11

## Description

The runner reads the CLI's session file itself. The file is empty for a moment while the CLI writes it, so an empty file is read again and then reported as unreadable. But a file can also be empty for good: one made with `mktemp`, or one left by a CLI that was killed in the middle of a write. The CLI reads an empty file as "no sessions".

## Steps to Reproduce

`npm run test:colab -- --colab-config "$(mktemp)"`

## Expected Behavior

The run creates its VM, as it does when the file does not exist.

## Actual Behavior

Exit 1 with `could not read the Colab CLI's sessions in …`, before a VM is made. Running it again does not help.

## Impact

The route cannot be used with that file until the user deletes it. No VM is left running.

## Recommendation

When the file is still empty after the retries, report no session, as the CLI does. Go on refusing a file that is cut off. Make the `colab` stub write its file only when a session is added or removed, as the CLI does.

## Developer Fix Cycle

### Iteration 1 (2026-12-11)

**Root cause**: the reader could not tell a file that is empty for a moment from one that is empty for good. The `colab` stub rewrote its file on every call, so no test could show it.

**Fix** (`scripts/colab/colab-lib.sh`): a file that is still empty after three reads holds no session. A file that stays cut off is still an error. The stub now writes its file only when its sessions change.

**Tests** (`tests/test-colab-runner.test.js`, each red with its fix reverted):

- `a session file that is empty for good is a store with no sessions`
- `a stored endpoint is read by the exact name, …`, which now covers an empty file, a blank one and a cut-off one

**To verify**: run those tests.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 7 |
| 2026-12-11 | In Progress | qa-fix | Root cause found |
| 2026-12-11 | Ready for QA | qa-fix | Fixed in QA cycle 7 |
| 2026-12-11 | Closed | qa-task | Verified by task.363.qa.8.colab-headless-test-and-agent-offload.md |
