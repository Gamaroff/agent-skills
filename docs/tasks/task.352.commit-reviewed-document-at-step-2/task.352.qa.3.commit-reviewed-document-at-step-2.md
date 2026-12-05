# QA Report: Task 352 - Commit the reviewed document with its review report at the end of Step 2

**Task**: [Link to task document](./task.352.commit-reviewed-document-at-step-2.md)
**Gate File**: [task.352.gate.3.commit-reviewed-document-at-step-2.yml](./task.352.gate.3.commit-reviewed-document-at-step-2.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-05
**Testing Completed**: 2026-12-05
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2's structural move holds: the engine runs no `jq`, a stub `jq` that prints junk and exits 3 is never called, `CDPATH` is unset, and the three cycle 2 findings are closed. A refute pass over the whole branch diff, aimed at the new `node` emit path, reproduced one medium finding (a hook output over about 128 KB degrades the answer to the reason alone, in a form that looks like a full answer) and one low finding (a host global `core.hooksPath` turns four tests red). No high finding; every success criterion is met.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (fix T352-QA-7)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`
- [x] All three implementation phases checked
- [x] Tests passing (fast gate on the LAN server for the cycle 2 fix commit: 9567 passed, 0 failed, 3 skipped; 52 targeted tests re-run this cycle)
- [x] Breaking changes: none
- [x] Code on the feature branch with an open PR (#1030), head `1591a4e5d`

### Review Methodology

Re-review of the whole branch diff: one read-only Explore reviewer with a refute directive aimed at cycle 2's code, then direct reproduction of each finding by QA. The traceability mapper was not dispatched (criteria unchanged). Criteria drift: `clean`, base `reviewed-blob`. Step 4b was not re-run: the only fenced block that calls the engine is classified mutating; its extracted-block tests (bash and zsh) are the executed evidence.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The engine | CONCERNS | 24 engine cases (bash and zsh) | cycle 2 findings closed; a detail over about 128 KB degrades the answer (T352-QA-7) |
| Phase 2: Wire it into Step 2 | PASS | extracted-block tests green | |
| Phase 3: Fresh-clone regression and bundle | PASS | fresh-clone test and control green | |

**Overall Phase Completion**: 3/3 (one with a finding)

---

## Success Criteria Verification

Unchanged from cycle 1; every criterion still PASS. `criteria-drift.js --base-from-review develop`: `clean`, base `reviewed-blob`, no changed criteria.

---

## Breaking Changes Validation

None. Not applicable.

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: an over-large detail degrades the answer to the reason alone (T352-QA-7)**
- **Severity**: MEDIUM
- **Observation**: `emit` passes each value to `node` as an argument; one over about 128 KB cannot be exec-ed, so the fallback line `{"reason":…,"exitCode":0}` is printed. Reproduced with a hook printing 200 KB; a 20 KB hook is carried in full
- **Impact**: the reason, which the caller acts on, survives and nothing is committed wrongly; the hook output the Step 2 table asks the caller to log is lost, and the line cannot be told from a full answer
- **Recommendation**: cap `detail` before it reaches `node` and mark the fallback as degraded

### LOW Severity Issues (1)

- T352-QA-8: fixture repos inherit the host global git config; a global `core.hooksPath` turns the two hook tests red (4 failures under bash and zsh). Reproduced.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS
No bound to meet.

### Reliability — PASS
Every outcome exits 0 and none commits more than the two paths. The one degraded state is T352-QA-7.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. Paths reach git behind `--`; no caller-supplied pattern is parsed. `boundary_signals: []`.

### Maintainability — PASS
One engine, one section, bundled copies current. No `jq` remains in the engine.

---

## Code Review

Diff review: code review (route: code), one read-only Explore reviewer over the whole branch diff (2435 lines), refute directive, aimed at the cycle 2 code. Anchors were read against the files by hand.

**Correctness bugs (1):**
- [medium/high] `shared/resources/commit-reviewed-doc.sh:78` — E2BIG on a detail over about 128 KB → gate T352-QA-7 (CR-1)

**Cleanups (1):**
- `shared/resources/tests/commit-reviewed-doc.test.mjs:45` — fixture does not isolate the host git config → QA reproduced it, gate T352-QA-8 (CR-2)

**Severity:** both keep the severity the reviewer returned; QA did not re-rate either, since no measured plausibility check of real hook output sizes supports a lower value.

**Reproductions (5d), with controls:**

```
T352-QA-7: pre-commit hook printing 200000 bytes, --json
  {"reason":"commit-failed","exitCode":0}
  control (20000 bytes): reason commit-failed, doc docs/t/task.9.x.md, detail length 20000
T352-QA-8: GIT_CONFIG_GLOBAL=<core.hooksPath=/nonexistent> GIT_CONFIG_NOSYSTEM=1 node --test commit-reviewed-doc.test.mjs
  4 failures (commit-failed and unverified, bash and zsh), 27 pass
  control (host config): 31 pass
```

Provenance (5b): every finding is in code this change adds; nothing exists on the base.

**Cycle 2 fixes, verified:** the 52 targeted tests pass (31 engine, 21 criteria-drift); no `jq` is left in the engine (`grep -c jq` = 0); the three cycle 2 mutation proofs (drop `unset CDPATH`; read the id through `jq`; emit through `jq`) were run and recorded in the implementation report.

---

## Regression Testing

The 52 targeted tests pass. The fast gate for the cycle 2 fix commit passed (9567 pass, 0 fail, 3 skipped).

---

## Test Artifacts

### Test Commands Executed

```bash
node --test shared/resources/tests/commit-reviewed-doc.test.mjs shared/resources/tests/criteria-drift.test.mjs
GIT_CONFIG_GLOBAL=<file> GIT_CONFIG_NOSYSTEM=1 node --test shared/resources/tests/commit-reviewed-doc.test.mjs
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
```

### Coverage Report
Not collected: the changed code is a shell engine and a Markdown block, outside the repository's coverage tooling.

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix T352-QA-7 and T352-QA-8.

### Short-term Actions (Non-Blocking)
1. The Step 2 guard halting on a brace inside a real path (cycle 2 CR-4) stays advisory.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium finding open; no high finding; all criteria met.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T352-QA-7 fixed

---

**QA Report**: co-located at `task.352.qa.3.commit-reviewed-document-at-step-2.md`
**Gate File**: co-located at `task.352.gate.3.commit-reviewed-document-at-step-2.yml`
**Next Steps**: `/qa-fix` for T352-QA-7 and T352-QA-8
