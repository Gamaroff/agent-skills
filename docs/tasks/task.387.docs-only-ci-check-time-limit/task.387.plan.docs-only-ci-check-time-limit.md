---
id: task.387.plan
title: "Implementation Plan: The docs-only CI check fits its time limit and stops at it"
type: plan
task-ref: task.387.docs-only-ci-check-time-limit.md
---

# Implementation Plan

> Requirements and success criteria: [task.387.docs-only-ci-check-time-limit.md](task.387.docs-only-ci-check-time-limit.md)

## Overview

One change to how `spawnCheck` stops its group, one stderr line, and a narrower check for this repository. Edit `shared/resources/` sources only, then `npm run bundle`.

## Phase 1: Stop the whole check

`shared/resources/ci-tree-equivalence.js`, `killProcessGroup` and `spawnCheck`.

- Keep `killProcessGroup` (immediate `SIGKILL`) for the clean-up after a normal exit (`killProcessGroup(r && r.pid)`).
- Add a stop function: `process.kill(-pid, "SIGTERM")`, wait 5 s or until `process.kill(-pid, 0)` throws, then `killProcessGroup(pid)`.
- Timeout path: set `timedOut`, call it. The child's `exit` fires as soon as the shell dies, so hold the `resolve` until the stop function has finished. `release()` must not cancel it.
- Signal path: await it, then `process.kill(process.pid, sig)`. A second signal during the wait goes straight to `SIGKILL`.
- Update the function's comment about what a kill cannot reach.

The probe sees only the outer group. That is enough for a suite that honours `SIGTERM`, because the wrapper sits in the outer group and exits only after its suite has. The grace period must stay longer than the 2 s `test-tmpdir.mjs` allows its own group (`reapGroup`).

## Phase 2: Say why

- In `run`, after `result` is final and `reason` is not `tree-equivalent`, write `ci-tree-equivalence: <reason>: <detail>` to `stderr`. With `--json`, stdout is unchanged.
- `shared/resources/finalise-ci-poll.sh`, `tree_equivalent`: it runs the engine with `2>/dev/null`. Read `.detail` from the captured JSON and print it to stderr when latching `check-failed`. The result file's one-line format does not change. Add the poll's test beside the existing `6c poll:` tests.
- Sentences to correct: `docs/reference/configuration.md` (the `checkCommand` bullet, "leaves none behind" and the interrupted-engine sentences), and "takes the check's process group with it" in the three `SKILL.md` files.

## Phase 3: A check that fits

1. Candidates: the 182 files of the wider grep in the task document, plus every test that lists tracked files (`git grep -lE 'ls-files|git grep' -- '*.test.*' ':!*/references/*'`). For each, record `file:line` of a read of the repository's own `docs/` or `CHANGELOG.md`, or "fixture only". `evals/shared/tests/` is in the population: `eval:all` does not run it.
2. Also look for tests that run a script which reads `docs/` (for example the doc-links and card-preflight corpus tests). Cross-check in a scratch clone: remove `docs/` and `CHANGELOG.md`, commit, run each test file, and account for every one that fails.
3. `package.json`: `test:docs` runs `node scripts/test-tmpdir.mjs -- node --test <files>`, with any shell test run by `bash` before it. Check the leak ratchet accepts a subset run.
4. `tests/docs-check-coverage.test.js`: find test files whose source reads the repository root's `docs` or `CHANGELOG.md`, subtract the `test:docs` list, expect nothing left. Assert a minimum count of matches so an empty scan fails. Keep a short allowlist with a reason per entry.
5. `skills-config.yaml`: `checkCommand: "npm run format:check && npm run test:docs && npm run eval:all"`. Update the comment above it with the measured median, and remove its two claims that stop being true (the drift test sits in `eval:all`; `changelog-entry-drift` runs in `checkCommand`'s `npm test`). Same for the passage that quotes the command in `docs/reference/configuration.md`.
6. Time with `uptime` then `time sh -c '<checkCommand>'`, five times, nothing else running.

## Key Patterns and References

- `scripts/test-tmpdir.mjs` `reapGroup` — the TERM-then-KILL shape to follow.
- The engine's tests `SEC-1`, `SEC-1b` and `CR2-7` show how a check records its child's pid.

## Testing Approach

For the second-group test, the check command starts a small node script that spawns a `detached` child, forwards `SIGTERM` to it, and writes both pids to a file. Kill any survivor in a `t.after`.
