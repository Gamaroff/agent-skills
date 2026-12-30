# Bug Report: Task 384 - The secret scan is red on the PR

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-2
**Severity**: MEDIUM
**Priority**: P1
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

The `secret-scan` check fails on `dc1af10a1` and passes on `develop`. gitleaks reports
`scripts/remote-test/run.sh:263 generic-api-key`. The line is `RECLAIM_TOKEN=""`, an empty variable:
a false positive, not a secret.

## Steps to Reproduce

`npm run lint:secrets` at the repository root reports the same line.

## Expected Behavior

The scan passes.

## Actual Behavior

It fails, so the PR cannot merge. Step 3 did not run `npm run lint:secrets`, which the coding
standards list under validation before commit.

## Impact

PR 1115 is red.

## Recommendation

Rename the variable, or add `gitleaks:allow` with a reason on the same line.

## Developer Fix Cycle

### Iteration 1 — 2026-12-30

**Fix**: `gitleaks:allow` with its reason on `run.sh:263`.

**Testing**: `npm run lint:secrets` reports `gitleaks: clean`, its self-check caught.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.2.test-remote-dropped-connections-and-host-load.md |
