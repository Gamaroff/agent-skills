---
id: task.335
title: "develop-next ticks inside the item's own PR"
type: task
description: "Add developNext.tickVia: in-task-pr, which writes the roadmap or registry tick as the last commit on the item's own branch before Step 3's merge gate, so the tick lands atomically with the work and a protected base needs no second docs PR."
tags: [develop-next, tick, merge-gate, handoff]
category: infrastructure
status: accepted
priority: Medium
risk_level: medium
created: 2026-11-28
updated: 2026-12-01
completed_date: 2026-11-30
pr_number: 983
assignee: Claude
estimated_effort_hours: 16
github_issue: 970
---

# Technical Task: develop-next ticks inside the item's own PR

**GitHub Issue**: [#970](https://github.com/Gamaroff/agent-skills/issues/970)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.335.review.1.develop-next-ticks-inside-the-item-pr.md` implemented 2026-11-30

---

## 1. Overview

Under `developNext.tickVia: pr`, `/develop-next` ticks the roadmap after the item's PR merges. The tick goes through a second docs PR (`docs/<roadmap>-tick-<id>`), with its own quality gate and its own CI. This task adds a third mode, `tickVia: in-task-pr`. In that mode the tick is the last commit on the item's own branch. It is written before Step 3's merge gate, so it reaches the base only when the item does.

**Scope**: `/develop-next` only (config table, run state, Step 0.1 reconcile, Step 3, Step 4). It also adds one new engine, a push-policy site, the configuration reference and a fallback line in `/develop-batch`. `/develop-batch` support is task 336.

**Key deliverables:**

- `tickVia: in-task-pr`: the roadmap arm and the task-registry arm write their tick on the item branch;
- a new engine, `tick-in-pr.js`, decides the route, probes for an existing tick, and decides whether a rebase is needed;
- Step 0.1 can tell "tick committed on the item branch, merge pending" from "merged but not ticked";
- a re-tick never adds a second Change Log row, including after a rebase;
- a tick written before the merge never says "merged": `roadmap-tick.js` and `registry-tick.js --annotate` gain a wording mode. The selector, and the engines' own idempotency checks, recognise both wordings.

**Expected outcome**: under `in-task-pr`, one item costs one PR and one quality-gate run, not two of each. That saving is guaranteed. A CI saving depends on the base. When the item branch needs no rebase **and** the base requires no status check on the head, the tick commit is a docs-only commit on a green head, and `ci-tree-equivalence.js` satisfies develop-next's own gate without a wait. A base whose merge check needs a status on the head still runs CI on the tick head. `configuration.md`'s `ci.skipMarker` row already names that case: "Leave it empty when a merge check needs a status on the head".

**Source**: a consumer handoff (2026-11-28). Its base branch refused a direct push of the tick ("pre-receive hook declined"). It switched to `tickVia: pr`, which works but costs one extra PR per item. The handoff's claims were checked against the tree. Its five gaps are folded in below (§ 3, "What the handoff missed").

---

## 2. Motivation

### Current Problems

- **A protected base costs one extra PR per item.** Under `tickVia: pr`, every merged item opens, gates and merges a docs PR (`skills/develop-next/SKILL.md` § "How the tick is pushed: `developNext.tickVia`", steps 1–3). That PR has its own quality-gate run and its own CI wait.
- **The tick is a second, separate write.** It happens after the merge, so a crash between the two leaves `merged: true, ticked: false`. Step 0.1 has to reconcile that state on every resume (`SKILL.md` Step 0.1 b, the `row_state` block).
- **The acceptance record is split.** `/finalise` already commits `status: accepted`, the DoD and the registry Status cell to the item branch before the merge (`SKILL.md` Step 3 item 3: "Step 7 (`/finalise`) moves the card to `done` with nothing merged yet"). The roadmap tick is the same kind of record, yet it lands later and through a different route.

### Benefits of Solution

- **Atomic**: the tick reaches the base only through the item's merge. A refused or red merge cannot leave a false ticked row behind.
- **One PR per item** under a protected base, not two.
- **No extra CI run in the common case**: an un-rebased item plus a docs-only tick commit is tree-equivalent to its green head.
- **A smaller crash window**: once merged, the tick is already on the base, so `merged: true, ticked: false` arises only through the fallbacks.

---

## 3. Technical Background

### Current Architecture

Every name below was grepped on 2026-11-28 (`git grep -n` against `develop` at `c9faafd5c`):

- **Config key**: `developNext.tickVia`, `push` (default) or `pr`. `skills/develop-next/SKILL.md:30` *(`| developNext.tickVia | push (or pr)`)*, `docs/reference/configuration.md:171` and `:320`. **No script validates the value**: `git grep -n tickVia -- '*.js' '*.sh' '*.mjs'` hits only comments in `shared/resources/tick-pr.sh` and its test. The skill's prose reads "under `pr` …", so any other value behaves as `push` today.
- **Run state**: `.claude/state/develop-next.state.json`, with `merged` and `ticked` (`SKILL.md:38-64`, § "Run state"). A missing field reads `false` / `null`.
- **Step 0.1 b reconcile** (`SKILL.md:96-193`): the `merged` flag is read from the PR's state. The roadmap tick flag is read from `origin/<baseBranch>` and the local base through `select-next.mjs`'s `parseRoadmap`. It has five answers: `ticked`, `ticked-unpushed`, `not-ticked`, `uncommitted`, `unknown`. The last two HALT, because "Step 4's roadmap arm is not idempotent — a re-tick adds a second Change Log row" (`SKILL.md:96`).
- **Step 3 merge gate** (`SKILL.md:295-626`, re-measured 2026-11-30 at `baafc4d55` after task.337 shifted the lines), in this order: document/gate/`top_issues[]` table → pipeline completeness (`pipeline-completeness.js`) → head-SHA check (`PR_HEAD` vs `git rev-parse HEAD`) → CI rollup → the docs-only tree-equivalence rule (`ci-tree-equivalence.js`, task.172) → quality gate → merge → judge the merge by the PR's state.
- **No rebase in develop-next.** `grep -n -i rebase skills/develop-next/SKILL.md` hits only the `mergeStrategy` vocabulary and Step 4's non-ff push retry (`:751`). develop-batch does rebase, item by item (`skills/develop-batch/SKILL.md:450-457`, Step 3.1).
- **Step 4** (`SKILL.md:627-828`): re-sync, then branch on `item.source`. The roadmap arm (`:709-752`) ticks the row and appends its Change Log row with one `roadmap-tick.js` call (task.337), passing `--detail` (at least `QA PASS {score}/100`, optionally a merge SHA and CI figures), then commits and pushes through `push-policy.sh --site tick`. The engine writes the marker `✅ **accepted + merged** ([PR #N](url), <detail>)` and the lead `**<id> accepted + merged — PR #<n>**`. The task-registry arm (`:754-815`) calls `registry-tick.js --annotate --stage`, which appends `· PR #<n> merged`. The bug-registry arm writes nothing.
- **`tickVia: pr` engine**: `shared/resources/tick-pr.sh`, with `start | open | merge | finish`. Tests are in `shared/resources/tests/tick-pr.test.mjs`. Its `:832` test, "develop-next's three tick blocks run as written", pins the fenced blocks under `### How the tick is pushed`.
- **Push policy**: `shared/resources/push-policy.sh`, one row per push site. `--list` today: `pause, qa-cycle, qa-review-fix, qa-pre-5c, halt, finalise-entry, finalise-accept, finalise-fix, step8, tick`. `tick` targets the base branch.
- **Selection reads merge evidence from the registry row.** `select-next.mjs:1639` `mergedPrNote` matches `/\bPR #(\d+) merged\b/`, and `:1746` passes over any registry row that carries it.
- **Tick wording is hardcoded in both engines** (grepped 2026-11-30 against `develop` at `f4a9654f2`):
  - `shared/resources/roadmap-tick.js:88` *(`TICK_MARKER_RE = /\*\*accepted \+ merged\*\* \(\[PR #(\d+)\]\(/g`)* finds an existing tick.
  - `:124` *(`leadFor`, `**${item} accepted + merged — PR #${pr}**`)* finds the engine's own Change Log row.
  - `:394` writes the row marker.
  - So `already` and `completed` recognise only the `merged` wording today.
  - `shared/resources/registry-tick.js:1093` *(`const prText = \`PR #${opts.pr} merged\``)* writes the registry note. Its idempotency check at `:1094` *(`new RegExp(\`PR #${opts.pr}\\b\`)`)* does not depend on the wording.
- **Roadmap selection does not depend on the wording.** `parseRoadmap` decides from the checkbox alone: `select-next.mjs:500` *(`const ticked = rm[2].toLowerCase() === "x"`)*. Registry selection does depend on it, through `mergedPrNote` (`:1643`, `/\bPR #(\d+) merged\b/`). That function is pinned by `evals/develop-next/unit/select-next.test.mjs:1908-1925`.
- **Merge-timing assumptions in selection docs** (req. 5 of the 2026-11-30 brief):
  - `skills/develop-next/assets/project-completion-roadmap.template.md:13` *("when an item is accepted + merged, tick it `[x]`")*.
  - The same file at `:27` *("Tick `[x]` only when accepted (QA PASS + DoD verified + merged)")*.
  - `skills/develop-next/references/roadmap-selection.md` has none. Its `merged` hits (`:34`, `:106`, `:112`) are about gates and `blocked_on_external`, not about when a tick is written. Command: `grep -niE "merged|after (the )?merge" skills/develop-next/references/roadmap-selection.md`.
- **No collision with existing text.** Measured with `grep -cE 'PR #[0-9]+ accepted' docs/tasks/task-registry.md docs/bugs/bug-registry.md`, which returned `0` for both files.
- **Docs-only patterns**: `ci.docsOnly.patterns` default `["**/*.md", "docs/**"]` (`configuration.md:308`). Both the roadmap and the task registry are Markdown under `docs/`.

### What the handoff missed (verified, folded into scope)

| # | Gap | Evidence |
|---|---|---|
| 1 | The registry arm writes `PR #N merged`, and selection keys on that phrase | `select-next.mjs:1639`, `:1746` |
| 2 | Epic-integration story PRs target `epic/{P}.{E}…`, not the base | `SKILL.md:611-624` |
| 3 | develop-batch reads `tickVia` too | `skills/develop-batch/SKILL.md:51`, `:647` |
| 4 | Each accepted roadmap row quotes the **merge commit** SHA and the merge-gate result, and neither exists before the merge | `git cat-file -p 03ba7eae \| grep -c '^parent'` → `2` (T333's row, roadmap Change Log 2026-11-28) |
| 5 | Step 0.1 reads only `origin/<baseBranch>` and the local base, never the item branch | the `row_state` calls at `SKILL.md:175`, `:180` |

The handoff also said the default is `pr`. It is `push` (`configuration.md:320`), and it stays `push`. The 2026-11-30 brief repeats "with pr as the default". This task does not adopt that, because the same brief also requires that "the default mode behaves as before".

### Decisions (settled with the owner, 2026-11-28)

1. **Collision strategy: rebase-time tick.** The tick is written last, after the base has been brought in, and the Change Log version is derived from the base tip at that moment. The trigger is narrow: rebase **only when the tick's target file changed on the base since the merge-base** (`git diff --quiet $(git merge-base HEAD origin/<base>) origin/<base> -- <file>`). Otherwise the tick cannot conflict, and a rebase would only cost a full CI run, since "a rebased head rarely qualifies" for tree-equivalence (`develop-batch/SKILL.md:567`). If the merge then finds the base has moved onto the same file, the run drops its own tick commit, rebases, re-derives the tick and retries **once**. A second failure is a HALT. There is no post-merge write.
2. **Wording: a pre-merge tick says "accepted", never "merged".** *(Reversed by the owner on 2026-11-30. The 2026-11-28 decision kept the `merged` wording.)* A tick commit sits on the item branch before the merge, so it must not claim a merge. The wording becomes a mode of the engines rather than a second copy of them (Rule of Three, § 8):
   - **`roadmap-tick.js --wording merged|accepted`**, default `merged`. Under `accepted` the row marker is `✅ **accepted** ([PR #N](url)<, detail>)`, and the Change Log lead is `**<id> accepted, PR #<N>**`.
   - **`registry-tick.js --annotate --wording merged|accepted`**, default `merged`. Under `accepted` the note is `PR #N accepted`.
   - **Recognition reads both wordings, whatever mode wrote them.** `TICK_MARKER_RE`, `leadFor`'s matcher and `mergedPrNote` each accept `merged` and `accepted`. This keeps the engines idempotent across a mode switch and across all three resume states: a tick written `accepted` on the branch and then merged answers `already`, never `would-tick`. Only the writer chooses a wording.
   - `push` and `pr` keep writing `merged`, so their output is byte-identical to today's.
   - Widening `mergedPrNote` is safe for two reasons. A registry note reaches the base only through the merge. And `--annotate` refuses a row that does not read `accepted` (`registry-tick.js:520`), so a `PR #N accepted` note is never a phantom dependency.
3. **Row content: PR and QA only.** Under `in-task-pr` the roadmap row and its Change Log row quote only what is known when the tick is written: the PR, QA cycles and scores, the 5c verdict and the DoD. They never quote a merge-commit SHA or a merge-gate result. Step 4 states the template explicitly. "Copy an existing ✅ row" would otherwise lead a developer to invent both values, because this repository's rows carry them.
4. **`ticked` keeps its meaning: on the base.** A new run-state field, `tickCommit` (SHA or `null`), records a tick committed on the item branch. Setting `ticked: true` early would create a `merged: false, ticked: true` state that no row of Step 0.1 c's route table handles.
5. **Fallback is `pr`, never `push`.** Three cases leave the in-PR route: an epic-integration PR (its base is not `<baseBranch>`), develop-batch (until task 336), and an item found `merged: true` with no tick on the base (merged by hand, or before the tick commit landed). A base that needs `in-task-pr` refuses direct pushes, so `push` would only HALT.

### Target Architecture

```
Step 3 (tickVia: in-task-pr)
  1. document / gate / top_issues table, pipeline completeness   (unchanged; offline facts on the branch)
  2. tick-in-pr.js route  → in-task-pr | pr (fallback, with reason)
  3. tick-in-pr.js probe  → none | on-branch | on-branch-unpushed | uncommitted | unknown
       on-branch            → record tickCommit, skip to 6
       on-branch-unpushed   → push (site tick-in-pr), record tickCommit, skip to 6
       uncommitted/unknown  → HALT
  4. tick-in-pr.js needs-rebase → fresh | stale
       stale → git rebase origin/<base>; push --force-with-lease (site tick-in-pr)
  5. write the tick (roadmap-tick.js --wording accepted | registry-tick.js --annotate --wording accepted), commit, push, record tickCommit
  6. head-SHA, CI rollup + tree-equivalence, quality gate      (unchanged, on the new head)
  7. merge, judged by PR state; a refusal is classified by tick-in-pr.js refusal, never by the error text
       tick-in-pr.js refusal → retick | wait | halt
         GitHub: gh pr view --json mergeStateStatus
           DIRTY (conflict) | BEHIND (up-to-date required) → its own needs-rebase:
             stale → retick; fresh → halt (the base moved only outside the tick file)
           BLOCKED (required checks/reviews pending)      → wait
         Bitbucket: no mergeable-state field is read. After `git fetch origin <base>`, the engine runs
           its own needs-rebase: stale → retick; fresh → halt (the refusal is not about the tick file)
         anything else, or a read that fails → halt
       retick, first time → tick-in-pr.js drop --commit <tickCommit>, rebase onto origin/<base>, push
         --force-with-lease; back to 4, which now answers fresh
       wait → wait on CI as step 6 does; never drop, never spend the retry
       halt, or a second retick → HALT
  8. merged → merged: true AND ticked: true (the tick is on the base by construction)
Step 4: re-sync; confirm the row on origin/<base> via the existing row_state; absent → pr fallback
```

`tick-in-pr.js` is a new engine in `shared/resources/`. It is a peer of `ci-tree-equivalence.js`: `--json` output, a `reason` field, and exit codes 0 for success, 1 for a guard and 2 for usage. The route and rebase decisions live in code, so they can be tested as behaviour, not as prose. The edit itself is one engine call per arm: `roadmap-tick.js` (task 337) for the roadmap and `registry-tick.js --annotate --stage` for the registry. The in-PR roadmap call passes no merge SHA and no merge-gate figure in `--detail` (decision 3). For the roadmap arm, `probe` may answer from `roadmap-tick.js --check` run on the item branch's file, rather than parsing the row a second time.

**Depends on task 337**, which must merge first.

### Other code that does this job

- `tick-pr.sh` does post-merge ticking through a PR. `tick-in-pr.js` **sits beside it**: it is the `pr` fallback's engine and is not changed. Neither replaces the other. The route answer picks one.
- The `row_state` function in Step 0.1 reads the tick on the base. `probe` reads it on the item branch and **reuses the same parser** (`parseRoadmap` from `select-next.mjs`) rather than a second pattern. For the registry arm, `probe` reuses `mergedPrNote` for the same reason.
- develop-batch Step 3.1's rebase is the model for step 4's rebase. It is not shared code: batch's rebase is prose.

---

## 4. Scope

### In Scope

✅ `tickVia: in-task-pr` in `/develop-next`, for the `roadmap` and `task-registry` arms
✅ A `--wording merged|accepted` mode in `roadmap-tick.js` and `registry-tick.js --annotate`. Both wordings are recognised everywhere, and `mergedPrNote` in `select-next.mjs` is widened to match (decision 2)
✅ The roadmap template's merge-timing lines (`project-completion-roadmap.template.md:13`, `:27`)
✅ `shared/resources/tick-in-pr.js` (`route`, `probe`, `needs-rebase`, `drop`, `refusal`) with GitHub and Bitbucket reads
✅ Run-state field `tickCommit`, and new Step 0.1 b/c rows
✅ A push-policy site for the item-branch pushes (`tick-in-pr`)
✅ An explicit in-PR row and Change Log template in Step 4 (decision 3)
✅ The `pr` fallback for epic-integration PRs, for merged-without-tick, and for `/develop-batch` (one logged line plus a route test)
✅ `configuration.md` (`:171`, `:320`) and the doc sweep: `docs/operations/workflows.md`, `docs/runbooks/story-development.md`, `docs/runbooks/unattended-overnight-runs.md`
✅ `CHANGELOG.md` `[Unreleased]`, `npm run bundle`

### Out of Scope

❌ **`/develop-batch` in-PR ticking**: task 336. It needs the batch tick reconcile that task.188 deferred (`develop-batch/SKILL.md:150`).
❌ **The bug-registry arm**: it has nothing to write (`SKILL.md:817-827`), and that is unchanged.
❌ **Changing the default**: it stays `push`.
❌ **Validating every `tickVia` value at config read time**: a value an older install does not know falls through to `push`, which a protected base refuses and the run HALTs on. That is a safe failure. Strict validation is a separate change.
❌ **Changing `tick-pr.sh`**.

---

## 5. Breaking Changes

None. API stable. `in-task-pr` is opt-in. `push` and `pr` behave as before. A run-state file without `tickCommit` reads it as `null` (the § "Run state" rule), so in-flight runs need no migration.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.335.plan.develop-next-ticks-inside-the-item-pr.md](task.335.plan.develop-next-ticks-inside-the-item-pr.md)

### Phase 0: Pre-merge wording in the tick engines, tests first

**Risk**: Medium. **Depends on**: task 337 merged (it is). This phase is independent of Phases 1–2.

- [x] Write the failing tests first: `roadmap-tick.test.mjs`, `registry-tick.test.mjs` and `evals/develop-next/unit/select-next.test.mjs` (§ 8, "Wording")
- [x] `roadmap-tick.js`: add `--wording merged|accepted` (default `merged`; any other value is `usage`, exit 2). The writer picks the marker and the lead. The recognisers (`TICK_MARKER_RE`, the lead matcher, `tickedPrs`) accept both wordings. `self-check-failed` still holds: whatever the engine writes, in either wording, must read back as `already`
- [x] `registry-tick.js --annotate`: add `--wording merged|accepted` (default `merged`). `prText` follows the mode, and the `:1094` check stays wording-agnostic
- [x] `select-next.mjs` `mergedPrNote`: match `PR #N merged` or `PR #N accepted`, and return the phrase as written. `parseDepCell` must still read neither as a dependency
- [x] Template `:13` and `:27`: the tick is written when the item is accepted, and **reaches the base** only with the merge

### Phase 1: The engine (`tick-in-pr.js`), tests first

**Risk**: Medium. **Depends on**: task 337 merged (`roadmap-tick.js`).

- [x] Write `shared/resources/tests/tick-in-pr.test.mjs` first and confirm it fails (no engine yet). *Deviation: the engine came first; each of its six guards was mutation-proved instead (implementation report, Step 3).*
- [x] `route`: `--tick-via`, `--skill develop-next|develop-batch`, `--pr-base`, `--base` → `in-task-pr` | `pr` (with `reason`: `epic-integration`, `batch-unsupported`) | `push`; an unknown `--tick-via` exits 2
- [x] `probe`: `--branch`, `--source roadmap|task-registry`, `--file`, `--item`, `--pr` → `none` | `on-branch` (with `sha`) | `on-branch-unpushed` | `uncommitted` | `unknown`; a failed read is never `none`
- [x] `needs-rebase`: `--base`, `--file` → `fresh` | `stale`
- [x] `drop`: `--commit <sha>` removes the tick commit only when it is `HEAD` and its tree differs from its parent's only in `--file`; anything else is refused (exit 1)
- [x] `refusal`: `--pr`, `--base`, `--file` → `retick` | `wait` | `halt`. On GitHub it reads `gh pr view <pr> --json mergeStateStatus` (`DIRTY`/`BEHIND` → its own `needs-rebase`: `stale` → `retick`, `fresh` → `halt`; `BLOCKED` → `wait`, with no git read). *Amended at finalise gap #12: `DIRTY`/`BEHIND` used to retick alone.* On Bitbucket it reads no forge field: it fetches the base and runs its own `needs-rebase` (`stale` → `retick`, `fresh` → `halt`). Any other state, or a failed read, → `halt` (exit 1). The platform comes from `resolve-platform.sh`'s `VCS`, the axis a PR lives on. The classification lives in the engine, not in prose, so the `BLOCKED` and `DIRTY` tests run it

### Phase 2: Push-policy site

**Risk**: Low. **Depends on**: nothing.

- [x] Add a `tick-in-pr` row to `push-policy.sh`'s site table for the item-branch tick push and the post-rebase `--force-with-lease` push. Its rule must answer `push`: the head-SHA check reads the remote head, so a deferred push HALTs the gate. The rule is `reader` (a remote read follows: Step 3's head-SHA check reads `headRefOid`), the same rule `tick` uses
- [x] `push-policy.sh --self-test` and `push-policy.test.mjs` pass with the new row. Two tests in that file enumerate the sites and react to it: "a remote reader and an end push a record-only commit…" (`:548`, a hard-coded id list — add `tick-in-pr` to it), and "a missing script pushes: every call site holds on `defer` and on nothing else (T319-CR-113)" (`:522`), which scans every authored block for `$(… push-policy.sh --site …)`. Each new develop-next call site must use the `= defer` form that test requires

