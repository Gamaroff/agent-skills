# QA Report: Task 337 - One engine writes the roadmap tick (cycle 3)

**Task**: [task.337.roadmap-tick-engine.md](./task.337.roadmap-tick-engine.md)
**Gate File**: [task.337.gate.3.roadmap-tick-engine.yml](./task.337.gate.3.roadmap-tick-engine.yml)
**Previous Gate**: [task.337.gate.2.roadmap-tick-engine.yml](./task.337.gate.2.roadmap-tick-engine.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2's five findings are fixed and each fix is mutation-proven. The scoped review of the cycle 2 delta found one medium regression, reproduced by QA: the new version-order check reads every Version cell, so a non-version cell anywhere in the log refuses ticks the gate-2 engine made. Two low findings concern the heading parse's remaining non-linear case and the strength of its timing test.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (T337-QA-9 fixed)

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T337-QA-4 — heading regex backtracks | medium | ✅ FIXED | `parseHeading()`; the 20000-blank heading parses in 0 ms; mutation (old regex restored) → timing test killed at the budget. Residual case: T337-QA-10 |
| T337-QA-5 — any `PR #n` counts as the tick's PR | medium | ✅ FIXED | `tickedPrs()`; test "a ticked row whose note names another PR"; mutation → 2 red |
| T337-QA-6 — outstanding + marked row halts as `self-check-failed` | low | ✅ FIXED | `duplicate-row` up front; test and control; mutation → 1 red |
| T337-QA-7 — newest-first versions get a duplicate | low | ⚠️ PARTIAL | refused as required, but the check over-reaches: T337-QA-9 |
| T337-QA-8 — unreachable crash case in develop-next prose | low | ✅ FIXED | `:96` and `:735` read as an in-session retry; probe population 2 |

## New Findings This Cycle

- **[medium]** `shared/resources/roadmap-tick.js:209` — T337-QA-9: a non-version cell anywhere in the Version column refuses the tick → check order over the cells that parse only.
- **[low]** `shared/resources/roadmap-tick.js:72` — T337-QA-10: `\s+` and `.*` still backtrack when a CR sits mid-line → slice by index.
- **[low]** `shared/resources/tests/roadmap-tick.test.mjs:450` — T337-QA-11: the timing test's only bound is the spawn budget → add an in-process ceiling.

---

## Testing Scope

### Prerequisites Verified

- PR #973 open; head `286031cdb`; gate 2's head `daad2801c` is an ancestor.
- Scope: the 10 files changed since `daad2801c` (`git diff --name-only daad2801c..HEAD`).

### Review Methodology

- Re-review scoped to the cycle 2 delta; lite strategy (direct tools) plus Step 3b diff code review (one read-only Explore subagent, delta diff first, then the branch diff of the same files).
- Every code-review finding checked by QA: CR-1 and CR-2 reproduced by execution, CR-3 verified by reading the test, CR-4 measured against the live roadmap.

## Implementation Verification

All three phases remain complete; the cycle 2 delta touches only Phase 1 (the engine) and Phase 3 (develop-next prose).

## Success Criteria Verification

Unchanged from gate 2 apart from T337-QA-9: the criterion that the engine appends the next version holds for every log the gate-2 engine accepted except one carrying a non-version cell above the bottom row, which is now refused.

## Breaking Changes Validation

None. The CLI's flags, exit codes and `--json` reasons are unchanged; T337-QA-9 is a behaviour regression within an existing reason.

## Issues Found

### MEDIUM Severity Issues (1)

**T337-QA-9** — reproduced through the pure core (`tickRoadmap` with `parseRoadmap`) on a log with versions `1.0`, `draft`, `1.1`:

```
roadmap-tick.js (286031cdb)  version-unparseable  the Change Log version "draft" is not N or N.M — set the next one by hand
roadmap-tick.js (daad2801c)  ticked 1.2           row T1 ticked with PR #7; one Change Log row appended
```

### LOW Severity Issues (2)

- **T337-QA-10** — `parseHeading("# " + " ".repeat(n) + "a\rb")`: 127 ms at n=8000, 509 ms at n=16000 (quadratic); control without the CR: 0 ms at 20000.
- **T337-QA-11** — the test asserts only `signal === null` under `spawnBudget("ROADMAP_TICK")` (60 s default).

## NFR Assessment

### Performance — PASS

T337-QA-4 fixed. T337-QA-10 needs a CR mid-line in a long heading of a repository-authored file.

### Reliability — CONCERNS

T337-QA-9 fails safe (nothing written) but halts develop-next at Step 4 on a log the base engine ticked.

### Security — PASS

`security-probe.mjs` `cli:` run with cycle 2's 21 cases, record [task.337.qa.3.security.run.json](./task.337.qa.3.security.run.json): verdict `engages`, reason `hostile-rejected-legitimate-accepted`, 21 executed, 21 as required.

### Maintainability — PASS

## Code Review

| ID | Severity | Confidence | Disposition |
| --- | --- | --- | --- |
| CR-1 | medium | high | T337-QA-9 — reproduced |
| CR-2 | low | medium | T337-QA-10 — reproduced |
| CR-3 | low | medium | T337-QA-11 — verified by reading |
| CR-4 | low | low | future — the live roadmap has 0 ticked rows naming a PR without the marker (`grep` over `docs/development/project-completion-roadmap.md`) |

## Regression Testing

- `command node --test shared/resources/tests/roadmap-tick.test.mjs`: 28 pass, 0 fail.
- Fast gate on the head (qa-fix cycle 2): 9083 tests, 0 fail.
- PR #973 checks on the head: link-check, secret-scan, shellcheck, validate pass; one pending at the read.

## Test Artifacts

### Files Reviewed

The 10 files changed since `daad2801c`.

### Test Commands Executed

```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs
command node .agents/skills/qa-task/references/security-probe.mjs --sink path --entry 'cli:shared/resources/roadmap-tick.js' --name roadmap-tick-cli --argv '["--file","roadmap.md","--item","{input}","--pr","7","--pr-url","https://example.invalid/7","--change-file","change.md","--date","2026-02-01","--json"]' --cases-file <cases> --fixture-copy skills/develop-next/scripts/select-next.mjs --fixture-copy skills/develop-next/references/doc-id.js --repo-root . --record docs/tasks/task.337.roadmap-tick-engine/task.337.qa.3.security.run.json --json
```

### Coverage Report

Not measured (the repository records no coverage tool).

## Recommendations

### Immediate Actions (Blocking)

1. Fix T337-QA-9 with a regression test.

### Short-term Actions (Non-Blocking)

1. T337-QA-10 and T337-QA-11.
2. CR-4, CR-6 and the cycle 1 CR-4 (see the gate's `future`).

## Final Assessment

CONCERNS (90/100). One medium regression, failing safe; no security finding.
