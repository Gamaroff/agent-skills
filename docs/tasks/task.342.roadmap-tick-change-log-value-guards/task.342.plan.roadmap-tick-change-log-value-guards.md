---
id: task.342.plan
title: "Implementation Plan: roadmap-tick refuses a .git log path and a mis-cased none"
type: plan
task-ref: task.342.roadmap-tick-change-log-value-guards.md
---

# Implementation Plan: roadmap-tick refuses a .git log path and a mis-cased none

> Requirements and success criteria: [task.342.roadmap-tick-change-log-value-guards.md](task.342.roadmap-tick-change-log-value-guards.md)

## Overview

Two `usage` refusals in `shared/resources/roadmap-tick.js`'s CLI entry, each placed before any file is
read for the log and before any write. Tests come first and must fail red on the current engine.

## Phase-by-Phase Implementation Guide

### Phase 1: mis-cased keyword

`shared/resources/roadmap-tick.js`, after the empty-value check (`--change-log needs a path or none`):

```js
if (
  o.changeLog !== undefined &&
  o.changeLog !== "none" &&
  String(o.changeLog).toLowerCase() === "none"
)
  return usage(
    `--change-log ${o.changeLog}: the keyword is lower-case none — write none to tick without a log row, or give a file's path`,
  );
```

This leaves `const noLog = o.changeLog === "none";` as it is. Do not trim the value: `" none"`
already reaches the path branch, and this task does not change that.

### Phase 2: `.git` segment

In the path branch, directly after the `resolves outside the repository` refusal and before
`sameFile(...)`:

```js
const rel = path.relative(realish(root), realish(abs));
if (rel.split(path.sep).some((seg) => seg.toLowerCase() === ".git"))
  return usage(
    `--change-log ${o.changeLog} is inside a .git directory — git never stages it, so the log row would not be committed; name a tracked file, or use none`,
  );
```

`realish` is called twice on the same inputs as the containment test. Either hoist both results into
`const` bindings, or accept the second call (it is cheap). Never use the unresolved `abs` for the
check: the symlink test and its mutation hold that.

### Phase 3: docs and bundle

- `docs/reference/configuration.md`, the `developNext.roadmapChangeLog` row, beside the outside-the-repository
  sentence: "A path under any `.git` directory (including through a symlink) is refused as `usage`: git
  never stages it. The keyword is lower-case `none`; `NONE` or another case variant is `usage`."
- `roadmap-tick.js` header comment, the `usage` line (`:80`). Add the two new refusals beside the
  outside-the-repository one.
- `CHANGELOG.md` `[Unreleased]`, under a new `### Changed` subsection (`[Unreleased]` is empty today,
  and this is a breaking change):
  "`roadmap-tick.js --change-log` refuses a path inside a `.git` directory and a mis-cased `none` as
  `usage`, exit 2, with nothing written (task 342)."
- `npm run bundle`, then `npm run bundle:check`.

## Key Patterns and References

- The usage-refusal test shape to copy: `roadmap-tick.test.mjs`
  `"--change-log outside the repository is refused before anything is written …"` (T341-QA-2). It
  loops over values and asserts reason, status and message, then checks the files are unchanged and
  runs a control.
- Fixtures: `withHistory(t, NO_LOG, HIST_ONE)` and `HIST_REL`. `sandbox()` already creates `sb.dir/.git`,
  so `mkdirSync(path.join(sb.dir, ".git", "info"))` is enough for the direct case.

## Testing Approach

```js
test("--change-log NONE / None / nOnE is a usage error, nothing written, even with a file of that name (task.342)", (t) => {
  for (const value of ["NONE", "None", "nOnE"]) {
    const sb = withHistory(t, NO_LOG, HIST_ONE);
    for (const extra of [[], ["--check"]]) {
      const r = tick(sb, "T1", 7, ["--change-log", value, ...extra]);
      assert.equal(r.out.reason, "usage", value);
      assert.equal(r.status, 2, value);
      assert.match(r.out.message, /lower-case none/, value);
    }
    assert.equal(readFileSync(sb.file, "utf8"), NO_LOG);
  }
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  writeFileSync(path.join(sb.dir, "NONE"), HIST_ONE);
  assert.equal(tick(sb, "T1", 7, ["--change-log", "NONE"]).out.reason, "usage");
  assert.equal(readFileSync(path.join(sb.dir, "NONE"), "utf8"), HIST_ONE);
  assert.equal(readFileSync(sb.file, "utf8"), NO_LOG);
});

// Test B, its own test() so the keyword-refusal mutation reddens Test A alone (task.342 review, Q1).
test("--change-log none still ticks with no log row (task.342 control)", (t) => {
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  assert.equal(tick(sb, "T1", 7, ["--change-log", "none"]).out.reason, "ticked-no-log");
});
```

The `.git` cases are four separate `test()`s plus one control `test()` (Tests C–F in task § 6), so each
§ 8 mutation reddens only the test it names:

- **Test C:** `.git/info/history.md` and `sub/.git/h.md` (`mkdirSync` the parents).
- **Test D:** `.GIT/h.md`. This works on Linux only: on a case-insensitive filesystem the `.GIT`
  `mkdirSync` throws EEXIST, because `sandbox()` has already made `.git`.
- **Test E:** `logs/history.md`, where `symlinkSync(path.join(sb.dir, ".git"), path.join(sb.dir, "logs"))`.
- **Test F (controls):** `.github/history.md`, `git/history.md` and `.gitignore-notes.md` must each
  answer `ticked`. `mkdirSync` the directories. Use a fresh sandbox per control, because one tick
  changes the row.

In each refusal test, write `HIST_ONE` into the target first, then assert it is unchanged.

Confirm each new test is red on the current engine before Phase 1 or 2 lands, then run the § 8
mutations.
