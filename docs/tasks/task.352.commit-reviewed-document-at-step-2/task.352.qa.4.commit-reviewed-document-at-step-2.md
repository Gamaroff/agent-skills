# QA Report: Task 352 - Commit the reviewed document with its review report at the end of Step 2

**Task**: [Link to task document](./task.352.commit-reviewed-document-at-step-2.md)
**Gate File**: [task.352.gate.4.commit-reviewed-document-at-step-2.yml](./task.352.gate.4.commit-reviewed-document-at-step-2.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-05
**Testing Completed**: 2026-12-05
**Gate Status**: PASS

---

## Executive Summary

Cycle 3's fixes hold: a 300 KB hook output reaches the caller whole through stdin, the reason-only fallback marks itself degraded, and the test fixture no longer depends on the host's global `core.hooksPath`. A refute pass over the whole branch diff, aimed at the new stdin path, reproduced no medium or high finding. Two low findings were reproduced and carried to `recommendations.future` by the Cosmetic-residue exit. Every success criterion is met.

**Overall Assessment**: PASS
**Deployment Recommendation**: READY

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`
- [x] All three implementation phases checked
- [x] Tests passing (fast gate on the LAN server for the cycle 3 fix commit: 9569 passed, 0 failed, 3 skipped; 54 targeted tests re-run this cycle)
- [x] Breaking changes: none
- [x] Code on the feature branch with an open PR (#1030), head `07159e802`

### Review Methodology

Re-review of the whole branch diff: one read-only Explore reviewer with a refute directive aimed at cycle 3's code, then direct reproduction of each finding by QA. The traceability mapper was not dispatched (criteria unchanged). Criteria drift: `clean`, base `reviewed-blob`. Step 4b was not re-run: the one fenced block that calls the engine is classified mutating; its extracted-block tests (bash and zsh) are the executed evidence.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The engine | PASS | 26 engine cases (bash and zsh) | cycle 3 findings closed |
| Phase 2: Wire it into Step 2 | PASS | extracted-block tests green | a working directory other than the repository root exits 127 (T352-QA-10, low) |
| Phase 3: Fresh-clone regression and bundle | PASS | fresh-clone test and control green | |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

Unchanged from cycle 1; every criterion still PASS. `criteria-drift.js --base-from-review develop`: `clean`, base `reviewed-blob`, no changed criteria.

---

## Breaking Changes Validation

None. Not applicable.

---

## Issues Found

### LOW Severity Issues (2, both carried to `recommendations.future` by route 2b)

- **T352-QA-9**: `emit` takes the pipeline status from `node` alone, so a `node` that prints the full object and then exits non-zero prints a second, degraded line. Reproduced with a stub `node` that runs the real one and then exits 1. Rated low, not the reviewer's medium: the stub is the only trigger found; with real `node`, a reader that closes the pipe early produced no second line.
- **T352-QA-10**: the Step 2 block's `ENGINE` path is relative to the working directory; run from another directory it exits 127 with no JSON. Reproduced from `/tmp`. Loud, nothing committed, and the pipeline's blocks all resolve their `.agents/skills` paths from the repository root.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

---

## NFR Assessment

### Performance — PASS
No bound to meet. The reviewer carried a 5 MB hook output without trouble.

### Reliability — PASS
Every outcome exits 0 and none commits more than the two paths.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. Paths reach git behind `--`; values reach `node` on stdin, never as a pattern or a command. `boundary_signals: []`.

### Maintainability — PASS
One engine, one section, bundled copies current. No `jq` remains in the engine.

---

## Code Review

Diff review: code review (route: code), one read-only Explore reviewer over the whole branch diff (2792 lines), refute directive, aimed at the cycle 3 code. Anchors were read against the files by hand.

**Correctness bugs (3):**
- [medium/medium reviewer, low by QA] `shared/resources/commit-reviewed-doc.sh:86` — a second JSON line when `node` fails after printing → gate T352-QA-9 (CR-1)
- [low/high] `shared/resources/develop-pipeline-step-2-review.md:491` — `ENGINE` is cwd-relative → gate T352-QA-10 (CR-2)
- [low/high] `shared/resources/commit-reviewed-doc.sh:78` — non-UTF-8 bytes in a path or hook output become U+FFFD in the JSON (CR-3); accepted as best-effort detail, recorded in `recommendations.future`, not a defect: the JSON is valid and the reason is unaffected

**Cleanups (1):**
- `shared/resources/tests/commit-reviewed-doc.test.mjs:337` — the stub-`node` test covers only a `node` that fails silently (CR-4); it is the test T352-QA-9 would add to.

**Severity:** QA re-rated CR-1 from medium to low on a measured check: the only trigger found is a stub; a real `node` whose reader closes the pipe early printed one line.

**Reproductions (5d), with controls:**

```
T352-QA-9: stub node that runs the real node, then exits 1 on the emit script
  two lines: the full {"reason":"committed",...} object, then {"reason":"committed","exitCode":0,"degraded":true}
  control (real node, reader closes the pipe): one line
T352-QA-10: cd /tmp; bash "$ENGINE" ...   (ENGINE relative)
  bash: .agents/skills/develop-task/references/commit-reviewed-doc.sh: No such file or directory   rc=127
  control (cwd = repository root): the extracted-block tests pass
```

Provenance (5b): every finding is in code this change adds; nothing exists on the base.

**Cycle 3 fixes, verified:** the 54 targeted tests pass (33 engine, 21 criteria-drift); with a global `core.hooksPath=/nonexistent` the engine file passes 33 of 33 (4 red before the fixture fix); the three cycle 3 mutation proofs are recorded in the implementation report.

---

## Regression Testing

The 54 targeted tests pass. The fast gate for the cycle 3 fix commit passed (9569 pass, 0 fail, 3 skipped).

---

## Test Artifacts

### Test Commands Executed

```bash
node --test shared/resources/tests/commit-reviewed-doc.test.mjs shared/resources/tests/criteria-drift.test.mjs
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
```

### Coverage Report
Not collected: the changed code is a shell engine and a Markdown block, outside the repository's coverage tooling.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. T352-QA-9 and T352-QA-10 (low, reproduced): carried to the gate's `recommendations.future`.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: no open entry after the Cosmetic-residue exit; no high or medium finding; all criteria met.
**Quality Score**: 100/100

**Deployment Recommendation**: READY
**Conditions**: none

---

**QA Report**: co-located at `task.352.qa.4.commit-reviewed-document-at-step-2.md`
**Gate File**: co-located at `task.352.gate.4.commit-reviewed-document-at-step-2.yml`
**Next Steps**: Step 5c (`/review-pr`)
