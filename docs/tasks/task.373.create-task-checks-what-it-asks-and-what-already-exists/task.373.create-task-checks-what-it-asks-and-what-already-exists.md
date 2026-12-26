---
id: task.373
title: "create-task checks what it asks and what already exists"
type: task
description: "Give create-task six authoring checks it lacks: a per-task seed for a split observation run, an effort signal that ignores the template's own text, a recorded answer for the effort and tracker questions, a search for a task that already covers the goal, a Critical item for a third prose copy of a procedure, and a stated threat for a static guard."
tags: [create-task, observation]
category: refactoring
status: accepted
priority: Medium
created: 2026-12-15
updated: 2026-12-26
completed_date: 2026-12-26
pr_number: 1100
assignee:
estimated_effort_hours: 16
github_issue: 1088
---

# Technical Task: create-task checks what it asks and what already exists

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.373.review.1.create-task-checks-what-it-asks-and-what-already-exists.md` implemented 2026-12-26
**GitHub Issue**: [#1088](https://github.com/Gamaroff/agent-skills/issues/1088)

---

## 1. Overview

`create-task` writes a task document from an interactive brief or from observation-log entries. Six
observations (#180, #181, #204, #215, #219, #241) each found a place where it writes something it
never checked: an observation run split into several tasks parks every entry on the first task, the
effort rubric scores the template's own headings, the effort and tracker answers can be skipped, an
existing task for the same goal goes unnoticed, a third prose copy of a procedure passes § 3.5, and a
static guard reaches QA with no stated threat. This task adds one check for each, in the skill and,
where the check can be code, in `scripts/lib.js`.

**Scope**: `skills/create-task/SKILL.md` (§ 1, § 1.1, § 1.2, § 3.5, § 5), `skills/create-task/scripts/lib.js`
(two new pure functions), `shared/resources/effort-estimation-rubric.md` (plus its four regenerated
copies), one paragraph in `skills/qa-task/SKILL.md`, and the tests that hold each change.

**Expected outcome**: a split `--from-observation` run parks each entry on its own task; the empty task
and story templates score `has_integration = false`; § 5 refuses to write a registry row while either
answer is missing; § 1 lists every open task that already covers the brief before a number is
allocated; § 3.5 stops a plan that would restate a procedure already written twice; and a static guard
over author-controlled text names its threat before QA starts.

**Key deliverables**:

1. `planSeedRuns` and `findOverlappingTasks` in `scripts/lib.js`, each with unit tests.
2. The rubric's `has_integration` rule restated so that template text never fires it, with a test over
   both templates.
3. Four SKILL.md changes (§ 1, § 1.1/1.2, § 3.5, § 5) and one qa-task paragraph.

---

## 2. Motivation

### Current Problems

1. **A split observation run parks every entry on the first task (obs #241).** § 1.1 step 3 says to call
   `seedFromObservations` once, with every selected entry. The function takes one `taskId` and writes it
   into every `park` vector (`skills/create-task/scripts/lib.js:445`, `` `task.${taskId} merged to develop` ``).
   When § 1.2 splits the run into N > 1 tasks, the rule as written parks every entry on the first task. On
   2026-12-08 a session cut observations #239 and #240 into tasks 358 and 359 and avoided it only by
   seeding once per task by hand. The 2026-12-15 observation review had to tell 13 parallel runs to use
   separate `--from-observation` calls for the same reason.
2. **The effort rubric scores the template (obs #180).** `has_integration` is true when the body mentions
   any of six keywords (`shared/resources/effort-estimation-rubric.md:29`). Six lines of the empty task
   template match them (`skills/create-task/resources/task-template.md:120, 210, 216, 264, 282, 285`),
   including the headings `### Integration Tests` and `### Migration`. On tasks 321, 322 and 323 the only hit was
   `### Migration`, and on task 362 the only hits were `### Integration Tests` and `### Migration`. Each adds
   2 hours, which moved tasks 321 to 323 from 8h to 16h. The story template's fixed `template:` text matches as
   well (`skills/create-story/resources/story-template.yaml:265`, "Integration tests passing"), though no committed
   story carries it today: `git ls-files 'docs/**/story.*.md' | xargs grep -li 'integration tests passing\|integration points'`
   returned 0 of 124 at `7a6a97d2b`. Excluding it is preventive.
