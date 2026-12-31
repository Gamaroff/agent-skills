---
name: develop-batch
description: "Parallel roadmap orchestrator: selects the maximal set of unblocked, write-disjoint roadmap items (via scripts/select-next.mjs --batch), fans each into its own git worktree, runs their pipelines (/develop-story, /develop-task or /develop-bug) concurrently and fully autonomously, then merges the green PRs serially — rebasing each on the new base tip — and ticks the roadmap + Change Log per item. Develop in parallel, merge serially. Crash-safe via a batch run-state file; re-running resumes where the last run stopped. Stops at an empty frontier, manual/blocked rows, planning gaps, or any pipeline HALT. Invoke with `/develop-batch`, `/develop-batch --dry-run` (read-only batch preview), or wrap in `/loop /develop-batch` for continuous runs. Sibling of develop-next (single item); this fans out the whole conflict-free frontier."
invokes: [develop-story, develop-task, develop-bug]
---

# Develop Batch — Parallel Roadmap Fan-out Orchestrator

Extends single-item `/develop-next` across the **whole conflict-free frontier**. One
invocation = the next batch of dependency-ready, write-disjoint roadmap items taken from
"outstanding" to "merged + ticked": developed **in parallel** in separate git worktrees,
then merged **serially**. Everything per-item (branching, review, develop, QA loop,
finalise, and the merge gate / roadmap tick) is delegated unchanged to the existing
pipelines and reuses `develop-next`'s merge machinery — this skill only adds the
**fan-out** and the **serial finalize lane** on top.

The whole strategy in one line: **develop in parallel, merge serially.**

Policy baseline (inherited from `develop-next`, user-ratified): auto-merge everything
green; auto-answer routine pipeline questions with the recommended option and log them;
stop at manual items, planning gaps, and any hard HALT. The one axis `develop-next` does
not consider — **write-conflict** between concurrent items — is decided here by the
`--batch` selector's `touches:` analysis, never by eye.

## When to Use This Skill

- User says `/develop-batch` (one batch) or `/loop /develop-batch` (continuous).
- User says "action the next batch", "develop the parallel frontier", "fan out the next
  worktrees and merge them".
- `--dry-run`: report which rows the batch would contain, the soft overlaps accepted, the
  rows held back by hard conflicts or an `epic-integration` epic, and the worktree commands — then stop. **Read-only** —
  no worktrees, no checkout/pull, no state file, no pipeline actions.

For a single item (no worktrees), or to stop at every phase boundary, use `/develop-next`
instead. This skill deliberately relaxes phase discipline to surface the real doable
frontier (see Step 1), so it is a **batch driver**, not a substitute for the strict
single-item loop.

## Configuration

Reads the consumer project's `skills-config.yaml`. The base keys are **shared with
`develop-next`** (same roadmap, base branch, merge gate, and strategy — so single-item and
batch runs never diverge), plus one batch-only key. Every key has a default:

| Key                              | Default                                          | Used in           |
| -------------------------------- | ------------------------------------------------ | ----------------- |
| `developNext.roadmapPath`        | `docs/development/project-completion-roadmap.md` | Steps 0, 1, 3     |
| `developNext.baseBranch`         | `develop`                                        | Steps 0, 2, 3     |
| `developNext.qualityGateCommand` | `npm run ci`                                     | Step 3 merge gate |
| `developNext.mergeStrategy`      | `merge` (one of `merge` / `squash` / `rebase`)   | Step 3            |
| `developNext.tickVia`            | `push` (or `pr`, or `in-task-pr`)                | Steps 0, 3        |
| `developNext.roadmapChangeLog`   | unset (the roadmap's own `## Change Log`)        | Steps 0, 3        |
| `developNext.roadmapChangeLogTable` | unset (the file's only Change Log table)      | Step 3            |
| `developBatch.maxParallel`       | `4`                                              | Step 2            |
| `developBatch.requireTouches`    | `false`                                          | Step 1            |
| `developBatch.resources`         | *(unset — one implicit resource)*                | Step 2            |
| `developBatch.worktreeSeedPaths` | `[]`                                             | Step 2            |
| `developBatch.worktreeRoot`      | `.worktrees`                                     | Steps 0, 1, 2, 4  |
| `developBatch.maxResumeAttempts` | `2`                                              | Steps 0, 2        |
| `developBatch.maxRebatches`      | `3`                                              | Step 5.5          |

`maxParallel` is the **global** ceiling on concurrent pipelines across all resources.
`resources` (optional) declares named execution resources with their own per-resource
capacity, test command and optional capacity probe — see
[`references/execution-resources.md`](references/execution-resources.md). **With no
`resources` declared, behaviour is unchanged from a single-lane project**: one implicit
resource at `maxParallel` capacity, and the dispatch directive renders exactly as before.
`worktreeSeedPaths` lists gitignored files to copy from the main tree into each fresh
worktree (a fresh `git worktree add` carries none, which silently changes how a
runner behaves). `worktreeRoot` is the repo-relative directory that holds the batch
worktrees: each one is `<worktreeRoot>/batch-<slug>`, **inside** the repository and
gitignored, never a sibling of the checkout. The selector refuses an absolute root, one with
a `..` segment or a control character, and one that a symlink takes outside the repository. `maxResumeAttempts` bounds re-dispatch of an externally-interrupted item;
`maxRebatches` bounds Step 5.5.

`requireTouches` (default off, non-breaking) hardens the write-footprint
assumption: when `true`, the selector is invoked with `--require-touches` so it defers all but
one un-annotated (`+own`-default) row per batch instead of merely warning — for teams that
want write-conflicts impossible by construction rather than caught at merge. Apply any
project-wide command conventions from the consumer
project's own `CLAUDE.md`/`AGENTS.md` when running these (e.g. a required prefix for
`gh`, or a Node version shim) — this skill writes the bare commands.

## Run state (crash safety + single-flight)

`develop-batch` records progress in `.claude/state/develop-batch.state.json` — a
**batch-shaped** array (the single-item analogue is `develop-next`'s
`develop-next.state.json`):

```json
{
  "startedAt": "<iso>",
  "schemaVersion": 2,
  "globalCap": 4,
  "resources": [{ "name": "local", "capacity": 1 }, { "name": "box", "capacity": 3 }],
  "probeCache": {},
  "rebatches": 0,
  "lastSelectorSignature": "",
  "items": [
    {
      "id": "T40",
      "source": "roadmap",
      "command": "/develop-task",
      "commandArg": "<path>",
      "dir": ".worktrees/batch-t40",
      "branch": "task/t40",
      "resource": "box",
      "testCommand": "ssh build-box make test",
      "attempts": 0,
      "interrupted": false,
      "haltKind": null,
      "worktreeCreated": false,
      "dispatched": false,
      "prNumber": null,
      "pipelineDone": false,
      "merged": false,
      "ticked": false,
      "tickCommit": null,
      "tickRetried": false,
      "worktreeRemoved": false,
      "halted": false
    }
  ]
}
```

The booleans remain the source of truth — `resource`/`testCommand`/`attempts`/`interrupted`/
`haltKind` are additive, and so are `tickCommit` and `tickRetried` (task.336). They mean what they
mean in `develop-next`'s run state, per item, and are written only under `tickVia: in-task-pr`: the SHA
of the tick committed on the item branch, and whether the one drop-and-retick retry is spent. A
missing one reads as `null` / `false`. A v1 state file (no `schemaVersion`, no `resource`) resumes without
migration: a missing `resource` attributes to the first configured resource, never a HALT.
**Never persist a slot counter** — in-flight is always *derived* from the item flags
(`schedule.mjs computeInflight`), which is what makes slot accounting crash-safe.

Written at batch selection, updated as each item advances, **deleted only in Step 5** once
every item is terminal (`ticked` or `halted`). This makes the parallel-develop →
serial-merge → tick sequence recoverable: a crash between any item's merge and tick can
never cause that item to be re-selected or re-dispatched. Each worktree additionally holds
its **own** `.claude/state/develop-pipeline.lock` (the pipelines write state relative to
their working directory), so concurrent pipelines never collide and each resumes
independently via its own Phase 0b machinery.

## Step 0 — Preflight

0. **Do not run this skill in plan mode.** Plan mode forbids writes, so every dispatched
   pipeline stops mid-flight quoting the plan-mode directive rather than failing its own
   gate. If plan mode is active, STOP and say so — do not dispatch. (This is observed, not
   hypothetical: it killed 4 of 5 running pipelines in a live batch.)
0b. **`pipeline.openPr: late` is refused.** A batch reads each run's PR (conflicts, checks, merge
   order) while it is still running, and a late run has none until its loop ends. Run this before
   anything else and stop on the HALT:

   ```bash
   POLICY=$(command node .agents/skills/develop-batch/references/ci-tree-equivalence.js --push-policy 2>&1) \
     || { echo "HALT: the pipeline configuration could not be read, so openPr is unknown: $POLICY"; exit 1; }
   printf '%s' "$POLICY" | grep -q '"openPr":"late"' \
     && { echo "HALT: pipeline.openPr is late — /develop-batch needs early. Set pipeline.openPr: early, or run the items with /develop-next"; exit 1; }
   true
   ```

