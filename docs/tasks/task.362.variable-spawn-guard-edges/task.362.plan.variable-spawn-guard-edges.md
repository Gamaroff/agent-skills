---
id: task.362.plan
title: "Implementation Plan: Close three edges of the variable-command spawn guard"
type: plan
task-ref: task.362.variable-spawn-guard-edges.md
---

# Implementation Plan: Close three edges of the variable-command spawn guard

> Requirements and success criteria: [task.362.variable-spawn-guard-edges.md](task.362.variable-spawn-guard-edges.md)

## Overview

Each phase is test-first: write the calibration case that must fail, see it fail, change the guard, see it pass, then prove the case by reverting the change. All three phases edit one file, `shared/resources/tests/git-output-bounded.test.mjs`, plus two calls in `shared/resources/tests/jira-sync-card-summary.test.mjs`. Task 358 must be merged first: the guard file is not on `develop` before that.

## Phase-by-Phase Implementation Guide

### Phase 1: Template-literal commands

**Files to modify:**
- `shared/resources/tests/git-output-bounded.test.mjs` — the `VARIABLE_SPAWN` pattern (`const VARIABLE_SPAWN =`), the header NOT-covered note, the variable-spawn calibration test.
- `shared/resources/tests/jira-sync-card-summary.test.mjs` — the two `execSync` calls at `:943` and `:977`.

**Exact changes:**

The pattern today is `/\b(execFileSync|spawnSync|execSync)\(\s*(?!["'`])([^\s,)]+)/`. Its negative look-ahead drops any first argument that starts with a quote or a backtick. A string literal is a literal command and belongs to the literal-command scans. A template literal is a literal only when it holds no `${`. So:

- Keep `"` and `'` in the look-ahead.
- For a backtick, match when the template holds an interpolation: read the template text up to its closing backtick with the same helper the file uses for call text (`callText`, line 201), and treat it as variable when it contains `${`.
- Capture group 2 stays "how the command is spelled", so the exempt table (`EXEMPT_COMMANDS`) keeps working; a template command spells as the template's first token, which no exempt category matches, so it is flagged unless bounded.

Calibration cases first:

```js
// must flag
`execSync(\`git log ${x}\`, { encoding: "utf8" });`
// must leave alone: a template with no interpolation is a literal command
`execSync(\`git status\`, { encoding: "utf8", maxBuffer: 1 << 28 });`
// must leave alone: bounded
`execSync(\`git log ${x}\`, { encoding: "utf8", maxBuffer: 1 << 28 });`
// nested template inside the interpolation must not end the match early
`execSync(\`git log ${\`${a}\`}\`, { encoding: "utf8" });`
```

Then bound the two real calls with a literal bound in the same style the file uses (`maxBuffer: 256 * ONE_MIB` is the form `population()` uses; a literal such as `1 << 28` also passes `hasLiteralBound`). Update the NOT-covered note to say a template literal without an interpolation is a literal command.

### Phase 2: One options argument

**Files to modify:**
- `shared/resources/tests/git-output-bounded.test.mjs` — `lastOptionValues` (`function lastOptionValues`).

**Exact changes:**

`lastOptionValues` walks every top-level argument and keeps each object literal. Node uses one. `execFileSync(file[, args][, options])` allows `args` to be left out, so the options position is not fixed, and the plan refuses ambiguity instead of guessing a position: when the call has more than one top-level object-literal argument, return no values, so `hasLiteralBound` and `ignoresStdio` both read the call as unbounded.

Calibration cases first:

```js
// must flag: the bound sits in an argument Node ignores
`spawnSync(cmd, args, { encoding: "utf8" }, { maxBuffer: 1 << 28 });`
// must flag: the exemption sits in an argument Node ignores
`spawnSync(cmd, args, { encoding: "utf8" }, { stdio: "ignore" });`
// must leave alone: one options object, with the bound
`spawnSync(cmd, args, { maxBuffer: 1 << 28 });`
```

Run the live-tree scans after the change. A tracked call with two object-literal arguments would now read as unbounded; bound it plainly in the same change.

### Phase 3: Calibration that discriminates

**Files to modify:**
- `shared/resources/tests/git-output-bounded.test.mjs` — the stdio cases at lines 933 and 934, and `numericNames`.

**Exact changes:**

- Replace `{ stdio }` with `{ stdio, /* stdio: "ignore" */ cwd }`: the old text match finds the comment's `stdio: "ignore"` and exempts the call, and the structural reading does not.
- Replace `{ "stdio": "ignore", ["stdio"]: "pipe" }` with `{ stdio: "ignore", ["stdio"]: "pipe" }`: its first key is unquoted, so the old match reads it.
- `numericNames(src)` calls `stripComments(src)` on every iteration of its scan; compute it once before the loop.

**Proof:** put `ignoresStdio(call)` back to `/\bstdio\s*:\s*["']ignore["']/.test(call)`, run each stdio case on its own (a probe script that prints one line per case, because the committed test stops at its first failure), and record which cases went red. Restore from a snapshot, `cmp` clean.

## Key Patterns and References

- The narrowed contract: every ambiguous shape reads as unbounded, and the caller bounds the call plainly. Phase 2 follows it.
- One reader of the options object (`lastOptionValues`); do not add a second.
- `references/mutation-proving.md` for the snapshot-and-restore procedure.

## Testing Approach

- `CI=true command node --test shared/resources/tests/git-output-bounded.test.mjs` after each phase.
- `CI=true command node --test shared/resources/tests/jira-sync-card-summary.test.mjs` after Phase 1.
- The full fast gate through `npm run test:remote` before the PR.
