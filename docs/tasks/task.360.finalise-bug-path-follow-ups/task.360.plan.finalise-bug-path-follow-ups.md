---
id: task.360.plan
title: "Implementation Plan: finalise bug-path follow-ups from task 359"
type: plan
task-ref: task.360.finalise-bug-path-follow-ups.md
---

# Implementation Plan: finalise bug-path follow-ups from task 359

> Requirements and success criteria: [task.360.finalise-bug-path-follow-ups.md](task.360.finalise-bug-path-follow-ups.md)

## Overview

The changes are in `skills/finalise/SKILL.md`, one sentence of
`skills/develop-bug/references/develop-bug-step-7-close-bug.md`, and two test files. Write the tests red
first, then change the blocks and prose, then bundle and mutation-prove.

## Phase-by-Phase Implementation Guide

### Phase 1: Red tests

**`evals/shared/tests/finalise-bug-mode.test.mjs` (case table at :347, loop to ~:400):**

- Add a `halt: true` field to each case with `hint: true` today (`bug.14.x/bug.14.name.md` → task,
  `story.7.4.bug.4.name.md` → story, and `task.67.bug.3.name.md` at :362).
- In the executed loop: for `halt` cases, assert a non-zero exit and that stdout matches
  `/^HALT: .*is a bug report — re-run as \/finalise --bug /m`. Do not read a resolved kind. For the
  other cases keep today's assertions, and assert that no case prints `^hint: `. The hint is gone.
- Rename the test title: "every non-bug input resolves to a DEFINED kind, and a bug path without
  --bug HALTs".
- **Second pin, `:1447-1459`** ("SKILL.md resolves the kind once and hints on a bug path without
  --bug"): retitle it to "…and HALTs on a bug path without --bug", and replace `/hint: .*bug report/`
  with the HALT text.
- **Stale-prose scan** (new): "no finalise or develop-bug Step 7 prose describes hint-and-continue".
  It reads `skills/finalise/SKILL.md` and `develop-bug-step-7-close-bug.md`, collapses whitespace so a
  wrapped sentence still matches, and fails on any of these five phrases:

  | Phrase | Where it is today |
  | --- | --- |
  | `the hint is all the path check does` | finalise `:81` |
  | `continuing in $DOC_KIND mode as invoked` | finalise `:76` |
  | `run without the flag — continues as a TASK` | finalise `:68-69`; strip leading `#` before collapsing |
  | `Document-kind block warns about` | finalise `:2162` |
  | `prints a hint naming the mode` | develop-bug Step 7 `:43` |

  The non-vacuity case feeds the same matcher the five pre-change sentences, inlined, and each must be
  flagged. The claim is bounded to these five. Do not widen the matcher to "any restatement".

**`shared/resources/tests/finalise-6a-registry-staging.test.mjs`:**

- The stage block already has a slicer (`stage74Block`, from the marker
  `# --- 7.4 bug registry stage (task 359) ---`). The task-tick block has neither marker nor slicer, and
  `tick()` calls the engine directly. Add a marker, `# --- 7.4 task registry tick (task 360) ---`, and a
  slicer beside `stage74Block`.
- Run each block without substituting `{document-path}`, with a stub engine at the scratch repo's
  `.agents/skills/finalise/references/registry-tick.js` that writes a marker file when it runs. Assert
  exit 1, a `HALT:` line, and no marker file. `scratch()` makes that path a symlink to the real engine:
  remove the link before writing the stub, or the write goes through it into the source file.
- Run each block substituted, with a stub engine that exits 2. Assert exit 1 and a `HALT:` line.
- Control: the substituted blocks with the real engine still print a `reason` and exit 0.
- Row-text case: extract the `not-a-lifecycle-status` row. Assert it does not match `/warns/`, matches
  `/status owner|develop-bug/`, and that its action cell still matches `/unstaged row/` and
  `/never edit the status/`, and does not match `/re-run/` (the QA-5 case at :758-760 reads the same cell).

### Phase 2: SKILL.md and the develop-bug reference

**Document-kind block (`:76`):**

```bash
  if printf '%s' "$(basename "$DOC_FILE")" | grep -qE '(^|\.)bug\.[0-9]+\.'; then
    echo "HALT: $(basename "$DOC_FILE") is a bug report — re-run as /finalise --bug $DOC_FILE (a task run would write status: accepted at 7.2, which 7.7 refuses)"
    exit 1
  fi
```

Rewrite the `*)` arm's comment at `:68-70` ("a general bug … run without the flag — continues as a TASK").
The arm stays, for a basename that is none of the three kinds. Rewrite the paragraph at `:81` to match.
Drop "nothing that calls this skill today changes behaviour": a bug path without the flag now stops.

**7.4 calls (`:2074`, `:2146`):**

```bash
DOC_PATH="{document-path}"
case "$DOC_PATH" in *'{'*|'') echo "HALT: DOC_PATH must be substituted into this block (an unsubstituted placeholder found)"; exit 1 ;; esac
node .agents/skills/finalise/references/registry-tick.js --file "$DOC_PATH" --stage --json \
  || { echo "HALT: registry-tick.js exited non-zero — the call was malformed or the engine crashed; its stderr is above"; exit 1; }
```

The bug-registry block takes the same shape around its `--bug-status --stage` call. Four constraints come
from the tests that read it:

- The binding and the guard go **after** the marker line, or the slice does not hold them.
- No `if` and no `DOC_KIND` in the block. Use `||`, never `if ! node …`.
- Exactly one `--bug-status` call.
- The engine's JSON stays on stdout. Do not capture it in a variable.

Add a row to each table: "exits non-zero, or prints no `reason` → the block HALTs (for a missing `reason`,
HALT yourself): the call was wrong, not the registry. Fix the path and run the block again."

