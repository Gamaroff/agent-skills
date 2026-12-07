# QA Report: Task 347 - Task 326's waived residual is closed (cycle 2)

**Task**: [task.347.task-326-waived-residual.md](./task.347.task-326-waived-residual.md)
**Gate File**: [task.347.gate.2.task-326-waived-residual.yml](./task.347.gate.2.task-326-waived-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2 was a refute pass over the whole branch. The cycle-1 fix holds. The refute pass found that the new rule refuses valid YAML that develop read correctly: a root tag or anchor alone on the marker row (`--- !!map`, `--- &root`) before a block mapping. It also found two inaccurate claims in the CHANGELOG and in QA report 1.

**Overall Assessment**: CONCERNS (1 MEDIUM, 2 LOW)
**Deployment Recommendation**: BLOCKED until T347-CR-201 is fixed

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T347-CR-101: finalise path untested and undocumented | ✅ FIXED | New test in `finalise-rerun-at-head.test.mjs`. Mutation-proven: rule disabled → that test red. `parseRerunList` probe: 15/15 cases scored correctly. CHANGELOG and configuration.md name the path. |

### Review Methodology

Direct tools. Diff review: code review, cycle 2 **refute pass** over the whole `origin/develop...HEAD` diff (1111 lines, 14 files), by one Explore subagent (`duration_ms` 111038). Step 4b: not applicable, because there is no runnable prose.

Re-review scope: unscoped — cycle 2 is always a full refute pass.

CI on e2b9de60b66d: pending

---

## New Findings This Cycle

- **[medium]** `shared/resources/ci-tree-equivalence.js:521`: `RE_MARKER_WITH_CONTENT` refuses node properties alone on the marker row. Fix: admit `!tag` / `&anchor` tokens (and a comment) after a marker, keep refusing flow collections and scalars, and add controls on all three paths. (T347-CR-201)
- **[low]** `CHANGELOG.md:50`: "developNext.mergeStrategy reads such a file as not stated, as before" is false. Fix: correct it. (T347-CR-202)
- **[low]** `CHANGELOG.md:47`: the example, alone in the file, was already refused at the CLI as "does not parse to a mapping". Fix: use the marker-then-key shape. (T347-CR-203)

### Reproduction (T347-CR-201)

Base engine `db55d1657` (scratch copy) against HEAD `e2b9de60b`:

| Input | develop | HEAD |
| --- | --- | --- |
| `--- !!map` / `ci:` block, `enabled: false` | `enabled: false` | refused (document marker) |
| `--- &root` / `ci:` block, `enabled: false` | `enabled: false` | refused |
| `--- !!map` / `pipeline:` block, `eager` | `eager` | refused |
| `--- \|` / `  text` (a scalar document) | `batched` | refused (the refusal is right here: the root is not a mapping) |

Control: `---` / `pipeline:` block reads `eager` on both. Corpus: no tracked YAML has the shape (1370 files, 0 changed at cycle 1). This is a new over-refusal, not a pre-existing one, and it falls in the task's own named Medium risk.

### Correction to QA report 1

QA report 1 says "`statedMergeStrategy` (developNext) returns `null` before and after, so nothing changed there". That is wrong. Reading the source shows that for `--- x` followed by a `developNext` block it returned `"merge"` on base, and at HEAD the `writtenKeys` throw is swallowed by its `catch` (`ci-tree-equivalence.js:763`). The function is not exported. Its only caller, `runPushPolicy` (`:1597`), runs after `parseConfig` and `parsePipelineConfig`, which now exit 2 first. So the CLI-visible change is a refusal, not a silent null.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| F1: every ❌ row refused | PASS | Tests; 45 probe cases |
| F2: bare `---`, `...`, `--- # comment` read as today | PASS | Controls on 3 paths |
| F3: `1. <!-- c` closed with decision | PASS | QA report 1; bug.24 |
| Q1–Q3 | PASS | Red runs (QA report 1); ci:fast 9631/0 |
| M1: corpus, no changed answer | PASS | 1370 files, 0 changed |
| M2: CHANGELOG names spelling and migration | CONCERNS | Present, but two sentences are inaccurate (T347-CR-202, -203) |
| M3: configuration.md lists the row | PASS | Present |

Risk § 10 Medium 1 ("Refusing a legitimate marker row"): **realised**, T347-CR-201.

Criteria drift: clean.

---

## NFR Assessment

### Security — PASS
- **Evidence**: measured. **Probes executed**: 45 (escaped 0). The cases are in `task.347.qa.1.security.cases-pipeline.json` and `task.347.qa.2.security.cases-finalise.json`, and the record is `task.347.qa.2.security.run.json`.

### Reliability — CONCERNS
T347-CR-201: valid YAML is refused. It fails closed, with a message.

### Performance — PASS · Maintainability — PASS

---

## Code Review

**Correctness bugs (3):**
- [medium/high] `shared/resources/ci-tree-equivalence.js:521`: refuses `--- !!map` / `--- &a`, which develop read correctly. Reproduced, promoted to T347-CR-201.
- [low/high] `CHANGELOG.md:50`: the developNext "as before" claim is false. Promoted to T347-CR-202.
- [low/high] `CHANGELOG.md:47`: the example, alone in the file, was already refused. Promoted to T347-CR-203.

**Cleanups (1):**
- `task.347.task-326-waived-residual.md:83`: the `reader()` anchor `:1180` is wrong at every commit. It is routed to `recommendations.future`.

---

## Final Assessment

**Gate Status**: CONCERNS · **Quality Score**: 90/100 · **Deployment**: BLOCKED until T347-CR-201 is fixed.
