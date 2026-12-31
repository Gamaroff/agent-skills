# QA Report: Task 362 - Variable spawn guard: template commands and one options argument

**Task**: [task.362.variable-spawn-guard-edges.md](./task.362.variable-spawn-guard-edges.md)
**Gate File**: [task.362.gate.2.variable-spawn-guard-edges.yml](./task.362.gate.2.variable-spawn-guard-edges.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Testing Completed**: 2026-12-15
**Gate Status**: PASS

---

## Re-Review Context

The previous gate was [gate 1](./task.362.gate.1.variable-spawn-guard-edges.yml) (CONCERNS, 80/100, head `59593b8c4bc7`). The fix commit was `e52f11597`.

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T362-CR-1: a literal after a variable options argument was read | ✅ FIXED | `lastOptionValues` now reads only the argument Node takes as options. All three repros now give 1. QA mutation Q1, which brings back reading a later literal, turned "bound after variable options" red |
| T362-CR-2: a git template under spawnSync/execFileSync was read by neither scan | ✅ FIXED | The exclusion now applies to execSync only. QA mutation Q2, which applies the exclusion to every callee, turned "exactly one scan flags spawnSync(`git log ${x}`…)" red |

Re-review scope: unscoped, as the cycle-2 refute pass requires. It read the full `origin/develop...HEAD` diff: 8 files, 2 of them code.

---

## New Findings This Cycle

- **[low]** `shared/resources/tests/git-output-bounded.test.mjs:35`, T362-CR-3. The NOT-covered note says only literal commands other than "git" go unread. A backtick `` `git` `` in the argv shape is not read either: V=0 G=0, while the quoted control gives G=1. The scans behave the same on base, but this branch wrote the note.
- **[low]** `shared/resources/tests/git-output-bounded.test.mjs:459`, T362-CR-4. A template nested inside an interpolation breaks the argument split, so a bounded call reads as unbounded. On head V=1, on base 0, and the flat-template control gives 0. It fails safe (a false red).

---

## Executive Summary

Cycle 2 was a refute pass over the whole branch diff, done by an independent reviewer that did not write the code. Both cycle-1 fixes hold, and QA re-proved each by mutation in a scratch worktree. The reviewer returned three bugs and one cleanup. QA reproduced all three bugs on head and on base. One is pre-existing and was routed to future work. Two are new low findings and do not change the gate.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Review Methodology

- Re-review; direct tools plus one Explore refute reviewer (the cycle-2 rule, 111 s from the completion notice's `duration_ms`).
- Diff review: code review, because the change set includes `.mjs` files.
- CI on e52f115977a6: pending (`qa-ci-read.sh`, one read with no polling).
- Step 4b: not applicable. There is no runnable prose in the change set.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Template-literal commands | PASS | Verified | The git exclusion now applies to execSync only (CR-2 fix) |
| Phase 2: One options argument | PASS | Verified | Options are now read at Node's position (CR-1 fix) |
| Phase 3: Cleanups | PASS | Verified | Unchanged since gate 1 |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

- `criteria-drift.js`: clean (base: reviewed-blob).
- `probe-boundary-signals.mjs`: `[]`.
- `changelog-cites.sh task.362`: `(task 362)` found under `[Unreleased]`, and the entry now states both rules.
- The §9 checkboxes are still unticked. This is a low carry-over for `/finalise`, as at gate 1.

---

## Breaking Changes Validation

N/A. The change is test-only.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (2)

- T362-CR-3: the NOT-covered note overstates coverage (see New Findings).
- T362-CR-4: a nested template causes a false red (see New Findings).

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

---

## NFR Assessment

### Performance — PASS
No bound is claimed. The suite runs in under 2 s.

### Reliability — PASS
The fast gate on the fix tree passed (9961 pass, 0 fail), and the guard suite is 14/14 at the head.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- boundary: false. This is a test-only guard over tracked source, and no criterion carries a boundary signal. The predicate-shaped functions are templateHasInterpolation, variableSpawnMatches, lastOptionValues and ignoresStdio. They gate CI, not untrusted input.

### Maintainability — PASS
The header and CHANGELOG state the rules. The overstated note is tracked as T362-CR-3.

---

## Code Review

Correctness bugs (3):

- [medium/medium] `shared/resources/tests/git-output-bounded.test.mjs:480`. A chained git template under execSync, `` execSync(`git rev-parse HEAD; cat ${big}`) ``, goes to the direct-call scan, which exempts it as rev-parse.
  - Reproduced: V=0 G=0 on head and on base. The string-literal form gives 0/0 on both too.
  - **Provenance: pre-existing.** The direct-call scan judges a shell command by its first subcommand, which is outside this task's scope. Routed to `recommendations.future`.
- [low/high] `shared/resources/tests/git-output-bounded.test.mjs:35`. Reproduced as T362-CR-3.
- [low/medium] `shared/resources/tests/git-output-bounded.test.mjs:459`. Reproduced as T362-CR-4, and new to this branch.

Cleanups (1):

- `shared/resources/tests/git-output-bounded.test.mjs:1030`. The nested-template calibration case cannot fail. Routed to future work.

Reproduction harness: a scratch copy of the head file and the `origin/develop` file, each imported. It printed `V` and `G` for every case: 7 cases with controls, on 2 trees.

### Mutation proofs (scratch worktree, `cp` snapshot, `cmp` identical after restore)

- mutation-proven: read a later object literal after a variable options position → "options calibration…" red on "bound after variable options" → covered
- mutation-proven: apply the `git` template exclusion to every callee → "variable-spawn calibration: a template literal…" red on "exactly one scan flags spawnSync(`git log ${x}`…)" → covered
- Baseline after restore: 14/14.

---

## Regression Testing

- The live-tree population scans (variable spawn, direct git) are green at the head.
- The fast gate `npm run ci:fast` on the LAN server, on the fix tree, gave 9961 pass and 0 fail.

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true command node --test shared/resources/tests/git-output-bounded.test.mjs
command node /tmp/…/qa2/probe.mjs   # head + base reproductions
CI=true npm run test:remote          # fast gate, run by qa-fix cycle 1
```

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. T362-CR-3: add the backtick to ARGV_CALL, or correct the note.
2. T362-CR-4: make the argument split follow nested templates, or state the limitation.
3. Future work: refuse the BOUNDED exemption for chained or interpolated shell text.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: There are no medium or high findings, and all NFRs pass. Both cycle-1 fixes were re-proved independently.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**Next Steps**: 5c PR conformance review.
