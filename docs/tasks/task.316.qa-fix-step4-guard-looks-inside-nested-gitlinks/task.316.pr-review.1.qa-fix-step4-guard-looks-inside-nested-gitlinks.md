# PR Review Report: PR #1028 — fix(qa-fix): Step 4 guard looks inside nested gitlinks (task 316)

**Reviewed:** 2026-12-04
**PR:** [#1028](https://github.com/Gamaroff/agent-skills/pull/1028) — `feature/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks` → `develop` (OPEN)
**Work item:** `task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks.md` — resolved via `branch stem` (the pipeline passed the document)
**Tracker:** none — the task has no linked tracker issue
**Verdict:** ✅ APPROVE

Scope: conformance lens only (`--no-code`; Step 5a already ran the code reviewer each cycle). Diff excluded `*/references/*`; this PR changes none of those paths. CI is not read here; `/finalise` gates it once.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.316.implementation.1 (initial run) |
| Review report | ✅ | task.316.review.1 |
| QA reports | 2 | task.316.qa.1, task.316.qa.2 |
| Gate | PASS | task.316.gate.2 (100); gate 1 was CONCERNS (90), both findings fixed |
| DoD | ❌ expected | not written until `/finalise` |
| Sprint review | ❌ expected | written by `/finalise` |
| Open bugs | 0 | none filed |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

The task has a criteria checklist, not a table. `criteria-drift.js` reports it unchanged from the reviewed wording. Every criterion is covered by committed scenarios and mutants in `tests/qa-fix-step4-guard.test.js` (70 of 70 pass) and the `SKILL.md` guard change; the lens found no unmet criterion.

## Conformance Findings

[PC-1] consistency · low · confidence: medium — pr_number
  The work item frontmatter has no `pr_number` although PR #1028 is open.
  → Add `pr_number: 1028` to the work item frontmatter.

[PC-2] scope · low · confidence: medium — docs/development/project-completion-roadmap.md
  The branch carries commit `aeaf6bdf7` (roadmap rows for tasks 353 and 354), which was on the local `develop` but not on `origin/develop`, so PR #1028 includes it. No task 316 criterion or Files Summary entry mentions it. Verified: `gh pr diff 1028 --name-only` lists the roadmap file.
  → Record it in the Files Summary, or move it out of this PR.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 2 checked against `b69f20f66` (via `head-branch`) — neither is a `path:line`, so both read `no-line`.

## Machine-Readable Findings

```yaml
reviewed_gate: task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: medium
    ref: "pr_number"
    fix_path: "docs/tasks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks.md"
    anchor_check: no-line
    finding: "The work item frontmatter has no pr_number although PR #1028 is open."
    suggested_action: "Add pr_number: 1028 to the work item frontmatter."
  - id: PC-2
    category: scope
    severity: low
    confidence: medium
    ref: "docs/development/project-completion-roadmap.md"
    fix_path: "docs/tasks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks.md"
    anchor_check: no-line
    finding: "The branch carries roadmap commit aeaf6bdf7 (rows for tasks 353 and 354), which was unpushed on local develop and no criterion or Files Summary entry mentions it."
    suggested_action: "Record the commit in the Files Summary, or move it out of this PR."
truncated_count: 0
```

## Recommended Actions

1. Add `pr_number: 1028` to the work item frontmatter (`/finalise` may write it).
2. Note the roadmap commit `aeaf6bdf7` in the Files Summary; it is harmless docs, and a squash merge carries it either way.