**The two "Every outcome exits 0" sentences (`:2126`, `:2154`):** say that every `reason` exits 0 and never
blocks acceptance, and that a non-zero exit is not an outcome. Keep the rest of `:2126`'s argument.
`docs/standards/task-registry.md:50` says the same thing about outcomes and stays true.

**7.4 `not-a-lifecycle-status` row:** "the bug file's status is outside the bug lifecycle" → "the
**unstaged row** case; never edit the status. The engine's message ends 'Fix the file's status'. That
advice is for the bug's status owner (develop-bug), not an action for finalise."

**`skills/develop-bug/references/develop-bug-step-7-close-bug.md:43`:** the flagless run HALTs at
finalise's first block with nothing written. Keep the "**The flag is not optional.**" lead and the obs #69
reason.

**Sweep**, from the repository root:

```bash
git grep -nE "hint|without (the flag|\`--bug\`)|task mode|warns about|continues as a TASK" -- \
  skills/finalise/SKILL.md skills/finalise/assets skills/develop-bug/SKILL.md \
  'skills/develop-bug/references/develop-bug-*.md' docs/runbooks docs/standards
```

Rewrite each sentence that describes a bug path running in task mode. The 6a `BUG_REG` comment ("In task
mode 7.2 has already written `accepted`…") becomes: the path stops at the Document-kind block; the guard
remains for a hand-run block.

### Phase 3

- `npm run bundle`, then `npm run bundle:check`. `npm run validate -- skills/finalise/` and
  `npm run validate -- skills/develop-bug/`. The catalog needs no regeneration: no `description` changes.
- Mutation proofs, each recorded in the QA report with the test that went red: restore the hint (the
  `halt` cases); delete each `case` guard (its placeholder case); delete each `|| { … }` (its
  engine-exits-2 case); put "warns" back (the row-text case); put one stale phrase back (the scan).
- CHANGELOG `[Unreleased]` → `### Changed`: "`/finalise` refuses a bug report run without `--bug` at
  its first block (task 360)."

## Key Patterns and References

- Placeholder guard shape: the guarded Step 7 blocks in `skills/finalise/SKILL.md`, for example the 6b
  `case "$STEM$DOC_KIND" in *'{'*)` line.
- Executed-block slicing: the existing 7.4 cases in `finalise-6a-registry-staging.test.mjs`.

## Testing Approach

Both test files run in bash and zsh through their existing shell loop (CI installs zsh). Use the files'
existing temp helpers for scratch repos, and remove each directory in a `finally`, as they do.
