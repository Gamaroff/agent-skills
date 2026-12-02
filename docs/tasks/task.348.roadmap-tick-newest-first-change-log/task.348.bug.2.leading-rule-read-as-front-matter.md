---
type: bug
status: new
severity: medium
updated: 2026-12-02
---

# Bug Report: Task 348 - a leading `---` rule is read as front matter and hides a table

**Task**: [Link](./task.348.roadmap-tick-newest-first-change-log.md)
**Bug ID**: TASK-348-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
**Found By**: QA Engineer (cycle 5, code-review CR-1, reproduced by QA)
**Date Found**: 2026-12-02

## Description

`fencedLines` (`shared/resources/roadmap-tick.js:244`) treats lines 1 to N as front matter whenever
line 1 is `---` and a later line is `---` or `...`. A Markdown file that opens with a horizontal rule
and has another rule further down is not front matter, but the engine skips everything between the
two rules, including a Change Log table. The table count then drops by one.

## Steps to Reproduce

History file: `---`, `## Change Log` + a table holding 1.0, `---`, `## Change Log` + a table
holding 5.0. Run `roadmap-tick.js … --change-log <file> --check --json`.

## Expected Behavior

Two tables are counted, as when line 1 is `# History`: `ambiguous-change-log` with no number, and
`would-tick` 5.1 at line 10 with `--change-log-table 2`.

## Actual Behavior

One table is counted: `would-tick` 5.1 into the second table with no number, and `no-change-log`
with `--change-log-table 2`.

## Impact

A file the engine used to refuse as ambiguous gets its row in a table the operator did not choose,
with exit 0. This is new in `dc8e34e0f`: origin/develop has no front-matter skip.

## Recommendation

Skip the leading block only when no line inside it is a Change Log heading or a `|` table row, and
add the case beside fixture 19.

## Status History

| Date       | Status | Changed By | Notes      |
| ---------- | ------ | ---------- | ---------- |
| 2026-12-02 | New    | qa-task    | QA cycle 5 |
