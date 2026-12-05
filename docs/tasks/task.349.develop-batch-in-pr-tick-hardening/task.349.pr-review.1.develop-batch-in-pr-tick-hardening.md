# PR Review Report: PR #1031 — fix(task.349): harden develop-batch in-PR tick against task 336's QA advisories

**Reviewed:** 2026-12-05
**PR:** [#1031](https://github.com/Gamaroff/agent-skills/pull/1031) — `feature/task.349.develop-batch-in-pr-tick-hardening` → `develop` (OPEN)
**Work item:** [`task.349.develop-batch-in-pr-tick-hardening.md`](./task.349.develop-batch-in-pr-tick-hardening.md) — resolved via `branch stem`
**Tracker:** GitHub issue #1006 — OPEN
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact              | Status | Detail                                                                                                       |
| --------------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| Implementation report | ✅     | task.349.implementation.1.develop-batch-in-pr-tick-hardening-initial-run.md                                  |
| Review report         | ✅     | task.349.review.1.develop-batch-in-pr-tick-hardening.md                                                      |
| QA reports            | 1      | task.349.qa.1.develop-batch-in-pr-tick-hardening.md                                                          |
| Gate                  | PASS   | task.349.gate.1.develop-batch-in-pr-tick-hardening.yml (100); QA Cycle 1 entry reads `Proceeding to 5c`      |
| DoD                   | ❌     | not yet written: the task is `ready-for-review` and Step 7 writes it, so this is expected                    |
| Sprint review         | ❌     | not yet written, same reason                                                                                 |
| Open bugs             | 0      | none                                                                                                         |
| Handover              | ❌     | none exists                                                                                                  |

## Acceptance Criteria Traceability

The conformance lens read the success criteria F1 to F3, P1, Q1, Q2 and M1 against the diff and found each met. QA gate 1 holds the same evidence: F1 by the widened CR-4 test, F2 and F3 by the CR-2 and CR-3 block tests (each mutation-proved), P1 by the diff adding jq reads only, M1 by the CHANGELOG entry citing `(task 349)`.

## Conformance Findings

[PC-1] consistency · low · confidence: high — docs/tasks/task.349.develop-batch-in-pr-tick-hardening/task.349.develop-batch-in-pr-tick-hardening.md
  The frontmatter has no pr_number field, while the work item is now tied to PR #1031.
  → Add pr_number: 1031 to the task frontmatter.

[PC-2] consistency · low · confidence: medium — CHANGELOG.md
  The CHANGELOG entry names Steps 0.1, 3.1a, 3.3 and 3.5, and the reviewer read the last write as sitting in Step 5.
  → Correct the CHANGELOG step reference to match the actual step, or record why Step 3.5 is named.

Reviewer's note on PC-2: the block it doubts is headed `develop-batch Step 3.5, in-task-pr` in `skills/develop-batch/SKILL.md`, and the task's tests are named after the same step, so the CHANGELOG wording follows the SKILL. PC-1 is the usual state before `/finalise`, which records `pr_number` on acceptance.

## Code Review Findings

Skipped (`--no-code`): the QA step already ran the code reviewer over this diff.

**Anchors:** 2 checked against `a287625ae6828f27b50f1257e9f631b54c8eee48` (via `head-branch`) — both are file-level references with no line (`no-line`, clean).

## Machine-Readable Findings

```yaml
reviewed_gate: task.349.gate.1.develop-batch-in-pr-tick-hardening.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.349.develop-batch-in-pr-tick-hardening/task.349.develop-batch-in-pr-tick-hardening.md"
    anchor_check: no-line
    finding: "The frontmatter has no pr_number field, while the work item is now tied to PR #1031."
    suggested_action: "Add pr_number: 1031 to the task frontmatter."
  - id: PC-2
    category: consistency
    severity: low
    confidence: medium
    ref: "CHANGELOG.md"
    fix_path: "docs/tasks/task.349.develop-batch-in-pr-tick-hardening/task.349.develop-batch-in-pr-tick-hardening.md"
    anchor_check: no-line
    finding: "The CHANGELOG entry names Steps 0.1, 3.1a, 3.3 and 3.5, and the reviewer read the last write as sitting in Step 5."
    suggested_action: "Correct the CHANGELOG step reference to match the actual step, or record why Step 3.5 is named."
truncated_count: 0
```

## Recommended Actions

1. Nothing blocks. `/finalise` records `pr_number: 1031` on acceptance (PC-1).
2. PC-2 needs no change: the CHANGELOG matches the SKILL's own step name.
