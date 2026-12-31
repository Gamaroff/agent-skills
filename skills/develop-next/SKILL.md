---
name: develop-next
description: "Roadmap orchestrator: deterministically selects the next unblocked item from the project completion roadmap (via scripts/select-next.mjs), runs its named pipeline (/develop-story, /develop-task or /develop-bug) fully autonomously (Upfront Setup auto-answered with the recommended options), merges the green PR (story/task → develop), ticks the roadmap + Change Log, and reports. Crash-safe via a run-state file; re-running resumes where the last run stopped. Stops at manual/blocked items, planning gaps (/create-* rows), or any pipeline HALT. Invoke with `/develop-next`, `/develop-next --dry-run` (read-only selection preview), or wrap in `/loop /develop-next` for continuous runs."
invokes: [develop-story, develop-task, develop-bug]
---

# Develop Next — Roadmap Loop Orchestrator

Closes the three manual gaps in the roadmap workflow: **item selection**, the pipeline's **Upfront Setup prompt**, and **PR merging**. One invocation = one roadmap item taken from "next outstanding" to "merged + ticked". Everything else (branching, review, develop, QA loop, finalise) is delegated unchanged to `/develop-story` / `/develop-task` / `/develop-bug`.

Policy baseline (user-ratified 2026-07-11): auto-merge everything green; auto-answer routine questions with the recommended option and log them; stop at epic boundaries, `manual` items, and planning gaps; hard HALTs always stop the run.

## When to Use This Skill

- User says `/develop-next` (one item) or `/loop /develop-next` (continuous).
- User says "do the next roadmap item", "keep the roadmap rolling", "what's next — build it".
- `--dry-run`: report which item would be selected and why, then stop. **Read-only** — no checkout, no pull, no state file, no pipeline actions.
- `--batch` (planning aid, not a loop mode): `node .agents/skills/develop-next/scripts/select-next.mjs --batch` prints a **maximal set of ready rows that can be developed concurrently in separate git worktrees** — dependency-ready (same predicate as selection) **and** write-disjoint (no two share a `touches:` tag either marks `!`). Emits the batch, the soft overlaps accepted, rows held back by hard conflicts or by an `epic-integration` epic (bug.18 — a worktree cut from the base branch cannot honour an integration branch), and `git worktree add … develop` commands. The worktrees go inside the repository, at `.worktrees/batch-<slug>`; `--worktree-root <dir>` names another repo-relative root, and a root that leaves the repository (absolute, `..`, or a symlink out) is refused. Gitignore the root before creating them (`/.worktrees/` in `.gitignore`), or the next run sees them as untracked files. Requires rows to carry `touches:` annotations (see [references/roadmap-selection.md](references/roadmap-selection.md) §Parallel batch). Advisory — runs nothing; the operator fans out worktrees and **merges to `develop` serially**.

## Configuration

Read once per run from the consumer project's `skills-config.yaml` (`developNext:` block); every key has a default:

