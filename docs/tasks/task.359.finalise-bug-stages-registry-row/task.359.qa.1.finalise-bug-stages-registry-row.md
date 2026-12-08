# QA Report: Task 359 - finalise --bug stages the bug registry row

**Task**: [task.359.finalise-bug-stages-registry-row.md](./task.359.finalise-bug-stages-registry-row.md)
**Gate File**: [task.359.gate.1.finalise-bug-stages-registry-row.yml](./task.359.gate.1.finalise-bug-stages-registry-row.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-08
**Testing Completed**: 2026-12-08
**Gate Status**: CONCERNS

---

## Executive Summary

The change does what the task asks. Step 7.4 stages a general bug's mirrored row, and 6a commits it with the report and without a parallel row. This is proven by 26 executed cases in bash and zsh, and a QA mutation took the main case red. Two medium defects were reproduced by execution, both in `skills/finalise/SKILL.md`:

- The prose tells the agent to ignore a general-bug staging failure.
- 6a now hides a stray bug-registry change on a story or task run behind a false `; registry mirrored`.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3/3, 12/12 boxes)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1050)

### Testing Approach

- [x] Automated Testing (executed fenced-block tests, bash + zsh)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools, plus one read-only Explore subagent for the diff review (Step 3b). The task is small: 3 phases and one skill. First review, so the scope is the whole `origin/develop...HEAD` diff.

- **Diff review:** the code route, because the change set includes `.mjs` and `SKILL.md`. The reviewer was dispatched at about 15:38Z and returned in 76 s (completion notice `duration_ms` 76227).
- **CI:** `CI_SUMMARY=CI on 4c312d9ea388: pending`.
- **Step 4b:** `skills/finalise/SKILL.md` was executed by `qa-execute-snippets.mjs` with `--diff-base` the merge base, in bash and zsh. 2 blocks changed and 0 of them executed: both were refused by design (line 2139, `unrecognised-command: node (fail-closed)`; line 2259, `deny-list: git push`). File level: 54 blocks, 0 runnable, 2 placeholder, 52 mutating (`zero-blocks-executed`, which predates this change). The two changed blocks are executed instead by the committed `finalise-6a-registry-staging.test.mjs`, which slices them by marker and runs them in bash and zsh.
- **Validation:** `npm run validate -- skills/finalise/` gave `✓ finalise`, rc 0.

---

## Implementation Verification

| Phase                          | Status | Test Result | Notes                                                       |
| ------------------------------ | ------ | ----------- | ----------------------------------------------------------- |
| Phase 1: Executed test, red first | PASS | Verified    | 13 new cases red on the unchanged SKILL.md (implementation report) |
| Phase 2: The SKILL.md change   | CONCERNS | Verified  | Works as specified; T359-QA-1 (prose) and T359-QA-2 (6a classification) |
| Phase 3: Controls and bundle   | PASS   | Verified    | Task-bug and task-run controls green; `bundle:check` clean   |

