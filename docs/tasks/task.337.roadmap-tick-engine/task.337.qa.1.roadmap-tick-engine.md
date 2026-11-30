# QA Report: Task 337 - One engine writes the roadmap tick

**Task**: [task.337.roadmap-tick-engine.md](./task.337.roadmap-tick-engine.md)
**Gate File**: [task.337.gate.1.roadmap-tick-engine.yml](./task.337.gate.1.roadmap-tick-engine.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-28
**Testing Completed**: 2026-11-28
**Gate Status**: CONCERNS

---

## Executive Summary

The task delivers what it set out to do: one engine (`roadmap-tick.js`) writes the tick, both SKILL.md arms call it, and the four required mutations each turn their named test red. The boundary probe ran 15 roadmap cases and reproduced one defect. The engine's Change Log locator does not skip code fences, so a fenced example table above the real log gets the row and the engine still answers `ticked`. Two low findings come from the diff review; both were checked by execution or measurement.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (T337-QA-1 fixed)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3/3 checkboxes)
- [x] Tests passing (fast gate on head `1581e4349`)
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#973, OPEN)

### Testing Approach

- [x] Automated Testing (unit, integration)
- [x] Regression Testing
- [x] Security Review (boundary probe, executed)
- [x] Code Review (independent diff reviewer)
- [x] Manual Testing (the new fenced tick block run by hand under bash and zsh)

### Review Methodology

First review, direct tools plus one independent diff reviewer. The task is medium risk, 3 phases, with no auth or payments.

- Diff review: code review. The reviewer was an Explore subagent given `code-review-prompt.md` by path. It was dispatched at about 16:00Z and its completion notice reports `duration_ms` 183843, about 3 minutes. The patch was `origin/develop...HEAD` minus the generated `skills/*/references/*` copies (covered by `bundle:check`) and the two pipeline reports.
- CI on 1581e4349adf: pending.
- Step 4b: `skills/develop-next/SKILL.md` has 2 changed blocks, both refused as mutating, so none were executed (`changed-blocks-not-executed`). `skills/develop-batch/SKILL.md` has 0 changed blocks (13 blocks, all mutating, `no-executable-blocks`). To cover the gap, the new Step 4 tick block was extracted and run by hand in a scratch tree under bash and zsh (see Code Review).

---

## New Findings This Cycle

First review. Every finding is new:

- **[medium]** `shared/resources/roadmap-tick.js:116`: `findChangeLog` ignores fences (T337-QA-1) → make the locator fence-aware and add a regression test
- **[low]** `shared/resources/roadmap-tick.js:176`: `duplicate-row` refuses an id the selector selects (T337-QA-2) → choose the row as the selector does
- **[low]** `skills/develop-next/SKILL.md:96` and `:734`: wrong rationale, and an `already` route that skips the commit (T337-QA-3) → correct the sentence and add a commit-if-dirty check on `already`

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The engine, tests first | CONCERNS | 19/19 pass | T337-QA-1, T337-QA-2. Tests were written after the engine; the doc says so and the mutations stand in |
| Phase 2: Move the call sites | PASS | pinned 72/72 | Both arms call the engine. `git grep "accepted-row convention" -- 'skills/*/SKILL.md'` → 0 lines. T337-QA-3 (low) is in the arm's `already` route |
| Phase 3: Bundle and release | PASS | `bundle:check` clean | CHANGELOG `[Unreleased]` entry cites task 337 |

**Overall Phase Completion**: 3/3 delivered; 1 with a medium finding.

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| Both arms call `roadmap-tick.js`; neither restates the format (grep → 0) | `git grep -n "accepted-row convention" -- 'skills/*/SKILL.md'` exits 1 with no lines; `skills/develop-next/SKILL.md:718`, `skills/develop-batch/SKILL.md:653` | PASS |
| A re-tick never writes a second Change Log row | test "re-tick: the second call is `already`…" | PASS |
| Two-column and versioned shapes append correctly, not reshaped | tests "two-column table…", "versioned table…", "column-order control…" | PASS (the fenced shape is T337-QA-1) |
| `parseRoadmap` reads every row the engine writes as ticked | round-trip assertion in the two-column test, and the integration test | PASS |
| Performance: not applicable | — | N/A |
| `test:remote` passes, also under CI=true; `bundle:check`; `quick_validate.py` | `CI=true npm run test:remote` run 2: 9071 pass, 0 fail; `bundle:check` exit 0; `quick_validate.py` ✓ both | PASS |
| Each § 8 mutation turns its named test red | table under Code Review (re-run by QA in a scratch worktree) | PASS |
| CHANGELOG `[Unreleased]` entry | `changelog-cites.sh task.337` → `cites (task 337)` | PASS |
| Tasks 335/336 name `roadmap-tick.js` | task.335 Phase 3 and task.336 Phase 2 lines | PASS |

Criteria drift: `criteria-drift.js` → `clean` (base: review-commit).

---

## Breaking Changes Validation

None declared. The engine writes the marker format the roadmap already uses, so this is accepted.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**Issue: Change Log locator ignores code fences (T337-QA-1)**
- **Severity**: MEDIUM
- **Category**: Functional / Reliability
- **Observation**: in a roadmap that shows a `## Change Log` table inside a fence before the real log, the row goes into the fenced example and the reason is `ticked`. The self-check passes, because it reads the same table.
- **Reproduction**: the probe case `roadmap-tick.fenced-change-log-example-first` came back `accepted` (it is hostile, so the expected outcome was a refusal or a write to the real table). By hand, the row lands at line 11, inside the fence. Control: the same document without the fence writes the real table.
- **Provenance**: new code. This repository's roadmap has one fence (lines 35–39, a bash block) and no fenced Change Log, so it is unaffected here.
- **Recommendation**: make the locator fence-aware and add a regression test.

### LOW Severity Issues (2)

- **T337-QA-2**: `duplicate-row` refuses an item the selector selected (one outstanding row plus a ticked recap row), so the item would HALT after its merge. This repository's roadmap has 0 duplicate ids.
- **T337-QA-3**: the line-96 rationale is wrong, and the `already` route makes no commit for an uncommitted tick. Today Step 0.1's `uncommitted` HALT guards it.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 2

---

## NFR Assessment

### Performance — PASS
One read and one atomic rename per call.

### Reliability — CONCERNS
T337-QA-1 is a silent wrong-location write that reports success. Every refusal writes nothing.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 15 (run record `task.337.qa.1.security.run.json`, `totals.executed`); escaped 0
- Boundary: true. The criteria classifier matched `never`, and most of the engine's tests are of the form "X is refused". Entry form `cli:shared/resources/roadmap-tick.js` with 15 supplied cases: 4 legitimate (accepted) and 11 hostile (10 rejected, 1 accepted = T337-QA-1). The selector and `doc-id.js` were provided via `--fixture-copy`.
- The shell boundary of the new block is the single-quoted `DETAIL`. A by-hand run with `` `abc1234` · … · $(touch PWNED) `` left no PWNED under bash or zsh.

### Maintainability — PASS
One engine replaces two prose copies, and it reuses `parseRoadmap` and `locateSelector`.

---

## Code Review

**Correctness bugs (2):**
- [medium/low] `skills/develop-next/SKILL.md:734`: the `already` route makes no commit, but `already` also covers a tick that is renamed but uncommitted. It relies on Step 0.1's `uncommitted` HALT, whereas the registry arm guards its own `already` with `git diff --cached`. → promoted as **T337-QA-3** (low). The engine half is measured, the arm half is read. Reviewer confidence is unchanged.
- [low/low] `shared/resources/roadmap-tick.js:176`: `duplicate-row` refuses an id that the selector selects. → **reproduced by QA** (5d): `select-next.mjs --dry-run` → `selected T1`; engine → `duplicate-row (lines 5, 9)`; control without the recap row → `ticked`. Promoted as **T337-QA-2** (severity low, as returned).

**Cleanups (2):**
- `skills/develop-next/SKILL.md:96`: the rationale says an uncommitted tick is invisible to the engine, but it reads the working tree. Folded into T337-QA-3.
- `shared/resources/tests/roadmap-tick.test.mjs:401`: the bundled-resolution test's first sandbox is redundant, and both runs use the same walk-up. → `recommendations.future`.

All four anchors were checked by `finding-anchors.js` → `ok`.

**QA's own finding:** T337-QA-1 (above). It came from the boundary probe, not from the reviewer.

**Boundary:** `boundary: true`, `probes_executed: 15`, `escaped: 0`.

**Fenced block, run by hand** (Step 4b covered none of the changed blocks). The block was extracted from `### item.source = roadmap` step 1 and run in a scratch tree with `.agents/skills/develop-next/{references,scripts}`:

| Shell | Inputs | Result |
| --- | --- | --- |
| bash | all substituted; detail carries a backticked SHA and `$(touch PWNED)` | rc 0; row ticked with the detail as text; one Change Log row; no PWNED; tick files removed |
| bash | `{detail}` left in place | rc 1, `HALT: substitute every input…`; roadmap unchanged; tick files kept |
| zsh | same two cases | identical results |

**Mutation proofs** (re-run by QA in a scratch worktree, `git worktree add --detach`, removed after; the final copy is `cmp`-identical to the repository's):

```markdown
mutation-proven: drop the `already` return (if (hasLead) → if (false)) → "re-tick: the second call is `already`…" red (plus 10 more) → covered
mutation-proven: fill Change Log cells by position → "column-order control: | Version | Date | Description | Author |…" red (plus 8 more) → covered
mutation-proven: use change-log.js upsertChangeLog → "two-column table: …still two columns" red (plus 4 more) → covered
mutation-proven: detect the row by `PR #n` instead of the lead → "a non-tick row naming the item and the PR…" red (plus 3 more) → covered
```

Four of four § 8 mutations are proven. Each mutation was applied (count 1) and reverted, with the baseline 19/19 green before the first.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `registry-tick.js` (export added) | `registry-tick.test.mjs` 98/98 |
| develop-next / develop-batch protocol + step-isolation (pins the arm headings, replays the tick fixture) | 72/72 |
| Whole fast gate, CI=true on .249 | 9071 pass, 0 fail |
| `npm run validate -- skills/develop-next/` and `skills/develop-batch/` (standards-named) | both ✓ |
| `select-next.mjs --dry-run` on this repository | still selects T337 (unchanged) |

---

## Test Artifacts

### Files Reviewed
`shared/resources/roadmap-tick.js`, `shared/resources/tests/roadmap-tick.test.mjs`, `shared/resources/registry-tick.js`, `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`, `CHANGELOG.md`, tasks 335/336/337.

### Test Commands Executed
```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs
CI=true npm run test:remote
npm run bundle:check
npm run validate -- skills/develop-next/
npm run validate -- skills/develop-batch/
command node .agents/skills/qa-task/references/security-probe.mjs --sink path --entry 'cli:shared/resources/roadmap-tick.js' --argv '[…,"--item","{input}",…]' --cases-file <15 cases> --fixture-copy skills/develop-next/scripts/select-next.mjs --fixture-copy skills/develop-next/references/doc-id.js --record docs/tasks/task.337.roadmap-tick-engine/task.337.qa.1.security.run.json
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/develop-next/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills
```

### Coverage Report
Not measured (no coverage tooling for `shared/resources`). Behaviour is covered by the 19 tests and the 4 mutations.

---

## Recommendations

### Immediate Actions (Blocking)
1. T337-QA-1: make the Change Log locator fence-aware, and add a regression test.

### Short-term Actions (Non-Blocking)
1. T337-QA-2 and T337-QA-3 (low). They are cheap and best done in the same fix cycle.
2. CR-4: simplify the bundled-resolution test.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium finding, reproduced, in new code; no high findings, and the boundary probe was executed.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T337-QA-1 fixed.

---

**QA Report**: co-located at `task.337.qa.1.roadmap-tick-engine.md`
**Gate File**: co-located at `task.337.gate.1.roadmap-tick-engine.yml`
**Next Steps**: `/qa-fix` cycle 1, then re-review (cycle 2, the refute pass).
