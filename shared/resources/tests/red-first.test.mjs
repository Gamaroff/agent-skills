// red-first.test.mjs — red-first.js compares the tests a branch adds with the rows of the QA report,
// and the procedure in mutation-proving.md lists those tests (task 322, obs #177).
//
// On task 319 eight QA gates passed "every new test was red before its change" from the tests QA
// chose to mention; /finalise found 45 in no row. Every case below drives the CLI, and the listing
// block is cut from the shipped document and RUN, in a throwaway repository, under bash and zsh
// when present. The control repository has nothing to do with task 319's files.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { spawnBudget } from "../spawn-budget.mjs";
import {
  ROOT,
  SHELLS,
  readDoc,
  blockBy,
  bind,
  fixtureRepo,
  git,
  write,
  cleanup,
} from "./lib/executed-prose.mjs";

const CLI = path.join(ROOT, "shared/resources/red-first.js");
const { timeoutMs: SPAWN_TIMEOUT_MS } = spawnBudget("RED_FIRST");
const DOC = "shared/resources/mutation-proving.md";

/** A temp directory removed when the test ends. */
function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "red-first-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function cli(args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });
  let json = null;
  try {
    json = JSON.parse(r.stdout);
  } catch {
    /* not JSON: the text form */
  }
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json };
}

/** Write names.json and the report, and run `check --json`. */
function checkWith(t, names, report) {
  const dir = scratch(t);
  const n = path.join(dir, "names.json");
  const r = path.join(dir, "qa.md");
  fs.writeFileSync(
    n,
    typeof names === "string" ? names : JSON.stringify(names),
  );
  fs.writeFileSync(r, report);
  return cli(["check", "--names", n, "--report", r, "--json"]);
}

const HEADER =
  "| File | Test | On the merge base | Why | Proof |\n| :-- | :-- | :-- | :-- | :-- |";
const row = (file, name, result, why = "asserts", proof = "") =>
  `| \`${file}\` | ${name} | ${result} | ${why} | ${proof} |`;
const report = (...rows) =>
  `# QA report\n\n## Red-first\n\n${HEADER}\n${rows.join("\n")}\n`;

const A = "tests/a.test.mjs";
const B = "tests/b.test.mjs";

test("every new test has a row, all red → ok", (t) => {
  const names = [
    { file: A, name: "refuses an empty list", result: "red" },
    { file: A, name: "keeps the order", result: "red" },
  ];
  const r = checkWith(
    t,
    names,
    report(
      row(A, "refuses an empty list", "red"),
      row(A, "keeps the order", "red"),
    ),
  );
  assert.equal(r.status, 0, r.stdout);
  assert.equal(r.json.reason, "ok");
});

test("one of three has no row → missing, that one named", (t) => {
  const names = [
    { file: A, name: "one", result: "red" },
    { file: A, name: "two", result: "red" },
    { file: A, name: "three", result: "red" },
  ];
  const r = checkWith(
    t,
    names,
    report(row(A, "one", "red"), row(A, "three", "red")),
  );
  assert.equal(r.status, 1);
  assert.equal(r.json.reason, "missing");
  assert.deepEqual(
    r.json.missing.map((e) => e.name),
    ["two"],
  );
});

test("two tests of one name in two files, one row → missing, the other file named", (t) => {
  const names = [
    { file: A, name: "same name", result: "red" },
    { file: B, name: "same name", result: "red" },
  ];
  const r = checkWith(t, names, report(row(A, "same name", "red")));
  assert.equal(r.json.reason, "missing");
  assert.deepEqual(r.json.missing, [
    { file: B, name: "same name", result: "red" },
  ]);
});

test("a green entry with a row and no proof → unproven", (t) => {
  const names = [{ file: A, name: "keeps the order", result: "green" }];
  const r = checkWith(
    t,
    names,
    report(row(A, "keeps the order", "green", "passes without the change", "")),
  );
  assert.equal(r.status, 1);
  assert.equal(r.json.reason, "unproven");
  assert.deepEqual(
    r.json.unproven.map((e) => e.name),
    ["keeps the order"],
  );
});

test("a green entry whose row names a proof token other than covered → unproven", (t) => {
  const names = [{ file: A, name: "keeps the order", result: "green" }];
  const proof = "drop the sort → `keeps the order` → dev-only";
  const r = checkWith(
    t,
    names,
    report(
      row(A, "keeps the order", "green", "passes without the change", proof),
    ),
  );
  assert.equal(r.json.reason, "unproven");
});

test("a green entry whose proof ends covered → ok (control for the two above)", (t) => {
  const names = [{ file: A, name: "keeps the order", result: "green" }];
  const proof = "drop the sort → `keeps the order` → covered";
  const r = checkWith(
    t,
    names,
    report(
      row(A, "keeps the order", "green", "passes without the change", proof),
    ),
  );
  assert.equal(r.json.reason, "ok", r.stdout);
});

test("a proof whose outcome token negates covered → unproven; a token of exactly covered after the last separator → ok", (t) => {
  const names = [{ file: A, name: "keeps the order", result: "green" }];
  const graded = (proof) =>
    checkWith(
      t,
      names,
      report(
        row(A, "keeps the order", "green", "passes without the change", proof),
      ),
    ).json.reason;
  // Must now catch: the last word is `covered`, the outcome is not (T322-QA-1).
  assert.equal(graded("drop the sort → not covered"), "unproven");
  assert.equal(
    graded("drop the sort → `keeps the order` → red · never covered"),
    "unproven",
  );
  assert.equal(graded("drop the sort covered"), "unproven");
  // Must still accept: the recorded forms of a held proof.
  assert.equal(
    graded("drop the sort → `keeps the order` → red · covered"),
    "ok",
  );
  assert.equal(graded("drop the sort → `keeps the order` → covered."), "ok");
});

