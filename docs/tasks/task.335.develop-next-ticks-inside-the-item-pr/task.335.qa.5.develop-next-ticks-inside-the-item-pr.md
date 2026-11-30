# QA Report: Task 335 - develop-next ticks inside the item PR (cycle 5, finalise re-entry)

**Task**: [task.335.develop-next-ticks-inside-the-item-pr.md](./task.335.develop-next-ticks-inside-the-item-pr.md)
**Gate File**: [task.335.gate.5.develop-next-ticks-inside-the-item-pr.yml](./task.335.gate.5.develop-next-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Testing Completed**: 2026-11-30
**Gate Status**: CONCERNS

---

## Executive Summary

This cycle re-enters QA after `/finalise` DoD 1 found three gaps. Commit `8294b1f66` closes all three: #12 (rebase only on `stale`, both before the tick and on a GitHub refusal), #15 (mutation proofs, recorded below) and #16 (the row template in `configuration.md`). The diff review found one new defect in the new pre-tick rebase, and QA reproduced it by execution: a crash between that rebase and its push strands the run.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (fix T335-CR-501)

---

## Re-Review Context

| Previous item | Source | Status |
| --- | --- | --- |
| DoD #12: the pre-tick `needs-rebase` step is missing; the GitHub retick rebases on DIRTY/BEHIND alone | dod.1 | ✅ FIXED — `tick-in-pr.js` refusal GitHub arm gates `retick` on `stale`; SKILL.md tick block runs `needs-rebase` and rebases only on `stale` |
| DoD #15: CR-1's mutation proof is not in a committed QA record | dod.1 | ✅ FIXED — recorded in § Code Review below (M3) |
| DoD #16: `configuration.md` lacks the row template | dod.1 | ✅ FIXED — lead `**<id> accepted, PR #<N>**` and the QA-score-only detail rule |
| Gate 4 `top_issues` | gate.4 | none open |

## New Findings This Cycle

- **[medium]** `skills/develop-next/SKILL.md:452` — T335-CR-501: a crash between the pre-tick rebase and its force-push is not recovered (detail in § Code Review) → HALT or force-with-lease when local and `origin/$BRANCH` have diverged before ticking; fix the comment; add a test.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists; status `ready-for-review`
- [x] All implementation phases completed
- [x] Tests passing (9,340 tests, 0 failures, CI=true on the LAN server)
- [x] Breaking changes documented (the GitHub refusal behaviour change: configuration.md, SKILL.md, CHANGELOG)
- [x] Code on feature branch with open PR #983

### Review Methodology

Direct tools (re-review), plus one Explore subagent for the diff review. Dispatched 14:14:03Z; `duration_ms` 76892 from the completion notice.

Re-review scope: files changed since gate 4 (head f4b2fc315fc0; 6 code and doc files outside the task directory, generated `references/` copies excluded) — default. `SAFETY_REPROBE=false` (clause 1: gate 4 security PASS).

Diff review: code review.

Step 4b: `qa-execute-snippets.mjs` over `skills/develop-next/SKILL.md` gives changed: 4 blocks, 0 executed, all 4 `mutating` (`git commit`/`git push`), so `changed-blocks-not-executed`. The same 4 blocks are extracted from SKILL.md and executed by `shared/resources/tests/tick-in-pr-blocks.test.mjs` (20 tests), which is where they are covered.

CI on 8294b1f66553: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 0–2 | PASS | Verified | Unchanged this cycle |
| Phase 3: Step 3 in-PR block | CONCERNS | Partial | Pre-tick `needs-rebase` added; CR-501 is in it |
| Phase 4: docs | PASS | Verified | configuration.md, CHANGELOG, SKILL prose, task design text |

**Overall Phase Completion**: 5/5 delivered, 1 with an open finding

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 11 | BLOCKED waits; DIRTY/BEHIND triggers exactly one retick | PASS | `tick-in-pr.test.mjs` refusal (GitHub) tests; `tick-in-pr-blocks.test.mjs` "refusal BLOCKED → WAIT", "refusal DIRTY after another tick reached the base" |
| 12 | A rebase happens only when `needs-rebase` answers `stale` | PASS | Refusal: `tick-in-pr.js` GitHub arm (`needsRebase` before `retick`); tests "refusal DIRTY or BEHIND when the base moved only outside the tick file". Pre-tick: SKILL.md tick block `fresh) ;; stale) git rebase`; tests "pre-tick needs-rebase `fresh`", "pre-tick needs-rebase `stale`", "…with a conflict" |
| 13 | `npm run test:remote` passes, also under `CI=true` | PASS (local) | `CI=true npm run test:remote` on 8294b1f66 content: tests 9340, pass 9337, fail 0. CI on the head is pending; finalise grades CI |
| 14 | `bundle:check` clean; `quick_validate` passes | PASS | `npm run bundle:check`: 129 skills, 0 problems; `npm run validate -- skills/develop-next/`: ✓ |
| 15 | Each fix is mutation-proved | PASS | § Code Review, M1–M3 (committed tests named) |
| 16 | `configuration.md` documents in-task-pr, fallbacks, row template | PASS | `docs/reference/configuration.md` `developNext.tickVia` row |
| 17 | CHANGELOG `[Unreleased]` entry | PASS | `changelog-cites.sh task.335`: cites (task 335) |

The other criteria are unchanged since gate 4 (PASS). `criteria-drift.js`: clean against the reviewed blob. `probe-boundary-signals.mjs`: `["never"]`, `boundary: true`.

---

## Breaking Changes Validation

### Breaking Change: a GitHub DIRTY/BEHIND refusal where the base moved only outside the tick file now HALTs instead of reticking
Documented: Yes (configuration.md, SKILL.md Step 3, CHANGELOG, task design text)
Migration Path Provided: Yes (the HALT names it: the owner updates the branch)
Migration Tested: Yes ("refusal DIRTY or BEHIND when the base moved only outside the tick file": nothing dropped, retry unspent, tickCommit kept)
Consumer Code Updated: N/A

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**Issue: T335-CR-501 — crash between the pre-tick rebase and its push strands the run**
- **Severity**: MEDIUM
- **Category**: Reliability
- **Observation**: see § Code Review
- **Impact**: a crash or kill in a two-command window leaves an unattended run on a HALT whose message does not name the recovery (a force-push)
- **Recommendation**: detect the divergence before ticking and HALT with the force-push instruction (or force-with-lease the push when this run rebased); fix the comment; add a block test
- **Priority**: P2

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 0

---

## NFR Assessment

### Performance — PASS
One extra `git fetch` per tick and per DIRTY/BEHIND refusal.

### Reliability — CONCERNS
T335-CR-501. Every other new path fails closed and is tested: a `fresh` refusal HALTs before `drop`, an unread base HALTs, and a pre-tick conflict aborts the rebase and ticks nothing.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10
- `security-probe.mjs --sink path --entry 'cli:shared/resources/tick-in-pr.js' --argv '["needs-rebase","--base","develop","--file","{input}","--json"]' --fixture-setup shared/resources/tests/fixtures/tick-in-pr-probe-setup.sh`: 10 executed, 0 reproduced, 0 escaped (`task.335.qa.5.security.run.json`). The GitHub refusal arm passes the same repo-relative `--file` to the same `needsRebase`.

### Maintainability — PASS
The docs match the behaviour, except the SKILL.md:452 comment (CR-501).

---

## Code Review

**Correctness bugs (1):**
- [medium/high] `skills/develop-next/SKILL.md:452` — T335-CR-501. The comment says a crash between the pre-tick rebase and its force-push makes `probe` answer `unknown`. It does not: origin carries no tick, so `probe` answers `none` (`tick-in-pr.js` returns `none` when neither local nor origin is ticked, whatever their divergence). `needs-rebase` then answers `fresh`, so the rebase is never pushed. The tick is written, and the plain `git push origin HEAD:$BRANCH` is rejected. Every later resume answers `on-branch-unpushed` and hits the same rejection. → HALT, or force-with-lease, when local and `origin/$BRANCH` have diverged before ticking; fix the comment; add a test. **Promoted to gate `top_issues` (code_review_blocking; also reproduced by QA).**

Reproduction (origin: code-review, reproduced by QA). A temporary block test in the real fixture: the base changes the roadmap; `git fetch` + `git rebase origin/develop` locally (the crash: rebased, not pushed); then the tick block twice. Output:

```text
REPRO1 1 … {"reason":"fresh",…} | {"reason":"ticked",…} | HALT: the tick commit could not be pushed to feature/task.1.x — tickCommit not recorded
REPRO2 1 {"reason":"on-branch-unpushed",…} | HALT: the tick commit could not be pushed to feature/task.1.x — tickCommit not recorded
```

Control: the uninterrupted path ("pre-tick needs-rebase `stale` … rebase, push, then one tick") passes. Provenance: new. The pre-tick rebase is added by this cycle's commit, and base has no such step. The temporary test was removed by restoring a `cp` snapshot (`cmp` clean; `git status --porcelain --untracked-files=no` empty).

**Cleanups (0).**

**Mutation proofs (DoD #15).** Each proof was run on the fix's content before commit `8294b1f66`, which is byte-identical in the mutated lines. Each was restored, and both suites were green again (23/23, 20/20):

- mutation-proven: `tick-in-pr.js` GitHub refusal forced to `retick` whatever `needsRebase` answers (`if (nr.reason === "stale" || true)`) → "refusal (GitHub): DIRTY and BEHIND → retick only when the base changed the roadmap…", "refusal (GitHub): an unread base is a halt, never a retick…", "refusal DIRTY or BEHIND when the base moved only outside the tick file: HALT before drop…" → covered
- mutation-proven: the SKILL.md pre-tick `stale` arm made a no-op (`fresh|stale) ;;`) → "pre-tick needs-rebase `stale` (the base changed the roadmap): rebase, push, then one tick on the new base", "pre-tick needs-rebase `stale` with a conflict…" → covered
- mutation-proven (CR-1, re-run): `ticked = true` written on Step 4's `ROUTE pr` arm → "Step 4 in-task-pr: merged with no in-PR tick (route pr)…", "Step 4 in-task-pr: a tick commit that never reached the base…", "Step 4 in-task-pr: a row ticked for another PR → HALT, ticked stays false" → covered

---

## Regression Testing

`CI=true npm run test:remote` (LAN server, CI-parity container): tests 9340, pass 9337, fail 0. Engine suite 23/23, blocks suite 20/20.

---

## Test Artifacts

### Files Reviewed
`shared/resources/tick-in-pr.js`, `skills/develop-next/SKILL.md`, `shared/resources/tests/tick-in-pr.test.mjs`, `shared/resources/tests/tick-in-pr-blocks.test.mjs`, `docs/reference/configuration.md`, `CHANGELOG.md`

### Test Commands Executed
```bash
CI=true npm run test:remote
command node --test shared/resources/tests/tick-in-pr.test.mjs
command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs
npm run bundle:check
npm run validate -- skills/develop-next/
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.335
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/develop-next/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 983
```

### Coverage Report
Not instrumented (Node test runner, no coverage lane).

---

## Recommendations

### Immediate Actions (Blocking)
1. T335-CR-501 (P2).

### Short-term Actions (Non-Blocking)
1. CR-401, CR-305, CR-302, CR-204, the develop-batch block test, and `--base`/`--branch` ref-name validation (gate 5 `recommendations.future`).

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: All three DoD gaps are closed and the new behaviour is mutation-proved. One reproduced medium reliability defect in the new pre-tick rebase remains.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T335-CR-501 fixed

---

**QA Report**: co-located at `task.335.qa.5.develop-next-ticks-inside-the-item-pr.md`
**Gate File**: co-located at `task.335.gate.5.develop-next-ticks-inside-the-item-pr.yml`
**Next Steps**: `/qa-fix` for T335-CR-501, then gate 6 (the last in the budget).
