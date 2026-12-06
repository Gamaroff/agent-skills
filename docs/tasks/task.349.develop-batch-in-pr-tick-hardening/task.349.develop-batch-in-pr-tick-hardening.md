---
id: task.349
title: "develop-batch in-PR tick hardening"
type: task
description: "Close task 336's three develop-batch advisories: the CR-4 test scans every block, the in-PR tick and its reconcile run for roadmap items only, and every per-item run-state write refuses an id that matches no entry or several."
tags: [develop-batch, tick-in-pr, run-state, qa-residual]
category: infrastructure
status: accepted
priority: Low
risk_level: low
created: 2026-12-03
updated: 2026-12-05
assignee: Claude
estimated_effort_hours: 8
github_issue: 1006
completed_date: 2026-12-05
pr_number: 1031
---

# Technical Task: develop-batch in-PR tick hardening

**Status:** Accepted
**GitHub Issue**: [#1006](https://github.com/Gamaroff/agent-skills/issues/1006)

---

## 1. Overview

Task 336 taught `/develop-batch` to tick each roadmap item inside its own PR (`tickVia: in-task-pr`).
Its QA gates closed every high finding, and three low advisories were carried to gate 7's
`recommendations.future`, all marked `remedy: unverified`. This task closes them:

- **CR-1:** the CR-4 test finds the blocks that derive the main tree in the six blocks it names,
  not in every block of the SKILL.md. A new block that derives the main tree would go unchecked.
- **CR-2:** the Step 0.1 tick reconcile and the Step 3.1a tick run for every batch item, whatever
  its `source`. Step 5 already branches on `source`. These two do not.
- **CR-3:** each per-item run-state write selects the entry with `select(.id == $id)`. An id that
  matches nothing writes nothing and exits 0, and an id that matches two entries writes both.

**Scope:** `skills/develop-batch/SKILL.md` (Steps 0.1, 3.1a, 3.3 and 5) and
`shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`. The tick engine (`tick-in-pr.js`) is not
changed.

**Key deliverables:**
- The CR-4 test scans every bash block and names its one exception.
- The reconcile and the in-PR tick skip any item whose `source` is not `roadmap`, and say so.
- One shared guard that HALTs before a per-item write when the id does not match exactly one entry.

**Expected outcome:** each of the three gaps is held by a test that goes red when the fix is
reverted.

## 2. Motivation

### Current Problems

- **A widened block escapes the CR-4 test (CR-1).** The test reads `blocks()`, a fixed map of six
  named blocks. A seventh block that derives the main tree with `--git-common-dir` would not be
  tested for the outside-a-repository HALT. Gate 7 graded it low/medium and advisory, because no
  such block exists today.
- **The roadmap arm is the default for two blocks (CR-2).** Step 5 says the post-merge arm "is named
  so a registry-aware batch cannot fall into the roadmap arm by default"
  (`skills/develop-batch/SKILL.md:908`). The Step 0.1 reconcile and the Step 3.1a tick have no such
  branch. They are safe today only because `--batch` selects from the roadmap alone
  (`SKILL.md:906`).
- **A run-state write can miss silently (CR-3).** Measured on 2026-12-03 with jq: an id absent from
  `.items` leaves the file unchanged and exits 0. An id present twice writes both entries and exits 0
  (commands in § 3).

### Benefits

- A new block that derives the main tree is caught by the existing test, without anyone editing it.
- A registry-aware batch, when one is built, cannot tick a roadmap row for a registry item.
- A corrupted or hand-edited run state HALTs and names the id, instead of losing a `tickCommit` or
  `ticked` write.

## 3. Technical Background

### Current Architecture

All citations are against `develop` `69cbbaa0c`.

- **CR-1, the scan:** `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs:366`
  *(`const deriving = Object.entries(blocks()).filter(([, b]) =>`)*, with a floor of 4
  (`deriving.length >= 4`). `allBlocks()` at `:67` already returns every fenced bash block.
- **The population CR-1 must cover.** Every bash block in `skills/develop-batch/SKILL.md` that holds
  `--git-common-dir`, found by `git grep -n -- '--git-common-dir' skills/develop-batch/SKILL.md`.
  There are five hits:
  - `:257` *(`printf '/%s/\n' "$ROOT" >> "$(git rev-parse --git-common-dir)/info/exclude"`)* writes
    `info/exclude`. It does not derive the main tree. This is the exception.
  - `:537` (Step 3.1 rebase), `:583` (3.1a route), `:615` (3.1a tick) and `:843` (3.3 refusal) each
    derive the main tree with
    *(`GCD=$(git rev-parse --path-format=absolute --git-common-dir) && [ -n "$GCD" ] && MAIN=…`)*.
- **CR-2, the blocks:**
  - The Step 0.1 tick reconcile is at `SKILL.md:185`. Its jq selection is at `:194–197`, and it
    filters on `ticked`, `halted`, `merged`, `prNumber` and `dir`, but not `source`.
  - The 3.1a route is at `:580`, and the 3.1a tick at `:599`. Each takes `{id}` as the roadmap row
    id (`:600`).
  - `source` is written on each `batch[]` item at selection (`:102`, `"source": "roadmap"`). Step 5
    branches on it (`:905–909`).
- **CR-3, the writes.** Every per-item write in the SKILL.md, found by
  `git grep -n 'select(.id == \$id)\|ITEM_Q' skills/develop-batch/SKILL.md`. There are six writes:

  | Site | Write |
  | --- | --- |
  | `:209` | 0.1 reconcile, `.tickCommit = $s` |
  | `:215` | 0.1 reconcile, `.halted`/`.haltKind` |
  | `:667` | 3.1a tick, `.tickCommit = $s` |
  | `:863` | 3.3 refusal, `.tickRetried = true` |
  | `:873` | 3.3 refusal, `.tickCommit = null` |
  | `:932` | Step 5, `.ticked = true` |

  There are also two reads, `:851` and `:860`. A read that misses yields empty, and `:852` HALTs on
  that already.
- **The CR-3 behaviour, measured** (the gate's remedy was `unverified`, so it was run once):
  ```
  echo '{"items":[{"id":"T1"},{"id":"T1"}]}' | jq --arg id T9 '(.items[] | select(.id == $id) | .ticked) = true'
  → unchanged, exit 0
  echo '{"items":[{"id":"T1"},{"id":"T1"}]}' | jq --arg id T1 '(.items[] | select(.id == $id) | .ticked) = true'
  → both entries ticked, exit 0
  ```

### Target Architecture

- **CR-1:** the test filters `allBlocks()` for `--git-common-dir`, and drops the one block whose
  body writes `info/exclude`, named in the test as the exception, with its reason. It then asserts
  exactly four deriving blocks, not at least four. Any new match fails the test and names the
  block, until someone either adds it to the deriving set or lists it as an exception with a reason.
- **CR-2:** the reconcile's jq selection adds `and (.source // "roadmap") == "roadmap"`, and a
  skipped item is reported in one line. The 3.1a route step reads the item's `source` first: an item
  that is not `roadmap` skips the in-PR tick and is ticked after the merge through Step 5's arm for
  its source. The `// "roadmap"` default keeps run states written before `source` existed working,
  because every such item was roadmap-sourced (`SKILL.md:906`).
- **CR-3:** one helper, `ITEM_ONE`, is defined once in the SKILL.md as a jq expression:
  `[.items[] | select(.id == $id)] | length == 1`. Each of the six writes is preceded by a check
  that HALTs with `HALT: run state holds {n} entries for $ID — nothing written`. The check is shell,
  in the same block, so a block run alone still carries it. It is not a new engine.

### Second mechanism check

The SKILL.md has no existing id-uniqueness check: `git grep -n 'length == 1' skills/develop-batch/SKILL.md`
returns nothing. Step 1 writes the `batch[]` items once, at selection, and nothing deduplicates
them later. So `ITEM_ONE` is the only check of its kind, and it reads the file rather than
repairing it.

## 4. Scope

### In Scope

- ✅ The CR-4 test's scan (`tick-in-pr-batch-blocks.test.mjs`).
- ✅ The Step 0.1 tick reconcile and the Step 3.1a route and tick, for the `source` filter.
- ✅ The six per-item writes listed in § 3, for the id check.
- ✅ Tests for each, and a CHANGELOG entry.

### Out of Scope

- ❌ Making `--batch` select registry items. This task only stops the roadmap arm from running for
  them, if that is ever built.
- ❌ develop-next. Its run state holds one item, with no `items[]` to select from. Its lease
  pinning is task 350.
- ❌ Changes to `tick-in-pr.js`.

## 5. Breaking Changes

None. A run state whose items all carry `source: roadmap` and unique ids behaves exactly as before.
A run state with a duplicate or missing id used to continue with a lost write, and now HALTs. That
is the fix.

## 6. Implementation Plan

> Detailed implementation guide: [task.349.plan.develop-batch-in-pr-tick-hardening.md](task.349.plan.develop-batch-in-pr-tick-hardening.md)

### Phase 1: CR-1, widen the CR-4 scan (Low risk)

- [x] Filter `allBlocks()` for `--git-common-dir`, and exclude the `info/exclude` block by a
  content marker, with its reason in a comment.
- [x] Assert exactly four deriving blocks, and name any unexpected match in the failure message.
- [x] Mutation: add a fifth deriving block to a scratch copy of the SKILL.md, and the test goes red.

### Phase 2: CR-2, roadmap-only reconcile and tick (Low risk)

- [x] Add the `source` condition to the 0.1 reconcile's selection, and print each skipped item.
- [x] Add a `source` check ahead of the 3.1a route, which skips the in-PR tick for any item that is
  not `roadmap`.
- [x] Tests: a run state with one `task-registry` item is not reconciled and not ticked. A state
  with no `source` field is still ticked (legacy).

### Phase 3: CR-3, one entry per id before each write (Low risk)

- [x] Add the `ITEM_ONE` check before each of the six writes.
- [x] Tests: a duplicate id and a missing id each HALT at a reconcile write, a tick write and a
  refusal write, and leave the state file byte-identical.
- [x] Mutation: remove the check at one site, and that site's test goes red.

### Phase 4: Docs (Low risk)

- [x] CHANGELOG `[Unreleased]` entry citing `(task 349)`.
- [x] `npm run bundle`, if any `shared/resources/` source changed.

## 7. Files Summary

**Core implementation:**
1. ✅ `skills/develop-batch/SKILL.md`: Steps 0.1, 3.1a, 3.3 and 5.

**Tests:**
2. ✅ `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`

**Documentation:**
3. ✅ `CHANGELOG.md`

## 8. Testing Strategy

- **Block tests:** extend `tick-in-pr-batch-blocks.test.mjs`, which already runs the shipped blocks
  against a real repository with worktrees (`fixture()`). Every new case runs the block as written,
  never a copy.
- **Mutations:** one per fix. Each turns its own test red: a fifth deriving block (CR-1), the
  `source` condition removed (CR-2), and one `ITEM_ONE` check removed (CR-3).
- **Control (CR-2):** a legacy run state with no `source` field must still be ticked, so the
  filter cannot be passed by skipping everything.
- **Temp directories:** the existing `fixture()` registers its removal with `t.after`. New cases use
  it.
- **Command:** `node --test shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`, then
  `npm run test:remote` and `CI=true npm run test:remote` before the PR.

## 9. Success Criteria

### Functional

- [x] F1: the CR-4 test scans every bash block of the SKILL.md, and fails, naming the block, when a
  fifth block derives the main tree (Phase 1).
- [x] F2: a run-state item with `source: task-registry` is neither reconciled at Step 0.1 nor ticked
  at Step 3.1a. A legacy item with no `source` is still ticked (Phase 2).
- [x] F3: each of the six per-item writes HALTs, with the state file unchanged, when the id matches
  zero entries or two (Phase 3).

### Performance

- [x] P1: no new network call or CI wait. The checks are local jq reads.

### Code Quality

- [x] Q1: each fix is mutation-proved, and the QA report records the test that went red.
- [x] Q2: `npm run test:remote` passes, plain and under `CI=true`. `npm run bundle:check` and
  `python skills/create-skill/scripts/quick_validate.py skills/develop-batch` pass.

### Migration

- [x] M1: `CHANGELOG.md` `[Unreleased]` has the entry, citing `(task 349)`.

## 10. Risk Assessment

### High Risk

None.

### Medium Risk

1. **The source filter skips a real roadmap item.**
   - Probability: Low. Impact: an item merges without its in-PR tick.
   - Mitigation: `// "roadmap"` defaults a missing field to roadmap, and the legacy control test
     holds it. A skipped item is printed, never silent.

### Low Risk

1. **The CR-4 exception is matched by a marker that later changes.** If the `info/exclude` line is
   reworded, the exception stops matching and the test goes red, naming the block. That is the
   intended failure.

## 11. Rollback Plan

- **Immediate:** revert the task's merge commit. The SKILL.md and the test file return together.
- **Partial:** each phase touches separate blocks, so one phase can be reverted alone.
- **Triggers:** a batch run that HALTs on `ITEM_ONE` with a run state that is in fact sound, or a
  roadmap item that the source filter skips.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-05
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.349.qa.1.develop-batch-in-pr-tick-hardening.md](./task.349.qa.1.develop-batch-in-pr-tick-hardening.md)
- **Gate File**: [task.349.gate.1.develop-batch-in-pr-tick-hardening.yml](./task.349.gate.1.develop-batch-in-pr-tick-hardening.yml)

### Test Coverage Summary
- **Tests Executed**: 29
- **Phases Verified**: 4/4
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No blocking issues. One advisory, low-confidence reviewer finding: the Step 3.5 in-task-pr confirm block is not gated on the item source. It is latent while `--batch` selects roadmap items only, and is recorded in the gate's future recommendations.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

**QA Report**: `task.349.qa.1.develop-batch-in-pr-tick-hardening.md`, gate `task.349.gate.1.develop-batch-in-pr-tick-hardening.yml` — PASS, 100/100.

✅ **Success criteria:** F1, F2, F3, P1, Q1, Q2 and M1 met. P1 was a run-1 gap, closed by the test added in `c1e321431` (a guard path that calls `gh`, `curl`, `wget`, `ssh` or `nc` turns it red).
✅ **PR:** #1031, CI reading 1 SUCCESS over 6 checks; PR review report APPROVE.
✅ **Documentation:** `CHANGELOG.md` cites `(task 349)`.
⚠️ **Security:** the engine ran no probe candidates, because no probe form can reach the guards. The owner overrode that FAIL, naming `tick-in-pr-batch-blocks.test.mjs` (30/30, the shipped blocks run against real repositories) as the execution evidence. The record is in the DoD file.
⚠️ **Compliance:** not applicable.

**Detailed Verification Log:** See `task.349.dod.2.develop-batch-in-pr-tick-hardening.md`. Run 1 (`task.349.dod.1.*`) is kept as history: it ended on two gaps.

**Task marked as ACCEPTED on:** 2026-12-05

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-03 | 1.0     | Initial draft | create-task |
| 2026-12-05 | 1.1     | Review passed (9/10) — no changes required; two optional test-quality notes in the review report | review-task |
| 2026-12-05 |         | Status → ready-for-development | review-task |
| 2026-12-05 |         | Implemented CR-1, CR-2, CR-3 in develop-batch SKILL.md and the block test; mutation-proved; CI=true gate 9575 pass / 0 fail. Status → ready-for-review | develop-task |
| 2026-12-05 |         | QA gate PASS (100/100) — 0 findings, 1 advisory | qa-task |
| 2026-12-05 | 1.2 | DoD passed — accepted (PR #1031); one owner override recorded in the DoD | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: CR-1, widen the CR-4 scan
- [x] Phase 2: CR-2, roadmap-only reconcile and tick
- [x] Phase 3: CR-3, one entry per id before each write
- [x] Phase 4: docs

## References

- Gate 7 `recommendations.future`: `../task.336.develop-batch-ticks-inside-the-item-pr/task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml`
- CR-1: `../task.336.develop-batch-ticks-inside-the-item-pr/task.336.qa.7.develop-batch-ticks-inside-the-item-pr.md` § Code Review
- CR-2 and CR-3: `../task.336.develop-batch-ticks-inside-the-item-pr/task.336.qa.1.develop-batch-ticks-inside-the-item-pr.md` § Recommendations

## Implementation Summary

- **Approach:** edits to `skills/develop-batch/SKILL.md` Steps 0.1, 3.1a, 3.3 and 3.5, held by new cases in `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs` (29 tests, all run the shipped blocks). CHANGELOG entry cites `(task 349)`.
- **Deviation:** the 3.1a tick block checks the id once, before the probe, so a bad id HALTs before anything is committed or pushed, rather than only before the final write. The route block has the same check. Steps 0.1 (two writes) and 3.3 (two writes) use a local `one_entry` helper that reads `$ID`; no positional parameters, because `fenced-bash-positional-params.test.js` forbids them in SKILL.md blocks (caught by the first remote gate).
- **Mutation proofs (each reverted, test went red, restored):** source filter in the reconcile; source guard in the route; source guard in the tick; count guard at the reconcile tickCommit write, the reconcile halt-mark write, the tick block, the refusal tickRetried write, the refusal tickCommit clear and the Step 3.5 ticked write; a fifth deriving block for CR-1.
- **Testing results:** `node --test shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`: 29 pass. `CI=true npm run test:remote`: 9575 pass, 0 fail (an earlier run had two failures: the positional-parameter test, fixed, and a load-flaky `session-handoff` test that passes alone). `npm run bundle:check` and `quick_validate.py skills/develop-batch` pass.
- **Completion date:** 2026-12-05.
- **Deferred Work:** none.

## Notes

- QA report: `task.349.qa.{N}.develop-batch-in-pr-tick-hardening.md`; gate: `task.349.gate.{N}.develop-batch-in-pr-tick-hardening.yml`; bugs: `task.349.bug.{N}.{name}.md`, all co-located here.
