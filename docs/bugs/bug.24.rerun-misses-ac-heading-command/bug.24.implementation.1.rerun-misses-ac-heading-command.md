---
type: implementation-report
status: in-progress
bug: 'bug.24'
mode: 'general'
started: '2026-12-07T18:59:28Z'
---

# Implementation Report — bug.24

**Started:** 2026-12-07T18:59:28Z
**Finished:** —
**Final Status:** In Progress
**Branch model:** bugfix (base: develop, PR target: develop)
**Severity / Priority:** Minor / Low
**Lite mode:** off
**Fix Iterations:** 0

## Pipeline Progress

| Step | Skill | Status | Notes | Subagent summary ref | Completed (UTC) |
|------|-------|--------|-------|----------------------|-----------------|
| 1 | create-branch | ✅ Done | Branch `bugfix/bug.24.rerun-misses-ac-heading-command` created at `b18f9938d` | | 2026-12-07T19:00Z |
| 2 | review-bug | ✅ Done | READY TO FIX 9/10 (`bug.24.review.1.*`); 2b: branch pushed, issue #1041 created, work-started posted, card moved | | 2026-12-07T19:20Z |
| 3 | investigate-fix | ✅ Done | Fix + 2 regression tests; fast gate (`ci:fast` on .249, CI=true) 9632/9636 pass, 1 load-sensitive red not attributable (see Issues Log) | | 2026-12-07T20:05Z |
| 4 | create-pr | ⏳ Pending | | | |
| 5–6 | verify-fix loop | ⏳ Pending | | | |
| 7 | finalise-close | ⏳ Pending | | | |
| 8 | commit-changes | ⏳ Pending | | | |

## Decisions Log

- 2026-12-07T18:59Z — Bug resolved: docs/bugs/bug.24.rerun-misses-ac-heading-command/bug.24.rerun-misses-ac-heading-command.md (mode=general, prefix=bug.24)
- 2026-12-07T18:59Z — Dispatched by develop-next (B24, source bug-registry) with `--defaults`. Phase 0d answers: branchModel=bugfix (recommended), base=develop (recommended), target=develop (recommended), mode=standard (detector); no questions asked, nothing refused.
- 2026-12-07T18:59Z — Lite mode: off — severity=Minor, priority=Low would allow it, but the resolver's detector chose `standard`, and the bug itself asks for a full QA loop (it changes answers on documents that read `none-named` today).
- 2026-12-07T19:00Z — Branch created directly with `git checkout -b` off `develop` (create-branch's Bugfix row naming); not pushed (Step 2b pushes it).
- Step 2 — review-bug's two pre-pass checks (duplicate, already-fixed) ran in-line, not as Explore subagents: one registry grep and one scratch-test reproduction settled both. Independent Explore review did not run.
- Step 2b — label `severity:Minor` is not defined in the repository, so it was dropped; severity is in the issue body's Metadata table. Priority was set to P3 by `set-github-project-priority.sh`.
- Step 3 — root-cause localisation ran in-line, not through an Explore subagent: the bug report named the branch (`:1106`) and the cause, and reading the two branches confirmed it.
- Step 3 — fix summary:
  - `headingsOf` is one fence- and comment-aware walk over the headings, and `partsOf` is now built on it.
  - `textUnder` is one reader of the text under headings, shared by both branches.
  - In the entries branch, a listed command that is shown under an AC heading and named by no criterion is refused as `scan-broken` before anything runs. A document with an HTML block is searched whole.
  - Regression tests are the two `(bug.24)` tests in `finalise-rerun-at-head.test.mjs`.
- Step 3 — Behaviour change, recorded on purpose: a document where an entry names `a` and an AC heading shows an unnamed listed `b` now answers `scan-broken` where it used to answer `ran` (running only `a`). The bug's Expected requires this: `b` is a criterion that would otherwise go unrun with no report.
- Step 3 — Comment-hidden AC headings: the text under headings is read both with the comments removed and as written, as the empty branch already reads it. So an AC heading inside a comment that shows a listed, unnamed command is refused rather than read past (fail closed). No tracked document has that shape (corpus comparison).
- Step 3 — Corpus comparison: 5455 `*.md` files, pure functions only; `partsOf` 0 differences, empty-branch `under` 0 differences, new refusal fired on 0 documents. Calibrated three ways: the probe document fired, and a mutated `partsOf` (4381 differences) and a mutated `textUnder` (2169) were both detected. Limit: only one tracked document has entries plus an AC region, and it has no code span in it.
- Step 3 — Red-first: both new tests fail on the pre-fix engine (`none-named` and `ran` respectively). They were observed red before the fix was written, rather than through `red-first.js` worktrees.
- Step 3 — Mutation-proven: disabling the new check turns both bug.24 tests red. Disabling the whole-document arm turns the first one red.

## Issues Log

- Step 3 fast gate: `npm run test:remote` (CI=true) exited 1. 9632 of 9636 tests passed and 1 failed: `tests/test-clean-checkout.test.js`, in a hook, with `LOAD-SENSITIVE … took 22461 ms, over its 20000 ms budget`. Re-run alone (CI=true) it passed 13/13. The file is unrelated to the change, so the red is not attributable to it. The background notification reported exit 0, because the command's trailing `echo` masked the real status; the log's `exit=1` line is the real result.

## Completion

**Branch:** bugfix/bug.24.rerun-misses-ac-heading-command
**PR:** —
**DoD Summary:** —
