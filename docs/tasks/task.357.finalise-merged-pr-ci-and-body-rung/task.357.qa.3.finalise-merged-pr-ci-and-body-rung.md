# QA Report: Task 357 - finalise on an already-merged PR: CI reading 2 and the resolver body rung

**Task**: [Link to task document](./task.357.finalise-merged-pr-ci-and-body-rung.md)
**Gate File**: [task.357.gate.3.finalise-merged-pr-ci-and-body-rung.yml](./task.357.gate.3.finalise-merged-pr-ci-and-body-rung.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-08
**Gate Status**: PASS

---

## Executive Summary

This is QA cycle 3 of PR #1045 at `2a7931d76506`. Cycle 2's two findings are fixed, and both fixes are mutation-proven. The scoped review found one low-confidence edge case and one cleanup; both are advisory. The boundary probe engages across 30 cases with 0 escaped.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T357-QA-3: Step 7 labels an unbound `CI_HEAD_2` as the merge commit | ✅ FIXED | Step 7 now binds `CI_HEAD_2` from the head file and HALTs when it is missing or names the acceptance commit. The Step 7 cut is executed with 3 cases. QA spot-check: dropping the inequality makes the pass case go red. |
| T357-QA-4: the poll's `--commit` check reads line by line | ✅ FIXED | The check now reads the whole value. Six refused shapes are tested. The fix cycle reverted it to the grep, and the test went red. |

## New Findings This Cycle

None at gate level. Two advisory findings are listed under Code Review.

---

## Testing Scope

### Review Methodology

Direct tools, plus one read-only reviewer (Explore), which returned after 44 s (`duration_ms` 44069).

Re-review scope: files changed since gate 2 (head 4c09e429c92f; 12 files). This is the default scope. The reviewed code is `skills/finalise/SKILL.md`, `shared/resources/finalise-ci-poll.sh` and their tests. The bundled copies and the task documents were excluded.

Diff review: code review.

CI on 2a7931d76506: pending. The `link-check`, `shellcheck`, `secret-scan` and `validate` lanes pass; `test` is pending.

Step 4b: the changed blocks in `skills/finalise/SKILL.md` are refused as mutating by design, the same as in cycles 1 and 2. They run for real in `finalise-6c-head-read.test.mjs`.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| The body rung confirms the item's own merged PR and refuses another item's | PASS | `resolve-pr-number.test.mjs` |
| 6c reads CI on the merge commit, with floor 0 and no engine | PASS | `finalise-6c-head-read.test.mjs`, `finalise-ci-poll.test.mjs` |
| The record names the merge commit and says the acceptance commit was not gated | PASS | The 6c reader and the Step 7 cut are both executed (`finalise-6c-head-read.test.mjs`) |
| NONE and FAILURE on the merge commit HALT (#4) | PASS | `finalise-6c-head-read.test.mjs`. #4 was appended as an evidence note (`relaxes: false`) |
| A story or task on a base branch takes the docs route | PASS | `finalise-post-merge-bug-route.test.mjs` |
| The fix-evidence agent reads PR state from Step 3a | PASS | `finalise-dod-fix-evidence-prompt.md` |

`npm run validate -- skills/finalise/` passed. Criteria drift: `drift`, #4 appended, the same as in earlier cycles.

---

## Issues Found

HIGH: 0, MEDIUM: 0, LOW: 0 at gate level.

---

## NFR Assessment

### Performance — PASS
Unchanged from cycle 2.

### Reliability — PASS
Step 7 now fails closed when the merged record has no matching head file.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 30 (`task.357.qa.3.security.run.json`, `escaped` 0)
- **Boundary**: true (signals: `never`, `refuses`)

### Maintainability — PASS
The poll script keeps an inline copy of the hash predicate (CR-2, advisory).

---

## Code Review

**Correctness bugs (1):**
- [low/low] `skills/finalise/SKILL.md:2877`: the Step 7 guard does not require `CI_ACCEPT_HEAD` to be non-empty, and does not compare `CI_MERGED_PR` with this run's PR. → Require both. This is advisory: 6c always writes both fields, so no writer produces the shape the finding describes.

**Cleanups (1):**
- `shared/resources/finalise-ci-poll.sh:384` ⚠️ unverified anchor (out-of-range): the `--commit` check repeats `pr_read_merge_commit_ok`. → Source `pr-read.sh`, or share a helper.

```
mutation-proven: Step 7 guard `[ "$CI_HEAD_2" != "$CI_ACCEPT_HEAD" ]` dropped → finalise-6c-head-read.test.mjs "Step 7 merged: a head file naming the acceptance commit HALTs …" → covered
```

Boundary record: `boundary: true`; `probes_executed: 30`; `escaped: 0`.

---

## Regression Testing

| Area | Result |
| --- | --- |
| finalise-6c-head-read, finalise-ci-poll, resolve-pr-number | 107/107 pass |
| Fast gate at `2a7931d76` (qa-fix cycle 2) | 9,704 tests, 0 fail |

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED

**Next Steps**: 5c `/review-pr`.
