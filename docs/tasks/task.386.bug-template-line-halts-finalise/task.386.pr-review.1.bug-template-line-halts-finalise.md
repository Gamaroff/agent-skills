# PR Review Report: PR #1099 — fix(task.386): stop the bug template's filler line halting finalise

**Reviewed:** 2026-12-25
**PR:** [#1099](https://github.com/Gamaroff/agent-skills/pull/1099) — `feature/task.386.bug-template-line-halts-finalise` → `develop` (OPEN)
**Work item:** [`task.386.bug-template-line-halts-finalise.md`](./task.386.bug-template-line-halts-finalise.md) — resolved via `branch stem`
**Tracker:** [#1098](https://github.com/Gamaroff/agent-skills/issues/1098) — OPEN
**Verdict:** ✅ APPROVE

Conformance lens only (`--no-code`; the code lens ran in QA cycle 1). Excluded from the diff: the two generated `skills/finalise/references/` copies, byte-identical bundles of `shared/resources/` sources. The hand-written `develop-bug-step-3-investigate-fix.md` was kept in.

---

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | task.386.implementation.1.bug-template-line-halts-finalise-initial-run.md |
| Review report | ✅ | task.386.review.1.bug-template-line-halts-finalise.md |
| QA reports | 1 | task.386.qa.1.bug-template-line-halts-finalise.md |
| Gate | PASS | task.386.gate.1.bug-template-line-halts-finalise.yml (100) |
| DoD | ❌ | not yet written; `/finalise` writes it next |
| Sprint review | ❌ | not yet written; `/finalise` writes it next |
| Open bugs | 0 | none |
| Handover | ❌ | none for this item |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| Template and qa-story hold no filler | template and `qa-story/SKILL.md` hunks; template test | ✅ met |
| Either filler above the first iteration answers `missing`, exit 1, with line number | `finalise-preconditions.js` detection; two filler tests | ✅ met |
| Author text above the first iteration answers `ok` | author-sentence and bracket-note tests | ✅ met |
| `develop-bug` Step 3 and `qa-fix` say to delete it | step 3 item 4; both qa-fix sites | ✅ met |
| Fix-evidence prompt names `bug-iterations` as the only judge | prompt Step 4 hunk | ✅ met |
| Both mutation runs recorded in the QA report | QA report § Record criterion 7 | ✅ met |
| Existing tests pass; bundle, fast gate, validate pass | QA report; fast gate 9995 pass | ✅ met |
| CHANGELOG entry cites task 386 | `CHANGELOG.md` hunk | ✅ met |

## Conformance Findings

[PC-1] trail · low · confidence: high — `docs/tasks/task.386.bug-template-line-halts-finalise/task.386.bug-template-line-halts-finalise.md:231` ⚠️ unverified anchor (text-mismatch; the criterion is at line 221)
  The criterion about recording both mutation runs was still unticked although QA report 1 records them.
  → Tick it. Done in this review (staged for the acceptance commit).

[PC-2] consistency · low · confidence: medium — `docs/tasks/task.386.bug-template-line-halts-finalise/task.386.bug-template-line-halts-finalise.md:1`
  The task frontmatter had no `pr_number`, though PR #1099 is open.
  → Add `pr_number: 1099`. Done in this review (staged for the acceptance commit).

## Code Review Findings

Skipped (`--no-code`). Code lens ran in QA cycle 1: 0 bugs, 2 low cleanups.

**Anchors:** 2 checked against the PR head — 1 unverified (text-mismatch), 1 unchecked-text.

## Machine-Readable Findings

```yaml
reviewed_gate: task.386.gate.1.bug-template-line-halts-finalise.yml
findings:
  - id: PC-1
    category: trail
    severity: low
    confidence: high
    ref: "docs/tasks/task.386.bug-template-line-halts-finalise/task.386.bug-template-line-halts-finalise.md:231"
    anchor_check: text-mismatch
    finding: "The criterion about recording both mutation runs was still unticked although the QA report records them."
    suggested_action: "Tick the criterion in the task document."
  - id: PC-2
    category: consistency
    severity: low
    confidence: medium
    ref: "docs/tasks/task.386.bug-template-line-halts-finalise/task.386.bug-template-line-halts-finalise.md:1"
    anchor_check: unchecked-text
    finding: "The task frontmatter had no pr_number field although PR #1099 is open."
    suggested_action: "Add pr_number: 1099 to the task frontmatter."
truncated_count: 0
```

## Recommended Actions

1. None blocking. Both findings are already applied and staged; run `/finalise`.
