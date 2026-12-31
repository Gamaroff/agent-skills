# PR Review Report: PR #1025 — feat(task.344): tick-in-pr refuses a --base or --branch that is not a branch name

**Reviewed:** 2026-12-04
**PR:** [#1025](https://github.com/Gamaroff/agent-skills/pull/1025) — `feature/task.344.tick-in-pr-ref-name-guard` → `develop` (OPEN)
**Work item:** [`task.344.tick-in-pr-ref-name-guard.md`](./task.344.tick-in-pr-ref-name-guard.md) — resolved via `branch stem`
**Tracker:** [#992](https://github.com/Gamaroff/agent-skills/issues/992) — OPEN
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.344.implementation.1.tick-in-pr-ref-name-guard-initial-run.md |
| Review report | ✅ | task.344.review.1.tick-in-pr-ref-name-guard.md |
| QA reports | 1 | task.344.qa.1.tick-in-pr-ref-name-guard.md |
| Gate | PASS | task.344.gate.1.tick-in-pr-ref-name-guard.yml (100) |
| DoD | ❌ | not yet: the task is `ready-for-review`, and Step 7 writes it |
| Sprint review | ❌ | not yet: written at finalise |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| F1 hostile values refused as usage | `shared/resources/tick-in-pr.js:521–526`; the task.344 test in `shared/resources/tests/tick-in-pr.test.mjs` | ✅ met |
| F2 no ref written | same test, `rev-parse -q --verify refs/heads/main` throws | ✅ met |
| F3 legitimate names accepted | controls in the same test; existing suites | ✅ met |
| P1 no git process added | `tick-in-pr.js:521–526` | ✅ met |
| Q1 mutations red as named | QA report, Code Review section | ✅ met |
| Q2 bundle:check and validate | QA report, Test Commands | ✅ met |
| Q3 PR CI green | pending; graded at `/finalise` | ⚠️ partial |
| Q4 requires and calls `isRefName` | `tick-in-pr.js:73`, `:522–523` | ✅ met |
| M1 CHANGELOG entry | `CHANGELOG.md` `[Unreleased]` Changed | ✅ met |

## Conformance Findings

None.

## Code Review Findings

Skipped (`--no-code`). The QA cycle ran the code reviewer over this diff (Step 3b).

**Anchors:** 0 checked against `30d6df0548a61918bc6622786552c406cdc1adc8` (via `head-branch`): no findings, so nothing to verify.

Scope: generated `*/references/*` copies were excluded from the diff. `bundle:check` holds them byte-identical to their `shared/resources/` sources.

## Machine-Readable Findings

```yaml
reviewed_gate: task.344.gate.1.tick-in-pr-ref-name-guard.yml
findings: []
truncated_count: 0
```

## Recommended Actions

1. Proceed to `/finalise`. PR CI (Q3) is graded there on the final commit.