### Phase 3: `/develop-next` SKILL.md

**Risk**: Medium. **Depends on**: Phases 1–2.

- [x] Config table: `tickVia` gains `in-task-pr`, used in Steps 0, 3 and 4
- [x] Run state: add `tickCommit: null` and its meaning
- [x] Step 0.1 b: under `in-task-pr` with `merged: false`, run `probe` against the item branch; Step 0.1 c gains the routes for its answers
- [x] Step 3: the in-PR block (Target Architecture steps 2–5, 7), placed after completeness and before the head-SHA check; on merge, write `merged: true` alone. *Amended at QA cycle 1 (T335-CR-1): `ticked: true` is written after the merge by Step 4's in-task-pr confirm block, or on a resume by Step 0.1's reconciliation.*
- [x] Step 4: under `in-task-pr`, confirm the row on the base with the existing `row_state`; absent → the `pr` route. *Done with `roadmap-tick.js --check` instead: `row_state` is defined inside another fenced block, which runs in its own shell.* State the in-PR row and Change Log template (decision 3)
- [x] The in-PR tick is written with `roadmap-tick.js` (task 337), passing no merge SHA and no merge-gate figure in `--detail` (decision 3); it is not restated in prose
- [x] Every new fenced block binds its inputs and HALTs on an unsubstituted `{…}`, like the existing tick blocks

