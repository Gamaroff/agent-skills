# PR Review Report: PR #1118 — the QA loop escalates designs and owner-only entries

**Reviewed:** 2026-12-30
**PR:** [#1118](https://github.com/Gamaroff/agent-skills/pull/1118) — `feature/task.381.qa-loop-escalates-designs-and-owner-only-entries` → `develop` (OPEN)
**Work item:** [`task.381.qa-loop-escalates-designs-and-owner-only-entries.md`](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md) — resolved via `branch stem`
**Tracker:** [#1096](https://github.com/Gamaroff/agent-skills/issues/1096) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.381.implementation.1.…` |
| Review report | ✅ | `task.381.review.1.…` |
| QA reports | 4 | `task.381.qa.1.…` to `qa.4` |
| Gate | PASS | `task.381.gate.4.…` (100) |
| DoD | ❌ | not yet written; `/finalise` follows |
| Sprint review | ❌ | not yet written |
| Open bugs | 0 | bugs 1–5 closed |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

Criteria 1–16 are graded in gate 4. The review found one promised test case missing (PC-1).

## Conformance Findings

```
[PC-1] coverage · low · confidence: high — shared/resources/advance-pipeline-lock.test.sh
  Section 8 promises a case for --restore keeping qa_phase 5a under an owner-decision halt; there is none.
  → Add the case.

[PC-2] trail · medium · confidence: high — task.381.implementation.1.…:153 ⚠️ unverified anchor (out-of-range)
  The cycle 4 Action row is outside the closed value set.
  → Rewrite it as "Proceeding to 5c (PR conformance review)".

[PC-3] consistency · low · confidence: high — task.381.…md:19
  The body status disagrees with the frontmatter.
  → Update the body line.

[PC-4] scope · low · confidence: high — shared/resources/owner-change-since-gate.sh:1
  The extracted script is named only in the Change Log.
  → Add it to section 7 and to the differences from the plan.
```

PC-2's anchor reads `out-of-range` because it is checked against the pushed head, and the implementation report's later lines are not committed until Step 8.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 4 checked against `6c890a1c25c8c077af28f6bcbee77e214f518170` (via `origin head branch`) — 1 unverified (1 out-of-range)

## Machine-Readable Findings

```yaml
reviewed_gate: task.381.gate.4.qa-loop-escalates-designs-and-owner-only-entries.yml
findings:
  - id: PC-1
    category: coverage
    severity: low
    confidence: high
    ref: "shared/resources/advance-pipeline-lock.test.sh"
    anchor_check: no-line
    finding: "Section 8 of the task promises a restore case for an owner-decision halt, and the test file has none."
    suggested_action: "Add the promised restore case."
  - id: PC-2
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.381.qa-loop-escalates-designs-and-owner-only-entries/task.381.implementation.1.qa-loop-escalates-designs-and-owner-only-entries-initial-run.md:153"
    anchor_check: out-of-range
    finding: "The QA Cycle 4 Action row is outside the closed value set."
    suggested_action: "Rewrite the row as Proceeding to 5c (PR conformance review)."
  - id: PC-3
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.381.qa-loop-escalates-designs-and-owner-only-entries/task.381.qa-loop-escalates-designs-and-owner-only-entries.md:19"
    anchor_check: ok
    finding: "The body status says Ready for Development while the frontmatter says ready-for-review."
    suggested_action: "Update the body status line."
  - id: PC-4
    category: scope
    severity: low
    confidence: high
    ref: "shared/resources/owner-change-since-gate.sh:1"
    fix_path: "docs/tasks/task.381.qa-loop-escalates-designs-and-owner-only-entries/task.381.qa-loop-escalates-designs-and-owner-only-entries.md"
    anchor_check: unchecked-text
    finding: "The script extracted in qa-fix cycle 1 is named only in the Change Log."
    suggested_action: "Add the script to section 7 and to the differences from the plan."
truncated_count: 0
```

## Recommended Actions

1. Add the missing restore test case (PC-1).
2. Correct the cycle 4 Action row (PC-2).
3. Align the body status and section 7 of the task (PC-3, PC-4).
