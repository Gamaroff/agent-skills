---
type: implementation-report
status: in-progress
bug: 'bug.23'
mode: 'general'
started: '2026-11-30T08:36:34Z'
---

# Implementation Report — bug.23

**Started:** 2026-11-30T08:36:34Z
**Finished:** 2026-11-30T09:21Z
**Final Status:** Completed
**Branch model:** bugfix (base: develop, PR target: develop)
**Severity / Priority:** Major / High
**Lite mode:** off
**Fix Iterations:** 1

## Pipeline Progress

| Step | Skill | Status | Notes | Subagent summary ref | Completed (UTC) |
|------|-------|--------|-------|----------------------|-----------------|
| 1 | create-branch | ✅ Done | `bugfix/bug.23.installer-prompts-ignore-secrets-file` at `0060e1401` (local only; bug-doc commit cherry-picked from the docs branch) | | 2026-11-30T08:37Z |
| 2 | review-bug | ✅ Done | READY TO FIX 9/10; review `bug.23.review.1.fix-readiness.md`; 2b: branch pushed, issue #981 opened, on board, work-started signalled | | 2026-11-30T08:38Z |
| 3 | investigate-fix | ✅ Done | `env_get` reads `.secrets/tooling.env` then `.env`; 8 regression tests, 3 red pre-fix | | 2026-11-30T08:41Z |
| 4 | create-pr | ✅ Done | PR #982 → develop; issue #981 commented | | 2026-11-30T08:42Z |
| 5–6 | verify-fix loop | ✅ Done | PASS on cycle 1; no qa-fix needed | | 2026-11-30T08:55Z |
| 7 | finalise-close | ✅ Done | DoD `bug.23.dod.1.…md` ACCEPTED; CI reading 1 and 2 SUCCESS; PR canonical comment posted; issue #981 closed and board `done`; bug `closed`, registry row `closed` | | 2026-11-30T09:20Z |
| 8 | commit-changes | ✅ Done | close-out docs commit pushed | | 2026-11-30T09:21Z |

## Decisions Log

- 2026-11-30T08:36:34Z — Bug resolved: docs/bugs/bug.23.installer-prompts-ignore-secrets-file/bug.23.installer-prompts-ignore-secrets-file.md (mode=general, prefix=bug.23)
- Lite mode: off — severity=Major, priority=High
- Branch model: bugfix (source: asked, user chose the Recommended option); base develop (derived-from-Q1); PR target develop (derived-from-Q1)

- Fix: `env_get` in `scripts/setup-consumer.sh` searches `$CRED_FILE` then `.env`, first non-empty value wins; `CRED_FILE` declared above it (duplicate removed).
- Regression test: `shared/resources/tests/setup-consumer-prompt-defaults.test.mjs` (8 tests; 3 fail with the fix reverted, 8/8 pass with it).
- Not done (decision): the optional `write_env_files` guard against writing an empty value over a non-empty one. The prompt fix removes the path that produced the empty value; the guard is a separate hardening.
- `.sed -i` was used once for the `new → in-progress` status flip (project rule prefers Edit); the result was checked by grep.

### Verify Cycle 1 — 2026-11-30
**Regression test**: pass
**Suite + lint**: pass (`npm run test:remote` on the LAN server: 9281 pass, 0 fail)
**Code review**: clean · Applied non-blocking: 0 · Declined: 0
**Fast gate**: n/a
**Verdict**: PASS
**Action**: Proceeding to finalise

- Tracker: issue #981 `in-qa` stage-disabled on this board.
- Finalise (bug mode): docs agent found no `(bug 23)` changelog entry (low); added to `CHANGELOG.md` `[Unreleased]` (`dfad6452a`), pushed before CI reading 1. Fix-evidence agent's only FAIL (Status History close-out row) was the expected pending close-out; written at 6a and Part B.
- CI reading 1: SUCCESS @ `dfad6452a7ff`; CI reading 2: SUCCESS @ `27d4870ba636` (both tree-equivalent to `e7ec4160ae47` per the poll).
- PR canonical comment posted (issuecomment-7273997851); issue #981 `done` comment posted, closed, board `already` Done.

## Issues Log

## Completion

**Summary:** Fixed the wizard's credential prompts so they read `.secrets/tooling.env` before `.env`. One fix iteration, one verify cycle (PASS), no qa-fix. A changelog entry was added during finalise. The bug is closed, issue #981 is closed, and PR #982 is open for merge.

**Branch:** `bugfix/bug.23.installer-prompts-ignore-secrets-file`
**PR:** [#982](https://github.com/Gamaroff/agent-skills/pull/982) → develop (open, not merged)
**DoD Summary:** `docs/bugs/bug.23.installer-prompts-ignore-secrets-file/bug.23.dod.1.installer-prompts-ignore-secrets-file.md`
