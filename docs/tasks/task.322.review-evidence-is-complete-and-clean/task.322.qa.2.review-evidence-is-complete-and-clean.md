# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.2.review-evidence-is-complete-and-clean.yml](./task.322.gate.2.review-evidence-is-complete-and-clean.yml)
**Previous Review**: [task.322.qa.1.review-evidence-is-complete-and-clean.md](./task.322.qa.1.review-evidence-is-complete-and-clean.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2 is the refute pass. It re-read the whole branch diff to find the claim that is false, starting with cycle 1's three fixes. All three fixes hold, and each is held by a committed test that goes red when the fix is reverted. The refute pass found four new gaps, all in `red-first.js`, and QA reproduced each by execution with a control. Two are medium: a duplicated suite path collapses two tests into one entry, and a Proof cell holding only `covered` counts as a held proof. Two are low: YAML diagnostic lines that look like test lines are read as tests, and the documented proof form, which ends in a trailing `·`, is graded unproven.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T322-QA-1: a proof ending `not covered` counted as held | ✅ FIXED | `hasProof("drop the sort → not covered")` → false. Mutation M6 (restore the last-word rule) reds `a proof whose outcome token negates covered → unproven; …` |
| T322-QA-2: a renamed test file was dropped | ✅ FIXED | The listing block passes `--no-renames`. M8 (drop it) reds the bash and zsh `a moved test file is listed …` tests |
| T322-QA-3: tests keyed by leaf name only | ✅ FIXED | `s2 > t` is listed beside a base `s1 > t`. M7 (leaf-only name) reds `a test is keyed on its suite path: …` |

---

## New Findings This Cycle

- **[medium]** `shared/resources/red-first.js:412`: two tests with the same suite path in one file collapse into one entry, and a duplicate of a base test's path is never listed → key on the suite path plus its occurrence, or refuse a duplicated path (T322-QA-4)
- **[medium]** `shared/resources/red-first.js:188`: a Proof cell that holds only `covered` counts as a held proof → require a mutation and a red test before the outcome token (T322-QA-5)
- **[low]** `shared/resources/red-first.js:347`: lines inside a YAML diagnostic block that read `ok N - …` / `not ok N - …` become phantom tests → skip `---` … `...` blocks (T322-QA-6)
- **[low]** `shared/resources/red-first.js:188`: the documented Recording-it form ends in a trailing `·`, so a held proof pasted as written is graded unproven → strip trailing separators (T322-QA-7)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#976, OPEN, head `7d284137d`)

### Testing Approach

- [ ] Manual Testing
- [x] Automated Testing (unit, executed-prose)
- [ ] Performance Testing
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Re-review: the prior gate was CONCERNS with 3 open findings, and the code had moved since its head (`code-moved-since-gate.sh` → 1). Direct tools, plus one read-only Explore subagent for the Step 3b refute pass. It was dispatched at 2026-11-28T22:44:48Z and returned after 146684 ms (`duration_ms` of the completion notice).

Re-review scope: unscoped (cycle 2 refute pass, whole `origin/develop...HEAD` diff, 4156 lines). `SAFETY_REPROBE=false`: clause 1 false from the gate, and no prior finding is on a safety axis.

Diff review: code review (the change set contains `.js` and `.mjs` files).

CI on 7d284137dfd3: pending

Step 4b: `shared/resources/mutation-proving.md` against the merge base. Changed blocks: 1, executed: 0. The engine classifies it `mutating` (deny-list: `rm -rf`) and reports `changed-blocks-not-executed` at medium confidence. That block is the red-first listing. The committed `red-first.test.mjs` runs it from the shipped document in a throwaway repository under bash and zsh (6 cases), and QA ran it on this branch (see Red-first evidence), so the advisory is answered. The two SKILL.md files have no changed block.

Mutations ran in a scratch worktree (`.claude/state/qa322-mut`, detached at HEAD). Each mutated file was snapshotted and restored, and `cmp` printed nothing after each. The reviewer's own probes ran in its `mktemp -d` directory. `git status --porcelain` outside the task directory is as it was when this step began.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The check | CONCERNS | Verified | Cycle 1's fixes hold. T322-QA-4, -5, -6 and -7 are new gaps in `readTap`, `tapEntries` and `hasProof` |
| Phase 2: The procedure and its callers | PASS | Verified | `--no-renames` is in the block, and the list and table prose describe suite paths and the outcome token |
| Phase 3: The process rule | PASS | Verified | Unchanged since cycle 1; M5 still reds both tests |
| Phase 4: Records and bundle | PASS | Verified | CHANGELOG updated for the fixes; `bundle:check` clean (commit hook) |

**Overall Phase Completion**: 4/4 phases implemented, 1 with findings

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | `red-first.test.mjs` CLI cases; each reds under a mutation (M1–M4, M6, M7) |
| 2 | The procedure's block, extracted and run, lists the new tests of a repository made for the test | PASS | bash and zsh block cases, including the rename case added in cycle 1 |
| 3 | `qa-task` and `qa-story` each cite the procedure once and restate none of it | PASS | Unchanged; one paragraph each |
| 4 | Every prompt that allows execution carries the process rule, and a new one without it turns the test red | PASS | `explore-prompts-no-write.test.js`; M5 reds both |
| 5 | Not applicable: the check reads two files | PASS | Not applicable |
| 6 | Every new test was red before its change (recorded in the QA report) | PASS | Red-first evidence below: 22 rows made by the shipped block, `check` → `ok` |
| 7 | `npm run test:remote` passes | PASS | Fast gate on `7d284137d` (qa-fix cycle 1): 9111 tests, 0 failures, tmp-leak ratchet ok |
| 8 | `npm run bundle:check` passes | PASS | 129 skills checked, 0 problems |
| 9 | `npm run validate` passes for `skills/qa-task/` and `skills/qa-story/` | PASS | Both `✓` at 2026-11-28T22:46Z |
| 10 | `CHANGELOG.md` `[Unreleased]` names both changes | PASS | `changelog-cites.sh task.322` → `cites (task 322)` |

Criteria drift: `clean` (base: review commit).

---

## Red-first evidence

Listing: the shipped block (`mutation-proving.md` § Red-first evidence for every new test), cut with `blockBy` and run under bash with `{merge-base}` = `b00e26242bab724537bd2324a6729222d7cae067`, `{head}` = `7d284137dfd3cd8d9ecbe648e2a9ee823583cfd3`, `{test-pathspec}` = `'*.test.mjs' '*.test.js'`. It exited 0, listed 2 files and 22 new tests, and removed its own worktrees. `red-first.test.mjs` fails to load over the merge base, so its 19 names came from the head's own tree.

Proofs. Each QA mutation ran in the scratch worktree, and each was restored with `cmp` silent:

- **M1** `check`: every entry reported missing (`if (!hits)` → `if (true)`)
- **M2** `readRows`: fence rule off (`isFenceLine(line)` → `… && false`)
- **M3** `check`: empty list not refused (`names.length === 0` → `=== -1`)
- **M4** `validateNames`: any `result` accepted (`!RESULTS.includes(e.result)` → `false`)
- **M5** `processRuleProblem`: ignores the rule (returns `text.includes(EXECUTES)`)
- **M6** `hasProof`: last word only (`token === "covered"` → `token.split(/\s+/).pop() === "covered"`); reds only the negated-token test, which M1 also reds
- **M7** `readTap`: leaf name only (ancestors dropped from `name`)
- **M8** listing block: `--no-renames` removed

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/red-first.test.mjs` | every new test has a row, all red → ok | load-failure | load-failure | M1 → `every new test has a row, all red → ok` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | one of three has no row → missing, that one named | load-failure | load-failure | M1 → `one of three has no row → missing, that one named` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | two tests of one name in two files, one row → missing, the other file named | load-failure | load-failure | M1 → `two tests of one name in two files, one row → missing, the other file named` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry with a row and no proof → unproven | load-failure | load-failure | M1 → `a green entry with a row and no proof → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry whose row names a proof token other than covered → unproven | load-failure | load-failure | M1 → `a green entry whose row names a proof token other than covered → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry whose proof ends covered → ok (control for the two above) | load-failure | load-failure | M1 → `a green entry whose proof ends covered → ok (control for the two above)` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a proof whose outcome token negates covered → unproven; a token of exactly covered after the last separator → ok | load-failure | load-failure | M1 → `a proof whose outcome token negates covered → unproven; a token of exactly covered after the last separator → ok` → red · covered |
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

Check: `red-first.js check --names <names.json> --report <this report> --json` → recorded under Test Commands Executed. Every proof here names a mutation and a red test before `covered`, so neither T322-QA-5 (a bare `covered`) nor T322-QA-7 (a trailing `·`) affects this result.

This record is valid for head `7d284137d`. The fixes for T322-QA-4 to -7 will change `red-first.js` and add tests, so the next cycle lists and proves again.

---

## Breaking Changes Validation

None declared, and none found.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**Issue: T322-QA-4 (CR-1): a duplicated suite path collapses two tests into one entry**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: `tapEntries` filters on `base.has(name)` and `dedupe` keys on file and name, so two tests with the same suite path in one file are one entry. Node allows two tests of one name. When a red and a green test share a path, the entry is `red` and the green one needs no proof. A new test whose path duplicates a base test's path is not listed at all.
- **Impact**: `check` can answer `ok` while a new green test has no proof, or no row.
- **Recommendation**: Count occurrences per path on both sides, and list the head's extra occurrences, keeping the worst result. Or refuse a file with duplicated paths with a reason of its own. Add a red case for each.
- **Priority**: P2

**Issue: T322-QA-5 (CR-2): a Proof cell holding only `covered` counts as held**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: With no `→` or `·`, the whole cell is the outcome token, so `covered` alone passes. It names no mutation and no test that went red, which is what the procedure asks a proof to carry.
- **Impact**: A row can meet the criterion with a self-reported verdict. The sampling defect the task closes then reappears as an unchecked word.
- **Recommendation**: Require at least one `→` segment before the outcome token, and add a red case for a bare `covered`.
- **Priority**: P2

### LOW Severity Issues (2)

- **T322-QA-6 (CR-3)**: `readTap` reads lines inside a YAML diagnostic block (`---` … `...`) as test lines. An error message that quotes `ok 1 - fake` yields the phantom tests `t > fake` and `t > bogus`. These over-list: they add rows that cannot be proven, and never hide a test. Skip the block.
- **T322-QA-7 (CR-4)**: `mutation-proving.md` § Recording it writes each proof ending `→ red · covered ·`. Pasted as written, the last segment is empty and the proof is graded unproven. Strip trailing separators, and test the documented form.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 2

---

## NFR Assessment

### Performance — PASS
Unchanged: only the test files the branch adds or changes are run (2 here).

### Reliability — CONCERNS
Cycle 1's enumeration gaps are closed. T322-QA-4 and T322-QA-6 are gaps in what the listing enumerates, in each direction.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: `internal`. `shared/resources/red-first.js#check` reads two artefacts this pipeline writes: the names file the procedure's block writes, and the QA report this skill writes. No corpus sink models a QA-report table. The reasoning is unchanged from cycle 1.
- **Boundary signals**: none (`probe-boundary-signals.mjs` → `[]`).

### Maintainability — CONCERNS
Three of cycle 2's four findings, and one of cycle 1's three, are in `hasProof` and `readTap`. Both parse free text: a Proof cell, and node's TAP stream. Each fix narrowed one shape and the refute pass found the next. That is the repeat-subject shape `qa-fix` Step 2.6 exists for. A fixed grammar for a proof (`<mutation> → <test> → <outcome>`) and a TAP reader that tracks YAML blocks would replace per-shape rules.

---

## Code Review

**Correctness bugs (4):**
- [medium/high] `shared/resources/red-first.js:412`: two tests with one suite path collapse into one entry, and a duplicate of a base test's path is never listed → key on path plus occurrence. **Reproduced by QA**: head `s > x` (red) and `s > x` (ok) → one entry, `red`. Head adds a second `s > a` beside a base `s > a` → `[]`. Control: a distinct new `s > b` → `[s > b, green]`. Promoted: `T322-QA-4`.
- [medium/medium] `shared/resources/red-first.js:188`: a bare `covered` cell counts as a held proof → require a `→` segment. **Reproduced by QA**: `hasProof("covered")` → true. Controls: `hasProof("dev-only")` → false; `hasProof("drop it → \`t\` → red · covered")` → true. Origin: code-review, reproduced by QA (5d). Confidence recorded as returned (medium). Promoted: `T322-QA-5`.
- [low/high] `shared/resources/red-first.js:347`: YAML diagnostic lines become tests → skip `---` … `...`. **Reproduced by QA**: an error block quoting `ok 1 - fake` and `not ok 2 - bogus` → `["t", "t > fake", "t > bogus"]`. Control: a plain error → `["t"]`. Promoted: `T322-QA-6`.
- [low/high] `shared/resources/red-first.js:188`: the documented proof form with a trailing `·` is graded unproven → strip trailing separators. **Reproduced by QA**: `hasProof("write X → \`t\` → red · covered ·")` → false. Control: the same without the trailing `·` → true. Promoted: `T322-QA-7`.

**Cleanups (0)**

Anchors: `finding-anchors.js --rev HEAD` → `ok` for all four.

Provenance (5b): all four are in `red-first.js`, which this branch adds. None is pre-existing.

**Boundary:** `internal` (see Security). `probes_executed: 0`, `escaped: 0`.

**Mutation proofs:** M1–M8 above, 8 of 8 run, each red on the predicted test. Every outcome is `covered`.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `red-first.test.mjs` + `explore-prompts-no-write.test.js` at HEAD (scratch worktree baseline) | PASS, nothing red |
| Guards with `CI=true` (qa-fix cycle 1) | PASS 108/108 |
| Full fast gate on `7d284137d` | PASS: 9111 tests, 0 failures |

---

## Test Artifacts

### Files Reviewed
`shared/resources/red-first.js`, `shared/resources/tests/red-first.test.mjs`, `shared/resources/mutation-proving.md`, `shared/resources/code-review-prompt.md`, `shared/resources/qa-docs-only-review-prompt.md`, `tests/explore-prompts-no-write.test.js`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, `CHANGELOG.md`

### Test Commands Executed
```bash
bash .agents/skills/qa-task/references/code-moved-since-gate.sh <task dir> <gate 1>   # 1
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file shared/resources/mutation-proving.md --diff-base b00e26242 --copy-as skills:.agents/skills --json   # changed 1, executed 0 (mutating)
npm run validate -- skills/qa-task/    # ✓
npm run validate -- skills/qa-story/   # ✓
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
bash .agents/skills/qa-task/references/changelog-cites.sh task.322   # cites (task 322)
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json   # []
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 976   # CI on 7d284137dfd3: pending
command node .agents/skills/qa-task/references/finding-anchors.js --findings-file <findings> --root . --rev HEAD --json   # ok
command node shared/resources/red-first.js check --names <names.json> --report <this report> --json
# → {"reason":"ok","message":"every one of 22 new test(s) has a row; every green or load-failure row names a proof"}
```

### Coverage Report
Not measured: this repository's suite has no coverage instrument.

---

## Recommendations

### Immediate Actions (Blocking)
1. T322-QA-4: count suite-path occurrences.
2. T322-QA-5: a proof needs a mutation and a red test before `covered`.

### Short-term Actions (Non-Blocking)
1. T322-QA-6: skip YAML diagnostic blocks in `readTap`.
2. T322-QA-7: accept the documented trailing `·`.
3. Consider Step 2.6's *narrow the contract* move for `hasProof`: one stated proof grammar, parsed once, instead of per-shape rules.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Cycle 1's three fixes hold and are mutation-proved. The refute pass found two medium and two low gaps in `red-first.js`, each reproduced.
**Quality Score**: 75/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T322-QA-4 and T322-QA-5 fixed and re-reviewed.

---

**QA Report**: co-located at `task.322.qa.2.review-evidence-is-complete-and-clean.md`
**Gate File**: co-located at `task.322.gate.2.review-evidence-is-complete-and-clean.yml`
**Next Steps**: `/qa-fix` for T322-QA-4 to T322-QA-7, then QA cycle 3.
