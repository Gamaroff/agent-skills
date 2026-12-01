# PR Review Report: PR #996 — fix(task.326): close task 320's accepted residual (T320-CR-601, 602, 603)

**Reviewed:** 2026-12-01
**PR:** [#996](https://github.com/Gamaroff/agent-skills/pull/996) — `feature/task.326.task-320-accepted-residual` → `develop` (OPEN)
**Work item:** [`task.326.task-320-accepted-residual.md`](./task.326.task-320-accepted-residual.md) — resolved via `branch-stem`
**Tracker:** [#995](https://github.com/Gamaroff/agent-skills/issues/995) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.326.implementation.1.task-320-accepted-residual-initial-run.md |
| Review report | ✅ | task.326.review.1.task-320-accepted-residual.md |
| QA reports | 7 | task.326.qa.1 … qa.7 |
| Gate | WAIVED | task.326.gate.7.task-320-accepted-residual.yml (90) |
| DoD | ❌ (not yet due) | Written by `/finalise` |
| Sprint review | ❌ (not yet due) | Written by `/finalise` |
| Open bugs | 0 | — |
| Handover | ✅ none | — |

## Acceptance Criteria Traceability

Coverage was checked by the conformance lens. It found no coverage finding: every success criterion has a hunk and a test in the diff.

## Conformance Findings

```
[PC-1] consistency · medium · confidence: high — docs/tasks/task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md:133
  The work item says nothing else is breaking, and its ticked Phase 1 box still claims it tracks HTML blocks. But the narrowed contract reads a document with an HTML block whole, and so refuses some valid documents.
  → Rewrite the target architecture, the Phase 1 checkboxes and Breaking Changes to describe the narrowed cycle-3 contract and the over-refusal it accepts.

[PC-2] consistency · medium · confidence: high — docs/tasks/task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md:36
  The Overview deliverable and the ticked Phase 1 box still say an opener inside a list item reads as a closed comment. Amended criterion 2 and the diff instead read an opener on a list-item marker line as develop does.
  → Update the Overview deliverable and the Phase 1 checkbox to match amended criterion 2.

[PC-3] consistency · low · confidence: high — pr_number
  The work item frontmatter has no pr_number, although PR #996 is open for it.
  → Add pr_number: 996 to the task frontmatter.

[PC-4] consistency · low · confidence: medium — docs/tasks/task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md:311
  The last Change Log row records gate 7 as CONCERNS, but the gate reads WAIVED with an active waiver, and no row records that the residual was accepted.
  → Add a Change Log row recording the gate 7 waiver.
```

## Code Review Findings

Skipped (`--no-code`). The QA loop ran the code reviewer on every cycle.

**Anchors:** 4 were checked against `db38b6d23a65` (via `head-branch`). All are verified: 3 `ok` and 1 `no-line` (a frontmatter field).

## Machine-Readable Findings

```yaml
reviewed_gate: task.326.gate.7.task-320-accepted-residual.yml
findings:
  - id: PC-1
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md:133"
    anchor_check: ok
    finding: "The work item says nothing else is breaking and its ticked Phase 1 box still claims HTML-block tracking, but the narrowed contract reads a document with an HTML block whole and refuses some valid documents."
    suggested_action: "Rewrite the target architecture, the Phase 1 checkboxes and Breaking Changes to describe the narrowed cycle-3 contract and its accepted over-refusal."
  - id: PC-2
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md:36"
    anchor_check: ok
    finding: "The Overview deliverable and the ticked Phase 1 box still say an opener inside a list item reads as a closed comment, but amended criterion 2 and the diff read one on a list-item marker line as develop does."
    suggested_action: "Update the Overview deliverable and the Phase 1 checkbox to match amended criterion 2."
  - id: PC-3
    category: consistency
    severity: low
    confidence: high
    ref: "pr_number"
    anchor_check: no-line
    finding: "The work item frontmatter has no pr_number although PR #996 is open for it."
    suggested_action: "Add pr_number: 996 to the task frontmatter."
  - id: PC-4
    category: consistency
    severity: low
    confidence: medium
    ref: "docs/tasks/task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md:311"
    anchor_check: ok
    finding: "The last Change Log row records gate 7 as CONCERNS, but the gate reads WAIVED with an active waiver, and no row records the accepted residual."
    suggested_action: "Add a Change Log row recording the gate 7 waiver."
truncated_count: 0
```

## Recommended Actions

1. Bring the task document's Overview, target architecture, Phase 1 checkboxes and Breaking Changes into line with the narrowed contract and amended criterion 2 (PC-1, PC-2).
2. Add `pr_number: 996` and a Change Log row for the gate 7 waiver (PC-3, PC-4).
