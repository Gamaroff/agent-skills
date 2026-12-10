---
id: task.358
title: "Bounded spawn helper for wrapper-routed child processes"
type: task
description: "Add one bounded synchronous spawn helper to shared/resources/, move every wrapper whose command is a variable onto it, and widen the git-output-bounded guard so a sync spawn of a non-literal command outside the helper fails CI unless its category is exempt with a reason."
tags: [review-code, observation, maxbuffer, guard, child-process]
category: testing
status: accepted
priority: Medium
created: 2026-12-08
updated: 2026-12-10
assignee:
estimated_effort_hours: 16
github_issue: 1048
pr_number: 1052
completed_date: 2026-12-10
---

# Technical Task: Bounded spawn helper for wrapper-routed child processes

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.358.review.1.bounded-spawn-helper.md` implemented 2026-12-08
**GitHub Issue**: [#1048](https://github.com/Gamaroff/agent-skills/issues/1048)

---

## 1. Overview

Bug 26 bounded every **direct** git call in the tracked tree. Its guard,
`shared/resources/tests/git-output-bounded.test.mjs`, recognises a call only when the literal
`"git"` is the first argument. A git call that goes through a wrapper whose command is a variable
(`makeExec`, an injected `exec = execFileSync`, a test helper `sh(cmd, args)`) is invisible to it.
Bug 26 bounded the wrappers it found by hand, and nothing stops the next one.

This task adds **one bounded sync spawn helper**, moves the wrapper definitions onto it, and widens
the guard: a sync spawn whose command is not a string literal must either be the helper, set
`maxBuffer`, or belong to a category exempted with a reason.

**Scope**: a new `shared/resources/bounded-spawn.js`, the wrapper definitions listed in § 7, the
guard in `shared/resources/tests/git-output-bounded.test.mjs`, bundled copies, CHANGELOG.

**Origin**: observation #239 (filed during bug 26, PR #1047). Owner decision 2026-12-08: the
bounded-helper shape, not a static rule alone and not a runtime check.

---

## 2. Motivation

### Current Problems

1. **The guard is keyed on the call's spelling, not on what it does.** It matches
   `execFileSync|spawnSync|execFile|spawn` with a literal `"git"` first argument, plus the shell
   form (`ARGV_CALL` / `SHELL_CALL` in `git-output-bounded.test.mjs`). A wrapper whose command is a
   parameter is never matched, and the guard's own header says so ("NOT covered: a git call routed
   through a wrapper whose command is a variable").
2. **The real regression was in exactly that blind spot.** `tick-in-pr.js`'s `makeExec` ran
   `spawnSync(cmd, args, { cwd, env, encoding: "utf8" })` with no `maxBuffer` until bug 26's cycle 1
   (`git show 62ddca428^:shared/resources/tick-in-pr.js`, line 124). The widened guard passed on it.
3. **Wrapper bounding is by hand and by memory.** Bug 26's cycle 1 bounded nine wrapper definitions
   that a code reviewer happened to find (bug 26 report, "Wrapper definitions bounded"). Nothing
   enumerates the population, so a new wrapper is unbounded by default.
4. **The exposure is not git-only.** Any child process whose output grows with the repository
   (`find`, `grep -r`, a node CLI printing a listing) hits the same 1 MiB default.

### Benefits of a single bounded helper

1. **One definition of the bound.** A wrapper calls the helper instead of restating `maxBuffer`.
2. **The guard can name the population.** "A sync spawn of a non-literal command outside the
   helper" is something a scanner can enumerate; "a git call behind a variable" is not.
3. **New wrappers are bounded by default**, because the guard turns one red until it uses the
   helper or states an exemption.
4. **The blind spot the guard's header admits to is closed**, and the header is rewritten to state
   only what remains out of scope.

---

## 3. Technical Background

### Current Architecture

- **The guard.** `shared/resources/tests/git-output-bounded.test.mjs` exports
  `unboundedGitCalls(src)` and `directGitCallCount(src)`. `ARGV_CALL` is
  `/\b(execFileSync|spawnSync|execFile|spawn)\(\s*["']git["']\s*,/`; `SHELL_CALL` is
  `/\b(execSync|exec)\(\s*[`"']git\s/`. `callText(src, open)` returns the balanced call text, and a
  call passes when that text contains `maxBuffer` or its first argv element is in `BOUNDED`. The
  population is every tracked `*.js`/`*.mjs`/`*.cjs` minus bundled copies (`isBundledCopy`) and
  `NOT_SCANNED`. Floors: more than 400 files and more than 200 matched direct calls.
- **Wrapper definitions with a variable command** (each grepped 2026-12-08):
  - `shared/resources/tick-in-pr.js:122` *(`function makeExec(cwd, env = process.env)`)* — bounded by bug 26.
  - `shared/resources/gh-stage.js:264` *(`function makeExec(execImpl)`)* — not named in obs #239; in scope.
  - injected `exec = execFileSync` defaults: `shared/resources/ci-tree-equivalence.js:1376` and `:1570`,
    `shared/resources/finalise-delta.js:352`, `shared/resources/finding-anchors.js:229`, `:257`, `:322`.
    Their callers pass a module-level options constant (`EXEC_OPTS` at `ci-tree-equivalence.js:1010`,
    `finalise-delta.js:52`) that bug 26 bounded.
  - test helpers: `shared/resources/tests/doc-link-branch.test.mjs:325` *(`function sh(cmd, args, opts)`)*,
    `shared/resources/tests/push-policy.test.mjs:51` *(`function run(cmd, args, …)`)*,
    `tests/doc-link-branch-sites-execute.test.js:46` *(`function sh(cmd, args, opts = {})`)*,
    `tests/release-ci-gate.test.js:59` *(`function sh(cmd, args, cwd)`)*.
- **Existing option constants (second mechanism check, obs #103).** Eight modules define their own
  bounded options object: `GIT_EXEC_OPTS` in `bb-auth.js:10`, `gh-stage.js:51`, `jira-sync.js:63`,
  `pr-inline-comment.js:58`, `tracker-comment.js:78`, `tracker-issue.js:80`, `tracker-workflow.js:40`,
  and `EXEC_OPTS` in `ci-tree-equivalence.js:1010` / `finalise-delta.js:52`. The helper **sits
  beside** them: they serve direct literal-`"git"` calls, which the existing guard already holds,
  and folding them in is churn with no defect behind it. The helper exports its bound so a later
  task can fold them in (out of scope, § 4).

### The population to measure (definition, not a count — obs #117)

A **non-literal sync spawn** is a match of `\b(execFileSync|spawnSync|execSync)\(\s*X` where `X`
does not start with a quote or backtick, outside a comment line, in the guard's population. It is
**unbounded** when its `callText` contains no `maxBuffer`. Measured with a scratch copy of the
guard's scanner (2026-12-08); the test records the live number, this document does not. At that
measurement the command argument fell into three classes:

| Class | Command argument spelled as | Treatment in this task |
|---|---|---|
| node CLI | `process.execPath` | exempt by category, with a reason (§ 6 Phase 3) |
| shell snippet | `shell`, `sh`, `bash`, `BASH`, `ZSH`, `binFor(sh…)` | exempt by category, with a reason |
| wrapper / other | `cmd`, `c`, `argv[0]`, `cmd.argv[0]`, `bin`, `gh`, `...a`, `l.command`, `stopCmd`, `python`, `path.join(…bin…)` | migrate to the helper, set `maxBuffer`, or allowlist the file:line with a reason |

Witnesses for the third class (one per member, obs #124): `shared/resources/finalise-rerun-at-head.js:1121`,
`shared/resources/handover-verify.js:126`, `shared/resources/security-probe.mjs:1348`,
`skills/loop-supervisor/scripts/run-loop.mjs:633` and `:1054`,
`skills/tracker-reconcile/scripts/tracker-reconcile.js:240` and `:369`,
`evals/develop-story/protocol/install-hooks-behavior.test.mjs:208`,
`evals/shared/lib/bundled-parity.mjs:54`, `evals/shared/tests/lint-secrets.test.mjs:210`,
`evals/shared/tests/lint-shell-absent-binary.test.mjs:78`,
`shared/resources/tests/ci-tree-equivalence.test.mjs` (`:133`, `:1012`, `:1037`, `:1107`, `:1147`,
`:3438`, `:3572`, `:3752`), `shared/resources/tests/finding-anchors.test.mjs:1050`,
`shared/resources/tests/security-probe.test.mjs` (`:1490`, `:1500`, `:1513`, `:1521`, `:1743`, `:9540`).
Line numbers decay; the identifiers in § 7 and the guard's own list are the durable form.

**Not in the population, stated so nobody assumes otherwise:** async `spawn` streams and has no
buffer; async `exec`/`execFile` do buffer (1 MiB default) but are not matched by this definition.
Callers of an injected `exec("git", …)` are not matched either: they are held by the default
(`exec = execFileSync` plus a bounded options constant) and, after Phase 2, by the helper.

### Target Architecture

- `shared/resources/bounded-spawn.js` exports `MAX_BUFFER` (256 MiB, the value bug 26 used) and
  `boundedSpawnSync(cmd, args, opts)` / `boundedExecFileSync(cmd, args, opts)`: each passes the
  caller's options with `maxBuffer: opts.maxBuffer ?? MAX_BUFFER` written **after** the spread, so a
  caller that sets a bound still wins and a caller that sets none — including one that forwards
  `maxBuffer: undefined` — gets the bound. A plain `{ maxBuffer: MAX_BUFFER, ...opts }` would not:
  a spread copies an explicit `undefined`
  (`command node -e 'console.log({maxBuffer:5,...{maxBuffer:undefined}})'` → `{ maxBuffer: undefined }`),
  and Node reads an explicit `undefined` as no limit at all — on Node 26, `spawnSync` of a 1.1 MB
  child with `{ maxBuffer: undefined }` returns all of it — so the bound would vanish. (Corrected at
  develop: the review said Node falls back to its 1 MiB default; measured, it does not.)
- Every wrapper in the third class calls the helper (or sets `maxBuffer` where a helper call would
  be awkward, with a one-line reason).
- The guard gains `unboundedVariableSpawns(src)` with a category table (`EXEMPT_COMMANDS`, each with
  a reason) and a per-site allowlist (`VARIABLE_SPAWN_ALLOWLIST`, `file` → reason). It is calibrated
  on the pre-bug-26 `makeExec` before it is trusted.

### Important Clarifications

- **Why this is not the approach the handoff ruled out.** The handoff for this work rules out "a
  regex for variable-command spawns" because source text cannot tell git from any other command.
  This task does not try to: it flags **every** non-literal sync spawn regardless of what it runs,
  and exempts by command category with a reason. Bug 26's review declined that scan **for bug 26's
  scope** (CR-1 remainder, filed as #239), not as an approach. The owner chose this shape on
  2026-12-08.
- **Why `process.execPath` is exempt.** A node CLI in this repository prints a JSON payload or a
  short report, not a listing that grows with the tree. Where one does print a listing, the CLI's
  own git read is the thing to bound, and the existing guard already holds that read. The exemption
  reason says this, and a node CLI that prints a listing is named as a risk (§ 10).

---

## 4. Scope

### In Scope

✅ `shared/resources/bounded-spawn.js` (new) and its unit test
✅ Moving `makeExec` in `tick-in-pr.js` and `gh-stage.js`, and the four test helpers named in § 3, onto the helper
✅ Every third-class site in § 3: migrate, set `maxBuffer`, or allowlist with a reason
✅ Widening `git-output-bounded.test.mjs`: the variable-spawn scan, the category table, the allowlist, calibration, floors
✅ Rewriting the guard header's "NOT covered" paragraph to what remains out of scope
✅ `npm run bundle` for any skill that bundles a changed `shared/resources/` file; CHANGELOG

### Out of Scope

❌ Folding the eight `GIT_EXEC_OPTS` / `EXEC_OPTS` constants into the helper — no defect behind it; a later cleanup
❌ Async `exec` / `execFile` — a different call shape; add a follow-up observation if the scan finds one unbounded with a growing output
❌ A runtime check (running suites against a >1 MiB index) — the owner chose the helper shape
❌ Changing the bound's value (256 MiB)

---

## 5. Breaking Changes

None — API stable. The helper is new; the migrated wrappers keep their signatures and return
shapes. A consumer that copies a bundled script gets the helper bundled beside it (`references/`).

---

## 6. Implementation Plan

> Detailed implementation guide: [task.358.plan.bounded-spawn-helper.md](task.358.plan.bounded-spawn-helper.md)

### Phase 1: The helper (primitive)

**Risk**: Low · **Files**: `shared/resources/bounded-spawn.js`, `shared/resources/tests/bounded-spawn.test.mjs`

- [x] Add `bounded-spawn.js` exporting `MAX_BUFFER`, `boundedSpawnSync`, `boundedExecFileSync` (CommonJS, so `.js` and `.mjs` callers can both use it)
- [x] Test: a child printing more than 1 MiB succeeds through each export; the same child through bare `spawnSync` fails `ENOBUFS` (premise case)
- [x] Test: a caller's own `maxBuffer` is kept, not overwritten
- [x] Test: a caller passing `{ maxBuffer: undefined }` still gets `MAX_BUFFER` (asserted on `withBound`'s options, not by a spawn: Node reads an explicit `undefined` as no limit, so the oversized child succeeds either way — corrected at develop)

### Phase 2: Migrate the wrappers

**Risk**: Medium · **Depends on**: Phase 1

- [x] `tick-in-pr.js` `makeExec` and `gh-stage.js` `makeExec` call the helper
- [x] The four test helpers (`doc-link-branch.test.mjs`, `push-policy.test.mjs`, `doc-link-branch-sites-execute.test.js`, `release-ci-gate.test.js`) call the helper
- [x] Each third-class site in § 3: migrate, or set `maxBuffer`, or allowlist in Phase 3 with a reason
- [x] `npm run bundle`; `npm run bundle:check` clean. Migrating a `shared/resources/` script or a skill
      script (`run-loop.mjs` in `loop-supervisor`, `tracker-reconcile.js`) onto the helper adds
      `bounded-spawn.js` to that skill's `references/`; commit the copies

### Phase 3: Widen the guard

**Risk**: Medium · **Depends on**: Phase 2

- [x] Add `unboundedVariableSpawns(src)` over the § 3 definition, reusing `callText` and `onCommentLine`
- [x] `EXEMPT_COMMANDS`: node CLI (`process.execPath`) and shell-snippet runners, each with a reason
- [x] `VARIABLE_SPAWN_ALLOWLIST` keyed by file, each entry with a reason of more than 20 characters; a test that every entry names a tracked file
- [x] Calibration: the scan flags `makeExec` as it was at `62ddca428^` (line 124) and passes it as it is now
- [x] Non-vacuity floor on matched non-literal spawns (set below the live count, with the date and count in a comment, as the direct-call floor does)
- [x] Rewrite the header's "NOT covered" paragraph

### Phase 4: Docs

**Risk**: Low

- [x] CHANGELOG `[Unreleased]` entry citing (task 358)
- [x] Bug 26 report's "Scope of the guard" line is history; no edit. The guard header is the live statement.

---

## 7. Files Summary

### Files to Create
1. ✅ `shared/resources/bounded-spawn.js` — the helper
2. ✅ `shared/resources/tests/bounded-spawn.test.mjs` — its behaviour tests

### Files to Modify (Core Implementation)
3. ✅ `shared/resources/tick-in-pr.js` — `makeExec`
4. ✅ `shared/resources/gh-stage.js` — `makeExec`
5. ✅ `shared/resources/finalise-rerun-at-head.js`, `shared/resources/handover-verify.js`, `shared/resources/security-probe.mjs` — third-class sites
6. ✅ `skills/loop-supervisor/scripts/run-loop.mjs`, `skills/tracker-reconcile/scripts/tracker-reconcile.js` — third-class sites

### Files to Modify (Tests)
7. ✅ `shared/resources/tests/git-output-bounded.test.mjs` — the guard
8. ✅ `shared/resources/tests/doc-link-branch.test.mjs`, `shared/resources/tests/push-policy.test.mjs`, `tests/doc-link-branch-sites-execute.test.js`, `tests/release-ci-gate.test.js` — helpers
9. ✅ `shared/resources/tests/ci-tree-equivalence.test.mjs`, `shared/resources/tests/finding-anchors.test.mjs`, `shared/resources/tests/security-probe.test.mjs`, `evals/develop-story/protocol/install-hooks-behavior.test.mjs`, `evals/shared/lib/bundled-parity.mjs`, `evals/shared/tests/lint-secrets.test.mjs`, `evals/shared/tests/lint-shell-absent-binary.test.mjs` — third-class sites (migrate or allowlist)

### Files to Modify (Documentation)
10. ✅ `CHANGELOG.md`
11. ✅ bundled `skills/*/references/` copies — regenerated by `npm run bundle`, never hand-edited

The site list above comes from the § 3 measurement, not from recall. The implementer re-runs the
scan in Phase 3 and treats any site it finds that is not listed here as in scope.

---

## 8. Testing Strategy

### Unit Tests
- **Scope**: `bounded-spawn.js` — output over 1 MiB succeeds; a caller's `maxBuffer` wins; return shapes equal `spawnSync`/`execFileSync`'s.
- **Premise case**: the same oversized child through bare `spawnSync` fails `ENOBUFS`, or the test proves nothing.
- **Command**: `command node --test shared/resources/tests/bounded-spawn.test.mjs`

### Guard calibration (a check proves nothing until it has caught a known failure)
- The new scan flags `spawnSync(cmd, args, { cwd, env, encoding: "utf8" })` (the pre-bug-26 `makeExec`, `git show 62ddca428^:shared/resources/tick-in-pr.js`, line 124) and passes the bounded form. The test inlines that text as a string literal; it never runs `git show`, because a shallow clone has no history.
- It flags a multi-line call with options on later lines, and does not flag a commented-out call.
- It passes `spawnSync(process.execPath, …)` and a shell-snippet runner **only** through the category table: removing the table entry turns the calibration case red.

### Mutation proofs
- Remove `maxBuffer` from `bounded-spawn.js` → the helper's oversized-output test goes red.
- Restore the pre-bug-26 `makeExec` in `tick-in-pr.js` → the guard goes red naming `tick-in-pr.js`.
- Delete one `VARIABLE_SPAWN_ALLOWLIST` entry → the guard goes red naming that file.

### Integration / suite
- `npm run test:remote` (full `ci:fast` on .249) and `CI=true` before push.

### Performance Tests
Not applicable: the guard reads ~500 files once; no bound is claimed.

---

## 9. Success Criteria

### Functional
- [ ] `boundedSpawnSync` and `boundedExecFileSync` return a child's output larger than 1 MiB, where bare `spawnSync` on the same child fails `ENOBUFS` (Phase 1 tests).
- [ ] A caller-supplied `maxBuffer` is kept, and a caller passing `maxBuffer: undefined` still gets `MAX_BUFFER` (Phase 1 tests).
- [ ] Each of the six wrapper definitions in § 4 — `makeExec` in `tick-in-pr.js` and `gh-stage.js`, and the test helpers in `doc-link-branch.test.mjs`, `push-policy.test.mjs`, `doc-link-branch-sites-execute.test.js` and `release-ci-gate.test.js` — calls `boundedSpawnSync` or `boundedExecFileSync` (each file contains the call in that definition). The injected `exec = execFileSync` defaults stay held by their bounded `EXEC_OPTS` constants (bug 26), unchanged.
- [ ] The guard fails on the pre-bug-26 `makeExec` and passes the tree (Phase 3 calibration + population test).

### Performance
- [ ] `shared/resources/tests/bounded-spawn.test.mjs` spawns one oversized-output child per export, plus the premise case and the caller-`maxBuffer` case, and asserts the `maxBuffer: undefined` case on `withBound`'s options without a spawn (the file shows it). Reworded at develop, approved by Lorien (2026-12-09).
- Not applicable beyond that: no runtime bound is claimed (§ 8 Performance Tests).

### Code Quality
- [ ] `npm run bundle:check` clean; `npm run lint:shell` and `npm run lint:secrets` clean (this repository defines no `lint` script; these are the two lint steps `npm run ci` runs — corrected at develop, approved by Lorien (2026-12-09)).
- [ ] Every exemption and allowlist entry carries a reason over 20 characters, checked by a test.
- [ ] The three mutations in § 8 each turn a named test red; results recorded in the QA report.

### Migration
- [ ] CHANGELOG `[Unreleased]` cites (task 358).
- [ ] The guard header states what remains out of scope (async `exec`/`execFile`, the option constants).

---

## 10. Risk Assessment

### High Risk Areas
None.

### Medium Risk Areas
1. **The allowlist grows into one nobody reads.**
   - Probability: Medium · Impact: the guard stops meaning anything.
   - Mitigation: exempt by **category** (two rows), not by site; migrate wrappers rather than allowlist them; a per-file entry needs a reason test.
2. **A node CLI that prints a listing hides behind the `process.execPath` exemption.**
   - Probability: Low · Impact: ENOBUFS on a large repository.
   - Mitigation: the exemption reason names the assumption; QA greps the node CLIs that print paths (`--list`, `ls-files` consumers) and bounds any whose caller buffers the output.
3. **Migrating a wrapper changes its return shape.**
   - Probability: Low · Impact: a caller misreads `status`/`stdout`.
   - Mitigation: the helper returns exactly what the wrapped call returns; existing tests of each wrapper must stay green.

### Low Risk Areas
1. **Bundled copies drift.** `npm run bundle` regenerates them; `bundle:check` in CI catches a miss.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)
- **Triggers**: CI red on `git-output-bounded` or a migrated wrapper's tests after merge.
- **Steps**: `git revert` the merge commit; `npm run bundle`; push.
- **Validation**: `git-output-bounded.test.mjs` passes as it did at `bb37a3adb`.

### Partial Rollback (1-2 hours)
- Revert Phase 3 alone (the guard) if it proves too noisy; Phases 1–2 bound real wrappers and stand on their own.

### Forward Fix
- A false positive in the guard: add a reasoned allowlist entry rather than weaken the scan.

### Rollback Triggers
- **Critical**: an ENOBUFS in a migrated wrapper; the guard red on develop.
- **Non-critical**: an allowlist entry whose reason a reviewer disputes — fix forward.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-10
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.358.qa.5.bounded-spawn-helper.md](./task.358.qa.5.bounded-spawn-helper.md)
- **Gate File**: [task.358.gate.5.bounded-spawn-helper.yml](./task.358.gate.5.bounded-spawn-helper.yml)

### Test Coverage Summary
- **Tests Executed**: 9742
- **Phases Verified**: 4/4
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
T358-CR-8 is fixed and mutation-proved. Two low findings are open, both edges of the same guard and both reproduced by QA: T358-CR-9 (a template-literal command is read by neither scan) and T358-CR-10 (an options object in a later argument position counts as the options).
## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.358.qa.5.bounded-spawn-helper.md`
**Gate File**: `task.358.gate.5.bounded-spawn-helper.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100 (five gates; two open low findings deferred by the owner to task 362 / #1055)

All Definition of Done criteria have been verified:

✅ **Success Criteria:** all 10 met (#6 graded from CI)
✅ **PR Review:** `task.358.pr-review.1.bounded-spawn-helper.md` (CONCERNS, 3 doc-only findings fixed)
✅ **Documentation:** CHANGELOG `[Unreleased]` cites `(task 358)`
✅ **Security Review:** PASS; the probe engine's two reproductions are a scoring-shape mismatch, overridden by the owner on direct-call evidence
⚠️ **Compliance Review:** not applicable (internal tooling)
✅ **CI:** SUCCESS on `aa956d70a` over 6 checks

**Task marked as ACCEPTED on:** 2026-12-10

**Detailed Verification Log:** See `task.358.dod.1.bounded-spawn-helper.md` for complete verification evidence and timestamps.

---

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-08 | 1.0     | Initial draft — cut from observation #239     | create-task |
| 2026-12-08 | 1.1     | Review passed (8/10) — helper bound now `opts.maxBuffer ?? MAX_BUFFER` (a spread lost it on `undefined`); wrapper and performance criteria re-scoped to ones finalise can grade; calibration text inlined | review-task |
| 2026-12-08 |         | Status → ready-for-development                 | review-task |
| 2026-12-08 |         | Implemented — 49 files (11 bundled copies), 10 new tests; affected suites 681/681. Develop corrections: Node reads `maxBuffer: undefined` as no limit, not 1 MiB; no `npm run lint` script exists. Status → ready-for-review | develop-task |
| 2026-12-09 |         | Criteria #5 and #6 rewordings approved by Lorien | develop-task |
| 2026-12-09 |         | QA gate PASS (100/100) — 1 low finding (T358-CR-1) | qa-task |
| 2026-12-09 |         | QA finding T358-CR-1 fixed (cycle 1, 1 iteration): both scans need a literal `maxBuffer` bound | qa-fix |
| 2026-12-09 |         | QA gate CONCERNS (90/100) — 1 finding | qa-task |
| 2026-12-09 |         | QA finding T358-CR-3 fixed (cycle 2, 1 iteration): the guard reads the options object, not the call text | qa-fix |
| 2026-12-09 |         | QA gate PASS (100/100) — 3 low findings | qa-task |
| 2026-12-09 |         | QA findings T358-CR-5 to T358-CR-7 fixed (cycle 3, 1 iteration): the guard evaluates the bound and allow-lists what follows it | qa-fix |
| 2026-12-09 |         | QA gate CONCERNS (90/100) — 1 medium finding (T358-CR-8) | qa-task |
| 2026-12-10 |         | QA finding T358-CR-8 fixed (cycle 4, 1 iteration): the `stdio: "ignore"` exemption reads the options object through the same reader as `maxBuffer` | qa-fix |
| 2026-12-10 |         | QA gate PASS (100/100) — 2 low findings | qa-task |
| 2026-12-10 |         | Owner deferred T358-CR-9 and T358-CR-10 (both low) to task 362 / #1055; PR review (CONCERNS, 3 doc-only findings) fixed: QA Cycle 5 entry, this row, `pr_number: 1052` | review-pr |
| 2026-12-10 | 1.2 | Verification complete — accepted (PR #1052) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

- [x] Phase 1: The helper
- [x] Phase 2: Migrate the wrappers
- [x] Phase 3: Widen the guard
- [x] Phase 4: Docs

---

## References

- Observation #239 — maxBuffer guard sees only direct git calls; wrappers with a variable command are unchecked
- Bug 26: [`docs/bugs/bug.26.git-output-default-maxbuffer/`](../../bugs/bug.26.git-output-default-maxbuffer/bug.26.git-output-default-maxbuffer.md) — the guard's origin and the CR-1 remainder
- Task 351 — the first maxBuffer fix

## Notes

- QA report: `task.358.qa.{N}.bounded-spawn-helper.md`; bugs: `task.358.bug.{N}.{name}.md`; gate: `task.358.gate.{N}.bounded-spawn-helper.yml` — all in this directory.
- Independent of task 359; either can land first.
