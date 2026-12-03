# PR Review Report: PR #1004 — feat(task.336): develop-batch ticks the roadmap inside each item's PR

**Reviewed:** 2026-12-03
**PR:** [#1004](https://github.com/Gamaroff/agent-skills/pull/1004) — `feature/task.336.develop-batch-ticks-inside-the-item-pr` → `develop` (OPEN)
**Work item:** [`task.336.develop-batch-ticks-inside-the-item-pr.md`](./task.336.develop-batch-ticks-inside-the-item-pr.md) — resolved via `branch-stem`
**Tracker:** [#971](https://github.com/Gamaroff/agent-skills/issues/971) — OPEN
**Verdict:** ⚠️ CONCERNS

---

Scope: the conformance lens only (`--no-code`, Step 5c: the code reviewer ran in every QA cycle). The diff is `origin/develop...origin/feature/task.336…` at PR head `9600e9f51`, excluding the bundled `*/references/*` copies. This pass follows QA cycle 7, which re-entered QA after `/finalise` run 1 found two gaps.

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.336.implementation.1.develop-batch-ticks-inside-the-item-pr-initial-run.md |
| Review report | ✅ | task.336.review.1.develop-batch-ticks-inside-the-item-pr.md |
| QA reports | 7 | task.336.qa.1 – qa.7 |
| Gate | PASS | task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml (95) |
| DoD | ✅ | task.336.dod.1 (GAPS; finalise run 2 pending) |
| Sprint review | — | not yet (Step 7) |
| Open bugs | 0 | — |
| Handover | — | none |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| N roadmap items open N PRs, no `docs/*-tick-*` branch | `tick-in-pr-batch-blocks.test.mjs` two-item tests | ✅ met |
| One Change Log row per item, states (a)–(g) | same suite, resume cases | ✅ met |
| `push`/`pr` batch behaviour unchanged | existing batch suites | ✅ met |
| Every `tick-in-pr.js` block run by a block test | `tick-in-pr-batch-blocks.test.mjs` | ✅ met |
| No extra CI wait | pushed-head assertion | ✅ met |
| `test:remote` (also `CI=true`), `bundle:check`, `quick_validate` | 8801b1716 run superseded by cycle 7's test commit | ⚠️ partial (final-head run pending) |
| Each fix mutation-proved | CR-4 now proved by the cycle-7 test (qa.7) | ✅ met |
| `configuration.md` and CHANGELOG | diff | ✅ met |

## Conformance Findings

```
[PC-1] trail · medium · confidence: high — task.336.implementation.1…-initial-run.md:115
  The implementation report does not record cycle 7: no owner decision for the cycle past
  qa_max_cycles 6, no QA Cycle 7 entry, and the Step 5-6 row still reads 6 cycles and gate 6.
  → Add a re-entry entry with the owner's decision, a QA Cycle 7 entry, and update the row.

[PC-3] consistency · medium · confidence: high — task.336…md:frontmatter.pr_number
  The task frontmatter has no pr_number, though the PR is #1004.
  → Add pr_number: 1004.

[PC-2] trail · low · confidence: high — task.336.implementation.1…-initial-run.md:113 ⚠️ unverified anchor (text-mismatch)
  The criterion-6 record says only docs changed after 8801b1716; cycle 7 changed a test.
  → Mark that run superseded and record the final-head test:remote and bundle:check.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 3 checked against `9600e9f516f8` (via `head-branch`) — 1 unverified (text-mismatch: the quoted text is on line 114)

## Machine-Readable Findings

```yaml
reviewed_gate: task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml
findings:
  - id: PC-1
    category: trail
    severity: medium
    confidence: high
    ref: "docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.implementation.1.develop-batch-ticks-inside-the-item-pr-initial-run.md:115"
    anchor_check: ok
    finding: "The implementation report does not record cycle 7, the owner's decision for it, or gate 7 in the Step 5-6 row."
    suggested_action: "Add a re-entry entry, a QA Cycle 7 entry, and update the Step 5-6 progress row."
  - id: PC-3
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.develop-batch-ticks-inside-the-item-pr.md:frontmatter.pr_number"
    anchor_check: no-line
    finding: "The task frontmatter has no pr_number, though the PR is #1004."
    suggested_action: "Add pr_number 1004 to the task frontmatter."
  - id: PC-2
    category: trail
    severity: low
    confidence: high
    ref: "docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.implementation.1.develop-batch-ticks-inside-the-item-pr-initial-run.md:113"
    anchor_check: text-mismatch
    finding: "The criterion-6 record says only docs changed after 8801b1716, but cycle 7 changed a test."
    suggested_action: "Mark the 8801b1716 run superseded and record the final-head test:remote and bundle:check."
truncated_count: 0
```

## Recommended Actions

1. Record cycle 7 in the implementation report (PC-1) and add `pr_number: 1004` (PC-3). Both are document-only.
2. Run `npm run test:remote`, plain and `CI=true`, on the final head and record it (PC-2), then run `/finalise`.
