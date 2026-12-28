# Bug Report: Task 387 - the git detector misses two spellings

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-3
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

`tests/lib/docs-reads.js:77` does not see a `git ls-files` or `git grep` call that names the documents
with pathspec magic, or whose argument list holds a `]` before the path.

## Steps to Reproduce

`readsDocsInSource` answers false for `["ls-files", "-z", "--", ":(glob)docs/**/*.md"]` and for
`["grep", "-n", "^[a-z]", "--", "docs"]`. It answers true for `["grep", "-n", "^a", "--", "docs"]`.

## Expected Behavior

Both read the repository's documents, so both answer true.

## Actual Behavior

Both answer false.

## Impact

A new test written this way would be left out of the docs-only check while the guard passes. No
tracked test is left out today.

## Recommendation

Allow pathspec magic before the path and stop using `]` as the boundary inside quoted arguments, or
narrow the header's list and use the guard's `HAND` map.
