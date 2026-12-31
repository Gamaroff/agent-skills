---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'Medium'
created: '2026-12-31'
related: 'none — cross-cutting (no single owner)'
description: 'An alias used as a mapping key under `<<` drops a local override, so a declared `access.tracker: manual` resolves to `full`'
---

**Bug ID**: bug.31.alias-key-drops-merge-override
**Related**: None — cross-cutting bug (no single owner)
**Status**: 🆕 New
**Priority**: Medium
**Severity**: Major
**Created**: 2026-12-31
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: In the Python tier of `shared/resources/read-config.sh`, a local key written as an alias, beside a `<<` merge of the same key, is lost.

**Expected Behavior**: The local value overrides the merged one, or the file is refused.

**Actual Behavior**: The merged value wins. `access.tracker` declared `manual` resolves to `full`, at exit 0.

**Impact**: An access restriction fails open. It needs an unusual file, which is unlikely to be written by accident. The security review rated it High.

---

## Reproduction Steps

**Environment**: Python tier (PyYAML installed). Seen on PyYAML 6.0.4 and 6.0.5, and in v0.75.1 on 6.0.4.

**Steps to Reproduce**:

1. In an empty directory, write this `skills-config.yaml`:

   ```yaml
   access:
     <<:
       <<: {&k tracker: full}
       *k : manual
   ```

2. Run `bash -c 'source <repo>/shared/resources/resolve-platform.sh && echo $ACCESS_TRACKER'`.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

**Screenshots/Videos/Test Output**: the command prints `full`. The file asks for `manual`.

**Logs and Stack Traces**: none. There is no warning.

**Related Files**: `shared/resources/read-config.sh` (`_StrictLoader`, `_scan_keys`), `shared/resources/tracker-access.test.sh`.

Full review: [bug 30 security report](../bug.30.pyyaml-605-drops-merge-source/bug.30.security.1.pyyaml-605-drops-merge-source.md).

---

## Scope & Impact

**Reference**: every skill that sources `resolve-platform.sh`. No single story or task owns it.

**How It Failed**: the alias key is the same node object as the key in the merged mapping. The reviewer reports that refusing aliases in key position closed it in a scratch test on both versions; that fix is not yet applied or re-verified.

The same review also raised three lower findings (an unprintable value, a refused file, an unknown key under `access:`). They are in the report and are not part of this bug.

---

## Developer Fix Cycle

### Iteration 1

_Not started._

---

## Status History

| Date       | Status | Changed By  | Notes       |
| ---------- | ------ | ----------- | ----------- |
| 2026-12-31 | New    | Claude Code | Bug created |

---

## Resolution Summary

_Completed when the bug is closed._
