---
type: review-report
document: bug.24.rerun-misses-ac-heading-command.md
mode: validate-and-apply
---

# Bug Review — bug.24

**Reviewed:** 2026-12-07
**reviewed_blob:** 38e53fb4c2bfbb3d0bb310ca0d523cd533e95039
**Reviewer:** Claude (review-bug, validate-and-apply, develop-bug Step 2)

## Executive Summary

```
Bug: bug.24 (general)
Fix-readiness: 9/10 — READY TO FIX
Critical: 0  Important: 0  Optional: 1
Duplicate: none   Reproduces: likely   Stale source: none
Top blockers: none
```

| Dimension | Score |
| --- | --- |
| Completeness | 9/10 |
| Reproducibility | 10/10 |
| Classification | 9/10 |
| Linkage | 9/10 |

## Pre-pass results

The two pre-pass checks ran in-line, not as Explore subagents: both were small enough to settle with one grep and one test run.

- **Duplicate:** none. `docs/bugs/bug-registry.md` holds one row on `finalise-rerun-at-head.js` / `none-named`, and it is this bug's own (row 24).
- **Already fixed / stale:** reproduces (likely → confirmed). A scratch copy of `shared/resources/tests/finalise-rerun-at-head.test.mjs` with the report's `head` / `tail` gave, on `develop` `b18f9938d`:

  | block | answer |
  | --- | --- |
  | `1. text` | `none-named` (the defect) |
  | (empty) | `scan-broken` |
  | `` 1. `echo a` passes `` | `ran` |
  | `- <!-- c` + indented fence | `scan-broken` |
  | control: `1. text`, command under `## Other`, no AC heading | `none-named` |

  The scratch file was deleted after the run.

## Findings

### Step 2 — Template & frontmatter

All required sections are present, including the general-mode **Scope & Impact** heading. Frontmatter has `type: bug` and valid `status`, `severity`, `priority`, `created`, `related` and `description` fields. The filename, body Bug ID and directory stem agree.

### Step 3 — Reproducibility

The steps are concrete and self-contained, and Expected and Actual are both explicit. Frequency and Reproducible are set, and the evidence table is precise.

**Is the expected outcome reachable?** Yes. With `1. text`, `readCriteriaEntries` returns one entry, so the empty-entries branch (`finalise-rerun-at-head.js:1106`) is skipped. `namedCommands` then finds nothing and returns `none-named` at `:1170`. The fix can add a check before that return, in the entries branch, that returns `scan-broken`. No stated contract rules this out: the module header lists `scan-broken` (exit 1) as the fail-closed answer.

- *Optional:* the line numbers cited in the report (`:269`, `:469`, `:328`, `:1106`) match `develop` today and will drift once the fix lands. That is acceptable for a bug record.

### Step 4 — Severity / priority

Minor / Low matches the stated impact: `/finalise`'s AC agent still grades the criterion, so the miss shows up as a failed criterion rather than a silent pass. No change.

### Step 5 — Linkage

The registry row 24 exists and reads `new`, which matches the frontmatter. The task 347 origin is linked.

## Fixes applied

None needed.

## Next Steps

Hand to develop-bug Step 3. Write the probe table as red-first tests. Keep the `ran` row and the no-AC-heading `none-named` row as controls.
