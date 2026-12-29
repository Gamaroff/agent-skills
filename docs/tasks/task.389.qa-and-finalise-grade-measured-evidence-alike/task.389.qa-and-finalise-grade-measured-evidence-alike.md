---
id: task.389
title: "QA and finalise grade measured evidence alike"
type: task
description: "Make QA and /finalise grade a measured or recorded success criterion the same way: check each named item in the cited record, accept the same red-first evidence, write the record pairing out, and re-judge a measurement after its subject changed."
tags: [qa-task, finalise, observation]
category: refactoring
status: planned
priority: Medium
created: 2026-12-29
updated: 2026-12-29
assignee:
estimated_effort_hours: 8
github_issue: 1110
---

# Technical Task: QA and finalise grade measured evidence alike

**Status:** Planned
**GitHub Issue**: [#1110](https://github.com/Gamaroff/agent-skills/issues/1110)

---

## 1. Overview

QA and `/finalise` both grade success criteria whose evidence is a record or a measurement. Four runs showed them disagreeing, or both passing on evidence that was not there (observations 261, 264, 277 and 280). This task gives the two gates one rule for each case.

**Scope**: one rule for reading a cited record, one route for red-first evidence, a `confirm` command that writes the item-by-item pairing, a re-run scope that re-judges a measurement after the code changed, and one head-commit rule for every measured bound. The threat `confirm` answers is **honest mistakes** (a grep taken for a pairing), not an agent working against it.

**Key deliverables**: four commits, one per phase, each with a test that fails when that commit is reverted.

---

## 2. Motivation

### Current Problems

1. **A citation that resolves was taken as proof** (obs #261). task.374 passed a measured criterion in five QA cycles. The criterion asked for `uptime` beside each run; the cited record held one load range. The read-back said every criterion was graded, and the 5c review found the gap on gate 5 of 5.
2. **The two gates accept different red-first evidence** (obs #264). QA lets a `green` row with a `covered` mutation proof, or a `subject absent` row, meet "every new test was red before its change". The finalise AC prompt names no such route, so it can fail a row QA passed. No run has failed on this yet; it was found by reading the two rules.
3. **A measurement was carried past a code change** (obs #277). On task.387's third `/finalise` run, a time bound kept its earlier PASS although the engine and tests the command runs had changed.
4. **A record check answered `ok` on a grep** (obs #280). On task.376, `/finalise` Step 3a confirmed a record by grep. One named item was absent, the AC agent found it later, and the run halted.

### Benefits

1. Both gates read what the cited lines hold, not only that they exist.
2. `/finalise` no longer refuses red-first evidence that QA accepted.
3. A pairing with a missing item is visible before the DoD agents run.
4. A measured PASS is never older than the code it measured without being judged again.

---

## 3. Technical Background

Current-state names below were grepped on `develop` at `40207b9c7` (2026-12-29).

### Current

- **The AC prompt** (`shared/resources/finalise-dod-ac-prompt.md`). The measured bullet (:81–:86) says to read the cited line and name the bound, value and command. It asks for load per run for a wall-clock bound only. No rule says to check each item **a criterion itself names**. The process bullet (:87–:91) has no red-first route: `grep -n -i -E 'red-first|subject absent|covered'` finds none.
- **QA**. `shared/resources/qa-record-criteria.md` tells both QA skills where to write a record. It does not say to check the cited lines before PASS. Both skills already apply the measured rule "whole" (`skills/qa-task/SKILL.md`, "A measured figure counts for this head only"), and task.374 still passed: a rule to read is not evidence of reading.
- **QA's read-back** (`shared/resources/criteria-grades.js`): `measured()` (:215) checks which file is cited; `recorded()` (:239) checks that one `record:` line sits in the named artifact. Neither sees the items.
- **The preflight** (`shared/resources/finalise-record-preflight.js`) has one command, `check` (`opts.cmd !== "check"`, :262). `ok` means a committed artifact exists (header, :28–:31). The pairing is prose only: the `ok` row in `skills/finalise/SKILL.md:639`.
- **The re-run scope** (`shared/resources/finalise-rerun-scope.js`, `scopeOf`) always re-judges two kinds: `ci-state` (:439) and `rerun-at-head` (:449). Any other PASS is carried when its cited files are unchanged (:477–:489). A measurement cites a report that does not change, so it is carried.
- **Red-first rule**: `shared/resources/mutation-proving.md:552`, § "Red-first evidence for every new test".

**Population for the re-run rule**: 95 of 1506 criteria in 146 committed AC records carry `test_citation` starting `NOT_APPLICABLE: measured criterion` (command in the plan).

**A test holds today's decision**: `shared/resources/tests/finalise-rerun-scope.test.mjs:375` expects a measured PASS to be `unchanged` after `README.md` changes. Phase 4 changes it. A trial of the rule on a scratch copy of `shared/resources/` turned that one assertion red (80 pass, 1 fail; baseline 81 pass).

### Target

- **One named-item rule** in the AC prompt (rule 8 of Step 3): list what the criterion says its record must hold, read the cited lines, check each; a missing item is `FAIL`. `qa-record-criteria.md` cites it, and the measured bullet points at it, so QA's "applied whole" paragraph picks it up.
- **One red-first sentence** in the process bullet that cites the `mutation-proving.md` section. It does not restate the table.
- **`finalise-record-preflight.js confirm`**: the agent supplies item, file and line; the engine checks each line and prints one row per item. A blank or wrong line answers `unpaired`. `/finalise` and QA both run it. It sits beside `check`, and beside `recorded()`, which holds one line per criterion.
- **A third always-re-judged kind**, `measured`, beside `ci-state` and `rerun-at-head`.
- **One head rule for every measured bound** (owner decision, 2026-12-29). Today the AC prompt holds only a wall-clock figure to the head commit, or to an earlier commit that differs from it in documentation only. A size, count or rate figure is held to it too. Load per run and the median of five runs stay wall-clock requirements. QA applies this rule whole, so it needs no edit of its own.

### Important Clarifications

- **What counts as measured** in Phase 4 is narrower than obs #277 asked. The preflight's `measured` flag is a text pattern that QA's rule calls "a candidate, not a classification". So the scope uses the prior AC verdict first (`NOT_APPLICABLE: measured criterion`), and the text pattern only when that verdict cites no test. A behaviour criterion with a number and a test is still carried.
- **`confirm` cannot know that an item was left off the list.** It checks the items it is given. The printed line text lets a reader see a wrong pairing.

---

## 4. Scope

### In Scope

✅ The AC prompt: rule 8 and the red-first sentence.
✅ `qa-record-criteria.md`: cite rule 8 and run `confirm`.
✅ `confirm` in the preflight engine, and `/finalise` Step 3a's `ok` row.
✅ The `measured` re-judge reason, and `/finalise`'s prose that lists the reasons.
✅ The AC prompt's head-commit rule, extended from wall-clock bounds to every measured bound.

### Out of Scope

❌ **A new gate field or read-back halt for pairings.** QA's pairing goes in its report.
❌ **Changing what `check` lists or its `NUMERIC_BOUND` pattern.**
❌ **Load or median-of-five requirements for size, count or rate bounds.** They answer timing noise only.
❌ **Changing `red-first.js` or `mutation-proving.md`.**
❌ **Guarding against an agent that invents pairings.** The threat here is honest mistakes.

---

## 5. Breaking Changes

None to an existing command or file format. Four behaviours change.

1. **A record missing a named item now fails**, in QA and `/finalise`.
   **Migration Path**: write the missing item into the named report and commit it.
2. **`/finalise` Step 3a needs a pairing.** An `ok` state without `confirm` answering `confirmed` does not proceed.
   **Migration Path**: none for documents; the step writes the pairing itself.
3. **A re-run can fail a measured criterion it used to carry.** The AC agent then applies its existing rule, which can answer "re-measure".
   **Migration Path**: take the measurement again on the head and commit it.
4. **A size, count or rate figure taken before a code change now fails**, as a wall-clock figure does today.
   **Migration Path**: take the figure again on the head and commit it.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.389.plan.qa-and-finalise-grade-measured-evidence-alike.md](task.389.plan.qa-and-finalise-grade-measured-evidence-alike.md)

One phase is one commit. Phases 1, 2 and 4 are independent. Phase 3 edits `qa-record-criteria.md` after Phase 1.

### Phase 1: Named-item rule (obs #261)

**Risk Level**: Medium
**Files**: `shared/resources/finalise-dod-ac-prompt.md`, `shared/resources/qa-record-criteria.md`, `shared/resources/tests/qa-finalise-rules-wiring.test.mjs`

- [ ] Add rule 8 to Step 3 of the AC prompt, and point the measured bullet at it.
- [ ] Cite rule 8 from `qa-record-criteria.md`, without restating it.
- [ ] Add the single-home and citation tests.

### Phase 2: Red-first route in the AC prompt (obs #264)

**Risk Level**: Low
**Files**: `shared/resources/finalise-dod-ac-prompt.md`, `shared/resources/tests/qa-finalise-rules-wiring.test.mjs`

- [ ] Add the sentence to the process bullet, citing the `mutation-proving.md` heading.
- [ ] Test that the citation is there and the heading exists.

### Phase 3: `confirm` writes the pairing (obs #280)

**Risk Level**: Medium
**Files**: `shared/resources/finalise-record-preflight.js`, its test, `skills/finalise/SKILL.md`, `shared/resources/qa-record-criteria.md`

- [ ] Add `confirm` with the reasons `confirmed` and `unpaired`.
- [ ] Change the Step 3a `ok` row and add its fenced block; append the output to the DoD summary.
- [ ] Have `qa-record-criteria.md` require `confirm` before a PASS, with its output in the QA report.

### Phase 4: Re-judge a measurement (obs #277)

**Risk Level**: Medium
**Files**: `shared/resources/finalise-rerun-scope.js`, its test, `shared/resources/finalise-dod-ac-prompt.md`, `shared/resources/tests/qa-finalise-rules-wiring.test.mjs`, `skills/finalise/SKILL.md`

- [ ] Split the wall-clock bullet of the AC prompt: the head-commit rule holds every measured bound; load and the median of five stay wall-clock only. Add the wording test.
- [ ] Add the `measured` reason before the `p.status !== "PASS"` branch.
- [ ] Update the assertion at test line 375 and add the cases in § 8.
- [ ] Name `measured` in `/finalise`'s "re-run scope" paragraph.

After the phases: `npm run bundle`, the CHANGELOG entry and `npm run validate -- skills/finalise/`.

---

## 7. Files Summary

### Core

1. ✅ `shared/resources/finalise-dod-ac-prompt.md` - rule 8, red-first sentence
2. ✅ `shared/resources/qa-record-criteria.md` - cite rule 8, run `confirm`
3. ✅ `shared/resources/finalise-record-preflight.js` - `confirm`
4. ✅ `shared/resources/finalise-rerun-scope.js` - `measured` reason
5. ✅ `skills/finalise/SKILL.md` - Step 3a `ok` row and re-run scope paragraph

### Tests (run by the `shared/resources/tests/*.test.mjs` glob in `package.json`)

6. ✅ `shared/resources/tests/qa-finalise-rules-wiring.test.mjs`
7. ✅ `shared/resources/tests/finalise-record-preflight.test.mjs`
8. ✅ `shared/resources/tests/finalise-rerun-scope.test.mjs`

### Documentation and generated

9. ✅ `CHANGELOG.md`
10. ✅ `skills/*/references/` copies, from `npm run bundle` only

---

## 8. Testing Strategy

### Unit Tests

- [ ] **Phases 1, 2**: rule 8's text has one home; `qa-record-criteria.md` cites it; the process bullet cites a heading that exists. These hold the wording, not an agent's behaviour.
- [ ] **Phase 3**: `confirmed` for a good pairing, one output row per item. `unpaired`, exit 1, for each: blank line; line past the end; blank target line; a file outside the named location; the implementation report; an empty item; a listed QA-report criterion with no pairing. A criterion that also names the DoD needs none.
- [ ] **Phase 4**, wording: the head-commit rule names size, count and rate bounds, not only wall-clock ones.
- [ ] **Phase 4**, each a scoped run:
  - measured PASS, a file outside the directory changed: `measured`;
  - only a DoD file inside the directory changed: `unchanged`;
  - no change since the prior head: `unchanged`;
  - numeric bound with a test citation: `unchanged`;
  - numeric bound, another `NOT_APPLICABLE` citation: `measured`;
  - a prior FAIL with members: `measured`, judged whole.

### Integration Tests

- [ ] Run Step 3a's new fenced block in a fixture repository, as the existing `check` block test does.
- [ ] `npm run bundle:check` is clean.

### Mutation proof

Revert each phase's core change alone and confirm its test goes red. Record the four results in the QA report.

---

## 9. Success Criteria

### Functional

- [ ] The AC prompt requires each item a criterion names to be checked in the cited lines before PASS, and `qa-record-criteria.md` cites that rule.
- [ ] On a red-first criterion the AC prompt accepts what QA accepts, by citing the `mutation-proving.md` section.
- [ ] `confirm` prints one row per named item and answers `unpaired` when an item has no valid line.
- [ ] `/finalise` Step 3a does not treat an `ok` state as confirmed until `confirm` answers `confirmed`.
- [ ] A scoped re-run re-judges a measured criterion as `measured` when a file outside the work item's directory changed.
- [ ] The AC prompt holds every measured figure to the head commit, or to an earlier commit that differs from it in documentation only; load per run and the median of five remain wall-clock requirements.

### Performance

- [ ] A scoped re-run with no change since the prior head re-judges no measured criterion.
- [ ] A behaviour criterion with a numeric bound and a test citation is still carried.

### Code Quality

- [ ] `npm run test:remote` passes with `CI=true`.
- [ ] Each phase has a test that goes red when the phase is reverted, and each result is recorded in the QA report.
- [ ] `npm run bundle:check` is clean and `npm run validate -- skills/finalise/` passes.

### Migration

- [ ] `CHANGELOG.md` has an `[Unreleased]` entry naming the four behaviour changes.
- [ ] `skills/finalise/SKILL.md` names `measured` among the re-judge reasons.

---

## 10. Risk Assessment

### High Risk Areas

**1. Re-runs halt more often**

- **Risk**: any code change now re-judges a measured criterion, and the head rule then asks for a new measurement.
- **Probability**: Medium. **Impact**: Major.
- **Mitigation**: this is the intended rule. Documentation-only changes still pass through `finalise-delta.js`.
- **Rollback**: revert Phase 4.

### Medium Risk Areas

**1. `confirm` blocks a correct record** (a path spelled differently, a record split over lines). Mitigation: each `unpaired` row states its reason, and the fix is to the pairing file or the record. Rollback: revert Phase 3.

**2. Rule 8 is read too widely**, failing a criterion for an item it never named. Mitigation: the rule is limited to what the criterion's own text says the record holds.

### Low Risk Areas

**1. The red-first sentence loosens finalise.** It accepts only what `red-first.js check` already accepts.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**: `/finalise` halts on a correct record, or `confirm` or `scope` exits with a stack trace.

**Steps**: `git revert` the phase's commit, run `npm run bundle`, commit the copies, run the phase's test file.

### Partial Rollback

Each phase reverts alone, except that reverting Phase 1 after Phase 3 needs a hand merge of `qa-record-criteria.md`. Reopen the matching observation.

### Forward Fix

A spelling or location `confirm` does not accept yet: add the case to the test and widen the check.

---

<!-- change-log-start -->
## Change Log

| Date       | Version | Description                                              | Author      |
| ---------- | ------- | -------------------------------------------------------- | ----------- |
| 2026-12-29 | 1.0     | Initial draft — cut from observations #261, #264, #277, #280 | create-task |
| 2026-12-29 | 1.1     | Owner decision: the head-commit rule covers every measured bound | create-task |
<!-- change-log-end -->

---

## Progress Tracking

- [ ] Phase 1: named-item rule
- [ ] Phase 2: red-first route
- [ ] Phase 3: `confirm` pairing
- [ ] Phase 4: re-judge a measurement
- [ ] Bundle, CHANGELOG, validate

---

## References

- Observation #261 — QA grades a measured criterion PASS without checking what the cited record holds
- Observation #264 — finalise AC rules do not say a covered mutation proof meets a red-first criterion, while QA red-first accepts it
- Observation #277 — finalise re-run carries a measured criterion after the measured code changed
- Observation #280 — A record preflight ok was confirmed by grep and missed a named item
- Tasks 242 (re-run scope), 259 (record preflight), 319 (re-run at head), 328 and 374 (QA grades as finalise does)

---

## Notes

### Owner decision (2026-12-29)

The head-commit rule covers every measured bound, not only wall-clock ones (Phase 4). Without it a re-judged size, count or rate bound could pass again on the same old figure.

### Ordering

No planned task must land first. Tasks 380, 383 and 384 also edit `skills/finalise/SKILL.md`, at other steps. Task 378 edits `mutation-proving.md`; the heading Phase 2 cites must survive it. Whichever merges second runs `npm run bundle` again.

---

**Status:** Planned

**Next Steps**: run `/develop-task` on this document. QA files land beside it (`task.389.qa.{N}.*`, `task.389.gate.{N}.*`, `task.389.bug.{N}.*`).
