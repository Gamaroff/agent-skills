# QA Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Task**: [Link to task document](./task.322.review-evidence-is-complete-and-clean.md)
**Gate File**: [task.322.gate.1.review-evidence-is-complete-and-clean.yml](./task.322.gate.1.review-evidence-is-complete-and-clean.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: CONCERNS

---

## Executive Summary

QA reviewed the whole branch diff: the new `red-first.js` engine, its procedure in `mutation-proving.md`, the two QA-skill citations, and the process rule in both reviewer prompts. Every planned piece is present, the suites are green, and all 18 new tests have a row with a held proof. But the diff review found three gaps in what the listing and the check accept, and QA reproduced each one by execution. Each lets `check` answer `ok` for a branch whose new tests are not all accounted for.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (13/13 plan items ticked)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#976, OPEN)

### Testing Approach

- [ ] Manual Testing
- [x] Automated Testing (unit, executed-prose)
- [ ] Performance Testing
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools: 4 phases, Low risk, first review. One read-only Explore subagent ran the Step 3b diff review: dispatched 2026-11-28T22:17:40Z, returned after 76973 ms (`duration_ms` of the completion notice).

Diff review: code review (the change set contains `.js` and `.mjs` files).

CI on f69373a136d9: pending

Step 4b: run over `shared/resources/mutation-proving.md`, `skills/qa-task/SKILL.md` and `skills/qa-story/SKILL.md`. Changed blocks: 1, and it was not executed. The engine refuses it as `mutating` (deny-list: `rm -rf`) and reports `changed-blocks-not-executed` (medium confidence). That block is the new red-first listing. The committed test `red-first.test.mjs` cuts it from the shipped document and runs it in a throwaway repository under bash and zsh (4 cases). QA also ran it on this branch (see Red-first evidence), so the advisory is answered. The two SKILL.md files have no changed block.

Mutations ran in a scratch worktree (`git worktree add --detach … HEAD`), after the diff reviewer had returned, never in the working tree. The worktree was removed afterwards and `git status --porcelain` matches its state at the start of this step.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The check | CONCERNS | Verified | `check`, its five reasons and the fence rule are present and tested. CR-1 (proof token) and CR-3 (leaf-name key) are gaps in it |
| Phase 2: The procedure and its callers | CONCERNS | Verified | The section, block and both citations are present. CR-2 (renames dropped) is in the block |
| Phase 3: The process rule | PASS | Verified | Both prompts carry the rule; the population test has a floor of 2, a mutation case and a control |
| Phase 4: Records and bundle | PASS | Verified | CHANGELOG cites task 322; `bundle:check` clean; `red-first.js` was added only to qa-task and qa-story |

**Overall Phase Completion**: 4/4 phases implemented, 2 with findings

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every row of the § 8 table holds in a test that drives the CLI | PASS | `red-first.test.mjs` cases 1–11 each drive the CLI through `spawnSync`; each one went red under a QA mutation (below) |
| 2 | The procedure's block, extracted and run, lists the new tests of a repository made for the test | PASS | `bash:` / `zsh:` block cases in `red-first.test.mjs` (`blockBy` on the shipped document); hand-written `EXPECTED` includes a test green on the base |
| 3 | `qa-task` and `qa-story` each cite the procedure once and restate none of it | PASS | One paragraph each, beside the mutation-proof record (`skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`); `gating-rule-restatements` and `qa-re-review-scope-parity` pass |
| 4 | Every prompt that allows execution carries the process rule, and a new one without it turns the test red | PASS | `explore-prompts-no-write.test.js`: population read from the tree (2 prompts), mutation case and made-up-prompt control; M5 below reds both |
| 5 | Not applicable: the check reads two files | PASS | Not applicable |
| 6 | Every new test was red before its change. The table is made by this task's own procedure (recorded in the QA report) | PASS | Red-first evidence below: listing run by the shipped block, 18 rows, `check` → `ok` |
| 7 | `npm run test:remote` passes | PASS | Fast gate run 3 (implementation report): 9107 tests, 0 failures, tmp-leak ratchet ok |
| 8 | `npm run bundle:check` passes | PASS | 129 skills checked, 0 problems |
| 9 | `npm run validate` passes for `skills/qa-task/` and `skills/qa-story/` | PASS | Both `✓` at 2026-11-28T22:22Z |
| 10 | `CHANGELOG.md` `[Unreleased]` names both changes | PASS | `changelog-cites.sh task.322` → `cites (task 322)`; one Added and one Changed entry |

Criteria drift: `clean` (base: review commit).

---

## Red-first evidence

Listing: the shipped block (`mutation-proving.md` § Red-first evidence for every new test), cut with `blockBy` and run under bash with `{merge-base}` = `b00e26242bab724537bd2324a6729222d7cae067`, `{head}` = `f69373a136d9a8808868678fe50cc9b2a8026221`, `{test-pathspec}` = `'*.test.mjs' '*.test.js'`. It exited 0, listed 2 files and 18 new tests, and removed its own worktrees. `red-first.test.mjs` fails to load over the merge base (`red-first.js` is absent there), so its 15 names came from the head's own tree.

Proofs (QA mutations, each in the scratch worktree, each restored with `cmp` silent):

- **M1** `check`: every entry reported missing (`if (!hits)` → `if (true)`)
- **M2** `readRows`: fence rule off (`isFenceLine(line)` → `… && false`)
- **M3** `check`: empty list not refused (`names.length === 0` → `=== -1`)
- **M4** `validateNames`: any `result` accepted (`!RESULTS.includes(e.result)` → `false`)
- **M5** `processRuleProblem`: ignores the rule (returns `text.includes(EXECUTES)`)

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/red-first.test.mjs` | every new test has a row, all red → ok | load-failure | load-failure | M1 → `every new test has a row, all red → ok` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | one of three has no row → missing, that one named | load-failure | load-failure | M1 → `one of three has no row → missing, that one named` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | two tests of one name in two files, one row → missing, the other file named | load-failure | load-failure | M1 → `two tests of one name in two files, one row → missing, the other file named` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry with a row and no proof → unproven | load-failure | load-failure | M1 → `a green entry with a row and no proof → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry whose row names a proof token other than covered → unproven | load-failure | load-failure | M1 → `a green entry whose row names a proof token other than covered → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a green entry whose proof ends covered → ok (control for the two above) | load-failure | load-failure | M1 → `a green entry whose proof ends covered → ok (control for the two above)` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a load-failure entry with a proof → ok, and without one → unproven | load-failure | load-failure | M1 → `a load-failure entry with a proof → ok, and without one → unproven` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a row inside a fenced block is not a row → missing | load-failure | load-failure | M2 → `a row inside a fenced block is not a row → missing` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a name with a pipe, a backtick or a newline is matched as the table writer writes it | load-failure | load-failure | M1 → `a name with a pipe, a backtick or a newline is matched as the table writer writes it` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | an empty list → no-tests | load-failure | load-failure | M3 → `an empty list → no-tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | a list that is not JSON, or a report that does not read → usage, exit 2 | load-failure | load-failure | M4 → `a list that is not JSON, or a report that does not read → usage, exit 2` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: the procedure's block lists the new tests of a branch, with their results | load-failure | load-failure | M1 → `bash: the procedure's block lists the new tests of a branch, with their results` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | bash: a branch that changes no test file lists nothing, and check says no-tests | load-failure | load-failure | M3 → `bash: a branch that changes no test file lists nothing, and check says no-tests` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: the procedure's block lists the new tests of a branch, with their results | load-failure | load-failure | M1 → `zsh: the procedure's block lists the new tests of a branch, with their results` → red · covered |
| `shared/resources/tests/red-first.test.mjs` | zsh: a branch that changes no test file lists nothing, and check says no-tests | load-failure | load-failure | M3 → `zsh: a branch that changes no test file lists nothing, and check says no-tests` → red · covered |
| `tests/explore-prompts-no-write.test.js` | every prompt that allows execution says how a process it starts is ended | red | asserts | M5 → `every prompt that allows execution says how a process it starts is ended` → red · covered |
| `tests/explore-prompts-no-write.test.js` | mutation: removing the process rule from a copy of each prompt turns the check red | red | asserts | — |
| `tests/explore-prompts-no-write.test.js` | control: a made-up prompt that allows execution without the rule is red; one without the permission is not | green | passes without the change | M5 → `control: a made-up prompt that allows execution without the rule is red; one without the permission is not` → red · covered |

Check: `red-first.js check --names <names.json> --report <this report> --json` → `ok`, 18 of 18 new tests have a row, and every `green` or `load-failure` row names a proof. Every proof here genuinely ends `covered`, so the CR-1 gap in `hasProof` does not affect this result.

This record is valid for head `f69373a13`. The fixes for CR-1 to CR-3 will change `red-first.js` and add tests, so the next cycle lists and proves again.

---

## Breaking Changes Validation

None declared (task § 5), and none found: `red-first.js` is new, and the prompt and skill changes are additive.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (3)

**Issue: CR-1 — a proof reading `not covered` counts as held**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: `hasProof` reads only the last word of the Proof cell. A `green` row whose proof is `drop it → not covered` makes `check` answer `ok`.
- **Impact**: A row stating that the proof failed meets the criterion, which is the sampling defect this task exists to close.
- **Recommendation**: Read the outcome token after the last `→`/`·` separator and require it to be exactly `covered`, or refuse a `covered` preceded by a negation. Add a red case for `not covered`.
- **Priority**: P2

**Issue: CR-2 — a renamed test file is dropped from the list**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: `git diff --name-only --diff-filter=AM` detects renames, so a moved test file has status `R` and is filtered out, along with every test it adds.
- **Impact**: `check` can answer `ok` while the moved file's new tests have no row.
- **Recommendation**: Pass `--no-renames`, so a rename lists the head path as `A`, and add a renamed-file case to the block test.
- **Priority**: P2

**Issue: CR-3 — tests are keyed by leaf name only**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: `readTap` keeps only the leaf TAP name. A new `describe("s2", () => test("t"))` beside a base `describe("s1", () => test("t"))` lists only the suite `s2`, never its test `t`. Two same-named new tests in different suites merge into one entry.
- **Impact**: A new test is missing from the list whenever its leaf name exists elsewhere in the file.
- **Recommendation**: Key each test on its suite path, built from TAP indentation, in both the base set and the head entries. Add a red case with two suites sharing a leaf name.
- **Priority**: P2

### LOW Severity Issues (1)

- QA's own: on a load failure the block prints `needs-own-tap: … failed to load over the merge base` on stdout before it retries with the head's tree. This is the normal path for a new test file, and the line reads like an error. Advisory.

**Total Issues**: HIGH: 0, MEDIUM: 3, LOW: 1

---

## NFR Assessment

### Performance — PASS
Only the test files the branch adds or changes are run. On this branch the listing ran 2 files.

### Reliability — CONCERNS
The listing cleans up its worktrees on success and on every HALT path (checked: `git worktree list` shows no leftover). CR-2 and CR-3 are reliability gaps in what it enumerates.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: `internal`. `shared/resources/red-first.js#check` reads two artefacts this pipeline writes: the names file the procedure's own block writes, and the QA report this skill writes. No corpus sink models a QA-report table. `markdown-structure` models the implementation report, and its legitimate cases would be refused as the wrong document.
- **Boundary signals**: none (`probe-boundary-signals.mjs` found no boundary phrase in the criteria).
- The process rule narrows what a reviewer may do. The block takes its inputs as substituted placeholders, quotes every expansion, and writes only under `{scratch}` and `{out}`.

### Maintainability — PASS
The engine follows the `finalise-record-preflight.js` CLI pattern (`--json`, `reason`, `process.exitCode`). The table has one writer (`table`) and one reader (`check`), and the procedure is cited rather than restated.

---

## Code Review

**Correctness bugs (3):**
- [medium/high] `shared/resources/red-first.js:179` — hasProof reads only the last word, so `not covered` counts as a held proof → reject a negated `covered`; add a red case. **Reproduced by QA**: a proof ending `not covered` → `ok`. Control: a proof ending `dev-only` → `unproven`. Promoted: `T322-QA-1`.
- [medium/high] `shared/resources/mutation-proving.md:589` — `--diff-filter=AM` drops a renamed test file → pass `--no-renames`; add a rename case. **Reproduced by QA**: `git mv` plus one new test gives `R083 t/old.test.mjs t/new.test.mjs`, and the shipped filter lists nothing. Control: `--no-renames` lists `t/new.test.mjs`. Promoted: `T322-QA-2`.
- [medium/medium] `shared/resources/red-first.js:382` — tests keyed by leaf name only → key on the suite path; add a two-suite case. **Reproduced by QA**: the head adds `s2 > t` beside a base `s1 > t`, and `tap` lists `["s2"]`. Control: a new leaf `u` lists `["u"]`. Origin: code-review, reproduced by QA (5d). Confidence recorded as returned (medium). Promoted: `T322-QA-3`.

**Cleanups (0)**

Provenance (5b): all three are in code this branch adds (`red-first.js` and the procedure section are new), so none is pre-existing.

**Boundary:** `internal` (see Security). `probes_executed: 0`, `escaped: 0`.

**Mutation proofs:** M1–M5 above, 5 of 5 run, each red on the predicted test. Every outcome is `covered`.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `tests/explore-prompts-no-write.test.js` (existing 6 cases) | PASS |
| Fenced-shell guards (fence-balance, unbound-default-reads, optional-file-globs, payload-heredoc-ratchet, zsh-flag-expansion) | PASS (123/123, `CI=true`) |
| `doc-links.test.mjs` anchors, `test-harness-concurrency.test.js` spawn budget | PASS after fast-gate run 2's fixes |
| Full fast gate | PASS: 9107 tests, 0 failures |

---

## Test Artifacts

### Files Reviewed
`shared/resources/red-first.js`, `shared/resources/tests/red-first.test.mjs`, `shared/resources/mutation-proving.md`, `shared/resources/code-review-prompt.md`, `shared/resources/qa-docs-only-review-prompt.md`, `tests/explore-prompts-no-write.test.js`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, `CHANGELOG.md`

### Test Commands Executed
```bash
command node --test shared/resources/tests/red-first.test.mjs tests/explore-prompts-no-write.test.js   # 24/24 pass (baseline in the scratch worktree)
npm run validate -- skills/qa-task/    # ✓
npm run validate -- skills/qa-story/   # ✓
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file shared/resources/mutation-proving.md --diff-base b00e26242 --json   # changed 1, executed 0 (mutating)
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
bash .agents/skills/qa-task/references/changelog-cites.sh task.322   # cites (task 322)
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 976   # CI on f69373a136d9: pending
command node shared/resources/red-first.js check --names <names.json> --report <this report> --json
# → {"reason":"ok","message":"every one of 18 new test(s) has a row; every green or load-failure row names a proof","missing":[],"unproven":[]}
```

### Coverage Report
Not measured: this repository's suite has no coverage instrument.

---

## Recommendations

### Immediate Actions (Blocking)
1. CR-1: make `hasProof` read the outcome token, not the last word.
2. CR-2: `--no-renames` in the listing block.
3. CR-3: key tests on their suite path.

### Short-term Actions (Non-Blocking)
1. Make the `needs-own-tap` line on the normal load-failure path read as information, not an error.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: The implementation is complete and well tested. Three reproduced medium gaps let `check` answer `ok` while a new test is unaccounted for.
**Quality Score**: 70/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: CR-1, CR-2 and CR-3 fixed and re-reviewed.

---

**QA Report**: co-located at `task.322.qa.1.review-evidence-is-complete-and-clean.md`
**Gate File**: co-located at `task.322.gate.1.review-evidence-is-complete-and-clean.yml`
**Next Steps**: `/qa-fix` for T322-QA-1 to T322-QA-3, then QA cycle 2 (the refute pass).
