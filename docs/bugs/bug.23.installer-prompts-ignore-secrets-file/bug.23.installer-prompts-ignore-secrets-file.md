---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'High'
created: '2026-11-30'
related: 'none — cross-cutting (no single owner)'
description: 'setup-consumer.sh reads existing credentials only from ./.env, so a repo that keeps them in .secrets/tooling.env is prompted for blank values it already has'
---

**Bug ID**: bug.23.installer-prompts-ignore-secrets-file
**Related**: None — cross-cutting bug (no single owner)
**Status**: 🆕 New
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
| 2026-11-30 | New    | Claude     | Bug created |

---

## Resolution Summary

[Will be completed when bug is closed]

**Final Status**: [Closed status]
**Total Iterations**: [Number]
**Time to Resolution**: [Duration]
**Final Fix Details**: [Summary]
**Lessons Learned**: [Key takeaways]
