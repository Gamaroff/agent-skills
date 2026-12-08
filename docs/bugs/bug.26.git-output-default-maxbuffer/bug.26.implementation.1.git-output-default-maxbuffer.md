---
type: implementation-report
status: in-progress
bug: 'bug.26'
mode: 'general'
started: '2026-12-08T10:13:15Z'
---

# Implementation Report — bug.26

**Started:** 2026-12-08T10:13:15Z
**Finished:** —
**Final Status:** In Progress
**Branch model:** bugfix (base: develop, PR target: develop)
**Severity / Priority:** Major / High
**Lite mode:** off
**Fix Iterations:** 0

## Pipeline Progress

| Step | Skill | Status | Notes | Subagent summary ref | Completed (UTC) |
|------|-------|--------|-------|----------------------|-----------------|
| 1 | create-branch | ✅ Done | Branch `bugfix/bug.26.git-output-default-maxbuffer` created at `32cf21416` (develop); not pushed | — | 2026-12-08T10:13Z |
| 2 | review-bug | ✅ Done | review.1 READY TO FIX 9/10; 2b: branch pushed, issue #1046 created (board: work-started) | — | 2026-12-08T10:20Z |
| 3 | investigate-fix | ✅ Done | Guard widened (144 offenders → 0); every flagged git call bounded; mutation-proven; four CI failures green on the 811ddfe6e oversized tree | — | 2026-12-08T11:15Z |
| 4 | create-pr | ⏳ Pending | | | |
| 5–6 | verify-fix loop | ⏳ Pending | | | |
| 7 | finalise-close | ⏳ Pending | | | |
| 8 | commit-changes | ⏳ Pending | | | |

## Decisions Log

- 2026-12-08T10:13Z — Bug resolved: docs/bugs/bug.26.git-output-default-maxbuffer/bug.26.git-output-default-maxbuffer.md (mode=general, prefix=bug.26)
- 2026-12-08T10:13Z — Filed by develop-next after task.357 Step 7 HALT `ci-not-green-on-acceptance-head`; the owner approved "file a bug and fix it in its own PR to develop".
- 2026-12-08T10:13Z — Lock check: no active lock; the halt snapshot belongs to task.357 (a different item) and is left in place.
- 2026-12-08T10:13Z — Status `new`, proceed. Lite mode: off — severity=Major, priority=High.
- 2026-12-08T10:13Z — Answers (`--defaults`): branch model bugfix (recommended), base develop (recommended), PR target develop (recommended); nothing refused.
- 2026-12-08T10:13Z — Pre-fix red reading: `node --test tests/bundled-links.test.js` on the task.357 tree at 811ddfe6e (ls-files 1,048,677 bytes) → `spawnSync git ENOBUFS`.

- 2026-12-08T10:20Z — Step 2: `/review-bug` validate-and-apply → READY TO FIX 9/10 (0 critical, 0 important). Pre-pass ran in-line (single search each): duplicate none, reproduces likely. Report `bug.26.git-output-default-maxbuffer.review.1.git-output-default-maxbuffer.md`.
- 2026-12-08T10:20Z — Step 2b: branch pushed; `ensure-bug-github-issue` created #1046 (label `severity:Major` not defined in the repo, so it was skipped; priority P1 set); work-started comment posted; board transitioned.
- 2026-12-08T10:25Z — Step 3: root-cause localisation ran in-line, since the CI stack traces named the lines. The guard's population was the top level of `shared/resources/` only.
- 2026-12-08T10:30Z — Step 3: guard widened first and calibrated red: 144 offenders, including the four CI failures. Bundled `references/` copies are excluded only when a `shared/resources/` source exists; loop-supervisor's hand-written `references/` stay scanned.
- 2026-12-08T10:35Z — Step 3: the 144 sites were edited by four parallel general-purpose agents, each with its own file list, using the Edit tool only. All four reported every touched test file passing. Diff reviewed: nothing but `maxBuffer` and line wrapping.
- 2026-12-08T11:00Z — Step 3: the async `execFile` in `lib/executed-prose.mjs` was bounded too, because async `execFile` shares the 1 MiB default.
- 2026-12-08T11:05Z — Step 3: mutation proof: removing `maxBuffer` at `tests/bundled-links.test.js:54` turned the guard red and named the line; restoring it turned it green.
- 2026-12-08T11:05Z — Step 3: behaviour proof: a worktree at 811ddfe6e with this diff (`ls-files` 1,048,777 bytes) passes all four files that failed CI with ENOBUFS.
- 2026-12-08T11:10Z — Step 3: fast gate on .249 run 1 failed `format:check` (29 files wrapped by the agents). Fixed with prettier; `bundle:check` and the repo-wide `prettier --check` are clean.
- 2026-12-08T11:15Z — Step 3: fast gate run 2 hit .249's 30-minute limit (status 124). Load average was 30 with a tinker-city suite running. The only failure was the load-sensitive `bundle-missing-source.test.js` (62 s vs its 40 s budget), which passes alone (7/0). Not retried: the server is saturated. Hosted CI on the PR runs the same suite and is taken as the gate (Step 4/5 read it).

## Issues Log

- 2026-12-08 — Fast gate on .249 timed out under load (status 124). See the Decisions Log; hosted PR CI stands in.

## Completion

**Branch:** —
**PR:** —
**DoD Summary:** —
