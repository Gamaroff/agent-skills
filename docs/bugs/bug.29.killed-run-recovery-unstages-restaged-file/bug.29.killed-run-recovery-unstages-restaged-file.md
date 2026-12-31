---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Minor'
priority: 'Low'
created: '2026-12-29'
related: 'none — follow-up to the accepted task 375'
description: 'After a killed run, the next run of run-with-untracked-visible.sh unstages a file the owner staged with git add since'
github_issue: 1107
---

**Bug ID**: bug.29.killed-run-recovery-unstages-restaged-file
**Related**: Follow-up to [task 375](../../tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md), which carried it as deferred item `T375-CR4-2` (low)
**Status**: ✅ Closed
**Priority**: Low
**Severity**: Minor
**Created**: 2026-12-29
**Assigned To**: Unassigned
**QA Engineer**: Unassigned
**GitHub**: [#1107](https://github.com/Gamaroff/agent-skills/issues/1107)

---

## Bug Description

**Summary**: `shared/resources/run-with-untracked-visible.sh` recovers a killed run by unstaging every recorded file that is still staged as new. A file the owner staged with `git add` after the kill passes that test, so the next run unstages it.

**Expected Behavior**: Recovery returns only what the dead run left. Staging the owner did afterwards is kept, or the run says it cannot tell and leaves the decision to the owner.

**Actual Behavior**: The next run unstages the file and exits 0. It prints `returning a file a killed run left staged`, which reads as cleanup of its own work.

**Impact**: The owner's staging is silently undone. The working copy is untouched. When the file changed before the owner staged it, the staged version is dropped from the index. It takes a killed run first, so the path is rare. `qa-fix` is the only skill that calls the script.

---

## Reproduction Steps

**Environment**: Linux, bash, a scratch repository. Measured 2026-12-29 at `8050c521b`.

**Steps to Reproduce**:

1. In a scratch repository with one commit, create an untracked file `work/f.txt`.
2. Kill a wrapped run: `run-with-untracked-visible.sh work -- sh -c 'kill -9 $PPID'`. The file is left staged (`A  work/f.txt`).
3. Stage it yourself: `git add work/f.txt`. Do this once with the file unchanged, and once after appending a line.
4. Run the wrapper again: `run-with-untracked-visible.sh work -- true`.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

**Screenshots/Videos/Test Output**: both cases give the same result.

```
[unchanged] after kill: A  work/f.txt
[unchanged] after owner git add: A  work/f.txt
run-with-untracked-visible: returning a file a killed run left staged: work/f.txt
[unchanged] rc=0 after next run: ?? work/
[changed] after kill: A  work/f.txt
[changed] after owner git add: A  work/f.txt
run-with-untracked-visible: returning a file a killed run left staged: work/f.txt
[changed] rc=0 after next run: ?? work/
```

**Logs and Stack Traces**: none beyond the output above.

**Related Files**:

- `shared/resources/run-with-untracked-visible.sh` — `recover()` tests only `git diff --cached --diff-filter=A`
- `shared/resources/tests/run-with-untracked-visible.test.mjs` — no test stages a file between the kill and the next run
- `skills/qa-fix/references/run-with-untracked-visible.sh` — the bundled copy

---

## Scope & Impact

**Reference**: the script's recovery promise, "only a recorded file that is still staged as new". Task 375 narrowed its own claim around killed runs rather than change the script.

**How It Failed**: "still staged as new" is the same state after the owner's `git add` as after the dead run's.

**Notes for the fix**:

- The fix suggested in task 375's gate 4 (record the blob staged for each file, and reset only entries that still match it) covers the changed case only.
- In the unchanged case, `git add` of an already-staged file changes nothing in the index, so nothing there can show the owner acted. The fix has to choose: leave such files staged and name them, halt, or stop staging in the real index at all.
- A temporary index through `GIT_INDEX_FILE` would remove the need for recovery, but child processes that run `git` in other repositories would inherit it. Check that before choosing it.
- The wrapper stages with a plain `git add`, not intent-to-add. Observation #278 suggested testing for an intent-to-add entry, which would not work.

---

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-29

**Reproduction**: new tests in `shared/resources/tests/run-with-untracked-visible.test.mjs` run a killed wrapper, then a second run. On the unfixed script 10 of 46 fail, under bash and zsh: the second run unstages the file whether or not the owner staged it again.

**Root Cause Analysis**: `recover()` in `shared/resources/run-with-untracked-visible.sh` reset every recorded path that was "still staged as new". The owner's `git add` leaves that same state. When the file is unchanged the index does not change at all, so no index check can separate the two.

**Proposed Fix**: recovery unstages nothing; it names each file and prints the command.

Alternatives rejected:

- Reset only entries whose blob still matches: it covers the changed case only.
- A marker on the entry (zeroed stat data): any `git status` refreshes it, so it would rarely hold.
- A temporary index through `GIT_INDEX_FILE`: the gate runs test suites that create their own repositories, and they would inherit it.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-29

**Root Cause**: recovery could not tell its own staging from the owner's, and unstaged both.

**Fix Description**:

- The run after a killed one names each recorded file still staged as new, prints the `git reset` command (plus `git add -f -N` for a file that was intent-to-add), and changes nothing. The notice repeats until no recorded file is staged as new.
- A run's record is named `<process id>.<random>`, so a run given a dead run's process id does not overwrite the kept record.
- **This narrows TASK-375-BUG-8's fix:** files left by a killed run are no longer returned automatically. `qa-fix` now says to run the printed command for a file nobody staged on purpose.

**Files Modified**:

- `shared/resources/run-with-untracked-visible.sh` — `recover()` replaced by `report_killed()`; record name
- `shared/resources/tests/run-with-untracked-visible.test.mjs` — regression tests; two tests of the old recovery replaced
- `skills/qa-fix/SKILL.md` — what to do with the notice
- `skills/qa-fix/references/run-with-untracked-visible.sh` — rebuilt bundle
- `CHANGELOG.md` — entry under Unreleased

**Testing**:

- `the next run names a killed run's file and keeps it staged` (three cases: left alone, staged again unchanged, changed then staged) fails on the old script and passes now.
- Removing the random suffix turns `a kept record with this run's process id is not overwritten` red.
- 46 of 46 wrapper tests pass under bash and zsh; `shellcheck` is clean; `bundle:check` passes.
- The fix changes no parser's accepted input, so there are no importers to audit.

**Verification Steps for QA**:

1. Run the report's four reproduction steps. Both cases must stay staged, and the file must be named.
2. Run the printed command. The file returns to untracked, and the next run says nothing.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-29
**Verified by**: develop-bug

**Verification Result**: ✅ Fixed

**Notes**: The regression tests pass (they failed before the fix). The wrapper and `qa-fix` suites pass (188 of 188), `shellcheck` and `bundle:check` are clean. Lite mode: no diff code review. The reported failure no longer reproduces.

**Decision**: Reopened (finalise DoD run 1 found 3 gaps)

### Iteration 2

#### Re-Investigation

**Date**: 2026-12-29

`/finalise` did not accept the fix ([DoD run 1](bug.29.dod.1.killed-run-recovery-unstages-restaged-file.md)): 3 gaps.

1. The printed command failed in zsh for a top-level path that starts with `=`. zsh reads `=ls` as the path of the `ls` command; bash's `printf %q` leaves the `=` bare. Git exited 128 and the file stayed staged. Of 376 names (each printable ASCII character leading, inside, trailing and alone), only this form was read differently.
2. `skills/qa-fix/SKILL.md` still said the next run returns a killed run's files.
3. The script's header comment said the next run tries again.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-29

**Root Cause**: the path was quoted for bash only, and two sentences were missed when the recovery changed.

**Fix Description**: `quote_path()` escapes a leading `=` in both printed commands. The two sentences are corrected. Commit `4a2f6b4bc`.

**Files Modified**:

- `shared/resources/run-with-untracked-visible.sh` — `quote_path()`; header comment
- `shared/resources/tests/run-with-untracked-visible.test.mjs` — regression test
- `skills/qa-fix/SKILL.md` — stale sentence removed
- `skills/qa-fix/references/run-with-untracked-visible.sh` — rebuilt bundle

**Testing**: `the printed command takes a name that starts with =` failed under zsh before the fix and passes under bash and zsh now.

**Verification Steps for QA**: kill a wrapped run over an untracked `=ls`, run the wrapper again, and paste the printed command into zsh. The file returns to untracked.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-29
**Verified by**: develop-bug

**Verification Result**: ✅ Fixed

**Notes**: The new test passes (failed under zsh before the fix). The 1918 tests that touch `qa-fix` or the wrapper pass; `shellcheck`, `format:check` and `bundle:check` are clean. Lite mode: no diff code review.

**Decision**: Closed (finalised in Step 7)

---

## Status History

| Date       | Status | Changed By | Notes       |
| ---------- | ------ | ---------- | ----------- |
| 2026-12-29 | New    | Claude     | Bug created |
| 2026-12-29 | New | ensure-bug-github-issue | GitHub issue created (#1107) |
| 2026-12-29 | In Progress | develop-bug | Reproduced; investigation started |
| 2026-12-29 | Ready for QA | develop-bug | Fix implemented + regression test |
| 2026-12-29 | Ready for QA | develop-bug | Fix verified — bug scenario gone |
| 2026-12-29 | Ready for QA | finalise | DoD incomplete — 3 gap(s) — bug.29.dod.1.killed-run-recovery-unstages-restaged-file.md |
| 2026-12-29 | Reopened | develop-bug | Re-entered the verify loop for the DoD gaps |
| 2026-12-29 | Ready for QA | develop-bug | Gaps fixed; verify cycle 2 passed |
| 2026-12-29 | Ready for QA | finalise | DoD verified — bug.29.dod.2.killed-run-recovery-unstages-restaged-file.md |
| 2026-12-29 | Closed | develop-bug | Fix verified and accepted |

---

## Resolution Summary

**Final Status**: Closed — Fixed
**Total Iterations**: 2
**Time to Resolution**: same day (filed and closed 2026-12-29)
**Final Fix Details**: Recovery treated "still staged as new" as proof the dead run had staged a file, so it also unstaged the owner's later `git add`. It now unstages nothing: it names each file still staged and prints the command that returns it, quoted for bash and zsh.
**Lessons Learned**: A state check cannot tell who produced the state; when it cannot, report and leave the choice to the owner. A printed command is part of the behaviour: test it pasted into each shell the owner may use. The lite verify loop had no diff review, and the zsh defect got through to finalise.
