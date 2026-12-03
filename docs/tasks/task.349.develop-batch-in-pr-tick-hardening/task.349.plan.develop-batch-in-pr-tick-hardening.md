---
id: task.349.plan
title: "Implementation Plan: develop-batch in-PR tick hardening"
type: plan
task-ref: task.349.develop-batch-in-pr-tick-hardening.md
---

# Implementation Plan: develop-batch in-PR tick hardening

> Requirements and success criteria: [task.349.develop-batch-in-pr-tick-hardening.md](task.349.develop-batch-in-pr-tick-hardening.md)

## Overview

Make three small edits to `skills/develop-batch/SKILL.md`, each held by a block test in
`shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`. The test file already extracts and runs
the shipped blocks (`allBlocks()`, `blocks()`, `fixture()`), so every new case reuses those helpers.

## Phase-by-Phase Implementation Guide

### Phase 1: CR-1

**File:** `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`, in the test
"each block that derives the main tree HALTs outside a repository…".

Before:
```js
const deriving = Object.entries(blocks()).filter(([, b]) =>
  b.includes("--git-common-dir"),
);
assert.ok(deriving.length >= 4, …);
```

After (a sketch):
```js
// The one block that reads --git-common-dir without deriving the main tree: it appends to
// info/exclude (Step 0, worktreeRoot). Listed by content, so a reworded line fails loudly.
const NOT_DERIVING = [(b) => b.includes("/info/exclude")];
const matching = allBlocks().filter(({ body }) => body.includes("--git-common-dir"));
const deriving = matching.filter(({ body }) => !NOT_DERIVING.some((f) => f(body)));
assert.equal(deriving.length, 4,
  `blocks deriving the main tree (expected the 3.1 rebase, 3.1a route, 3.1a tick, 3.3 refusal):\n` +
  deriving.map(({ body }) => body.split("\n")[0]).join("\n"));
for (const { body } of deriving) { /* run f.bind(body, "T1") outside a repo, expect the HALT */ }
```

`f.bind` must accept a body from `allBlocks()`. Check its signature, because today it is called
with `blocks().x` strings, and those are the same bodies.

Mutation: in a scratch copy of the SKILL.md (or by pointing `SKILL` at a temp file), append a fifth
bash block containing the `GCD=…--git-common-dir` line. The count assertion goes red and names it.

### Phase 2: CR-2

**Reconcile, `SKILL.md:194–197`**: add to the `select(...)`:
```
and ((.source // "roadmap") == "roadmap")
```
Add a second jq pass, or a line in the same block, that prints
`$ID: not reconciled — source $SOURCE is not roadmap` for each item it skips.

**3.1a, before the route block (`:580`)**: add a short block, or a first line in the route block,
that reads the item's source:
```bash
SRC=$(jq -r --arg id "$ID" '.items[] | select(.id == $id) | .source // "roadmap"' "$STATE_FILE")
[ "$SRC" = roadmap ] || { echo "SKIP: $ID is $SRC-sourced — no in-PR tick; Step 5 ticks it after the merge"; exit 0; }
```
The route block takes no `{id}` today, so add `ID="{id}"` to its INPUTS and its placeholder guard,
and resolve `STATE_FILE` from `MAIN`. Update the prose after the block: a `SKIP:` line means go
straight to the merge gate.

Tests: extend `fixture()`'s run state with an optional `source` per item. Add:
- an item with `source: "task-registry"`: the reconcile prints the skip and writes nothing, and the
  route prints `SKIP:` and exits 0;
- the legacy control: an item with no `source` is reconciled and ticked as today.

### Phase 3: CR-3

Define once, in prose near the run-state field list, and inline in each block, because blocks do
not share variables:
```bash
N=$(jq --arg id "$ID" '[.items[] | select(.id == $id)] | length' "$STATE_FILE") \
  || { echo "HALT: the run state could not be read"; exit 1; }
[ "$N" = 1 ] || { echo "HALT: run state holds $N entries for $ID — nothing written"; exit 1; }
```
Put it immediately before each write at `:209`, `:215`, `:667`, `:863`, `:873` and `:932`. In the
reconcile's `while read` loop, the HALT must leave the loop's other items alone, as the loop's
existing HALTs do. Read how `:215` handles a per-item HALT and match it.

Tests: for the reconcile (`:209`), the tick (`:667`) and the refusal (`:863`), run each block
against a state holding (a) the id twice and (b) no entry for it. Assert exit 1, the HALT line, and
the state file byte-identical. Mutation: delete the check before `:667`, and the tick case goes red.

### Phase 4: Docs

CHANGELOG `[Unreleased]` → `### Fixed`, one entry citing `(task 349)`. If no `shared/resources/`
source changed (the test lives there, but tests are not bundled), `npm run bundle:check` still
runs, to confirm.

## Key Patterns and References

- The block-test idiom: `f.sh(f.bind(blocks().tick, "T1"), f.wt("T1"))`. Run blocks as written,
  and never restate their logic in the test.
- The non-vacuity floor already in `blocks()`: exactly one match per named block.
- The zsh rule: arrays, never `${X:+…}` (obs #202). New lines follow it.

## Testing Approach

All new cases go in `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs` and use `fixture(t)`,
whose temp directory is removed by `t.after`. Run it alone first, then `npm run test:remote` and
`CI=true npm run test:remote`.
