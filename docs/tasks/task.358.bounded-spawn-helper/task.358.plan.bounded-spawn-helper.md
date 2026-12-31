---
id: task.358.plan
title: "Implementation Plan: Bounded spawn helper for wrapper-routed child processes"
type: plan
task-ref: task.358.bounded-spawn-helper.md
---

# Implementation Plan: Bounded spawn helper for wrapper-routed child processes

> Requirements and success criteria: [task.358.bounded-spawn-helper.md](task.358.bounded-spawn-helper.md)

## Overview

Build the helper first and prove it on an oversized child. Move the wrappers onto it. Then widen the
guard, calibrated on the pre-bug-26 `makeExec`, so the next wrapper cannot land unbounded.

## Phase-by-Phase Implementation Guide

### Phase 1: The helper

**File**: `shared/resources/bounded-spawn.js` (CommonJS — `.mjs` callers use `createRequire`, as
`git-output-bounded.test.mjs` already does).

```js
"use strict";
const { spawnSync, execFileSync } = require("child_process");

/** The bound bug 26 chose: large enough for any listing this repository makes, still finite. */
const MAX_BUFFER = 256 * 1024 * 1024;

/** The caller's options win; `maxBuffer` is filled in when the caller set none — or set it to
 *  undefined, which a plain spread would copy over the bound (review I-1). */
function withBound(opts) {
  const o = opts || {};
  return { ...o, maxBuffer: o.maxBuffer ?? MAX_BUFFER };
}

function boundedSpawnSync(cmd, args, opts) {
  return spawnSync(cmd, args, withBound(opts));
}

function boundedExecFileSync(cmd, args, opts) {
  return execFileSync(cmd, args, withBound(opts));
}

module.exports = { MAX_BUFFER, boundedSpawnSync, boundedExecFileSync };
```

**Test** `shared/resources/tests/bounded-spawn.test.mjs`. The oversized child is
`process.execPath -e 'process.stdout.write("x".repeat(1024*1024+4096))'`, which avoids a git fixture.
Cases:
- the premise: bare `spawnSync` on it returns `error.code === "ENOBUFS"`;
- `boundedSpawnSync` returns status 0 with the full length;
- `boundedExecFileSync` returns the full length;
- `boundedSpawnSync(cmd, args, { maxBuffer: 10 })` fails `ENOBUFS`, which shows the caller's value was kept;
- `withBound({ maxBuffer: undefined }).maxBuffer === MAX_BUFFER`. Asserted on the options, not by a spawn: Node reads an explicit `undefined` as no limit (measured on Node 26), so a spawn returns the full length whether or not the bound survived (corrected at develop).

No temp directory is needed. If one is added, remove it in `finally` (obs #137, `scripts/test-tmpdir.mjs`).

### Phase 2: Migrate the wrappers

- `shared/resources/tick-in-pr.js` `makeExec`: replace
  `spawnSync(cmd, args, { cwd, env, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 })` with
  `boundedSpawnSync(cmd, args, { cwd, env, encoding: "utf8" })`.
- `shared/resources/gh-stage.js` `makeExec(execImpl)`: read it first. If it wraps an injected
  implementation, the default implementation is the place to bound.
- The test helpers: swap `spawnSync`/`execFileSync` for the helper and keep each helper's signature.
- Third-class sites in the task's § 3. A site that runs a fixed tool on small output (`stopCmd`, the
  `lint-secrets` sandbox binary) goes to the allowlist with that reason. A site that runs
  `cmd`/`argv[0]` from a caller (`handover-verify.js`, `tracker-reconcile.js`,
  `finalise-rerun-at-head.js`, `security-probe.mjs`, `run-loop.mjs`) moves to the helper.
- `npm run bundle`, then `npm run bundle:check`. A `shared/resources/` script that now requires
  `bounded-spawn.js` pulls it into every skill that bundles that script. The bundler adds the copy.
  Commit the copies.

### Phase 3: Widen the guard

In `git-output-bounded.test.mjs`, beside `unboundedGitCalls`:

```js
const VARIABLE_SPAWN = /\b(execFileSync|spawnSync|execSync)\(\s*(?!["'`])([^\s,)]+)/;

/** Command spellings exempt by category, each with its reason. */
const EXEMPT_COMMANDS = [
  [/^process\.execPath$/, "a node CLI of this repository prints a JSON payload or short report; its own git reads are held by the direct-call scan"],
  [/^(shell|sh|bash|BASH|ZSH|binFor\(sh)$/, "a shell-snippet runner in a test executes a fixed snippet whose output the test itself bounds"],
];

export function unboundedVariableSpawns(src, file) { /* match, skip comment lines, skip
  EXEMPT_COMMANDS, skip calls whose callText has maxBuffer, skip bounded-spawn.js itself,
  skip VARIABLE_SPAWN_ALLOWLIST.has(file) */ }
```

- Confirm the shell-class spellings against the live tree before fixing the regex. The list above is
  the 2026-12-08 measurement.
- Calibration test: run the scan on the text of `makeExec` as it stood at `62ddca428^`, line 124,
  inlined as a string literal. Never shell out to `git show` in the test, because history is not
  guaranteed in a shallow CI clone. Expect 1 finding. Expect 0 on the current form.
- Population test: reuse `population()`. Keep a separate matched-count floor for variable spawns,
  set well below the live count, with the date and count in a comment.
- The allowlist test is a copy of the `NOT_SCANNED` reason test.
- Rewrite the header's "NOT covered" paragraph. Name async `exec`/`execFile` and the option constants
  as what remains.
- The relationship-assertion lint flagged bug 26's floor (cycle 1). Pre-empt it with the same
  `relationship-assertion-lint: allow` comment and a reason.

## Key Patterns and References

- `callText` and `onCommentLine` in the guard. Reuse them, never copy them.
- The `NOT_SCANNED` map and its reason test are the pattern for the allowlist.
- Bug 26's rule for option variables: the new key goes first, and the caller's values win.

## Testing Approach

- `command node --test shared/resources/tests/bounded-spawn.test.mjs shared/resources/tests/git-output-bounded.test.mjs`
- The full suite: `npm run test:remote`, then `CI=true npm run test:remote`.
- Mutations: the three listed in the task's § 8, each recorded in the QA report with the test it turned red.