1. **Run-state check.** If `.claude/state/develop-batch.state.json` exists, a prior batch
   did not finish — do **not** select a new batch. **Reconcile first, then route** (obs #180):
   a crash between an item's merge and its flag write leaves `merged: false` on a PR that
   merged, and routing on that flag would merge it again. For each non-terminal item (not
   `ticked`, not `halted`) with a `prNumber` and `merged: false`, read the PR's state —
   `MERGED` → set `merged: true`. Reconciliation only advances a flag, never clears one; a
   query that fails leaves the item as recorded. The rule is `develop-next` Step 0.1's.
   Under `tickVia: in-task-pr` the tick is reconciled too (task.336), in two halves, after the
   merge reconcile below:

   - **On the item branch**, the second block below: for each non-terminal item with
     `merged: false` and a `prNumber`, it asks `tick-in-pr.js probe` in the item's worktree and
     records the tick an earlier run committed (`tickCommit`). It writes nothing to the branch;
     Step 3's tick block pushes an `on-branch-unpushed` tick when the lane reaches the item.
   - **On the base**, for an item at `merged: true, ticked: false`: the resume routes it to the
     tick (Step 3 item 5), whose in-task-pr block asks `roadmap-tick.js --check` on the base after
     the pull and writes `ticked: true` on `already`. It never ticks twice. Under `push` and `pr`,
     `ticked` is still not reconciled here (a Future Improvement in task.188).

   ```bash
   # Step 0.1 reconciliation (develop-batch): merged ← the PR's state, per non-terminal item.
   STATE_FILE=.claude/state/develop-batch.state.json
   for PR_NUMBER in $(jq -r '.items[]
       | select((.ticked // false) != true and (.halted // false) != true
                and (.merged // false) != true and .prNumber != null)
       | .prNumber' "$STATE_FILE"); do
     if [ "$(gh pr view "$PR_NUMBER" --json state -q .state)" = "MERGED" ]; then
       jq --argjson n "$PR_NUMBER" '(.items[] | select(.prNumber == $n) | .merged) = true' \
         "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE"
       echo "reconciled: PR #$PR_NUMBER is MERGED — merged: true"
     fi
   done
   ```

   ```bash
   # Step 0.1 tick reconcile (develop-batch, tickVia: in-task-pr only — task.336): the item branch half.
   # INPUTS, substituted into THIS block: every {…}. Run from the main tree.
   FILE="{roadmapPath}"; CL="{roadmapChangeLog}"
   case "$FILE$CL" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
   LF_ARGS=()   # an array, never ${X:+…} (zsh, obs #202); only a log path adds one
   case "$CL" in ""|none) ;; *) LF_ARGS=(--log-file "$CL") ;; esac
   MAIN=$(pwd -P)
   REFS="$MAIN/.agents/skills/develop-batch/references"
   STATE_FILE="$MAIN/.claude/state/develop-batch.state.json"
   # One entry per id before any write (task.349): an id matching none or several would lose or double it.
   one_entry() { local n; n=$(jq --arg id "$ID" '[.items[] | select(.id == $id)] | length' "$STATE_FILE") && [ "$n" = 1 ] \
     || { echo "HALT: run state holds ${n:-?} entries for $ID — nothing written"; return 1; }; }
   # Only a roadmap-sourced item has a roadmap row to tick (task.349). A run state written before
   # `source` existed has none, and every such item was roadmap-sourced, hence the default.
   jq -r '.items[]
       | select((.ticked // false) != true and (.halted // false) != true
                and (.merged // false) != true and .prNumber != null and (.dir // "") != ""
                and (.source // "roadmap") != "roadmap")
       | "\(.id): not reconciled — source \(.source) is not roadmap"' "$STATE_FILE" \
     || { echo "HALT: the run state could not be read"; exit 1; }
   jq -r '.items[]
       | select((.ticked // false) != true and (.halted // false) != true
                and (.merged // false) != true and .prNumber != null and (.dir // "") != ""
                and (.source // "roadmap") == "roadmap")
       | [.id, .prNumber, .branch, .dir] | @tsv' "$STATE_FILE" > "$STATE_FILE.items" \
     || { rm -f "$STATE_FILE.items"; echo "HALT: the run state could not be read"; exit 1; }
   while IFS="$(printf '\t')" read -r ID PR BRANCH DIR; do
     # The probe reads the item's worktree; the engine is the main tree's copy, which finds the selector.
     # </dev/null: the loop reads its items on stdin, and a child that read it would skip the rest.
     ANSWER=$(cd "$DIR" && command node "$REFS/tick-in-pr.js" probe --branch "$BRANCH" --source roadmap \
       --file "$FILE" "${LF_ARGS[@]}" --item "$ID" --pr "$PR" --json </dev/null); RC=$?
     REASON=$(printf '%s' "$ANSWER" | jq -r '.reason // empty' 2>/dev/null)
     case "$RC:$REASON" in
       0:none) echo "$ID: no tick on $BRANCH" ;;
       0:on-branch|0:on-branch-unpushed)
         SHA=$(printf '%s' "$ANSWER" | jq -r '.sha')
         one_entry || { rm -f "$STATE_FILE.items"; exit 1; }
         jq --arg id "$ID" --arg s "$SHA" '(.items[] | select(.id == $id) | .tickCommit) = $s' \
           "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
           || { rm -f "$STATE_FILE.tmp" "$STATE_FILE.items"; echo "HALT: tickCommit could not be recorded for $ID"; exit 1; }
         echo "$ID: reconciled — tick $SHA on $BRANCH ($REASON)" ;;
       *)
         # uncommitted, unknown or no answer: this item halts, the batch does not (Step 2's rule).
         one_entry || { rm -f "$STATE_FILE.items"; exit 1; }
         jq --arg id "$ID" '(.items[] | select(.id == $id)) |= (.halted = true | .haltKind = "tick-reconcile")' \
           "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
           || { rm -f "$STATE_FILE.tmp" "$STATE_FILE.items"; echo "HALT: $ID could not be marked halted"; exit 1; }
         echo "$ID: HALT — tick-in-pr.js probe answered ${REASON:-nothing} (exit $RC); the owner decides" ;;
     esac
   done < "$STATE_FILE.items"
   rm -f "$STATE_FILE.items"
   ```

   **Resume**: skip items already
   `ticked`; for each non-terminal item, resume from its recorded flags exactly as the
   per-item lane below would (`merged: true, ticked: false` → tick it; `dispatched: true,
   pipelineDone: false` → treat as **interrupted** and re-admit it via Step 2's planner —
   the pipeline's own lock/resume picks up where it stopped; `worktreeCreated: true,
   dispatched: false` → dispatch it). An interrupted item is **re-placed, not pinned** to
   its previous resource — a different resource may now be idle, which is the point.
   Rebuild in-flight counts from the item flags; never trust a persisted counter. In
   `--dry-run`: report the pending batch and stop.
2. **Dry-run short-circuit.** In `--dry-run` mode, run `git fetch origin <baseBranch>`
   (fetch only — never checkout or pull), then go straight to Step 1's selector call and
   print its JSON verbatim (batch / excluded / softOverlaps / unannotated / worktrees /
   skippedPhases), including any `lint.warnings`.
   Create no worktrees, write no state file, dispatch nothing. Stop.
3. `git status --porcelain` on the main tree — if it is dirty: **HALT**, list the dirty
   paths. Never stash or discard.
3a. **The worktree root must be ignored.** Worktrees live inside the repository, so an
   unignored `<worktreeRoot>/` shows up as untracked in the main tree. The next run's dirty
   check (step 3) would then HALT, and every search or lint that walks the tree would find
   whole duplicate checkouts. Validate the root **first** — this step writes a file, and Step 1's
   selector call is too late to stop it — then check, and if the root is not ignored, ignore it
   locally:

   ```bash
   # The selector prints the normalised root, or refuses (exit 1, reason on stderr): an absolute
   # path, a `..`, a control character, or a symlink that leads outside the repository.
   ROOT=$(node <skillsDir>/develop-next/scripts/select-next.mjs --check-root "<worktreeRoot>") \
     || { echo "HALT: worktreeRoot refused (see the selector's message above)"; exit 1; }
   # 0 = ignored, 1 = not ignored. Anything else means git could not answer, and must not be
   # read as "not ignored" — that wrote a junk pattern and reported the root as handled.
   git check-ignore -q "$ROOT/"; rc=$?
   case "$rc" in
     0) ;;
     1) printf '/%s/\n' "$ROOT" >> "$(git rev-parse --git-common-dir)/info/exclude" ;;
     *) echo "HALT: git check-ignore could not evaluate $ROOT/ (exit $rc)"; exit 1 ;;
   esac
   echo "worktreeRoot: $ROOT"
   ```

   The block ends by printing `worktreeRoot: <normalised root>`. From here on, every
   `<worktreeRoot>` in this skill means that printed value, not the raw config value: substitute it
   into each later step yourself, since `$ROOT` exists only inside this block. `info/exclude` is local and never committed, so this
   changes nothing another clone sees.
   When you had to write it, say so in the run report and recommend adding `<worktreeRoot>/` to
   the project's `.gitignore`, and to any test-runner or linter ignore list that does not read
   `.gitignore` (for example Jest's `testPathIgnorePatterns` or a `tsconfig` `exclude`).
4. `git worktree list` — if any `<worktreeRoot>/batch-*` (or otherwise batch-owned) worktrees from a
   previous run are dangling with no matching run-state, **HALT** and report them for the
   operator to `git worktree remove`; never `rm -rf` a worktree directory.
5. `git checkout <baseBranch> && git pull --ff-only origin <baseBranch>` — on non-ff or
   conflict: **HALT** with the git output.

## Step 1 — Select the batch

Run the deterministic selector — **never eyeball the roadmap**:

```bash
node <skillsDir>/develop-next/scripts/select-next.mjs --batch --roadmap <roadmapPath> \
  --worktree-root <worktreeRoot>
