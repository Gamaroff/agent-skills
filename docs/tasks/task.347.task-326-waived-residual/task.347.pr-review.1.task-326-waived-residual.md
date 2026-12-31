# PR Review Report: PR #1040 — feat(task.347): refuse a skills-config document marker with content

**Reviewed:** 2026-12-07
**PR:** [#1040](https://github.com/Gamaroff/agent-skills/pull/1040) — `feature/task.347.task-326-waived-residual` → `develop` (OPEN)
**Work item:** [`task.347.task-326-waived-residual.md`](./task.347.task-326-waived-residual.md) — resolved via `branch stem`
**Tracker:** [#997](https://github.com/Gamaroff/agent-skills/issues/997) — OPEN
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.347.implementation.1.task-326-waived-residual-initial-run.md |
| Review report | ✅ | task.347.review.1.task-326-waived-residual.md |
| QA reports | 4 | task.347.qa.1 to qa.4 |
| Gate | PASS | task.347.gate.4.task-326-waived-residual.yml (100) |
| DoD | ❌ (expected) | Step 5c runs before `/finalise` |
| Sprint review | ❌ (expected) | Step 5c runs before `/finalise` |
| Open bugs | 0 on the task | bug.24 and bug.25 are general bugs filed from this work |
| Handover | — | none |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| F1: every ❌ marker-with-content row refused | `shared/resources/ci-tree-equivalence.js` `RE_MARKER_WITH_CONTENT`; must-refuse tables in 3 test files | ✅ met |
| F2: bare `---`, `...`, `--- # comment` read as today | controls in `ci-tree-equivalence.test.mjs`, `push-policy.test.mjs`, `finalise-rerun-at-head.test.mjs` | ✅ met |
| F3: `1. <!-- c` closed with a decision | bug.24 and the task's Phase 1 result | ✅ met |
| M2/M3: CHANGELOG and configuration.md | `CHANGELOG.md` [Unreleased], `docs/reference/configuration.md` | ✅ met |

## Conformance Findings

```
[PC-1] consistency · low · confidence: high — docs/tasks/task.347.task-326-waived-residual/task.347.task-326-waived-residual.md:193
  The Files Summary says item 5 (finalise-rerun-at-head.test.mjs) is unchanged, but the diff adds the T347-CR-101 finalise-path test to it.
  → Say item 2 is unchanged and item 5 gained the T347-CR-101 regression test in qa-fix cycle 1.

[PC-2] scope · low · confidence: high — docs/tasks/task.347.task-326-waived-residual/task.347.task-326-waived-residual.md:309
  The shipped RE_MARKER_PROPERTIES_ONLY allow-list and its pre-filter are not described in the Implementation Summary or § 3 Target Architecture.
  → Describe the allow-list and pre-filter in the Implementation Summary and § 3, citing T347-CR-201/301/302.
```

## Code Review Findings

Skipped (`--no-code`). The QA loop ran the code reviewer each cycle, with `code_review_blocking=true`.

**Anchors:** 2 checked against `56549f2d6` (via `head-branch`) — all verified

## Machine-Readable Findings

```yaml
reviewed_gate: task.347.gate.4.task-326-waived-residual.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.347.task-326-waived-residual/task.347.task-326-waived-residual.md:193"
    anchor_check: ok
    finding: "The Files Summary says item 5 (finalise-rerun-at-head.test.mjs) is unchanged, but the diff adds the T347-CR-101 finalise-path test to it."
    suggested_action: "Say item 2 is unchanged and item 5 gained the T347-CR-101 regression test in qa-fix cycle 1."
  - id: PC-2
    category: scope
    severity: low
    confidence: high
    ref: "docs/tasks/task.347.task-326-waived-residual/task.347.task-326-waived-residual.md:309"
    anchor_check: ok
    finding: "The shipped RE_MARKER_PROPERTIES_ONLY allow-list and its pre-filter are not described in the Implementation Summary or § 3 Target Architecture."
    suggested_action: "Describe the allow-list and pre-filter in the Implementation Summary and § 3, citing T347-CR-201/301/302."
truncated_count: 0
```

## Recommended Actions

1. Correct the task document's Files Summary and Approach (PC-1, PC-2). These are doc-only, and the edits ride the acceptance commit.
