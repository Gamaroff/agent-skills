#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/roadmap-tick.js. Regenerate via `npm run bundle`.
/**
 * roadmap-tick — record a merged roadmap item: tick its row and append one
 * Change Log row.
 *
 * task.337 moved this edit out of two prose copies (`develop-next` Step 4's
 * roadmap arm and `develop-batch` Step 3.5's) into one engine, before task 335
 * would add a third. Peer of `registry-tick.js`, and it follows the same
 * contract: `--json` prints a `reason`, the success family exits 0.
 *
 * Usage:
 *   node roadmap-tick.js --file <roadmap.md> --item <id> --pr <n> --pr-url <url>
 *                        (--pr-url: http(s), no whitespace, "(" or ")"; else usage, exit 2)
 *                        [--detail "<text after the PR link, inside the parentheses>"]
 *                        [--note-file <file: prose after the marker>]
 *                        --change-file <file: the Change Log description>
 *                        [--date YYYY-MM-DD] [--author Claude] [--check] [--json]
 *                        [--wording merged|accepted]   (default merged; else usage, exit 2)
 *                        [--change-log <path>|none]    (default: the roadmap's own; task.341)
 *                        [--change-log-heading <anchor>]  (with a --change-log path; task.348)
 *
 * ## Where the Change Log lives (task.341)
 *
 * Unset, the log row goes into the roadmap's own `## Change Log`, exactly as
 * before. `none` ticks the row and writes no log row anywhere (`--change-file`
 * is then not required). A path — relative to the repository root — puts the
 * log row in that file's Change Log and the tick in the roadmap; a path that is
 * the roadmap itself reads as unset. The log is written first, then the
 * roadmap, so a crash between the two renames leaves a state a re-run finishes
 * (`ticked`, no second log row). A log file with more than one Change Log table
 * is refused (`ambiguous-change-log`): which one is the log is not decidable.
 * The JSON then carries `changeLogFile`, the log's repository-relative path.
 *
 * ## Choosing one table of several (task.348)
 *
 * `--change-log-heading <anchor>` names the table by its heading's GitHub-style
 * anchor: lowercased, punctuation removed, whitespace → `-`, and a repeated
 * anchor numbered `-1`, `-2`, … in document order (`change-log`,
 * `change-log-1`). Only unfenced ATX headings count; setext headings do not.
 * The anchor is computed from the source, so it matches GitHub's only while
 * every line at or above the chosen heading is a shape GitHub renders as this
 * engine reads it: blank, fenced, leading front matter, a plain column-1 ATX
 * heading, a pipe-table row, a plain paragraph line, or a thematic break after
 * a blank line (an allow-list — `firstUnacceptedLine`). Any other line above it
 * (inline markup in a heading, setext, HTML, a blockquote, a list, indentation)
 * refuses the selection (`no-change-log`, nothing written) rather than guess
 * (T348-QA-3, T348-QA-5..8). The heading must be a Change Log heading that carries a table,
 * else `no-change-log`, whose message lists the anchors that would work. It is valid
 * only with a `--change-log` path that is not the roadmap; with unset, `none`,
 * the roadmap's own path, an empty value or one holding whitespace it is
 * `usage`. With it, the several-tables refusal is not consulted.
 *
 * ## Two wordings, one recogniser (task.335)
 *
 * `--wording merged` (the default) writes exactly what is shown below. A tick
 * written BEFORE the merge — `developNext.tickVia: in-task-pr`, where the tick is
 * the item branch's last commit — must not claim a merge, so `--wording accepted`
 * writes the marker `**accepted**` and the lead `**<id> accepted, PR #<n>**`
 * instead. Only the writer chooses: recognition (`tickedPrs`, `hasLeadFor`)
 * reads both wordings in every mode, so `already`, `completed` and
 * `ticked-other` answer the same across a mode switch.
 *
 * ## What it writes
 *
 * The row, ticked, with the accepted marker appended:
 *
 *   - [x] <the row unchanged> — ✅ **accepted + merged** ([PR #n](url)<, detail>)<. note>
 *
 * and one Change Log row at the table's newest end: after the last row, or
 * directly under the separator when the table is newest-first (task.348). The
 * end holding the greatest version is the newest; with fewer than two versions
 * the Date column decides, and otherwise the row is appended. Columns are
 * matched BY HEADER NAME, never by position, and the table is never reshaped:
 * `Date` gets `--date`, `Version` the next version where that column exists, the
 * column named `Change` or `Description` gets the lead plus the `--change-file`
 * text, `Author` gets `--author`, any other column is left empty. The lead is
 *
 *   **<id> accepted + merged — PR #<n>**
 *
 * and it is how the engine recognises its own row. A row that merely mentions
 * the item and the PR is not the tick's row: this repository's own Change Log
 * names T238 and PR #770 in two rows, only one of which records the merge.
 *
 * `change-log.js` is not used, on purpose: it normalises a document's Change Log
 * to the canonical four columns and widens a two-column table, which would
 * rewrite a roadmap's `| Date | Change |` table.
 *
 * ## Reasons
 *
 *   ticked         row ticked, marker written, one Change Log row appended   (exit 0)
 *   already        row ticked naming PR #n AND the lead row is present       (exit 0, nothing written)
 *   completed      row ticked naming PR #n, lead row missing → appended      (exit 0; a crash between writes)
 *   would-tick     --check: the row is outstanding; nothing written          (exit 0)
 *   would-complete --check: the `completed` state; nothing written           (exit 0)
 *   ticked-no-log  --change-log none: row ticked, no Change Log row written  (exit 0)
 *   would-tick-no-log  --check with --change-log none: row outstanding        (exit 0)
 *   ticked-other   row ticked, naming another PR or none                     (exit 1)
 *   ambiguous-change-log  the --change-log file holds several Change Log tables (exit 1)
 *   version-unparseable  the newest end's Version cell is not N or N.M, there is no
 *                  versioned row, or the greatest version is at neither end alone
 *                  (in the middle, or at both ends; task.348)                 (exit 1)
 *   no-row | duplicate-row | no-change-log | unreadable                       (exit 1)
 *   self-check-failed  the text the engine built did not read back as `already` (exit 1, nothing written)
 *   partial-write  path mode: the log was written, then the roadmap write failed (exit 1;
 *                  a re-run finishes the tick with no second log row — never tick by hand)
 *   usage          includes a --change-log path outside the repository or inside a
 *                  .git directory, and a case variant of none (NONE, None)    (exit 2)
 *
 * Every exit-1 reason except `partial-write` writes nothing. Unlike the registry tick, a roadmap tick
 * that cannot be written is a HALT, not a skip: a roadmap row left outstanding is
 * selected again, so the loop would re-dispatch merged work.
 *
 * ## The row is found by the selector's own parser
 *
 * `parseRoadmap` from `select-next.mjs` is imported, never reimplemented, and it
 * is located with `registry-tick.js`'s `locateSelector`, never a second
 * resolver: any row the selector selected is a row this engine finds.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { locateSelector } = require("./registry-tick.js");

const VERSION_RE = /^(\d+)(?:\.(\d+))?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// The URL becomes the target of `[PR #n](url)`. A `)` would close that link
// early and let the rest be read as Markdown (`)](javascript:…)`), and an
// unbalanced `(` stops it being a link at all; whitespace ends it. So: an
// http(s) URL holding none of the three (DoD spec challenge on task 337).
const PR_URL_RE = /^https?:\/\/[^\s()]+$/i;
// Only the opening `#` run is matched; every other run is read by index (see
// parseHeading), so no quantifier ever backtracks over the line.
const HEADING_OPEN_RE = /^#{1,6}/;
// The characters `.` does not match: a title left holding one is not a heading.
// Built from code points so the source stays ASCII.
const LINE_END_CHARS = ["\r", "\n", String.fromCharCode(0x2028, 0x2029)].join(
  "",
);
const CHANGE_LOG_TITLE_RE = /^(?:\d+[.)]?\s*)?change\s*log$/i;
const ROW_BOX_RE = /^(\s*[-*]\s*)\[[ xX]\]/;
// The marker this engine writes on a ticked row. Only it says which PR ticked
// the row: a note may name any PR (T337-QA-5). It reads BOTH wordings, whatever
// `--wording` this call writes (task.335): a tick written `accepted` on an item
// branch and then merged must answer `already` to the `merged`-wording fallback,
// never `would-tick`, or a resume ticks twice.
const TICK_MARKER_RE = /\*\*accepted(?: \+ merged)?\*\* \(\[PR #(\d+)\]\(/g;
// The two wordings. `merged` (the default) is today's output, byte for byte;
// `accepted` is for a tick written before the merge (`tickVia: in-task-pr`),
// which must not claim one.
const WORDINGS = ["merged", "accepted"];
const MARKERS = { merged: "**accepted + merged**", accepted: "**accepted**" };

/**
 * An ATX heading's depth and title, or null: exactly what the earlier regex
 * /^(#{1,6})\s+(.*?)\s*#*\s*$/ answered (title = group 2, trimmed), computed
 * by index so it is linear in the line's length (T337-QA-4, -10, -12).
 *
 * That regex reads: `#{1,6}`, a whitespace run, then the shortest title
 * (`.*?`, which holds no line terminator) followed by the longest suffix of the
 * shape whitespace, `#` run, whitespace. The longest such suffix is found by
 * stripping those three runs from the end; whatever is left is the title, and
 * a line terminator left in it means the regex would not have matched.
 */
