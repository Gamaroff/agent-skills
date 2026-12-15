---
id: task.371.plan
title: "Implementation Plan: Close the low findings carried from task 370"
type: plan
task-ref: task.371.task-370-probe-follow-ups.md
---

# Implementation Plan: Close the low findings carried from task 370

> Requirements and success criteria: [task.371.task-370-probe-follow-ups.md](task.371.task-370-probe-follow-ups.md)

## Overview

Decide `casesSourceFor`'s containment on real paths, add one clause to §3.3, and fix the stale test comments.

## Phase-by-Phase Implementation Guide

### Phase 1: Real-path containment in `casesSourceFor`

**File:** `shared/resources/security-probe.mjs`, `export function casesSourceFor`.

`realpathSync` is already imported from `node:fs`. Replace the containment block:

```js
// before
const file = resolve(casesFile);
let path = file;
if (typeof repoRoot === "string" && repoRoot !== "") {
  const root = resolve(repoRoot);
  if (file !== root && isWithin(root, file)) path = relative(root, file);
}

// after
const real = (p) => {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
};
const file = resolve(casesFile);
let path = file;
if (typeof repoRoot === "string" && repoRoot !== "") {
  // Real paths, so a symlinked spelling of the root still contains its own
  // files, and an in-repo link to an outside file is outside (T370-CR-4).
  const root = real(repoRoot);
  const target = real(file);
  if (target !== root && isWithin(root, target)) path = relative(root, target);
}
```

Update the JSDoc sentence "relative to `repoRoot` when the file is inside it, else absolute" to say that inside is decided on real paths.

### Phase 2: §3.3 wording

**File:** `shared/resources/probe-boundary-rule.md`, §3.3, the sentence ending "the control's `executed` and `declined` say how many of them ran."

Replace with: "the control's `executed` counts (case, shell) runs, which is `count` times the shells for a shell form, and `declined` lists the cases that did not run."

### Phase 3: Tests, cleanup and bundle

**File:** `shared/resources/tests/security-probe.test.mjs`, after the test "cases source: a cases-file run records its path…".

New test (temp dir removed in `finally`):

1. `mkdtempSync`; create `real/t/x.json`; `symlinkSync(real, link)`.
2. `.path` equals `join("t", "x.json")` for all three spellings: `casesFile` under `link` with `repoRoot: link`; `casesFile` under `real` with `repoRoot: link` (the CR-4 reproduction); `casesFile` under `link` with `repoRoot: real`.
3. Create `outside/y.json` and `symlinkSync(outside/y.json, real/t/y.json)`. `casesSourceFor({ casesFile: join(real, "t", "y.json"), …, repoRoot: real }).path` is absolute (`join(real, "t", "y.json")`, resolved).

Measured at review (2026-12-15), before → after on a scratch tree: link/link `t/x.json` → `t/x.json`; real file with link root: absolute → `t/x.json`; link file with real root: absolute → `t/x.json`; in-repo link to outside: `t/y.json` → absolute. So the link/link call passes with or without the fix; the two mixed calls and step 3 carry the change.

Mutation proof: put `const root = resolve(repoRoot)` and `isWithin(root, file)` back. The two mixed-spelling calls in step 2 and the step 3 assertion must go red. Record it in the QA report.

Reword the comments near "A file outside the repository root keeps the path it was given" and "keep the path as given" to say that an outside path is recorded resolved and absolute.

Then run `npm run bundle`, `npm run bundle:check`, and add a CHANGELOG line under `[Unreleased]`.

## Key Patterns and References

- Real-path containment already used at `security-probe.mjs:2448`.
- `isWithin` from `qa-execute-snippets.mjs`; never a bare `startsWith("..")` (T370-CR-1).

## Testing Approach

`command node --test shared/resources/tests/security-probe.test.mjs`, then the fast gate on the LAN server (`npm run test:remote`) with `CI=true`.
