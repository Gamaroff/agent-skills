// bounded-spawn — task 358, phase 1.
//
// The helper must return a child's output larger than Node's 1 MiB default, keep a caller's own
// `maxBuffer`, and keep the bound when a caller forwards `maxBuffer: undefined`. The premise case
// runs the same child through a bare `spawnSync` and must see ENOBUFS, or the other cases prove
// nothing. One oversized child per export, plus the premise and the two option cases.

import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  MAX_BUFFER,
  withBound,
  boundedSpawnSync,
  boundedExecFileSync,
} from "../bounded-spawn.js";

const ONE_MIB = 1024 * 1024;
const SIZE = ONE_MIB + 4096;
const CHILD = ["-e", `process.stdout.write("x".repeat(${SIZE}))`];

test("premise: a bare spawnSync on the oversized child fails ENOBUFS", () => {
  const r = spawnSync(process.execPath, CHILD, { encoding: "utf8" });
  assert.equal(
    r.error && r.error.code,
    "ENOBUFS",
    "without maxBuffer this child must overflow, or the cases below prove nothing",
  );
});

test("boundedSpawnSync returns output larger than 1 MiB", () => {
  const r = boundedSpawnSync(process.execPath, CHILD, { encoding: "utf8" });
  assert.equal(r.error, undefined);
  assert.equal(r.status, 0);
  assert.equal(r.stdout.length, SIZE);
});

test("boundedExecFileSync returns output larger than 1 MiB", () => {
  const out = boundedExecFileSync(process.execPath, CHILD, {
    encoding: "utf8",
  });
  assert.equal(out.length, SIZE);
});

test("a caller's own maxBuffer is kept, not overwritten", () => {
  const r = boundedSpawnSync(process.execPath, CHILD, { maxBuffer: 10 });
  assert.equal(r.error && r.error.code, "ENOBUFS");
});

// Node reads an explicit `maxBuffer: undefined` as no limit, so a spawn cannot tell "bounded" from
// "unbounded" on this input: the options the helper builds are what is asserted.
test("a caller forwarding maxBuffer: undefined still gets the bound", () => {
  assert.equal(withBound({ maxBuffer: undefined }).maxBuffer, MAX_BUFFER);
  assert.equal(withBound({ cwd: "/" }).maxBuffer, MAX_BUFFER);
  assert.equal(withBound(undefined).maxBuffer, MAX_BUFFER);
  assert.equal(withBound({ maxBuffer: 10 }).maxBuffer, 10);
  assert.equal(withBound({ cwd: "/", maxBuffer: undefined }).cwd, "/");
});

test("the bound is the one bug 26 chose, and calls with no options work", () => {
  assert.equal(MAX_BUFFER, 256 * ONE_MIB);
  const r = boundedSpawnSync(process.execPath, [
    "-e",
    "process.stdout.write('ok')",
  ]);
  assert.equal(String(r.stdout), "ok");
});
