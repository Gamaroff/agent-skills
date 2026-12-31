# PR Review Report: PR #1103 — feat(task.375): qa-fix keeps the contract it was given

**Reviewed:** 2026-12-28
**PR:** [#1103](https://github.com/Gamaroff/agent-skills/pull/1103) — `feature/task.375.qa-fix-keeps-the-contract-it-was-given` → `develop` (open)
**Work item:** [`task.375.qa-fix-keeps-the-contract-it-was-given.md`](./task.375.qa-fix-keeps-the-contract-it-was-given.md) — resolved via `branch stem`
**Tracker:** [#1092](https://github.com/Gamaroff/agent-skills/issues/1092) — open
**Verdict:** ⚠️ CONCERNS

Conformance lens only (`--no-code`). The patch left out the generated `skills/*/references/` copies
and this task's own directory; the reviewer read the directory in the tree.

All 17 success criteria are met or wait only on CI. Both coverage findings are about wording
elsewhere in the work item (Motivation, Target Architecture, a plan checkbox, Expected outcome)
that still promises more than what shipped.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.375.implementation.1…` |
| Review report | ✅ | `task.375.review.1…` |
| QA reports | 5 | `task.375.qa.1…` to `qa.5…` |
| Gate | PASS | `task.375.gate.5…` (100) |
| DoD | ❌ | not yet due: `/finalise` has not run |
| Sprint review | ❌ | not yet due |
| Open bugs | 0 | bugs 1–11 closed |
| Handover | ❌ | none needed |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| Functional 1–11: five rules, the wrapper, Step 5a, replays, mutations | `skills/qa-fix/SKILL.md`, `shared/resources/`, `tests/`, QA reports | ✅ met |
| Performance 12–13 | `tests/qa-fix-contract.test.js`, `tests/qa-fix-criteria-evidence.test.js` | ✅ met |
| Code Quality 14–16 | CI on the PR head; the script headers | ✅ 16 met; 14 and 15 wait on CI |
| Migration 17 | `CHANGELOG.md` | ✅ met |

## Conformance Findings

```
[PC-1] coverage · medium · confidence: high — task.375 document :86
  The work item says an approved narrowing "updates every hit in the same cycle" (also lines 36 and
  178), but the shipped Step 2a updates only the places it may edit and lists the rest as
  `not edited — outside Step 5` (the bug 5 fix, which the CHANGELOG entry reflects).
  → Narrow lines 36, 86 and 178 to match the shipped rule, with the owner's approval because this
    narrows a stated promise.

[PC-2] coverage · low · confidence: high — task.375 document :40
  The Expected outcome says "The wrapper leaves nothing staged that was not staged before it", but a
  killed run and exit 3 both leave files staged, as line 88 and the script header say; gate 5 notes
  this under `recommendations.future`, and the Deferred Work section does not list it.
  → Qualify the sentence for the killed-run and exit 3 cases, with the owner's approval because this
    narrows a stated promise.

[PC-3] trail · low · confidence: high — task.375 document :500
  The Implementation Summary says "Two low findings from QA cycle 4, listed under Deferred Work
  above", but Deferred Work now lists three, including T375-CR5-1 from cycle 5.
  → Update the line to name all three carried findings, or point to the Deferred Work section without
    a count.

[PC-4] consistency · low · confidence: low — pr_number
  The work item frontmatter has no `pr_number` although PR #1103 is open for this work.
  → Confirm that `/finalise` writes `pr_number: 1103` at acceptance.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 4 checked against `e7e5698d6` (the local head, equal to the PR head on origin) — all verified

## Machine-Readable Findings

```yaml
reviewed_gate: task.375.gate.5.qa-fix-keeps-the-contract-it-was-given.yml
findings:
  - id: PC-1
    category: coverage
    severity: medium
    confidence: high
    ref: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:86"
    fix_path: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md"
    anchor_check: unchecked-text
    finding: "The work item says an approved narrowing \"updates every hit in the same cycle\" (also lines 36 and 178), but the shipped Step 2a updates only the places it may edit and lists the rest as `not edited — outside Step 5` (the bug 5 fix, which the CHANGELOG entry reflects)."
    suggested_action: "Narrow lines 36, 86 and 178 to match the shipped rule, with the owner's approval because this narrows a stated promise."
  - id: PC-2
    category: coverage
    severity: low
    confidence: high
    ref: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:40"
    fix_path: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md"
    anchor_check: unchecked-text
    finding: "The Expected outcome says \"The wrapper leaves nothing staged that was not staged before it\", but a killed run and exit 3 both leave files staged, as line 88 and the script header say; gate 5 notes this under `recommendations.future`, and the Deferred Work section does not list it."
    suggested_action: "Qualify the sentence for the killed-run and exit 3 cases, with the owner's approval because this narrows a stated promise."
  - id: PC-3
    category: trail
    severity: low
    confidence: high
    ref: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:500"
    fix_path: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md"
    anchor_check: unchecked-text
    finding: "The Implementation Summary says \"Two low findings from QA cycle 4, listed under Deferred Work above\", but Deferred Work now lists three, including T375-CR5-1 from cycle 5."
    suggested_action: "Update the line to name all three carried findings, or point to the Deferred Work section without a count."
  - id: PC-4
    category: consistency
    severity: low
    confidence: low
    ref: "pr_number"
    anchor_check: no-line
    finding: "The work item frontmatter has no `pr_number` although PR #1103 is open for this work."
    suggested_action: "Confirm that `/finalise` writes `pr_number: 1103` at acceptance."
truncated_count: 0
```

## Recommended Actions

1. Narrow the work item's lines 36, 86 and 178 (PC-1) and line 40 (PC-2), with the owner's approval.
2. Correct the Implementation Summary's count of carried findings (PC-3).