function parseHeading(line) {
  const m = HEADING_OPEN_RE.exec(line);
  if (!m) return null;
  const depth = m[0].length;
  const ws = (c) => /\s/.test(c);
  let start = depth;
  while (start < line.length && ws(line[start])) start++;
  if (start === depth) return null;
  let end = line.length;
  while (end > start && ws(line[end - 1])) end--;
  while (end > start && line[end - 1] === "#") end--;
  while (end > start && ws(line[end - 1])) end--;
  const title = line.slice(start, end);
  for (const c of LINE_END_CHARS) if (title.includes(c)) return null;
  return { depth, title: title.trim() };
}

/** The PRs a row's tick marker names (never a PR its note mentions). */
function tickedPrs(line) {
  return [...line.matchAll(TICK_MARKER_RE)].map((m) => Number(m[1]));
}

/**
 * The lead the engine writes into its Change Log row in one wording. The two
 * shapes differ in more than one word (`+ merged —` against `,`), so each is
 * built whole; recognition asks for either (`hasLeadFor`).
 */
function leadFor(item, pr, wording = "merged") {
  return wording === "accepted"
    ? `**${item} accepted, PR #${pr}**`
    : `**${item} accepted + merged — PR #${pr}**`;
}

/** Whether a line carries this item's and PR's lead, in either wording. */
function hasLeadFor(line, item, pr) {
  return WORDINGS.some((w) => line.includes(leadFor(item, pr, w)));
}

/** One line: newlines become spaces, runs of whitespace collapse. */
function oneLine(s) {
  return String(s).replace(/\s+/g, " ").trim();
}

/** Split a Markdown table line into cells, honouring `\|`. */
function splitCells(line) {
  let body = line.trim();
  if (body.startsWith("|")) body = body.slice(1);
  if (body.endsWith("|") && !body.endsWith("\\|")) body = body.slice(0, -1);
  const cells = [];
  let cur = "";
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "\\" && body[i + 1] === "|") {
      cur += "\\|";
      i++;
    } else if (c === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += c;
    }
  }
  cells.push(cur.trim());
  return cells;
}

const isTableLine = (l) => /^\s*\|/.test(l);
const isSeparator = (l) =>
  /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l);

