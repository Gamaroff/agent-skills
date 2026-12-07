---
type: implementation-report
status: completed
bug: 'bug.24'
mode: 'general'
started: '2026-12-07T18:59:28Z'
---

# Implementation Report — bug.24

**Started:** 2026-12-07T18:59:28Z
**Finished:** 2026-12-07T20:16Z
**Final Status:** ✅ Closed — DoD accepted (`bug.24.dod.1`)
**Branch model:** bugfix (base: develop, PR target: develop)
**Severity / Priority:** Minor / Low
**Lite mode:** off
**Fix Iterations:** 0

## Pipeline Progress

| Step | Skill | Status | Notes | Subagent summary ref | Completed (UTC) |
|------|-------|--------|-------|----------------------|-----------------|
| 1 | create-branch | ✅ Done | Branch `bugfix/bug.24.rerun-misses-ac-heading-command` created at `b18f9938d` | | (not measured) |
| 2 | review-bug | ✅ Done | READY TO FIX 9/10 (`bug.24.review.1.*`); 2b: branch pushed, issue #1041 created, work-started posted, card moved | | (not measured) |
| 3 | investigate-fix | ✅ Done | Fix + 2 regression tests; fast gate (`ci:fast` on .249, CI=true) 9632/9636 pass, 1 load-sensitive red not attributable (see Issues Log) | | (not measured) |
| 4 | create-pr | ✅ Done | PR #1042 → develop; commits `4e3e2e447` (fix), `bdc507cb4` (docs); in-review comment posted on #1041 | | (not measured) |
| 5–6 | verify-fix loop | ✅ Done | Cycle 1 PASS; 2 non-blocking review findings applied in `89791428a` | | 2026-12-07T19:43Z |
| 7 | finalise-close | ✅ Done | `/finalise --bug` ACCEPTED (`bug.24.dod.1`; security boundary probed: 12 executed, 0 reproduced); Part B: Resolution Summary, `status: closed`, registry row `closed`, #1041 CLOSED | | 2026-12-07T20:16Z |
| 8 | commit-changes | ✅ Done | Bug file, registry and this report committed and pushed | | 2026-12-07T20:16Z |

## Decisions Log

- 2026-12-07T18:59Z — Bug resolved: docs/bugs/bug.24.rerun-misses-ac-heading-command/bug.24.rerun-misses-ac-heading-command.md (mode=general, prefix=bug.24)
- 2026-12-07T18:59Z — Dispatched by develop-next (B24, source bug-registry) with `--defaults`. Phase 0d answers: branchModel=bugfix (recommended), base=develop (recommended), target=develop (recommended), mode=standard (detector); no questions asked, nothing refused.
- 2026-12-07T18:59Z — Lite mode: off — severity=Minor, priority=Low would allow it, but the resolver's detector chose `standard`, and the bug itself asks for a full QA loop (it changes answers on documents that read `none-named` today).
- (not measured) — Branch created directly with `git checkout -b` off `develop` (create-branch's Bugfix row naming); not pushed (Step 2b pushes it).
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

- Step 7 — The CHANGELOG had no `(bug 24)` entry, although `changelog.enforce` is on. It was added at `1c4422efb` before the DoD agents were dispatched, so that agent 4 judged a real entry.
- Step 7 — `CI reading 1: SUCCESS @ 1c4422efbd82` (6 checks); `CI reading 2: SUCCESS @ 8808db44cd85` (6 checks, after 240s). Neither reading used the docs-only rule.
- Step 7 — The security agent recorded `boundary: true`. Its plan was extracted from the transcript (sha256 `8464a5d9…`) and run by `/finalise`: 12 cases executed, 0 reproduced, 0 escapes. Three heading spellings were raised as spec challenges for the owner (an indented AC heading, a setext AC heading, a tab after the `#`s). Both branches miss them, and the gap predates this fix.
- Step 7 Part B4 — read back `gh issue view 1041` → `CLOSED`; board `done` answered `already`. The Document links were re-pointed to `develop`.

## QA Iteration History

### Verify Cycle 1 — 2026-12-07
**Regression test**: pass
**Suite + lint**: pass (`finalise-rerun-at-head.test.mjs` 58/58; Prettier clean — the repo's only lint)
**Code review**: clean (0 blocking) · Applied non-blocking: 2 (CR-1: the `finalise.rerunAtHead` row in the configuration reference now names the refusal — the only other place listing these refusals, found by grep; CR-2: a document read whole gets its own message, pinned by a test and checked by mutation) · Declined: 0
**Fast gate**: n/a (the cycle passed at 5a)
**Verdict**: PASS
**Action**: Proceeding to finalise. Commit `89791428a`. in-qa and ready-for-merge both `stage-disabled`.

## Issues Log

- Completed (UTC) times for Steps 1–4 were first written as estimates rather than read from `date -u`; two of them were later than the real time. They are corrected to `(not measured)`. Only `started` (18:59:28Z) and the Step 5–6 time were measured.

- Step 3 fast gate: `npm run test:remote` (CI=true) exited 1. 9632 of 9636 tests passed and 1 failed: `tests/test-clean-checkout.test.js`, in a hook, with `LOAD-SENSITIVE … took 22461 ms, over its 20000 ms budget`. Re-run alone (CI=true) it passed 13/13. The file is unrelated to the change, so the red is not attributable to it. The background notification reported exit 0, because the command's trailing `echo` masked the real status; the log's `exit=1` line is the real result.

- Step 7 — PR #1042 had no check suite at all until 19:51Z, about 25 minutes after the PR opened, and its mergeability read `UNKNOWN` until then. Nothing was re-pushed for it. The runs registered on their own and went green.
- Step 7 — Step 4 left out the CHANGELOG entry, and nothing before `/finalise` caught it. The fix was one commit (`1c4422efb`).

## Completion

**Branch:** bugfix/bug.24.rerun-misses-ac-heading-command
**PR:** https://github.com/Gamaroff/agent-skills/pull/1042
**DoD Summary:** `bug.24.dod.1.rerun-misses-ac-heading-command.md` — ✅ ACCEPTED
