---
id: task.393
title: "Sibling skills get the authoring checks"
type: task
description: "Give review-task, create-story, create-epic and qa-story the authoring checks that task 373 added only to create-task and qa-task, with each rule stated once in a shared resource and cited."
tags: [review-task, observation]
category: refactoring
status: planned
priority: Medium
created: 2026-12-29
updated: 2026-12-29
assignee:
estimated_effort_hours: 8
github_issue: 1114
---

# Technical Task: Sibling skills get the authoring checks

**Status:** Planned
**GitHub Issue**: [#1114](https://github.com/Gamaroff/agent-skills/issues/1114)

---

## 1. Overview

Task 373 added authoring checks to `create-task` and one grading rule to `qa-task`. The sibling skills did not get them (obs #259). This task states each rule once in a new shared resource, cites it from every skill that needs it, and turns the duplicate search into one shared engine.

**Scope**: `review-task` gets the third-copy check and the threat check. `create-story` and `review-story` get the threat question, so a story states what its guard answers. `create-story` and `create-epic` get the duplicate search and the recorded-answer check. `qa-story` gets the concealment grading rule. `create-task` and `qa-task` cite the shared text in place of their own.

**Expected outcome**: each of the five skills applies its check, and no rule is written out in two places.

---

## 2. Motivation

### Current Problems

1. `review-task` passes a plan that adds a third prose copy of a procedure, and never asks which threat a static guard answers.
2. `create-story` and `create-epic` can close a run with a question never asked, and neither searches for an existing item with the same goal before writing a new one.
3. `qa-story` has no rule for a finding that needs deliberate hiding, so it can raise a bug against a guard that only claims to catch honest mistakes.
4. Copying the text into each sibling would make three or more prose copies, which is the defect the third-copy rule itself forbids.

### Benefits

1. The checks hold wherever the same work is authored, reviewed or graded.
2. A rule is changed in one file.
3. Stories and epics stop re-deciding settled scope without saying so.
4. A guard's QA loop on a story can finish, as it now can on a task.

---

## 3. Technical Background

### Current Architecture

Read on `develop` at `40207b9c7`.

- **Where the rules live today** (all in `skills/create-task/SKILL.md` unless named):
  - threat question, `:176` (`Name the threat a static guard answers`);
  - duplicate search, `:182` (`Look for the task that already exists`), with its three choices;
  - third copy, `:663` (`A third copy of a prose procedure`);
  - recorded answers, `:910` (`Both answers are recorded`);
  - concealment grading, `skills/qa-task/SKILL.md:1288` (`A guard's stated threat grades concealment findings`).
- **Search engine**: `findOverlappingTasks` (`skills/create-task/scripts/lib.js:564`) handles tasks only. It reads frontmatter `title`, `description`, `status` and the registry title, and skips `accepted`, `cancelled` and `superseded` (`:536`).
- **create-story** asks effort (`skills/create-story/SKILL.md:412`) and tracker sync (`:433`). Nothing later checks either answer. It checks only that the story **number** is free (`:339-365`).
- **create-epic** asks **only** tracker sync (`skills/create-epic/SKILL.md:333`). It has no effort question, so obs #181 applies to it for the tracker answer alone. It has no search for an existing epic; overlap is first checked by `review-epic` (`skills/review-epic/SKILL.md:313`).
- **review-task** has 32 Step 3 checks (last at `skills/review-task/SKILL.md:1298`) and 16 Detection Rules (`:2523`). Task 377 adds check 33 and rule 17.
- **qa-story** files a bug for every HIGH or MEDIUM issue (`skills/qa-story/SKILL.md:2840`) and promotes any bug it reproduces into `top_issues[]` (step 5d, `:1382`).
- **Story and epic corpus** (main documents, named after their directory): 17 stories and 21 epics, none with a frontmatter `description:`. Command: `git ls-files 'docs/prd/**/story.*.md' | awk -F/ '{f=$NF; sub(/\.md$/,"",f); if (f==$(NF-1)) print}' | xargs grep -L '^description:' | wc -l` (and the same for `epic`). Statuses include `"✅ Accepted"`.

### Target Architecture

- **One rule document**, `shared/resources/authoring-checks.md`, with one section per rule: third prose copy, stated threat, recorded answers, existing item, concealment grading. Each skill cites a section **by fragment**, so only that file is bundled. The site keeps the trigger, its severity and what is particular to it; the rule's wording stays in the shared file.
- **One search engine**, `shared/resources/overlapping-items.js`, for `task`, `story` and `epic`. It identifies documents with `doc-id.js`, never its own id regex, and has a CLI that reads terms from a file. `findOverlappingTasks` becomes a wrapper with the same output.

| Skill | Third copy | Threat | Recorded answers | Existing item | Concealment |
| --- | --- | --- | --- | --- | --- |
| create-task | cites | cites | cites | cites | |
| review-task | new check | new check | | | |
| create-story | | new | new (effort, tracker) | new | |
| review-story | | new | | | |
| create-epic | | | new (tracker) | new | |
| qa-task | | | | | cites |
| qa-story | | | | | new |

### Important Clarifications

- **A story or epic search also matches the file-name slug.** With no `description:` in the corpus, title and description alone would match little.
- **Legacy done words count as finished for stories and epics** (`Completed`, `Done`, with any status icon stripped). Task filtering is unchanged.
- **The story search runs after the epic names the story** (create-story § 2.1), not at number allocation. No number is reserved, so none is spent.
- **Concealment grading overrides step 5d.** A reproduced concealment finding against an honest-mistakes guard does not enter `top_issues[]`.

---

## 4. Scope

### In Scope

✅ `shared/resources/authoring-checks.md` (new) and `shared/resources/overlapping-items.js` (new), with their bundled copies.
✅ SKILL.md edits to `create-task`, `review-task`, `create-story`, `review-story`, `create-epic`, `qa-task`, `qa-story`.
✅ `findOverlappingTasks` delegating to the shared engine.
✅ Tests for the engine and for the citing sites; `CHANGELOG.md`.

### Out of Scope

❌ Any other `review-story` check: it gets the threat question only (owner decision, see Notes).
❌ An effort question for `create-epic`: epics carry no effort estimate.
❌ Searching across kinds (a story against tasks), or searching document bodies.
❌ Changing what any rule says, beyond naming step 5d in the concealment rule.

The new test is a presence test. It answers **honest mistakes** (a citation dropped or a rule pasted back), not an author working against it: a paraphrased copy passes.

---

## 5. Breaking Changes

None. `findOverlappingTasks` keeps its signature, output and refusals. `create-story` and `create-epic` runs gain one search step and one check before they close.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.393.plan.sibling-skills-get-authoring-checks.md](task.393.plan.sibling-skills-get-authoring-checks.md)

### Phase 1: One canonical rule document

**Risk Level**: Low. **Files**: `shared/resources/authoring-checks.md`, `skills/create-task/SKILL.md`, `skills/qa-task/SKILL.md`.

- [ ] Write the five sections from the current `create-task` and `qa-task` text; the concealment section also names step 5d.
- [ ] Replace the five passages in `create-task` and `qa-task` with a trigger line and a fragment citation, keeping their task-only detail (amend rules, park vectors, the `--from-observation` effort form).

**Dependencies**: task 377 merged.

### Phase 2: One search engine

**Risk Level**: Medium. **Files**: `shared/resources/overlapping-items.js`, `skills/create-task/scripts/lib.js`.

- [ ] Move the search into the engine with `kind`, the per-kind finished statuses, and the slug match for stories and epics.
- [ ] Add the CLI: terms from a file it deletes, prints `{scanned, hits}`, exits 1 on a refused term or unreadable input.
- [ ] Make `findOverlappingTasks` a wrapper. Its tests and the create-task § 1 block stay unmodified.

**Dependencies**: none.

### Phase 3: create-story and create-epic

**Risk Level**: Medium. **Files**: `skills/create-story/SKILL.md`, `skills/create-epic/SKILL.md`.

- [ ] create-story § 2.1b: run the search for stories, and put the three choices to the author before Step 5.1 creates anything.
- [ ] create-epic: the same before "Discover Parent PRD" allocates `E`.
- [ ] Add the recorded-answer check before create-story § 6.4 (effort and tracker; both shown in the summary) and in create-epic "Post-Creation Validation" (tracker, where "already linked" is an answer).
- [ ] Add the terms file, and the amend or supersede edit, to each skill's Allowed writes.

**Dependencies**: Phases 1 and 2.

### Phase 4: review-task, the story threat question, and qa-story

**Risk Level**: Low. **Files**: `skills/review-task/SKILL.md`, `skills/create-story/SKILL.md`, `skills/review-story/SKILL.md`, `skills/qa-story/SKILL.md`.

- [ ] review-task: two Step 3 checks under the next free numbers (34 and 35 after task 377): third copy (**Critical**) and unstated threat (**Important**, asked of the author, never guessed). Add their ❌ lines, Issues to Flag entries and Detection Rules.
- [ ] create-story and review-story: when a story's deliverable is a static check over author-controlled text, ask which threat it answers and write the answer into the story; review-story reports a missing one as **Important**.
- [ ] qa-story: the concealment rule under "When to Create Bug Reports", cited again at step 5d.

**Dependencies**: Phase 1; task 377 merged.

### Phase 5: Tests, bundle, changelog

**Risk Level**: Low.

- [ ] Add the two test files (Section 8) and mutation-prove them.
- [ ] `npm run bundle`, commit the copies, add the `CHANGELOG.md` entry (task 393, obs #259).

**Dependencies**: Phases 1 to 4.

---

## 7. Files Summary

### Files to Create

1. `shared/resources/authoring-checks.md`
2. `shared/resources/overlapping-items.js`
3. `shared/resources/tests/overlapping-items.test.mjs` (glob `shared/resources/tests/*.test.mjs`)
4. `tests/authoring-checks-sites.test.js` (glob `tests/*.test.js`)

### Files to Modify

5. `skills/create-task/SKILL.md`
6. `skills/create-task/scripts/lib.js`
7. `skills/create-story/SKILL.md`
8. `skills/create-epic/SKILL.md`
9. `skills/review-task/SKILL.md`
10. `skills/qa-story/SKILL.md`
11. `skills/qa-task/SKILL.md`
12. `skills/review-story/SKILL.md`
13. `CHANGELOG.md`

### Files Regenerated

14. `skills/{create-task,review-task,create-story,review-story,create-epic,qa-story,qa-task}/references/` copies, by `npm run bundle`.

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

`shared/resources/tests/overlapping-items.test.mjs`, over a scratch tree removed in `t.after`:

- [ ] Each kind lists an open match and skips finished ones, including `"✅ Accepted"` and `Done` for a story or epic.
- [ ] A story with no `description:` matches by slug. Review and plan artifacts are never listed.
- [ ] A missing root returns `scanned: 0`. An empty term list, or a term holding `'`, is refused.

### Integration Tests

`tests/authoring-checks-sites.test.js`:

- [ ] Every "cites" and "new" cell of the Section 3 table has a citation in that skill's SKILL.md, and every cited anchor is a heading in the rule document. A floor asserts the number of cells.
- [ ] One marker sentence per rule appears in the rule document and in no SKILL.md.
- [ ] The create-story and create-epic search blocks are extracted and run against a scratch PRD tree; a term holding `'` executes nothing.

### Mutation Proof

Record in the QA report, naming the red test: drop one citation; paste a marker sentence into a SKILL.md; remove the status-icon strip; remove the slug match.

### Consumer Tests

`skills/create-task/tests/overlapping-tasks.test.js` and the `tests/review-*.test.js` suites pass unmodified. Run with `npm run test:remote`.

### Performance Tests

None. The task search does the same reads as before.

---

## 9. Success Criteria

### Functional

- [ ] review-task states a Critical third-copy check and an Important unstated-threat check, each citing the rule document.
- [ ] create-story and review-story ask which threat a story's static guard answers, and the answer is written into the story.
- [ ] create-story and create-epic search for an existing item before writing one, and state the three choices by citation.
- [ ] create-story checks both answers and create-epic checks the tracker answer before closing the run.
- [ ] qa-story grades a concealment finding by the stated threat, including at step 5d.
- [ ] Each rule's wording appears only in the rule document, held by the sites test.

### Performance

- [ ] No new dependency in `package.json`.
- [ ] No pipeline gains a tracker or network call.

### Code Quality

- [ ] `npm run validate -- skills/create-task/`, `npm run validate -- skills/review-task/`, `npm run validate -- skills/create-story/`, `npm run validate -- skills/review-story/`, `npm run validate -- skills/create-epic/`, `npm run validate -- skills/qa-story/` and `npm run validate -- skills/qa-task/` each exit 0.
- [ ] `npm run bundle:check` and `npm run test:remote` pass, and `overlapping-tasks.test.js` is unmodified.

### Migration

- [ ] `CHANGELOG.md` names task 393 and obs #259.
- [ ] The bundled copies are committed.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

**1. A cited rule is not read**
- **Risk**: the skill sees a citation and skips the rule. **Probability**: Medium. **Impact**: Major.
- **Mitigation**: each site states the trigger and says to read the section before acting.

**2. The engine move changes task results**
- **Risk**: a task stops being listed. **Probability**: Low. **Impact**: Major.
- **Mitigation**: the existing tests stay unmodified and green.

### Low Risk Areas

**1. Search noise** on short terms: the choices include "confirm distinct", so a false match costs one answer.

---

## 11. Rollback Plan

**Immediate (under 1 hour)**: revert the merge commit and run `npm run bundle`. No data or state changes.

**Partial**: revert Phase 3 or 4 alone; Phases 1 and 2 stand without them.

**Forward fix**: narrow a trigger that fires on real reviews.

**Triggers**: Critical: a skill fails validation, or `create-task`'s search returns different results. Non-critical: an over-firing check.

---

<!-- change-log-start -->
## Change Log

| Date       | Version | Description                          | Author      |
| ---------- | ------- | ------------------------------------ | ----------- |
| 2026-12-29 | 1.0     | Initial draft — cut from observation #259 | create-task |
| 2026-12-29 | 1.1     | Owner decision: create-story and review-story ask a story guard's threat | create-task |
<!-- change-log-end -->

---

## Progress Tracking

- [ ] Phase 1: One canonical rule document
- [ ] Phase 2: One search engine
- [ ] Phase 3: create-story and create-epic
- [ ] Phase 4: review-task and qa-story
- [ ] Phase 5: Tests, bundle, changelog

---

## References

- Observation #259 — Task 373 leaves sibling skills without its new authoring checks
- Observations #181, #204, #215, #219 (actioned by task 373), for context
- [Task 373](../task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.create-task-checks-what-it-asks-and-what-already-exists.md)

---

## Notes

- **Ordering**: **task 377 must merge first.** It adds review-task check 33 and Detection Rule 17, rewrites parts of the same file, and adds an item to create-task § 3.5.
- Tasks 378 and 381 also edit `qa-story` and `qa-task`, in other sections. No fixed order; the later one merges `develop` and re-runs `npm run bundle`.
- **Owner decision (2026-12-29)**: `create-story` and `review-story` ask which threat a story's static guard answers. Without the question the `qa-story` rule would rarely have an answer to grade by. This goes beyond obs #259.
- QA report: `task.393.qa.{N}.sibling-skills-get-authoring-checks.md`; bugs: `task.393.bug.{N}.{name}.md`; gate: `task.393.gate.{N}.sibling-skills-get-authoring-checks.yml`, all in this directory.
