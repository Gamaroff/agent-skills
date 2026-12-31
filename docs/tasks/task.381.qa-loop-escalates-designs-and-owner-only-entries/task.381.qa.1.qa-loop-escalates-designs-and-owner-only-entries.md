# QA Report: Task 381 - The QA loop escalates designs and owner-only entries

**Task**: [Link to task document](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Gate File**: [task.381.gate.1.qa-loop-escalates-designs-and-owner-only-entries.yml](./task.381.gate.1.qa-loop-escalates-designs-and-owner-only-entries.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Testing Completed**: 2026-12-30
**Gate Status**: CONCERNS

---

## Executive Summary

All five phases are in and the test lane is green at the reviewed head. Two medium findings: the owner-decision resume check reads a halt committed in two parts as the owner's change, and that check ships as a fenced block that no security probe can reach.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (if applicable)
- [x] Code on feature branch with open PR (#1118)

### Testing Approach

- [x] Automated Testing (unit, wiring)
- [x] Mutation proofs
- [x] Security probe
- [x] Code Review

### Review Methodology

First review. Direct tools, plus one read-only reviewer over the whole branch diff (1,978 lines; the generated `references/` copies and `docs/` left out). Diff review: code review. Reviewer duration: 164,938 ms (completion notice).

CI on f3c6ca4e9af8: pending

Traceability matrix: skipped, because the success criteria are a checklist, not a table.

Step 4b: the two changed step documents hold 5 changed bash blocks, all classed `mutating`, so none ran (`changed-blocks-not-executed`, information). `qa-owner-decision-wiring.test.mjs` runs the new blocks in temp trees. The one `execution-failure` (`develop-pipeline-resume-contract.md` line 525) is an unchanged block that needs a pipeline lock the temp copy does not have.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| 1: `--check` and the offer | PASS | Verified | |
| 2: owner-decision halt | CONCERNS | Verified | QA-381-1 |
| 3: design-decision halt | PASS | Verified | advisory notes CR-2, CR-3 |
| 4: gate comment | PASS | Verified | |
| 5: tests, docs, bundle | PASS | Verified | |

**Overall Phase Completion**: 5/5 implemented; one with a concern.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | `classifyOwnerOnly` on task.371 gates 3 and 2 | PASS | unit test on both fixtures |
| 2 | Owner-only queue halts before 5b | PASS | wiring test |
| 3 | Resume refuses while nothing changed | PASS | wiring test; see QA-381-1 for a split halt commit |
| 4 | `--severity high` on task.348 gates | PASS | `repeat-subject.test.mjs` |
| 5 | Second HIGH halts for a design decision | PASS | wiring test |
| 6 | `--check` writes nothing | PASS | unit tests, probe |
| 7 | Acceptance offered only when `--check` passes | PASS | wiring test; both HALT templates read |
| 8 | One gate-comment call per gate | PASS | wiring test |
| 9 | No other network call | PASS | wiring test (one stub call) |
| 10 | No budget change | PASS | wiring test |
| 11 | `test:remote` passes | PASS | 10,262 tests, 10,259 pass, 0 fail, 3 skipped |
| 12 | Mutations recorded | PASS | Record 12 below |
| 13 | `validate` on four skills | PASS | Record 13 below |
| 14 | `lint:shell` | PASS | Record 14 below |
| 15 | CHANGELOG entry | PASS | `[Unreleased]` names both halts, both `halt_reason` values and `--check` |
| 16 | Doc sweep | PASS | Doc sweep below |

### Record 12: mutations (run in a scratch worktree at f3c6ca4e9, each reverted)

| Mutation (§ 8) | Command | Test that went red | Outcome |
| --- | --- | --- | --- |
| Owner-only arm removed | `node --test evals/shared/tests/qa-owner-decision-wiring.test.mjs` | `owner-only queue: the loop halts for the owner` (22 pass, 1 fail) | covered |
| `suggested_owner` dropped from `KEY_RE` | `node --test shared/resources/tests/qa-diminishing-returns.test.mjs` | `classifyOwnerOnly: task.371 gate 3 is owner-only, gate 2 is not` and 3 others (36 pass, 4 fail) | covered |
| `--severity` made a no-op | `node --test evals/shared/tests/repeat-subject.test.mjs` | `--severity high: a HIGH that was MEDIUM on either gate is not two strikes; without the flag it repeats` (13 pass, 1 fail) | covered |
| `--check` writes | `node --test shared/resources/tests/accept-qa-residual.test.mjs` | `--check: a CONCERNS gate with open entries → acceptable, no byte changed` (35 pass, 1 fail) | covered |
| Gate-comment call removed | `node --test evals/shared/tests/qa-owner-decision-wiring.test.mjs` | the three `gate comment: one call` cases (20 pass, 3 fail) | covered |

### Record 13: `npm run validate -- <dir>`

| Directory | Result |
| --- | --- |
| `skills/develop-task/` | ✓, exit 0 |
| `skills/develop-story/` | ✓, exit 0 |
| `skills/qa-task/` | ✓, exit 0 |
| `skills/qa-story/` | ✓, exit 0 |

### Record 14: `npm run lint:shell`

`linting 178 source shell scripts (0.11.0)` then `shellcheck: clean`, exit 0.

### Doc sweep

`git grep -n 'pre-strike\|loop limit only\|posts nothing to the tracker'`, generated copies left out:

- `CHANGELOG.md:15`: the new entry.
- `develop-pipeline-resume-contract.md:727` ("loop limit only"): correct, the offer is still loop-limit only and now also needs `--check`. Updated by this change.
- `develop-pipeline-step-5-6-qa-loop.md:1701` ("posts nothing to the tracker issue here"): **out of scope**. It speaks of the `qa-fix-{N}` comment, which the orchestrator still does not post.
- Hits under `docs/tasks/`: **out of scope**, records of earlier work items.

### Criteria drift

`criteria-drift.js`: clean against the reviewed blob (review 1). No criterion changed.

**CHANGELOG citation**: `cites (task 381)`.

---

## Breaking Changes Validation

A run that used to keep looping now halts in two cases, and "Accept the residual" is no longer offered on a FAIL gate. All three are named in the CHANGELOG entry and the task document. No consumer file format changes. PASS.

---

## Issues Found

### MEDIUM Severity Issues (2)

**QA-381-1: a halt committed in two parts reads as the owner's change**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.381.bug.1.split-halt-commit-reads-as-changed.md](./task.381.bug.1.split-halt-commit-reads-as-changed.md)
- **Observation**: the refusal compares the tree with the last commit that touched gate N. The halt step says to commit everything with the report, but not in one commit, and `/commit-changes` splits by default.
- **Impact**: a resume with nothing changed re-runs the gate and spends a cycle.
- **Recommendation**: require one commit at the halt.
- **Priority**: P2

**QA-381-2: the resume refusal cannot be probed**

- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.381.bug.2.resume-refusal-cannot-be-probed.md](./task.381.bug.2.resume-refusal-cannot-be-probed.md)
- **Observation**: the refusal is a fenced block that decides on repository state. The `fence:` probe form cannot build a git repository, so it has no legitimate case.
- **Impact**: the boundary the criteria name ("refuses") has no probe; the DoD would fail on it.
- **Recommendation**: move the check into a script the `shell-argv:` form reaches with a fixture setup.
- **Priority**: P2

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 0

---

## NFR Assessment

### Performance — PASS

One engine call each per cycle; the only new network call is the gate-comment check.

### Reliability — CONCERNS

QA-381-1.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10 (`accept-qa-residual.js --check`, `task.381.…qa.1.security.cases.json`): `engages`, 0 reproduced, 0 escaped.
- **Boundary**: true. Criteria signal: `refuses`.
  - `accept-qa-residual.js --check`: probed.
  - Resume refusal block: not reachable by a probe form (QA-381-2).
  - `classifyOwnerOnly`, `--severity` and the owner-decision block: their only inputs are gate files and commits this pipeline writes; covered by unit and wiring tests.

### Maintainability — PASS

Sources in `shared/resources/`, bundled copies in sync, new wiring test registered in `test:docs:suite`.

---

## Code Review

**Correctness bugs (3)** (anchors checked: all `ok`):

- [medium/medium] `shared/resources/develop-pipeline-resume-contract.md:829` — CR-1: a split halt commit reads as `changed`. **Reproduced by QA**, so it is QA-381-1. Command: the block run in a temp repository. Control, one halt commit, nothing changed: `OWNER_CHANGE=unchanged`. Gate committed first, then the report and document: `OWNER_CHANGE=changed`. The reviewer's second case (an owner commit that also edits gate N) was not reproduced.
- [medium/low] `shared/resources/develop-pipeline-resume-contract.md:853` — CR-2: after a waive that leaves nothing open, nothing tells the next gate about the waiver → pass it to the QA skill. Advisory.
- [low/medium] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1106` — CR-3: several design subjects can print, but the entry and the question handle one → one entry per subject. Advisory.

**Cleanups (2):**

- `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1244` — CR-4: "below" should be "above".
- `shared/resources/qa-diminishing-returns.js:243` — CR-5: stale key counts in two comments.

---

## Regression Testing

The full `ci:fast` route on the LAN server at f3c6ca4e9: 10,262 tests, 10,259 pass, 0 fail, 3 skipped. PASS.

---

## Test Artifacts

### Test Commands Executed

```bash
npm run test:remote -- --run ci:fast
npm run validate -- skills/{develop-task,develop-story,qa-task,qa-story}/
npm run lint:shell
node security-probe.mjs --sink markdown-structure --entry 'cli:shared/resources/accept-qa-residual.js' --name accept-check
```

---

## Recommendations

### Immediate Actions (Blocking)

1. QA-381-1 and QA-381-2.

### Short-term Actions (Non-Blocking)

1. CR-2 to CR-5.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings, both with a small remedy.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: fix QA-381-1 and QA-381-2.

---

**Next Steps**: `/qa-fix`.
