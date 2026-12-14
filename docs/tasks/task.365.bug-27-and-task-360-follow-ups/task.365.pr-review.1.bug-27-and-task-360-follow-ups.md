# PR Review Report: PR #1073 — Close the follow-ups from bug 27 and task 360

**Reviewed:** 2026-12-14
**PR:** [#1073](https://github.com/Gamaroff/agent-skills/pull/1073) — `feature/task.365.bug-27-and-task-360-follow-ups` → `develop` (OPEN)
**Work item:** [`task.365.bug-27-and-task-360-follow-ups.md`](./task.365.bug-27-and-task-360-follow-ups.md) — resolved via `branch stem`
**Tracker:** [#1064](https://github.com/Gamaroff/agent-skills/issues/1064) — OPEN
**Verdict:** ✅ APPROVE

Scope: the conformance lens only (`--no-code`); the QA step already ran the code reviewer on this diff, twice (cycle 2 as a whole-branch refute pass). Bundled `references/` copies were excluded from the diff, as they are generated.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.365.implementation.1.bug-27-and-task-360-follow-ups-initial-run.md (latest updates are uncommitted by design until Step 8) |
| Review report | ✅ | task.365.review.1.bug-27-and-task-360-follow-ups.md |
| QA reports | 2 | task.365.qa.1…md, task.365.qa.2…md |
| Gate | PASS | task.365.gate.2.bug-27-and-task-360-follow-ups.yml (95) |
| DoD | ❌ | not expected yet: `/finalise` is Step 7, still ahead |
| Sprint review | ❌ | not expected yet |
| Open bugs | 0 | bugs 1 and 2 are Closed; general bug 28 is filed and not part of this task |
| Handover | ❌ | none |

## Acceptance Criteria Traceability

| Criterion | Evidence | Status |
|---|---|---|
| Runner test for a failing `git ls-files` | `tests/test-remote-runner.test.js` | ✅ met |
| `PRIOR_DOD` one number, HALT on an unreadable file | `skills/finalise/SKILL.md` PRIOR_DOD block; executed tests | ✅ met |
| Both blocks HALT on an unsubstituted or empty `DOC_FILE` | executed tests, bash and zsh | ✅ met |
| A test fails on a block that reads `$DOC_FILE` unset | population test with a non-vacuity floor | ✅ met |
| Section 8 mutations red, recorded in the QA report | QA reports 1 and 2 | ✅ met |
| Full suite, `lint:shell`, `validate` | server run; criterion 7 carries the owner's approval | ✅ met |
| Docs wording and CHANGELOG entry | `docs/contributing/testing-remote.md`, `CHANGELOG.md` | ✅ met |

## Conformance Findings

[PC-1] consistency · low · confidence: medium — `docs/tasks/task.365.bug-27-and-task-360-follow-ups/task.365.bug-27-and-task-360-follow-ups.md`
  The work item frontmatter has no `pr_number` field, although PR #1073 is open for this branch. A grep for `pr_number` in the document found nothing.
  → Add `pr_number: 1073` to the frontmatter, which `/finalise` can do.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 1 checked against `1b75df2bcc1da0ccdd6d6ea5ffa8fda8cdbad911` (via `head-branch`) — all verified (the one `ref` names a file, so it carries no line: `no-line`).

## Machine-Readable Findings

```yaml
reviewed_gate: task.365.gate.2.bug-27-and-task-360-follow-ups.yml
findings:
  - id: PC-1
    category: consistency
    severity: low
    confidence: medium
    ref: "docs/tasks/task.365.bug-27-and-task-360-follow-ups/task.365.bug-27-and-task-360-follow-ups.md"
    anchor_check: no-line
    finding: "The work item frontmatter has no pr_number field, although PR #1073 is open for this branch. A grep for pr_number in the document found nothing."
    suggested_action: "Add pr_number: 1073 to the frontmatter, which /finalise can do."
truncated_count: 0
```

## Recommended Actions

1. Run `/finalise`; let it record `pr_number: 1073`.
