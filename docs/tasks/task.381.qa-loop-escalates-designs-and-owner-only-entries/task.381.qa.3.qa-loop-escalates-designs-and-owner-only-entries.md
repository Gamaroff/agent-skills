# QA Report: Task 381 - The QA loop escalates designs and owner-only entries

**Task**: [Link to task document](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Gate File**: [task.381.gate.3.qa-loop-escalates-designs-and-owner-only-entries.yml](./task.381.gate.3.qa-loop-escalates-designs-and-owner-only-entries.yml)
**Previous**: [QA report 2](./task.381.qa.2.qa-loop-escalates-designs-and-owner-only-entries.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Testing Completed**: 2026-12-30
**Gate Status**: CONCERNS

---

## Executive Summary

The three cycle 2 findings are fixed. The fixes introduced two small ones: a sentence that names the wrong source for the owner's move, and a flow map nested under a block entry that reads as not PASS.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| QA-381-3 flow-style NFR FAIL | FIXED | Repro now reads `nfr-not-pass`; four tests |
| QA-381-4 design answer lost on resume | FIXED | The lookup block runs in the wiring test; see QA-381-6 for its wording |
| QA-381-5 one warning, two causes | FIXED | Two messages, both asserted |

## New Findings This Cycle

Two gated (QA-381-6, QA-381-7), two not gated (below).

---

## Review Methodology

Cycle 3: files changed since gate 2's head (`fbc9edbc7`), one read-only reviewer over a 221-line patch. Diff review: code review. Reviewer duration: 67,891 ms (completion notice). Safety re-probe: no.

CI on d55a08f36de8: pending

Traceability: not re-run.

Step 4b: 2 changed bash blocks in the loop step doc, one `placeholder` and one `mutating`, none run here; the wiring test runs both.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1: `--check` and the offer | PASS | |
| 2: owner-decision halt | CONCERNS | QA-381-7 |
| 3: design-decision halt | CONCERNS | QA-381-6 |
| 4: gate comment | PASS | |
| 5: tests, docs, bundle | PASS | |

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1–10 | Behaviour criteria | PASS | wiring and unit tests |
| 11 | `test:remote` passes | PASS | 10,268 pass, 0 fail, 3 skipped |
| 12 | Mutations recorded | PASS | Record 12 below |
| 13 | `validate` on four skills | PASS | Record 13 below |
| 14 | `lint:shell` | PASS | Record 14 below |
| 15 | CHANGELOG entry | PASS | unchanged |
| 16 | Doc sweep | PASS | unchanged since report 1 |

### Record 12: mutations

The § 8 mutations are in [report 1](./task.381.qa.1.qa-loop-escalates-designs-and-owner-only-entries.md) and the script's in [report 2](./task.381.qa.2.qa-loop-escalates-designs-and-owner-only-entries.md). Added for the cycle 2 fixes, each reverted:

| Mutation | Test that went red | Outcome |
| --- | --- | --- |
| Flow maps not read | `flow-style NFR statuses are read like block ones` | covered |
| Quoted values not consumed whole | `a flow-style PASS stays owner-only, whatever its notes say` | covered |
| Design-decision lookup removed | `5b entry: a logged design decision is printed for the invocation` | covered |
| `git log` failure read as empty | `an unreadable history is named apart from a missing fix commit` | covered |

### Record 13: `npm run validate -- <dir>` at d55a08f36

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

### MEDIUM Severity Issues (1)

**QA-381-6: the 5b step names the wrong source for the owner's move**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.381.bug.5.design-move-read-from-wrong-record.md](./task.381.bug.5.design-move-read-from-wrong-record.md)
- **Observation**: it says to take "the move and the alternative" from the Issues Log entry, which records a recommendation and no move.
- **Impact**: an owner's keep can be turned into the recommended replace.
- **Priority**: P2

### LOW Severity Issues (1)

**QA-381-7**: a flow map nested under a block-style NFR entry adds `unreadable`, so an all-PASS gate reads as not PASS. Reproduced: `["pass"]` without it, `["pass","unreadable"]` with it.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS

Unchanged.

### Reliability — CONCERNS

QA-381-6.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 34 (`…qa.3.security.run.json`): `owner-change` 24 and `accept-check` 10, both `engages`; 0 reproduced, 0 escaped.
- **Boundary**: true. Criteria signal: `refuses`.

### Maintainability — PASS

---

## Code Review

**Correctness bugs (4)**, anchors as reported:

- [medium/medium] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1184` — QA-381-6. Confirmed by QA against the entry template, not by execution (origin: code-review).
- [low/high] `shared/resources/qa-diminishing-returns.js:380` — QA-381-7, reproduced by QA.
- [low/medium] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1189` — a logged waive can be applied to a later, different finding on the same file. Advisory.
- [medium/high] `shared/resources/qa-safety-clause1.sh:34` — the safety-clause reader misses a flow-style `security:` map (block → `true`, flow → `false`). **Pre-existing**: the file is unchanged on this branch. Follow-up, not gated.

---

## Regression Testing

`ci:fast` on the LAN server on the tree committed as d55a08f36: 10,268 pass, 0 fail. PASS.

---

## Test Artifacts

```bash
npm run test:remote -- --run ci:fast
npm run validate -- skills/develop-task/   # and the other three
npm run lint:shell
node security-probe.mjs … --cases-file …qa.2.security.cases.json --record …qa.3.security.run.json
```

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Deployment Recommendation**: CONDITIONAL — fix QA-381-6 and QA-381-7.

**Next Steps**: `/qa-fix`.
