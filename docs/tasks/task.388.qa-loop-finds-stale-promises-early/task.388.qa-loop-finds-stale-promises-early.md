---
id: task.388
title: "The QA loop finds stale promises early"
type: task
description: "The develop-task / develop-story QA loop and qa-fix find stale promises and unmet criteria while cycles remain to fix them, and hand owner-only wording to the owner at once."
tags: [develop-task, qa-fix, observation]
category: refactoring
status: planned
priority: Medium
risk_level: medium
created: 2026-12-29
updated: 2026-12-29
assignee:
estimated_effort_hours: 8
github_issue: 1109
---

# Technical Task: The QA loop finds stale promises early

**Status:** Planned
**GitHub Issue**: [#1109](https://github.com/Gamaroff/agent-skills/issues/1109)

---

## 1. Overview

Five observations (262, 265, 275, 276, 279) show one pattern: a promise in a work item, or in shipped text, no longer matches the code, and the loop finds out when it has no cycle left or no one allowed to fix it. This task moves each discovery earlier and gives each finding someone who can act on it.

**Scope**: the step 5-6 QA loop, the Step 7 DoD-gaps halt, `qa-fix`, `qa-task` / `qa-story` re-reviews, `finalise` Step 8, the conformance prompt, two engines and one new reader.

**Key deliverables**:

1. A conformance pass at cycle 1, and an owner halt for coverage findings that `qa-fix` may not edit.
2. An `## Amendments Needed` section that `qa-fix` writes and the next gate reads.
3. A narrowing counts only when something executes the narrowed promise, and a DoD-gaps halt offers the narrowing moves.

The new checks answer **honest mistakes**, not an author working against them.

---

## 2. Motivation

### Current Problems

1. **The conformance lens runs first when no cycle is left (obs #262).** On task.374, gates 1 to 4 were CONCERNS, so 5c first ran at cycle 5 of 5. Its two coverage findings had been present since cycle 1.
2. **A coverage finding on prose routes to a fixer that may not edit it (obs #265).** On task.375 the fix pass could change nothing. A bug fix had narrowed a claim in shipped text and left the work item's matching lines, and each later review found more of them.
3. **A DoD-halt fix skips the structural moves (obs #275).** On task.387 a regex detector was widened after a DoD halt, widened again in cycle 4, and missed again at gate 5.
4. **A narrowing written as prose reopens the gap (obs #276).** task.387's header was narrowed to families of forms. The next review reproduced five spellings the prose promised and the patterns missed.
5. **An exception to a rule leaves the criterion stating the old rule (obs #279).** On task.376, gate 3 passed 100/100 and 5c approved. `/finalise` then failed criterion 1.

### Benefits

- A stale promise is found with four cycles left instead of none.
- The owner is asked once, with every stale line listed.
- A DoD-gaps halt offers a narrower promise before another widening.

---

## 3. Technical Background

### Current Architecture

- **5c runs only on an accepting route** (`shared/resources/develop-pipeline-step-5-6-qa-loop.md:1559`, `### 5c. PR Conformance Review`; `four routes out of 5a`). A gate that routes to 5b never reaches it.
- **An open coverage finding goes to 5b whatever it points at** (same file `:1695`, `An open coverage finding sends a CONCERNS back to 5b`). `open-coverage.js` prints one count, `OPEN_COVERAGE=` (`:1710`).
- **qa-fix sweeps only an approved narrowing** (`skills/qa-fix/SKILL.md:570`, `An approved narrowing is applied everywhere the old promise is stated`). Places outside Step 5's authorised sections are listed `not edited — outside Step 5` in the PR comment only.
- **qa-fix already re-reads touched criteria** (`skills/qa-fix/SKILL.md:747`, `Before leaving Step 3`). Its two outcomes are revert, or leave the finding open as `Criterion conflict:`. A required exception fits neither, and nothing on disk carries a proposed wording. That rule shipped in task.375, before task.376's run.
- **Step 2.6's narrowing moves ask for no executable proof** (`skills/qa-fix/SKILL.md:703`, `Scope the claim`; `:704`, `Narrow the contract`).
- **The repeat-subject rule reads gates only** (`shared/resources/repeat-subject.mjs:79`, `repeatSubjects`; `:49`, `gateFiles`).
- **The DoD-gaps halt offers no move** (`shared/resources/develop-pipeline-step-7-finalise.md:83`, `## If DoD Gaps Are Found`).
- **DoD gap lines name no file in a fixed shape.** task.387's second DoD gap names the function `readsDocsInSource`, not its path, though gate 2 had already named `tests/lib/docs-reads.js`. The `- [ ]` form is stated for bug mode only (`skills/finalise/SKILL.md:124`).

### Target Architecture

1. **Early pass.** When gate 1 routes to 5b, run the 5c invocation once and pass its report to qa-fix as `pr_review=`. It is not an exit, sets no verdict row and blocks nothing.
2. **Owner arm at 5c.** `open-coverage.js --work-item <doc>` also prints `OWNER_ONLY_COVERAGE=`. A finding is owner-only when it targets the frontmatter `title` or `description`, or a work-item line that is not a checkbox line. When every open coverage finding is owner-only and `N < QA_MAX_CYCLES`, the loop writes them to `## Amendments Needed` and takes task.381's owner-decision halt instead of 5b.
3. **Amendments record.** One line per stale promise, in the work item:
   `- AM-{n} | {criterion N or section} | says: "…" | proposed: "…" | approval: pending`.
   qa-fix writes it, the owner approves all entries in one answer, and `amendments-needed.js` reads it. Each pending entry is one MEDIUM `top_issues[]` entry with `suggested_owner: po`; a pending criterion entry grades that criterion FAIL.
4. **Closed set.** `scope the claim` and `narrow the contract`, applied to what code matches or accepts, record `Closed set:` naming the positive test samples or the list the code is built from.
5. **DoD halt.** Each DoD gap line ends with a `(file: …)` suffix. `repeat-subject.mjs --dod` reports a DoD file that a gate of this run also named, and the halt then offers the two narrowing moves.

### Important Clarifications

- **Obs #279 is partly shipped.** The re-read rule exists. This task adds the record, the proposed wording and the gate's reading of it.
- **Obs #262 offers two timings.** This task takes "once, early". See Notes.
- **Decisions the tests hold (obs #156).** The CONCERNS row (`evals/shared/tests/pr-review-loop-parity.test.mjs:798`) keeps its three asserted phrases and gains the owner-only exception. `open-coverage.js` still prints exactly one line without `--work-item` (`shared/resources/tests/open-coverage.test.mjs:503`). At the budget, loop-limit escalation still wins.

---

## 4. Scope

### In Scope

✅ The five changes above, their tests, CHANGELOG, `npm run bundle`.
✅ One sweep bullet in the conformance prompt: list every stale sentence site, one finding per line, `ref` as `path:line`.

### Out of Scope

❌ The owner-decision halt itself, `suggested_owner` routing and `--severity` (task.381).
❌ `develop-bug`'s verify loop: it has no 5c and no QA gate loop.
❌ Raising `/review-pr`'s 20-finding cap.
❌ Any change to `criteria-drift.js` or the approval rule: a criterion still changes only with `approved by <name>`.

---

## 5. Breaking Changes

No API is removed. Three pipeline behaviours change:

1. A run whose gate 1 routes to 5b dispatches one conformance review and posts its PR summary comment. **Migration Path**: none needed; the comment is updated in place by the later 5c.
2. An owner-only 5c result halts instead of entering 5b. **Migration Path**: on resume, approve or reject the listed entries.
3. A pending amendment now blocks a clean gate. **Migration Path**: set `approval: approved by <name>` and apply the wording, or delete the entry and fix the code. A work item with no section reads as before.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.388.plan.qa-loop-finds-stale-promises-early.md](task.388.plan.qa-loop-finds-stale-promises-early.md)

**Dependency**: task.381 must be merged first (owner-decision halt; `repeat-subject.mjs` edits).

### Phase 1: Amendments record and its reader (obs #279, #265) - Medium risk

- [ ] Add `shared/resources/amendments-needed.js`: `ok`, `none` or `unreadable`.
- [ ] qa-fix Step 2a: the fragment sweep runs for any fix that narrows a claim or adds an exception, approved or not, over the whole work item.
- [ ] qa-fix Steps 3 and 5: authorise the section; record hits it may not edit there, including a required exception to a criterion.
- [ ] qa-fix Step 2a: a sweeping clause is marked `built` only after the fragment search ran; an audit does not replace it.
- [ ] `qa-re-review-scope.md` states the gate rule once; `qa-task` and `qa-story` run the reader beside `criteria-drift.js`.

### Phase 2: Early conformance pass (obs #262) - Medium risk

- [ ] Loop doc: before the first 5b, when gate 1 routed there and no current report exists, run the 5c invocation (cite it, do not copy it) and pass `pr_review=`.
- [ ] Commit the report with the cycle's gate; log it in the Decisions Log; a failed review is logged and does not HALT.
- [ ] Add the sweep bullet to `pr-conformance-prompt.md`.

### Phase 3: Owner arm at 5c (obs #265) - Medium risk

- [ ] `open-coverage.js`: add `--work-item`.
- [ ] Loop doc verdict branching: the owner-only arm, the amendment entries and task.381's halt.

### Phase 4: A narrowing names its closed set (obs #276) - Low risk

- [ ] qa-fix Step 2.6: the rule and the `Closed set:` line in the fix-summary shape. A prose list of families is not a narrowing.

### Phase 5: DoD gaps reach the structural moves (obs #275) - Medium risk

- [ ] `finalise` Step 8.1: every document kind writes `- [ ]` gap lines ending in the `file:` suffix.
- [ ] `repeat-subject.mjs`: add `--dod`, for the halt and for trigger (b) after a re-entry.
- [ ] Step 7 doc: run it at the DoD-gaps halt and add the offer to the message, citing qa-fix Step 2.6.
- [ ] qa-fix Step 2.6 trigger (b): pass `--dod` when a DoD file exists.

### Phase 6: Tests, bundle and docs - Low risk

- [ ] Tests from § 8, `npm run bundle`, `npm run bundle:check`, CHANGELOG.

---

## 7. Files Summary

### Core

1. `shared/resources/amendments-needed.js` (new)
2. `shared/resources/open-coverage.js`
3. `shared/resources/repeat-subject.mjs`
4. `shared/resources/develop-pipeline-step-5-6-qa-loop.md`
5. `shared/resources/develop-pipeline-step-7-finalise.md`
6. `shared/resources/qa-re-review-scope.md`
7. `shared/resources/pr-conformance-prompt.md`
8. `skills/qa-fix/SKILL.md`
9. `skills/qa-task/SKILL.md`
10. `skills/qa-story/SKILL.md`
11. `skills/finalise/SKILL.md`

### Tests

12. `shared/resources/tests/amendments-needed.test.mjs` (new; `shared/resources/tests/*.test.mjs` glob)
13. `shared/resources/tests/open-coverage.test.mjs`
14. `evals/shared/tests/repeat-subject.test.mjs`
15. `evals/shared/tests/qa-early-conformance-wiring.test.mjs` (new; `evals/shared/tests/*.test.mjs` glob)
16. `evals/shared/tests/pr-review-loop-parity.test.mjs`
17. `tests/qa-fix-contract.test.js`, `tests/qa-fix-structural-move.test.js` (`tests/*.test.js` glob)

### Documentation and generated

18. `CHANGELOG.md`
19. `skills/*/references/` copies, via `npm run bundle`

---

## 8. Testing Strategy

### Unit Tests

- `amendments-needed.js`: no section reads `none`; a pending and an approved entry read `ok` with one pending; a line that does not parse reads `unreadable`, never `none`.
- `open-coverage.js --work-item`: a prose line, a `description` ref, a ticked checkbox line, a criterion id and a code `path:line` count as 1, 1, 0, 0 and 0.
- `repeat-subject.mjs --dod`: task.387 gate 2 with a DoD gap suffixed `tests/lib/docs-reads.js` names that file; a file no gate named gives `[]`; a gap line with no suffix is counted as unnamed.

### Integration Tests

- A wiring test runs the loop doc's blocks over fixtures: gate 1 to 5b runs the early pass; a clean gate 1 and cycle 2 do not; all-owner-only coverage halts; mixed goes to 5b.
- `qa-re-review-scope-parity.test.mjs` stays green with the gate rule stated once.

### Performance Tests

- Not applicable.

### Consumer Tests

- `npm run test:remote`.
- **Mutation list**: drop the owner arm, make `--dod` a no-op, make the reader return `none` on a bad line, remove the early-pass condition. Each turns one named test red.

---

## 9. Success Criteria

### Functional

- [ ] A gate 1 that routes to 5b gets a conformance report before qa-fix runs, and qa-fix receives it as `pr_review=` (Phase 2).
- [ ] When every open coverage finding is owner-only and cycles remain, the loop halts for the owner with each one recorded, and qa-fix is not invoked (Phase 3).
- [ ] A qa-fix that narrows or adds an exception records each line it may not edit as a pending entry, and the next gate raises each as a `po` finding (Phase 1).
- [ ] A `scope the claim` or `narrow the contract` move on matching code names its closed set in the fix summary shape (Phase 4).
- [ ] A DoD-gaps halt on a file a gate already named offers both narrowing moves (Phase 5).

### Performance

- [ ] A run gets at most one early conformance pass (Phase 2).
- [ ] A run whose gate 1 reaches 5c gets no extra review dispatch (Phase 2).

### Code Quality

- [ ] `npm run ci:fast` and `npm run bundle:check` pass.
- [ ] `npm run validate -- skills/qa-fix/`, `-- skills/qa-task/`, `-- skills/qa-story/` and `-- skills/finalise/` pass.

### Migration

- [ ] A work item without `## Amendments Needed`, and a DoD file without `file:` suffixes, are read without a halt.
- [ ] `CHANGELOG.md` names the three behaviour changes in § 5.

---

## 10. Risk Assessment

### High Risk

1. **The owner arm halts a run qa-fix could have finished.** Probability: Medium. Impact: an unattended loop stops. Mitigation: it fires only when every open coverage finding is owner-only; checkbox lines and code refs never count. Rollback: revert Phase 3.

### Medium Risk

1. **The early review adds cost and noise.** Probability: High (one dispatch on most runs). Mitigation: cycle 1 only, `--no-code`, `low` effort in lite mode; only coverage findings are worked. Rollback: revert Phase 2.
2. **An early APPROVE report satisfies a later hand-run `/finalise`.** Probability: Low. Mitigation: a later gate supersedes it (`pr-review-current.js`); Phase 2 checks what `finalise-preconditions.js` accepts.
3. **A conformance finding points at prose without `path:line`.** It is then not owner-only and goes to 5b, as today.

### Low Risk

1. **Historic DoD files carry no suffix.** The reader counts them as unnamed and says so.

---

## 11. Rollback Plan

### Immediate (< 1 hour)

- **Triggers**: runs halt on findings qa-fix can fix, or the loop doc blocks error in a live run.
- **Steps**: revert the merge commit, run `npm run bundle`, commit.
- **Validation**: `npm run test:remote` passes.

### Partial

Each phase is one commit. Phases 2, 4 and 5 revert alone. Revert Phase 3 before Phase 1.

### Forward Fix

Wording problems in the offers or the prompt bullet are fixed forward.

---

## Change Log

<!-- change-log-start -->
| Date       | Version | Description                                                        | Author      |
| ---------- | ------- | ------------------------------------------------------------------ | ----------- |
| 2026-12-29 | 1.0     | Initial draft — cut from observations #262, #265, #275, #276, #279 | create-task |
<!-- change-log-end -->

---

## Progress Tracking

- [ ] Phase 1: amendments record
- [ ] Phase 2: early conformance pass
- [ ] Phase 3: owner arm
- [ ] Phase 4: closed set
- [ ] Phase 5: DoD gaps
- [ ] Phase 6: tests, bundle, docs

---

## References

- Observation #262 — Exit conformance review first runs when no QA cycle is left to fix its findings
- Observation #265 — A coverage finding on work-item prose routes to qa-fix, which may not edit it
- Observation #275 — A DoD-halt fix skips the structural-move offer, so a regex detector was widened until the QA budget ran out
- Observation #276 — A narrowing written as prose families reopens the gap it closed
- Observation #279 — A qa-fix that adds an exception to a rule leaves the success criterion stating the old rule

---

## Notes

### Ordering

- **task.381 first** (required): this task uses its owner-decision halt and edits the same loop doc and `repeat-subject.mjs`.
- **task.378**: edits `pr-conformance-prompt.md` and `qa-fix` Step 3. The registry already puts 381 and 382 before 378; land this after 381, and merge with 378 in either order.
- **task.382** (resume contract), **task.383** (`finalise` 6c) and **task.385** (`qa-fix` Step 7) touch nearby text. Either order.

### Open question for the owner

Obs #262 allows "once early" or "whenever the next gate is the last one". This plan runs it at cycle 1: it leaves the most cycles and costs one review on most runs. The other timing costs less and leaves one cycle.

---

**Status:** Planned

**Next Steps**: run `/develop-task` after task.381 merges. QA artifacts land beside this file: `task.388.qa.{N}.*.md`, `task.388.gate.{N}.*.yml`, `task.388.bug.{N}.*.md`.