| Key                              | Default                                          | Used in           |
| -------------------------------- | ------------------------------------------------ | ----------------- |
| `developNext.roadmapPath`        | `docs/development/project-completion-roadmap.md` | Steps 1, 3, 4     |
| `developNext.baseBranch`         | `develop`                                        | Steps 0, 3, 4     |
| `developNext.qualityGateCommand` | `npm run ci`                                     | Step 3 merge gate |
| `developNext.mergeStrategy`      | `merge` (one of `merge` / `squash` / `rebase`)   | Step 3            |
| `developNext.tickVia`            | `push` (or `pr`, or `in-task-pr`)                | Steps 0, 3, 4     |
| `developNext.roadmapChangeLog`   | unset (the roadmap's own `## Change Log`)        | Steps 0, 3, 4     |
| `developNext.roadmapChangeLogTable` | unset (the file's only Change Log table)      | Steps 3, 4        |

`roadmapChangeLog` says where a roadmap tick's Change Log row goes (task.341): unset → the roadmap's
own table, as before; `none` → no log row (the row tick alone); a path, relative to the repository
root → that file's single Change Log table, written and committed with the roadmap. Blocks take it as
`{roadmapChangeLog}` / `<roadmapChangeLog>`, **empty** when the key is unset. A path file holding more
than one Change Log table is refused (`ambiguous-change-log`) unless `roadmapChangeLogTable` numbers
one, and a path that resolves outside the
repository (absolute, `..`, or through a symlink) is refused as `usage` before anything is written.
`roadmapChangeLogTable` (task.348) numbers one table of several in that path file: `1` is the first
Change Log table in file order, counted by the engine (an unfenced `Change Log` heading that carries a
table; front matter and fenced blocks are skipped). It is the engine's own count, not a GitHub anchor
— a table inside an HTML comment still counts — so confirm the choice with `roadmap-tick.js --check`,
whose result names the table's heading and line. Set it only with a path to a separate file: unset or
`none` drops it, but with `roadmapChangeLog` naming the roadmap itself it is refused as `usage` and the
tick HALTs (before the merge under `in-task-pr`, after it under `push` or `pr`). Blocks take it as
`{roadmapChangeLogTable}` (**empty** when unset), and a number past the last table is `no-change-log`,
whose message lists every table with its heading and line. Either way the row goes at the
table's newest end: under the separator when the table is written newest-first, after the last row
otherwise.

`mergeStrategy` is always written in `gh` vocabulary regardless of host; Step 3 translates it for Bitbucket (`merge` → `merge_commit`, `rebase` → `fast_forward`). Do not put Bitbucket strategy names in `skills-config.yaml`.

Apply any project-wide command conventions from the consumer project's own CLAUDE.md when running these (e.g. a required `env` prefix for `gh`).

**Hosting platform.** Steps 1 and 3 support **GitHub** (via `gh`) and **Bitbucket** (via the REST API), resolved per-run by `references/resolve-platform.sh` in Step 0. Bitbucket requires a REST credential in the environment — either `BITBUCKET_ACCESS_TOKEN` (a repository/project/workspace access token, sent as Bearer) or `BITBUCKET_USERNAME` plus `BITBUCKET_API_TOKEN` (an Atlassian API token with Bitbucket scopes, sent as Basic; `BITBUCKET_APP_PASSWORD` is honoured as a fallback), resolved by `references/bitbucket-auth.sh` — plus `curl` and `jq`.

## Run state (crash safety + single-flight)

`develop-next` records its own progress in `.claude/state/develop-next.state.json`:

```json
{
  "item": "17.4",
  "source": "roadmap",
  "command": "/develop-story",
  "commandArg": "<path>",
  "dispatched": false,
  "prNumber": null,
  "merged": false,
  "ticked": false,
  "tickCommit": null,
  "tickRetried": false,
  "halted": false,
  "haltKind": null,
  "startedAt": "<iso>"
}
```

Written at selection, updated after each of Steps 2–4, **deleted only in Step 5**. `prNumber`,
`halted` and `haltKind` mean what they mean on a `develop-batch` item: the item's PR once the
pipeline has opened one, and a HALT recorded as a fact rather than inferred from the flags around it.
**A file without them resumes unchanged** — a missing field reads as `false` / `null`, so a file
written before these fields existed needs no migration. `source` is
`item.source` from the selector (`roadmap` | `bug-registry` | `task-registry`) and is what Step 4
reads on a resume — the work-item path alone cannot say which arm applies. `tickCommit` is the SHA
of a tick committed on the item branch under `tickVia: in-task-pr`; `ticked` still means the tick is
on `<baseBranch>`. `tickRetried` records that Step 3's one drop-and-retick retry has been spent. This makes the merge→tick sequence recoverable (a crash between merge and tick can never cause the item to be re-selected and re-dispatched) and acts as develop-next's own single-flight lock.

## Step 0 — Preflight

**Session Start (obs #157).** If the `observe-work` skill is installed and its Session Start Protocol has not run this session, run it now, once, before the first tool call below. Skip silently when the skill is not installed.

1. **Run-state check.** If `.claude/state/develop-next.state.json` exists, a prior develop-next run did not finish — do **not** select a new item. Three things happen, in this order: the halt check, the reconciliation, the routing. In `--dry-run`: report the pending run (and any recorded HALT) and stop, before reconciling — reconciliation writes the run-state file.

   **a. A recorded HALT first.** `halted: true` → read the evidence before stopping (task.279, obs #53, #66): the operator may have finished the item by hand and left the flag. `halt-evidence.mjs` resolves the halt only when the item's document reads `accepted` (bug: `closed`) **and** its `prNumber` is `MERGED`. Anything else — the PR not merged, the document not done, no `prNumber` recorded, a PR query that failed — leaves the halt standing.

   ```bash
   # Step 0.1a evidence read. Its own shell: resolve the platform and the PR state HERE, as 0.1b does.
   source .agents/skills/develop-next/references/resolve-platform.sh || exit 1
   STATE_FILE=.claude/state/develop-next.state.json
   PR_NUMBER=$(jq -r '.prNumber // empty' "$STATE_FILE")
   PR_STATE=unknown                                  # a failed or skipped query never resolves a halt
   if [ -n "$PR_NUMBER" ]; then
     if [ "$VCS" = "bitbucket" ]; then
       BB_PATH=$(git remote get-url origin | sed -E 's|.*bitbucket\.org[:/]||; s|\.git$||')
       source .agents/skills/develop-next/references/bitbucket-auth.sh \
         && PR_STATE=$(curl -sf "${BB_CURL_AUTH[@]}" \
           "https://api.bitbucket.org/2.0/repositories/${BB_PATH}/pullrequests/${PR_NUMBER}" | jq -r '.state // "unknown"')
     else
       PR_STATE=$(gh pr view "$PR_NUMBER" --json state -q .state 2>/dev/null || echo unknown)
     fi
   fi
   command node .agents/skills/develop-next/scripts/halt-evidence.mjs \
     --state "$STATE_FILE" --pr-state "${PR_STATE:-unknown}" --apply --json
   ```

   Exit **0** → the halt was resolved out of band: the script has written `halted: false`, `merged: true` and the evidence (`haltResolvedBy`) to the run state, advancing flags exactly as 0.1b does and never clearing a flag the evidence does not back. Log "HALT resolved out of band: {evidence}" and continue to **b**. **Any other exit** → surface the HALT and **STOP**: never route a halted run, and never to Step 3. Surface, verbatim: `halt_step` and `halt_reason` from `.claude/state/develop-pipeline.last-halt.json` when it exists; then the implementation report's QA-loop escalation entry when the loop wrote one (only loop-limit and not-converging halts do), otherwise the report's newest Issues Log entry and its `**Final Status**:` line. Send a push notification. **To clear it:** fix the cause, then set `halted: false` in the run-state file to resume this item (routing below sends it back through Step 2, whose pipeline offers its own resume option), or delete the file to drop the item and select afresh.

   **b. Reconcile the flags against the evidence** (obs #180). The flags summarise facts that live on the platform and on `origin`; a crash between an action and its flag write leaves them behind. Reconciliation only ever **advances** a flag — it never clears one, and a PR query that fails leaves the flags as recorded (on GitHub, Step 3's state verdict makes the re-run merge safe; on Bitbucket, Step 3's parsing note requires a `.state` re-query before any retry). The tick check is the exception: its `unknown` is a **HALT**. Step 4's `roadmap-tick.js` answers `already` on a re-tick of a tick in the working tree, committed or not (task.337), but it reads only the working tree: a tick on a ref the re-sync does not bring in is invisible to it, and a re-tick there would add a second Change Log row (task.188). An `already` says the tick is written, not that it is committed, so Step 4 commits on `already` whenever the roadmap differs from `HEAD`. That route serves a retry within one run; a resume never reaches it with the tick uncommitted, because the tick check below HALTs on uncommitted roadmap edits first (`uncommitted`), by design. Each block below resolves what it needs **itself**: every fenced block runs as its own shell, so item 6's platform binding does not reach it:

   - `merged: false` → read the item's PR state. The PR is `prNumber` when recorded; otherwise bind it from [Find the item's merged PR](#find-the-items-merged-pr) below — **only when the item's document reads `accepted` (bug: `closed`)**, the already-done guard's own precondition, and empty otherwise: a `reopened` bug reuses its branch name, and its earlier fix's merged PR is not this run's merge. `MERGED` → set `merged: true`.

     ```bash
     # Step 0.1 reconciliation, merge flag. INPUTS: the run-state file, and <mergedPr> — the answer of
     # "Find the item's merged PR" when prNumber is not recorded and the document reads accepted (bug:
     # closed); empty otherwise. The platform is resolved HERE, not inherited from item 6: this block is
     # its own shell, and an inherited VCS is unbound in it (task.188 QA cycle 2, CR2-1).
     source .agents/skills/develop-next/references/resolve-platform.sh || exit 1
     if [ "$VCS" = "bitbucket" ]; then
       BB_PATH=$(git remote get-url origin | sed -E 's|.*bitbucket\.org[:/]||; s|\.git$||')
       BB_WORKSPACE=${BB_PATH%%/*}
       BB_REPO=${BB_PATH##*/}
       BB_API="https://api.bitbucket.org/2.0"
       source .agents/skills/develop-next/references/bitbucket-auth.sh \
         || { echo "HALT: no Bitbucket credential resolved — cannot reconcile the merge flag"; exit 1; }
     fi
     STATE_FILE=.claude/state/develop-next.state.json
     PR_NUMBER=$(jq -r '.prNumber // empty' "$STATE_FILE")
     [ -n "$PR_NUMBER" ] || PR_NUMBER="<mergedPr>"
     if [ "$(jq -r '.merged // false' "$STATE_FILE")" != "true" ] && [ -n "$PR_NUMBER" ]; then
       if [ "$VCS" = "bitbucket" ]; then
         PR_STATE=$(curl -sf "${BB_CURL_AUTH[@]}" \
           "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests/${PR_NUMBER}" | jq -r '.state // empty')
       else
         PR_STATE=$(gh pr view "$PR_NUMBER" --json state -q .state)
       fi
       if [ "$PR_STATE" = "MERGED" ]; then
         # The record follows the write, never precedes it: a failed write is a HALT, not a reconciled flag.
         jq --argjson n "$PR_NUMBER" '.merged = true | .prNumber = $n' "$STATE_FILE" > "$STATE_FILE.tmp" \
           && mv "$STATE_FILE.tmp" "$STATE_FILE" \
           && echo "reconciled: PR #$PR_NUMBER is MERGED — merged: true" \
           || { rm -f "$STATE_FILE.tmp"; echo "HALT: PR #$PR_NUMBER is MERGED but merged: true could not be written"; exit 1; }
       fi
     fi
     ```

   - `merged: false` under `tickVia: in-task-pr` (task.335), source `roadmap` or `task-registry` → ask
     whether the item branch already carries the tick before Step 3 writes one. Step 3's in-PR tick
     block does exactly this: it checks out the item branch (its name is the PR's `headRefName` on
     GitHub, `source.branch.name` on Bitbucket), runs `tick-in-pr.js probe`, and writes nothing unless
     the answer is `none`. `on-branch` → `tickCommit` is recorded; `on-branch-unpushed` → it is pushed
     (site `tick-in-pr`) and recorded; `uncommitted` or `unknown` → **HALT** with the engine's message,
     because a failed read is never "not ticked". Reconciliation here only routes: the probe runs in
     Step 3, in the one block that can act on its answer.

   - `merged: true, ticked: false`, `source: roadmap` → read the item's row on `origin/<baseBranch>`, and in the `roadmap-history.md` beside the roadmap (a row archived at phase close is gone from the roadmap). The row is matched by the item id the selector recorded, through the selector's own parser — never a loose pattern. A registry source needs nothing here: Step 4's registry arm answers `already` on its own.

     ```bash
     # Step 0.1 reconciliation, tick flag (roadmap source only). Four answers, never two:
     #   ticked           — a ticked row with this id is on origin/<baseBranch>          (exit 0)
     #   ticked-unpushed  — not on origin, but committed on the local <baseBranch>:
     #                      Step 4 ticked and the push never landed                      (exit 0)
     #   not-ticked       — on neither                                                   (exit 0)
     #   uncommitted      — the roadmap has uncommitted edits: Step 4 may have ticked and
     #                      crashed before its commit, and nothing here can tell           (exit 1, HALT)
     #   unknown          — a look failed (fetch, a missing roadmap, a read, the parser) (exit 1, HALT)
     # A failed look must not read as "not ticked", and an unpushed tick must not either: both route to
     # Step 4, whose engine sees only the checkout's roadmap: a tick it cannot see is ticked again, with
     # a second Change Log row (task.188 QA cycles 1–2, QA-1, CR2-2; the engine's `already` is task.337).
     ROW="roadmap row <item> on <baseBranch>"
     SCRATCH=.claude/state/dn-roadmap-row.md
     # Uncommitted roadmap edits are not inferred from — they are the operator's to commit or discard
     # (task.188 QA cycle 3, CR3-1). Staged or not: compare the working tree against HEAD. The
     # developNext.roadmapChangeLog file counts too when it is a path (task.341): the engine writes it
     # first, so a crash between its two writes leaves only that file dirty. <roadmapChangeLog> is
     # empty when the key is unset. An array, never ${X:+…} (zsh, obs #202).
     DIRTY=("<roadmapPath>" "$(dirname "<roadmapPath>")/roadmap-history.md")
     case "<roadmapChangeLog>" in ""|none) ;; *) DIRTY+=("<roadmapChangeLog>") ;; esac
     git diff --quiet HEAD -- "${DIRTY[@]}" 2>/dev/null \
       || { echo "$ROW: uncommitted (the roadmap has uncommitted edits — commit or discard them, then resume)"; exit 1; }
     SELECTOR="$PWD/.agents/skills/develop-next/scripts/select-next.mjs"
     # row_state — reads the ref named by $REF (a variable, not a positional: the harness substitutes
     # dollar-digit tokens in a delivered SKILL.md). 0 ticked, 3 not ticked, 1 could not look. The history
     # file beside the roadmap is read too (a row archived at phase close); its absence is normal, an
     # unreadable one is not.
     row_state() {
       git cat-file -e "$REF:<roadmapPath>" 2>/dev/null || return 1
       for f in "<roadmapPath>" "$(dirname "<roadmapPath>")/roadmap-history.md"; do
         git cat-file -e "$REF:$f" 2>/dev/null || continue
         git show "$REF:$f" > "$SCRATCH" || return 1
         # The script path goes LAST: select-next.mjs runs its CLI when argv[1] is its own path.
         command node --input-type=module -e '
           const fs = await import("node:fs");
           const { parseRoadmap } = await import(process.argv[3]);
           const rows = parseRoadmap(fs.readFileSync(process.argv[1], "utf8")).rows;
           process.exit(rows.some((r) => r.id === process.argv[2] && r.ticked) ? 0 : 3);
         ' "$SCRATCH" "<item>" "$SELECTOR"
         case $? in 0) return 0 ;; 3) ;; *) return 1 ;; esac
       done
       return 3
     }
     git fetch -q origin <baseBranch> || { echo "$ROW: unknown (git fetch failed)"; exit 1; }
     REF="origin/<baseBranch>"; row_state; rc=$?
     case $rc in
       0) ROW_TICKED=ticked ;;
       3) ROW_TICKED=not-ticked
          if git rev-parse -q --verify "refs/heads/<baseBranch>" >/dev/null; then
            REF="refs/heads/<baseBranch>"; row_state; rc=$?
            case $rc in
              0) ROW_TICKED=ticked-unpushed ;;
              3) ;;
              *) rm -f "$SCRATCH"; echo "$ROW: unknown (could not read the local <baseBranch>)"; exit 1 ;;
            esac
          fi ;;
       *) rm -f "$SCRATCH"; echo "$ROW: unknown (could not read origin/<baseBranch>)"; exit 1 ;;
     esac
     rm -f "$SCRATCH"
     echo "$ROW: $ROW_TICKED"
     ```

     `ticked` → set `ticked: true`. `ticked-unpushed` → push it (Step 4's tick push, `push-policy.sh --site tick` then `git push origin <baseBranch>`, with its non-ff rule; under `tickVia: pr` the base refuses that push, so cut the tick branch from the local base with `git branch --no-track -f docs/<roadmap>-tick-<item> <baseBranch>` and **run Step 4's `start` block here, before Step 4's re-sync**: it answers `resume` or `landed` and puts the local base back at `origin/<baseBranch>`. Re-synced first, a local base whose origin has moved on does not fast-forward and Step 4 halts. On `resume` the tick branch holds the commit: go to Step 4, whose re-sync fast-forwards and whose own `start` answers `resume` again. On `landed` the tick is on the base and its branch is gone: run no second `start`), then set `ticked: true` — never a second tick. `not-ticked` → leave it. `uncommitted` or `unknown` → **HALT** with that line: route nowhere until the operator has committed or discarded the edits, or the look succeeds.

   **c. Route on the reconciled flags:**

   | Flags after reconciliation | Route |
   | :-- | :-- |
   | `merged: true, ticked: true` | Step 5 — everything happened; report and delete the run state |
   | `merged: true, ticked: false`, `merged` advanced by this reconciliation | Step 3's post-merge items first — delete the remote head branch if it is still there (a failed delete is a warning) and signal `pr-merged` — then Step 4. The crash came between the merge and its flag write, so those items may never have run |
   | `merged: true, ticked: false` (recorded) | Step 4 |
   | `dispatched: true, merged: false`, document `accepted` (bug: `closed`) | Step 3 |
   | `dispatched: true, merged: false`, document not `accepted` (bug: not `closed`) | Step 2 with `--defaults` — the pipeline's Phase 0b offers its own resume option (after a finalise DoD-gaps halt: "Re-enter QA at 5a"); Step 3 would only HALT on "not accepted" (obs #9) |
   | otherwise | Step 2 |

   Under `tickVia: in-task-pr` the `dispatched: true, merged: false`, `accepted` → Step 3 row is also the
   resume of a tick already committed on the item branch: Step 3's in-PR tick block reads `tickCommit`
   and the branch through `probe`, and does not tick again. Step 3 never writes `ticked: true` under
   `in-task-pr`: a merged item leaves Step 3 at `merged: true, ticked: false`. Step 4's in-task-pr block
   then confirms the tick on the base, or takes the `pr` route when the tick is absent: a route that
   committed none, an item merged by hand, or one merged before its tick commit landed. On a resume,
   reconciliation b above may set `ticked: true` first, from the row on `origin/<baseBranch>`. It
   matches the row by id only, not by PR, so a row ticked for another PR also reads as ticked there.

   The pipeline's own lock/resume machinery (item 2 below) still covers a pipeline that is mid-flight.
2. **Pipeline lock check.** If `.claude/state/develop-pipeline.lock` exists, a pipeline run is mid-flight: re-enter that run (invoke the locked skill's resume path per its Phase 0b) — do **not** select a new item on top of it.
3. **Dry-run short-circuit.** In `--dry-run` mode, run `git fetch origin <baseBranch>` (fetch only — never checkout or pull), then go straight to Step 1 against the working tree's roadmap. Skip 4–5.
4. `git status --porcelain` — if the working tree is dirty: **HALT**, list the dirty paths. Never stash or discard.
5. `git checkout <baseBranch> && git pull --ff-only origin <baseBranch>` — on non-ff or conflict: **HALT** with the git output.
6. **Resolve the platform.** Steps 1 and 3 talk to the hosting service; resolve `VCS` once here so both branch on the same value. See `references/platform-detection.md` for the full resolver spec.

   ```bash
   source references/resolve-platform.sh || exit 1
   # VCS = github | bitbucket; TRACKER = jira | github

   if [ "$VCS" = "bitbucket" ]; then
     # Portable across GNU and BSD sed — strip the host prefix and the .git
     # suffix in two passes rather than one lazy-quantified capture (`[^/]+?`
     # is a GNU extension; BSD sed rejects it with "repetition-operator
     # operand invalid").
     BB_PATH=$(git remote get-url origin | sed -E 's|.*bitbucket\.org[:/]||; s|\.git$||')
     BB_WORKSPACE=${BB_PATH%%/*}
     BB_REPO=${BB_PATH##*/}
     BB_API="https://api.bitbucket.org/2.0"
     # Resolve the REST credential once for the whole run. Sets BB_CURL_AUTH
     # (curl args) and BB_AUTH_SCHEME; non-zero when neither an access token
     # (Bearer) nor a username + API token (Basic) is set. HALT rather than
     # continue: an unauthenticated Bitbucket call returns 404, so Step 3 would
     # report "no PR found" instead of "no credentials".
     source references/bitbucket-auth.sh || {
       echo "No Bitbucket credential resolved — Step 3 cannot merge"; HALT; }
   fi
   ```

   > **Do not verify Bitbucket credentials with `GET /2.0/user`.** That endpoint requires the `read:user` scope, which app passwords scoped for PR work commonly lack — it returns 403 while PR and repository calls succeed. Verify against the repository instead (`GET ${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}` → 200) if a preflight check is wanted at all.

## Step 1 — Select the next item

Run the deterministic selector — never eyeball the roadmap:

```bash
node .agents/skills/develop-next/scripts/select-next.mjs --roadmap <roadmapPath>
```

Selection rules, marker vocabulary, and edge-case semantics: [`references/roadmap-selection.md`](references/roadmap-selection.md). The script is the authoritative implementation; if its output looks wrong, fix the roadmap (or the script) — do not hand-pick an item.

> **A selection may come from a registry, not the roadmap.** When no phase holds an actionable row — and *only* then — the selector falls through to `docs/bugs/bug-registry.md` and `docs/tasks/task-registry.md`, so a filed bug or task cannot be invisible to the loop. `item.source` names the provenance on **every** selection (`roadmap` | `bug-registry` | `task-registry`); report it. Precedence is absolute (an authored phase always wins), eligibility is the document's own frontmatter rather than the registry row, and the four deliberate stops below are **never** pre-empted — only `roadmap-complete` is. Full rules: [`references/roadmap-selection.md`](references/roadmap-selection.md) §"Registry fallback frontier".

Act on the JSON `status`:

- **`halt` with `missing: true`** (no roadmap file at `roadmapPath`) → this project has no completion roadmap yet. **Do not fabricate one.** In an interactive/one-shot run, offer to scaffold a starter from [`assets/project-completion-roadmap.template.md`](assets/project-completion-roadmap.template.md) at `roadmapPath` (create parent dirs), then **STOP** for the user to populate it with real items — an empty roadmap has nothing to build. In a `/loop` run, **STOP** and notify (no one is present to author it). Never auto-create-and-proceed.
- **`selected`** → record the `item` (including `item.source`), `rationale`, and `skipped[]` for the run report; write the run-state file. In `--dry-run`: print them and **stop here**.
  - **Already-done guard:** if the item's document frontmatter is already `status: accepted` and its PR is merged, the roadmap tick was lost — skip straight to **Step 4**. Query with [Find the item's merged PR](#find-the-items-merged-pr), or fall back to the document's own PR link. Step 0.1's reconciliation runs the same query on a resume.

    #### Find the item's merged PR

    The one query from a work item to its merged PR, cited by this guard and by Step 0.1. `<branch>` is the item's branch: `feature/<document stem>` for a story or task, `bugfix/<document stem>` for a bug (`create-branch`'s naming). Query per `VCS` (resolved in Step 0); an empty answer means no merged PR:

    ```bash
    if [ "$VCS" = "bitbucket" ]; then
      curl -sf "${BB_CURL_AUTH[@]}" --get \
        --data-urlencode 'q=source.branch.name="<branch>" AND state="MERGED"' \
        "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests" | jq -r '.values[0].id // empty'
    else
      gh pr list --state merged --head "<branch>" --json number --jq '.[0].number // empty'
    fi
    ```
- **`stop`** → **STOP**: report `stopReason` + `detail`, send a push notification, end the loop. Reasons: `human-gated` (`manual`/🚧 frontier), `planning-gap` (a `/create-story` / `/create-epic` row — authoring is interactive and its output needs human review, so it is never run unattended), `manual-checkpoint` (the next item names no runnable command — only `/develop-story`, `/develop-task` and `/develop-bug` are runnable — or no resolvable path — e.g. a "run `/review-prd`" checkpoint), `phase-blocked`, `roadmap-complete`. The first four are deliberate operator decisions and are never scanned past; `roadmap-complete` now means the roadmap **and** both registries are exhausted.
- **`halt`** (no parseable roadmap content, exit 1) → **HALT**: surface `lint.errors` verbatim. The selector is deliberately tolerant (archived deps, recap rows, and annotation rows are non-fatal warnings — see [`references/roadmap-selection.md`](references/roadmap-selection.md)); a halt means the file could not be parsed as a roadmap at all. `⏭️`/`SKIP` rows are stepped past automatically and never stop the loop. The dispatched command and its work-item path both come from the selector's `item.command` / `item.commandArg`.

## Step 2 — Dispatch the pipeline

Invoke the item's named command **with `--defaults`** (`/develop-story <path> --defaults`, `/develop-task <path> --defaults` or `/develop-bug <path> --defaults`), prepending this directive to the invocation context (same mechanism as the lite-mode directive in `develop-pipeline-autonomous-defaults.md` — the pipeline's own reference files are AUTO-GENERATED and must not be edited). Mark `dispatched: true` in the run state.

> **AUTONOMOUS RUN (develop-next):** The command carries `--defaults`, so the Phase 0d Upfront Setup questions resolve to the option Phase 0d marks **(Recommended)** without prompting — whatever that pipeline's question set is, derived per item by Phase 0d's own answer resolution, never restated here. Never substitute an answer of your own. If Phase 0d still has a question to ask (a conflict it states rather than settles), HALT and report it: nobody is present to answer. For the Phase 0b resume prompt, take the option Phase 0b marks **(Recommended)** — after a finalise DoD-gaps halt that is "Re-enter QA at 5a"; only when no option is marked, choose "Resume from last completed step". Record every auto-answer, and the option it took, in the Decisions Log. All existing HALT conditions remain HALTs.

**A bug item adds one sentence to the directive: "Finalise in the PR."** Under `pipeline.openPr: late`, `develop-bug` otherwise stops with the PR ready to merge and closes the bug after the merge; this loop merges the PR itself, so the close goes into the code PR (develop-bug Step 7 § Before Part A). It costs one more CI run on the PR. Under `early` the sentence changes nothing.

The directive names no branch and no question, on purpose. `--defaults` hands the answers to Phase
0d's answer resolution (`pipeline-answers.js`, task.201), which derives the base and PR target per item:
an `epic-integration` story's answer is its epic's integration branch, everything else gets `develop`,
exactly as an interactive run that accepts the recommendations would. A directive that states the
answer as a constant overrides that derivation for exactly the items it exists for (bug.18), and one
that restates the question set drifts from it — this one did, until task.201 replaced it with the flag.
Speed is not chosen here either: `develop-next` takes no `--mode`, and an unattended run is `fast`
only when the repository owner sets `develop.defaultMode: fast`.
`evals/shared/tests/orchestrator-directive-branch-literal.test.mjs` fails on any branch literal in this
directive. (`develop-batch`'s may name the base its worktree was cut from, but only beside a HALT for
an integration branch.)

If the pipeline HALTs (review NO-GO, develop stall, 5 QA cycles without PASS, qa-fix with no changes, DoD gaps, unexpected status): **STOP** — surface the pipeline's own HALT report verbatim, send a push notification, do not merge, do not tick. **Record the HALT before stopping:** write `halted: true` and `haltKind: "pipeline-halt"` to the run state, and `prNumber` when the pipeline opened a PR — the number in the lock or halt snapshot's `pr_url` (`.claude/state/develop-pipeline.last-halt.json`), else the implementation report's `**PR**:` line; it stays `null` when the halt came before the PR. Leave the run-state file in place: Step 0.1 surfaces the recorded HALT on the next invocation instead of routing it (obs #286).

Whenever the pipeline completes with a PR open, record `prNumber` the same way before Step 3.

## Step 3 — Merge the green PR

Runs only after the pipeline completes Step 8 with the PR open and the item `accepted`.

Every command below branches on `VCS` (resolved in Step 0). The GitHub path is unchanged; the Bitbucket path uses the REST API because `gh` cannot address a Bitbucket remote at all (`gh repo view` fails outright — it is not a fallback, it is inoperable).

1. **Verify green:**
   - **The document frontmatter is `accepted`, the QA gate is not `FAIL`, and the gate's `top_issues[]`
     holds no entry still `open`.** `accepted` is the load-bearing condition: it is `/finalise`'s verdict,
     and `/finalise` has already weighed the gate through its DoD matrix — which accepts a `CONCERNS`
     gate with no open findings, and a `WAIVED` gate whose waiver is documented. Re-checking the gate's
     *token* here would second-guess that verdict with less information than `/finalise` had (task.105
     was halted at 90/100, accepted, CI 5/5, on the literal `PASS`). Re-checking for **open findings**
     does not — that is a fact the token can hide in either direction, and it is the one thing this
     gate adds. Read the newest `*.gate.{N}.*.yml` beside the document:

     | Document `status` | Gate decision          | `top_issues[]` has an `open` entry | Action                                                    |
     | :---------------- | :--------------------- | :--------------------------------- | :-------------------------------------------------------- |
     | `accepted`        | `PASS`                 | — (none)                           | merge                                                     |
     | `accepted`        | `CONCERNS`             | no                                 | merge                                                     |
     | `accepted`        | `WAIVED`               | no                                 | merge (the waiver is a recorded human decision)           |
     | `accepted`        | `CONCERNS` / `WAIVED`  | **yes**                            | **HALT** — an open finding survived finalise              |
     | `accepted`        | `FAIL`                 | any                                | **HALT**                                                  |
     | not `accepted`    | any                    | any                                | **HALT** — finalise did not accept (story / task; a bug item takes the table below) |
     | `accepted`        | missing / unparseable  | —                                  | **HALT** — cannot establish the no-open-finding condition |

     An entry is open when its `status:` is absent or reads `open`; `resolved`, `fixed`, `closed`,
     `waived` and `deferred` (with a named owner) are not open. **One exception, and it is what makes
     the `WAIVED` row reachable:** under `gate: WAIVED` with `waiver.active: true`, the entries in
     `top_issues[]` *are* the waived findings — `qa-gate`'s own schema keeps them there with no
     `status:` field — so entries without a `status:` count as waived, not open. (The one writer that
     stamps `status: waived`, `accept-qa-residual.sh` at a loop-limit acceptance (task.251), stamps
     every open entry, `status: open` included — a `status: open` under `WAIVED` is still open.) Without this clause every waived gate matched the HALT row and the waiver row
     could never fire. The two clauses below are about *this commit* and cannot be inferred from
     `accepted` — they stay regardless of the row matched here.

     **A `/develop-bug` item is gated by its own rows, not the table above.** A bug never reads
     `accepted`: its lifecycle ends at `closed`, and `/finalise --bug` deliberately skips that write. It
     also has no gate file, because the develop-bug verify loop writes none. Read literally, the table
     above HALTs every bug (obs #2). These are the three facts that stand in for `accepted` plus the
     gate. Read them from the bug's own directory, keyed on its prefix (`bug.18`, `task.67.bug.3`),
     never its parent's:

     | Bug `status` | Newest `{bug-prefix}.dod.{N}.*.md` reads | Newest implementation report's last `**Verdict**:` | Action |
     | :----------- | :--------------------------------------- | :------------------------------------------------- | :----- |
     | `closed`     | `**Final Status:** ✅ ACCEPTED`           | `PASS`                                             | merge  |
     | `closed`     | `**Final Status:** ✅ ACCEPTED`           | anything else, or none                             | **HALT** — the verify loop did not pass |
     | `closed`     | anything else, or no DoD file            | any                                                | **HALT** — `/finalise --bug` did not accept |
     | not `closed` | any                                      | any                                                | **HALT** — develop-bug Step 7 Part B did not close the bug |

     The verdict is read with the exact-token rule `/finalise --bug` Step 7.6b uses: the first word
     after the colon, with its bold stripped, is exactly `PASS`. A `PASS` cycle already means no
     blocking review finding stayed open (develop-bug Step 5a), so there is no `top_issues[]` to read.
     Both report filename shapes count (`{bug-prefix}.implementation.*` and
     `{bug-prefix}.*.implementation.*`), ordered by the report number. The head-SHA, CI and quality-gate
     clauses below apply to a bug exactly as to a story or task.
   - **Pipeline completeness** — the item's newest implementation report must record every pipeline step
     as done. Keyed on the document's prefix (its stem minus the slug, which has no dots), so a task's
     co-located bug never reads the task's report or the reverse: `{prefix}.implementation.{N}.*` or
     `{prefix}.{slug}.implementation.{N}.*`, newest `N`. Run the guard on it; **exit 1 or 2, or no
     report, is a HALT** with the printed problems and no merge, no tick (exit 2 is an unreadable
     report, never complete). Lite mode waives nothing here: it degrades QA depth and skips no step. A
     report of a run done by hand in a shortened shape (bug.128: no lock, `review-bug` skipped) fails
     here, though every check above passes it.

     ```bash
     ITEM_DOC=<item.commandArg>                      # the work item's document
     BASE=$(basename "$ITEM_DOC" .md); PREFIX=${BASE%.*}
     REPORT=$(find "$(dirname "$ITEM_DOC")" -maxdepth 1 -type f -name '*implementation.[0-9]*.md' \
       | awk -F/ -v p="$PREFIX" '{ b = $NF; if (index(b, p ".") != 1) next; r = substr(b, length(p) + 2);
           if (match(r, /^(implementation|[^.]+\.implementation)\.[0-9]+\./)) { n = r;
             sub(/^(implementation|[^.]+\.implementation)\./, "", n); sub(/\..*/, "", n); print n + 0 "\t" $(0) } }' \
       | sort -n | tail -1 | cut -f2-)
     [ -n "$REPORT" ] || { echo "HALT: no implementation report for $PREFIX"; exit 1; }
     node .agents/skills/develop-next/references/pipeline-completeness.js --report "$REPORT" \
       || { echo "HALT: pipeline incomplete — see the problems above"; exit 1; }
     ```
   - **Under `tickVia: in-task-pr`, tick in the PR** (task.335). Skip this item under `push` and `pr`,
     and for a `bug-registry` item (Step 4 has nothing to write for one). The tick becomes the item
     branch's last commit, so it reaches `<baseBranch>` inside the item's own merge and every check
     below (head SHA, CI, quality gate) runs on it. It is written in the **`accepted` wording**: it is
     committed before the merge and must not claim one. Its detail is the QA score only, `QA PASS
     {score}/100`, and the Change Log text may name the PR, the QA cycles and scores, the 5c verdict
     and the DoD — **never a merge-commit SHA or a merge-gate result**, which do not exist yet.

     First decide the route. `{prBase}` is the item PR's base: `baseRefName` on GitHub,
     `destination.branch.name` on Bitbucket.
     ```bash
     # Step 3, in-PR tick: route. INPUTS, substituted into THIS block: every {…}.
     PR_BASE="{prBase}"; BASE="{baseBranch}"
     case "$PR_BASE$BASE" in *'{'*) echo "HALT: PR_BASE and BASE must be substituted into this block"; exit 1 ;; esac
     command node .agents/skills/develop-next/references/tick-in-pr.js route --tick-via in-task-pr \
       --skill develop-next --pr-base "$PR_BASE" --base "$BASE" --json \
       || { echo "HALT: tick-in-pr.js route failed"; exit 1; }
     ```
     `in-task-pr` → run the tick block below. `pr` → log its `why` verbatim (`epic-integration`: the PR
     targets an integration branch, whose merge does not reach the roadmap's base) and skip this item;
     Step 4 ticks through the `pr` route after the merge.

     Then the tick block. Write `.claude/state/tick-change.md` and `.claude/state/tick-note.md` first,
     exactly as Step 4's roadmap arm describes (the registry arm needs neither). The block checks out
     the item branch itself (a resume starts on `<baseBranch>`), asks `probe` before it writes, and
     writes **only on `none`**: `on-branch` and `on-branch-unpushed` are a tick an earlier run already
     committed, and a second one would add a second Change Log row. On `none` it first asks
     `needs-rebase`, and rebases and force-pushes **only on `stale`**: the base changed the tick file,
     so a tick written on the old base would conflict. The base moving in other files is no reason
     to rebase. **Every force-push in this step, and every recovery command a HALT prints, names the
     SHA origin is expected to hold** (`--force-with-lease=<branch>:<sha>`), never a bare lease: after
     a fetch, a bare lease matches whatever origin holds, and a pasted recovery command would delete a
     commit pushed in between. The tick block pins to the SHA its divergence guard checked, the
     refusal block to the refused tick commit, as develop-batch does (task.350).
     ```bash
     # Step 3, in-PR tick: probe, then write only on `none`. INPUTS, substituted into THIS block: every {…}.
     # SOURCE is item.source (roadmap | task-registry); FILE is the roadmap path, or the task registry;
     # ITEM is the roadmap id, or task.<N> for a registry item; DOC is item.commandArg.
     SOURCE="{source}"; FILE="{tickFile}"; ITEM="{id}"; DOC="{commandArg}"; BRANCH="{prBranch}"
     PR="{pr}"; PR_URL="{prUrl}"; DETAIL='{detail}'; BASE="{baseBranch}"
     # CL is developNext.roadmapChangeLog: empty when unset, `none`, or a repo-relative path (task.341).
     CL="{roadmapChangeLog}"
     # CLT is developNext.roadmapChangeLogTable: empty when unset, or the 1-based number of one
     # Change Log table of several in the CL file (task.348). Passed only with a CL path.
     CLT="{roadmapChangeLogTable}"
     case "$SOURCE$FILE$ITEM$DOC$BRANCH$PR$PR_URL$DETAIL$BASE$CL$CLT" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
     # Arrays, never a ${X:+…} expansion: zsh does not split one (obs #202). A registry tick has no log.
     CL_ARGS=(); LF_ARGS=(); ADD=("$FILE")
     if [ "$SOURCE" = roadmap ] && [ -n "$CL" ]; then
       CL_ARGS=(--change-log "$CL")
       [ "$CL" = none ] || { LF_ARGS=(--log-file "$CL"); ADD+=("$CL"); }
       case "$CL" in none) ;; *) [ -z "$CLT" ] || CL_ARGS+=(--change-log-table "$CLT") ;; esac
     fi
     REFS=.agents/skills/develop-next/references
     STATE_FILE=.claude/state/develop-next.state.json
     [ -z "$(git status --porcelain --untracked-files=no)" ] \
       || { echo "HALT: the tracked tree is dirty — commit or discard before the in-PR tick"; exit 1; }
     [ "$(git rev-parse --abbrev-ref HEAD)" = "$BRANCH" ] || git checkout -q "$BRANCH" \
       || { echo "HALT: could not check out the item branch $BRANCH"; exit 1; }
     PROBE=$(command node "$REFS/tick-in-pr.js" probe --branch "$BRANCH" --source "$SOURCE" \
       --file "$FILE" "${LF_ARGS[@]}" --item "$ITEM" --pr "$PR" --json); RC=$?
     echo "$PROBE"
     [ "$RC" -eq 0 ] || { echo "HALT: tick-in-pr.js probe answered $(printf '%s' "$PROBE" | jq -r '.reason // "nothing"') — the owner decides"; exit 1; }
     case "$(printf '%s' "$PROBE" | jq -r '.reason')" in
       none)
         # Neither side carries a tick, but the two sides may still differ. A crash between the rebase
         # below and its push leaves local on rebased commits origin lacks, and a tick written there
         # could never be pushed (task.335 QA cycle 5, CR-501). Origin must be HEAD or behind it. Never
         # fast-forward onto origin: the pipeline's own pushes never leave local behind, so commits
         # only origin has were pushed from outside, and ticking on them would merge them unreviewed
         # (QA cycle 6, CR-601). The SHA checked here is the one every lease below is pinned to
         # (task.350): after a fetch, a bare lease matches whatever origin holds.
         LEASE=$(git rev-parse "origin/$BRANCH") || { echo "HALT: origin/$BRANCH could not be read — nothing ticked"; exit 1; }
         if ! git merge-base --is-ancestor "$LEASE" HEAD; then
           # `=` marks a commit with a patch-id match on the other side, `+` one without. Both lists leave
           # the base's own commits out (CR-701), so an origin `=` matches only local's own commits:
           # compared with the base too, an outside commit matching any base commit, even a reverted one,
           # read `=` (task.345 QA cycle 2, T345-QA-4). A patch-id ignores whitespace and pairs every
           # empty commit, so `=` is a hint, never proof of identical text, and the HALT certifies no
           # force-push: it names a comparison the owner runs first (QA cycle 3, T345-QA-6). A false `+`
           # only asks for review. A listing git cannot produce, or an empty origin list (origin moved
           # only onto base commits local lacks), HALTs on its own: either would print no line to review
           # (T345-QA-2).
           ORIGIN_ONLY=$(git log --oneline --cherry-mark --left-only "$LEASE...HEAD" "^origin/$BASE") \
             && LOCAL_ONLY=$(git log --oneline --cherry-mark --right-only "$LEASE...HEAD" "^origin/$BASE") \
             && [ -n "$ORIGIN_ONLY" ] \
             || { echo "HALT: origin/$BRANCH carries commits local $BRANCH lacks — nothing ticked, and they could not be listed outside origin/$BASE (any git error is above): compare the two sides by hand before any force-push"; exit 1; }
           echo "Only on origin/$BRANCH:"; printf '%s\n' "$ORIGIN_ONLY"
           echo "Only on local $BRANCH:"; [ -z "$LOCAL_ONLY" ] || printf '%s\n' "$LOCAL_ONLY"
           echo "HALT: origin/$BRANCH carries commits local $BRANCH lacks — nothing ticked. An origin line marked = matches one of local's own commits by patch-id, which ignores whitespace and pairs empty commits: a hint that it is a pre-rebase copy (a rebase that was never pushed), not proof. An origin line marked + matches none of local's own commits — an outside push, a merge, or a commit the base already took — and it needs review first. On the local list, = has a match on origin and + is not on origin yet. Before any force-push, compare the two sides with git range-diff origin/$BASE origin/$BRANCH HEAD, which skips merge commits, so review every + line on its own too; only when origin holds nothing but local's own commits, unchanged, does the owner force-push local HEAD to origin/$BRANCH with --force-with-lease=$BRANCH:$LEASE and re-run"
           exit 1
         fi
         # Before the tick: has the base changed the tick file since this branch left it? Only
         # `stale` rebases (task.335 DoD #12); the base moving elsewhere is no reason to.
         NR=$(command node "$REFS/tick-in-pr.js" needs-rebase --base "$BASE" --file "$FILE" "${LF_ARGS[@]}" --json); echo "$NR"
         case "$(printf '%s' "$NR" | jq -r '.reason // empty')" in
           fresh) ;;
           stale)
             git rebase -q "origin/$BASE" \
               || { git rebase --abort; echo "HALT: the rebase onto origin/$BASE conflicts — the owner resolves it; nothing ticked"; exit 1; }
             # Pushed now, before the tick, so origin and local agree and a resume probes `none` again.
             # A crash between the rebase and this push leaves local diverged from origin: probe still
             # answers `none`, and the divergence check above HALTs and names the owner's push (CR-501).
             [ "$(bash "$REFS/push-policy.sh" --site tick-in-pr)" = defer ] \
               || git push -q --force-with-lease="$BRANCH:$LEASE" origin "HEAD:$BRANCH" \
               || { echo "HALT: the rebased branch could not be pushed. If origin/$BRANCH still holds $LEASE (a network or auth failure), the owner runs git push --force-with-lease=$BRANCH:$LEASE origin HEAD:$BRANCH and re-runs; if that is refused too, someone pushed, and their commits need review first"; exit 1; } ;;
           *) echo "HALT: tick-in-pr.js needs-rebase could not read origin/$BASE — nothing ticked"; exit 1 ;;
         esac
         if [ "$SOURCE" = roadmap ]; then
           command node "$REFS/roadmap-tick.js" --file "$FILE" --item "$ITEM" --pr "$PR" --pr-url "$PR_URL" \
             --detail "$DETAIL" --note-file .claude/state/tick-note.md \
             --change-file .claude/state/tick-change.md --author Claude --wording accepted \
             "${CL_ARGS[@]}" --json; RC=$?
           rm -f .claude/state/tick-note.md .claude/state/tick-change.md
           [ "$RC" -eq 0 ] || { echo "HALT: roadmap-tick.js refused (exit $RC) — nothing committed. On partial-write, the log file is written and uncommitted: discard it (git checkout -- the roadmapChangeLog file), then resume. Never tick by hand"; exit 1; }
           git add "${ADD[@]}" && git commit -q -m "docs(roadmap): tick $ITEM [x] — accepted in PR #$PR" \
             || { echo "HALT: the tick commit failed"; exit 1; }
         else
           ANN=$(command node "$REFS/registry-tick.js" --annotate --stage --wording accepted \
             --file "$DOC" --pr "$PR" --json); echo "$ANN"
           if [ "$(printf '%s' "$ANN" | jq -r '.reason')" != annotated ]; then
             echo "in-PR tick: registry-tick.js answered $(printf '%s' "$ANN" | jq -r '.reason') — no tick commit; Step 4's registry arm records it after the merge"
             exit 0
           fi
           git commit -q -m "docs(registry): record $ITEM — PR #$PR accepted" \
             || { echo "HALT: the tick commit failed"; exit 1; }
         fi
         SHA=$(git rev-parse HEAD) ;;
       on-branch|on-branch-unpushed)
         SHA=$(printf '%s' "$PROBE" | jq -r '.sha')
         # `on-branch` allows a local branch that lags origin's tick: a refusal block that crashed after a
         # successful `drop`, or HALTed at its fetch or an aborted rebase, leaves one (a refused `drop`
         # resets nothing). A HALT after a successful rebase does not:
         # local then has commits origin lacks, which probe answers `unknown`. So this only fast-forwards.
         [ "$(git rev-parse HEAD)" = "$SHA" ] || git merge -q --ff-only "$SHA" \
           || { echo "HALT: local $BRANCH could not fast-forward to the tick $SHA"; exit 1; } ;;
       *) echo "HALT: unexpected probe answer"; exit 1 ;;
     esac
     [ "$(bash "$REFS/push-policy.sh" --site tick-in-pr)" = defer ] || git push -q origin "HEAD:$BRANCH" \
       || { echo "HALT: the tick commit could not be pushed to $BRANCH — tickCommit not recorded"; exit 1; }
     jq --arg s "$SHA" '.tickCommit = $s' "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
       || { rm -f "$STATE_FILE.tmp"; echo "HALT: tickCommit could not be recorded"; exit 1; }
     echo "in-PR tick: $SHA on $BRANCH"
     ```
     Then continue with the head-SHA check: the PR's head is now the tick commit, so CI and the quality
     gate below run on it. On merge, the tick reaches the base with the item.
   - **Head-SHA check** — the PR's source commit must equal `git rev-parse HEAD` on the local PR branch. Mismatch means the branch moved since it was tested → **HALT** (never gate one commit and merge another).

     ```bash
     if [ "$VCS" = "bitbucket" ]; then
       PR_HEAD=$(curl -sf "${BB_CURL_AUTH[@]}" \
         "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests/${PR_ID}" \
         | jq -r '.source.commit.hash')
       PR_STATE=$(curl -sf "${BB_CURL_AUTH[@]}" \
         "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests/${PR_ID}" \
         | jq -r '.state')
     else
       PR_HEAD=$(gh pr view "$PR_ID" --json headRefOid --jq '.headRefOid')
       PR_STATE=$(gh pr view "$PR_ID" --json state --jq '.state')
     fi
     # Bitbucket returns the full 40-char hash; compare on the common prefix.
     [ "${PR_HEAD:0:12}" = "$(git rev-parse HEAD | cut -c1-12)" ] || HALT
     ```

   - **CI checks** — if the PR has them, all must be green.
     - **GitHub:** `gh pr checks <PR#>` — but see **How to wait for CI** below before treating a pending result as a wait.
     - **Bitbucket:** `GET ${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/commit/${PR_HEAD}/statuses` — every `values[].state` must be `SUCCESSFUL`. An **empty** `values[]` means no CI reported (Pipelines disabled, or the run has not posted yet) → treat as _no checks_, not as failure.
     - **Best-effort on Bitbucket:** this call needs the app password's `read:pipeline` scope. A `403 "Your credentials lack one or more required privilege scopes"` is **not** a merge blocker — log a warning and continue to the quality gate. Bitbucket app passwords are commonly scoped to PR + repository access only, and failing the merge on a _missing read permission_ would block every merge on an otherwise-green PR.

     **How to wait for CI — `gh pr checks` does not block.** It returns immediately and uses a
     dedicated **exit code 8** to mean "checks are still pending". Read the rollup one-shot
     instead, discriminating on `.status == "COMPLETED"` before reading `.conclusion` — a running
     CheckRun returns `conclusion: ""` (an empty string, not null), so `.conclusion // .state`
     reports a running job as green. This is the form `/finalise` already uses; take it from there
     rather than re-deriving it:

     ```bash
     CI_ROLLUP=$(gh pr view "$PR_ID" --json statusCheckRollup \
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
     # INPUTS, re-bound in THIS block (a fresh shell has none): the rollup read above, the PR head and the
     # PR id. Unbound, the rule would be skipped silently, or `--head ""` would judge another commit.
     : "${CI_ROLLUP:?bind CI_ROLLUP from the rollup read above}" "${PR_HEAD:?bind PR_HEAD}" "${PR_ID:?bind PR_ID}"
     CI_TREE_EQ=""
     case "$CI_ROLLUP" in
       PENDING|NONE)
         mkdir -p .claude/state
         if TE=$(command node .agents/skills/develop-next/references/ci-tree-equivalence.js \
                   --head-rollup "$CI_ROLLUP" --head "$PR_HEAD" --pr "$PR_ID" --json \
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
     and read its last line on the notification; the check's own output is in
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

     If a genuine wait is needed, **background it** — a poll loop written to a file, checked on a
     later turn. Never a foreground call that can outlive the tool timeout.

     > **`gh pr checks --watch` is forbidden in the foreground.** It blocks until CI finishes.
     > On a 23-minute serial CI lane it simply exceeds the 10-minute tool timeout, and an agent
     > that reaches for it burns one full timeout per attempt learning nothing — observed three
     > times on one PR. The flag appears nowhere in this repo for that reason.

   - **Always**, on both platforms and regardless of CI: run `<qualityGateCommand>` on the PR branch. This is the real gate — not every project runs CI on PRs, and on Bitbucket the CI read may be unavailable per the note above.

     > **This gate must be the project's full CI-equivalent, and the default now is.** It defaulted
     > to `npm test` until 2026-09-01, which ran one of the three commands the CI job runs — so a
     > branch could pass every local gate the pipeline has and still go red. It did, on task 67:
     > `prettier --check` flagged two new files after `/finalise` had already accepted the task, and
     > `eval:all` had never run locally at any step of any pipeline. The default is now `npm run ci`,
     > the composite CI itself calls. An explicit `qualityGateCommand` in `skills-config.yaml` still
     > wins — a consumer who wants the cheaper, weaker gate states it.
     >
     > This is the **slow** tier and belongs here, at the last point before merge, not in the
     > develop loop. The fast tier is `develop.fastGateCommand` (suggested value `npm run ci:fast`,
     > which the develop loop verifies resolves before its first iteration), run per iteration, per
     > qa-fix cycle and per `develop-bug` verify cycle; paying the eval tier on every iteration is
     > what would make the correct fix feel expensive enough to be reverted.
     >
     > **Where the gate runs (task.279, obs #138).** Run it on the PR branch in the checkout. When a
     > scratch worktree is needed (another session holds the tree), put it **beside** the checkout,
     > never under `/tmp`, `/var/tmp` or `.claude/worktrees/`: `from-observation.test.js` and
     > `test-clean-checkout.test.js` refuse an ephemeral checkout, and the gate then exits 1 for a reason
     > that says nothing about the code. Create, link and remove it as one unit:
     >
     > ```bash
     > QG=../.qg-<id>                      # <id>: the item id; a sibling of the checkout
     > git worktree add --detach "$QG" <pr-head> && ln -s "$PWD/node_modules" "$QG/node_modules"
     > # …run <qualityGateCommand> inside "$QG", note its exit status, then:
     > git worktree remove --force "$QG"  # removes the symlink, not the node_modules it points at
     > ```
     >
     > A red whose failing tests are exactly those two, from a gate run in an ephemeral worktree, is an
     > **environment failure, not a code verdict**: re-run beside the checkout before reading it.
   - Any failure other than the tolerated 403 → **HALT**: report the failing command's output, do not merge, do not tick.

2. **Merge** with the configured strategy.

   `mergeStrategy` is expressed in `gh` vocabulary (`merge` / `squash` / `rebase`) and **must be translated** for Bitbucket, whose API accepts a different, non-overlapping set. Passing `merge` straight through is rejected:

   | `developNext.mergeStrategy` | GitHub (`gh pr merge`) | Bitbucket (`merge_strategy`) |
   | --------------------------- | ---------------------- | ---------------------------- |
   | `merge` (default)           | `--merge`              | `merge_commit`               |
   | `squash`                    | `--squash`             | `squash`                     |
   | `rebase`                    | `--rebase`             | `fast_forward`               |

   ```bash
   if [ "$VCS" = "bitbucket" ]; then
     case "$mergeStrategy" in
       merge)  BB_STRATEGY=merge_commit ;;
       squash) BB_STRATEGY=squash ;;
       rebase) BB_STRATEGY=fast_forward ;;
       *)      echo "unknown mergeStrategy: $mergeStrategy" && HALT ;;
     esac
     # close_source_branch is Bitbucket's equivalent of gh's --delete-branch.
     jq -n --arg m "Merge PR #${PR_ID}: ${PR_TITLE}" --arg s "$BB_STRATEGY" \
       '{type:"pullrequest",message:$m,merge_strategy:$s,close_source_branch:true}' \
       > /tmp/dn-merge.json
     MERGE_RESULT=$(curl -s -X POST \
       -H "Content-Type: application/json" \
       "${BB_CURL_AUTH[@]}" \
       --data-binary @/tmp/dn-merge.json \
       "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests/${PR_ID}/merge")
     rm -f /tmp/dn-merge.json
     # MERGED is the only success state; anything else (conflict, protection,
     # scope error) carries an `error.message` — surface it verbatim.
     [ "$(printf '%s' "$MERGE_RESULT" | jq -r '.state')" = "MERGED" ] || HALT
   else
     # Bind the head branch BEFORE the merge, and refuse an empty one: `git push origin --delete ""`
     # is not a thing to run by accident (obs #133: a block that reads a name must bind it).
     # These two exits are REAL shell exits, not the prose HALT used elsewhere in this file: a
     # bare `|| HALT` runs as "command not found" and falls through to the remote delete, which
     # then deletes the head branch of a PR that did not merge (task.147 QA-1, CR-1).
     HEAD_BRANCH=$(gh pr view "$PR_ID" --json headRefName -q .headRefName)
     [ -n "$HEAD_BRANCH" ] || { echo "HALT: cannot bind the head branch of PR #$PR_ID"; exit 1; }
     DIRTY=$(git status --porcelain)
     if [ -z "$DIRTY" ]; then
       gh pr merge "$PR_ID" --"$mergeStrategy" --delete-branch
       MERGE_EXIT=$?
     else
       # Dirty tree (another session's edits): --delete-branch switches the local branch, the
       # switch aborts, and the remote delete is skipped with it (obs #142). Merge without it and
       # delete the remote branch directly — no local checkout is touched.
       gh pr merge "$PR_ID" --"$mergeStrategy"
       MERGE_EXIT=$?
     fi
     # The verdict is the PR's state, not the exit code: `gh pr merge` also runs local follow-ups
     # (branch switch, fast-forward, branch delete), and one failing after the server merged exits
     # non-zero on a merge that landed (obs #197). A command that exits 0 on a PR that did not merge
     # is a HALT too.
     PR_STATE=$(gh pr view "$PR_ID" --json state -q .state)
     [ "$PR_STATE" = "MERGED" ] \
       || { echo "HALT: PR #$PR_ID is '${PR_STATE}' after gh pr merge (exit $MERGE_EXIT)"; exit 1; }
     [ "$MERGE_EXIT" -eq 0 ] \
       || echo "⚠️  PR #$PR_ID merged, but gh pr merge exited $MERGE_EXIT — a local follow-up failed; Step 4 re-syncs"
     if [ -n "$DIRTY" ] || [ "$MERGE_EXIT" -ne 0 ]; then
       # The merge has happened. A delete that fails here (GitHub's "automatically delete head
       # branches" already removed it) is a warning, never the block's status: a non-zero exit would
       # read as "not merged" (task.147 QA-1, CR-5).
       git push origin --delete "$HEAD_BRANCH" \
         || echo "⚠️  merged, but the remote branch $HEAD_BRANCH was not deleted (already gone?)"
     fi
   fi
   ```

   On merge failure (conflict, protection): **HALT** with the platform's output verbatim. Mark `merged: true` in the run state only on success.
   Under `tickVia: in-task-pr` write `merged: true` **alone** here too, even when the tick rode the
   merge. `ticked: true` is written after the merge, never here: by Step 4's in-task-pr block, which
   reads the row for this PR on the base, or on a resume by Step 0.1's reconciliation, which matches
   the row by id only. A `ticked: true` written here would also cover the routes that committed no tick: the `pr`
   route, a `bug-registry` item, and a registry note that did not annotate. A crash before Step 4
   would then resume into Step 5, and the `pr`-route tick would never be written (task.335 QA
   cycle 1, CR-1).

   **Under `tickVia: in-task-pr`, with `tickCommit` set, a merge refusal is first asked about** before it
   HALTs (task.335): another item's tick may have reached the base after this one was written, and
   only the tick file conflicts. Run this block instead of halting; it answers what to do.
   ```bash
   # Step 3, in-PR merge refusal. INPUTS, substituted into THIS block: every {…}.
   PR="{pr}"; BASE="{baseBranch}"; FILE="{tickFile}"; BRANCH="{prBranch}"
   SOURCE="{source}"; CL="{roadmapChangeLog}"   # CL: developNext.roadmapChangeLog (task.341)
   case "$PR$BASE$FILE$BRANCH$SOURCE$CL" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
   LF_ARGS=()   # an array, never ${X:+…} (zsh, obs #202); only a roadmap tick with a log path has one
   if [ "$SOURCE" = roadmap ]; then case "$CL" in ""|none) ;; *) LF_ARGS=(--log-file "$CL") ;; esac; fi
   REFS=.agents/skills/develop-next/references
   STATE_FILE=.claude/state/develop-next.state.json
   source "$REFS/resolve-platform.sh" || exit 1
   SHA=$(jq -r '.tickCommit // empty' "$STATE_FILE")
   [ -n "$SHA" ] || { echo "HALT: the merge was refused and no tick commit is recorded"; exit 1; }
   ANSWER=$(command node "$REFS/tick-in-pr.js" refusal --pr "$PR" --base "$BASE" --file "$FILE" \
     "${LF_ARGS[@]}" --vcs "$VCS" --json); echo "$ANSWER"
   case "$(printf '%s' "$ANSWER" | jq -r '.reason // empty')" in
     wait) echo "WAIT: required checks are pending — return to the CI wait, then merge again; the retry is not spent"; exit 0 ;;
     retick) ;;
     *) echo "HALT: the merge refusal is not one a re-tick cures — the run state keeps tickCommit and merged: false"; exit 1 ;;
   esac
   # tickRetried is spent the moment a retry starts, finished or not. A retry that HALTed part-way
   # (a failed fetch, an aborted rebase) resumes onto the old tick, so this refusal recurs and lands here.
   [ "$(jq -r '.tickRetried // false' "$STATE_FILE")" != true ] \
     || { echo "HALT: refused again, and the one automatic re-tick is already spent (tickRetried: true) — the run state keeps tickCommit and merged: false; the owner resolves the branch"; exit 1; }
   # Spend the retry BEFORE acting on it, so a crash cannot spend it twice.
   jq '.tickRetried = true' "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
     || { rm -f "$STATE_FILE.tmp"; echo "HALT: tickRetried could not be recorded"; exit 1; }
   command node "$REFS/tick-in-pr.js" drop --commit "$SHA" --file "$FILE" "${LF_ARGS[@]}" --json \
     || { echo "HALT: tick-in-pr.js drop refused — nothing was reset"; exit 1; }
   git fetch -q origin "$BASE" || { echo "HALT: could not fetch origin/$BASE"; exit 1; }
   git rebase -q "origin/$BASE" \
     || { git rebase --abort; echo "HALT: the rebase onto origin/$BASE conflicts outside the tick — the owner resolves it"; exit 1; }
   # The old tick is still on origin until this push. A crash after a successful `drop`, a HALT at the
   # fetch or an aborted rebase leaves local behind origin's tick (a refused `drop` resets nothing):
   # probe then answers `on-branch` and the tick block fast-forwards.
   # A HALT or crash AFTER a successful rebase leaves local on rebased commits origin lacks: probe
   # answers `unknown` and the tick block HALTs. That one is the owner's: push the rebased branch.
   # The lease is pinned to the refused tick commit, the head origin is expected to hold (task.350).
   [ "$(bash "$REFS/push-policy.sh" --site tick-in-pr)" = defer ] || git push -q --force-with-lease="$BRANCH:$SHA" origin "HEAD:$BRANCH" \
     || { echo "HALT: the rebased branch could not be pushed. If origin/$BRANCH still holds $SHA (a network or auth failure), the owner runs git push --force-with-lease=$BRANCH:$SHA origin HEAD:$BRANCH and re-runs, and the tick block then re-ticks; if that is refused too, someone pushed, and their commits need review first"; exit 1; }
   jq '.tickCommit = null' "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
     || { rm -f "$STATE_FILE.tmp"; echo "HALT: tickCommit could not be cleared"; exit 1; }
   echo "RETICK: rebased onto origin/$BASE without the tick"
   ```
   On GitHub, `refusal` answers `retick` for `DIRTY` or `BEHIND` only when `needs-rebase` answers
   `stale`. When the base moved only outside the tick file it answers `halt` (`not-the-tick`), before
   anything is dropped or the retry is spent: the owner updates the branch.
   `WAIT` → back to the CI wait (its own bound applies), then merge again. `RETICK` → run the in-PR tick
   block again (its `probe` now answers `none` and its `needs-rebase` `fresh`, so it does not rebase
   again), then go back to the **head-SHA check**: CI and the quality
   gate run again on the new head before the merge, never straight to the merge. A second refusal HALTs.

   > **The GitHub arm judges the merge by the PR's state, never by `gh pr merge`'s exit status: a
   > command can fail after the server merged, and claim success on a PR that did not.** It reads
   > `gh pr view --json state` after the merge. The Bitbucket arm judges the merge response's
   > `.state`, which can fail to parse on a merge that landed — so on Bitbucket the parsing note below
   > is the rule: re-query `.state` before any retry. The resume reconciliation in Step 0.1 reads the
   > PR's state on both platforms. `develop-batch` Step 3 (GitHub only) cites this rule.
   >
   > **Parsing note (Bitbucket):** the merge response embeds rendered HTML that can contain raw control characters, which makes some `jq` invocations fail on the _response_ even though the merge itself succeeded. **Never retry a merge on a parse error** — re-query `GET …/pullrequests/${PR_ID}` and check `.state` first, or you risk a duplicate merge attempt against an already-merged PR.

3. **Signal the `pr-merged` stage** (only after the merge actually succeeded, and before the Step 4 tick). Skip silently when the item has no linked tracker issue. Read `TRACKER` and the item's issue key from the merged document's frontmatter (`github_issue:` / `jira_key:`):

   ```bash
   # TRACKER=jira
   node .agents/skills/develop-next/references/jira-stage.js \
     --issue "$TRACKER_ISSUE" --stage pr-merged --json

   # TRACKER=github
   node .agents/skills/develop-next/references/gh-stage.js \
     --issue "$TRACKER_ISSUE" --stage pr-merged --json
   ```

   **This moment exists because it is the only one that can fire here.** The develop pipelines finish while the PR is still open — Step 7 (`/finalise`) moves the card to `done` with nothing merged yet. `pr-merged` is the first and only signal that the code is actually on `<baseBranch>`.

   > **Ordering, which is genuinely confusing:** a board that wants a card to sit in a merge or showcase queue until the PR really lands should **omit `done:` from `pipeline:` entirely** and let `pr-merged` be the last automated move. Leaving both on means the card reaches `done` at Step 7 and then moves again after the merge — which is coherent only if the post-merge column sits *after* Done on that board's ladder.

   `pr-merged` is **off by default** — absent from the built-in `pipeline:` map, so it fires nowhere until a consumer names a status for it. Non-blocking: the CLI exits 0 for `stage-disabled`, `no-option`, `no-transition` and `not-on-board` alike. **Never let it block the roadmap tick** — the merge has already happened and is not undone by a board that would not move.

   Log in the run report: "pr-merged: {landed status / disabled / skip reason}."

   Story PRs normally target `<baseBranch>` (default `develop`) directly, and nothing special happens when an epic's last story merges.

   > **Epics using an integration branch are only partly automated.** If a story's epic declares
   > `branch_model: epic-integration`, `/develop-story` bases that story on the epic's integration branch
   > and its PR targets that branch. The merge here is correct without changes — the platform merges each
   > PR into the base the PR itself declares, not into `<baseBranch>`.
   >
   > **But nothing promotes the integration branch to `<baseBranch>`.** There is no epic-completion check
   > and no epic→base promotion step (both were removed in v0.24.0 along with the mandatory epic-branch
   > model, and reinstating them is not part of the opt-in feature). So for such an epic:
   >
   > - Step 4 still ticks the roadmap on `<baseBranch>` as each story merges — correct, the roadmap tracks
   >   stories, not branches.
   > - The epic's work accumulates on the integration branch and **stays there**. Raise and merge the final
   >   `epic/{P}.{E}.{name}` → `<baseBranch>` PR **by hand** once every story is in.
   > - Do not read "all this epic's rows are ticked" as "the epic has landed on `<baseBranch>`". It has not.

## Step 4 — Record the acceptance

**First, re-sync — as a step of its own.** Step 3 merged on the platform; the local base is now
behind it:

```bash
git checkout <baseBranch> && git pull --ff-only origin <baseBranch> \
  || { echo "HALT: re-sync to <baseBranch> failed — the tick must not run off <baseBranch>"; exit 1; }
