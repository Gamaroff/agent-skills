# QA Report: Task 336 - develop-batch ticks inside the item PR

**Task**: [task.336.develop-batch-ticks-inside-the-item-pr.md](./task.336.develop-batch-ticks-inside-the-item-pr.md)
**Gate File**: [task.336.gate.1.develop-batch-ticks-inside-the-item-pr.yml](./task.336.gate.1.develop-batch-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: FAIL

---

## Executive Summary

The engine change and the new develop-batch blocks match their develop-next counterparts. The committed block test runs every new block, and the suite is green with and without `CI=true`. The diff review found one high-confidence bug that fails the gate. Step 3.1 rebases each later item but never pushes it. The in-PR tick then refuses to run, because origin still holds the pre-rebase commits. The two-item test hides this, because its rebase helper adds a push that the SKILL.md does not state.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists; status `ready-for-review`
- [x] Phases 1–3 checked complete
- [x] Tests passing (`npm run test:remote`, plain and `CI=true`)
- [x] Breaking changes: none
- [x] Code on `feature/task.336.develop-batch-ticks-inside-the-item-pr`, PR #1004 open

### Testing Approach

- [x] Automated Testing (unit, block, integration)
- [x] Regression Testing
- [x] Security Review (probe)
- [x] Code Review (Step 3b)

### Review Methodology

Direct tools, with one read-only Explore subagent for the Step 3b diff review. Standard mode, first review, code route, `code_review_blocking=true` (pipeline). The diff file was `origin/develop...HEAD` with the task's own `docs/tasks/` directory excluded: about 1,340 lines and 17 files. The reviewer was dispatched at 23:22Z and returned in 133 s (`duration_ms` 133195).

CI on 056fddd62617: pending

Step 4b: there are 5 changed blocks in `skills/develop-batch/SKILL.md`, and none of them ran. The engine refused each one:

| Line | Refusal |
| --- | --- |
| 184 | deny-list: `rm -rf` |
| 530 | unrecognised command `node` (fail-closed) |
| 548 | deny-list: `git push` |
| 783 | deny-list: `git push` |
| 862 | deny-list: `rm -rf` |

So the engine reports `changed-blocks-not-executed`. All 5 are run as written, under bash, by the committed `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`. zsh was available but runs none of them. That is the same coverage develop-next's blocks have from `tick-in-pr-blocks.test.mjs`.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: tests first | PASS | Verified | Route test red-first. The block suite has 15 tests; two-item tests live in the new file (a deviation the task records) |
| Phase 2: engine and lane | CONCERNS | Partial | `batch-unsupported` removed; Steps 0, 3.1a, 3.3 and 3.5 added. T336-CR-1: Step 3.1 has no push |
| Phase 3: docs and release | PASS | Verified | Config table, `configuration.md`, `workflows.md`, CHANGELOG and bundle all updated |

**Overall Phase Completion**: 2/3 passed, 1 with an issue

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| N roadmap items open N PRs and no `docs/*-tick-*` branch | CONCERNS | The two-item test asserts `tickBranches() === ""`, but it pushes the rebase in a helper the SKILL.md lacks (T336-CR-1) |
| Every resume case ends with one Change Log row per item, states (a)–(g) | PASS | One case each in `tick-in-pr-batch-blocks.test.mjs`. (f) runs the unchanged Step 0 merge reconcile |
| `push`/`pr` batch behaviour unchanged | PASS | Existing batch suites green in `test:remote` (9,449 pass, 0 fail) |
| Every `tick-in-pr.js` block in develop-batch is run as written by a committed test with a non-vacuity floor | PASS | `blocks()` asserts exactly one block per name |
| The tick adds no CI wait beyond the rebase's | CONCERNS | The block order holds (1a before verify), but the rebase in 3.1 is not pushed, so there is no CI run on the rebased head to share (T336-CR-1) |
| `test:remote` plain and `CI=true`; `bundle:check`; `quick_validate` | PASS | rc 0 / rc 0; bundle clean; validate ✓ |
| Each fix mutation-proved | PASS | 7 proofs, listed under Code Review |
| `configuration.md` no longer lists batch as a fallback; CHANGELOG entry | PASS | `configuration.md` lists two fallbacks; `changelog-cites.sh task.336` → cites (task 336) |

criteria-drift: clean (base: review-commit). boundary_signals: [] (no criteria phrase).

---

## Breaking Changes Validation

None. The `push` and `pr` routes are unchanged. `route --tick-via in-task-pr` now requires `--pr-base`/`--base` for develop-batch too. The only caller passing develop-batch is the new block, which passes both.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: Step 3.1 rebases a later item but never pushes it (T336-CR-1)**
- **Severity**: HIGH
- **Category**: Functional
- **Observation**: Under `in-task-pr`, item 1a's tick block refuses when origin holds commits that local HEAD does not. Step 3.1's rebase rewrites every later item locally and does not push, so origin/<branch> holds the pre-rebase copies and the block HALTs with nothing ticked. The two-item test calls a `rebase` helper that pushes with `--force-with-lease`, so it never sees this.
- **Impact**: Every 2nd-and-later batch item halts under `in-task-pr`, so the feature works for one item per batch.
- **Recommendation**: Write Step 3.1 as a fenced block that fetches, rebases and pushes (`--force-with-lease`, asking `push-policy.sh --site tick-in-pr`). The two-item test should run that block instead of its helper.
- **Priority**: P1

### MEDIUM Severity Issues (0)

### LOW Severity Issues (0)

**Total Issues**: HIGH: 1, MEDIUM: 0, LOW: 0 (advisory review findings are under Code Review)

---

## NFR Assessment

### Performance — PASS
The tick sits before verify green. The block test file takes about 11 s idle with 15 tests. It has no whole-file budget and uses the per-spawn budget.

### Reliability — FAIL
T336-CR-1. Apart from it, the resume states (a)–(g) and the refusal retry (spent before acting) hold under test.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10
- `security-probe.mjs --sink path --entry 'cli:shared/resources/tick-in-pr.js' --argv '["needs-rebase","--base","develop","--file","{input}","--json"]' --fixture-setup shared/resources/tests/fixtures/tick-in-pr-probe-setup.sh`: 10 executed, 10 passed, 0 reproduced, 0 escaped, verdict `engages` (`task.336.qa.1.security.run.json`). The batch blocks pass the same repo-relative `--file`.
- Boundary: `true`. The new blocks refuse on repository state (not the item's worktree, a dirty tree, origin ahead). No engine entry form reaches them, because the SKILL.md puts them in list items with no heading of their own. The committed block test runs each refusal: the unsubstituted-input HALT for all 5 blocks, the not-the-worktree HALT, the spent-retry HALT, and an uncommitted tick halting one item.

### Maintainability — PASS
The blocks cite develop-next for each engine answer and guard, rather than restating them. CR-3 and CR-4 are advisory cleanups.

---

## Code Review

Advisory unless promoted. `code_review_blocking=true` (pipeline run-level), and the doc carries no flag.

**Correctness bugs (2):**
- [high/high] `skills/develop-batch/SKILL.md:508`: Step 3.1 rebases each 2nd-and-later item but never pushes. Item 1a's origin-ancestry guard then halts every later item, and the test hides it because its helper pushes. → Push the rebased branch in 3.1, as a documented and tested step. **Promoted to gate `T336-CR-1`.**
- [low/low] `skills/develop-batch/SKILL.md:202`: the Step 0.1 tick reconcile and the 3.1a tick hard-code `--source roadmap`, and the reconcile does not filter on source. A registry item would be probed against the roadmap. → Filter on `(.source // "roadmap") == "roadmap"`. Advisory; `recommendations.future`.

**Cleanups (2):**
- `skills/develop-batch/SKILL.md:614`: each per-item `jq … select(.id == $id)` write is a silent no-op when no entry matches. → Check that exactly one entry matches first.
- `skills/develop-batch/SKILL.md:534`: an empty `git rev-parse --git-common-dir` makes `MAIN=/`. → Use `--path-format=absolute` with a non-empty check.

Anchors: all four `file_line`s name lines that exist and carry the quoted text. They were checked by printing each line with `sed -n <n>p` at the gate head; `finding-anchors.js` was not run.

Mutation proofs (development, re-checked here against the committed tests):
- mutation-proven: Step 0 reconcile's `tickCommit` write removed → states (b) and (c) → covered
- mutation-proven: the tick block's `stale` rebase removed → "first item … needs-rebase `stale`" → covered
- mutation-proven: a stdin-reading command added to the reconcile loop → (a), (c) and the two-item reconcile case → covered
- mutation-proven: batch confirm block's CLT line removed → the CLT population test in `roadmap-tick-call-sites.test.mjs` → covered
- mutation-proven: the CLI base requirement narrowed back to develop-next → the route test in `tick-in-pr.test.mjs` → covered
- mutation-proven: `batch-unsupported` restored → the route test → covered (red-first)

---

## Regression Testing

| Area | Result |
| --- | --- |
| develop-next in-PR tick blocks (`tick-in-pr-blocks.test.mjs`) | PASS |
| push-policy site table (`push-policy.test.mjs`) | PASS |
| roadmap-tick call sites | PASS |
| Full `ci:fast` remote, plain and `CI=true` | PASS: 9,452 tests, 9,449 pass, 0 fail |

---

## Test Artifacts

### Files Reviewed
`shared/resources/tick-in-pr.js`, `skills/develop-batch/SKILL.md`, `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`, `shared/resources/tests/tick-in-pr.test.mjs`, `shared/resources/tests/roadmap-tick-call-sites.test.mjs`, `shared/resources/push-policy.sh`, `docs/reference/configuration.md`, `CHANGELOG.md`.

### Test Commands Executed
```bash
npm run test:remote
CI=true npm run test:remote
command node --test shared/resources/tests/tick-in-pr-batch-blocks.test.mjs
npm run bundle:check
python skills/create-skill/scripts/quick_validate.py skills/develop-batch
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/develop-batch/SKILL.md --diff-base "$(git merge-base origin/develop HEAD)" --copy-as skills:.agents/skills --json
```

### Coverage Report
Not measured. The repository has no coverage tooling for these suites.

---

## Recommendations

### Immediate Actions (Blocking)
1. T336-CR-1: document and push the Step 3.1 rebase, and have the two-item test run it.

### Short-term Actions (Non-Blocking)
1. CR-2: enforce the roadmap-only source on the reconcile and the tick.
2. CR-3: check the id matches before each per-item write.
3. CR-4: harden the main-tree derivation.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: One high-confidence correctness bug that breaks every 2nd-and-later item under the new route.
**Quality Score**: 80/100

**Deployment Recommendation**: BLOCKED

---

**QA Report**: co-located at `task.336.qa.1.develop-batch-ticks-inside-the-item-pr.md`
**Gate File**: co-located at `task.336.gate.1.develop-batch-ticks-inside-the-item-pr.yml`
**Next Steps**: `/qa-fix` for T336-CR-1, then QA cycle 2 (a refute pass).
