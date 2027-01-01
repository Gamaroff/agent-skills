---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'High'
created: '2027-01-01'
related: 'none — cross-cutting (no single owner)'
description: 'Without PyYAML a comment inside `access:` drops the restriction; other layouts, misspelt blocks and `PYTHONPATH` also reach `full` or run repository code'
---

**Bug ID**: bug.33.access-restrictions-read-as-full
**Related**: None — cross-cutting bug (no single owner)
**Status**: ✅ Closed
**Priority**: High
**Severity**: Major
**Created**: 2027-01-01
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: The config reader could resolve a declared `access.tracker` restriction to `full`.

**Expected Behavior**: The declared value, or a refusal.

**Actual Behavior**: `full`, at exit 0. With `PYTHONPATH` set, code from the repository also ran.

**Impact**: An access restriction fails open. The largest case is an ordinary file on a host without PyYAML.

---

## Reproduction Steps

**Environment**: v0.76.3.

**Steps to Reproduce**: on a host without PyYAML (or with `AGENT_SKILLS_CONFIG_TIER=awk`), write:

```yaml
access:
# agents must not write to the tracker
  tracker: manual
```

Then run `bash -c 'source <repo>/shared/resources/resolve-platform.sh && echo $ACCESS_TRACKER'`. It prints `full`.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

The [independent security review of bug 32](../bug.32.config-fails-open-on-unread-access/bug.32.security.1.config-fails-open-on-unread-access.md) lists every shape. Its findings 1 to 9 are this bug.

**Related Files**: `shared/resources/read-config.sh`, `shared/resources/resolve-platform.sh`, `shared/resources/tracker-access.test.sh`.

---

## Scope & Impact

**Reference**: every skill that sources `resolve-platform.sh`. No single story or task owns it.

---

## Developer Fix Cycle

### Iteration 1

**Date**: 2027-01-01
**Developer**: Claude Code

**Root Cause**: the awk tier is a set of line patterns, and any line it did not match read as "not declared". Bugs 30 to 32 each closed some shapes and left others.

**Fix Description**:

- The awk tier reads `access:` positively. It accepts a block of `key: value` lines at one indent, or a one-line flow mapping of plain words. Anything else under it is refused, as are indented or flow-style documents, line breaks other than LF and CRLF, and NUL bytes.
- A comment no longer ends a block.
- Both tiers refuse a top-level key that only looks like the block, and an empty mode.
- Python runs with `PYTHONPATH` emptied.
- Forcing the python tier where it cannot run halts.
- The refused-file gate is one `awk` command, so `pipefail` cannot turn "found" into "not found", and it no longer calls a line holding U+2028 a comment.

**Files Modified**: the three files above, `platform-detection.md` and the bundled copies.

**Testing**: new cases in `tracker-access.test.sh` failed before the fix and pass after it.

**QA Verification**: self-verified, ✅ Fixed. The review's probe cases and its differential fuzzer were re-run against the fix. No new independent review ran.

**Not fixed** (findings 10 and the "Also noted" list): `tracker:` and `vcs:` written in unread layouts still resolve to `github`; sourcing from a subdirectory, or a dangling config symlink, still resolves `full`; a file that starts with `---` is still outside the awk subset.

---

## Status History

| Date       | Status | Changed By  | Notes       |
| ---------- | ------ | ----------- | ----------- |
| 2027-01-01 | New    | Claude Code | Bug created |
| 2027-01-01 | Closed | Claude Code | Fixed       |

---

## Resolution Summary

**Final Status**: Closed
**Total Iterations**: 1
**Final Fix Details**: the awk tier accepts only the `access:` layouts it knows; misspelt blocks, empty modes and `PYTHONPATH` are closed on both tiers.
