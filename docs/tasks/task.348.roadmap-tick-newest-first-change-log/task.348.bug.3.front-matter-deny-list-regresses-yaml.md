---
type: bug
status: closed
severity: high
updated: 2026-12-02
---

# Bug Report: Task 348 - the front-matter content check regresses real YAML front matter

**Task**: [Link](./task.348.roadmap-tick-newest-first-change-log.md)
**Bug ID**: TASK-348-BUG-3
**Severity**: HIGH
**Priority**: P1
**Status**: ✅ Closed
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

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-02. The owner chose "Allow-list by YAML shape".

**Root cause**: the bug 2 fix judged front matter from a content deny-list (Change Log heading or `|`
row). Both shapes occur in real YAML: `#` comments and indented block-scalar lines.

**Fix**: `isYamlShaped(body)` replaces the deny-list. The block is front matter only when every line
is blank, a `#` comment, indented, a `- ` item or a `key:` (plain or quoted), and at least one line
is a `key:`. `fencedLines` strips `\r` before the test.

**Testing**: fixture 21 asserts that each of these stays opaque, with the real table found:

- a block scalar with a `|`-leading line and a fence (this bug's case 1)
- a folded scalar
- a `# Changelog` comment (case 2)
- a list, a quoted key and a `...` closer
- CRLF

It also asserts that a column-0 `|` row (bug 2), prose and a comments-only block are not front
matter. Fixtures 18 and 20 are unchanged. Mutations: M15 (accept every block) turns fixtures 20 and
21 red; M16 (no key required) turns fixture 21 red; M17 (indented lines refused) turns fixtures 18
and 21 red. Each file was restored byte for byte. 118/118.

## Status History

| Date       | Status | Changed By | Notes      |
| ---------- | ------ | ---------- | ---------- |
| 2026-12-02 | New    | qa-task    | QA cycle 6 |
| 2026-12-02 | Ready for QA | qa-fix | qa-fix cycle 6 (YAML-shape allow-list, owner decision) |
| 2026-12-02 | Closed | qa-task | Verified by task.348.qa.7.roadmap-tick-newest-first-change-log.md |