```

Run this **alone**, never chained with `&&` to the merge or to the tick's `git commit`. A merge
with `--delete-branch` rewrites the checkout as it switches branches, and a commit chained to it
raced the index lock three times on 2026-09-21, losing two acceptance commits (obs #142). **Any
non-zero exit from this block is a HALT**, whether the `checkout` failed (a dirty tree whose edits
conflict with the switch) or the pull was non-ff. Otherwise the run would stay on the feature
branch, whose remote Step 3 just deleted, and the tick commit would land there (task.147 QA-2, CR-6).

Then, on `<baseBranch>`: **Branch on `item.source`** — the `source`
field of the run-state file, written at Step 1 so a resume into this step (`merged: true, ticked:
false`) has it without re-deriving anything — the roadmap and the registries are different documents
with different owners, and the step used to know only the first. Five registry-sourced runs each improvised the second (#30, #31,
#34, #35) before this branch existed.

**Under `tickVia: in-task-pr`**, the tick normally arrived with the merge. Confirm it on the base rather
than trust a flag: Step 3 wrote `merged: true` alone, and on a fresh run this block is what writes
`ticked: true` under `in-task-pr`. For a `roadmap` item, run it after the re-sync, on `<baseBranch>`. It asks
`roadmap-tick.js --check`, which reads both wordings and writes nothing:
```bash
# Step 4, in-task-pr: did the tick arrive with the merge? INPUTS, substituted into THIS block: every {…}.
FILE="{tickFile}"; ITEM="{id}"; PR="{pr}"; PR_URL="{prUrl}"
CL="{roadmapChangeLog}"   # developNext.roadmapChangeLog: empty, none, or a path (task.341)
CLT="{roadmapChangeLogTable}"   # developNext.roadmapChangeLogTable: empty, or a table's 1-based number (task.348)
case "$FILE$ITEM$PR$PR_URL$CL$CLT" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
CL_ARGS=(); [ -z "$CL" ] || CL_ARGS=(--change-log "$CL")   # an array, never ${X:+…} (zsh, obs #202)
case "$CL" in ""|none) ;; *) [ -z "$CLT" ] || CL_ARGS+=(--change-log-table "$CLT") ;; esac
REFS=.agents/skills/develop-next/references
STATE_FILE=.claude/state/develop-next.state.json
OUT=$(command node "$REFS/roadmap-tick.js" --file "$FILE" --item "$ITEM" --pr "$PR" --pr-url "$PR_URL" \
  "${CL_ARGS[@]}" --check --json); RC=$?
