# QA Report: Task 394 - Pipelines can open the PR after the review loop (cycle 5)

**Task**: [task.394.open-the-pr-after-review.md](./task.394.open-the-pr-after-review.md)
**Gate File**: [task.394.gate.5.open-the-pr-after-review.yml](./task.394.gate.5.open-the-pr-after-review.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: PASS

---

## Executive Summary

The four cycle 4 findings are fixed and each fix is held by a test. No high or medium finding was found. Two low findings are open.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Finding | Status | Evidence |
| --- | --- | --- |
| T394-C4-CR-1 (high), applied fix left unstaged | ✅ FIXED | The carry block stages `{applied-paths}`; two tests run it and go red without the `git add` |
| T394-C4-CR-2 (medium), command changes after the checks | ✅ FIXED | `command-changed-branch` for a test rewrite, a test commit and a prepare commit; a quiet command is `ready` |
| T394-C4-CR-3 (medium), untracked file committed by `/create-pr` | ✅ FIXED | `/create-pr` gets the work-item directory only; a test goes red with a code scope restored |
| T394-C4-CR-4 (low), `#` line inside a fence | ✅ FIXED | Two tests go red with the fence filter removed; one edge remains (T394-C5-CR-1) |

## Review Methodology

Direct tools plus one reviewer subagent. Diff review: code review.

Re-review scope: files changed since gate 4 (head ea8ed0a0c10a) — default

The work item's records and the generated `references/` copies were left out of the patch. `SAFETY_REPROBE` is false: clause 1 is false, gate 4's high finding was not about a boundary, and the criteria carry none of the clause 3 words.

CI on 7413bf0c9b98: pending

Reviewer time: 90 s (completion notice), 17 tool calls.

---

## New Findings This Cycle

- **[low]** `shared/resources/pr-readiness.sh:174` — one unclosed fence turns the fence filter off for the whole bug report → restore only the lines from the opening line.
- **[low]** `skills/create-pr/SKILL.md:101` — still says the orchestrators pass changed code paths → say only the work-item directory is passed.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 1: readiness step | PASS | The command check closes the cycle 4 gap. Its plan line about `--scope` flags is now out of date: `/create-pr` gets the work-item directory only |
| Phase 2: QA without a PR | PASS | Unchanged this cycle |
| Phase 3: `openPr: late` | PASS | Unchanged this cycle |
| Phase 4: bug close after merge | PASS | The verify loop stages its applied fixes |
| Phase 5: tests, bundle, docs | PASS | `bundle:check` 130 skills, 0 problems |

**Overall Phase Completion**: 5/5

---

## Success Criteria Verification

All 11 criteria are graded in the gate. Ten are PASS; criterion 8 is DEFERRED-CI (CI is still running on this head). `criteria-drift.js` reports one appended sentence on criterion 4, approved by Lorien Gamaroff. No criterion demands a record. The CHANGELOG cites task 394.

---

## Breaking Changes Validation

The task documents none that needs a migration: a project with no new key keeps its step order. One behaviour is stricter for every project that sets `affectedTestCommand` or `prepareCommand`: a command that leaves a tracked file modified now stops the PR.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (2)

- **T394-C5-CR-1** — the fence edge case above. A wrong read needs a fenced `Closed` example after a real `Reopened` and also an unclosed fence.
- **T394-C5-CR-2** — the stale sentence in `create-pr` above.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

---

## NFR Assessment

### Performance — PASS
The new check is one diff and one status. The two configured commands still have no timeout (carried from cycle 2).

### Reliability — PASS
The cycle 4 routes to unreviewed content and the extra verify are closed.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 44 (0 escaped)
- `pr-readiness --base` rejects every hostile case and accepts every legitimate one under bash and zsh.

### Maintainability — PASS
Four mutations of the cycle 4 fixes, run in a scratch worktree, each turned a test red.

---

## Code Review

**Correctness bugs (2):**

- [low/medium] `shared/resources/pr-readiness.sh:174` — unclosed fence disables filtering for the whole file → restore only the open tail. Gate id T394-C5-CR-1 (reproduced by QA).
- [low/high] `skills/create-pr/SKILL.md:101` — stale statement about code scopes → update the sentence. Gate id T394-C5-CR-2.

**Cleanups (0)**

Reproduction of CR-1, running the shipped `unfenced` function:

```
control (closed fence only): [ '**Decision**: Reopened' ]
finding (closed + unclosed): [ '**Decision**: Reopened', '**Decision**: Closed' ]
```

Boundary: true (`pr-readiness.sh`), probed. The new `unfenced` filter is part of the same script's verdict and is held by the tests above.

mutation-proven: removed the `command-changed-branch` line → `a command that commits or rewrites a tracked file is not ready` → covered
mutation-proven: removed `git add -- {applied-paths}` → `a non-blocking fix applied on a passing bug verify needs no second verify` → covered
mutation-proven: added a code scope back to both `/create-pr` invocations → `no /create-pr invocation of Step 4 stages an untracked code file` → covered
mutation-proven: removed the fence filter → `a heading inside a fence in the Notes does not cut the verification` → covered

Step 4b: the Step 4 doc had 3 changed blocks, 1 runnable and executed, 2 mutating and skipped. The verify-loop doc had 1 changed block, mutating, not executed by the engine; the wiring test runs it under bash and zsh.

---

## Regression Testing

`pr-readiness`, `open-pr-late-wiring` and `push-policy` tests pass locally with `TMPDIR=/tmp`. `npm run validate` exits 0 for each of the 11 changed skills. The whole `ci:fast`, `lint:shell` and `eval:all` ran green on the LAN server in qa-fix cycle 4, before commit 7413bf0c9; they were not run again.

---

## Test Artifacts

### Files Reviewed
`shared/resources/pr-readiness.sh`, `develop-pipeline-step-4-create-pr.md`, `develop-bug-step-5-6-verify-loop.md`, the two test files.

### Test Commands Executed
```bash
TMPDIR=/tmp node --test shared/resources/tests/pr-readiness.test.mjs evals/shared/tests/open-pr-late-wiring.test.mjs shared/resources/tests/push-policy.test.mjs
npm run validate -- skills/<each of the 11>/
npm run bundle:check
```

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. Fix the two low findings.
2. The items carried in the gate's `recommendations.future`.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: No high or medium finding; every NFR passes.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**Next Steps**: `/review-pr` (Step 5c), then `/finalise`.
