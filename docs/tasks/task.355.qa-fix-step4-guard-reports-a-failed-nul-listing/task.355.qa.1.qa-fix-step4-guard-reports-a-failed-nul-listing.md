# QA Report: Task 355 - qa-fix Step 4 guard reports a failed NUL listing

**Task**: [task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md](./task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md)
**Gate File**: [task.355.gate.1.qa-fix-step4-guard-reports-a-failed-nul-listing.yml](./task.355.gate.1.qa-fix-step4-guard-reports-a-failed-nul-listing.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Testing Completed**: 2026-12-07
**Gate Status**: PASS

---

## Executive Summary

QA cycle 1 covered the whole branch diff (PR #1037, head `014a71169`): the `look_gitlinks` change in `skills/qa-fix/SKILL.md`, the guard test file and the CHANGELOG entry. Every success criterion holds. The diff reviewer raised one finding. QA reproduced it by execution: a partial record followed by a failure swallows the `could-not-look` record. It is LOW and goes to the fix loop.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status Ready for Review
- [x] All 3 phases ticked
- [x] Tests passing (77/77 locally; `ci:fast` 9595/0 on the CI-parity container)
- [x] Breaking changes: none
- [x] Feature branch with open PR #1037

### Review Methodology

Direct tools (small task, 3 phases, one module), plus one read-only Explore subagent for the diff review. The reviewer was dispatched at about 08:33Z and returned in 138 s (`duration_ms` 137683). Diff review route: code review. Whole branch diff (first review).

CI on 014a71169112: pending

Step 4b: the engine found 14 bash blocks in `skills/qa-fix/SKILL.md`, 0 runnable (3 placeholder, 11 mutating). The one changed block is the Step 4 guard, refused as `mutating`, so `changed-blocks-not-executed` and `zero-blocks-executed` are reported. Tasks 315 and 316 recorded the same thing. The block is executed in two other ways instead: by the committed direct-run harness (`tests/qa-fix-step4-guard.test.js`, every scenario under bash and zsh) and by the fence-form probe below.

---

## New Findings This Cycle

First review. See Code Review.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Measure the mechanism and change the helper | PASS | Verified | The measurement table is in Technical Background. The producer and reader clauses are in place and the proxy listing is gone. T355-QA-1 is a residual in this phase. |
| Phase 2: Scenario and mutant | PASS | Verified | 3 scenarios and 4 new mutants. The 2 NUL-read mutants were re-pointed. |
| Phase 3: Documentation | PASS | Verified | The CHANGELOG cites `(task 355)`. `validate` passes. |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| Refused when only the NUL listing fails, bash and zsh, committed scenario | PASS | `failed-nul-listing`, `failed-nul-listing-nested` (`tests/qa-fix-step4-guard.test.js`, `SHELLS` loop). Mutation proof below. |
| Same shim shape with a working listing is admitted | PASS | `working-nul-listing-with-shim` |
| Every earlier scenario still passes | PASS | 77/77, with the 70 earlier tests among them |
| No performance criterion | PASS | Structural: the proxy `ls-files` call was removed (`skills/qa-fix/SKILL.md`, `look_gitlinks`), so no listing was added |
| Proxy-only mutant turns the new scenario red, named | PASS | "the proxy-only gate (a failure of only the parsed listing reads clean)" and "the proxy-only gate, one gitlink down" |
| `validate` and `ci:fast` pass | PASS | `npm run validate -- skills/qa-fix/` ✓. `ci:fast` 9595 pass / 0 fail (Step 3 run on .249; the code is unchanged since) |
| CHANGELOG cites `(task 355)` | PASS | `changelog-cites.sh task.355` → `cites (task 355)` |

criteria-drift: clean (base: reviewed-blob).

---

## Breaking Changes Validation

None. The helper keeps its contract: it prints `1` for could-not-look, gitlink paths otherwise, and nothing when clean.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

**T355-QA-1: a partial record swallows the failure record.** When git writes part of a record without its closing NUL and then fails, `printf 'could-not-look\0'` is joined onto the partial text. The equality test misses it and the record falls through `continue`, so the listing reads clean. This is rare (git would have to die mid-flush), but it is the defect class this task closes, so it is in scope. Fix: emit `\0could-not-look\0`.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
One git call fewer per changed directory.

### Reliability — PASS
A failed parsed listing is refused at depths 1 and 2. T355-QA-1 is the one residual path.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 36
- `boundary: true`. `boundary_signals: ['refused', 'is refused']`. Fence form against `skills/qa-fix/SKILL.md#Step 4: Validate`, slot `{changed-paths}`, task 286 cases file. Result: executed 36, reproduced 0, escaped 0 (32 rejected, 4 accepted, each as its direction requires), verdict `engages`. Run record: `task.355.qa.1.qa-fix-step4-guard-reports-a-failed-nul-listing.security.run.json`.

### Maintainability — PASS
There is one mutant per clause. The prose says why the record cannot collide with a real one.

---

## Code Review

**Correctness bugs (1):**
- [low/medium] `skills/qa-fix/SKILL.md:936`: if git writes a partial record and then fails, the failure record is joined onto it and the listing reads clean → start the record with a NUL. **Promoted to the gate as T355-QA-1** (origin: code-review, reproduced by QA; the reviewer's confidence is recorded unchanged).

Reproduction (bash and zsh), with the reader exactly as shipped:

```
{ { printf '100644 abc 0<TAB>foo'; false; } || printf 'could-not-look\0'; } | <reader>   → ""  (reads clean)
{ false || printf 'could-not-look\0'; } | <reader>                                  → "1" (control: refused)
{ { printf '100644 abc 0<TAB>foo'; false; } || printf '\0could-not-look\0'; } | <reader> → "1" (suggested fix)
```

Provenance: the base had no failure record at all, so every failed parsed listing read clean there. The finding is therefore a residual of this task's own defect class, not pre-existing.

**Cleanups (0).**

mutation-proven: reader clause `if [ "$rec" = could-not-look ]; then echo 1; break; fi` → `:` → `does not read failed-nul-listing as clean` and `does not read failed-nul-listing-nested as clean` went red (with the 3 clause mutants as "line not present") → covered. Restored; `cmp` identical.

---

## Regression Testing

The suites that read `skills/qa-fix/SKILL.md` (identity-rule-probe, qa-cycle, qa-fix-structural-move, pr-review-loop-parity, qa-gate-preconditions-parity) gave 181/181. `ci:fast` 9595/0.

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true command node --test tests/qa-fix-step4-guard.test.js
CI=true command node --test <suites reading qa-fix/SKILL.md>
npm run validate -- skills/qa-fix/
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate' --slot '{changed-paths}' --cases-file docs/tasks/task.286.qa-fix-step4-guard-looks-beneath-gitlinks/task.286.dod.3.security.cases.json --repo-root "$PWD" --record <run.json> --json
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/qa-fix/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
```

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: All criteria hold, with mutation-proven coverage. One LOW finding is open, and it was reproduced by execution.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED
**Next Steps**: Run /qa-fix for T355-QA-1, then the cycle 2 refute pass.
