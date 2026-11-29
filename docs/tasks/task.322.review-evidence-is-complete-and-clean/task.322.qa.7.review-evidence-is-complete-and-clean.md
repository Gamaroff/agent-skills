# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.7.review-evidence-is-complete-and-clean.yml](./task.322.gate.7.review-evidence-is-complete-and-clean.yml)
**Previous Review**: [task.322.qa.6.review-evidence-is-complete-and-clean.md](./task.322.qa.6.review-evidence-is-complete-and-clean.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Testing Completed**: 2026-11-29
**Gate Status**: FAIL

---

## Executive Summary

Gate 7 is the last gate of the granted budget (7). It re-reviews the qa-fix cycle 6 change (`c2649ecfe`), the third-strike move on `red-first.js`. That move replaced the deny-list of TAP shapes that hide tests with an allow-list: the own run must pass in full. It fixes T322-QA-15, -16 and -17, and mutations M21 to M24 hold it.

The re-review found three more shapes, each reproduced by QA on node 26:
- a failing **todo** test or suite hides tests at exit 0. The allow-list's `# TODO` exemption lets it through (high).
- a test added inside a `describe.skip` that the base already has cancels out against the base entry (medium).
- `NODE_OPTIONS=--test-only` drops tests from an own run that still passes (medium).

`red-first.js` is HIGH in gates 4, 5, 6 and 7. The budget is spent, so the loop escalates to the user.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T322-QA-15: a `describe.skip` hides its tests | ✅ FIXED | M24 reds `real node TAP: a skipped describe is listed as one entry …` |
| T322-QA-16: a `process.exit` own run lists nothing | ✅ FIXED | M22 reds `real node TAP: an own run that does not pass in full is refused …` |
| T322-QA-17: a hook failure is labelled red | ✅ FIXED | M23 reds `real node TAP: a skipped describe is listed as one entry, a test behind a failing hook is load-failure …` |
| CR-4: USAGE shows `--own-tap` as optional | ✅ FIXED | USAGE and the `NeedsOwnTap` comment now say it is required |

---

## New Findings This Cycle

- **[high]** `shared/resources/red-first.js:470`: a failing todo test or suite hides tests at exit 0 (T322-QA-18).
- **[medium]** `shared/resources/red-first.js:366`: a test added inside a skipped describe that the base already has is not listed (T322-QA-19).
- **[medium]** `shared/resources/mutation-proving.md:631`: the caller's `NODE_OPTIONS` can drop tests from the own run (T322-QA-20).

---

## Review Methodology

Re-review scope: files changed since gate 6 (head a25526723864; 16 files) — default.

Direct tools, plus one read-only Explore subagent for the Step 3b diff review. It was dispatched at 2026-11-29T05:11:11Z and returned after 185059 ms (`duration_ms` from the completion notice). Diff review: code review.

CI on c2649ecfe552: green

QA reproduced every bug finding in its own scratch directory. Mutations ran in a scratch worktree, `.claude/state/qa322-mut`, detached at HEAD. Each file was byte-compared after restore, and the worktree was then removed.

Fast gate on `c2649ecfe`: 9122 tests, 0 failures, tmp-leak ratchet ok (`CI=true npm run test:remote`, qa-fix cycle 6).

Step 4b: the changed runnable prose is the listing block in `mutation-proving.md`. Its bash and zsh cases in `red-first.test.mjs` ran green, and the block was run as shipped for the listing below.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | Each CLI case goes red under a mutation (M1–M24, below) |
| 2 | The procedure's block lists the new tests of a repository made for the test | FAIL | T322-QA-18: a repository whose new tests follow a throw in a todo body lists none of them |
| 3 | `qa-task` and `qa-story` each cite the procedure once and restate none of it | PASS | Unchanged |
| 4 | Every prompt that allows execution carries the process rule | PASS | M5 reds `every prompt that allows execution says how a process it starts is ended` |
| 5 | Not applicable | PASS | Not applicable |
| 6 | Every new test was red before its change | PASS | Full table below: 33 new tests, `check` → `ok` |
| 7 | `npm run test:remote` passes | PASS | 9122 tests, 0 failures |
| 8 | `npm run bundle:check` passes | PASS | 129 skills, 0 problems |
| 9 | `npm run validate` passes for `qa-task` and `qa-story` | PASS | Unchanged since cycle 3 |
| 10 | `CHANGELOG.md` names both changes | PASS | `changelog-cites.sh task.322` → cites (task 322) |

---

## Red-first evidence

**Listing.** The shipped block was run under bash, with these inputs:
- `{merge-base}` = `b00e26242bab724537bd2324a6729222d7cae067`
- `{head}` = `c2649ecfe55206cf7e5fbc58d534c48daa8e62f3`
- `{test-pathspec}` = `'*.test.mjs' '*.test.js'`

It added both worktrees, linked the dependencies into each, exited 0, and listed 2 files and 33 new tests. It left no worktree behind.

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
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a skipped describe is listed as one entry, a test behind a failing hook is load-failure, and only a failing test body is red | load-failure | load-failure | M24 → `real node TAP: a skipped describe is listed as one entry, a test behind a failing hook is load-failure, and only a failing test body is red` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: an own run that does not pass in full is refused, naming the line — a failing test, a process.exit, a failure node may name later | load-failure | load-failure | M22 → `real node TAP: an own run that does not pass in full is refused, naming the line — a failing test, a process.exit, a failure node may name later` → red · covered |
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

`red-first.js check` on this table: `ok: every one of 33 new test(s) has a row; every green or load-failure row names a proof`.

This record is valid for head `c2649ecfe`.

---

## Breaking Changes Validation

None new. `tap` still requires `--own-tap`, and its only caller is the listing block in `mutation-proving.md`.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: T322-QA-18 (CR-1): a failing todo hides tests at exit 0**
- **Severity**: HIGH
- **Category**: Functional (silent under-list)
- **Observation**: `ownProblem` accepts a `not ok` line that carries `# TODO`. A todo body that throws still stops declaring at the throw, so the tests after it never reach the stream.
- **Reproduced by QA** (node 26): base `it("old")`; head adds `describe.todo("s", () => { it("a"); throw …; it("b") })` and `it.todo("q", async t => { throw …; await t.test("hidden") })` → rc 0, `["s > a", "q"]`. `s > b` and `q > hidden` are missing.
- **Impact**: the exit-0 under-list this task exists to prevent.
- **Recommendation**: refuse every `not ok` line in the own run, `# TODO` included.
- **Priority**: P1

### MEDIUM Severity Issues (2)

**Issue: T322-QA-19 (CR-2): a test added inside a skipped describe the base has cancels out**
- **Severity**: MEDIUM
- **Observation**: a childless skipped suite is one entry under its own path, and `newTests` subtracts it against the base's entry of the same name.
- **Reproduced by QA**: base `describe.skip("outer", () => { it("a") })`, head adds `it("b_new")` inside it → rc 0, `[]`.
- **Recommendation**: never subtract a childless skip or todo suite entry, so it always needs a proof.

**Issue: T322-QA-20 (CR-3): the caller's `NODE_OPTIONS` can drop tests from the own run**
- **Severity**: MEDIUM
- **Observation**: under `--test-only`, node leaves the non-only tests out of the TAP. The run passes, and its own `# tests 1` summary agrees, so no count check would catch it.
- **Reproduced by QA**: `it("o", {only: true})` plus `it("n")` under `NODE_OPTIONS=--test-only` → rc 0, `["o"]`. Reviewer confidence: medium. It enters the gate as a reproduction (Step 3b 5d).
- **Recommendation**: run each node call in the block under `env -u NODE_OPTIONS -u NODE_TEST_CONTEXT`.

**Total Issues**: HIGH: 1, MEDIUM: 2, LOW: 0

---

## NFR Assessment

- **Security**: PASS. Evidence: reasoned. Boundary `internal`, unchanged. Probes executed: 0.
- **Performance**: PASS. Unchanged.
- **Reliability**: FAIL. T322-QA-18; T322-QA-19 and -20 also reproduce.
- **Maintainability**: CONCERNS. `red-first.js` is HIGH in gates 4 to 7. The new shapes are a carve-out in the allow-list, a base-subtraction edge and the runner environment, not a return of the deny-list.

---

## Code Review

**Correctness bugs (3):**
- [high/high] `shared/resources/red-first.js:470`: the `# TODO` exemption lets a failing todo hide tests → see T322-QA-18. **Reproduced by QA.** Promoted: `T322-QA-18`.
- [medium/high] `shared/resources/red-first.js:366`: a skipped suite entry cancels against the base → see T322-QA-19. **Reproduced by QA.** Promoted: `T322-QA-19`.
- [medium/medium] `shared/resources/mutation-proving.md:631`: the own run inherits `NODE_OPTIONS` → see T322-QA-20. **Reproduced by QA.** Promoted: `T322-QA-20` (origin: code-review, reproduced by QA; confidence recorded unchanged).

**Cleanups (0).**

Provenance: all three were added by this branch. `red-first.js` does not exist on the base.

Fourth consecutive HIGH on `shared/resources/red-first.js` (gates 4, 5, 6, 7). The third-strike move was made at cycle 6. The budget allows no further fix.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: one reproduced high (T322-QA-18) and two reproduced mediums. This was the last gate in the budget (7 of 7), so the loop escalates.
**Quality Score**: 50/100

**Deployment Recommendation**: BLOCKED
**Conditions**: T322-QA-18 fixed and gated, or accepted by the user as a recorded residual with a follow-up task.