/**
 * Which lines sit inside a fenced code block (``` or ~~~, up to three spaces
 * of indent; closed by the same character, at least as long). The fence lines
 * themselves count as fenced. An unclosed fence runs to the end of the file.
 */
function fencedLines(lines) {
  const fenced = new Array(lines.length).fill(false);
  let open = null;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].replace(/\r$/, "").match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (open) {
      fenced[i] = true;
      if (
        m &&
        m[1][0] === open[0] &&
        m[1].length >= open.length &&
        !m[2].trim()
      )
        open = null;
    } else if (m && !(m[1][0] === "`" && m[2].includes("`"))) {
      fenced[i] = true;
      open = m[1];
    }
  }
  return fenced;
}

/**
 * Locate the Change Log table: the first `## Change Log` heading (any depth,
 * optional numbering), then the first header row after it — prose may sit
 * between — and the end of that table. Headings and tables inside a code fence
 * are not the log (T337-QA-1). Returns null when there is none.
 *
 * `skipTableless` (path mode only) passes over a Change Log heading with no
 * table and takes the first that has one — the rule countChangeLogs counts by,
 * so a count of 1 always finds that one (task.341 QA cycle 1, T341-QA-4).
 * Unset mode keeps the first heading: it has no count guarding it, and a
 * roadmap whose `## Change Log` is a "moved elsewhere" note must refuse, not
 * log into some later section's table (task.341 QA cycle 2, T341-QA-5).
 */
function findChangeLog(lines, { skipTableless = false } = {}) {
  const fenced = fencedLines(lines);
  for (let i = 0; i < lines.length; i++) {
    if (fenced[i] || !isChangeLogHeading(lines[i])) continue;
    const log = changeLogAt(lines, i, fenced);
    if (log || !skipTableless) return log;
  }
  return null;
}

/** Whether a line is a Change Log heading (any depth, optional numbering). */
function isChangeLogHeading(line) {
  const h = parseHeading(line.replace(/\r$/, ""));
  return Boolean(h && CHANGE_LOG_TITLE_RE.test(h.title));
}

/**
 * The table under the Change Log heading at line `i`, or null: the first
 * header row after it (prose may sit between) up to the end of that table.
 */
function changeLogAt(lines, i, fenced) {
  const depth = parseHeading(lines[i].replace(/\r$/, "")).depth;
  for (let j = i + 1; j < lines.length; j++) {
    if (fenced[j]) continue;
    const l = lines[j].replace(/\r$/, "");
    const hj = parseHeading(l);
    if (hj && hj.depth <= depth) return null;
    if (!isTableLine(l)) continue;
    const sep = (lines[j + 1] || "").replace(/\r$/, "");
    if (!isSeparator(sep)) return null;
    let last = j + 1;
    while (
      last + 1 < lines.length &&
      isTableLine(lines[last + 1].replace(/\r$/, ""))
    )
      last++;
    const header = splitCells(l).map((c) => c.toLowerCase());
    return { headingLine: i, headerLine: j, lastLine: last, header };
  }
  return null;
}

/**
 * How many Change Log headings carry a table (task.341). A history file may
 * hold several Change Log tables, and which one is live varies: the first
 * (a newest-first file with archives below it), or the last. Without
 * `--change-log-heading`, path mode refuses more than one rather than write to
 * a table that stopped being the log months ago (task.341); with it, the named
 * table is used and this count is not consulted (task.348).
 */
function countChangeLogs(lines) {
  const fenced = fencedLines(lines);
  let n = 0;
  for (let i = 0; i < lines.length; i++)
    if (
      !fenced[i] &&
      isChangeLogHeading(lines[i]) &&
      changeLogAt(lines, i, fenced)
    )
      n++;
  return n;
}

/**
 * The GitHub-style anchors of the unfenced ATX headings, in document order:
 * [{ line, anchor }] (task.348). The title is lowercased, every character that
 * is not a letter, mark, digit, space, `_` or `-` is removed, and each space
 * becomes `-`. A repeated anchor gets `-1`, `-2`, … in document order,
 * skipping any suffix another heading already took as its own slug
 * (github-slugger's rule), so every anchor is unique. Setext headings are not
 * counted.
 *
 * GitHub slugs the RENDERED heading, this slugs its source. The two agree only
 * over the shapes `firstUnacceptedLine` accepts, which the selector uses to
 * refuse rather than guess (T348-QA-3).
 */
function headingAnchors(lines) {
  const fenced = fencedLines(lines);
  const seen = new Map();
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (fenced[i]) continue;
    const h = parseHeading(lines[i].replace(/\r$/, ""));
    if (!h) continue;
    const base = h.title
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N} _-]/gu, "")
      .replace(/ /g, "-");
    // github-slugger's rule (T348-QA-2): while the candidate is already issued
    // (as a repeat OR as another heading's own slug), bump this base's counter.
    let anchor = base;
    while (seen.has(anchor)) {
      seen.set(base, seen.get(base) + 1);
      anchor = `${base}-${seen.get(base)}`;
    }
    seen.set(anchor, 0);
    out.push({ line: i, anchor });
  }
  return out;
}

