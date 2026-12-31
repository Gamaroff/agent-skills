# Bug Report: Task 394 - The documented `pipeline:` block is rejected

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-2
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`docs/reference/configuration.md` shows `prepareCommand: ""` and `affectedTestCommand: ""`. `parsePipelineConfig` rejects an empty string.

## Steps to Reproduce

Pass the documented YAML block to `parsePipelineConfig`.

## Expected Behavior

The block parses; an empty command means unset.

## Actual Behavior

`pipeline.prepareCommand must be a command on one line`. A block holding only `openPr: late` parses.

## Impact

A consumer who copies the block gets `config-invalid`; with `openPr` present, Step 1 halts.

## Recommendation

Read an empty string as unset, and add a test that parses the documented block.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 1 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in QA fix cycle 1 |
| 2026-12-31 | Closed | qa-task | Verified in QA cycle 2 on 72ffcb60a: the four suites pass (134/134) and the reviewer re-probed the fix |

## Developer Fix Cycle 1

`parsePipelineConfig` reads `""` as "no command". Test: `open-pr-late-wiring.test.mjs` parses the block `configuration.md` shows (red with the fix removed).
