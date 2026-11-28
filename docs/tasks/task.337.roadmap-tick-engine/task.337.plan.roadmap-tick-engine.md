---
id: task.337.plan
title: "Implementation Plan: One engine writes the roadmap tick"
type: plan
task-ref: task.337.roadmap-tick-engine.md
---

# Implementation Plan: One engine writes the roadmap tick

> Requirements and success criteria: [task.337.roadmap-tick-engine.md](task.337.roadmap-tick-engine.md)

## Overview

Copy `registry-tick.js`'s shape: a pure core over the file's text, a thin CLI, `--json` with `reason`, and exit codes 0, 1 and 2. The row is found with `parseRoadmap` from `select-next.mjs`, never with a second pattern. The Change Log is appended by header name. `change-log.js` is not used, because it widens two-column tables.

## Phase-by-Phase Implementation Guide

### Phase 1: `shared/resources/roadmap-tick.js`

- **Core**: `tickRoadmap(text, { item, pr, prUrl, detail, note, change, date, author, check })` returns `{ reason, text }`.
  1. Run `parseRoadmap(text).rows.filter(r => r.id === item)`. If the count is 0 → `no-row`; if it is above 1 → `duplicate-row`. Get the row's line index. If `parseRoadmap` exposes no line index, add one to its row object in `select-next.mjs`. That is the only edit to the selector, and its own tests must stay green.
  2. Is the row ticked? Does it name `PR #${pr}` (`/\bPR #(\d+)\b/` within the marker)?
  3. Find the `## Change Log` heading, the table header line after it, and the end of that table. Is there a row whose change cell names `PR #${pr}`?
  4. Decide the `reason` as the task's § 3 table says. For `ticked` or `completed`, build the new text.
- **Version**: the newest row is the table's **last** row, since the table is append-only. `^(\d+)(?:\.(\d+))?$` → increment the last group. Anything else → `version-unparseable`.
- **Cells**: escape `|` in the change text as `\|`, and turn newlines into spaces. One row, one line.
- **CLI**: read `--note-file` and `--change-file` (both written by the caller with the Write tool). `--check` never writes. Write through a temp file plus `rename` in the same directory.
- **Imports**: `select-next.mjs` is ESM, so make the engine `.mjs`, or use dynamic `import()` from a `.js` CommonJS file, as the Step 0.1 block does (`develop-next/SKILL.md:164-166`). Bundled copies must resolve the selector path from the skill's `scripts/`. Check how `bundle_skill.py` rewrites a `shared/resources` → `skills/*/scripts` reference before choosing, and pick the form an existing bundled engine already uses.

### Phase 2: call sites

- `develop-next/SKILL.md` Step 4 § `item.source = roadmap`. Replace steps 1–2 with:
  - "Write the row note and the Change Log text with the Write tool, each in a call of its own." Then a fenced block:

    ```bash
    # INPUTS, substituted into THIS block: every {…}.
    ROADMAP="{roadmapPath}"; ITEM="{id}"; PR="{pr}"; PR_URL="{prUrl}"; DETAIL="{detail}"
    case "$ROADMAP$ITEM$PR$PR_URL$DETAIL" in *'{'*) echo "HALT: substitute every input"; exit 1 ;; esac
    command node .agents/skills/develop-next/references/roadmap-tick.js --file "$ROADMAP" --item "$ITEM" \
      --pr "$PR" --pr-url "$PR_URL" --detail "$DETAIL" \
      --note-file .claude/state/tick-note.md --change-file .claude/state/tick-change.md --author Claude --json
    ```

  - Then: `ticked` / `completed` → step 3 (epic), then step 4 (commit and push); `already` → no commit, still push (a resume); exit 1 → HALT with the reason.
- `develop-batch/SKILL.md` Step 3.5: "tick the row with `roadmap-tick.js` exactly as `develop-next` Step 4 § `item.source = roadmap` says, with the script under `.agents/skills/develop-batch/references/`".

### Phase 3

- `npm run bundle`, `npm run bundle:check`, `CHANGELOG.md`.

## Key Patterns and References

- `shared/resources/registry-tick.js`: the reason vocabulary and the idempotence shape
- `develop-next/SKILL.md:664-666`: the input guard

## Testing Approach

- Fixtures as inline strings; temp files under `os.tmpdir()`, removed in `t.after`.
- Mutations are listed in the task's § 8.