echo "$OUT"
REASON=$(printf '%s' "$OUT" | jq -r '.reason // empty' 2>/dev/null)
case "$RC:$REASON" in
  0:already)
    jq '.ticked = true' "$STATE_FILE" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE" \
      || { rm -f "$STATE_FILE.tmp"; echo "HALT: ticked could not be recorded"; exit 1; }
    echo "TICKED: the in-PR tick for $ITEM arrived with the merge — no second tick" ;;
  0:would-tick|0:would-complete|0:would-tick-no-log)
    if [ -n "$(jq -r '.tickCommit // empty' "$STATE_FILE")" ]; then
      WHY="the tick commit did not reach the base (merged by hand, or before the tick commit landed)"
    else
      WHY="no in-PR tick was committed (the route answered pr, e.g. an epic-integration PR)"
    fi
    echo "ROUTE pr: $WHY — tick $ITEM through the pr route below, in the merged wording" ;;
  *) echo "HALT: roadmap-tick.js --check answered ${REASON:-nothing} (exit $RC) — the run state keeps merged: true, ticked: false"; exit 1 ;;
esac
```
`TICKED` → go to Step 5. `ROUTE pr` → take the **`pr` route** below, written as the arm says, in the
default `merged` wording, and copy the `ROUTE pr:` line into the run report: it names why the tick did
not arrive. For a `task-registry` item, run the registry arm as written: its `already` reads the
`PR #<n> accepted` note as done. A note that did not arrive is annotated by the arm with the
**`tickVia: pr`** changes in "How the tick is pushed" below: the tick branch, `start`, `open` and `merge`.
It is never pushed straight to `<baseBranch>`: `in-task-pr`'s fallback is the `pr` route, for the
registry arm exactly as for the roadmap arm's `ROUTE pr`.

