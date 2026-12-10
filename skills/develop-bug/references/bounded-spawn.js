// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/bounded-spawn.js. Regenerate via `npm run bundle`.
"use strict";
// bounded-spawn — one bounded synchronous spawn for wrappers whose command is a variable (task 358).
//
// Node's `spawnSync` and `execFileSync` cap a child's output at 1 MiB unless the call sets
// `maxBuffer`. A wrapper such as `makeExec(cmd, args)` runs whatever its caller names, so a git
// listing that outgrows 1 MiB fails with ENOBUFS there, and the direct-call guard in
// tests/git-output-bounded.test.mjs cannot see it: the command is a variable. Every wrapper calls
// this module instead of restating the bound, and the guard flags a non-literal sync spawn that
// does neither.
//
// The caller's options are kept. `maxBuffer` is the caller's own when it set one, and MAX_BUFFER
// otherwise — including when the caller passed `maxBuffer: undefined`, which a plain spread would
// copy over the bound. Node reads an explicit `undefined` as no limit at all (Node 26:
// `spawnSync(node, big, { maxBuffer: undefined })` returns 1.1 MB), so the bound would vanish
// rather than fall back to 1 MiB.

const { spawnSync, execFileSync } = require("child_process");

/** The bound bug 26 chose: large enough for any listing this repository makes, still finite. */
const MAX_BUFFER = 256 * 1024 * 1024;

/** The caller's options, with `maxBuffer` filled in when the caller set none. */
function withBound(opts) {
  const o = opts || {};
  return { ...o, maxBuffer: o.maxBuffer ?? MAX_BUFFER };
}

/** `spawnSync(cmd, args, opts)` with the bound applied; returns exactly what `spawnSync` returns. */
function boundedSpawnSync(cmd, args, opts) {
  return spawnSync(cmd, args, withBound(opts));
}

/** `execFileSync(cmd, args, opts)` with the bound applied; returns or throws exactly as it does. */
function boundedExecFileSync(cmd, args, opts) {
  return execFileSync(cmd, args, withBound(opts));
}

module.exports = {
  MAX_BUFFER,
  withBound,
  boundedSpawnSync,
  boundedExecFileSync,
};
