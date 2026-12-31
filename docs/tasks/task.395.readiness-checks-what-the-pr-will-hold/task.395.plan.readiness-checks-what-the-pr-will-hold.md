---
id: task.395.plan
title: "Implementation Plan: Readiness checks what the PR will hold"
type: plan
task-ref: task.395.readiness-checks-what-the-pr-will-hold.md
---

# Implementation Plan: Readiness checks what the PR will hold

> Requirements and success criteria: [task.395.readiness-checks-what-the-pr-will-hold.md](task.395.readiness-checks-what-the-pr-will-hold.md)

## Overview

Two small changes in `pr-readiness.sh`, then one table row in the pipeline.

## Phase 1: the record rule

Add near `changed()`:

```bash
# A pipeline record, by name. Only asked of paths under the work item's directory.
is_record() {
  local name=${1##*/}
  case "$name" in
    *.md|*.yml|*.yaml|*.json|*.txt|*.svg|*.png|*.jpg|*.jpeg|*.gif) return 0 ;;
    *.qa.[0-9]*.*) return 0 ;;
  esac
  return 1
}
```

In `compare()`:

- remove `[ -z "$prefix" ] || spec+=(":(exclude,top,literal)$prefix")`;
- in the `rows` loop, `continue` when `prefix` is set, `$path` starts with it and `is_record "$path"`;
- in the `conflicted` loop, replace the prefix skip with the same two conditions.

An empty `prefix` (the lock names the repository root) must still skip nothing. `.claude/state` stays
excluded by the pathspec. A deleted row carries the all-zero blob and is judged by name like any other.

## Phase 2: the untracked reason

Read `PREPARE_CMD` and `TEST_CMD` (already done at `PREPARE_CMD=$(config prepareCommand)`), then before
the prepare block:

```bash
if [ -n "$PREPARE_CMD$TEST_CMD" ]; then
  PATHS=$(git -c core.quotePath=false ls-files --others --exclude-standard | ...)
  # drop .claude/, and records under the work item's directory
  [ -z "$PATHS" ] || finish untracked-files
fi
```

- `ls-files --others` lists files, not directories, and runs from the top level (the script already
  `cd`s there).
- `prefix` is computed inside `compare()` today and only under `late`. Move it out so both checks share
  it. Under `early` with no lock there is no work item: nothing is a record.
- `finish` leaves `prepare` and `test` at `not-run`.

## Phase 3: pipeline prose

- The row goes in `develop-pipeline-step-4-create-pr.md`, readiness table, beside `dirty-tree`.
- The Guard block moves paths that are outside every scope directory. An untracked file inside a scope
  directory is either this run's work (commit it) or not (move it aside by hand is not allowed; HALT and
  name it). State this in the row.
- The Guard appends to `.claude/state/step4-held-paths.txt` and reuses `step4-hold-dir.txt`; a second
  run after Restore creates a new hold directory. Step 8 reads the held-paths record.
- `shared/resources/tests/step-4-leak-check.test.mjs` and `step-8-completion-checklist.test.mjs` read
  the hold records (`grep -rl 'step4-held-paths' shared/resources/tests`); look there before adding a
  test for a second Guard run.

## Key Patterns and References

- `finish <reason>` and the header's reason table.
- Test fixtures: `fixture()`, `advanceBase()`, `ready()` in `pr-readiness.test.mjs`.
- Edit `shared/resources/`, never a bundled copy.

## Testing Approach

The two reproductions, as tests:

1. Gate on HEAD, lock with `open_pr: late`, commit `docs/item/tool.sh`, expect `unreviewed-commits`.
2. `affectedTestCommand: "sh check.sh"`, `check.sh` sources an untracked `helper.sh`, expect
   `untracked-files` naming it.
