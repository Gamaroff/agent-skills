# QA Report: Task 340 - doc-id reads request and input records

**Task**: [task.340.request-and-input-records.md](./task.340.request-and-input-records.md)
**Gate File**: [task.340.gate.1.request-and-input-records.yml](./task.340.gate.1.request-and-input-records.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: PASS

---

## Executive Summary

`request` and `input` are now in doc-id's artifact vocabulary. `finalise`, `tracker-reconcile` and the migrator read both records as artifacts, not documents. Every § 8 case holds in a test, and each of the four § 8 mutations turns a named test red. One low finding is open (CR-1). The new exclusion in `isCoLocatedArtifact` matches the word in any dot segment, so a QA report whose slug is `input` is refused too. It fails safe: finalise declines to edit the file, and nothing is written.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- PR #1008 open, base `develop`, head `cb7a459f8`.
- Task status `ready-for-review`; 3/3 phases ticked.
- No prior gate: first review.

### Testing Approach

The four targeted suites ran on the laptop. The full suite was read from PR CI on this head. Each § 8 mutation was applied in a scratch worktree and the suites re-run. security-probe ran against `isWorkItemDocument`. CR-1 was reproduced against a worktree of `origin/develop`.

### Review Methodology

- Direct tools, plus 1 Explore code reviewer (78 s; both finding anchors checked `ok` at `cb7a459f8`).
- Route: code (shared/resources engines, a tracker-reconcile script, tests, standard).
- `CI_SUMMARY=CI on cb7a459f865c: pending` at review start. Every check later passed on this head (`test` job, run 47084756945).
- Step 4b: not applicable — no runnable prose.
- `code_review_blocking`: true (pipeline override). CR-1 is low, so it does not block.

---

## Implementation Verification

| Phase | Result | Evidence |
| :-- | :-- | :-- |
| 1. The vocabulary | ✅ | `ARTIFACTS` ends with `request`, `input`; `doc-id.test.mjs` parse test (task.340) |
| 2. The admission rule | ✅ (CR-1, low) | `isCoLocatedArtifact` refuses both; `finalise-fix-and-recheck.test.mjs` |
| 3. The migrator, records and bundle | ✅ | migrator test (task.340) with the `security-override` control; standard; CHANGELOG; bundle:check 0 problems |

**Overall Phase Completion**: 3/3 passed. Phase 2 carries one low finding.

Beyond the plan: `workItemDocFor` in `skills/tracker-reconcile/scripts/tracker-reconcile.js` gained both words. The `tests/work-item-artifact-naming.test.js` § 6 guard failed without them (fast gate 1), and it is the mutation proof for that hunk.

---

## Success Criteria Verification

### Functional

| Criterion | Status | Evidence |
| :-- | :-- | :-- |
| Every row of the § 8 table holds in a test | ✅ | the six rows map to the doc-id parse test, the `isCoLocatedArtifact` test, the `isWorkItemDocument` bare-word test, and the migrator test; all pass |
| `isCoLocatedArtifact` refuses both records | ✅ | "isCoLocatedArtifact refuses a request or an input record…" passes; mutations 3 and 4 below |

### Performance

| Criterion | Status | Evidence |
| :-- | :-- | :-- |
| Not applicable: no bound is claimed | ✅ | — |

### Code Quality

| Criterion | Status | Evidence |
| :-- | :-- | :-- |
| Every mutation in § 8 is recorded with the test it turned red | ✅ | Mutation table under Code Review |
| `npm run test:remote` and `npm run bundle:check` pass | ✅ | `bundle:check`: 129 skills, 0 problems. Full suite: PR CI `test` job green on `cb7a459f8`. The QA `test:remote` run hit its 60-minute limit on .249 at load 38, with 0 failures in 5753 tests (see Regression Testing) |

### Migration

| Criterion | Status | Evidence |
| :-- | :-- | :-- |
| The naming standard lists both records | ✅ | `docs/standards/file-naming.md`: Story, Task and Epic/PRD tables |
| `CHANGELOG.md` `[Unreleased]` names both words, and that `finalise` does not edit them | ✅ | `[Unreleased]` → Added, task 340 |

---

## Breaking Changes Validation

Breaking Change 1 (a document whose second segment is one of the words) is documented in § 5. The corpus holds 0 files named `.request.N.` or `.input.N.` (`git ls-files`), so no consumer in this tree moves.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

**Issue: the finalise exclusion matches the word in any segment (CR-1)**

- **File**: `shared/resources/finalise-fix-and-recheck.mjs:255`
- **Reproduced**: `isCoLocatedArtifact` on `task.139.qa.1.input.md` and `task.139.dod.1.request.md` reads `false` at this head and `true` on `origin/develop`. The control `task.139.qa.1.x.md` reads `true` on both. `task.139.qa.1.bug.md` reads `false` on both: the existing `bug` exclusion has the same shape.
- **Impact**: finalise declines to edit a QA or DoD report whose slug is the bare word. It fails safe.
- **Fix**: exclude on the kind doc-id parses, not a substring.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS

Not applicable.

### Reliability — PASS

PR CI is green on this head. The QA `test:remote` timeout was server load, not a result.

### Security — PASS

security-probe on `isWorkItemDocument`: 10 probes, 0 escaped, evidence measured (`task.340.qa.1.security.cases.json`, `task.340.qa.1.security.run.json`). Hostile names are refused: a request or input record, a story-level input, a bare-word slug, a NUL suffix, an uppercase variant and a traversal. Legitimate names are accepted, including a slug that contains `input`. `isCoLocatedArtifact` takes the name as its second argument, which the probe engine cannot address, so its refusal is held by the unit test and mutations 3 and 4 instead.

### Maintainability — PASS

Three hand-kept artifact lists still sit outside doc-id (CR-2). § 4 puts unifying them out of scope.

---

## Code Review

**Correctness bugs (2):**

- CR-1 (low/medium): above. New to this change and reproduced, so it is in `top_issues`.
- CR-2 (low/medium, pre-existing): `shared/resources/finalise-preconditions.js:185`, `tests/work-item-artifact-naming.test.js:248` and the review-pr key-lookup filter keep their own lists, without `input`. The file is not in the diff, and the corpus holds no such record. Routed to `recommendations.future`.

**Mutation proofs** (each applied in a scratch worktree, run, reverted; the worktree removed):

| Mutation | Result | Test turned red |
| :-- | :-- | :-- |
| `request` removed from `ARTIFACTS` | covered | doc-id parse test (task.340); "isCoLocatedArtifact refuses a request or an input record…"; the `isWorkItemDocument` bare-word test |
| `input` removed from `ARTIFACTS` | covered | the same three |
| exclusion without `request` | covered | "isCoLocatedArtifact refuses a request or an input record…" |
| exclusion without `input` | covered | the same |
| `workItemDocFor` without `input` | covered | § 6 "registered artifact segments are never read as the work-item document" |

---

## Regression Testing

- Fast gate run 3 at Step 3 (same code tree): 9460 pass, 2 fail. Both were signal and terminal-timing tests that pass alone (153/153).
- QA `test:remote` (`--timeout-min 60`): exit 124 at test 5753, 0 failures, server load 38.
- PR CI on `cb7a459f8`: test, validate, shellcheck, link-check, secret-scan all pass.

---

## Test Artifacts

### Files Reviewed

`shared/resources/doc-id.js`, `shared/resources/finalise-fix-and-recheck.mjs`, `skills/tracker-reconcile/scripts/tracker-reconcile.js`, the three test files, `docs/standards/file-naming.md`, `CHANGELOG.md`.

### Test Commands Executed

- `command node --test shared/resources/tests/doc-id.test.mjs shared/resources/tests/finalise-fix-and-recheck.test.mjs shared/resources/tests/migrate-doc-numbering.test.mjs`
- `npm run test:remote -- --timeout-min 60`
- `npm run bundle:check`
- `gh pr checks 1008`

### Coverage Report

No coverage tool is configured for these engines. The mutation table is the coverage evidence.

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. CR-1: exclude on the parsed artifact kind.
2. CR-2: read the hand-kept lists from `ARTIFACTS`.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Every criterion is met and every mutation is covered. The one open finding is low and fails safe.
**Quality Score**: 95/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.340.qa.1.request-and-input-records.md`
**Gate File**: co-located at `task.340.gate.1.request-and-input-records.yml`
**Next Steps**: review-pr (Step 5c), then finalise.