# append --require-touches when developBatch.requireTouches is true
```

(`--batch` is implemented by the `develop-next` selector; this skill consumes it.)
When `developBatch.requireTouches` is `true`, append `--require-touches` so the selector
defers un-annotated rows itself; the emitted `batch[]`/`excluded[]`/`worktrees[]` already
reflect the downgrade.
Selection rules, the two batching axes, and marker vocabulary:
[`develop-next/references/roadmap-selection.md`](../develop-next/references/roadmap-selection.md)
§"Parallel batch". Act on the JSON `status`:

- **`halt` with `missing: true`** (no roadmap at `roadmapPath`) → this project has no
  completion roadmap yet. **Do not fabricate one, and do not invent a second generator** —
  reuse `develop-next`'s behaviour: offer to scaffold a starter from the shared
  [`develop-next/assets/project-completion-roadmap.template.md`](../develop-next/assets/project-completion-roadmap.template.md)
  at `roadmapPath` (create parent dirs), then **STOP** for the user to populate it with
  real items. An empty roadmap has nothing to build. Note for the operator: `--batch`
  additionally needs each row to carry a `touches:` annotation — an un-annotated row is
  treated as `+own` (no shared resource) and may over-parallelize; the template's Legend
  documents the `touches:` vocabulary.
- **`batch`** with a non-empty `batch[]` → record `batch[]`, `excluded[]`,
  `softOverlaps[]`, `skippedPhases[]`, and `worktrees[]` for the run report. In
  `--dry-run`: print them and **stop here**. Otherwise write the run-state file with every
  `batch[]` item (a 1-item batch is fine — it degrades to a single worktree). Surface
  `softOverlaps[]` explicitly: these are the `~` tags whose second merger will rebase, and
  `excluded[]`: ready rows held back by a hard `!` conflict, deferred to the next batch,
  and stories whose epic declares `branch_model: epic-integration` (reason starting
  `epic-integration:`). A batch never runs those: its worktree is cut from, and rebased
  onto, `<baseBranch>`, which would land the story outside its epic's integration branch
  (bug.18). Tell the operator to run each one with `/develop-next`, whose Phase 0d bases it
  on the integration branch.
  A story whose epic the selector could not find stays in the batch, and `lint.warnings`
  names it (`<id>: could not resolve its epic …`). Report that line: the dispatched
  pipeline's integration-branch HALT is then the only check left for that item.
  Also surface `unannotated[]` (and the matching `lint.warnings` line): rows batched with
  no `touches:` field, whose write-disjointness is **assumed, not verified**. Two or more
  together is a co-scheduling risk — report it in both `--dry-run` and live runs, and advise
  annotating those rows (or enabling `developBatch.requireTouches`). Under `requireTouches`
  the selector has already deferred the extras, so `unannotated[]` holds at most one and no
  warning fires.
- **`batch` with an empty `batch[]`** → no phase holds a dependency-ready, conflict-free
  row right now. **This is the normal state while no phase is open**: the registry fallback
  that `/develop-next` uses is **single-select only** (registry rows carry no `touches:`
  annotation, so write-disjointness cannot be established for them — see
  [`roadmap-selection.md`](../develop-next/references/roadmap-selection.md) §"Registry
  fallback frontier"), so an empty batch does **not** mean the registries are empty.
  **STOP**: report `excluded[]` + `skippedPhases[]` so the operator sees why — an
  `epic-integration:` exclusion can empty a batch on its own — tell them to
  run `/develop-next` for those and for the registry frontier (or author a phase with `touches:` tags if
  the items should run in parallel), send a push notification.
- **`halt`** (no parseable roadmap content, exit 1) → **HALT**: surface `lint.errors`
  verbatim. The selector is deliberately tolerant; a halt means the file could not be
  parsed as a roadmap at all.

The dispatched command and path for each item both come from the selector's
`worktrees[].run` / `batch[].command` — never hand-picked.

## Step 2 — Rolling admission (dispatch as slots free, never in waves)

**Placement is never hand-picked.** Ask the planner where each item goes and whether a slot
is free right now:

```bash
node <skillsDir>/develop-batch/scripts/schedule.mjs plan --state <statePath> --config <configPath>
```

It returns `{admit[], hold[], inflight, globalCap, probeCache, notes}`. Loop until every item
is terminal:

```
while (pending items remain) or (anything is still in flight):
  1. ADMIT — run `schedule.mjs plan`. For each entry in admit[]: create the worktree,
     seed it, dispatch it (below), and record resource/testCommand/attempts/dispatched.
     Re-run the planner until admit[] comes back empty.
  2. WAIT for the NEXT pipeline to report — not all of them.
  3. Classify and record that report, then go straight back to 1.
