---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'High'
created: '2026-11-30'
related: 'none — cross-cutting (no single owner)'
description: 'setup-consumer.sh reads existing credentials only from ./.env, so a repo that keeps them in .secrets/tooling.env is prompted for blank values it already has'
github_issue: 981
---

**Bug ID**: bug.23.installer-prompts-ignore-secrets-file
**GitHub**: [#981](https://github.com/Gamaroff/agent-skills/issues/981)
**Related**: None — cross-cutting bug (no single owner)
**Status**: ✅ Closed
**Priority**: High
**Severity**: Major
**Created**: 2026-11-30
**Assigned To**: Unassigned
**QA Engineer**: Unassigned

---

## Bug Description

**Summary**: The setup wizard's credential prompts look for an existing value in `./.env` only
(`env_get`, `scripts/setup-consumer.sh:126`). Since task 48, credentials live in
`.secrets/tooling.env` (`CRED_FILE`, line 475), and the installer's own loaders read that file first
and `.env` second. In a repo with no `.env`, every prompt reports no existing value.

**Expected Behavior**: `env_get` reads `CRED_FILE` first and `.env` second, the order the loaders use.
`prompt_secret` then shows `[currently set — Enter to keep]` and `prompt_plain` shows the stored value
as its default.

**Actual Behavior**: With credentials only in `.secrets/tooling.env`, `prompt_secret` shows
`(input hidden)` with no existing value, and `prompt_plain` shows no default. A user who presses Enter
gets an empty value.

**Impact**: A user re-running the wizard in a configured repo is asked to re-type credentials the repo
already holds. If they press Enter and then accept `Write live credentials` or answer `y` to
`Overwrite .secrets/tooling.env?` (the default is `N`), `write_env_files` writes empty
`BITBUCKET_API_TOKEN=` and `BITBUCKET_APP_PASSWORD=` lines over the real ones, and the file holds
the only copy. Bitbucket answers an unauthenticated request with 404, not 401, so the loss reads as
"no results" rather than "no credentials". The Jira prompts (`JIRA_URL`, `JIRA_USER_EMAIL`,
`JIRA_API_TOKEN`, `JIRA_PROJECT_KEY`, `JIRA_BOARD_ID`) share the same `env_get` and the same blind spot.

---

## Reproduction Steps

**Environment**: Linux, bash, `curl`, `jq`, `git`, `node`. Any repo with `.secrets/tooling.env` and no
root `.env`.

**Steps to Reproduce**:

1. In a repo with `.secrets/tooling.env` holding a non-empty `BITBUCKET_API_TOKEN`, and no `.env`, run
   `bash <(curl -fsSL https://raw.githubusercontent.com/Gamaroff/agent-skills/main/scripts/setup-consumer.sh)`.
2. Choose platform 3 (Bitbucket + Jira).
3. Read the `BITBUCKET_USERNAME` and `BITBUCKET_API_TOKEN` prompts.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

**Screenshots/Videos/Test Output**: Reported 2026-11-30 against a real repo (`rebirth-wallet`). Its
`.secrets/tooling.env` held non-empty `BITBUCKET_API_TOKEN` and `BITBUCKET_APP_PASSWORD` (counted with
`grep -cE`, values never printed) and the repo had no `.env`. The wizard prompted for a blank password.
`.secrets/tooling.env` was unchanged afterwards (mtime still 2026-11-05).

**Logs and Stack Traces**:

```
env_get() {                                  # scripts/setup-consumer.sh:126
  local key="$1"
  [[ ! -f ".env" ]] && return                # returns empty when only .secrets/tooling.env exists
  grep -E "^${key}=" ".env" ...
}
```

Callers: `prompt_plain` and `prompt_secret` (lines 135 and 153), used for the Bitbucket pair (419-420)
and the five Jira values (441-445).

**Related Files**: `scripts/setup-consumer.sh` (`env_get`, `CRED_FILE` at line 475, `collect_env_vars`,
`write_env_files`, `_report_env_migration`). Task 48 (`task.48.credential-file-discovery`) moved the
location and updated the loaders but not `env_get`.

---

## Scope & Impact

**Reference**: `scripts/setup-consumer.sh`, every credential prompt for Bitbucket and Jira, in every
consumer repo that adopted `.secrets/tooling.env` (the layout the wizard itself has written since
task 48).

**How It Failed**: Task 48 changed where credentials live and taught the loaders the new order, but
left the prompt-default reader on the old path. No test covers the prompt defaults, so the two
locations drifted. Nothing owns the whole wizard: it belongs to no single story or task, which is why
this is a general bug.

**Suggested fix** (for the fixing session to verify, not a decision): make `env_get` read `CRED_FILE`
first and `.env` second, and declare `CRED_FILE` above its first use. Add a regression test that runs
`prompt_secret` against a repo holding only `.secrets/tooling.env` and asserts the existing value is
kept on Enter. Revert the fix and confirm the test fails. Consider also refusing to write an empty
value over a non-empty one in `write_env_files`, which is the step that turns the prompt bug into data
loss.

---

## Developer Fix Cycle

[This section will be filled by developer during fix process]

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-11-30
**Developer**: develop-bug (Claude)

**Reproduction**: `shared/resources/tests/setup-consumer-prompt-defaults.test.mjs` sources the wizard with `SETUP_CONSUMER_NO_MAIN=1` in a temp repo holding only `.secrets/tooling.env` and drives `prompt_secret` / `prompt_plain` with a bare Enter. On the unfixed code 3 of the 8 tests failed: the value came back empty (or `old` from the stale `.env`), and the prompt read `(input hidden)` instead of `[currently set — Enter to keep]`.

**Root Cause Analysis**: `env_get` (`scripts/setup-consumer.sh`, formerly line 126) returned early unless `./.env` existed and grepped that file only. `CRED_FILE` was declared about 350 lines later, so even a reader that wanted it could not have used it. Task 48 moved credentials to `.secrets/tooling.env` and updated the loaders, not this reader.

**Proposed Fix**: declare `CRED_FILE` beside `env_get`; make `env_get` search `CRED_FILE` then `.env`, returning the first non-empty value.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-11-30

**Root Cause**: `env_get` read `./.env` only; the installer's own credential file was never consulted for prompt defaults.

**Fix Description**:

- `CRED_FILE` is now declared once, directly above `env_get`; the later duplicate declaration was removed and replaced with a pointer comment.
- `env_get` checks `$CRED_FILE` first and `.env` second, per key, and returns the first non-empty value. An empty `KEY=` line in the first file does not hide a real value in the second.
- Not done: refusing to write an empty value over a non-empty one in `write_env_files` (the bug's optional hardening). With the prompt fixed, Enter keeps the stored value, so the empty-overwrite path no longer arises from this defect; left for a separate decision.

**Files Modified**:

- `scripts/setup-consumer.sh` — `env_get` reads both files; `CRED_FILE` moved above it
- `shared/resources/tests/setup-consumer-prompt-defaults.test.mjs` — added regression tests (8)

**Testing**:

- Regression tests fail on the pre-fix script (3 red: secret kept, plain default, file order) and pass after the fix (8/8)
- `setup-consumer-skill-exclusion.test.mjs` still passes (61/61); `bash -n` clean
- Importer audit (item 4): `env_get` is local to the wizard and is not a shared parser, and the change newly reads `.secrets/tooling.env`. Its only writers, `prompt_plain` and `prompt_secret`, feed `write_env_files`; the newly read values are the ones that file already holds, so they are safe to write back.

**Verification Steps for QA**:

1. In a temp repo with only `.secrets/tooling.env` holding `BITBUCKET_API_TOKEN`, source the script with `SETUP_CONSUMER_NO_MAIN=1`, run `prompt_secret BITBUCKET_API_TOKEN x` and press Enter: the prompt shows `[currently set — Enter to keep]` and the variable holds the stored value.
2. Run `CI=true node --test shared/resources/tests/setup-consumer-prompt-defaults.test.mjs`.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-11-30
**Verified by**: develop-bug

**Verification Result**: ✅ Fixed

**Notes**: Regression tests in `setup-consumer-prompt-defaults.test.mjs` pass (3 of 8 failed pre-fix). The full suite ran on the LAN server: 9281 passed, 0 failed. The diff code review found nothing. The reported failure no longer reproduces: with credentials only in `.secrets/tooling.env`, Enter keeps the stored value.

**Decision**: Closed (finalised in Step 7)

---

## Status History

| Date       | Status | Changed By | Notes       |
| ---------- | ------ | ---------- | ----------- |
| 2026-11-30 | New    | Claude     | Bug created |
| 2026-11-30 | New | ensure-bug-github-issue | GitHub issue created (#981) |
| 2026-11-30 | In Progress | develop-bug | Reproduced; investigation started |
| 2026-11-30 | Ready for QA | develop-bug | Fix implemented + regression test |
| 2026-11-30 | Ready for QA | develop-bug | Fix verified — bug scenario gone |
| 2026-11-30 | Ready for QA | finalise | DoD verified — bug.23.dod.1.installer-prompts-ignore-secrets-file.md |
| 2026-11-30 | Closed | develop-bug | Fix accepted; PR #982; issue #981 closed |

---

## Resolution Summary

**Final Status**: Closed (fixed)
**Total Iterations**: 1
**Time to Resolution**: Same day (2026-11-30), about 30 minutes from branch to accepted DoD
**Final Fix Details**: `env_get` in `scripts/setup-consumer.sh` now reads `.secrets/tooling.env` first and `.env` second and returns the first non-empty value; `CRED_FILE` is declared above it. Eight regression tests in `shared/resources/tests/setup-consumer-prompt-defaults.test.mjs` cover both prompt helpers (3 fail with the fix reverted). PR #982, issue #981, DoD `bug.23.dod.1.installer-prompts-ignore-secrets-file.md`, CI green on both readings.
**Lessons Learned**: When task 48 moved the credential file it updated the loaders but not the prompt-default reader, and no test covered the prompt defaults, so the two drifted. A change to where state lives needs a sweep for every reader of the old path. The optional hardening (refuse to write an empty value over a non-empty one in `write_env_files`) was not done; it is a separate decision.
