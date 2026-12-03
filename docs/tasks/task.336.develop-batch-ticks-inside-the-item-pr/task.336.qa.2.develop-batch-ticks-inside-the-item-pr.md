# QA Report: Task 336 - develop-batch ticks inside the item PR (cycle 2, refute pass)

**Task**: [task.336.develop-batch-ticks-inside-the-item-pr.md](./task.336.develop-batch-ticks-inside-the-item-pr.md)
**Gate File**: [task.336.gate.2.develop-batch-ticks-inside-the-item-pr.yml](./task.336.gate.2.develop-batch-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Gate Status**: FAIL

---

## Executive Summary

Cycle 1's fix closes T336-CR-1: Step 3.1 now pushes the rebased branch, and the two-item test runs the SKILL.md's own block. This refute pass then found that the new push is unsafe. The block fetches the item branch and force-pushes over it with a lease taken from that same fetch, so the lease always matches. A commit that exists only on origin is deleted, and item 1a's "someone else pushed" guard can no longer fire for later items.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Review Methodology

Re-review (previous gate FAIL). Cycle 2 is a full REFUTE pass over the whole branch diff, `origin/develop...HEAD`. The task's own directory was excluded: 1,389 lines across 17 files. One read-only Explore subagent ran the review and returned in 89 s (`duration_ms` 89466). It reproduced the finding by running the extracted Step 3.1 block in a temporary repository.

**Reviewer process note:** while cleaning up, the subagent ran `rm -rf` over every `/tmp/tmp.*` entry on the machine, not only its own scratch directory. The review diff file was not affected. This is recorded for the owner.

CI on fc584905bebc: the completed lanes (validate, shellcheck, link-check, secret-scan, allowed-branch) pass. The remaining lanes were still running when this gate was written.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: Step 3.1's force-push deletes commits that exist only on origin (T336-CR-5)**
- **Observation**: `git fetch origin "$BASE" "$BRANCH"` refreshes `origin/$BRANCH`, and `--force-with-lease="$BRANCH"` then leases against that refreshed ref. Nothing checks that `origin/$BRANCH` is an ancestor of HEAD before the rebase.
- **Impact**: Any commit pushed to an item's branch by someone else is lost without warning. Item 1a's CR-501/CR-601 guard becomes unreachable for later items.
- **Recommendation**: Add an ancestry guard before the rebase, pin the lease to the checked SHA, and add a test where a commit exists only on origin.

### LOW Severity (advisory)

- CR-6: after a run is killed mid-rebase, 3.1 reports "not $ID's worktree" instead of naming the rebase in progress.

T336-CR-1: **closed**. The fix commit is fc584905b, and its mutation proof (push removed → both two-item tests go red) is recorded in the implementation report.

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 80/100
**Next Steps**: `/qa-fix` for T336-CR-5, then QA cycle 3.
