# QA Report: Task 338 - red-first.js lists subtests declared after a runtime t.skip()

**Task**: [task.338.red-first-runtime-skip-subtests.md](./task.338.red-first-runtime-skip-subtests.md)
**Gate File**: [task.338.gate.1.red-first-runtime-skip-subtests.yml](./task.338.gate.1.red-first-runtime-skip-subtests.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: PASS

---

## Executive Summary

One condition in `newTests` changed, so every skipped or todo TAP entry is kept from base subtraction. The new real-node test was red on the merge base, the whole file is green on the head, and restoring the old condition turns exactly that test red. The diff review raised two low, advisory findings about todo parents, which the task accepts as over-listing by design.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1003, OPEN, head `107561b78`)

### Testing Approach

- [x] Automated Testing (unit, real-node TAP)
- [x] Regression Testing
- [x] Code Review

### Review Methodology

Adaptive strategy override: lite mode — direct tools only. One read-only Explore subagent ran the Step 3b diff review (dispatched 21:24:41Z, returned in 40804 ms per its completion notice).

Diff review: code review (`red-first.js` is code). First review, whole branch diff; bundled `skills/*/references/` copies and the task directory excluded from the patch.

CI on 107561b78114: pending

Step 4b: `mutation-proving.md` carries fenced bash blocks, so the engine ran with `--diff-base` the merge base. Changed blocks: 0 (the change is prose only). File-level: 1 runnable, 0 placeholder, 3 mutating. No findings.

Standards-named validation: `npm run validate -- skills/<changed-skill>/` applies to changed skills; this change touches no `SKILL.md`, only generated `references/` copies, and `npm run bundle:check` covers those (0 problems).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: the rule and its test | PASS | Verified | `red-first.js:593` reads `const unseen = Boolean(l.directive);`; new test at `red-first.test.mjs` red on base, green on head |
| Phase 2: prose, bundle and proof | PASS | Verified | `mutation-proving.md` and the header doc state the rule; CHANGELOG cites task 338; bundle in sync; mutation proved below |

**Overall Phase Completion**: 2/2 phases passed

---

## Success Criteria Verification

**Functional:**

| Criterion | Target | Actual | Status | Notes |
| --- | --- | --- | --- | --- |
| 1. The reproduction lists `rs` with result `green` | `rs` listed green | `rs` listed green | PASS | Held by the new test, which runs the reproduction (base `rs{c}`, head `rs{c; t.skip(); return; c2}`) through `cli tap … --out` and asserts `[{ file, name: "rs", result: "green" }]` |
| 2. A real-node test covers the shape and was red before the change | red on the merge base | red | PASS | Red-first table below: the branch adds exactly 1 test, `red` on the merge base |
| 3. Restoring the old condition turns that test red (recorded here) | the new test red | the new test red, only it | PASS | Mutation record below |

**Performance:** Not applicable, as the criterion states.

**Code Quality:**

| Criterion | Target | Actual | Status | Notes |
| --- | --- | --- | --- | --- |
| `npm run test:remote` passes | green | TEST_EXIT=0, 9437 tests, 0 fail | PASS | Fast gate on the LAN server (`CI=true npm run test:remote`) at Step 3, same content as head `107561b78`. `red-first.test.mjs` re-run this cycle: 33/33 |
| `npm run bundle:check` passes | 0 problems | 0 problems | PASS | 129 skills checked |
| `prettier --check` on the changed files | clean | clean | PASS | Probe: `prettier --file-info` reports both files `ignored: false`, parser `babel`, so the check read them. The changed Markdown is excluded by `.prettierignore`; the criterion is read for the changed JS files |

**Migration:**

| Criterion | Target | Actual | Status | Notes |
| --- | --- | --- | --- | --- |
| `mutation-proving.md` and `CHANGELOG.md` state the rule | both | both | PASS | `mutation-proving.md:574-578`; `changelog-cites.sh task.338` → `cites (task 338)` |

**Criteria drift:** `criteria-drift.js` → `clean` (base: review-commit), no changed criterion.

### Red-first evidence

Listing run with the `mutation-proving.md` block (scratch worktrees at the merge base and `107561b78`): 1 new test.

| File | Test | On the merge base | Why | Proof |
| :-- | :-- | :-- | :-- | :-- |
| `shared/resources/tests/red-first.test.mjs` | real node TAP: a test skipped at runtime after a subtest ran is listed, and a subtest declared after the skip needs its proof | red | asserts | |

### Mutation record (criterion 3)

