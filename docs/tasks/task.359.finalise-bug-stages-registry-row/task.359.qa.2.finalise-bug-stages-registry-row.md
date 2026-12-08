# QA Report: Task 359 - finalise --bug stages the bug registry row

**Task**: [task.359.finalise-bug-stages-registry-row.md](./task.359.finalise-bug-stages-registry-row.md)
**Gate File**: [task.359.gate.2.finalise-bug-stages-registry-row.yml](./task.359.gate.2.finalise-bug-stages-registry-row.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-08
**Testing Completed**: 2026-12-08
**Gate Status**: FAIL

---

## Executive Summary

Cycle 2 was a full-diff refute pass. The two cycle-1 fixes hold for the cases they named, and a mutation took the new tests red. Together, though, they open a new defect, which was reproduced by execution: the 7.4 table's by-hand route whole-file adds the bug registry, and 6a then commits a parallel session's row under `; registry mirrored`. A second, smaller defect: a general bug finalised without `--bug` has its own staged row labelled `; 5c review carried`.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T359-QA-1: the stageReason rule treats `not-attempted` as fine for a general bug | ✅ FIXED (the routing); see T359-QA-3 for the action it now gives | The table routes failure reasons away from "nothing"; the committed test reads the reason the engine emits |
| T359-QA-2: 6a counts the bug registry on every run kind | ✅ FIXED for task and task-bug runs; see T359-QA-4 for a general bug in task mode | Stray-stage tests in bash and zsh; mutation below |

Re-review scope: full branch diff (`origin/develop...HEAD`, 9 files). Cycle 2 is always a refute pass.

---

## New Findings This Cycle

- **[high]** `skills/finalise/SKILL.md:2161`: T359-QA-3. The 7.4 by-hand route whole-file adds the bug registry. With cycle 1's `BUG_REG`, the parallel row it sweeps in ships under `; registry mirrored`. The route also gives the wrong action for `no-registry` and `not-a-lifecycle-status`. → per-reason actions; never a whole-file add; re-run the engine to stage one row.
- **[medium]** `skills/finalise/SKILL.md:2346`: T359-QA-4. 6a keys "general-bug run" on `DOC_KIND=bug`, but a general bug run without `--bug` is `DOC_KIND=task`, and 7.4 still stages its row. → key `BUG_REG` on the stem alone.

---

## Testing Scope

### Review Methodology

- **Approach:** direct tools, plus one read-only Explore subagent for the diff review. Diff review: code review (the change set includes `.mjs` and `SKILL.md`). The refute directive was appended because this is cycle 2. Dispatched at about 16:01Z; it returned in 71 s (`duration_ms` 71489).
- **CI:** `CI_SUMMARY=CI on 55d6ea7d36c4: pending`.
- **Step 4b:** 2 changed blocks, 0 executed. Both are refused by design (`node` fail-closed, `git push` deny-list), the same as cycle 1. Both are executed by the committed `finalise-6a-registry-staging.test.mjs` under bash and zsh.
- **Validation:** `npm run validate -- skills/finalise/` → `✓ finalise`.
- **Mutation proofs:** run in a scratch worktree (`git worktree add --detach`), which was then removed. `git status --porcelain` is unchanged.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Executed test, red first | PASS | Verified | 32 cases (bash + zsh) |
| Phase 2: The SKILL.md change | FAIL | Verified | T359-QA-3 (high), T359-QA-4 (medium) |
| Phase 3: Controls and bundle | PASS | Verified | `bundle:check` clean |

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| F1–F4 | PASS | Unchanged since cycle 1; the main and shape cases are green |
| F5: subject reads `; registry mirrored`, never `; 5c review carried`, when only the bug row was staged | PASS for `--bug` runs; T359-QA-4 for a general bug without `--bug` | repro `cr2` below |
| F6: task run unchanged | PASS | Task-run and stray-stage cases |
| P1, Q1–Q3, M1, M2 | PASS | As cycle 1; `changelog-cites.sh task.359` → `cites (task 359)` |

Criteria drift: `criteria-drift.js` → `clean` (base: reviewed-blob). `boundary_signals`: `["never"]`, not an input gate (see the gate).

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: T359-QA-3 — the 7.4 by-hand route sweeps a parallel row into the commit and hides it**

- **Severity**: HIGH
- **Category**: Functional / Reliability
- **Observation**: the table's "anything else" row says to fix the row by hand and `git add` the registry before 6a. On a general-bug run, 6a counts the whole staged file as expected.
- **Reproduction** (`qa2-repro.sh cr1`, scratch repo: bug.90 has no row, a parallel row 91 is uncommitted):

  ```text
  7.4: "reason":"no-row","stageReason":"not-attempted"
  suffix: '; registry mirrored'
  staged row 91: 1
  ```

- **Control** (`control`: row 90 present and behind, the same parallel row 91, no by-hand add):

  ```text
  7.4: "reason":"mirrored","stageReason":"staged",
  suffix: '; registry mirrored'
  staged row 91: 0
  ```

- **Impact**: bug 26's class of defect, a commit carrying registry content it does not report, is reintroduced by the remedy.
- **Also (CR-3)**: `no-registry` has no registry to fix, and `not-a-lifecycle-status` is a fault in the file, not the row.

### MEDIUM Severity Issues (1)

**Issue: T359-QA-4 — a general bug finalised without `--bug` mislabels its own row**

- **Reproduction** (`cr2`, DOC_KIND=task, STEM=bug.90):

  ```text
  7.4: "reason":"mirrored","stageReason":"staged",
  suffix: '; 5c review carried'
  ```

  The control (DOC_KIND=bug) gives `; registry mirrored`.
- **Recommendation**: decide `BUG_REG` from the stem alone.

### LOW Severity Issues (2)

- CR-4: no placeholder HALT for `{document-path}` in the 7.4 block, and a non-zero exit with no payload is not routed. Routed to `recommendations.future`.
- CR-5: test coverage gaps. They are covered by the remedies above, which each add an executed case.

**Total Issues**: HIGH: 1, MEDIUM: 1, LOW: 2

---

## NFR Assessment

### Performance — PASS

One offline engine call per finalise run.

### Reliability — CONCERNS

T359-QA-3 and T359-QA-4.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: false. The criteria signal `never` is about the staged status (never `closed`), not an input gate. The changed 6a lines label the subject and classify carried files; they never refuse or HALT.

### Maintainability — PASS

---

## Code Review

**Correctness bugs (5):**

- [high/high] `skills/finalise/SKILL.md:2161`: the by-hand route whole-file adds the bug registry; 6a hides the sweep as `; registry mirrored`. Promoted to T359-QA-3 (origin: code-review CR-1, reproduced by QA).
- [medium/high] `skills/finalise/SKILL.md:2346`: `BUG_REG` keyed on `DOC_KIND` misses a general bug in task mode. Promoted to T359-QA-4 (origin: code-review CR-2, reproduced by QA).
- [medium/medium] `skills/finalise/SKILL.md:2161`: per-reason actions are wrong for `no-registry` and `not-a-lifecycle-status`. Folded into T359-QA-3; `no-registry` is confirmed by the engine's own message ("this project does not keep one").
- [low/medium] `skills/finalise/SKILL.md:2154`: no placeholder HALT; a usage exit is not routed. Future.
- [low/high] `shared/resources/tests/finalise-6a-registry-staging.test.mjs:641`: no executed by-hand or task-mode case. Addressed by the remedies.

**Cleanups (0)**

Anchors: `finding-anchors.js` → `ok`.

mutation-proven: `BUG_REG` made unconditional (scratch worktree at HEAD) → `[bash]`/`[zsh] a task run …` and `a task-bug run … with a stray staged bug registry` went red (4) → covered.

---

## Regression Testing

| Area | Status |
| --- | --- |
| Staging suite (32 cases) | PASS |
| Six affected suites | PASS (309/309, qa-fix cycle 1) |
| Fast gate on the CI-parity container | PASS: 9727 tests, 0 fail |

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/finalise-6a-registry-staging.test.mjs
bash qa2-repro.sh <repo> cr1|cr2|control
npm run validate -- skills/finalise/
node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/finalise/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.359
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1050
```

---

## Recommendations

### Immediate Actions (Blocking)

1. T359-QA-3: per-reason actions in 7.4 and the checklist; never a whole-file add; an executed general-bug case with a parallel row.
2. T359-QA-4: key `BUG_REG` on the stem; an executed DOC_KIND=task general-bug case.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: one high finding, reproduced by execution, which the cycle-1 fixes introduced in combination.
**Quality Score**: 70/100

**Deployment Recommendation**: BLOCKED
**Conditions**: T359-QA-3 and T359-QA-4 fixed and re-reviewed.

---

**Next Steps**: `/qa-fix` cycle 2, then QA cycle 3.
