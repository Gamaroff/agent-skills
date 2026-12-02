---
id: task.348.plan
title: "Implementation Plan: roadmap-tick writes to a newest-first Change Log and a named table"
type: plan
task-ref: task.348.roadmap-tick-newest-first-change-log.md
---

# Implementation Plan: roadmap-tick writes to a newest-first Change Log and a named table

> Requirements and success criteria: [task.348.roadmap-tick-newest-first-change-log.md](task.348.roadmap-tick-newest-first-change-log.md)

## Overview

Three steps, in order:

1. Replace `nextVersion`'s whole-column order check with an end-based `logOrder`, and move the insert
   to the top for newest-first tables.
2. Add a `--change-log-heading` selector that matches GitHub-style anchors.
3. Thread the new `developNext.roadmapChangeLogHeading` key through develop-next's three engine
   blocks.

## Phase-by-Phase Implementation Guide

### Phase 1: `logOrder` and the insert position

**File:** `shared/resources/roadmap-tick.js`

Replace `nextVersion(lines, log, versionCol)` with:

```js
/**
 * The table's order and next version, read from its ends (task.348). Duplicates
 * and inversions between the ends are history, not order. The next version is
 * max + 1, so it can never already be in the column (T337-QA-7's hazard).
 */
function logOrder(lines, log, versionCol, dateCol) {
  const rows = [];
  for (let k = log.headerLine + 2; k <= log.lastLine; k++)
    rows.push(splitCells(lines[k].replace(/\r$/, "")));
  const cell = (r, c) => (c >= 0 ? (r[c] || "").trim() : "");
  const key = (m) => [Number(m[1]), m[2] === undefined ? -1 : Number(m[2])];
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
  const vers = []; // { v, key }
  for (const r of rows) {
    const m = cell(r, versionCol).match(VERSION_RE);
    if (m) vers.push({ v: cell(r, versionCol), key: key(m) });
  }
  let order = "oldest-first";
  if (vers.length >= 2) {
    const max = vers.reduce((a, b) => (cmp(b.key, a.key) > 0 ? b : a));
    const top = vers[0], bottom = vers[vers.length - 1];
    const topMax = cmp(top.key, max.key) === 0, botMax = cmp(bottom.key, max.key) === 0;
    if (topMax && !botMax) order = "newest-first";
    else if (!(botMax && !topMax))
      return { ok: false, ends: [top.v, bottom.v] }; // max in the middle, or at both ends
  } else {
    const dates = rows.map((r) => cell(r, dateCol)).filter((d) => DATE_RE.test(d));
    if (dates.length >= 2 && dates[0] > dates[dates.length - 1]) order = "newest-first";
  }
  if (versionCol < 0) return { ok: true, order, version: null };
  // The newest end must be a version (T337-QA-9, applied to whichever end is newest).
  const filled = rows.map((r) => cell(r, versionCol)).filter(Boolean);
  if (!filled.length) return { ok: false, found: null };
  const newest = order === "newest-first" ? filled[0] : filled[filled.length - 1];
  if (!VERSION_RE.test(newest)) return { ok: false, found: newest };
  const max = vers.reduce((a, b) => (cmp(b.key, a.key) > 0 ? b : a));
  const version = max.key[1] === -1 ? String(max.key[0] + 1) : `${max.key[0]}.${max.key[1] + 1}`;
  return { ok: true, order, version };
}
```

Make these changes in `tickRoadmap`:

- Call `logOrder` whenever a row will be written (`!hasLead`). Do this even with no Version column,
  because the order decides the insert position. A refusal still happens before the `--check` exit,
  so `--check` matches a real run.
- Map the refusals to these `version-unparseable` messages:
  - `found === null`: unchanged.
  - `found`: `the newest Change Log version "<found>" is not N or N.M — set the next one by hand`.
  - `ends`: `the Change Log's newest row is not at either end (top "<a>", bottom "<b>") — insert and number the row by hand`.
- Insert the row:

```js
const at = order === "newest-first" ? log.headerLine + 2 : log.lastLine + 1;
const crFrom = order === "newest-first" ? log.headerLine + 1 : log.lastLine;
const cr = logLines[crFrom].endsWith("\r") ? "\r" : "";
logOut.splice(at, 0, `| ${cells.join(" | ")} |${cr}`);
```

Also return `order` in the facts. That is useful in `--check` output and costs nothing.

In the header, under "What it writes", change "appended after the table's last row" to "inserted at
the table's newest end: after the last row, or under the separator when the table is newest-first".
Update the order rule there as well.

**Test file:** `shared/resources/tests/roadmap-tick.test.mjs`

- Rewrite `:628` into fixture 1. Assert that the line at index `headerLine + 2` is the new row, and
  that `version === "1.3"`.
- Add fixtures 2–10 and 17 from the task's § 8 table. Use the existing `versioned(header, rows)`
  helper (`:68`) and `sandbox`/`tick`.

### Phase 2: the heading selector

**File:** `shared/resources/roadmap-tick.js`

