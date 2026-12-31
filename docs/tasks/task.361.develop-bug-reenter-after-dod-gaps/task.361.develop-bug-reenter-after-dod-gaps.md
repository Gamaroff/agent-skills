---
id: task.361
title: "develop-bug: re-enter the verify loop after DoD gaps, and record owner-granted cycles"
type: task
description: "Give develop-bug a dedicated reenter-verify-after-finalise.sh script for returning from a /finalise --bug DoD-gaps halt, a dedicated grant-verify-cycles.sh script for recording owner-granted verify cycles past 5 in the lock, and a deterministic iteration-record check in finalise-preconditions.js."
tags: [develop-bug, finalise, verify-loop, pipeline-lock, observation]
category: refactoring
status: accepted
priority: Medium
created: 2026-12-09
updated: 2026-12-12
completed_date: 2026-12-12
assignee:
estimated_effort_hours: 8
github_issue: 1053
---

# Technical Task: develop-bug re-entry after DoD gaps, and owner-granted cycles

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.361.review.2.develop-bug-reenter-after-dod-gaps.md` implemented 2026-12-12
**GitHub Issue**: [#1053](https://github.com/Gamaroff/agent-skills/issues/1053)

---

## 1. Overview

`/develop-bug` has no supported path for two situations that a consumer run (bug.199, 2026-12-08) hit
one after the other:

1. **`/finalise --bug` answers gaps, and the fix needs more code.** `develop-story` and
   `develop-task` have `shared/resources/reenter-qa-after-finalise.sh` for this. `develop-bug` ships
   no counterpart. The story/task script cannot stand in: it refuses a bug directory with `no-gate`,
   because `qa-cycle.sh` finds no gate file and the `develop-bug` verify loop never writes one.
2. **The owner wants more verify cycles than the default limit of 5.** The verify loop HALTs at cycle
   5. There is no recorded way to grant cycle 6, 7, and so on. The run had to work out for itself how
   to number the extra cycles, where to record the grant, and how to keep the lock and the
   implementation report consistent.

This task delivers three bounded pieces, settled with the owner at review (2026-12-12):

1. **Dedicated `shared/resources/reenter-verify-after-finalise.sh`** (bundled into
   `skills/develop-bug/references/`), leaving `reenter-qa-after-finalise.sh` untouched for story/task
   runs.
2. **Dedicated `shared/resources/grant-verify-cycles.sh`** (bundled into
   `skills/develop-bug/references/`, mirroring `grant-qa-cycles.sh`), keeping
   `advance-pipeline-lock.sh` monotonic and focused on step advance/restore/halt.
3. **Deterministic `bug-iterations` check in `shared/resources/finalise-preconditions.js`** (called
   by `/finalise --bug`'s fix-evidence verification) plus verify-loop prose ensuring every re-entered
   and granted cycle writes its bug-report `#### Investigation` and `**Decision**:` records.

**Scope**: two new shell helpers in `shared/resources/` + their shell tests wired into `package.json`,
`shared/resources/finalise-preconditions.js` + Node test, `skills/develop-bug/` (`SKILL.md` and Step
0/5–6/7 references), `shared/resources/develop-pipeline-resume-contract.md`,
`shared/resources/develop-pipeline-pause.md`, `shared/resources/finalise-dod-fix-evidence-prompt.md`,
`skills/finalise/SKILL.md`, bundled copies via `npm run bundle`, and `CHANGELOG.md`.

---

## 2. Motivation

### Current Problems

- **Hand-run re-entry skips verify-loop safeguards.** When DoD 1 returned gaps and required a code
  rewrite, the run had to call `advance-pipeline-lock.sh --restore --allow-dod-gaps` and run verify
  cycle 5 in place outside the verify-loop reference, because `reenter-qa-after-finalise.sh` refused
  with `no-gate`.
- **Cycle grants live only in free text.** When verify cycle 5 hit the limit and HALTed, the owner
  granted cycles 6–8; each grant was recorded only as prose in a cycle heading ("owner-granted").
  Nothing validates the grant, the lock does not know about it, and a compaction/resume loses it.
- **Iteration records drifted during hand-run recovery.** `/finalise --bug`'s fix-evidence check
  later found iterations 6–9 in the bug report had no `#### Investigation` section and iteration 8
  had no `**Decision**:` line, because the hand-run cycles bypassed the verify-loop steps that write
  them.

