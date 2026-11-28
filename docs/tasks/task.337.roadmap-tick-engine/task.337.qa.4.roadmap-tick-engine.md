# QA Report: Task 337 - One engine writes the roadmap tick (cycle 4)

**Task**: [task.337.roadmap-tick-engine.md](./task.337.roadmap-tick-engine.md)
**Gate File**: [task.337.gate.4.roadmap-tick-engine.yml](./task.337.gate.4.roadmap-tick-engine.yml)
**Previous Gate**: [task.337.gate.3.roadmap-tick-engine.yml](./task.337.gate.3.roadmap-tick-engine.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 3's three findings are fixed and mutation-proven. One low defect remains, reproduced by QA: `parseHeading` is documented as reading the original heading regex's language but treats only space and tab as whitespace. It gates because QA reproduced it by execution, and because a code comment and the cycle 3 fix summary claim an equivalence that does not hold.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (T337-QA-12 fixed)

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T337-QA-9 — non-version cell refuses the tick | medium | ✅ FIXED | `1.0`, `draft`, `1.1` → `ticked` 1.2; bottom `draft` still refused; mutation → red |
| T337-QA-10 — heading parse backtracks on a mid-line CR | low | ✅ FIXED | 64k-character lines under 20 ms; mutation → red. Residual equivalence defect: T337-QA-12 |
| T337-QA-11 — timing test bounded only by the spawn budget | low | ✅ FIXED | in-process 250 ms ceiling, `loadSensitive()`-marked, listed in traps.md |

## New Findings This Cycle

- **[low]** `shared/resources/roadmap-tick.js:94` — T337-QA-12: `parseHeading` reads whitespace as space and tab only; the original regex read `\s` → read every run with `\s`, and hold it with a differential test.

---

## Testing Scope

### Prerequisites Verified

- PR #973 open; head `8dbd94bc6`; gate 3's head `286031cdb` is an ancestor.
- Scope: the 10 files changed since `286031cdb`.

### Review Methodology

Lite strategy plus Step 3b diff code review (one read-only Explore subagent over the cycle 3 delta first). Both of its findings were checked by QA by execution; they are one defect (the whitespace class) and are recorded as one issue.

## Implementation Verification

All three phases remain complete; the delta touches Phase 1 (the engine and its tests) and one line of `docs/contributing/traps.md`.

## Success Criteria Verification

Unchanged from gate 3, with T337-QA-9 resolved.

## Breaking Changes Validation

None.

## Issues Found

### LOW Severity Issues (1)

**T337-QA-12** — exhaustive differential over the alphabet {`#`, space, tab, `a`, `\f`, `\v`, NBSP, U+3000, CR, LF, U+2028}, every string of length 1 to 6, `parseHeading` against `/^(#{1,6})\s+(.*?)\s*#*\s*$/` (title trimmed): 117,495 of 1,948,716 differ. Examples: `"## Change Log #" + NBSP` → `Change Log #` (original `Change Log`); `"# " + U+2028 + "Change Log"` → `null` (original `Change Log`).

## NFR Assessment

### Performance — PASS

### Reliability — PASS

A missed heading answers `no-change-log` and writes nothing; no roadmap here carries such whitespace.

### Security — PASS

`security-probe.mjs` `cli:` run, record [task.337.qa.4.security.run.json](./task.337.qa.4.security.run.json): verdict `engages`, `hostile-rejected-legitimate-accepted`, 21 executed, 21 as required.

### Maintainability — CONCERNS

A comment claims an equivalence the code does not hold.

## Code Review

| ID | Severity | Confidence | Disposition |
| --- | --- | --- | --- |
| CR-1 | low | high | T337-QA-12 — reproduced (trailing and pre-`#` whitespace) |
| CR-2 | low | high | T337-QA-12 — reproduced (the separator run) |

## Regression Testing

- `command node --test shared/resources/tests/roadmap-tick.test.mjs`: 30 pass, 0 fail.
- Fast gate on the head (qa-fix cycle 3): 9085 tests, 0 fail.

## Test Artifacts

### Files Reviewed

The 10 files changed since `286031cdb`.

### Test Commands Executed

```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs
command node <scratch>/fuzz.js "$PWD/shared/resources/roadmap-tick.js"
command node .agents/skills/qa-task/references/security-probe.mjs --sink path --entry 'cli:shared/resources/roadmap-tick.js' --name roadmap-tick-cli --argv '["--file","roadmap.md","--item","{input}","--pr","7","--pr-url","https://example.invalid/7","--change-file","change.md","--date","2026-02-01","--json"]' --cases-file <cases> --fixture-copy skills/develop-next/scripts/select-next.mjs --fixture-copy skills/develop-next/references/doc-id.js --repo-root . --record docs/tasks/task.337.roadmap-tick-engine/task.337.qa.4.security.run.json --json
```

### Coverage Report

Not measured.

## Recommendations

### Immediate Actions (Blocking)

1. Fix T337-QA-12 with a differential test against the original regex.

### Short-term Actions (Non-Blocking)

1. The gate's `future` items.

## Final Assessment

CONCERNS (95/100). One low defect, reproduced; no security finding.
