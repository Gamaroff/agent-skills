# PR Review Report: PR #1038 — fix(task.356): roadmap-tick refuses a none carrying an invisible character

**Reviewed:** 2026-12-07
**PR:** [#1038](https://github.com/Gamaroff/agent-skills/pull/1038) — `feature/task.356.roadmap-tick-invisible-char-none-keyword` → `develop` (OPEN)
**Work item:** [`task.356.roadmap-tick-invisible-char-none-keyword.md`](./task.356.roadmap-tick-invisible-char-none-keyword.md) — resolved via `branch stem`
**Tracker:** [#1034](https://github.com/Gamaroff/agent-skills/issues/1034) — OPEN
**Verdict:** ⚠️ CONCERNS

Scope: conformance lens only (`--no-code`, develop-task Step 5c; the code reviewer ran in QA cycle 1). The diff excludes `*/references/*`, which holds the two generated `roadmap-tick.js` copies. `bundle:check` verifies them, and no commit message or Files Summary names them as authored work.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.356.implementation.1.roadmap-tick-invisible-char-none-keyword-initial-run.md |
| Review report | ✅ | task.356.review.1.roadmap-tick-invisible-char-none-keyword.md |
| QA reports | 1 | task.356.qa.1.roadmap-tick-invisible-char-none-keyword.md |
| Gate | PASS | task.356.gate.1.roadmap-tick-invisible-char-none-keyword.yml (100) |
| DoD | ❌ | not yet: Step 7 writes it |
| Sprint review | ❌ | not yet: Step 7 writes it |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| F1: `none` + U+200B/200C/200D/2060/00AD refused as usage, run and `--check`, nothing written | `shared/resources/roadmap-tick.js:831-850`; Test H `assertRefused` | ✅ met |
| F2: plain `none` ticks; `none.md` and `hist​ory.md` tick as paths | Test H controls, Test B | ✅ met |
| P1: no performance bound | — | ✅ met (n/a) |
| Q1: mutation proofs, red names in the QA report | QA report § Mutation proofs, 4/4 covered | ✅ met |
| Q2: bundle:check and validate clean | implementation report Step 3; QA report | ✅ met |
| Q3: PR CI green on the head | pending, graded at `/finalise` | ⚠️ partial (by design) |
| M1: configuration.md names invisible characters | `docs/reference/configuration.md:319` | ✅ met |
| M2: CHANGELOG `(task 356)` entry | CHANGELOG.md `[Unreleased]` | ✅ met |
| Plan Phase 2 / review 1: Test H values written as `\u` escapes | test source holds literal characters | ❌ unmet (PC-1) |

## Conformance Findings

```
[PC-1] coverage · medium · confidence: high — shared/resources/tests/roadmap-tick.test.mjs:1513
  Test H writes its refused values, message probe and controls as literal invisible
  characters (bytes 342 200 213 for U+200B), not the \u escapes the plan (line 55) and
  review 1 required.
  → Rewrite each Test H value as a \u escape (none​, ​none, no​ne,
    hist​ory.md, ...).

[PC-2] trail · low · confidence: high — task.356.roadmap-tick-invisible-char-none-keyword.md:263
  The Implementation Summary claims every Test H value is a \u escape, which the test
  source contradicts.
  → Fixing PC-1 makes the claim true; otherwise correct the Approach line.
```

PC-1 was verified in-line: `od -c` on line 1513 shows the raw UTF-8 bytes `342 200 213`, and `grep -c '\\u200B'` on the test file counts 0.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 2 checked against `2ee508581ece` (via `head-branch`). All verified (`unchecked-text`: no line text was supplied).

## Machine-Readable Findings

```yaml
reviewed_gate: task.356.gate.1.roadmap-tick-invisible-char-none-keyword.yml
findings:
  - id: PC-1
    category: coverage
    severity: medium
    confidence: high
    ref: "shared/resources/tests/roadmap-tick.test.mjs:1513"
    anchor_check: unchecked-text
    finding: "Test H writes its refused values, message probe and controls as literal invisible characters, not the \\u escapes the plan and review 1 required."
    suggested_action: "Rewrite each Test H value as a \\u escape (none\\u200B, \\u200Bnone, no\\u200Bne, hist\\u200Bory.md, and so on)."
  - id: PC-2
    category: trail
    severity: low
    confidence: high
    ref: "docs/tasks/task.356.roadmap-tick-invisible-char-none-keyword/task.356.roadmap-tick-invisible-char-none-keyword.md:263"
    anchor_check: unchecked-text
    finding: "The Implementation Summary claims every Test H value is a \\u escape, which the test source contradicts."
    suggested_action: "Fixing PC-1 makes the claim true; otherwise correct the Approach line."
truncated_count: 0
```

## Recommended Actions

1. Rewrite Test H's values as `\u` escapes (PC-1), then confirm with `od -c` that the source holds no literal format character.
2. Re-check the Implementation Summary claim once PC-1 is fixed (PC-2).
