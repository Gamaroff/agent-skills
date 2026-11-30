# QA Report: Task 335 - develop-next ticks inside the item PR (cycle 2)

**Task**: [task.335.develop-next-ticks-inside-the-item-pr.md](./task.335.develop-next-ticks-inside-the-item-pr.md)
**Gate File**: [task.335.gate.2.develop-next-ticks-inside-the-item-pr.yml](./task.335.gate.2.develop-next-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Testing Completed**: 2026-11-30
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2 re-reviewed the whole branch (`origin/develop...5b83044c0`, 41 files) as a refute pass. All three cycle 1 findings are fixed and verified. The refute pass found one medium, high-confidence defect in the resume path after a merge-refusal HALT (T335-CR-201), plus three advisory findings.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (T335-CR-201)

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T335-CR-1 — `ticked: true` written on merges that committed no tick | ✅ FIXED | Step 3 writes `merged: true` alone; the Step 4 in-task-pr block writes `ticked: true` only on `already`. The tests `ROUTE pr` (no tick) and `tick commit never reached the base` check `ticked` stays false. See CR-203 for a wording gap in the fix. |
| T335-QA-1 — no executed probe of `tick-in-pr.js` | ✅ FIXED | `security-probe` cli entry, `path` sink: engages, 10 executed, 0 escaped. Record: `task.335.qa.1.security-probe-tick-in-pr.run.json`. |
| T335-QA-2 — Step 4 in-task-pr routing untested | ✅ FIXED | Fenced block run by `tick-in-pr-blocks.test.mjs`: 6 tests. QA mutation spot check below. |

## New Findings This Cycle

- **[medium]** `shared/resources/tick-in-pr.js:273`: probe answers `on-branch` when local lags a ticked origin. After a refusal-block HALT this strands the resume, because the push is non-fast-forward. Fix: fast-forward or answer `unknown`, and add a resume test (T335-CR-201).
- **[medium/low, advisory]** `skills/develop-next/SKILL.md:824`: the registry fallback is said to go "through the `pr` route", but the arm pushes straight to the base (CR-202).
- **[low/medium, advisory]** `skills/develop-next/SKILL.md:222`: "only writer of `ticked: true`" is false, because Step 0.1 row reconciliation also writes it (CR-203). QA confirmed this by reading SKILL.md Step 0.1 b, the `ticked` → set `ticked: true` line.
- **[low/low, advisory]** `shared/resources/tick-in-pr.js:203`: the registry `hasTick` reads only the first PR note (CR-204, cycle 1 advisory CR-3).

---

## Testing Scope

### Review Methodology

Direct tools plus one independent Explore subagent for the diff review (re-review).

- Re-review scope: unscoped — cycle 2 refute pass over the whole branch diff (`origin/develop...HEAD`, 41 files).
- Diff review: code review (code paths in the change set). Reviewer dispatched 12:32:04Z, returned after 204977 ms (`duration_ms`). Anchors: `finding-anchors` ok on all 4.
- Step 4b: `qa-execute-snippets` over `skills/develop-next/SKILL.md` (4 changed blocks) and `skills/develop-batch/SKILL.md` (1). All changed blocks classed `mutating` (git push, run-state jq writes), so none ran: `changed-blocks-not-executed`, `no-executable-blocks`. The 4 develop-next blocks (route, tick, refusal, Step 4 confirm) are executed by the committed `shared/resources/tests/tick-in-pr-blocks.test.mjs`. The develop-batch block is advisory (gate future item).
- CI on 5b83044c0094: pending.
- Mutation work ran in a detached scratch worktree, not the reviewed tree.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 0: wording + recogniser | PASS | unchanged since cycle 1 |
| Phase 1: tick-in-pr.js | PASS | CR-201 and CR-204 found in probe |
| Phase 2: push-policy site | PASS | |
| Phase 3: develop-next Steps 3/4 | CONCERNS | CR-201 resume path; CR-202/203 wording |
| Phase 4: docs, config, changelog | PASS | |

**Overall Phase Completion**: 5/5 delivered, 1 with an open issue.

---

## Success Criteria Verification

- Criteria drift: `clean` against the reviewed blob.
- CHANGELOG: `cites (task 335)`.
- Boundary signals: `["never"]`, boundary `true`, probe measured (10 executed).
- F1/F7 (no docs branch on an arrived tick; merged-without-tick takes `pr` with its reason): held by the Step 4 block tests.

---

## Breaking Changes Validation

None. `tickVia` defaults to `push`, and an older install reads `in-task-pr` as `push` (documented in configuration.md).

---

## NFR Assessment

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10 (escaped 0)
- git is spawned with argument arrays, and leading-dash values are refused as usage.

### Reliability — CONCERNS

A failed read fails closed. The resume after a refusal-block HALT strands (T335-CR-201): it is safe but stuck.

### Performance — PASS

### Maintainability — PASS

---

## Code Review

**Correctness bugs (4):**

- [medium/high] `shared/resources/tick-in-pr.js:273` — a lagging local branch reads `on-branch`; a refusal-block HALT strands the resume → fast-forward or `unknown`, plus a resume test. Promoted: **T335-CR-201**.
- [medium/low] `skills/develop-next/SKILL.md:824` — registry fallback "through the `pr` route" contradicts the arm as written → scope the `tickVia: pr` changes to it.
- [low/medium] `skills/develop-next/SKILL.md:222` — "only writer of `ticked: true`" is false (Step 0.1 reconciliation) → correct the wording or route resumes to Step 4.
- [low/low] `shared/resources/tick-in-pr.js:203` — registry note match reads the first note only → match every occurrence.

**Cleanups (0).**

mutation-proven: Step 4 `tickCommit` test flipped (`-n` → `-z`) → `ROUTE pr` no-tick and missed-commit tests (11, 12) red → covered

---

## Regression Testing

Full suite `CI=true npm run test:remote` on the LAN server, on the tree committed as 5b83044c0: 9,333 tests, 9,330 pass, 0 fail, 3 skipped.

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true npm run test:remote
node --test shared/resources/tests/tick-in-pr-blocks.test.mjs   # in a scratch worktree, under mutation
node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/develop-next/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
python3 skills/create-skill/scripts/quick_validate.py skills/develop-next
```

---

## Recommendations

### Immediate Actions (Blocking)

1. T335-CR-201: fix the stranded resume after a refusal-block HALT.

### Short-term Actions (Non-Blocking)

1. CR-202, CR-203: wording corrections in SKILL.md Step 4 and Step 0.1. They are cheap to fold into the same fix.
2. CR-204 and the develop-batch block test.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: One medium finding is open (T335-CR-201), and reliability is CONCERNS.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T335-CR-201 resolved

**Next Steps**: `/qa-fix` cycle 2.