### Phase 4: Fallbacks, docs and release

**Risk**: Low. **Depends on**: Phase 3.

- [x] `/develop-batch` Step 3.5: under `in-task-pr`, call `route --skill develop-batch`, log its `batch-unsupported` line, and take the `pr` route
- [x] `configuration.md:171`, `:320`: the third value, its fallbacks, and the row template
- [x] Doc sweep: `workflows.md`, `story-development.md`, `unattended-overnight-runs.md`
- [x] `CHANGELOG.md` `[Unreleased]`, `npm run bundle`, `npm run generate-catalog` if the description changes

---

## 7. Files Summary

### Files to Create

1. ✅ `shared/resources/tick-in-pr.js`: the engine
2. ✅ `shared/resources/tests/tick-in-pr.test.mjs`: behaviour tests (globbed by `package.json` `test:suite` `'shared/resources/tests/*.test.mjs'`)

### Files to Modify (Core Implementation)

3. ✅ `skills/develop-next/SKILL.md`: config table, Run state, Step 0.1 b/c, Step 3, Step 4
4. ✅ `skills/develop-batch/SKILL.md`: the Step 3.5 fallback line (`:647`) and the config table (`:51`)
5. ✅ `shared/resources/push-policy.sh`: the site table
5a. ✅ `shared/resources/roadmap-tick.js`: `--wording`, and recognition of both wordings
5b. ✅ `shared/resources/registry-tick.js`: `--annotate --wording`
5c. ✅ `skills/develop-next/scripts/select-next.mjs`: `mergedPrNote`
5d. ✅ `skills/develop-next/assets/project-completion-roadmap.template.md`: `:13`, `:27`