### Benefits

- Every bug whose DoD finds a code gap has one documented, guarded re-entry command that measures
  committed code movement since the DoD commit and lowers `current_step` atomically from 7 to 5.
- Owner-granted cycles past 5 are recorded in the pipeline lock (`verify_cycle_limit`,
  `verify_cycle_grants[]`), survive compaction/resume, and are reflected in the verify-cycle heading
  when the loop runs.
- Every iteration in the bug report is deterministically checked for `Investigation` /
  `Fix Implementation` / `Decision` completeness by `finalise-preconditions.js bug-iterations`.

---

## 3. Technical Background

### Current Architecture

- **Re-entry (`shared/resources/reenter-qa-after-finalise.sh`)**: lowers `current_step` from 7 to 5
  for `develop-story`/`develop-task`. Requires `qa-cycle.sh` to find a single current
  `*.gate.{N}.*.yml` and reads `head:` from that gate to measure committed code movement via
  `ci-tree-equivalence.js`. Pinned by `evals/shared/tests/reenter-qa-refusals-parity.test.mjs`
  against `shared/resources/develop-pipeline-resume-contract.md`.
- **Cycle grants (`shared/resources/grant-qa-cycles.sh`)**: sibling of `advance-pipeline-lock.sh`
  that reconstructs the cycle count from `qa-cycle.sh` + `qa-report-cycles.sh`, enforces a
  never-lower guard before restoring via `advance-pipeline-lock.sh --restore`, and writes
  `extra_cycles_granted`, `qa_max_cycles`, `qa_phase`, and `convergence_from_cycle` atomically.
  Pinned by `evals/shared/tests/qa-loop-lock-fields-parity.test.mjs`.
- **Lock helper (`shared/resources/advance-pipeline-lock.sh`)**: monotonic step advancer (`1..8`),
  `--newest-dod <doc-dir>` (stem-keyed DoD finder), `--restore [--which] [--allow-dod-gaps]`,
  `--halt`, `--complete`. Deliberately stays monotonic and has no cycle-grant flag.
- **Verify loop (`skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`)**: hardcodes
  `MAX_ITER=5` and `cycle N of 5` in six places (`:14`, `:74`, `:92`, `:304`, `:315`, `:334`), plus
  `skills/develop-bug/SKILL.md:268,337`. Writes `### Verify Cycle {N}` entries to the implementation
  report and writes no gate files.
- **Resume contract (`shared/resources/develop-pipeline-resume-contract.md`)**: explicitly says
  `develop-bug` has no grant prompt (`:207`) and no re-entry (`:829`).
- **Fix-evidence check (`shared/resources/finalise-dod-fix-evidence-prompt.md` +
  `shared/resources/finalise-preconditions.js`)**: `finalise-preconditions.js` implements `check`
  and `bug-verdict` (reading `**Verdict**: PASS` or `#### QA Verification` `✅ Fixed`), while
  iteration completeness (`Investigation`, `Fix Implementation`, `Decision`) is checked only in the
  Explore prompt (`finalise-dod-fix-evidence-prompt.md:91`).

### Target Architecture

