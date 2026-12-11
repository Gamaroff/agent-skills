# PR Review Report: PR #1060 — fix(task.360): /finalise refuses a bug report run without --bug

**Reviewed:** 2026-12-10
**PR:** [#1060](https://github.com/Gamaroff/agent-skills/pull/1060) — `feature/task.360.finalise-bug-path-follow-ups` → `develop` (OPEN)
**Work item:** [`task.360.finalise-bug-path-follow-ups.md`](./task.360.finalise-bug-path-follow-ups.md) — resolved via `branch-stem`
**Tracker:** [#1051](https://github.com/Gamaroff/agent-skills/issues/1051) — OPEN
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.360.implementation.1.finalise-bug-path-follow-ups-initial-run.md` |
| Review report | ✅ | `task.360.review.1.finalise-bug-path-follow-ups.md` |
| QA reports | 3 | `task.360.qa.1.…`, `task.360.qa.2.…`, `task.360.qa.3.…` |
| Gate | PASS | `task.360.gate.3.finalise-bug-path-follow-ups.yml` (100) |
| DoD | ❌ | not written yet; `/finalise` has not run |
| Sprint review | ❌ | not written yet; `/finalise` has not run |
| Open bugs | 0 | none |
| Handover | ❌ | none; nothing outstanding |

## Acceptance Criteria Traceability

The reviewer reported no coverage gap. The evidence below is from QA report 1.

| Criterion | Evidence in diff | Status |
|---|---|---|
| A bug path without `--bug` exits 1 with a HALT naming the re-run | `evals/shared/tests/finalise-bug-mode.test.mjs`, `the kind block, executed: …` | ✅ met |
| A `--bug` run and a story/task path resolve as before | the same executed test | ✅ met |
| Each 7.4 call HALTs on an unsubstituted path | `shared/resources/tests/finalise-6a-registry-staging.test.mjs`, `an unsubstituted or empty …` | ✅ met |
| Each 7.4 block HALTs on a non-zero engine exit | the same file, `an engine that exits non-zero …` | ✅ met |
| Each 7.4 table has a non-zero-exit HALT row | the same file, `Step 7.4: each table says …` | ✅ met |
| Performance: none | no runtime path changed | ✅ met |
| `bundle:check` clean; mutation proofs recorded | QA report 1, M1 to M7 | ✅ met |
| `npm run ci:fast` green | LAN server run: 9757 tests, 9754 pass, 0 fail, 3 skipped | ✅ met |
| CHANGELOG `[Unreleased]` cites (task 360) | `CHANGELOG.md` | ✅ met |
| The stale-prose scan finds none of its five phrases | `no finalise or develop-bug Step 7 prose describes hint-and-continue` | ✅ met |

## Conformance Findings

```
[PC-1] consistency · low · confidence: high — docs/tasks/task.360.finalise-bug-path-follow-ups/task.360.finalise-bug-path-follow-ups.md:56
  The Motivation says no bug report run without --bug can complete since the 7.7 guard landed, but QA cycle 3 (T360-QA-6) showed that guard passes when a task run binds the parent's stem, and the carried follow-up names only the --bug paragraph, the HALT text and the CHANGELOG, so this copy of the claim is untracked.
  → Qualify the sentence to say 7.7 refuses only when STEM is the bug prefix, and that a run bound to the parent's stem could pass it.
```

## Code Review Findings

Skipped (`--no-code`). The QA loop ran the code reviewer in each of its three cycles.

**Anchors:** 1 checked against `8e66c41c67998cfc90393332710d3e31c9fb8458` (via `head-branch`) — all verified

**Scope of the diff:** all 23 files. No path was excluded: the one `references/` file in the PR, `develop-bug-step-7-close-bug.md`, is written by hand, not generated.

## Machine-Readable Findings

```yaml
reviewed_gate: task.360.gate.3.finalise-bug-path-follow-ups.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.360.finalise-bug-path-follow-ups/task.360.finalise-bug-path-follow-ups.md:56"
    anchor_check: ok
    finding: "The Motivation says no bug report run without `--bug` can complete since the 7.7 guard landed, but QA cycle 3 (T360-QA-6) showed that guard passes when a task run binds the parent's stem, and the carried follow-up names only the `--bug` paragraph, the HALT text and the CHANGELOG, so this copy of the claim is untracked."
    suggested_action: "Qualify the sentence to say 7.7 refuses only when STEM is the bug prefix, and that a run bound to the parent's stem could pass it."
truncated_count: 0
```

## Recommended Actions

1. Qualify the Motivation sentence (PC-1).
2. Fix T360-QA-6, the same claim in the shipped text, as a follow-up.
