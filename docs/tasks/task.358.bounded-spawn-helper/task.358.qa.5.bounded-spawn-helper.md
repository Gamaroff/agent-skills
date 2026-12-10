# QA Report: Task 358 - Bounded spawn helper for wrappers whose command is a variable

**Task**: [Task 358](./task.358.bounded-spawn-helper.md)
**Gate File**: [task.358.gate.5.bounded-spawn-helper.yml](./task.358.gate.5.bounded-spawn-helper.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-10
**Gate Status**: PASS

---

## Executive Summary

Cycle 5 verified the qa-fix cycle 4 change (T358-CR-8): the `stdio: "ignore"` exemption in the variable-command scan now reads the options object through the same reader as `maxBuffer`. The fix holds and is mutation-proved. An independent review of the diff found two further edges of the same guard, both reproduced by QA with controls and both low severity. No high or medium finding is open and CI is green on the head.

**Overall Assessment**: PASS (100/100), with two open low findings
**Deployment Recommendation**: APPROVED
**Loop position**: this is the fifth and last gate in the QA budget.

---

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T358-CR-8 (stdio exemption is a text search over the raw call) | FIXED | `hasLiteralBound` and the new `ignoresStdio` both read through `lastOptionValues`; the five flagged shapes and four kept shapes are committed calibration cases. |
| CR-2, cycle 4 (strip once and cache) | unchanged | Cleanup, carried in `recommendations.future`. |

Re-review scope: files changed since gate 4 (head fdb91dfabb91; 7 files, of which one is code) — default. The scoped patch holds the whole branch diff of that one code file, `shared/resources/tests/git-output-bounded.test.mjs`, so the reviewer read the cycle 4 change in the context of the guard it belongs to.

## New Findings This Cycle

- **[low]** `shared/resources/tests/git-output-bounded.test.mjs:439` — a template-literal command is read by neither scan, and the header does not say so (T358-CR-9, gate entry).
- **[low]** `shared/resources/tests/git-output-bounded.test.mjs:652` — an object in a later argument position counts as the options (T358-CR-10, gate entry).
- **[cleanup]** `shared/resources/tests/git-output-bounded.test.mjs:934` — two stdio calibration cases do not discriminate (recommendation, not a gate entry).

---

## Testing Scope

### Review Methodology

Direct tools plus one independent read-only diff reviewer (an Explore subagent, dispatched 2026-12-10T16:19:43Z, returned in 57,778 ms by its completion notice). Adaptive strategy: re-review, direct tools. Diff review: code review (the one code file). Step 4b: not applicable, no runnable prose in the change set since gate 4.

CI on 2e54379d3ed9: green (`qa-ci-read.sh`: `CI_STATE=SUCCESS`).

### Test Commands Executed

```bash
CI=true command node --test shared/resources/tests/git-output-bounded.test.mjs
# 12 pass, 0 fail (run before the mutation, and again after restoring)
npm run test:remote   # cycle 4 qa-fix run, same code: 9742 tests, 9739 pass, 0 fail, 3 skipped
```

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 1: the helper | PASS | Unchanged since gate 3. |
| Phase 2: migrate the wrappers | PASS | Unchanged since gate 3. |
| Phase 3: widen the guard | PASS | Cycle 4 change verified; two low edges open. |
| Phase 4: Docs | PASS | CHANGELOG cites task 358. |

**Overall Phase Completion**: 4/4

## Success Criteria Verification

The criteria are unchanged since gate 4. Functional, Performance, Code Quality and Migration criteria hold as recorded there; this cycle changes only the guard's reader. Criteria drift: #5 and #6 are reworded and both carry `approved by Lorien (2026-12-09)`. CHANGELOG: `cites (task 358)`.

## Issues Found

### HIGH Severity Issues (0)
### MEDIUM Severity Issues (0)
### LOW Severity Issues (2)

**T358-CR-9: template-literal commands escape the variable-command scan**
- **Reproduction**: `execSync(`git log ${x}`, { encoding: "utf8" });` reports 0 offenders through `unboundedVariableSpawns`. Control: `execSync(cmdVar, { encoding: "utf8" });` reports 1.
- **Population**: two tracked, non-bundled calls of this shape capture output with no `maxBuffer`, `jira-sync-card-summary.test.mjs` lines 943 and 977. They list file names, so the output is far below 1 MiB today. `jira-sync.js:428` and its bundled copies set `stdio: "ignore"` and capture nothing.
- **Provenance**: the guard is absent on the base (`git show origin/develop:shared/resources/tests/git-output-bounded.test.mjs` holds no `VARIABLE_SPAWN`), so the gap is new to this change.

**T358-CR-10: an options object in a later argument position counts as the options**
- **Reproduction**: `spawnSync(cmd, args, { encoding: "utf8" }, { maxBuffer: 1 << 28 });` reports 0 offenders, and the same call with `{ stdio: "ignore" }` as the fourth argument also reports 0. Control: the bound in the third argument reports 0 and the identifier form reports 1.
- **Plausibility**: no tracked call has a second object argument.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

---

## NFR Assessment

### Performance — PASS
The live-tree scan tests pass in about 1.3 s and 17 s. The shipped helper is unchanged since gate 3.

### Reliability — PASS
CI is green on the head. The open entries are gaps in a test-suite guard and cannot affect a caller.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0 (by-hand probes do not count)
- `boundary: false`. The reader classifies source text of tracked files for a test-suite scan; it gates no runtime input and no shipped path. `boundary_signals` is empty (`probe-boundary-signals.mjs`).

### Maintainability — PASS
The guard is a hand-written reader of JavaScript call text and has drawn a finding on each of five cycles. Cycle 4 consolidated its two option reads into one function, and the two open entries are edges of that reader, not a second reader.

---

## Code Review

Independent reviewer: one Explore subagent over the scoped patch. It returned three findings and reported probing 33 call shapes (its own count, not re-measured).

**Correctness bugs (2):**
- [low/medium] `shared/resources/tests/git-output-bounded.test.mjs:439` — template-literal commands are skipped by `VARIABLE_SPAWN` and absent from the NOT-covered note → T358-CR-9 (promoted: reproduced by QA, 5d).
- [low/low] `shared/resources/tests/git-output-bounded.test.mjs:652` — `lastOptionValues` reads every top-level object argument → T358-CR-10 (promoted: reproduced by QA, 5d).

**Cleanups (1):**
- `shared/resources/tests/git-output-bounded.test.mjs:934` — the `{ stdio }` calibration case passes with the old text match restored → recommendation.

**Calibration before probing**: `spawnSync(cmd, args, { stdio: "ignore" });` read 0 and `{ stdio: "pipe" }` read 1, as known.

**mutation-proven**: `ignoresStdio(call)` put back to `/\bstdio\s*:\s*["']ignore["']/.test(call)` → the committed calibration cases for a later spread, a later duplicate `stdio` key and a comment fail (per-case run; the committed test stops at its first failure, so each case was run on its own) → `covered` for those three. Under the same mutation `{ stdio }` and `{ "stdio": "ignore", ["stdio"]: "pipe" }` still pass, so those two cases do not guard the structural reading (the cleanup above). The control `{ 'stdio': 'ignore', cwd }` fails under the old match and passes under the fix. Restored from a snapshot; `cmp` clean; the file reads 12 pass, 0 fail.

---

## Regression Testing

The shipped helper and every migrated wrapper are unchanged since gate 3. The cycle 4 qa-fix run of the full fast gate on the LAN server read 9739 pass, 0 fail, 3 skipped on the same code.

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. T358-CR-9: match a template-literal command that carries an interpolation, or list the shape in the header's NOT-covered note. If matched, bound the two `jira-sync-card-summary.test.mjs` calls in the same change.
2. T358-CR-10: read only the options argument for each function, or treat more than one top-level object argument as unreadable.
3. Make the two non-discriminating stdio calibration cases discriminating.

## Final Assessment

**Gate Status**: PASS
**Rationale**: no high or medium finding is open, the cycle 4 fix is proved, CI is green on the head.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

**QA Report**: co-located at `task.358.qa.5.bounded-spawn-helper.md`
**Gate File**: co-located at `task.358.gate.5.bounded-spawn-helper.yml`
**Next Steps**: the QA loop has spent its fifth gate. The two open lows are carried to the PR review and the DoD, which decide whether they are fixed here or deferred.
