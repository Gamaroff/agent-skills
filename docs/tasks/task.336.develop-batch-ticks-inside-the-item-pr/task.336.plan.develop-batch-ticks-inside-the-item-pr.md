---
id: task.336.plan
title: "Implementation Plan: develop-batch ticks inside the item's own PR"
type: plan
task-ref: task.336.develop-batch-ticks-inside-the-item-pr.md
---

# Implementation Plan: develop-batch ticks inside the item's own PR

> Requirements and success criteria: [task.336.develop-batch-ticks-inside-the-item-pr.md](task.336.develop-batch-ticks-inside-the-item-pr.md)

## Overview

Reuse task 335's engine without changing its answers, apart from the `route` answer for batch. The batch lane already rebases each item (Step 3.1), so the in-PR tick goes straight after that rebase. Step 0 gains the per-item tick reconcile that task.188 deferred.

## Phase-by-Phase Implementation Guide

### Phase 1: tests first

- Extend `shared/resources/tests/tick-in-pr.test.mjs` with a two-item fixture: one bare `origin`, two item branches off the same base, and adjacent roadmap rows. Run them serially: probe → tick → push → merge (simulate the merge with `git merge --no-ff` into the bare base), then rebase item 2 → tick → merge.
- Assert: two ticked rows, two Change Log rows, and item 2's version is item 1's plus one where the table has a version.
- Resume cases: stop after item 1's tick commit, or after item 1's merge, then re-run the reconcile and assert no second row.

### Phase 2: engine and lane

- `tick-in-pr.js route`: delete the `batch-unsupported` branch.
- `skills/develop-batch/SKILL.md`:
  - **Step 3**: after item 1 (rebase), add "Under `tickVia: in-task-pr`, tick in the PR — as `develop-next` Step 3 says", with the batch's script path `.agents/skills/develop-batch/references/tick-in-pr.js`. Run `needs-rebase` for the first item, which has no rebase today.
  - **Step 0** (`:143-170`): for each non-terminal item, run `probe` on its branch and write its `tickCommit`. For an item whose `merged` advanced, run `row_state` on the base and write `ticked: true` on `ticked`.
  - Replace the `:150` sentence.
- Step 3.5 (`:640-680`): under `in-task-pr`, nothing is written post-merge when `row_state` reads `ticked`.

### Phase 3: docs and release

- Config table `:51`, the `configuration.md` fallback list, `CHANGELOG.md`, `npm run bundle`.

## Key Patterns and References

- `develop-next` Step 0.1 and Step 3 as task 335 leaves them, cited rather than restated, as `:648` does for `tickVia: pr`.
- The batch's own HALT-isolation rule (`:403`).

## Testing Approach

- Mutations:
  - restore `batch-unsupported` → the route test goes red;
  - skip the Step 0 `probe` → the resume-after-tick test goes red (two rows);
  - skip `needs-rebase` for item 1 → a fixture where the base moved before item 1 conflicts.
