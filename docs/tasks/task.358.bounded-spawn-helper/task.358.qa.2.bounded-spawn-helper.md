# QA Report: Task 358 - Bounded spawn helper for wrappers whose command is a variable

**Task**: [task.358.bounded-spawn-helper.md](./task.358.bounded-spawn-helper.md)
**Gate File**: [task.358.gate.2.bounded-spawn-helper.yml](./task.358.gate.2.bounded-spawn-helper.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-09
**Testing Completed**: 2026-12-09
**Gate Status**: CONCERNS

---

## Executive Summary

QA cycle 2 re-reviewed PR #1052 at head `4301a7ac3` as a refute pass over the whole branch diff. Cycle 1's finding (T358-CR-1) is fixed for the spellings it named, and a committed test holds the fix. The refute pass found the fix itself incomplete: the new `LITERAL_BOUND` check matches `maxBuffer: <literal>` anywhere in the call text, so a later spread that sets `maxBuffer` to `undefined` still passes the guard (T358-CR-3, medium, reproduced).

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Review Methodology

Direct tools plus one read-only Explore reviewer. The diff review was the code route over `origin/develop...HEAD` (54 files; most are byte-identical bundled copies of `bounded-spawn.js` and the migrated wrappers). Cycle 2 is a full refute pass, so the scope is the whole branch diff, and the reviewer was told to start with the `LITERAL_BOUND` fix. Dispatched 2026-12-09T04:28Z; it returned in 26,967 ms (completion notice `duration_ms`).

CI on 4301a7ac304c: pending

Re-review scope: whole branch diff (cycle 2 refute pass; prior gate did not fail on a safety axis).

Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` changed).

Tests: the fast gate on the LAN server passed 9739 and failed 0 on this code (the working tree at `4301a7ac3`, plus uncommitted docs-only edits to the implementation report). Cycle 1 reported 9742 tests at its gate; the 3-test difference is not explained, and no test failed in either run.

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T358-CR-1 (low): the scan accepted any call text containing `maxBuffer`, including `{ maxBuffer: undefined }` and a forwarded `opts.maxBuffer` | ⚠️ PARTIAL | Those spellings and the shorthand now flag (QA control run below). Reverting the check turns the variable-spawn calibration test red. The same text match still accepts a later spread, a nested call and an undefined constant name: see T358-CR-3 |
| CR-2 (cleanup): the `stdio: "ignore"` exemption ignores a later spread | Still routed to `recommendations.future` | Not in this cycle's queue |

## New Findings This Cycle

- **[medium]** `shared/resources/tests/git-output-bounded.test.mjs:461` — `LITERAL_BOUND` accepts a literal followed by a spread or inside a nested call (T358-CR-3)
- **[low, cleanup]** `shared/resources/tests/git-output-bounded.test.mjs:458` ⚠️ unverified anchor (text-mismatch; the definition is at line 460) — the allow-list rejects correct bounded spellings (CR-4, advisory)

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The helper | PASS | Verified | Unchanged since cycle 1; the reviewer found nothing in `bounded-spawn.js` |
| Phase 2: Migrate the wrappers | PASS | Verified | Unchanged since cycle 1 |
| Phase 3: Widen the guard | CONCERNS | Verified | Fix for cycle 1's finding is partial; T358-CR-3 |
| Phase 4: Docs | PASS | Verified | CHANGELOG `[Unreleased]` cites (task 358): `changelog-cites.sh` → `cites (task 358)` |

**Overall Phase Completion**: 4/4 phases passed, one with a finding

---

## Success Criteria Verification

The 11 criteria are unchanged in evidence from [cycle 1's report](./task.358.qa.1.bounded-spawn-helper.md): the cycle 1 fix touched only the guard test file, so criteria 1–3 and 7–11 read the same files. Re-checked this cycle:

| # | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| 4 | Guard fails the pre-bug-26 `makeExec`, passes the tree | "variable-spawn calibration: …" and "every variable-command sync spawn …" pass (12/12 in the file); the live scan flags nothing, and all 15 `maxBuffer` value forms in the tree still pass | PASS |
| 5 | Test file shape (one child per export, premise, caller case, `undefined` on options) | `bounded-spawn.test.mjs`, six tests, unchanged | PASS |
| 6 | `bundle:check`, `lint:shell`, `lint:secrets` clean | `bundle:check` → 129 skills, 0 problems, run by the qa-fix gate; the pre-commit hook re-bundled with no changes | PASS |
| 9 | CHANGELOG `[Unreleased]` cites (task 358) | `cites (task 358)` | PASS |

Criteria drift (`criteria-drift.js`, base `reviewed-blob`): #5 and #6 reworded, both approved by Lorien (2026-12-09). Nothing new.

---

## Breaking Changes Validation

None.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

- **T358-CR-3**: `LITERAL_BOUND` looks for `maxBuffer: <literal>` anywhere in the call, so it accepts calls that end up with no limit. See Code Review.

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 0 (plus one advisory cleanup)

---

## NFR Assessment

### Performance — PASS
The reviewer ran a 100k-term timing probe against the new pattern; no backtracking blow-up.

### Reliability — PASS
The helper is unchanged; the migrated wrappers stay bounded.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. Candidates read: `withBound`, `LITERAL_BOUND`, `unboundedVariableSpawns` and `unboundedGitCalls`. They scan tracked source inside a test suite and are not input gates in shipped code. `boundary_signals` is empty.

### Maintainability — PASS
The guard has a known hole (T358-CR-3), tracked as an issue and not an NFR failure.

---

## Code Review

Code route, one reviewer over the full branch diff. Anchors checked by `finding-anchors.js`: the bug's anchor is `ok`; the cleanup's is `text-mismatch` (the reviewer cited line 458, and `BOUND_TERM` is defined at line 460).

**Correctness bugs (1):**
- [medium/high] `shared/resources/tests/git-output-bounded.test.mjs:461` — `LITERAL_BOUND` only finds the text `maxBuffer: <literal>` anywhere in the call → count the literal only when it is the last `maxBuffer` and no spread or nested call follows, and resolve UPPER_SNAKE names against an allow-list (promoted to the gate as T358-CR-3).

**Cleanups (1):**
- `shared/resources/tests/git-output-bounded.test.mjs:458` ⚠️ unverified anchor (text-mismatch) — the allow-list rejects correct bounded spellings (CR-4, advisory, recorded under `recommendations.future`).

**Reproduction of T358-CR-3 (QA, `unboundedVariableSpawns` called on each spelling; `flagged` is the number of unbounded spawns it reports):**

```
REPRO CONTROL bounded literal: flagged=0       # { maxBuffer: 1 << 28 }                      correct
REPRO CONTROL unbounded none: flagged=1        # { cwd }                                      correct
REPRO CONTROL undefined: flagged=1             # { maxBuffer: undefined }                     correct (cycle 1's fix)
REPRO SPREAD after literal: flagged=0          # { maxBuffer: 1 << 28, ...opts }              WRONG
REPRO SPREAD of undefined: flagged=0           # { maxBuffer: 1 << 28, ...{ maxBuffer: undefined } }  WRONG
REPRO NESTED call: flagged=0                   # mk({ maxBuffer: 1 << 28 })                   WRONG
REPRO UPPER_SNAKE undefined: flagged=0         # { maxBuffer: UNDEF }                         WRONG
```

The spread cases build an options object whose final `maxBuffer` is `undefined`, which Node reads as no limit. The three controls pass, so the instrument works. Provenance: the variable-spawn scan and `LITERAL_BOUND` are new in this branch, so the finding is not pre-existing. No call site in the tree has this shape today.

**Reproduction of CR-4 (advisory):** `1e9`, `1024 ** 3`, `(256 * 1024 * 1024)`, `256 * 1024 * 1024 + 1` and a quoted `"maxBuffer": 1 << 28` each report `flagged=1`. They are correct bounds, and the guard errs toward red.

**Mutation proofs:**

mutation-proven: the variable-spawn call site's `LITERAL_BOUND.test(call)` put back to `/\bmaxBuffer\b/.test(call)`, run in a scratch worktree → "variable-spawn calibration: the scanner flags the pre-bug-26 makeExec and passes its bounded forms" went red (11 pass, 1 fail); restored byte-identical, 12/12 → covered

mutation-proven: the git-scan call site's check → "guard calibration: the scanner flags a known-bad call and passes the bounded ones" went red during the cycle-1 qa-fix run → not-run (QA did not repeat it this cycle)

---

## Regression Testing

The fast gate (9739 pass, 0 fail) covers the dependents of the helper. The live scans over the tree flag nothing.

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/git-output-bounded.test.mjs   # 12/12
CI=true npm run test:remote -- --timeout-min 60                            # 9739 pass, 0 fail (qa-fix run)
```

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix T358-CR-3 in `/qa-fix`: tighten `LITERAL_BOUND` and add calibration cases for the spread, nested and undefined-name spellings in both scans.

### Short-term Actions (Non-Blocking)
1. CR-2 and CR-4 (both guard cleanups) are in `recommendations.future`.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: One medium finding, reproduced with controls. The helper and the migrations are sound; the guard that keeps them honest has a known hole.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T358-CR-3 fixed, or accepted by the owner

---

**QA Report**: co-located at `task.358.qa.2.bounded-spawn-helper.md`
**Gate File**: co-located at `task.358.gate.2.bounded-spawn-helper.yml`
**Next Steps**: `/qa-fix` for T358-CR-3, then cycle 3 (scoped to files changed since this gate's head)
