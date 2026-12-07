# PR Review Report: PR #1038 — fix(task.356): roadmap-tick refuses a none carrying an invisible character

**Reviewed:** 2026-12-07
**PR:** [#1038](https://github.com/Gamaroff/agent-skills/pull/1038) — `feature/task.356.roadmap-tick-invisible-char-none-keyword` → `develop` (OPEN)
**Work item:** [`task.356.roadmap-tick-invisible-char-none-keyword.md`](./task.356.roadmap-tick-invisible-char-none-keyword.md) — resolved via `branch stem`
**Tracker:** [#1034](https://github.com/Gamaroff/agent-skills/issues/1034) — OPEN
**Verdict:** ✅ APPROVE

Scope: conformance lens only (`--no-code`, develop-task Step 5c, QA cycle 2; the code reviewer ran as the cycle 2 refute pass). The diff excludes `*/references/*`, which holds the two generated `roadmap-tick.js` copies. `bundle:check` verifies them, and no commit message or Files Summary names them as authored work. This re-review follows pr-review 1 (CONCERNS: PC-1 and PC-2), both fixed in `c784de17a`.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.356.implementation.1.roadmap-tick-invisible-char-none-keyword-initial-run.md |
| Review report | ✅ | task.356.review.1.roadmap-tick-invisible-char-none-keyword.md |
| QA reports | 2 | task.356.qa.1.roadmap-tick-invisible-char-none-keyword.md, task.356.qa.2.roadmap-tick-invisible-char-none-keyword.md |
| Gate | PASS | task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml (100) |
| DoD | ❌ | not yet: Step 7 writes it |
| Sprint review | ❌ | not yet: Step 7 writes it |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| F1: `none` + U+200B/200C/200D/2060/00AD refused as usage, run and `--check`, nothing written | `shared/resources/roadmap-tick.js` keyword fold; Test H `assertRefused` | ✅ met |
| F2: plain `none` ticks; `none.md` and the `hist…ory.md` control tick as paths | Test H controls, Test B | ✅ met |
| P1: no performance bound | — | ✅ met (n/a) |
| Q1: mutation proofs, red names in the QA report | QA reports 1 and 2, mutation-proof lines | ✅ met |
| Q2: bundle:check and validate clean | QA report 2 | ✅ met |
| Q3: PR CI green on the head | graded at `/finalise` | ⚠️ partial (by design) |
| M1: configuration.md names invisible characters | `docs/reference/configuration.md` | ✅ met |
| M2: CHANGELOG `(task 356)` entry | CHANGELOG.md `[Unreleased]` | ✅ met |
| Plan Phase 2 / review 1: Test H values written as escapes | Test H holds `\u{…}` escapes, 0 literal format characters | ✅ met (PC-1 of review 1 fixed) |

## Conformance Findings

None.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 0 checked against `63d2c297732e` (via `head-branch`). All verified (none to check).

The Change Log append-only check against the merge base is `ok`.

## Machine-Readable Findings

```yaml
reviewed_gate: task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml
findings: []
truncated_count: 0
```

## Recommended Actions

1. Proceed to `/finalise`. The advisory cleanup from QA cycle 2 (a U+FEFF comment at `roadmap-tick.js:827`) is in gate 2's `recommendations.future`.
