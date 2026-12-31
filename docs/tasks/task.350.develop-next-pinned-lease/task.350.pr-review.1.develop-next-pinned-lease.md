# PR Review Report: PR #1024 — fix(develop-next): pin every force-push lease to the SHA it checked (task 350)

**Reviewed:** 2026-12-04
**PR:** [#1024](https://github.com/Gamaroff/agent-skills/pull/1024) — `feature/task.350.develop-next-pinned-lease` → `develop` (OPEN)
**Work item:** [`task.350.develop-next-pinned-lease.md`](./task.350.develop-next-pinned-lease.md) — resolved via `branch-stem`
**Tracker:** [#1007](https://github.com/Gamaroff/agent-skills/issues/1007) — OPEN
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.350.implementation.1.develop-next-pinned-lease-initial-run.md (working tree; committed at Step 8) |
| Review report | ✅ | task.350.review.1.develop-next-pinned-lease.md |
| QA reports | 1 | task.350.qa.1.develop-next-pinned-lease.md |
| Gate | WAIVED | task.350.gate.1.develop-next-pinned-lease.yml (90) — QA-1 waived by the owner |
| DoD | ❌ | not yet — work item is `ready-for-review`; `/finalise` has not run |
| Sprint review | ❌ | not yet — written by `/finalise` |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| F1 — no bare `force-with-lease` in develop-next SKILL.md | `skills/develop-next/SKILL.md` — every push and recovery names `<branch>:<sha>` | ✅ met |
| F2 — stale-arm race refused, recovery refused | test "pre-tick `stale` push: a push to the branch after the guard is refused…" | ✅ met |
| F3 — refusal-block race refused, recovery refused | test "refusal block push: a push to the branch after the tick is refused…" | ✅ met |
| F4 — existing flows unchanged | 34 pre-existing tests in `tick-in-pr-blocks.test.mjs` pass | ✅ met |
| P1 — no new fetch | one local `git rev-parse` added | ✅ met |
| Q1 — mutation-proved push sites | QA report 1, Code Review → mutation-proven lines | ✅ met |
| Q2 — `test:remote` plain and `CI=true`, `bundle:check`, `quick_validate` | QA report 1 Q2 row | ✅ met |
| M1 — CHANGELOG cites `(task 350)` | `CHANGELOG.md` `[Unreleased]` → `### Fixed` | ✅ met |

## Conformance Findings

None.

## Code Review Findings

Skipped (`--no-code`) — `/qa-task` ran the code reviewer over this diff in QA cycle 1 (CR-1, CR-2, both advisory and routed to the gate's `recommendations.future`).

**Anchors:** 0 checked against `8591c5403` (via `local HEAD`) — no findings to anchor.

Scope note: generated `*/references/*` copies excluded from the diff; this PR changes none.

## Machine-Readable Findings

```yaml
reviewed_gate: task.350.gate.1.develop-next-pinned-lease.yml
findings: []
truncated_count: 0
```

## Recommended Actions

1. Proceed to `/finalise`. The gate's waiver is the recorded override for its Step 3b.1 zero-guard on the two changed blocks.
