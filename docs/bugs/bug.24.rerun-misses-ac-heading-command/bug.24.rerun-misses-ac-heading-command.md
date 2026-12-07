---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Minor'
priority: 'Low'
created: '2026-12-07'
related: 'none — cross-cutting (no single owner)'
description: 'finalise-rerun-at-head.js answers none-named, and runs nothing, when the criteria section holds a readable criterion while an AC heading elsewhere names a listed rerunAtHead command'
---

**Bug ID**: bug.24.rerun-misses-ac-heading-command
**Related**: None — cross-cutting bug (no single owner). Found during [task 347](../../tasks/task.347.task-326-waived-residual/task.347.task-326-waived-residual.md) Phase 1.
**Status**: 🆕 New
**Priority**: Low
**Severity**: Minor
**Created**: 2026-12-07
**Assigned To**: unassigned
**QA Engineer**: Claude (develop-task, task.347 Step 3)

---

## Bug Description

**Summary**: `finalise-rerun-at-head.js` (`/finalise`'s "re-run at head" engine) answers `none-named` when the document's criteria section holds a criterion it can read (a numbered or checkbox line) and a listed `finalise.rerunAtHead` command appears only under an AC heading outside that list. The command is never run, and nothing says so.

**Expected Behavior**: The engine's own fallback branch treats an AC heading (`RE_AC_HEADING`, `finalise-rerun-at-head.js:269`) that holds criteria (`holdsCriteria`, `:469`) as a place where criteria stand. When a listed command shows there and no read criterion names it, the answer should be `scan-broken` (fail closed, with a message naming the command), not `none-named`.

**Actual Behavior**: When `readCriteriaEntries` returns at least one entry, the branch at `finalise-rerun-at-head.js:1106-1107` is skipped. Only the entries' own text is compared with the list (`namedCommands`), so a command under `## AC1 …` (or on a non-checkbox line under a `### AC1` inside the section) answers `none-named`.

**Impact**: A command that a document presents as a criterion is not re-run at the head, and the engine reports nothing. Mitigation today: `/finalise`'s AC agent still grades the criterion, and it would have no re-run evidence for it. So the miss is likely to surface as a failed criterion rather than a silent pass. That is why the severity is Minor.

---

## Reproduction Steps

**Environment**: Linux, Node from mise, repository at `952492faa` (`feature/task.347.task-326-waived-residual`, `shared/` identical to `develop` `db55d1657`).

**Steps to Reproduce**:

1. Copy `shared/resources/tests/finalise-rerun-at-head.test.mjs` to a scratch name in the same directory.
2. Append a test that calls `reader(t)` (config `finalise.rerunAtHead: [echo a]`) on `head + block + tail`, where `head = "# T\n\n## Success Criteria\n\nSee below.\n\n"` and `tail = "\n## AC1 x\n\n- \`echo a\` passes\n\n## Other\n\nNone.\n"`.
3. Print `read(doc).reason` for each block below, then delete the copy.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

**Test Output** (task 347 probe, 2026-12-07):

| `{block}` | Answer |
| --- | --- |
| `1. <!-- c` / two-space fence / `  -->` / two-space fence | `none-named` |
| `1. text` / two-space fence / `  x` / two-space fence | `none-named` |
| `1. <!-- c` / three-space fence | `none-named` |
| `1. text` (no fence) | `none-named` ← the defect, in its smallest form |
| `- <!-- c` / two-space fence | `scan-broken` |
| (empty) | `scan-broken` |
| column-0 `<!-- c` / fence / `-->` | `scan-broken` |
| `` 1. `echo a` passes `` (control: a read criterion names it) | `ran` |

The comment and the fence play no part: `1. text` alone gives the same answer. Task 326's gate 8 attributed the `1. <!-- c` shape to `withoutComments`; that attribution was wrong.

**Related Files**:

- `shared/resources/finalise-rerun-at-head.js`: the entries branch (`:1106` on), `RE_AC_HEADING` (`:269`), `holdsCriteria` (`:469`), `partsOf` (`:328`)
- `shared/resources/criteria-section.js`: `RE_NUMBERED` (`:28`), `readCriteriaEntries` (`:100`)

---

## Scope & Impact

**Reference**: `/finalise` re-run-at-head (task 319 and its follow-ups 320 and 326). The finding was carried in task 326 gate 8 `recommendations.future` and classified in task 347 Phase 1.

**How It Failed**: The empty-entries branch searches AC headings for a hidden listed command. The entries branch does not, so a document that mixes a readable criteria list with an AC heading falls between the two.

**Why it was not fixed in task 347**: task 347 § 4 allows a fix only when it is local. This one isn't. A fail-closed check over AC headings in the entries branch has to decide every case the empty branch has decided over more than ten review findings (T319-CR-805, T319-CR-1003, T320-CR-101 to 305, T326-CR-301 to 501): heading levels inside and outside the section, comments, fences, HTML blocks, and lines under an AC heading that a checkbox entry already covers. It also changes answers on documents that read `none-named` today. It needs its own plan, a corpus comparison under a non-empty `rerunAtHead` list, and its own QA loop.

**Suggested fix direction**: in the entries branch, return `scan-broken` when a part under an AC heading (any level, as `holdsCriteria` reads it), with the comments removed, shows a listed command that no entry names. Do not run it: running commands found under AC headings widens what executes. Hold it with the probe table above as tests (red first), and use the `ran` and `none-named` (no AC heading) rows as controls.

---

## Developer Fix Cycle

[This section will be filled by developer during fix process]

### Iteration 1

#### Investigation (New → In Progress)

**Date**: [Date]
**Developer**: [Name]

[Investigation notes, root cause analysis]

#### Fix Implementation (In Progress → Ready for QA)

**Date**: [Date]

**Root Cause**: [Explanation]

**Fix Description**: [What was changed]

**Files Modified**:

- [file1.ts]

**Testing**: [How the fix was tested]

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: [Date]
**QA Engineer**: [Name]

**Verification Result**: ✅ Fixed | ⚠️ Still Failing

**Notes**: [Testing notes]

**Decision**: Closed | Reopened

---

## Status History

| Date       | Status | Changed By | Notes                                      |
| ---------- | ------ | ---------- | ------------------------------------------ |
| 2026-12-07 | New    | Claude     | Bug created from task 347 Phase 1 probe    |

---

## Resolution Summary

[Will be completed when bug is closed]

**Final Status**: [Closed status]
**Total Iterations**: [Number]
**Time to Resolution**: [Duration]
**Final Fix Details**: [Summary]
**Lessons Learned**: [Key takeaways]