```js
/** GitHub-style anchors of the unfenced ATX headings, in order: [{ line, anchor }]. */
function headingAnchors(lines) {
  const fenced = fencedLines(lines);
  const seen = new Map();
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (fenced[i]) continue;
    const h = parseHeading(lines[i].replace(/\r$/, ""));
    if (!h) continue;
    const base = h.title.trim().toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    out.push({ line: i, anchor: n ? `${base}-${n}` : base });
  }
  return out;
}
```

Change `tickRoadmap` `file` mode as follows:

- When `opts.changeLog.heading` is set, pick `headingAnchors(logLines).find(a => a.anchor === heading)`.
- Require `isChangeLogHeading(logLines[a.line])` and a table from `changeLogAt(logLines, a.line, fencedLines(logLines))`.
- If either check fails, refuse `no-change-log` with this message:
  `` no Change Log heading with anchor "<slug>" carries a table — Change Log anchors here: <list> ``.
  The list is the anchors of Change Log headings that carry a table.
- Skip the `countChangeLogs` refusal when a heading is set.
- Pass the heading through the self-check `changeLog` object so the read-back uses the same table.

Change `main`:

- `parseArgs` adds `"--change-log-heading": "changeLogHeading"`.
- Each of these is `usage`, checked after the existing `--change-log` checks:
  - the value is empty or holds whitespace;
  - `o.changeLog` is undefined or `none`;
  - the path reads as unset (`sameFile`).
- Set `changeLog = { mode: "file", text, heading: o.changeLogHeading }`.

Rewrite the `countChangeLogs` doc comment like this. It names no consumer.

> A history file may hold several Change Log tables, and which is live varies: the first
> (newest-first files with archives below), or the last. Without `--change-log-heading`, path mode
> refuses more than one (task.341); with it, the named table is used and this count is not consulted
> (task.348).

Add the header "Usage" line `[--change-log-heading <anchor>]  (with a --change-log path; task.348)`,
plus a short `## Choosing one table of several (task.348)` section.

**Tests:** fixtures 11–16. The three-table fixture is generic: newest-first `| Date | Version | Description | Author |`
tables with small version numbers. It must not use the consumer's name or real rows.

### Phase 3: config, call sites, docs

Change these three blocks in `skills/develop-next/SKILL.md`: `:449` (`CL_ARGS=(--change-log "$CL")`
inside the roadmap `if`), `:875` and `:981` (`CL_ARGS=(); [ -z "$CL" ] || …`). Make them read:

```bash
CL="{roadmapChangeLog}"; CLH="{roadmapChangeLogHeading}"   # task.348: empty when unset
# … add $CLH to the existing case "…$CL" in *'{'*) substitution guard …
CL_ARGS=(); [ -z "$CL" ] || CL_ARGS=(--change-log "$CL")
case "$CL" in ""|none) ;; *) [ -z "$CLH" ] || CL_ARGS+=(--change-log-heading "$CLH") ;; esac
```

`:449` keeps its `if [ "$SOURCE" = roadmap ]` guard. Append the heading inside it.

Other edits:

- Key table (`:31`): add `| \`developNext.roadmapChangeLogHeading\` | unset (the file's only Change Log table) | Steps 0, 3, 4 |`.
  Under the paragraph at `:33`, add one sentence: it names one table of several by its GitHub anchor
  (`change-log`, `change-log-1`, …), applies only with a path, and gives `no-change-log` when no anchor
  matches.
- `skills/develop-batch/SKILL.md:662`: "including its `{roadmapChangeLog}` and
  `{roadmapChangeLogHeading}` inputs (task.341, task.348)".
- `docs/reference/configuration.md`:
  - Add the example line `# roadmapChangeLogHeading: change-log   # with a roadmapChangeLog path: which table, by its GitHub anchor`.
  - Add a key row.
  - In the `roadmapChangeLog` row, replace "point the key at a file with one table, or use `none`"
    with "name the table with `roadmapChangeLogHeading`, point the key at a file with one table, or
    use `none`".
  - Add one sentence there on newest-first tables.
- `shared/resources/tests/roadmap-tick-call-sites.test.mjs`: read how it locates the blocks first,
  then assert that every block passing `--change-log` also substitutes `{roadmapChangeLogHeading}`
  and passes `--change-log-heading`. Give it a non-vacuity floor: three blocks found.
- `CHANGELOG.md` `[Unreleased]`: an entry under Changed or Added.
- Run `npm run bundle`, then `npm run bundle:check`.

## Key Patterns and References

- Columns are matched by header name, and the table is never reshaped (file header). Do not use
  `change-log.js` (see the file header for why).
- Arrays, never `${X:+…}`, in SKILL.md blocks (zsh, obs #202).
- `parseHeading` and `fencedLines` are the only heading and fence readers. Do not write a second regex.
- `tests/no-consumer-names.test.js` scans `skills/` and `shared/`. Keep fixtures generic.

## Testing Approach

- `command node --test shared/resources/tests/roadmap-tick.test.mjs shared/resources/tests/roadmap-tick-call-sites.test.mjs`
  locally while iterating. Then run `npm run test:remote` with `CI=true` for the full suite.
- Record mutations M1–M6 (task § 8) in the QA report, each reverted afterwards.