### How the tick is pushed: `developNext.tickVia`

The arms below are written for **`push`** (the default): the tick commit goes on `<baseBranch>`, and
every push of it asks `references/push-policy.sh` (site `tick`) first. Under **`pr`**, for a base branch
that refuses direct pushes, the edits and commits are the same and three things change. The tick
branch is `docs/<roadmap>-tick-<id>`, where `<roadmap>` is the basename of the document being edited
without its extension (`docs/task-registry-tick-<id>` for the registry arm):

1. **Before the edit**, move to the tick branch. `new` → edit and commit as the arm says. `resume` → an
   earlier run committed the tick: skip to 2. `landed` → an earlier run's tick is already on the base:
   mark `ticked: true` and go to Step 5. One landed tick still reads `resume`: its conflict was resolved
   on the forge, then it was squashed and its branch deleted there; the PR that 2 opens conflicts, and 3
   HALTs. So does a tick that never landed. The run deletes nothing: the owner tells the two apart, as
   `developNext.tickVia` in the configuration reference says.
   ```bash
   # INPUTS, substituted into THIS block: every {…}.
   BASE="{baseBranch}"; TICK_BRANCH="docs/{roadmap}-tick-{id}"
   case "$BASE$TICK_BRANCH" in *'{'*) echo "HALT: BASE and TICK_BRANCH must be substituted into this block"; exit 1 ;; esac
   bash .agents/skills/develop-next/references/tick-pr.sh start --base "$BASE" --branch "$TICK_BRANCH" \
     || { echo "HALT: the tick branch could not be prepared"; exit 1; }
   ```
   **`new` with nothing to commit.** A resume after the tick's merge commit landed finds the row already
   as the arm would write it (the roadmap row `[x]` with this PR; the registry arm's `already`, or any of
   its no-commit reasons). Make no commit and do not run 2 or 3. Return to the base with the same block,
   `start` replaced by `finish`; it prints `already-recorded`, or refuses when there is a commit or an
   uncommitted edit after all. Then mark `ticked: true`.
