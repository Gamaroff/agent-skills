# QA Report: Task 357 - finalise on an already-merged PR: CI reading 2 and the resolver body rung

**Task**: [task.357.finalise-merged-pr-ci-and-body-rung.md](./task.357.finalise-merged-pr-ci-and-body-rung.md)
**Gate File**: [task.357.gate.1.finalise-merged-pr-ci-and-body-rung.yml](./task.357.gate.1.finalise-merged-pr-ci-and-body-rung.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-08
**Testing Completed**: 2026-12-08
**Gate Status**: CONCERNS

---

## Executive Summary

First review of PR #1045 at `e793717a49d2`. Both phases are implemented and all six success criteria are held by green tests (134/134 across the changed and guarding suites). QA reproduced one defect in the new merged arm: a ref name such as `HEAD` given as the merge commit is accepted. The new boundary also has no executed engine probe.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`
- [x] Phases 1 and 2 ticked
- [x] Tests passing (fast gate run 3 at develop; 134/134 here)
- [x] Breaking change documented (PR body, CHANGELOG Changed bullet)
- [x] Code on `feature/task.357.*` with open PR #1045

### Review Methodology

Direct tools plus one Explore diff reviewer (first review, whole branch diff, 21 files, 2427-line patch). Reviewer returned in 84 s (`duration_ms` 83735). Diff review: code review.

CI on e793717a49d2: pending

Step 4b: `skills/finalise/SKILL.md`: 53 blocks (0 runnable, 2 placeholder, 51 mutating). 5 changed blocks, 0 executed: all 5 are refused as mutating by design (lines 527 `gh`, 2236 `git push`, 2461 `rm -rf`, 2547 helper with `rm -rf`, 2726 `-o`). Findings emitted: `zero-blocks-executed` (the 2 placeholder blocks, at lines 172 and 343, are unchanged) and `changed-blocks-not-executed`. The changed blocks run for real in `finalise-6c-head-read.test.mjs` and `finalise-post-merge-bug-route.test.mjs`, which extract and execute them. `finalise-dod-fix-evidence-prompt.md`: no bash blocks.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: owner decisions | PASS | n/a | Recorded in the task document |
| Phase 2: 2a–2e | CONCERNS | Verified | 2a merged arm accepts a ref name (T357-QA-1) |

**Overall Phase Completion**: 2/2 implemented, 1 with a finding

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| - | --------- | -------- | ------ |
| 1 | Body rung confirms the item's own merged ancestor PR | `resolve-pr-number.test.mjs` "body, merged: the item's own…", 12-char hash, bugfix branch | PASS |
| 2 | Body rung refuses another item's PR, an unresolvable merge commit, an unreadable state | same file, 8 refused shapes | PASS, but see T357-QA-1: a ref-name merge commit is not refused |
| 3 | Story or task on a base branch takes the docs route | `finalise-post-merge-bug-route.test.mjs` | PASS |
| 4 | 6c reads merge-commit CI on both forges; NONE and FAILURE halt | `finalise-6c-head-read.test.mjs`, `finalise-ci-poll.test.mjs` | PASS |
| 5 | Open PR unchanged | existing cases in both files green | PASS |
| 6 | Fix-evidence prompt runs no `gh pr view` | `finalise-dod-pr-state-inputs.test.mjs` | PASS |

Criteria drift: `drift` against the reviewed blob. #4 has an appended evidence note that names how the HALT is evidenced. It does not relax the criterion: the bound (NONE and FAILURE halt) is unchanged.

CHANGELOG: `cites (task 357)`.

Standards-named validation: `npm run validate -- skills/finalise/` passed.

---

## Breaking Changes Validation

### Breaking Change: story or task on a base branch takes the docs route

- Documented: Yes (PR body, CHANGELOG)
- Migration path provided: Yes (re-run `/finalise` on the `docs/<stem>-dod` branch, as the HALT says)
- Migration tested: Yes (`finalise-post-merge-bug-route.test.mjs`)
- Consumer code updated: N/A

**Overall Breaking Changes Assessment**: PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**T357-QA-1: a ref name is accepted as the merge commit**

- **Category**: Security / correctness
- **Observation**: The merged arm runs `git rev-parse --verify "${PR_READ_MERGE_COMMIT}^{commit}"` on whatever the forge returned. Each of these was confirmed as PR #77 (exit 0, `source: body`): `HEAD`, `HEAD~1`, `@`, `feature/x`, `develop`. The control `master` (not in the fixture) was refused. 6c has the same gap at `skills/finalise/SKILL.md:2482`. `finalise-ci-poll.sh --commit` already checks `^[0-9a-f]{7,40}$`, but by then 6c has already resolved the ref to a full SHA.
- **Provenance**: new. The merged arm does not exist on the base.
- **Recommendation**: Refuse a non-hex merge commit before `rev-parse`, once, where `PR_READ_MERGE_COMMIT` is produced (`pr-read.sh`), and add refused cases.

**T357-QA-2: the boundary has no executed probe**

- **Observation**: `probe-boundary-signals.mjs` reports `never` and `refuses`, and the merged arm is the input gate. Its input arrives through `gh`, and the fixed `tests/fixtures/fake-gh` does not answer `pr view`, so no engine form reaches it. `probes_executed: 0`.
- **Recommendation**: Make the hash check a sourced function and probe it with `shell-fn:` and the `git-ref-name` sink.

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 0

---

## NFR Assessment

### Performance — PASS

Merged mode adds one `gh api graphql` call per sample. Nothing changes on the open path.

### Reliability — PASS

Missing and unresolvable merge commits halt or refuse. `NONE` and `FAILURE` halt 6c.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: true. Signals: `never`, `refuses`.
- T357-QA-1, reproduced by hand with 7 inputs and a control. By-hand probes do not count toward `probes_executed`.

### Maintainability — PASS

The duplicated jq reduction is held equal by a test (CR-3).

---

## Code Review

**Correctness bugs (2):**

- [medium/medium] `skills/finalise/SKILL.md:2871`: the Step 7 block labels `CI_HEAD_2` "merge commit of PR #N", but `CI_HEAD_2` is not bound in that block. A carried acceptance SHA would print under the merge-commit label. Bind it from `.claude/state/finalise-ci-head-2.txt` in the merged branch. Advisory: medium confidence and not reproduced. The unbound read is pre-existing (base line 2842); the label is new. Routed to `recommendations.future`.
- [low/low] `shared/resources/finalise-ci-poll.sh:53`: in commit mode the floor of 0 lets a partial rollup read SUCCESS. Record the accepted check count. Advisory.

**Cleanups (2):**

- `shared/resources/finalise-ci-poll.sh:104`: the jq reduction is duplicated. Share one variable.
- `skills/finalise/SKILL.md:2527`: the head file is written twice. Write `$POLL_HEAD` once.

All 4 anchors are `ok`.

**QA reproductions (promoted):** T357-QA-1. Command: a scratch `node:test` copy of the suite's merged fixture, with the stubbed merge commit set to each input in turn, running `bash shared/resources/resolve-pr-number.sh --doc docs/tasks/task.9.fx/task.9.fx.md --json`. Results: `ANCESTOR` (control, accept) gave 0 / body. `HEAD`, `HEAD~1`, `@`, `feature/x` and `develop` each gave 0 / body (should refuse). `master` (control, refuse) gave 1 / none. Origin: QA reproduction.

**Mutation proofs:**

- mutation-proven: merged arm head-branch guard → `if false` → "body, merged: refused — another item's merged PR" (bash, zsh) went red → covered

---

## Regression Testing

The open-PR 6c path, the publish-boundary layout guard, `unbound-default-reads` and preconditions all pass (134/134).

---

## Test Artifacts

### Test Commands Executed

```bash
node --test shared/resources/tests/resolve-pr-number.test.mjs shared/resources/tests/finalise-post-merge-bug-route.test.mjs shared/resources/tests/finalise-ci-poll.test.mjs shared/resources/tests/finalise-dod-pr-state-inputs.test.mjs evals/shared/tests/finalise-6c-head-read.test.mjs evals/shared/tests/finalise-preconditions.test.mjs shared/resources/tests/finalise-publish-boundary.test.mjs tests/unbound-default-reads.test.js
npm run validate -- skills/finalise/
node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/finalise/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
```

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 80/100
**Deployment Recommendation**: CONDITIONAL. Fix T357-QA-1 and T357-QA-2, then re-gate.
