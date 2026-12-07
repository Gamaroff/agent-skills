# QA Report: Task 347 - Task 326's waived residual is closed (cycle 4)

**Task**: [task.347.task-326-waived-residual.md](./task.347.task-326-waived-residual.md)
**Gate File**: [task.347.gate.4.task-326-waived-residual.yml](./task.347.gate.4.task-326-waived-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Gate Status**: PASS

---

## Executive Summary

The cycle-3 fix holds. It allow-lists the root properties a `---` row may carry and drops those rows before the indent reference is taken. T347-CR-301 to 304 are fixed. The code reviewer raised three further findings, and QA reproduced each against develop `db55d1657`. All three behave identically there, so they are pre-existing: one is filed as bug.25, and the other two are routed to `recommendations.future`.

**Overall Assessment**: PASS (no open findings)
**Deployment Recommendation**: READY

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T347-CR-301: flow node against a property admitted | ✅ FIXED | Must-refuse rows on 3 paths. With the token grammar restored, 3 tests go red. |
| T347-CR-302: properties-only marker hid an indented file | ✅ FIXED | Pipeline test. With the in-loop skip restored, it goes red. |
| T347-CR-303: CHANGELOG pipeline-path sentence | ✅ FIXED | Sentence scoped to ci and finalise |
| T347-CR-304: NBSP anchor refused | ✅ FIXED (deliberate refusal, documented) | Allow-list; refused rows in tests |

### Review Methodology

Direct tools. The code review was scoped to the cycle-3 fix diff (`52377ac02..HEAD`, 155 lines) and run by one Explore subagent (`duration_ms` 282889). The reviewer ran about 45 probe inputs against HEAD, develop and PyYAML `safe_load_all`, timed the regex up to 1e6 characters, and ran the three changed test files (240/240).

Re-review scope: the cycle-3 fix diff.

---

## Findings This Cycle — all pre-existing

| Reviewer finding | QA reproduction | Routing |
| --- | --- | --- |
| CR-1 (medium/medium): `a: 1` / `--- !!map` / an indented `pipeline:` gives batched | develop: batched for both the bare `---` and the `--- !!map` form. HEAD: the same. | Pre-existing → **bug.25** |
| CR-2 (low/high): `--- &a &b` and `--- !!map !!map` are read | develop: `--- &a &b` reads eager. HEAD: the same. | Pre-existing → `recommendations.future` |
| CR-3 (cleanup): `significantLines` keeps a properties-only marker that `writtenKeys` drops | Per the reviewer, develop is identical and both directions refuse rather than default | Pre-existing → `recommendations.future` |

None of the three is a shape this branch moved from refused to defaults, which is the task's risk. CR-1 is the one silent-default case. It needs a second document indented whole after a mid-file marker, and it behaves the same with a bare `---` on develop.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| F1: every ❌ row refused | PASS | Must-refuse tables on 3 paths |
| F2: bare `---`, `...`, `--- # comment` read as today | PASS | Controls |
| F3: `1. <!-- c` closed with decision | PASS | bug.24 |
| Q1–Q3 | PASS | ci:fast 9633/0 at 418d7e18c |
| M1: corpus, no changed answer | PASS | No tracked YAML carries a changed shape |
| M2: CHANGELOG names spelling and migration | PASS | Entry states the refusal, the allow-list and the migration |
| M3: configuration.md lists the row | PASS | Present |

Criteria drift: clean.

---

## NFR Assessment

| NFR | Status | Basis |
| --- | --- | --- |
| Security | PASS | measured, 45 probes, 0 escaped |
| Performance | PASS | linear |
| Reliability | PASS | |
| Maintainability | PASS | |

---

## Final Assessment

**Gate Status**: PASS · **Quality Score**: 100/100 · **Deployment**: READY. The loop exits to 5c.
