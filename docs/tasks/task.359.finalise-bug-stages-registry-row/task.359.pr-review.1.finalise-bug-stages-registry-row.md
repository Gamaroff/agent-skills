# PR Review Report: PR #1050 — finalise --bug stages the bug registry row

**Reviewed:** 2026-12-08
**PR:** [#1050](https://github.com/Gamaroff/agent-skills/pull/1050) — `feature/task.359.finalise-bug-stages-registry-row` → `develop` (OPEN)
**Work item:** [`task.359.finalise-bug-stages-registry-row.md`](./task.359.finalise-bug-stages-registry-row.md) — resolved via `branch stem`
**Tracker:** [#1049](https://github.com/Gamaroff/agent-skills/issues/1049) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.359.implementation.1.finalise-bug-stages-registry-row-initial-run.md |
| Review report | ✅ | task.359.review.1.finalise-bug-stages-registry-row.md |
| QA reports | 5 | task.359.qa.1–5.finalise-bug-stages-registry-row.md |
| Gate | PASS | task.359.gate.5.finalise-bug-stages-registry-row.yml (95) |
| DoD | ❌ | not yet — /finalise runs next (expected while OPEN) |
| Sprint review | ❌ | not yet — /finalise runs next (expected while OPEN) |
| Open bugs | 0 | — |
| Handover | ❌ | none (not required) |

## Acceptance Criteria Traceability

Evaluated by the conformance lens against the diff. It raised no coverage finding: every success criterion is met by the 7.4 block, the 6a `BUG_REG` gate and the executed cases in `shared/resources/tests/finalise-6a-registry-staging.test.mjs`.

## Conformance Findings

```
[PC-1] consistency · medium · confidence: high — docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.finalise-bug-stages-registry-row.md:frontmatter pr_number
  The task frontmatter has no pr_number field, although the implementation report records PR #1050 and sibling tasks 350-357 carry pr_number (7 of 8).
  → Add pr_number: 1050 to the task document's frontmatter.

[PC-2] consistency · low · confidence: low — docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.finalise-bug-stages-registry-row.md:272
  All section 9 Success Criteria checkboxes are unticked while every Phase checkbox is ticked and gate 5 is PASS.
  → Tick each criterion against its QA evidence before /finalise, or confirm /finalise ticks them.
```

## Code Review Findings

Skipped (`--no-code`). The QA loop ran the code reviewer in every cycle, with `code_review_blocking=true`.

**Anchors:** 2 checked against `68c9d721f003` (via `head-branch`) — PC-1 `no-line` (its ref is a frontmatter field, not a line; the lens did not re-emit it, so it is recorded verbatim), PC-2 `unchecked-text`.

Diff scope: `*/references/*` was excluded (generated bundle copies). The work item names none of them.

## Machine-Readable Findings

```yaml
reviewed_gate: task.359.gate.5.finalise-bug-stages-registry-row.yml
findings:
  - id: PC-1
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.finalise-bug-stages-registry-row.md:frontmatter pr_number"
    anchor_check: no-line
    finding: "The task frontmatter has no pr_number field, although the implementation report records PR #1050 and sibling tasks carry it."
    suggested_action: "Add pr_number: 1050 to the task document's frontmatter."
  - id: PC-2
    category: consistency
    severity: low
    confidence: low
    ref: "docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.finalise-bug-stages-registry-row.md:272"
    anchor_check: unchecked-text
    finding: "All section 9 Success Criteria checkboxes are unticked while every Phase checkbox is ticked and gate 5 is PASS."
    suggested_action: "Tick each criterion against its QA evidence before /finalise, or confirm /finalise ticks them."
truncated_count: 0
```

## Recommended Actions

1. Add `pr_number: 1050` to the task frontmatter (documentation only; it rides the acceptance commit).
2. Let /finalise evaluate section 9 against the evidence.
