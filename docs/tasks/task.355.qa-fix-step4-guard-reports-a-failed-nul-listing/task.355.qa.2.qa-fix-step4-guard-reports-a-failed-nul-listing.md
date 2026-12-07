# QA Report: Task 355 - qa-fix Step 4 guard reports a failed NUL listing (cycle 2)

**Task**: [task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md](./task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md)
**Gate File**: [task.355.gate.2.qa-fix-step4-guard-reports-a-failed-nul-listing.yml](./task.355.gate.2.qa-fix-step4-guard-reports-a-failed-nul-listing.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Gate Status**: PASS

---

## Executive Summary

Cycle 2 was a full refute pass over the whole branch diff at `2443960c5`. Cycle 1's fix holds. The reviewer tried the partial-record case, an output that ends on a NUL and is followed by the failure record, and an early break with SIGPIPE ignored, all under bash and zsh, and none of them refuted the fix. One new LOW is open: the parsed listing discards git's stderr, so a failure gives no diagnostic. One advisory cleanup was raised.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous issue | Status |
| --- | --- |
| T355-QA-1: a partial record swallows the failure record | ✅ FIXED. Scenario `failed-nul-listing-after-partial-record` passes under bash and zsh; it was red before the fix |

### Review Methodology

Re-review, cycle 2: one read-only Explore subagent over the whole branch diff (`origin/develop...HEAD`), with the refute directive. It returned in 96 s (`duration_ms` 96000). Diff review route: code review.

Re-review scope: whole branch diff (cycle 2 is always a full refute pass).

CI on 2443960c5bb5: pending

Step 4b: as in cycle 1, the engine refuses the changed Step 4 block as `mutating` (`changed-blocks-not-executed`, `zero-blocks-executed`). The committed direct-run harness and the fence-form probe execute it instead.

---

## New Findings This Cycle

- **[low]** `skills/qa-fix/SKILL.md:939`: the parsed listing sends git's stderr to /dev/null. The removed proxy listing let it through, so a git failure now surfaces only as the boundary HALT, with no diagnostic → let stderr through on failure, or give could-not-look its own HALT text. **T355-QA-2.**
- **[cleanup]** `tests/qa-fix-step4-guard.test.js:452`: `gitShim` embeds `partial` as a printf format inside single quotes → pass the bytes as data. Advisory, recorded in `recommendations.future`.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| Refused when only the NUL listing fails, bash and zsh | PASS | `failed-nul-listing`, `failed-nul-listing-nested`, `failed-nul-listing-after-partial-record` |
| Clean twin admitted | PASS | `working-nul-listing-with-shim` |
| Earlier scenarios still pass | PASS | 79/79 |
| No performance criterion | PASS | Structural: one listing, not two |
| Proxy-only mutant red, named | PASS | "the proxy-only gate (a failure of only the parsed listing reads clean)" |
| `validate`, `ci:fast` | PASS | validate ✓. `ci:fast` 9595/0 at Step 3; since then only the producer's `printf` text and the guard test changed, and the guard and related suites were re-run (79/79, 181/181) |
| CHANGELOG cites `(task 355)` | PASS | `cites (task 355)` |

criteria-drift: clean (base: reviewed-blob).

---

## NFR Assessment

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 36
- `boundary: true`. `boundary_signals: ['refused', 'is refused']`. Fence form at `2443960c5`: executed 36, reproduced 0, escaped 0, verdict `engages`. Run record: `task.355.qa.2.qa-fix-step4-guard-reports-a-failed-nul-listing.security.run.json`.

### Performance — PASS
### Reliability — PASS
T355-QA-2 is a diagnostics gap, not a false clean.
### Maintainability — PASS

---

## Code Review

**Correctness bugs (1):**
- [low/high] `skills/qa-fix/SKILL.md:939`: a git failure gives no diagnostic (stderr is discarded) → **T355-QA-2** (mapped: `category: bug`, `confidence: high`, code_review_blocking set by the develop-task pipeline).

**Cleanups (1):**
- `tests/qa-fix-step4-guard.test.js:452`: `partial` is used as a printf format inside single quotes → pass it as data.

mutation-proven: leading NUL dropped (`'\0could-not-look\0'` → `'could-not-look\0'`) → committed mutant "the failure record's leading NUL" red on `failed-nul-listing-after-partial-record` → covered. The scenario was also red before the fix at `014a71169` (red-first).

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED
**Next Steps**: The loop router decides whether T355-QA-2 takes a fix cycle or goes to 5c as cosmetic residue.
