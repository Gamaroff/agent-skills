---
id: task.360.plan
title: "Implementation Plan: finalise bug-path follow-ups from task 359"
type: plan
task-ref: task.360.finalise-bug-path-follow-ups.md
---

# Implementation Plan: finalise bug-path follow-ups from task 359

> Requirements and success criteria: [task.360.finalise-bug-path-follow-ups.md](task.360.finalise-bug-path-follow-ups.md)

## Overview

All the changes are in `skills/finalise/SKILL.md` and its two test files. Write the tests red first,
then change the prose blocks, then bundle and mutation-prove.

## Phase-by-Phase Implementation Guide

### Phase 1: Red tests

**`evals/shared/tests/finalise-bug-mode.test.mjs` (case table at ~348-392):**

- Add a `halt: true` field to each case with `hint: true` today (`bug.14.x/bug.14.name.md` → task,
  `story.7.4.bug.4.name.md` → story, and the others at :362).
- In the executed loop: for `halt` cases, assert a non-zero exit and that stdout matches
  `/^HALT: .*is a bug report — re-run as \/finalise --bug /m`. Do not read a resolved kind. For the
  other cases keep today's assertions, and assert that no case prints `^hint: `. The hint is gone.
- Rename the test title: "every non-bug input resolves to a DEFINED kind, and a bug path without
  --bug HALTs".

**`shared/resources/tests/finalise-6a-registry-staging.test.mjs`:**

- Slice each 7.4 block the way the existing 7.4 cases do. Run each without substituting
  `{document-path}`, with a stub `registry-tick.js` on the path that writes a marker file when it
  runs. Assert exit 1, a `HALT:` line, and no marker file.
- Row-text case: extract the `not-a-lifecycle-status` row. Assert it does not match `/warns/`, matches
  `/status owner|develop-bug/`, and still matches `/unstaged row/` and `/never edit the status/`.

### Phase 2: SKILL.md

**Document-kind block (`:76`):**

```bash
  if printf '%s' "$(basename "$DOC_FILE")" | grep -qE '(^|\.)bug\.[0-9]+\.'; then
    echo "HALT: $(basename "$DOC_FILE") is a bug report — re-run as /finalise --bug $DOC_FILE (a task run would write status: accepted at 7.2, which 7.7 refuses)"
    exit 1
  fi
```

Rewrite the paragraph at `:81` to match. Drop "nothing that calls this skill today changes
behaviour": a bug path without the flag now stops.

**7.4 calls (`:2074`, `:2146`):**

```bash
DOC_PATH="{document-path}"
case "$DOC_PATH" in *'{'*|'') echo "HALT: DOC_PATH must be substituted into this block (an unsubstituted placeholder found)"; exit 1 ;; esac
node .agents/skills/finalise/references/registry-tick.js --file "$DOC_PATH" --stage --json
```

Add a row to each table: "exit non-zero, or no `reason` in the output → HALT and show the engine's
stderr: the call was wrong, not the registry."

**7.4 `not-a-lifecycle-status` row:** "the bug file's status is outside the bug lifecycle → the
**unstaged row** case; never edit the status. The engine's message ends 'Fix the file's status'. That
advice is for the bug's status owner (develop-bug), not an action for finalise."

**Sweep:** `grep -n "hint\|without \`--bug\`\|task mode\|warns" skills/finalise/SKILL.md`. Rewrite each
sentence that describes a bug path running in task mode. The 6a `BUG_REG` comment ("In task mode 7.2
has already written `accepted`…") becomes: the path stops at the Document-kind block; the guard
remains for a hand-run block.

### Phase 3

- `npm run bundle`, then `npm run bundle:check`.
- Mutation proofs: restore the hint and confirm the `halt` cases go red; delete each `case` guard and
  confirm its placeholder case goes red; put "warns" back and confirm the row-text case goes red.
- CHANGELOG `[Unreleased]` → `### Changed`: "`/finalise` refuses a bug report run without `--bug` at
  its first block (task 360)."

## Key Patterns and References

- Placeholder guard shape: every Step 7 block in `skills/finalise/SKILL.md`, for example the 6b
  `case "$STEM$DOC_KIND" in *'{'*)` line.
- Executed-block slicing: the existing 7.4 cases in `finalise-6a-registry-staging.test.mjs`.

## Testing Approach

Both test files run in bash and zsh through their existing shell loop. Use the files' existing temp
helpers for scratch repos.
