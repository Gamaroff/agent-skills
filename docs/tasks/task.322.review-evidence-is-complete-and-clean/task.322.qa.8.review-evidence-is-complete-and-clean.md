# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.8.review-evidence-is-complete-and-clean.yml](./task.322.gate.8.review-evidence-is-complete-and-clean.yml)
**Previous Review**: [task.322.qa.7.review-evidence-is-complete-and-clean.md](./task.322.qa.7.review-evidence-is-complete-and-clean.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Testing Completed**: 2026-11-29
**Gate Status**: FAIL

---

## Executive Summary

Gate 8 is the last gate of the final granted cycle (budget 8). It re-reviews `0aba1b397`, which was limited to T322-QA-18 to -20.

- T322-QA-18 is fixed: the own run refuses every `not ok` line, a failing `# TODO` included.
- T322-QA-20 is fixed: the listing block clears `NODE_OPTIONS` and `NODE_TEST_CONTEXT`.
- T322-QA-19 is fixed for a skipped `describe` only. The same gap reproduces for a skipped `test()` that holds subtests (T322-QA-21, high): node writes it as a test line, not a suite line, so the exemption keyed on `suite` misses it.

Before this cycle we agreed that anything new at gate 8 would go to a follow-up task under a waive. But `accept-qa-residual.sh` refuses a FAIL gate, so that waive cannot be recorded, and the owner must decide.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T322-QA-18: a failing todo hides tests | ✅ FIXED | M25 reds `real node TAP: an own run that does not pass in full is refused …` |
| T322-QA-19: a skipped describe the base has cancels out | ⚠️ PARTIAL | Fixed for `describe.skip` (M26 reds `real node TAP: a skipped describe is listed as one entry …`); the `test.skip` shape remains as T322-QA-21 |
| T322-QA-20: `NODE_OPTIONS` reaches the block's runs | ✅ FIXED | M27 reds both `… NODE_OPTIONS=--test-only does not reach the block's runs …` tests |

---

## New Findings This Cycle

- **[high]** `shared/resources/red-first.js:590`: a skipped `test()` that holds subtests is subtracted against the base, so a new subtest is never listed (T322-QA-21).

---

## Review Methodology

Re-review scope: files changed since gate 7 (head c2649ecfe552; 16 files) — default.

Direct tools, plus one read-only Explore subagent for the Step 3b diff review. It was dispatched at 2026-11-29T06:00:54Z and returned after 129606 ms (`duration_ms` from the completion notice). Diff review: code review.

CI on 0aba1b397137: green

QA reproduced the finding in its own scratch directory. Mutations ran in a scratch worktree, `.claude/state/qa322-mut`, detached at HEAD. Each file was byte-compared after restore, and the worktree was then removed.

Fast gate on `0aba1b397`: 9124 tests, 0 failures, tmp-leak ratchet ok (`CI=true npm run test:remote`, qa-fix cycle 7).

Step 4b: the changed runnable prose is the listing block in `mutation-proving.md`. Its bash and zsh cases, including the new `NODE_OPTIONS=--test-only` cases, ran green, and the block was run as shipped for the listing below.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | Each CLI case goes red under a mutation (M1–M27, below) |
| 2 | The procedure's block lists the new tests of a repository made for the test | FAIL | T322-QA-21: a new subtest inside a skipped `test()` the base has is not listed |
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
- `{head}` = `0aba1b39713604be2a01760864624db17c2c26f9`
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
- **M26** newTests: a skipped suite entry is subtracted against the base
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

This record is valid for head `0aba1b397`.

---

## Breaking Changes Validation

None new.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: T322-QA-21 (CR-1): a skipped `test()` with subtests hides a new subtest at exit 0**
- **Severity**: HIGH
- **Category**: Functional (silent under-list)
- **Observation**: node never runs a skipped `test()`'s body, so it reports one `ok 1 - p # SKIP` line, `type: 'test'`, and no subtests. The T322-QA-19 exemption in `newTests` keys on `l.suite`, so this entry is still cancelled against the base's `p`.
- **Reproduced by QA** (node 26): base `test("p", async t => { await t.test("c") })`; head `test.skip("p", async t => { await t.test("c"); await t.test("c2") })` → rc 0, `0 new test(s)`, `[]`. The reviewer's control: the same change written with `describe` / `describe.skip` lists `p`.
- **Recommendation**: never subtract any childless entry that carries a SKIP or TODO directive, and add a real-node test for this shape.
- **Priority**: P1

**Total Issues**: HIGH: 1, MEDIUM: 0, LOW: 0

---

## NFR Assessment

- **Security**: PASS. Evidence: reasoned. Boundary `internal`, unchanged. Probes executed: 0.
- **Performance**: PASS. Unchanged.
- **Reliability**: FAIL. T322-QA-21.
- **Maintainability**: CONCERNS. `red-first.js` is HIGH in gates 4 to 8. T322-QA-21 is the T322-QA-19 fix applied to suites only, not a new mechanism.

---

## Code Review

**Correctness bugs (1):**
- [high/high] `shared/resources/red-first.js:590`: the skip exemption covers suites only → see T322-QA-21. **Reproduced by QA.** Promoted: `T322-QA-21`.

**Cleanups (0).**

Provenance: added by this branch.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: one reproduced high (T322-QA-21). The final granted budget (8) is spent. The pre-agreed waive cannot be recorded, because `accept-qa-residual.sh` refuses a FAIL gate.
**Quality Score**: 70/100

**Deployment Recommendation**: BLOCKED
**Conditions**: T322-QA-21 fixed and gated, or an owner decision on how to ship with it.
