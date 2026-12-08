---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'High'
created: '2026-12-08'
related: 'none — cross-cutting (no single owner)'
description: 'Repo-wide git calls in tests, evals and scripts cap their output at Node''s 1 MiB default maxBuffer, so CI fails with ENOBUFS once git ls-files passes 1 MiB'
github_issue: 1046
---

**Bug ID**: bug.26.git-output-default-maxbuffer
**GitHub**: [#1046](https://github.com/Gamaroff/agent-skills/issues/1046)
**Related**: None — cross-cutting bug (no single owner)
**Status**: ✅ Closed
**Priority**: High
**Severity**: Major
**Created**: 2026-12-08
**Assigned To**: Unassigned
**QA Engineer**: develop-next (task.357 finalise, CI reading 2)

---

## Bug Description

**Summary**: Test, eval and script files call `execFileSync`/`spawnSync("git", …)` with no `maxBuffer`. Node caps a child's output at 1 MiB (1,048,576 bytes) by default. The repository's `git ls-files` output is now within about 2 KB of that limit, and once it crosses, these calls throw `spawnSync git ENOBUFS` and the CI `test` lane goes red.

**Expected Behavior**: Every git call whose output grows with the repository sets an explicit, large `maxBuffer` (or streams), so test results do not depend on the size of the tracked tree.

**Actual Behavior**: When the tracked-file list passes 1 MiB, six tests in four files fail with `spawnSync git ENOBUFS`.

**Impact**: Any commit that adds tracked paths can turn CI red whatever its content. It already happened to task.357: its docs-only acceptance commit (811ddfe6e) crossed the limit by 101 bytes, CI reading 2 failed, and `/finalise` halted with `ci-not-green-on-acceptance-head`. develop measures 1,046,458 bytes, so the next few commits there will hit it too.

---

## Reproduction Steps

**Environment**: Node 26 (local), GitHub Actions `test` workflow (hosted runner); any OS.

**Steps to Reproduce**:

1. Check out a tree whose `git ls-files | wc -c` exceeds 1,048,576 — for example `feature/task.357.finalise-merged-pr-ci-and-body-rung` at 811ddfe6e (1,048,677 bytes).
2. Run `command node --test tests/bundled-links.test.js`.
3. Observe `Error: spawnSync git ENOBUFS`.

**Frequency**: Always (above the threshold)
**Reproducible**: Yes — reproduced locally on 2026-12-08 at 811ddfe6e's tree.

---

## Evidence

**Screenshots/Videos/Test Output**: GitHub Actions run 48033621245 (`test`, PR #1045, head 811ddfe6e):

```
not ok 8468 - non-vacuity floor: the walk visited a corpus, not nothing
not ok 8469 - every relative link under skills/** and shared/resources/** resolves to a tracked file
not ok 281 - tests/ci-tool-skips.test.js
not ok 8692 - population — every shipped source is clean or allowlisted with a reason
not ok 8693 - non-vacuity — the population is large and the scan sees the shapes it exists for
not ok 340 - tests/test-runner-reach.test.js
# fail 6
```

**Logs and Stack Traces**:

```
error: 'spawnSync git ENOBUFS'
code: 'ENOBUFS'
  execFileSync (node:child_process:945:15)
  gitLsFiles (tests/bundled-links.test.js:54:10)
...
  population (tests/orchestration-instrument-reads.test.js:118:17)
```

Tracked-file list size (`git ls-files | wc -c`): develop 1,046,458; 6cc9d6581 (green) 1,047,900; 811ddfe6e (red) 1,048,677.

**Related Files**: known failing sites — `tests/bundled-links.test.js:54`, `tests/orchestration-instrument-reads.test.js:118`, `tests/ci-tool-skips.test.js:33`, `tests/test-runner-reach.test.js:48`. Other candidate sites (same shape, not yet failing): found by

```bash
git grep -nE '(execFileSync|spawnSync|execSync)\(\s*["'"'"']git' -- '*.js' '*.mjs' '*.cjs' | grep -v '/references/'
```

which lists about 25 calls in `tests/`, `evals/`, `scripts/` and `shared/resources/tests/`. Each hit must be read: a call that already sets `maxBuffer` is not affected.

---

## Scope & Impact

**Reference**: test suites, evals and scripts across the repository; the guard `shared/resources/tests/git-output-bounded.test.mjs` (task 351).

**How It Failed**: task 351 fixed this defect class in `shared/resources/*.js` and added a guard that scans for unbounded git calls. The guard's population is `readdirSync(shared/resources)` — top level only — so `tests/`, `evals/`, `scripts/` and `shared/resources/tests/` were never scanned and kept the defect. No single story or task owns those directories, which is why this is a general bug.

**Fix direction**: widen the guard's population to every tracked `.js`/`.mjs`/`.cjs` file (excluding generated `references/` copies), listed through `git ls-files` with its own `maxBuffer`; calibrate it on the four known sites before fixing them; then add `maxBuffer` to every flagged call.

**Out of scope**: non-git child processes whose output also grows with the repository (`grep`, `find`, `rg`) have the same exposure. Note them; do not widen this fix to cover them.

**Related**: observation #238; task.357 HALT `ci-not-green-on-acceptance-head` (PR #1045).

---

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-08
**Developer**: develop-bug (develop-next)

**Reproduction**: `command node --test tests/bundled-links.test.js` on the task.357 tree at 811ddfe6e (`git ls-files` = 1,048,677 bytes) → `Error: spawnSync git ENOBUFS`, the same failure CI run 48033621245 showed.

**Root Cause Analysis**: Root-cause localisation ran in-line rather than through an Explore subagent, because the stack traces named the lines. `tests/bundled-links.test.js:54` calls `execFileSync("git", ["ls-files", …], { cwd, encoding })` with no `maxBuffer`, so Node's 1 MiB default applies. Task 351 fixed the same class in `shared/resources/*.js` and added the guard `shared/resources/tests/git-output-bounded.test.mjs`. Its population was `readdirSync(shared/resources)`, top level only, so it never read `tests/`, `evals/`, `scripts/`, `shared/resources/tests/`, `skills/*/tests|scripts/` or `docs/examples/`.

Widened to every tracked `.js`/`.mjs`/`.cjs` source, the guard reports **144 unbounded git calls**, including all four CI failures (`tests/bundled-links.test.js:54`, `tests/ci-tool-skips.test.js:33`, `tests/orchestration-instrument-reads.test.js:118`, `tests/test-runner-reach.test.js:48`). About half are helper wrappers whose arguments the scanner cannot see, and such a wrapper can run a repo-wide command.

**Proposed Fix**:
1. Widen the guard's population to every tracked script. Exclude only bundled copies, meaning a `references/` file with a `shared/resources/` source; loop-supervisor's hand-written `references/` sources stay in.
2. Add `maxBuffer` to every flagged call.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-08

**Root Cause**: The 144 git calls outside the top level of `shared/resources/` had no `maxBuffer`, so each one was capped at Node's 1 MiB default. The guard task 351 added scanned only that top level, so none of them was ever flagged.

**Fix Description**:

- Every git call the widened guard flags now sets `maxBuffer: 256 * 1024 * 1024` (`256 * ONE_MIB` in the guard itself). Where the options came from a variable, the new key goes first and the caller's values still win.
- The guard also caught the async `gitAsync` helper's `execFile` in `shared/resources/tests/lib/executed-prose.mjs`. Async `execFile` has the same 1 MiB default and kills the child when output exceeds it, so that call is bounded too.
- `git-output-bounded.test.mjs` now scans every tracked `.js`/`.mjs`/`.cjs` source. The file list comes from `git ls-files` with its own `maxBuffer`. It skips:
  - bundled copies only, meaning a `skills/*/references/<tail>` that has a `shared/resources/<tail>` source. loop-supervisor's hand-written `references/` sources are still scanned.
  - one named file, the guard itself, whose fixtures are unbounded on purpose. That exclusion is in `NOT_SCANNED` with a reason, and a test checks that every entry names a tracked file and gives a reason.
- The guard has non-vacuity floors: more than 400 files, and at least one under each of `tests/`, `evals/`, `scripts/`, `shared/resources/tests/` and `skills/loop-supervisor/references/`.
- No other change. The edits only add the key; some single-line option objects were wrapped onto several lines to fit it.
- **Added in verify cycle 1, from code-review findings CR-1 and CR-2:**
  - **Wrapper definitions bounded.** These run git with a variable command, which the guard cannot see: `EXEC_OPTS` in `ci-tree-equivalence.js` and `finalise-delta.js`, the `git` helper in `finding-anchors.js`, `makeExec` in `tick-in-pr.js`, and the test helpers in `doc-link-branch.test.mjs`, `push-policy.test.mjs`, `doc-link-branch-sites-execute.test.js`, `bundle-citation.test.js` and `release-ci-gate.test.js`.
  - **Matched-call floor.** The guard now asserts that it recognises more than 200 direct git calls across the tree (274 when the floor was set). A matcher that stops seeing real calls goes red. This was mutation-proven: breaking the pattern left 24 matches and the test failed.
- **Scope of the guard, stated plainly:** it checks direct `execFileSync`/`spawnSync`/`execFile`/`spawn("git", …)` calls and the shell form. A git call routed through a wrapper whose command is a variable is not checked. That population, about 189 sync spawns of a non-literal command, is observation #239's follow-up.

**Files Modified**:

- `shared/resources/tests/git-output-bounded.test.mjs`: widened population, `NOT_SCANNED`, floors. This is the regression test.
- About 100 test, eval, script and example files across `tests/`, `evals/`, `scripts/`, `shared/resources/tests/` (including `lib/executed-prose.mjs` and two `fixtures/security-probe/` scripts), `skills/*/tests/`, `skills/*/scripts/`, `skills/loop-supervisor/references/adapters.js` and `docs/examples/ci/`. Each file only gains `maxBuffer` at its flagged git calls.
- Bundled `references/` copies refreshed by `npm run bundle`.
- `CHANGELOG.md`: a `### Fixed` entry.
- Cycle 1: `shared/resources/{ci-tree-equivalence,finalise-delta,finding-anchors,tick-in-pr}.js`, two `shared/resources/tests/` helpers and three `tests/` helpers (wrapper definitions).

**Testing**:

- **Guard calibrated before the fix.** The widened guard went red with 144 offenders, including all four CI failures (`tests/bundled-links.test.js:54`, `tests/ci-tool-skips.test.js:33`, `tests/orchestration-instrument-reads.test.js:118`, `tests/test-runner-reach.test.js:48`). After the fix: 8 pass, 0 fail.
- **Mutation-proven.** Removing `maxBuffer` from `tests/bundled-links.test.js:54` turned the guard red, and it named that exact line. Restoring it turned the guard green.
- **Behaviour on an oversized tree.** On a worktree at 811ddfe6e (task.357, `git ls-files` 1,048,777 bytes with this diff applied), the four files that failed with ENOBUFS in CI run 48033621245 now pass, 0 fail each. Before the fix the same tree failed `tests/bundled-links.test.js` with ENOBUFS.
- **Every touched test file was run.** All pass with 0 fail. `security-probe.test.mjs` passes 352 tests and exercises the two edited fixtures.
- `npm run bundle:check`: 129 skills, 0 problems. `tests/bundle-comment-origin.test.js`: 6 pass after two comment-only `shared/resources/` literals in the guard were reworded.
- **Importer audit (obs #36): not applicable.** The fix widens no parser's accepted input; it only raises a buffer limit.

**Verification Steps for QA**:

1. Run `command node --test shared/resources/tests/git-output-bounded.test.mjs` and expect 0 fail.
2. Delete any one `maxBuffer` added by this fix and re-run. The guard must name that line.
3. On any tree whose `git ls-files | wc -c` exceeds 1,048,576, run the four files above and expect no ENOBUFS.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-08
**Verified by**: develop-bug

**Verification Result**: ✅ Fixed

**Notes**: Regression test `shared/resources/tests/git-output-bounded.test.mjs` passes. It failed before the fix with 144 offenders, and mutation proof at `tests/bundled-links.test.js:54` turns it red. The full `ci:fast` suite ran on .249 against the task.357 tree, whose `git ls-files` output is 1,048,677 bytes (over 1 MiB): no ENOBUFS anywhere. Its one failure was this guard tripping the relationship-assertion lint, fixed in cycle 1. Hosted CI is green on `b64f6a3de`. Code review: no blocking findings across 2 cycles. The guard's remaining blind spot (git calls through a wrapper whose command is a variable) is filed as observation #239. The reported failure no longer reproduces.

**Decision**: Closed (finalised in Step 7)

---

## Status History

| Date       | Status | Changed By  | Notes                                                    |
| ---------- | ------ | ----------- | -------------------------------------------------------- |
| 2026-12-08 | New    | develop-next | Bug created from task.357 CI reading 2 failure (run 48033621245) |
| 2026-12-08 | New | ensure-bug-github-issue | GitHub issue created (#1046) |
| 2026-12-08 | In Progress | develop-bug | Reproduced; investigation started |
| 2026-12-08 | Ready for QA | develop-bug | Fix implemented + regression test (guard widened, 144 calls bounded) |
| 2026-12-08 | Reopened | develop-bug | Verify cycle 1 FAIL: the new guard tripped the relationship-assertion lint; code review CR-1/CR-2 applied |
| 2026-12-08 | Ready for QA | develop-bug | Fix verified — bug scenario gone (verify cycle 2 PASS) |
| 2026-12-08 | Ready for QA | finalise | DoD verified — bug.26.dod.1.git-output-default-maxbuffer.md |
| 2026-12-08 | Closed | develop-bug | Fix verified and accepted |

---

## Resolution Summary

**Final Status**: Closed — Fixed
**Total Iterations**: 1 (one Developer Fix Cycle iteration; two verify cycles: FAIL → PASS)
**Time to Resolution**: same day (2026-12-08)
**Final Fix Details**: Node's `execFileSync`/`spawnSync`/`execFile` cap a child's output at 1 MiB unless the call sets `maxBuffer`. This repository's `git ls-files` output had grown to within 2 KB of that limit, so any branch that added files failed CI with ENOBUFS. The fix sets `maxBuffer: 256 MiB` on every direct git call in the tracked tree and on the wrapper definitions that run git. It also widens `git-output-bounded.test.mjs` from the top level of `shared/resources/` to every tracked script, with floors on files scanned and calls matched. DoD: `bug.26.dod.1.git-output-default-maxbuffer.md`.
**Lessons Learned**: A guard scoped to where the defect was first seen misses the same defect one directory over. Scope a guard to the population that can carry the defect, and give it a non-vacuity floor. Two follow-ups are open:
- git calls through wrappers whose command is a variable are still unguarded (observation #239);
- `/finalise --bug` 6a does not stage the bug registry mirror (observation #240).
