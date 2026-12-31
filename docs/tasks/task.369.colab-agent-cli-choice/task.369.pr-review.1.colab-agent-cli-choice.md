# PR Review Report: PR #1075 — feat(task.369): let colab-workstation install a choice of agent CLIs

**Reviewed:** 2026-12-14
**PR:** [#1075](https://github.com/Gamaroff/agent-skills/pull/1075) — `feature/task.369.colab-agent-cli-choice` → `develop` (OPEN)
**Work item:** [`task.369.colab-agent-cli-choice.md`](./task.369.colab-agent-cli-choice.md) — resolved via `branch stem`
**Tracker:** [#1074](https://github.com/Gamaroff/agent-skills/issues/1074) — OPEN
**Verdict:** ⚠️ CONCERNS

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.369.implementation.1.colab-agent-cli-choice-initial-run.md (working tree; its updates are committed at Step 8) |
| Review report | ✅ | task.369.review.1.colab-agent-cli-choice.md |
| QA reports | 4 | task.369.qa.1 – qa.4 |
| Gate | PASS | task.369.gate.4.colab-agent-cli-choice.yml (100), reached 5c by the cosmetic-residue exit |
| DoD | — | not expected yet (status `ready-for-review`) |
| Sprint review | — | not expected yet |
| Open bugs | 0 | none |
| Handover | — | none |

## Acceptance Criteria Traceability

Traced by the conformance lens against the diff. Every criterion except the two below is met with diff evidence.

| Criterion | Evidence in diff | Status |
|---|---|---|
| `npm run test:remote` passes (CI parity), and `CI=true` for the colab test file | colab suites 95/95 under `CI=true`; test:remote 9926/9931 (2 `test-colab-runner.test.js` failures that also fail on develop) | ⚠️ partial |
| `npm run bundle:check` passes; every mutation in § 8 turned a test red | QA report 2 criterion 12: 130 skills, 0 problems; 12 of 12 covered | ✅ met (unticked in the document) |

## Conformance Findings

```
[PC-1] coverage · low · confidence: medium — docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md:282
  The criterion that npm run test:remote passes is unticked, and the recorded evidence (9926/9931,
  two test-colab-runner failures) shows it is not met as written, although both failures depend on
  the checkout directory name and also fail on develop.
  → Make the criterion true with recorded evidence (for example by fixing the checkout-name
    dependence) or record the pre-existing failures as its evidence, without rewording the criterion.

[PC-2] consistency · medium · confidence: high — docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md:15
  The frontmatter has github_issue 1074 but no pr_number field, so the document does not link to PR #1075.
  → Add pr_number: 1075 to the task frontmatter.

[PC-3] consistency · low · confidence: high — docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md:285
  The criterion is unticked although QA report 2 criterion 12 records bundle:check passing and 12 of
  12 mutations covered.
  → Tick the criterion and cite QA report 2's criterion 12 record as its evidence.
```

## Code Review Findings

Skipped (`--no-code`). The QA step ran the code reviewer on every cycle.

**Anchors:** 3 checked against `d238e3402804b49fbb880a760f1fd12991e73be5` (via `head-branch`). All verified.

**Diff scope:** `origin/develop...origin/feature/task.369.colab-agent-cli-choice`, excluding `*/references/*`. The PR changes no `references/` file, so the exclusion removed nothing.

## Machine-Readable Findings

```yaml
reviewed_gate: task.369.gate.4.colab-agent-cli-choice.yml
findings:
  - id: PC-1
    category: coverage
    severity: low
    confidence: medium
    ref: "docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md:282"
    anchor_check: ok
    finding: "The criterion that npm run test:remote passes is unticked, and the recorded evidence (9926/9931, two test-colab-runner failures) shows it is not met as written, although both failures depend on the checkout directory name and also fail on develop."
    suggested_action: "Make the criterion true with recorded evidence (for example by fixing the checkout-name dependence) or record the pre-existing failures as its evidence, without rewording the criterion."
  - id: PC-2
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md:15"
    anchor_check: ok
    finding: "The frontmatter has github_issue 1074 but no pr_number field, so the document does not link to PR #1075."
    suggested_action: "Add pr_number: 1075 to the task frontmatter."
  - id: PC-3
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md:285"
    anchor_check: ok
    finding: "The criterion is unticked although QA report 2 criterion 12 records bundle:check passing and 12 of 12 mutations covered."
    suggested_action: "Tick the criterion and cite QA report 2's criterion 12 record as its evidence."
truncated_count: 0
```

## Recommended Actions

1. Make criterion "`npm run test:remote` passes" true with evidence, or record the two failures that already exist on develop as its evidence (PC-1).
2. Add `pr_number: 1075` to the task frontmatter (PC-2).
3. Tick the bundle:check criterion, citing QA report 2 (PC-3).
