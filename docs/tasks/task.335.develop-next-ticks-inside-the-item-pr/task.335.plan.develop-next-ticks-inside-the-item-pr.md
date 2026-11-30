---
id: task.335.plan
title: "Implementation Plan: develop-next ticks inside the item's own PR"
type: plan
task-ref: task.335.develop-next-ticks-inside-the-item-pr.md
---

# Implementation Plan: develop-next ticks inside the item's own PR

> Requirements and success criteria: [task.335.develop-next-ticks-inside-the-item-pr.md](task.335.develop-next-ticks-inside-the-item-pr.md)

## Overview

Put every decision in `tick-in-pr.js`: which route to take, whether a tick is already there, whether a rebase is needed, and whether a commit may be dropped. Then the SKILL.md prose only calls the engine and acts on its `reason`. The edits stay where they are: the roadmap arm's prose and `registry-tick.js --annotate --stage`.

## Phase-by-Phase Implementation Guide

### Phase 0: the `--wording` mode (decision 2, revised 2026-11-30)

- **`roadmap-tick.js`**: split the writer from the recogniser.
  - `markerFor(wording)` returns `**accepted + merged**` or `**accepted**`. `leadFor(item, pr, wording)` returns `**<id> accepted + merged — PR #<n>**` or `**<id> accepted, PR #<n>**`.
  - Recognition uses one regex for each: `/\*\*accepted(?: \+ merged)?\*\* \(\[PR #(\d+)\]\(/g` for the marker, and a lead matcher that accepts both lead shapes for the given item and PR.
  - Keep the export names `leadFor` and `tickedPrs`, and add `wording` as an optional parameter defaulting to `merged`, so the existing tests keep passing unchanged.
  - `self-check-failed` runs on the text in the chosen wording.
- **`registry-tick.js`**: `prText = \`PR #${opts.pr} ${opts.wording}\``, where `opts.wording` defaults to `merged` and is validated in the argument parser.
- **`select-next.mjs` `mergedPrNote`**: `/\bPR #(\d+) (merged|accepted)\b/`. Return `` `PR #${m[1]} ${m[2]}` `` so the skip reason quotes the actual phrase.
- **Mutations to prove**:
  - make the marker regex `merged`-only → resume state 3 and the cross-wording matrix go red;
  - revert `mergedPrNote` → the `accepted` registry skip test goes red;
  - default `--wording` to `accepted` → the byte-identical default test goes red.

### Phase 1: `shared/resources/tick-in-pr.js`

Shape it like `ci-tree-equivalence.js`: a pure core plus thin git/forge thunks, `--json` printing `{ reason, … }`, and exit codes `0` for an answer, `1` for a guard or HALT answer, `2` for usage.

```
tick-in-pr.js route        --tick-via <push|pr|in-task-pr> --skill <develop-next|develop-batch> --pr-base <b> --base <b> --json
  → { reason: "in-task-pr" }
  | { reason: "pr", why: "epic-integration" | "batch-unsupported" }
  | { reason: "push" } | { reason: "pr" }
tick-in-pr.js probe        --branch <item-branch> --source <roadmap|task-registry> --file <path> --item <id> --pr <n> --json
  → none | on-branch {sha} | on-branch-unpushed {sha}      (exit 0)
  | uncommitted | unknown {detail}                         (exit 1)
tick-in-pr.js needs-rebase --base <b> --file <path> --json   → fresh | stale
tick-in-pr.js drop         --commit <sha> --file <path> --json → dropped (exit 0) | refused {why} (exit 1)
```

- **probe, roadmap**: read `<file>` at `origin/<branch>`, then at the local `<branch>`, through `parseRoadmap` imported from `skills/develop-next/scripts/select-next.mjs`. Use the import path of the bundled copy, the same `SELECTOR` path the Step 0.1 block uses, so the item-branch and base readings cannot disagree. The row must be ticked, and the commit that ticked it must be found by `git log -1 --format=%H -- <file>` on that ref and must be the branch tip. A tick buried under later commits is `unknown`: someone committed on top, and the owner decides.
- **probe, task-registry**: the row's raw text is matched with `mergedPrNote` from the same module. Answer `on-branch` only when it names `--pr`.
- **Dirty check first**: `git diff --quiet HEAD -- <file>`, exactly as Step 0.1's `uncommitted` rule does (`SKILL.md:151`).
- **needs-rebase**: `mb=$(git merge-base HEAD origin/<base>)`, then `git diff --quiet "$mb" origin/<base> -- <file>`. Exit 0 → `fresh`, exit 1 → `stale`, anything else → `unknown` (exit 1). Fetch `origin/<base>` first and treat a failed fetch as `unknown`.
- **drop**: require `git rev-parse HEAD` = `--commit` and `git diff --name-only <sha>^ <sha>` = exactly `<file>`. Then `git reset --hard <sha>^`. The guard is what makes `--hard` safe: the commit holds nothing but the tick.

