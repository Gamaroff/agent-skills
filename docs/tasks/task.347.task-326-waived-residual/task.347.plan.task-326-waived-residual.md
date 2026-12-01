---
id: task.347.plan
title: "Implementation Plan: Task 326's waived residual is closed"
type: plan
task-ref: task.347.task-326-waived-residual.md
---

# Implementation Plan: Task 326's waived residual is closed

> Requirements and success criteria: [task.347.task-326-waived-residual.md](task.347.task-326-waived-residual.md)

## Overview

Phase 2 is one regex and its tests. Phase 1 is a diagnosis whose outcome decides whether any code changes. Run Phase 1 first so its probe runs at a head the refusal has not touched.

## Phase-by-Phase Implementation Guide

### Phase 1: Classify the `1. <!-- c` finding

**How to probe without touching the suite:** copy `shared/resources/tests/finalise-rerun-at-head.test.mjs` to a scratch name in the same directory (the copy's relative imports need it there), append one test that calls `reader(t)` on each document, print `read(doc).reason`, run it with `command node --test --test-name-pattern <name> <copy>`, then delete the copy. `git status --porcelain` must be clean afterwards.

Document shape used on 2026-12-01:

```js
const head = "# T\n\n## Success Criteria\n\nSee below.\n\n";
const tail = "\n## AC1 x\n\n- `echo a` passes\n\n## Other\n\nNone.\n";
// blocks: "1. <!-- c\n  ```\n  -->\n  ```\n", "1. text\n  ```\n  x\n  ```\n", "- <!-- c\n  ```\n  -->\n  ```\n", ""
```

**Where to look:** `readCriteriaEntries` and `RE_NUMBERED` in `shared/resources/criteria-section.js`, and the branch at `finalise-rerun-at-head.js:1102-1104`. With `See below.` alone, `entries` is empty, the whole-document branch runs, and `echo a` under `## AC1` is found (`scan-broken`). If a numbered item makes `entries` non-empty, that branch is skipped and the AC1 heading's command is never compared.

**Question to answer:** does the reader then treat `## AC1 x` / ``- `echo a` passes`` as a criterion (in which case it should be re-run, and the answer would be `ran`), or does it not look there at all? A document whose numbered item is a real criterion and whose AC heading holds another is a plausible shape. If the AC heading's command is silently dropped, that is a wrong answer.

### Phase 2: Refuse a document-marker row with content

**File:** `shared/resources/ci-tree-equivalence.js`

Beside `RE_NOT_PLAIN_KEY` (`:496`):

```js
// A document marker that carries its node on the same row (`--- {ci: …}`) is read by the subset as no
// key, so the file would yield the defaults (T326-CR-701). A bare marker, or one followed by a comment, is fine.
const RE_MARKER_WITH_CONTENT = /^(?:---|\.\.\.)[ \t]+(?!#)\S/;
```

In `writtenKeys` (`:504-521`), test it on the same trimmed `row` as `RE_NOT_PLAIN_KEY` and throw the same `UsageError` shape, naming the row and the fix ("put the content on its own lines under a bare ---").

Check `significantLines` / the row loop: a `---` row may be skipped before the test is reached. If so, the new test must run before that skip.

**Tests** — `shared/resources/tests/ci-tree-equivalence.test.mjs` (after `:3968`) and `push-policy.test.mjs` (after `:2003`), one test each, table-driven:

- refused: `--- {ci: …}` alone and with `other: 1`; the same with `...`; tab after the marker
- read: `---\nci:\n  docsOnly: …`, `--- # c\nci: …`, `...` bare at the end

## Key Patterns and References

- The T320-CR-602 tests (`ci-tree-equivalence.test.mjs:3947`, `push-policy.test.mjs:1982`) are the model: table of refused spellings plus plain controls.
- `npm run bundle` after any change to `shared/resources/`.

## Testing Approach

Red-first for every new case (run the new tests before the regex exists). Mutation: delete the regex test in `writtenKeys` and expect red; change `(?!#)` to nothing and expect the `--- # c` control red. Corpus: the same 1322-file YAML comparison task 326 ran, through both parses, develop against branch.
