---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'High'
created: '2027-01-01'
related: 'none — cross-cutting (no single owner)'
description: 'An access restriction the config reader did not read could resolve to `full`: an unknown key, a crash on an unprintable value, or a refused file that spells `access` indirectly'
---

**Bug ID**: bug.32.config-fails-open-on-unread-access
**Related**: None — cross-cutting bug (no single owner)
**Status**: ✅ Closed
**Priority**: High
**Severity**: Major
**Created**: 2027-01-01
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: Several `skills-config.yaml` shapes that restrict access resolve `access.tracker` to `full`.

**Expected Behavior**: The declared value, or a refusal.

**Actual Behavior**: `full`, at exit 0.

**Impact**: An access restriction fails open. Most shapes need an unusual file. A misspelt key (`Tracker:`) is an ordinary mistake.

---

## Reproduction Steps

**Environment**: v0.76.2, both reader tiers, unless the table says otherwise.

**Steps to Reproduce**: write one of these as `skills-config.yaml`, then run `bash -c 'source <repo>/shared/resources/resolve-platform.sh && echo $ACCESS_TRACKER'`.

| Shape                                                             | Why it resolved `full`                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `access: {Tracker: manual}`, or `access: {"<<": …}`               | Unknown keys under `access:` were ignored                                      |
| A value python cannot print (`"\ud800"`), merged into `access`    | Tier 1 crashed and the awk tier answered without its subset scan (python tier) |
| `"acc\x65ss": …` or `? !!str access`, in a file that is refused   | The gate looked for the text `access:`                                         |
| `x: &k access` then `*k : {tracker: manual}`                      | The same gate. See below                                                       |
| A UTF-16 file                                                     | The gate could not search it                                                   |

**The alias shape is a regression in v0.76.2.** v0.76.1 loaded it and resolved `manual` on the python tier. The bug 31 fix refuses the file, and the gate then missed the word `access`.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

**Screenshots/Videos/Test Output**: each shape printed `full` before the fix.

**Related Files**: `shared/resources/read-config.sh`, `shared/resources/resolve-platform.sh`, `shared/resources/tracker-access.test.sh`.

Three of the shapes are findings 2 to 4 of the [bug 30 security report](../bug.30.pyyaml-605-drops-merge-source/bug.30.security.1.pyyaml-605-drops-merge-source.md). The alias regression and the UTF-16 file were found while fixing them.

---

## Scope & Impact

**Reference**: every skill that sources `resolve-platform.sh`. No single story or task owns it.

---

## Developer Fix Cycle

### Iteration 1

**Date**: 2027-01-01
**Developer**: Claude Code

**Root Cause**: three places treated "not read" as "not declared".

**Fix Description**:

- A key under `access:` other than `tracker` and `vcs` is refused, on both tiers.
- A crash in the python reader is a refusal, not a reason to ask the awk tier.
- A refused file counts as declaring no access only if it has no NUL byte, no backslash in a double-quoted string, and no `access` outside a comment line.
- The awk tier refuses a UTF-16 byte-order mark.

**Files Modified**: the three files above and the bundled copies.

**Testing**: 44 new assertions failed before the fix. `tracker-access.test.sh` passes on PyYAML 6.0.3, 6.0.4 and 6.0.5. The shapes were also run under zsh and gawk.

**QA Verification**: self-verified, ✅ Fixed. No independent review of the fix ran.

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
**Final Fix Details**: a restriction that was not read is now refused.
