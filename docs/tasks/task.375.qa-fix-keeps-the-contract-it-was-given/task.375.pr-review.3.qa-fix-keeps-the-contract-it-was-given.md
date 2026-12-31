# PR Review Report: PR #1103 — feat(task.375): qa-fix keeps the contract it was given

**Reviewed:** 2026-12-28
**PR:** [#1103](https://github.com/Gamaroff/agent-skills/pull/1103) — `feature/task.375.qa-fix-keeps-the-contract-it-was-given` → `develop` (OPEN)
**Work item:** [`task.375.qa-fix-keeps-the-contract-it-was-given.md`](./task.375.qa-fix-keeps-the-contract-it-was-given.md) — resolved via `branch stem`
**Tracker:** [#1092](https://github.com/Gamaroff/agent-skills/issues/1092) — OPEN
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.375.implementation.1 (initial run) |
| Review report | ✅ | task.375.review.1 |
| QA reports | 8 | qa.1 to qa.8 |
| Gate | PASS | task.375.gate.8 (100) |
| DoD | ❌ | not yet: finalise has not run |
| Sprint review | ❌ | not yet: finalise has not run |
| Open bugs | 0 | bug.1 to bug.12 |
| Handover | ❌ | none |

Diff scope: the generated `*/references/*` copies and the work item directory were left out of the
patch; the reviewer read the work item directly.

## Acceptance Criteria Traceability

Criteria are numbered as in gate 8's `criteria_grades`, which holds the citations.

| Criterion | Evidence in diff | Status |
|---|---|---|
| 1 — criterion-conflict triggers in Step 2b | `tests/qa-fix-contract.test.js:40` | ✅ met |
| 2 — task.328 replay and control | QA report 2 | ✅ met |
| 3 — Step 3 re-reads touched criteria | `tests/qa-fix-contract.test.js:50` | ✅ met |
| 4 — task.335 replay | QA report 2 | ✅ met |
| 5 — `Approved option:` block | `tests/qa-fix-contract.test.js:57` | ✅ met |
| 6 — task.322 replay and control | QA report 2 | ✅ met |
| 7 — narrowing edit list | `tests/qa-fix-contract.test.js:71` | ✅ met |
| 8 — task.324 replay | QA report 2 | ✅ met |
| 9 — Step 5a refuses unapproved drift (wording approved by Lorien Gamaroff) | `tests/qa-fix-criteria-evidence.test.js:150` | ✅ met |
| 10 — the wrapper | `shared/resources/tests/run-with-untracked-visible.test.mjs:92` | ✅ met |
| 11 — mutations turn tests red | QA reports 3 and 4 | ✅ met |
| 12 — gate runs through the wrapper | `tests/qa-fix-contract.test.js:127` | ✅ met |
| 13 — Step 5a compares against `HEAD` | `tests/qa-fix-criteria-evidence.test.js:205` | ✅ met |
| 14 — CI passes | read at the merge gate | ⚠️ partial (deferred to CI) |
| 15 — validation, bundle and shellcheck in CI | read at the merge gate | ⚠️ partial (deferred to CI) |
| 16 — script header names obs #184 | `shared/resources/run-with-untracked-visible.sh:9` | ✅ met |
| 17 — CHANGELOG entry | `CHANGELOG.md:9` | ✅ met |

## Conformance Findings

[PC-1] trail · low · confidence: high — `task.375.qa-fix-keeps-the-contract-it-was-given.md:509`
  The Implementation Summary says the open low findings are those of QA cycles 4 and 5; Deferred Work also lists the open cycle 8 finding and marks the cycle 5 one fixed.
  → Point the line at Deferred Work without naming cycles.

[PC-2] consistency · low · confidence: low — `pr_number`
  The work item frontmatter has no `pr_number` although PR #1103 is open.
  → Confirm that finalise writes it at acceptance.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 2 checked against `7ba84489bb81` (via `origin/<head-branch>`) — 0 unverified

## Machine-Readable Findings

```yaml
reviewed_gate: task.375.gate.8.qa-fix-keeps-the-contract-it-was-given.yml
findings:
  - id: PC-1
    category: trail
    severity: low
    confidence: high
    ref: "docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:509"
    anchor_check: unchecked-text
    finding: "The Implementation Summary names cycles 4 and 5 as the source of the open low findings, which Deferred Work no longer matches."
    suggested_action: "Point the line at the Deferred Work section without naming cycles."
  - id: PC-2
    category: consistency
    severity: low
    confidence: low
    ref: "pr_number"
    anchor_check: no-line
    finding: "The work item frontmatter has no pr_number although PR #1103 is open."
    suggested_action: "Confirm that finalise writes pr_number 1103 at acceptance."
truncated_count: 0
```

## Recommended Actions

1. Correct the Implementation Summary line (documentation only).
