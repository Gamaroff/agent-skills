# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.6.review-evidence-is-complete-and-clean.yml](./task.322.gate.6.review-evidence-is-complete-and-clean.yml)
**Previous Review**: [task.322.qa.5.review-evidence-is-complete-and-clean.md](./task.322.qa.5.review-evidence-is-complete-and-clean.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Testing Completed**: 2026-11-29
**Gate Status**: FAIL

---

## Executive Summary

Cycle 6 is the first gate of a granted re-entry: 2 extra cycles, so the budget is 7. It re-reviews the qa-fix cycle 5 change (`a25526723`): `tap` now always takes test names from the head's own tree, and the run over the merge base gives only results. T322-QA-14 is fixed, and the class it belonged to (a run over the base that names fewer tests) is closed. Six mutations hold the change.

The re-review found three more stream shapes, each reproduced by QA with a control. All three are in the own-tree run, or in how a result is read:
- a `describe.skip` hides its tests at exit 0 (high);
- a test that calls `process.exit` lists nothing at exit 0 (medium);
- a test whose `beforeEach` throws over the base is labelled `red` (medium).

`red-first.js` is HIGH in gates 4, 5 and 6. That is the third strike on one mechanism: reading which tests exist from the shapes node writes in TAP.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T322-QA-14: a describe that throws over the base hides its tests at exit 0 | ✅ FIXED | Names come from the own tree. M19 (names from a finished head run) reds `real node TAP: a file that declares its tests from what the subject provides …`; M15 and M18 red `real node TAP: a describe that throws over the merge base hides its tests …` |

---

## New Findings This Cycle

- **[high]** `shared/resources/red-first.js:446`: a `describe.skip` suite in the own tree hides its tests, and `tap` exits 0 without them (T322-QA-15).
- **[medium]** `shared/resources/red-first.js:492`: an own run in which a test calls `process.exit(0)` lists nothing at exit 0 (T322-QA-16).
- **[medium]** `shared/resources/red-first.js:543`: a test whose `beforeEach` throws over the base is labelled `red`, which needs no proof (T322-QA-17).

---

## Review Methodology

Re-review scope: files changed since gate 5 (head e20c1184b3dd; 16 files) — default.

Direct tools, plus one read-only Explore subagent for the Step 3b diff review. It was dispatched at 2026-11-29T04:32:55Z and returned after 103559 ms (`duration_ms` from the completion notice). Diff review: code review.

CI on a25526723864: green

QA reproduced every bug finding in its own scratch directory, each with a control. Mutations ran in a scratch worktree, `.claude/state/qa322-mut`, detached at HEAD. Each file was byte-compared after restore, and the worktree was then removed.

Fast gate on `a25526723`: 9121 tests, 0 failures, tmp-leak ratchet ok (`CI=true npm run test:remote`, qa-fix cycle 5).

Step 4b: the changed runnable prose is the listing block in `mutation-proving.md`. Its bash and zsh cases in `red-first.test.mjs` ran green, and the block was run as shipped for the listing below.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | Each CLI case goes red under a mutation (M1–M20, below) |
| 2 | The procedure's block lists the new tests of a repository made for the test | FAIL | T322-QA-15: a repository whose new tests sit in a `describe.skip` lists none of them |
| 3 | `qa-task` and `qa-story` each cite the procedure once and restate none of it | PASS | Unchanged |
| 4 | Every prompt that allows execution carries the process rule | PASS | M5 reds `every prompt that allows execution says how a process it starts is ended` |
| 5 | Not applicable | PASS | Not applicable |
| 6 | Every new test was red before its change | PASS | Full table below: 32 new tests, `check` → `ok` |
| 7 | `npm run test:remote` passes | PASS | 9121 tests, 0 failures |
| 8 | `npm run bundle:check` passes | PASS | 129 skills, 0 problems |
| 9 | `npm run validate` passes for `qa-task` and `qa-story` | PASS | Unchanged since cycle 3 |
| 10 | `CHANGELOG.md` names both changes | PASS | `changelog-cites.sh task.322` → cites (task 322) |

---

## Red-first evidence

**Listing.** The shipped block was run under bash, with these inputs:
- `{merge-base}` = `b00e26242bab724537bd2324a6729222d7cae067`
- `{head}` = `a255267238649b7e3208eaa4ca22dbaf83d36ecc`
- `{test-pathspec}` = `'*.test.mjs' '*.test.js'`

It added both worktrees, linked the dependencies into each, exited 0, and listed 2 files and 32 new tests. It left no worktree behind.

**Proofs.** Every mutation ran at this head in the scratch worktree, and the baseline was green (0 red). Each row cites the narrowest mutation that turns its test red:
- **M1** `check`: every entry is reported missing
- **M2** `readRows`: the fence rule is off
- **M3** `check`: an empty list is not refused
- **M4** `validateNames`: any `result` is accepted
- **M5** `processRuleProblem` ignores the rule
- **M6** `hasProof`: the three-step grammar is off
- **M7** `readTap`: the name is the leaf only
- **M8** listing block: `--no-renames` is removed
- **M9** `newTests`: a Set lookup replaces the counts
- **M10** `readTap`: the YAML skip is off
- **M11** `tap`: the head plan check is off
- **M12** `readTap`: the suite filter is off
- **M13** `tap`: the own-load-failure refusal is off
- **M14** `check`: the ok note is removed
- **M15** `streamState`: own-stream hides is ignored
- **M16** `parseTap`: any failing suite hides
- **M17** `tap`: the head's results are dropped (9 tests red)
- **M18** `tap`: a cancelled test keeps the head result
- **M19** `tap`: names from a finished head run
- **M20** listing block: no `--own-tap`

`red-first.js check --names <names.json> --report <this table>` → `ok: every one of 32 new test(s) has a row; every green or load-failure row names a proof`.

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
| `shared/resources/tests/red-first.test.mjs` | a YAML diagnostic block is data: an error that quotes TAP test lines adds no tests | load-failure | load-failure | M10 → `a YAML diagnostic block is data: an error that quotes TAP test lines adds no tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a test is keyed on its suite path: a leaf name new under another suite is listed, an unchanged one is not | load-failure | load-failure | M7 → `a test is keyed on its suite path: a leaf name new under another suite is listed, an unchanged one is not` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a new describe lists its tests and not the suite; a parent test is still listed | load-failure | load-failure | M12 → `real node TAP: a new describe lists its tests and not the suite; a parent test is still listed` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a TAP stream with no plan line → no-report, exit 2, nothing written; a real run that adds nothing → ok, [] | load-failure | load-failure | M11 → `a TAP stream with no plan line → no-report, exit 2, nothing written; a real run that adds nothing → ok, []` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a file that fails to load in its own tree too → own-load-failure, exit 2, nothing written; one that loads there → its tests listed load-failure | load-failure | load-failure | M13 → `real node TAP: a file that fails to load in its own tree too → own-load-failure, exit 2, nothing written; one that loads there → its tests listed load-failure` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a describe that throws over the merge base hides its tests → needs-own-tap; the own tree names them, and a test the base run ran keeps its result | load-failure | load-failure | M15 → `real node TAP: a describe that throws over the merge base hides its tests → needs-own-tap; the own tree names them, and a test the base run ran keeps its result` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a file that declares its tests from what the subject provides declares none over the base → its tests are named from the own tree, load-failure; without the own tree → needs-own-tap | load-failure | load-failure | M19 → `real node TAP: a file that declares its tests from what the subject provides declares none over the base → its tests are named from the own tree, load-failure; without the own tree → needs-own-tap` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: an own tree whose describe fails only because its own test failed names that test, red | load-failure | load-failure | M16 → `real node TAP: an own tree whose describe fails only because its own test failed names that test, red` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | check's ok message says a proof is read as written, not rerun | load-failure | load-failure | M14 → `check's ok message says a proof is read as written, not rerun` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a load-failure entry with a proof → ok, and without one → unproven | load-failure | load-failure | M1 → `a load-failure entry with a proof → ok, and without one → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a row inside a fenced block is not a row → missing | load-failure | load-failure | M2 → `a row inside a fenced block is not a row → missing` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a name with a pipe, a backtick or a newline is matched as the table writer writes it | load-failure | load-failure | M1 → `a name with a pipe, a backtick or a newline is matched as the table writer writes it` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | an empty list → no-tests | load-failure | load-failure | M3 → `an empty list → no-tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a list that is not JSON, or a report that does not read → usage, exit 2 | load-failure | load-failure | M4 → `a list that is not JSON, or a report that does not read → usage, exit 2` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: the procedure's block lists the new tests of a branch, with their results | load-failure | load-failure | M20 → `bash: the procedure's block lists the new tests of a branch, with their results` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: a moved test file is listed under its new path, with every test it holds | load-failure | load-failure | M8 → `bash: a moved test file is listed under its new path, with every test it holds` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: a branch that changes no test file lists nothing, and check says no-tests | load-failure | load-failure | M3 → `bash: a branch that changes no test file lists nothing, and check says no-tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: the procedure's block lists the new tests of a branch, with their results | load-failure | load-failure | M20 → `zsh: the procedure's block lists the new tests of a branch, with their results` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: a moved test file is listed under its new path, with every test it holds | load-failure | load-failure | M8 → `zsh: a moved test file is listed under its new path, with every test it holds` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: a branch that changes no test file lists nothing, and check says no-tests | load-failure | load-failure | M3 → `zsh: a branch that changes no test file lists nothing, and check says no-tests` → red · covered |
| `tests/explore-prompts-no-write.test.js` | every prompt that allows execution says how a process it starts is ended | red | asserts | — |
| `tests/explore-prompts-no-write.test.js` | mutation: removing the process rule from a copy of each prompt turns the check red | red | asserts | — |
| `tests/explore-prompts-no-write.test.js` | control: a made-up prompt that allows execution without the rule is red; one without the permission is not | green | passes without the change | M5 → `control: a made-up prompt that allows execution without the rule is red; one without the permission is not` → red · covered |

This record is valid for head `a25526723`.

---

## Breaking Changes Validation

`red-first.js tap` now requires `--own-tap`. Its only caller is the listing block in `mutation-proving.md`, which was changed in the same commit, so no consumer is broken.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: T322-QA-15 (CR-1): a `describe.skip` hides its tests at exit 0**
- **Severity**: HIGH
- **Category**: Functional (silent under-list)
- **Observation**: Node writes a skipped suite as one `ok N - S # SKIP` suite line and never runs its callback, so the suite's tests have no lines. `readTap` drops the suite line, and `tap` lists the rest of the file at exit 0.
- **Reproduced by QA** (node 26): `describe.skip("S", () => { it("a"); it("b"); })` plus `test("c")` → rc 0, `["c"]`. Control: `describe("S", () => { it.skip("a"); it.skip("b"); })` plus `test("c")` → `["S > a", "S > b", "c"]`.
- **Impact**: the tests in a skipped group leave the list without a word, although the procedure says a skipped test needs a proof.
- **Recommendation**: third strike. The TAP-shape reader may not be patched again: replace its mechanism, delete the feature, or waive with a documented reason.
- **Priority**: P1

### MEDIUM Severity Issues (2)

**Issue: T322-QA-16 (CR-2): an own run cut short by `process.exit` lists nothing**
- **Severity**: MEDIUM
- **Observation**: when a test calls `process.exit(0)`, node reports one `ok 1 - <file>` line under the file's own name and no test lines. `isLoadFailure` looks only for a *failing* file line, so the stream reads as finished.
- **Reproduced by QA**: tests `a`, `b` (exits) and `c` → rc 0, `[]`. Reviewer confidence: high.
- **Recommendation**: a top-level line under the file's own name means the run did not report its tests, pass or fail; refuse it.

**Issue: T322-QA-17 (CR-3): a hook failure over the base is labelled `red`**
- **Severity**: MEDIUM
- **Observation**: a test whose `beforeEach` throws is `not ok`, with `failureType: 'hookFailed'`, and its body never ran. Only `cancelledByParent` is excluded from the head's results, so it is labelled `red`, and a `red` row needs no proof.
- **Reproduced by QA**: `beforeEach` calls a subject absent on the base, and the own tree passes → `a: red`. Reviewer confidence: medium. It enters the gate as a reproduction (Step 3b 5d).
- **Recommendation**: give a result only to a test whose own body ran.

**Total Issues**: HIGH: 1, MEDIUM: 2, LOW: 0

---

## NFR Assessment

- **Security**: PASS. Evidence: reasoned. Boundary `internal`, unchanged. Probes executed: 0.
- **Performance**: PASS. Each changed test file now runs twice in the listing; the procedure says so.
- **Reliability**: FAIL. T322-QA-15; T322-QA-16 and -17 also reproduce.
- **Maintainability**: CONCERNS. Third strike: six cycles have each found a stream shape that hides or mislabels tests.

---

## Code Review

**Correctness bugs (3):**
- [high/high] `shared/resources/red-first.js:446`: a skipped describe hides its tests → see T322-QA-15. **Reproduced by QA.** Promoted: `T322-QA-15`.
- [medium/high] `shared/resources/red-first.js:492`: a `process.exit` own run lists nothing → see T322-QA-16. **Reproduced by QA.** Promoted: `T322-QA-16`.
- [medium/medium] `shared/resources/red-first.js:543`: a hook failure is labelled red → see T322-QA-17. **Reproduced by QA.** Promoted: `T322-QA-17` (origin: code-review, reproduced by QA; confidence recorded unchanged).

**Cleanups (1):**
- `shared/resources/red-first.js:93`: USAGE still shows `--own-tap` as optional, and the `NeedsOwnTap` comment says it is raised on a load failure → mark it required. Advisory.

Anchors: `finding-anchors.js --rev HEAD` → `ok` (4 of 4).

Provenance: all three were added by this branch. `red-first.js` does not exist on the base.

Third strike: `shared/resources/red-first.js` is HIGH in gates 4 (T322-QA-11), 5 (T322-QA-14) and 6 (T322-QA-15). Struck mechanism: inferring which tests a file holds from the shapes node writes in its TAP stream (suite lines, skip directives, file-level lines, `failureType`).

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: one reproduced high (T322-QA-15) and two reproduced mediums. The budget allows one more fix (cycle 6 of 7), and it must be a third-strike move.
**Quality Score**: 50/100

**Deployment Recommendation**: BLOCKED
**Conditions**: T322-QA-15 resolved by a third-strike move and re-reviewed at gate 7.
