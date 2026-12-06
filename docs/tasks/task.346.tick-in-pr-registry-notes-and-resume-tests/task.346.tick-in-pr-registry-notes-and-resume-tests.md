---
id: task.346
title: "tick-in-pr reads every registry PR note"
type: task
description: "tick-in-pr.js probe reads every `PR #N merged|accepted` note in a task-registry row, not only the first, so a row that carries a second PR's note is recognised as ticked (T335-CR-204); and the in-PR tick block tests pin the retry budget across a resume and the tickCommit rewrite after the owner's push (T335-CR-305)."
tags: [develop-next, develop-batch, tick, registry, tick-in-pr, qa-follow-up]
category: infrastructure
status: accepted
priority: Low
risk_level: low
created: 2026-12-01
updated: 2026-12-06
completed_date: 2026-12-06
pr_number: 1032
assignee: Claude
estimated_effort_hours: 4
github_issue: 994
---

# Technical Task: tick-in-pr reads every registry PR note

**GitHub Issue**: [#994](https://github.com/Gamaroff/agent-skills/issues/994)

**Status:** Accepted

---

## 1. Overview

`tick-in-pr.js probe` decides whether an item's in-PR tick is already on the item branch. For a
**task-registry** item it reads only the **first** `PR #N merged|accepted` note in the row. A row
that already carries one PR's note and then gets a second (`PR #10 merged · PR #20 accepted`) reads
as **not ticked** for PR 20. This task makes the registry arm read every note, through the
selector's parser, as the roadmap arm already does (T335-CR-204).

It also adds the two in-PR block test assertions task.335's QA left as cleanup (T335-CR-305). The
first is a follow-on refusal run after the CR-201 resume, which proves the one automatic re-tick
stays spent across a resume. The second is a `tickCommit` assertion after the owner-push re-tick in
the CR-301 test.

**Deliverables:** `mergedPrNotes` in `select-next.mjs`; the registry arm of `hasTick` in
`shared/resources/tick-in-pr.js` reading every note; new tests in `tick-in-pr.test.mjs`,
`select-next.test.mjs` and `tick-in-pr-blocks.test.mjs`, each mutation-proven; the bundled copies
refreshed; a CHANGELOG entry.

**Outcome:** `probe --source task-registry --pr 20` answers `on-branch` on a row noting
`PR #10 … · PR #20 …`. The resume and owner-push paths of the in-PR tick block are each held by an
assertion that a named mutation turns red.

Source: `recommendations.future` in
`../task.335.develop-next-ticks-inside-the-item-pr/task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml`
(CR-305 at `:54`, CR-204 at `:60`). CR-204 was first raised in QA cycle 2
(`task.335.qa.2…md:34`), and both are carried forward in gate 7.

## 2. Motivation

**Current problems:**

- **CR-204 reproduces on `develop` `b90998e01`.** This was run against the real `hasTick` source and
  the real selector (command and output in § 3). A row noting `PR #10 merged · PR #20 merged`
  answers `hasTick=false` for PR 20, and the same for `PR #20 accepted`. The one-note control and
  the first-note case answer `true`.
- **The effect is a skipped in-PR tick, not a double one.** `probe` answers `none`. The tick block's
  registry arm then runs `registry-tick.js --annotate`, whose own check
  (`shared/resources/registry-tick.js:1109`, `notesHas = new RegExp(\`PR #${opts.pr}\\b\`)`) sees PR
  20 and answers `already`. The block then logs "no tick commit; Step 4's registry arm records it
  after the merge" (`skills/develop-next/SKILL.md:505`). So the item loses its in-PR tick and falls
  back to the post-merge route, and two readers of one row disagree about it.
- **The roadmap arm already reads every PR.** It uses `tickedPrs(...).includes(pr)`
  (`shared/resources/tick-in-pr.js:217`). Only the registry arm is first-only.
- **CR-305: two recovery paths have no assertion on what they leave behind.** The CR-201 resume test
  (`shared/resources/tests/tick-in-pr-blocks.test.mjs:648`) stops after the fast-forward. Nothing
  shows that the next refusal still treats the one automatic re-tick as spent. The CR-301 test
  (`:551`) checks the re-tick's parent and row count, but never that `tickCommit` moved off the old
  tick.

**Benefits:**

- One reading of a registry row's PR notes across the writer (`registry-tick.js`), the selector and
  the probe.
- The "spend the retry before acting on it" rule (`skills/develop-next/SKILL.md:771`) and the
  `tickCommit` write after a re-tick are each held by a test that a named mutation turns red.

## 3. Technical Background

### Current Architecture

All citations are against `develop` `b90998e01`.

> **Anchors re-read at `86d44608c` (review 1, 204 commits later).** The symbols below are right;
> several line numbers moved. Find each by the symbol or test name, not the number in this document.
> `hasTick` is `shared/resources/tick-in-pr.js:211` (unchanged) and `module.exports` is `:590` (was
> `:588`). `mergedPrNote` is `select-next.mjs:1645` and its frontier use `:1752` (both unchanged).
> The registry-arm probe test is `tick-in-pr.test.mjs:442` (was `:375`). In
> `tick-in-pr-blocks.test.mjs` the CR-301 test is `:931` (was `:551`) and the CR-201 test is `:1029`
> (was `:648`); the existing "already spent" message assertion the CR-201 follow-on sits beside is at
> `:816`, so the "test at `:464` stays green" in § 8 means that test. In `skills/develop-next/SKILL.md`
> the registry-arm "no tick commit" line is `:541` (was `:505`) and the retry-spend rule is `:807–808`
> (was `:770–772`). `push-policy.sh` has the `tick-in-pr` site at `:68` and the `reader` answer at
> `:193` (were `:67`, `:192`).

- **`hasTick`:** `shared/resources/tick-in-pr.js:211` *(`function hasTick(text, { source, item, pr }, selector)`)*.
  - Roadmap arm (`:212–218`): `tickedPrs(lines[r.line - 1] || "").includes(pr)`, which reads every
    PR on the row.
  - Registry arm (`:219–226`): `selector.mergedPrNote(r.raw)`, then `new RegExp(\`^PR #${pr} \`).test(note)`.
    It reads the first note only.
  - `hasTick` is not exported. The exports are
    `module.exports = { decideRoute, classifyMergeState, run, parseArgs }` (`:588`).
- **The one-parser rule.** The file header says rows are read "by the selector's own parsers
  (`parseRoadmap`, `parseRegistry`, `mergedPrNote` from `select-next.mjs`) … never a second pattern"
  (`shared/resources/tick-in-pr.js:57–60`). A regex over the row inside `tick-in-pr.js` would break
  that rule.
- **`mergedPrNote`:** `skills/develop-next/scripts/select-next.mjs:1645`
  *(`const m = /\bPR #(\d+) (merged|accepted)\b/.exec(...)`)*. It returns the first match or `null`.
  It has two callers: the frontier (`:1752`, which needs only "is there any merged note", so
  first-only is right there) and `hasTick`. Its unit test is at
  `evals/develop-next/unit/select-next.test.mjs:1945`.
- **The writer appends.** `registry-tick.js --annotate` writes `${existing} · PR #N <wording>` when
  the notes cell lacks `PR #N` (`shared/resources/registry-tick.js:1108–1118`). That is how a
  second note arrives: the same task row is annotated for a second PR.
- **Population today.** `grep -E '^\| [0-9]+ ' docs/tasks/task-registry.md | grep -cE 'PR #[0-9]+ (merged|accepted).*PR #[0-9]+ (merged|accepted)'`
  returns **0**, against **142** rows with one such note. The defect is latent. It fires when a task
  is landed by a second PR.
- **Bundled copies.** `skills/develop-next/references/tick-in-pr.js` and
  `skills/develop-batch/references/tick-in-pr.js` (`git ls-files | grep "tick-in-pr.js$"`). Both
  load the consumer's `select-next.mjs` at run time through `locateSelector`
  (`shared/resources/tick-in-pr.js:248`).
- **CR-305 tests:**
  - The CR-201 resume test is `shared/resources/tests/tick-in-pr-blocks.test.mjs:648`
    *("a resume after the refusal block HALTed past `drop` fast-forwards to origin's tick…")*. It
    ends at the `leadRows(...).length === 1` assertion.
  - The CR-301 test is `:551` *("a HALT after a successful rebase (the force-push refused)
    resumes as probe `unknown`…")*. It ends at `leadRows` too, and has no `tickCommit` check after
    `again`.
- **Retry budget:** the refusal block spends `tickRetried` before `drop`
  (`skills/develop-next/SKILL.md:771–772`, *"Spend the retry BEFORE acting on it"*). It HALTs on a
  spent retry with `HALT: refused again, and the one automatic re-tick is already spent`
  (`:770`).

**CR-204 reproduction (obs #86: the gate marks the remedy `unverified`, so it was run before this
plan was built on it).** A scratch script extracts the real `function hasTick` from
`shared/resources/tick-in-pr.js`, binds the real `tickedPrs`, and calls it with the real
`select-next.mjs` on a one-row registry. Command:
`command node <scratch>/repro-cr204.mjs "$PWD"`, run from the repository root. Output:

```
one note, PR 10: hasTick=true
two notes, ask first (PR 10): hasTick=true
two notes, ask second (PR 20): hasTick=false
two notes, ask second (PR 20 accepted): hasTick=false
```

The first line is the control: the row is found and parsed, so the `false` lines are the first-note
read, not a parse miss.

**The CR-305 `defer` variant cannot fire (obs #168, raised with the owner).** Gate 4 asked for a
push-policy `defer` variant. The in-PR block's site is `tick-in-pr`, rule `reader`
(`shared/resources/push-policy.sh:67`). `push-policy.sh` answers `push` for every `reader` site
before reading any configuration (`:192`, `[ "$RULE" = reader ] && answer push`). A missing script
prints nothing, which the block also reads as push. Running
`bash shared/resources/push-policy.sh --site tick-in-pr` prints `push`. The answer is already pinned
by `shared/resources/tests/push-policy.test.mjs:561–563`. A `defer` variant would test a branch no
configuration reaches, so it is **out of scope** (§ 4). If the owner wants the `= defer ] ||` arms
exercised anyway, that is a one-line stub change in a new test, and can be added at review.

### Target Architecture

- **`mergedPrNotes(rawRow)`** is a new export beside `mergedPrNote` in `select-next.mjs`. It returns
  every `PR #N merged|accepted` phrase in row order, using the same pattern through
  `String(rawRow ?? "").matchAll(/…/g)` on a literal written inside the function. Never a shared
  module-level `/g` regex with `.exec`: it keeps `lastIndex` between calls (measured: a second
  `exec` on the same string returns `undefined`), which makes a pure function stateful.
  `mergedPrNote` becomes `mergedPrNotes(rawRow)[0] ?? null`, which keeps one pattern and leaves
  `mergedPrNote`'s behaviour unchanged.
- **`hasTick`'s registry arm** checks every note:
  `notes(r.raw).some((note) => new RegExp(\`^PR #${pr} \`).test(note))`. Here `notes` is
  `selector.mergedPrNotes` when the loaded selector exports it. Otherwise it is
  `(raw) => [selector.mergedPrNote(raw)].filter(Boolean)`, which is today's behaviour, for a
  consumer whose installed `select-next.mjs` predates this task. Not one pattern is added to
  `tick-in-pr.js`.
- **`hasTick` is exported**, so its registry arm and its older-selector fallback get a direct unit
  test with a stub selector. The probe end-to-end test covers the real selector.
- **The CR-201 test gains a follow-on refusal run**, and **the CR-301 test gains a `tickCommit`
  assertion** (§ 8).

## 4. Scope

### In Scope

- ✅ `mergedPrNotes` in `skills/develop-next/scripts/select-next.mjs`, and `mergedPrNote` built on it.
- ✅ The registry arm of `hasTick` in `shared/resources/tick-in-pr.js`, its export and its fallback.
- ✅ Tests: a probe end-to-end case in `tick-in-pr.test.mjs`, a `hasTick` unit case with stub
  selectors, a `mergedPrNotes` case in `select-next.test.mjs`, and the two CR-305 assertions in
  `tick-in-pr-blocks.test.mjs`.
- ✅ `npm run bundle` (the two bundled `tick-in-pr.js` copies) and a CHANGELOG entry.

### Out of Scope

- ❌ The push-policy `defer` variant of CR-305. It is unreachable for the `tick-in-pr` site (§ 3).
- ❌ The frontier's use of `mergedPrNote` (`select-next.mjs:1752`). It needs "any note", and first is
  enough there.
- ❌ `registry-tick.js`'s `notesHas` check. It is the writer's idempotence check, and it already
  reads the whole cell.
- ❌ CR-701, CR-401 and CR-302. Those belong to the develop-next HALT-polish task.
- ❌ Any change to the SKILL.md blocks. CR-305 adds assertions only.

## 5. Breaking Changes

None. `mergedPrNote` keeps its signature and return values, and `mergedPrNotes` is additive.
`probe` answers `on-branch` where it wrongly answered `none`, and only for a row that carries a
second PR note, which no current registry row has (§ 3).

## 6. Implementation Plan

> Detailed implementation guide: [task.346.plan.tick-in-pr-registry-notes-and-resume-tests.md](task.346.plan.tick-in-pr-registry-notes-and-resume-tests.md)

### Phase 1: read every registry PR note (Risk: Low)

Files: `skills/develop-next/scripts/select-next.mjs`, `shared/resources/tick-in-pr.js`,
`shared/resources/tests/tick-in-pr.test.mjs`, `evals/develop-next/unit/select-next.test.mjs`.

- [x] Add the probe end-to-end test first: annotate the row for PR 10, then PR 20, through the real
      `registry-tick.js`. Confirm it is red on the unchanged engine (`--pr 20` answers `none`).
- [x] Add `mergedPrNotes` and rebuild `mergedPrNote` on it. Add its unit test.
- [x] Change `hasTick`'s registry arm to read every note, with the older-selector fallback. Export
      `hasTick`, and add the stub-selector unit test.

### Phase 2: CR-305 assertions (Risk: Low; independent of Phase 1)

File: `shared/resources/tests/tick-in-pr-blocks.test.mjs`.

- [x] CR-201 test: after the resume, run the refusal block once more. Assert exit 1, the
      `refused again, and the one automatic re-tick is already spent` message, `tickCommit` still the
      tick, local `HEAD` still the tick, and origin's branch unchanged.
- [x] CR-301 test: after `again`, assert `tickCommit` equals the new `HEAD` and differs from
      `oldTick`.

### Phase 3: bundle and docs (Risk: Low; after Phase 1)

- [x] `npm run bundle`, which refreshes `skills/develop-next/references/tick-in-pr.js` and
      `skills/develop-batch/references/tick-in-pr.js`.
- [x] `CHANGELOG.md` `[Unreleased]`: an entry citing `(task 346)`.

## 7. Files Summary

**Core implementation:**

1. ✅ `skills/develop-next/scripts/select-next.mjs` — `mergedPrNotes`, and `mergedPrNote` built on it (`:1645`).
2. ✅ `shared/resources/tick-in-pr.js` — the `hasTick` registry arm (`:219–226`) and the exports (`:588`).

**Tests:**

3. ✅ `shared/resources/tests/tick-in-pr.test.mjs` — the two-note probe case and the `hasTick` stub-selector case.
4. ✅ `evals/develop-next/unit/select-next.test.mjs` — `mergedPrNotes`.
5. ✅ `shared/resources/tests/tick-in-pr-blocks.test.mjs` — the CR-201 and CR-301 tests.

**Generated (bundled copies):**

6. ✅ `skills/develop-next/references/tick-in-pr.js`
7. ✅ `skills/develop-batch/references/tick-in-pr.js`

**Documentation:**

8. ✅ `CHANGELOG.md` — `[Unreleased]`.

## 8. Testing Strategy

**Unit and end to end:** `command node --test shared/resources/tests/tick-in-pr.test.mjs shared/resources/tests/tick-in-pr-blocks.test.mjs evals/develop-next/unit/select-next.test.mjs`.

- **Probe, two notes (new, `tick-in-pr.test.mjs`).** This uses the fixture and `probeArgs` of the
  existing registry-arm test (`:375`). `registry-tick.js --annotate` runs for PR 10 and then PR 20
  on `task.1`, and the result is committed and pushed. `probe --pr 20` → `on-branch`.
  `probe --pr 10` → `on-branch`. `probe --pr 77` → `none` (the control).
- **`hasTick`, stub selectors (new).** One selector exports `mergedPrNotes` and one exports only
  `mergedPrNote`. With the full selector, PR 20 reads `true` on the two-note row. With the old
  selector it reads `false`, which is today's behaviour, and the function does not throw.
- **`mergedPrNotes` (new, `select-next.test.mjs`).** It returns both phrases in order, returns `[]`
  for `PR #12 opened`, and ignores `acceptedly`. The existing `mergedPrNote` test (`:1945`) stays
  green unchanged.
- **CR-201 follow-on refusal** and **CR-301 `tickCommit`**, as in Phase 2.

**Mutations** (apply with the edit tool, run, revert, and confirm a clean `git diff`). The red
column is the expected outcome, to be confirmed in the QA mutation table:

| Mutation | Red |
| --- | --- |
| registry arm back to `selector.mergedPrNote(r.raw)` (first note only) | the probe two-note case (`--pr 20`) and the stub case with the full selector |
| registry arm matches any note regardless of PR (drop the `^PR #${pr} ` test) | the `--pr 77` control |
| `mergedPrNotes` without the `g` flag (one match) | the `mergedPrNotes` unit test and the probe two-note case |
| fallback deleted (call `selector.mergedPrNotes` unguarded) | the old-selector stub case only |
| refusal block: move the `tickRetried = true` write to after the rebase | the CR-201 follow-on refusal (the message assertion) only; the test at `:464` stays green |
| tick block: write `tickCommit` only when unset (`.tickCommit //= $s`) | the CR-301 `tickCommit` assertion only |

**Regression:** the full suite under `CI=true`, through `npm run test:remote`.

## 9. Success Criteria

### Functional

- [x] F1: `tick-in-pr.js probe --source task-registry --pr 20` answers `on-branch` on a row annotated for PR 10 and then PR 20. `--pr 10` answers `on-branch`, and `--pr 77` answers `none` (Phase 1).
- [x] F2: `mergedPrNote` returns what it returned before for every case in its existing test, and `mergedPrNotes` returns every note in row order (Phase 1).
- [x] F3: with a selector that lacks `mergedPrNotes`, `hasTick` reads the first note as before and does not throw (Phase 1).
- [x] F4: after the CR-201 resume, a second refusal run HALTs with `refused again, and the one automatic re-tick is already spent`, keeping `tickCommit`, local `HEAD` and origin's branch unchanged (Phase 2).
- [x] F5: after the CR-301 owner push and re-tick, `tickCommit` equals the new `HEAD` and differs from the old tick (Phase 2).

### Performance

- [x] P1: no performance bound is claimed. The change replaces one regex match with a global match over one row.

### Code Quality

- [x] Q1: each mutation in § 8 turns red the tests it names. Record each in the QA report's mutation table.
- [x] Q2: `npm run bundle:check` is clean, and `npm run validate -- skills/develop-next` and `npm run validate -- skills/develop-batch` each exit 0. Record both in the QA report.
- [x] Q3: the PR's CI run is green. Record the pre-push `CI=true npm run test:remote` result in the QA report.
- [x] Q4: `tick-in-pr.js` gains no regex over a registry row. `PR #` occurs there only in the existing `^PR #${pr} ` note test.

### Migration

- [x] M1: `CHANGELOG.md` `[Unreleased]` has an entry citing `(task 346)`.
- [x] M2: no consumer action is needed. An older installed `select-next.mjs` keeps today's behaviour (F3).

## 10. Risk Assessment

### HIGH

None.

### MEDIUM

None.

### LOW

1. **Version skew between the bundled engine and the installed selector.**
   - Probability: low. Both ship in one release.
   - Impact: without the fallback, `probe` would throw on an older selector.
   - Mitigation: the fallback, and F3's stub test with its mutation.
2. **An `on-branch` that should be `none`.**
   - Only a note for exactly `PR #<pr>` counts, and the `--pr 77` control and its mutation hold
     that.
   - `^PR #20 ` cannot match `PR #200`, because the trailing space is part of the test.
3. **The CR-305 assertions are timing-free.** They are git-state and file-state assertions in the
   existing fixture, so they add no load sensitivity.

## 11. Rollback Plan

**Immediate rollback (< 1 hour):** revert the task's merge commit on `develop`. Trigger: `probe`
misreads a registry row in a live run (`on-branch` with no tick, or a throw). Validation:
`tick-in-pr.test.mjs` and `select-next.test.mjs` pass on the reverted tree.

**Partial rollback:** Phase 2 is test-only and independent. If a Phase 1 problem shows up, revert
Phase 1's three source files and the bundle alone.

**Forward fix:** a test-wording or comment problem is fixed forward.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-06
**Quality Score**: 98/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.346.qa.1.tick-in-pr-registry-notes-and-resume-tests.md](./task.346.qa.1.tick-in-pr-registry-notes-and-resume-tests.md)
- **Gate File**: [task.346.gate.1.tick-in-pr-registry-notes-and-resume-tests.yml](./task.346.gate.1.tick-in-pr-registry-notes-and-resume-tests.yml)

### Test Coverage Summary
- **Tests Executed**: 263
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No issues identified. One criterion (Q3, the PR's CI run is green) is unverified at this head because CI is still pending; /finalise gates it.
## Definition of Done - PASSED ✅

**Status:** ACCEPTED

**QA Report:** `task.346.qa.1.tick-in-pr-registry-notes-and-resume-tests.md`
**Gate File:** `task.346.gate.1.tick-in-pr-registry-notes-and-resume-tests.yml` — ✅ PASS, 98/100
**PR Review:** `task.346.pr-review.1.tick-in-pr-registry-notes-and-resume-tests.md` — APPROVE

✅ **Success criteria:** all 12 met (F1–F5, P1, Q1–Q4, M1–M2); Q3 graded from CI reading 1
✅ **Tests:** two-note probe test, `hasTick` stub test, `mergedPrNotes` unit test, plus assertions in the CR-201 and CR-301 block tests; every mutation M1–M6 turned its named test red
✅ **CI:** SUCCESS on `39ab38320` across 6 checks
✅ **Documentation:** CHANGELOG entry cites task 346; bundled copies refreshed
⚠️ **Security / Compliance:** not applicable (no input boundary, no personal data)

**Detailed Verification Log:** see `task.346.dod.1.tick-in-pr-registry-notes-and-resume-tests.md`.

**Task marked as ACCEPTED on:** 2026-12-06

## Change Log

<!-- change-log-start -->

| Date       | Version | Description   | Author      |
| ---------- | ------- | ------------- | ----------- |
| 2026-12-01 | 1.0     | Initial draft | create-task |
| 2026-12-01 | 1.1 | Effort lowered from 8h (rubric) to 4h: one selector export and two test assertions (approved by the owner) | owner amendment |
| 2026-12-06 | 1.2 | Review passed (9/10) — CR-204 reproduced at `86d44608c`; two Optional fixes applied: line anchors re-read at HEAD, `mergedPrNotes` specified as `matchAll` on an inline literal | review-task |
| 2026-12-06 |  | Status → ready-for-development | review-task |
| 2026-12-06 |  | Implemented — 8 files (2 source, 3 test, 2 bundled copies, CHANGELOG), 4 new tests, 2 added assertions | develop |
| 2026-12-06 |  | QA gate PASS (98/100) — 0 findings | qa-task |
| 2026-12-06 | 1.3 | DoD verified — accepted (PR #1032); the Implemented row above counts 4 new tests, the diff adds 3 new tests and 2 assertions in existing tests | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: read every registry PR note
- [x] Phase 2: CR-305 assertions
- [x] Phase 3: bundle and docs

## References

- T335-CR-204 and T335-CR-305: `../task.335.develop-next-ticks-inside-the-item-pr/task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml` (`recommendations.future`), carried in gate 7
- CR-204 first raised: `../task.335.develop-next-ticks-inside-the-item-pr/task.335.qa.2.develop-next-ticks-inside-the-item-pr.md`
- CR-305 first raised: `../task.335.develop-next-ticks-inside-the-item-pr/task.335.qa.3.develop-next-ticks-inside-the-item-pr.md`
- task.335 implementation report (CR-201, CR-301 context): `../task.335.develop-next-ticks-inside-the-item-pr/task.335.implementation.1.develop-next-ticks-inside-the-item-pr-initial-run.md`

## Notes

- **Implementation Summary (2026-12-06).** `select-next.mjs` gains `mergedPrNotes` (`matchAll` over an
  inline literal) and `mergedPrNote` is now its first element. `hasTick`'s registry arm reads every
  note, falls back to the first-note read for a selector without `mergedPrNotes`, and is exported.
  Tests: the probe two-note case (red on the unchanged engine, `PR 20` answered `none`), the
  `hasTick` stub-selector case, the `mergedPrNotes` unit case, and the two CR-305 assertions. Bundled
  copies refreshed with `npm run bundle`; CHANGELOG entry added.
- **Testing results.** The three suites pass (226 + 37 tests). `npm run test:remote` (`ci:fast`) on the
  LAN server: first run hit its 30-minute ceiling with one load-sensitive `push-held` failure
  (`push-policy.test.mjs`, unrelated); the re-run with `--timeout-min 75` passed: the runner reported 9582 tests, 9579 pass, 0 fail
  (the three others were not itemised in the log kept).
- **Mutations run (all six reverted, tree clean).** M1 first-note read: 2 red (probe two-note, stub).
  M2 any-note match: 3 red (the `--pr 77` control, in every test that uses it). M3 `matchAll` without
  `g`: `TypeError`, 46 red; louder than the "one match" § 8 predicted, because `matchAll` refuses a
  non-global pattern. M4 fallback deleted: 1 red (stub only). M5 retry spent after the rebase: 1 red
  (the CR-201 test only). M6 `tickCommit //= $s`: 1 red (the CR-301 test only).
- **Deferred Work.** None. The `defer` variant stays out of scope as § 3 argues.
- Owner question (obs #168): CR-305's `defer` variant is out of scope because `push-policy.sh` cannot answer `defer` for the `tick-in-pr` site (§ 3). Confirm at review, or ask for the stubbed variant.
- QA report: `task.346.qa.{N}.tick-in-pr-registry-notes-and-resume-tests.md`; gate: `task.346.gate.{N}.tick-in-pr-registry-notes-and-resume-tests.yml`; bugs: `task.346.bug.{N}.{name}.md`, all co-located here.
