---
type: bug
status: closed
severity: high
updated: 2026-12-01
---

# Bug Report: Task 348 - an anchor slugged from raw Markdown can pick the wrong table

**Task**: [Link](./task.348.roadmap-tick-newest-first-change-log.md)
**Bug ID**: TASK-348-BUG-1
**Severity**: HIGH
**Priority**: P1
**Status**: ✅ Closed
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

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-01

**Root cause**: the slug is computed from source text, and GitHub's renderer changes the text before
slugging. Any heading the renderer changes shifts the numbering of every later repeat. Setext headings
are a second case of the same thing: GitHub numbers them, the engine does not count them. The task's
Risk #2 assumed every mismatch produces an anchor that does not exist; a shifted repeat number does
exist.

#### Fix Implementation (In Progress → Ready for QA)

**Move**: narrow the contract (qa-fix Step 2.6, trigger b: `roadmap-tick.js` and `configuration.md`
repeat from gate 1). No new stripping rules. The engine refuses any table whose anchor it cannot
decide.

- `undecidableHeadingLine(lines)`: the first unfenced heading that is setext, or whose ATX title
  matches `RENDERED_DIFFERS_RE` (`* _ \` [ ] < > & \ ~`, `:shortcode:`, whitespace other than a
  space).
- `selectChangeLogByAnchor(lines, slug)` replaces `changeLogByAnchor` and `changeLogAnchors`. A hit
  at or after that line is refused as `no-change-log`. The message names the heading, and lists only
  the anchors before it. It runs once per tick, which also folds in CR-3.
- The slug keeps `\p{M}` and turns only spaces into `-`, as github-slugger does.

**Files**: `shared/resources/roadmap-tick.js` (+ bundled copies), `shared/resources/tests/roadmap-tick.test.mjs`,
`docs/reference/configuration.md`, `skills/develop-next/SKILL.md`, `CHANGELOG.md`.

**Testing**:

- Fixture 18: 11 heading shapes above the target × 3 anchors. Every one is `no-change-log`, the
  message names line 3, and both files are byte-identical. That includes this report's repro
  (`## _Change Log_`, `change-log-1`).
- Fixture 19 (must still leave alone): markup in a heading **after** the target, and `( ) . — – :`
  above it. The tick lands in the live table.
- THREE fixture and fixture 16 stay green.
- Mutations: markup branch off → fixture 18 red at `## _Change Log_`; setext branch off → fixture 18
  red at `Change Log / ---`. Both restored byte-identical.

### Iteration 2

#### Re-Investigation (Reopened → In Progress)

**Date**: 2026-12-01

**QA reopening reason** (gate 3): the iteration-1 refusal is a deny-list. It misses a `## Change Log`
table inside an HTML comment (T348-QA-5) and headings in a blockquote, a list item or an indented
line (T348-QA-6). Both made a GitHub anchor pick another table, and both were reproduced by QA. It also
over-refuses front matter (T348-QA-7) and treats an NBSP after `#` as a heading (T348-QA-8).

**Root cause**: the deny-list mirrors a Markdown parser one shape at a time, and any shape not named
passes. qa-fix Step 2.6 names this case: the move is an allow-list of accepted shapes (obs #276).

#### Fix Implementation (In Progress → Ready for QA)

- `firstUnacceptedLine(lines)` replaces `undecidableHeadingLine`. It accepts only blank lines, fenced
  lines, leading front matter (with no `#` line), a column-1 ATX heading with a space or tab after
  the hashes, a plain title and no further `#`, `|` table rows, plain paragraph lines (letter or
  digit first, not `1.`/`1)`), and a `---`/`***`/`___` rule after a blank line. Any other line
  refuses every anchor at or after it, and the message names that line.
- Fixture 18 gains HTML comment, `<details>`, `>`, `-`, `1.`, indented, NBSP and `## x ##` shapes.
  Setext now refuses at its underline (line 4).
- Fixture 19 (must still tick) gains front matter, a paragraph, a fenced `> ##` example and a `---`
  rule after a blank line.
- Mutations: M9 (every other shape accepted) → fixture 18 red at the HTML comment; M10 (front-matter
  skip off) → fixture 19 red at line 1. Both restored byte-identical.
- Cycle-3 repros re-run on the fix: both `no-change-log`, nothing written.

### Iteration 3 — third strike, mechanism replaced

#### Decision (Reopened → In Progress)

**Date**: 2026-12-02

Gate 4 reopened this bug a third time (T348-QA-9: a fence-looking line inside front matter opened a
fence only the engine saw). Gates 2, 3 and 4 each carried a HIGH on one mechanism: deciding GitHub's
heading anchors from Markdown source. Under qa-fix Step 2.5 it could not be patched again. The owner,
Lorien Gamaroff, chose **replace**: select the table by number, with no GitHub claim.

#### Fix Implementation (In Progress → Ready for QA)

- `--change-log-table <n>` / `developNext.roadmapChangeLogTable` replaces `--change-log-heading` /
  `roadmapChangeLogHeading`. Table `n` is the n-th entry of `changeLogTables` (the list
  `countChangeLogs` now counts), and the result carries `table: { n, line, heading }`. A number past
  the last table is `no-change-log`, listing every table. `headingAnchors`, `firstUnacceptedLine` and
  `selectChangeLogByAnchor` are deleted.
- `fencedLines` treats a closed leading front-matter block as opaque. That fixes T348-QA-9's input for
  the table count, since the live table is no longer hidden.
- Fixtures 11–13, 15, 18 (the T348-QA-9 input) and 19 (an unclosed `---`; a marked-up heading is not
  counted). Mutations: M11 off-by-one → fixtures 11, 12, 18, 19 red; M12 front-matter skip off →
  fixture 18 red; M13 push arm drops the flag → population and push-arm tests red. All restored,
  116/116.

## Status History

| Date       | Status       | Changed By | Notes                 |
| ---------- | ------------ | ---------- | --------------------- |
| 2026-12-01 | New          | qa-task    | QA cycle 2, from CR-1 |
| 2026-12-01 | Ready for QA | qa-fix     | qa-fix cycle 2        |
| 2026-12-01 | Reopened     | qa-task    | QA cycle 3            |
| 2026-12-01 | Ready for QA | qa-fix     | qa-fix cycle 3        |
| 2026-12-01 | Reopened     | qa-task    | QA cycle 4, third strike |
| 2026-12-02 | Ready for QA | qa-fix     | mechanism replaced (owner decision) |
| 2026-12-02 | Closed | qa-task | Verified by task.348.qa.5.roadmap-tick-newest-first-change-log.md (mechanism replaced) |
