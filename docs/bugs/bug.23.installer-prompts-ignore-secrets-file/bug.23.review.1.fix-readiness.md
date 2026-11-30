---
type: review
description: 'review-bug fix-readiness report for bug.23 (validate-and-apply)'
---

# Bug Review — bug.23

**Reviewed:** 2026-11-30
**reviewed_blob:** c8e685b77754a68d14724d3476ed74024be9043a
**Mode:** validate-and-apply (develop-bug Step 2)

## Executive Summary

**Fix-readiness: 9/10 — READY TO FIX**
Critical: 0 · Important: 0 · Optional: 1
Duplicate: none · Reproduces: likely · Stale source: none

| Axis | Score |
|------|-------|
| Completeness | 9 |
| Reproducibility | 9 |
| Classification | 9 |
| Linkage | 10 |

## Findings

- **Template and frontmatter**: `type: bug`, `status`, `severity`, `priority`, `created`, `related`, `description` all present and legal. Filename, body Bug ID and directory agree.
- **Reproducibility**: steps are concrete; Expected and Actual are explicit; Evidence names the defect site.
- **Reachability of the Expected outcome**: `env_get` (`scripts/setup-consumer.sh:126`) returns early when `.env` is absent. Reading `CRED_FILE` first can return the stored value, so the Expected outcome is reachable.
- **Severity/priority**: Major/High fits a path that can overwrite stored credentials with empty values.
- **Linkage**: `docs/bugs/bug-registry.md` row 23 exists and reads `new`, matching the file.

## Pre-pass

- **Duplicate scan**: no sibling bug or registry row covers installer credential prompts. `none`.
- **Already-fixed scan**: read `env_get` in the working tree; it still reads only `./.env`, and `CRED_FILE` is defined at line 475, after the first use. `reproduces: likely`. No test references `env_get` or `prompt_secret` (`grep` over `tests/` and `scripts/` hit only `setup-consumer.sh`).

## Optional

- The reproduction needs a live Bitbucket wizard run. The fix session can reproduce it by calling `prompt_secret` directly against a temp repo, as the Suggested fix says.

## Next Steps

Proceed to Step 3 (investigate and fix).
