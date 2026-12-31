# PR Review Report: PR #1079 — fix(task.371): decide cases-file containment on real paths

**Reviewed:** 2026-12-15
**PR:** [#1079](https://github.com/Gamaroff/agent-skills/pull/1079) — `feature/task.371.task-370-probe-follow-ups` → `develop` (OPEN)
**Work item:** [`task.371.task-370-probe-follow-ups.md`](task.371.task-370-probe-follow-ups.md) — resolved via `branch-stem`
**Tracker:** [#1078](https://github.com/Gamaroff/agent-skills/issues/1078) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.371.implementation.1.task-370-probe-follow-ups-initial-run.md |
| Review report | ✅ | task.371.review.1.task-370-probe-follow-ups.md |
| QA reports | 4 | task.371.qa.1–4.task-370-probe-follow-ups.md |
| Gate | PASS | task.371.gate.4.task-370-probe-follow-ups.yml (100) |
| DoD | ❌ | not yet — the task has not reached `/finalise` (expected) |
| Sprint review | ❌ | not yet — written by `/finalise` (expected) |
| Open bugs | 0 | none |
| Handover | ✅ | none present |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| Symlinked `repoRoot`: `casesSourceFor(...).path` is repo-relative either way | `shared/resources/security-probe.mjs` (`realpathProvable` containment) + `casesSourceFor` tests | ✅ met |
| In-repo symlink to an outside file is recorded absolute | `casesSourceFor` CR-4 test (QA cycle 2 fix) | ✅ met |
| Existing `casesSourceFor` assertions pass unchanged | cases tests 25/0 (QA cycles 3–4) | ✅ met |
| §3.3 states `executed`/`declined` count (case, shell) runs | `shared/resources/probe-boundary-rule.md` §3.3 | ✅ met |
| Performance: not applicable | — | ✅ met |
| Reverting to the `resolve`-only comparison turns the symlinked-root test red | mutation record in the QA reports | ✅ met |
| `npm run bundle:check` passes | bundled copies regenerated | ✅ met |
| Fast gate passes with `CI=true` | implementation report, Step 3 | ✅ met |
| CHANGELOG entry under `[Unreleased]` cites task 371 | `CHANGELOG.md` | ✅ met |

## Conformance Findings

```
[PC-2] consistency · medium · confidence: high — docs/tasks/task.371.task-370-probe-follow-ups/task.371.task-370-probe-follow-ups.md:1
  The work item's frontmatter has no pr_number field, though PR #1079 is open for this branch and sibling tasks such as task.370 carry pr_number: 1077.
  → Add pr_number: 1079 to the task frontmatter.

[PC-1] trail · low · confidence: medium — docs/tasks/task.371.task-370-probe-follow-ups/task.371.implementation.1.task-370-probe-follow-ups-initial-run.md:39
  The Pipeline Progress row for steps 5–6 still reports a halt at cycle 3 with T371-QA-1 open, but QA Cycle 4 records a PASS gate, T371-QA-1 fixed and Action: Proceeding to 5c.
  → Update the steps 5–6 row to say 4 cycles, that T371-QA-1 is resolved by the owner's approval, and that the cosmetic-residue exit was taken at cycle 4.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 2 checked against `f9912040c5a66b9245e12142e1bf70c3deaa63c2` (via `head-branch`) — all verified (1 ok, 1 unchecked-text)

Scope: the bundled `*/references/*` copies were left out of the diff as generated files. None of them is named in the work item's Files Summary as a deliberate change.

## Machine-Readable Findings

```yaml
reviewed_gate: task.371.gate.4.task-370-probe-follow-ups.yml
findings:
  - id: PC-2
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.371.task-370-probe-follow-ups/task.371.task-370-probe-follow-ups.md:1"
    anchor_check: ok
    finding: "The work item's frontmatter has no pr_number field, though PR #1079 is open for this branch and sibling tasks such as task.370 carry pr_number 1077."
    suggested_action: "Add pr_number 1079 to the task frontmatter."
  - id: PC-1
    category: trail
    severity: low
    confidence: medium
    ref: "docs/tasks/task.371.task-370-probe-follow-ups/task.371.implementation.1.task-370-probe-follow-ups-initial-run.md:39"
    anchor_check: unchecked-text
    finding: "The Pipeline Progress row for steps 5-6 still reports a halt at cycle 3 with T371-QA-1 open, but QA Cycle 4 records a PASS gate and Proceeding to 5c."
    suggested_action: "Update the steps 5-6 row to say 4 cycles, T371-QA-1 resolved by the owner, cosmetic-residue exit at cycle 4."
truncated_count: 0
```

## Recommended Actions

1. Add `pr_number: 1079` to the task frontmatter (doc-only; carried into the acceptance commit).
2. Update the Step 5–6 Pipeline Progress row in the implementation report (Step 8 rewrites the report's rows).
