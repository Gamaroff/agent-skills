---
type: implementation-report
status: completed
bug: 'bug.27'
mode: 'general'
started: '2026-12-11T06:00:10Z'
---

# Implementation Report — bug.27

**Started:** 2026-12-11T06:00:10Z
**Finished:** 2026-12-11T10:02:45Z
**Final Status:** Completed
**Branch model:** bugfix (base: develop, PR target: develop)
**Severity / Priority:** Major / High
**Lite mode:** off
**Fix Iterations:** 7

## Pipeline Progress

| Step | Skill | Status | Notes | Subagent summary ref | Completed (UTC) |
|------|-------|--------|-------|----------------------|-----------------|
| 1 | create-branch | ✅ Done | Branch `bugfix/bug.27.lockctl-mkdir-not-atomic` created at `0600ffb68`; not pushed | — | 2026-12-11T06:00Z |
| 2 | review-bug | ✅ Done | READY TO FIX 9/10 (`bug.27.review.1`); 2b: branch pushed, issue #1062 opened, card In Progress | — (pre-pass ran in-line) | 2026-12-11T06:06Z |
| 3 | investigate-fix | ✅ Done | Lock taken with `ln`; 8 tests added, 2 adjusted; `ci:fast` 9,760 passed, 0 failed | — | 2026-12-11T06:21Z |
| 4 | create-pr | ✅ Done | PR #1063: https://github.com/Gamaroff/agent-skills/pull/1063 | — | 2026-12-11T06:22Z |
| 5–6 | verify-fix loop | ✅ Done | PASS at verify 8 (5 in the loop's limit, 3 more approved by the user); 7 fix rounds | — | 2026-12-11T09:46Z |
| 7 | finalise-close | ✅ Done | DoD accepted (`bug.27.dod.1`); bug closed; #1062 closed, card Done | 4 DoD agents, results in `bug.27.dod.1` | 2026-12-11T10:02Z |
| 8 | commit-changes | ✅ Done | Report, bug file and registry row committed together | — | 2026-12-11T10:03Z |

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
- 2026-12-11T06:21Z — Step 4 scope: the bug directory plus the directory of each changed file (`.claude/state/step4-scope-paths.txt`). The first list was built against a stale local `develop` and held task 360's directories; it was rebuilt against `origin/develop` before anything was staged.
- 2026-12-11T06:22Z — Step 4: commit `5b5c706ba` pushed; PR #1063 opened to `develop`, state OPEN. The PR body was written in-line, not by a subagent. Issue comment `in-review`: `posted`. Board: `in-review` and `in-qa` are both `stage-disabled`, so the card stays In Progress.
- 2026-12-11 — Step 5–6: the loop limit (5 verifies) was reached with one low-severity finding open. The user approved three steps beyond it, one at a time: fix CR5-1 and review that change only; fix both cycle 6 findings and have one last review with a narrower blocking rule; fix all five cycle 7 findings, run the suite and close without another review.
- 2026-12-11 — Step 5–6: `fix_cycle` was supplied to each fix round by this loop. The fix summaries for rounds 2 to 7 were posted as one comment on the PR and on #1062 (`qa-fix-7`), not one each. The passing result was posted as `qa-cycle-8`.
- 2026-12-11 — Board: `ready-for-merge` and `changes-requested` are `stage-disabled`, so the card did not move.
- 2026-12-11 — The user said to merge the PR when it is ready. That covers the merge of #1063 only.
- 2026-12-11T09:53Z — Step 7: DoD accepted. CI reading 1: SUCCESS @ `d2da90aa33c3`; CI reading 2: SUCCESS @ `dc35589fbc82`, over 6 checks. The second poll ran without the docs-only rule, so it waited for the commit's own CI.
- 2026-12-11T09:53Z — Step 7: the security agent planned 39 probe cases on `lockctl.sh` (6 controls); 78 runs, 0 reproduced, 0 escapes.
- 2026-12-11T10:02Z — Step 7: `/finalise` posted the canonical PR comment, closed #1062 (read back: CLOSED) and moved the card In Progress → Done. The issue's two document links now point at `develop`; they were changed in the issue body directly, so no sync ran.
- 2026-12-11T10:02Z — Step 7: Resolution Summary written; bug file and registry row `closed`.

## Issues Log

- 2026-12-11T06:26Z — `run.sh` was edited while a `test:remote` run of it was in progress. Bash reads a script as it runs, so the edit could have broken that run. It ended normally.
- 2026-12-11T06:26Z — The bug report and the PR description said `--unlock` can remove a live lock only when two `--unlock` calls overlap. One is enough (CR-1). Both were corrected.
- 2026-12-11T06:51Z — The cycle 1 fix summary was first posted to the PR with only its lead: `tracker-comment.js` deletes its `--body-file` after posting, and the PR comment was built from that file afterwards. The comment was edited to carry the full text.

## QA Iteration History

### Verify Cycle 1 — 2026-12-11

**Regression test**: pass
**Suite + lint**: pass (`ci:fast` on the LAN server at `5b5c706ba`: 9,762 passed, 0 failed, 3 skipped)
**Code review**: 2 blocking findings (CR-1, CR-2) · Applied non-blocking: 1 (CR-3) · Declined: 0
**Fast gate**: pass (`ci:fast` on the LAN server with the fixes: 9,763 passed, 0 failed, 3 skipped)
**Verdict**: FAIL
**Action**: Running qa-fix (cycle 1 of 5). Fix commit `66d65ba7b`, pushed.

### Verify Cycle 2 — 2026-12-11

**Regression test**: pass
**Suite + lint**: pass (`ci:fast` on the LAN server on this code: 9,763 passed, 0 failed, 3 skipped)
**Code review**: 1 blocking finding (CR2-1, introduced by the CR-3 fix) · Applied non-blocking: 1 (CR2-2) · Declined: 0
**Fast gate**: pass (`ci:fast` on the LAN server with the cycle 2 fixes: 9,765 passed, 0 failed, 3 skipped)
**Verdict**: FAIL
**Action**: Running qa-fix (cycle 2 of 5). The qa-fix text was already loaded this session and was followed, not loaded again. These fixes were reviewed before they were committed, and are committed with cycle 3's.

### Verify Cycle 3 — 2026-12-11

**Regression test**: pass
**Suite + lint**: pass (the run above)
**Code review**: 2 blocking findings (CR3-1, CR3-2) · Applied non-blocking: 2 (CR3-3, CR3-4) · Declined: 0
**Fast gate**: pass (`ci:fast` on the LAN server with the cycle 3 fixes: 9,767 passed, 0 failed, 3 skipped)
**Verdict**: FAIL
**Action**: Running qa-fix (cycle 3 of 5). Narrowing residue: how `lockctl.sh` decides that nobody holds a lock (repeat subject). Move: consolidate — one function that proves it, in place of a check at each site. Fix commit `c5c86c0bf` (with cycle 2's), pushed.

### Verify Cycle 4 — 2026-12-11

**Regression test**: pass
**Suite + lint**: pass (the cycle 3 fast gate, on `c5c86c0bf`)
**Code review**: 1 blocking finding (CR4-1, low severity) · Applied non-blocking: 0 · Declined: 0
**Fast gate**: pass (`ci:fast` on the LAN server with the cycle 4 fix: 9,768 passed, 0 failed, 3 skipped)
**Verdict**: FAIL
**Action**: Running qa-fix (cycle 4 of 5). Narrowing residue: a failed look read as "nothing there" (repeat subject). Move: patch — one site was left, and both scripts were read from end to end for others. Cycle 5 is the last verify, so a blocking finding there goes to Loop Limit Escalation.

### Verify Cycle 5 — 2026-12-11

**Regression test**: pass
**Suite + lint**: pass (the cycle 4 fast gate)
**Code review**: 1 blocking finding (CR5-1, low severity: `take` says it could not create the lock when the lock directory exists but cannot be searched) · Applied non-blocking: 0 · Declined: 0
**Verdict**: FAIL
**Action**: Loop limit reached (5 of 5), so the run stopped and asked the user. The user approved one more round: fix CR5-1 and the documentation cleanup CR5-2, run the suite, and review that change only.

### Verify Cycle 6 (approved by the user) — 2026-12-11

**Regression test**: pass
**Suite + lint**: pass (`ci:fast` on the LAN server with the CR5 fixes: 9,770 passed, 0 failed, 3 skipped)
**Code review**: 1 blocking finding (CR6-1, low severity: the CR5-1 check can call a lock unknown while a release is removing it) · Applied non-blocking: 1 (CR6-2, the by-hand removal command fails on a directory that cannot be opened) · Declined: 0
**Verdict**: FAIL
**Action**: Stopped and asked the user. The user chose to fix both, run the suite and have one last limited review, with a narrower rule for that review: only a finding that could let two runs share a lock, or remove a live run's lock, blocks the close. Anything smaller is recorded in the bug report and reported to the user. Fix commit `e778dc9cc` (with cycles 4 and 5's), pushed.

### Verify Cycle 7 (the last limited review) — 2026-12-11

**Regression test**: pass
**Suite + lint**: pass (`ci:fast` on the LAN server on this code: 9,771 passed, 0 failed, 3 skipped)
**Code review**: no path in the code by which two runs hold one lock or a live lock is removed. 5 low-severity findings (CR7-1 to CR7-5). CR7-1 touches the user's blocking rule: `--unlock` prints a ready-to-paste removal command also when it has just judged the lock live, and a person who runs it then removes a live run's lock.
**Verdict**: stopped for the user's decision, because CR7-1 can be read as meeting the agreed rule.
**Action**: The user chose to fix all five, run the suite and close without another review, and then said to merge the PR when it is ready.

### Verify Cycle 8 (closing) — 2026-12-11

**Regression test**: pass
**Suite + lint**: pass (`ci:fast` on the LAN server: 9,774 passed, 0 failed, 3 skipped)
**Code review**: not run on the CR7 fixes, by the user's decision · Declined: 0
**Fast gate**: n/a
**Verdict**: PASS
**Action**: Proceeding to finalise

## Completion

**Branch:** bugfix/bug.27.lockctl-mkdir-not-atomic
**PR:** https://github.com/Gamaroff/agent-skills/pull/1063
**DoD Summary:** `bug.27.dod.1.lockctl-mkdir-not-atomic.md`

**Completion Summary:** The `test:remote` run lock is now taken with `ln` instead of `mkdir`, so one run holds it. Releasing, unlocking, reaping and pruning no longer read a failed check as "no lock". It took 8 verify cycles and 7 fix rounds, 3 of the cycles past the loop's limit with the user's approval. The last round of fixes had the full suite and mutation checks but no code review of its own. One gap is left and recorded: a lock that changes hands between `unlock`'s last read of the owner and its removal.

**Found and left for later:** `testing-remote.md` says a live run's lock is never removed, which is slightly stronger than that gap, and it does not say that `--prune-images` refuses when one lock cannot be read; `run.sh` does not check whether the `git ls-files` command behind its sync exclude list failed (older than this bug, seen while reading, not tested).