test("a proof names a mutation and a red test before its outcome: a bare covered or a two-step proof → unproven; the recorded form with a trailing · → ok", (t) => {
  const names = [{ file: A, name: "keeps the order", result: "green" }];
  const graded = (proof) =>
    checkWith(
      t,
      names,
      report(
        row(A, "keeps the order", "green", "passes without the change", proof),
      ),
    ).json.reason;
  // Must now catch: a verdict with no mutation and no red test (T322-QA-5).
  assert.equal(graded("covered"), "unproven");
  assert.equal(graded("drop the sort → covered"), "unproven");
  assert.equal(graded("drop the sort →  → covered"), "unproven");
  // Must now accept: § Recording it writes each proof ending `· covered ·` (T322-QA-7).
  assert.equal(
    graded("drop the sort → `keeps the order` → red · covered ·"),
    "ok",
  );
  assert.equal(
    graded(
      "unwrap a call → predicted `a`, got `keeps the order` → wrong-test-red, fixed, re-mutated → covered ·",
    ),
    "ok",
  );
  // Must still refuse with the separator stripped: the token is still not `covered`.
  assert.equal(
    graded("drop the sort → `keeps the order` → red · not covered ·"),
    "unproven",
  );
});

test("two tests with one suite path are counted: a second copy of a base path is listed, and one path for a red and a green test is listed green", (t) => {
  const tap = (...children) =>
    [
      "TAP version 13",
      "# Subtest: s",
      ...children,
      "    1..2",
      "ok 1 - s",
      "1..1",
      "",
    ].join("\n");
  const dir = scratch(t);
  const run = (base, head) => {
    const baseTap = path.join(dir, "base.tap");
    const headTap = path.join(dir, "head.tap");
    const out = path.join(dir, "names.json");
    const ownTap = path.join(dir, "own.tap");
    fs.writeFileSync(baseTap, base);
    fs.writeFileSync(headTap, head);
    // The own run names the same tests, and passes: this case is about reading and counting.
    fs.writeFileSync(ownTap, head.replace(/not ok /g, "ok "));
    const r = cli([
      "tap",
      "--file",
      A,
      "--base-tap",
      baseTap,
      "--head-tap",
      headTap,
      "--own-tap",
      ownTap,
      "--out",
      out,
    ]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const listed = JSON.parse(fs.readFileSync(out, "utf8"));
    fs.rmSync(out);
    return listed.map((e) => [e.name, e.result]);
  };
  const a = ["    # Subtest: a", "    ok 1 - a"];
  // Must now catch: the head adds a second `s > a` beside the base's one.
  assert.deepEqual(
    run(tap(...a), tap(...a, "    # Subtest: a", "    ok 2 - a")),
    [["s > a", "green"]],
  );
  // Must now catch: a red and a green `s > x` list one entry, and it is green (needs a proof).
  assert.deepEqual(
    run(
      tap(...a),
      tap(
        ...a,
        "    # Subtest: x",
        "    not ok 2 - x",
        "    # Subtest: x",
        "    ok 3 - x",
      ),
    ),
    [["s > x", "green"]],
  );
  // Must still hold: the same tests on both sides list nothing.
  assert.deepEqual(run(tap(...a, ...a), tap(...a, ...a)), []);
});

test("a YAML diagnostic block is data: an error that quotes TAP test lines adds no tests", (t) => {
  const dir = scratch(t);
  const baseTap = path.join(dir, "base.tap");
  const headTap = path.join(dir, "head.tap");
  const out = path.join(dir, "names.json");
  const ownTap = path.join(dir, "own.tap");
  fs.writeFileSync(baseTap, "TAP version 13\n");
  const stream = (t) =>
    [
      "TAP version 13",
      "# Subtest: t",
      t,
      "  ---",
      "  failureType: 'testCodeFailure'",
      "  error: |-",
      "    ok 1 - fake",
      "    not ok 2 - bogus",
      "  ...",
      "# Subtest: after",
      "ok 2 - after",
      "1..2",
      "",
    ].join("\n");
  fs.writeFileSync(headTap, stream("not ok 1 - t"));
  // The own run passes, and carries the same block: a quoted `not ok` in it is not a failing test.
  fs.writeFileSync(ownTap, stream("ok 1 - t"));
  const r = cli([
    "tap",
    "--file",
    A,
    "--base-tap",
    baseTap,
    "--head-tap",
    headTap,
    "--own-tap",
    ownTap,
    "--out",
    out,
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  // Must now catch: lines inside `---` … `...` are not tests (T322-QA-6).
  // Must still read: the tests around the block, after it closes.
  assert.deepEqual(
    JSON.parse(fs.readFileSync(out, "utf8")).map((e) => [e.name, e.result]),
    [
      ["t", "red"],
      ["after", "green"],
    ],
  );
});

test("a test is keyed on its suite path: a leaf name new under another suite is listed, an unchanged one is not", (t) => {
  // Hand-written in node 26's TAP shape (four spaces per level, `# Subtest:` before children).
  const tap = (suites) =>
    [
      "TAP version 13",
      ...suites.flatMap((s, i) => [
        `# Subtest: ${s}`,
        "    # Subtest: t",
        "    ok 1 - t",
        "    1..1",
        `ok ${i + 1} - ${s}`,
      ]),
      "# Subtest: top",
      `ok ${suites.length + 1} - top`,
      `1..${suites.length + 1}`,
      "",
    ].join("\n");
  const dir = scratch(t);
  const baseTap = path.join(dir, "base.tap");
  const headTap = path.join(dir, "head.tap");
  const out = path.join(dir, "names.json");
  fs.writeFileSync(baseTap, tap(["s1"]));
  fs.writeFileSync(headTap, tap(["s1", "s2"]));
  const r = cli([
    "tap",
    "--file",
    A,
    "--base-tap",
    baseTap,
    "--head-tap",
    headTap,
    "--own-tap",
    headTap,
    "--out",
    out,
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  // Should not merge: `s2 > t` is a new test although `s1 > t` has its leaf name.
  // Should merge: `s1 > t` and the top-level `top` are in both and are not listed.
  // `s2` is a parent test, not a suite (no `type: 'suite'`), so it is listed too.
  assert.deepEqual(
    JSON.parse(fs.readFileSync(out, "utf8")).map((e) => e.name),
    ["s2 > t", "s2"],
  );
});

test("real node TAP: a new describe lists its tests and not the suite; a parent test is still listed", (t) => {
  // Node's own output, not a hand-written stream: the suite marker is node's `type: 'suite'`.
  const dir = scratch(t);
  const run = (name, src) => {
    fs.writeFileSync(path.join(dir, name), src);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(
      process.execPath,
      ["--test", "--test-reporter=tap", name],
      { cwd: dir, encoding: "utf8", env, timeout: SPAWN_TIMEOUT_MS },
    );
    const tapFile = path.join(dir, `${name}.tap`);
    fs.writeFileSync(tapFile, r.stdout);
    return tapFile;
  };
  const base = run(
    "base.test.mjs",
    'import { test } from "node:test";\ntest("old", () => {});\n',
  );
  const head = run(
    "head.test.mjs",
    'import { test, describe, it } from "node:test";\ntest("old", () => {});\n' +
      'describe("s", () => { it("a", () => {}); });\n' +
      'test("p", async (t) => { await t.test("c", () => {}); });\n',
  );
  const out = path.join(dir, "names.json");
  const r = cli([
    "tap",
    "--file",
    A,
    "--base-tap",
    base,
    "--head-tap",
    head,
    "--own-tap",
    head,
    "--out",
    out,
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  // Must now catch: the suite `s` is not a test of its own (T322-QA-9).
  // Must still list: `s > a`, and the parent test `p` with its child.
  assert.deepEqual(
    JSON.parse(fs.readFileSync(out, "utf8")).map((e) => e.name),
    ["s > a", "p > c", "p"],
  );
});

test("a TAP stream with no plan line → no-report, exit 2, nothing written; a real run that adds nothing → ok, []", (t) => {
  const dir = scratch(t);
  const baseTap = path.join(dir, "base.tap");
  const out = path.join(dir, "names.json");
  const planned = "TAP version 13\n# Subtest: old\nok 1 - old\n1..1\n";
  fs.writeFileSync(baseTap, planned);
  const tapWith = (head, extra = []) => {
    const headTap = path.join(dir, "head.tap");
    fs.writeFileSync(headTap, head);
    return cli([
      "tap",
      "--file",
      A,
      "--base-tap",
      baseTap,
      "--head-tap",
      headTap,
      "--out",
      out,
      "--json",
      ...extra,
    ]);
  };
  // Must now catch: an empty stream, and one cut off before its plan (T322-QA-8).
  for (const head of ["", "TAP version 13\n# Subtest: old\nok 1 - old\n"]) {
    const r = tapWith(head);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.equal(r.json.reason, "no-report");
    assert.equal(fs.existsSync(out), false);
  }
  // Must now catch: a load failure whose own-tree stream has no plan.
  const ownTap = path.join(dir, "own.tap");
  fs.writeFileSync(ownTap, "");
  const lf = tapWith(
    `TAP version 13\n# Subtest: ${A}\nnot ok 1 - ${A}\n1..1\n`,
    ["--own-tap", ownTap],
  );
  assert.equal(lf.status, 2, lf.stdout + lf.stderr);
  assert.equal(lf.json.reason, "no-report");
  // Must still hold: a finished run with nothing new is ok and lists nothing.
  const clean = tapWith(planned, ["--own-tap", path.join(dir, "head.tap")]);
  assert.equal(clean.status, 0, clean.stdout + clean.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")), []);
});

test("real node TAP: a file that fails to load in its own tree too → own-load-failure, exit 2, nothing written; one that loads there → its tests listed load-failure", (t) => {
  const dir = scratch(t);
  const file = "lf.test.mjs";
  const run = (src) => {
    fs.writeFileSync(path.join(dir, file), src);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    return spawnSync(
      process.execPath,
      ["--test", "--test-reporter=tap", file],
      {
        cwd: dir,
        encoding: "utf8",
        env,
        timeout: SPAWN_TIMEOUT_MS,
      },
    ).stdout;
  };
  const write = (name, text) => {
    const p = path.join(dir, name);
    fs.writeFileSync(p, text);
    return p;
  };
  const failing = write(
    "lf.tap",
    run(
      'import "./missing-dep.mjs";\nimport { test } from "node:test";\ntest("x", () => {});\n',
    ),
  );
  const loading = write(
    "good.tap",
    run('import { test } from "node:test";\ntest("x", () => {});\n'),
  );
  const baseTap = write("base.tap", "");
  const out = path.join(dir, "names.json");
  const tap = (own) =>
    cli([
      "tap",
      "--file",
      file,
      "--base-tap",
      baseTap,
      "--head-tap",
      failing,
      "--own-tap",
      own,
      "--out",
      out,
      "--json",
    ]);
  // Must now catch: no run names the file's tests, so nothing may be listed as "no new tests"
  // (T322-QA-11 — before, this was exit 0 and []).
  const refused = tap(failing);
  assert.equal(refused.status, 2, refused.stdout + refused.stderr);
  assert.equal(refused.json.reason, "own-load-failure");
  assert.equal(fs.existsSync(out), false);
  // Must still list: the same head with an own tree that loads.
  const listed = tap(loading);
  assert.equal(listed.status, 0, listed.stdout + listed.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")), [
    { file, name: "x", result: "load-failure" },
  ]);
});

test("real node TAP: a describe that throws over the merge base hides its tests → needs-own-tap; the own tree names them, and a test the base run ran keeps its result", (t) => {
  // The usual red-first shape: a new describe calls a subject the merge base does not have.
  const file = "s.test.mjs";
  const src =
    'import { test, describe } from "node:test";\nimport assert from "node:assert";\nimport * as lib from "./lib.mjs";\n' +
    'describe("s", () => { const v = lib.newFn(); test("a", () => assert.ok(v)); test("b", () => {}); });\n' +
    'describe("p", () => { test("a", () => {}); lib.newFn(); test("b", () => {}); });\n' +
    'describe("q", () => { test("a", () => assert.ok(lib.newFn)); });\n' +
    'test("c", () => assert.equal(typeof lib.newFn, "function"));\ntest("d", () => {});\n';
  const tree = (name, lib) => {
    const dir = path.join(scratch(t), name);
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "lib.mjs"), lib);
    fs.writeFileSync(path.join(dir, file), src);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(
      process.execPath,
      ["--test", "--test-reporter=tap", file],
      { cwd: dir, encoding: "utf8", env, timeout: SPAWN_TIMEOUT_MS },
    );
    const tapFile = path.join(dir, "run.tap");
    fs.writeFileSync(tapFile, r.stdout);
    return tapFile;
  };
  const overBase = tree("base", "export const old = 1;\n");
  const own = tree("own", "export const newFn = () => true;\n");
  const ownThrows = tree("own-throws", "export const old = 1;\n");
  const dir = scratch(t);
  const baseTap = path.join(dir, "base.tap");
  fs.writeFileSync(baseTap, "");
  const out = path.join(dir, "names.json");
  const tap = (...extra) =>
    cli([
      "tap",
      "--file",
      file,
      "--base-tap",
      baseTap,
      "--head-tap",
      overBase,
      ...extra,
      "--out",
      out,
      "--json",
    ]);
  // Must now catch: `s` throws before declaring a test and `p` after one, so the run over the base
  // does not name `s > a`, `s > b` or `p > b` (T322-QA-14 — before, this was exit 0 and only the
  // tests that ran were listed).
  const asked = tap();
  assert.equal(asked.status, 3, asked.stdout + asked.stderr);
  assert.equal(asked.json.reason, "needs-own-tap");
  assert.equal(fs.existsSync(out), false);
  // Must still list: every test from the own tree. `q > a` (its suite failed only because the test
  // failed) and `c` and `d` ran over the base and keep that result; `p > a`, cancelled when its suite
  // threw, did not run.
  const listed = tap("--own-tap", own);
  assert.equal(listed.status, 0, listed.stdout + listed.stderr);
  assert.deepEqual(
    Object.fromEntries(
      JSON.parse(fs.readFileSync(out, "utf8")).map((e) => [e.name, e.result]),
    ),
    {
      "s > a": "load-failure",
      "s > b": "load-failure",
      "p > a": "load-failure",
      "p > b": "load-failure",
      "q > a": "red",
      c: "red",
      d: "green",
    },
  );
  fs.rmSync(out);
  // Must now catch: an own tree whose describe throws too names no more than the base run did.
  const refused = tap("--own-tap", ownThrows);
  assert.equal(refused.status, 2, refused.stdout + refused.stderr);
  assert.equal(refused.json.reason, "own-load-failure");
  assert.equal(fs.existsSync(out), false);
});

test("real node TAP: a file that declares its tests from what the subject provides declares none over the base → its tests are named from the own tree, load-failure; without the own tree → needs-own-tap", (t) => {
  // Over the base nothing fails and no suite throws: the run is finished and simply names fewer tests.
  const file = "d.test.mjs";
  const src =
    'import { test, describe } from "node:test";\nimport * as lib from "./lib.mjs";\n' +
    "for (const k of Object.keys(lib.cases ?? {})) test(k, () => {});\n" +
    'if (lib.newFn) describe("s", () => { test("a", () => {}); });\n' +
    'test("c", () => {});\n';
  const tree = (name, lib) => {
    const dir = path.join(scratch(t), name);
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "lib.mjs"), lib);
    fs.writeFileSync(path.join(dir, file), src);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const tapFile = path.join(dir, "run.tap");
    fs.writeFileSync(
      tapFile,
      spawnSync(process.execPath, ["--test", "--test-reporter=tap", file], {
        cwd: dir,
        encoding: "utf8",
        env,
        timeout: SPAWN_TIMEOUT_MS,
      }).stdout,
    );
    return tapFile;
  };
  const overBase = tree("base", "export const old = 1;\n");
  const own = tree(
    "own",
    "export const cases = { x: 1, y: 2 };\nexport const newFn = () => true;\n",
  );
  const dir = scratch(t);
  const baseTap = path.join(dir, "base.tap");
  fs.writeFileSync(baseTap, "");
  const out = path.join(dir, "names.json");
  const tap = (...extra) =>
    cli([
      "tap",
      "--file",
      file,
      "--base-tap",
      baseTap,
      "--head-tap",
      overBase,
      ...extra,
      "--out",
      out,
      "--json",
    ]);
  // Must now catch: a finished run over the base is not trusted to name the tests (before, this was
  // exit 0 and only `c` was listed).
  const asked = tap();
  assert.equal(asked.status, 3, asked.stdout + asked.stderr);
  assert.equal(asked.json.reason, "needs-own-tap");
  assert.equal(fs.existsSync(out), false);
  // Must still list: `c` with the result of its run over the base.
  const listed = tap("--own-tap", own);
  assert.equal(listed.status, 0, listed.stdout + listed.stderr);
  assert.deepEqual(
    Object.fromEntries(
      JSON.parse(fs.readFileSync(out, "utf8")).map((e) => [e.name, e.result]),
    ),
    {
      x: "load-failure",
      y: "load-failure",
      "s > a": "load-failure",
      c: "green",
    },
  );
});

/** Run one test file with node's TAP reporter in a fresh tree beside lib.mjs; return the TAP path. */
function tapTree(t, file, src, lib) {
  const dir = scratch(t);
  fs.writeFileSync(path.join(dir, "lib.mjs"), lib);
  fs.writeFileSync(path.join(dir, file), src);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const tapFile = path.join(dir, "run.tap");
  fs.writeFileSync(
    tapFile,
    spawnSync(process.execPath, ["--test", "--test-reporter=tap", file], {
      cwd: dir,
      encoding: "utf8",
      env,
      timeout: SPAWN_TIMEOUT_MS,
    }).stdout,
  );
  return tapFile;
}

test("real node TAP: a skipped describe is listed as one entry, a test behind a failing hook is load-failure, and only a failing test body is red", (t) => {
  const file = "k.test.mjs";
  const head =
    'import { test, describe, it, beforeEach } from "node:test";\nimport assert from "node:assert";\nimport * as lib from "./lib.mjs";\n' +
    'describe.skip("old", () => { it("x", () => {}); });\n' +
    'describe.skip("k", () => { it("a", () => {}); it("b", () => {}); });\n' +
    'describe("h", () => { beforeEach(() => { lib.newFn(); }); it("a", () => {}); });\n' +
    'describe("s", () => { it("a", () => assert.ok(lib.newFn)); });\n' +
    'test.skip("p", async (t) => { await t.test("c", () => {}); await t.test("c2", () => {}); });\n';
  const baseLib = "export const old = 1;\n";
  const baseTap = tapTree(
    t,
    file,
    'import { test, describe, it } from "node:test";\ndescribe.skip("old", () => { it("x", () => {}); });\n' +
      'test("p", async (t) => { await t.test("c", () => {}); });\n',
    baseLib,
  );
  const overBase = tapTree(t, file, head, baseLib);
  const own = tapTree(t, file, head, "export const newFn = () => true;\n");
  const out = path.join(scratch(t), "names.json");
  const r = cli([
    "tap",
    "--file",
    file,
    "--base-tap",
    baseTap,
    "--head-tap",
    overBase,
    "--own-tap",
    own,
    "--out",
    out,
    "--json",
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  // Must now catch: the skipped suite `k` reports no tests, so it is listed itself, green, needing a
  // proof (T322-QA-15); `h > a` never ran its body over the base, so it is not red (T322-QA-17).
  // `old` is a skipped suite the base has too: no run shows what is in it now, so it is listed
  // again rather than cancelled against the base (T322-QA-19). `p` is a skipped test() whose new
  // subtest `c2` no run reports; the base's `p` is a different, running test (T322-QA-21).
  // Must still hold: `s > a` failed in its own body over the base, so it is red.
  assert.deepEqual(
    Object.fromEntries(
      JSON.parse(fs.readFileSync(out, "utf8")).map((e) => [e.name, e.result]),
    ),
    {
      old: "green",
      k: "green",
      "h > a": "load-failure",
      "s > a": "red",
      p: "green",
    },
  );
});

test("real node TAP: a test skipped at runtime after a subtest ran is listed, and a subtest declared after the skip needs its proof", (t) => {
  const file = "r.test.mjs";
  const lib = "export const x = 1;\n";
  const baseTap = tapTree(
    t,
    file,
    'import test from "node:test";\ntest("rs", async (t) => { await t.test("c", () => {}); });\n',
    lib,
  );
  const head =
    'import test from "node:test";\ntest("rs", async (t) => { await t.test("c", () => {}); t.skip(); return; await t.test("c2", () => {}); });\n';
  const headTap = tapTree(t, file, head, lib);
  const out = path.join(scratch(t), "names.json");
  const r = cli([
    "tap",
    "--file",
    file,
    "--base-tap",
    baseTap,
    "--head-tap",
    headTap,
    "--own-tap",
    headTap,
    "--out",
    out,
    "--json",
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  // Must now catch: `rs # SKIP` has the child `c`, so the childless rule cancelled it against the
  // base's `rs`, and `c2`, declared after the skip, was never listed: [] (T322-QA-22, task 338).
  // Must still hold: the child `c` itself is cancelled against the base as usual.
  assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")), [
    { file, name: "rs", result: "green" },
  ]);
});

test("real node TAP: an own run that does not pass in full is refused, naming the line — a failing test, a process.exit, a failure node may name later", (t) => {
  const file = "x.test.mjs";
  const lib = "export const newFn = () => true;\n";
  const dir = scratch(t);
  const baseTap = path.join(dir, "base.tap");
  fs.writeFileSync(baseTap, "");
  const head = tapTree(
    t,
    file,
    'import { test } from "node:test";\ntest("a", () => {});\n',
    lib,
  );
  const tap = (own) =>
    cli([
      "tap",
      "--file",
      file,
      "--base-tap",
      baseTap,
      "--head-tap",
      head,
      "--own-tap",
      own,
      "--out",
      path.join(dir, "names.json"),
      "--json",
    ]);
  const exits = tapTree(
    t,
    file,
    'import { test } from "node:test";\ntest("a", () => {});\ntest("b", () => { process.exit(0); });\ntest("c", () => {});\n',
    lib,
  );
  const fails = tapTree(
    t,
    file,
    'import { test } from "node:test";\ntest("a", () => { throw new Error("x"); });\n',
    lib,
  );
  // A todo body that throws stops declaring at the throw, like any failure (T322-QA-18).
  const todoSuite = tapTree(
    t,
    file,
    'import { describe, it } from "node:test";\ndescribe.todo("s", () => { it("a", () => {}); throw new Error("x"); });\n',
    lib,
  );
  const todoTest = tapTree(
    t,
    file,
    'import { it } from "node:test";\nit.todo("q", async (t) => { throw new Error("y"); });\n',
    lib,
  );
  // Hand-written: a failing suite with a failureType no node writes today. It must refuse, not list.
  const madeUp = path.join(dir, "made-up.tap");
  fs.writeFileSync(
    madeUp,
    "TAP version 13\n# Subtest: s\n    # Subtest: a\n    ok 1 - a\n    1..1\nnot ok 1 - s\n  ---\n  type: 'suite'\n  failureType: 'someLaterReason'\n  ...\n1..1\n",
  );
  // Must now catch: each of these named fewer tests than the file holds, or might have, at exit 0
  // (T322-QA-16 for the process.exit; before, it listed []).
  for (const [own, says] of [
    [exits, `ok - ${file}`],
    [fails, "not ok - a"],
    [madeUp, "someLaterReason"],
    [todoSuite, "not ok - s"],
    [todoTest, "not ok - q"],
  ]) {
    const r = tap(own);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.equal(r.json.reason, "own-load-failure");
    assert.ok(r.json.message.includes(says), r.json.message);
    assert.equal(fs.existsSync(path.join(dir, "names.json")), false);
  }
  // Must still list: the own run that passes.
  const ok = tap(head);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
});

test("check's ok message says a proof is read as written, not rerun", (t) => {
  const dir = scratch(t);
  const names = path.join(dir, "names.json");
  fs.writeFileSync(
    names,
    JSON.stringify([{ file: A, name: "t", result: "red" }]),
  );
  const report = path.join(dir, "report.md");
  fs.writeFileSync(
    report,
    "| File | Test | On the merge base | Why | Proof |\n| :-- | :-- | :-- | :-- | :-- |\n" +
      `| \`${A}\` | t | red | asserts | — |\n`,
  );
  const r = cli(["check", "--names", names, "--report", report, "--json"]);
  assert.equal(r.json.reason, "ok", r.stdout + r.stderr);
  // Must now say: ok is a claim about the table's grammar, not about any mutation run (T322-QA-13).
  assert.match(r.json.message, /does not rerun a mutation/);
});

test("a load-failure entry with a proof → ok, and without one → unproven", (t) => {
  const names = [{ file: B, name: "negates", result: "load-failure" }];
  const proved = checkWith(
    t,
    names,
    report(
      row(
        B,
        "negates",
        "load-failure",
        "load-failure",
        "drop the minus → `negates` → red · covered",
      ),
    ),
  );
  assert.equal(proved.json.reason, "ok", proved.stdout);
  const bare = checkWith(
    t,
    names,
    report(row(B, "negates", "load-failure", "load-failure", "")),
  );
  assert.equal(bare.json.reason, "unproven");
});

test("a row inside a fenced block is not a row → missing", (t) => {
  const names = [{ file: A, name: "one", result: "red" }];
  const fenced = `# QA report\n\n\`\`\`markdown\n${HEADER}\n${row(A, "one", "red")}\n\`\`\`\n`;
  const r = checkWith(t, names, fenced);
  assert.equal(r.json.reason, "missing");
});

test("a name with a pipe, a backtick or a newline is matched as the table writer writes it", (t) => {
  const dir = scratch(t);
  const names = [
    { file: A, name: "has | a pipe", result: "red" },
    { file: A, name: "has a `tick`", result: "red" },
    { file: A, name: "two\nlines", result: "red" },
  ];
  const n = path.join(dir, "names.json");
  fs.writeFileSync(n, JSON.stringify(names));
  const tbl = cli(["table", "--names", n]);
  assert.equal(tbl.status, 0, tbl.stderr);
  assert.match(
    tbl.stdout,
    /has \\\| a pipe/,
    "the pipe is escaped in the cell",
  );
  assert.match(tbl.stdout, /\| two lines \|/, "the newline is a space");
  const qa = path.join(dir, "qa.md");
  fs.writeFileSync(qa, `# QA report\n\n${tbl.stdout}`);
  const r = cli(["check", "--names", n, "--report", qa, "--json"]);
  assert.equal(r.json.reason, "ok", r.stdout);
});

test("an empty list → no-tests", (t) => {
  const r = checkWith(t, [], report(row(A, "one", "red")));
  assert.equal(r.status, 1);
  assert.equal(r.json.reason, "no-tests");
});

test("a list that is not JSON, or a report that does not read → usage, exit 2", (t) => {
  const notJson = checkWith(t, "not json", report());
  assert.equal(notJson.status, 2);
  assert.equal(notJson.json.reason, "usage");
  const dir = scratch(t);
  const n = path.join(dir, "names.json");
  fs.writeFileSync(
    n,
    JSON.stringify([{ file: A, name: "one", result: "red" }]),
  );
  const unreadable = cli([
    "check",
    "--names",
    n,
    "--report",
    path.join(dir, "absent.md"),
    "--json",
  ]);
  assert.equal(unreadable.status, 2);
  assert.equal(unreadable.json.reason, "usage");
  const malformed = checkWith(
    t,
    [{ file: A, name: "one", result: "purple" }],
    report(),
  );
  assert.equal(malformed.status, 2);
});

// ---- the procedure's block, run ----------------------------------------------------------------

const BLOCK = blockBy(readDoc(DOC), "Red-first listing (task 322)");

// The runner marks its children with NODE_TEST_CONTEXT, and a `node --test` that inherits it (even
// as an empty string) skips running its files. A QA run is not inside a test runner, so the block
// runs with the variable removed, as it would there. The shell argv is the harness's: no rc files.
function runOutsideRunner(shell, script, cwd, extraEnv = {}) {
  const env = { ...process.env, ...extraEnv };
  delete env.NODE_TEST_CONTEXT;
  const argv =
    shell === "zsh"
      ? ["-f", "-c", script]
      : ["--noprofile", "--norc", "-c", script];
  const r = spawnSync(shell, argv, {
    cwd,
    env,
    encoding: "utf8",
    timeout: SPAWN_TIMEOUT_MS,
  });
  if (r.error || r.signal || r.status === null) {
    throw new Error(
      `${shell} never produced an answer: ${r.error || r.signal}`,
    );
  }
  return r;
}

/**
 * A repository whose branch changes one test file and adds one. On the merge base, `sum.mjs` has
 * `sum`; the head adds `sub` and a new module `neg.mjs`. The head's `sum.test.mjs` keeps `adds`,
 * adds `subtracts` (red over the base: `sub` is absent) and `keeps zero` (green over the base).
 * The new `neg.test.mjs` imports `neg.mjs`, so it fails to load over the base.
 */
function branchRepo() {
  const { dir, work } = fixtureRepo();
  write(work, "src/sum.mjs", "export const sum = (a, b) => a + b;\n");
  write(
    work,
    "tests/sum.test.mjs",
    [
      'import test from "node:test";',
      'import assert from "node:assert/strict";',
      'import * as m from "../src/sum.mjs";',
      'test("adds", () => assert.equal(m.sum(1, 2), 3));',
      "",
    ].join("\n"),
  );
  git(work, "add", "-A");
  git(work, "commit", "-q", "-m", "base");
  const base = git(work, "rev-parse", "HEAD").trim();
  write(
    work,
    "src/sum.mjs",
    "export const sum = (a, b) => a + b;\nexport const sub = (a, b) => a - b;\n",
  );
  write(work, "src/neg.mjs", "export const neg = (a) => -a;\n");
  write(
    work,
    "tests/sum.test.mjs",
    [
      'import test from "node:test";',
      'import assert from "node:assert/strict";',
      'import * as m from "../src/sum.mjs";',
      'test("adds", () => assert.equal(m.sum(1, 2), 3));',
      'test("subtracts", () => assert.equal(m.sub(3, 1), 2));',
      'test("keeps zero", () => assert.equal(m.sum(0, 0), 0));',
      "",
    ].join("\n"),
  );
  write(
    work,
    "tests/neg.test.mjs",
    [
      'import test from "node:test";',
      'import assert from "node:assert/strict";',
      'import { neg } from "../src/neg.mjs";',
      'test("negates", () => assert.equal(neg(2), -2));',
      "",
    ].join("\n"),
  );
  write(work, "README.md", "not a test\n");
  git(work, "add", "-A");
  git(work, "commit", "-q", "-m", "head");
  const head = git(work, "rev-parse", "HEAD").trim();
  return { dir, work, base, head };
}

// Written by hand, not derived from the engine: the test that is green on the merge base is in it.
const EXPECTED = [
  { file: "tests/neg.test.mjs", name: "negates", result: "load-failure" },
  { file: "tests/sum.test.mjs", name: "subtracts", result: "red" },
  { file: "tests/sum.test.mjs", name: "keeps zero", result: "green" },
];

for (const shell of SHELLS) {
  test(`${shell}: the procedure's block lists the new tests of a branch, with their results`, (t) => {
    const { dir, work, base, head } = branchRepo();
    t.after(() => cleanup(dir));
    const scratchDir = path.join(dir, "scratch");
    fs.mkdirSync(scratchDir);
    const out = path.join(dir, "names.json");
    const script = bind(BLOCK, {
      "{merge-base}": base,
      "{head}": head,
      "{test-pathspec}": "'*.test.mjs'",
      "{scratch}": scratchDir,
      "{red-first}": CLI,
      "{out}": out,
    });
    const r = runOutsideRunner(shell, script, work);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const names = JSON.parse(fs.readFileSync(out, "utf8"));
    assert.deepEqual(names, EXPECTED);
    // The scratch worktrees are gone, and the working tree is untouched.
    assert.deepEqual(fs.readdirSync(scratchDir).sort(), [
      "base.tap",
      "files.txt",
      "head.tap",
      "own.tap",
    ]);
    assert.equal(git(work, "status", "--porcelain"), "");
    assert.equal(git(work, "worktree", "list").trim().split("\n").length, 1);
    // And the list is what `check` grades: the table it writes, with proofs, is ok.
    const qa = path.join(dir, "qa.md");
    const tbl = cli(["table", "--names", out]).stdout.replace(
      /\| (green|load-failure) \|  \|  \|/g,
      "| $1 | passes without the change | drop it → `the test` → red · covered |",
    );
    fs.writeFileSync(qa, `# QA\n\n${tbl}`);
    assert.equal(
      cli(["check", "--names", out, "--report", qa, "--json"]).json.reason,
      "ok",
    );
  });

  test(`${shell}: a moved test file is listed under its new path, with every test it holds`, (t) => {
    const { dir, work } = fixtureRepo();
    t.after(() => cleanup(dir));
    write(work, "src/sum.mjs", "export const sum = (a, b) => a + b;\n");
    const lines = (...tests) =>
      [
        'import test from "node:test";',
        'import assert from "node:assert/strict";',
        'import * as m from "../src/sum.mjs";',
        ...tests,
        "",
      ].join("\n");
    const adds = 'test("adds", () => assert.equal(m.sum(1, 2), 3));';
    write(work, "tests/old.test.mjs", lines(adds));
    git(work, "add", "-A");
    git(work, "commit", "-q", "-m", "base");
    const base = git(work, "rev-parse", "HEAD").trim();
    // Moved with one test added: git's rename detection reads this as R, not A.
    git(work, "mv", "tests/old.test.mjs", "tests/new.test.mjs");
    write(
      work,
      "tests/new.test.mjs",
      lines(adds, 'test("doubles", () => assert.equal(m.dbl(2), 4));'),
    );
    // The head adds the subject too: the head's own run must pass for its names to count.
    write(
      work,
      "src/sum.mjs",
      "export const sum = (a, b) => a + b;\nexport const dbl = (a) => a * 2;\n",
    );
    git(work, "add", "-A");
    git(work, "commit", "-q", "-m", "head");
    const head = git(work, "rev-parse", "HEAD").trim();
    const scratchDir = path.join(dir, "scratch");
    fs.mkdirSync(scratchDir);
    const out = path.join(dir, "names.json");
    const script = bind(BLOCK, {
      "{merge-base}": base,
      "{head}": head,
      "{test-pathspec}": "'*.test.mjs'",
      "{scratch}": scratchDir,
      "{red-first}": CLI,
      "{out}": out,
    });
    const r = runOutsideRunner(shell, script, work);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")), [
      { file: "tests/new.test.mjs", name: "adds", result: "green" },
      { file: "tests/new.test.mjs", name: "doubles", result: "red" },
    ]);
  });

  test(`${shell}: a caller's NODE_OPTIONS=--test-only does not reach the block's runs — every new test is listed`, (t) => {
    const { dir, work } = fixtureRepo();
    t.after(() => cleanup(dir));
    const base = git(work, "rev-parse", "HEAD").trim();
    write(
      work,
      "tests/only.test.mjs",
      'import test from "node:test";\ntest("o", { only: true }, () => {});\ntest("n", () => {});\n',
    );
    git(work, "add", "-A");
    git(work, "commit", "-q", "-m", "head");
    const head = git(work, "rev-parse", "HEAD").trim();
    const scratchDir = path.join(dir, "scratch");
    fs.mkdirSync(scratchDir);
    const out = path.join(dir, "names.json");
    const script = bind(BLOCK, {
      "{merge-base}": base,
      "{head}": head,
      "{test-pathspec}": "'*.test.mjs'",
      "{scratch}": scratchDir,
      "{red-first}": CLI,
      "{out}": out,
    });
    const r = runOutsideRunner(shell, script, work, {
      NODE_OPTIONS: "--test-only",
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    // Must now catch: under --test-only node leaves `n` out of a run that passes (T322-QA-20).
    assert.deepEqual(
      JSON.parse(fs.readFileSync(out, "utf8"))
        .map((e) => e.name)
        .sort(),
      ["n", "o"],
    );
  });

  test(`${shell}: a branch that changes no test file lists nothing, and check says no-tests`, (t) => {
    const { dir, work } = fixtureRepo();
    t.after(() => cleanup(dir));
    const base = git(work, "rev-parse", "HEAD").trim();
    write(work, "src/x.mjs", "export const x = 1;\n");
    git(work, "add", "-A");
    git(work, "commit", "-q", "-m", "no tests");
    const head = git(work, "rev-parse", "HEAD").trim();
    const scratchDir = path.join(dir, "scratch");
    fs.mkdirSync(scratchDir);
    const out = path.join(dir, "names.json");
    const script = bind(BLOCK, {
      "{merge-base}": base,
      "{head}": head,
      "{test-pathspec}": "'*.test.mjs'",
      "{scratch}": scratchDir,
      "{red-first}": CLI,
      "{out}": out,
    });
    const r = runOutsideRunner(shell, script, work);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")), []);
    const qa = path.join(dir, "qa.md");
    fs.writeFileSync(qa, "# QA\n");
    assert.equal(
      cli(["check", "--names", out, "--report", qa, "--json"]).json.reason,
      "no-tests",
    );
  });
}
