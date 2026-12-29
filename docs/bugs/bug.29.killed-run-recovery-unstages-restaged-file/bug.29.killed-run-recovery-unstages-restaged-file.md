---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Minor'
priority: 'Low'
created: '2026-12-29'
related: 'none — follow-up to the accepted task 375'
description: 'After a killed run, the next run of run-with-untracked-visible.sh unstages a file the owner staged with git add since'
---

**Bug ID**: bug.29.killed-run-recovery-unstages-restaged-file
**Related**: Follow-up to [task 375](../../tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md), which carried it as deferred item `T375-CR4-2` (low)
**Status**: 🆕 New
**Priority**: Low
**Severity**: Minor
**Created**: 2026-12-29
**Assigned To**: Unassigned
**QA Engineer**: Unassigned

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

**Date**: [Date]
**Developer**: [Name]

[Investigation notes, root cause analysis]

#### Fix Implementation (In Progress → Ready for QA)

**Date**: [Date]

**Root Cause**: [Explanation]

**Fix Description**: [What was changed]

**Files Modified**:

- [file1.ts]
- [file2.ts]

**Testing**: [How the fix was tested]

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: [Date]
**QA Engineer**: [Name]

**Verification Result**: ✅ Fixed | ⚠️ Still Failing

**Notes**: [Testing notes]

**Decision**: Closed | Reopened

---

## Status History

| Date       | Status | Changed By | Notes       |
| ---------- | ------ | ---------- | ----------- |
| 2026-12-29 | New    | Claude     | Bug created |

---

## Resolution Summary

[Will be completed when bug is closed]

**Final Status**: [Closed status]
**Total Iterations**: [Number]
**Time to Resolution**: [Duration]
**Final Fix Details**: [Summary]
**Lessons Learned**: [Key takeaways]
