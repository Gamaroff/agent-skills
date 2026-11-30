# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.9.review-evidence-is-complete-and-clean.yml](./task.322.gate.9.review-evidence-is-complete-and-clean.yml)
**Previous Review**: [task.322.qa.8.review-evidence-is-complete-and-clean.md](./task.322.qa.8.review-evidence-is-complete-and-clean.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Testing Completed**: 2026-11-29
**Gate Status**: CONCERNS

---

## Executive Summary

Gate 9 is the last gate of the granted budget (9). It re-reviews `04ed01f5c`. That commit keeps every skipped or todo entry that reports no children, whether a suite or a test, instead of cancelling it against the merge base. T322-QA-21 is fixed, and M26 and M28 hold the fix. The reviewer checked `childless` against real node output at depths 0 to 2 and found it right on every shape.

One medium finding reproduces (T322-QA-22): a test that runs a subtest and then calls `t.skip()` has children, so it is still cancelled, and a subtest declared after the skip is never listed. No high finding remains.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T322-QA-21: a skipped `test()` with subtests cancels against the base | ✅ FIXED | M28 (suite-only exemption) reds `real node TAP: a skipped describe is listed as one entry …` |

---

## New Findings This Cycle

- **[medium]** `shared/resources/red-first.js:592`: a test skipped at runtime after a subtest ran is cancelled against the base (T322-QA-22).

---

## Review Methodology

Re-review scope: files changed since gate 8 (head 0aba1b397137; 16 files) — default.

Direct tools, plus one read-only Explore subagent for the Step 3b diff review. It was dispatched at 2026-11-29T06:45:35Z and returned after 93717 ms (`duration_ms` from the completion notice). Diff review: code review.

QA reproduced the finding in its own scratch directory. Mutations ran in a scratch worktree, `.claude/state/qa322-mut`, detached at HEAD. Each file was byte-compared after restore, and the worktree was then removed.

CI on 04ed01f5c412: green

Fast gate on `04ed01f5c`: 9124 tests, 0 failures, tmp-leak ratchet ok (`CI=true npm run test:remote`, qa-fix cycle 8).

Step 4b: the listing block is unchanged since gate 8, and its bash and zsh cases ran green.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | Each CLI case goes red under a mutation (M1–M28, below) |
| 2 | The procedure's block lists the new tests of a repository made for the test | CONCERNS | T322-QA-22: a subtest declared after a runtime `t.skip()` is not listed |
| 3 | `qa-task` and `qa-story` each cite the procedure once and restate none of it | PASS | Unchanged |
| 4 | Every prompt that allows execution carries the process rule | PASS | M5 reds `every prompt that allows execution says how a process it starts is ended` |
| 5 | Not applicable | PASS | Not applicable |
| 6 | Every new test was red before its change | PASS | Full table below: 35 new tests, `check` → `ok` |
| 7 | `npm run test:remote` passes | PASS | 9124 tests, 0 failures |
| 8 | `npm run bundle:check` passes | PASS | 129 skills, 0 problems |
| 9 | `npm run validate` passes for `qa-task` and `qa-story` | PASS | Unchanged since cycle 3 |
| 10 | `CHANGELOG.md` names both changes | PASS | `changelog-cites.sh task.322` → cites (task 322) |

---

## Red-first evidence

**Listing.** The shipped block was run under bash, with these inputs:
- `{merge-base}` = `b00e26242bab724537bd2324a6729222d7cae067`
- `{head}` = `04ed01f5c412ffb4f581774deecd794813983d2e`
- `{test-pathspec}` = `'*.test.mjs' '*.test.js'`

It added both worktrees, linked the dependencies into each, exited 0, and listed 2 files and 35 new tests. It left no worktree behind.

**Proofs.** Every mutation ran at this head in the scratch worktree, and the baseline was green (0 red). Each row cites the narrowest mutation that turns its test red:
- **M1** check: every entry is reported missing
- **M2** readRows: the fence rule is off
- **M3** check: an empty list is not refused
- **M4** validateNames: any result is accepted
- **M5** processRuleProblem ignores the rule
- **M6** hasProof: the three-step grammar is off
- **M7** readTap: the name is the leaf only
- **M8** listing block: --no-renames is removed
- **M9** newTests: a Set lookup replaces the counts
- **M10** readTap: the YAML skip is off
- **M11** tap: the head plan check is off
- **M12** readTap: the suite filter is off
- **M13** tap: the own-run refusal is off
- **M14** check: the ok note is removed
- **M17** tap: the head's results are dropped
- **M19** tap: names from a head run that passed its own check
- **M21** ownProblem: a failing line is accepted
- **M25** ownProblem: a failing # TODO line is exempt
- **M26** newTests: a skipped entry with no children is subtracted against the base
- **M28** newTests: only a skipped suite is kept, not a skipped test()
- **M27** listing block: the caller's NODE_OPTIONS is not cleared
- **M22** ownProblem: only a failing file-name line is refused
- **M23** resultOf: any failure is red
- **M24** readTap: a skipped suite with no children is dropped
- **M20** listing block: no --own-tap

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/red-first.test.mjs` | every new test has a row, all red → ok | load-failure | load-failure | M1 → `every new test has a row, all red → ok` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | one of three has no row → missing, that one named | load-failure | load-failure | M1 → `one of three has no row → missing, that one named` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | two tests of one name in two files, one row → missing, the other file named | load-failure | load-failure | M1 → `two tests of one name in two files, one row → missing, the other file named` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry with a row and no proof → unproven | load-failure | load-failure | M1 → `a green entry with a row and no proof → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry whose row names a proof token other than covered → unproven | load-failure | load-failure | M1 → `a green entry whose row names a proof token other than covered → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry whose proof ends covered → ok (control for the two above) | load-failure | load-failure | M1 → `a green entry whose proof ends covered → ok (control for the two above)` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a proof whose outcome token negates covered → unproven; a token of exactly covered after the last separator → ok | load-failure | load-failure | M1 → `a proof whose outcome token negates covered → unproven; a token of exactly covered after the last separator → ok` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a proof names a mutation and a red test before its outcome: a bare covered or a two-step proof → unproven; the recorded form with a trailing · → ok | load-failure | load-failure | M6 → `a proof names a mutation and a red test before its outcome: a bare covered or a two-step proof → unproven; the recorded form with a trailing · → ok` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | two tests with one suite path are counted: a second copy of a base path is listed, and one path for a red and a green test is listed green | load-failure | load-failure | M9 → `two tests with one suite path are counted: a second copy of a base path is listed, and one path for a red and a green test is listed green` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a YAML diagnostic block is data: an error that quotes TAP test lines adds no tests | load-failure | load-failure | M17 → `a YAML diagnostic block is data: an error that quotes TAP test lines adds no tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a test is keyed on its suite path: a leaf name new under another suite is listed, an unchanged one is not | load-failure | load-failure | M7 → `a test is keyed on its suite path: a leaf name new under another suite is listed, an unchanged one is not` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a new describe lists its tests and not the suite; a parent test is still listed | load-failure | load-failure | M12 → `real node TAP: a new describe lists its tests and not the suite; a parent test is still listed` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a TAP stream with no plan line → no-report, exit 2, nothing written; a real run that adds nothing → ok, [] | load-failure | load-failure | M11 → `a TAP stream with no plan line → no-report, exit 2, nothing written; a real run that adds nothing → ok, []` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a file that fails to load in its own tree too → own-load-failure, exit 2, nothing written; one that loads there → its tests listed load-failure | load-failure | load-failure | M13 → `real node TAP: a file that fails to load in its own tree too → own-load-failure, exit 2, nothing written; one that loads there → its tests listed load-failure` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a describe that throws over the merge base hides its tests → needs-own-tap; the own tree names them, and a test the base run ran keeps its result | load-failure | load-failure | M21 → `real node TAP: a describe that throws over the merge base hides its tests → needs-own-tap; the own tree names them, and a test the base run ran keeps its result` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a file that declares its tests from what the subject provides declares none over the base → its tests are named from the own tree, load-failure; without the own tree → needs-own-tap | load-failure | load-failure | M19 → `real node TAP: a file that declares its tests from what the subject provides declares none over the base → its tests are named from the own tree, load-failure; without the own tree → needs-own-tap` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a skipped describe is listed as one entry, a test behind a failing hook is load-failure, and only a failing test body is red | load-failure | load-failure | M26 → `real node TAP: a skipped describe is listed as one entry, a test behind a failing hook is load-failure, and only a failing test body is red` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: an own run that does not pass in full is refused, naming the line — a failing test, a process.exit, a failure node may name later | load-failure | load-failure | M25 → `real node TAP: an own run that does not pass in full is refused, naming the line — a failing test, a process.exit, a failure node may name later` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | check's ok message says a proof is read as written, not rerun | load-failure | load-failure | M14 → `check's ok message says a proof is read as written, not rerun` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a load-failure entry with a proof → ok, and without one → unproven | load-failure | load-failure | M1 → `a load-failure entry with a proof → ok, and without one → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a row inside a fenced block is not a row → missing | load-failure | load-failure | M2 → `a row inside a fenced block is not a row → missing` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a name with a pipe, a backtick or a newline is matched as the table writer writes it | load-failure | load-failure | M1 → `a name with a pipe, a backtick or a newline is matched as the table writer writes it` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | an empty list → no-tests | load-failure | load-failure | M3 → `an empty list → no-tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a list that is not JSON, or a report that does not read → usage, exit 2 | load-failure | load-failure | M4 → `a list that is not JSON, or a report that does not read → usage, exit 2` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: the procedure's block lists the new tests of a branch, with their results | load-failure | load-failure | M20 → `bash: the procedure's block lists the new tests of a branch, with their results` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: a moved test file is listed under its new path, with every test it holds | load-failure | load-failure | M8 → `bash: a moved test file is listed under its new path, with every test it holds` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: a caller's NODE_OPTIONS=--test-only does not reach the block's runs — every new test is listed | load-failure | load-failure | M27 → `bash: a caller's NODE_OPTIONS=--test-only does not reach the block's runs — every new test is listed` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: a branch that changes no test file lists nothing, and check says no-tests | load-failure | load-failure | M3 → `bash: a branch that changes no test file lists nothing, and check says no-tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: the procedure's block lists the new tests of a branch, with their results | load-failure | load-failure | M20 → `zsh: the procedure's block lists the new tests of a branch, with their results` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: a moved test file is listed under its new path, with every test it holds | load-failure | load-failure | M8 → `zsh: a moved test file is listed under its new path, with every test it holds` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: a caller's NODE_OPTIONS=--test-only does not reach the block's runs — every new test is listed | load-failure | load-failure | M27 → `zsh: a caller's NODE_OPTIONS=--test-only does not reach the block's runs — every new test is listed` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: a branch that changes no test file lists nothing, and check says no-tests | load-failure | load-failure | M3 → `zsh: a branch that changes no test file lists nothing, and check says no-tests` → red · covered |
| `tests/explore-prompts-no-write.test.js` | every prompt that allows execution says how a process it starts is ended | red | asserts | — |
| `tests/explore-prompts-no-write.test.js` | mutation: removing the process rule from a copy of each prompt turns the check red | red | asserts | — |
| `tests/explore-prompts-no-write.test.js` | control: a made-up prompt that allows execution without the rule is red; one without the permission is not | green | passes without the change | M5 → `control: a made-up prompt that allows execution without the rule is red; one without the permission is not` → red · covered |

`red-first.js check` on this table: `ok: every one of 35 new test(s) has a row; every green or load-failure row names a proof`.

This record is valid for head `04ed01f5c`.

---

## Breaking Changes Validation

None new.

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: T322-QA-22 (CR-1): a runtime `t.skip()` after a subtest hides later subtests**
- **Severity**: MEDIUM
- **Category**: Functional (silent under-list)
- **Observation**: `t.skip()` marks the test `# SKIP`, but the subtests that already ran are reported as its children. The entry is therefore not childless, and it is cancelled against the base's entry of the same name.
- **Reproduced by QA** (node 26): base `test("rs", async t => { await t.test("c") })`; head `test("rs", async t => { await t.test("c"); t.skip(); return; await t.test("c2") })` → rc 0, `0 new test(s)`, `[]`. Reviewer confidence: medium. It enters the gate as a reproduction (Step 3b 5d).
- **Recommendation**: treat every entry that carries a SKIP or TODO directive as unseen, childless or not.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 0

---

## NFR Assessment

- **Security**: PASS. Evidence: reasoned. Boundary `internal`, unchanged. Probes executed: 0.
- **Performance**: PASS. Unchanged.
- **Reliability**: CONCERNS. T322-QA-22.
- **Maintainability**: CONCERNS. A variant of the skip-subtraction rule, not a new mechanism.

---

## Code Review

**Correctness bugs (1):**
- [medium/medium] `shared/resources/red-first.js:592`: a runtime skip after a subtest is cancelled against the base → see T322-QA-22. **Reproduced by QA.** Promoted: `T322-QA-22` (origin: code-review, reproduced by QA; confidence recorded unchanged).

**Cleanups (0).**

Provenance: added by this branch.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: no high finding remains. One reproduced medium (T322-QA-22). The granted budget (9) is spent.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T322-QA-22 accepted as a recorded residual with a follow-up task, or fixed and gated.