1. **`shared/resources/reenter-verify-after-finalise.sh`** (bundled into `develop-bug/references/`):
   - Usage: `bash .agents/skills/develop-bug/references/reenter-verify-after-finalise.sh <bug-dir> <implementation-report>`
     (run from the repository root; exits 0 re-entered, 1 refused/failed, 2 usage).
   - **Pre-write refusals** (every check runs before any restore/write; printed as
     `reenter-verify: refused (<reason>) — …`):
     - `lock-present` — live lock exists (with the step-7 + GAPS-DoD recovery hint naming
       `advance-pipeline-lock.sh --halt --reason dod-gaps-code-fix --step 7`).
     - `no-snapshot` — `advance-pipeline-lock.sh --restore --which <bug-dir>` finds no candidate.
     - `not-a-bug-pipeline` — candidate's `skill` is not `develop-bug` (prevents running the bug
       script on a story/task snapshot).
     - `not-a-finalise-halt` — candidate's `halt_step` is not `7`.
     - `no-dod` — `advance-pipeline-lock.sh --newest-dod <bug-dir>` finds no `{bug-prefix}.dod.{N}.*.md`.
     - `dod-not-gaps` — newest DoD file does not carry `**Final Status:** ❌ GAPS`.
     - `git-unreadable` — `git status` fails.
     - `uncommitted-fix` — uncommitted tracked changes exist outside `<bug-dir>` and `.claude/state`.
     - `no-code-moved` — no committed non-docs change outside `<bug-dir>` since the baseline commit
       (the commit that last modified the newest DoD file via `git log -1 --format=%H -- "$DOD"`,
       falling back to counting as moved when the DoD file is untracked or has no commit history;
       classified against `ci.docsOnly.patterns` via `ci-tree-equivalence.js`, failing closed toward
       code movement on error, identical to `reenter-qa-after-finalise.sh`).
   - **Reconstruct base cycle count**: count distinct `### Verify Cycle {N}` headings in `<report>`
     (in `## QA Iteration History` when present, else anywhere in the report, stripping non-digits).
   - **Restore and lower atomically**: calls `advance-pipeline-lock.sh --restore --allow-dod-gaps <bug-dir>`,
     verifies `lock restored from`, and in one `mktemp + mv` writes:
     - `current_step = 5`
     - `verify_cycle_limit = max(existing verify_cycle_limit // 5, base + 2)` (never lowers)
     - `verify_reentry = { from_step: 7, reason: "dod-gaps-code-fix", at: <utc>, dod_file: <basename>, dod_head: <sha-or-empty>, report_entries: <base> }`
   - Leaves `shared/resources/reenter-qa-after-finalise.sh` completely unchanged.

