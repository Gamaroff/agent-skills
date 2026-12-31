---
id: task.356.plan
title: "Implementation Plan: roadmap-tick refuses a none carrying an invisible character"
type: plan
task-ref: task.356.roadmap-tick-invisible-char-none-keyword.md
---

# Implementation Plan: roadmap-tick refuses a none carrying an invisible character

> Requirements and success criteria: [task.356.roadmap-tick-invisible-char-none-keyword.md](task.356.roadmap-tick-invisible-char-none-keyword.md)

## Overview

Fold format characters (`\p{Cf}`) out of the value before the keyword comparison in `roadmap-tick.js`, keep the exactness test, extend the message, add Test H, then docs and bundle.

## Phase-by-Phase Implementation Guide

### Phase 1: the guard

**Files to modify:**
- `shared/resources/roadmap-tick.js` (the block at ~line 823, `// One spelling of the keyword (task.342, task.343)`)

**Exact changes:**

Before:
```js
  if (
    o.changeLog !== undefined &&
    o.changeLog !== "none" &&
    String(o.changeLog).trim().toLowerCase() === "none"
  )
```

After:
```js
  // `\p{Cf}` is the format class: U+200B..U+200F, U+2060.., U+00AD, U+FEFF. `trim()` strips
  // U+FEFF and Unicode spaces but not the rest, so the fold removes them first.
  // The value is never rewritten: only the comparison reads the fold.
  const keywordFold = (v) => String(v).replace(/\p{Cf}/gu, "").trim().toLowerCase();
  if (
    o.changeLog !== undefined &&
    o.changeLog !== "none" &&
    keywordFold(o.changeLog) === "none"
  )
```

Message: keep `the keyword is lower-case none, with no surrounding spaces` and append ` or invisible characters`, so Test G's `/lower-case none/` still matches. `JSON.stringify` of the value already escapes nothing for U+200B, so print it as `\\u{...}` escapes: build the shown form with `[...v].map(c => /\p{Cf}/u.test(c) ? "\\u{" + c.codePointAt(0).toString(16) + "}" : c).join("")` so the author can see what was refused.

### Phase 2: tests

**Files to modify:**
- `shared/resources/tests/roadmap-tick.test.mjs`, a new `Test H` directly after Test G (line ~1492 onwards)

**Exact changes:**
- Write every value with `\u` escapes in the source (`"none​"`), never a literal invisible character, so the test shows what it tests (review 1).
- Values: `"none​"`, `"none‌"`, `"none‍"`, `"none⁠"`, `"none­"`, `"​none"`, `"no​ne"`. Each through `assertRefused(sb, value, null, /lower-case none/)` on a `withHistory(t, NO_LOG, HIST_ONE)` sandbox.
- A file named `"none​"` is neither read nor written (copy Test G's second block).
- `--check` variant: assert `usage` exit 2 for one value (look at how Test G's helper passes `--check`; if `assertRefused` already runs both, no extra work).
- Controls: a file `hist​ory.md` ticks (`reason: "ticked"`); a file `none.md` ticks; plain `none` answers `ticked-no-log`.

### Phase 3: docs and bundle

- `docs/reference/configuration.md` (`developNext.roadmapChangeLog` row): extend the sentence ending `(task.342, task.343)` to name invisible characters and cite `task.356`.
- `CHANGELOG.md` `[Unreleased]` → `### Changed`: one entry, **Breaking (narrow)**, citing `(task 356)`.
- `npm run bundle`, `npm run bundle:check`, `npm run validate -- skills/develop-next/` and `skills/develop-batch/`.

## Key Patterns and References

- task.343's merge (`4ab55107d`) is the model: same guard, same test helpers, same docs lines.
- Bundled copies are generated. Edit `shared/resources/` only.

## Testing Approach

Run the mutation proofs in the task's Section 8 before the QA gate and record the red test names in the QA report. Fast gate: `npm run test:remote`.