3. **The effort and tracker questions have no check at the write (obs #181).** Task 324's document,
   carrying `estimated_effort_hours: 8`, and its registry row were committed before § 4.4 and § 4.5 were
   asked. A reviewer noticed, and commit `818f67a6a` added both answers later. § 3's checklist runs before
   the document exists, and § 5 does not ask whether the two questions were answered.
4. **No step looks for the task that already exists (obs #219).** On 2026-11-30 a re-pasted consumer
   brief reached the registry read (next number 341) with no check for task 335, which was planned
   for the same goal and whose decision 2 the new brief contradicted. `scanExistingTaskIds`
   (`lib.js:82`) and `assertUniqueTaskId` (`lib.js:100`) compare task **numbers**, not goals. The
   observation log's `possible-duplicate` (`shared/resources/observation-log.js:909`) guards observation
   entries, not tasks.
5. **§ 3.5 has no item for a third prose copy (obs #204).** Task 335 passed every § 3.5 Critical item and
   still planned a third copy of the roadmap-tick edit. "Wheel reinvention" (`skills/create-task/SKILL.md:558`)
   asks about existing code, not about a procedure that SKILL.md prose already carries in two places.
6. **A static guard reaches QA with no stated threat (obs #215).** Task 324's `check-ci-skip.mjs` took 10
   QA cycles. Cycles 5 to 8 each found a new way for an author to hide a change. The loop converged only when
   the claim was narrowed to honest wiring mistakes
   (`docs/tasks/task.324.ci-skip-exclusions-and-guard/sprint-review-summary.md:51`). create-task never asks
   which threat a guard over author-controlled text answers, and qa-task has no rule for grading a concealment
   finding against that answer.

### Benefits of the Checks

1. **Each observation is parked on the task that fixes it**: a split run no longer parks entries on a task that
   never addresses them, where they would read as resolved when that task merges.
2. **Effort estimates come from the author's content**: a template-only keyword no longer adds 2 hours to every
   task (on tasks 321 to 323 it moved each snapped estimate from 8h to 16h).
3. **No registry row without both answers**: the skipped-question repair commits (task 324) are not needed.
4. **Settled decisions are not re-decided silently**: a brief that matches an open task stops for the author's
   choice before a number is spent.
5. **Prose duplication is counted like code duplication**: the third copy is extracted before it is planned.
6. **A guard's QA loop has a finish line**: concealment findings against an honest-mistakes guard become stated
   limits, not new cycles.

---

## 3. Technical Background

### Current Architecture

**Components** (each cited from develop at `7a6a97d2b`):

- **Seed** (`skills/create-task/scripts/lib.js:339`, `function seedFromObservations(entries, { taskId } = {})`):
  validates each entry, then returns `ids`, `title`, `description`, `tags`, `references`, `changeLogDescription`
  and one `park` vector per id. Every vector names the same `taskId` (`lib.js:445`).
- **Seed block** (`skills/create-task/SKILL.md:216`, "calls `seedFromObservations` **once**, with every selected
  entry"): a fenced bash block with two slots, `TASK_ID='{next-task-number}'` and `OBS_IDS='{observation-ids}'`.
  Each slot may hold only digits, commas and spaces, which is the block's injection guard.
- **Seed-block tests**: `skills/create-task/tests/seed-step-block.test.js:142` asserts the block "seeds two entries
  in ONE call, with the task id in every park vector". `seed-step-block.test.js:75-84` requires **exactly one**
  bash block in SKILL.md that calls `seedFromObservations`. `skills/create-task/tests/seed-block-probe.js:46`
  hard-codes the two-slot literal.
- **Multi-task path** (`SKILL.md:304`, "Multi-task path: allocate once, write in parallel, register once"):
  pre-allocates the number range but says nothing about seeding.
- **Rubric** (`shared/resources/effort-estimation-rubric.md:29`): `has_integration` keyword scan. Bundled copies,
  regenerated by `npm run bundle`, are in `skills/{create-story,create-task,review-story,review-task}/references/`.
- **Number identity** (`lib.js:82` `scanExistingTaskIds`, `lib.js:100` `assertUniqueTaskId`): both compare numbers.
- **§ 4.4 in `--from-observation` mode** (`SKILL.md:696`): writes the rubric value without asking and reports it.
- **§ 5** (`SKILL.md:793`): lists the document, plan, preflight, park and sprint-status steps. It has no answer check.
- **qa-task Step 9** (`skills/qa-task/SKILL.md:1267`, "Document Issues"): every HIGH or MEDIUM finding becomes a bug
  report. It does not consult a stated threat.

### Target Architecture

- **Seed (obs #241)**: § 1.1 decides the task count (§ 1.2) **before** step 3. Step 3 runs the block **once per task**,
  each run with that task's number and only its own ids. A new `planSeedRuns(selectedIds, groups)` in `lib.js` takes
  the split as `[{ taskId, ids }]` and returns the per-task `{ TASK_ID, OBS_IDS }` slot values. It refuses an id that
  no group carries, an id in two groups, a group id that was not selected, a repeated or non-integer `taskId`, and an
  empty group. With one group it returns the one run the block makes today.
- **Rubric (obs #180)**: `has_integration` counts a keyword only on a line that is **not a heading** and does **not
  occur verbatim** in the document's own template: `task-template.md` for a task, the story template's `template:`
  text for a story. The rubric names both template files and the rule's reason.
- **§ 5 (obs #181)**: a new first step, before any registry row. The effort answer must be recorded as one of: a value
  the author chose at § 4.4, the rubric value written and reported under `--from-observation`, or "skipped by the user".
  The tracker answer must be recorded as an issue key or "skipped by the user". A missing answer sends the run back to
  § 4.4 or § 4.5.
- **§ 1 duplicate check (obs #219)**: a new step before the task number is read. The author gives the brief's key terms
  (config keys, engine names, skill names, file names). `findOverlappingTasks({ terms, tasksRoot, registryText })` in
  `lib.js` reads every main task document's frontmatter `title`, `description` and `status` under `docs/tasks/`, and
  each registry row's title. It returns every task whose status is not terminal (`accepted`, `cancelled` or `superseded`) and whose text
  contains a term (case-insensitive). It sits **beside** `scanExistingTaskIds`, which answers "is this number taken",
  not "is this goal taken". It reads the documents and not only the registry, because during a parallel batch the
  sibling documents exist before their rows (§ 1.2, "One registry pass, at the end"). For each match the skill offers
  three choices: amend that task (default), supersede it, or confirm the new task is distinct. When the brief
  contradicts a decision recorded in the match, the skill names that decision. "Supersede it" follows the status lifecycle
  (`shared/resources/document-status-lifecycle.md`): on the author's choice the old task gets `status: superseded`,
  `superseded_by:` and the "Superseded by X" banner.
- **§ 3.5 (obs #204)**: a new Critical item, "A third copy of a prose procedure". When a phase tells a SKILL.md to
  perform an edit or sequence, grep `skills/*/SKILL.md` and `shared/resources/*.md` for the instruction's key phrases
  and count the copies. At two existing copies the plan extracts the procedure into one engine or cites one canonical
  copy, cut as its own primitive task ahead of this one (§ 1.2's primitive → migration seam). A variant that cannot cite
  forces the extraction.
- **Threat question (obs #215)**: in § 1, and in § 1.1 step 4's list of questions still open. When the deliverable is a
  static check over text its author controls (a linter, a wiring guard, a policy reader), ask whether it answers honest
  mistakes or an author working against it. Write the answer into the Overview's expected outcome, and into Scope with
  the out-of-scope list. **qa-task Step 9** gains one rule: when the task document states that a guard answers honest
  mistakes, a finding that needs deliberate concealment is recorded under the QA report's Recommendations as a limit to
  list. It gets no bug file and does not count toward the gate verdict.

### Important Clarifications

- **Remedy narrowed for obs #241 (obs #156 check).** The observation also proposed letting `seedFromObservations` accept
  a `{ id → taskId }` map. That is not taken. A map would need `:` or `=` in the slot, which breaks the digits, commas and
  spaces rule that guards the single-quoted slot. It would also change the block the three test sites above hold. The
  "one call" rule is restated as **one call per destination task**. A run with one task still makes exactly one call, so
  `seed-step-block.test.js:142`, the one-block extractor and the two-slot probe stay as they are.
- **Remedy narrowed for obs #181.** The observation says "a value written with no question asked is a failed step".
  `SKILL.md:696` deliberately writes the rubric value unasked in `--from-observation` mode. The recorded-answer rule
  accepts that value as recorded when it was reported.
- **Remedy widened for obs #180.** The observation proposed excluding headings or naming the `### Migration` heading.
  Neither is enough. Non-heading template lines match too (`task-template.md:216, 264, 285`; `story-template.yaml:265`, a `template:`
  line no committed story carries yet).
  The rule therefore excludes template-verbatim lines as well as headings. A filled `**Migration Path**:` line is the
  author's text and still counts.
- **Obs #204's quoted copies are historical.** `skills/develop-next/SKILL.md:710-711` and `skills/develop-batch/SKILL.md:654-655`
  no longer carry the tick prose: task 337's `roadmap-tick.js` replaced it (`skills/develop-batch/SKILL.md:683`). The
  observation's grep returns nothing at HEAD. The § 3.5 gap itself is unchanged.
- **The seed fix stays in create-task.** Only `create-task` has `--from-observation` (`grep -l -- "--from-observation" skills/*/SKILL.md`),
  so create-story and create-epic have no seed to fix.
- **Population for the duplicate check (obs #122).** `git ls-files 'docs/tasks/task.*/task.*.md'`, keeping only the files
  named after their directory, gave 372 main task documents at `7a6a97d2b`. 338 carry a frontmatter `description:`.
  The registry title covers the other 34.

```mermaid
flowchart TD
  A["--from-observation ids"] --> B{"§ 1.2: how many tasks?"}
  B -->|"1"| C["one seed run: TASK_ID = N, every id"]
  B -->|"k > 1"| D["planSeedRuns(ids, groups)"]
  D -->|"refuses a gap, overlap or stray id"| E["stop and name it"]
  D -->|"ok"| F["one seed run per task, each with its own ids"]
  C --> G["park vectors name task N"]
  F --> H["each task's vectors name that task"]
```

---

## 4. Scope

### In Scope

✅ **create-task SKILL.md**: § 1 (duplicate check, threat question), § 1.1 (count before seed, per-task seed, threat
question in step 4), § 1.2 (multi-task path seeds per task), § 3.5 (third-copy Critical item), § 5 (recorded-answer step)
✅ **create-task scripts/lib.js**: `planSeedRuns` and `findOverlappingTasks`, exported
✅ **Effort rubric**: `shared/resources/effort-estimation-rubric.md`, and its four copies regenerated by `npm run bundle`
✅ **qa-task SKILL.md Step 9**: the threat-graded concealment rule
✅ **create-story SKILL.md**: its effort step points at the rubric's counted-lines rule instead of restating it (added in QA)
✅ **Tests** for the two functions, for per-task seed runs through the existing seed-block harness, and for the rubric over both templates

### Out of Scope

❌ **review-task mirrors of the new § 3.5 item (obs #204) and of the threat question (obs #215).** Both observations name
review-task as having the same gap. Parking all six entries on this task closes them when it merges, so these remainders need
a carrier observation or a scope change. That is the author's call; see Notes.
❌ **create-story and create-epic siblings of the recorded-answer rule (obs #181) and the duplicate check (obs #219).** Same
treatment as above.
❌ **A runnable effort-rubric engine.** The rubric stays prose that the agent applies. This task fixes the rule and tests it
over the templates; scoring every signal in code is a separate task.
❌ **Changing `seedFromObservations`' signature.** See Important Clarifications.

---

## 5. Breaking Changes

None. The API stays stable. `seedFromObservations` keeps its signature and output. The two new `lib.js` functions are additive.
The rubric change lowers some estimates. An existing `estimated_effort_hours` is never rewritten, and review-task/review-story
may now flag an old estimate as stale, which is advisory only.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.373.plan.create-task-checks-what-it-asks-and-what-already-exists.md](task.373.plan.create-task-checks-what-it-asks-and-what-already-exists.md)

### Phase 1: Per-task seed for a split run (obs #241)

**Risk Level**: Medium

**Files**:
- `skills/create-task/scripts/lib.js`
- `skills/create-task/SKILL.md` (§ 1.1 steps 2 to 3, § 1.2 multi-task path)
- `skills/create-task/tests/from-observation.test.js`, `skills/create-task/tests/seed-step-block.test.js`

**Changes**:
- [x] Add `planSeedRuns(selectedIds, groups)` and export it. It refuses each partition defect listed in Target Architecture,
  naming the id or task.
- [x] Insert a step between § 1.1 steps 2 and 3: decide the count by § 1.2's splitting test now. For k > 1, reserve the range
  (§ 1.2) and run `planSeedRuns` before any seed.
- [x] Restate step 3's "once" as one call per destination task, each with that task's own ids, and point § 1.2's multi-task
  path at it. The seed block itself is unchanged.
- [x] Unit tests for every refusal and for the one-group case. Add a seed-block test that runs the existing block twice with
  disjoint ids and two task numbers, and asserts each run's park vectors name only its own task.
- [x] The `planSeedRuns` block takes the selection and the split from a JSON file written with the file tool (under
  `.claude/state/`), never from text substituted into the shell. A test extracts that block from SKILL.md and runs it, once
  on a good split and once on an overlapping one.

**Dependencies**: None

---

### Phase 2: Effort signal ignores template text (obs #180)

**Risk Level**: Low

**Files**:
- `shared/resources/effort-estimation-rubric.md`
- `skills/{create-story,create-task,review-story,review-task}/references/effort-estimation-rubric.md` (generated)
- `tests/effort-rubric-template-signal.test.js` (new)

**Changes**:
- [x] Restate the `has_integration` row: count a keyword only on a non-heading line that does not occur verbatim in the
  document's template. Lines are compared trimmed and with a ticked checkbox (`- [x]`) read as unticked (`- [ ]`), so that
  ticking a template criterion does not make it the author's text. Name both template paths and the principle (a word the
  template always contains carries no information). The test covers a ticked template line. The rubric is bundled into four
  skills, so it names each template by its installed path (`.agents/skills/create-task/resources/task-template.md`,
  `.agents/skills/create-story/resources/story-template.yaml`); where that file is not installed, only headings are excluded.
- [x] Run `npm run bundle` and commit the four regenerated copies.
- [x] Add the test (Testing Strategy).

**Dependencies**: None

---

### Phase 3: Look for the task that already exists (obs #219)

**Risk Level**: Medium

**Files**:
- `skills/create-task/scripts/lib.js`
- `skills/create-task/SKILL.md` (§ 1, before **Task ID**)
- `skills/create-task/tests/overlapping-tasks.test.js` (new)

**Changes**:
- [x] Add `findOverlappingTasks({ terms, tasksRoot, registryText })` and export it. Each match returns
  `{ id, title, status, path, matched }`. It refuses an empty term list and any term outside `[A-Za-z0-9._/-]`.
- [x] Add § 1 step "Look for the task that already exists": a runnable block, the three choices, and the rule to name a
  contradicted decision. Run it in `--from-observation` mode too, with terms from the entries' skill names and identifiers.
  In that mode it runs after § 1.1 step 2 (the entries are selected) and before any task number is read or reserved.
  Entries whose match the author chooses to amend are parked on that task, and it takes no new number.
- [x] The block reads the terms from a file written with the file tool (one term per line, under `.claude/state/`), never
  from text substituted into the shell: a term holding `'` would end the quoting before the function could refuse it. A test
  extracts the block from SKILL.md and runs it, including a term holding `'`, which must be refused and execute nothing.
- [x] Tests (Testing Strategy).

**Dependencies**: None

---

### Phase 4: Authoring rules in SKILL.md and qa-task (obs #181, #204, #215)

**Risk Level**: Low

**Files**:
- `skills/create-task/SKILL.md` (§ 1, § 1.1 step 4, § 3.5, § 5)
- `skills/qa-task/SKILL.md` (Step 9)

**Changes**:
- [x] § 5: add the recorded-answer step before the registry row, with the three accepted effort forms and the two tracker forms.
- [x] § 3.5: add the Critical item "A third copy of a prose procedure (obs #204)", with the grep, the two-copy threshold and the
  primitive-task cut.
- [x] § 1 and § 1.1 step 4: add the threat question and where the answer is written.
- [x] qa-task Step 9: add the concealment-against-honest-mistakes rule.
- [x] `CHANGELOG.md` entry naming all six observations.

**Dependencies**: Phases 1 and 3 (the § 1 and § 1.1 text is edited in the same places)

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/create-task/scripts/lib.js` - add `planSeedRuns` and `findOverlappingTasks`
2. ✅ `skills/create-task/SKILL.md` - § 1, § 1.1, § 1.2, § 3.5 and § 5 changes
3. ✅ `shared/resources/effort-estimation-rubric.md` - `has_integration` rule
4. ✅ `skills/qa-task/SKILL.md` - Step 9 threat-graded rule
   - ✅ `skills/create-story/SKILL.md` - effort step points at the rubric (added in QA)

### Files Regenerated (not hand-edited)

5. ✅ `skills/create-story/references/effort-estimation-rubric.md`
6. ✅ `skills/create-task/references/effort-estimation-rubric.md`
7. ✅ `skills/review-story/references/effort-estimation-rubric.md`
8. ✅ `skills/review-task/references/effort-estimation-rubric.md`

### Files to Modify (Tests)

9. ✅ `skills/create-task/tests/from-observation.test.js` - `planSeedRuns` unit tests
10. ✅ `skills/create-task/tests/seed-step-block.test.js` - two-run split test
11. ✅ `skills/create-task/tests/overlapping-tasks.test.js` (new) - `findOverlappingTasks`
12. ✅ `tests/effort-rubric-template-signal.test.js` (new) - rubric over both templates

All four test paths are inside existing `test:suite` globs (`skills/create-task/tests/*.test.js`, `tests/*.test.js`).

### Files to Modify (Documentation)

13. ✅ `CHANGELOG.md` - one entry

---

## 8. Testing Strategy

### Unit Tests

**Scope**: the two new `lib.js` functions.

**Actions**:
- [ ] `planSeedRuns`: one group returns one run carrying every id. Two groups return two runs with disjoint `OBS_IDS`. It
  refuses an id in no group, an id in two groups, a stray id, a repeated `taskId`, a non-integer `taskId` and an empty group.
  Each refusal names the offending id or task.
- [ ] `findOverlappingTasks` over a scratch `docs/tasks/` tree (removed in `t.after`):
  - a `planned` document whose description holds the term is listed;
  - an `accepted` one, a `cancelled` one and a `superseded` one are not;
  - a document with no `description:` is matched through its registry row's title;
  - a document with no registry row (a parallel-batch sibling) is still listed;
  - matching is case-insensitive;
  - an empty term list and a term holding `'` or `$` are refused.

**Command**: `node --test skills/create-task/tests/`

### Integration Tests

**Scope**: the seed block as SKILL.md ships it, run through the existing harness.

**Actions**:
- [ ] Run the extracted block twice, as `TASK_ID=9001` with `OBS_IDS=1` and as `TASK_ID=9002` with `OBS_IDS=2`. Assert each
  run's park vectors name only `task.9001` or only `task.9002`. The existing one-call test (`seed-step-block.test.js:142`)
  stays unchanged and green.
- [ ] Rubric test (`tests/effort-rubric-template-signal.test.js`):
  - read the keyword list from the rubric's `has_integration` row, so the test never restates it;
  - apply the stated rule to the empty `task-template.md` and to the story template's `template:` text, and assert no hit;
  - non-vacuity: assert the same keywords **without** the exclusion hit both templates at least once;
  - assert tasks 321, 322 and 323 score false under the rule;
  - control: a body with "webhook" in a sentence scores true.

### Mutation Proof

- Make `planSeedRuns` accept an id in two groups → the overlap refusal test goes red.
- Drop the status filter in `findOverlappingTasks` → the accepted, cancelled and superseded cases go red.
- Read only the registry in `findOverlappingTasks` → the parallel-sibling case goes red.
- Remove the template-verbatim clause from the test's rule → the empty-template assertion goes red.

### Consumer Tests

**Scope**: the existing create-task and seed suites stay green, including `seed-step-block.test.js:142` and the probe at
`seed-block-probe.js:46`.

**Command**: `npm run test:remote`

---

## 9. Success Criteria

### Functional

- [x] `planSeedRuns` returns one run per task with disjoint ids, and refuses each partition defect listed in Target Architecture (Phase 1 adds the function).
- [x] The two new SKILL.md bash blocks (seed split, duplicate check) read their input from a file, and a test extracts and runs each one.
- [x] Two runs of the shipped seed block with disjoint ids produce park vectors that name only their own task.
- [x] Under the restated `has_integration` rule, the empty task template, the story template's fixed text and tasks 321, 322 and 323 all score false, and a body with "webhook" in a sentence scores true.
- [x] `findOverlappingTasks` lists a task in a non-terminal status matched by description, by registry title, or by a document with no registry row, and never lists an accepted, cancelled or superseded one.
- [x] create-task § 5 states the recorded-answer step before the registry row, and accepts the `--from-observation` reported rubric value.
- [x] create-task § 3.5 carries the third-copy Critical item, and § 1 and § 1.1 step 4 carry the threat question.
- [x] `skills/qa-task/SKILL.md` Step 9 states that a concealment finding against a stated honest-mistakes guard is recorded under the QA report's Recommendations as a limit, gets no bug file and does not count toward the gate verdict.

### Performance

- [x] `findOverlappingTasks` over the full `docs/tasks/` tree (386 documents on 2026-12-26) finishes in under 2 s, by the median of five runs on the laptop at the PR head, recorded in the QA report with `uptime` beside each run. Command, from the repository root: `time command node -e 'require("./skills/create-task/scripts/lib.js").findOverlappingTasks({terms:["create-task"],tasksRoot:"docs/tasks",registryText:require("fs").readFileSync("docs/tasks/task-registry.md","utf8")})'`.
- [x] No new dependency is added to `package.json`.

### Code Quality

- [x] `npm run test:remote` passes, with the Mutation Proof list recorded in the QA report, naming the test that went red for each mutation.
- [x] `npm run bundle:check` passes with the four regenerated rubric copies committed.
- [x] `npm run validate -- skills/create-task/` and `npm run validate -- skills/qa-task/` pass.

### Migration

- [x] `CHANGELOG.md` names observations #180, #181, #204, #215, #219 and #241.
- [x] The PR changes no `estimated_effort_hours` line in another task's document: `git diff origin/develop...HEAD -- docs/tasks ':!docs/tasks/task.373.*' | grep -c '^[-+]estimated_effort_hours'` prints `0`, and the QA report records the command and its output.

---

## 10. Risk Assessment

### High Risk Areas

**1. The duplicate check stops every run with noise**
- **Risk**: a skill-name term such as `create-task` matches every open create-task task, and the author learns to wave the list away.
- **Probability**: Medium
- **Impact**: Major
- **Mitigation**: it lists only tasks in a non-terminal status (14 of 386 task documents on 2026-12-26), and the step asks for specific terms first (config keys, engine names) and skill names last.
- **Rollback**: revert Phase 3's SKILL.md step; the `lib.js` function stays unused.

### Medium Risk Areas

**1. Editing § 1.1 breaks the seed-block harness**
- **Risk**: a second bash block mentioning `seedFromObservations`, or a change to the two slot lines, fails the one-block extractor or the probe.
- **Probability**: Medium
- **Impact**: Major
- **Mitigation**: the block is not edited. `planSeedRuns` runs in its own block, which never names `seedFromObservations`. Keep that name out of prose code spans inside fenced bash.
- **Rollback**: revert Phase 1.

**2. The rubric rule is prose the agent applies**
- **Risk**: the test proves the rule as the test implements it, not as an agent applies it.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: the test reads the keyword list from the rubric file. A runnable engine is a stated out-of-scope follow-up.
- **Rollback**: revert the rubric row; the copies regenerate.

### Low Risk Areas

**1. Effort estimates drop on new documents**
- **Risk**: review-task/review-story may flag an existing estimate as stale.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: those checks are advisory and never block.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- A `--from-observation` run parks an entry on a task other than its own.
- The seed-block suite fails on develop after merge.

**Steps**:
1. `git revert` the merge commit.
2. Run `npm run bundle` and confirm the rubric copies match the reverted source.
3. Re-run `node --test skills/create-task/tests/`.

**Verification**: the seed-block and from-observation suites pass, and `npm run bundle:check` is clean.

---

### Partial Rollback (1-2 hours)

**When to Use**: one phase misbehaves and the others hold. For example, the duplicate check is too noisy (Phase 3) but the seed fix is sound.

**Steps**:
1. Revert that phase's commit only. The phases touch separate SKILL.md sections, except Phase 4's § 1 text, which sits beside Phase 3's.
2. Re-run the create-task suites.

---

### Forward Fix (< 4 hours)

**When to Use**: a refusal message is unclear, or a rubric example needs a worked row.

**Approach**: edit the message or the example in place; no revert.

---

### Rollback Triggers

**Critical (Immediate Rollback)**:
- An entry parked on the wrong task.
- `bundle:check` red on develop.

**Non-Critical (Forward Fix)**:
- An overlap list the author finds noisy.
- A refusal message that names the wrong field.

---

## Implementation Summary

**Completion Date**: 2026-12-26

**Summary**: all four phases are implemented. Two new functions in `skills/create-task/scripts/lib.js` hold the per-task
seed split and the existing-task search; the other four checks are rule text.

**Approach**:

1. `planSeedRuns` and § 1.1 steps 2a and 2b. The seed block itself is unchanged.
2. The `has_integration` rule, and the four regenerated rubric copies.
3. `findOverlappingTasks` and the § 1 check, run from a terms file.
4. § 3.5, § 5, the threat question, the qa-task Step 9 rule and the CHANGELOG entry.

**Testing Results**: `npm run test:remote`: 10,012 tests, 10,009 pass, 0 fail, 3 skipped. The rubric test was tightened
after that run (it now reads the template paths from the rubric) and passes 4 of 4 on its own. Each of the four Mutation
Proof changes turned two tests red.

**Spelling note**: the § 3.5 grep is written `'shared/*.md'`, not `'shared/resources/*.md'`. A git pathspec `*` crosses
`/`, so it reaches the same files, and the literal would read as a bundling instruction.

**Deferred Work**: the review-task mirrors and the create-story/create-epic siblings stay out of scope (observation #259).

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-26
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.373.qa.4](./task.373.qa.4.create-task-checks-what-it-asks-and-what-already-exists.md)
- **Gate File**: [task.373.gate.4](./task.373.gate.4.create-task-checks-what-it-asks-and-what-already-exists.yml)

### Test Coverage Summary
- **Tests Executed**: 10013 (10010 pass, 0 fail, 3 skipped)
- **Phases Verified**: 4/4
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No open finding. One low-severity advisory point is recorded in the gate.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

- **QA gate:** PASS (100/100), after 4 cycles — `task.373.gate.4`
- **Acceptance criteria:** 15/15
- **Tests:** 10013 run, 10010 pass, 0 fail, 3 skipped
- **Security:** PASS (52 probes, 0 reproduced)
- **Compliance:** not applicable
- **Docs:** PASS
- **PR:** #1100

**Accepted on:** 2026-12-26. Full evidence: `task.373.dod.1.create-task-checks-what-it-asks-and-what-already-exists.md`.

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — cut from observations #180, #181, #204, #215, #219, #241 | create-task |
| 2026-12-26 | 1.1     | Review passed (9/10): both new blocks take input from a file, `superseded` excluded, amend path and check order stated, three criteria made gradable | review-task |
| 2026-12-26 |         | Status → ready-for-development | review-task |
| 2026-12-26 |         | Implemented — 13 files, 14 tests | develop |
| 2026-12-26 |         | QA gate CONCERNS (70/100) — 4 findings | qa-task |
| 2026-12-26 |         | QA findings fixed — 4 findings, 1 iteration | qa-fix |
| 2026-12-26 |         | QA gate CONCERNS (60/100) — 5 findings | qa-task |
| 2026-12-26 |         | QA findings fixed — 5 findings, 1 iteration | qa-fix |
| 2026-12-26 |         | QA gate CONCERNS (90/100) — 1 finding | qa-task |
| 2026-12-26 |         | QA findings fixed — 1 finding, 1 iteration | qa-fix |
| 2026-12-26 |         | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-26 | 1.2 | DoD passed — accepted (PR #1100) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Per-task seed for a split run
- [x] `planSeedRuns` and its tests
- [x] § 1.1 and § 1.2 text
- [x] Two-run seed-block test

### Phase 2: Effort signal ignores template text
- [x] Rubric row
- [x] Bundle regenerated
- [x] Rubric test

### Phase 3: Look for the task that already exists
- [x] `findOverlappingTasks` and its tests
- [x] § 1 step

### Phase 4: Authoring rules
- [x] § 5, § 3.5, § 1 and § 1.1 text
- [x] qa-task Step 9
- [x] CHANGELOG

---

## References

- Observation #180 — Effort rubric counts the template's own Migration heading as an integration signal
- Observation #181 — create-task: the effort and tracker questions have no check at the write
- Observation #204 — create-task has no check for a third prose copy of a procedure
- Observation #215 — Static guards over author-controlled text need the threat stated up front
- Observation #219 — create-task does not check for an existing task covering the same goal
- Observation #241 — create-task --from-observation seeds once for all entries, so a split into N tasks parks every entry on the first
- **Related Skill**: `.agents/skills/create-task/`
- **Prior work**: task.236 (runnable seed block), task.266 (§ 3.5 items), task.337 (`roadmap-tick.js`), task.324 (static guard QA loop)

---

## Notes

### Important Reminders

- Edit `shared/resources/effort-estimation-rubric.md`, never a bundled copy: `npm run bundle` overwrites the copies.
- The seed block's slots carry digits, commas and spaces only. `planSeedRuns` produces values in that alphabet; keep it so.

### Open Questions for the Author

- **Remainders that parking closes.** All six entries park on task.373. When it merges, they read as resolved, but this task
  leaves out the review-task mirrors (obs #204, #215) and the create-story/create-epic siblings (obs #181, #219). Write a
  carrier observation for them, or widen this task?
  **Answered 2026-12-26** (unattended develop-next run, recommended option): scope unchanged; a carrier observation holds
  the remainders.

---

**Status:** Accepted

**Next Steps**:
1. Review with `/review-task`, then implement with `/develop-task`
2. QA will create:
   - QA Report: `task.373.qa.{N}.create-task-checks-what-it-asks-and-what-already-exists.md`
   - Bug Reports (if needed): `task.373.bug.{N}.{name}.md`
   - Quality Gate: `task.373.gate.{N}.create-task-checks-what-it-asks-and-what-already-exists.yml` (co-located in task directory)
