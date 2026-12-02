# QA Report: Task 348 - roadmap-tick writes to a newest-first Change Log and a numbered table

**Task**: [Link to task document](./task.348.roadmap-tick-newest-first-change-log.md)
**Gate File**: [task.348.gate.6.roadmap-tick-newest-first-change-log.yml](./task.348.gate.6.roadmap-tick-newest-first-change-log.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: FAIL

---

## Executive Summary

Cycle 6 is the gate the owner added to the budget. It re-reviews qa-fix cycle 5 (`fc3547723`).
T348-QA-10 and the six criteria-approval findings are resolved. The T348-QA-10 fix, though, decides
"not front matter" from a content deny-list, and that regresses real YAML front matter. An indented
`|` line in a block scalar makes the front matter scanned again, so its fence hides every table
(T348-QA-17, HIGH). A `# Changelog` YAML comment counts as a Change Log heading (T348-QA-18,
MEDIUM). Both were reproduced against `dc8e34e0f` as the control.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED. The extended budget (6 gates, 5 fixes) is exhausted.

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T348-QA-10 (leading rule read as front matter) | medium | ✅ FIXED | Fixture 20; `changeLogTables` on the ruled file gives lines 2 and 10 (was 10). |
| T348-QA-11..16 (criteria without approver) | medium | ✅ FIXED | `criteria-drift.js`: 6 reworded, all `approved: true`. |

---

## Testing Scope

### Review Methodology

Re-review, direct tools, plus one Explore diff reviewer (71580 ms, `duration_ms`).

Re-review scope: files changed since gate 5 (head dc8e34e0f6d6; 12 files) — default.

Diff review: code review.

CI on fc3547723282: pending

Step 4b: not applicable. No `SKILL.md` or `shared/resources/*.md` changed this cycle.

---

## New Findings This Cycle

- **[high]** `shared/resources/roadmap-tick.js:250` — T348-QA-17: an indented `|` line inside YAML
  front matter un-skips the block, so a fence inside it hides every table.
- **[medium]** `shared/resources/roadmap-tick.js:250` — T348-QA-18: a `#` YAML comment in front
  matter counts as a Change Log heading.
- **[low]** `shared/resources/tests/roadmap-tick.test.mjs:1985` — CR-3: fixture 20's YAML control
  holds neither `|` nor `#`, so it cannot catch either finding. Advisory.

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: block-scalar `|` line brings back the T348-QA-9 shape (T348-QA-17)**
- **Severity**: HIGH
- **Bug Report**: [task.348.bug.3.front-matter-deny-list-regresses-yaml.md](./task.348.bug.3.front-matter-deny-list-regresses-yaml.md)
- **Observation** (`changeLogTables`, heading line numbers):

  ```text
  case                                    HEAD (fc3547723)   control (dc8e34e0f)
  ---, notes: |, "  | a | b |", "  ```"   none               7
  ---, # Changelog, title: T              2,6                6
  plain YAML (title: T)                   5                  5
  T348-QA-10 ruled file                   2,10               10
  ```

- **Impact**: a history file whose front matter holds a block scalar with a `|`-leading line and
  a fence ticks nothing (`no-change-log`), or, with a number, picks a different table.
- **Recommendation**: decide front matter by YAML shape. The block counts only when every
  non-blank line is a comment, an indented continuation, a list item or a `key:`. This is the
  allow-list move the deny-list history of this task points at (obs #276).

### MEDIUM Severity Issues (1)

**Issue: YAML comment counted as a heading (T348-QA-18)**: same bug report, same remedy.

**Total Issues**: HIGH: 1, MEDIUM: 1, LOW: 0 (CR-3 advisory)

---

## NFR Assessment

### Performance — PASS

### Reliability — FAIL
T348-QA-17.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 16 (record `task.348.qa.6.security.run.json`), escaped 0, verdict `engages`.

### Maintainability — PASS

---

## Code Review

**Correctness bugs (2):**
- [high/high] `shared/resources/roadmap-tick.js:250` — CR-1. Promoted as T348-QA-17 (reproduced by QA).
- [medium/high] `shared/resources/roadmap-tick.js:250` — CR-2. Promoted as T348-QA-18 (reproduced by QA).

**Cleanups / tests (1):**
- `shared/resources/tests/roadmap-tick.test.mjs:1985` — CR-3. The YAML control holds no `|` or `#`.

Mutation proof (qa-fix cycle 5):

```text
mutation-proven: fencedLines content check removed → fixture 20 red → covered
```

---

## Regression Testing

| Area | Result |
| --- | --- |
| Three roadmap-tick suites | PASS 117/117 |
| Fast gate run 6 | PASS, TEST_EXIT=0 |

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 50/100
**Deployment Recommendation**: BLOCKED
**Next Steps**: the budget is exhausted, so this goes to the owner for a decision.
