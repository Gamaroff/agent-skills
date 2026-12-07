---
type: review-report
bug: 'bug.25'
mode: validate-and-apply
---

# Bug Review — bug.25

**Reviewed:** 2026-12-07T20:54Z
**reviewed_blob:** 1c82e3ab8420ce0c2a017d37f075ab79fdc6258c
**Reviewer:** Claude (review-bug, validate-and-apply, develop-bug Step 2)

## Executive Summary

- **Fix-readiness:** 9/10 — ✅ READY TO FIX
- **Critical:** 0 · **Important:** 1 (applied) · **Optional:** 0
- **Duplicate:** none · **Reproduces:** likely · **Stale source:** none

## Pre-pass results

The two pre-pass checks ran in-line, not as Explore subagents: both were one command each.

- **Duplicate scan:** `grep -i 'indent|multi-doc|second document' docs/bugs/bug-registry.md` matches only row 25. No sibling bug covers the per-document indent reference. → `duplicate: none`.
- **Stale scan:** the report's reproduction, run on the branch cut from `develop` `8c05a7f7e`: `parsePipelineConfig("a: 1\n---\n  pipeline:\n    pushRecordCommits: eager\n")` → `{"pushRecordCommits":"batched"}`; the `--- !!map` variant → `batched`; the first-document variant → refused. Matches the report's Evidence table exactly. → `reproduces: likely` (reproduced).

## Findings

### Template & frontmatter (10/10)

All required sections present, including the general-mode **Scope & Impact** heading. Frontmatter carries `type: bug`, a legal status, severity, priority, created, related and description. Filename, Bug ID and directory stem agree.

### Reproducibility (9/10)

Numbered, self-contained steps; Expected and Actual explicit; environment named; Evidence table present.

- **Important (applied):** the `**Reproducible**` field was missing. Added `**Reproducible**: Yes`.
- **Reachability walk:** the Expected outcome (refuse, or read the key) is reachable: `writtenKeys` already refuses an indented first document; giving each document its own indent reference reaches the same refusal for a later one.

### Classification (10/10)

Minor / Low fits: the shape needs two YAML documents with the second indented whole, and no tracked file has it.

### Linkage (10/10)

General bug; `docs/bugs/bug-registry.md` row 25 exists with status `new`, consistent with the frontmatter.

## Next Steps

Proceed to develop-bug Step 3 (reproduce + fix).
