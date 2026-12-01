---
id: task.341.plan
title: "Implementation Plan: The roadmap tick works without a Change Log in the roadmap"
type: plan
task-ref: task.341.roadmap-tick-change-log-mode.md
---

# Implementation Plan: The roadmap tick works without a Change Log in the roadmap

> Requirements and success criteria: [task.341.roadmap-tick-change-log-mode.md](task.341.roadmap-tick-change-log-mode.md)

## Overview

Add a `changeLog` option to the pure core (`{ mode: "roadmap" | "none" | "file", text? }`), thread it
from a new `--change-log` flag, and teach `tick-in-pr.js` and the two SKILL.md files about the second
file. Unset must take exactly today's code path.

## Phase 1: `none` mode

**`shared/resources/roadmap-tick.js`**

- `parseArgs`: add `"--change-log": "changeLog"`. In `main`: `none` → `{ mode: "none" }`; absent →
  `{ mode: "roadmap" }`; a path is Phase 2. `--change-file` is required only when the mode is not
  `none` and `--check` is not set.
- `tickRoadmap`: after the row is chosen (`rowIdx`, `rowLine`), branch **before** `findChangeLog`:

  ```js
  if (opts.changeLog && opts.changeLog.mode === "none") {
    if (row.ticked) {
      const named = tickedPrs(rowLine);
      if (!named.includes(pr)) return fail("ticked-other", /* same message as today */, facts);
      return { reason: "already", exitCode: 0, changeLog: "none", ...facts, message: "…" };
    }
    if (check) return { reason: "would-tick-no-log", exitCode: 0, changeLog: "none", ...facts, message: "…" };
    // build the ticked row exactly as the `outstanding` branch does today (extract a helper
    // `tickedRowLine(rowLine, { pr, prUrl, detail, note, wording })` and use it in both places)
    // self-check: tickRoadmap(newText, { ...opts, check: false }) must be `already`
    return { reason: "ticked-no-log", exitCode: 0, changeLog: "none", text: newText, ...facts, message: "…" };
  }
  ```

  `facts` here has no `changeLogLine`. Extracting `tickedRowLine` keeps the marker in one place.
- Header comment: add the three reasons to the Reasons table and a "Where the Change Log lives"
  section.

## Phase 2: path mode

- `main`: a value other than `none` is a path, resolved against the repository root (`git rev-parse
  --show-toplevel` from the roadmap's directory; fall back to `process.cwd()` when not a repository).
  If it resolves to the roadmap itself, use `{ mode: "roadmap" }`. Read it; a read error →
  `unreadable`, exit 1.
- Add `countChangeLogs(lines)`: the number of non-fenced Change Log headings each followed by a table
  (reuse `findChangeLog`'s loop; refactor it to take a start index). `> 1` → `ambiguous-change-log`.
- Core: when `mode === "file"`, run the existing log logic on `opts.changeLog.text` instead of the
  roadmap lines. Return `{ text: newRoadmap, logText: newLog }`. The self-check calls the core with
  `changeLog: { mode: "file", text: newLog }` on `newRoadmap`.
- `main` writes `logText` first (temp + rename beside the log file), then `text`. Emit
  `changeLogFile: <repo-relative path>`.
- Update the `:427` comment: the branch is now reachable by a crash between the two renames.

## Phase 3: `tick-in-pr.js`

- `parseArgs`: `"--log-file": "logFile"`, optional on `probe`, `needs-rebase`, `drop`, `refusal`.
- `needsRebase(exec, base, rels)`: accept an array; `stale` if any changed. Callers pass
  `[rel, logRel].filter(Boolean)`.
- `drop`: allowed sets are `[rel]` or `[rel, logRel]` (sorted compare).
- `probe`: run the dirty check over both paths.
- Bundled copies follow via `npm run bundle`.

## Phase 4: callers

Measure first:

```bash
grep -n "roadmap-tick.js\|tick-in-pr.js\|git add" skills/develop-next/SKILL.md skills/develop-batch/SKILL.md
```

- Config table (`develop-next/SKILL.md:26` area): add `developNext.roadmapChangeLog`.
- No run-state field: `{tickFile}` is a placeholder, not a run-state key. Each block takes
  `{roadmapChangeLog}`, substituted from `developNext.roadmapChangeLog` like `{roadmapPath}` (empty
  when unset).
- In every block that calls the engine or `tick-in-pr.js`, build the flag as an array:

  ```bash
  CL="{roadmapChangeLog}"   # substituted; empty when unset
  CL_ARGS=(); [ -n "$CL" ] && CL_ARGS=(--change-log "$CL")
  LF_ARGS=(); case "$CL" in ""|none) ;; *) LF_ARGS=(--log-file "$CL") ;; esac
  ```

  Note the `{…}` substitution guard: an empty value must still pass it (the guard checks for a literal
  `{`, so it does).
- `git add` sites: build an array, never a `${X:+…}` expansion:
  `ADD=("$FILE"); case "$CL" in ""|none) ;; *) ADD+=("$CL") ;; esac; git add "${ADD[@]}"`.
- The `in-task-pr` resume `--check` case (`:851`–`:867`): `0:would-tick|0:would-complete|0:would-tick-no-log`.
- Step 4 roadmap arm reason prose: `ticked-no-log` routes as `ticked`; add `ambiguous-change-log` to the
  exit-1 list; the `already` commit check diffs both files.
- Step 0.1 b (`:165`): add the configured path to the `git diff --quiet HEAD --` list when it is a path.
- `develop-batch/SKILL.md` Step 3.5 roadmap arm (`:659`–`:670`): the same flags and `git add`.
- `docs/reference/configuration.md`: a row after `developNext.roadmapPath` (`:316`) and the example
  block near `:167`.
- `CHANGELOG.md` `[Unreleased]` → `### Added`.
- `npm run bundle`, then `npm run bundle:check`.

## Key patterns and references

- Reasons and exit codes follow `registry-tick.js` / task.337: success family exits 0, every exit-1
  reason writes nothing.
- Fixtures: build them in the test as strings, as `roadmap-tick.test.mjs` does today; temp dirs removed
  in `t.after` (obs #137).
- Do not copy the consumer's name or paths into shipped files (`tests/no-consumer-names.test.js`).

## Testing approach

See the task's § 8. Run `npm run test:remote`; before push, `CI=true`.