2. **In place of the arm's push**, open the PR. The line it prints is the PR number 3 takes:
   ```bash
   # INPUTS, substituted into THIS block: every {…}.
   BASE="{baseBranch}"; TICK_BRANCH="docs/{roadmap}-tick-{id}"; TITLE="docs(roadmap): tick {id}"
   case "$BASE$TICK_BRANCH$TITLE" in *'{'*) echo "HALT: BASE, TICK_BRANCH and TITLE must be substituted into this block"; exit 1 ;; esac
   bash .agents/skills/develop-next/references/tick-pr.sh open --base "$BASE" --branch "$TICK_BRANCH" --title "$TITLE" \
     || { echo "HALT: the tick PR could not be opened"; exit 1; }
   ```
3. **Merge it through Step 3's merge gate**, which the script applies and refuses on: the quality gate,
   which it runs itself on the tick branch; the pinned head; green CI on that head; and the PR's state
   after the merge. **First write the resolved `<qualityGateCommand>`, and nothing else, to
   `.claude/state/tick-gate.txt` with the Write tool, in a call of its own.** It is read from a file and
   never typed into the block: between double quotes the block's own shell expands a `$?`, a `$( )` or a
   backtick in it before the gate runs, and a red gate reads green. Read the block's exit status on the
   completion notification (the pipeline lock is gone by Step 4, so no wait is marked):
   ```bash
   # RUN BACKGROUNDED (run_in_background): it runs the quality gate and waits for CI.
   # INPUTS, substituted into THIS block: every {…}; TICK_PR is the number 2 printed.
   BASE="{baseBranch}"; TICK_BRANCH="docs/{roadmap}-tick-{id}"; TICK_PR="{tick-pr}"; STRATEGY="{mergeStrategy}"
   case "$BASE$TICK_BRANCH$TICK_PR$STRATEGY" in *'{'*) echo "HALT: the inputs must be substituted into this block"; exit 1 ;; esac
   GATE=$(cat .claude/state/tick-gate.txt) && [ -n "$GATE" ] \
     || { echo "HALT: write the quality gate command to .claude/state/tick-gate.txt first"; exit 1; }
   rm -f .claude/state/tick-gate.txt   # used once: a later tick writes its own
   bash .agents/skills/develop-next/references/tick-pr.sh merge --base "$BASE" --branch "$TICK_BRANCH" \
     --pr "$TICK_PR" --quality-gate "$GATE" --strategy "$STRATEGY"
   ```
   `merged` → mark `ticked: true`, whatever warnings came with it: the tick is on the base branch. Any
   other outcome is a **HALT** with its `HALT:` line; the run state keeps `merged: true, ticked: false`,
   and the next run's `start` answers `resume`, or `landed` when the merge went through after all.

