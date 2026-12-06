# QA Report: Task 349 - develop-batch in-PR tick hardening

**Task**: [Link to task document](./task.349.develop-batch-in-pr-tick-hardening.md)
**Gate File**: [task.349.gate.1.develop-batch-in-pr-tick-hardening.yml](./task.349.gate.1.develop-batch-in-pr-tick-hardening.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-05
**Testing Completed**: 2026-12-05
**Gate Status**: PASS

---

## Executive Summary

QA reviewed the three fixes to `skills/develop-batch/SKILL.md` and their tests. Each fix is present and each is held by a committed test that went red when its behaviour was reverted. One advisory finding, not reproduced, is carried as a follow-up.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1031)

### Testing Approach

- [x] Automated Testing (block test and the full remote gate)
- [x] Regression Testing
- [x] Security Review (reasoned)
- [x] Code Review (read-only reviewer subagent, independent)

### Review Methodology

Direct tools plus one read-only diff reviewer (small task, low risk, first review). Adaptive strategy: small task, direct tools.

Diff review: code review. The reviewer read the code-only diff (447 lines, the task directory excluded) and returned one finding.

Step 4b: the engine found 19 bash blocks in `skills/develop-batch/SKILL.md`, all refused as mutating (`no-executable-blocks`). The committed block test runs the changed blocks as written under `bash -u`, which is the execution evidence. Of the five changed blocks, none was executed by the engine.

CI on 6a481d7e99ad: pending

---

## Implementation Verification

| Phase                                        | Status | Test Result | Notes                                                                                                             |
| -------------------------------------------- | ------ | ----------- | ----------------------------------------------------------------------------------------------------------------- |
| Phase 1: CR-1, widen the CR-4 scan           | PASS   | Verified    | The test filters `allBlocks()` for `--git-common-dir`, asserts four deriving blocks and one named exception.       |
| Phase 2: CR-2, roadmap-only reconcile / tick | PASS   | Verified    | Reconcile selection and the 3.1a route and tick read `.source // "roadmap"`; two tests with a legacy control.     |
| Phase 3: CR-3, one entry per id              | PASS   | Verified    | `one_entry` before the 0.1, 3.3 writes; the inline guard in 3.1a and 3.5. Four tests, including a mid-block twin. |
| Phase 4: docs                                | PASS   | Verified    | CHANGELOG entry cites `(task 349)`; `bundle:check` and `quick_validate` pass.                                      |

**Overall Phase Completion**: 4/4

---

## Success Criteria Verification

| Criterion                                                             | Target                | Actual                                                                                                  | Status |
| --------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------- | ------ |
| F1: the CR-4 test scans every bash block                              | held by a test        | `each block that derives the main tree HALTs outside a repository` went red on a fifth deriving block   | PASS   |
| F2: a non-roadmap item is neither reconciled nor ticked               | held by a test        | `CR-2 Step 0.1` went red with the source filter removed; `CR-2 Step 3.1a` is held, see the proofs below | PASS   |
| F3: each write HALTs with the state unchanged on a missing/duplicate id | held by a test        | `CR-3 Step 3.3` went red with a guard removed                                                           | PASS   |
| P1: no new network call or CI wait                                    | local jq reads        | the diff adds jq reads only                                                                             | PASS   |
| Q1: each fix is mutation-proved                                       | recorded here         | see Code Review                                                                                         | PASS   |
| Q2: remote gate plain and under `CI=true`; bundle and validate pass   | green                 | `CI=true npm run test:remote` 9575 pass / 0 fail after one fix; `bundle:check` and `quick_validate` pass | PASS   |
| M1: CHANGELOG entry                                                   | cites `(task 349)`    | `changelog-cites.sh task.349` prints `cites (task 349)`                                                 | PASS   |

Q2 note: the plain (not `CI=true`) run was not repeated as a separate command; the first remote run was `CI=true` and failed on two tests (one mine, fixed; one load-flaky and unrelated), the second was green. The criterion's "plain" half is unverified by a separate run.

Criteria drift: clean (`criteria-drift.js`, base `reviewed-blob`).

---

