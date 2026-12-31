# QA Report: Task 381 - The QA loop escalates designs and owner-only entries

**Task**: [Link to task document](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Gate File**: [task.381.gate.6.qa-loop-escalates-designs-and-owner-only-entries.yml](./task.381.gate.6.qa-loop-escalates-designs-and-owner-only-entries.yml)
**Previous**: [QA report 5](./task.381.qa.5.qa-loop-escalates-designs-and-owner-only-entries.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: CONCERNS

---

## Executive Summary

Commit `6c40f7729` closed the three gaps of DoD run 1 and brought two regressions to `repeat-subject.mjs`. Both are reproduced.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| Gate 5: none open | n/a | `top_issues: []` |
| DoD 1 gap: runbook omits the two halts | FIXED | `docs/runbooks/qa-flow.md` § How the loop ends |
| DoD 1 gap: the two READMEs omit them | FIXED | both flowcharts and resume diagrams; all 10 diagrams parse |
| DoD 1 gap: one-line `{…}` entries not read | FIXED, with regressions | two tests in `repeat-subject.test.mjs`; see below |

## New Findings This Cycle

- **[medium]** `shared/resources/repeat-subject.mjs` — an unquoted block-line path holding a brace or comma is cut ([bug 6](./task.381.bug.6.unquoted-path-with-brace-or-comma-is-cut.md)) → keep the line-based reader, add only the one-line form.
- **[medium]** `shared/resources/repeat-subject.mjs` — the CLI crashes at load under `"type": "module"` ([bug 7](./task.381.bug.7.repeat-subject-crashes-in-a-type-module-consumer.md)) → keep the module self-contained.

---

## Review Methodology

Cycle 6: files changed since gate 5's head (`fed89ac62`), bundled copies and `docs/tasks/` left out; one read-only reviewer over a 234-line patch. Diff review: code review. Reviewer duration: 62,386 ms (completion notice). Safety re-probe: no.

CI on 6c40f7729563: pending

Traceability: not re-run. Step 4b: no bash block changed in this cycle's diff.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1, 2, 4, 5 | PASS | Code unchanged since gate 5; phase 5 docs extended |
| 3 | CONCERNS | `repeat-subject.mjs` regressions |

---

## Success Criteria Verification

All 16 grade PASS; the grades are in the gate. Criterion 4 (task.348 gates 2 and 3) is held by its committed test at this head.

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 11 | `test:remote` | PASS | 10,271 pass, 0 fail, 3 skipped, on the code of `6c40f7729` |
| 12 | Mutations | PASS | report 5, record 12; this fix's: quoted alternative removed → 1 test red |
| 13 | `validate` | PASS | record 13 below |
| 14 | `lint:shell` | PASS | record 14 below |

### Record 13: `npm run validate -- <dir>` at 6c40f7729

| Directory | Result |
| --- | --- |
| `skills/develop-task/` | ✓ |
| `skills/develop-story/` | ✓ |
| `skills/qa-task/` | ✓ |
| `skills/qa-story/` | ✓ |

### Record 14: `npm run lint:shell`

`linting 180 source shell scripts (0.11.0)` then `shellcheck: clean`.

---

## Breaking Changes Validation

No change.

---

## Issues Found

HIGH: 0, MEDIUM: 2, LOW: 0. Both are listed under New Findings.

---

## NFR Assessment

- **Performance**: PASS. Unchanged.
- **Reliability**: CONCERNS. The two regressions.
- **Security**: PASS. **Evidence**: measured. **Probes executed**: 70, escaped 0, reproduced 0 (DoD run 1's plan re-run). The corpus had no unquoted block path with a brace.
- **Maintainability**: PASS. `bundle:check` clean.

---

## Code Review

**Correctness bugs (2):**

- [medium/high] `shared/resources/repeat-subject.mjs:44` — CR-601 → keep the line-based reader.
- [medium/medium] `shared/resources/repeat-subject.mjs:26` — CR-602 → keep the module self-contained. Origin: code review, reproduced by QA.

**Cleanups (0).**

Boundary: `true` (`gateFiles` parses gate text; probes above).

Reproductions, each with its control:

| Input | This head | Control |
| --- | --- | --- |
| block line `file: app/{id}/route.ts` | `subjects: []` | quoted: found; `fed89ac62` reader: found |
| bundled copies under `type: module` | `SyntaxError` | `type: commonjs`: runs; `fed89ac62` reader under `module`: runs |

The reader change in `qa-diminishing-returns.js` alters 1 of 1,317 committed gates (task.77 gate 4, a closed entry, read more completely).

---

## Regression Testing

`repeat-subject`, `qa-loop-route`, `diminishing-returns` and the owner-decision wiring tests: 116 pass.

---

## Test Artifacts

```bash
npm run test:remote
command node --test evals/shared/tests/repeat-subject.test.mjs ...
npm run validate -- skills/<dir>/
npm run lint:shell
npm run bundle:check
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix CR-601 and CR-602.

### Short-term Actions (Non-Blocking)

The six follow-ups of gate 5 carry over.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Deployment Recommendation**: CONDITIONAL

---

**QA Report**: co-located at `task.381.qa.6.qa-loop-escalates-designs-and-owner-only-entries.md`
**Gate File**: co-located at `task.381.gate.6.qa-loop-escalates-designs-and-owner-only-entries.yml`
**Next Steps**: `/qa-fix`