### Files to Modify (Tests)

6. ✅ `shared/resources/tests/push-policy.test.mjs`: the new site
6a. ✅ `shared/resources/tests/roadmap-tick.test.mjs`, `shared/resources/tests/registry-tick.test.mjs`, `evals/develop-next/unit/select-next.test.mjs` (`:1908-1925` pins the `merged` skip; keep it and add the `accepted` sibling)
7. ✅ `shared/resources/tests/tick-in-pr-blocks.test.mjs` (created): the sibling "run as written" test for the three new Step 3 blocks. `tick-pr.test.mjs` is unchanged; its `:832` test still finds exactly three `tick-pr.sh` blocks

### Tests that pin the touched documents (read before editing)

- `evals/develop-next/protocol/skill-shape.test.mjs:619`: `` /`ticked-unpushed` → push it/ `` in Step 0.1
- `shared/resources/tests/tick-pr.test.mjs:832-838`: the `### How the tick is pushed: \`developNext.tickVia\`` heading and its three blocks
- `evals/develop-batch/protocol/*.test.mjs`: grep for `tickVia` and `tick-pr` before editing batch Step 3.5

### Files to Modify (Documentation)

8. ✅ `docs/reference/configuration.md` (`:171`, `:320`)
9. ✅ `docs/operations/workflows.md`, `docs/runbooks/unattended-overnight-runs.md`. `docs/runbooks/story-development.md` was swept and needed no change: its one tick line (`:223`) is about integration branches, which still tick after the epic lands
10. ✅ `CHANGELOG.md`

