# PR Review Report: PR #1061 — feat(task.363): run the test suites on a Google Colab VM with test:colab

**Reviewed:** 2026-12-11
**PR:** [#1061](https://github.com/Gamaroff/agent-skills/pull/1061) — `feature/task.363.colab-headless-test-and-agent-offload` → `develop` (OPEN)
**Work item:** [`task.363.colab-headless-test-and-agent-offload.md`](./task.363.colab-headless-test-and-agent-offload.md) — resolved via `branch-stem`
**Tracker:** [#1056](https://github.com/Gamaroff/agent-skills/issues/1056) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.363.implementation.1.colab-headless-test-and-agent-offload-initial-run.md` |
| Review report | ✅ | `task.363.review.1.…md`, `task.363.review.2.…md` |
| QA reports | 10 | `task.363.qa.1` to `task.363.qa.10` |
| Gate | PASS | `task.363.gate.10.colab-headless-test-and-agent-offload.yml` (100) |
| DoD | not due | The final check runs after this review |
| Sprint review | not due | As above |
| Open bugs | 0 | Bugs 1 to 7 are closed |
| Handover | none | |

## Acceptance Criteria Traceability

The criteria are mapped in QA reports 9 and 10. One of them, the first functional criterion, rests on a live run of older code (PC-1). The five findings of PR review 1 are answered.

## Conformance Findings

```
[PC-1] coverage · medium · confidence: medium — docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md:418
  The criterion that a plain run stops its VM is ticked on live runs that stopped it by session name
  (be573dc61). Since QA cycle 4 the runner stops it by endpoint, and no record shows that call against real
  Colab. The summary says only in general terms that later fixes were tested without Colab.
  → With the owner's approval, make one short live plain run on this head and record that the VM was stopped,
    or say beside the criterion that the stop by endpoint has not been tried on Colab.

[PC-2] consistency · low · confidence: high — docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md:158
  Lines 125, 158 and 159 still say that the VM is stopped, and the stop command printed, by session name.
  → Say that the VM is stopped and named by its endpoint.

[PC-3] scope · low · confidence: high — docs/contributing/testing-remote.md
  The PR changes the LAN guide, but the task document does not list that file.
  → Add it to section 7, with the reason.
```

## Code Review Findings

Skipped (`--no-code`). QA cycle 10 reviewed the changes since gate 9.

**Anchors:** 3 checked against `ae0bee4c5bd0912e56df873322e10f0bbecd35eb` (via `head-branch`) — all exist; the cited lines were read by hand and hold what the findings say

## Machine-Readable Findings

```yaml
reviewed_gate: task.363.gate.10.colab-headless-test-and-agent-offload.yml
findings:
  - id: PC-1
    category: coverage
    severity: medium
    confidence: medium
    ref: "docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md:418"
    anchor_check: unchecked-text
    finding: "The criterion that a plain run stops its VM rests on live runs that stopped it by session name, but the runner now stops it by endpoint, which no record shows against real Colab."
    suggested_action: "With the owner's approval, make one short live plain run on this head and record the stop, or say beside the criterion that the stop by endpoint has not been tried on Colab."
  - id: PC-2
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md:158"
    anchor_check: unchecked-text
    finding: "Lines 125, 158 and 159 still say that the VM is stopped, and the stop command printed, by session name."
    suggested_action: "Say that the VM is stopped and named by its endpoint."
  - id: PC-3
    category: scope
    severity: low
    confidence: high
    ref: "docs/contributing/testing-remote.md"
    fix_path: "docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md"
    anchor_check: no-line
    finding: "The PR changes the LAN guide, but the task document does not list that file."
    suggested_action: "Add the file to section 7 with the reason."
truncated_count: 0
```

## Recommended Actions

1. Make one short live plain run on this head, with the owner's approval, and record the stop (PC-1).
2. Correct the lifecycle section and the file list of the task document (PC-2, PC-3).