**Overall Phase Completion**: 3/3 phases implemented, 1 with findings.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --------- | ------ | -------- |
| F1: general-bug row behind HEAD → commit row equals the file's status | PASS | `[bash]`/`[zsh] bug mode: 7.4 stages the bug's mirrored row…` and `…another shape: a row behind at in-progress…` |
| F2: parallel uncommitted row not in the commit | PASS | same cases assert no row 91 and no counter **93** at HEAD |
| F3: story/task bug answers `not-a-general-bug`, no registry change | PASS | `[bash]`/`[zsh] out of population: a task bug…` |
| F4: never writes `closed` | PASS | main case asserts the HEAD row reads `ready-for-qa` |
| F5: subject reads `; registry mirrored`, never `; 5c review carried` | PASS | main case subject assertion, plus the `EXPECTED` control |
| F6: task run unchanged | PASS for the stated case | `[bash]`/`[zsh] a task run is unchanged…`. T359-QA-2 is a task-run regression this criterion's test does not reach (a stray bug-registry stage) |
| P1: exactly one `--bug-status` invocation in 7.4, offline | PASS | `Step 7.4 holds exactly one --bug-status invocation…`. Offline: `registry-tick.js` runs only `git ls-files` / `show` / `hash-object` / `update-index` (lines 1202–1244) |
| Q1: `finalise-bug-mode.test.mjs` green, `"registry-tick": "run"` | PASS | 303/303 across six suites (implementation report); fast gate 9721 / 0 fail |
| Q2: no `git add … bug-registry.md` in 6a | PASS | `6a carries no whole-file add of the bug registry (task 359)` |
| Q3: `bundle:check` clean; mutation proof recorded | PASS | 129 skills, 0 problems; proof below |
| M1: CHANGELOG cites (task 359) | PASS | `changelog-cites.sh task.359` → `cites (task 359)`, rc 0 |
| M2: no prose still says the registry check is a no-op | PASS | `git grep -i "registry check is a no-op"` over skills, shared and docs: no hits |

Criteria drift: `criteria-drift.js` → `clean` (base: reviewed-blob).

---

## Breaking Changes Validation

None: the change is additive in bug mode, and a task run's subject is unchanged.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**Issue: T359-QA-1 — a general-bug staging failure is described as needing nothing**

- **Severity**: MEDIUM
- **Category**: Functional / Reliability
- **Observation**: Step 7.4 (line 2156) says `staged` / `already-staged` / `not-attempted` need nothing, and the new checklist line repeats it. For a general bug, the engine returns `stageReason: not-attempted` whenever the mirror itself failed.
- **Reproduction**: a scratch repo with `bug.90` at `ready-for-qa` and no row 90 in the registry. `registry-tick.js --bug-status --stage` returned `{"reason":"engine-unavailable","stageReason":"not-attempted","exitCode":0}`.
- **Control**: a task document returned `not-a-general-bug` / `not-attempted`, which is correct and needs nothing.
- **Impact**: the agent is told to do nothing in exactly the case where the report ships without its row, which is bug 26's defect.
- **Recommendation**: key the rule on `reason`.
  - `not-a-general-bug` (or no registry) with `not-attempted` needs nothing.
  - For a general bug, any reason but `mirrored` / `already` is logged verbatim in the DoD file, and the row is fixed and committed by hand.

**Issue: T359-QA-2 — 6a hides a stray bug-registry change on a story or task run**

- **Severity**: MEDIUM
- **Category**: Functional (regression)
- **Observation**: `EXPECTED` always includes `docs/bugs/bug-registry.md`, and `REG_SUFFIX` sets `; registry mirrored` whenever that file is staged, whatever the run kind.
- **Reproduction**: 6a's classification lines were executed in a scratch repo for a task run whose index also held a bug-registry change it did not make. HEAD's lines give the suffix `; registry mirrored`; the base's lines give `; 5c review carried`.
- **Impact**: something this run did not write is labelled a mirror and is no longer reported as carried.
- **Recommendation**: count the bug registry as expected, and emit `; registry mirrored`, only on a general-bug run. Add an executed task-run case that stages the bug registry and asserts `; 5c review carried`.

### LOW Severity Issues (1)

- `qa-execute-snippets` reports `zero-blocks-executed` for the whole of `skills/finalise/SKILL.md` (52 mutating blocks), which predates this change. The two changed blocks are covered by the committed executed test instead. Routed to `recommendations.future`.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance: PASS

One offline engine call per finalise run.

### Reliability: CONCERNS

T359-QA-1 and T359-QA-2.

### Security: PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: false. `boundary_signals: ["never"]` (criteria classifier). The "never" is about the status the engine stages, not an input gate. The diff adds no accept/reject predicate: the 7.4 block calls the unchanged engine, and the changed 6a lines only label the subject; they never refuse or HALT. Predicate-shaped code in the diff: none (the test's helpers are fixtures).

### Maintainability: PASS

The block is fenced and sliceable, the prose and skip table are updated, and the bundle is in sync.

---

## Code Review

**Correctness bugs (2):**

- [medium/high] `skills/finalise/SKILL.md:2156`: the stageReason rule treats `not-attempted` as fine, but for a general bug it follows a failure. Key it on `reason`. Promoted to T359-QA-1 (origin: code-review, reproduced by QA).
- [medium/medium] `skills/finalise/SKILL.md:2344`: `EXPECTED` / `REG_SUFFIX` count the bug registry for every run kind. Restrict both to a general-bug run. Promoted to T359-QA-2 (origin: code-review, reproduced by QA; confidence recorded unchanged).

**Cleanups (0)**

Anchors: `finding-anchors.js` → `ok`; both findings `anchor_check: ok`.

mutation-proven: removed `docs/bugs/bug-registry.md` from 6a's `EXPECTED` (scratch worktree at HEAD) → `[bash]`/`[zsh] bug mode: 7.4 stages the bug's mirrored row…` went red as predicted → covered. The `EXPECTED` control also went red, because its own mutation no longer applied, which is its non-vacuity guard. The worktree was restored (`cmp` clean) and removed.

---

## Regression Testing

| Area | Status |
| ---- | ------ |
| Existing task-run 6a cases (bash + zsh) | PASS |
| `finalise-bug-mode`, `finalise-post-merge-bug-route`, `acceptance-commit-carries-5c`, `bug-registry-drift`, `registry-tick` | PASS (303/303) |
| Full fast gate (`npm run test:remote`, CI-parity container) | PASS: 9721 tests, 0 fail |
| Story/task run with a stray staged bug registry | CONCERNS (T359-QA-2) |

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/finalise-6a-registry-staging.test.mjs
npm run test:remote
npm run validate -- skills/finalise/
node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/finalise/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.359
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1050
```

---

## Recommendations

### Immediate Actions (Blocking)

1. T359-QA-1: re-key the stageReason rule on `reason` (prose and checklist).
2. T359-QA-2: restrict the bug-registry `EXPECTED` entry and the mirrored suffix to a general-bug run, and add a task-run case asserting `; 5c review carried`.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings, both reproduced by execution; no high.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T359-QA-1 and T359-QA-2 fixed and re-reviewed.

---

**Next Steps**: `/qa-fix`, then QA cycle 2.
