# PR Review Report: PR #1103 — feat(task.375): qa-fix keeps the contract it was given

**Reviewed:** 2026-12-28
**PR:** [#1103](https://github.com/Gamaroff/agent-skills/pull/1103) — `feature/task.375.qa-fix-keeps-the-contract-it-was-given` → `develop` (open)
**Work item:** [`task.375.qa-fix-keeps-the-contract-it-was-given.md`](./task.375.qa-fix-keeps-the-contract-it-was-given.md) — resolved via `branch stem`
**Tracker:** [#1092](https://github.com/Gamaroff/agent-skills/issues/1092) — open
**Verdict:** ⚠️ CONCERNS

Conformance lens only (`--no-code`). The patch left out the generated `skills/*/references/` copies
and this task's own directory; the reviewer read both in the tree. The work item's Files Summary
names the bundled copies, and `bundle:check` confirmed they match their sources.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.375.implementation.1…` |
| Review report | ✅ | `task.375.review.1…` |
| QA reports | 4 | `task.375.qa.1…` to `qa.4…` |
| Gate | PASS | `task.375.gate.4…` (100) |
| DoD | ❌ | not yet due: `/finalise` has not run |
| Sprint review | ❌ | not yet due |
| Open bugs | 0 | bugs 1–11 closed |
| Handover | ❌ | none needed |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| Functional 1–11: five rules, the wrapper, Step 5a, replays, mutations | `skills/qa-fix/SKILL.md`, `shared/resources/`, `tests/`, QA reports 2–4 | ✅ met |
| Performance 12–13 | `tests/qa-fix-contract.test.js`, `tests/qa-fix-criteria-evidence.test.js` | ✅ met |
| Code Quality 14–16 | CI on the PR head; the script headers | ✅ 16 met; 14 and 15 wait on CI |
| Migration 17 | `CHANGELOG.md` | ✅ met |

## Conformance Findings

```
[PC-1] coverage · medium · confidence: high — task.375 document :84
  The work item promises that a criterion conflict reaches a person through the convergence check
  (also lines 56 and 97). skills/qa-fix/SKILL.md:619 says that check counts HIGH findings only, so a
  MEDIUM or LOW conflict does not trip it. The bug 4 fix narrowed the skill, not the work item.
  → Narrow lines 56, 84 and 97 with the user's approval, or give an open conflict its own route.

[PC-2] trail · low · confidence: high — task.375 document :497
  The Implementation Summary says no work is deferred; the Deferred Work section lists two items.
  → Point the line at the two carried findings.

[PC-4] scope · low · confidence: high — shared/resources/criterion-evidence-shape.sh:1
  A second new script that neither the work item nor its plan names (from the bug 7 fix).
  → Name it in Target Architecture, Files Summary and the rollback verification.

[PC-5] scope · low · confidence: high — shared/resources/run-with-untracked-visible.sh:41
  The wrapper does more than described: kill recovery, intent-to-add handling, exit 3.
  → Describe the three behaviours in Target Architecture.

[PC-3] consistency · low · confidence: low — pr_number
  No pr_number yet; /finalise writes it at acceptance.
  → None.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 5 checked against `38833347983a` (via `head-branch`) — all verified.

## Machine-Readable Findings

```yaml
reviewed_gate: task.375.gate.4.qa-fix-keeps-the-contract-it-was-given.yml
findings:
  - id: PC-1
    category: coverage
    severity: medium
    confidence: high
    ref: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:84"
    anchor_check: unchecked-text
    finding: "The work item promises that a criterion conflict reaches a person through the convergence check (also lines 56 and 97), but skills/qa-fix/SKILL.md:619 says that check counts HIGH findings only, so a MEDIUM or LOW conflict does not trip it; the bug 4 fix narrowed the skill and left the work item's promise unchanged."
    suggested_action: "Narrow lines 56, 84 and 97 to match the skill, with the user's approval, or give an open conflict its own route to a person."
  - id: PC-2
    category: trail
    severity: low
    confidence: high
    ref: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:497"
    anchor_check: unchecked-text
    finding: "The Implementation Summary says no work is deferred, while the same document's Deferred Work section lists T375-CR4-1 and T375-CR4-2."
    suggested_action: "Point the Implementation Summary line at the two carried findings."
  - id: PC-4
    category: scope
    severity: low
    confidence: high
    ref: "shared/resources/criterion-evidence-shape.sh:1"
    fix_path: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md"
    anchor_check: unchecked-text
    finding: "The PR adds a second new shared script for Step 5a (from the bug 7 fix) that neither the work item nor its plan names."
    suggested_action: "Add the script to Target Architecture, Files Summary, the rollback verification and the Implementation Summary's departures."
  - id: PC-5
    category: scope
    severity: low
    confidence: high
    ref: "shared/resources/run-with-untracked-visible.sh:41"
    fix_path: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md"
    anchor_check: unchecked-text
    finding: "The wrapper does more than the work item describes: kill recovery, intent-to-add handling and exit 3 when a passing command's files cannot be returned."
    suggested_action: "Describe the three behaviours in Target Architecture and reconcile the Future Improvements note about intent-to-add."
  - id: PC-3
    category: consistency
    severity: low
    confidence: low
    ref: "pr_number"
    anchor_check: no-line
    finding: "The frontmatter has no pr_number although PR #1103 is open for this work; /finalise writes the field at acceptance."
    suggested_action: "Let /finalise write pr_number: 1103."
truncated_count: 0
```

## Recommended Actions

1. PC-1: decide the wording of the conflict-escalation promise.
2. PC-2, PC-4, PC-5: bring the work item up to what shipped.
