# QA Report: Task 394 - Pipelines can open the PR after the review loop (cycle 2)

**Task**: [Link to task document](./task.394.open-the-pr-after-review.md)
**Gate File**: [task.394.gate.2.open-the-pr-after-review.yml](./task.394.gate.2.open-the-pr-after-review.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: FAIL

---

## Executive Summary

All eight cycle 1 findings are fixed. A refute pass over the whole branch found two high, three medium and two low defects, all in halt and resume paths of `openPr: late`.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous finding | Status | How checked |
| --- | --- | --- |
| [Bug 1](./task.394.bug.1.bug-close-rerun-never-reaches-close.md), high | FIXED | suite; the first halt's snapshot is kept. A later halt is new bug 10 |
| [Bug 2](./task.394.bug.2.documented-pipeline-block-rejected.md), high | FIXED | suite parses the documented block |
| [Bug 3](./task.394.bug.3.readiness-rerun-loses-merge-record.md), high | FIXED | suite; merges since review are reported |
| [Bug 4](./task.394.bug.4.late-bug-step2-halt-pushes-branch.md), medium | FIXED | suite |
| [Bug 5](./task.394.bug.5.ready-to-merge-halt-pushes-to-pr.md), medium | FIXED | suite |
| [Bug 6](./task.394.bug.6.post-merge-route-stays-on-bugfix-branch.md), medium | FIXED | suite |
| [Bug 7](./task.394.bug.7.base-refspec-accepted.md), medium | FIXED | probe 44/44 |
| `develop-batch` engine error, low | FIXED | suite |

---

## New Findings This Cycle

### HIGH Severity Issues (2)

- [Bug 8](./task.394.bug.8.resume-table-opens-pr-without-readiness.md): the late resume table can open the PR without a passing readiness step. P1.
- [Bug 9](./task.394.bug.9.fix-after-readiness-halt-never-reviewed.md): a fix made after a readiness halt reaches the PR unreviewed. P1.

### MEDIUM Severity Issues (3)

- [Bug 10](./task.394.bug.10.second-halt-loses-post-merge-snapshot.md): a second halt of the post-merge close loses its snapshot.
- [Bug 11](./task.394.bug.11.detector-exception-sentence-inverts.md): the detector prompt's exception reads as dropping what it keeps.
- [Bug 12](./task.394.bug.12.unread-pr-state-reads-as-ready-to-merge.md): a closed or unreadable PR reads as "ready to merge".

### LOW Severity Issues (2)

- No test enumerates the base-read sites in `qa-task` and `qa-story`.
- A quoted command keeps its YAML escapes.

**Total Issues**: HIGH: 2, MEDIUM: 3, LOW: 2

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools plus one reviewer subagent with the refute and safety re-probe directives. Diff review: code review, whole branch diff without the generated `references/` copies and `docs/tasks/`.

CI on 72ffcb60afa8: pending

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1: readiness step | PASS | low: quoted commands |
| 2: review without a PR | PASS | |
| 3: push policy and late order | FAIL | bugs 8 and 9 |
| 4: bug pipeline | CONCERNS | bugs 10 to 12 |
| 5: configuration and docs | PASS | |

---

## Success Criteria Verification

| Criterion | Status | Notes |
| --- | --- | --- |
| Base merged before a PR opens | PASS | wiring test |
| Failing test command stops Step 4 | PASS | wiring test; bug 8 is the resume after it |
| Late: one push and one PR | PASS | wiring test |
| Late: a HALT leaves the branch, no PR | PASS | with the approved exception |
| Late bug run closes after the merge | PASS | wiring test |
| Late: one push of work commits | PASS | wiring test |
| Unset: same pushes as before | PASS | wiring test |
| `ci:fast`, `lint:shell`, `bundle:check` | DEFERRED-CI | all passed remotely on this head; CI is pending |
| `validate` for each changed skill | PASS | re-run, 9 of 9 |
| No new keys: same step order | PASS | wiring test |
| Each new key documented | PASS | |

CHANGELOG: cites (task 394). Criteria drift: criterion 4 appended, approved by Lorien Gamaroff.

---

## Breaking Changes Validation

None claimed. Under `early` the readiness step merges the base before the PR opens; `pipeline.refreshBase: false` turns that off.

---

## NFR Assessment

### Performance — PASS

### Reliability — FAIL

Bugs 8 and 9.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 44 (`git-ref-name`, `pr-readiness.sh --base`); 0 reproduced, 0 escaped

### Maintainability — PASS

---

## Code Review

Boundary: true. Probed: `pr-readiness.sh` `--base`. The readiness verdict, the stale-snapshot decision and the close block were run by hand below.

Reproductions, in temporary directories:

| Finding | Input | Result | Control |
| --- | --- | --- | --- |
| Bug 9 | code commit after `reviewed_head` | `ready`, exit 0 | merges since review are reported (suite) |
| Bug 10 | snapshot `halt_reason: dod-gaps` | removed | `ready-to-merge` kept |
| Bug 12 | `gh` answers `CLOSED`, or fails | `halt-ready-to-merge` | `OPEN` gives the same, correctly |
| Quoted command | `"echo \"a b\""` | runs with backslashes | unquoted runs as written |

Bugs 8 and 11 were confirmed by reading; the reviewer rated both high confidence.

**Advisory (not gated):**

- `skills/develop-bug/references/develop-bug-step-7-close-bug.md:77` — the post-merge row omits opening the documentation PR and re-running `/finalise --bug` → state the sequence. Reviewer: high severity, medium confidence. QA checked it against `skills/finalise/SKILL.md` but did not execute it.
- `shared/resources/pr-readiness.sh:203` — the two configured commands have no time limit → bound them. Low, medium confidence.

**Documented commands (Step 4b):** executed blocks in two files, no findings there. Blocks refused as mutating were not run. Execution failures at `develop-pipeline-resume-contract.md:552` and `pipeline-resume-detector-prompt.md:69` are in blocks this change does not touch.

**Mutation proof:** no fix was made in this cycle. Cycle 1's fixes were mutation-proved in the fix cycle; not re-run.

---

## Regression Testing

`pr-readiness`, `push-policy`, `stale-snapshot-delete` and wiring suites: 134 pass, 0 fail.

---

## Test Artifacts

```bash
node --test shared/resources/tests/pr-readiness.test.mjs shared/resources/tests/push-policy.test.mjs shared/resources/tests/stale-snapshot-delete.test.mjs evals/shared/tests/open-pr-late-wiring.test.mjs
npm run validate -- skills/{each changed skill}/
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix bugs 8 and 9.
2. Fix bugs 10 to 12, and state the post-merge sequence.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: two high findings.
**Quality Score**: 80/100

**Deployment Recommendation**: BLOCKED
