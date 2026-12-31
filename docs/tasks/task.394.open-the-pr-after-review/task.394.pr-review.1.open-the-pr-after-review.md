# PR Review Report: PR #1120 — Task 394: pipelines can open the PR after the review loop

**Reviewed:** 2026-12-31
**PR:** [#1120](https://github.com/Gamaroff/agent-skills/pull/1120) — `feature/task.394.open-the-pr-after-review` → `develop` (open)
**Work item:** [`task.394.open-the-pr-after-review.md`](./task.394.open-the-pr-after-review.md) — resolved via `branch stem`
**Tracker:** [#1119](https://github.com/Gamaroff/agent-skills/issues/1119) — open
**Verdict:** ⚠️ CONCERNS

**Scope:** conformance lens only (`--no-code`; the code reviewer ran in QA). The generated `references/` bundle copies are excluded from the diff; the two hand-written ones under `skills/develop-bug/references/` are included.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.394.implementation.1.open-the-pr-after-review-initial-run.md` |
| Review report | ✅ | `task.394.review.1.open-the-pr-after-review.md` |
| QA reports | 5 | `task.394.qa.1` to `qa.5` |
| Gate | WAIVED | `task.394.gate.5.open-the-pr-after-review.yml` (100), two low findings accepted by the owner |
| DoD | ❌ | not yet written: finalise has not run |
| Sprint review | ❌ | not yet written |
| Open bugs | 0 | all 18 closed |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

Grades are taken from QA gate 5. The findings below narrow two of them.

| Criterion | Evidence in diff | Status |
|---|---|---|
| Latest base merged before a PR opens | `shared/resources/pr-readiness.sh:334` | ✅ met |
| A failing affected test stops before the PR | `shared/resources/pr-readiness.sh:380` | ✅ met |
| Late: no work push or PR before the loop passes | `shared/resources/push-policy.sh:207` | ✅ met |
| Late: a HALT leaves the branch on the remote | `shared/resources/push-held.sh:204` | ✅ met |
| Late: bug close after the merge, or in the PR under develop-next | `skills/develop-bug/references/develop-bug-step-7-close-bug.md:45` | ✅ met |
| Late: one push for two fix cycles | `evals/shared/tests/open-pr-late-wiring.test.mjs:192` | ✅ met |
| Unset `openPr`: same push count as before | `evals/shared/tests/open-pr-late-wiring.test.mjs:201` | ✅ met |
| `ci:fast`, `lint:shell`, `bundle:check` pass | CI state | deferred to finalise |
| `validate` passes for each changed skill | 11 skills | ✅ met |
| No new keys: same step order | `shared/resources/develop-pipeline-step-4-create-pr.md:223` | ✅ met |
| Each new key documented | `docs/reference/configuration.md:329` | ✅ met |

## Conformance Findings

```
[PC-1] coverage · medium · confidence: high — shared/resources/develop-pipeline-resume-contract.md:529
  The openPr: late resume states are proven only by QA Cycle entries and a 5c verdict, but /develop-bug writes Verify Cycle entries and runs no 5c, so a late bug run that is mid-loop, has passed, or has an unrecorded PR has no matching evidence and can read as committed, no PR.
  → Add the develop-bug evidence to the section, so a passed or PR-open bug run resumes at the right step.

[PC-2] coverage · medium · confidence: high — docs/tasks/task.394.open-the-pr-after-review/task.394.open-the-pr-after-review.md:220
  The task's integration tests promise a pause-and-resume test for a late run, but none exists.
  → Add that test, or record in the task why it was dropped.

[PC-3] consistency · low · confidence: high — docs/tasks/task.394.open-the-pr-after-review/task.394.open-the-pr-after-review.md:141
  The ticked Phase 1 item says /create-pr gets the same --scope flags as the commit, but since QA cycle 4 it gets only the work-item directory.
  → Reword the item.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 3 checked against `23a6a55f5` (via `origin/<head-branch>`) — all verified

## Machine-Readable Findings

```yaml
reviewed_gate: task.394.gate.5.open-the-pr-after-review.yml
findings:
  - id: PC-1
    category: coverage
    severity: medium
    confidence: high
    ref: "shared/resources/develop-pipeline-resume-contract.md:529"
    anchor_check: ok
    finding: "The openPr: late resume states are proven only by QA Cycle entries and a 5c verdict, but /develop-bug writes Verify Cycle entries and runs no 5c, so a late bug run that is mid-loop, has passed, or has an unrecorded PR has no matching evidence and can read as committed, no PR."
    suggested_action: "Add the develop-bug evidence to the section (the Verify Cycle entries and the passing QA Verification with its Verified head), so a passed or PR-open bug run resumes at the right step."
  - id: PC-2
    category: coverage
    severity: medium
    confidence: high
    ref: "docs/tasks/task.394.open-the-pr-after-review/task.394.open-the-pr-after-review.md:220"
    anchor_check: ok
    finding: "The task's integration tests promise a pause-and-resume test for a late run, but none exists: the new resume rules are untested prose, and the added snapshot tests cover only whether a stale snapshot is kept or deleted."
    suggested_action: "Add a test that pauses a late run in the loop, restores it and asserts that it returns to the loop with no PR opened, or record in the task why this test was dropped."
  - id: PC-3
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.394.open-the-pr-after-review/task.394.open-the-pr-after-review.md:141"
    anchor_check: unchecked-text
    finding: "The ticked Phase 1 item says /create-pr gets the same --scope flags as the commit, but since QA cycle 4 it gets only the work-item directory."
    suggested_action: "Reword the item to say that the commit takes the full scope list and /create-pr takes only the work-item directory."
truncated_count: 0
```

## Recommended Actions

1. State the `develop-bug` resume evidence in the `openPr: late` section (PC-1).
2. Add the pause-and-resume test, or record why it was dropped (PC-2).
3. Reword the Phase 1 item about `--scope` (PC-3).
