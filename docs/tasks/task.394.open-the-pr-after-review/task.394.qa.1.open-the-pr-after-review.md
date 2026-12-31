# QA Report: Task 394 - Pipelines can open the PR after the review loop

**Task**: [Link to task document](./task.394.open-the-pr-after-review.md)
**Gate File**: [task.394.gate.1.open-the-pr-after-review.yml](./task.394.gate.1.open-the-pr-after-review.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: FAIL

---

## Executive Summary

The new tests pass and the `early` default keeps its step order. An independent diff review and hand reproductions found three high, four medium and one low defect, mostly in paths after the happy one: the bug close after the merge, re-runs, and halts.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing (with one note under Success Criteria)
- [x] Breaking changes documented (if applicable)
- [x] Code on feature branch with open PR

### Testing Approach

Automated tests, diff code review (independent read-only reviewer), reproductions in scratch repositories, one hostile-input probe.

### Review Methodology

Direct tools plus one reviewer subagent. Diff review: code review. The diff excluded the 41 generated `references/` copies and `docs/tasks/`.

CI on 95679144ad92: pending

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1: readiness step | CONCERNS | bugs 3 and 7 |
| 2: review without a PR | PASS | |
| 3: push policy and late order | CONCERNS | bugs 4 |
| 4: bug pipeline | FAIL | bugs 1, 5 and 6 |
| 5: configuration and docs | CONCERNS | bug 2 |

---

## Success Criteria Verification

| Criterion | Status | Notes |
| --- | --- | --- |
| Base merged before a PR opens | PASS | wiring test |
| Failing test command stops Step 4 | PASS | wiring test |
| Late: one push and one PR | PASS | wiring test |
| Late: a HALT leaves the branch, no PR | PASS | see bug 4 for the bug pipeline |
| Late bug run closes after the merge | **FAIL** | bugs 1 and 6 |
| Late: one push of work commits | PASS | wiring test |
| Unset: same pushes as before | PASS | wiring test |
| `ci:fast`, `lint:shell`, `bundle:check` | DEFERRED-CI | developer's last `ci:fast` had one failure from an unstaged index read; CI on this head is pending |
| `validate` for each changed skill | PASS | re-run, 9 of 9 |
| No new keys: same step order | PASS | wiring test |
| Each new key documented | PASS | the example block itself is wrong, bug 2 |

CHANGELOG: cites (task 394). Criteria drift: clean.

---

## Breaking Changes Validation

None claimed. Under `early` the readiness step now merges the base before the PR opens; `pipeline.refreshBase: false` turns that off, and `docs/reference/configuration.md` says so.

---

## Issues Found

### HIGH Severity Issues (3)

- [Bug 1](./task.394.bug.1.bug-close-rerun-never-reaches-close.md): the re-run after the merge never reaches the bug close. P1.
- [Bug 2](./task.394.bug.2.documented-pipeline-block-rejected.md): the documented `pipeline:` block is rejected. P1.
- [Bug 3](./task.394.bug.3.readiness-rerun-loses-merge-record.md): a readiness re-run loses the merge record. P1.

### MEDIUM Severity Issues (4)

- [Bug 4](./task.394.bug.4.late-bug-step2-halt-pushes-branch.md): a Step 2 halt pushes a bug branch.
- [Bug 5](./task.394.bug.5.ready-to-merge-halt-pushes-to-pr.md): the ready-to-merge halt pushes to the PR.
- [Bug 6](./task.394.bug.6.post-merge-route-stays-on-bugfix-branch.md): the post-merge close stays on the bugfix branch.
- [Bug 7](./task.394.bug.7.base-refspec-accepted.md): `--base` accepts a refspec.

### LOW Severity Issues (1)

- `skills/develop-batch/SKILL.md`: the late refusal discards the engine's error. With an invalid block the engine exits 2 and the batch proceeds.

**Total Issues**: HIGH: 3, MEDIUM: 4, LOW: 1

---

## NFR Assessment

### Performance — PASS

A late fixture run with two fix cycles makes one push of work commits before the merge.

### Reliability — FAIL

Bugs 1, 3 and 6.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: measured
- **Probes executed**: 44 (`git-ref-name`, `pr-readiness.sh --base`); 2 reproduced, 0 escaped
- Verdict `present-but-inert`: the `refspec-colon` case is accepted. Bug 7.

### Maintainability — PASS

One stale comment.

---

## Code Review

Boundary: true. Probed: `pr-readiness.sh` `--base`. The other decisions the change adds (`push-policy.sh` late defer, the `develop-batch` refusal, the bug-close block) are held by committed tests and the reproductions below, not by the probe engine.

**Correctness bugs (7):** bugs 1 to 6 and the `develop-batch` finding. The reviewer's severity and confidence are unchanged. Bug 6 was rated medium confidence and reproduced by QA.

Reproductions, all in a scratch repository:

| Finding | Command | Result | Control |
| --- | --- | --- | --- |
| Bug 2 | `parsePipelineConfig` on the documented block | rejected | `openPr: late` alone parses |
| Bug 3 | `pr-readiness.sh` twice | `merged: true`, then `merged: false` | first record |
| Bug 4 | `push-held.sh --site halt`, no PR | 0 then 1 remote ref | branch absent before |
| Bug 5 | `push-held.sh --site halt`, PR recorded | `halt: pushed` | — |
| Bug 6 | finalise's branch `case` | commits on `bugfix/b` | on `develop` creates `docs/bug.1-dod` |
| Batch | engine on an empty command | exit 2 | — |

**Cleanups (1):**

- `shared/resources/develop-pipeline-step-4-create-pr.md:169` — the leak-check comment says the block runs after `/create-pr` → say it runs after the Commit step.

**Documented commands (Step 4b):** changed blocks in seven files. Executed: one in Step 4, one in the QA loop doc; no findings there. The rest are refused as mutating (not run). Execution failures at `develop-pipeline-resume-contract.md:547` and `pipeline-resume-detector-prompt.md:69` are in blocks this change does not touch.

**Mutation proof:** no fix was made in this cycle. The developer ran five during implementation; not re-run here.

---

## Regression Testing

`pr-readiness`, `push-policy` and wiring suites: 80 pass, 0 fail. The first and third also pass under `TMPDIR=/tmp` (28 pass).

---

## Test Artifacts

### Test Commands Executed

```bash
node --test shared/resources/tests/pr-readiness.test.mjs shared/resources/tests/push-policy.test.mjs evals/shared/tests/open-pr-late-wiring.test.mjs
npm run validate -- skills/{each changed skill}/
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix bugs 1 to 3.
2. Fix bugs 4 to 7 and the `develop-batch` finding.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: three high findings, one failed criterion.
**Quality Score**: 70/100

**Deployment Recommendation**: BLOCKED