// A heading title GitHub renders differently from its source: emphasis, code
// spans, links and images, inline HTML, entities, escapes, strikethrough,
// emoji shortcodes, a `#`, and any whitespace other than a space (T348-QA-3).
const RENDERED_DIFFERS_RE = /[*_`[\]<>&\\~#]|:[a-z0-9_+-]+:|[^\S ]/i;

/**
 * The first line that is not an ACCEPTED shape, or -1 (T348-QA-3, T348-QA-5..8).
 * An allow-list, not a deny-list: a line is accepted only when GitHub's block
 * structure for it is the one this engine sees, so its effect on heading
 * numbering is the same on both sides. Accepted:
 *
 * - a blank line, and any line `fencedLines` marks (fences are skipped by both);
 * - a leading YAML front-matter block (`---` at line 1 to the next `---`/`...`)
 *   holding no line that starts with `#`;
 * - an ATX heading: `#`–`######` in column 1, then a space, a tab or the end,
 *   with a title free of `RENDERED_DIFFERS_RE` and no further `#`;
 * - a pipe-table row (starts with `|`);
 * - a plain paragraph line: starts with a letter or digit, and is not an
 *   ordered-list marker (`1.`, `1)`);
 * - a thematic break (`---`, `***`, `___`) right after a blank line.
 *
 * Anything else — indentation, `>`, a list marker, `<` (an HTML block),
 * a setext underline, NBSP after `#` — refuses every anchor at or after it.
 * Over-refusal is the price: it refuses, it never misplaces.
 */
function firstUnacceptedLine(lines) {
  const fenced = fencedLines(lines);
  const at = (k) => lines[k].replace(/\r$/, "");
  let i = 0;
  if (lines.length && /^---[ \t]*$/.test(at(0))) {
    for (i = 1; i < lines.length && !/^(---|\.\.\.)[ \t]*$/.test(at(i)); i++)
      if (/^\s*#/.test(at(i))) return i;
    if (i >= lines.length) return 0;
    i++;
  }
  for (; i < lines.length; i++) {
    if (fenced[i]) continue;
    const line = at(i);
    if (line.trim() === "") continue;
    const hm = /^(#{1,6})(?:[ \t]|$)/.exec(line);
    if (hm) {
      const h = parseHeading(line);
      if (
        h &&
        !line.slice(hm[1].length).includes("#") &&
        !RENDERED_DIFFERS_RE.test(h.title)
      )
        continue;
      return i;
    }
    if (line[0] === "|") continue;
    if (/^[\p{L}\p{N}]/u.test(line) && !/^\d{1,9}[.)](?:[ \t]|$)/.test(line))
      continue;
    if (
      /^(-{3,}|\*{3,}|_{3,})[ \t]*$/.test(line) &&
      i > 0 &&
      at(i - 1).trim() === ""
    )
      continue;
    return i;
  }
  return -1;
}

/**
 * The Change Log table named by `slug` (task.348): `{ log }`, or `{ message }`
 * for a `no-change-log` refusal. The heading must be a Change Log heading that
 * carries a table, and every line above it must be accepted by
 * `firstUnacceptedLine` — past an unaccepted line GitHub's anchor and this one
 * can name different tables. The refusal lists only the anchors before it.
 */
function selectChangeLogByAnchor(lines, slug) {
  const fenced = fencedLines(lines);
  const anchors = headingAnchors(lines);
  const stop = firstUnacceptedLine(lines);
  const decidable = (a) => stop < 0 || a.line < stop;
  const hit = anchors.find((a) => a.anchor === slug);
  const log =
    hit && isChangeLogHeading(lines[hit.line])
      ? changeLogAt(lines, hit.line, fenced)
      : null;
  if (log && decidable(hit)) return { log };
  const listed = anchors
    .filter(
      (a) =>
        decidable(a) &&
        isChangeLogHeading(lines[a.line]) &&
        changeLogAt(lines, a.line, fenced),
    )
    .map((a) => a.anchor);
  const why =
    stop >= 0 && (log || listed.length === 0 || !hit || !decidable(hit))
      ? ` — line ${stop + 1} (${JSON.stringify(lines[stop].trim())}) is not a shape whose GitHub anchor numbering can be decided from the source, so no anchor from there on is selectable (accepted above the table: blank lines, fences, front matter, plain \`#\` headings, \`|\` table rows, plain paragraph lines, \`---\` after a blank line); rewrite that line or leave roadmapChangeLogHeading unset`
      : "";
  return {
    message: `no Change Log heading with anchor "${slug}" carries a table — Change Log anchors here: ${listed.length ? listed.join(", ") : "none"}${why}`,
  };
}

/**
 * The table's order and its next version, read from its ENDS (task.348). It
 * replaces task.337's whole-column rule, which refused every newest-first table
 * and any oldest-first one with an inversion in its history.
 *
 * With two or more parseable Version cells, the end holding the greatest
 * version is the newest end: the top → `newest-first`, the bottom →
 * `oldest-first`. The greatest at neither end alone (in the middle, or at both
 * ends) is refused: which end is newest is not decidable. Duplicates and
 * inversions between the ends are history, not order, and are allowed. With one
 * parseable cell or none, the order comes from the Date column's first and last
 * `YYYY-MM-DD` cells (a later top date → newest-first); every other case, and a
 * table with no Date column, is oldest-first, today's append.
 *
 * The newest end's non-empty Version cell must itself be a version (T337-QA-9,
 * applied to whichever end is newest): an older cell that is not one (a
 * "draft", a "—") is history and is skipped. The next version is max + 1 in the
 * max cell's own form, so it can never already be in the column (T337-QA-7).
 *
 * Returns { ok: true, order, version } (version null with no Version column),
 * or { ok: false, found } (found null: no versioned row), or { ok: false, ends }.
 */
function logOrder(lines, log, versionCol, dateCol) {
  const rows = [];
  for (let k = log.headerLine + 2; k <= log.lastLine; k++)
    rows.push(splitCells(lines[k].replace(/\r$/, "")));
  const cellAt = (r, c) => (c >= 0 ? (r[c] || "").trim() : "");
  const key = (m) => [Number(m[1]), m[2] === undefined ? -1 : Number(m[2])];
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
  const vers = [];
  for (const r of rows) {
    const v = cellAt(r, versionCol);
    const m = v.match(VERSION_RE);
    if (m) vers.push({ v, key: key(m) });
  }
  const max = vers.reduce(
    (a, b) => (a && cmp(a.key, b.key) >= 0 ? a : b),
    null,
  );
  let order = "oldest-first";
  if (vers.length >= 2) {
    const top = vers[0];
    const bottom = vers[vers.length - 1];
    const topMax = cmp(top.key, max.key) === 0;
    const bottomMax = cmp(bottom.key, max.key) === 0;
    if (topMax && !bottomMax) order = "newest-first";
    else if (!(bottomMax && !topMax))
      return { ok: false, ends: [top.v, bottom.v] };
  } else {
    const dates = rows
      .map((r) => cellAt(r, dateCol))
      .filter((d) => DATE_RE.test(d));
    if (dates.length >= 2 && dates[0] > dates[dates.length - 1])
      order = "newest-first";
  }
  if (versionCol < 0) return { ok: true, order, version: null };
  const filled = rows.map((r) => cellAt(r, versionCol)).filter(Boolean);
  if (!filled.length) return { ok: false, found: null };
  const newest =
    order === "newest-first" ? filled[0] : filled[filled.length - 1];
  if (!VERSION_RE.test(newest)) return { ok: false, found: newest };
  const version =
    max.key[1] === -1
      ? String(max.key[0] + 1)
      : `${max.key[0]}.${max.key[1] + 1}`;
  return { ok: true, order, version };
}

/** The row line ticked, with the marker appended — the one place it is built. */
function tickedRowLine(rowLine, { pr, prUrl, detail, note, wording }) {
  const cr = rowLine.endsWith("\r") ? "\r" : "";
  const base = rowLine
    .replace(/\r$/, "")
    .replace(/\s+$/, "")
    .replace(ROW_BOX_RE, "$1[x]");
  const inner = `[PR #${pr}](${prUrl})${detail ? `, ${oneLine(detail)}` : ""}`;
  const tail = note ? `. ${oneLine(note)}` : "";
  return `${base} — ✅ ${MARKERS[wording || "merged"]} (${inner})${tail}${cr}`;
}

/**
 * `--change-log none` (task.341): tick the row and write no Change Log row
 * anywhere. `already` is the row ticked naming this PR; there is no
 * `completed` state, because there is no second write to have missed.
 */
function tickRowOnly(text, opts, parseRoadmap, row) {
  const { item, pr, check } = opts;
  const lines = text.split("\n");
  const rowIdx = row.line - 1;
  const rowLine = lines[rowIdx];
  const facts = { item, pr, line: row.line, changeLog: "none" };
  if (row.ticked) {
    const named = tickedPrs(rowLine);
    if (!named.includes(pr))
      return {
        reason: "ticked-other",
        exitCode: 1,
        message: named.length
          ? `row ${item} is already ticked, naming PR #${named.join(", #")} — not PR #${pr}`
          : `row ${item} is already ticked and carries no tick marker naming a PR — it was not ticked by this engine for PR #${pr}`,
        ...facts,
      };
    return {
      reason: "already",
      exitCode: 0,
      message: `row ${item} is ticked with PR #${pr} (no Change Log is kept) — nothing written`,
      ...facts,
    };
  }
  if (check)
    return {
      reason: "would-tick-no-log",
      exitCode: 0,
      message: `row ${item} is outstanding — a run would tick it and write no Change Log row`,
      ...facts,
    };
  const out = lines.slice();
  out[rowIdx] = tickedRowLine(rowLine, { ...opts, wording: opts.wording });
  const newText = out.join("\n");
  const back = tickRoadmap(newText, { ...opts, check: false }, parseRoadmap);
  if (back.reason !== "already")
    return {
      reason: "self-check-failed",
      exitCode: 1,
      message: `the edited roadmap did not read back as already-ticked (${back.reason}: ${back.message}) — nothing written`,
      ...facts,
    };
  return {
    reason: "ticked-no-log",
    exitCode: 0,
    message: `row ${item} ticked with PR #${pr}; no Change Log row written (roadmapChangeLog: none)`,
    text: newText,
    ...facts,
  };
}

/**
 * The pure core. `parseRoadmap` is passed in, so the core never imports.
 * Returns { reason, exitCode, message, text?, ...facts }.
 */
function tickRoadmap(text, opts, parseRoadmap) {
  const { item, pr, prUrl, detail, note, change, date, author, check } = opts;
  const wording = opts.wording || "merged";
  const fail = (reason, message, extra = {}) => ({
    reason,
    exitCode: 1,
    message,
    ...extra,
  });

  const rows = parseRoadmap(text).rows.filter((r) => r.id === item);
  if (rows.length === 0)
    return fail(
      "no-row",
      `no roadmap row with id ${item} (read by select-next.mjs parseRoadmap)`,
    );
  // Choose the row the selector's way (T337-QA-2): one outstanding instance is
  // the item, whatever recap rows restate it; with none outstanding, the one
  // ticked instance naming this PR. Two candidates of one kind are ambiguous.
  const dup = (cands) =>
    fail(
      "duplicate-row",
      `${cands.length} roadmap rows carry id ${item} (lines ${cands.map((r) => r.line).join(", ")}) — tick the right one by hand`,
    );
  const namesPr = (r) => tickedPrs(text.split("\n")[r.line - 1]).includes(pr);
  let row = rows[0];
  if (rows.length > 1) {
    const outstanding = rows.filter((r) => !r.ticked && !r.skip);
    const mine = rows.filter((r) => r.ticked && namesPr(r));
    if (outstanding.length > 1) return dup(outstanding);
    // An outstanding row beside one already ticked by this PR: which is the
    // item is not decidable here (T337-QA-6).
    if (outstanding.length === 1 && mine.length > 0)
      return dup([...outstanding, ...mine]);
    if (outstanding.length === 1) row = outstanding[0];
    else if (mine.length > 1) return dup(mine);
    else if (mine.length === 1) row = mine[0];
    else if (rows.every((r) => r.ticked))
      row = rows[0]; // → ticked-other
    else return dup(rows);
  }
  const lines = text.split("\n");
  const rowIdx = row.line - 1;
  const rowLine = lines[rowIdx];
  const mode = (opts.changeLog && opts.changeLog.mode) || "roadmap";

  // `none` (task.341): the row is the whole tick. Decided before any Change
  // Log is looked for, so a roadmap without one is never refused here.
  if (mode === "none") return tickRowOnly(text, opts, parseRoadmap, row);

  // `file`: the log row goes in another file's table; the row stays here.
  const logLines =
    mode === "file" ? String(opts.changeLog.text).split("\n") : lines;
  // A named table (task.348): chosen by its heading's anchor, and the
  // several-tables refusal is not consulted.
  const heading = mode === "file" ? opts.changeLog.heading : undefined;
  const named = heading ? selectChangeLogByAnchor(logLines, heading) : null;
  if (named && !named.log)
    return fail("no-change-log", named.message, { line: row.line });
  if (!heading && mode === "file" && countChangeLogs(logLines) > 1)
    return fail(
      "ambiguous-change-log",
      `the Change Log file holds ${countChangeLogs(logLines)} Change Log tables — which one is the log is not decidable here; name it with roadmapChangeLogHeading, point roadmapChangeLog at a file with one, or set it to none`,
      { line: row.line },
    );
  const log = named
    ? named.log
    : findChangeLog(logLines, { skipTableless: mode === "file" });
  if (!log)
    return fail(
      "no-change-log",
      mode === "file"
        ? "the Change Log file has no `## Change Log` heading followed by a Markdown table"
        : "no `## Change Log` heading followed by a Markdown table",
      {
        line: row.line,
      },
    );
  const col = (names) => log.header.findIndex((h) => names.includes(h));
  const changeCol = col(["change", "description"]);
  if (changeCol < 0)
    return fail(
      "no-change-log",
      `the Change Log table has no Change or Description column (header: ${log.header.join(" | ")})`,
      { line: row.line },
    );

  const lead = leadFor(item, pr, wording);
  let hasLead = false;
  for (let k = log.headerLine + 2; k <= log.lastLine; k++)
    if (hasLeadFor(logLines[k], item, pr)) hasLead = true;

  const facts = { item, pr, line: row.line, changeLogLine: log.headerLine + 1 };

  let state;
  if (!row.ticked) {
    state = "outstanding";
  } else {
    const named = tickedPrs(rowLine);
    if (!named.includes(pr))
      return fail(
        "ticked-other",
        named.length
          ? `row ${item} is already ticked, naming PR #${named.join(", #")} — not PR #${pr}`
          : `row ${item} is already ticked and carries no tick marker naming a PR — it was not ticked by this engine for PR #${pr}`,
        facts,
      );
    if (hasLead)
      return {
        reason: "already",
        exitCode: 0,
        message: `row ${item} is ticked with PR #${pr} and its Change Log row is present — nothing written`,
        ...facts,
      };
    state = "missing-log";
  }

  // Everything that can refuse is decided before the --check exit, so --check
  // answers what a real run would.
  // The order decides where the row goes, so it is read whenever a row will be
  // written, Version column or not (task.348).
  const versionCol = col(["version"]);
  let version = null;
  let order = "oldest-first";
  if (!hasLead) {
    const v = logOrder(logLines, log, versionCol, col(["date"]));
    if (!v.ok)
      return fail(
        "version-unparseable",
        v.ends
          ? `the Change Log's newest row is not at either end (top "${v.ends[0]}", bottom "${v.ends[1]}") — insert and number the row by hand`
          : v.found === null
            ? "the Change Log has a Version column but no row with a version to increment"
            : `the newest Change Log version "${v.found}" is not N or N.M — set the next one by hand`,
        facts,
      );
    version = v.version;
    order = v.order;
  }

  if (check) {
    return {
      reason: state === "outstanding" ? "would-tick" : "would-complete",
      exitCode: 0,
      message:
        state === "outstanding"
          ? `row ${item} is outstanding — a run would tick it and append one Change Log row`
          : `row ${item} is ticked with PR #${pr} but has no Change Log row — a run would append it`,
      version,
      ...(hasLead ? {} : { order }),
      ...facts,
    };
  }

  const out = lines.slice();
  // In `file` mode the log row goes into the other file's lines; otherwise
  // into the roadmap's own, exactly as before.
  const logOut = mode === "file" ? logLines.slice() : out;
  if (state === "outstanding")
    out[rowIdx] = tickedRowLine(rowLine, {
      pr,
      prUrl,
      detail,
      note,
      wording,
    });
  // An outstanding row whose lead row already exists gets its tick and no
  // second row. One file is written in one rename, so in the roadmap mode this
  // is reached only by a hand edit. In `file` mode it is also the state a crash
  // between the two renames leaves (the log is written first), so a re-run
  // finishes the tick without a second log row (task.341).
  if (!hasLead) {
    const cell = (s) => oneLine(s).replace(/(?<!\\)\|/g, "\\|");
    const cells = log.header.map((h, i) => {
      if (i === changeCol) return `${lead} ${cell(change)}`;
      if (h === "date") return date;
      if (h === "version") return version || "";
      if (h === "author") return cell(author);
      return "";
    });
    // The newest end (task.348): under the separator for a newest-first table,
    // after the last row otherwise. The line ending is the neighbour's.
    const top = order === "newest-first";
    const at = top ? log.headerLine + 2 : log.lastLine + 1;
    const crFrom = top ? log.headerLine + 1 : log.lastLine;
    const cr = logLines[crFrom].endsWith("\r") ? "\r" : "";
    logOut.splice(at, 0, `| ${cells.join(" | ")} |${cr}`);
  }
  const newText = out.join("\n");
  const newLog = mode === "file" ? logOut.join("\n") : undefined;

  // The writer accepts its own output: what it built must read back as `already`
  // (both files, in `file` mode).
  const back = tickRoadmap(
    newText,
    {
      ...opts,
      check: false,
      changeLog:
        mode === "file"
          ? { mode: "file", text: newLog, heading }
          : opts.changeLog,
    },
    parseRoadmap,
  );
  if (back.reason !== "already")
    return fail(
      "self-check-failed",
      `the edited roadmap did not read back as already-ticked (${back.reason}: ${back.message}) — nothing written`,
      facts,
    );

  return {
    reason: state === "outstanding" ? "ticked" : "completed",
    exitCode: 0,
    message:
      state === "outstanding"
        ? hasLead
          ? `row ${item} ticked with PR #${pr}; its Change Log row was already present, so none was appended`
          : `row ${item} ticked with PR #${pr}; one Change Log row appended`
        : `row ${item} was already ticked with PR #${pr}; its missing Change Log row was appended`,
    version,
    ...(hasLead ? {} : { order }),
    text: newText,
    ...(mode === "file" ? { logText: newLog } : {}),
    ...facts,
  };
}

function parseArgs(argv) {
  const opts = { author: "Claude", check: false, json: false };
  const flags = {
    "--file": "file",
    "--item": "item",
    "--pr": "pr",
    "--pr-url": "prUrl",
    "--detail": "detail",
    "--note-file": "noteFile",
    "--change-file": "changeFile",
    "--date": "date",
    "--author": "author",
    "--wording": "wording",
    "--change-log": "changeLog",
    "--change-log-heading": "changeLogHeading",
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") opts.check = true;
    else if (a === "--json") opts.json = true;
    else if (flags[a]) {
      if (i + 1 >= argv.length) return { error: `${a} needs a value` };
      opts[flags[a]] = argv[++i];
    } else return { error: `unknown argument: ${a}` };
  }
  return { opts };
}

function emit(json, payload) {
  const { text, logText, ...shown } = payload;
  if (json) process.stdout.write(`${JSON.stringify(shown)}\n`);
  else
    process.stdout.write(`roadmap-tick: ${shown.reason} — ${shown.message}\n`);
  process.exitCode = payload.exitCode;
}

async function main(argv = process.argv.slice(2)) {
  const parsed = parseArgs(argv);
  const json = argv.includes("--json");
  const usage = (message) =>
    emit(json, { reason: "usage", exitCode: 2, message });
  if (parsed.error) return usage(parsed.error);
  const o = parsed.opts;
  for (const k of ["file", "item", "pr", "prUrl"])
    if (!o[k]) return usage(`--${k === "prUrl" ? "pr-url" : k} is required`);
  if (o.changeLog !== undefined && !String(o.changeLog).trim())
    return usage("--change-log needs a path or none");
  // One spelling of the keyword (task.342): the call sites compare `none`
  // literally, so a case variant accepted here would be read as a path there.
  if (
    o.changeLog !== undefined &&
    o.changeLog !== "none" &&
    String(o.changeLog).toLowerCase() === "none"
  )
    return usage(
      `--change-log ${o.changeLog}: the keyword is lower-case none — write none to tick without a log row, or give a file's path`,
    );
  const noLog = o.changeLog === "none";
  // `--change-log-heading` names one table of several in a --change-log FILE
  // (task.348). An anchor holds no whitespace, so one that does is a mistake.
  if (o.changeLogHeading !== undefined) {
    if (!o.changeLogHeading || /\s/.test(o.changeLogHeading))
      return usage(
        `--change-log-heading needs a heading anchor with no whitespace (got "${o.changeLogHeading}") — e.g. change-log, change-log-1`,
      );
    if (o.changeLog === undefined || noLog)
      return usage(
        "--change-log-heading names a table in a --change-log file — give a --change-log path, or drop the heading",
      );
  }
  if (!o.check && !noLog && !o.changeFile)
    return usage("--change-file is required");
  if (!/^[1-9]\d{0,8}$/.test(o.pr))
    return usage(`--pr must be a positive integer (got "${o.pr}")`);
  if (!PR_URL_RE.test(o.prUrl))
    return usage(
      `--pr-url must be an http(s) URL with no whitespace, "(" or ")" (got "${o.prUrl}")`,
    );
  if (o.date !== undefined && !DATE_RE.test(o.date))
    return usage(`--date must be YYYY-MM-DD (got "${o.date}")`);
  if (o.wording !== undefined && !WORDINGS.includes(o.wording))
    return usage(
      `--wording must be ${WORDINGS.join(" or ")} (got "${o.wording}")`,
    );
  const date = o.date || new Date().toISOString().slice(0, 10);

  let text, note, change;
  try {
    text = fs.readFileSync(o.file, "utf8");
    note = o.noteFile ? fs.readFileSync(o.noteFile, "utf8") : "";
    change = o.changeFile ? fs.readFileSync(o.changeFile, "utf8") : "";
  } catch (err) {
    return emit(json, {
      reason: "unreadable",
      exitCode: 1,
      message: `could not read an input: ${err.message}`,
    });
  }
  // Where the Change Log lives (task.341): unset → the roadmap's own; `none` →
  // nowhere; a path → that file, relative to the repository root. A path that
  // is the roadmap itself reads as unset.
  let changeLog = { mode: "roadmap" };
  let logFile = null;
  if (noLog) changeLog = { mode: "none" };
  else if (o.changeLog !== undefined) {
    const root = repoRoot(path.dirname(path.resolve(o.file)));
    const abs = path.resolve(root, o.changeLog);
    // Inside the repository or refused, before the log file is read and before
    // anything is written (task.341 QA cycle 1, T341-QA-2; the roadmap and
    // the note files are read above, T341-QA-8): an absolute or `..` value, or a symlink
    // that leaves the tree, would be written there and then fail at `git add`.
    const realRoot = realish(root);
    const realLog = realish(abs);
    if (!inside(realRoot, realLog))
      return usage(
        `--change-log ${o.changeLog} resolves outside the repository (${root}) — it must name a file inside it, relative to the repository root, or be none`,
      );
    // Inside, but where git never stages (task.342): any `.git` segment of the
    // resolved path, so a symlink into `.git` is caught too. Lower-cased, as
    // `.GIT` is the same directory on a case-insensitive filesystem.
    if (
      path
        .relative(realRoot, realLog)
        .split(path.sep)
        .some((seg) => seg.toLowerCase() === ".git")
    )
      return usage(
        `--change-log ${o.changeLog} is inside a .git directory — git never stages it, so the log row would not be committed; name a tracked file, or use none`,
      );
    if (sameFile(abs, path.resolve(o.file))) {
      if (o.changeLogHeading !== undefined)
        return usage(
          `--change-log ${o.changeLog} is the roadmap itself, which reads as unset — --change-log-heading applies only to a separate Change Log file`,
        );
      changeLog = { mode: "roadmap" };
    } else {
      try {
        changeLog = {
          mode: "file",
          text: fs.readFileSync(abs, "utf8"),
          heading: o.changeLogHeading,
        };
        logFile = abs;
      } catch (err) {
        return emit(json, {
          reason: "unreadable",
          exitCode: 1,
          message: `could not read the Change Log file ${o.changeLog}: ${err.message}`,
        });
      }
    }
  }

  if (!o.check && !noLog && !oneLine(change))
    return usage(
      `--change-file ${o.changeFile} is empty — the Change Log row needs a description`,
    );

  const selector = locateSelector(path.dirname(path.resolve(o.file)));
  if (!selector)
    return emit(json, {
      reason: "unreadable",
      exitCode: 1,
      message:
        "could not locate skills/develop-next/scripts/select-next.mjs — the roadmap parser is imported, never reimplemented, so nothing was written",
    });
  const { pathToFileURL } = require("url");
  const { parseRoadmap } = await import(pathToFileURL(selector).href);

  const result = tickRoadmap(
    text,
    {
      item: o.item,
      pr: Number(o.pr),
      prUrl: o.prUrl,
      detail: o.detail,
      note: oneLine(note),
      change,
      date,
      author: o.author,
      check: o.check,
      wording: o.wording || "merged",
      changeLog,
    },
    parseRoadmap,
  );
  if (logFile) result.changeLogFile = repoRelative(o.file, logFile);
  // The log first, then the roadmap: a crash between the two leaves the log row
  // present and the row outstanding, which a re-run ticks without a second row.
  // The reverse order would leave a ticked row a re-run answers `completed`.
  const writes = [];
  if (result.logText !== undefined) writes.push([logFile, result.logText]);
  if (result.text !== undefined) writes.push([o.file, result.text]);
  for (const [n, [file, body]] of writes.entries()) {
    const err = atomicWrite(file, body);
    if (err && n > 0)
      // An earlier write landed (task.341 QA cycle 1, T341-QA-1): this is not
      // "nothing written". Re-running the step finishes it without a second
      // Change Log row; a hand tick would add one.
      return emit(json, {
        reason: "partial-write",
        exitCode: 1,
        message: `wrote ${writes[0][0]}, then could not write ${file}: ${err.message} — re-run the tick once the file is writable (it adds no second Change Log row), or discard the edit to ${writes[0][0]} and re-run from clean. Do not tick by hand`,
        ...(logFile ? { changeLogFile: result.changeLogFile } : {}),
      });
    if (err)
      return emit(json, {
        reason: "unreadable",
        exitCode: 1,
        message: `could not write ${file}: ${err.message}`,
      });
  }
  emit(json, { ...result, written: result.text !== undefined });
}

/** Write via a temp file beside the target and a rename; the error, or null. */
function atomicWrite(file, body) {
  const tmp = path.join(
    path.dirname(path.resolve(file)),
    `.${path.basename(file)}.roadmap-tick.${process.pid}.tmp`,
  );
  try {
    fs.writeFileSync(tmp, body);
    fs.renameSync(tmp, file);
    return null;
  } catch (err) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch (_) {}
    return err;
  }
}

/** The repository root above `dir`, or the working directory outside one. */
function repoRoot(dir) {
  for (let d = dir; ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, ".git"))) return d;
    if (path.dirname(d) === d) return process.cwd();
  }
}

