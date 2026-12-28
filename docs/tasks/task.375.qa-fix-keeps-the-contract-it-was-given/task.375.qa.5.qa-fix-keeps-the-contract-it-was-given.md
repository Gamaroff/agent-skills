# QA Report: Task 375 - qa-fix keeps the contract it was given

**Task**: [task.375](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate File**: [task.375.gate.5.qa-fix-keeps-the-contract-it-was-given.yml](./task.375.gate.5.qa-fix-keeps-the-contract-it-was-given.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: PASS

---

## Executive Summary

Cycle 5 checks the fix for PR review 1: the owner's approved wording for a criterion conflict. The wording is in Step 2b and the work item, and the contract test holds it. One low finding is open.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T375-CR4-1 (low) | carried | Deferred Work on the task; the script is unchanged |
| T375-CR4-2 (low) | carried | Deferred Work on the task; the script is unchanged |
| PR review 1 PC-1 (coverage, medium) | ✅ FIXED | `skills/qa-fix/SKILL.md:616`, work item lines 56, 84, 97 |
| PR review 1 PC-2 (low) | ✅ FIXED | Implementation Summary names the deferred findings |
| PR review 1 PC-4 (low) | ⚠️ PARTIAL | named in Target Architecture and Files Summary; not in the rollback check (T375-CR5-1) |
| PR review 1 PC-5 (low) | ✅ FIXED | Target Architecture describes the killed-run and exit-3 behaviour |
| PR review 1 PC-3 (low) | left for `/finalise` | `pr_number` is written at acceptance |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] No breaking changes
- [x] Code on feature branch with open PR (#1103)

### Review Methodology

Direct tools and one read-only Explore reviewer (re-review).

Diff review: code review (the change set holds `tests/qa-fix-contract.test.js`).

Re-review scope: files changed since gate 4 (head 86f6c8ff9422; 14 files) — default

CI on 170f0aee5bb6: head mismatch (PR head 3452bf0d30b7). The fix commit is not pushed yet, so CI decides nothing here.

Step 4b: the snippet engine classifies the three changed blocks in `skills/qa-fix/SKILL.md` as mutating and runs none. The Step 4 wrapper block and the Step 5a block are executed by committed tests; the third is the Step 7 summary template, which posts to the PR. No block changed since gate 4.

---

## New Findings This Cycle

Searched the files changed since gate 4: `skills/qa-fix/SKILL.md`, `tests/qa-fix-contract.test.js` and the task directory.

- **[low]** work item line 387 — the rollback check does not name `criterion-evidence-shape.sh` or `criteria-section.js` → add them (T375-CR5-1)

Advisory findings are under Code Review.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phases 1–6 | PASS | The only code change since gate 4 is the Step 2b paragraph and its test |

**Overall Phase Completion**: 6/6

---

## Success Criteria Verification

| Criteria | Status | Notes |
| --- | --- | --- |
| 1–13, 16, 17 | PASS | Graded with citations in the gate's `criteria_grades` |
| 14, 15 | DEFERRED-CI | CI is gated at `/finalise` |

The records for criteria 2, 4, 6, 8 and 11 are in QA reports 2–4; nothing they measure changed. `criteria-drift.js` against the reviewed blob: clean. CHANGELOG cites task 375.

---

## Breaking Changes Validation

None declared, and none found.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (0)

None.

### LOW Severity Issues (1)

T375-CR5-1: the rollback check in the work item names one of the two new scripts.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS

The gate still runs once, through the wrapper.

### Reliability — PASS

No script changed since gate 4.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 48 (0 reproduced, 0 escaped)
- Both scripts are boundaries. Run record: [task.375.qa.5.security.run.json](./task.375.qa.5.security.run.json). Criteria signals: `never`, `refuses`.

### Maintainability — PASS

The approved wording is held word for word by a test.

---

## Code Review

**Correctness bugs (3):**

- [medium/medium] `skills/qa-fix/SKILL.md:748` — "revert that hunk, or leave the finding open and record a `Criterion conflict:`" can be read as two alternatives, so the change that falsified a criterion could be kept → require the revert, then the record. Advisory: a reading of prose, medium confidence, not reproduced by execution.
- [low/high] `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:387` — the rollback check omits the second new script → add it. Promoted to the gate as T375-CR5-1.
- [low/medium] `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:40` — Expected outcome says the wrapper leaves nothing newly staged; a killed run and exit 3 do → qualify the sentence.

**Cleanups (1):**

- `skills/qa-fix/SKILL.md:1110` — the unmet-bound rule points at Step 2b, which describes criterion conflicts only → say it is handled the same way.

**Mutation proofs:**

mutation-proven: Step 2b restored to its gate 4 text (scratch worktree) → "Step 2b states both criterion-conflict triggers and the disposition" and "the rules agree with each other and say what really happens" → covered

---

## Regression Testing

| Area | Result |
| --- | --- |
| Full suite on the LAN server (`npm run test:remote`) | 10,143 tests, 10,140 pass, 0 fail, 3 skipped — PASS |
| `tests/qa-fix-contract.test.js`, `tests/qa-fix-criteria-evidence.test.js` | 45 pass — PASS |
| `npm run validate -- skills/qa-fix/` | PASS |

---

## Test Artifacts

### Files Reviewed

`skills/qa-fix/SKILL.md`, `tests/qa-fix-contract.test.js`, the work item.

### Test Commands Executed

```bash
npm run test:remote
command node --test tests/qa-fix-contract.test.js tests/qa-fix-criteria-evidence.test.js
npm run validate -- skills/qa-fix/
command node .agents/skills/qa-task/references/security-probe.mjs --sink markdown-structure --entry 'shell-argv:shared/resources/criterion-evidence-shape.sh' …
command node .agents/skills/qa-task/references/security-probe.mjs --sink markdown-structure --entry 'shell-argv:shared/resources/run-with-untracked-visible.sh' …
```

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. Name the second new script in the rollback check.
2. Tighten the Step 3 re-read sentence so a falsifying hunk is always reverted.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: No high or medium gate finding; all NFRs pass.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.375.qa.5.qa-fix-keeps-the-contract-it-was-given.md`
**Gate File**: co-located at `task.375.gate.5.qa-fix-keeps-the-contract-it-was-given.yml`
**Next Steps**: PR review (5c), then `/finalise`.
