---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Minor'
priority: 'Low'
created: '2026-12-07'
related: 'none — cross-cutting (no single owner)'
description: 'A skills-config.yaml whose second document (after a mid-file ---) is indented whole is read as the defaults, because writtenKeys takes one indent reference for the whole file'
---

**Bug ID**: bug.25.config-indent-mid-file-document
**Related**: None — cross-cutting bug (no single owner). Found during [task 347](../../tasks/task.347.task-326-waived-residual/task.347.task-326-waived-residual.md) QA cycle 4 (code-review CR-1).
**Status**: 🆕 New
**Priority**: Low
**Severity**: Minor
**Created**: 2026-12-07
**Assigned To**: unassigned
**QA Engineer**: Claude (develop-task, task.347 QA cycle 4)

---

## Bug Description

**Summary**: In `shared/resources/ci-tree-equivalence.js`, `writtenKeys` measures every row against the indent of the file's first significant row (`rows[0]`). A document that starts after a `---` in the middle of the file, and is indented whole, has rows deeper than `rows[0]`. They are skipped as nested, so their keys are neither read nor refused, and the file gives the defaults.

**Expected Behavior**: The reader should refuse such a file, as it refuses a file indented whole from its first row ("a `ci`, `pipeline` or `finalise` key in any spelling that the parse does not read: in a file indented whole", `docs/reference/configuration.md`). Alternatively it could read the key. It must not fall back to the defaults in silence.

**Actual Behavior**: `parsePipelineConfig("a: 1\n---\n  pipeline:\n    pushRecordCommits: eager\n")` returns `{ pushRecordCommits: "batched" }`. The same happens with `--- !!map` or `--- &root` in place of the bare `---`. The ci path gives `enabled: true` for the same shape around `ci.docsOnly.enabled: false`.

**Impact**: The file has to hold two YAML documents, and the second has to be indented whole. No tracked file has this shape, and real YAML loaders read only the first document of a config in most tools. Hence Minor.

---

## Reproduction Steps

**Environment**: Linux, Node from mise. The same answer comes from `develop` `db55d1657` and from `feature/task.347.task-326-waived-residual` `418d7e18c`.

**Steps to Reproduce**:

1. `command node -e 'const c=require("./shared/resources/ci-tree-equivalence.js");console.log(c.parsePipelineConfig("a: 1\n---\n  pipeline:\n    pushRecordCommits: eager\n"))'`
2. Repeat with `--- !!map` in place of `---`.

**Frequency**: Always.

---

## Evidence

| Input | develop `db55d1657` | task 347 `418d7e18c` |
| --- | --- | --- |
| `a: 1` / `---` / `  pipeline:` indented | batched | batched |
| `a: 1` / `--- !!map` / `  pipeline:` indented | batched | batched |
| `---` / `  pipeline:` indented (first document) | refused | refused |

PyYAML `safe_load_all` reads the second document as `{pipeline: {pushRecordCommits: eager}}` (task 347 code reviewer).

---

## Scope & Impact

**Reference**: the `skills-config.yaml` strict reader (tasks 319, 320, 326 and 347).

**How It Failed**: There is one indent reference per file, not one per document. Task 347 (T347-CR-302) took a properties-only marker out of the reference for the first row, which leaves this mid-file case where it was.

**Why it was not fixed in task 347**: the shape is the same on `develop`, so task 347 did not introduce it. Task 347's scope is a marker row that carries content. A reference taken per document changes how every multi-document file is read, and that needs its own corpus check.

**Suggested fix direction**: reset the indent reference at every marker row (bare or properties-only), or refuse a document after a marker whose first row is indented. Hold it with the three rows above, run on the ci, pipeline and finalise paths, as red-first tests.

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

| Date       | Status | Changed By | Notes                                         |
| ---------- | ------ | ---------- | --------------------------------------------- |
| 2026-12-07 | New    | Claude     | Bug created from task 347 QA cycle 4 (CR-1)   |

---

## Resolution Summary

[Will be completed when bug is closed]

**Final Status**: [Closed status]
**Total Iterations**: [Number]
**Time to Resolution**: [Duration]
**Final Fix Details**: [Summary]
