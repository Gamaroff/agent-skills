# PR Review Report: PR #1136 — feat(task.395): readiness checks what the PR will hold

**Reviewed:** 2027-01-02
**PR:** [#1136](https://github.com/Gamaroff/agent-skills/pull/1136) — `feature/task.395.readiness-checks-what-the-pr-will-hold` → `develop` (OPEN)
**Work item:** [`task.395.readiness-checks-what-the-pr-will-hold.md`](./task.395.readiness-checks-what-the-pr-will-hold.md) — resolved via `branch-stem`
**Tracker:** [#1121](https://github.com/Gamaroff/agent-skills/issues/1121) — OPEN
**Verdict:** ⚠️ CONCERNS

---

**Scope of this review.** The conformance lens only (`--no-code`). Left out of the diff: the generated
`skills/*/references/` copies and the security probe records. `develop-bug-step-5-6-verify-loop.md` sits under
`references/` but is written by hand, so it was reviewed.

## Artifact Trail

| Artifact | Status | Detail |
|---|---|---|
| Implementation report | ✅ | `task.395.implementation.1.readiness-checks-what-the-pr-will-hold-initial-run.md` |
| Review report | ✅ | `task.395.review.1.readiness-checks-what-the-pr-will-hold.md` |
| QA reports | 7 | `task.395.qa.1` to `task.395.qa.7` |
| Gate | PASS | `task.395.gate.7.readiness-checks-what-the-pr-will-hold.yml` (100) |
| DoD | ❌ | not due: the task is not accepted yet |
| Sprint review | ❌ | not due: the task is not accepted yet |
| Open bugs | 0 | all 15 co-located bug reports are closed |
| Handover | ❌ | none needed |

## Acceptance Criteria Traceability

| Criterion | Evidence in diff | Status |
|---|---|---|
| 1. A non-record file gives `unreviewed-commits` | `shared/resources/tests/pr-readiness.test.mjs:501` | ✅ met |
| 2. Records give `ready` | `shared/resources/tests/pr-readiness.test.mjs:516` | ✅ met |
| 3. An untracked file gives `untracked-files` and no command runs | `shared/resources/tests/pr-readiness.test.mjs:576` | ✅ met |
| 4. The readiness table covers `untracked-files` and restoring on every exit | `shared/resources/develop-pipeline-step-4-create-pr.md:218` | ✅ met |
| 5. Files of a second guard run are restored | `shared/resources/tests/step-4-leak-check.test.mjs:239` | ✅ met |
| 6. Each command runs once | `shared/resources/tests/pr-readiness.test.mjs:914` | ✅ met |
| 7. A path is judged by its name alone | `shared/resources/tests/pr-readiness.test.mjs:531` | ✅ met |
| 8. Each new behaviour is mutation-proved | the mutation tables in QA reports 1 to 7 | ✅ met |
| 9. CI is green on the PR head | read by `/finalise` on the final commit | ⚠️ deferred |
| 10. Both breaking changes are in the changelog | `CHANGELOG.md:9`, `CHANGELOG.md:16` | ✅ met |
| 11. `configuration.md` states both rules | `docs/reference/configuration.md:529`, `docs/reference/configuration.md:534` | ✅ met |

The evidence lines are those of QA report 7. The reviewer found no coverage gap.

## Conformance Findings

```
[PC-1] consistency · medium · confidence: high — task.395.readiness-checks-what-the-pr-will-hold.md:316
  The rollback plan says no stored state changes, but the hold record has a new second line and the hold
  directory has moved. After a revert, the old Restore block cannot read the record: it deletes it, and any
  files still held are stranded.
  → State what changed, and that Restore Held Files must be run before the merge is reverted.

[PC-2] consistency · medium · confidence: high — task.395.readiness-checks-what-the-pr-will-hold.md:131
  The document says a project with no command configured sees no change, but the Pre-flight Guard runs in every
  Step 4 and has new stops.
  → Limit the sentence to the readiness script, and describe the guard's new stops with their way out.

[PC-3] consistency · medium · confidence: high — task.395.readiness-checks-what-the-pr-will-hold.md:233
  The Files Summary calls the advance-pipeline-lock.sh change a comment, but what --hold-state answers changed.
  Five changed files are missing from the list.
  → Describe the --hold-state change and add the five files.

[PC-4] consistency · low · confidence: high — task.395.readiness-checks-what-the-pr-will-hold.md:448
  The Implementation Summary says there is no deferred work. There are three items, and the document names one.
  → Point to the Deferred Work section and list the other two there.

[PC-5] consistency · low · confidence: high — task.395.readiness-checks-what-the-pr-will-hold.md:429
  The document says one cycle 4 change has no test. The implementation report says two have none.
  → Name the second: the C-locale sed change for macOS.

[PC-6] scope · low · confidence: medium — shared/resources/step4-hold.js:1
  The In Scope list does not cover the new hold and restore script, the hold-state rule, the Step 8 check or the
  resume rows.
  → Extend the list, and say these were added in QA.
```

Each finding was checked against the code before this report was written. For PC-1, the Restore block on
`develop` reads the whole record as one path, finds no directory of that name, and removes the record.

## Code Review Findings

Skipped (`--no-code`).

**Anchors:** 6 checked against `a3b599a14690ea1ca792aefcab0e12f78ed112b9` (via `head-branch`) — all verified (5 `ok`, 1 `unchecked-text`)

## Machine-Readable Findings

```yaml
reviewed_gate: task.395.gate.7.readiness-checks-what-the-pr-will-hold.yml
findings:
  - id: PC-1
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.395.readiness-checks-what-the-pr-will-hold/task.395.readiness-checks-what-the-pr-will-hold.md:316"
    anchor_check: ok
    finding: "The rollback plan says no stored state changes, but step4-hold.js now writes a second line to step4-hold-dir.txt and holds files in the git directory, so after a revert the old Restore block reads both lines as one path, finds no such directory, deletes the record and strands any files still held."
    suggested_action: "State in the rollback plan that the hold record's format and location changed, and that Restore Held Files must be run before the merge is reverted."
  - id: PC-2
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.395.readiness-checks-what-the-pr-will-hold/task.395.readiness-checks-what-the-pr-will-hold.md:131"
    anchor_check: ok
    finding: "The document says a project with no command configured sees no change, but the Pre-flight Guard runs in every Step 4 and step4-hold.js now halts there when an installed skill reaches another untracked path, when a stray name holds a newline, or when an earlier work item's files are still held."
    suggested_action: "Limit that sentence to the readiness script and describe the guard's new stops, with their way out, in the Breaking Changes section."
  - id: PC-3
    category: consistency
    severity: medium
    confidence: high
    ref: "docs/tasks/task.395.readiness-checks-what-the-pr-will-hold/task.395.readiness-checks-what-the-pr-will-hold.md:233"
    anchor_check: ok
    finding: "The Files Summary calls the advance-pipeline-lock.sh change a comment, but the diff changes what hold_state() answers (a hold directory that has gone is now pending until its listed files are back), and the list also omits the changed resume contract, Step 8 document, pause document, resume-detector prompt and advance-pipeline-lock.test.sh."
    suggested_action: "Describe the --hold-state behaviour change and add the five missing authored files to the Files Summary."
  - id: PC-4
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.395.readiness-checks-what-the-pr-will-hold/task.395.readiness-checks-what-the-pr-will-hold.md:448"
    anchor_check: ok
    finding: "The Implementation Summary says there is no deferred work, while the document's own Deferred Work section carries T395-CR7-1 and gate 7's recommendations.future also carries T395-CR4-1 (high, pre-existing) and T395-CR5-4, neither of which the document mentions."
    suggested_action: "Replace the word none with a pointer to the Deferred Work section and list T395-CR4-1 and T395-CR5-4 there as pre-existing follow-ups."
  - id: PC-5
    category: consistency
    severity: low
    confidence: high
    ref: "docs/tasks/task.395.readiness-checks-what-the-pr-will-hold/task.395.readiness-checks-what-the-pr-will-hold.md:429"
    anchor_check: ok
    finding: "The document says one cycle 4 change has no test, but the implementation report's cycle 4 entry says two have none, the second being the C-locale sed wrapper for macOS."
    suggested_action: "Name the untested C-locale sed change beside the untested instruction."
  - id: PC-6
    category: scope
    severity: low
    confidence: medium
    ref: "shared/resources/step4-hold.js:1"
    fix_path: "docs/tasks/task.395.readiness-checks-what-the-pr-will-hold/task.395.readiness-checks-what-the-pr-will-hold.md"
    anchor_check: unchecked-text
    finding: "The change replaces the Pre-flight Guard and Restore with a new 472-line script and also alters the lock's hold-state rule, Step 8 and the resume contract, while the In Scope list still covers only the readiness script, its table, the two loop documents, tests and docs."
    suggested_action: "Extend the In Scope list with the hold/restore script, the hold-state rule, the Step 8 check and the resume rows, noting that they were added in QA."
truncated_count: 0
```

## Recommended Actions

1. Correct the rollback plan (PC-1): as written, following it could strand held files.
2. Describe the guard's new stops (PC-2) and the `--hold-state` change (PC-3).
3. Bring the deferred work, the untested change and the scope list up to date (PC-4 to PC-6).
