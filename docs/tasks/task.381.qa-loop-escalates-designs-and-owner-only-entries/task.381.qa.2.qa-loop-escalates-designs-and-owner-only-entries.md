# QA Report: Task 381 - The QA loop escalates designs and owner-only entries

**Task**: [Link to task document](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Gate File**: [task.381.gate.2.qa-loop-escalates-designs-and-owner-only-entries.yml](./task.381.gate.2.qa-loop-escalates-designs-and-owner-only-entries.yml)
**Previous**: [QA report 1](./task.381.qa.1.qa-loop-escalates-designs-and-owner-only-entries.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-30
**Testing Completed**: 2026-12-30
**Gate Status**: CONCERNS

---

## Executive Summary

Both cycle 1 findings are fixed. The adversarial pass over the whole diff found three more: a flow-style NFR FAIL halts for the owner, an interrupted keep-or-replace resume loses the owner's answer, and one warning names the wrong cause.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| QA-381-1 split halt commit | FIXED | The halt step requires one commit; the wiring test pins what a split commit does |
| QA-381-2 refusal not probeable | FIXED | `owner-change-since-gate.sh` probed: `engages`, 0 reproduced, 0 escaped |

## New Findings This Cycle

Three gated (QA-381-3 to QA-381-5), four advisory (below).

---

## Review Methodology

Cycle 2: the whole branch diff, reviewed to refute, by one read-only reviewer (2,052 lines; generated `references/` copies and `docs/` left out). Diff review: code review. Reviewer duration: 215,841 ms (completion notice). Safety re-probe: no.

CI on fbc9edbc7ac6: pending

Traceability: not re-run.

Step 4b: the 5 changed bash blocks in the two step documents are all `mutating`, so none ran; the wiring test runs them. The `execution-failure` entries are unchanged blocks that need pipeline state.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1: `--check` and the offer | PASS | |
| 2: owner-decision halt | CONCERNS | QA-381-3 |
| 3: design-decision halt | CONCERNS | QA-381-4, QA-381-5 |
| 4: gate comment | PASS | |
| 5: tests, docs, bundle | PASS | |

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1–10 | Behaviour criteria | PASS | wiring and unit tests; QA-381-3 is an input the fixtures of 1 and 2 do not cover |
| 11 | `test:remote` passes | PASS | 10,265 tests, 10,262 pass, 0 fail, 3 skipped |
| 12 | Mutations recorded | PASS | Record 12 below |
| 13 | `validate` on four skills | PASS | Record 13 below |
| 14 | `lint:shell` | PASS | Record 14 below |
| 15 | CHANGELOG entry | PASS | `cites (task 381)` |
| 16 | Doc sweep | PASS | unchanged since report 1 |

### Record 12: mutations

The five § 8 mutations were run at f3c6ca4e9 ([report 1](./task.381.qa.1.qa-loop-escalates-designs-and-owner-only-entries.md), Record 12); the code they mutate has not changed. Added for the new script, each reverted:

| Mutation | Test that went red | Outcome |
| --- | --- | --- |
| Implementation report no longer excluded | `resume: nothing changed since the halt is refused, report edits notwithstanding` | covered |
| `unchanged` answered as `changed` | the same test | covered |

### Record 13: `npm run validate -- <dir>` at fbc9edbc7

| Directory | Result |
| --- | --- |
| `skills/develop-task/` | ✓ |
| `skills/develop-story/` | ✓ |
| `skills/qa-task/` | ✓ |
| `skills/qa-story/` | ✓ |

### Record 14: `npm run lint:shell`

`linting 179 source shell scripts (0.11.0)` then `shellcheck: clean`.

---

## Issues Found

### MEDIUM Severity Issues (2)

**QA-381-3: a flow-style NFR FAIL reads as owner-only**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.381.bug.3.flow-style-nfr-fail-halts-for-owner.md](./task.381.bug.3.flow-style-nfr-fail-halts-for-owner.md)
- **Observation**: `readNfrStatuses` reads only block-style `status:` lines.
- **Impact**: the loop halts for the owner while the developer still has a failing NFR to fix.
- **Priority**: P2

**QA-381-4: an interrupted keep or replace resume loses the answer**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.381.bug.4.interrupted-design-resume-loses-the-answer.md](./task.381.bug.4.interrupted-design-resume-loses-the-answer.md)
- **Observation**: the ordinary `Running qa-fix` row never reads the logged `Design decision:` line.
- **Impact**: qa-fix may patch the mechanism the owner said to replace.
- **Priority**: P2

### LOW Severity Issues (1)

**QA-381-5**: `design check could not look (no cycle N fix commit …)` is printed both when git cannot be read and when no fix ran.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS

Unchanged.

### Reliability — CONCERNS

QA-381-3, QA-381-4.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 34 (`…qa.2.security.run.json`): `owner-change` 24 and `accept-check` 10, both `engages`; 0 reproduced, 0 escaped.
- **Boundary**: true. Criteria signal: `refuses`. `classifyOwnerOnly`'s only input is a gate this pipeline writes; its hole is QA-381-3.

### Maintainability — PASS

---

## Code Review

**Correctness bugs (7)**, anchors as reported:

- [medium/high] `shared/resources/qa-diminishing-returns.js:618` — QA-381-3. **Reproduced by QA**: control (block style `status: FAIL`) → `nfr-not-pass`; flow style → `owner-only`.
- [medium/high] `shared/resources/develop-pipeline-resume-contract.md:848` — QA-381-4, verified by reading.
- [low/high] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1075` — QA-381-5, verified by reading.
- [medium/medium] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1013` — a resume or grant that enters 5b never runs the owner-decision check. Advisory.
- [medium/medium] `shared/resources/develop-pipeline-resume-contract.md:830` — a halt that stopped before its commit answers `could-not-look` with no way out. Advisory.
- [medium/medium] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1116` — the phase is set to 5b before the commit, so the Stop hook can name `/qa-fix` during a design halt. Advisory.
- [low/medium] `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1119` — an uncommitted waive edit of an earlier gate reads as the owner's change at the next halt. Advisory.

---

## Regression Testing

`ci:fast` on the LAN server, on the tree committed as fbc9edbc7 apart from later bug-report and Change Log text: 10,262 pass, 0 fail. PASS.

---

## Test Artifacts

```bash
npm run test:remote -- --run ci:fast
npm run validate -- skills/develop-task/   # and the other three
npm run lint:shell
node security-probe.mjs --entry 'shell-argv:shared/resources/owner-change-since-gate.sh' --argv '["{input}"]' --fixture-setup …qa.2.security.setup.sh
```

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 85/100
**Deployment Recommendation**: CONDITIONAL — fix QA-381-3 to QA-381-5.

**Next Steps**: `/qa-fix`.
