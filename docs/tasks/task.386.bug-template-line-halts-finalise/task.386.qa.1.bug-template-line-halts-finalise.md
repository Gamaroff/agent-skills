# QA Report: Task 386 - The bug template's own filler line stops halting finalise

**Task**: [Link to task document](./task.386.bug-template-line-halts-finalise.md)
**Gate File**: [task.386.gate.1.bug-template-line-halts-finalise.yml](./task.386.gate.1.bug-template-line-halts-finalise.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-25
**Gate Status**: PASS

---

## Executive Summary

The change removes the filler line from both writers, tells the three places that open a fix cycle to delete it, and makes `bugIterations` fail a report that still carries it, with the line number. All three phases are in the diff and match the plan.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Review Methodology

Direct tools plus one read-only Explore code reviewer (first review, whole branch diff). Diff review: code review. Step 4b: not applicable, the change set adds no fenced bash block to a SKILL.md or shared prompt (the two prose edits are sentences).

CI on 0961601f6ca2: pending (read once; not a gate input).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Stop writing the line | PASS | Verified | Template and qa-story inline copy no longer carry the line; a test asserts both headings are found with nothing between them |
| Phase 2: Clear it from older reports | PASS | Verified | `develop-bug` Step 3 and both `qa-fix` sites (lines 1043 and 1575) carry the instruction |
| Phase 3: One grader | PASS | Verified | `finalise-preconditions.js` reports `filler-line-removed` with `leftoverLines`; render names the line; fix-evidence prompt names `bug-iterations` as the only judge |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| Template and qa-story hold no filler | Test "the shipped template writes no filler…" (mutation 2 turns it red) | PASS |
| Either filler above first iteration answers `missing`, exit 1, with the line | Two filler tests, JSON and text CLI output | PASS |
| Author-written text above the first iteration answers `ok` | Author sentence and bracket-note tests | PASS |
| `develop-bug` Step 3 and `qa-fix` both say to delete it | `develop-bug-step-3-investigate-fix.md` item 4; `qa-fix/SKILL.md:1043` and `:1575` | PASS |
| Fix-evidence prompt names `bug-iterations` as the only judge | `shared/resources/finalise-dod-fix-evidence-prompt.md` Step 4; bundled copy matches | PASS |
| Removing the detection branch turns the filler test red; restoring the filler to the template turns the template test red | Recorded below | PASS |
| Existing `finalise-bug-iterations` tests pass unchanged | 6 existing + 9 new = 15 pass, 0 fail | PASS |
| `bundle:check`, fast gate, `validate` on qa-story and qa-fix pass | Fast gate 9995 pass / 0 fail / 3 skipped; `validate` ✓ both; bundle:check 0 problems (develop run) | PASS |
| CHANGELOG entry cites task 386 | `changelog-cites.sh task.386` → `cites (task 386)` | PASS |

### Record criterion 7 (mutation runs)

Commands run in this QA cycle, each restored and re-run green (15/15):

```
mutation-proven: removed `leftover.push(i + 1)` in finalise-preconditions.js → "fails a complete report that still holds the template filler, and names its line" and "…qa-story filler…" went red (13 pass, 2 fail) → covered
mutation-proven: restored `[This section will be filled by developer during fix process]` under `## Developer Fix Cycle` in bug-report-template.md → "the shipped template writes no filler between ## Developer Fix Cycle and ### Iteration 1" went red (14 pass, 1 fail) → covered
```

The fence-guard mutation was run in the develop step (fenced-block case red); it was not repeated here.

---

## Issues Found

HIGH: 0, MEDIUM: 0, LOW: 0 (gate entries). Two advisory cleanups below.

---

## NFR Assessment

### Performance — PASS
One regex test per pre-iteration line.

### Reliability — PASS
No change for a report without the filler; fenced text and in-iteration lines are not flagged.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: internal`. `bugIterations` validates a bug report, which this pipeline writes. The only `markdown-structure` sink models the implementation report, so scoring a bug report through it would read legitimate cases as overblocked. The 9 committed cases are the adversarial set. The check can only add a failure; it admits nothing the old check refused.

### Maintainability — PASS
One detector. See CR-2.

---

## Code Review

Route: code review. Anchors checked: both `ok` (text matched at the named lines).

**Correctness bugs (0):** none.

**Cleanups (2):**
- `shared/resources/tests/finalise-bug-iterations.test.mjs:366` — CR-1 (low/low): the template-regression tests read repo-relative paths from the current directory, so they fail with ENOENT outside the repo root → resolve from `import.meta.url`.
- `skills/qa-fix/SKILL.md:1575` — CR-2 (low/low): the same sentence sits at `:1043`, `:1575` and in develop-bug step 3 → one location, others point at it. (The plan named both qa-fix sites deliberately, so this is a trade-off, not a defect.)

Both are advisory and in `recommendations.future`. The reviewer's confidence is unchanged.

Provenance: neither finding is a reproduced bug; no 5b/5d check applies.

---

## Regression Testing

`finalise-bug-iterations.test.mjs` 15/15. The fast gate (9995 pass) ran at the develop step on this same tree. `skills/finalise/references/finalise-preconditions.js` equals its source (`bundle:check`).

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/finalise-bug-iterations.test.mjs
npm run -s validate -- skills/qa-fix/
npm run -s validate -- skills/qa-story/
bash .agents/skills/qa-task/references/changelog-cites.sh task.386
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json                      # []
```

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Every criterion has evidence; mutations prove the two named tests; no gate-level finding.
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED

**Next Steps**: hand to 5c `/review-pr`, then `/finalise`.
