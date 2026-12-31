---
id: task.373.plan
title: "Implementation Plan: create-task checks what it asks and what already exists"
type: plan
task-ref: task.373.create-task-checks-what-it-asks-and-what-already-exists.md
---

# Implementation Plan: create-task checks what it asks and what already exists

> Requirements and success criteria: [task.373.create-task-checks-what-it-asks-and-what-already-exists.md](task.373.create-task-checks-what-it-asks-and-what-already-exists.md)

## Overview

Two pure functions in `skills/create-task/scripts/lib.js` carry the two checks that can be code: the per-task seed
partition (obs #241) and the existing-task search (obs #219). The other four are rule text, in the shared effort rubric,
create-task SKILL.md and qa-task SKILL.md. The § 1.1 seed block is **not** edited. Its tests hold the one-call shape, and a
run with one task keeps it.

**Amended by review 1 (2026-12-26); these override the wording below.** Both new SKILL.md bash blocks read their input from a
file written with the file tool under `.claude/state/`, never from text substituted into the shell, and each is extracted and
run by a test. The duplicate check excludes every terminal status (`accepted`, `cancelled`, `superseded`). The rubric compares
template lines with `- [x]` read as `- [ ]`, and names the templates by their `.agents/skills/…` installed path. In
`--from-observation` mode the check runs after § 1.1 step 2 and before a task number is read; an amended task takes the entries.

## Phase-by-Phase Implementation Guide

### Phase 1: Per-task seed for a split run (obs #241)

**Files to modify:**
- `skills/create-task/scripts/lib.js`: add `planSeedRuns` near `seedFromObservations` (`lib.js:339`), and export it beside it
  (`lib.js:482`).
- `skills/create-task/SKILL.md`: § 1.1 between step 2 (`SKILL.md:189` onward) and step 3 (`SKILL.md:210`), and § 1.2's multi-task
  path (`SKILL.md:304`).

**Exact changes:**

```js
/**
 * Split a --from-observation selection across the tasks § 1.2 decided on.
 * groups: [{ taskId: 373, ids: [180, 181] }, { taskId: 374, ids: [204] }]
 * Returns [{ taskId, TASK_ID: "373", OBS_IDS: "180,181" }, ...], one run of
 * the § 1.1 seed block per task. Throws on a partition that would park an entry
 * on the wrong task, or leave it unparked.
 */
function planSeedRuns(selectedIds, groups) { /* ... */ }
```

Refusals, each naming its subject:
- `selectedIds` empty, or `groups` empty
- a `taskId` that is not a positive integer, or the same `taskId` twice
- a group with no ids
- an id in a group that is not in `selectedIds` ("stray")
- an id in two groups ("overlap")
- a selected id in no group ("unassigned")

`TASK_ID` and `OBS_IDS` are built from integers only, so they stay inside the block's digits, commas and spaces alphabet.

SKILL.md § 1.1, new step 2a (wording to keep):

> **2a. Decide the count before seeding.** Apply § 1.2's splitting test to the selected entries now. A run that cuts one task
> seeds once (step 3). A run that cuts k > 1 tasks reserves the range (§ 1.2, "Pre-allocate the range"), writes the split as
> `[{ taskId, ids }]`, and checks it with `planSeedRuns` before any seed. Then step 3 runs once per task, with that run's
> `TASK_ID` and `OBS_IDS`. One call with every entry is correct only while there is one destination: with several it parks
> every entry on the first task (obs #241).

Give the `planSeedRuns` call its own small bash block. It must not contain the string `seedFromObservations`, because
`seed-step-block.test.js:75-84` requires exactly one block that does.

Step 3's sentence at `SKILL.md:216` becomes "it calls `seedFromObservations` **once per task**, with that task's entries". The
"One call is the point" paragraph gains: "per destination task".

### Phase 2: Effort signal ignores template text (obs #180)

**Files to modify:**
- `shared/resources/effort-estimation-rubric.md:29`, the `has_integration` row.

**Exact changes:** replace the "How to read" cell with:

> true if a keyword below appears on a line that is **not a heading** and does **not occur verbatim** (trimmed) in the
> document's own template: `create-task/resources/task-template.md` for a task, the `template:` text of
> `create-story/resources/story-template.yaml` for a story. Keywords: "integration", "external API", "third-party",
> "webhook", "migration", "schema change". The template's own `### Integration Tests` and `### Migration` headings carry
> no information: every document has them.

Keep the keyword list in quoted form on that row. The test parses it from there.

Then run `npm run bundle` and commit the four copies.

**Test** `tests/effort-rubric-template-signal.test.js`:
- Parse the keywords from the rubric row with `/"([^"]+)"/g`.
- Build the template line set: trimmed non-empty lines of `task-template.md`. For the story template, take the lines inside
  each `template: |` block of the YAML (indentation stripped).
- `signal(body, templateLines)`: any line that is not `/^\s*#/`, is not in `templateLines`, and contains a keyword
  (case-insensitive).
- Assert false for each template against itself. Assert the raw keyword scan without the exclusion hits each template at
  least once (non-vacuity). Assert false for tasks 321, 322 and 323, read from their committed paths. Assert true for the
  control body `"The sync posts a webhook on every merge."`.

### Phase 3: Look for the task that already exists (obs #219)

**Files to modify:**
- `skills/create-task/scripts/lib.js`: add `findOverlappingTasks` beside `scanExistingTaskIds` (`lib.js:82`). Reuse
  `parseFrontmatter` (already exported) to read each document's frontmatter.
- `skills/create-task/SKILL.md` § 1, before the **Task ID** bullet (`SKILL.md:174`).

**Exact changes:**

```js
/**
 * @param {{ terms: string[], tasksRoot: string, registryText?: string }} o
 * @returns {{ id:number, title:string, status:string, path:string, matched:string[] }[]}
 */
function findOverlappingTasks({ terms, tasksRoot, registryText = "" }) { /* ... */ }
```

- Population: each `tasksRoot/task.N.slug/task.N.slug.md` (file name equal to its directory name). At `7a6a97d2b` that is 372
  documents, 338 with `description:`.
- Text searched per task: frontmatter `title` + `description`, plus that task's registry row title cell. Parse the row as a
  table row whose first cell is the number.
- Status: the document's frontmatter `status`. The registry row lags during a parallel batch, so the document is authoritative.
- Excluded: `accepted`, `cancelled`.
- Terms: refuse an empty list and any term not matching `/^[A-Za-z0-9._\/-]+$/`. Match case-insensitively as substrings.

SKILL.md step (wording to keep):

> **Look for the task that already exists** (obs #219). Before reading the task number, name the brief's key terms: config
> keys and engine names first, skill names last. Run the block. For every task it lists, put three choices to the author:
> **amend that task** (default), **supersede it**, or **confirm the new task is distinct**. When the brief contradicts a
> decision recorded in the listed task, name that decision; never re-decide it silently. In `--from-observation` mode,
> take the terms from the entries' `skill:` values and the identifiers their Issue sections name.

### Phase 4: Authoring rules (obs #181, #204, #215)

**Files to modify:** `skills/create-task/SKILL.md` § 5 (`SKILL.md:793`), § 3.5 (after "Wheel reinvention", `SKILL.md:558`),
§ 1 and § 1.1 step 4 (`SKILL.md:255`). Also `skills/qa-task/SKILL.md` Step 9 (`qa-task/SKILL.md:1267`).

**§ 5, new step 0** (before step 1):

> **0. Both answers are recorded** (obs #181). Before the registry row: the effort answer is a value the author chose at
> § 4.4, the rubric value written and reported under `--from-observation`, or "skipped by the user". The tracker answer is an
> issue key or "skipped by the user". A value in the frontmatter that no question produced and no report names is a failed
> step: return to § 4.4 or § 4.5 before writing the row.

**§ 3.5 Critical item:**

> **A third copy of a prose procedure** (obs #204): when a phase tells a SKILL.md to perform an edit or sequence, grep for the
> instruction's key phrases (`git grep -n "<phrase>" -- 'skills/*/SKILL.md' 'shared/resources/*.md'`) and count the copies.
> At two existing copies, the plan extracts the procedure into one engine or cites one canonical copy. It never restates it.
> A variant that cannot cite forces the extraction. Cut the extraction as its own primitive task ahead of this one (§ 1.2,
> primitive → migration). Task 335 planned the third copy of the roadmap-tick edit; task 337's `roadmap-tick.js` was the
> extraction.

**§ 1 threat question**, and in § 1.1 step 4's list:

> When the deliverable is a static check over text its author controls (a linter, a wiring guard, a policy reader), ask which
> threat it answers: **honest mistakes**, or **an author working against it**. Write the answer into the Overview's expected
> outcome, and into Scope with the out-of-scope list. A static reader of text its author controls cannot win against that author
> (obs #215; task 324 took 10 QA cycles before the claim was narrowed).

**qa-task Step 9**, after the LOW-severity line:

> **A guard's stated threat grades concealment findings** (obs #215). When the task document states that a static guard answers
> honest mistakes, a finding that works only by deliberately hiding a change from it is not a defect. Record it under the QA report's
> Recommendations as a limit for the guard's out-of-scope list. It gets no bug file and does not count toward the gate verdict.
> A guard whose stated threat is an adversarial author grades it as a defect, as before.

## Key Patterns and References

- Seed block harness: `skills/create-task/tests/seed-step-block.test.js` (`runBlock`, scratch base under the main checkout, the
  resolver refuses `/tmp`). Reuse `runBlock` for the two-run test, passing a different `taskId` and `ids` per call.
- `String.replace` with a replacement string treats `$'` as a pattern. Substitute slots with split/join, as `runBlock` does.
- Edit `shared/resources/effort-estimation-rubric.md` only. The bundled copies are generated.
- Temp directories in new tests are removed in `t.after` (`scripts/test-tmpdir.mjs` rejects a new leaking prefix).

## Testing Approach

- Unit: `skills/create-task/tests/from-observation.test.js` (`planSeedRuns`) and `skills/create-task/tests/overlapping-tasks.test.js`
  (`findOverlappingTasks`, scratch `docs/tasks/` tree with planned, accepted and cancelled documents, one with no description,
  one with no registry row).
- Integration: the two-run seed-block case. The rubric test reads the real templates and tasks 321 to 323.
- Mutation list: the task document's § 8. Record which test went red for each mutation in the QA report.
- Run: `npm run test:remote`.