### Generated

11. ✅ `skills/develop-next/references/tick-in-pr.js`, `skills/develop-batch/references/tick-in-pr.js`, the `push-policy.sh` copies (`npm run bundle`)

### Files to Delete

None.

---

## 8. Testing Strategy

**Fail first.** Each test below is written and seen red before the code that makes it pass. Each fix is mutation-proved: revert it and confirm the named test goes red.

### Unit Tests (`tick-in-pr.test.mjs`, temp git repos with a bare `origin`)

Each temp directory is removed in `t.after` (`scripts/test-tmpdir.mjs` rejects a leaking prefix).

- **route**: `in-task-pr` with `--pr-base` equal to `--base` → `in-task-pr`; `--pr-base epic/1.2.x` → `pr` with `epic-integration`; `--skill develop-batch` → `pr` with `batch-unsupported`; `push` and `pr` pass through; `bogus` → exit 2
- **probe, one test per answer**: no tick → `none`; tick pushed → `on-branch` with its SHA; tick committed but not pushed → `on-branch-unpushed`; target file dirty → `uncommitted`; unreachable remote → `unknown`, **never `none`** (calibrate: point `origin` at a missing path and assert the answer)
- **probe, registry arm**: a branch whose registry row carries `PR #N merged` → `on-branch`; a row naming a different PR → `none`
- **needs-rebase**: base unchanged in `--file` since the merge-base → `fresh`, even when the base moved in other files; base changed in `--file` → `stale`
- **drop**: refuses when `HEAD` is not the given SHA; refuses when the commit touches anything besides `--file`; otherwise leaves `HEAD` at the parent
- **refusal**: a stubbed `gh` returning `DIRTY` or `BEHIND` → `retick` when the base changed `--file`, `halt` (`not-the-tick`) when it moved only elsewhere, `halt` (`unread`) when the base cannot be fetched; `BLOCKED` → `wait`, `UNKNOWN` → `halt`, and a `gh` that exits non-zero → `halt`, **never `retick`**. Bitbucket arm (`VCS=bitbucket`): base moved in `--file` → `retick`; base moved elsewhere only → `halt`

### Unit Tests: Wording (Phase 0)

- **roadmap-tick, write**: `--wording accepted` writes `**accepted** ([PR #N](` and the lead `**<id> accepted, PR #<N>**`, and the output contains no `merged`. The default writes exactly what it writes today: compare byte for byte against the existing fixtures.
- **roadmap-tick, cross-wording idempotency**: for each pair (written, re-run), with the wordings {merged, accepted} × {merged, accepted}:
  - re-running on a complete tick → `already`, with nothing written;
  - re-running on a tick with only the row → `completed`, appending exactly one lead row;
  - a row ticked with the other wording naming another PR → `ticked-other`.
- **roadmap-tick, bad wording**: `--wording bogus` → `usage`, exit 2.
- **registry-tick**: `--wording accepted` writes `PR #N accepted`. Re-running in either wording leaves the note unchanged.
- **select-next**: a non-terminal row whose note reads `· PR #867 accepted` is passed over, exactly as the `merged` sibling at `:1908` is. `parseDepCell("task.66 · PR #289 accepted", "task")` returns only task 66.

### Integration Tests (the resume and double-tick cases the handoff asked for)

**The three resume states** (req. 3 of the 2026-11-30 brief). Each is a separate test, and each ends with exactly one tick row and one Change Log row on the base:

1. **Tick committed on the branch, merge pending.** `probe` answers `on-branch`, and Step 3 writes no second commit.
2. **Merged but not ticked.** Step 4's `row_state` answers `not-ticked`, and the `pr` route writes one `merged`-wording tick.
3. **Merged and ticked.** Here the tick arrived through the merge, in the `accepted` wording. Step 0.1's `row_state` answers `ticked`. A `roadmap-tick.js` call in the `merged` wording (the `pr` fallback's call) then answers `already` and writes nothing. This test is the cross-wording guard: it goes red if recognition reads only one wording.

**Two concurrent item PRs** (req. 4). Two item branches are cut from the same base, and each ticks with the same next version. A merges. B's merge is refused (`DIRTY`), so B runs `drop`, rebases, re-ticks and merges. The base ends with two Change Log rows, with consecutive versions and no duplicate. Run the control case below as well.

Each runs the Step 3 sequence the way the SKILL.md blocks do, against a temp repo.

