# PR Review Report: PR #1102 — QA grades every criterion the way finalise does

**Reviewed:** 2026-12-27
**PR:** [#1102](https://github.com/Gamaroff/agent-skills/pull/1102) — `feature/task.374.qa-grades-every-criterion-like-finalise` → `develop` (open)
**Work item:** [`task.374.qa-grades-every-criterion-like-finalise.md`](./task.374.qa-grades-every-criterion-like-finalise.md) — resolved via `branch-stem`
**Tracker:** [#1094](https://github.com/Gamaroff/agent-skills/issues/1094) — open
**Verdict:** ✅ APPROVE

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.374.implementation.1…md`; its latest entries are committed at Step 8 |
| Review report | ✅ | `task.374.review.1…md` |
| QA reports | 7 | `task.374.qa.1` to `qa.7` |
| Gate | PASS | `task.374.gate.7…yml` (100) |
| DoD | ❌ | not due until finalise |
| Sprint review | ❌ | not due until finalise |
| Open bugs | 0 | bugs 1 to 7 closed |
| Handover | ❌ | none needed |

## Acceptance Criteria Traceability

Criteria are numbered in the order of the task document. Evidence is gate 7's citation.

| Criterion | Evidence in diff | Status |
|---|---|---|
| 1. A missing grade is named | `shared/resources/criteria-grades.js:102` | ✅ met |
| 2. Behaviour PASS needs a test citation | `shared/resources/criteria-grades.js:141` | ✅ met |
| 3. Failing members of a set are named | `shared/resources/criteria-grades.js:181` | ✅ met |
| 4. A citation must resolve | `shared/resources/criteria-grades.js:160` | ✅ met |
| 5. A record criterion needs a record citation | `shared/resources/criteria-grades.js:239` | ✅ met |
| 6. A grade must agree with the gate verdict | `shared/resources/criteria-grades.js:268` | ✅ met |
| 7. Internal reasons are validated | `shared/resources/internal-boundary.js:78` | ✅ met |
| 8. The read-back refuses three fixtures | `shared/resources/tests/qa-read-back.test.mjs:1019` | ✅ met |
| 9. Both story dispatches carry `record_criteria` | `shared/resources/tests/record-criteria-dispatch.test.mjs:162` | ✅ met |
| 10. Step 3c refuses a prose-led reason | `skills/finalise/SKILL.md:1134` | ✅ met |
| 11. Read-back median under 10 s | cycle-7 QA report, performance record | ✅ met |
| 12. Kind names match finalise's | `shared/resources/criteria-grades.js:23` | ✅ met |
| 13. Mutations M1 to M7 recorded | cycle-7 QA report, mutation record | ✅ met |
| 14. Three skills validate | cycle-7 QA report, validate record | ✅ met |
| 15. CI is green on the PR head | checks pending | ⚠️ partial |
| 16. Both QA skills cite the record rule | `skills/qa-task/SKILL.md:50` | ✅ met |
| 17. Step 3a pairs each named item | `skills/finalise/SKILL.md:639` | ✅ met |
| 18. Test-count comments are checked | `skills/qa-task/SKILL.md:967` | ✅ met |
| 19. CHANGELOG entry | `CHANGELOG.md:9` | ✅ met |

## Conformance Findings

[PC-1] consistency · low · confidence: high — `shared/resources/tests/record-criteria-dispatch.test.mjs:6`
  The file's header comment still says no story form carries the `record_criteria` token, but the test now requires it on the story forms.
  → Update the header comment to name both the task and story forms.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 1 checked against `1afc2ef47` (via the PR head) — all verified. Bundled `references/` copies were left out of the reviewed diff.

## Machine-Readable Findings

```yaml
reviewed_gate: task.374.gate.7.qa-grades-every-criterion-like-finalise.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: high
    ref: "shared/resources/tests/record-criteria-dispatch.test.mjs:6"
    anchor_check: ok
    finding: "The file's header comment still says no story form carries the record_criteria token, but the test now requires it on the story forms."
    suggested_action: "Update the header comment to say both the task-variant and story-variant dispatch forms carry record_criteria."
truncated_count: 0
```

## Recommended Actions

1. Fix the header comment in the next change to that test file.
