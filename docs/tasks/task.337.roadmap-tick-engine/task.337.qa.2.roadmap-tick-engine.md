# QA Report: Task 337 - One engine writes the roadmap tick (cycle 2)

**Task**: [task.337.roadmap-tick-engine.md](./task.337.roadmap-tick-engine.md)
**Gate File**: [task.337.gate.2.roadmap-tick-engine.yml](./task.337.gate.2.roadmap-tick-engine.yml)
**Previous Gate**: [task.337.gate.1.roadmap-tick-engine.yml](./task.337.gate.1.roadmap-tick-engine.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 1's three findings are fixed and each fix is mutation-proven. The refute pass over the whole branch then found two medium defects, both reproduced by QA: the Change Log heading regex backtracks for seconds on a long whitespace run, and the engine reads any `PR #n` on a ticked row as the PR that ticked it, so a re-run for another PR appends a false Change Log row and reports success.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (T337-QA-4 and T337-QA-5 fixed)

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T337-QA-1 — `findChangeLog` ignores fences | medium | ✅ FIXED | `fencedLines()`; tests "a fenced example Change Log above the real one" and its control; mutation (fence map forced off) → both red; probe cases `fenced-change-log-example-first`, `tilde-fenced-…`, `change-log-only-inside-fence`, `…-unclosed-fence` all score as required; hand check: the row lands in the real table, the tilde fence unchanged |
| T337-QA-2 — `duplicate-row` refuses an id the selector selects | low | ✅ FIXED | one outstanding instance wins; tests "a ticked recap row…" and the two-ticked control; mutation (any duplicate refuses) → both red; probe `recap-row` accepted, `two-ticked-*` rejected |
| T337-QA-3 — Step 0.1 b rationale; `already` makes no commit | low | ⚠️ PARTIAL | the sentence and both arms are corrected, but the new route's stated trigger ("a crash after the write and before the commit") cannot reach Step 4 in develop-next: see T337-QA-8 |

## New Findings This Cycle

- **[medium]** `shared/resources/roadmap-tick.js:70` — T337-QA-4: `HEADING_LINE_RE` backtracks super-linearly → match headings linearly, strip the closing `#` run separately, add a timing test.
- **[medium]** `shared/resources/roadmap-tick.js:264` — T337-QA-5: any `PR #n` on a ticked row counts as the tick's PR → match the engine's own marker.
- **[low]** `shared/resources/roadmap-tick.js:222` — T337-QA-6: an outstanding row plus a recap naming this PR halts as `self-check-failed` → refuse up front as `duplicate-row`.
- **[low]** `shared/resources/roadmap-tick.js:175` — T337-QA-7: a newest-first Version column gets a duplicate version → refuse or take the highest.
- **[low]** `skills/develop-next/SKILL.md:735` — T337-QA-8: the commit-on-`already` route's stated crash case is unreachable on a develop-next resume (Step 0.1 b HALTs at `:153`) → reword, or route it.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`
- [x] All implementation phases completed
- [x] Tests passing (fast gate run 2: 9078 tests, 9075 pass, 0 fail)
- [x] Breaking changes: none
- [x] Code on feature branch with open PR #973

### Review Methodology

Direct tools plus one Explore diff reviewer. Re-review, cycle 2: `REFUTE_PASS=true`, so the reviewer read the whole branch diff (`origin/develop...HEAD`, 23 files), not only cycle 1's fixes.

Re-review scope: unscoped — cycle 2 refute pass over the whole branch diff (`SAFETY_REPROBE=false`: the prior gate's security axis passed).

Diff review: code review. Reviewer dispatched 16:59:02Z, returned 17:07:29Z (`duration_ms` 483424). Every anchor checked `ok` by `finding-anchors.js`.

CI on daad2801ccc0: pending

Step 4b: run in cycle 1 over both changed `SKILL.md` files; this cycle changed prose only inside the roadmap arms' reason routing, which carries no new fenced block. The tick block was run by hand under bash and zsh in cycle 1.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: the engine | CONCERNS | 23/23 pass | T337-QA-4, -5, -6, -7 |
| Phase 2: move the call sites | CONCERNS | read | T337-QA-8 |
| Phase 3: bundle and release | PASS | `bundle:check` clean | copies match the source |

**Overall Phase Completion**: 3/3 implemented; 2 carry findings

---

## Success Criteria Verification

Unchanged from cycle 1 except where a finding bears on a criterion:

| Criterion | Status | Evidence |
| --- | --- | --- |
| Re-tick is `already`, byte-identical, one row | PASS | test "re-tick" (`roadmap-tick.test.mjs`), recap re-tick test |
| A tick never writes a Change Log row that is not true | CONCERNS | T337-QA-5 reproduces a false row; T337-QA-7 a duplicate version |
| Two-column table is never reshaped | PASS | test "two-column table…", integration test on the real roadmap |
| Every refusal writes nothing | PASS | refusals loop, probe 14 hostile cases rejected |

---

## Breaking Changes Validation

None. The engine replaces prose with the same outcome.

---

## Issues Found

### MEDIUM Severity Issues (2)

**Issue: heading regex backtracks (T337-QA-4)**
- **Category**: Performance / Reliability
- **Observation**: `findChangeLog` with one line `# a` + N spaces + `b`: 411 ms (N=500), 611 ms (N=1000), 4792 ms (N=2000). Control `# a b c d e f g h`: 0 ms.
- **Impact**: a pathological heading stalls the tick for seconds per line; repository-authored input, so latent.
- **Recommendation**: linear match, separate strip; timing test.

**Issue: any `PR #n` counts as the tick's PR (T337-QA-5)**
- **Category**: Reliability
- **Observation**: row `- [x] **T1** a · deps: none — ✅ **accepted + merged** ([PR #5](…)). Supersedes PR #4`, `--pr 4` → `completed`, appended `| 2026-02-01 | **T1 accepted + merged — PR #4** x |`. Control without the `PR #4` mention → `ticked-other`, file unchanged.
- **Impact**: a false Change Log entry, reported as success, that the self-check accepts.
- **Recommendation**: recognise only `**accepted + merged** ([PR #n](`.

### LOW Severity Issues (3)

- T337-QA-6: outstanding row plus recap `(PR #7)` → `self-check-failed`, file unchanged; control (recap without a PR) → `ticked`.
- T337-QA-7: Version column 1.2, 1.1, 1.0 → appended 1.1; control (1.0, 1.1) → appended 1.2.
- T337-QA-8: read at `skills/develop-next/SKILL.md:153` (the tick check HALTs on any uncommitted roadmap edit before routing).

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 3

---

## NFR Assessment

### Performance — CONCERNS
T337-QA-4.

### Reliability — CONCERNS
T337-QA-5 and T337-QA-7 write wrong content and report success. T337-QA-6 fails safe.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 21 (record `task.337.qa.2.security.run.json`; totals executed 21, reproduced 0, escaped 0)
- Boundary: `true`. Criteria signals: `["never"]`. The `cli:` form with each case's roadmap as a fixture. T337-QA-5 exits 0, so no exit-status probe can see it; it was reproduced by hand.

### Maintainability — PASS
Advisory CR-6 (dead CRLF handling) recorded as future work.

---

## Code Review

**Correctness bugs (5):**
- [medium/high] `shared/resources/roadmap-tick.js:70` — HEADING_LINE_RE backtracks catastrophically on a long whitespace run → linear pattern plus a separate strip. **Promoted: T337-QA-4** (reproduced by QA).
- [medium/high] `shared/resources/roadmap-tick.js:264` — any `PR #n` on the row counts as the tick's PR → match the engine's marker. **Promoted: T337-QA-5** (reproduced by QA).
- [low/high] `shared/resources/roadmap-tick.js:222` — outstanding plus a ticked row naming the PR → `self-check-failed` → refuse as `duplicate-row`. **Promoted: T337-QA-6** (reproduced by QA).
- [low/medium] `shared/resources/roadmap-tick.js:175` — newest-first versions get a duplicate → highest version, or refuse. **Promoted: T337-QA-7** (reproduced by QA; confidence recorded unchanged).
- [low/medium] `skills/develop-next/SKILL.md:735` — the commit-on-`already` route's crash case is unreachable on a resume → reword or route. **Recorded as T337-QA-8**: QA verified it by reading `:153`, not by execution.

**Cleanups (1):**
- `shared/resources/roadmap-tick.js:317` — the `\r` handling cannot run (parseRoadmap returns no rows on CRLF) → remove it or normalise before parsing. Gate `recommendations.future`.

Provenance: `roadmap-tick.js` does not exist on `origin/develop`, so none of these is pre-existing.

mutation-proven: drop the fence map (`fencedLines(lines).map(() => false)`) → "a fenced example Change Log above the real one…" and "control: a fenced Change Log and no real one…" → covered
mutation-proven: refuse every duplicate (`return dup(rows)`) → "a ticked recap row restating the id…" and "control: two ticked rows for one id…" → covered
mutation-proven: drop the closing-fence length rule (`m[1].length >= open.length` → `true`) → nothing red → no-red-untested (rule checked correct by hand: a 4-backtick fence holding 3-backtick lines resolves the real log)

All three proofs ran in a scratch worktree (`git worktree add --detach`), reverted (`cmp` against the snapshot: identical), and the worktree was removed.

---

## Regression Testing

Fast gate run 2 (`CI=true npm run test:remote -- --timeout-min 60`, .249): 9078 tests, 9075 pass, 0 fail. `roadmap-tick.test.mjs` 23/23.

---

## Test Artifacts

### Files Reviewed
`shared/resources/roadmap-tick.js`, `shared/resources/tests/roadmap-tick.test.mjs`, `skills/develop-next/SKILL.md` (Step 0.1 b, Step 4 roadmap arm), `skills/develop-batch/SKILL.md` (Step 3.5), `skills/develop-next/scripts/select-next.mjs` (`parseRoadmap`, `lintModel`).

### Test Commands Executed
```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs
command node .agents/skills/qa-task/references/security-probe.mjs --sink path --entry 'cli:shared/resources/roadmap-tick.js' --name roadmap-tick-cli --argv '["--file","roadmap.md","--item","{input}","--pr","7","--pr-url","https://example.invalid/7","--change-file","change.md","--date","2026-02-01","--json"]' --cases-file <cases> --fixture-copy skills/develop-next/scripts/select-next.mjs --fixture-copy skills/develop-next/references/doc-id.js --repo-root . --record docs/tasks/task.337.roadmap-tick-engine/task.337.qa.2.security.run.json --json
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task-file> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task-file> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.337
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 973
```

### Coverage Report
Not instrumented (node:test, no coverage tool configured).

---

## Recommendations

### Immediate Actions (Blocking)
1. T337-QA-4 — linear heading match, timing test.
2. T337-QA-5 — marker-only PR recognition, test with a note naming another PR.

### Short-term Actions (Non-Blocking)
1. T337-QA-6, T337-QA-7, T337-QA-8 (low, in the gate queue).
2. CR-6 dead CRLF handling; a nested-fence test; cycle 1's CR-4.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two reproduced medium defects (gate rule 2); performance and reliability CONCERNS.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T337-QA-4 and T337-QA-5 fixed

---

**QA Report**: co-located at `task.337.qa.2.roadmap-tick-engine.md`
**Gate File**: co-located at `task.337.gate.2.roadmap-tick-engine.yml`
**Next Steps**: `/qa-fix` cycle 2, then QA cycle 3