```

Invariants the planner enforces: `sum(inflight) ≤ globalCap`; `inflight[r] ≤ capacity(r)`;
and `inflight[r] ≤` a probe's effective capacity when one is configured. In-flight is
**derived** from item flags every tick, never persisted.

1. **Create the worktree** from the selector's ready-made command (`worktrees[].shell`):

   ```bash
   git worktree add <dir> -b <branch> <baseBranch>
   ```

   Mark `worktreeCreated: true`. This is an isolated checkout on its own scratch branch off
   the base — the pipeline cuts its own `feature/…` branch inside it. Cutting every worktree
   from `<baseBranch>` is correct only because the selector keeps `epic-integration`
   stories out of `batch[]` (bug.18): for every item that reaches this step, Phase 0d
   recommends the base branch. Then **seed it**: copy
   every `developBatch.worktreeSeedPaths` entry from the main tree into `<dir>`. A fresh
   worktree carries no gitignored files, and a missing runner config typically degrades
   *silently* rather than failing.

   **Entries are repo-relative PATHS and MUST be copied path-preservingly** — recreate each
   entry's directory inside the worktree rather than flattening it to the basename:

   ```bash
   for p in "${WORKTREE_SEED_PATHS[@]}"; do
     [ -e "$p" ] || continue
     mkdir -p "$dir/$(dirname "$p")"
     cp "$p" "$dir/$p"
   done
   # equivalently: rsync -R "${WORKTREE_SEED_PATHS[@]}" "$dir/"
   ```

   A naive `cp "$p" "$dir/"` is wrong as soon as any entry is not a repo-root basename, and
   it fails in the worst possible way — **silently**. Two entries sharing a basename (e.g. a
   repo-root `.env` and a per-workspace `apps/<svc>/.env`) both land at `<dir>/.env`, so the
   second clobbers the first *and* never reaches the nested location that needed it. The
   seeding step reports success, the worktree looks configured, and the failure surfaces
   much later as whatever the missing file was supposed to prevent. This is not
   hypothetical — it is reachable for any consumer whose per-workspace env file, rather
   than its root one, carries the credentials a test run needs.

2. **Dispatch one agent per admitted worktree.** Run the item's named command
   (`worktrees[].run`, e.g. `/develop-task <path>`; `/develop-story` and `/develop-bug` dispatch identically)
   **followed by `--defaults --base <baseBranch> --target <baseBranch>`**, **with its working directory set to
   `<dir>`**, prepending the directive below. Mark `dispatched: true`.

   **Dispatch in the background** so individual completions can be observed. This is what
   makes admission rolling rather than wave-barriered: dispatching a group and waiting on
   the group returns only when *all* of them finish, which silently reinstates waves.
   *Degraded fallback:* if individual completions genuinely cannot be observed, re-run
   `schedule.mjs plan` immediately after every returned group and never hold a freed slot
   waiting for a sibling.

   > **AUTONOMOUS RUN (develop-batch):** You are running this pipeline inside the git
   > worktree at `<dir>` — set your working directory to `<dir>` for all git and file
   > operations; do not touch the main working tree or any sibling worktree.
   > The command carries `--defaults --base <baseBranch> --target <baseBranch>`, so the
   > Phase 0d Upfront Setup questions resolve without prompting: this worktree was cut from
   > `<baseBranch>`, and the batch admits no `epic-integration` story. If Phase 0d still asks
   > — its epic pre-check found an integration branch, so the given base conflicts — HALT
   > and report it rather than choosing: the item does not belong in a batch. For the
   > Phase 0b resume prompt, take the option Phase 0b
   > marks **(Recommended)** — after a finalise DoD-gaps halt that is "Re-enter QA at
   > 5a"; only when no option is marked, choose "Resume from last completed step".
   > Record every auto-answer in the Decisions Log. Run the pipeline to
   > an open, green, `accepted` PR and report back the PR number and final QA status.
   > Do **not** merge the PR — the batch orchestrator owns merging. All existing HALT
   > conditions remain HALTs.
   >
   > **Execution resource.** This pipeline is scheduled on `<resourceName>`. Run every
   > test, QA and gate command as `<testCommand>` — do not substitute the project default
   > and do not run the suite anywhere else.
   >
   > **Verify placement — a silent fallback is not a pass.** The suite's own output must
   > confirm it ran on `<resourceName>`. If the runner falls back to a different execution
   > path for any reason, that run does **not** count as green: report it as a placement
   > failure with the runner's output verbatim and stop. Do not claim a pass you did not
   > observe on the resource you were given.
   >
   > **Gate execution.** Run gate commands in the **foreground** and hold the turn with a
   > Monitor-style wait rather than a fixed watchdog — a CPU-contended suite can
   > legitimately run long, and a fixed timeout kills healthy runs. Do **not** poll CI in a
   > loop; the orchestrator owns CI-gating and merging. Stop and report once your gate is
   > green and the PR is `accepted`.
   >
   > **Worktree seeding.** This worktree is a fresh checkout and contains no gitignored
   > files. Before the first gate run, copy `<seedPaths>` from the main working tree.

   Omit the last four paragraphs entirely when no `resources` are configured — with a
   single implicit resource the directive renders byte-identical to a single-lane project.

   Requires the linked-worktree-safe `create-branch` (it must create `feature/…` from the
   base **ref** without checking out the base branch, which is already held in the main
   tree — see `create-branch` SKILL.md §"Exception — linked worktree").

3. **On each report, classify it and free the slot.** Do not wait for siblings.

   | Report | Action | Slot |
   | ------ | ------ | ---- |
   | Green (PR number, `accepted`) | **verify before believing** (below), then record `prNumber`, `pipelineDone: true` | freed |
   | **HALT** — its own gate failed (review NO-GO, develop stall, 5 QA cycles without PASS, qa-fix with no changes, DoD gaps, rebase/merge conflict) | `halted: true` + `haltKind` + the report verbatim; the worktree is **left in place for inspection**; one item's HALT **must not sink the rest of the batch** | freed |
   | **Interrupted** — something *external* stopped it mid-flight (plan mode, permission denial, compaction, user interrupt, tool outage) | `interrupted: true`, `attempts++`; re-queue at the tail and **re-place** it | freed |
   | Interrupted past `maxResumeAttempts` | `halted: true`, `haltKind: "interrupted-exhausted"` | freed |

   **A green report is a claim, not evidence — verify it before setting `pipelineDone`.**
   Run the same assertion the pipeline runs, from the orchestrator, against the item's
   worktree:

   ```bash
   bash <skillsDir>/develop-batch/references/verify-push-state.sh \
        --base <baseBranch> --pr <PR#>      # cwd = the item's worktree
   ```

   Non-zero → treat the report as **false**, not as green: do **not** set `pipelineDone`,
   and re-queue the item as `interrupted` with the script's output recorded, so the
   pipeline resumes and finishes the work it reported.

   This is not defensive paranoia about subagents; it is a measured failure. On
   2026-08-13 a lane reported a "PR-ready branch pushed" whose branch carried **0
   commits** with every file uncommitted, and separately claimed a trunk fix was
   "isolated in its own commit" when no such commit existed. The orchestrator relayed
   both claims to two sibling lanes and planned the merge order around them. Step 3's
   head-SHA check would have refused the merge — but it runs at *merge* time, and the
   false claims had already shaped the batch by then. **Verifying at report time is what
   closes the gap**, and it costs one subsecond command per item.

   The halt-vs-interrupt call is `schedule.mjs`'s `classifyStop`, not a judgement call: a
   report is **interrupted** only when it stopped *without* emitting one of the pipeline's
   own HALT reports. Tiebreak on the worktree's `develop-pipeline.lock` — live and
   non-terminal means resumable. Ambiguous with no lock **fails safe to `halt`**: wrongly
   halting costs one manual resume, wrongly resuming can re-run a pipeline that had already
   decided to stop.

## Step 3 — Serial finalize lane (merge → tick, one item at a time)

**Precondition: development is finished.** Step 3 begins only once the pending queue is
empty and nothing is in flight. Merging is deliberately *not* interleaved with development —
the merge gate runs `<qualityGateCommand>` per item — the project's **full** CI-equivalent,
defaulting to `npm run ci` — so it is itself a heavy scheduled workload. Interleaving it either lets it contend silently for the very resources the
scheduler is protecting, or makes it take a slot and compete with development for throughput.
See [`references/execution-resources.md`](references/execution-resources.md) §"Rejected
alternative — rolling merges" before re-litigating this under time pressure.

The discipline that makes soft overlaps harmless: **merge one PR at a time.** For each item
with `pipelineDone: true` and not `halted`, in `batch[]` order, reusing `develop-next`'s
merge gate (Step 3) and acceptance record (Step 4) verbatim per item:

1. **Rebase on the current tip** (for the 2nd and later merges): run the block below in the item's
   worktree. It runs `git rebase origin/<baseBranch>` on the `feature/…` branch and pushes the result.
   Every batch item is based on `<baseBranch>`, and `epic-integration` stories never enter a batch,
   so this never replays an integration branch's commits (bug.18). The rebase
   trivially resolves the `softOverlaps[]` (a new Prisma model, an appended `imports:[]`
   line, another registry row) against whatever earlier items in this batch already landed.
   A non-trivial rebase conflict → mark the item `halted`, report it, and continue with the
   remaining items. This rebase runs under every `tickVia`: it is what puts each item on the
   earlier items' code, and item 1a's `needs-rebase` reads only the tick file. After it, item 1a
   normally answers `fresh`. It answers `stale` for the first item when the base changed the tick
   file since the branch left it, and after a merge refusal.

   **The push is not optional** (task.336 QA cycle 1, T336-CR-1). Item 2's head-SHA check and CI
   read the PR head on origin, and item 1a refuses to tick while origin holds commits that HEAD
   lacks. An unpushed rebase leaves the pre-rebase commits there, and the item halts with nothing
   ticked.

   **The push never deletes a commit it has not read** (QA cycle 2, T336-CR-5). After the fetch,
   origin's copy of the branch must be HEAD or behind it: the same guard as item 1a, and develop-next
   Step 3, CR-501 and CR-601. **Every force-push in this skill, and every recovery command a HALT
   prints, names the SHA origin is expected to hold** (`--force-with-lease=<branch>:<sha>`), never a
   bare lease: after a fetch, a bare lease matches whatever origin holds, and a pasted recovery
   command would delete a commit pushed in between (QA cycle 3). The lease is pinned to the SHA that guard checked, so a push to the
   branch made after the fetch is refused rather than overwritten. A run that died after the rebase
   and before the push halts here too: the message names that case.
   ```bash
   # develop-batch Step 3.1, rebase on the current tip. RUN IN THE ITEM'S WORKTREE.
   # INPUTS, substituted into THIS block: every {…}.
   ID="{id}"; BRANCH="{prBranch}"; BASE="{baseBranch}"
   case "$ID$BRANCH$BASE" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
   GCD=$(git rev-parse --path-format=absolute --git-common-dir) && [ -n "$GCD" ] && MAIN=$(cd "$GCD/.." && pwd -P) \
     || { echo "HALT: the main tree could not be found"; exit 1; }
   REFS="$MAIN/.agents/skills/develop-batch/references"
   # A run killed mid-rebase leaves HEAD detached: name that, not "the wrong worktree" (CR-6).
   for d in rebase-merge rebase-apply; do
     [ ! -e "$(git rev-parse --git-path "$d")" ] \
       || { echo "HALT: a rebase is still in progress in $ID's worktree — the owner runs git rebase --abort (or finishes it) and re-runs"; exit 1; }
   done
   [ "$(git rev-parse --abbrev-ref HEAD)" = "$BRANCH" ] \
     || { echo "HALT: this is not $ID's worktree — HEAD is not $BRANCH; run the block in the item's worktree"; exit 1; }
   [ -z "$(git status --porcelain --untracked-files=no)" ] \
     || { echo "HALT: the worktree's tracked tree is dirty — commit or discard before the rebase"; exit 1; }
   git fetch -q origin "$BASE" "$BRANCH" || { echo "HALT: could not fetch origin/$BASE and origin/$BRANCH"; exit 1; }
   LEASE=$(git rev-parse "origin/$BRANCH") || { echo "HALT: origin/$BRANCH could not be read"; exit 1; }
   # Origin must be HEAD or behind it before anything is rewritten (T336-CR-5; item 1a, CR-501/CR-601).
   if ! git merge-base --is-ancestor "$LEASE" HEAD; then
     echo "Only on origin/$BRANCH:"; git log --oneline "HEAD..$LEASE"
     echo "Only on local $BRANCH (its own commits):"; git log --oneline "origin/$BASE..HEAD"
     echo "HALT: origin/$BRANCH carries commits local $BRANCH lacks — nothing rebased or pushed. If they are the pre-rebase copies of the local commits above (a run that died after its rebase and before its push), the owner force-pushes local HEAD to origin/$BRANCH with --force-with-lease=$BRANCH:$LEASE and re-runs; otherwise someone else pushed, and their commits need review first"
     exit 1
   fi
   git rebase -q "origin/$BASE" \
     || { git rebase --abort; echo "HALT: the rebase of $ID onto origin/$BASE conflicts — mark the item halted and continue with the next"; exit 1; }
   if [ "$(git rev-parse HEAD)" != "$LEASE" ]; then
     [ "$(bash "$REFS/push-policy.sh" --site batch-rebase)" = defer ] \
       || git push -q --force-with-lease="$BRANCH:$LEASE" origin "HEAD:$BRANCH" \
       || { echo "HALT: the rebased $BRANCH could not be pushed. If origin/$BRANCH still holds $LEASE (a network or auth failure), the owner runs git push --force-with-lease=$BRANCH:$LEASE origin HEAD:$BRANCH and re-runs; if that is refused too, someone pushed after the fetch, and their commits need review first"; exit 1; }
   fi
   echo "rebased: $BRANCH on origin/$BASE at $(git rev-parse --short HEAD)"
   ```
1a. **Under `developNext.tickVia: in-task-pr`, tick in the item's PR** (task.336). Skip this item
   under `push` and `pr`. The tick becomes the item branch's last commit, so it reaches the base
   inside the item's own merge, and every check in item 2 (head SHA, CI, quality gate) runs on it.
   No `docs/*-tick-*` branch and no second PR are created. Each block below is `develop-next` Step
   3's block for the same moment, with batch's paths and per-item state. What each engine answer
   means, and why each guard is there, is said there and not restated here. Two differences.
   First, the item branch is checked out in the item's worktree, so **run each block with the
   worktree as its working directory**. The main tree cannot check that branch out, so the block
   asserts `HEAD` instead of checking the branch out. Second, the run state is the main tree's, and
   the block writes this item's entry by `id`.

   First the route. `{prBase}` is the item PR's `baseRefName`:
   ```bash
   # develop-batch Step 3.1a, in-PR tick: route. INPUTS, substituted into THIS block: every {…}.
   PR_BASE="{prBase}"; BASE="{baseBranch}"; ID="{id}"
   case "$PR_BASE$BASE$ID" in *'{'*) echo "HALT: PR_BASE, BASE and ID must be substituted into this block"; exit 1 ;; esac
   GCD=$(git rev-parse --path-format=absolute --git-common-dir) && [ -n "$GCD" ] && MAIN=$(cd "$GCD/.." && pwd -P) \
     || { echo "HALT: the main tree could not be found"; exit 1; }
   STATE_FILE="$MAIN/.claude/state/develop-batch.state.json"
   # Only a roadmap-sourced item has a roadmap row to tick in its PR (task.349). The default is for a run
   # state written before `source` existed: every such item was roadmap-sourced.
   N=$(jq --arg id "$ID" '[.items[] | select(.id == $id)] | length' "$STATE_FILE") && [ "$N" = 1 ] \
     || { echo "HALT: run state holds ${N:-?} entries for $ID — nothing written"; exit 1; }
   SRC=$(jq -r --arg id "$ID" '.items[] | select(.id == $id) | .source // "roadmap"' "$STATE_FILE") \
     || { echo "HALT: the run state could not be read"; exit 1; }
   [ "$SRC" = roadmap ] \
     || { echo "SKIP: $ID is $SRC-sourced — no in-PR tick; Step 5 ticks it after the merge"; exit 0; }
   command node "$MAIN/.agents/skills/develop-batch/references/tick-in-pr.js" route --tick-via in-task-pr \
     --skill develop-batch --pr-base "$PR_BASE" --base "$BASE" --json \
     || { echo "HALT: tick-in-pr.js route failed"; exit 1; }
   ```
   `in-task-pr` → run the tick block below. `pr` → log its `why` verbatim, skip it, and tick after
   the merge through the `pr` route (item 5). A batch PR always targets `<baseBranch>` (bug.18), so
   `pr` here means the PR's base was misread. A `SKIP:` line → the item is not roadmap-sourced: run no
   tick block, go straight to item 2, and tick it after the merge through Step 5's arm for its source.

   Then the tick block. First write the main tree's `.claude/state/tick-change.md` and
   `.claude/state/tick-note.md` with the Write tool, exactly as `develop-next` Step 4's roadmap arm
   describes. The tick is written in the **`accepted` wording** (`--wording accepted`): it is
   committed before the merge and must not claim one. `{detail}` is `QA PASS {score}/100`, and never
   a merge SHA or a merge-gate result.
   ```bash
   # develop-batch Step 3.1a, in-PR tick: probe, then write only on `none`. RUN IN THE ITEM'S WORKTREE.
   # INPUTS, substituted into THIS block: every {…}. ID is the item's id, which is its roadmap row id.
   FILE="{roadmapPath}"; ID="{id}"; BRANCH="{prBranch}"
   PR="{pr}"; PR_URL="{prUrl}"; DETAIL='{detail}'; BASE="{baseBranch}"
   # CL is developNext.roadmapChangeLog: empty when unset, `none`, or a repo-relative path (task.341).
   CL="{roadmapChangeLog}"
   # CLT is developNext.roadmapChangeLogTable: empty when unset, or a table's 1-based number (task.348).
   CLT="{roadmapChangeLogTable}"
   case "$FILE$ID$BRANCH$PR$PR_URL$DETAIL$BASE$CL$CLT" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
   # Arrays, never a ${X:+…} expansion: zsh does not split one (obs #202).
   CL_ARGS=(); LF_ARGS=(); ADD=("$FILE")
   if [ -n "$CL" ]; then
     CL_ARGS=(--change-log "$CL")
     [ "$CL" = none ] || { LF_ARGS=(--log-file "$CL"); ADD+=("$CL"); }
     case "$CL" in none) ;; *) [ -z "$CLT" ] || CL_ARGS+=(--change-log-table "$CLT") ;; esac
   fi
   GCD=$(git rev-parse --path-format=absolute --git-common-dir) && [ -n "$GCD" ] && MAIN=$(cd "$GCD/.." && pwd -P) \
     || { echo "HALT: the main tree could not be found"; exit 1; }
   REFS="$MAIN/.agents/skills/develop-batch/references"
   STATE_FILE="$MAIN/.claude/state/develop-batch.state.json"
   NOTE="$MAIN/.claude/state/tick-note.md"; CHANGE="$MAIN/.claude/state/tick-change.md"
   # One entry per id, checked before anything is committed or pushed (task.349): an id matching none or
   # several would lose or double the tickCommit write at the end. Only a roadmap-sourced item has a row
   # to tick; a state written before `source` existed has none, and every such item was roadmap-sourced.
   N=$(jq --arg id "$ID" '[.items[] | select(.id == $id)] | length' "$STATE_FILE") && [ "$N" = 1 ] \
     || { echo "HALT: run state holds ${N:-?} entries for $ID — nothing written"; exit 1; }
   SRC=$(jq -r --arg id "$ID" '.items[] | select(.id == $id) | .source // "roadmap"' "$STATE_FILE") \
     || { echo "HALT: the run state could not be read"; exit 1; }
   [ "$SRC" = roadmap ] \
     || { echo "SKIP: $ID is $SRC-sourced — no in-PR tick; Step 5 ticks it after the merge"; exit 0; }
   [ "$(git rev-parse --abbrev-ref HEAD)" = "$BRANCH" ] \
     || { echo "HALT: this is not $ID's worktree — HEAD is not $BRANCH; run the block in the item's worktree"; exit 1; }
   [ -z "$(git status --porcelain --untracked-files=no)" ] \
     || { echo "HALT: the worktree's tracked tree is dirty — commit or discard before the in-PR tick"; exit 1; }
   PROBE=$(command node "$REFS/tick-in-pr.js" probe --branch "$BRANCH" --source roadmap \
     --file "$FILE" "${LF_ARGS[@]}" --item "$ID" --pr "$PR" --json); RC=$?
   echo "$PROBE"
   [ "$RC" -eq 0 ] || { echo "HALT: tick-in-pr.js probe answered $(printf '%s' "$PROBE" | jq -r '.reason // "nothing"') — the owner decides"; exit 1; }
   case "$(printf '%s' "$PROBE" | jq -r '.reason')" in
     none)
       # Origin must be HEAD or behind it (develop-next Step 3, CR-501 and CR-601).
       # The SHA checked here is the one every lease below is pinned to (QA cycle 3).
       LEASE=$(git rev-parse "origin/$BRANCH") || { echo "HALT: origin/$BRANCH could not be read — nothing ticked"; exit 1; }
       if ! git merge-base --is-ancestor "$LEASE" HEAD; then
         echo "Only on origin/$BRANCH:"; git log --oneline "HEAD..$LEASE"
         echo "Only on local $BRANCH (its own commits):"; git log --oneline "origin/$BASE..HEAD"
         echo "HALT: origin/$BRANCH carries commits local $BRANCH lacks — nothing ticked. If they are the pre-rebase copies of the local commits above (a rebase that was never pushed), the owner force-pushes local HEAD to origin/$BRANCH with --force-with-lease=$BRANCH:$LEASE and re-runs; otherwise someone else pushed, and their commits need review first"
         exit 1
       fi
       NR=$(command node "$REFS/tick-in-pr.js" needs-rebase --base "$BASE" --file "$FILE" "${LF_ARGS[@]}" --json); echo "$NR"
       case "$(printf '%s' "$NR" | jq -r '.reason // empty')" in
         fresh) ;;
         stale)
           git rebase -q "origin/$BASE" \
             || { git rebase --abort; echo "HALT: the rebase onto origin/$BASE conflicts — the owner resolves it; nothing ticked"; exit 1; }
           [ "$(bash "$REFS/push-policy.sh" --site tick-in-pr)" = defer ] \
             || git push -q --force-with-lease="$BRANCH:$LEASE" origin "HEAD:$BRANCH" \
             || { echo "HALT: the rebased branch could not be pushed. If origin/$BRANCH still holds $LEASE (a network or auth failure), the owner runs git push --force-with-lease=$BRANCH:$LEASE origin HEAD:$BRANCH and re-runs; if that is refused too, someone pushed, and their commits need review first"; exit 1; } ;;
         *) echo "HALT: tick-in-pr.js needs-rebase could not read origin/$BASE — nothing ticked"; exit 1 ;;
       esac
       command node "$REFS/roadmap-tick.js" --file "$FILE" --item "$ID" --pr "$PR" --pr-url "$PR_URL" \
         --detail "$DETAIL" --note-file "$NOTE" \
         --change-file "$CHANGE" --author Claude --wording accepted \
         "${CL_ARGS[@]}" --json; RC=$?
       rm -f "$NOTE" "$CHANGE"
       [ "$RC" -eq 0 ] || { echo "HALT: roadmap-tick.js refused (exit $RC) — nothing committed. On partial-write, the log file is written and uncommitted: discard it (git checkout -- the roadmapChangeLog file), then resume. Never tick by hand"; exit 1; }
       git add "${ADD[@]}" && git commit -q -m "docs(roadmap): tick $ID [x] — accepted in PR #$PR" \
         || { echo "HALT: the tick commit failed"; exit 1; }
       SHA=$(git rev-parse HEAD) ;;
     on-branch|on-branch-unpushed)
       SHA=$(printf '%s' "$PROBE" | jq -r '.sha')
       [ "$(git rev-parse HEAD)" = "$SHA" ] || git merge -q --ff-only "$SHA" \
         || { echo "HALT: local $BRANCH could not fast-forward to the tick $SHA"; exit 1; } ;;
     *) echo "HALT: unexpected probe answer"; exit 1 ;;
   esac
   [ "$(bash "$REFS/push-policy.sh" --site tick-in-pr)" = defer ] || git push -q origin "HEAD:$BRANCH" \
     || { echo "HALT: the tick commit could not be pushed to $BRANCH — tickCommit not recorded"; exit 1; }
   jq --arg id "$ID" --arg s "$SHA" '(.items[] | select(.id == $id) | .tickCommit) = $s' \
     "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
     || { rm -f "$STATE_FILE.tmp"; echo "HALT: tickCommit could not be recorded"; exit 1; }
   echo "in-PR tick: $SHA on $BRANCH"
   ```
   A `HALT` from this block halts **this item** (`halted: true`, `tickCommit` as recorded), and the
   lane continues with the next one. Then item 2, on the new head.
2. **Verify green** (all must hold, else HALT this item and continue):
   - Document frontmatter `accepted` **and** the QA gate is not `FAIL` **and** the gate's
     `top_issues[]` holds no entry still `open`. `accepted` is `/finalise`'s verdict and it
     has already weighed the gate token — a `CONCERNS` gate with no open finding and a
     documented `WAIVED` gate both pass; `FAIL`, an open finding, a non-`accepted` document
     or a missing/unparseable gate all HALT. The full row-by-row matrix is in `develop-next`
     Step 3 and applies here unchanged:

     | Document `status` | Gate decision          | `top_issues[]` has an `open` entry | Action                                                    |
     | :---------------- | :--------------------- | :--------------------------------- | :-------------------------------------------------------- |
     | `accepted`        | `PASS`                 | — (none)                           | merge                                                     |
     | `accepted`        | `CONCERNS`             | no                                 | merge                                                     |
     | `accepted`        | `WAIVED`               | no                                 | merge (the waiver is a recorded human decision)           |
     | `accepted`        | `CONCERNS` / `WAIVED`  | **yes**                            | **HALT** — an open finding survived finalise              |
     | `accepted`        | `FAIL`                 | any                                | **HALT**                                                  |
     | not `accepted`    | any                    | any                                | **HALT** — finalise did not accept                        |
     | `accepted`        | missing / unparseable  | —                                  | **HALT** — cannot establish the no-open-finding condition |

     An entry is open when its `status:` is absent or reads `open` — **except** under `gate: WAIVED`
     with `waiver.active: true`, where the listed entries are the waived findings (qa-gate keeps them
     with no `status:`) and count as waived, not open. Same clause as `develop-next` Step 3.
     A `/develop-bug` item never reads `accepted` and has no gate file: it is gated by the bug
     rows in `develop-next` Step 3 instead (`status: closed`, DoD `✅ ACCEPTED`, verify verdict
     `PASS`). They apply here unchanged and are not copied, so the two cannot drift.
   - **Pipeline completeness:** the item's newest implementation report must pass
     `node .agents/skills/develop-batch/references/pipeline-completeness.js --report <report>`
     — exit 1 or 2, or no report, HALTs this item. The report lookup and the rule are
     `develop-next` Step 3's, unchanged.
   - **Head-SHA check:** `gh pr view <PR#> --json headRefOid,state` must match
     `git rev-parse HEAD` on the item's local PR branch after the rebase (never gate one
     commit and merge another).
   - If the PR has CI checks, all must be green. `gh pr checks <PR#>` reports the state — but
     see **How to wait for CI** below before treating a pending result as a wait. Additionally
     (always, since not every project runs CI on PRs), run `<qualityGateCommand>` on the PR branch.

     **How to wait for CI — `gh pr checks` does not block.** It returns immediately and uses a
     dedicated **exit code 8** to mean "checks are still pending". Read the rollup one-shot
     instead, discriminating on `.status == "COMPLETED"` before reading `.conclusion` — a running
     CheckRun returns `conclusion: ""` (an empty string, not null), so `.conclusion // .state`
     reports a running job as green. This is the form `/finalise` already uses; take it from there
     rather than re-deriving it:

     ```bash
     CI_ROLLUP=$(gh pr view <PR#> --json statusCheckRollup \
       -q '[ .statusCheckRollup[]
             | (.status // "") as $st
             | (if   $st == ""          then (.state // "")
                elif $st == "COMPLETED" then (.conclusion // "")
                else "PENDING" end)
             | if . == "" then "PENDING" else . end ]
           | if length == 0 then "NONE"
             elif any(. == "FAILURE" or . == "TIMED_OUT" or . == "ERROR"
                      or . == "STARTUP_FAILURE" or . == "ACTION_REQUIRED") then "FAILURE"
             elif any(. == "PENDING" or . == "EXPECTED" or . == "QUEUED"
                      or . == "IN_PROGRESS" or . == "WAITING") then "PENDING"
             elif any(. == "CANCELLED") then "CANCELLED"
             else "SUCCESS" end' 2>/dev/null || echo "UNKNOWN")
     # Print it: the docs-only block below is a separate fenced block (its own shell) and re-binds this value.
     echo "CI rollup: $CI_ROLLUP"
     ```

     **A pending head over a docs-only tail is satisfied, not waited on (task.172).** If `CI_ROLLUP`
     is `PENDING` or `NONE` (Bitbucket: an `INPROGRESS` or an empty status list), ask the
     tree-equivalence engine **before** backgrounding any wait. It exits **0 for `tree-equivalent`
     and for nothing else** — every other answer, including a failed read, exits 1:

     ```bash
     # RUN BACKGROUNDED (run_in_background) — never in the foreground, never under `timeout` (obs #94).
     # INPUT, re-bound in THIS block (a fresh shell has none): the rollup read above. Run from the item's
     # worktree: the engine judges the checked-out HEAD of its working directory and refuses any other.
     : "${CI_ROLLUP:?bind CI_ROLLUP from the rollup read above}"
     CI_TREE_EQ=""
     case "$CI_ROLLUP" in
       PENDING|NONE)
         mkdir -p .claude/state
         if TE=$(command node .agents/skills/develop-batch/references/ci-tree-equivalence.js \
                   --head-rollup "$CI_ROLLUP" --head "$(git rev-parse HEAD)" --pr <PR#> --json \
                   2> .claude/state/ci-tree-eq.log); then
           CI_TREE_EQ=$(printf '%s' "$TE" | jq -r '.greenSha[0:12] // empty')
           [ -n "$CI_TREE_EQ" ] && CI_ROLLUP=SUCCESS    # an empty sha stays PENDING: fail closed
         fi ;;
     esac
     # The result, for the notification: the next block re-binds both from this line.
     echo "CI_ROLLUP=$CI_ROLLUP CI_TREE_EQ=$CI_TREE_EQ"
     ```

     **The engine is not always a quick check, so the block above is already the background form.**
     With `ci.docsOnly.checkCommand` configured, the engine runs that command inside the call, and a
     test suite there can outlive the tool timeout (obs #270). Run the block as a background command
     and read its last line on the notification; the check's own output is in the worktree's
     `.claude/state/ci-tree-eq.log`. The cheaper alternative is to re-sample the head's rollup once
     first and run the block only if the head is still pending. An engine ended by `SIGTERM` or `SIGINT`
     stops the check before it exits (obs #94); one ended by `SIGKILL` cannot. Either way a foreground
     call loses the answer.

     **Never run this block alongside `<qualityGateCommand>`. Run them one after the other: this
     block first, the quality gate after its notification.** Both are full suites when
     `checkCommand` is set, and two of them on one machine false-fail load-sensitive tests. The
     engine then latches `check-failed` on a green ancestor, and the docs-only rule buys nothing: on
     task.174 one test failed under the doubled load and passed 3 times out of 3 alone (obs #149).
     Being backgrounded is what makes running both at once the easy mistake.

     When `CI_TREE_EQ` is set, the PR head's own CI has **not** finished and the reading is satisfied
     because every file changed since a green first-parent ancestor is documentation (per
     `ci.docsOnly.patterns`, and `ci.docsOnly.checkCommand` passed when one is configured). **Record it
     as `CI: SUCCESS (tree-equivalent to {CI_TREE_EQ})` in the run report — never as plain `SUCCESS`**, so
     the record names the commit CI actually verified. On any other answer the existing handling below
     applies unchanged. `ci.docsOnly.enabled: false` restores a full wait
     ([`docs/reference/configuration.md`](../../docs/reference/configuration.md)).

     > **Why a rebased head rarely qualifies here.** From the second merge on, the item is rebased on the
     > new base tip (step 1), and a rebased head has no CI run of its own. Its first-parent ancestors
     > reach the base tip, so the diff to any green ancestor includes the item's own changes: an item
     > that touches code is `code-changed` (or `no-green-ancestor`, when one of its own unrun commits
     > stands between the head and the code) and waits exactly as before, which is correct, because its
     > code did change. An item that is documentation only, rebased over a green tip, qualifies.

     If a genuine wait is needed, **background it** — a poll loop written to a file, checked on a
     later turn. Never a foreground call that can outlive the tool timeout.

     > **`gh pr checks --watch` is forbidden in the foreground.** It blocks until CI finishes.
     > On a 23-minute serial CI lane it simply exceeds the 10-minute tool timeout, and an agent
     > that reaches for it burns one full timeout per attempt learning nothing — observed three
     > times on one PR. The flag appears nowhere in this repo for that reason.

3. **Merge** with the configured strategy:

   ```bash
   # Bind the head branch before the merge; an empty binding is a halt, never a delete of "".
   HEAD_BRANCH=$(gh pr view <PR#> --json headRefName -q .headRefName)
   [ -n "$HEAD_BRANCH" ] || { echo "cannot bind the PR head branch"; exit 1; }
   DIRTY=$(git status --porcelain)
   if [ -z "$DIRTY" ]; then
     gh pr merge <PR#> --<mergeStrategy> --delete-branch
     MERGE_EXIT=$?
   else
     # A dirty main checkout: --delete-branch's local switch would abort and skip the remote
     # delete (obs #142). Merge without it, then delete the remote branch directly.
     gh pr merge <PR#> --<mergeStrategy>
     MERGE_EXIT=$?
   fi
   # The PR's state is the verdict, not the exit code (develop-next Step 3, obs #197).
   PR_STATE=$(gh pr view <PR#> --json state -q .state)
   [ "$PR_STATE" = "MERGED" ] \
     || { echo "PR <PR#> is '${PR_STATE}' after gh pr merge (exit $MERGE_EXIT)"; exit 1; }
   [ "$MERGE_EXIT" -eq 0 ] \
     || echo "⚠️  PR <PR#> merged, but gh pr merge exited $MERGE_EXIT — a local follow-up failed"
   if [ -n "$DIRTY" ] || [ "$MERGE_EXIT" -ne 0 ]; then
     # The merge has happened; a failed delete (already auto-deleted) is a warning, never the
     # block's status, or a merged item reads as halted (task.147 QA-1, CR-5).
     git push origin --delete "$HEAD_BRANCH" \
       || echo "⚠️  merged, but the remote branch $HEAD_BRANCH was not deleted (already gone?)"
   fi
   ```

   The merge is judged by the PR's state, never by `gh pr merge`'s exit status — the rule is
   stated once, in `develop-next` Step 3, beside its Bitbucket parsing note. On merge failure
   (the PR is not `MERGED`: a conflict, protection): mark the item `halted`, report, continue.
   **Under `tickVia: in-task-pr` with the item's `tickCommit` set, ask about the refusal first** —
   `develop-next` Step 3's merge-refusal rule, run in the item's worktree. `WAIT` → back to the CI
   wait, then merge again. `RETICK` → run item 1a's tick block again (its `probe` now answers `none`
   and its `needs-rebase` `fresh`), then go back to item 2: CI and the quality gate run again on the
   new head before the merge. Anything else, or a second refusal, halts the item.
   ```bash
   # develop-batch Step 3.3, in-PR merge refusal. RUN IN THE ITEM'S WORKTREE. INPUTS: every {…}.
   PR="{pr}"; BASE="{baseBranch}"; FILE="{roadmapPath}"; BRANCH="{prBranch}"; ID="{id}"
   CL="{roadmapChangeLog}"   # developNext.roadmapChangeLog (task.341)
   case "$PR$BASE$FILE$BRANCH$ID$CL" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
   LF_ARGS=()   # an array, never ${X:+…} (zsh, obs #202); only a log path adds one
   case "$CL" in ""|none) ;; *) LF_ARGS=(--log-file "$CL") ;; esac
   GCD=$(git rev-parse --path-format=absolute --git-common-dir) && [ -n "$GCD" ] && MAIN=$(cd "$GCD/.." && pwd -P) \
     || { echo "HALT: the main tree could not be found"; exit 1; }
   REFS="$MAIN/.agents/skills/develop-batch/references"
   STATE_FILE="$MAIN/.claude/state/develop-batch.state.json"
   source "$REFS/resolve-platform.sh" || exit 1
   [ "$(git rev-parse --abbrev-ref HEAD)" = "$BRANCH" ] \
     || { echo "HALT: this is not $ID's worktree — HEAD is not $BRANCH"; exit 1; }
   ITEM_Q='.items[] | select(.id == $id)'
   # One entry per id before each write (task.349): an id matching none or several would lose or double it.
   one_entry() { local n; n=$(jq --arg id "$ID" '[.items[] | select(.id == $id)] | length' "$STATE_FILE") && [ "$n" = 1 ] \
     || { echo "HALT: run state holds ${n:-?} entries for $ID — nothing written"; return 1; }; }
   SHA=$(jq -r --arg id "$ID" "$ITEM_Q | .tickCommit // empty" "$STATE_FILE")
   [ -n "$SHA" ] || { echo "HALT: the merge was refused and no tick commit is recorded for $ID"; exit 1; }
   ANSWER=$(command node "$REFS/tick-in-pr.js" refusal --pr "$PR" --base "$BASE" --file "$FILE" \
     "${LF_ARGS[@]}" --vcs "$VCS" --json); echo "$ANSWER"
   case "$(printf '%s' "$ANSWER" | jq -r '.reason // empty')" in
     wait) echo "WAIT: required checks are pending — return to the CI wait, then merge again; the retry is not spent"; exit 0 ;;
     retick) ;;
     *) echo "HALT: the merge refusal is not one a re-tick cures — the item keeps tickCommit and merged: false"; exit 1 ;;
   esac
   [ "$(jq -r --arg id "$ID" "$ITEM_Q | .tickRetried // false" "$STATE_FILE")" != true ] \
     || { echo "HALT: refused again, and $ID's one automatic re-tick is already spent (tickRetried: true) — the owner resolves the branch"; exit 1; }
   # Spend the retry BEFORE acting on it, so a crash cannot spend it twice.
   one_entry || exit 1
   jq --arg id "$ID" "($ITEM_Q | .tickRetried) = true" "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
     || { rm -f "$STATE_FILE.tmp"; echo "HALT: tickRetried could not be recorded"; exit 1; }
   command node "$REFS/tick-in-pr.js" drop --commit "$SHA" --file "$FILE" "${LF_ARGS[@]}" --json \
     || { echo "HALT: tick-in-pr.js drop refused — nothing was reset"; exit 1; }
   git fetch -q origin "$BASE" || { echo "HALT: could not fetch origin/$BASE"; exit 1; }
   git rebase -q "origin/$BASE" \
     || { git rebase --abort; echo "HALT: the rebase onto origin/$BASE conflicts outside the tick — the owner resolves it"; exit 1; }
   # Pinned to the tick commit: the PR head the platform just refused, so origin is expected to hold it (QA cycle 3).
   [ "$(bash "$REFS/push-policy.sh" --site tick-in-pr)" = defer ] || git push -q --force-with-lease="$BRANCH:$SHA" origin "HEAD:$BRANCH" \
     || { echo "HALT: the rebased branch could not be pushed. If origin/$BRANCH still holds $SHA (a network or auth failure), the owner runs git push --force-with-lease=$BRANCH:$SHA origin HEAD:$BRANCH and re-runs, and the tick block then re-ticks; if that is refused too, someone pushed, and their commits need review first"; exit 1; }
   one_entry || exit 1
   jq --arg id "$ID" "($ITEM_Q | .tickCommit) = null" "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
     || { rm -f "$STATE_FILE.tmp"; echo "HALT: tickCommit could not be cleared"; exit 1; }
   echo "RETICK: rebased onto origin/$BASE without the tick"
   ```
   Mark `merged: true`. Every batch PR targets `<baseBranch>` directly: the selector keeps
   `epic-integration` stories, whose PRs target their epic's integration branch, out of a
   batch (bug.18).
4. **Signal the `pr-merged` stage for _this_ item**, after its merge succeeds and before its
   tick. Read the issue key from **this item's** document frontmatter — never from a
   batch-level variable:

   ```bash
   # Inside the per-item loop body — NOT once per batch.
   # TRACKER=github
   node .agents/skills/develop-batch/references/gh-stage.js \
     --issue "$ITEM_TRACKER_ISSUE" --stage pr-merged --json
   # TRACKER=jira
   node .agents/skills/develop-batch/references/jira-stage.js \
     --issue "$ITEM_TRACKER_ISSUE" --stage pr-merged --json
   ```

   > **This is the one place in the batch lane where a scoping slip moves the wrong card.**
   > The lane merges many PRs in sequence; firing `pr-merged` once for the batch would move
   > whichever item's issue happened to be in scope at the time — on a shared board, someone
   > else's card — or move a single card once per merge. Both are silent: the CLI reports
   > success either way, because it was asked about a real issue. Key the call on the item
   > being merged, inside the loop body, and never hoist it.

   Off by default and non-blocking, exactly as in `develop-next` — `stage-disabled`,
   `no-option` and `no-transition` all exit 0 and the tick proceeds. See
   `develop-next` Step 3 for the `done` / `pr-merged` ordering note.
5. **Record the acceptance immediately**, on `<baseBranch>` in the **main tree** (`git pull`
   first — the merge just advanced the remote). **Branch on the item's `source`** exactly as
   `develop-next` Step 4 does — `--batch` selects from the roadmap only today, so every batch
   item is `roadmap`-sourced — recorded as `source` on each `batch[]` item at selection, which is
   what a resume into this lane reads — but the arm is named so a registry-aware batch cannot fall
   into the roadmap arm by default. **`developNext.tickVia: pr`** changes how the tick reaches the base
   exactly as `develop-next` Step 4 § "How the tick is pushed" says, with the scripts under
   `.agents/skills/develop-batch/references/` (`references/tick-pr.sh`): `start` before the edit, `open`
   in place of the push, then `merge`, which runs the quality gate itself, **before the next item's
   rebase**; `landed`, and `finish` when there is nothing to commit, as that section says. A refused
   merge halts the item with `merged: true, ticked: false`. **`developNext.tickVia: in-task-pr`**: the
   tick normally arrived with the merge (item 1a). Confirm it on the base rather than trust a flag, as
   `develop-next` Step 4's in-task-pr block does. Run it in the main tree after the pull:
   ```bash
   # develop-batch Step 3.5, in-task-pr: did the tick arrive with the merge? INPUTS: every {…}.
   FILE="{roadmapPath}"; ID="{id}"; PR="{pr}"; PR_URL="{prUrl}"
   CL="{roadmapChangeLog}"   # developNext.roadmapChangeLog: empty, none, or a path (task.341)
   CLT="{roadmapChangeLogTable}"   # developNext.roadmapChangeLogTable: empty, or a table's number (task.348)
   case "$FILE$ID$PR$PR_URL$CL$CLT" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
   CL_ARGS=(); [ -z "$CL" ] || CL_ARGS=(--change-log "$CL")   # an array, never ${X:+…} (zsh, obs #202)
   case "$CL" in ""|none) ;; *) [ -z "$CLT" ] || CL_ARGS+=(--change-log-table "$CLT") ;; esac
   STATE_FILE=.claude/state/develop-batch.state.json
   OUT=$(command node .agents/skills/develop-batch/references/roadmap-tick.js --file "$FILE" --item "$ID" \
     --pr "$PR" --pr-url "$PR_URL" "${CL_ARGS[@]}" --check --json); RC=$?
   echo "$OUT"
   REASON=$(printf '%s' "$OUT" | jq -r '.reason // empty' 2>/dev/null)
   case "$RC:$REASON" in
     0:already)
       # One entry per id before the write (task.349): an id matching none or several would lose or double it.
       N=$(jq --arg id "$ID" '[.items[] | select(.id == $id)] | length' "$STATE_FILE") && [ "$N" = 1 ] \
         || { echo "HALT: run state holds ${N:-?} entries for $ID — nothing written"; exit 1; }
       jq --arg id "$ID" '(.items[] | select(.id == $id) | .ticked) = true' "$STATE_FILE" > "$STATE_FILE.tmp" \
         && mv "$STATE_FILE.tmp" "$STATE_FILE" \
         || { rm -f "$STATE_FILE.tmp"; echo "HALT: ticked could not be recorded for $ID"; exit 1; }
       echo "TICKED: the in-PR tick for $ID arrived with the merge — no second tick" ;;
     0:would-tick|0:would-complete|0:would-tick-no-log)
       echo "ROUTE pr: no in-PR tick for $ID reached the base — tick it through the pr route below, in the merged wording" ;;
     *) echo "HALT: roadmap-tick.js --check answered ${REASON:-nothing} (exit $RC) — $ID keeps merged: true, ticked: false"; exit 1 ;;
   esac
   ```
   `TICKED` → this item is done; go to the next item. `ROUTE pr` → take the `pr` route as above and
   copy the `ROUTE pr:` line into the run report. Then, under `push`, `pr`, and `ROUTE pr`:
   - **`source: roadmap`** — tick the row and append its Change Log row with `roadmap-tick.js`,
     exactly as `develop-next` Step 4 § `item.source` = `roadmap` step 1 says (the two Write-tool
     files, the fenced block, and what each `reason` routes to), with the script at
     `.agents/skills/develop-batch/references/roadmap-tick.js` — including its `{roadmapChangeLog}`
     input, `developNext.roadmapChangeLog` (task.341), and its `{roadmapChangeLogTable}` input,
     `developNext.roadmapChangeLogTable` (task.348). Exit 1 halts the item with
     `merged: true, ticked: false`; `already` commits when `git diff --quiet HEAD -- <roadmapPath>`
     (plus the `roadmapChangeLog` file when it is a path)
     reports a difference (an uncommitted tick), and otherwise makes no commit and still pushes. If an epic
     completed, update the roadmap's status-snapshot table and the epic's section header the way
     prior completed epics are recorded. Commit and push:
     ```bash
     # The roadmap, plus the developNext.roadmapChangeLog file when that key is a path (task.341);
     # <roadmapChangeLog> is empty when the key is unset. An array, never ${X:+…} (zsh, obs #202).
     ADD=("<roadmapPath>"); case "<roadmapChangeLog>" in ""|none) ;; *) ADD+=("<roadmapChangeLog>") ;; esac
     git add "${ADD[@]}"
     git commit -m "docs(roadmap): tick <id> [x] — <short summary>"
     [ "$(bash .agents/skills/develop-batch/references/push-policy.sh --site tick)" = defer ] || git push origin <baseBranch>
     ```
   - **`source: task-registry`** — no roadmap row, no roadmap Change Log row; Status is
     already `accepted` (finalise wrote it via `registry-tick.js`). Record the merge with
     `node .agents/skills/develop-batch/references/registry-tick.js --annotate --stage --file <doc>
     --pr <PR#> [--issue "<[#N](url)>"] --json` — additive (notes cell + `Issue` cell), never a
     second Status writer. `--stage` puts only this row in the index, so no `git add` of the
     registry and no commit pathspec follows (obs #127, task 245): a parallel session's row in the
     same file stays out. On `annotated` or `already`, a `stageReason` other than `staged` /
     `already-staged` means the row is not in the index: log it verbatim, make no commit and do not mark `ticked: true`, as
     `develop-next` does. `annotated` → commit `docs(registry): record <id> — PR #<n> merged`
     (what is staged) and push; `already` → `git diff --cached --quiet HEAD -- docs/tasks/task-registry.md`
     first and commit when the index differs (a crash between the write and its commit leaves the
     row edited; the resume path skips the dirty-tree check), then the tick push
     (`push-policy.sh --site tick`, then `git push origin <baseBranch>`) once, regardless (a crash
     between commit and push leaves the record local-only; the push is idempotent), then
     `ticked: true`; every other exit-0 reason (`no-row`, `row-malformed`,
     `no-registry`, `no-cell`, `not-accepted`, `not-a-task`, `engine-unavailable`) → log, no commit.
   - **`source: bug-registry`** — the bug registry has no Issue or notes cell and
     `develop-bug` already closed the row: log `bug-registry: nothing to write`, no commit.

     On non-ff rejection: `git pull --rebase origin <baseBranch>` once and retry; still
     rejected → **HALT** (the run state preserves `merged: true, ticked: false` for
     recovery). Mark `ticked: true` on every arm that ended in a push or had nothing to write
     (the `not-attempted` exits listed above, which carry no row to stage, and `bug-registry`),
     never on an `annotated` / `already` result whose `stageReason` is another reason.

The next item's rebase (step 1) then picks up this item's code **and** its tick. Merge +
tick is serial by nature — the roadmap/Change Log edit is a guaranteed conflict point.
**Never parallelize this lane.**

## Step 4 — Clean up worktrees

For each `merged: true, ticked: true` item: remove its worktree (never `rm -rf` — worktrees
share one `.git`):

```bash
git worktree remove <dir>
```

Mark `worktreeRemoved: true`. Then `git worktree prune` and `git worktree list` as a sanity
check. **Leave the worktrees of `halted` items in place** for the operator to inspect and
finish or discard.

## Step 5.5 — Immediate re-batch (admit rows the merges just unblocked)

Once every item is terminal and **at least one roadmap row was ticked**, re-run the selector
*inside this invocation*. If it returns a non-empty `batch[]`, loop back to Step 1.

Rows previously in `excluded[]` are now safe to take: they were held back because they
hard-conflict on a `touches:` tag with a batched row, and that row's work is now on
`<baseBranch>`. **Do not attempt this mid-Step-2.** While a conflicting PR is open but
unmerged, a newly-admitted item branches from a base that lacks it and is guaranteed to
collide at merge — `excluded[]` exists precisely to prevent that. Rows held back only by
*capacity* need no re-selection at all; the rolling queue already admits them as slots free.

Gate the decision on `schedule.mjs`'s `shouldRebatch`:

| Guard | Stop when |
| ----- | --------- |
| Progress | the previous batch ticked **zero** roadmap rows (the real anti-spin guard — progress must be monotonic against the roadmap) |
| Signature | the new `batch[]` id set equals `lastSelectorSignature` — the roadmap did not move |
| Cap | `rebatches` has reached `developBatch.maxRebatches` |

Record `rebatches` and `lastSelectorSignature` in the run state.

## Step 5 — Report + continue/stop

Delete the run-state file **iff** every item is terminal (`ticked` or `halted`); otherwise
retain it for resume. Then end every run with a report:

- Batch composition (the `batch[]` ids + the `phase` it was drawn from, and any
  `skippedPhases[]`).
- Per-item outcome: merged + ticked (PR #, QA score, quality-gate result) or **halted**
  (with the pipeline/gate HALT report verbatim, and its worktree left for inspection).
- The `softOverlaps[]` that were rebased, and the `excluded[]` rows deferred to the next
  batch (with the clashing hard tag + rival id).
- The Decisions Log of auto-answers across all pipelines.
- The next batch preview — re-run the selector with `--batch` (selection only, no side
  effects).

**Stop the loop** (and send a push notification) when any of these hold; otherwise end with
`next batch: <ids> — loop may continue`:

| Stop condition                                     | Why                                                 |
| -------------------------------------------------- | --------------------------------------------------- |
| Selector returned an empty `batch[]`               | No dependency-ready, conflict-free rows right now   |
| Any item `halted` (pipeline / gate / rebase HALT)  | Fail loudly; leave its worktree for the operator    |
| Selector returned `halt` (roadmap parse/lint)      | Don't guess on sequencing                           |
| A tick push failed after rebase-retry              | Roadmap could not be advanced — operator decides    |
| An item hit `haltKind: "interrupted-exhausted"`    | It kept being externally interrupted — a human should see why |
| Step 5.5 declined to re-batch (no progress / same signature / cap) | The frontier is not moving; looping again cannot help |

## Continuous mode

`/loop /develop-batch` (no interval — self-paced). Each iteration runs one batch; when a
batch finishes clean, the next iteration re-selects the now-unblocked frontier (items that
were `excluded` by a hard conflict, or unblocked by this batch's merges, become eligible).
End the loop when a stop condition fires. One-time setup for unattended runs — permission
allowlist (including `gh pr merge`), pipeline hooks, worktree hygiene — is in
[`README.md`](README.md).
