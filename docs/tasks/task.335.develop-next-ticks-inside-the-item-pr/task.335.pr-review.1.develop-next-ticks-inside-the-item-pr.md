# PR Review Report: PR #983 — task.335 develop-next ticks inside the item PR

**Reviewed:** 2026-11-30
**PR:** [#983](https://github.com/Gamaroff/agent-skills/pull/983) — `feature/task.335.develop-next-ticks-inside-the-item-pr` → `develop` (OPEN)
**Work item:** [`task.335.develop-next-ticks-inside-the-item-pr.md`](./task.335.develop-next-ticks-inside-the-item-pr.md) — resolved via `branch stem`
**Tracker:** [#970](https://github.com/Gamaroff/agent-skills/issues/970) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.335.implementation.1.develop-next-ticks-inside-the-item-pr-initial-run.md |
| Review report | ✅ | task.335.review.1.develop-next-ticks-inside-the-item-pr.md |
| QA reports | 4 | task.335.qa.1 to qa.4 |
| Gate | PASS | task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml (100) |
| DoD | ❌ | not yet — Step 5c runs before /finalise |
| Sprint review | ❌ | not yet — Step 5c runs before /finalise |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Scope

Conformance lens only (`--no-code`): the QA loop ran the code reviewer on every cycle. The 15 generated `*/references/*` copies were excluded from the diff; none is named in the work item's Files Summary, the PR body or a commit subject.

## Conformance Findings

```
[PC-1] trail · medium · confidence: high — docs/tasks/task.335.develop-next-ticks-inside-the-item-pr/task.335.implementation.1.develop-next-ticks-inside-the-item-pr-initial-run.md
  The QA Cycle 4 entry's Action and PR Review rows were outside the QA loop's closed value set, so a resume would not read gate 4 as having reached 5c.
  → Set Action to "Proceeding to 5c (PR conformance review)" and record the 5c verdict in PR Review. (Fixed in the working tree.)

[PC-2] consistency · low · confidence: high — docs/tasks/task.335.develop-next-ticks-inside-the-item-pr/task.335.develop-next-ticks-inside-the-item-pr.md:229
  The ticked Phase 3 checkbox said Step 3 writes merged: true and ticked: true on merge; since T335-CR-1, Step 3 writes merged: true alone and Step 4 (or Step 0.1) writes ticked: true.
  → Amend the checkbox. (Fixed in the working tree.)

[PC-3] consistency · low · confidence: low — pr_number
  The task frontmatter carries no pr_number although PR #983 is open.
  → No action before /finalise, which writes pr_number from its resolver.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 3 checked against `41d53c8e6eb6cfccf9f5907d10d19ff14a7559d5` (via `head-branch`) — all verified (1 ok, 2 no-line)

## Machine-Readable Findings

```yaml
reviewed_gate: task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml
findings:
  - id: PC-1
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.335.develop-next-ticks-inside-the-item-pr/task.335.implementation.1.develop-next-ticks-inside-the-item-pr-initial-run.md"
    anchor_check: no-line
    finding: "The QA Cycle 4 entry's Action and PR Review rows were outside the QA loop's closed value set, so a resume would not read gate 4 as having reached 5c."
    suggested_action: "Set Action to Proceeding to 5c (PR conformance review) and record the 5c verdict in PR Review."
  - id: PC-2
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.335.develop-next-ticks-inside-the-item-pr/task.335.develop-next-ticks-inside-the-item-pr.md:229"
    anchor_check: ok
    finding: "The ticked Phase 3 checkbox said Step 3 writes merged and ticked on merge; since T335-CR-1, Step 3 writes merged alone and Step 4 or Step 0.1 writes ticked."
    suggested_action: "Amend the checkbox to name Step 4's confirm block and Step 0.1's reconciliation as the writers of ticked."
  - id: PC-3
    category: consistency
    severity: low
    confidence: low
    ref: "pr_number"
    anchor_check: no-line
    finding: "The task frontmatter carries no pr_number although PR 983 is open."
    suggested_action: "Confirm that /finalise writes pr_number 983."
truncated_count: 0
```

## Recommended Actions

1. Commit the PC-1 and PC-2 fixes with the acceptance commit (Step 8).
2. Check that `/finalise` writes `pr_number: 983` (PC-3).
