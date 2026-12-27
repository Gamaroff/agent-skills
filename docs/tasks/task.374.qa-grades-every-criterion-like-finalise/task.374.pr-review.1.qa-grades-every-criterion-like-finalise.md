# PR Review Report: PR #1102 — feat(task.374): QA grades every criterion the way finalise does

**Reviewed:** 2026-12-26
**PR:** [#1102](https://github.com/Gamaroff/agent-skills/pull/1102) — `feature/task.374.qa-grades-every-criterion-like-finalise` → `develop` (OPEN)
**Work item:** [`task.374.qa-grades-every-criterion-like-finalise.md`](./task.374.qa-grades-every-criterion-like-finalise.md) — resolved via `branch stem`
**Tracker:** [#1094](https://github.com/Gamaroff/agent-skills/issues/1094) — OPEN
**Verdict:** ⚠️ CONCERNS

Scope: conformance lens only (`--no-code`). Generated `*/references/*` copies were left out of the diff.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.374.implementation.1 |
| Review report | ✅ | task.374.review.1 |
| QA reports | 5 | qa.1 to qa.5 |
| Gate | PASS | task.374.gate.5 (100) |
| DoD | ❌ | not written yet (before finalise) |
| Sprint review | ❌ | not written yet (before finalise) |
| Open bugs | 0 | bugs 1 to 6 closed |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

Criteria are numbered as in gate 5, which carries each one's code and test citation.

| Criterion | Evidence in diff | Status |
|---|---|---|
| 1–6, 12 (grade rules) | `shared/resources/criteria-grades.js` and its tests | ✅ met |
| 7 (`internal` reasons) | `shared/resources/internal-boundary.js` and its tests | ✅ met |
| 8 (read-back) | `shared/resources/qa-read-back.js` and its tests | ✅ met |
| 9, 10 (dispatch, finalise wiring) | step 5–6 loop doc, `skills/finalise/SKILL.md` | ✅ met |
| 11 (performance figure) | qa.5 performance record | ⚠️ partial (PC-1) |
| 13, 14 (mutation, validate) | qa.5 mutation and validate records | ✅ met |
| 15 (CI) | running on the PR head | ⚠️ pending |
| 16–19 (documentation) | skill docs, `CHANGELOG.md` | ✅ met |

## Conformance Findings

```
[PC-1] coverage · medium · confidence: medium — docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md:467
  The performance criterion requires `uptime` beside each of at least five runs, but the cycle-5 record gives five times and one load range.
  → Record the `uptime` output beside each run in the cycle-5 QA report.

[PC-3] trail · medium · confidence: high — docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.implementation.1.qa-grades-every-criterion-like-finalise-initial-run.md:191
  The QA Cycle 5 Action row is outside its fixed value set, and the entry has no PR Review or Loop exit row.
  → Use the template's Action value and add both rows.

[PC-2] coverage · low · confidence: high — docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md:313
  A ticked Phase 1 item says the SET_SIGNAL definition, command and count are in the QA report; no QA report or gate has them.
  → Add all three to the cycle-5 QA report.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 3 checked against `7b4cb23f0` (via `head-branch`) — all verified

## Machine-Readable Findings

```yaml
reviewed_gate: task.374.gate.5.qa-grades-every-criterion-like-finalise.yml
findings:
  - id: PC-1
    category: coverage
    severity: medium
    confidence: medium
    ref: "docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md:467"
    fix_path: "docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa.5.qa-grades-every-criterion-like-finalise.md"
    anchor_check: unchecked-text
    finding: "The performance criterion requires `uptime` beside each of at least five runs, but the cycle-5 record gives five times and only one load range."
    suggested_action: "Record the `uptime` output beside each run in the cycle-5 QA report, re-measuring if the per-run values were not kept."
  - id: PC-3
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.implementation.1.qa-grades-every-criterion-like-finalise-initial-run.md:191"
    anchor_check: unchecked-text
    finding: "The QA Cycle 5 Action row is outside its fixed value set, and the entry has no PR Review or Loop exit row."
    suggested_action: "Use the template's Action value and add the PR Review and Loop exit rows."
  - id: PC-2
    category: coverage
    severity: low
    confidence: high
    ref: "docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md:313"
    fix_path: "docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa.5.qa-grades-every-criterion-like-finalise.md"
    anchor_check: unchecked-text
    finding: "The ticked Phase 1 item says the SET_SIGNAL definition, command and count are recorded in the QA report, but no QA report or gate has them."
    suggested_action: "Add the SET_SIGNAL definition, the measuring command and its count to the cycle-5 QA report."
truncated_count: 0
```

## Recommended Actions

1. Record `uptime` beside each performance run (PC-1).
2. Record the SET_SIGNAL definition, command and count (PC-2).
