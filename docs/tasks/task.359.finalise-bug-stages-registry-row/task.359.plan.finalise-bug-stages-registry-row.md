---
id: task.359.plan
title: "Implementation Plan: finalise --bug stages the bug registry row"
type: plan
task-ref: task.359.finalise-bug-stages-registry-row.md
---

# Implementation Plan: finalise --bug stages the bug registry row

> Requirements and success criteria: [task.359.finalise-bug-stages-registry-row.md](task.359.finalise-bug-stages-registry-row.md)

## Overview

Write the executed test first, so it fails on today's SKILL.md. Then add one fenced bug-mode block to
Step 7.4 that calls the existing engine with `--bug-status --stage`, and correct the three pieces of
prose that say the registry is untouched in bug mode.

## Phase-by-Phase Implementation Guide

### Phase 1: Executed test

File: `shared/resources/tests/finalise-6a-registry-staging.test.mjs`. Reuse its scaffolding: the
`SHELLS` loop, the scratch repo with `SELECTOR_REL` and `NEWEST_REL` linked in, and the 6a slice from
`STEM=` up to the push.

Fixture:
- `docs/bugs/bug-registry.md`: build a minimal registry in the real table shape. Copy the header row
  and one data row's layout from the live file. Do not copy the whole live registry, which changes
  daily.
- `docs/bugs/bug.90.sample/bug.90.sample.md` with `status: reopened`. Run
  `registry-tick.js --bug-status` once so the row reads `reopened`, then commit.
- Change the file to `status: ready-for-qa`, and append a parallel row to the working registry.
- Write a DoD file `bug.90.dod.1.sample.md` so 6a's `newest_numbered` resolves.

Run the new 7.4 bug-mode block (sliced by a marker comment, see Phase 2), then the 6a block, with
`STEM=bug.90` and `DOC_KIND=bug`. Push target: a bare remote in the scratch directory, as the
existing case uses.

Assert:
- `git show HEAD:docs/bugs/bug-registry.md` has the bug's row with Status `ready-for-qa`;
- HEAD does not contain the parallel row;
- the working registry still contains it (it was left unstaged);
- the commit subject is `docs(bug.90): DoD verified — finalise --bug; registry mirrored`, with no
  `5c review carried`;
- the sliced 7.4 block holds exactly one `registry-tick.js --bug-status` invocation.

The test must fail on today's tree because the slice marker is missing. Assert the slice is
non-empty, so the failure is a clear message and not a silent pass.

### Phase 2: SKILL.md

In Step 7.4, after the task call and before the bug-mode marker, add:

```bash
# --- 7.4 bug registry stage (task 359) ---
# Called unconditionally, like the tick above: the engine reads the document's own kind. For a
# general bug it copies the status the file ALREADY has into its registry row and stages that one
# row, so 6a's commit carries the report and its row together. It never decides a status:
# develop-bug Step 7 Part B still writes `closed`. A story, task or story/task bug answers
# not-a-general-bug and writes nothing.
node .agents/skills/finalise/references/registry-tick.js --bug-status --stage \
  --file "{document-path}" --json
```

No `if [ "{DOC_KIND}" = "bug" ]` guard (review 1): an unsubstituted placeholder would make that test
false and skip the stage silently, and a guard in the caller is the thing 7.4 already refuses.

In 6a, change two lines (review 1). Without them a staged bug row reads as 5c-carried content and the
subject gains `; 5c review carried`:

```bash
REG_SUFFIX=""
git diff --cached --quiet -- docs/tasks/task-registry.md 2>/dev/null || REG_SUFFIX='; registry ticked'
git diff --cached --quiet -- docs/bugs/bug-registry.md 2>/dev/null || REG_SUFFIX="${REG_SUFFIX:-; registry mirrored}"
EXPECTED=$(git -c core.quotePath=false diff --cached --name-only -- "${ADD_PATHS[@]}" docs/tasks/task-registry.md docs/bugs/bug-registry.md ${AC_RECORD:+"$AC_RECORD"})
```

Then reword the following:
- **The 7.4 bug-mode marker.** It keeps `**Bug mode (`registry-tick`):** run`. It now says: the first
  call answers `not-a-task`, the second stages the general-bug mirror, and develop-bug Part B still
  owns `closed` and the parent tables.
- **The 6a bug-mode note.** Replace "The registry check is a no-op because the tick answered
  `not-a-task`." with a sentence saying 7.4 staged the bug's row (general bug only), so 6a adds no
  registry file.
- **The skip table's `acceptance-commit` text.** Add "and the general bug's registry row, staged at 7.4".
- **The checklist.** Add a bug-mode line next to the task-row line: read `stageReason`, and log
  anything other than `staged`/`already-staged`/`not-attempted` in the DoD file.

Check that `finalise-bug-mode.test.mjs` still finds exactly one marker per table row.

### Phase 3: Controls and bundle

- Task-bug control: `task.67.bug.3` shape under `docs/tasks/task.67.x/`. The engine answers
  `not-a-general-bug`, and HEAD's registry is byte-identical to before.
- Already-matching control: the row is committed at `ready-for-qa` and the file reads `ready-for-qa`.
  The payload reads `already`/`already-staged`, and the commit's registry diff is empty.
- Mutation: delete the fenced block in a temp copy of SKILL.md, slice from that copy, and expect the
  main case to go red.
- `npm run bundle && npm run bundle:check`. Add a CHANGELOG entry.

## Key Patterns and References

- `finalise-6a-registry-staging.test.mjs`: the task-row precedent, from slicing through to asserting on HEAD.
- `registry-tick.js` header § `--stage`: the `stageReason` values.
- `bug-registry-drift.test.mjs`: the guard this protects. Its `BUG_STATUS_LABELS` come from the engine.

## Testing Approach

- `command node --test shared/resources/tests/finalise-6a-registry-staging.test.mjs evals/shared/tests/finalise-bug-mode.test.mjs evals/shared/tests/bug-registry-drift.test.mjs`
- The full suite: `npm run test:remote`, then `CI=true npm run test:remote`.
