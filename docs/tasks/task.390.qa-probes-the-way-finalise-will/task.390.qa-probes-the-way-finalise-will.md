---
id: task.390
title: "QA probes a boundary the way finalise will"
type: task
description: "Give QA and /finalise one rule for writing probe cases, name a guard test's classifier as a boundary, and make the probe run record count refused legitimate cases, so QA does not pass a predicate that /finalise then fails."
tags: [qa-task, finalise, observation, probe-boundary-rule, security-probe]
category: testing
status: planned
priority: Medium
risk_level: low
created: 2026-12-29
updated: 2026-12-29
assignee:
estimated_effort_hours: 8
github_issue: 1111
---

# QA probes a boundary the way finalise will

**Status:** Planned
**GitHub Issue**: [#1111](https://github.com/Gamaroff/agent-skills/issues/1111)

## 1. Overview

QA probes a predicate, passes it, and `/finalise` then probes the same code and fails it. Three causes are
in how cases and boundaries are chosen, and one is in how the run record reads.

**Scope**:

- One rule for probe cases, in `probe-boundary-rule.md`, used by QA and `/finalise` (obs #266, #272, #270).
- A guard test's own classifier is named as a boundary (obs #270).
- The record's totals count refused legitimate cases, and both summary lines name them (obs #274).

**Expected outcome**: QA and `/finalise` build cases the same way, and a record with refused legitimate cases
no longer reads as clean. The wiring test added here guards against **honest mistakes** (a skill that drops
its pointer to the rule), not an author working against it.

## 2. Motivation

### Current Problems

1. **A case refused early counts as covering the later check (obs #266).** On task 375 the `:(top)` case
   was refused because no such directory existed, so it never reached git. None of the 8 cases in
   `task.375.qa.5.security.wrapper-cases.json` carries `expected`. QA cycle 6 made the directory and found
   the defect (`task.375.qa.6.…md:91`, T375-CR6-2).
2. **The boundary was not seen, then could not be probed (obs #270).** On task 387, QA gate 1 recorded
   `boundary: false` for a guard test's classifier (`task.387.gate.1.…yml:30`). `/finalise` recorded `true`,
   but its plan varied the file path while the source text sat in `--args-json`
   (`task.387.dod.1.security.plan.json`). The run executed 0 cases.
3. **QA cases followed the last fix (obs #272).** QA cycle 3 ran 45 cases and reproduced none.
   `/finalise`'s 27 cases, written from the contract, got 8 wrong answers and halted the task.
4. **The record reads clean (obs #274).** `task.387.dod.2.security.run.json` has totals
   `{executed: 27, reproduced: 0, escaped: 0}` while its one control has `overblocked: 8`. The plan runner
   listed the same 8 as reproduced.

### Benefits

1. A passing QA probe says more about what `/finalise` will find.
2. A refusal from the wrong check shows up instead of scoring as covered.
3. A reader of the totals alone sees both directions.

## 3. Technical Background

### Current Architecture

- **Where cases are decided.** QA applies the rule at `skills/qa-task/SKILL.md:711` and
  `skills/qa-story/SKILL.md:1234`, with the signals from Step 1b of
  `shared/resources/finalise-dod-security-prompt.md:34`. `/finalise` plans in that prompt's Step 4.
- **What the rule says today.** `probe-boundary-rule.md` §3.3 (`:156`) covers closed allow-lists only.
  "Prefer re-deriving the cases each cycle" (`:405`) is one sentence in the `shell-fn:` bullet. Nothing says
  to derive cases from a contract or to get a case past earlier checks. Only `/finalise`'s inline cases must
  name a `spec_ref` (prompt `:198`).
- **The engine already supports obs #266.** A case's `fixture.files` and `--fixture-setup` build what a case
  names. `expected.stderr` is compared exactly (`security-probe.mjs:1748`). With no `expected`, a script
  case's `detail` holds the exit code and first stderr line (`:4385`), and a JS export's holds the thrown
  message (`:2973`). Run on 2026-12-29 on a two-check script, a hostile input meant for the second check
  read `rejected` with no fixture or `expected` (the first check refused it), `accepted` with
  `expected.stderr` (the miss shows), and `rejected` by the second check with the fixture built.
- **Test code as a boundary.** The prompt says "Test code is not exempt by location" (`:69`) and names test
  doubles only. The other half of obs #270 (export an unimportable predicate) is **already shipped**
  (`skills/qa-task/SKILL.md:759`). Task 387 also moved its classifier to `tests/lib/docs-reads.js`.
- **Totals.** Each control stores `overblocked` (`security-probe.mjs:5228`), but `totalsOf` (`:5305`) folds
  only `executed`, `reproduced` and `escaped`. The plan runner puts both directions in `probes[]` with
  `reproduced: true` (`security-probe-plan.mjs:571-584`) and prints one count (`:739`). The engine's summary
  line omits `overblocked` (`security-probe.mjs:6040`).
- **The finalise skill does not ship the rule.** `skills/finalise/references/` has no
  `probe-boundary-rule.md`; the bundled prompt links to it on GitHub.

### Target Architecture

- **`probe-boundary-rule.md` §3.4** says: cases come from the contract (each name or form crossed with each
  syntax it claims, each case naming its `spec_ref`); a case reaches the check it names; `{input}` is the
  value the decision turns on; and a refused legitimate case is the unsafe side when refusing drops or
  permits something.
- **The planners cite §3.4**: the finalise prompt and both QA skills. A citation in
  `skills/finalise/SKILL.md` makes that skill ship the file.
- **Step 1b** names a guard test's own classifier (a predicate that decides which files or tests a check
  covers) as a boundary.
- **Totals** gain `overblocked`. Both summary lines print it apart from `reproduced`.

### Important Clarifications

No verdict changes: `engages` can still sit beside `overblocked > 0` (`computeVerdict`,
`security-probe.mjs:1835`). `probes[]` keeps its shape.

## 4. Scope

### In Scope

✅ §3.4 and the pointers to it, the guard-classifier sentence in Step 1b, and the severity line that grades
"fail-closed" as `low`.
✅ `overblocked` in the record totals and both summary lines.
✅ Tests, bundle, CHANGELOG.

### Out of Scope

❌ A plan field naming the unsafe verdict (obs #274's other remedy): it changes the plan format and verdicts.
❌ An engine check that a case reached a given check: the rule and `expected` cover it.
❌ `/finalise` re-running QA's cases file.
❌ A new entry in `probe-boundary-signals.mjs`: Step 1b prose carries it, as for test doubles.
❌ Shells, sandbox, deferral ids and sink-mismatch triage (task 380).

## 5. Breaking Changes

None. `totals.overblocked` is a new field. `validControl` (`security-probe.mjs:5322`) does not require
`overblocked`, so an older record folds it as 0. No verdict or exit code changes.

## 6. Implementation Plan

> Detailed implementation guide: [task.390.plan.qa-probes-the-way-finalise-will.md](task.390.plan.qa-probes-the-way-finalise-will.md)

### Phase 1: The case rule

**Risk Level**: Low. **Files**: `shared/resources/probe-boundary-rule.md`, `security-probe.test.mjs`

- [ ] Add §3.4.
- [ ] Add a test that holds the recipe §3.4 states (the three outcomes in § 3).

### Phase 2: Point both planners at it

**Risk Level**: Low. **Depends on**: Phase 1. **Files**: the prompt, three `SKILL.md`, the parity test

- [ ] Prompt: Step 1b names the guard-test classifier, Step 4 cites §3.4, and the severity line is narrowed.
- [ ] `qa-task` and `qa-story` boundary item: one sentence citing §3.4.
- [ ] `finalise` Step 3b.1: cite §3.4, so the file is bundled.
- [ ] Wiring test: each of the four sites holds the anchor, and the heading exists.

### Phase 3: Totals in both directions

**Risk Level**: Low. **Files**: `security-probe.mjs`, `security-probe-plan.mjs`, their tests

- [ ] `totalsOf` sums `overblocked`.
- [ ] Engine and plan-runner summary lines print `overblocked` apart from `reproduced`.
- [ ] Tests for the total, an older record, and both lines.

### Phase 4: Bundle and validate

**Risk Level**: Low.

- [ ] `npm run bundle`, `git add` the new finalise copy, `npm run bundle:check`.
- [ ] `npm run validate -- skills/finalise/`, `-- skills/qa-task/` and `-- skills/qa-story/`.
- [ ] CHANGELOG entry.

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/probe-boundary-rule.md`: §3.4
2. ✅ `shared/resources/finalise-dod-security-prompt.md`: Step 1b, Step 4, severity line
3. ✅ `shared/resources/security-probe.mjs`: `totalsOf`, summary line
4. ✅ `shared/resources/security-probe-plan.mjs`: summary line
5. ✅ `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, `skills/finalise/SKILL.md`: one citation each

### Files to Modify (Tests)

6. ✅ `shared/resources/tests/security-probe.test.mjs`
7. ✅ `shared/resources/tests/read-only-agent-writes.test.mjs`
8. ✅ `evals/shared/tests/qa-gate-preconditions-parity.test.mjs`

All run under `test:suite`'s globs `shared/resources/tests/*.test.mjs` and `evals/shared/tests/*.test.mjs`.

### Files to Modify (Documentation)

9. ✅ `CHANGELOG.md`

`npm run bundle` regenerates the `skills/*/references/` copies, including a new
`skills/finalise/references/probe-boundary-rule.md`.

## 8. Testing Strategy

### Unit Tests

- Recipe: a `shell-argv:` fixture with two checks, giving the three outcomes in § 3.
- Totals: an over-blocking control gives `totals.overblocked` equal to the controls' sum with `reproduced` 0;
  an entry file with no `overblocked` field folds as 0.
- Both summary lines, read from the CLIs' stdout.

### Integration Tests

- The wiring test (Phase 2), then `npm run test:remote`. Existing probe tests pass unchanged.

### Mutations (each must turn a named test red)

| Mutation | Test that goes red |
| --- | --- |
| Drop `overblocked` from `totalsOf` | totals |
| Restore either summary line | that line's test |
| Remove one §3.4 citation | wiring |
| Make `compareExpected` skip `stderr` | recipe, second outcome |

## 9. Success Criteria

### Functional

- [ ] `probe-boundary-rule.md` §3.4 states the four rules in § 3 Target Architecture.
- [ ] The finalise prompt, `qa-task`, `qa-story` and `finalise` each cite §3.4, held by the wiring test.
- [ ] Step 1b names a guard test's own classifier as a boundary.
- [ ] After bundling, `skills/finalise/references/probe-boundary-rule.md` exists and the bundled prompt links
      to it by a relative path.
- [ ] A record's `totals.overblocked` equals the sum over its controls.
- [ ] Both summary lines name `overblocked` apart from `reproduced`.
- [ ] The recipe test passes with its three outcomes.

### Performance

- [ ] No new case run or spawn: the change reads counts the engine already holds.

### Code Quality

- [ ] `npm run test:remote` is green.
- [ ] `npm run bundle:check` is clean.
- [ ] `npm run validate -- skills/<skill>/` passes for `finalise`, `qa-task` and `qa-story`.
- [ ] Each mutation in § 8 is run once, and the QA report records the test that went red.

### Migration

- [ ] A record written before this change still folds, with `overblocked` 0.
- [ ] `CHANGELOG.md` names task 390.

## 10. Risk Assessment

### High Risk Areas

None. No verdict, exit code or halt condition changes.

### Medium Risk Areas

1. **The rule is prose and can be skipped** (probability medium, impact minor: today's behaviour).
   Mitigation: `spec_ref` shows in the committed cases file where each case came from.
2. **Cases files grow** as names are crossed with syntaxes (medium, minor). Mitigation: the grid covers only
   what the contract names and claims.

### Low Risk Areas

1. Exact `expected.stderr` is brittle: a changed message reads as reproduced, which is the visible direction.
2. Conflicts with task 380 in the same shared files (see Notes).

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**: a record that no longer folds, or `/finalise` failing on the new total.
**Steps**: revert the merge commit, `npm run bundle`, `npm run test:remote`.
**Verification**: `--emit-block` on a committed run record prints as before.

### Partial Rollback (1-2 hours)

Phase 3 reverts alone. Phases 1 and 2 revert together.

### Forward Fix (< 4 hours)

Wording in the rule or a summary line.

### Rollback Triggers

**Critical**: record read errors. **Non-critical**: wording.

<!-- change-log-start -->

## Change Log

| Date       | Version | Description                                                   | Author      |
| ---------- | ------- | ------------------------------------------------------------- | ----------- |
| 2026-12-29 | 1.0     | Initial draft — cut from observations #266, #270, #272, #274 | create-task |

<!-- change-log-end -->

## Progress Tracking

- [ ] Phase 1: The case rule
- [ ] Phase 2: Point both planners at it
- [ ] Phase 3: Totals in both directions
- [ ] Phase 4: Bundle and validate

## References

- Observation #266 — A probe case refused by an earlier check scores as covering the later one
- Observation #270 — QA recorded boundary:false for a guard-test classifier that finalise then judged a boundary and could not probe
- Observation #272 — QA probe cases follow the last fix, not the predicate's contract
- Observation #274 — Probe run record reads clean while the runner reports reproduced probes

## Notes

- **Order with task 380**: it also edits `security-probe.mjs`, `probe-boundary-rule.md` (§4, §5), the finalise
  security prompt and `finalise/SKILL.md` Step 3b.1. Land task 380 first, then re-read the line numbers here.
  Neither needs the other to work.
- Tasks 378, 379, 381, 388, 392 and 393 also edit the QA `SKILL.md` files, and tasks 382 to 384, 388 and 389
  edit `finalise/SKILL.md`. The edits here are one sentence each; no order is required.
- QA report: `task.390.qa.{N}.qa-probes-the-way-finalise-will.md`; gate:
  `task.390.gate.{N}.qa-probes-the-way-finalise-will.yml`; bugs: `task.390.bug.{N}.{name}.md`, all here.