The non-ff retry in the arms is for `push` only, and so are the arms' unconditional pushes (the registry
arm's `already`).

### `item.source` = `roadmap`

1. **Tick the row and append its Change Log row with `roadmap-tick.js`** — one engine call, never a
   hand edit (task.337). First write two files with the Write tool, each in a call of its own:
   `.claude/state/tick-change.md`, the Change Log description of what landed (one or two sentences;
   the engine prefixes it with `**<id> accepted + merged — PR #<n>**`), and
   `.claude/state/tick-note.md`, any prose to follow the row's marker (write it empty when there is
   none). Then run this block. `{detail}` is the text after the PR link inside the marker's
   parentheses: at least `QA PASS {score}/100`, optionally preceded by the merge SHA in backticks and
   followed by the CI figures, as earlier ticked rows carry. It goes between **single** quotes, so a
   backticked SHA stays text (between double quotes the shell would run it); it must not itself hold a
   single quote.
   ```bash
   # INPUTS, substituted into THIS block: every {…}. DETAIL is single-quoted on purpose.
   ROADMAP="{roadmapPath}"; ITEM="{id}"; PR="{pr}"; PR_URL="{prUrl}"; DETAIL='{detail}'
   CL="{roadmapChangeLog}"   # developNext.roadmapChangeLog: empty, none, or a path (task.341)
   CLT="{roadmapChangeLogTable}"   # developNext.roadmapChangeLogTable: empty, or a table's 1-based number (task.348)
   case "$ROADMAP$ITEM$PR$PR_URL$DETAIL$CL$CLT" in *'{'*) echo "HALT: substitute every input into this block"; exit 1 ;; esac
   CL_ARGS=(); [ -z "$CL" ] || CL_ARGS=(--change-log "$CL")   # an array, never ${X:+…} (zsh, obs #202)
   case "$CL" in ""|none) ;; *) [ -z "$CLT" ] || CL_ARGS+=(--change-log-table "$CLT") ;; esac
   command node .agents/skills/develop-next/references/roadmap-tick.js --file "$ROADMAP" --item "$ITEM" \
     --pr "$PR" --pr-url "$PR_URL" --detail "$DETAIL" "${CL_ARGS[@]}" \
     --note-file .claude/state/tick-note.md --change-file .claude/state/tick-change.md --author Claude --json
   RC=$?
   rm -f .claude/state/tick-note.md .claude/state/tick-change.md   # used once: a later tick writes its own
   [ "$RC" -eq 0 ] || { echo "HALT: roadmap-tick.js refused (exit $RC) — see its reason above; the run state keeps merged: true, ticked: false"; exit 1; }
   ```
   Read `reason`. `ticked`, `ticked-no-log` (`roadmapChangeLog: none`: the row is ticked and no log row
   is kept) and `completed` (the row was already ticked with this PR and its Change Log
   row was missing: a crash between the two writes) → go on to step 2. `already` → the row and its
   Change Log row both name this PR and the engine wrote nothing. Then ask git whether that tick is
   committed: `git diff --quiet HEAD -- "<roadmapPath>"`, plus the `roadmapChangeLog` file when it is a
   path. It differs (this step is being re-run within
   one run after its write and before its commit; a resume halts at Step 0.1 b's `uncommitted` first)
   → go on to step 2 and commit as for `ticked`. It matches → make no commit, skip to the
   push in step 3 (a resume after the commit; under `tickVia: pr` it is the "`new` with nothing to
   commit" case, so run `finish`). Exit 1
   (`ticked-other`, `no-row`, `duplicate-row`, `no-change-log`, `ambiguous-change-log`,
   `version-unparseable`, `unreadable`, `self-check-failed`) → **HALT** with the engine's `message`: it
   wrote nothing, and the operator ticks by hand. `partial-write` (path mode only) is the one exit 1
   that wrote something: the log row landed and the roadmap write failed. **HALT** with its `message`,
   and do **not** tick by hand — a hand tick adds a second Change Log row. The recovery is to
   discard the log file's edit (`git checkout -- <roadmapChangeLog>`), make the roadmap writable, and
   resume. A resume with the edit still there halts at Step 0.1 b's `uncommitted` check before it
   reaches this step; once the edit is discarded, this step runs again from a clean tree and writes
   the log row once. `no-change-log` on a roadmap that keeps no Change Log
   is cured by setting `developNext.roadmapChangeLog` (`none`, or the history file's path), not by hand. Column layout, version numbering and the row marker are the engine's, not the agent's:
   the table is appended in the layout it already has and is never reshaped.
2. If an epic completed: update the roadmap's status-snapshot table and the epic's section header the same way previously completed epics are recorded.
3. Commit and push (on an `already` whose roadmap matches `HEAD`, the push only):
   ```bash
   # The roadmap, plus the developNext.roadmapChangeLog file when that key is a path (task.341);
   # <roadmapChangeLog> is empty when the key is unset. An array, never ${X:+…} (zsh, obs #202).
   ADD=("<roadmapPath>"); case "<roadmapChangeLog>" in ""|none) ;; *) ADD+=("<roadmapChangeLog>") ;; esac
   git add "${ADD[@]}"
   git commit -m "docs(roadmap): tick <id> [x] — <short summary>"
   [ "$(bash .agents/skills/develop-next/references/push-policy.sh --site tick)" = defer ] || git push origin <baseBranch>
   ```
   If the push is rejected (non-ff): `git pull --rebase origin <baseBranch>` once and retry; if it is still rejected (e.g. branch protection): **HALT** with the git output — the run state preserves `merged: true, ticked: false` for manual recovery.
4. Mark `ticked: true` in the run state.

### `item.source` = `task-registry`

A registry item has **no roadmap row and gets none** — and no roadmap Change Log row either; both
are for phase-row items only (roadmap Housekeeping, 2026-09-12). Its Status cell is **already
`accepted`**: `/finalise` wrote it at pipeline Step 7 through `registry-tick.js`, in the same moment
it wrote the document's `status: accepted`. This step must therefore be **additive** — the notes cell
and, when the run created a tracker issue, the `Issue` cell — and never a second Status writer (#46).

1. Record the merge with the engine — one call, never a hand-rolled sed:
   ```bash
   ISSUE_REF=""   # `[#N](url)` when the document now carries github_issue:/jira_key:, else leave empty
   # An ARRAY, not a `:+` parameter expansion: zsh does not word-split an
   # expansion, so that form hands the engine `--issue [#N](url)` as ONE
   # argument and it exits 2 — on exactly the case the Issue cell exists for.
   ISSUE_ARGS=()
   [ -n "$ISSUE_REF" ] && ISSUE_ARGS=(--issue "$ISSUE_REF")
   node .agents/skills/develop-next/references/registry-tick.js --annotate --stage \
     --file <item.commandArg> --pr <PR#> "${ISSUE_ARGS[@]}" --json
   ```
   `--stage` puts **this row** in the index and leaves every other edit in the registry unstaged: a
   parallel session's uncommitted row or counter bump in the same checkout must not ride into this
   commit (obs #127, task 245). So the commits below carry **no `git add` of the registry**, and no
   pathspec either — `git commit -- <path>` would commit the working file, parallel row included.
   A `stageReason` other than `staged` / `already-staged` means the row is not in the index: log it
   verbatim and do not commit (the drift test is the backstop).
   It appends `· PR #<n> merged` to the row's last cell (the registry's notes cell — `Depends on` in
   the documented header; rows 100–106 already carry it there), fills `Issue` only when that cell
   reads as empty (`—`, `none`, `n/a`, `tbd` …), and leaves Status alone. Read `reason`:
   - `annotated` → commit below.
   - `already` → the row already names this PR. **Idempotent on the row, not on the commit**: a
     resume after a crash *between the annotate write and the `git commit`* arrives here with the
     registry edited and uncommitted — **staged or not**: `git diff` without `HEAD` compares the
     working tree to the index and reads a staged-but-uncommitted edit as clean, which is the other
     half of the same window — and the resume path skips Step 0's dirty-tree check. So before
     marking ticked, compare the **index** against `HEAD` and commit what the `--stage` re-run
     staged (the working file may differ from `HEAD` for another session's reasons, so it is not
     the comparison):
     ```bash
     git diff --cached --quiet HEAD -- docs/tasks/task-registry.md || {
       git commit -m "docs(registry): record <id> — PR #<n> merged"
     }
     ```
     A clean tree means the earlier commit exists locally — not that it was pushed (site `tick`,
     `push-policy.sh --site tick`): a crash between
     `git commit` and `git push` leaves it local-only. So push unconditionally (idempotent when
     nothing is ahead) before marking ticked:
     ```bash
     [ "$(bash .agents/skills/develop-next/references/push-policy.sh --site tick)" = defer ] || git push origin <baseBranch>
     ```
     Then log `already` and mark `ticked: true`.
   - every other exit-0 reason — `no-row`, `row-malformed`, `no-registry`, `no-cell`, `not-accepted`, `not-a-task`,
     `engine-unavailable` — log it verbatim, make no commit, mark `ticked: true`. The drift test is
     the backstop, and a missing or unannotatable index line never blocks a merge that has already
     happened. (Exit 2 is a usage error in this step's own invocation — fix the call, do not mark
     ticked.)
2. Commit and push (only on `annotated`):
   ```bash
   git commit -m "docs(registry): record <id> — PR #<n> merged"   # the row `--stage` staged; no git add
   [ "$(bash .agents/skills/develop-next/references/push-policy.sh --site tick)" = defer ] || git push origin <baseBranch>
   ```
   Same non-ff rule as the roadmap arm.
3. Mark `ticked: true` in the run state.

### `item.source` = `bug-registry`

The bug registry (`# | Title | Status | Severity | Priority | Created | Area`) has **no Issue cell and
no notes cell**, and `develop-bug` has already flipped Status to `closed`. There is nothing for this
step to write: log `registry: bug-registry has no cell to record PR #<n> — nothing to write`, make
no commit, and mark `ticked: true`. (`registry-tick.js --annotate` answers `not-a-task` for a bug
document, which is the same fact from the engine's side.)

> **Whichever arm ran, the run report names it** — "roadmap ticked", "registry annotated (line N)",
> "registry: already", or "bug-registry: nothing to write". A run that says nothing about Step 4 is
> indistinguishable from one that skipped it.

## Step 5 — Report + continue/stop

Delete the run-state file, then end every run with a report: item id + title, PR(s) merged, QA score, quality-gate result, the Decisions Log of auto-answers, and the next eligible item (re-run the selector with `--dry-run` semantics — selection only).

**Stop the loop** (and send a push notification) when any of these hold; otherwise end with `next item: <id> — loop may continue`:

| Stop condition                                          | Why                                                      |
| ------------------------------------------------------- | -------------------------------------------------------- |
| Selector returned `human-gated`                         | Requires the operator                                    |
| Selector returned `planning-gap` (`/create-*` row)      | Authoring is attended work; never run it unattended      |
| Selector returned `manual-checkpoint` (no command/path) | Item needs an operator action (e.g. a review checkpoint) |
| Selector returned `phase-blocked`                       | Phases are hard boundaries — operator decides            |
| Any pipeline HALT or merge/quality-gate failure         | Fail loudly, never merge red                             |
| Selector returned `halt` (roadmap parse/lint errors)    | Don't guess on sequencing                                |

## Continuous mode

`/loop /develop-next` (no interval — self-paced). Each iteration runs one item; when a run ends with a stop condition, end the loop (do not schedule another wakeup). One-time setup for unattended runs — permission allowlist, pipeline hooks, CI caveat — is in [`README.md`](README.md).

> **For a long or overnight queue, prefer `loop-supervisor`.** `/loop` re-invokes **this** conversation
> every iteration, so item five is worked through a context mostly consumed by items one to four — and a
> skill cannot clear its own context, so the loop has to move outside the session to fix it.
> `loop-supervisor` spawns one `claude -p` per iteration by default, with a fresh context and a pinned session id,
> classifies each outcome from filesystem post-conditions rather than from prose, and writes a
> per-iteration ledger every line of which is reopenable with `claude --resume <sessionId>`.
> (`--engine agy` runs the Antigravity CLI instead; `--model` and `--effort` pass through to either.)
>
> It is not free: every iteration re-primes `CLAUDE.md`, the skill files and the roadmap. That should be
> largely prompt-cache-served since the prefix is identical across iterations, but it is a real
> per-iteration floor. For two or three items with someone at the keyboard, `/loop /develop-next` is
> simpler and cheaper; for a twelve-item overnight queue, the re-prime is what buys an iteration-12 as
> sharp as iteration-1.
>
> See [`skills/loop-supervisor/README.md`](../loop-supervisor/README.md) and the
> [Unattended Overnight Runs runbook](../../docs/runbooks/unattended-overnight-runs.md).
