# QA Report: Task 346 - tick-in-pr reads every registry PR note

**Task**: [Link to task document](./task.346.tick-in-pr-registry-notes-and-resume-tests.md)
**Gate File**: [task.346.gate.1.tick-in-pr-registry-notes-and-resume-tests.yml](./task.346.gate.1.tick-in-pr-registry-notes-and-resume-tests.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-06
**Testing Completed**: 2026-12-06
**Gate Status**: PASS

---

## Executive Summary

The probe now reads every `PR #N merged|accepted` note in a task-registry row, and the two in-PR tick block resume behaviours are pinned by new assertions. Both defects are closed, the change is small (two source files, three test files, two bundled copies, a CHANGELOG entry), and an independent mutation turned exactly the two named committed tests red.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3/3)
- [x] Tests passing
- [x] Breaking changes: none (no consumer action)
- [x] Code on feature branch with open PR 1032

### Testing Approach

- [x] Automated Testing (three suites, 263 tests)
- [x] Regression Testing
- [x] Security Review (reasoned, no boundary)
- [x] Code Review (inline)

### Review Methodology

Direct tools, first review (cycle 1). Diff review run inline by QA: the Explore reviewer subagent and the traceability mapper were not dispatched, so independent review did not run for this cycle. Diff review: code review. Step 4b: not applicable, no runnable prose in the change set (no SKILL.md or shared prompt changed). Re-review scope: not applicable (first review).

CI on ea66dd7f3949: pending (recorded, changes nothing; CI is gated at /finalise).

---

## New Findings This Cycle

Not applicable (first review).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: read every registry PR note | PASS | Verified | `mergedPrNotes` added, `mergedPrNote` rebuilt on it, `hasTick` reads every note with an older-selector fallback; probe, stub and unit tests added |
| Phase 2: CR-305 assertions | PASS | Verified | spent-retry stays spent across a resume; `tickCommit` moves to the re-tick |
| Phase 3: bundle and docs | PASS | Verified | only the two bundled `tick-in-pr.js` copies changed; CHANGELOG entry cites task 346 |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| F1 probe answers `on-branch` for PR 20 on a two-note row | committed test "probe, registry arm: a row noting two PRs is ticked for each, and not for a third"; red under the QA mutation | PASS |
| F2 `mergedPrNote` unchanged for every prior case | `select-next.mjs`: it returns the first element of `mergedPrNotes`; unit test covers two notes, `opened`, `acceptedly`, `null` | PASS |
| F3 older selector keeps the first-note read | committed test "hasTick, registry arm: ... an older selector with only mergedPrNote"; red under the QA mutation | PASS |
| F4 second refusal HALTs, retry stays spent | committed block test; the developer's M5 mutation turned only this test red | PASS |
| F5 `tickCommit` equals the re-tick | committed block assertion; the developer's M6 turned only this red | PASS |
| P1 no performance bound claimed | none claimed | PASS |
| Q1 each § 8 mutation turns the named tests red | developer ran M1 to M6 and recorded them in the implementation report; QA re-ran one independently (below) | PASS |
| Q2 `bundle:check` clean, validate clean | `bundle:check`: 129 skills, 0 problems; `validate` on develop-next and develop-batch: exit 0; prettier clean | PASS |
| Q3 the PR's CI run is green | CI pending on this head | UNVERIFIED (gated at /finalise) |
| Q4 `tick-in-pr.js` gains no regex over a registry row | the only `PR #` pattern is the existing note-prefix test on a note already extracted by the selector | PASS |
| M1 CHANGELOG entry cites task 346 | `changelog-cites.sh task.346`: cites (task 346) | PASS |
| M2 no consumer action | an older installed selector keeps working (F3) | PASS |

Criteria drift: clean against the reviewed blob.

---

## Breaking Changes Validation

None documented, none introduced. `mergedPrNote` keeps its contract.

---

## Issues Found

HIGH: 0, MEDIUM: 0, LOW: 0. **Total Issues**: 0

---

## NFR Assessment

### Performance: PASS
One `matchAll` per row replaces one `exec`; no bound claimed.

### Reliability: PASS
The older-selector fallback does not throw (held by a test).

### Security: PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- Boundary decision: `boundary: false`. The criteria classifier matched the word "refused", which names a HALT message in a block test, not an input gate. `hasTick` and `mergedPrNotes` accept no caller-supplied input to reject; they read a registry row the pipeline writes. Candidates considered: `hasTick` (an idempotence probe, no accept/reject of input) and `mergedPrNotes` (a pure reader).

### Maintainability: PASS
One parser; `mergedPrNote` is derived from `mergedPrNotes` so they cannot disagree; the global pattern is a literal inside the function, so no `lastIndex` state is shared across calls.

---

## Code Review

Inline diff review (no subagent).

**Correctness bugs (0):** none. Checked: the `^PR #N ` prefix keeps its trailing space, so PR 1 does not match PR 10; `mergedPrNotes(null)` and a non-string row return an empty list; the fallback wraps the single-note selector and filters null; `hasTick` is now exported and nothing else in the repository calls `mergedPrNote`.

**Cleanups (0):** none.

mutation-proven: `hasTick` reads only the first note (`notes(r.raw).slice(0, 1)`) → "probe, registry arm: a row noting two PRs is ticked for each, and not for a third" and "hasTick, registry arm: reads every note through mergedPrNotes ..." (2 red, 28 pass in tick-in-pr.test.mjs) → covered. The source was restored from a `cp` snapshot and verified identical with `cmp` before the gate was written.

Developer mutations M1 to M6 are recorded in the implementation report; QA re-ran M1 only. Five of the six were not independently re-run by QA.

**Mutation table (the task's § 8 set; results as the developer recorded them, copied here so the QA report holds each one).**

| # | Mutation | Red as named | Run by |
| --- | --- | --- | --- |
| M1 | `hasTick` reads only the first note | the two-note probe test and the `hasTick` stub test | developer, then QA (2 red, 28 pass) |
| M2 | any-note match (a row with any PR note reads as ticked) | 3 red, including the `--pr 77` control | developer |
| M3 | `matchAll` pattern without the `g` flag | `TypeError`, 46 red (louder than § 8's prediction) | developer |
| M4 | the older-selector fallback deleted | the stub test only | developer |
| M5 | the retry spent after the rebase instead of before `drop` | the CR-201 block test only | developer |
| M6 | `tickCommit` written only when unset | the CR-301 block test only | developer |

---

## Regression Testing

The three touched suites pass: 263 of 263. The developer's remote `ci:fast` run on this change set passed (9582 tests, 0 fail) after a first run hit its time ceiling.

---

## Test Artifacts

### Files Reviewed
`shared/resources/tick-in-pr.js`, `skills/develop-next/scripts/select-next.mjs`, the three test files, the two bundled copies, `CHANGELOG.md`.

### Test Commands Executed
```bash
CI=true command node --test shared/resources/tests/tick-in-pr.test.mjs shared/resources/tests/tick-in-pr-blocks.test.mjs evals/develop-next/unit/select-next.test.mjs
npm run bundle:check
npm run validate -- skills/develop-next/
npm run validate -- skills/develop-batch/
./node_modules/.bin/prettier --check <the five changed source and test files>
```

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
None.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: both defects fixed and held by committed tests; no findings.
**Quality Score**: 98/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.346.qa.1.tick-in-pr-registry-notes-and-resume-tests.md`
**Gate File**: co-located at `task.346.gate.1.tick-in-pr-registry-notes-and-resume-tests.yml`
**Next Steps**: PR review (Step 5c), then finalise.
