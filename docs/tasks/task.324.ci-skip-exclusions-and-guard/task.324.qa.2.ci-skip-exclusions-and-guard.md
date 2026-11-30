# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 2)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.2.ci-skip-exclusions-and-guard.yml](./task.324.gate.2.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Testing Completed**: 2026-11-29
**Gate Status**: FAIL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-1 — workflow-level patterns read as unset | ⚠️ PARTIAL | The named case is fixed: root `env:` with `DOCS_PATTERNS: "*"` now fails rule 4, and the test `rule 4: the same patterns in the workflow-level env: fail too` holds it (mutation-proven). But the resolution still reads every step of the changes job, so a sibling step overrides the root value: TASK-324-QA-3 |
| TASK-324-QA-2 — JSON-invalid escape exits 1 | ✅ FIXED, with a regression | `"echo \e"` now exits 2 (test: `exit 2: a double-quoted escape the reader does not support, with the string named`). The refusal is too wide, though: TASK-324-QA-4 and -5 |
| CR-3 (cleanup) — accepted count | ✅ FIXED | `acceptedCount` named once |

---

## Executive Summary

The refute pass over the whole branch found that cycle 1's fix to pattern resolution claims "as GitHub resolves them" but reads every step of the `changes` job. A sibling step that sets `DOCS_PATTERNS` therefore turns a failing workflow into `ok: every rule passed`. That is a false pass, the one failure a guard must not have. QA reproduced it with a control. Three lower findings come from the same two functions.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Testing Scope

### Review Methodology

- **Approach**: direct tools, plus one independent Explore reviewer. Dispatched 19:16Z and returned 19:19Z (`duration_ms` 191,425).
- **Diff review**: code review (the guard is code).
- **Re-review scope**: unscoped, whole branch diff, because this is cycle 2 and gets the refute pass. 19 files, 3,256 patch lines.
- **CI**: `CI on a6f7d74708ea: head mismatch (PR head 0b5af29ac487)`. The cycle 1 fix commit was not pushed (push-policy deferred it), so nothing was entered in the gate for CI.
- **Step 4b**: not applicable. No runnable prose in the change set.
- **Standards-named validation**: no skill changed, so `npm run validate` does not apply.

---

## New Findings This Cycle

