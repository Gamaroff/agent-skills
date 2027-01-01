---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'Medium'
created: '2027-01-01'
related: 'none — cross-cutting (no single owner)'
description: 'Ten python3 calls on the Bitbucket and Jira paths import from the current directory, so a json.py or urllib folder in the repository runs as code'
---

**Bug ID**: bug.37.python-calls-import-from-cwd
**Related**: None — cross-cutting bug (no single owner)
**Status**: 🆕 New
**Priority**: Medium
**Severity**: Major
**Created**: 2027-01-01
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: `python3 -c '…'` and `python3 - <<EOF` put the current directory first on Python's import
path. Ten calls in shared scripts and skills use one of these forms without `-I`, and import `json` or
`urllib`. A file of that name in the directory they run from is executed.

**Expected Behavior**: The calls import the standard library only, whatever the repository holds.

**Actual Behavior**: A `json.py` or a `urllib/` folder in the current directory runs, with the user's
permissions and environment.

**Impact**: Code in a checked-out repository can run when a skill is used there. All ten calls are on
Bitbucket or Jira paths, so a project on GitHub alone does not reach them. The config reader had the
same fault with `yaml.py`, and it is already fixed there.

---

## Reproduction Steps

**Environment**: any Python 3; any folder holding a `json.py` or a `urllib/__init__.py`.

**Steps to Reproduce**:

1. In an empty folder, create a `json.py` that writes a marker file.
2. From that folder, run line 137 of `shared/resources/qa-ci-read.sh` with `WORK` set to a folder that
   holds a `pr.json`.
3. The marker file appears.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

Run on 2027-01-01, with the lines taken from the files as they stand:

| Call | Planted file that ran |
| --- | --- |
| `shared/resources/qa-ci-read.sh:137` | `json.py` |
| `skills/review-pr/SKILL.md:334` | `urllib/` |
| `skills/review-pr/SKILL.md:425` | `urllib/` |
| the `python3 -` form, on its own | `json.py` |

The other calls have the same form and were read, not run.

**Affected calls**, found with
`git grep -n -E 'python3? (-[A-Za-z]+ )*(-c|- |-$|<<)' -- shared/resources 'skills/*/SKILL.md' 'skills/*/scripts' scripts`
and then read one by one:

- `shared/resources/pr-read.sh:171`
- `shared/resources/qa-ci-read.sh:137`, `:138` and `:148`
- `shared/resources/tick-pr.sh:294`
- `skills/finalise/SKILL.md:1641` and `:3325`
- `skills/qa-fix/SKILL.md:265`
- `skills/review-pr/SKILL.md:334` and `:425`

---

## Scope & Impact

**Reference**: shared scripts and three skills. No single story or task owns it.

**How It Failed**: each call was written on its own, and nothing checks the form. The fix needs a test
that fails on a new call without isolation, or the next one will repeat it. `-I` is the likely fix; it is
already used in `shared/resources/set-github-project-estimate.sh`.

---

## Developer Fix Cycle

Not started.

---

## Status History

| Date       | Status | Changed By  | Notes       |
| ---------- | ------ | ----------- | ----------- |
| 2027-01-01 | New    | Claude Code | Bug created |
