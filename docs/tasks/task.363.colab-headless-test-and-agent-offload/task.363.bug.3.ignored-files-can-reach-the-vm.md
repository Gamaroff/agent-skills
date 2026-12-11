# Bug Report: Task 363 - Gitignored files can reach the VM

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-3
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer (code review, cycle 2: CR-2 and CR-5)
**Date Found**: 2026-12-11

## Description

`sync_worktree_to_remote` builds rsync's exclude list from `git ls-files --ignored`. Two faults let an ignored file through:

1. Nothing checks whether `git ls-files` worked. When it fails, the list is empty and everything ignored is sent.
2. Each name is written as a raw rsync pattern, one per line. A name with `[` in it is read as a wildcard and does not match itself, and a name with a newline becomes two patterns.

The code came unchanged from the LAN runner, but the destination is now a Google VM, and `testing-colab.md` says that gitignored paths are not sent.

## Steps to Reproduce

In a scratch repository that ignores `*.key` and the directory `secret[x]`, sync to a local directory with the real `git` and `rsync`:

1. With a healthy index, `prod[1].key`, `secret[x]/v` and a `.key` file with a newline in its name are sent. `plain.key` is not (control).
2. Overwrite `.git/index` with garbage and sync again. Git prints `index file smaller than expected`, the function returns 0, and `plain.key` is sent.

## Expected Behavior

No gitignored path is sent. When the list cannot be built, nothing is sent and the run fails.

## Actual Behavior

See above. `.env` and `.secrets/` at the root have their own fixed excludes and are safe in both cases.

## Impact

A private file that is safe in git can be copied to a third-party machine, with no message.

## Recommendation

Fail before any rsync when the list cannot be built. Keep the list NUL-separated (`--from0`) and escape the wildcard characters in each name.

## Developer Fix Cycle

### Iteration 1 (2026-12-11)

**Root cause**: the list came from a pipeline whose status nobody read, and its lines were file names used as patterns.

**Fix** (`scripts/lib/sync-worktree.sh`): `ignored_path_patterns` returns non-zero when git fails, and the sync then stops before any `rsync`. A name with a wildcard in it is escaped, and a line end in a name becomes `?`. The file keeps one pattern per line, so the LAN runner's tests are unchanged.

**Also fixed by this**: a raw pattern could match the wrong file. An ignored `data[1]` kept a tracked `data1` from being sent.

**Effect on the LAN runner**: a tree in which git does not work at all is now refused. Before, it was sent with every ignored file.

**Test** (red with either half reverted): `no gitignored file is sent, whatever its name, and nothing is sent when git cannot list them`. It uses the real `git` and `rsync`.

### Iteration 2 (2026-12-11)

**Reopened because**: git does not look inside a nested repository, so the files ignored there were not on the list, and they were sent.

**Fix**: the rule is narrower now. A git repository inside this one is not sent at all, whether it is untracked or a submodule. This matches a CI checkout, and this repository has none of its own. `nested_repositories` finds them and `unsent_path_patterns` (was `ignored_path_patterns`) adds them to the list.

**Effect on the LAN runner**: the same.

**Test** (red with either kind left out): the test above, which now holds an untracked clone, one with an awkward name in a subfolder, and a tracked one.

### Iteration 3 (2026-12-11)

**Reopened because**: iteration 2 claimed too much. git lists an untracked clone and a submodule as one entry, but a bare repository, and a repository in a folder that also holds files tracked here, are ordinary folders to it. Their git data was sent (T363-C4-2).

**Fix**: one rule and a smaller claim.

- The sync leaves out `.git` at any depth. git cannot track a path with that name in it, so nothing tracked is lost.
- The Colab guide now says what is still sent: a submodule's history, a bare repository, and a file that only the nested repository ignores in a folder where this repository tracks files. The LAN guide points to it.

A search of the disk for repositories was not added: each earlier fix that tried to recognise more of them left another kind out.

**Why a submodule's history is still sent** (T363-C4-3): leaving `modules/` out changes the `rsync` command that `tests/test-remote-runner.test.js` asserts, and success criterion 8 says those assertions do not change.

**Test** (red with the rule reverted): the test above, which now also holds a folder with a tracked file and its own `.git`.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 2 |
| 2026-12-11 | In Progress | qa-fix | Root cause found |
| 2026-12-11 | Ready for QA | qa-fix | Fixed, tests added and mutation-proven |
| 2026-12-11 | Reopened | qa-task | task.363.qa.3: ignored files in an untracked nested repository are still sent (T363-C3-1) |
| 2026-12-11 | In Progress | qa-fix | git does not look inside a nested repository |
| 2026-12-11 | Ready for QA | qa-fix | Nested repositories are not sent; test extended and mutation-proven |
| 2026-12-11 | Reopened | qa-task | task.363.qa.4: git data of two kinds of nested repository is still sent (T363-C4-2) |
| 2026-12-11 | In Progress | qa-fix | git lists only some nested repositories |
| 2026-12-11 | Ready for QA | qa-fix | .git is left out at any depth, and the guides claim only what holds |
| 2026-12-11 | Closed | qa-task | Verified by task.363.qa.5.colab-headless-test-and-agent-offload.md |
