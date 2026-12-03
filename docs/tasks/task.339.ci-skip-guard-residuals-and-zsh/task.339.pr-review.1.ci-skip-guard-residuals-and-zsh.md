# PR Review Report: PR #1009 — fix(ci-skip): task 324 residuals and is_docs under zsh (task 339)

**Reviewed:** 2026-12-03
**PR:** PR #1009 (https://github.com/Gamaroff/agent-skills/pull/1009), branch `feature/task.339.ci-skip-guard-residuals-and-zsh` into `develop` (open)
**Work item:** [`task.339.ci-skip-guard-residuals-and-zsh.md`](./task.339.ci-skip-guard-residuals-and-zsh.md), found by the `branch-stem` rule
**Tracker:** none (no tracker issue is linked)
**Verdict:** ✅ APPROVE

Scope: the `origin/develop...origin/feature/task.339.ci-skip-guard-residuals-and-zsh` diff, without `*/references/*`. The branch changes no file under `references/`, so the exclusion removed nothing. Only the conformance lens ran (`--no-code`). QA's Step 3b had already run the code lens on this diff.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.339.implementation.1.ci-skip-guard-residuals-and-zsh-initial-run.md |
| Review report | ✅ | task.339.review.1.ci-skip-guard-residuals-and-zsh.md |
| QA reports | 1 | task.339.qa.1.ci-skip-guard-residuals-and-zsh.md |
| Gate | PASS | task.339.gate.1.ci-skip-guard-residuals-and-zsh.yml (100) |
| DoD | ❌ | not written yet; Step 7 writes it |
| Sprint review | ❌ | not written yet; Step 7 writes it |
| Open bugs | 0 | — |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| `DOCS_PATTERNS-x` message does not say "upper case" | `check-ci-skip.mjs` `NOT_THE_NAME`; test "exit 2: DOCS_PATTERNS-x as an env: key is not the exact name…" | ✅ met |
| A `with:` input `docs_patterns` passes; `MY_DOCS_PATTERNS`, `docs_patterns_x` pass | `isEnvMap` in `walk()`; tests in `check-ci-skip.test.js` | ✅ met |
| `LIMITS` and the runbook state the Linux/macOS runner assumption | `check-ci-skip.mjs:60`; `docs/runbooks/ci-docs-only-skip.md` | ✅ met |
| `is_docs` gives bash's answers under zsh, in both templates | `emulate -L sh` guard; a zsh test in each `classify-changes.test.js` | ✅ met |
| The two `is_docs` bodies are identical | parity test | ✅ met |
| Mutations recorded in the QA report | QA report § Mutation record (5/5 covered) | ✅ met |
| Probe re-run: 0 overblocked, 0 reproduced | `task.339.qa.1.security.run.json` | ✅ met |
| `Test` and `ShellCheck` CI pass on the PR head | pending; `/finalise` grades it | ⚠️ partial (not yet gradable) |
| CHANGELOG cites (task 339) | `CHANGELOG.md` `[Unreleased]` | ✅ met |

## Conformance Findings

```
[PC-1] consistency · low · confidence: high — pr_number
  The task frontmatter has no pr_number field. PR #1009 is open for this work, and sibling tasks record pr_number.
  → Add pr_number: 1009 to the task document's frontmatter.

[PC-2] consistency · low · confidence: medium — docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.ci-skip-guard-residuals-and-zsh.md:192
  The develop Change Log row says 9 tests. The diff adds 7: 5 guard tests and 1 zsh test per template.
  → Give the right count in a new Change Log row. Do not edit the existing row: the log is append-only.
```

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 2 checked against `d06228cb46f26ca84b8c82ff58a42cc7f108f0df` (via `head-branch`). PC-1 has no line, so there was none to check. PC-2's text was not checked. 0 anchors are unverified.

## Machine-Readable Findings

```yaml
reviewed_gate: task.339.gate.1.ci-skip-guard-residuals-and-zsh.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: high
    ref: "pr_number"
    fix_path: "docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.ci-skip-guard-residuals-and-zsh.md"
    anchor_check: no-line
    finding: "The task frontmatter has no pr_number field, although PR #1009 is open for this work and sibling tasks record pr_number."
    suggested_action: "Add pr_number: 1009 to the task document's frontmatter."
  - id: PC-2
    category: consistency
    severity: low
    confidence: medium
    ref: "docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.ci-skip-guard-residuals-and-zsh.md:192"
    anchor_check: unchecked-text
    finding: "The develop Change Log row says 9 tests, but the diff adds 7 new test cases (5 guard tests and 1 zsh test per template)."
    suggested_action: "Correct the count in a new Change Log row rather than editing the existing row, since the log is append-only."
truncated_count: 0
```

## Recommended Actions

1. Add `pr_number: 1009` to the task frontmatter (PC-1).
2. Give the right test count in a new Change Log row (PC-2).
