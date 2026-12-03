---
id: task.350.plan
title: "Implementation Plan: develop-next pins every force-push lease to the SHA it checked"
type: plan
task-ref: task.350.develop-next-pinned-lease.md
---

# Implementation Plan: develop-next pins every force-push lease to the SHA it checked

> Requirements and success criteria: [task.350.develop-next-pinned-lease.md](task.350.develop-next-pinned-lease.md)

## Overview

Port develop-batch's pinned-lease form (`skills/develop-batch/SKILL.md` Step 3.1a `none` arm and
Step 3.3) into develop-next Step 3. Start from `develop` **after task 345 has merged**, and re-read
the line numbers then, because T345 rewrites the same HALT.

## Phase-by-Phase Implementation Guide

### Phase 1: The tick block, `none` arm

Before (`skills/develop-next/SKILL.md`, about `:487`):
```bash
if ! git merge-base --is-ancestor "origin/$BRANCH" HEAD; then
  echo "Only on origin/$BRANCH:"; git log --oneline "HEAD..origin/$BRANCH"
  …
  echo "HALT: … the owner force-pushes local with --force-with-lease to origin/$BRANCH and re-runs; …"
```
After, mirroring develop-batch `:632–636`:
```bash
# The SHA checked here is the one every lease below is pinned to.
LEASE=$(git rev-parse "origin/$BRANCH") || { echo "HALT: origin/$BRANCH could not be read — nothing ticked"; exit 1; }
if ! git merge-base --is-ancestor "$LEASE" HEAD; then
  echo "Only on origin/$BRANCH:"; git log --oneline "HEAD..$LEASE"
  …   # keep T345's listing as merged
  echo "HALT: … the owner force-pushes local HEAD to origin/$BRANCH with --force-with-lease=$BRANCH:$LEASE and re-runs; otherwise someone else pushed, and their commits need review first"
```
Stale arm (about `:505–506`):
```bash
|| git push -q --force-with-lease="$BRANCH:$LEASE" origin "HEAD:$BRANCH" \
|| { echo "HALT: the rebased branch could not be pushed. If origin/$BRANCH still holds $LEASE (a network or auth failure), the owner runs git push --force-with-lease=$BRANCH:$LEASE origin HEAD:$BRANCH and re-runs; if that is refused too, someone pushed, and their commits need review first"; exit 1; } ;;
```
`LEASE` is set in the same block and the same arm as the stale case, because the `needs-rebase`
case sits inside the `none` arm. Confirm that before relying on it.

### Phase 2: The refusal block

About `:800–801`. `SHA` is already bound (the recorded `tickCommit`, which is the head the platform
refused):
```bash
# Pinned to the tick commit: the PR head the platform just refused, so origin is expected to hold it.
… || git push -q --force-with-lease="$BRANCH:$SHA" origin "HEAD:$BRANCH" \
  || { echo "HALT: the rebased branch could not be pushed. If origin/$BRANCH still holds $SHA (a network or auth failure), the owner runs git push --force-with-lease=$BRANCH:$SHA origin HEAD:$BRANCH and re-runs, and the tick block then re-ticks; if that is refused too, someone pushed, and their commits need review first"; exit 1; }
```

### Phase 3: Tests

`shared/resources/tests/tick-in-pr-blocks.test.mjs`:
- `:374`: match `--force-with-lease=feature/task.1.x:[0-9a-f]{40}` in the HALT.
- `:382` and `:583`: replay the owner's recovery as the HALT now prints it, by parsing the SHA from
  the message, so the test runs the command the owner would paste.
- New race test, stale arm: arrange `stale`. In a second clone, push an outside commit to the item
  branch. Let the block's fetch, or a `git fetch origin <branch>` injected through a wrapper on
  `PATH`, refresh `origin/<branch>` after the guard reads `LEASE`. Assert the push fails, the HALT
  names `$LEASE`, and `git ls-remote origin <branch>` still shows the outside commit.
  Calibrate first: with the bare lease, the outside commit is overwritten.
- New race test, refusal block: the same, between `drop` and the push.

If the guard-to-push window cannot be reached without a wrapper, use a `git` shim on `PATH` that
performs the outside push and fetch on the first `push` call, then delegates to the real git. That
is the same stub style as `tests/test-remote-runner.test.js`.

## Key Patterns and References

- develop-batch: "The push never deletes a commit it has not read" (Step 3.1), and its blocks at
  `:550`, `:632` and `:871`.
- Task 336 gate 5 `status_reason`: each push site reverted to a bare lease failed exactly one test.
  That is the proof standard here.

## Testing Approach

Run the file alone, then `npm run test:remote` and `CI=true npm run test:remote`. Every new test
uses the file's fixture helper, which removes its temp directory.
