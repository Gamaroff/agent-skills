# PR Review Report: PR #979 — feat(task.324): CODE_PATTERNS exclusions and a guard for the docs-only CI skip

**Reviewed:** 2026-11-30
**PR:** [#979](https://github.com/Gamaroff/agent-skills/pull/979) — `feature/task.324.ci-skip-exclusions-and-guard` → `develop` (OPEN)
**Work item:** [`task.324.ci-skip-exclusions-and-guard.md`](./task.324.ci-skip-exclusions-and-guard.md) — resolved via `branch-stem`
**Tracker:** [#945](https://github.com/Gamaroff/agent-skills/issues/945) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.324.implementation.1.ci-skip-exclusions-and-guard-initial-run.md |
| Review report | ✅ | task.324.review.1.ci-skip-exclusions-and-guard.md |
| QA reports | 9 | task.324.qa.1 to task.324.qa.9 |
| Gate | WAIVED | task.324.gate.9.ci-skip-exclusions-and-guard.yml (88); owner waiver for TASK-324-QA-27..29 |
| DoD | ❌ | not yet: the task is not finalised |
| Sprint review | ❌ | not yet: the task is not finalised |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

The conformance lens checked coverage against the diff. Its one coverage finding (PC-1) is about the document, not the code: the task's Expected outcome still states the claim from before the owner narrowed it.

## Conformance Findings

```
[PC-1] coverage · medium · confidence: medium — docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.ci-skip-exclusions-and-guard.md:42
  The Expected outcome still says any later edit that opens a way to merge untested code fails a check; the guard's claim was narrowed in cycle 7 to honest wiring mistakes, and §3 never mentions the limit.
  → Reword the Expected outcome to the narrowed claim and add a matching §3 bullet.

[PC-2] consistency · medium · confidence: high — pr_number
  The frontmatter has no pr_number, though PR #979 is open for this branch.
  → Add pr_number: 979.

[PC-3] consistency · low · confidence: high — docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.ci-skip-exclusions-and-guard.md:505
  The QA Testing Results still read CONCERNS, and the newest Change Log row ends at the gate-9 escalation, but gate 9 is now WAIVED.
  → Set the gate decision to WAIVED and add a Change Log row for the owner's acceptance.

[PC-4] consistency · low · confidence: low — CHANGELOG.md
  The [Unreleased] entry does not mention the narrowed claim or the Linux/macOS runner assumption.
  → Add one clause pointing at the runbook's "What the guard promises".
```

## Code Review Findings

Skipped (`--no-code`). The QA loop ran the code reviewer on every one of its 9 cycles.

**Anchors:** 4 checked against `7c249cccafc4a3420e9651782ca73d71f5e33241` (via `head-branch`); all verified (2 ok, 2 no-line)

## Machine-Readable Findings

```yaml
reviewed_gate: task.324.gate.9.ci-skip-exclusions-and-guard.yml
findings:
  - id: PC-1
    category: coverage
    severity: medium
    confidence: medium
    ref: "docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.ci-skip-exclusions-and-guard.md:42"
    anchor_check: ok
    finding: "The Expected outcome still states the guard's claim from before the owner narrowed it to honest wiring mistakes, and section 3 never mentions the limit."
    suggested_action: "Reword the Expected outcome to the narrowed claim and add a matching section 3 bullet."
  - id: PC-2
    category: consistency
    severity: medium
    confidence: high
    ref: "pr_number"
    anchor_check: no-line
    finding: "The frontmatter has no pr_number, though PR #979 is open for this branch."
    suggested_action: "Add pr_number 979 to the frontmatter."
  - id: PC-3
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.ci-skip-exclusions-and-guard.md:505"
    anchor_check: ok
    finding: "The QA Testing Results still read CONCERNS while gate 9 is WAIVED by the owner."
    suggested_action: "Set the gate decision to WAIVED and add a Change Log row for the acceptance."
  - id: PC-4
    category: consistency
    severity: low
    confidence: low
    ref: "CHANGELOG.md"
    anchor_check: no-line
    finding: "The Unreleased entry does not mention the narrowed claim or the runner assumption."
    suggested_action: "Add one clause pointing at the runbook's guard section."
truncated_count: 0
```

## Recommended Actions

1. Reword the task's Expected outcome and §3 to the narrowed claim (PC-1). All four fixes are edits to documents only.
2. Add `pr_number: 979` (PC-2), update the QA section to WAIVED (PC-3), and add the CHANGELOG clause (PC-4).
