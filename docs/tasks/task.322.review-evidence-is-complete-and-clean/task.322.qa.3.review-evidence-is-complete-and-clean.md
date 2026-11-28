# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.3.review-evidence-is-complete-and-clean.yml](./task.322.gate.3.review-evidence-is-complete-and-clean.yml)
**Previous Review**: [task.322.qa.2.review-evidence-is-complete-and-clean.md](./task.322.qa.2.review-evidence-is-complete-and-clean.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 3 re-reviews the cycle 2 fix (`9016f76bd`). All four cycle 2 findings are fixed, and each fix is held by a test that goes red when it is reverted. The reviewer found three new issues in `red-first.js`, and QA reproduced each with a control:

- **Medium:** a runner that writes nothing (for example, it crashes before its first line) gives an empty TAP stream. That reads as "no new tests", exactly like a file that adds none, so its tests drop off the list without a word.
- **Low:** a new `describe` suite is listed as a test of its own, beside its children.
- **Low (cleanup):** the exported `REASONS` list leaves out `needs-own-tap`.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T322-QA-4: a duplicated suite path collapsed two tests into one entry | ✅ FIXED | Tests are counted. M9 (go back to a Set lookup) reds `two tests with one suite path are counted: …`. The rank upgrade is held by the same test (checked in qa-fix) |
| T322-QA-5: a bare `covered` cell counted as held | ✅ FIXED | The proof grammar needs 3 steps. M6 (outcome's last word only) and the qa-fix mutation (drop the 3-step rule) each red `a proof names a mutation and a red test before its outcome: …` |
| T322-QA-6: YAML diagnostic lines read as tests | ✅ FIXED | `readTap` skips `---` … `...`. M10 (skip off) reds `a YAML diagnostic block is data: …` |
| T322-QA-7: the documented trailing `·` graded a held proof unproven | ✅ FIXED | Trailing separators are stripped. The qa-fix mutation (keep them) reds the grammar test |

---

## New Findings This Cycle

- **[medium]** `shared/resources/red-first.js:412`: an empty head (or own) TAP stream gives zero new tests and exit 0, exactly like a real file that adds none. The block discards node's stderr and exit code, so a runner that wrote nothing drops its file's tests silently. Fix: refuse a stream with no top-level plan line (T322-QA-8).
- **[low]** `shared/resources/red-first.js:375`: the summary line node writes for a `describe` suite is listed as a test, so `describe("s", () => it("a"))` gives `s > a` and `s`. Fix: leave out lines whose diagnostic says `type: 'suite'` (T322-QA-9).
- **[low]** `shared/resources/red-first.js:61`: `REASONS` leaves out `needs-own-tap`, a reason `main` emits with exit 3. Fix: add it (T322-QA-10).

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#976, OPEN, head `9016f76bd`)

### Testing Approach

- [ ] Manual Testing
- [x] Automated Testing (unit, executed-prose)
- [ ] Performance Testing
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Re-review: the prior gate was CONCERNS with 4 open findings, and the code had moved since its head. Direct tools, plus one read-only Explore subagent for Step 3b, dispatched at 2026-11-28T23:12:28Z. It returned after 82396 ms (`duration_ms` of the completion notice).

Re-review scope: files changed since gate 2 (head 7d284137dfd3; 15 files) — default

Diff review: code review (the change set contains `.js` and `.mjs` files).

CI on 9016f76bd0d4: pending

Step 4b: `shared/resources/mutation-proving.md` against the merge base. One block changed and none ran: the engine classes it `mutating` and reports `changed-blocks-not-executed`. That block is the red-first listing. Since cycle 2 only its prose changed, not the block. The committed tests run the block under bash and zsh (6 cases), and QA ran it on this head (see Red-first evidence).

Mutations ran in a scratch worktree (`.claude/state/qa322-mut`, detached at HEAD). Each file was restored from a snapshot, `cmp` printed nothing after each run, and the worktree was then removed. The reviewer's probes and QA's reproductions ran in their own `mktemp -d` directories.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The check | CONCERNS | Verified | Cycle 2's fixes hold. T322-QA-8 to -10 are new |
| Phase 2: The procedure and its callers | PASS | Verified | The list and table prose describe counting, YAML blocks and the proof grammar |
| Phase 3: The process rule | PASS | Verified | Unchanged; M5 reds both tests |
| Phase 4: Records and bundle | PASS | Verified | CHANGELOG updated; `bundle:check` clean |

**Overall Phase Completion**: 4/4 phases implemented, 1 with findings

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | `red-first.test.mjs` CLI cases, each red under a mutation (M1–M4, M6, M7, M9, M10) |
| 2 | The procedure's block, extracted and run, lists the new tests of a repository made for the test | PASS | bash and zsh block cases |
| 3 | `qa-task` and `qa-story` each cite the procedure once and restate none of it | PASS | Unchanged |
| 4 | Every prompt that allows execution carries the process rule, and a new one without it turns the test red | PASS | M5 reds both tests |
| 5 | Not applicable: the check reads two files | PASS | Not applicable |
| 6 | Every new test was red before its change (recorded in the QA report) | PASS | Red-first evidence below: 25 rows from the shipped block, `check` → `ok` |
| 7 | `npm run test:remote` passes | PASS | Fast gate on `9016f76bd` (qa-fix cycle 2): 9114 tests, 0 failures, tmp-leak ratchet ok |
| 8 | `npm run bundle:check` passes | PASS | 129 skills, 0 problems |
| 9 | `npm run validate` passes for `skills/qa-task/` and `skills/qa-story/` | PASS | Both `✓` at 2026-11-28T23:17Z |
| 10 | `CHANGELOG.md` `[Unreleased]` names both changes | PASS | `changelog-cites.sh task.322` → `cites (task 322)` |

Criteria drift: `clean` (base: review commit).

---

## Red-first evidence

Listing: the shipped block from `mutation-proving.md` (§ Red-first evidence for every new test), run under bash with:
- `{merge-base}` = `b00e26242bab724537bd2324a6729222d7cae067`
- `{head}` = `9016f76bd0d4c1d2e442c44ec64b7e87fe6eb81b`
- `{test-pathspec}` = `'*.test.mjs' '*.test.js'`

It exited 0 and listed 2 files and 25 new tests. It left no worktree behind. `red-first.test.mjs` fails to load over the merge base, so its 22 names came from the head's own tree.

Proofs. Each QA mutation ran at this head in the scratch worktree, and each was restored with `cmp` silent:

- **M1** `check`: every entry is reported missing
- **M2** `readRows`: the fence rule is off
- **M3** `check`: an empty list is not refused
- **M4** `validateNames`: any `result` is accepted
- **M5** `processRuleProblem` ignores the rule
- **M6** `hasProof`: the outcome token is its last word only
- **M7** `readTap`: the name is the leaf only
- **M8** listing block: `--no-renames` is removed
- **M9** `newTests`: a Set lookup replaces the counts
- **M10** `readTap`: the YAML skip is off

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

This record is valid for head `9016f76bd`.

---

## Breaking Changes Validation

None declared, and none found.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**Issue: T322-QA-8 (CR-2): an empty TAP stream reads as "no new tests"**
- **Severity**: MEDIUM
- **Category**: Functional (ambiguous signal)
- **Observation**: `tap` with an empty head stream exits 0 and lists `[]`. A real file that adds no tests gives the same result. The listing block writes each run's TAP with `2>/dev/null` and does not read node's exit code. It cannot use the exit code, because a red test exits non-zero too. So a runner that wrote nothing (killed, out of memory, an unknown flag) cannot be told from a clean run.
- **Impact**: That file's new tests drop off the list, and `check` can answer `ok` for the rest.
- **Recommendation**: Refuse a head or own stream with no top-level plan line (`1..N`), with a reason of its own. Node writes the plan even for a file with no tests. Add a red case and a control.
- **Priority**: P2

### LOW Severity Issues (2)

- **T322-QA-9 (CR-1)**: a new `describe("s", () => it("a"))` lists `s > a` and `s`. The reviewer said a proof for the suite row "cannot exist", which is not so: a suite fails when its child fails, so the child's mutation reds the suite too. QA graded this low, from the reviewer's medium. The impact is extra rows, and it never hides a test. Fix: leave out a line whose diagnostic block has `type: 'suite'`. That changes the cycle 1 suite-path test's expected list (`["s2 > t", "s2"]` → `["s2 > t"]`).
- **T322-QA-10 (CR-3)**: the exported `REASONS` list leaves out `needs-own-tap`. Fix: add it to the list and to the header's reason table.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 2

---

## NFR Assessment

### Performance — PASS
Unchanged.

### Reliability — CONCERNS
T322-QA-8: a runner that writes nothing looks like a file with nothing new.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: `internal`. Same reasoning as cycles 1 and 2: the check reads only artefacts this pipeline writes.
- **Boundary signals**: none (`probe-boundary-signals.mjs` → `[]`).

### Maintainability — PASS
The proof grammar replaced per-shape rules. No finding this cycle is in `hasProof`.

---

## Code Review

**Correctness bugs (2):**
- [medium/medium] `shared/resources/red-first.js:412`: an empty head TAP stream gives zero new tests and exit 0 → refuse a stream with no plan. **Reproduced by QA**: an empty `head.tap` → rc 0 and `[]`. Control: the base stream as the head (a real run, nothing new) → rc 0 and `[]`, the same output. That sameness is the finding. Promoted: `T322-QA-8`.
- [medium→low/high] `shared/resources/red-first.js:375`: a `describe` suite is listed as a test → leave out `type: 'suite'` lines. **Reproduced by QA**: real node 26 TAP for `describe("s", () => it("a"))` → `[["s > a","green"],["s","green"]]`. Control: a flat new `test("b")` → `[["b","green"]]`. Severity lowered (see Issues). Promoted: `T322-QA-9`.

**Cleanups (1):**
- [low/high] `shared/resources/red-first.js:61`: `REASONS` leaves out `needs-own-tap` → add it. Checked: `main` sets `reason: "needs-own-tap"` (line 547), and the list holds five other reasons. Promoted: `T322-QA-10`.

Anchors: `finding-anchors.js --rev HEAD` → `ok` for all three.

Provenance: all three are in code this branch adds (`readTap`, `tap` and `REASONS` are part of `red-first.js`, new on the branch). None is pre-existing.

**Mutation proofs:** M1–M10 at this head, 10 of 10 run, each red on the predicted test.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `red-first.test.mjs` + `explore-prompts-no-write.test.js` at HEAD (scratch worktree baseline) | PASS, nothing red |
| Guards with `CI=true` (qa-fix cycle 2) | PASS 123/123 |
| Full fast gate on `9016f76bd` | PASS: 9114 tests, 0 failures |

---

## Test Artifacts

### Files Reviewed
`shared/resources/red-first.js`, `shared/resources/tests/red-first.test.mjs`, `shared/resources/mutation-proving.md`, `CHANGELOG.md`, and the bundled copies

### Test Commands Executed
```bash
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file shared/resources/mutation-proving.md --diff-base b00e26242 --copy-as skills:.agents/skills --json   # changed 1, executed 0 (mutating)
npm run validate -- skills/qa-task/    # ✓
npm run validate -- skills/qa-story/   # ✓
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
bash .agents/skills/qa-task/references/changelog-cites.sh task.322   # cites (task 322)
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json   # []
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 976   # CI on 9016f76bd0d4: pending
command node .agents/skills/qa-task/references/finding-anchors.js --findings-file <findings> --root . --rev HEAD --json   # ok
command node shared/resources/red-first.js check --names <names.json> --report <this report> --json
# → {"reason":"ok","message":"every one of 25 new test(s) has a row; every green or load-failure row names a proof"}
```

### Coverage Report
Not measured: this repository's suite has no coverage instrument.

---

## Recommendations

### Immediate Actions (Blocking)
1. T322-QA-8: refuse a TAP stream with no plan.

### Short-term Actions (Non-Blocking)
1. T322-QA-9: leave out suite summary lines.
2. T322-QA-10: add `needs-own-tap` to `REASONS`.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Cycle 2's four fixes hold and are mutation-proved. One medium and two lows are new, each reproduced.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T322-QA-8 fixed and re-reviewed.

---

**QA Report**: co-located at `task.322.qa.3.review-evidence-is-complete-and-clean.md`
**Gate File**: co-located at `task.322.gate.3.review-evidence-is-complete-and-clean.yml`
**Next Steps**: `/qa-fix` for T322-QA-8 to T322-QA-10, then QA cycle 4.
