# PR Review Report: PR #1100 — feat(task.373): create-task checks what it asks and what already exists

**Reviewed:** 2026-12-26
**PR:** [#1100](https://github.com/Gamaroff/agent-skills/pull/1100) — `feature/task.373.create-task-checks-what-it-asks-and-what-already-exists` → `develop` (OPEN)
**Work item:** [`task.373.create-task-checks-what-it-asks-and-what-already-exists.md`](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md) — resolved via `branch stem`
**Tracker:** [#1088](https://github.com/Gamaroff/agent-skills/issues/1088) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
| --- | --- | --- |
| Implementation report | ✅ | `task.373.implementation.1.*` (updates uncommitted until Step 8) |
| Review report | ✅ | `task.373.review.1.*` |
| QA reports | 4 | qa.1 to qa.4 |
| Gate | PASS | gate.4 (100) |
| DoD | ❌ | Written by `/finalise`, which runs next |
| Sprint review | ❌ | Written by `/finalise` |
| Open bugs | 7 | bug.1 to bug.7 at Ready for QA (PC-1 to PC-7) |
| Handover | ❌ | None |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
| --- | --- | --- |
| Per-task seed and partition refusals | `skills/create-task/scripts/lib.js`, `from-observation.test.js` | ✅ met |
| New bash blocks read a file and are run by tests | `overlapping-tasks.test.js`, `seed-step-block.test.js` | ✅ met |
| `has_integration` ignores template text | `effort-estimation-rubric.md`, `tests/effort-rubric-template-signal.test.js` | ✅ met |
| Overlap search lists non-terminal tasks | `lib.js`, `overlapping-tasks.test.js` | ✅ met |
| create-task and qa-task rule text | `skills/create-task/SKILL.md`, `skills/qa-task/SKILL.md` | ✅ met |
| Timing, full suite, effort diff records | QA report qa.4 | ✅ met |
| CHANGELOG, bundle, validate, no new dependency | `CHANGELOG.md`, QA report qa.4 | ✅ met |

## Conformance Findings

[PC-1 to PC-7] trail · medium · confidence: high — bug reports 1 to 7, line 7
  Each still reads Ready for QA although the latest gate is PASS.
  → Close each, citing the QA cycle that verified it.

[PC-8] scope · low · confidence: medium — `skills/create-story/SKILL.md:420`
  The diff edits create-story's effort-estimation step, which the task's Scope and Files Summary do not name.
  → Add it to In Scope and the Files Summary.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 8 checked against `3db227c13` (via origin head) — 0 unverified

## Machine-Readable Findings

```yaml
reviewed_gate: task.373.gate.4.create-task-checks-what-it-asks-and-what-already-exists.yml
findings:
  - id: PC-1
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.bug.1.seed-step-ignores-the-destination-task.md:7"
    anchor_check: ok
    finding: "Bug 1 still reads Ready for QA although the latest gate is PASS."
    suggested_action: "Close it, citing QA cycle 3."
  - id: PC-2
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.bug.2.new-writes-are-outside-allowed-writes.md:7"
    anchor_check: ok
    finding: "Bug 2 still reads Ready for QA although the latest gate is PASS."
    suggested_action: "Close it, citing QA cycle 3."
  - id: PC-3
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.bug.3.inline-restatements-still-scan-the-whole-body.md:7"
    anchor_check: ok
    finding: "Bug 3 still reads Ready for QA although the latest gate is PASS."
    suggested_action: "Close it, citing QA cycle 2."
  - id: PC-4
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.bug.4.seed-step-fills-the-id-slot-with-every-entry.md:7"
    anchor_check: ok
    finding: "Bug 4 still reads Ready for QA although the latest gate is PASS."
    suggested_action: "Close it, citing QA cycle 3."
  - id: PC-5
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.bug.5.amend-choice-has-no-route.md:7"
    anchor_check: ok
    finding: "Bug 5 still reads Ready for QA although the latest gate is PASS."
    suggested_action: "Close it, citing QA cycle 4."
  - id: PC-6
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.bug.6.concealment-rule-conflicts-with-the-gate-mapping.md:7"
    anchor_check: ok
    finding: "Bug 6 still reads Ready for QA although the latest gate is PASS."
    suggested_action: "Close it, citing QA cycle 3."
  - id: PC-7
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.bug.7.ordering-note-is-outside-allowed-writes.md:7"
    anchor_check: ok
    finding: "Bug 7 still reads Ready for QA although the latest gate is PASS."
    suggested_action: "Close it, citing QA cycle 3."
  - id: PC-8
    category: scope
    severity: low
    confidence: medium
    ref: "skills/create-story/SKILL.md:420"
    fix_path: "docs/tasks/task.373.create-task-checks-what-it-asks-and-what-already-exists/task.373.create-task-checks-what-it-asks-and-what-already-exists.md"
    anchor_check: unchecked-text
    finding: "The diff edits create-story's effort-estimation step but the task's Scope and Files Summary do not name the file."
    suggested_action: "Add skills/create-story/SKILL.md to In Scope and the Files Summary."
truncated_count: 0
```

## Recommended Actions

1. Close the seven bug reports.
2. Name `skills/create-story/SKILL.md` in the task's scope.
