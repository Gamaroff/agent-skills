# PR Review Report: PR #1105 — fix(task.387): the docs-only CI check stops completely and fits its time limit (#1104)

**Reviewed:** 2026-12-28
**PR:** [#1105](https://github.com/Gamaroff/agent-skills/pull/1105) — `feature/task.387.docs-only-ci-check-time-limit` → `develop` (OPEN)
**Work item:** [`task.387.docs-only-ci-check-time-limit.md`](./task.387.docs-only-ci-check-time-limit.md) — resolved via `branch stem`
**Tracker:** [#1104](https://github.com/Gamaroff/agent-skills/issues/1104) — OPEN
**Verdict:** ✅ APPROVE

Conformance lens only (`--no-code`, effort medium). Generated bundled copies under `*/references/*` were left out of the reviewed patch.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.387.implementation.1.docs-only-ci-check-time-limit-initial-run.md |
| Review report | ✅ | task.387.review.1.docs-only-ci-check-time-limit.md |
| QA reports | 1 | task.387.qa.1.docs-only-ci-check-time-limit.md |
| Gate | PASS | task.387.gate.1.docs-only-ci-check-time-limit.yml (100) |
| DoD | ❌ | not expected yet: written at finalise |
| Sprint review | ❌ | not expected yet: written at finalise |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| After a timeout, nothing the check started is left running | `shared/resources/ci-tree-equivalence.js`, `shared/resources/tests/ci-tree-equivalence.test.mjs` | ✅ met |
| The same after an external SIGTERM or SIGINT | the same two files | ✅ met |
| A check that does not pass writes why, and the finalise poll shows it | `shared/resources/finalise-ci-poll.sh`, `evals/shared/tests/finalise-6c-head-read.test.mjs` | ✅ met |
| `test:docs` holds every test that reads `docs/` or `CHANGELOG.md` | `tests/docs-check-coverage.test.js`, `package.json` | ✅ met |
| The new check takes at most 285 s | `skills-config.yaml`; QA report: median 238 s of five runs | ✅ met |
| `npm run ci`, `bundle:check` and the three skill validations pass | QA report; PR checks green on ee523958e | ✅ met |
| Each mutation in the testing strategy turns a test red | QA report, eight mutations | ✅ met |
| Changelog and configuration reference updated | `CHANGELOG.md`, `docs/reference/configuration.md` | ✅ met |

## Conformance Findings

[PC-1] consistency · low · confidence: high — `task.387.docs-only-ci-check-time-limit.md`
The task document's frontmatter has no pr_number field, although PR #1105 is open for this work.
→ Add pr_number: 1105 to the task frontmatter.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 1 checked against `f5cb7e4a5` (via `head-branch`) — all verified (`no-line`)

## Machine-Readable Findings

```yaml
reviewed_gate: task.387.gate.1.docs-only-ci-check-time-limit.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.387.docs-only-ci-check-time-limit/task.387.docs-only-ci-check-time-limit.md"
    anchor_check: no-line
    finding: "The task document's frontmatter has no pr_number field, although PR #1105 is open for this work."
    suggested_action: "Add pr_number: 1105 to the task frontmatter."
truncated_count: 0
```

## Recommended Actions

1. Add `pr_number: 1105` to the task frontmatter (carried into the acceptance commit).
