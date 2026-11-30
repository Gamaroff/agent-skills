---
type: implementation-report
status: in-progress
bug: 'bug.23'
mode: 'general'
started: '2026-11-30T08:36:34Z'
---

# Implementation Report — bug.23

**Started:** 2026-11-30T08:36:34Z
**Finished:** —
**Final Status:** In Progress
**Branch model:** bugfix (base: develop, PR target: develop)
**Severity / Priority:** Major / High
**Lite mode:** off
**Fix Iterations:** 0

## Pipeline Progress

| Step | Skill | Status | Notes | Subagent summary ref | Completed (UTC) |
|------|-------|--------|-------|----------------------|-----------------|
| 1 | create-branch | ✅ Done | `bugfix/bug.23.installer-prompts-ignore-secrets-file` at `0060e1401` (local only; bug-doc commit cherry-picked from the docs branch) | | 2026-11-30T08:37Z |
| 2 | review-bug | ✅ Done | READY TO FIX 9/10; review `bug.23.review.1.fix-readiness.md`; 2b: branch pushed, issue #981 opened, on board, work-started signalled | | 2026-11-30T08:38Z |
| 3 | investigate-fix | ✅ Done | `env_get` reads `.secrets/tooling.env` then `.env`; 8 regression tests, 3 red pre-fix | | 2026-11-30T08:41Z |
| 4 | create-pr | ⏳ Pending | | | |
| 5–6 | verify-fix loop | ⏳ Pending | | | |
| 7 | finalise-close | ⏳ Pending | | | |
| 8 | commit-changes | ⏳ Pending | | | |

## Decisions Log

- 2026-11-30T08:36:34Z — Bug resolved: docs/bugs/bug.23.installer-prompts-ignore-secrets-file/bug.23.installer-prompts-ignore-secrets-file.md (mode=general, prefix=bug.23)
- Lite mode: off — severity=Major, priority=High
- Branch model: bugfix (source: asked, user chose the Recommended option); base develop (derived-from-Q1); PR target develop (derived-from-Q1)

- Fix: `env_get` in `scripts/setup-consumer.sh` searches `$CRED_FILE` then `.env`, first non-empty value wins; `CRED_FILE` declared above it (duplicate removed).
- Regression test: `shared/resources/tests/setup-consumer-prompt-defaults.test.mjs` (8 tests; 3 fail with the fix reverted, 8/8 pass with it).
- Not done (decision): the optional `write_env_files` guard against writing an empty value over a non-empty one. The prompt fix removes the path that produced the empty value; the guard is a separate hardening.
- `.sed -i` was used once for the `new → in-progress` status flip (project rule prefers Edit); the result was checked by grep.

## Issues Log

## Completion

**Branch:** —
**PR:** —
**DoD Summary:** —
