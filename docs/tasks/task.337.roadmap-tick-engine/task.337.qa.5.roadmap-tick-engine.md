# QA Report: Task 337 - One engine writes the roadmap tick (cycle 5)

**Task**: [task.337.roadmap-tick-engine.md](./task.337.roadmap-tick-engine.md)
**Gate File**: [task.337.gate.5.roadmap-tick-engine.yml](./task.337.gate.5.roadmap-tick-engine.yml)
**Previous Gate**: [task.337.gate.4.roadmap-tick-engine.yml](./task.337.gate.4.roadmap-tick-engine.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: PASS

---

## Executive Summary

Cycle 4's one finding is fixed and mutation-proven. `parseHeading` now answers exactly what the original heading regex answered, measured three ways with 0 differences, and is linear. The scoped review raised two cleanups to the new test's coverage, both advisory; no defect was found.

**Overall Assessment**: PASS
**Deployment Recommendation**: READY

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T337-QA-12 — `parseHeading` reads only space and tab as whitespace | low | ✅ FIXED | exhaustive differential (11 characters, lengths 1–6, 1,948,716 strings): 0 differences, was 117,495; mutations (space/tab only; one separator character) → red |

## New Findings This Cycle

None blocking. Two cleanups (CR-1, CR-2) recorded under the gate's `future`.

---

## Testing Scope

### Prerequisites Verified

- PR #973 open; head `6da21ec41`; gate 4's head `8dbd94bc6` is an ancestor.
- Scope: the files changed since `8dbd94bc6` — the engine, its two bundled copies, its test and this task's docs.

### Review Methodology

Lite strategy plus Step 3b diff code review (one read-only Explore subagent over the cycle 4 delta first, then the engine as context). QA checked both review findings and ran an independent differential.

## Implementation Verification

All three phases remain complete; the delta touches Phase 1 only.

## Success Criteria Verification

All criteria met as recorded at gate 2, with every later finding fixed.

## Breaking Changes Validation

None.

## Issues Found

None blocking.

## NFR Assessment

### Performance — PASS

A 4M-character worst case parses in 170 ms (reviewer); the differential test runs in about 164 ms.

### Reliability — PASS

### Security — PASS

`security-probe.mjs` `cli:` run, record [task.337.qa.5.security.run.json](./task.337.qa.5.security.run.json): verdict `engages`, `hostile-rejected-legitimate-accepted`, 21 executed, 21 as required.

### Maintainability — PASS

## Code Review

| ID | Category | Severity | Confidence | Disposition |
| --- | --- | --- | --- | --- |
| CR-1 | cleanup | low | high | future — QA checked `###### x` (depth 6) and `####### x` (null) against the oracle: agree |
| CR-2 | cleanup | low | medium | future — QA ran a 13-character alphabet including LF, U+2029, U+FEFF, U+0085, U+1680 and a lone surrogate: 0 differences over 402,233 strings |

The reviewer's own random differential (2,000,000 strings up to length 22, all 25 `\s` code units, surrogates, U+0085, U+200B, 1–8 `#`) found 0 differences.

## Regression Testing

- `command node --test shared/resources/tests/roadmap-tick.test.mjs`: 31 pass, 0 fail.
- Fast gate on the head (qa-fix cycle 4): 9086 tests, 9083 pass, 0 fail.

## Test Artifacts

### Files Reviewed

The engine, its test and the two bundled copies (which match the source apart from their header line).

### Test Commands Executed

```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs
command node .agents/skills/qa-task/references/security-probe.mjs --sink path --entry 'cli:shared/resources/roadmap-tick.js' --name roadmap-tick-cli --argv '["--file","roadmap.md","--item","{input}","--pr","7","--pr-url","https://example.invalid/7","--change-file","change.md","--date","2026-02-01","--json"]' --cases-file <cases> --fixture-copy skills/develop-next/scripts/select-next.mjs --fixture-copy skills/develop-next/references/doc-id.js --repo-root . --record docs/tasks/task.337.roadmap-tick-engine/task.337.qa.5.security.run.json --json
```

### Coverage Report

Not measured.

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. CR-1 and CR-2 (test coverage of the hash bound and the full terminator set).
2. The carried `future` items (CR-4, CR-6, select-next's fence handling).

## Final Assessment

PASS (100/100).