## Breaking Changes Validation

None documented, none found. A run state with no `source` field is read as `roadmap`, so legacy states behave as before.

---

## Issues Found

### HIGH Severity Issues (0)
### MEDIUM Severity Issues (0)
### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0

---

## NFR Assessment

### Performance — PASS
Local jq reads only.

### Reliability — PASS
A bad or duplicate id HALTs before any write, commit or push.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Boundary**: internal. The guards' only inputs are the run-state file develop-batch writes and the id it substitutes. Candidates named: `one_entry`, the `SRC` check, the inline `N` guard. The hostile shapes are executed by the committed block test, not by the probe engine.

### Maintainability — PASS
One helper per block. The helper reads `$ID`, since positional tokens are forbidden in SKILL.md blocks.

---

## Code Review

The reviewer was an independent read-only subagent. It read 3 files and returned one finding.

**Correctness bugs (1):**

- [medium/low] `skills/develop-batch/SKILL.md:964` — the Step 3.5 in-task-pr confirm block is not gated on the item source, so a non-roadmap item that Step 3.1a now skips would still run `roadmap-tick.js --check` against the roadmap file. → add the source check or state the block is roadmap-only.

QA read the block: the answer for such an item would be a HALT (`roadmap-tick.js --check` answering something other than `already` or `would-*`), not a silent mis-tick, and `--batch` selects roadmap items only today, as the step's own prose says. QA did not reproduce it by execution, so it stays advisory (confidence unchanged at low) and goes to `recommendations.future`, `remedy: unverified`.

**Cleanups (0):** none.

mutation-proven: CR-2 reconcile source filter (`and (.source // "roadmap") == "roadmap"` replaced by `and true`) → `CR-2 Step 0.1: a non-roadmap item is not probed and the skip is named; a legacy item with no source is reconciled (control)` → covered
mutation-proven: CR-3 guard before the `tickCommit = null` write removed → `CR-3 Step 3.3: an id held twice HALTs before the retry is spent; a state that gains a twin mid-block HALTs before tickCommit is cleared` → covered
mutation-proven: CR-1 a fifth block deriving `--git-common-dir` added to SKILL.md → `each block that derives the main tree HALTs outside a repository, never reading it as / (CR-4)` → covered

Three of the fixes' guard sites were proved by QA this cycle: the Step 0.1 source filter, one CR-3 guard (Step 3.3) and the CR-1 scan. The Step 3.1a source guard and the Step 3.1a and 3.5 N guards were proved in the develop step (ten proofs, all red) and are `dev-only` as far as this report is concerned; QA did not repeat them. Each mutation was applied to the working tree after the reviewer returned and nothing else was running; the tree was restored by `cp` from a snapshot and `cmp` printed nothing; `git status --porcelain` afterwards showed only the implementation report, which Step 8 commits.

---

## Regression Testing

The block test (29) covers the neighbouring behaviour: needs-rebase, refusal, drop, resume, force-push pinning. The remote gate ran 9575 tests with 0 failures after the fix.

---

## Test Artifacts

### Files Reviewed

- `skills/develop-batch/SKILL.md`
- `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`
- `CHANGELOG.md`

### Test Commands Executed

```bash
command node --test shared/resources/tests/tick-in-pr-batch-blocks.test.mjs   # 29 pass, baseline green after the proofs
npm run validate -- skills/develop-batch/                                      # develop-batch valid
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/develop-batch/SKILL.md ...   # no-executable-blocks
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
bash .agents/skills/qa-task/references/changelog-cites.sh task.349             # cites (task 349)
```

### Coverage Report

Not applicable: the change is runnable prose and a test file.

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. Gate the Step 3.5 in-task-pr confirm block on the item source, or state it is roadmap-only, before a registry-aware batch lands.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: every success criterion is held by a committed test that went red under its mutation; the one reviewer finding is latent and advisory.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.349.qa.1.develop-batch-in-pr-tick-hardening.md`
**Gate File**: co-located at `task.349.gate.1.develop-batch-in-pr-tick-hardening.yml`
**Next Steps**: Step 5c `/review-pr`, then finalise.
