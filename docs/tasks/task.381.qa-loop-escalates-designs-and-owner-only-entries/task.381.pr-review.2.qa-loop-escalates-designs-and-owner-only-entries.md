# PR Review Report: PR #1118 — the QA loop escalates designs and owner-only entries

**Reviewed:** 2026-12-30
**PR:** [#1118](https://github.com/Gamaroff/agent-skills/pull/1118) — `feature/task.381.qa-loop-escalates-designs-and-owner-only-entries` → `develop` (OPEN)
**Work item:** [`task.381.qa-loop-escalates-designs-and-owner-only-entries.md`](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md) — resolved via `branch stem`
**Tracker:** [#1096](https://github.com/Gamaroff/agent-skills/issues/1096) — OPEN
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.381.implementation.1.…` |
| Review report | ✅ | `task.381.review.1.…` |
| QA reports | 5 | `task.381.qa.1.…` to `qa.5` |
| Gate | PASS | `task.381.gate.5.…` (100) |
| DoD | ❌ | not yet written; `/finalise` follows |
| Sprint review | ❌ | not yet written |
| Open bugs | 0 | bugs 1–5 closed |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

Criteria 1–16 are graded in gate 5. The findings of review 1 are fixed.

## Conformance Findings

```
[PC-1] consistency · low · confidence: high — task.381.…md
  The frontmatter has no pr_number.
  → Add pr_number: 1118.

[PC-2] consistency · low · confidence: high — task.381.…md:378
  The QA section reports one follow-up; gate 5 lists six.
  → Point to gate 5 recommendations.future.

[PC-3] scope · low · confidence: high — task.381.…md:327
  Section 10 and the shipped restore rule differ, and the summary does not say so.
  → Add it to the list of differences.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 3 checked against the pushed head (via `origin head branch`) — see the machine-readable block

## Machine-Readable Findings

```yaml
reviewed_gate: task.381.gate.5.qa-loop-escalates-designs-and-owner-only-entries.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.381.qa-loop-escalates-designs-and-owner-only-entries/task.381.qa-loop-escalates-designs-and-owner-only-entries.md"
    anchor_check: no-line
    finding: "The work item frontmatter has no pr_number field."
    suggested_action: "Add pr_number: 1118."
  - id: PC-2
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.381.qa-loop-escalates-designs-and-owner-only-entries/task.381.qa-loop-escalates-designs-and-owner-only-entries.md:378"
    anchor_check: ok
    finding: "The QA section reports one follow-up while gate 5 lists six."
    suggested_action: "Point to gate 5 recommendations.future."
  - id: PC-3
    category: scope
    severity: low
    confidence: high
    ref: "docs/tasks/task.381.qa-loop-escalates-designs-and-owner-only-entries/task.381.qa-loop-escalates-designs-and-owner-only-entries.md:327"
    anchor_check: no-line
    finding: "Section 10 says both new halt reasons take the restore-here bullet, but the change defers their restore."
    suggested_action: "Add the deferred restore to the list of differences."
truncated_count: 0
```

## Recommended Actions

1. Add `pr_number`, point to the follow-ups, and record the difference (PC-1 to PC-3).
