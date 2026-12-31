---
id: task.393.plan
title: "Implementation Plan: Sibling skills get the authoring checks"
type: plan
task-ref: task.393.sibling-skills-get-authoring-checks.md
---

# Implementation Plan: Sibling skills get the authoring checks

> Requirements and success criteria: [task.393.sibling-skills-get-authoring-checks.md](task.393.sibling-skills-get-authoring-checks.md)

## Overview

Write the rules once, extract the search, then add short citing items to the six skills. Start after task 377 has merged, and re-read the line numbers then: they were read at `40207b9c7`.

## Phase-by-Phase Implementation Guide

### Phase 1: One canonical rule document

`shared/resources/authoring-checks.md`. The headings give the anchors the sites cite; do not rename them without the sites test.

| Heading | Anchor | Text from | Marker sentence (test key) |
| --- | --- | --- | --- |
| `## A third prose copy of a procedure` | `#a-third-prose-copy-of-a-procedure` | create-task `:663-669` | `At two existing copies` |
| `## A static guard's stated threat` | `#a-static-guards-stated-threat` | create-task `:176-180` | `cannot win against that author` |
| `## Answers recorded before the closing write` | `#answers-recorded-before-the-closing-write` | create-task `:910-915` | `no question produced and no report names` |
| `## Look for the item that already exists` | `#look-for-the-item-that-already-exists` | create-task `:182-232` | `Never re-decide it silently` |
| `## Grading a concealment finding` | `#grading-a-concealment-finding` | qa-task `:1288-1292` | `gets no bug file` |

- Markers wrap across lines in the source. Keep each on one line in the new file, and have the test compare whitespace-collapsed text.
- Inside this file name siblings by bare filename (`overlapping-items.js`, `document-status-lifecycle.md`). A shared-path literal would bundle them into every citing skill.
- The recorded-answer section states the general forms: a value the author chose; a value the skill may write unasked, reported; skipped by the user; a chosen sync that failed or was deferred, reported; already linked. Each site lists which apply.
- The existing-item section states: search before the new item is created; terms go in a file, never into the shell block; `amend` (default), `supersede`, `distinct`; name a contradicted decision; a non-zero exit means nothing was searched.

Site shape:

```markdown
**Look for the task that already exists** (obs #219). Before the task number is read, apply
[the rule](references/authoring-checks.md#look-for-the-item-that-already-exists).
```

Keep the create-task § 1 fenced block and its `findOverlappingTasks` call: `overlapping-tasks.test.js:152` extracts the block by that name.

### Phase 2: One search engine

`shared/resources/overlapping-items.js`, CommonJS:

```js
const docId = require("./doc-id.js");
const { parseFrontmatter } = require("./create-skills-lib.js");

const FINISHED = ["accepted", "cancelled", "superseded"];
const LEGACY_DONE = ["completed", "complete", "done"]; // story and epic only

// -> { scanned, hits: [{ id, n, title, status, path, matched }] }
function findOverlapping({ kind, root, terms, registryText = "" }) {}
```

- Walk `root` recursively. A candidate is `<dir>/<dir>.md` where `docId.parse(stem)` gives `kind` and `artifact === null`. No id regex: `tests/doc-id-chokepoint.test.js` fails on one.
- Status: strip everything before the first letter (`"✅ Accepted"` → `accepted`), lowercase. A document with no status is listed.
- Matched text: title, description, registry title (tasks), and for story and epic `parsed.slug`.
- Keep the term pattern `^[A-Za-z0-9._/-]+$` and the current refusal messages: `overlapping-tasks.test.js:113` matches them.
- CLI: `--kind story|epic|task --root <dir> --terms-file <file> [--registry <file>]`. Read, then unlink, then validate. Set `process.exitCode`; do not call `process.exit` after writing stdout.

In `skills/create-task/scripts/lib.js` (`:532-601`):

```js
const overlap = require("../references/overlapping-items.js");
function findOverlappingTasks({ terms, tasksRoot, registryText = "" } = {}) {
  return overlap
    .findOverlapping({ kind: "task", root: tasksRoot, terms, registryText })
    .hits.map(({ n, ...h }) => ({ ...h, id: n }))
    .sort((a, b) => a.id - b.id);
}
```

The current function reads only direct children of `tasksRoot`; the wrapper's recursive walk must not list a task document nested deeper. Limit depth to one for `kind: "task"`.

### Phase 3: create-story and create-epic

Block (create-story shown; create-epic uses `--kind epic` and its own paths):

```bash
# create-story § 2.1b — is this goal already a story? Terms are in the file, never in this block.
source .agents/skills/create-story/references/resolve-paths.sh || exit 1
command node .agents/skills/create-story/references/overlapping-items.js \
  --kind story --root "${PRD_ROOT}" --terms-file .claude/state/create-story-terms.txt
```

- create-story: between § 2.1 and § 2.2. "Amend" edits the listed story and stops the run; no directory is created.
- create-epic: a new `## Look for the epic that already exists` above `## Discover Parent PRD` (`:95`).
- Recorded answers, create-story: at the head of § 6.4 (`:969`), and add `**Effort**:` and `**Tracker**:` lines to the summary template.
- Recorded answers, create-epic: first paragraph of `## Post-Creation Validation` (`:415`), before the PRD index is regenerated.
- Allowed writes: create-story `:50-57`, create-epic `:44-48`.

### Phase 4: review-task and qa-story

review-task, after task 377's check 33:

- Third copy: trigger, a phase tells a SKILL.md to perform an edit or sequence; run the grep the cited section names; **Critical**.
- Threat: trigger, the deliverable is a static check over author-controlled text and the document states no threat; **Important**; add to the Step 3 question batch.
- Then the ❌ list (`:1318-1343`), "Issues to Flag" (`:1345`) and Detection Rules (`:2523`).
- Run `tests/review-allow-list-timing-checks.test.js` alone afterwards: it derives check numbers from the list.

Story threat question (owner decision, 2026-12-29). Trigger in both skills: the story's deliverable is a static check over author-controlled text. Each cites `references/authoring-checks.md#a-static-guards-stated-threat` and restates none of it.

- create-story: ask at § 2.1, with the story's other special requirements, and write the answer into the story's Dev Notes under Testing Requirements (§ 5.3).
- review-story: in Step 5 (Completeness and Gap Analysis), report a missing threat as **Important** and add it to the unified question point; never guess it. Validate mode reports it without asking. Task 377 also edits this file: re-read the step numbers after it merges.

qa-story: add the rule after the "Document in QA Report Only" list (`:2840-2852`), with "the story or its plan" as the source of the stated threat, and one sentence at step 5d (`:1382`) citing the same anchor.

### Phase 5: Tests, bundle, changelog

After `npm run bundle`, check that `review-task`, `review-story`, `qa-story` and `qa-task` gained `authoring-checks.md` only. A fragment citation must not pull the engine into them. Commit any new `references/` file; `bundle:check` fails on an untracked copy.

## Key Patterns and References

- Citation versus dependency: `skills/create-skill/SKILL.md` § "Cite or depend".
- Section-scoped presence test reader: `tests/create-task-authoring-evidence.test.js` (`sectionOf`, `blocksFor`).
- Block extract-and-run harness: `skills/create-task/tests/overlapping-tasks.test.js`.

## Testing Approach

See the task's Testing Strategy. Scratch trees are removed in `t.after`. `shared/resources/tests/*.test.mjs` and `tests/*.test.js` are both in `package.json`'s `test:suite`.
