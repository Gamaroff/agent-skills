---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Minor'
priority: 'Low'
created: '2026-12-07'
related: 'none — cross-cutting (no single owner)'
description: 'A skills-config.yaml whose second document (after a mid-file ---) is indented whole is read as the defaults, because writtenKeys takes one indent reference for the whole file'
github_issue: 1043
---

**Bug ID**: bug.25.config-indent-mid-file-document
**Related**: None — cross-cutting bug (no single owner). Found during [task 347](../../tasks/task.347.task-326-waived-residual/task.347.task-326-waived-residual.md) QA cycle 4 (code-review CR-1).
**GitHub**: [#1043](https://github.com/Gamaroff/agent-skills/issues/1043)
**Status**: ✅ Closed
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
**Reproducible**: Yes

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

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-07
**Developer**: Claude (develop-bug)

**Reproduction**: the report's own command on `bugfix/bug.25.config-indent-mid-file-document` (cut from `develop` `8c05a7f7e`): `parsePipelineConfig("a: 1\n---\n  pipeline:\n    pushRecordCommits: eager\n")` → `{"pushRecordCommits":"batched"}`; the `--- !!map` variant → `batched`; the first-document variant → refused. The new tests on the ci, pipeline and finalise paths all failed on this code (`Missing expected exception`).

**Root Cause Analysis**: `shared/resources/ci-tree-equivalence.js` `writtenKeys` dropped every marker row, then compared each row's indent with `rows[0]`, the first content row of the **file**. A later document indented whole has every row deeper than that reference, so each was skipped as nested. Its keys never reached `writtenKeys`, so `assertBlockRows` saw nothing written and nothing read, and the block fell back to the defaults.

**Proposed Fix**: take the indent reference per document: reset it at every marker row (bare `---` or `...`, or a properties-only `---`).

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-07

**Root Cause**: one indent reference per file in `writtenKeys`, not one per document.

**Fix Description**:

- `writtenKeys` now walks the lines itself. A marker row (bare `---`, `...`, or a `---` with properties only) resets the indent reference; the next content row sets it again. A second document indented whole therefore has its top-level keys written, and `assertBlockRows` refuses it with the same message as an indented first document ("writes pipeline 1 time(s) and the parse reads it 0").
- The fix narrows what is accepted (it refuses a file it read as the defaults before), so no importer audit is needed. No tracked `skills-config.yaml` has a mid-file marker, so no tracked file reads differently.

**Files Modified**:

- `shared/resources/ci-tree-equivalence.js` — `writtenKeys` takes the indent reference per document.
- `shared/resources/tests/ci-tree-equivalence.test.mjs` — added "a second document indented whole after a mid-file marker is refused, not read as the defaults (bug.25)" (ci path; `---`, `--- !!map`, `--- &root`, `...`; plus controls).
- `shared/resources/tests/push-policy.test.mjs` — added the four marker shapes to the T347-CR-201 config test (pipeline path).
- `shared/resources/tests/finalise-rerun-at-head.test.mjs` — added two rows to the refusal table (finalise path).
- `skills/*/references/ci-tree-equivalence.js` — regenerated by `npm run bundle`.

**Testing**:

- Red first: the three new tests failed on the unfixed code (ci and pipeline: `Missing expected exception: ---`; finalise: `Missing expected exception: the exact block key, in a second document indented whole (bug.25)`).
- After the fix: `ci-tree-equivalence.test.mjs` 136/136, `push-policy.test.mjs` 49/49, `finalise-rerun-at-head.test.mjs` 58/58.
- Controls kept green: a second document at column 0 is read as before; a properties-only marker before an indented first document is still refused (T347-CR-302).
- Fast gate (`npm run test:remote` → `ci:fast` on the LAN server): pass 9633, fail 0.

**Verification Steps for QA**:

1. Run the report's reproduction command: it must now throw `UsageError` ("writes pipeline 1 time(s) and the parse reads it 0"), for `---`, `--- !!map` and `--- &root`.
2. Run the three test files above.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-07
**Verified by**: develop-bug

**Verification Result**: ✅ Fixed

**Notes**: Regression test "a second document indented whole after a mid-file marker is refused, not read as the defaults (bug.25)" passes (failed pre-fix), as do the pipeline and finalise cases; affected suites and the fast gate (`ci:fast`, 9633/0, format check included) green. Lite-mode signals only (Minor/Low): no review-code pass. The report's reproduction now throws `UsageError` instead of returning `batched`.

**Decision**: Closed (finalised in Step 7)

---

## Status History

| Date       | Status | Changed By | Notes                                         |
| ---------- | ------ | ---------- | --------------------------------------------- |
| 2026-12-07 | New    | Claude     | Bug created from task 347 QA cycle 4 (CR-1)   |
| 2026-12-07 | New | ensure-bug-github-issue | GitHub issue created (#1043) |
| 2026-12-07 | In Progress | develop-bug | Reproduced; investigation started |
| 2026-12-07 | Ready for QA | develop-bug | Fix implemented + regression test |
| 2026-12-07 | Ready for QA | develop-bug | Fix verified — bug scenario gone |
| 2026-12-07 | Ready for QA | finalise | DoD verified — bug.25.dod.1.config-indent-mid-file-document.md |
| 2026-12-07 | Closed | develop-bug | Fix verified and accepted |

---

## Resolution Summary

**Final Status**: Closed — Fixed
**Total Iterations**: 1
**Time to Resolution**: same day (2026-12-07)
**Final Fix Details**: `writtenKeys` in `shared/resources/ci-tree-equivalence.js` took one indent reference per file, so a later YAML document indented whole read as nested and fell back to the defaults. It now takes the reference per document, reset at each marker row, and such a file is refused on the `ci`, `pipeline` and `finalise` reads. The DoD probe run then found that the first version also took an indented `---` inside block-scalar text for a marker; marker rows now count only at column 0 (`404745569ebc`, see `bug.25.dod.1.config-indent-mid-file-document.md`).
**Lessons Learned**: A reader that resets state on a marker must match the marker exactly as the format defines it (column 0 for YAML). The probe plan's legitimate case caught what the fix's own tests did not try: a near-miss of the shape being fixed.
**DoD Summary**: `bug.25.dod.1.config-indent-mid-file-document.md`
