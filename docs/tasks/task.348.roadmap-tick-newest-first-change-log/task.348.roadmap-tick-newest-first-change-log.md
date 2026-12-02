---
id: task.348
title: "roadmap-tick writes to a newest-first Change Log and a numbered table"
type: task
description: "roadmap-tick.js reads a Change Log's order from where its newest row sits and inserts a newest-first table's row under the separator, and a new developNext.roadmapChangeLogTable key numbers one table of several (1 = the first), so a consumer whose live history log is the first of three newest-first tables can use the path mode."
tags: [develop-next, develop-batch, tick, roadmap, consumer-handoff]
category: infrastructure
status: accepted
priority: High
risk_level: medium
created: 2026-12-01
updated: 2026-12-02
completed_date: 2026-12-02
pr_number: 999
assignee: Claude
estimated_effort_hours: 8
github_issue: 998
---

# Technical Task: roadmap-tick writes to a newest-first Change Log and a numbered table

**GitHub Issue**: [#998](https://github.com/Gamaroff/agent-skills/issues/998)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.348.review.1.roadmap-tick-newest-first-change-log.md` implemented 2026-12-01

---

## 1. Overview

task.341 added `developNext.roadmapChangeLog` (`<path>` | `none` | unset), so a roadmap tick can write
its Change Log row into a separate history file. A consumer wants to point it at its history file,
whose live log is a **newest-first** table and the **first of three** Change Log tables in the file.
`roadmap-tick.js` refuses both shapes today. This task removes both refusals without weakening the
duplicate-version guard they were protecting:

- **A. Newest-first tables.** The engine reads a table's order from where its newest row sits, not
  from the whole column. A newest-first table gets its row directly under the separator.
- **B. A numbered table.** A new key, `developNext.roadmapChangeLogTable`, passed to the engine as
  `--change-log-table <n>`, numbers one table of several: `1` is the first Change Log table in file
  order, counted by the engine. *(Amended 2026-12-02, approved by Lorien Gamaroff: the original
  design named the table by its GitHub heading anchor; QA gates 2–4 showed a source reader cannot
  reproduce GitHub's anchors, and the third strike replaced it. § 3, § 4, § 6 (Phases 2–3), § 7 and § 8's
  fixture table record the original design, and their ✅ / [x] marks for the anchor selector are
  history; § 9 states the delivered one.)*

**Deliverables:** the order detection, the top insert and the table-number selector (`--change-log-table`) in
`shared/resources/roadmap-tick.js`; the key threaded through `develop-next`'s three engine call sites
(which `develop-batch` reuses); tests with mutation evidence; the configuration reference,
`develop-next` key table and CHANGELOG updated; bundles refreshed.

**Expected outcome:** the consumer's read-only repro (§ 8, Acceptance repro) answers `would-tick` and
names version 9.212 against their unmodified file with `--change-log-table 1`.

## 2. Motivation

### Current Problems

- **A newest-first table is refused.** `nextVersion` (`shared/resources/roadmap-tick.js:317`) takes
  the bottom version cell as the newest and refuses any column that does not ascend toward the bottom
  (`version-unparseable`, T337-QA-7). The row is appended only at the bottom
  (`logOut.splice(log.lastLine + 1, …)`, `roadmap-tick.js:585`).
- **The whole-column rule refuses real history.** The consumer's live table has 413 version cells,
  newest first. Its older rows have duplicates and inversions. Even a newest-first-aware rule that
  requires the whole column to be monotonic would refuse it.
- **A file with several Change Log tables is refused** (`ambiguous-change-log`,
  `countChangeLogs`, `roadmap-tick.js:297`). That was deliberate in task.341, and it stays the
  default. But there is no way to say which table is the log.
- **The `countChangeLogs` doc comment is wrong.** It claims "one consumer's holds three, oldest
  first". In that consumer's file the **first** table is the live log and the later ones are archives.

### Benefits

- The path mode works for a history file written newest-first, which is a common convention.
- A multi-table history file can be used without restructuring it, through an explicit selector.
  task.341's reason for refusing (silently writing to a stale table) still holds without one.
- The duplicate-version hazard behind T337-QA-7 stays closed. The next version is always
  `max + 1`, which cannot already be in the column.

## 3. Technical Background

### Current Architecture

Each name below was grepped in `shared/resources/roadmap-tick.js` at `d3526ac4d`:

- `findChangeLog(lines, { skipTableless })` (`:249`) takes the **first** Change Log heading
  (`CHANGE_LOG_TITLE_RE`, `:114`) that has a table. `changeLogAt` (`:269`) returns
  `{ headingLine, headerLine, lastLine, header }`. The separator is at `headerLine + 1` and the first
  data row is at `headerLine + 2`.
- `countChangeLogs(lines)` (`:297`) counts the unfenced Change Log headings that carry a table. In
  `file` mode, `tickRoadmap` refuses `ambiguous-change-log` when the count is above 1 (`:470`).
- `nextVersion(lines, log, versionCol)` (`:317`) checks three things. The bottom non-empty Version
  cell must be N or N.M; if it is not, the answer is `version-unparseable` naming it (T337-QA-9 keeps
  older non-version cells skippable). Every adjacent pair of parseable cells must ascend; if one does
  not, the answer is `version-unparseable` "do not ascend" (T337-QA-7). The version returned is
  bottom + 1.
- The insert is `logOut.splice(log.lastLine + 1, 0, row + cr)` (`:585`), with `cr` taken from
  `lastLine`.
- Recognition is order-free already. `hasLead` scans `headerLine + 2 … lastLine` (`:499`,
  `hasLeadFor(logLines[k]`), and the self-check re-runs `tickRoadmap` on the built text and expects
  `already` (`:592`, `const back = tickRoadmap(`).
- `main` (`:660` on) resolves `--change-log` against the repository root, refuses a path outside it
  or under `.git` (`usage`), reads a path naming the roadmap as unset (`sameFile`), and passes
  `changeLog: { mode: "file", text }` to the core.

**The order rule is not a second mechanism.** The file has exactly one function that decides version
order (`nextVersion`) and one place that inserts (`:585`). This task **replaces** `nextVersion`'s
order check and **extends** the insert to two positions. Nothing is added beside them.

**Decisions held by the current tests that this task overturns** (obs #156). Found with
`git grep -n 'version-unparseable\|do not ascend' -- '*.test.*'`:

- `shared/resources/tests/roadmap-tick.test.mjs:628`
  (`a newest-first Version column → version-unparseable …`) asserts that `[1.2, 1.1, 1.0]` is
  refused. This task **rewrites** that test: the same fixture now ticks, inserting 1.3 under the
  separator. Its ascending control stays.
- `roadmap-tick.test.mjs:648` (T337-QA-9) is **kept unchanged**. Its first half (an older `draft`
  cell is skipped) and its control (a bottom `draft` is refused) still hold under the new rule. That
  is because the cell at the **newest end** must still parse (Phase 1).
- `roadmap-tick.test.mjs:1238` (two tables → `ambiguous-change-log`) is **kept unchanged**. Without a
  heading, several tables still refuse.

**Call sites of the engine flag.** Counted with
`git grep -n -- '--change-log "\$CL"' -- 'skills/*/SKILL.md'` → **3**, all in
`skills/develop-next/SKILL.md`, at `:449` (Step 3 in-task-pr tick), `:875` (Step 4 `pr` route) and
`:981` (Step 4 push tick). `skills/develop-batch/SKILL.md:662` invokes the engine by reference to
develop-next Step 4 ("exactly as … says … including its `{roadmapChangeLog}` input"). It has no block
of its own, so it gains one sentence naming the new input. `shared/resources/tick-in-pr.js` takes
`--log-file <path>` only. It works on files, never on tables, so it is **out of scope**.

**Why a separate key, not `<path>#<slug>`.** The `roadmapChangeLog` value is used as a file path at
seven git and file sites, found with `git grep -n 'roadmapChangeLog>\|"\$CL"' -- 'skills/*/SKILL.md'`.
They are the dirty check (develop-next `:177`), `git add` (develop-next `:450`, `:1015`;
develop-batch `:672`),
`git diff --quiet HEAD --` (`:993`), `git checkout --` (`:1004`) and `tick-in-pr.js --log-file`
(`:450`). With a fragment, `git add "p#change-log"` fails loudly. Worse,
`git diff --quiet HEAD -- "p#change-log"` matches nothing and exits 0, so an uncommitted log row
reads as clean and `already` commits nothing, which is silent. A separate key leaves every one of
those sites untouched.

### Target Architecture

**A — order from the newest row.** Replace `nextVersion` with `logOrder(lines, log, versionCol, dateCol)`.
It returns either `{ ok: true, order: "newest-first" | "oldest-first", version }` or a refusal:

1. Collect the **parseable** Version cells (`VERSION_RE`) in table order, with their keys
   `[major, minor ?? -1]`. Call the first one `top`, the last one `bottom`, and the greatest key
   `max`. Duplicates and inversions between `top` and `bottom` are allowed.
2. **Two or more parseable cells:**
   - `top` equals `max` and `bottom` is less than `max`: the table is **newest-first**.
   - `bottom` equals `max` and `top` is less than `max`: the table is **oldest-first**, today's path.
   - Anything else (the maximum in the middle, or both ends equal to it) refuses
     `version-unparseable`, with a message naming both end values.
3. **One parseable cell or none:** read the order from the `Date` column the same way. Use the first
   and last cells that match `DATE_RE`, which compare as strings. A top date later than the bottom date
   means newest-first. Every other case means oldest-first, which is today's append. With no `Date`
   column the table is oldest-first.
4. **The newest end must parse.** The first non-empty Version cell (newest-first) or the last one
   (oldest-first) must match `VERSION_RE`. If it does not, the answer is `version-unparseable`,
   naming the cell. This is today's T337-QA-9 control applied to whichever end is the newest.
5. `version` = `max + 1` in the max cell's own form (`N` → `N+1`; `N.M` → `N.(M+1)`). It cannot
   already exist, because it is greater than every cell (QA-7's hazard).
6. A table with **no Version column** takes its order from step 3, and gets no version.
7. A Version column whose cells are **all empty** keeps today's answer: `version-unparseable` with no
   cell named (`nextVersion`'s `found: null`, message at `roadmap-tick.js:535`). It is not a new state.

**Insert.** Newest-first inserts at index `log.headerLine + 2`, directly under the separator, taking
`cr` from the separator line. Oldest-first inserts at `log.lastLine + 1`, taking `cr` from `lastLine`,
as today. Columns are still matched by header name, and the table is never reshaped.

**B — the heading selector.** `--change-log-heading <slug>` is valid only with a `--change-log`
**path** that is not the roadmap. Given with unset or `none`, or with a path that reads as unset, it
is `usage` (exit 2). An empty value, or one holding whitespace, is `usage` too. In `file` mode with a
slug:

- Every **unfenced ATX heading** in the file gets a GitHub-style anchor. The title is lowercased;
  every character that is not a letter, digit, space, `_` or `-` is removed; each whitespace
  character becomes `-`. A repeated anchor gets `-1`, `-2`, … in document order. That makes every
  anchor unique by construction, so "more than one heading matches" cannot happen.
  (Checked: `Change Log` → `change-log`; `Change Log (continued) — v6.0–v9.x` →
  `change-log-continued--v60v9x`.) Setext headings are not counted, and the docs say so.
- The heading whose anchor equals the slug must be a Change Log heading (`CHANGE_LOG_TITLE_RE`) that
  carries a table. If it is not, or no anchor matches, the answer is **`no-change-log`** (exit 1,
  nothing written). The message names the slug and lists the anchors of the Change Log headings that
  carry a table. No new reason is added, so no SKILL.md reason table changes.
- With a slug, `countChangeLogs` is not consulted. Without one, several tables still refuse
  `ambiguous-change-log`, exactly as task.341 decided.

**Config.** `developNext.roadmapChangeLogHeading` is unset by default. It is read only when
`roadmapChangeLog` is a path. The three develop-next blocks substitute `{roadmapChangeLogHeading}`
(empty when unset) and pass `--change-log-heading "$CLH"` only when it is non-empty and `CL` is a
path.

## 4. Scope

### In Scope

- ✅ `logOrder` replacing `nextVersion`, the newest-first insert, and the self-check and `--check`
  parity for both orders in all modes (the roadmap's own log, and path mode).
- ✅ `--change-log-heading` in `roadmap-tick.js`: slugging, selection, refusals, usage guards.
- ✅ `developNext.roadmapChangeLogHeading`: the three develop-next blocks, develop-batch's sentence,
  the develop-next key table, `docs/reference/configuration.md` and its example block.
- ✅ The corrected `countChangeLogs` doc comment, and the file header's "Reasons" and "What it
  writes" sections.
- ✅ Tests and mutation evidence (§ 8), CHANGELOG `[Unreleased]`, and `npm run bundle`.

### Out of Scope

- ❌ Any file in the consumer repository, and re-vendoring. The owner re-vendors.
- ❌ Teaching the recogniser the `✅ **closed + merged**` marker of hand-ticked bug rows (these answer
  `ticked-other`). They are old rows only, so this would be its own task if wanted.
- ❌ `<path>#<slug>` in `roadmapChangeLog` (see Technical Background for why).
- ❌ Setext headings as selector targets.
- ❌ `tick-in-pr.js`, which works on files, not tables.

## 5. Breaking Changes

### A newest-first table now ticks instead of refusing

- **Before:** `[1.2, 1.1, 1.0]` → `version-unparseable` ("do not ascend"), nothing written.
- **After:** `ticked`, with version 1.3 inserted under the separator.
- **Who:** anyone who relied on the refusal to stop the loop on a newest-first table. Nobody could have
  used that refusal productively; it was a HALT.
- **Migration:** none needed. To keep a HALT, set `roadmapChangeLog: none` or hand-tick.

### An oldest-first table with inner inversions now ticks

- **Before:** `[1.0, 1.2, 1.1, 1.3]` → `version-unparseable` ("do not ascend").
- **After:** the bottom cell is the maximum, so the row is appended as version 1.4.
- **Migration:** none. The version cannot collide, because it is `max + 1`.

### A version-less table whose dates run newest-first now inserts at the top

- **Before:** appended at the bottom, out of order.
- **After:** inserted under the separator.
- **Migration:** none. This is a correction. An oldest-first or single-date table is unchanged.

The configuration key is new and unset by default, so existing configurations behave exactly as before.

## 6. Implementation Plan

> Detailed implementation guide: [task.348.plan.roadmap-tick-newest-first-change-log.md](task.348.plan.roadmap-tick-newest-first-change-log.md)

### Phase 1: order from the newest row, and the top insert (Risk: Medium)

Files: `shared/resources/roadmap-tick.js`, `shared/resources/tests/roadmap-tick.test.mjs`

- [x] Replace `nextVersion` with `logOrder` per Target Architecture A, steps 1–6.
- [x] Insert at `headerLine + 2` for newest-first (`cr` from the separator) and at `lastLine + 1`
      otherwise.
- [x] Use `logOrder` for a version-less table too (the order comes from Date).
- [x] Rewrite test `:628` as described in Technical Background, and add the Phase 1 fixtures (§ 8).
- [x] Update the file header ("What it writes", "Reasons" → `version-unparseable` wording).

Dependencies: none.

### Phase 2: the heading selector (Risk: Medium)

Files: `shared/resources/roadmap-tick.js`, `shared/resources/tests/roadmap-tick.test.mjs`

- [x] `headingAnchors(lines)`: the GitHub-style slug with the `-N` suffix for repeats, over unfenced
      ATX headings, reusing `parseHeading` and `fencedLines`.
- [x] `--change-log-heading` in `parseArgs`, plus `usage` guards: no path, `none`, unset, a path that
      reads as unset, empty, whitespace.
- [x] In `tickRoadmap` `file` mode with a slug: select by anchor, and refuse `no-change-log`
      (listing the anchors) when nothing matches. Skip `countChangeLogs` with a slug.
- [x] Correct the `countChangeLogs` doc comment. Name no consumer: `tests/no-consumer-names.test.js`
      scans `skills/` and `shared/`.

Dependencies: Phase 1, because the three-table fixture is newest-first.

### Phase 3: config key, call sites, docs, bundle (Risk: Low)

Files: `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`,
`docs/reference/configuration.md`, `CHANGELOG.md`, `shared/resources/tests/roadmap-tick-call-sites.test.mjs`,
bundled `references/roadmap-tick.js` copies.

- [x] Add a row for `developNext.roadmapChangeLogHeading` to the develop-next key table, with one
      sentence under the existing `roadmapChangeLog` paragraph.
- [x] Update the blocks at `:449`, `:875` and `:981`: `CLH="{roadmapChangeLogHeading}"`, add it to
      the `case … *'{'*` substitution guard, and append `--change-log-heading "$CLH"` to `CL_ARGS`
      when `CLH` is non-empty and `CL` is neither empty nor `none`. Use arrays, never `${X:+…}`
      (zsh, obs #202).
- [x] develop-batch `:662`: one sentence naming `{roadmapChangeLogHeading}` beside
      `{roadmapChangeLog}`.
- [x] `docs/reference/configuration.md`: a key row, an example-block line, and a correction to the
      `roadmapChangeLog` row's "point the key at a file with one table" advice.
- [x] CHANGELOG `[Unreleased]`: the new behaviour, the new key and the flag.
- [x] Extend `roadmap-tick-call-sites.test.mjs` so every block that passes `--change-log` also
      substitutes and passes the heading.
- [x] `npm run bundle`, then `npm run bundle:check`.

Dependencies: Phase 2.

## 7. Files Summary

**Core implementation**

1. ✅ `shared/resources/roadmap-tick.js`: `logOrder`, the insert position, `headingAnchors`,
   `--change-log-heading`, and the header and doc comments.

**Call sites** (population: `git grep -n -- '--change-log "\$CL"' -- 'skills/*/SKILL.md'` → 3)

2. ✅ `skills/develop-next/SKILL.md`: the key table and `:449`, `:875`, `:981`.
3. ✅ `skills/develop-batch/SKILL.md`: one sentence at `:662`. It reuses develop-next's block and has
   no block of its own.

**Tests**

4. ✅ `shared/resources/tests/roadmap-tick.test.mjs`: the rewritten `:628`, plus the new fixtures.
5. ✅ `shared/resources/tests/roadmap-tick-call-sites.test.mjs`: the heading is threaded through
   every block.

**Documentation**

6. ✅ `docs/reference/configuration.md`: the key row, the example line, and the `roadmapChangeLog` row.
7. ✅ `CHANGELOG.md`: `[Unreleased]`.

**Generated**

8. ✅ `skills/develop-next/references/roadmap-tick.js` and `skills/develop-batch/references/roadmap-tick.js`
   (`npm run bundle`).

## 8. Testing Strategy

**Unit and CLI tests** (`shared/resources/tests/roadmap-tick.test.mjs`, via the existing
`sandbox`/`withHistory`/`tick` helpers). Every fixture runs twice, with `--check` and without, and the
two must agree. `--check` reports `would-tick` with the same `version` the real run writes.

| # | Fixture | Expect |
|---|---|---|
| 1 | newest-first `1.2, 1.1, 1.0` (rewritten `:628`) | `ticked`, `1.3` at exactly line index `headerLine + 2`; re-run → `already`, both files byte-identical |
| 2 | oldest-first `1.0, 1.1` | `ticked`, `1.2` appended after the last row (unchanged behaviour) |
| 3 | newest-first with history quirks: `9.3, 9.2, 9.2, 8.1, 8.5, 1.0, 1.1, draft` | `ticked`, `9.4` at the top |
| 4 | maximum in the middle: `1.0, 2.0, 1.5` | `version-unparseable`, the message names `1.0` and `1.5`, nothing written |
| 5 | both ends at the maximum: `2.0, 1.0, 2.0` | `version-unparseable` |
| 6 | single versioned row, dates newest-first via a version-less older row | order from Date → top insert, next version |
| 7 | single row, no Date column | append (today) |
| 8 | version-less `\| Date \| Change \|`, dates newest-first | top insert; an oldest-first control appends |
| 9 | CRLF newest-first | the inserted line ends `\r`; no line is left without `\r` |
| 10 | T337-QA-9 (`:648`) unchanged, plus a newest-first twin: top cell `draft` | `version-unparseable` naming `"draft"` |
| 11 | three-table file: `## Change Log` (newest-first), `## Change Log (continued) — v6.0–v9.x`, `## Change Log` (archive) with `--change-log-heading change-log` | writes to the **first** table only; the other two are byte-identical |
| 12 | the same with `change-log-1` | writes to the third table |
| 13 | slug `change-log-continued--v60v9x` (not a Change Log title) and slug `nope` | `no-change-log`, the message lists `change-log, change-log-1` |
| 14 | three tables, no slug | `ambiguous-change-log` (task.341, `:1238`, unchanged) |
| 15 | `--change-log-heading` with no `--change-log`, with `none`, with a path naming the roadmap, empty, `a b` | `usage`, exit 2 |
| 16 | a fenced `## Change Log` before the real one | not counted in the anchors, so `change-log` is the real heading |
| 17 | the roadmap's own log written newest-first (unset mode) | top insert in the roadmap itself |

Fixture literals stay generic: no consumer names. The handoff's consumer-shaped numbers (9.211, 413
rows) appear only in the acceptance repro.

**Mutation evidence.** Recorded in the QA report, each mutation reverted afterwards:

- M1: force the insert to `lastLine + 1` → fixture 1 (and 3, 9, 11) go red.
- M2: reintroduce the whole-column monotonic check → fixture 3 goes red.
- M3: make `logOrder` ignore the newest-end parse rule → fixture 10 goes red.
- M4: drop the `-N` dedup suffix → fixture 12 goes red (and 11 becomes ambiguous).
- M5: skip the `CHANGE_LOG_TITLE_RE` check on the selected heading → fixture 13 goes red.
- M6: drop one call site's `--change-log-heading` → the call-sites test goes red.

**Acceptance repro (owner-run, read-only, in the consumer repository).** After a re-vendor, the
handoff's `--check` command with `--change-log-table 1` answers `would-tick`, names `9.212`, and
reports `table.n: 1` at the live table's heading. A real run on a **copy** inserts one row at line 134, and a second run answers `already`.
This is recorded as owner-verified and is not part of CI.

**Regression.** Run `npm run test:remote` with the full suite, under `CI=true`.

## 9. Success Criteria

> **Amended 2026-12-02, approved by Lorien Gamaroff** (QA third strike, gate 4): the anchor selector
> is replaced by a table number. The criteria below name `--change-log-table` /
> `developNext.roadmapChangeLogTable`; the fixtures for the selector are 11–13, 15, 18 and 19 as now
> written in `roadmap-tick.test.mjs`, and the mutations M4–M6 are replaced by M11–M13.

### Functional

- [ ] Fixtures 1–19 pass, and `--check` agrees with a real run on each (§ 8). (Reworded 2026-12-02, approved by Lorien Gamaroff)
- [ ] A newest-first table gets its row at exactly `headerLine + 2`, and a re-run answers `already`
      (fixture 1).
- [ ] With `--change-log-table 1`, a three-table file is written only in its first table, and the
      result names that table's heading and line (fixture 11). Without a number, it still refuses
      `ambiguous-change-log` (fixture 14). (Reworded 2026-12-02, approved by Lorien Gamaroff)
- [ ] The existing roadmap-tick tests pass, except `:628`, which is rewritten per Technical
      Background.

### Performance

- [ ] Not applicable: this task claims no performance bound and adds no per-PR performance test. The
      engine's I/O is unchanged (one read per file, one atomic write per file) and the selector adds
      one table scan; both are design notes, not graded bounds. (Reworded 2026-12-02, approved by
      Lorien Gamaroff)

### Code Quality

- [ ] Mutations M1–M3 and M11–M13 each turn their named test red, recorded in the QA report. (Reworded 2026-12-02,
      approved by Lorien Gamaroff)
- [ ] The PR's CI run is green. It runs `bundle:check`, `tests/no-consumer-names.test.js` and the full
      suite (CI-state criterion).
- [ ] `python skills/create-skill/scripts/quick_validate.py` passes for `skills/develop-next` and
      `skills/develop-batch`, with both outputs recorded in the QA report.

### Migration

- [ ] CHANGELOG `[Unreleased]` names the newest-first behaviour, `--change-log-table` and
      `developNext.roadmapChangeLogTable`. (Reworded 2026-12-02, approved by Lorien Gamaroff)
- [ ] `docs/reference/configuration.md` documents the key and the counting rule, and the
      `roadmapChangeLog` row points multi-table files at it. (Reworded 2026-12-02, approved by
      Lorien Gamaroff)
- [ ] The owner's acceptance repro (§ 8) is recorded in the QA report as owner-verified, or as
      pending re-vendor.

## 10. Risk Assessment

### HIGH

None.

### MEDIUM

1. **A misread order writes the row at the wrong end.**
   - Probability: Low. Impact: Medium (a misplaced row, though never a duplicate version).
   - Mitigation: refuse whenever neither end alone holds the maximum (fixtures 4 and 5). The self-check
     re-reads the output.
   - Rollback: `git revert`. Consumers can set `roadmapChangeLog: none` meanwhile.
2. **The engine's table count differs from what a reader sees** (a table inside an HTML comment still
   counts). *(Amended 2026-12-02: the original risk — anchors differing from GitHub's — was realised
   in QA gates 2–4, where a mismatch wrote the wrong table, not a refusal.)*
   - Probability: Low. Impact: Medium (a row in the wrong table).
   - Mitigation: the count makes no rendered-page claim; `--check` reports `table: { n, line,
     heading }`, and a number past the last table is refused with every table listed.
3. **Overlap with T343, T344 and T346.** T343 edits the same `--change-log` parsing in `main`. T344
   and T346 touch `tick-in-pr.js`, which this task does not edit.
   - Mitigation: whichever lands second rebases. Run `npm run bundle` after the rebase.

### LOW

1. **Relaxed oldest-first inversions** now tick where they refused. The version is `max + 1`, so it
   cannot collide (Breaking Changes).
2. **Call-site drift** between the three blocks. Held by the call-sites test (M6).

## 11. Rollback Plan

**Immediate rollback (< 1 hour)**

- Triggers: a tick writes a row to the wrong table or the wrong end, or `already` fails to recognise
  a row the engine wrote.
- Steps: `git revert` the merge commit on `develop`; `npm run bundle`; push. Consumers on the key set
  `roadmapChangeLog: none` until re-vendored.
- Validation: `node --test shared/resources/tests/roadmap-tick.test.mjs` is green on the reverted
  tree.

**Partial rollback**

- When to use: Phase 1 is sound but the selector misbehaves.
- Steps: revert the Phase 2 and Phase 3 commits only. Newest-first single-table files keep working.

**Forward fix**

- When to use: a message wording issue, or a slug edge case that refuses safely.
- Approach: fix forward with a test.

**Rollback triggers**

- Critical: any write to an unselected table, or a duplicate version.
- Non-critical: a refusal that should have been a tick. It fails safe, so fix it forward.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-02
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report

- **Full Report**: [task.348.qa.7.roadmap-tick-newest-first-change-log.md](./task.348.qa.7.roadmap-tick-newest-first-change-log.md)
- **Gate File**: [task.348.gate.7.roadmap-tick-newest-first-change-log.yml](./task.348.gate.7.roadmap-tick-newest-first-change-log.yml)

### Test Coverage Summary

- **Tests Executed**: 118
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings

No gating issues. T348-QA-17 and -18 are resolved by the YAML-shape allow-list. Three LOW reviewer
findings (non-ASCII or spaced YAML keys, a `#` heading in a ruled block, a UTF-8 BOM) are advisory
and carried to the gate's `recommendations.future`.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.348.qa.7.roadmap-tick-newest-first-change-log.md`
**Gate File**: `task.348.gate.7.roadmap-tick-newest-first-change-log.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review (5c)**: `task.348.pr-review.1.roadmap-tick-newest-first-change-log.md` — ✅ APPROVE

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 11/11. #1 passed after one fix-and-recheck in `/finalise`: fixture 15 now asserts that `--check` agrees on every usage refusal (`edf7b8812`, mutation-proven). #7 was graded from CI reading 1 on the fix head.
✅ **Tests:** 118/118 in the three roadmap-tick suites; the fast gate passed 9,416 tests with 0 failures.
✅ **PR:** #999. No review is required on this host; the 5c PR review is APPROVE.
✅ **Documentation:** CHANGELOG `[Unreleased]` (task 348), `docs/reference/configuration.md`, and the develop-next and develop-batch skill docs.
✅ **Security Review:** PASS. The `--change-log-table` probe ran 16 cases: 0 reproduced, 0 escaped.
✅ **Compliance Review:** NOT_APPLICABLE (internal tooling).

**Task marked as ACCEPTED on:** 2026-12-02

**Detailed Verification Log:** See `task.348.dod.1.roadmap-tick-newest-first-change-log.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-01 | 1.0     | Initial draft | create-task |
| 2026-12-01 | 1.1     | Review passed (8/10) — performance criteria rescoped to not-applicable, CI and quick_validate criteria given their evidence location, the all-empty Version column case stated | review-task |
| 2026-12-01 |         | Status → ready-for-development | review-task |
| 2026-12-01 |  | Implemented — 9 files, 114 tests | develop |
| 2026-12-01 |  | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-01 |  | QA findings fixed — T348-QA-1 (doc), T348-QA-2 (anchor collision), 1 iteration | qa-fix |
| 2026-12-01 |  | QA gate FAIL (70/100) — 2 findings, 1 high | qa-task |
| 2026-12-01 |  | QA findings fixed — T348-QA-3 (undecidable anchors refused), T348-QA-4 (doc), 1 iteration | qa-fix |
| 2026-12-01 |  | QA gate FAIL (50/100) — 4 findings, 2 high | qa-task |
| 2026-12-01 |  | QA findings fixed — T348-QA-5..8 (anchor deny-list replaced by an allow-list), 1 iteration | qa-fix |
| 2026-12-01 |  | QA gate FAIL (70/100) — third strike on the anchor mechanism, escalated | qa-task |
| 2026-12-02 |  | Owner decision: replace the anchor selector with a table number; summary, § 9 criteria and risk 2 amended (approved by Lorien Gamaroff) | qa-fix |
| 2026-12-02 |  | QA gate CONCERNS (20/100) — 7 findings, QA budget exhausted | qa-task |
| 2026-12-02 |  | Owner extended the QA budget by one fix and one gate; T348-QA-10 fixed; six reworded criteria marked approved (approved by Lorien Gamaroff) | qa-fix |
| 2026-12-02 |  | QA gate FAIL (50/100) — 2 findings, extended QA budget exhausted | qa-task |
| 2026-12-02 |  | Owner extended the budget again (approved by Lorien Gamaroff); T348-QA-17/-18 fixed — front matter decided by YAML shape | qa-fix |
| 2026-12-02 |  | QA gate PASS (100/100) — 0 findings, 3 advisory carried | qa-task |
| 2026-12-02 | 1.2 | DoD verified — accepted (PR #999) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: order from the newest row, and the top insert
- [x] Phase 2: the heading selector
- [x] Phase 3: config key, call sites, docs, bundle

## References

- Consumer handoff, 2026-12-01: "roadmap-tick.js cannot write to a newest-first Change Log, or pick one
  table of several". It was received as a session scratch file and is summarised here, since the file
  is not durable.
- task.341 (`developNext.roadmapChangeLog`), task.342 (value guards), task.343 (padded `none`, which
  overlaps `main`).
- T337-QA-7 (duplicate-version hazard), T337-QA-9 (non-version older cells).

## Notes

- QA report: `task.348.qa.{n}.roadmap-tick-newest-first-change-log.md`
- Bug reports: `task.348.bug.{n}.{name}.md`
- Quality gate: `task.348.gate.{n}.roadmap-tick-newest-first-change-log.yml` (co-located)
