---
type: bug
status: new
severity: high
updated: 2026-12-01
---

# Bug Report: Task 348 - an anchor slugged from raw Markdown can pick the wrong table

**Task**: [Link](./task.348.roadmap-tick-newest-first-change-log.md)
**Bug ID**: TASK-348-BUG-1
**Severity**: HIGH
**Priority**: P1
**Status**: 🆕 New
**Found By**: QA Engineer (cycle 2 refute pass, code-review CR-1)
**Date Found**: 2026-12-01

## Description

`headingAnchors` slugs the heading's **source** text. GitHub slugs the **rendered** text. When a
heading at or above the chosen table holds inline markup (`_x_`, `*x*`, a link, a code span), the two
number differently. An anchor copied from GitHub can then name a different table that the engine
resolves to, and the row is written there with no error.

The task's Risk #2 assumed a mismatch fails safe as `no-change-log`. It does not when the shifted
anchor exists.

## Reproduction (QA cycle 2, run)

File `h.md`: `## _Change Log_` (prose only), then `## Change Log` + table (live, `3.1`), then
`## Change Log` + table (archive, `1.1`).

- Engine anchors: `_change-log_`, `change-log`, `change-log-1`.
- GitHub anchors: `change-log`, `change-log-1`, `change-log-2`.
- `roadmap-tick.js … --change-log h.md --change-log-heading change-log-1` (GitHub's anchor for the
  live table) → `{"reason":"ticked","version":"1.2"}`, and the row lands under the archive's `1.1`.

## Expected Behavior

The row goes into the table GitHub's anchor names, or nothing is written.

## Actual Behavior

The row goes into a different table. The self-check passes.

## Recommendation

Do not chase GitHub's renderer with more stripping rules. Scope the claim to headings with no inline
markup, and refuse (nothing written) when a heading at or above the selected one holds markup the
renderer would change.

---

## Developer Fix Cycle

_Filled by qa-fix._

## Status History

| Date       | Status | Changed By | Notes                 |
| ---------- | ------ | ---------- | --------------------- |
| 2026-12-01 | New    | qa-task    | QA cycle 2, from CR-1 |
