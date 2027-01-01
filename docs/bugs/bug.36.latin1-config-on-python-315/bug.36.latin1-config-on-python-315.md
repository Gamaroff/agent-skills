---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Minor'
priority: 'High'
created: '2027-01-01'
related: 'none — cross-cutting (no single owner)'
description: 'On Python 3.15 a config that is not UTF-8 cannot be parsed, so tracker: jira is lost; it failed the v0.77.0 release job'
---

**Bug ID**: bug.36.latin1-config-on-python-315
**Related**: None — cross-cutting bug (no single owner)
**Status**: ✅ Closed
**Priority**: High
**Severity**: Minor
**Created**: 2027-01-01
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: On Python 3.15, a `skills-config.yaml` that is not UTF-8 cannot be parsed, even in a
locale of its encoding.

**Expected Behavior**: It is read in the encoding of the locale, so `tracker: jira` resolves `jira`.

**Actual Behavior**: It resolves `github`, with a warning that the file could not be parsed.

**Impact**: The `v0.77.0` release job failed on it, so that release was published by hand. A declared
access level is not lost: a file that mentions `access` and cannot be parsed halts.

---

## Reproduction Steps

**Environment**: Python 3.15, or any Python run with `-X utf8`.

**Steps to Reproduce**: a config with a Latin-1 byte in a comment and `tracker: jira`, resolved with
`LANG` set to a Latin-1 locale.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

`release.yml` run 53160922772: `FAIL a Latin-1 comment in a Latin-1 locale → jira` on CPython 3.15.3.

**Related Files**: `shared/resources/read-config.sh`, `shared/resources/tracker-access.test.sh`.

---

## Scope & Impact

**Reference**: every skill that sources `resolve-platform.sh`. No single story or task owns it.

---

## Developer Fix Cycle

### Iteration 1

**Date**: 2027-01-01
**Developer**: Claude Code

**Root Cause**: the fallback decoding asked `locale.getpreferredencoding(False)`, which answers
`utf-8` in UTF-8 mode. Python 3.15 turns that mode on by default. The release job installs the newest
Python, and every earlier check ran an older one (task 396).

**Fix Description**: ask `locale.getencoding()` where it exists (3.11 and later). A test forces UTF-8
mode, so it holds on any Python.

---

## Status History

| Date       | Status       | Changed By  | Notes       |
| ---------- | ------------ | ----------- | ----------- |
| 2027-01-01 | New          | Claude Code | Bug created |
| 2027-01-01 | Ready for QA | Claude Code | Fixed       |
| 2027-01-01 | Closed       | Claude Code | Review and Python 3.15 run clean |

---

## Resolution Summary

**Final Status**: Closed
**Total Iterations**: 1
**Final Fix Details**: the reader asks Python for the locale's own encoding, which UTF-8 mode does not
change. An independent review of the branch found nothing against it. Reverting the fix turns its test
red, and `tracker-access.test.sh` passes on Python 3.15.2 with PyYAML 6.0.5.
