# QA Report: Task 394 - Pipelines can open the PR after the review loop (cycle 3)

**Task**: [Link to task document](./task.394.open-the-pr-after-review.md)
**Gate File**: [task.394.gate.3.open-the-pr-after-review.yml](./task.394.gate.3.open-the-pr-after-review.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: FAIL

---

## Executive Summary

The cycle 2 findings are fixed, one of them only for plain commits. Two high and one medium defect remain in what lets a late run open its PR.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Status | How checked |
| --- | --- | --- |
| [Bug 8](./task.394.bug.8.resume-table-opens-pr-without-readiness.md), high | FIXED | read: one row, and it re-runs readiness. A different hole in that row is bug 13 |
| [Bug 9](./task.394.bug.9.fix-after-readiness-halt-never-reviewed.md), high | PARTIAL | suite: a commit is refused. A merge still passes (bug 14) |
| [Bug 10](./task.394.bug.10.second-halt-loses-post-merge-snapshot.md), medium | FIXED | suite |
| [Bug 11](./task.394.bug.11.detector-exception-sentence-inverts.md), medium | FIXED | read |
| [Bug 12](./task.394.bug.12.unread-pr-state-reads-as-ready-to-merge.md), medium | FIXED | suite |
| Base-read population test, low | FIXED | suite |
| Quoted escapes, low | FIXED | suite: refused |
| Post-merge sequence, advisory | FIXED | read |

---

## New Findings This Cycle

### HIGH Severity Issues (2)

- [Bug 13](./task.394.bug.13.resume-during-extra-review-cycle.md): a resume during the extra review cycle opens the PR. P1.
- [Bug 14](./task.394.bug.14.merge-after-review-passes-readiness.md): a merge made after the review passes readiness. P1.

### MEDIUM Severity Issues (1)

- [Bug 15](./task.394.bug.15.base-rename-hides-overlap.md): a base rename hides an overlap. P2.

**Total Issues**: HIGH: 2, MEDIUM: 1, LOW: 0

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools plus one reviewer subagent. Safety re-probe: the last gate failed on boundary findings, so the review was not narrowed to the fixes. Diff review: code review, whole branch diff without the generated `references/` copies and `docs/tasks/`.

CI on be6728da002c: pending

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1: readiness step | CONCERNS | bugs 14 and 15 |
| 2: review without a PR | PASS | |
| 3: push policy and late order | FAIL | bug 13 |
| 4: bug pipeline | PASS | |
| 5: configuration and docs | PASS | |

---

## Success Criteria Verification

| Criterion | Status | Notes |
| --- | --- | --- |
| Base merged before a PR opens | PASS | wiring test |
| Failing test command stops Step 4 | PASS | wiring test |
| Late: no PR before the loop passes, then one push and one PR | FAIL | bug 13 |
| Late: a HALT leaves the branch, no PR | PASS | with the approved exception |
| Late bug run closes after the merge | PASS | wiring test |
| Late: one push of work commits | PASS | wiring test |
| Unset: same pushes as before | PASS | wiring test |
| `ci:fast`, `lint:shell`, `bundle:check` | DEFERRED-CI | all passed remotely on this head; CI is pending |
| `validate` for each changed skill | PASS | re-run, 11 of 11 |
| No new keys: same step order | PASS | wiring test |
| Each new key documented | PASS | |

CHANGELOG: cites (task 394). Criteria drift: criterion 4 appended, approved by Lorien Gamaroff.

---

## Breaking Changes Validation

None claimed.

---

## NFR Assessment

### Performance — PASS

### Reliability — FAIL

Bugs 13 and 14.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 44 (`git-ref-name`, `pr-readiness.sh --base`); 0 reproduced, 0 escaped

### Maintainability — PASS

---

## Code Review

Boundary: true. Probed: `pr-readiness.sh` `--base`. Its verdict was also run by hand, in temporary repositories:

| Input after the review | Result | Control |
| --- | --- | --- |
| Merge of a side branch adding `evil.js` | `ready` | plain commit: `unreviewed-commits` |
| `evil.js` added inside a base merge | `ready` | the same |
| Base renames a file the branch changed | `ready`, `overlap: []` | base edits it: `overlap: ["foo.txt"]` |

Bug 13 was confirmed by reading the loop's step 3 against the resume table. The reviewer rated it high, high confidence.

**Advisory (not gated):**

- `skills/develop-bug/references/develop-bug-step-7-close-bug.md:22` — an absent lock reads as an early run → halt instead. Low, medium confidence.

**Documented commands (Step 4b):** run over the seven changed step documents. No finding in a changed block that ran. Most changed blocks write state, so they were refused and not run. Two execution failures at `develop-pipeline-resume-contract.md:553` are in a block this change does not touch.

**Mutation proof:** no fix was made in this cycle. Cycle 2's fixes were mutation-proved in the fix cycle; not re-run.

---

## Regression Testing

`pr-readiness`, `push-policy`, `stale-snapshot-delete`, `ci-tree-equivalence` and wiring suites: 305 pass, 0 fail. The readiness and wiring suites also pass with `TMPDIR=/tmp` (49).

---

## Test Artifacts

```bash
node --test shared/resources/tests/pr-readiness.test.mjs shared/resources/tests/push-policy.test.mjs shared/resources/tests/stale-snapshot-delete.test.mjs evals/shared/tests/open-pr-late-wiring.test.mjs shared/resources/tests/ci-tree-equivalence.test.mjs
TMPDIR=/tmp node --test shared/resources/tests/pr-readiness.test.mjs evals/shared/tests/open-pr-late-wiring.test.mjs
npm run bundle:check
npm run validate -- skills/{each changed skill}/
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix bugs 13 and 14.
2. Fix bug 15.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: two high findings.
**Quality Score**: 80/100

**Deployment Recommendation**: BLOCKED
