# QA Report: Task 357 - finalise on an already-merged PR: CI reading 2 and the resolver body rung

**Task**: [Link to task document](./task.357.finalise-merged-pr-ci-and-body-rung.md)
**Gate File**: [task.357.gate.2.finalise-merged-pr-ci-and-body-rung.yml](./task.357.gate.2.finalise-merged-pr-ci-and-body-rung.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-08
**Testing Completed**: 2026-12-08
**Gate Status**: CONCERNS

---

## Executive Summary

QA cycle 2 is a re-review of PR #1045 at `4c09e429c92f`, with a full-branch refute pass. Both cycle 1 findings are fixed. The merge-commit hash predicate is probed by the engine: 30 cases executed, verdict `engages`, 0 escaped. The refute pass reproduced two new defects next to the cycle 1 fix:

- Step 7 can label the acceptance commit as the merge commit (medium).
- The poll's `--commit` check accepts a two-line value (low).

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T357-QA-1: a ref name is accepted as the merge commit | ✅ FIXED | `pr_read_merge_commit_ok` gates the resolver and 6c. The refusal tests pass: 6 shapes × 2 shells in the resolver, and 3 in 6c. The 6c guard was mutated to `true` and 3/3 tests went red. |
| T357-QA-2: the boundary had no executed probe | ✅ FIXED | `security-probe.mjs` was run on `shell-fn:shared/resources/pr-read.sh#pr_read_merge_commit_ok`: 30 executed, `engages`, 0 escaped ([run record](./task.357.qa.2.security.run.json)). |

---

## New Findings This Cycle

- **[medium]** `skills/finalise/SKILL.md:2874`: Step 7's merged branch labels `CI_HEAD_2` as the merge commit, but never binds `CI_HEAD_2` in that block. → Read it from 6c's head file, and HALT when it is empty or equals the acceptance head. (T357-QA-3)
- **[low]** `shared/resources/finalise-ci-poll.sh:36`: the `--commit` hash check is line-oriented, so a two-line value passes. → Use a whole-string check. (T357-QA-4)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1045)

### Review Methodology

- **Approach:** direct tools, plus one read-only refute reviewer (Explore).
- **Re-review scope:** unscoped. This is cycle 2, so the full branch diff was reviewed as a refute pass: `origin/develop...HEAD`, 14 non-generated files, a 1,400-line patch. Bundled `references/` copies were excluded because `bundle:check` holds them equal to source.
- **Diff review:** code review. Reviewer dispatched 09:08Z; returned after 85 s (`duration_ms` 85378).
- **CI:** `CI on 4c09e429c92f: pending`.
- **Step 4b:**
  - `skills/finalise/SKILL.md` has 53 blocks: 0 runnable, 2 placeholder, 51 mutating.
  - 5 of those blocks changed, and none executed: all 5 are refused as mutating by design. Findings emitted: `zero-blocks-executed` and `changed-blocks-not-executed`. The changed blocks run for real in `finalise-6c-head-read.test.mjs` and `finalise-post-merge-bug-route.test.mjs`.
  - `finalise-dod-fix-evidence-prompt.md` has no bash blocks.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: resolver body rung, merged arm | PASS | Verified | The hash predicate (cycle 1 fix) is in place. |
| Phase 2: 6c CI on the merge commit, plus the docs route | CONCERNS | Partial | The Step 7 label uses an unbound `CI_HEAD_2` (T357-QA-3), and the poll's hash check is line-oriented (T357-QA-4). |