- **Resume after the tick commit, before the flag write** → `probe` answers `on-branch`, no second commit is written, and the roadmap ends with **exactly one** new Change Log row
- **Resume after the tick commit, before its push** → `on-branch-unpushed`, it is pushed, and one row
- **The base moves onto the roadmap between tick and merge** → `drop`, rebase and re-tick; **exactly one** Change Log row, whose version (where the table has one) is the base tip's next version
- **Second conflict** → HALT; the run state keeps `tickCommit` and `merged: false`
- **Merge refused while required checks are pending** (stubbed `gh`, `mergeStateStatus: BLOCKED`) → no `drop`, no rebase, the retry is not spent
- **Merged with no tick on the base** → Step 4's `row_state` answers `not-ticked`, and the route is `pr`
- **Registry arm, end to end**: annotate on the branch with `--wording accepted`, merge into the bare base, then run `select-next.mjs` on the base. The row is passed over with `PR #N accepted`.

**Control case** (obs #176): a Change Log whose table has **no** Version column (this repository's own shape, `| Date | Change |`) must also end with exactly one row after a rebase. The double-tick test must not pass only because it found a version number.

### Consumer Tests

- One `tick-in-pr.js route --tick-via in-task-pr --skill develop-next --pr-base develop --base develop --json` run on this repository, recorded with its output in the QA report. It should answer `in-task-pr`. (A `/develop-next --dry-run` cannot show the route: it stops at Step 1, before Step 3 decides it.)
- Bitbucket: every new PR read (`destination.branch.name`, `source.commit.hash`) is a REST call with a time limit, like the `tick-pr.test.mjs:297` rule

### Performance Tests

None. There is no timing bound. The CI saving is reported, not measured: the QA report states whether the docs-only rule satisfied the tick head (`CI: SUCCESS (tree-equivalent to …)`).

### Prompt-edit rule: the Rule of Three

The handoff says "the Rule of Three applies" to this prompt edit. The owner confirmed the meaning on 2026-11-28 (Fowler, after Don Roberts): one copy of the same instructions is acceptable, and the third copy is extracted into a shared mechanism. The roadmap tick edit already existed twice as prose (`develop-next/SKILL.md:710-711`, `develop-batch/SKILL.md:654-655`), and this task's in-PR route would have added a third. **Task 337 extracts it into `roadmap-tick.js` first.** This task calls that engine and restates no row or Change Log format. A review that finds a restated format here grades it as a finding.

---

## 9. Success Criteria

### Functional

- [x] Under `in-task-pr`, a roadmap item merges as **one** PR whose last commit is the tick, and no `docs/<roadmap>-tick-<id>` branch is created
- [x] Under `in-task-pr`, a task-registry item's PR carries the `· PR #N accepted` annotation, and after the merge `select-next.mjs` on the base passes the item over (§ 8 registry end-to-end)
- [x] Under `in-task-pr`, no text the tick commit writes contains `merged`. Under `push` and `pr` the engines' output is byte-identical to today's (§ 8 Wording)
- [x] `roadmap-tick.js` answers `already` for a complete tick in either wording, whichever wording the call uses (Phase 0; § 8 Wording, cross-wording idempotency)
- [x] The three resume states and the two-concurrent-PRs case each end with exactly one tick per item and no duplicate Change Log version (§ 8 Integration)
- [x] Every resume case in § 8 ends with exactly one Change Log row and at most one tick commit
- [x] An epic-integration PR, a develop-batch run, and merged-without-tick each take the `pr` route, and the run report names the reason
- [x] `push` and `pr` behave exactly as before: the existing `tick-pr.test.mjs` and `push-policy.test.mjs` suites pass unchanged, apart from the new site row

### Performance

- [x] One PR and one quality-gate run per item under `in-task-pr` (guaranteed)
- [x] The precondition for the docs-only rule holds: on an un-rebased item the tick commit changes exactly one file, the tick target, which matches the default `ci.docsOnly.patterns`. Held by the `drop` tests (the commit touches only `--file`) and the `needs-rebase` `fresh` test. Whether a real base then skips the CI wait is observed on the first consumer run after merge and is not graded here (§ Notes)
- [x] A `BLOCKED` merge state waits and never triggers a drop or a rebase; a `DIRTY` or `BEHIND` state triggers at most one, and only when `needs-rebase` answers `stale` (`tick-in-pr.js refusal` unit tests and the integration tests, both with a stubbed `gh`)
- [x] A rebase happens only when `needs-rebase` answers `stale` (unit test)

### Code Quality

- [x] `npm run test:remote` passes (`TEST_LOCAL=1` only if the LAN server is down), also under `CI=true`
- [x] `npm run bundle:check` clean, and `python skills/create-skill/scripts/quick_validate.py skills/develop-next` and `skills/develop-batch` pass
- [x] Each fix is mutation-proved: revert it, and a named test goes red

### Migration

- [x] `configuration.md` documents `in-task-pr`, its three fallbacks, and the row template
- [x] `CHANGELOG.md` `[Unreleased]` entry, which ships in a minor release (additive, opt-in)
- [x] The three runbook/workflow docs no longer state that the tick always happens after the merge

Where each is recorded: the QA report and the gate file for test results; the DoD for the consumer run's CI line. Never only the implementation report.

---

## 10. Risk Assessment

### High Risk Areas

1. **A double tick on resume**
   - Risk: a crash between the tick commit and the `tickCommit` write, followed by a re-tick
   - Probability: Medium. Impact: High (a second Change Log row on the base, which the handoff names as the known hazard)
   - Mitigation: `probe` reads the item branch (local and origin) before any write; § 8's three resume tests; `drop` refuses anything that is not the recorded tick commit
   - Rollback: revert the in-PR Step 3 block; `in-task-pr` falls through to the `pr` route via `route`

### Medium Risk Areas

1. **The rebase force-push.** It rewrites the item branch after QA. Mitigation: only on `stale`; `--force-with-lease`; the full Step 3 verify block runs on the new head (the head-SHA check and a CI wait, because a rebased head rarely qualifies for tree-equivalence).
2. **Widening `mergedPrNote`.** An author who writes `PR #N accepted` in a non-terminal row's note would get that row passed over. Mitigation: the measured count of such notes is 0, `--annotate` writes only on rows that read `accepted`, and the skip reason quotes the phrase, so the cause is visible.
2a. **A recogniser that reads one wording.** A resume would then re-tick, which is the double-tick hazard again. Mitigation: § 8's cross-wording matrix and resume state 3 go red on it.
3. **A row template that still invites invented values.** Mitigation: Step 4 states the in-PR template outright, and a review check grades a row quoting a SHA under `in-task-pr` as a finding.

### Low Risk Areas

1. **An older install reading `in-task-pr`** behaves as `push`. A protected base refuses that push and the run HALTs in Step 4. Documented in `configuration.md`.
2. **Bitbucket PR-base read**. This is a new REST field (`destination.branch.name`), covered by a test with a time limit. The Bitbucket merge-refusal classification reads no forge field at all: `refusal` falls back to the engine's own `needs-rebase` after a fetch, so a refusal unrelated to the tick file HALTs rather than re-ticking.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: a double Change Log row on the base; a ticked row on the base for an item whose merge did not land; any `push`/`pr` regression
- **Steps**: revert the PR; consumers set `tickVia: pr`, which is untouched; remove any duplicate row by hand
- **Validation**: `tick-pr.test.mjs` and `push-policy.test.mjs` green; a dry run shows the `pr` route

### Partial Rollback (1-2 hours)

- Keep Phases 1–2 (engine and site, which nothing calls without Phase 3) and revert Phase 3's Step 3 block. `route` then never answers `in-task-pr` to a caller.

### Forward Fix

- A wrong fallback reason, a doc gap or a Bitbucket read defect: fix forward.

### Rollback Triggers

- **Critical**: a duplicate tick; a tick on the base without the work; a `push`/`pr` behaviour change
- **Non-critical**: wording, report lines, docs

---

## Implementation Summary

**Completion Date:** 2026-11-30

### Approach

The decisions live in code that a test can run. Each phase landed as its own commit, with its tests:

- **Phase 0.** A `--wording merged|accepted` mode in `roadmap-tick.js` and `registry-tick.js --annotate`. The default is byte-identical to the previous output. One recogniser reads both wordings in every mode, and `select-next.mjs`'s `mergedPrNote` reads both.
- **Phase 1.** A new engine, `shared/resources/tick-in-pr.js`, with five subcommands: `route`, `probe`, `needs-rebase`, `drop` and `refusal`.
- **Phase 2.** A push-policy site, `tick-in-pr`, with the rule `reader`.
- **Phase 3.** `develop-next` SKILL.md gains three fenced blocks in Step 3 (route, tick, refusal), two run-state fields (`tickCommit`, `tickRetried`), the Step 0.1 resume routes, and a Step 4 confirmation through `roadmap-tick.js --check`.
- **Phase 4.** The develop-batch fallback, configuration, the doc sweep and the CHANGELOG.

Deviations from the plan are recorded in the implementation report's Step 3 log:

- the engine was written before its tests, and each guard was mutation-proved instead;
- Step 4 confirms the tick with `--check` instead of `row_state`;
- `tickRetried`, the forced push before the re-tick, and `rebase --abort` were added.

### Testing Results

- `CI=true npm run test:remote` (LAN server): 9,327 tests, 9,324 pass, 0 fail, 3 skipped; tmp-leak ratchet ok.
- New tests (43 in all):
  - `roadmap-tick.test.mjs`: 8 (the cross-wording matrix, the byte-identical default, usage);
  - `registry-tick.test.mjs`: 3;
  - `select-next.test.mjs`: 2;
  - `tick-in-pr.test.mjs`: 22 (every subcommand answer, the concurrent-PR re-tick with and without a Version column, the registry end to end);
  - `tick-in-pr-blocks.test.mjs`: 8 (the three Step 3 blocks run as written).
- Mutation proofs: 3 in `roadmap-tick.js`, 2 in `registry-tick.js`, 1 in `select-next.mjs`, 6 in `tick-in-pr.js` and 3 in SKILL.md. Each one turned a named test red.
- `npm run bundle:check` is clean, and `quick_validate.py` passes for `develop-next` and `develop-batch`.
- Consumer check (bundled copy): `route --tick-via in-task-pr --skill develop-next --pr-base develop --base develop --json` → `{"reason":"in-task-pr"}`.

### Deferred Work

- `/develop-batch` support for `in-task-pr` is task 336. Until it lands, `route` answers `batch-unsupported` and the batch ticks via `pr`.
- The real CI saving under the docs-only rule can only be observed after a real `in-task-pr` merge on a real base (see Notes).

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-11-30
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report

- **Full Report**: [task.335.qa.7.develop-next-ticks-inside-the-item-pr.md](./task.335.qa.7.develop-next-ticks-inside-the-item-pr.md)
- **Gate File**: [task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml](./task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml)

### Test Coverage Summary

- **Tests Executed**: 9342
- **Phases Verified**: 5/5
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings

No open issues. The finalise gaps (#12, #15, #16), CR-501 and CR-601 are fixed and mutation-proved. Advisory follow-ups are in the gate's `recommendations.future`.

## Definition of Done - Gaps Identified — run 1 (historical, superseded by run 2 below)

**Status:** IN PROGRESS (at run 1; all three gaps were since closed)

### QA Gate Status

**QA Report**: `task.335.qa.4.develop-next-ticks-inside-the-item-pr.md`
**Gate File**: `task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

### Missing Criteria:

1. **Acceptance Criteria:**
   - [ ] #12 (medium): Target Architecture step 4 is not implemented. That step runs `needs-rebase` before the tick and rebases only on `stale`. `skills/develop-next/SKILL.md` never calls `needs-rebase`, and the GitHub retick rebases on DIRTY/BEHIND alone.
   - [ ] #15 (low): CR-1's mutation proof is recorded only in the implementation report, not in a committed QA report or the DoD
   - [ ] #16 (low): `docs/reference/configuration.md` does not state the in-task-pr row template: the Change Log lead `**<id> accepted, PR #<N>**`, and the decision 3 detail rule (QA score only)

### Next Steps:

- [ ] Implement the pre-tick `needs-rebase` step and gate the retick rebase on `stale`, or get the owner to amend criterion #12 (a code change re-enters QA)
- [ ] Record CR-1's revert-and-red result in a committed QA record
- [ ] Add the row template to `configuration.md`

**Estimated Effort:** Medium. #12 is a code change plus a QA pass; #15 and #16 are documentation.

**Gap Report Generated:** 2026-11-30
**Detailed Verification Log:** See `task.335.dod.1.develop-next-ticks-inside-the-item-pr.md` for complete verification evidence.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.335.qa.7.develop-next-ticks-inside-the-item-pr.md`
**Gate File**: `task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100. 7 QA cycles; the loop limit was reached at gate 6 and the owner granted one more cycle.

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 18/18. The run-1 gaps #12, #15 and #16 are closed. #13 and #14 were graded from CI reading 1.
✅ **Tests & PR:** PR #983. The host requires no reviews, and `task.335.pr-review.2` is APPROVE. CI reading 1 is SUCCESS @ `a87bf4ff9` over 6 checks.
✅ **Documentation:** `docs/reference/configuration.md:320`, `CHANGELOG.md:21`, and the workflow and runbook docs.
✅ **Security Review:** PASS. The `--file` boundary probe ran 10 cases with 0 reproduced and 0 escapes.
⚠️ **Compliance Review:** NOT_APPLICABLE (internal tooling).

**Advisory:** criterion #11's wording ("exactly one" drop/rebase) predates the #12 fix. The behaviour is now at most one, and only on `stale`. The owner may want to reword it.

**Task marked as ACCEPTED on:** 2026-11-30

**Detailed Verification Log:** See `task.335.dod.2.develop-next-ticks-inside-the-item-pr.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-28 | 1.0 | Initial draft — cut from a consumer handoff; collision, wording, row-format and split decisions settled with the owner | create-task |
| 2026-11-28 | 1.1 | Merge-refusal read named (`mergeStateStatus`); CI saving scoped to bases with no required head status; Rule of Three resolved — the roadmap write moves to task 337's `roadmap-tick.js`, now a dependency | create-task |
| 2026-11-30 | 1.2 | Decision 2 reversed by the owner. A pre-merge tick reads "accepted, PR #N", through a `--wording` mode in `roadmap-tick.js` and `registry-tick.js`, with both wordings recognised everywhere and `mergedPrNote` widened. Added Phase 0, the three-resume-state and two-concurrent-PR tests, and the template's merge-timing lines. The default stays `push` | owner amendment |
| 2026-11-30 | 1.3 | Review passed (8/10) — merge-refusal classification moved into the engine as `tick-in-pr.js refusal` (Bitbucket via `needs-rebase`); consumer check via `route`, not `--dry-run`; the CI-saving criterion rescoped to its precondition; Step 4 description brought up to task.337; push-policy site rule `reader` and its enumerating tests named; anchors re-measured | review-task |
|  |  | Status → ready-for-development | review-task |
| 2026-11-30 |  | Implemented — 33 files (19 authored, 14 bundled copies), 43 tests | develop |
|  |  | Status → ready-for-review | develop |
| 2026-11-30 |  | QA gate CONCERNS (70/100) — 3 findings | qa-task |
| 2026-11-30 |  | QA findings fixed — cycle 1, 3 findings (Step 4 in-task-pr confirm is now a tested block and the only writer of `ticked: true`; security-probe fixture for `tick-in-pr.js`) | qa-fix |
| 2026-11-30 |  | QA gate CONCERNS (80/100) — 1 finding | qa-task |
| 2026-11-30 |  | QA findings fixed — cycle 2, 1 finding plus 2 advisory (tick block fast-forwards a branch left behind origin's tick; registry fallback and `ticked` writer wording) | qa-fix |
| 2026-11-30 |  | QA gate CONCERNS (80/100) — 1 finding | qa-task |
| 2026-11-30 |  | QA findings fixed — cycle 3, 1 finding plus 3 advisory (refusal-recovery comments bounded; post-rebase push HALT names the owner's recovery and is tested; spent-retry HALT reworded) | qa-fix |
| 2026-11-30 |  | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-11-30 |  | DoD incomplete — 3 gaps identified | finalise |
| 2026-11-30 |  | Finalise gaps fixed — #12 (refusal and pre-tick rebase gated on `needs-rebase` `stale`; design text amended to match), #15 (mutation proofs recorded), #16 (row template in configuration.md) | qa-fix |
| 2026-11-30 |  | QA gate CONCERNS (90/100) — 1 finding | qa-task |
| 2026-11-30 |  | QA findings fixed — cycle 5, 1 finding (T335-CR-501: the tick block checks local against origin before ticking; behind → fast-forward, diverged → HALT naming the owner's push) | qa-fix |
| 2026-11-30 |  | QA gate FAIL (80/100) — 1 finding | qa-task |
| 2026-11-30 |  | QA findings fixed — cycle 6 (granted), 1 finding plus 1 advisory (T335-CR-601: no fast-forward onto origin, which HALTs instead; CR-602: the HALT prints both sides and advises a force-push only for an unpushed rebase) | qa-fix |
| 2026-11-30 |  | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-11-30 | 1.4 | DoD passed — accepted (PR #983) | finalise |
| 2026-12-01 | 1.5 | Criterion #11 amended (approved by the owner): DIRTY/BEHIND triggers "at most one, and only when `needs-rebase` answers `stale`", not "exactly one". The wording went stale with the #12 fix; the code is unchanged (DoD 2 advisory) | owner amendment |
<!-- change-log-end -->

## Progress Tracking

### Phase 0: Pre-merge wording

- [x] Tests written and red
- [x] `roadmap-tick.js` and `registry-tick.js` `--wording`; `mergedPrNote`; template

### Phase 1: The engine

- [x] Tests written and red
- [x] `route`, `probe`, `needs-rebase`, `drop`, `refusal`

### Phase 2: Push-policy site

- [x] `tick-in-pr` row and tests

### Phase 3: `/develop-next` SKILL.md

- [x] Config, run state, Step 0.1, Step 3, Step 4

### Phase 4: Fallbacks, docs and release

- [x] develop-batch fallback, configuration, doc sweep, CHANGELOG, bundle

## References

- `skills/develop-next/SKILL.md`: Run state, Step 0.1, Step 3, Step 4
- `shared/resources/tick-pr.sh`, `shared/resources/tests/tick-pr.test.mjs` (task.319)
- `shared/resources/ci-tree-equivalence.js` (task.172)
- `skills/develop-next/scripts/select-next.mjs` (`parseRoadmap`, `mergedPrNote`)
- Task 336: develop-batch ticks inside the item's own PR (depends on this task)

## Notes

- **Observed after merge, not graded**: whether a real base satisfies develop-next's CI gate on the tick head through the docs-only rule (`CI: SUCCESS (tree-equivalent to …)`) depends on that base's required checks. The first consumer run under `in-task-pr` shows it in its run report.
- QA report: `task.335.qa.{N}.develop-next-ticks-inside-the-item-pr.md`; bugs: `task.335.bug.{N}.{name}.md`; gate: `task.335.gate.{N}.develop-next-ticks-inside-the-item-pr.yml`, all co-located here.
