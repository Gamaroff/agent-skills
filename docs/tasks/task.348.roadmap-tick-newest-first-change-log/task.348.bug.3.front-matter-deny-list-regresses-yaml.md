---
type: bug
status: new
severity: high
updated: 2026-12-02
---

# Bug Report: Task 348 - the front-matter content check regresses real YAML front matter

**Task**: [Link](./task.348.roadmap-tick-newest-first-change-log.md)
**Bug ID**: TASK-348-BUG-3
**Severity**: HIGH
**Priority**: P1
**Status**: New
**Found By**: QA Engineer (cycle 6, code-review CR-1 and CR-2, reproduced by QA)
**Date Found**: 2026-12-02

## Description

The bug 2 fix (`fc3547723`) skips a leading `---` block only when none of its lines is a Change Log
heading or matches `isTableLine` (`/^\s*\|/`). Real YAML can hold both shapes: an indented
block-scalar line can start with `|`, and `#` starts a YAML comment. Either one makes the engine scan
the front matter as Markdown.

## Steps to Reproduce

Run `changeLogTables` on these inputs, at HEAD and at `dc8e34e0f`:

1. `---`, `notes: |`, `  | a | b |`, `` ``` `` indented two spaces, `---`, then `## Change Log` and a
   table. HEAD finds no table (the fence hides it); `dc8e34e0f` finds the table at line 7.
2. `---`, `# Changelog`, `title: T`, `---`, then `## Change Log` and a table. HEAD finds lines 2
   and 6; `dc8e34e0f` finds line 6.

## Expected Behavior

Real YAML front matter stays opaque, and only the table under the `## Change Log` heading is counted.

## Actual Behavior

Case 1 finds no table. Case 2 counts two tables where there is one.

## Recommendation

Decide front matter by YAML shape, with an allow-list: every non-blank line is a comment, an indented
continuation, a list item or a `key:`. Then add fixtures for the block-scalar, folded-scalar,
`#`-comment and CRLF cases.

## Status History

| Date       | Status | Changed By | Notes      |
| ---------- | ------ | ---------- | ---------- |
| 2026-12-02 | New    | qa-task    | QA cycle 6 |