### Phase 2: push-policy site

Read the `SITES` table at the top of `shared/resources/push-policy.sh` and the meaning of each rule (`reader`, `end`, `delta`, `spent`, `pause`). The tick push has to reach the remote before Step 3's head-SHA check reads `headRefOid`. Pick the rule that always answers `push` for that reason, and record the choice and why in the implementation report. Add the row, then run `bash shared/resources/push-policy.sh --self-test`.

### Phase 3: `skills/develop-next/SKILL.md`

Before editing, read the pinning tests:

- `evals/develop-next/protocol/skill-shape.test.mjs:619`
- `shared/resources/tests/tick-pr.test.mjs:832-838`

The changes:

1. **Config table** (`:30`): `push` (or `pr`, or `in-task-pr`), used in Steps 0, 3 and 4.
2. **Run state** (`:42-64`): add `"tickCommit": null`. Add one sentence: "the SHA of a tick committed on the item branch under `in-task-pr`; `ticked` still means the tick is on `<baseBranch>`".
3. **Step 0.1 b**: add a bullet for `merged: false` under `in-task-pr`. Run `probe` on the item branch (its name comes from the PR: `headRefName` on GitHub, `source.branch.name` on Bitbucket).
   - `on-branch`: write `tickCommit`.
   - `on-branch-unpushed`: leave it for Step 3, which pushes it.
   - `uncommitted` / `unknown`: HALT.

   **Step 0.1 c**: the existing `dispatched: true, merged: false, accepted → Step 3` row already routes correctly. Add a sentence that Step 3's in-PR block reads `tickCommit` and does not re-tick.
4. **Step 3**: a new item between "Pipeline completeness" and "Head-SHA check", titled "Under `tickVia: in-task-pr`, tick in the PR". Give it one fenced block per engine call, each with the `# INPUTS … case … *'{'*) HALT` guard the tick blocks use (`SKILL.md:664-666`). The merge-refusal retry goes after the existing "On merge failure" line (`:578`): one retry via `drop` → rebase → re-tick, then HALT. On a successful merge under in-PR, write `merged: true, ticked: true` in one jq write.
5. **Step 4**: under `in-task-pr`, after the re-sync, run Step 0.1's `row_state` against `origin/<baseBranch>`.
   - `ticked` → nothing to write, go to Step 5.
   - `not-ticked` → take the `pr` route as written.

   Add the explicit in-PR template to the roadmap arm: `✅ **accepted** ([PR #N](url), QA PASS S/100)`, written by `roadmap-tick.js --wording accepted`. The Change Log description may name the PR, QA cycles and scores, the 5c verdict and the DoD, but **never a merge-commit SHA or a merge-gate result**.

### Phase 4: fallbacks, docs and release

- `skills/develop-batch/SKILL.md:647`: one sentence. Under `in-task-pr`, `route --skill develop-batch` answers `pr` with `batch-unsupported`. Log it and take the `pr` route (task 336 lifts this).
- `docs/reference/configuration.md:171`, `:320`: add the third value. Name the three fallbacks and say that an older install reads `in-task-pr` as `push`.
- Doc sweep: `git grep -n -i "tick" docs/operations/workflows.md docs/runbooks/story-development.md docs/runbooks/unattended-overnight-runs.md`, then fix each line that says the tick always follows the merge.
- `npm run bundle`, then `npm run bundle:check`.

## Key Patterns and References

- Engine shape: `shared/resources/ci-tree-equivalence.js` (thunks, `--json`, `reason`)
- Block guards: `SKILL.md:664-666`
- Fetch-failure-is-not-absence: Step 0.1 `unknown` and `tick-pr.test.mjs:389`, ":678"
- Bitbucket time limits: `tick-pr.test.mjs:297`

## Testing Approach

- `shared/resources/tests/tick-in-pr.test.mjs`, using `node:test` and temp repos with a bare `origin`, cleaned in `t.after`. Use the existing fixture helpers in `tick-pr.test.mjs` (the start of that file) rather than new ones.
- Mutations to prove:
  - make `probe` return `none` on a failed fetch → the `unknown` test goes red;
  - make `needs-rebase` ignore `--file` → the "base moved elsewhere" test goes red;
  - remove `drop`'s file guard → the "touches more than the file" test goes red;
  - skip the `probe` call in the resume path → the one-row test goes red.