**Overall Phase Completion**: 2/2 implemented; 1 with issues.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| Body rung confirms the item's own merged PR, and refuses another item's | PASS | `resolve-pr-number.test.mjs` (merged arm cases, bash + zsh) |
| 6c reads CI on the merge commit, with floor 0 and no engine | PASS | `finalise-6c-head-read.test.mjs`, `finalise-ci-poll.test.mjs` |
| The record names the merge commit and says the acceptance commit was not gated | CONCERNS | The 6c reader is tested. Step 7's publication of the same line reads an unbound `CI_HEAD_2` (T357-QA-3). |
| NONE and FAILURE on the merge commit HALT (#4) | PASS | `finalise-6c-head-read.test.mjs`; the appended #4 text is an evidence note (`relaxes: false`) |
| A story or task on a base branch takes the docs route | PASS | `finalise-post-merge-bug-route.test.mjs` |
| Fix-evidence agent reads PR state from Step 3a | PASS | `finalise-dod-fix-evidence-prompt.md` |

- **Validation:** `npm run validate -- skills/finalise/` ✓.
- **CHANGELOG:** `cites (task 357)`.
- **Criteria drift:** `drift`, base `reviewed-blob`. #4 was appended, `relaxes: false`. This is unchanged from cycle 1.

---

## Breaking Changes Validation

None. `pr-read.sh` gains one function; its existing outputs are unchanged.

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: Step 7 labels an unbound CI_HEAD_2 as the merge commit (T357-QA-3)**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**:
  - What was run: lines 2869–2875 of `skills/finalise/SKILL.md`, plus the record line, with `finalise-ci-merged.txt` = `1045 <acceptance>` and `CI_HEAD_2` set to the acceptance head (as 6a binds it).
  - Output: `CI reading 2: SUCCESS @ aaaaaaaaaaaa (merge commit of PR #1045; the acceptance commit aaaaaaaaaaaa itself was not gated)`.
  - Control: with `CI_HEAD_2` taken from `finalise-ci-head-2.txt`, the output is `@ bbbbbbbbbbbb`.
- **Impact**: The canonical PR summary can misname the gated commit.
- **Recommendation**: Bind `CI_HEAD_2` from the head file inside the merged branch, with a HALT, and add an executed-prose test.
- **Priority**: P1

### LOW Severity Issues (1)

- **T357-QA-4**: `finalise-ci-poll.sh --commit $'abcdef1\nHEAD'` passes the hash check and falls through to the usage error. The control `--commit HEAD` is refused with "needs a commit hash". The only caller passes a 40-hex value from `rev-parse`, so this cannot be reached in practice today.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS
In merged mode, each poll sample makes one `gh api graphql` call. The open path is unchanged.

### Reliability — PASS
The merged arm fails closed when the merge commit is missing, not a hash, or does not resolve.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: measured
- **Probes executed**: 30 (`totals.executed` from `task.357.qa.2.security.run.json`; `escaped` 0)
- **Boundary**: true. The criteria use boundary signals: `never`, `refuses`.
- **Concern**: the sibling hash check in `finalise-ci-poll.sh` is weaker than the predicate (T357-QA-4).

### Maintainability — PASS
The hash check is defined once for the resolver and 6c. The poll script keeps its own copy, which T357-QA-4 proposes replacing.

---

## Code Review

**Correctness bugs (4):**
- [medium/high] `skills/finalise/SKILL.md:2874`: Step 7 publishes the merged label beside `CI_HEAD_2` without re-reading it from 6c's head file. → Re-read it, and HALT if it is empty. **Promoted as T357-QA-3. Reproduced by QA, with a control (above).**
- [medium/medium] `shared/resources/resolve-pr-number.sh:194`: the merged arm confirms on any checkout whose history contains the merge commit, but 6a diverts only `develop|main|master` to a docs branch. → Route every branch other than the item's own through the docs branch. Not reproduced, so it stays advisory, in `recommendations.future`.
- [low/high] `shared/resources/finalise-ci-poll.sh:36`: the `--commit` check is line-oriented. → Use a whole-string check. **Promoted as T357-QA-4. Reproduced by QA, with a control.**
- [low/low] `skills/finalise/SKILL.md:2871` ⚠️ unverified anchor (text-mismatch; the line is 2872): Step 7 trusts a leftover merged record without checking its PR number. → Compare it with `PR_NUMBER`. Advisory.

**Cleanups (0).**

Mutation proofs this cycle:

```
mutation-proven: 6c guard `pr_read_merge_commit_ok "$MERGE_REF"` → `true` → finalise-6c-head-read.test.mjs "a merge commit given as the ref name …" (3 tests) → covered
```

Boundary record: `boundary: true`; `probes_executed: 30`; `escaped: 0`.

---

## Regression Testing

| Area | Result |
| --- | --- |
| resolve-pr-number, finalise-6c-head-read, finalise-ci-poll, publish-boundary, unbound-default-reads | 107/107 pass |
| pr-read.test.sh | 19/19 pass |
| Fast gate at `4c09e429c` (qa-fix cycle 1) | 9,700 tests, 0 fail |

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/resolve-pr-number.test.mjs evals/shared/tests/finalise-6c-head-read.test.mjs shared/resources/tests/finalise-ci-poll.test.mjs shared/resources/tests/finalise-publish-boundary.test.mjs tests/unbound-default-reads.test.js
bash shared/resources/pr-read.test.sh
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:shared/resources/pr-read.sh#pr_read_merge_commit_ok' --cases-file tests/fixtures/shell-fn/pr-read-merge-commit.cases.json --fake-gh tests/fixtures/fake-gh --record docs/tasks/task.357.finalise-merged-pr-ci-and-body-rung/task.357.qa.2.security.run.json --json
npm run validate -- skills/finalise/
```

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix T357-QA-3 (Step 7 must bind `CI_HEAD_2`) and add a test for it.
2. Fix T357-QA-4 (the `--commit` check must be whole-string) and add a test for it.

### Short-term Actions (Non-Blocking)
1. CR-2: decide how epic-integration bases should route in 6a.
2. CR-4: check the merged record's PR number in Step 7.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: QA reproduced one medium finding and one low finding. Both cycle 1 findings are closed.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T357-QA-3 and T357-QA-4 are fixed and re-gated.

---

**Next Steps**: qa-fix cycle 2.
