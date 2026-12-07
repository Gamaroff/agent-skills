# QA Report: Task 356 - roadmap-tick refuses a none carrying an invisible character

**Task**: [Link to task document](./task.356.roadmap-tick-invisible-char-none-keyword.md)
**Gate File**: [task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml](./task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Testing Completed**: 2026-12-07
**Gate Status**: PASS

---

## Executive Summary

QA cycle 2 re-reviews the branch after the 5c-driven qa-fix commit `c784de17a`, which rewrote Test H's invisible inputs as code-point escapes (PR review finding PC-1). The whole branch diff was reviewed again as a refute pass. The fix holds: the test file has no literal format characters, 86/86 pass, the fold mutation still turns Test H red, and the CLI probe engages with 0 escapes. The one new reviewer finding is an advisory comment inaccuracy.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Source | Status | Evidence |
|---|---|---|---|
| PC-1: Test H held literal format characters, not escapes | 5c PR review 1 | ✅ FIXED | `grep -c -P '[\x{200B}-\x{200F}\x{2060}\x{00AD}\x{FEFF}]'` on the test file → 0; 7 lines carry `\u{200B}`; `od -c` of line 1513 shows `\ u { 2 0 0 B }` |
| PC-2: Approach line claimed every Test H value is an escape | 5c PR review 1 | ✅ FIXED | The claim is now true; no edit was needed |
| CR-1 (gate 1): non-Cf default-ignorables not folded | gate 1 `recommendations.future` | carried, pre-existing | Unchanged; out of the task's Cf scope |

Gate 1's `top_issues[]` was empty, so no bug reports exist to close or reopen (Step 9b: nothing to do).

## New Findings This Cycle

- **[low, cleanup]** `shared/resources/roadmap-tick.js:827`: the comment lists U+FEFF among the characters `trim()` leaves in place, but `trim()` strips U+FEFF (measured: `command node -e 'console.log(JSON.stringify("\u{FEFF}none".trim()))'` prints `"none"`). The CHANGELOG's before-statement repeats the claim for every Cf character. Advisory: a cleanup never gates. New on this branch (the base mentions no U+FEFF); routed to `recommendations.future`.

Searched: the whole `origin/develop...HEAD` diff (16 files, generated `*/references/*` copies excluded; `bundle:check` holds them), as a refute pass.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete (status `ready-for-review`)
- [x] All implementation phases completed (9/9 plan checkboxes)
- [x] Tests passing
- [x] Breaking changes documented (CHANGELOG `[Unreleased]`, narrow Breaking entry)
- [x] Code on feature branch with open PR (#1038, OPEN)

### Testing Approach

- [x] Automated Testing (unit)
- [x] Regression Testing
- [x] Security Review (executed probe)
- [x] Code Review (cycle 2 refute pass)

### Review Methodology

Direct tools, as for a re-review, plus one Explore reviewer. Cycle 2 is always a full refute pass.

Re-review scope: whole branch diff (cycle 2 refute pass); `SAFETY_REPROBE=false` (clause 1 false; gate 1 security PASS, measured).

Diff review: code review (the change set includes `shared/resources/roadmap-tick.js`). Reviewer dispatched at 10:10:07Z with `code-review-prompt.md` passed verbatim plus the refute directive; it returned in 26087 ms (completion notice `duration_ms`). Anchors: `finding-anchors.js` → `ok`.

CI on c784de17a733: head mismatch (PR head 2ee508581ece). The fix commit is local because the `qa-review-fix` push was deferred by policy; CI is graded once at `/finalise`.

Step 4b: not applicable. The change set adds no fenced bash block to a `SKILL.md` or a shared prompt.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
|---|---|---|---|
| Phase 1: keyword fold beside the guard | PASS | Verified | Unchanged since gate 1 |
| Phase 2: Test H | PASS | Verified | Values now `\u{…}` escapes (c784de17a) |
| Phase 3: configuration.md, CHANGELOG, bundle | PASS | Verified | `bundle:check` 0 problems |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Target | Actual | Status | Evidence |
|---|---|---|---|---|
| F1: `none` + Cf refused as usage, run and `--check`, nothing written | refused | refused | PASS | Test H (`roadmap-tick.test.mjs:1511`); probe 8/8 hostile refused |
| F2: plain `none` ticks; `none.md` and the `hist…ory.md` control tick | tick | tick | PASS | Test H controls, Test B |
| P1: no performance bound | n/a | n/a | PASS | — |
| Q1: mutation proofs, red names in the QA report | recorded | recorded | PASS | gate 1 report (four proofs) and below (re-proof this cycle) |
| Q2: `bundle:check` and validate clean | clean | clean | PASS | `bundle:check` 0 problems; `quick_validate` develop-next ✓, develop-batch ✓ |
| Q3: PR CI green on the head | green | HEAD_MISMATCH | graded at `/finalise` | CI read above |
| M1: configuration.md names invisible characters | yes | yes | PASS | `docs/reference/configuration.md` `developNext.roadmapChangeLog` row |
| M2: CHANGELOG `(task 356)` entry | yes | `cites (task 356)` | PASS | `changelog-cites.sh task.356` rc 0 |

criteria-drift: `clean` (base: reviewed-blob), no changed criteria.

### Mutation proofs (Q1, this cycle)

mutation-proven: removed `.replace(/\p{Cf}/gu, "")` from `keywordFold` (count 1 → 0) → `Test H — --change-log none carrying a format character …` went red (85 pass / 1 fail) → covered

The engine was snapshotted with `cp` and restored from the snapshot. `cmp` printed nothing, `git status --porcelain` matched the before-state, and the baseline is green again (86/86). Gate 1's four proofs (M1–M4) stand: this cycle changed only the test's spelling of its inputs, not what it asserts.

---

## Breaking Changes Validation

### Breaking Change: a `--change-log` value that folds to `none` past an invisible character is now a usage error
Documented: Yes (CHANGELOG `[Unreleased]`)
Migration Path Provided: Yes (pass plain `none`, or a real path)
Migration Tested: Yes (Test H controls)
Consumer Code Updated: N/A (the callers pass a literal `none`)

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)
### MEDIUM Severity Issues (0)
### LOW Severity Issues (1)

- CR-1 (cleanup): the inaccurate U+FEFF comment above. Advisory.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1 (advisory cleanup)

---

## NFR Assessment

### Performance — PASS
One regex replace over a short flag value; no bound claimed.

### Reliability — PASS
A refused value exits 2 before anything is read or written.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 9 (escaped 0)
- Command: `command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'cli:shared/resources/roadmap-tick.js' --name "roadmap-tick --change-log none keyword (Cf fold)" --argv '["--file","roadmap.md","--item","T1","--pr","7","--pr-url","https://example.invalid/pr/7","--check","--change-log","{input}"]' --cases-file task.356.qa.1.security.cases.json --fixture-copy skills/develop-next/scripts/select-next.mjs --fixture-copy skills/develop-next/references/doc-id.js --record task.356.qa.2.security.run.json --json` → verdict `engages` (`hostile-rejected-legitimate-accepted`), 9 executed, 9 passed, 0 escaped.
- boundary: true; boundary_signals `["refused","are refused"]` (from `probe-boundary-signals.mjs`).

### Maintainability — PASS
Test H now spells each invisible input as an escape, so the source shows what it tests. One advisory comment inaccuracy (CR-1).

---

## Code Review

**Correctness bugs (0):** none.

**Cleanups (1):**
- `shared/resources/roadmap-tick.js:827`: the comment says `trim()` leaves U+FEFF in place, and it does not; the CHANGELOG before-statement generalises the claim → drop U+FEFF from the list, or name it as covered by `trim()`.

Nothing was promoted to `top_issues[]`: the one finding is a cleanup. Provenance: new on this branch (`git show develop:shared/resources/roadmap-tick.js | grep -c FEFF` → 0).

---

## Regression Testing

| Area | Result |
|---|---|
| `roadmap-tick.test.mjs` (86) | PASS |
| Fast gate `ci:fast` on the LAN server at c784de17a (run during 5b) | 9601 tests, 9598 pass, 0 fail, 3 skipped |

---

## Test Artifacts

### Files Reviewed
- `shared/resources/roadmap-tick.js`, `shared/resources/tests/roadmap-tick.test.mjs`, `CHANGELOG.md`, `docs/reference/configuration.md`

### Test Commands Executed
```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc task.356.roadmap-tick-invisible-char-none-keyword.md --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc task.356.roadmap-tick-invisible-char-none-keyword.md --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.356
npm run bundle:check
python3 skills/create-skill/scripts/quick_validate.py skills/develop-next
python3 skills/create-skill/scripts/quick_validate.py skills/develop-batch
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1038
```

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. Correct the U+FEFF comment and the CHANGELOG before-statement (CR-1, this cycle).
2. Gate 1's CR-1 follow-up: non-Cf default-ignorables.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: The 5c finding is fixed and verified at the byte level, the behaviour is unchanged and still mutation-covered, and the probe engages. No open finding.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED
**Conditions**: none (CI graded at `/finalise`)

---

**QA Report**: co-located at `task.356.qa.2.roadmap-tick-invisible-char-none-keyword.md`
**Gate File**: co-located at `task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml`
**Next Steps**: 5c re-review, then `/finalise`.
