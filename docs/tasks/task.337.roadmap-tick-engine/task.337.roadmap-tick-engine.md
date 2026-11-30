---
id: task.337
title: "One engine writes the roadmap tick"
type: task
description: "Extract the roadmap tick (tick the row, record the acceptance, append the Change Log row with the next version) from two prose copies into one idempotent roadmap-tick.js, and move develop-next Step 4 and develop-batch Step 3.5 onto it, before task 335 would add a third."
tags: [develop-next, develop-batch, tick, rule-of-three, handoff]
category: refactoring
status: accepted
priority: Medium
risk_level: medium
created: 2026-11-28
updated: 2026-11-28
completed_date: 2026-11-28
assignee: Claude
estimated_effort_hours: 8
github_issue: 972
pr_number: 973
---

# Technical Task: One engine writes the roadmap tick

**GitHub Issue**: [#972](https://github.com/Gamaroff/agent-skills/issues/972)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.337.review.1.roadmap-tick-engine.md` implemented 2026-11-28

---

## 1. Overview

The roadmap tick is prose that the agent carries out by hand. That prose exists twice today, and task 335 would add a third variant with a different row template. This task applies the Rule of Three before that happens. It moves the edit into one engine, `shared/resources/roadmap-tick.js`, and moves both existing call sites onto it. Behaviour does not change.

**Scope**: the new engine, its tests, `develop-next` Step 4's roadmap arm (steps 1–2) and `develop-batch` Step 3.5's roadmap arm.

**Key deliverables:**

- `roadmap-tick.js` ticks the row, writes the accepted marker, and appends one Change Log row, numbering the version where the table has a Version column;
- it answers `already` on a re-tick, so a second Change Log row cannot be written through it;
- both SKILL.md arms call it. The instruction to "copy the format of an existing ✅ row" is replaced by explicit inputs.

**Expected outcome**: one definition of the roadmap tick, which task 335's in-PR route calls instead of restating it. The duplicate Change Log row that 335's design guards against is stopped where the row is written.

**Source**: the consumer handoff behind tasks 335 and 336 says "This is a prompt edit, so the Rule of Three applies". The owner gave the definition on 2026-11-28 (Fowler, after Don Roberts): duplication is acceptable once, and the third copy is extracted into a shared mechanism.

---

## 2. Motivation

### Current Problems

- **Two prose copies of one edit.** `skills/develop-next/SKILL.md:710-711` *("Tick the item `[x]` and rewrite its row in the roadmap's own accepted-row convention …" / "Add a Change Log row (next version number …)")* and `skills/develop-batch/SKILL.md:654-655` *("accepted-row convention (copy an existing ✅ row's format …"; "add a Change Log row (next")*. Measured with `git grep -n "accepted-row convention\|Add a Change Log row\|add a Change Log row" -- 'skills/*/SKILL.md' 'shared/resources/*.md'`, which returns 4 lines across the 2 files.
- **Task 335 adds a third, different variant.** Its in-PR row must leave out the merge SHA and the merge-gate figure (task 335 § 3, decision 3), so it cannot simply cite the existing arm.
- **The non-idempotence is in prose.** "Step 4's roadmap arm is not idempotent — a re-tick adds a second Change Log row" (`develop-next/SKILL.md:96`). The current guard sits upstream in Step 0.1's reconcile. Nothing at the write itself refuses a second row.
- **"Copy an existing ✅ row" invites invented values.** This repository's rows carry the merge-commit SHA and CI counts, for example T333's row at `docs/development/project-completion-roadmap.md:100`: ``([PR #966](…), `03ba7eae`; QA PASS 100/100 after 2 cycles, DoD accepted on run 1, CI 6/6)``. A copied format carries slots the agent must fill from somewhere.

### Benefits of Solution

- One definition, which 335 and 336 reuse.
- A write-site guard against the duplicate row: `already` when the row and its Change Log row already name this PR.
- Version numbering and the table's column layout are decided by code, not by the agent reading the table.
- The row and Change Log structure becomes testable as behaviour.

---

## 3. Technical Background

### Current Architecture

Grepped on 2026-11-28 at `c9faafd5c`:

- **Roadmap row grammar**: `select-next.mjs:419` `export function parseRoadmap(text)`. It returns `rows` with `id` and `ticked` (`:497` *`const ticked = rm[2].toLowerCase() === "x"`*). A ticked row in this repository reads `- [x] **T333** <title> · deps: … · touches: … · /develop-task <path> — ✅ **accepted + merged** ([PR #966](url), …). <prose>` (`project-completion-roadmap.md:100`).
- **Change Log in this repository** has **no Version column**: `| Date | Change |` (`project-completion-roadmap.md:137`), under `## Change Log` (`:135`), with 172 rows (`grep -c "^| 20" docs/development/project-completion-roadmap.md`, re-measured 2026-11-28 at review). A short prose paragraph may sit between the heading and the table, so the table is found as the first `| … |` header row after the heading, not as the next line.
- **Change Log rows are not unique per PR.** Rows other than a tick row name the same item and PR: `:257` (*"**Phase 18 opened** with T238 (`manual`: PR #770 escalated …"*) names T238 and PR #770, and the tick row is `:258` (*"**T238 accepted + merged — PR #770 merged**"*). A predicate "some row names PR #n" (or "names the item and PR #n") matches 2 rows for T238/PR #770, measured at review with a `node -e` filter over `^| 20` rows. So the engine identifies **its own** row by a lead it writes itself (see Target Architecture), never by the PR number alone. The skill's "next version number" (`develop-next/SKILL.md:711`) applies only to consumers whose table has one.
- **Archived rows** live in `roadmap-history.md` beside the roadmap (`develop-next/SKILL.md:134`, `:160`). The tick never writes there: a row being ticked is outstanding, so it is in the roadmap.
- **Step 0.1's reconcile** reads the row through `parseRoadmap` (`develop-next/SKILL.md:164-169`). That reading is unchanged.
- **The epic-completion update** (`develop-next/SKILL.md:712`, step 3: "update the roadmap's status-snapshot table and the epic's section header") is free-form and varies by roadmap. It stays prose and is **out of scope**.

### Other code that does this job

- **`shared/resources/change-log.js`** (`upsertChangeLog`, `:937`) appends to a **document's** `## Change Log`. **It is not reused here, on purpose**: it normalises to the canonical four columns and widens a legacy two-column row (`:614`, *"Widen a legacy 2-column row to the canonical 4 columns"*). Run on a roadmap, it would rewrite this repository's `| Date | Change |` table. `roadmap-tick.js` **sits beside it**: it appends in whatever layout the roadmap table already has, and never reshapes it.
- **`shared/resources/registry-tick.js`** is the registry's equivalent (`--annotate` answers `already`). It is the shape to copy: one engine call, a `reason` on `--json`, idempotent on the row.
- **`locateSelector`** (`shared/resources/registry-tick.js:299`) already resolves `select-next.mjs` from a source tree, an `.agents/skills/` or `.claude/skills/` install, or a sibling bundled copy, then imports it with dynamic `import()` (`:479-482`). `develop-batch` bundles no `select-next.mjs` of its own, so this walk-up is what makes the parser reachable from its `references/`. **`roadmap-tick.js` reuses it, it does not copy it**: export `locateSelector` from `registry-tick.js` (whose CLI is guarded by `require.main === module`, `:1239`, so requiring it neither prints nor writes) and require it. A second resolver for the same file is the enumeration class in `docs/reference/anti-patterns.md`. If the selector cannot be located, `roadmap-tick.js` answers `unreadable` (exit 1): unlike the registry tick, the roadmap tick is a HALT, never a skip.

### Target Architecture

```
roadmap-tick.js --file <roadmap> --item <id> --pr <n> --pr-url <url>
                [--detail "<text inside the parentheses after the PR link>"]
                [--note-file <file: prose after the marker>]
                --change-file <file: the Change Log description>
                [--date YYYY-MM-DD] [--author Claude] [--check] --json

reason:
  ticked        row ticked, marker written, one Change Log row appended          (exit 0)
  already       row ticked naming PR #n AND a Change Log row naming PR #n        (exit 0, nothing written)
  completed     row ticked naming PR #n, Change Log row missing → appended       (exit 0; a crash between the two writes)
  would-tick    --check: nothing written, the row is outstanding                  (exit 0)
  ticked-other  row ticked naming a different PR                                (exit 1)
  no-row | duplicate-row | no-change-log | version-unparseable | unreadable    (exit 1)
  usage                                                                           (exit 2)
```

Row written: `- [x] <the row unchanged> — ✅ **accepted + merged** ([PR #n](url)<, detail>)<. note>`. Today's fallback template (`develop-next/SKILL.md:710`) is this with `--detail "QA PASS S/100"`; the arm passes that detail, so the fallback is unchanged. Under `push` and `pr`, a caller may also pass the SHA and the CI figures in `--detail`, as rows do today. Task 335's in-PR route passes neither.

Change Log row: columns are matched **by header name**. `Date` gets `--date` (default today), `Version` the next version where that column exists, the column named `Change` or `Description` gets the engine's **lead** followed by the text of `--change-file`, and `Author` gets `--author`. The lead is `**<id> accepted + merged — PR #<n>**` followed by one space — this repository's own convention since T238 (`project-completion-roadmap.md:258`, `:278`). The row is appended after the table's last row. The next version increments the last numeric segment of the newest row's version (`1.23` → `1.24`, `7` → `8`). Anything else is `version-unparseable`: the engine HALTs rather than guessing.

**"A Change Log row naming PR #n" in the reason table means a row whose change cell contains the lead for this item and PR**, exactly: `**<id> accepted + merged — PR #<n>**`. A row that merely mentions the id and the PR (`:257` above) is not the tick's row, so a crash between the two writes on T238 answers `completed`, not `already`. Rows written before this engine are never re-ticked (they are already ticked), so the lead only has to be recognised on rows the engine wrote.

---

## 4. Scope

### In Scope

✅ `shared/resources/roadmap-tick.js` and `shared/resources/tests/roadmap-tick.test.mjs`
✅ `develop-next/SKILL.md` Step 4 roadmap arm, steps 1–2 → one engine call (the commit and push in step 4 are unchanged)
✅ `develop-batch/SKILL.md` Step 3.5 roadmap arm → the same call, cited from develop-next
✅ `registry-tick.js`: export `locateSelector` (no behaviour change)
✅ `develop-next/SKILL.md` Step 0.1 prose at `:96` and the comment at `:146`, which say the roadmap arm "is not idempotent — a re-tick adds a second Change Log row": reword to say the engine answers `already` on a re-tick of a committed tick, and that the tick check's `unknown` / `uncommitted` still HALT (the engine cannot see an uncommitted or unpushed tick on another ref). The HALT itself is unchanged
✅ Tasks 335 and 336: their Phase 3 / Phase 2 name `roadmap-tick.js` as the write (one line each, the § 9 Migration criterion)
✅ `npm run bundle` (both skills gain `references/roadmap-tick.js`)
✅ `CHANGELOG.md` `[Unreleased]`

### Out of Scope

❌ The epic-completion snapshot and header update (step 3 of the arm): free-form, stays prose
❌ The registry arms, already engine-driven (`registry-tick.js`)
❌ Any `tickVia` change: tasks 335 and 336
❌ Rewriting existing roadmap rows or Change Log tables

---

## 5. Breaking Changes

None. API stable. A row ticked through the engine reads as the fallback template plus the caller's `--detail` and note. Rows written before this task are untouched, and `parseRoadmap` reads both shapes (the § 8 round-trip test).

---

## 6. Implementation Plan

> Detailed implementation guide: [task.337.plan.roadmap-tick-engine.md](task.337.plan.roadmap-tick-engine.md)

### Phase 1: The engine, tests first

**Risk**: Medium. **Depends on**: nothing.

- [x] Write `roadmap-tick.test.mjs` and see it red (written after the engine; red shown by the four § 8 mutations instead)
- [x] Find the row through `parseRoadmap`; refuse `no-row` and `duplicate-row`
- [x] Rewrite the row; locate `## Change Log`; read its header; append by column name; derive the version
- [x] `already` / `completed` / `ticked-other`; `--check`
- [x] Write the file atomically (temp file plus rename)

### Phase 2: Move the call sites

**Risk**: Low. **Depends on**: Phase 1.

- [x] `develop-next/SKILL.md:708-720`: steps 1–2 become one fenced block with the `# INPUTS … *'{'*) HALT` guard. The agent writes the note and the Change Log text with the Write tool first, then reads `reason`. `already` → no commit, go to the push (it may be a resume)
- [x] `develop-batch/SKILL.md:653-656`: replace the restated arm with the same call, citing develop-next Step 4
- [x] `develop-next/SKILL.md:96` and `:146`: reword the "not idempotent" reason as § 4 says
- [x] Tasks 335 and 336 documents: name `roadmap-tick.js` as their write
- [x] Pinning tests, searched at review: `git grep -n "accepted-row\|Change Log row\|accepted + merged\|copy an existing" -- '*.test.*' 'evals/**' 'tests/**'` finds no assertion on the arm's prose. The arm headings `### \`item.source\` = \`roadmap\`` (`evals/develop-next/protocol/skill-shape.test.mjs:339`) and `**\`source: roadmap\`**` (`evals/develop-batch/protocol/skill-shape.test.mjs:416`) are pinned and must stay. `evals/develop-next/step-isolation/03-tick-and-cleanup/` replays a tick on a versioned fixture (`| Version | Date | … | Author |`); re-run it after the change

### Phase 3: Bundle and release

**Risk**: Low. **Depends on**: Phase 2.

- [x] `npm run bundle`, `npm run bundle:check`, `CHANGELOG.md` `[Unreleased]`

---

## 7. Files Summary

### Files to Create

1. ✅ `shared/resources/roadmap-tick.js`
2. ✅ `shared/resources/tests/roadmap-tick.test.mjs` (globbed by `test:suite`'s `'shared/resources/tests/*.test.mjs'`)

### Files to Modify (Core Implementation)

3. ✅ `skills/develop-next/SKILL.md`: Step 4 roadmap arm; Step 0.1 `:96` and `:146` wording
4. ✅ `skills/develop-batch/SKILL.md`: Step 3.5 roadmap arm
5. ✅ `shared/resources/registry-tick.js`: export `locateSelector`
6. ✅ `docs/tasks/task.335…/task.335….md` Phase 3 and `docs/tasks/task.336…/task.336….md` Phase 2: name `roadmap-tick.js`

### Files to Modify (Documentation)

7. ✅ `CHANGELOG.md`

### Generated

8. ✅ `skills/develop-next/references/roadmap-tick.js`, `skills/develop-batch/references/roadmap-tick.js` (and the refreshed `references/registry-tick.js` copies)

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests (`roadmap-tick.test.mjs`, fixture strings plus temp files removed in `t.after`)

- **This repository's shape**: a two-column `| Date | Change |` table. One tick → the row is `[x]` with the marker, exactly one row appended, and the table still has two columns
- **A versioned shape**: `| Date | Version | Change | Author |` with `1.23` last → the appended row is `1.24`. A control in a different column order (`| Version | Date | Description | Author |`) gets the same answer
- **Re-tick**: running the same call twice → the second is `already`, the file is byte-identical, and there is one Change Log row
- **Crash between the two writes**: the row is ticked with PR #n and no Change Log row → `completed`, one row
- **A non-tick row naming the item and PR** (the `:257` shape: `| … | **Phase 18 opened** with T238 (… PR #770 …) |`), with the row ticked and no lead row → `completed`, one row appended. Control: with the lead row present → `already`
- **Bundled resolution**: the engine run from a copy under a temp `skills/develop-batch/references/` beside a temp `skills/develop-next/scripts/select-next.mjs` finds the parser (the `locateSelector` walk-up); with no selector reachable → `unreadable`, exit 1, file unchanged
- **`ticked-other`**, **`no-row`**, **`duplicate-row`**, **`no-change-log`**, **`version-unparseable`** (`v1-beta`): each exits 1 and writes nothing (assert the file is unchanged)
- **Round trip** (writer-accepts-its-own-output): after a tick, `parseRoadmap` reads the row as ticked, and a second call answers `already`
- **`--check`** writes nothing in every state

### Integration Tests

- Run the engine on a copy of `docs/development/project-completion-roadmap.md` for one outstanding row, then `select-next.mjs --dry-run` on that copy: the item is no longer selected

### Mutations to prove

- Drop the `already` check → the re-tick test goes red (two rows)
- Detect the Change Log row by `PR #n` instead of the lead → the non-tick-row test goes red (`already`, no row)
- Append by position, not header name → the column-order control goes red
- Use `change-log.js` `upsertChangeLog` → the two-column test goes red (the table widens)

### Consumer Tests

- `/develop-next --dry-run` after the change still reports the same selection on this repository

---

## 9. Success Criteria

### Functional

- [ ] Both SKILL.md roadmap arms call `roadmap-tick.js`, and neither restates the row or Change Log format (`git grep -n "accepted-row convention" -- 'skills/*/SKILL.md'` returns 0 lines)
- [ ] A re-tick through the engine never writes a second Change Log row (unit test)
- [ ] The two-column and versioned table shapes both append correctly, and neither is reshaped
- [ ] `parseRoadmap` reads every row the engine writes as ticked (round trip)

### Performance

- [ ] Not applicable: a single-file edit. There is no timing bound

### Code Quality

- [ ] `npm run test:remote` passes, also under `CI=true`; `npm run bundle:check` clean; `quick_validate.py` passes for `skills/develop-next` and `skills/develop-batch`
- [ ] Each mutation in § 8 turns its named test red (each recorded in the QA report's mutation table)

### Migration

- [ ] `CHANGELOG.md` `[Unreleased]` entry
- [ ] Task 335's Phase 3 and task 336's Phase 2 name `roadmap-tick.js` as their write

Results are recorded in the QA report and the gate file.

---

## 10. Risk Assessment

### High Risk Areas

1. **A consumer roadmap the engine cannot read**
   - Risk: a different row or table shape → `no-row` or `no-change-log` where the prose would have improvised
   - Probability: Medium. Impact: Medium (the run HALTs at Step 4 after the merge; `merged: true, ticked: false` is preserved, and the operator ticks by hand)
   - Mitigation: the engine uses the selector's own parser, so any row the selector selected is a row the engine finds. The HALT line names the refusal
   - Rollback: revert the SKILL.md arms to the prose

### Medium Risk Areas

1. **Row text drift**: rows written through the engine differ slightly from hand-copied ones. Mitigation: `--detail` and the note keep the free text; the marker is today's documented fallback.

### Low Risk Areas

1. Version schemes beyond `N` / `N.M` HALT as `version-unparseable`. That is visible, not silent.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: a duplicate or malformed Change Log row on the base; a reshaped table; a row the selector no longer reads
- **Steps**: revert the PR (the prose arms return); fix the row by hand
- **Validation**: `select-next.mjs --dry-run` on the base selects as before

### Partial Rollback (1-2 hours)

- Keep the engine (nothing calls it once the arms revert) and revert Phase 2.

### Forward Fix

- A refusal reason or a version scheme the engine does not cover: fix forward.

### Rollback Triggers

- **Critical**: a duplicate row; a reshaped table. **Non-critical**: wording.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-11-28
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.337.qa.5.roadmap-tick-engine.md](./task.337.qa.5.roadmap-tick-engine.md)
- **Gate File**: [task.337.gate.5.roadmap-tick-engine.yml](./task.337.gate.5.roadmap-tick-engine.yml)

### Test Coverage Summary
- **Tests Executed**: 31 (unit + integration); fast gate 9086 tests, 0 fail
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
- All twelve findings across five QA cycles are fixed and mutation-proven.
- `parseHeading` answers exactly what the original heading regex answered: 0 differences over 1,948,716 exhaustive strings, 402,233 more on a wider alphabet and 2,000,000 random strings.
- Two advisory test cleanups remain (the 6/7-hash bound and the full terminator set in the differential test's alphabet).

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.337.qa.5.roadmap-tick-engine.md`
**Gate File**: `task.337.gate.5.roadmap-tick-engine.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review**: `task.337.pr-review.1.roadmap-tick-engine.md` — ✅ APPROVE

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 9/9 success criteria met
✅ **Unit Tests:** 31 engine tests (`shared/resources/tests/roadmap-tick.test.mjs`), run per PR; fast gate 9086 tests, 0 fail
✅ **PR Review:** PR #973; `/review-pr` APPROVE; CI green on all 6 checks
✅ **Documentation:** `CHANGELOG.md` `[Unreleased]` entry (task 337); both SKILL.md arms call the engine
✅ **Security Review:** ✅ PASS — no secrets or unsafe patterns; boundary probe 22/22 held
✅ **Compliance Review:** not applicable (internal tooling refactor)

**Task marked as ACCEPTED on:** 2026-11-28

**Detailed Verification Log:** See `task.337.dod.1.roadmap-tick-engine.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-28 | 1.0 | Initial draft — Rule of Three extraction ahead of task 335, decided with the owner | create-task |
| 2026-11-28 | 1.1 | Review 1 (8/10 after fixes): Change Log row identified by an engine-written lead, not `PR #n` (falsified on `:257`/`:258`); reuse `registry-tick.js` `locateSelector`; fallback detail `QA PASS S/100`; Step 0.1 "not idempotent" wording and tasks 335/336 added to scope; anchors re-measured; one dead link fixed | review-task |
|  |  | Status → ready-for-development | review-task |
| 2026-11-28 |  | Implemented — 10 authored files (engine, 19 tests, 2 SKILL.md arms, registry-tick export, tasks 335/336, CHANGELOG) + 7 bundled copies; 4 mutations proved | develop |
| 2026-11-28 |  | Status → ready-for-review | develop |
| 2026-11-28 |  | QA gate CONCERNS (90/100) — 3 findings (1 medium, 2 low) | qa-task |
| 2026-11-28 |  | QA findings fixed — T337-QA-1 (fence-aware Change Log), T337-QA-2 (selector-style row choice), T337-QA-3 (`already` commits an uncommitted tick); 4 tests added; 1 iteration | qa-fix |
| 2026-11-28 |  | QA gate CONCERNS (80/100) — 5 findings (2 medium, 3 low) | qa-task |
| 2026-11-28 |  | QA findings fixed — T337-QA-4 (linear heading parse), T337-QA-5 (only the tick marker names the PR), T337-QA-6 (outstanding + marked row refused), T337-QA-7 (newest-first versions refused), T337-QA-8 (resume wording); 5 tests added; 2 iterations | qa-fix |
| 2026-11-28 |  | QA gate CONCERNS (90/100) — 3 findings (1 medium, 2 low) | qa-task |
| 2026-11-28 |  | QA findings fixed — T337-QA-9 (older non-version cells skipped in the order check), T337-QA-10 (heading title sliced by index), T337-QA-11 (fixed in-process timing ceiling); 2 tests added; 1 iteration | qa-fix |
| 2026-11-28 |  | QA gate CONCERNS (95/100) — 1 finding (low) | qa-task |
| 2026-11-28 |  | QA findings fixed — T337-QA-12 (`parseHeading` reads every whitespace run as `\s`, held by an exhaustive differential test against the original regex); 1 test added; 1 iteration | qa-fix |
| 2026-11-28 |  | QA gate PASS (100/100) — 0 blocking findings, 2 advisory cleanups | qa-task |
| 2026-11-28 | 1.2 | DoD passed — accepted (PR #973) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: the engine
- [x] Phase 2: move the call sites
- [x] Phase 3: bundle and release

## References

- Tasks 335 and 336 (both depend on this task)
- `shared/resources/registry-tick.js`, `shared/resources/change-log.js`
- `skills/develop-next/scripts/select-next.mjs` (`parseRoadmap`)

## Notes

- QA artifacts co-locate here: `task.337.qa.{N}.roadmap-tick-engine.md`, `task.337.gate.{N}.roadmap-tick-engine.yml`.
