# PR Review Report: PR #1106 — feat(qa-fix): fix in the safe direction

**Reviewed:** 2026-12-29
**PR:** [#1106](https://github.com/Gamaroff/agent-skills/pull/1106) — `feature/task.376.qa-fix-fixes-in-the-safe-direction` → `develop` (open)
**Work item:** [`task.376.qa-fix-fixes-in-the-safe-direction.md`](./task.376.qa-fix-fixes-in-the-safe-direction.md) — resolved via `branch stem`
**Tracker:** [#1085](https://github.com/Gamaroff/agent-skills/issues/1085) — OPEN
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.376.implementation.1 (latest entries commit at Step 8, by design) |
| Review report | ✅ | task.376.review.1 |
| QA reports | 3 | task.376.qa.1, qa.2, qa.3 |
| Gate | PASS | task.376.gate.3 (100) |
| DoD | ❌ | not yet written: finalise runs after this review |
| Sprint review | ❌ | not yet written |
| Open bugs | 0 | bugs 1 to 3 are closed |
| Handover | ❌ | none needed |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| 1. Costly-side rule after the classifier probe | `skills/qa-fix/SKILL.md:893`; `tests/qa-fix-safe-direction.test.js:63` | ⚠️ partial (PC-1) |
| 2. Data-loss direction asserted; undecidable boundary scoped | `skills/qa-fix/SKILL.md:894` | ✅ met |
| 3. New recovery on shared state defaults to HALT | `skills/qa-fix/SKILL.md:744` | ✅ met |
| 4. `Recovery arms:` block renders | `skills/qa-fix/SKILL.md:1302` | ✅ met |
| 5. History lookups are identity rules | `skills/qa-fix/SKILL.md:849`; `tests/identity-rule-probe.test.js:74` | ✅ met |
| 6. Control case recorded | QA report 1 | ✅ met |
| 7. Performance not applicable | no runtime code | ✅ met |
| 8. New tests mutation-proven | QA report 2 | ✅ met |
| 9. Refute parity test passes | `tests/identity-rule-probe.test.js:65` | ✅ met |
| 10. CI passes on the PR head | left to finalise | ⚠️ pending |
| 11. CHANGELOG cites task 376 | `CHANGELOG.md:9` | ✅ met |
| 12. Probe block with dispositions | QA report 2 | ✅ met |

## Conformance Findings

[PC-1] coverage · low · confidence: high — task document line 217
  Success criterion 1 says each previously restrictive input still reads restrictive; the shipped row excepts an input the finding shows was wrongly restricted.
  → A person amends criterion 1 to name the exception. Not changed by this run: a criterion changes only with a named approval.

[PC-2] trail · low · confidence: medium — gate 3 line 156
  Gate 3 declares the top-level key `recommendations` twice.
  → Delete the empty duplicate line.

[PC-3] scope · low · confidence: high — shared/resources/code-review-prompt.md:279
  The diff edits a file the task document lists as Out of Scope and omits from its Files Summary.
  → Move it to In Scope and the Files Summary.

## Code Review Findings

Skipped (`--no-code`).

**Scope of the diff reviewed:** bundled `skills/*/references/` copies excluded (six copies of `code-review-prompt.md`; their source is in the diff).

**Anchors:** 3 checked against `8e51cea3e` — all verified

## Machine-Readable Findings

```yaml
reviewed_gate: task.376.gate.3.qa-fix-fixes-in-the-safe-direction.yml
findings:
  - id: PC-1
    category: coverage
    severity: low
    confidence: high
    ref: "docs/tasks/task.376.qa-fix-fixes-in-the-safe-direction/task.376.qa-fix-fixes-in-the-safe-direction.md:217"
    anchor_check: unchecked-text
    finding: "Success criterion 1 says each previously restrictive input still reads restrictive, but the shipped row excepts an input the finding shows was wrongly restricted."
    suggested_action: "A person amends criterion 1 to name the exception."
  - id: PC-2
    category: trail
    severity: low
    confidence: medium
    ref: "docs/tasks/task.376.qa-fix-fixes-in-the-safe-direction/task.376.gate.3.qa-fix-fixes-in-the-safe-direction.yml:156"
    anchor_check: unchecked-text
    finding: "Gate 3 declares the top-level key recommendations twice."
    suggested_action: "Delete the empty duplicate line."
  - id: PC-3
    category: scope
    severity: low
    confidence: high
    ref: "shared/resources/code-review-prompt.md:279"
    fix_path: "docs/tasks/task.376.qa-fix-fixes-in-the-safe-direction/task.376.qa-fix-fixes-in-the-safe-direction.md"
    anchor_check: unchecked-text
    finding: "The diff edits a file the task document lists as Out of Scope and omits from its Files Summary."
    suggested_action: "Move the file to In Scope and Files Summary, noting bug 3 required it."
truncated_count: 0
```

## Recommended Actions

1. Amend success criterion 1 to name the exception (needs a person's approval).
2. Fix the duplicate key in gate 3 and the scope lists in the task document.
