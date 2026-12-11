---
type: implementation-report
status: in-progress
bug: 'bug.27'
mode: 'general'
started: '2026-12-11T06:00:10Z'
---

# Implementation Report — bug.27

**Started:** 2026-12-11T06:00:10Z
**Finished:** —
**Final Status:** In Progress
**Branch model:** bugfix (base: develop, PR target: develop)
**Severity / Priority:** Major / High
**Lite mode:** off
**Fix Iterations:** 0

## Pipeline Progress

| Step | Skill | Status | Notes | Subagent summary ref | Completed (UTC) |
|------|-------|--------|-------|----------------------|-----------------|
| 1 | create-branch | ✅ Done | Branch `bugfix/bug.27.lockctl-mkdir-not-atomic` created at `0600ffb68`; not pushed | — | 2026-12-11T06:00Z |
| 2 | review-bug | ✅ Done | READY TO FIX 9/10 (`bug.27.review.1`); 2b: branch pushed, issue #1062 opened, card In Progress | — (pre-pass ran in-line) | 2026-12-11T06:06Z |
| 3 | investigate-fix | ✅ Done | Lock taken with `ln`; 8 tests added, 2 adjusted; `ci:fast` 9,760 passed, 0 failed | — | 2026-12-11T06:21Z |
| 4 | create-pr | ⏳ Pending | | | |
| 5–6 | verify-fix loop | ⏳ Pending | | | |
| 7 | finalise-close | ⏳ Pending | | | |
| 8 | commit-changes | ⏳ Pending | | | |

## Decisions Log

- 2026-12-11T06:00Z — Bug resolved: docs/bugs/bug.27.lockctl-mkdir-not-atomic/bug.27.lockctl-mkdir-not-atomic.md (mode=general, prefix=bug.27)
- 2026-12-11T06:00Z — Lock check: no active lock and no halt snapshot. Status `new`, proceed. Lite mode: off — severity=Major, priority=High.
- 2026-12-11T06:00Z — Branch model: bugfix — source: asked. Base and PR target: develop — source: derived-from-Q1.
- 2026-12-11T06:00Z — The branch was cut inline from `docs/file-bug-27` (one commit on `develop` at `bf0b7abcd`, the bug report), not through `/create-branch`, which cuts from `develop` and would leave the report behind. The owner approved one PR for the report and the fix.
- 2026-12-11T06:00Z — The report was written after the branch existed, so no stash was taken.
- 2026-12-11T06:06Z — Step 2: READY TO FIX, 9/10. The two pre-pass scans ran in-line, not in subagents, and the reviewer also wrote the report, so the review was not independent.
- 2026-12-11T06:06Z — Step 2b: issue #1062 created at P1 (label `severity:Major` does not exist here and was dropped); work-started comment `posted`; board Todo → In Progress.
- 2026-12-11T06:06Z — Step 3: the lock is the linked `owner` file. A `.lock` directory without one is held by nobody, which reverses the old rule ("never stale, remove by hand"): with `ln` no take can be cut off between making the lock and naming its owner.
- 2026-12-11T06:06Z — Step 3: the session was compacted once, between Steps 2 and 3. The lock survived, so no restore was needed; the resume detector was not dispatched, because the lock and this report agreed.
- 2026-12-11T06:21Z — Step 3: the advisor's review found that `release` and `prune` still treated a lock directory with no owner as held, and that `ln` onto an `owner` directory succeeds. Both fixed, with tests, while the fast gate ran; that gate therefore covers the version before them, and the verify cycle re-runs the suite.
- 2026-12-11T06:21Z — Step 4 scope: the bug directory plus the directory of each changed file (`.claude/state/step4-scope-paths.txt`).

## Issues Log

_None yet._

## QA Iteration History

_Filled by Steps 5–6._

## Completion

**Branch:** bugfix/bug.27.lockctl-mkdir-not-atomic
**PR:** —
**DoD Summary:** —
