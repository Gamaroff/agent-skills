# QA Report: Task 381 - The QA loop escalates designs and owner-only entries

**Task**: [Link to task document](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Gate File**: [task.381.gate.7.qa-loop-escalates-designs-and-owner-only-entries.yml](./task.381.gate.7.qa-loop-escalates-designs-and-owner-only-entries.yml)
**Previous**: [QA report 6](./task.381.qa.6.qa-loop-escalates-designs-and-owner-only-entries.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-31
**Testing Completed**: 2026-12-31
**Gate Status**: PASS

---

## Executive Summary

Both gate 6 findings are fixed. Two low limits of the new `--severity` filter remain, on gate shapes that no committed gate holds.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVE

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| CR-601 unquoted path cut | ✅ FIXED | `gateFiles keeps an unquoted block path that holds a comma or braces`, red before |
| CR-602 crash under `type: module` | ✅ FIXED | `the script runs alone in a consumer whose package is type: module`, red before |

## New Findings This Cycle

- **[low]** `shared/resources/repeat-subject.mjs:76` — with `--severity`, a `# comment` on a severity line drops the entry's severity → strip it outside quotes (CR-701).
- **[low]** `shared/resources/repeat-subject.mjs:70` — with `--severity`, a nested list splits `file` from `severity` → pin entry boundaries to the first entry's indent (CR-702).

---

## Review Methodology

Cycle 7: files changed since gate 6's head (`6c40f7729`) in `shared/` and `evals/`; one read-only reviewer over a 155-line patch. Diff review: code review. Reviewer duration: 52,285 ms (completion notice). Safety re-probe: no.

CI on a8161b5183de: pending

Traceability: not re-run. Step 4b: no bash block changed in this cycle's diff.

---

## Implementation Verification

All five phases PASS.

---

## Success Criteria Verification

All 16 grade PASS; the grades are in the gate.

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 11 | `test:remote` | PASS | 10,276 tests, 10,273 pass, 0 fail, 3 skipped, at `a8161b518` |
| 12 | Mutations | PASS | report 5, record 12; this fix: one-line reading off → 2 red; quoted values off → 2 red |
| 13 | `validate` | PASS | record 13 below |
| 14 | `lint:shell` | PASS | record 14 below |

### Record 13: `npm run validate -- <dir>` at a8161b518

| Directory | Result |
| --- | --- |
| `skills/develop-task/` | ✓ |
| `skills/develop-story/` | ✓ |
| `skills/qa-task/` | ✓ |
| `skills/qa-story/` | ✓ |

### Record 14: `npm run lint:shell`

`shellcheck: clean`.

---

## Breaking Changes Validation

No change.

---

## Issues Found

HIGH: 0, MEDIUM: 0, LOW: 2 (listed under New Findings).

---

## NFR Assessment

- **Performance**: PASS. Unchanged.
- **Reliability**: PASS.
- **Security**: PASS. **Evidence**: measured. **Probes executed**: 70, escaped 0, reproduced 0.
- **Maintainability**: PASS. `bundle:check` clean.

---

## Code Review

**Correctness bugs (3 reported, all medium by the reviewer):**

- [low/high] `shared/resources/repeat-subject.mjs:76` — comments not stripped. The `--severity` case is CR-701; the `file` and `status` cases are identical on `develop`.
- [low/high] `shared/resources/repeat-subject.mjs:70` — entry boundaries at any indent. The `--severity` case is CR-702; the block-scalar case is identical on `develop`.
- [medium/high] `shared/resources/repeat-subject.mjs:69` — column-0 list or commented header yields nothing. **pre-existing**: identical on `develop`; routed to `recommendations.future`.

**Cleanups (0).**

**Why two are rated low, not medium.** The base comparison does not apply: `develop` has no `--severity`. Measured instead over all 1,318 committed gates: the filter's answer equals the column-aware reader's on every gate but one (task.77 gate 4), where the difference is a comma-joined path that `develop` reads the same way. No gate has a comment on a `file`, `status` or `severity` line, a `severity` template line carries none, and the gate schema has no list inside an entry.

Boundary: `true` (`gateFiles` parses gate text; probes above).

---

## Regression Testing

The full gate above.

---

## Test Artifacts

```bash
npm run test:remote
npm run validate -- skills/<dir>/
npm run lint:shell
```

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

The two low items and the pre-existing reader shapes, with the six follow-ups of gate 5.

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.381.qa.7.qa-loop-escalates-designs-and-owner-only-entries.md`
**Gate File**: co-located at `task.381.gate.7.qa-loop-escalates-designs-and-owner-only-entries.yml`
**Next Steps**: PR conformance review
