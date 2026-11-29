# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.4.review-evidence-is-complete-and-clean.yml](./task.322.gate.4.review-evidence-is-complete-and-clean.yml)
**Previous Review**: [task.322.qa.3.review-evidence-is-complete-and-clean.md](./task.322.qa.3.review-evidence-is-complete-and-clean.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: FAIL

---

## Executive Summary

Cycle 4 re-reviews the cycle 3 fix (`8db18fda0`). All three cycle 3 findings are fixed, and each fix is held by a test that goes red when it is reverted. The re-review found one high, reproduced by QA with a control. When the test file also fails to load in the head's own tree, `tap` lists no tests and exits 0, so that file's new tests leave the list silently. For a consumer whose tests need dependencies, this is the ordinary path: the head worktree has no installed dependencies, and the procedure tells the reader to link them into the base worktree only. That gap is the medium finding.

This is the third cycle in a row to find a way for `tap` to answer "nothing new" without reading a finished run. The first two were an empty stream and an unfinished stream. That is the shape for consolidating to an allow-list of accepted stream shapes, not for another patch.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T322-QA-8: an empty TAP stream read as "no new tests" | ✅ FIXED | A stream with no plan is refused as `no-report`. M11 (head plan check off) reds `a TAP stream with no plan line → no-report, …` |
| T322-QA-9: a describe suite's summary line was listed | ✅ FIXED | `type: 'suite'` lines are dropped. M12 (filter off) reds `real node TAP: a new describe lists its tests and not the suite; …` |
| T322-QA-10: `REASONS` left out `needs-own-tap` | ✅ FIXED | `REASONS` holds `needs-own-tap` and `no-report` (read in `shared/resources/red-first.js`). It is a list constant, so no test holds it |

---

## New Findings This Cycle

- **[high]** `shared/resources/red-first.js:459`: an own-tree TAP stream that is itself a load failure lists nothing at exit 0, so the file's tests drop out silently. Fix: refuse it with a reason of its own (T322-QA-11).
- **[medium]** `shared/resources/mutation-proving.md:632`: the dependency link is described for `$SCRATCH/base` only. The head worktree also has no dependencies, so in a suite that needs them every own-tree run fails to load, and that failure reaches T322-QA-11 (T322-QA-12).
- **[low, advisory]** `shared/resources/red-first.js:206`: `check` grades the grammar of a proof, not whether its mutation ran. Fix: say so in the procedure and in `check`'s output (T322-QA-13).

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#976, OPEN, head `8db18fda0`)

### Testing Approach

- [ ] Manual Testing
- [x] Automated Testing (unit, executed-prose)
- [ ] Performance Testing
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Re-review: the prior gate was CONCERNS with 3 open findings, and the code had moved since its head. The Step 3b review used direct tools plus one read-only Explore subagent. It was dispatched at 2026-11-28T23:37:51Z and returned after 91492 ms (`duration_ms` from the completion notice).

Re-review scope: files changed since gate 3 (head 9016f76bd0d4; 15 files) — default

Diff review: code review (the change set contains `.js` and `.mjs` files).

CI on 8db18fda0: not read this cycle. The PR's checks were pending at cycle 3, and the fast gate on this head is green (9116 tests).

Step 4b: `shared/resources/mutation-proving.md`. Only the block's prose changed since cycle 3, not the block itself. The committed tests run the block under bash and zsh, and QA ran it on this head (see Red-first evidence).

Mutations ran in a scratch worktree (`.claude/state/qa322-mut`, detached at HEAD). After each run the files were restored from snapshots and `cmp` was silent; the worktree was then removed. The reviewer's probes and QA's reproductions ran in their own `mktemp -d` directories.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The check | FAIL | Verified | T322-QA-11: an own-tree load failure lists nothing at exit 0 |
| Phase 2: The procedure and its callers | CONCERNS | Verified | T322-QA-12: the dependency link covers one worktree of two |
| Phase 3: The process rule | PASS | Verified | Unchanged; M5 reds both tests |
| Phase 4: Records and bundle | PASS | Verified | CHANGELOG updated; `bundle:check` clean |

**Overall Phase Completion**: 4/4 phases implemented, 2 with findings

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | `red-first.test.mjs` CLI cases, each red under a mutation (M1–M4, M6, M7, M9–M12) |
| 2 | The procedure's block, extracted and run, lists the new tests of a repository made for the test | CONCERNS | The bash and zsh block cases pass. T322-QA-11/12 show a repository whose suite needs dependencies would list nothing for a file whose load fails |
| 3 | `qa-task` and `qa-story` each cite the procedure once and restate none of it | PASS | Unchanged |
| 4 | Every prompt that allows execution carries the process rule, and a new one without it turns the test red | PASS | M5 reds both tests |
| 5 | Not applicable: the check reads two files | PASS | Not applicable |
| 6 | Every new test was red before its change (recorded in the QA report) | PASS | Red-first evidence below: 27 rows from the shipped block, `check` → `ok` |
| 7 | `npm run test:remote` passes | PASS | Fast gate on `8db18fda0`: 9116 tests, 0 failures, tmp-leak ratchet ok |
| 8 | `npm run bundle:check` passes | PASS | 129 skills, 0 problems |
| 9 | `npm run validate` passes for `skills/qa-task/` and `skills/qa-story/` | PASS | Both `✓` (cycle 3). Neither skill changed since |
| 10 | `CHANGELOG.md` `[Unreleased]` names both changes | PASS | `changelog-cites.sh task.322` → `cites (task 322)` |

Criteria drift: `clean` (base: review commit).

---

## Red-first evidence

**Listing.** The shipped block was run under bash. It is § Red-first evidence for every new test in `mutation-proving.md`. Its inputs:
- `{merge-base}` = `b00e26242bab724537bd2324a6729222d7cae067`
- `{head}` = `8db18fda0964dd91a02d2251dc64e9af0e276ed9`
- `{test-pathspec}` = `'*.test.mjs' '*.test.js'`

It exited 0 and listed 2 files and 27 new tests. It left no worktree behind.

**Proofs.** Each mutation ran at this head in the scratch worktree:
- M1 to M10 are as in cycle 3.
- **M11**: the head plan check is off (`tap`).
- **M12**: the suite filter is off (`readTap`).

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
| `shared/resources/tests/red-first.test.mjs` | a load-failure entry with a proof → ok, and without one → unproven | load-failure | load-failure | M1 → `a load-failure entry with a proof → ok, and without one → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a row inside a fenced block is not a row → missing | load-failure | load-failure | M2 → `a row inside a fenced block is not a row → missing` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a name with a pipe, a backtick or a newline is matched as the table writer writes it | load-failure | load-failure | M1 → `a name with a pipe, a backtick or a newline is matched as the table writer writes it` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | an empty list → no-tests | load-failure | load-failure | M3 → `an empty list → no-tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a list that is not JSON, or a report that does not read → usage, exit 2 | load-failure | load-failure | M4 → `a list that is not JSON, or a report that does not read → usage, exit 2` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: the procedure's block lists the new tests of a branch, with their results | load-failure | load-failure | M1 → `bash: the procedure's block lists the new tests of a branch, with their results` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: a moved test file is listed under its new path, with every test it holds | load-failure | load-failure | M8 → `bash: a moved test file is listed under its new path, with every test it holds` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: a branch that changes no test file lists nothing, and check says no-tests | load-failure | load-failure | M3 → `bash: a branch that changes no test file lists nothing, and check says no-tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: the procedure's block lists the new tests of a branch, with their results | load-failure | load-failure | M1 → `zsh: the procedure's block lists the new tests of a branch, with their results` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: a moved test file is listed under its new path, with every test it holds | load-failure | load-failure | M8 → `zsh: a moved test file is listed under its new path, with every test it holds` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: a branch that changes no test file lists nothing, and check says no-tests | load-failure | load-failure | M3 → `zsh: a branch that changes no test file lists nothing, and check says no-tests` → red · covered |
| `tests/explore-prompts-no-write.test.js` | every prompt that allows execution says how a process it starts is ended | red | asserts | M5 → `every prompt that allows execution says how a process it starts is ended` → red · covered |
| `tests/explore-prompts-no-write.test.js` | mutation: removing the process rule from a copy of each prompt turns the check red | red | asserts | — |
| `tests/explore-prompts-no-write.test.js` | control: a made-up prompt that allows execution without the rule is red; one without the permission is not | green | passes without the change | M5 → `control: a made-up prompt that allows execution without the rule is red; one without the permission is not` → red · covered |

This record is valid for head `8db18fda0`. On this repository every own-tree run loaded, so T322-QA-11 does not affect the list above.

---

## Breaking Changes Validation

None declared, and none found.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: T322-QA-11 (CR-1): an own-tree load failure lists nothing at exit 0**
- **Severity**: HIGH
- **Category**: Functional (ambiguous signal)
- **Observation**: `tap` drops the own stream's line named after the file and lists what is left. When the own stream is itself a load failure, nothing is left. The command answers `0 new test(s)`, exits 0 and writes `[]`.
- **Reproduced by QA**: real node 26 TAP of a test file that imports a missing module, given as both `--head-tap` and `--own-tap` → rc 0, `[]`. Control: the same head with an own stream that loads → rc 0, `[{"name":"x","result":"load-failure"}]`.
- **Impact**: the file's new tests leave the list without a word, and `check` can answer `ok` for the rest. T322-QA-12 makes this the normal path for a suite that needs dependencies, so the severity is high, not medium.
- **Recommendation**: one classifier for a TAP stream (`finished`, `load-failure`, `unfinished`) and a closed set of accepted shapes for `tap`. The head must be `finished`, or `load-failure` with an own stream that is `finished`. Every other shape is refused with a reason and a non-zero exit, and each shape gets a red case.
- **Priority**: P1

### MEDIUM Severity Issues (1)

**Issue: T322-QA-12 (CR-2): the dependency link covers the base worktree only**
- **Severity**: MEDIUM
- **Category**: Documentation (executed procedure)
- **Observation**: the procedure says to link `node_modules` into `$SCRATCH/base` after the `worktree add`. The block also adds `$SCRATCH/head` for own-tree runs, and nothing says to link dependencies there.
- **Impact**: in a suite that needs dependencies, every own-tree run fails to load. Through T322-QA-11 that lists nothing.
- **Recommendation**: the prose covers both worktrees. Once T322-QA-11 is fixed, a missing link halts loudly.
- **Priority**: P2

### LOW Severity Issues (1)

- **T322-QA-13 (CR-3, advisory, not reproduced)**: `check` reads a proof's grammar, not whether the mutation ran. That is by design: the proof is QA's record. The claim is stated nowhere, so a reader can take `ok` for "every mutation ran". Fix: one sentence in the procedure and in `check`'s `ok` message.

**Total Issues**: HIGH: 1, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS
Unchanged.

### Reliability — FAIL
T322-QA-11: a file whose own-tree run fails to load leaves the list silently.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: `internal`, unchanged from earlier cycles.
- **Boundary signals**: none (`probe-boundary-signals.mjs` → `[]`).

### Maintainability — CONCERNS
Three cycles have each found a new way for `tap` to answer "nothing new" from a stream that does not show a finished run. Fixing them one shape at a time is the per-shape pattern that `qa-fix` Step 2.6 replaces with an allow-list.

---

## Code Review

**Correctness bugs (3):**
- [high/high] `shared/resources/red-first.js:459`: an own-tree load failure lists nothing at exit 0 → refuse it. **Reproduced by QA** (see Issues). Promoted: `T322-QA-11`.
- [medium/medium] `shared/resources/mutation-proving.md:616`: the head worktree gets no dependency link → cover both worktrees. Checked by QA: the prose at line 632 names `$SCRATCH/base` only, and the block adds `$SCRATCH/head` at line 616. Promoted: `T322-QA-12`.
- [low/low] `shared/resources/red-first.js:206`: a proof's outcome is self-reported → state the limit. Not reproduced: it is a property of the design, not a defect in the code. Advisory, recorded as `T322-QA-13`.

**Cleanups (0)**

Anchors: `finding-anchors.js --rev HEAD` → `ok` for all three.

Red-first check: `red-first.js check` → `{"reason":"ok","message":"every one of 27 new test(s) has a row; every green or load-failure row names a proof"}`.

Provenance: T322-QA-11 and -12 are in code and prose this branch adds. None is pre-existing.

**Mutation proofs:** M1–M12 at this head, 12 of 12 run, each red on the predicted test.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `red-first.test.mjs` + `explore-prompts-no-write.test.js` at HEAD (scratch worktree baseline) | PASS, nothing red |
| Guards with `CI=true` (qa-fix cycle 3) | PASS 123/123 |
| Full fast gate on `8db18fda0` | PASS: 9116 tests, 0 failures |

---

## Test Artifacts

### Files Reviewed
`shared/resources/red-first.js`, `shared/resources/tests/red-first.test.mjs`, `shared/resources/mutation-proving.md`, `CHANGELOG.md`, and the bundled copies

### Test Commands Executed
```bash
bash <scratch>/c4/listing.sh   # the shipped block bound to b00e26242 / 8db18fda0: rc 0, 27 new tests
command node shared/resources/red-first.js tap --file f.test.mjs --base-tap base.tap --head-tap lf.tap --own-tap lf.tap --out n1.json   # rc 0, [] (T322-QA-11)
command node shared/resources/red-first.js tap --file f.test.mjs --base-tap base.tap --head-tap lf.tap --own-tap good.tap --out n2.json  # rc 0, one load-failure entry (control)
command node .agents/skills/qa-task/references/finding-anchors.js --findings-file <findings> --root . --rev HEAD --json
command node shared/resources/red-first.js check --names <names.json> --report <this report> --json
```

### Coverage Report
Not measured: this repository's suite has no coverage instrument.

---

## Recommendations

### Immediate Actions (Blocking)
1. T322-QA-11: give a TAP stream one classifier, and give `tap` a closed set of accepted shapes.
2. T322-QA-12: link dependencies into both worktrees.

### Short-term Actions (Non-Blocking)
1. T322-QA-13: state that `check` grades a proof's grammar, not its execution.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: One reproduced high (T322-QA-11). Cycle 3's three fixes hold and are mutation-proved.
**Quality Score**: 60/100

**Deployment Recommendation**: BLOCKED
**Conditions**: T322-QA-11 and T322-QA-12 fixed and re-reviewed.

---

**QA Report**: co-located at `task.322.qa.4.review-evidence-is-complete-and-clean.md`
**Gate File**: co-located at `task.322.gate.4.review-evidence-is-complete-and-clean.yml`
**Next Steps**: `/qa-fix` for T322-QA-11 to T322-QA-13, then QA cycle 5 (the last gate in the budget).
