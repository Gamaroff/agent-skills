# PR Review Report: PR #1115 — feat(task.384): test:remote survives dropped connections and waits for a busy host (#1090)

**Reviewed:** 2026-12-30
**PR:** [#1115](https://github.com/Gamaroff/agent-skills/pull/1115) — `feature/task.384.test-remote-dropped-connections-and-host-load` → `develop` (open)
**Work item:** [`task.384.test-remote-dropped-connections-and-host-load.md`](./task.384.test-remote-dropped-connections-and-host-load.md) — resolved via `branch stem`
**Tracker:** [#1090](https://github.com/Gamaroff/agent-skills/issues/1090) — open
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.384.implementation.1` |
| Review report | ✅ | `task.384.review.1` |
| QA reports | 6 | `task.384.qa.1` to `qa.6` |
| Gate | PASS | `task.384.gate.6` (100) |
| DoD | ❌ | not yet due; finalise has not run |
| Sprint review | ❌ | not yet due |
| Open bugs | 2 | bugs 11 and 12, both `Ready for QA` |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

Criteria 1 to 20 are graded, with citations, in [gate 6](./task.384.gate.6.test-remote-dropped-connections-and-host-load.yml). This review differs on one.

| Criterion | Evidence in diff | Status |
|---|---|---|
| AC-6: both refusals name `--reclaim`, else both manual commands | `scripts/remote-test/run.sh:503` | ⚠️ partial: a stale lock names only `--unlock` |
| AC-1 to AC-5, AC-7 to AC-20 | gate 6 citations | ✅ met |

## Conformance Findings

[PC-1] coverage · low · confidence: medium — AC-6
  A stale lock that is not reclaimable names only `--unlock`, not both manual commands.
  → Print the manual-clear line there too, or amend the criterion with approval.

[PC-2] trail · medium · confidence: high — bug 11
  The bug report is still open although gate 6 records its fault as fixed.
  → Record the verification and close it.

[PC-3] trail · medium · confidence: high — bug 12
  The bug report is still open although gate 6 records its fault as fixed.
  → Record the verification and close it.

[PC-4] consistency · medium · confidence: high — `CHANGELOG.md:13`
  The observation numbers are attributed to the wrong changes, and #189 was not fixed.
  → Attribute each to its own change.

[PC-5] consistency · medium · confidence: high — task document, line 570
  Deferred work still says the push-held criterion is not met; it was amended and is met.
  → Reword the bullet.

[PC-6] consistency · low · confidence: high — `docs/contributing/testing-remote.md:68`
  The last sentence says an unanswered container check stops the run; it is waited for.
  → Delete or correct it.

[PC-7] consistency · low · confidence: high — task document, line 168
  Phase 1 says an unreadable load does not block the run; three cases are waited for.
  → State them.

[PC-8] consistency · low · confidence: high — task document, line 277
  Files Summary ticks two files that did not change.
  → Mark them unchanged.

[PC-9] consistency · low · confidence: high — frontmatter `description`
  It says three tests stop false-failing under load; two did.
  → Narrow it.

[PC-10] consistency · low · confidence: high — `skills/finalise/SKILL.md:1791`
  Cites obs #201 where the cleared-red record is obs #223.
  → Cite #223.

[PC-11] consistency · low · confidence: medium — frontmatter `pr_number`
  Missing although PR #1115 is open.
  → Add it.

[PC-12] scope · medium · confidence: high — `shared/resources/ci-tree-equivalence.js:1371`
  A shipped engine changed, but Scope and Files Summary list only its test, and Breaking Changes says nothing shipped is affected.
  → Add the engine change to all three.

[PC-13] scope · low · confidence: high — `scripts/remote-test/run.sh:366`
  The 20 s read bound, exit 75 for the container check and the second check are not described.
  → Describe them.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 13 checked against `5b6507ecc` (the PR head) — 0 unverified; 5 carry no line.

## Machine-Readable Findings

```yaml
reviewed_gate: task.384.gate.6.test-remote-dropped-connections-and-host-load.yml
findings:
  - id: PC-1
    category: coverage
    severity: low
    confidence: medium
    ref: "AC-6"
    anchor_check: no-line
    finding: "A stale lock that is not reclaimable names only --unlock, not both manual commands."
    suggested_action: "Print the manual-clear line in the stale branch, or amend the criterion with approval."
  - id: PC-2
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.bug.11.slow-docker-ends-the-run-before-the-wait.md"
    anchor_check: no-line
    finding: "The bug report is still open although gate 6 records its fault as fixed."
    suggested_action: "Record the cycle 6 verification in the bug report and close it."
  - id: PC-3
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.bug.12.signal-before-handlers-orphans-the-check.md"
    anchor_check: no-line
    finding: "The bug report is still open although gate 6 records its fault as fixed."
    suggested_action: "Record the cycle 6 verification in the bug report and close it."
  - id: PC-4
    category: consistency
    severity: medium
    confidence: high
    ref: "CHANGELOG.md:13"
    anchor_check: unchecked-text
    finding: "The observation numbers are attributed to the wrong changes."
    suggested_action: "Attribute each observation to its own change and say #189 was not reproduced."
  - id: PC-5
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.test-remote-dropped-connections-and-host-load.md:570"
    anchor_check: unchecked-text
    finding: "Deferred work still says the push-held criterion is not met."
    suggested_action: "Reword the bullet."
  - id: PC-6
    category: consistency
    severity: low
    confidence: high
    ref: "docs/contributing/testing-remote.md:68"
    anchor_check: unchecked-text
    finding: "The last sentence says an unanswered container check stops the run."
    suggested_action: "Delete or correct it."
  - id: PC-7
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.test-remote-dropped-connections-and-host-load.md:168"
    anchor_check: unchecked-text
    finding: "Phase 1 says an unreadable load does not block the run."
    suggested_action: "State the three cases that are waited for."
  - id: PC-8
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.test-remote-dropped-connections-and-host-load.md:277"
    anchor_check: unchecked-text
    finding: "Files Summary ticks two files that did not change."
    suggested_action: "Mark them unchanged."
  - id: PC-9
    category: consistency
    severity: low
    confidence: high
    ref: "description"
    fix_path: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.test-remote-dropped-connections-and-host-load.md"
    anchor_check: no-line
    finding: "The description says three tests stop false-failing under load; two did."
    suggested_action: "Narrow it to the two tests."
  - id: PC-10
    category: consistency
    severity: low
    confidence: high
    ref: "skills/finalise/SKILL.md:1791"
    anchor_check: unchecked-text
    finding: "The text cites obs #201 where the cleared-red record is obs #223."
    suggested_action: "Cite #223."
  - id: PC-11
    category: consistency
    severity: low
    confidence: medium
    ref: "pr_number"
    fix_path: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.test-remote-dropped-connections-and-host-load.md"
    anchor_check: no-line
    finding: "pr_number is missing from the frontmatter."
    suggested_action: "Add pr_number: 1115."
  - id: PC-12
    category: scope
    severity: medium
    confidence: high
    ref: "shared/resources/ci-tree-equivalence.js:1371"
    fix_path: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.test-remote-dropped-connections-and-host-load.md"
    anchor_check: unchecked-text
    finding: "A shipped engine changed but Scope, Files Summary and Breaking Changes do not say so."
    suggested_action: "Add the engine change to all three."
  - id: PC-13
    category: scope
    severity: low
    confidence: high
    ref: "scripts/remote-test/run.sh:366"
    fix_path: "docs/tasks/task.384.test-remote-dropped-connections-and-host-load/task.384.test-remote-dropped-connections-and-host-load.md"
    anchor_check: unchecked-text
    finding: "The read bound, the exit 75 for the container check and the second check are not described."
    suggested_action: "Describe them in Target Architecture and Phase 1."
truncated_count: 0
```

## Recommended Actions

1. Decide PC-1: change the message or amend criterion #6.
2. Fix the document findings (PC-2 to PC-13).
