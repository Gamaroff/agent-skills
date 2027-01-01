---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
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
**Status**: ✅ Closed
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

**How It Failed**: there are three faults. The parser says nothing when it cannot read a header. The
writer finds its cell by matching a value, so a wrong reading becomes a wrong write. And a title with
an escaped pipe (`\|`) is split in two, which moves every later column.

---

## Developer Fix Cycle

### Iteration 1

**Date**: 2027-01-01
**Developer**: Claude Code

**Root Cause**: the parser dropped a whole header when it did not know the title column's name, and
both the parser and the writer split a row on every `|`.

**Fix Description**:

- A header that is not fully known keeps the names it does know, with one `--lint` warning. With
  `| ID | Task | … | Status |` the status is then read by name and the title by position. When the id
  or title is named out of its documented place, the table is read by position alone, as before.
- Unless the header names both the id and the title, a row that links another task or bug is
  malformed, so a tick does not land on that item's row.
- The writer answers `ambiguous-row` and writes nothing when the status was read by position, or the
  row has more cells than the header, and the cell does not hold a status.
- `\|` no longer splits a cell, in the parser, the writer and the PRD reader in `doc-id.js`.

**Tried and removed**: reading `Task`, `Story`, `Bug` or `Item` as the title, `State` as the status, and
bold header names. Two review rounds each found a legal table where one of these selected or wrote
the wrong item.

**What is left**, all in tables whose header does not name both the id and the title in their places:

- When the status is read by position and that column holds a status word (a Category of `draft`), the
  tick still lands there, as it did before.
- With two similar columns (`Blocked by` and `Depends on`, or `State` and `Status`), the one the parser
  knows now wins over the one at the documented position. A table headed `Title` already worked so.

---

## Status History

| Date       | Status       | Changed By  | Notes                        |
| ---------- | ------------ | ----------- | ---------------------------- |
| 2027-01-01 | New          | Claude Code | Filed from GitHub issue #681 |
| 2027-01-01 | Ready for QA | Claude Code | Fixed                        |
| 2027-01-01 | Closed       | Claude Code | The last review found nothing High or Medium |

---

## Resolution Summary

**Final Status**: Closed
**Total Iterations**: 4, one after each of three reviews
**Final Fix Details**: the registry in #681 is ticked in its Status column. Where the parser cannot
tell the columns apart, it reads the table as before and the writer refuses a cell that holds no
status. The last review compared 800,000 generated registries and 3,000 ticks with v0.77.0, and no
registry that was read correctly changed.
**Lessons Learned**: each extra guess about a header broke some other legal table. Reading fewer
headers and refusing the rest held up.