Snapshot with `cp`, mutated with the file tool, restored with the file tool; `cmp` against the snapshot printed nothing and `git status --porcelain` matched its state before the mutation.

```bash
# mutated shared/resources/red-first.js:593 to `const unseen = l.directive && l.childless;`
env -u NODE_TEST_CONTEXT "$(command -v node)" --test --test-reporter=tap shared/resources/tests/red-first.test.mjs | grep '^not ok'
# not ok 18 - real node TAP: a test skipped at runtime after a subtest ran is listed, and a subtest declared after the skip needs its proof
# ℹ pass 32 / ℹ fail 1
# restored: 33 pass, 0 fail
```

**Mutation-prove:** restore `l.directive && l.childless` in `newTests` → `real node TAP: a test skipped at runtime after a subtest ran is listed, and a subtest declared after the skip needs its proof` → red · covered ·

---

## Breaking Changes Validation

None documented, none found. `tap` may list one more entry for an unchanged skipped or todo test; no caller's interface changes.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (2, advisory)

- CR-1 and CR-2 under Code Review. Neither enters the gate: CR-1 is medium confidence and not reproduced by QA, and the over-listing it describes is accepted by the task (§ 3 Important Clarifications); CR-2 is a cleanup.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2 (advisory)

---

## NFR Assessment

### Performance — PASS
One boolean in an existing loop. No measurable change.

### Reliability — PASS
The change only widens what is listed (the safe direction); `tap`'s refusal paths are untouched. Rollback is a revert plus `npm run bundle`.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. Candidate named: `newTests` in `red-first.js`. It filters runner TAP that the QA step itself produced into a list; it accepts or rejects no external input, and its `false` prevents no action (a kept entry only asks for one more proof). The criteria carry no boundary signal (`probe-boundary-signals.mjs` → `[]`).

### Maintainability — PASS
Comment, header doc and procedure prose updated together. CR-2 notes the prose is imprecise for todo parents; advisory.

---

## Code Review

**Correctness bugs (1):**

- [low/medium] `shared/resources/red-first.js:593` — For a TODO test with subtests the new rule over-lists: node runs a todo body to completion, so an unchanged todo parent identical to the base is now always listed as needing a proof. → Restrict the with-children exemption to SKIP, or keep the rule and state that todo parents are over-listed on purpose.

**Cleanups (1):**

- `shared/resources/mutation-proving.md:577` — The prose "its children are still matched/subtracted" and "a body that did not finish" is not accurate for todo parents: node marks every child of a todo test `# TODO`, so those children are listed too. → Qualify both statements to say they apply to skipped entries.

No finding promoted to `top_issues` (CR-1 is not high confidence and was not reproduced by QA; the task accepts todo over-listing by design). Both anchors checked `ok` by `finding-anchors.js` at `--rev HEAD`.

mutation-proven: restore `l.directive && l.childless` → the runtime-skip test → covered

---

## Regression Testing

| Area | Result |
| --- | --- |
| `red-first.test.mjs` (incl. the skipped-describe control test) | PASS, 33/33 |
| Full fast gate (`ci:fast`) at Step 3 | PASS, 9437 tests, 0 fail |
| Bundled consumers (`qa-task`, `qa-story` and four more) | PASS, `bundle:check` 0 problems |

---

## Test Artifacts

### Files Reviewed

- `shared/resources/red-first.js`
- `shared/resources/tests/red-first.test.mjs`
- `shared/resources/mutation-proving.md`
- `CHANGELOG.md`

### Test Commands Executed

```bash
env -u NODE_TEST_CONTEXT "$(command -v node)" --test shared/resources/tests/red-first.test.mjs
npm run -s bundle:check
./node_modules/.bin/prettier --check shared/resources/red-first.js shared/resources/tests/red-first.test.mjs
./node_modules/.bin/prettier --file-info shared/resources/red-first.js
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task-file> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task-file> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.338
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file shared/resources/mutation-proving.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1003
```

### Coverage Report

Not measured (the repository reports no coverage for `shared/resources`).

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. CR-2: say in `mutation-proving.md` and the `newTests` comment that children of a todo test carry `# TODO` themselves and are listed too.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: All three functional criteria hold with committed evidence; the one new test was red first and is the only test the mutation turns red; no HIGH or MEDIUM finding.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.338.qa.1.red-first-runtime-skip-subtests.md`
**Gate File**: co-located at `task.338.gate.1.red-first-runtime-skip-subtests.yml`
**Next Steps**: Step 5c PR review, then `/finalise`.
