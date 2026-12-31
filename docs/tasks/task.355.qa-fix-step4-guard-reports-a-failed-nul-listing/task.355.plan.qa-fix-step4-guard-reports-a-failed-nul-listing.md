---
id: task.355.plan
title: "Implementation Plan: qa-fix Step 4 guard reports a failed NUL listing"
type: plan
task-ref: task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md
---

# Implementation Plan: qa-fix Step 4 guard reports a failed NUL listing

> Requirements and success criteria: [task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md](task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md)

## Overview

Make the could-not-look gate in `look_gitlinks` read the status of the listing it parses, not of a second, separate call. Measure the mechanism in bash and zsh first; the gate marked this remedy unverified.

## Phase-by-Phase Implementation Guide

### Phase 1: Measure the mechanism and change the helper

**Files to modify:**

- `skills/qa-fix/SKILL.md` — `look_gitlinks` (line 931 onward) and the prose at line 900.

**Exact changes:**

1. **Keep the reproduction.** The `git` shim is a two-line `sh` script placed first on `PATH`: it appends nothing and runs `exit 128` when `" $* "` contains `" -s -z "`, and otherwise `exec`s the real git. Build a repository with a gitlink `pkg2/sm` (nested repository, one commit, `git add pkg2/sm`) and an untracked `pkg2/sm/untracked.txt`. Run the Step 4 block on `pkg2`. Today: exit 0 with the shim, exit 1 without it. The shim pattern must be `*" -s -z "*` — an earlier attempt with `*" ls-files "*" -s "*" -z "*` never matched, because the first match consumes the space the second needs.
2. **Measure three candidates** against it, each in bash and zsh (`bash --noprofile --norc`, `zsh -f`):
   - a temporary file: `git … ls-files -s -z … > "$TMP" || { echo 1; return; }`, then `while IFS= read -r -d '' rec; do … done < "$TMP"`;
   - a failure sentinel on file descriptor 3 from a group around the producer;
   - a sentinel record appended to the NUL stream.
   Pick the one that refuses under the shim and admits a clean gitlink in both shells, and note the other two's failure in the Technical Background.
3. **Edit the helper.** Replace the proxy line (line 932) with the chosen mechanism. Keep the recursion's `$(…)` subshell, because task 316 chose it so zsh cannot clobber the caller's variables.
4. **Prose.** Line 900 already says the NUL read goes through a pipe; add that the parsed listing now reports its own failure.

### Phase 2: Scenario and mutant

**Files to modify:**

- `tests/qa-fix-step4-guard.test.js`

**Exact changes:**

- Use `runDirect(block, setup, input)` (line 442), which already runs the block under every shell in `SHELLS`. It builds `env` with a fixed `PATH`, so add an optional `pathPrefix` argument, or build the shim directory in `setup` and prepend it, rather than editing the shared env for every scenario.
- Scenario `failed-nul-listing`: `gitlinkAt(d, "pkg2/sm", { untracked: true })` plus the shim; expect `r.status === 1` and `/could not look|sit below a symlink or a nested repository/` per the refusal text the block prints (`BOUNDARY_REFUSAL`, line 38).
- Clean twin `working-nul-listing-with-shim`: the shim present but not failing the call; expect admitted.
- Mutant: add an entry beside `the could-not-look test` (line 1058) whose `from` is the new mechanism and whose `to` restores the proxy-only gate; its `scenario` is the new one. Revert the whole hunk, not one line.
- Update the two existing mutants that use the parsed-listing line as their `from` text (`the NUL-delimited gitlink read`, `the nested NUL-delimited read`, near line 1074; `git grep -n 'ls-files -s -z' -- tests/`) so their `from` matches the new line and their `to` still swaps in the newline read.
- Clean up the shim directory in a `finally`: `scripts/test-tmpdir.mjs` rejects a new leaking prefix.

### Phase 3: Documentation

**Files to modify:**

- `CHANGELOG.md` — under the first `## [Unreleased]` heading's `### Fixed`; confirm placement with `bash .agents/skills/qa-task/references/changelog-cites.sh task.355`, which must report `cites (task 355)`. Bullets below a shipped release heading do not count.

## Key Patterns and References

- Task 316's cap pin (`GL_CAP`, `tests/qa-fix-step4-guard.test.js:508`) shows how a literal in the block is pinned by a test that also reads the prose.
- The probe engine's fence form (`security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate'`) cannot place a shim on `PATH`, so this scenario lives in the direct-run section, as task 316's recursion scenarios do.

## Testing Approach

`CI=true node --test tests/qa-fix-step4-guard.test.js` (70 tests before this change), then `npm run validate -- skills/qa-fix/`, then `npm run test:remote` for the fast gate. Mutation proof per `references/mutation-proving.md`: snapshot with `cp`, revert the hunk, confirm the new scenario is the red one, restore, `cmp`.