- **[high]** `docs/examples/ci/github-actions/check-ci-skip.mjs:633`: patterns are resolved across every step of the changes job, not the classifier step. Fix: resolve workflow, then job, then classifier-step `env:`, and exit 2 when no single step runs the classifier. **TASK-324-QA-3**
- **[medium]** `check-ci-skip.mjs:94`: the escape refusal fires on values no rule reads. Fix: refuse only where a rule reads the value. **TASK-324-QA-4**
- **[low]** `check-ci-skip.mjs:97`: the refusal names no file or line, and it calls a literal tab an escape. **TASK-324-QA-5**
- **[low]** `check-ci-skip.mjs:625`: job-level plus step-level `env:` is refused as "set twice". **TASK-324-QA-6**
- **[low/medium, advisory]** `check-ci-skip.mjs:834`: `readdirSync` is not wrapped. Not reproduced: with `--workflow` in that directory, the main read fails first and exits 2. Routed to `recommendations.future`.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 1: `CODE_PATTERNS` | PASS | Unchanged since cycle 1 |
| Phase 2: wiring rules | CONCERNS | TASK-324-QA-4 and -5 (the reader's escape refusal) |
| Phase 3: path rules | FAIL | TASK-324-QA-3 (a false pass on rule 4) and TASK-324-QA-6 |
| Phase 4: runbook and records | CONCERNS | The runbook now says patterns resolve "as GitHub resolves them". That is false until TASK-324-QA-3 and -6 are fixed |

---

## Success Criteria Verification

The cycle 1 table stands, with these changes:

| # | Criterion | Status this cycle |
| --- | --- | --- |
| 1 | Every § 8 row held by a test | PASS. 54 guard tests, 149 template tests |
| 2 | `--self-test` exits 0, and 1 with any rule disabled | PASS. Self-test ok on both templates; the 18 earlier mutations still go red |
| 7 | test:remote recorded | PASS. Fast gate at `a6f7d74`: 9,253 tests, 9,250 pass, 0 fail. PR CI is still on the old head (unverified at the PR) |
| 9 | CHANGELOG | PASS. `cites (task 324)` |

Criteria drift: `clean` (base: review-commit). Boundary signals: none.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: TASK-324-QA-3: a sibling step's patterns give a false pass**

- **Severity**: HIGH
- **Category**: Functional
- **Observation**: Reproduced with `repro2.mjs` (session scratchpad):
  ```
  CR-1 root bad + sibling step sets DOCS_PATTERNS: exit 0 :: ok: every rule passed
  CR-1 control: root bad, no sibling: exit 1 :: rule 4 never docs: .github/workflows/ci.yml reads as docs | …
  ```
- **Impact**: The guard approves a wiring under which tests and workflows read as docs, so CI skips them. Before cycle 1 the walk also read sibling steps. Cycle 1 added the root level and the "as GitHub resolves them" claim, so the claim is now false in writing as well as in code.
- **Recommendation**: Resolve the patterns for the classifier step only, and refuse when that step cannot be identified.
- **Priority**: P0

### MEDIUM Severity Issues (1)

- **TASK-324-QA-4**: reproduced:
  ```
  CR-2 other workflow with unread \e name: exit 2 :: cannot read: the double-quoted string "\e[31m red" uses an escape this reader does not support
  CR-2 control: same other workflow with \n: exit 0 :: ok: every rule passed
  ```

### LOW Severity Issues (2)

- **TASK-324-QA-5**: the message above names no file and no line.
- **TASK-324-QA-6**: reproduced:
  ```
  CR-4 job env + step env override: exit 2 :: cannot read: .github/workflows/ci.yml:11: DOCS_PATTERNS is set twice in the changes job
  CR-4 control: step env only: exit 0 :: ok: every rule passed
  ```

**Total Issues**: HIGH: 1, MEDIUM: 1, LOW: 2 (plus 1 advisory)

---

## NFR Assessment

### Performance — PASS

The reviewer timed the reader search at growing N: linear, about 10 ms.

### Reliability — FAIL

TASK-324-QA-3 is a false pass. TASK-324-QA-4 refuses valid input.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 22 (`totals.executed` of `task.324.qa.2.security.run.json`), escaped 0
- `is_docs` gives the same result as cycle 1. The bash lane matches its contract; the zsh lane fails safe, and the base copy does the same (pre-existing).

### Maintainability — PASS

No dependencies. The cycle 1 fixes are mutation-proven.

---

## Code Review

The reviewer was an independent Explore agent running the refute pass over the whole branch diff. Anchors were checked with `finding-anchors.js --rev HEAD`: all `ok`. Blocking resolved to true (`code_review_blocking=true`). `check-ci-skip.mjs` is new in this branch, so no finding is pre-existing.

**Correctness bugs (5):**

- [high/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:633`: sibling-step patterns override the workflow-level ones. **Promoted: TASK-324-QA-3** (reproduced, control passes)
- [medium/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:94`: the escape refusal fires on unread values. **Promoted: TASK-324-QA-4** (reproduced, control passes)
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:97`: the refusal names no file or line. **Promoted: TASK-324-QA-5** (seen in the QA-4 reproduction)
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:625`: job-level plus step-level `env:` is refused. **Promoted: TASK-324-QA-6** (reproduced, control passes)
- [low/medium] `docs/examples/ci/github-actions/check-ci-skip.mjs:834`: unwrapped `readdirSync`. Advisory, not reproduced.

**Cleanups (0).**

**Boundary**: `boundary: true` (`is_docs`). `probes_executed: 22`, `escaped: 0`.

**Mutations: cycle 1 fixes.** Run on a scratchpad copy through `CHECK_CI_SKIP_GUARD`. `git status` was unchanged afterwards.

- mutation-proven: root env ignored → `rule 4: the same patterns in the workflow-level env: fail too` → covered
- mutation-proven: root env wins over step → `rule 4: a step-level DOCS_PATTERNS overrides the workflow-level one; CODE_PATTERNS still inherits` → covered
- mutation-proven: non-map root env accepted → `exit 2: a workflow-level env: that is not a mapping, with the line named` → covered
- mutation-proven: escape error unmapped → `exit 2: a double-quoted escape the reader does not support, with the string named` → covered
- mutation-proven: rule-3 read unmapped → `exit 2: another workflow file that cannot be read, with the file named` → covered
- The 18 guard mutations from cycle 1 were re-run after the fix: 18 of 18 still red.

---

## Regression Testing

| Area | Result |
| --- | --- |
| Template suites (`docs/examples/ci/*/*.test.js`) | PASS, 149 / 0 |
| Full suite (fast gate, `CI=true npm run test:remote`, at `a6f7d74`) | PASS, 9,250 / 0 fail |

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test 'docs/examples/ci/*/*.test.js'     # 149 pass
CI=true npm run test:remote                            # 9,250 pass, 0 fail
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:docs/examples/ci/github-actions/classify-changes.sh#is_docs' --cases-file docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.qa.1.is-docs.cases.json --record docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.qa.2.security.run.json --json
command node <scratchpad>/repro2.mjs "$PWD"            # CR-1, CR-2, CR-4 and controls
```

### Coverage Report

Not measured. The suite has no coverage instrument for these templates.

---

## Recommendations

### Immediate Actions (Blocking)

1. TASK-324-QA-3: resolve the patterns for the classifier step only (P0).
2. TASK-324-QA-4: refuse an unsupported escape only where a rule reads it (P1). QA-5 and QA-6 come with the same change.

### Short-term Actions (Non-Blocking)

1. CR-5: wrap `readdirSync`.
2. `is_docs` under zsh (pre-existing).

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: One high finding, a reproduced false pass, in the cycle 1 fix area.
**Quality Score**: 70/100

**Deployment Recommendation**: BLOCKED
**Conditions**: TASK-324-QA-3 and TASK-324-QA-4 fixed and re-gated.

---

**QA Report**: co-located at `task.324.qa.2.ci-skip-exclusions-and-guard.md`
**Gate File**: co-located at `task.324.gate.2.ci-skip-exclusions-and-guard.yml`
**Next Steps**: `/qa-fix` cycle 2, then QA cycle 3.
