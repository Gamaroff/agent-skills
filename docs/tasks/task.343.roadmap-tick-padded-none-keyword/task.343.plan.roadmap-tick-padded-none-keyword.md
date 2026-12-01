---
id: task.343.plan
title: "Implementation Plan: roadmap-tick refuses a whitespace-padded none"
type: plan
task-ref: task.343.roadmap-tick-padded-none-keyword.md
---

# Implementation Plan: roadmap-tick refuses a whitespace-padded none

> Requirements and success criteria: [task.343.roadmap-tick-padded-none-keyword.md](task.343.roadmap-tick-padded-none-keyword.md)

## Overview

Change one condition in the existing keyword refusal, add one test written before the fix, and
correct one comment. No new mechanism is added.

## Phase-by-Phase Implementation Guide

### Phase 1: refuse a padded keyword

**Test first.** Add this to `shared/resources/tests/roadmap-tick.test.mjs`, after Test F. Reuse
`withHistory`, `tick`, `assertRefused`, `NO_LOG` and `HIST_ONE`:

```js
test("Test G — --change-log padded none (none␠, ␠none, NONE␠, \\tnone) is a usage error; a padded real path still ticks (task.343)", (t) => {
  for (const value of ["none ", " none", "NONE ", "\tnone"]) {
    const sb = withHistory(t, NO_LOG, HIST_ONE);
    assertRefused(sb, value, null, /lower-case none/);
  }
  // A file named `none ` is neither read as the log nor written.
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  const named = path.join(sb.dir, "none ");
  writeFileSync(named, HIST_ONE);
  assertRefused(sb, "none ", named, /lower-case none/);
  // Control: padding alone is not refused — only a value that trims to the keyword.
  const sb2 = withHistory(t, NO_LOG, HIST_ONE);
  writeFileSync(path.join(sb2.dir, " history.md"), HIST_ONE);
  assert.equal(
    tick(sb2, "T1", 7, ["--change-log", " history.md"]).out.reason,
    "ticked",
  );
});
```

Run it on the unchanged engine. The four refusal cases must be red, with `would-tick`, `ticked` or
`unreadable` in place of `usage`, and the control must be green.

**Fix.** In `shared/resources/roadmap-tick.js`, the keyword refusal that follows the empty-value check:

```js
// Before (task.342)
if (
  o.changeLog !== undefined &&
  o.changeLog !== "none" &&
  String(o.changeLog).toLowerCase() === "none"
)
  return usage(
    `--change-log ${o.changeLog}: the keyword is lower-case none — write none to tick without a log row, or give a file's path`,
  );

// After (task.343): compared trimmed, so a padded keyword is not read as a path
if (
  o.changeLog !== undefined &&
  o.changeLog !== "none" &&
  String(o.changeLog).trim().toLowerCase() === "none"
)
  return usage(
    `--change-log ${JSON.stringify(o.changeLog)}: the keyword is lower-case none, with no surrounding spaces — write none to tick without a log row, or give a file's path`,
  );
```

`JSON.stringify` makes the padding visible in the message, because a trailing space is invisible
otherwise. Update the comment above the guard to name task.343. Leave `noLog` (`=== "none"`) as it is.

### Phase 2: correct the Test D comment

Replace the comment at the top of Test D:

```js
// Proves the segment compare is lower-cased only where `.GIT` and `.git` are
// different directories: a case-sensitive filesystem (CI is Linux). On a
// case-insensitive one `.GIT` names the sandbox's own `.git`, so the test no
// longer isolates the lower-casing. mkdirSync is recursive and does not throw
// on an existing directory.
```

Change no test code.

### Phase 3: docs and bundle

- `docs/reference/configuration.md`, in the `developNext.roadmapChangeLog` row. Replace "The keyword
  is lower-case `none`; `NONE` or another case variant is `usage`, never read as a path." with: "The
  keyword is exactly `none`: a case variant (`NONE`) or a padded one (`"none "`, which only a quoted
  value keeps) is `usage`, never read as a path (task.342, task.343)."
- `CHANGELOG.md` `[Unreleased]` `### Changed`: one entry citing `(task 343)` and stating the breaking
  change and its migration (write `none` with no surrounding spaces).
- `npm run bundle`, then `npm run bundle:check`.

## Key Patterns and References

- Test helpers and the `assertRefused` shape: task.342's Tests A–F in the same file.
- Mutation table and how to record it: task.342's QA report § Code Review.

## Testing Approach

- `command node --test shared/resources/tests/roadmap-tick.test.mjs`. All tests must pass, with
  Test G new.
- Run the three mutations in the task's § 8 one at a time, each with `--test-name-pattern`. Revert
  each and confirm `git diff` is clean.
- Run `CI=true npm run test:remote` before the push.
