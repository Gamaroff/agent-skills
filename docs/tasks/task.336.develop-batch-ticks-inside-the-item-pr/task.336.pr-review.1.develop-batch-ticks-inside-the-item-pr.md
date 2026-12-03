# PR Review Report: PR #1004 — feat(task.336): develop-batch ticks the roadmap inside each item's PR

**Reviewed:** 2026-12-03
**PR:** [#1004](https://github.com/Gamaroff/agent-skills/pull/1004) — `feature/task.336.develop-batch-ticks-inside-the-item-pr` → `develop` (OPEN)
**Work item:** [`task.336.develop-batch-ticks-inside-the-item-pr.md`](./task.336.develop-batch-ticks-inside-the-item-pr.md) — resolved via `branch stem`
**Tracker:** [#971](https://github.com/Gamaroff/agent-skills/issues/971) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.336.implementation.1.develop-batch-ticks-inside-the-item-pr-initial-run.md |
| Review report | ✅ | task.336.review.1.develop-batch-ticks-inside-the-item-pr.md |
| QA reports | 5 | task.336.qa.1 … qa.5 |
| Gate | PASS | task.336.gate.5.develop-batch-ticks-inside-the-item-pr.yml (95) |
| DoD | ❌ | not yet; this is Step 5c, before finalise |
| Sprint review | ❌ | not yet; this is Step 5c, before finalise |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

The traceability matrix was not produced. Only the conformance lens ran, and it reports the gaps below.

## Conformance Findings

```
[PC-2] consistency · medium · confidence: high — docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.develop-batch-ticks-inside-the-item-pr.md:312
  The task's QA Testing Results section still reports cycle 1 (FAIL, 80/100, gate.1, T336-CR-1). The latest gate is gate.5 (PASS, 95/100), and the document's own Change Log records that PASS.
  → Update QA Testing Results to gate.5 PASS 95/100, with links to qa.5 and gate.5 and CR-1 to CR-9 marked closed.

[PC-1] coverage · low · confidence: medium — docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.develop-batch-ticks-inside-the-item-pr.md:242
  The § 8 consumer test (`/develop-batch --dry-run` with `tickVia: in-task-pr` in a scratch config) is recorded as run nowhere: not in the implementation report, not in any QA report, and no test in the diff does it.
  → Run the dry run under a scratch in-task-pr config and record the result, or record why it was skipped.
```

## Code Review Findings

Skipped (`--no-code`). The code reviewer ran at every QA cycle with `code_review_blocking=true`, and cycle 5 reported no findings.

**Anchors:** 2 checked against `4a7db06651cfe0c4c19e7e2ce9b8d13b4fd5d0d1` (via `origin/feature/task.336.develop-batch-ticks-inside-the-item-pr`). See the `anchor_check` values below.

## Machine-Readable Findings

```yaml
reviewed_gate: task.336.gate.5.develop-batch-ticks-inside-the-item-pr.yml
findings:
  - id: PC-2
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.develop-batch-ticks-inside-the-item-pr.md:312"
    anchor_check: ok
    finding: "The task's QA Testing Results section still reports the cycle-1 FAIL (80/100, gate.1), while the latest gate is gate.5 PASS 95/100."
    suggested_action: "Update QA Testing Results to gate.5 PASS 95/100 with links to qa.5 and gate.5 and CR-1 to CR-9 closed."
  - id: PC-1
    category: coverage
    severity: low
    confidence: medium
    ref: "docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.develop-batch-ticks-inside-the-item-pr.md:242"
    anchor_check: ok
    finding: "The section 8 consumer test, a develop-batch dry run with tickVia in-task-pr in a scratch config, is not recorded as run anywhere."
    suggested_action: "Run the dry run under a scratch in-task-pr config and record the result, or record why it was skipped."
truncated_count: 0
```

## Recommended Actions

1. PC-1: run the § 8 dry run and record it. It is a read-only command.
2. PC-2: bring the task's QA Testing Results section up to gate.5.
