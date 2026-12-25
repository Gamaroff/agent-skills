---
id: task.386.plan
title: "Implementation Plan: The bug template's own filler line stops halting finalise"
type: plan
task-ref: task.386.bug-template-line-halts-finalise.md
---

# Implementation Plan: The bug template's own filler line stops halting finalise

> Requirements and success criteria: [task.386.bug-template-line-halts-finalise.md](task.386.bug-template-line-halts-finalise.md)

## Overview

Remove the line at its two sources, have the two skills that fill the fix cycle clear it from old reports, and make `bug-iterations` the one place that grades it. All three phases ship in one PR.

## Phase-by-Phase Implementation Guide

### Phase 1: Stop writing the line

**`skills/create-bug-report/assets/bug-report-template.md`**: delete the filler and the blank line after it, so `## Developer Fix Cycle` is followed by one blank line and `### Iteration 1`.

**`skills/qa-story/SKILL.md`**, the fenced template under "Step 3: Create Bug Report Files": delete `[Leave empty - Developer will fill in during fix process]` the same way.

### Phase 2: Clear it from reports already filed

**`skills/develop-bug/references/develop-bug-step-3-investigate-fix.md`**, § "Reproduce & open the Developer Fix Cycle (do this first)", item 4 (the one that fills **Investigation**). Add before "Fill the":

> Delete the template's filler line if it stands between `## Developer Fix Cycle` and the first `### Iteration`: `[This section will be filled by …]` or `[Leave empty - …]`. `/finalise --bug` fails a report that still carries it.

**`skills/qa-fix/SKILL.md`**, both places it starts an investigation: the outline § "Starting Investigation (New/Reopened → In Progress)" (about line 1041, beside "Add investigation notes to Developer Fix Cycle section") and the detailed "Updating Bug Reports" § "Starting Investigation" (about line 1565, beside "Add to Developer Fix Cycle"): the same sentence at each.

### Phase 3: One grader

**`shared/resources/finalise-preconditions.js`**. Add beside `isTemplatePlaceholder`:

```js
// The template's instruction line above the first iteration (task 386). Whole line only, and only
// the two spellings the skills have shipped: an author's own note there is allowed.
const FIX_CYCLE_FILLER =
  /^\[(?:This section will be filled by|Leave empty - )[^\]]*\]$/i;
```

In `bugIterations`, the loop that builds `iters` skips lines while `iters.length === 0`. Collect the filler there, only when `!inFence`:

```js
const leftover = [];
// inside the loop, after the `### Iteration` match and before the push into the current iteration:
if (!inFence && iters.length === 0 && FIX_CYCLE_FILLER.test(trimmed)) {
  leftover.push(i + 1); // 1-based line number in the file
}
```

After the per-iteration loop, before the return:

```js
if (leftover.length) {
  problems.push({
    iteration: null,
    missing: ["filler-line-removed"],
    leftoverLines: leftover,
  });
}
```

`problems[]` entries keep `iteration` and `missing`, which every reader uses today. `leftoverLines` is the added key.

The early return for zero iterations stays as it is: a report with no iteration already fails for a stronger reason.

**`render`**, the `p.iteration === null` branch. "missing filler-line-removed" would puzzle a reader, so print this when `leftoverLines` is set:

```
  Developer Fix Cycle: template filler left at line 88 — delete it
```

**`shared/resources/finalise-dod-fix-evidence-prompt.md`** Step 4, "Bug report fix record". Append:

> This check also reports a template filler line left above the first iteration, with its line number. It is the only judge of the text above the first `### Iteration`: do not grade anything there that it did not name.

Then run `npm run bundle`.

## Key Patterns and References

- `bugIterations` handles fences with an `inFence` toggle. Use the same flag; do not add a second fence reader.
- Tests build reports with `makeIteration` and `withTempDir` in `shared/resources/tests/finalise-bug-iterations.test.mjs`. `withTempDir` removes its directory.
- `develop-bug.test.js` asserts text in the Step 5–6 document, not Step 3, so Phase 2 breaks no existing assertion there.

## Testing Approach

Add to `finalise-bug-iterations.test.mjs`:

| Case | Expected |
| --- | --- |
| Complete report, template filler above Iteration 1 | `missing`, exit 1, `leftoverLines` holds the right line |
| Same, with the `Leave empty` variant | `missing`, exit 1 |
| Complete report, author's sentence above Iteration 1 | `ok`, exit 0 |
| Author's own bracketed note, e.g. `[Reproduced on Linux only]` | `ok`, exit 0 |
| Filler inside a fenced block above Iteration 1 | `ok`, exit 0 |
| Text CLI output on the first case | names the line number |
| Shipped template | both headings found, and no filler between them |

Mutation proofs, each restored afterwards:

1. Delete the `leftover.push` branch: the first two cases go red.
2. Put the filler back in the template: the template case goes red.
3. Drop the `!inFence` condition: the fenced case goes red.

Known-failure run: copy tinker-city's report with `git -C <tinker-city> show 712e27b05:docs/bugs/bug.196.random-spawn-on-player/bug.196.random-spawn-on-player.md` into a scratch file and run the CLI on it. Before the change it answers `ok`; after it, `missing` with line 88.
