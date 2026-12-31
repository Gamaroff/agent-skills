# QA Report: Task 381 - The QA loop escalates designs and owner-only entries

**Task**: [Link to task document](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Gate File**: [task.381.gate.4.qa-loop-escalates-designs-and-owner-only-entries.yml](./task.381.gate.4.qa-loop-escalates-designs-and-owner-only-entries.yml)
**Previous**: [QA report 3](./task.381.qa.3.qa-loop-escalates-designs-and-owner-only-entries.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Testing Completed**: 2026-12-30
**Gate Status**: PASS

---

## Executive Summary

Both cycle 3 findings are fixed. The review found one gap in a gate reader that this branch does not change; it is a follow-up.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVE

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| QA-381-6 design move from the wrong record | FIXED | The step doc reads the move from the logged line |
| QA-381-7 nested flow map reads as not PASS | FIXED | `a flow map nested under a block entry is not an entry`; mutation goes red |

## New Findings This Cycle

None gated. One follow-up (below).

---

## Review Methodology

Cycle 4: files changed since gate 3's head (`d55a08f36`), one read-only reviewer over an 81-line patch. Diff review: code review. Reviewer duration: 42,538 ms (completion notice). Safety re-probe: no.

CI on a0dd56917: pending

Traceability: not re-run.

Step 4b: no bash block changed in this cycle's diff.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1: `--check` and the offer | PASS | |
| 2: owner-decision halt | PASS | one follow-up in the shared reader |
| 3: design-decision halt | PASS | |
| 4: gate comment | PASS | |
| 5: tests, docs, bundle | PASS | |

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1–10 | Behaviour criteria | PASS | wiring and unit tests |
| 11 | `test:remote` passes | PASS | 10,269 pass, 0 fail, 3 skipped |
| 12 | Mutations recorded | PASS | Record 12 below |
| 13 | `validate` on four skills | PASS | Record 13 below |
| 14 | `lint:shell` | PASS | Record 14 below |
| 15 | CHANGELOG entry | PASS | unchanged |
| 16 | Doc sweep | PASS | unchanged since report 1 |

### Record 12: mutations

The earlier mutations are in reports 1, 2 and 3. Added for the cycle 3 fixes, each reverted:

| Mutation | Test that went red | Outcome |
| --- | --- | --- |
| Entry indent check removed | `a flow map nested under a block entry is not an entry` | covered |
| Comment lines not skipped | `a flow map nested under a block entry is not an entry` | covered |

### Record 13: `npm run validate -- <dir>` at a0dd56917

| Directory | Result |
| --- | --- |
| `skills/develop-task/` | ✓ |
| `skills/develop-story/` | ✓ |
| `skills/qa-task/` | ✓ |
| `skills/qa-story/` | ✓ |

### Record 14: `npm run lint:shell`

`linting 180 source shell scripts (0.11.0)` then `shellcheck: clean`.

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0

---

## NFR Assessment

### Performance — PASS

Unchanged.

### Reliability — PASS

Both findings closed.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 34 (`…qa.4.security.run.json`): `owner-change` 24 and `accept-check` 10, both `engages`; 0 reproduced, 0 escaped.
- **Boundary**: true. Criteria signal: `refuses`.

### Maintainability — PASS

---

## Code Review

**Correctness bugs (1)**:

- [medium/high] `shared/resources/qa-diminishing-returns.js:200` — a column-0 comment between two `top_issues` entries ends the block, so a later `dev` entry is not seen and the loop can halt as owner-only. Reproduced by QA with a control. **Pre-existing**: `readTopIssues` is the same on `develop`. 0 of 1,370 tracked gates have the shape. Follow-up, not gated.

---

## Regression Testing

`ci:fast` on the LAN server on the tree committed as a0dd56917: 10,269 pass, 0 fail. PASS.

---

## Test Artifacts

```bash
npm run test:remote -- --run ci:fast
npm run validate -- skills/develop-task/   # and the other three
npm run lint:shell
node security-probe.mjs … --cases-file …qa.2.security.cases.json --record …qa.4.security.run.json
```

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVE

**Next Steps**: PR review (Step 5c).
