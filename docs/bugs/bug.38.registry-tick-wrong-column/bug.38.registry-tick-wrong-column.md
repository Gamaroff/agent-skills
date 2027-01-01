---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'Medium'
created: '2027-01-01'
related: 'none — cross-cutting (no single owner)'
description: 'When a task registry heads its title column "Task", finalise writes accepted into the wrong column and reports success'
github_issue: 681
---

**Bug ID**: bug.38.registry-tick-wrong-column
**Related**: None — cross-cutting bug (no single owner)
**GitHub Issue**: [#681](https://github.com/Gamaroff/agent-skills/issues/681)
**Status**: 🆕 New
**Priority**: Medium
**Severity**: Major
**Created**: 2027-01-01
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: The registry parser does not know `Task` as a name for the title column. It then drops the
whole header without a warning and reads the columns by their default positions.

**Expected Behavior**: The Status cell changes to `accepted`. If the header cannot be read, nothing is
written and the message says why.

**Actual Behavior**: The Category cell changes to `accepted`, the Status cell keeps `Planned`, and the
result is `ticked`.

**Impact**: `/finalise` damages a row in a project's task registry and reports success. `/develop-next`
reads the same table, so it also sees the wrong status and priority.

---

## Reproduction Steps

**Environment**: a project whose task registry has the header
`| ID | Task | Category | Priority | Status | Depends on |`.

**Steps to Reproduce**:

1. Add a row for a task with category `other` and status `Planned`.
2. Set that task's document to `status: accepted`.
3. Run `registry-tick.js --file <the task document> --json`.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

Run on 2027-01-01 in a temporary project, on the code released as `v0.77.0`:

| Title column header | Result | Row afterwards |
| --- | --- | --- |
| `Task` | `ticked`, `other` → `accepted` | Category `accepted`, Status `Planned` |
| `Title` | `ticked`, `planned` → `accepted` | Category `other`, Status `accepted` |

**Related Files**: `skills/develop-next/scripts/select-next.mjs` (`COLUMN_ALIASES`, `mapHeader`),
`shared/resources/registry-tick.js`.

---

## Scope & Impact

**Reference**: the registry parser, used by `/finalise` and `/develop-next`. No single story or task owns
it.

**How It Failed**: there are two faults. The parser says nothing when it cannot read a header, and the
writer finds its cell by matching a value, so a wrong reading becomes a wrong write.

---

## Developer Fix Cycle

Not started.

---

## Status History

| Date       | Status | Changed By  | Notes                         |
| ---------- | ------ | ----------- | ----------------------------- |
| 2027-01-01 | New    | Claude Code | Filed from GitHub issue #681 |
