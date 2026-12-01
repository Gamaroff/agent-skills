---
type: bug
status: ready-for-qa
severity: high
updated: 2026-12-01
---

# Bug Report: Task 348 - an anchor slugged from raw Markdown can pick the wrong table

**Task**: [Link](./task.348.roadmap-tick-newest-first-change-log.md)
**Bug ID**: TASK-348-BUG-1
**Severity**: HIGH
**Priority**: P1
**Status**: 🔍 Ready for QA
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

## Status History

| Date       | Status       | Changed By | Notes                 |
| ---------- | ------------ | ---------- | --------------------- |
| 2026-12-01 | New          | qa-task    | QA cycle 2, from CR-1 |
| 2026-12-01 | Ready for QA | qa-fix     | qa-fix cycle 2        |
