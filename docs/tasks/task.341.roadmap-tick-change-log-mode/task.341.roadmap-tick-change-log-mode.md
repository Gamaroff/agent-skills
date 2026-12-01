---
id: task.341
title: "The roadmap tick works without a Change Log in the roadmap"
type: task
description: "Add developNext.roadmapChangeLog (a path, `none`, or unset) so roadmap-tick.js ticks a row when the roadmap has no Change Log table: `none` ticks the row alone (reason ticked-no-log), a path appends the row to another file's table, unset keeps today's behaviour; every caller and commit site learns the second file."
tags: [develop-next, develop-batch, tick, roadmap, handoff, consumer]
category: infrastructure
status: planned
priority: High
risk_level: medium
created: 2026-12-01
updated: 2026-12-01
assignee: Claude
estimated_effort_hours: 8
github_issue: 985
---

# Technical Task: The roadmap tick works without a Change Log in the roadmap

**GitHub Issue**: [#985](https://github.com/Gamaroff/agent-skills/issues/985)

**Status:** Planned

---

## 1. Overview

`roadmap-tick.js` (task.337) refuses every tick, with `no-change-log` and exit 1, when the roadmap has
no `## Change Log` heading followed by a table. A consumer whose roadmap keeps its history in another
file therefore HALTs on every `develop-next` Step 4 and `develop-batch` Step 3.5 roadmap tick, and the
operator ticks by hand. This task makes the Change Log row's location a configured choice, so the row
tick never depends on it.

**Scope**: the engine, `tick-in-pr.js` (the `in-task-pr` route's checks), every `roadmap-tick.js` call
site and tick commit site in `develop-next` and `develop-batch`, the configuration reference, tests and
a CHANGELOG entry.

**Key deliverables:**

- a new key `developNext.roadmapChangeLog`, passed to the engine as `--change-log <path|none>`:
  - unset: today's behaviour, byte for byte;
  - `none`: tick the row only, success reason `ticked-no-log`;
  - a path: append the Change Log row to that file's table, matched by header name, never reshaped;
- `--check` answers the reason a real run would, in every mode;
- every call site passes the mode, and every commit site stages the second file in path mode.

**Expected outcome**: the consumer that reported this (hand-off from a consumer's `develop-next` run on
2026-12-01) sets `roadmapChangeLog: none` and its ticks land unattended. Consumers with a Change Log in
the roadmap see no change.

## 2. Motivation

### Current Problems

- **Every roadmap tick halts in a consumer with no Change Log table in the roadmap.** The consumer's
  roadmap moved its history to `roadmap-history.md` in a restructure. Since it vendored the engine
  (agent-skills v0.70.0), three ticks in a row were made by hand: 10.2.1-bug1, 10.2.1-bug2, 8.4.4-bug1
  (per the hand-off).
- **The Change Log row and the row tick are coupled.** The row tick is what stops the selector
  re-dispatching merged work; the Change Log row is a history record. A missing history table blocks
  the part that matters.
- **No opt-out exists.** The only remedy today is to add a Change Log table to the roadmap, which is
  the consumer's structural decision, not the pipeline's.

### Benefits

- Unattended ticks in any roadmap layout, with an explicit, stated answer about the log.
- A consumer can keep its history file and still get a log row (path mode).
- No change for existing consumers: unset is today's code path.

## 3. Technical Background

### Current architecture (each name grepped)

- `shared/resources/roadmap-tick.js:291` *(`function tickRoadmap(text, opts, parseRoadmap)`)* is pure
  over one text. It calls `findChangeLog(lines)` (`:223`) and fails with `no-change-log` at `:339`
  (no heading/table) and `:349` (no Change/Description column). Both refusals precede the row state, so
  `--check` refuses too.
- The engine writes one file by temp + rename (`main`, the `fs.renameSync(tmp, o.file)` block). The
  read-back self-check re-runs `tickRoadmap` on its own output and requires `already`.
- `roadmap-tick.js:427` *(`// An outstanding row whose lead row already exists (not reachable through this`)*
  — the branch that ticks an outstanding row with no second log row. Path mode makes it reachable
  (Phase 2's crash state).
- `shared/resources/tick-in-pr.js` (task.335) checks **one** file:
  - `drop` refuses `not-tick-only` (`:330`) unless the tick commit changed exactly `--file`. A two-file
    tick commit trips it every time, so the `in-task-pr` drop-and-retick retry is dead in path mode.
  - `needsRebase(exec, base, rel)` (`:155`), called from `refusal` (`:369`, `:417`) and the
    `needs-rebase` command, asks whether the base changed `--file` only. A base that moved the log file
    answers `fresh`, and the merge conflicts later.
  - `probe`'s dirty check (`git diff` on `rel`, the `uncommitted` return near `:217`) looks at the
    roadmap only.
- `shared/resources/tick-pr.sh` is file-agnostic (`landed()` walks the files the branch changed;
  `merge`/`finish` use `git diff --quiet HEAD --`). It needs no change.
- `skills/develop-next/SKILL.md` Step 0.1 b's uncommitted guard (`:165`,
  `git diff --quiet HEAD -- "<roadmapPath>" "$(dirname "<roadmapPath>")/roadmap-history.md"`) hardcodes
  the sibling name. The `row_state` loop beside it (`:174`) reads the same file for **archived rows**,
  a different job; it stays.

### The consumer's files (read-only, 2026-12-01)

- Roadmap: no `## Change Log`. The three hand-ticked rows carry `✅ **closed + merged**`, which
  `TICK_MARKER_RE` (`roadmap-tick.js`, `/\*\*accepted(?: \+ merged)?\*\* \(\[PR #(\d+)\]\(/g`) does not
  match. So the real 8.4.4-bug1 row answers `ticked-other`, not exit 0, under any mode. The fixture for
  the acceptance criterion is an **outstanding** copy of that row (§ 9, F1).
- `roadmap-history.md` holds **three** Change Log sections (measured with
  `grep -n "Change Log" docs/development/roadmap-history.md` in the consumer): `## Change Log` at line 130
  (ends at v6.0, 2026-07-09), `## Change Log (continued) — v6.0–v9.x` at 437 (newest-first) and
  `## Change Log` at 1454 (frozen at v9.95). `findChangeLog` takes the **first**, so a path pointed at
  this file would append a v6.1 row into the July table: a wrong write, not a refusal. Path mode
  therefore refuses a file with more than one Change Log table (`ambiguous-change-log`, Phase 2). The
  consumer's immediate fix is `none`; path mode is for a history file with one log.

### Target architecture

```
developNext.roadmapChangeLog  ──►  --change-log <value>   (omitted when unset)
  unset   → log in the roadmap        (today; reasons unchanged)
  none    → row only                  ticked-no-log | already | would-tick-no-log
  <path>  → log in <path>             ticked | completed | already | would-tick | would-complete
            refuses: no-change-log, ambiguous-change-log, unreadable (path missing)
```

The path is **relative to the repository root**, like `roadmapPath`. A value equal to `roadmapPath`
reads as unset. `none` is case-sensitive; any other non-path value is a usage error (exit 2).

Path-mode write order: **log file first, then the roadmap**. A crash between the two leaves an
outstanding row with its lead row present, which the existing `:427` branch ticks without a second row.
The read-back self-check covers both texts.

`none` idempotency: `already` means the row is ticked naming this PR. There is no `completed` state.

### Other mechanisms that do this job

- `change-log.js` normalises a document's log to four columns; task.337 rejected it for roadmaps
  (engine header comment). Path mode reuses the engine's own `findChangeLog` / header-name fill, not
  `change-log.js`.
- `registry-tick.js` is the task-registry peer; it is not touched.

## 4. Scope

### In Scope

✅ `roadmap-tick.js`: `--change-log`, the two new modes, new reasons, two-file write and self-check.
✅ `tick-in-pr.js`: an optional second file for `drop`, `needs-rebase`, `refusal` and `probe`'s dirty check.
✅ `develop-next/SKILL.md`: config table, Step 0.1 b guard, Step 1 run state (record the log file), every
   `roadmap-tick.js` call, every tick `git add`, the `in-task-pr` resume `--check` case, Step 3's refusal
   and drop blocks, Step 4 reason routing prose.
✅ `develop-batch/SKILL.md` Step 3.5 roadmap arm.
✅ `docs/reference/configuration.md`: the new key.
✅ Tests, bundled copies (`npm run bundle`), CHANGELOG `[Unreleased]`.

### Out of Scope

❌ Any file in the consumer's repository. The owner re-vendors and decides about backfilling the log.
❌ The row marker wording. The consumer's hand-ticks used `**closed + merged**` for `/develop-bug` items;
   whether the engine should write `closed` for a bug is a separate question, raised in § Notes.
❌ Refusing multiple Change Log tables in the **default** (unset) mode. That would change behaviour for
   existing consumers; noted as a residual.
❌ `develop-batch` `in-task-pr` (task.336, planned). Task 336 must carry the second file through the
   batch lane; § Notes records it.
❌ The version bump: this repository bumps at release (`chore(release): v0.71.0`). The CHANGELOG entry
   goes under `[Unreleased]`.

## 5. Breaking Changes

None. Unset keeps today's code path, flags and reasons. New reasons appear only when the new key is set.
An install older than this task does not pass `--change-log`, so it keeps today's behaviour.

## 6. Implementation Plan

> Detailed implementation guide: [task.341.plan.roadmap-tick-change-log-mode.md](task.341.plan.roadmap-tick-change-log-mode.md)

### Phase 1: `none` mode in the engine (Risk: Low)

Files: `shared/resources/roadmap-tick.js`, `shared/resources/tests/roadmap-tick.test.mjs`

- [ ] Parse `--change-log <value>`; `none` sets the mode, absent keeps today's.
- [ ] In `none` mode skip `findChangeLog`: `outstanding` → `ticked-no-log` (exit 0); ticked naming this
      PR → `already`; ticked naming another → `ticked-other`; `--check` on an outstanding row →
      `would-tick-no-log`. `--change-file` is optional in `none` mode.
- [ ] Self-check: the built text reads back `already` in `none` mode.
- [ ] JSON carries `changeLog: "none"`.

### Phase 2: path mode in the engine (Risk: Medium; depends on Phase 1)

Files: `roadmap-tick.js`, its test

- [ ] `--change-log <path>`: read the file (missing → `unreadable`, exit 1); find its tables; more than
      one Change Log heading with a table → `ambiguous-change-log` (exit 1); none →
      `no-change-log`.
- [ ] Core takes the roadmap text and the log text and returns both. Reasons and states as today, with
      `hasLead` read from the log text.
- [ ] Write the log file first, then the roadmap, each by temp + rename. Self-check both.
- [ ] JSON carries `changeLogFile` (repository-relative) so callers stage it.

### Phase 3: `tick-in-pr.js` learns the second file (Risk: Medium; depends on Phase 2)

Files: `shared/resources/tick-in-pr.js`, `shared/resources/tests/tick-in-pr.test.mjs`

- [ ] Optional `--log-file <path>` on `drop`, `needs-rebase`, `refusal` and `probe`.
- [ ] `drop`: a tick-only commit changes exactly `{file}` or exactly `{file, log-file}`.
- [ ] `needs-rebase` / `refusal`: `stale` when the base changed either file.
- [ ] `probe`: `uncommitted` when either file is dirty.

### Phase 4: callers, config and docs (Risk: Medium; depends on Phases 1–3)

Files: `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`, `docs/reference/configuration.md`,
`CHANGELOG.md`, bundled `references/` copies

- [ ] Config table row and Step 1: record the resolved mode as `tickChangeLog` in the run state.
- [ ] Every `roadmap-tick.js` call passes `--change-log` from an **array**, never a `${X:+…}` expansion
      (zsh does not split it; obs #202).
- [ ] Every tick `git add` stages the log file in path mode.
- [ ] Reason routing: `ticked-no-log` routes as `ticked`; the resume `--check` case accepts
      `0:would-tick-no-log`; `ambiguous-change-log` joins the exit-1 HALT list.
- [ ] Step 0.1 b's uncommitted guard covers the configured path (the `row_state` history lookup stays).
- [ ] Step 3's `refusal` and `drop` blocks pass `--log-file` in path mode.
- [ ] `configuration.md` row; CHANGELOG `[Unreleased]` entry naming the key and the new reasons;
      `npm run bundle`.

## 7. Files Summary

The call-site population is measured, not recalled:
`grep -n "roadmap-tick.js" skills/develop-next/SKILL.md skills/develop-batch/SKILL.md` returned 11 lines
on 2026-12-01 (mentions and calls together). The developer re-runs it and classifies each line as a call
that needs `--change-log`, or prose. The tick `git add` sites:
`grep -n "git add" skills/develop-next/SKILL.md skills/develop-batch/SKILL.md | grep -i "roadmap\|FILE"`
returned 3: `develop-next/SKILL.md:477` (in-task-pr), `:975` (push arm), `develop-batch/SKILL.md:668`.

**Core implementation**

1. `shared/resources/roadmap-tick.js` — modes, reasons, two-file write
2. `shared/resources/tick-in-pr.js` — `--log-file`

**Tests**

3. `shared/resources/tests/roadmap-tick.test.mjs`
4. `shared/resources/tests/tick-in-pr.test.mjs`
5. `shared/resources/tests/tick-in-pr-blocks.test.mjs` — if it executes the SKILL.md blocks it must
   see the new argument (developer confirms)

**Skills**

6. `skills/develop-next/SKILL.md`
7. `skills/develop-batch/SKILL.md`
8. `skills/*/references/roadmap-tick.js`, `skills/*/references/tick-in-pr.js` — regenerated by
   `npm run bundle`, never edited

**Documentation**

9. `docs/reference/configuration.md`
10. `CHANGELOG.md`

## 8. Testing Strategy

**Unit (engine)** — `shared/resources/tests/roadmap-tick.test.mjs`:

- a fixture roadmap with no Change Log under each mode: unset → `no-change-log`, file unchanged; `none`
  → `ticked-no-log`, row ticked, nothing else changed; path → `ticked`, row ticked, one row in the
  external table;
- `none`: re-run → `already`, byte-identical; `--check` → `would-tick-no-log` then `already`; a row
  ticked for another PR → `ticked-other`;
- path: a table with columns in a non-default order and two columns gets its row by header name, not
  reshaped; a file with two Change Log tables → `ambiguous-change-log`, both files unchanged; a missing
  path → `unreadable`; re-run → `already`;
- crash state: the log row written and the roadmap not → re-run ticks the row and adds no second log
  row (`ticked`, exactly one lead row);
- the consumer-shaped fixture (F1, § 9).

**Unit (`tick-in-pr.js`)** — temp repos with a two-file tick commit: `drop` drops it; a three-file commit
is still `not-tick-only`; `needs-rebase` is `stale` when the base changed only the log file, `fresh`
when it changed neither; `probe` is `uncommitted` when only the log file is dirty.

**Mutations (each must turn a named test red)**:

- reintroduce the hard requirement (call `findChangeLog` and refuse before the mode branch) → the
  `none` tests go red;
- drop the log-file branch in `drop` → the two-file drop test goes red;
- make `needsRebase` ignore the log file → the log-only stale test goes red;
- write the roadmap before the log → the crash-state test's expectation changes (record which).

**Regression**: the existing 46-odd roadmap-tick and tick-in-pr tests stay green unchanged (the
developer records the exact counts from the test runner, obs #117).

**Run**: `npm run test:remote` (LAN server), `CI=true` before push.

## 9. Success Criteria

### Functional

- [ ] **F1** Against a fixture built from the consumer's roadmap shape (no Change Log; the 8.4.4-bug1
      row copied **outstanding**, its `✅ **closed + merged**` suffix removed), `--change-log none`
      ticks the row and exits 0 with `ticked-no-log` (Phase 1). The real ticked row would answer
      `ticked-other` (§ 3): do not rewrite this criterion to use it.
- [ ] **F2** Unset mode: every existing `roadmap-tick.test.mjs` test passes unchanged, and output on a
      roadmap with a Change Log is byte-identical to before.
- [ ] **F3** `--check` answers the reason a real run would in all three modes (would-tick ↔ ticked,
      would-tick-no-log ↔ ticked-no-log, would-complete ↔ completed, already ↔ already).
- [ ] **F4** Path mode appends to the named file's single table by header name; a file with two Change
      Log tables is refused with `ambiguous-change-log` and nothing written (Phase 2).
- [ ] **F5** `tick-in-pr.js drop` drops a two-file tick commit; `needs-rebase` answers `stale` for a base
      that changed only the log file (Phase 3).
- [ ] **F6** Every `roadmap-tick.js` call in both SKILL.md files passes the mode, every tick commit site
      stages the log file, and the resume `--check` case accepts `would-tick-no-log`.

### Performance

- [ ] **P1** No new I/O in unset mode (one file read, one write, as today).
- [ ] **P2** Path mode reads and writes at most two files.

### Code Quality

- [ ] **Q1** Each mutation in § 8 turns its named test red; recorded in the QA report.
- [ ] **Q2** `npm run bundle:check` clean; `npm run validate -- skills/develop-next/` and
      `skills/develop-batch/` pass.
- [ ] **Q3** The full suite passes under `CI=true`.

### Migration

- [ ] **M1** `docs/reference/configuration.md` documents `developNext.roadmapChangeLog` (values, default,
      path base, refusals).
- [ ] **M2** CHANGELOG `[Unreleased]` names the key and the reasons `ticked-no-log`,
      `would-tick-no-log` and `ambiguous-change-log`.

## 10. Risk Assessment

### HIGH

1. **A call site that does not pass the mode.** Probability: Medium. Impact: the HALT survives on that
   path (likely the `in-task-pr` tick or the resume `--check`). Mitigation: measure the population with
   the § 7 grep and classify every line; F6. Rollback: revert Phase 4.

### MEDIUM

2. **Two-file write is not atomic.** Probability: Low. Impact: a crash leaves the log row without the
   row tick. Mitigation: fixed write order, and the `:427` branch recovers it; crash-state test.
3. **Path mode appends to the wrong table.** Probability: Medium for files like the consumer's history.
   Mitigation: `ambiguous-change-log` refusal; F4.
4. **Task 336 conflicts.** It edits `develop-batch` Step 3.5. Mitigation: § Notes; whichever lands second
   rebases.

### LOW

5. **zsh word-splitting of the optional flag.** Mitigation: arrays only (obs #202).

## 11. Rollback Plan

**Immediate (< 1 hour)** — Trigger: a consumer with a Change Log in its roadmap sees any change, or the
suite goes red on `develop`. Steps: revert the merge commit; `npm run bundle`; push. Validation: the
task.337 tests pass.

**Partial** — Trigger: path mode misbehaves while `none` is sound. Steps: revert Phases 2–3 and the path
branches of Phase 4; keep `none`.

**Forward fix** — A wrong reason routing in prose, or a missed call site found later: fix forward with a
test.

## Change Log

<!-- change-log-start -->

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-01 | 1.0 | Initial draft from a consumer hand-off: owner chose a task document and the `none` + path scope | create-task |

<!-- change-log-end -->

## Progress Tracking

- [ ] Phase 1
- [ ] Phase 2
- [ ] Phase 3
- [ ] Phase 4

## References

- task.337 — `docs/tasks/task.337.roadmap-tick-engine/task.337.roadmap-tick-engine.md` (the engine)
- task.335 — `docs/tasks/task.335.develop-next-ticks-inside-the-item-pr/` (`tick-in-pr.js`)
- task.336 — `docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/` (planned; same Step 3.5)

## Notes

- **One task, not two.** `none` alone passes the splitting test and would unblock the consumer sooner.
  The owner chose `none` + path in one task; Phase 1 lands `none` first so it is reviewable alone.
- **Open question, not folded in:** should the engine write `**closed + merged**` for a `/develop-bug`
  item, as the consumer's hand-ticks did? A tick with today's marker would differ from the hand-ticked
  rows beside it. Decide separately.
- **For task 336:** the batch `in-task-pr` lane must pass `--log-file` and stage the log file.
- **Residual:** the default mode still takes the first of several Change Log tables in the roadmap.
- QA artefacts land in this directory: `task.341.qa.{n}.roadmap-tick-change-log-mode.md`,
  `task.341.gate.{n}.roadmap-tick-change-log-mode.yml`, bugs as `task.341.bug.{n}.{name}.md`.
