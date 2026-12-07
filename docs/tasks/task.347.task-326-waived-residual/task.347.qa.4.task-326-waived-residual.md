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
| M1: corpus, no changed answer | PASS | No tracked YAML carries a changed shape; re-run at `56549f2d6`: 1374 files, 0 changed (below) |
| M2: CHANGELOG names spelling and migration | PASS | Entry states the refusal, the allow-list and the migration |
| M3: configuration.md lists the row | PASS | Present |

Criteria drift: clean.

### Records added at /finalise (dod.1)

The DoD AC check found two records missing for the code that cycles 2 and 3 added. Both were measured at `56549f2d6` (the head under acceptance) and are recorded here.

**Q1, red runs for the T347-CR-201 tests.** The cycle-1 engine (`git show e2b9de60b:shared/resources/ci-tree-equivalence.js`, before the cycle-2 admission) was put in a scratch worktree of `56549f2d6`. The two CR-201 tests were then run there with `node --test --test-name-pattern='T347-CR-201' shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/push-policy.test.mjs`. Both are red with exit 1:

```
✖ a --- row carrying only node properties tags the mapping below it and is read, as on develop (T347-CR-201)
✖ config: a --- row carrying only node properties tags the mapping below it and is read, as on develop (T347-CR-201)
  Error: skills-config.yaml has a document marker with content on its row ("--- !!map"): it is not read here; put the content on its own lines under a bare ---
```

The same command at `56549f2d6` with the shipped engine passes (`ℹ pass 2`, `ℹ fail 0`, exit 0). The CR-301/302 rows are recorded red above (cycle 4).

**M1, corpus comparison re-run after cycles 2–3.** Every YAML file tracked at `56549f2d6` (1374 files) was run through `parseConfig` and `parsePipelineConfig` twice: once with develop's engine (`db55d1657`) and once with the head's engine. The script is cycle 1's `corpus347.cjs`, with the engine root and the corpus root passed separately. Result: **1374 compared, 0 changed answers.** Cycle 1's count was 1370 files, 0 changed, on the cycle-1 engine.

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
