---
id: task.345.plan
title: "Implementation Plan: develop-next's divergence HALT marks pre-rebase copies"
type: plan
task-ref: task.345.develop-next-divergence-halt-listing.md
---

# Implementation Plan: develop-next's divergence HALT marks pre-rebase copies

> Requirements and success criteria: [task.345.develop-next-divergence-halt-listing.md](task.345.develop-next-divergence-halt-listing.md)

## Overview

Tests first: tighten the two existing listing assertions in `tick-in-pr-blocks.test.mjs` and watch
them go red. Then change two `git log` lines and the HALT message in `skills/develop-next/SKILL.md`,
and reword two comments. Coordinates are against `develop` `b90998e01`; re-grep by the quoted
identifier before editing. At review (`develop` `18e781241`, after tasks 341 and 348) every
`SKILL.md` coordinate had moved by +17: the listing is `:488–490`, the `on-branch` comment `:531`,
the refusal comment `:796`. The test coordinates (`:355`, `:393`) moved by +2.

## Phase-by-Phase Implementation Guide

### Phase 1: mark the listing

**Files to modify:**

- `shared/resources/tests/tick-in-pr-blocks.test.mjs`: the CR-501 test (`:353`) and the CR-601 test (`:391`).
- `skills/develop-next/SKILL.md`: the tick block's `none` arm (`:470–475`).

**Exact changes, tests (first):**

CR-501 test, replacing `:375–376`:

```js
// Pre-rebase copies are marked `=`, and the base's own commit is not listed (CR-701).
assert.match(r.out, /Only on origin\/feature\/task\.1\.x:\n= [0-9a-f]+ work\nOnly on local/);
assert.match(r.out, /Only on local feature\/task\.1\.x:\n= [0-9a-f]+ work\nHALT:/);
assert.doesNotMatch(r.out, /roadmap moved/);
```

The `\nOnly on local` and `\nHALT:` anchors make each list exactly one line, so a base commit that
leaked back in would break the match, not slip past it. Check the exact text between the lists in
the captured output before you anchor on it; if the block prints anything else between them, anchor
on that instead.

CR-601 test, replacing `:404–406`:

```js
assert.match(r.out, /Only on origin\/feature\/task\.1\.x:\n\+ [0-9a-f]+ outside\n/);
```

Run `command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs` and confirm both tests
go red on the unchanged block, and for that reason (the missing marker, the extra `roadmap moved`
line).

**Exact changes, block:**

Before (`SKILL.md:471–473`):

```bash
echo "Only on origin/$BRANCH:"; git log --oneline "HEAD..origin/$BRANCH"
echo "Only on local $BRANCH:"; git log --oneline "origin/$BRANCH..HEAD"
echo "HALT: origin/$BRANCH carries commits local $BRANCH lacks — nothing ticked. If they are the pre-rebase copies of the local commits above (a rebase that was never pushed), the owner force-pushes local with --force-with-lease to origin/$BRANCH and re-runs; otherwise someone else pushed, and their commits need review first"
```

After:

```bash
# `=` marks a commit with an equivalent on the other side, `+` one without; the base's own
# commits are left out, since the rebase brought them in and the base already holds them (CR-701).
echo "Only on origin/$BRANCH:"; git log --oneline --cherry-mark --left-only "origin/$BRANCH...HEAD" "^origin/$BASE"
echo "Only on local $BRANCH:"; git log --oneline --cherry-mark --right-only "origin/$BRANCH...HEAD" "^origin/$BASE"
echo "HALT: origin/$BRANCH carries commits local $BRANCH lacks — nothing ticked. If every origin line is marked = (the pre-rebase copies of local commits: a rebase that was never pushed), the owner force-pushes local with --force-with-lease to origin/$BRANCH and re-runs; a line marked + on origin is a commit someone else pushed, and it needs review first"
```

Keep the phrases the tests match: `nothing ticked`, `--force-with-lease to origin/$BRANCH`, and
`needs review first`. Two tests pin the old sentence, found by searching the test tree for its
literals (`git grep -n "pre-rebase copies\|need review first" -- '*.test.*'`), and both are updated in
the same edit as the block:

- the CR-501 test's regex reads
  `nothing ticked\. If they are the pre-rebase copies .*--force-with-lease to origin\/…`; it becomes
  `nothing ticked\. If every origin line is marked = .*--force-with-lease to origin\/…`;
- the CR-601 test's regex reads `otherwise someone else pushed, and their commits need review first`,
  a phrase the new sentence drops; it becomes
  `a line marked \+ on origin is a commit someone else pushed, and it needs review first`.

### Phase 2: correct the CR-401 comments

**Files to modify:** `skills/develop-next/SKILL.md`.

`on-branch` arm, `:514–516`. Before:

```bash
# `on-branch` allows a local branch that lags origin's tick: a refusal block that HALTed at
# `drop`, its fetch or an aborted rebase leaves one. A HALT after a successful rebase does not:
```

After:

```bash
# `on-branch` allows a local branch that lags origin's tick: a refusal block that crashed after a
# successful `drop`, or HALTed at its fetch or an aborted rebase, leaves one (a refused `drop`
# resets nothing). A HALT after a successful rebase does not:
```

Refusal block, `:779–780`. Before:

```bash
# The old tick is still on origin until this push. A HALT at `drop`, the fetch or an aborted rebase
# leaves local behind origin's tick: probe then answers `on-branch` and the tick block fast-forwards.
```

After:

```bash
# The old tick is still on origin until this push. A crash after a successful `drop`, a HALT at the
# fetch or an aborted rebase leaves local behind origin's tick (a refused `drop` resets nothing):
# probe then answers `on-branch` and the tick block fast-forwards.
```

Comments only: `git diff` for this phase shows no change to a non-comment line.

### Phase 3: docs

- `CHANGELOG.md` `[Unreleased]` under `### Changed` (the section is empty after v0.75.0; add the
  heading): "`/develop-next`'s divergence HALT marks
  pre-rebase copies `=` and outside commits `+`, and no longer lists the base's commits (task 345)."
- `npm run validate -- skills/develop-next`.

## Key Patterns and References

- The block tests extract fenced blocks from `SKILL.md` and run them; never copy the block into the
  test (`tick-in-pr-blocks.test.mjs:4–9`).
- The CR-601 HALT stays a HALT: never add an automatic action on any marker. The markers inform the
  owner; they do not decide.
- The verification commands and outputs are in the task's § 3 "The remedy, verified".

## Testing Approach

- Suite: `command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs`.
- Mutations (edit tool, run, revert, `git diff` clean):
  1. drop `--cherry-mark` from both lines → CR-501 and CR-601 listing assertions red;
  2. drop `"^origin/$BASE"` from the local line → CR-501's `roadmap moved` assertion red (its
     one-line local-list anchor goes red with it);
  3. swap `--left-only` and `--right-only` → CR-601's origin-side `+ outside` assertion red.
- Full suite: `CI=true npm run test:remote`.