/**
 * `p` with every symlink resolved: the real path when it exists, else the
 * real path of its nearest existing ancestor with the rest appended.
 */
function realish(p) {
  const abs = path.resolve(p);
  try {
    return fs.realpathSync(abs);
  } catch (_) {
    const up = path.dirname(abs);
    return up === abs ? abs : path.join(realish(up), path.basename(abs));
  }
}

/** Whether `child` is `parent` or below it (both absolute, resolved). */
function inside(parent, child) {
  const rel = path.relative(parent, child);
  return (
    rel === "" ||
    (rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel))
  );
}

function sameFile(a, b) {
  const real = (p) => {
    try {
      return fs.realpathSync(p);
    } catch (_) {
      return path.resolve(p);
    }
  };
  return real(a) === real(b);
}

/** `abs` relative to the repository root holding `roadmap`, `/`-separated. */
function repoRelative(roadmap, abs) {
  const root = repoRoot(path.dirname(path.resolve(roadmap)));
  return path.relative(root, abs).split(path.sep).join("/");
}

// Run only as a CLI: requiring this file must neither print nor write.
if (require.main === module) {
  main().catch((err) => {
    process.stderr.write(
      `roadmap-tick: ${err && err.stack ? err.stack : err}\n`,
    );
    process.exitCode = 2;
  });
}

module.exports = {
  tickRoadmap,
  leadFor,
  hasLeadFor,
  WORDINGS,
  findChangeLog,
  countChangeLogs,
  headingAnchors,
  tickedRowLine,
  parseHeading,
  tickedPrs,
  splitCells,
};