2. **`shared/resources/grant-verify-cycles.sh`** (bundled into `develop-bug/references/`):
   - Usage: `bash .agents/skills/develop-bug/references/grant-verify-cycles.sh <bug-dir> <k> --by <owner> [--note <text>] [<implementation-report>]`
     (exits 0 granted, 1 refused/failed, 2 usage).
   - Validates `<bug-dir>` is a directory, `<k>` is a positive integer with no leading zero, and
     `--by <owner>` is non-empty (refuses blank/whitespace-only granter).
   - Reconstructs `BASE` from distinct `### Verify Cycle {N}` headings in `<implementation-report>`
     when given (minimum `5` if the lock/snapshot is at a loop-limit halt with no report, or the
     lock/snapshot's current `verify_cycle_limit` when higher than report count? Specifically:
     `BASE = max(report_distinct_cycles, existing_limit_default_5)`? Wait — be exact:
     - When `<report>` is supplied: `BASE` = distinct `### Verify Cycle {N}` count in `<report>`; refuse
       if `BASE == 0` ("nothing to grant against — no Verify Cycle entries in report").
     - When `<report>` is omitted: `BASE` = existing `verify_cycle_limit` (default 5).
     - `NEW_LIMIT = BASE + K`.
   - **Never-lower guard BEFORE restore**: reads existing `verify_cycle_limit` from live lock or
     `advance-pipeline-lock.sh --restore --which <bug-dir>`; refuses if `EXISTING >= NEW_LIMIT`
     (or `EXISTING > NEW_LIMIT` — specifically `EXISTING > NEW_LIMIT`, matching `grant-qa-cycles.sh`,
     naming the smallest `k` that extends it). Also refuses if candidate's `skill` is not
     `develop-bug`.
   - **Restore when no lock exists**: calls `advance-pipeline-lock.sh --restore <bug-dir>` (keeping
     the restored lock on jq failure per `undo_restore`).
   - **Atomic write (`mktemp + mv`)**:
     - `verify_cycle_limit = NEW_LIMIT`
     - `verify_cycle_grants = (.verify_cycle_grants // []) + [{ added: k, limit: NEW_LIMIT, by: owner, at: <utc>, ...(note ? {note} : {}) }]`
     - Ensures `current_step` stays `5`.
   - Reads back from the written lock and prints:
     `grant-verify-cycles: BASE=<base> added=<k> verify_cycle_limit=<n> by=<owner>`

3. **Verify loop & resume wiring**:
   - `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`:
     - Loop Setup reads `VERIFY_LIMIT=$(jq -r '.verify_cycle_limit // 5' .claude/state/develop-pipeline.lock 2>/dev/null || echo 5)` (default 5 when absent or non-numeric) instead of hardcoded `5`, and replaces every hardcoded `5` in cycle templates, banners, and escalation text with `{VERIFY_LIMIT}`.
     - When `N > 5`, reads the matching grant's `by` from `.verify_cycle_grants` in the lock and writes
       `### Verify Cycle {N} — {YYYY-MM-DD} (owner-granted by {owner})` in the implementation report.
     - Re-entered and granted cycles follow the exact same 5a/5b steps, writing `#### QA Verification`
       (`**Decision**: Reopened` on FAIL; `**Decision**: Closed (finalised in Step 7)` on PASS) on the
       current iteration and `#### Investigation` (or `#### Re-Investigation`) + `#### Fix Implementation`
       on each new `### Iteration {M}` in the bug report.
   - `skills/develop-bug/references/develop-bug-step-0-resolve-bug.md` & `skills/develop-bug/SKILL.md`:
     - Phase 0b offers `"Re-enter verify loop"` (running `reenter-verify-after-finalise.sh`) on a
       Step 7 DoD-gaps halt and `"Grant {k} more verify cycles"` (running `grant-verify-cycles.sh`)
       on a Step 5 verify-loop limit halt.
     - On resume inside Steps 5–6, reconstructs the next verify cycle from the distinct
       `### Verify Cycle {N}` entries in the implementation report and reads `verify_cycle_limit`
       from the lock.
   - `skills/develop-bug/references/develop-bug-step-7-close-bug.md`:
     - Part A gaps halt message names `reenter-verify-after-finalise.sh` for code fixes and
       `advance-pipeline-lock.sh --restore --allow-dod-gaps` for docs-only fixes.
   - `shared/resources/develop-pipeline-resume-contract.md` & `shared/resources/develop-pipeline-pause.md`:
     - Update the two stale lines (`:207`, `:829`) that said `develop-bug` has no grant/re-entry;
       document `verify_cycle_limit`, `verify_cycle_grants`, and `verify_reentry` in the lock schema.

4. **Deterministic iteration-record check (`shared/resources/finalise-preconditions.js`)**:
   - Add `bugIterations(filePath)` and CLI subcommand `bug-iterations --file <bug-file> [--json]`:
     - Parses `## Developer Fix Cycle` and every `### Iteration <N>` subsection inside it.
     - Checks each iteration has:
       1. An `#### Investigation` or `#### Re-Investigation` heading with non-empty, non-placeholder content;
       2. A `#### Fix Implementation` heading with non-empty, non-placeholder content;
       3. A `**Decision**:` line with a non-empty, non-placeholder value (on every iteration that has
          concluded — i.e., every iteration before the last must have a decision such as `Reopened`,
          and the last iteration must have `#### QA Verification` with a `**Decision**:` line).
     - Returns `{ reason: "ok", iterations: N, checked: [...], exitCode: 0 }` or
       `{ reason: "missing", iterations: N, problems: [{ iteration, missing: [...] }], exitCode: 1 }`
       (and `usage` exit 2 / `unreadable` exit 1).
   - Wire `finalise-preconditions.js bug-iterations --file "<BUG_FILE>" --json` into
     `shared/resources/finalise-dod-fix-evidence-prompt.md` Step 4 (so the fix-evidence check runs
     the deterministic check rather than eyeballing headings) and `skills/finalise/SKILL.md` bug-mode
     fix-evidence note.

---

## 4. Scope

### In Scope

✅ `shared/resources/reenter-verify-after-finalise.sh` (new) + `shared/resources/reenter-verify-after-finalise.test.sh` (new, wired into `package.json`)
✅ `shared/resources/grant-verify-cycles.sh` (new) + `shared/resources/grant-verify-cycles.test.sh` (new, wired into `package.json`)
✅ `shared/resources/finalise-preconditions.js` (`bug-iterations` subcommand) + `shared/resources/tests/finalise-bug-iterations.test.mjs` (new, including a full re-entry fixture test)
✅ `skills/develop-bug/SKILL.md`, `skills/develop-bug/references/develop-bug-step-0-resolve-bug.md`, `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`, `skills/develop-bug/references/develop-bug-step-7-close-bug.md`
✅ `shared/resources/develop-pipeline-resume-contract.md`, `shared/resources/develop-pipeline-pause.md`, `shared/resources/finalise-dod-fix-evidence-prompt.md`, `skills/finalise/SKILL.md`
✅ `npm run bundle` + `npm run bundle:check` clean; `CHANGELOG.md` `[Unreleased]` entry citing `(task 361)`

### Out of Scope

❌ Modifying `shared/resources/reenter-qa-after-finalise.sh` or `shared/resources/grant-qa-cycles.sh` (story/task scripts stay untouched)
❌ Changing the default verify-cycle limit of 5
❌ Adding `--grant-cycles` to `advance-pipeline-lock.sh` (owner chose the dedicated sibling script)
❌ Extending `verify_cycle_grants` to `develop-story` / `develop-task` (they already have `grant-qa-cycles.sh`)

---

## 5. Breaking Changes

None — additive only. Existing `develop-story`, `develop-task`, and `develop-bug` flows with no
grant and no re-entry behave identically, with default limit 5.

---

## 6. Implementation Plan

### Phase 1: Re-entry & Grant Shell Helpers + Tests (Risk: Medium)

- [x] Create `shared/resources/reenter-verify-after-finalise.sh`:
  - Pre-write refusals (`lock-present`, `no-snapshot`, `not-a-bug-pipeline`, `not-a-finalise-halt`,
    `no-dod`, `dod-not-gaps`, `git-unreadable`, `uncommitted-fix`, `no-code-moved`).
  - Uses `# bundle-dependency:` for `advance-pipeline-lock.sh` and `ci-tree-equivalence.js`.
  - Measures committed non-docs movement outside `<bug-dir>` since the newest DoD's commit via
    `ci-tree-equivalence.js`.
  - Restores via `advance-pipeline-lock.sh --restore --allow-dod-gaps <bug-dir>`, lowers
    `current_step` to `5`, updates `verify_cycle_limit` (never lowers), writes `verify_reentry`
    atomically.
- [x] Create `shared/resources/reenter-verify-after-finalise.test.sh`:
  - Executed tests in a temp git repo covering happy path (re-entry after code fix lowers 7 → 5,
    records `dod_file` and `verify_cycle_limit`), every refusal reason (`dod-not-gaps`, `no-dod`,
    `not-a-finalise-halt`, `not-a-bug-pipeline`, `uncommitted-fix`, `no-code-moved` on docs-only,
    `lock-present`), and verifying nothing is consumed on refusal.
- [x] Create `shared/resources/grant-verify-cycles.sh`:
  - Validates `<bug-dir>`, `<k>`, `--by <owner>`, optional `--note <text>`, optional `<report>`.
  - Enforces never-lower guard before restore; refuses non-`develop-bug` snapshots.
  - Restores from halt snapshot when lock is absent via `advance-pipeline-lock.sh --restore`.
  - Atomically writes `verify_cycle_limit` and appends `{added, limit, by, at, note?}` to
    `verify_cycle_grants[]`, preserving prior grants across multiple grants.
- [x] Create `shared/resources/grant-verify-cycles.test.sh`:
  - Executed tests covering default limit 5 enforcement (no grant → limit stays 5), granting +2
    cycles (limit 5 → 7, granter recorded), chained second grant (+1 → 8, both grants preserved),
    never-lower refusal, missing/empty `--by` refusal, non-bug snapshot refusal, and restore from
    halt snapshot.
- [x] Wire both `.test.sh` scripts into `package.json` `test:suite`.

### Phase 2: Deterministic Iteration-Record Check in `finalise-preconditions.js` (Risk: Low)

- [x] Add `bugIterations(filePath)` and `bug-iterations --file <bug-file> [--json]` subcommand to
  `shared/resources/finalise-preconditions.js`, exporting `bugIterations` for unit tests.
- [x] Create `shared/resources/tests/finalise-bug-iterations.test.mjs`:
  - Tests a complete multi-iteration re-entry fixture (iterations 1–5 + re-entered iteration 6 +
    owner-granted iteration 7, every iteration with `#### Investigation`/`#### Re-Investigation`,
    `#### Fix Implementation`, and `**Decision**:`) → `reason: "ok"` AND `bugVerdict` → `PASS`.
  - Tests missing `#### Investigation` on a re-entered iteration → `reason: "missing"`, names the
    iteration and `investigation`.
  - Tests missing `**Decision**:` on an iteration → `reason: "missing"`, names the iteration and
    `decision`.
  - Tests placeholder remnants (`{…}`, `[TBD]`) → `reason: "missing"`.
- [x] Wire `finalise-preconditions.js bug-iterations` into
  `shared/resources/finalise-dod-fix-evidence-prompt.md` Step 4 and `skills/finalise/SKILL.md`.

### Phase 3: `develop-bug` Loop, Resume Contract & Lock Schema Docs (Risk: Medium)

- [x] Update `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`:
  - Read `VERIFY_LIMIT` from `.verify_cycle_limit // 5` in the lock; replace hardcoded `5` literals
    with `{VERIFY_LIMIT}`.
  - Format granted cycle headings (`### Verify Cycle {N} — {YYYY-MM-DD} (owner-granted by {owner})`)
    when `N > 5`.
  - Mandate writing `#### QA Verification` (`**Decision**: Reopened` on FAIL) before opening
    `### Iteration {N+1}` with `#### Investigation` (Re-Investigation) + `#### Fix Implementation`,
    and state explicitly that re-entered and granted cycles follow the exact same iteration record
    steps.
  - Update Loop Limit Escalation halt options to name `grant-verify-cycles.sh`.
- [x] Update `skills/develop-bug/references/develop-bug-step-7-close-bug.md`:
  - Part A gaps halt message points code fixes to `reenter-verify-after-finalise.sh` and docs-only
    fixes to `advance-pipeline-lock.sh --restore --allow-dod-gaps`.
- [x] Update `skills/develop-bug/references/develop-bug-step-0-resolve-bug.md` and
  `skills/develop-bug/SKILL.md`:
  - Phase 0b documents the Step 7 DoD-gaps re-entry prompt and Step 5 loop-limit grant prompt,
    invoking the bundled `references/reenter-verify-after-finalise.sh` and
    `references/grant-verify-cycles.sh`.
  - Ensure no consumer project names appear in any shipped skill or `shared/resources/` file.
- [x] Update `shared/resources/develop-pipeline-resume-contract.md` and
  `shared/resources/develop-pipeline-pause.md`:
  - Replace the two stale statements (`:207`, `:829`) that said `develop-bug` has no grant/re-entry.
  - Document `verify_cycle_limit`, `verify_cycle_grants`, and `verify_reentry` in the lock schema.
- [x] Add parity/wiring assertions in `skills/develop-bug/tests/develop-bug.test.js` proving the
  verify loop reads `verify_cycle_limit`, defaults to 5, references both new scripts by bundled
  path, and mandates Investigation + Decision on re-entered cycles.

### Phase 4: Bundle, Regression Verification & CHANGELOG (Risk: Low)

- [x] Run `npm run bundle` and verify `npm run bundle:check` exits 0 (confirming
  `reenter-verify-after-finalise.sh` and `grant-verify-cycles.sh` bundle into
  `skills/develop-bug/references/`, and `reenter-qa-after-finalise.sh` /
  `reenter-qa-refusals-parity.test.mjs` / `qa-loop-lock-fields-parity.test.mjs` remain green).
- [x] Add `CHANGELOG.md` `[Unreleased]` entry citing `(task 361)`.
- [x] Run `npm run ci:fast` (and shellcheck/secrets lint) to verify zero regressions across the full
  suite.

---

## 7. Files Summary

### Files to Create
1. `shared/resources/reenter-verify-after-finalise.sh` — bug DoD-gaps re-entry script
2. `shared/resources/reenter-verify-after-finalise.test.sh` — executed bash tests for bug re-entry
3. `shared/resources/grant-verify-cycles.sh` — bug owner-granted cycle helper
4. `shared/resources/grant-verify-cycles.test.sh` — executed bash tests for cycle grants
5. `shared/resources/tests/finalise-bug-iterations.test.mjs` — executed Node tests for `bug-iterations` including re-entry fixture

### Files to Modify (Core Implementation)
6. `shared/resources/finalise-preconditions.js` — add `bugIterations` / `bug-iterations` subcommand
7. `skills/develop-bug/SKILL.md` — Phase 0b / Steps 5–6 / Step 7 references to new helpers
8. `skills/develop-bug/references/develop-bug-step-0-resolve-bug.md` — Phase 0b re-entry & grant prompts
9. `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md` — lock-driven limit, granted headings, iteration records
10. `skills/develop-bug/references/develop-bug-step-7-close-bug.md` — DoD gaps halt routes to `reenter-verify-after-finalise.sh`
11. `shared/resources/develop-pipeline-resume-contract.md` — update `develop-bug` re-entry/grant bullets
12. `shared/resources/develop-pipeline-pause.md` — document `verify_cycle_limit`, `verify_cycle_grants`, `verify_reentry`
13. `shared/resources/finalise-dod-fix-evidence-prompt.md` — invoke `finalise-preconditions.js bug-iterations`
14. `skills/finalise/SKILL.md` — reference `bug-iterations` in bug-mode fix-evidence check

### Files to Modify (Tests & Packaging)
15. `package.json` — add the two new `.test.sh` scripts to `test:suite`
16. `skills/develop-bug/tests/develop-bug.test.js` — add contract/wiring assertions
17. `CHANGELOG.md` — `[Unreleased]` entry citing `(task 361)`
18. `skills/*/references/*` — regenerated via `npm run bundle` (never hand-edited)

### Explicitly Unchanged
- `shared/resources/reenter-qa-after-finalise.sh`
- `shared/resources/grant-qa-cycles.sh`
- `shared/resources/advance-pipeline-lock.sh`

---

## 8. Testing Strategy

### Executed Unit & Integration Tests
- `bash shared/resources/reenter-verify-after-finalise.test.sh` — temp git repo testing happy-path
  re-entry (step 7 → 5, `verify_reentry` with `dod_file`), refusal on non-gaps DoD (`dod-not-gaps`),
  refusal on docs-only / uncommitted fix / non-bug snapshot, and non-consumption on refusal.
- `bash shared/resources/grant-verify-cycles.test.sh` — temp dir testing default limit 5 (no grant),
  grant raising limit + recording granter (`verify_cycle_grants[]`), chained grants, never-lower
  refusal, empty `--by` refusal, and halt-snapshot restore.
- `command node --test shared/resources/tests/finalise-bug-iterations.test.mjs` — re-entry fixture
  passing both `bugIterations` and `bugVerdict`, plus negative cases (missing `Investigation`,
  missing `Decision`, placeholder remnants).
- `bash shared/resources/reenter-qa-after-finalise.test.sh` &
  `command node --test evals/shared/tests/reenter-qa-refusals-parity.test.mjs evals/shared/tests/qa-loop-lock-fields-parity.test.mjs skills/develop-bug/tests/develop-bug.test.js` —
  regression proof that story/task re-entry and parity guards remain untouched and green.

### Mutation Proofs (recorded in QA)
1. Remove the `dod-not-gaps` check in `reenter-verify-after-finalise.sh` → `reenter-verify-after-finalise.test.sh` goes red.
2. Remove the never-lower or `--by` check in `grant-verify-cycles.sh` → `grant-verify-cycles.test.sh` goes red.
3. Remove the `Decision` or `Investigation` check in `finalise-preconditions.js` `bugIterations` → `finalise-bug-iterations.test.mjs` goes red.

### Suite & Lint
- `npm run bundle:check`, `npm run lint:shell`, `npm run lint:secrets`, `npm run ci:fast`.

---

## 9. Success Criteria

### Functional
- [x] A bug run whose `/finalise --bug` returns gaps can re-enter the verify loop through
      `reenter-verify-after-finalise.sh`, lowering `current_step` from 7 to 5 and recording
      `verify_reentry` (including `dod_file`). The script refuses when the newest DoD is not a gaps
      verdict (`dod-not-gaps`) or when no non-docs code moved (`no-code-moved`). Executed tests in
      `shared/resources/reenter-verify-after-finalise.test.sh` prove both.
- [x] `shared/resources/reenter-qa-after-finalise.sh` is unchanged (`git diff` empty on that file),
      and its existing tests (`reenter-qa-after-finalise.test.sh`,
      `reenter-qa-refusals-parity.test.mjs`) stay green.
- [x] `grant-verify-cycles.sh` raises `verify_cycle_limit` in the lock and records the granter in
      `verify_cycle_grants[]`, surviving compaction/resume. The verify loop reads `verify_cycle_limit`
      from the lock, stamps granted cycle headings with `(owner-granted by <owner>)`, and HALTs once
      the new limit is reached. Executed tests in `shared/resources/grant-verify-cycles.test.sh` and
      `skills/develop-bug/tests/develop-bug.test.js` prove this.
- [x] Without a grant, `verify_cycle_limit` defaults to 5 and the loop still HALTs at cycle 5. An
      executed test proves this.
- [x] `develop-bug-step-5-6-verify-loop.md` requires every re-entered and granted cycle to write its
      bug-report iteration with `Investigation` (or `Re-Investigation`), `Fix Implementation`, and
      `Decision` lines; `finalise-preconditions.js bug-iterations` passes on a re-entry fixture and
      fails when `Investigation` or `Decision` is absent (proved by
      `shared/resources/tests/finalise-bug-iterations.test.mjs`).

### Code Quality & Packaging
- [x] `npm run bundle:check`, `npm run lint:shell`, `npm run lint:secrets`, and `npm run ci:fast`
      are all green.
- [x] All three mutation proofs in § 8 turn their named test red and are recorded in the QA report.
- [x] `CHANGELOG.md` `[Unreleased]` cites `(task 361)`.

---

## 10. Risk Assessment

### High Risk Areas
None.

### Medium Risk Areas
1. **Parity tests on `develop-pipeline-resume-contract.md` and `develop-pipeline-pause.md`.**
   - *Risk:* Editing the resume contract or lock schema could inadvertently break regex assertions in
     `reenter-qa-refusals-parity.test.mjs` or `qa-loop-lock-fields-parity.test.mjs`.
   - *Mitigation:* Keep all `reenter-qa-refusals` markers and story/task field spellings untouched;
     add bug re-entry/grant prose in dedicated paragraphs; run both parity suites in every cycle.
2. **Code-movement baseline without a gate file.**
   - *Risk:* If a DoD file was not committed (untracked) or the branch was squashed/rebased,
     `git log -1 --format=%H -- "$DOD"` may return empty.
   - *Mitigation:* Fail closed toward allowing re-entry (count as moved, matching
     `reenter-qa-after-finalise.sh`'s rule for missing/non-ancestor `head:`), never silently routing
     a code fix back to Step 7.
3. **Consumer names leaking into shipped skills (`task.220` guard).**
   - *Risk:* Copying motivation text from this task into `SKILL.md` or `shared/resources/`.
   - *Mitigation:* Refer only to "a consumer bug run" in shipped prose; `npm run ci:fast` runs the
     consumer-name guard.

### Low Risk Areas
1. **Shell portability (bash 3.2 / zsh / shellcheck).**
   - *Mitigation:* Follow existing `shared/resources/*.sh` conventions (`set -uo pipefail`, `mktemp`,
     `jq`, `npm run lint:shell`).

---

## 11. Rollback Plan

### Immediate Rollback (< 30 minutes)
- **Triggers:** Regression in `develop-story` / `develop-task` resume parity tests, or `develop-bug`
  verify-loop failure on normal (non-granted, non-re-entered) runs.
- **Steps:** `git revert` the task's merge commit on `develop`, run `npm run bundle`, and push.
- **Validation:** `npm run ci:fast` and `npm run bundle:check` green.

### Partial Rollback
- Phase 2 (`bug-iterations` in `finalise-preconditions.js`) is independent of Phase 1 (the two shell
  helpers) and can be reverted alone if needed.

---

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|---|---|---|---|
| 2026-12-09 | 1.0 | Initial draft — cut from consumer bug.199 hand-run recovery | create-task |
| 2026-12-12 | 1.1 | Review: NEEDS REVISION (4/10) — missing required sections (Implementation Plan, Files Summary, Testing Strategy, Risk Assessment, Rollback Plan) and 3 open architectural decisions (`task.361.review.1.develop-bug-reenter-after-dod-gaps.md`); status kept Draft | review-task |
| 2026-12-12 | 1.2 | Review passed (9/10) — incorporated owner decisions (dedicated `reenter-verify-after-finalise.sh`, dedicated `grant-verify-cycles.sh`, deterministic `bug-iterations` check in `finalise-preconditions.js`), added full 11-section technical plan, files summary, testing strategy, risks, and rollback plan (`task.361.review.2.develop-bug-reenter-after-dod-gaps.md`) | review-task |
| 2026-12-12 |  | Status → ready-for-development | review-task |
| 2026-12-12 |  | Implemented — 19 authored files + 13 bundled copies, 34 new tests | develop |
| 2026-12-12 | 2.0 | Accepted — DoD verified (6/6 CI green on PR #1070, Gate 1 PASS 96/100, 3/3 mutation proofs killed) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

- [x] Phase 1: Re-entry & Grant Shell Helpers + Tests
- [x] Phase 2: Deterministic Iteration-Record Check in `finalise-preconditions.js`
- [x] Phase 3: `develop-bug` Loop, Resume Contract & Lock Schema Docs
- [x] Phase 4: Bundle, Regression Verification & CHANGELOG
