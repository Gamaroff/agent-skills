// qa-test-globs — task 323, observation #175. The QA loop's two classifiers take
// `qa.testArtifactGlobs` as JSON; this is the one command that produces it. Every case drives the
// CLI over a real skills-config.yaml in a temporary directory, because the CLI is what the step
// document's blocks run, and the library alone would not test the stdout/stderr/exit contract.

import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI = join(__dirname, "..", "qa-test-globs.js");

const made = [];
after(() => {
  for (const d of made) {
    try {
      chmodSync(join(d, "skills-config.yaml"), 0o600);
    } catch {
      // not every case leaves a file, or a readable-mode one
    }
    rmSync(d, { recursive: true, force: true });
  }
});

function root(configText) {
  const d = mkdtempSync(join(tmpdir(), "qa-test-globs-"));
  made.push(d);
  if (configText !== undefined)
    writeFileSync(join(d, "skills-config.yaml"), configText);
  return d;
}

function run(dir, extra = []) {
  return spawnSync(process.execPath, [CLI, "--root", dir, ...extra], {
    encoding: "utf8",
  });
}

// [name, file text (undefined = no file), expected reason, expected globs (null = none printed)]
const SHAPES = [
  ["no file", undefined, "absent", []],
  ["an empty file", "", "absent", []],
  ["no qa", "other: 1\n", "absent", []],
  ["qa with nothing under it", "qa:\n", "absent", []],
  ["qa without the key", "qa:\n  other: 1\n", "absent", []],
  ["an empty key", "qa:\n  testArtifactGlobs:\n", "absent", []],
  ["an inline empty list", "qa:\n  testArtifactGlobs: []\n", "ok", []],
  [
    "a block list",
    'qa:\n  testArtifactGlobs:\n    - "evals/**"\n    - tests/**\n',
    "ok",
    ["evals/**", "tests/**"],
  ],
  [
    "an inline list (read as text by the subset)",
    'qa:\n  testArtifactGlobs: ["evals/**"]\n',
    "malformed",
    null,
  ],
  ["a scalar", "qa:\n  testArtifactGlobs: evals/**\n", "malformed", null],
  ["qa as a scalar", "qa: on\n", "malformed", null],
  [
    "an entry that is a number",
    "qa:\n  testArtifactGlobs:\n    - 3\n",
    "malformed",
    null,
  ],
  [
    "an entry that is empty",
    'qa:\n  testArtifactGlobs:\n    - ""\n',
    "malformed",
    null,
  ],
  [
    "an entry that is a mapping",
    "qa:\n  testArtifactGlobs:\n    - a: b\n",
    "malformed",
    null,
  ],
  ["a top-level list", "- a\n", "malformed", null],
];

for (const [name, text, reason, globs] of SHAPES) {
  test(`${name} → ${reason}`, () => {
    const dir = root(text);
    const plain = run(dir);
    if (reason === "malformed") {
      assert.equal(plain.status, 2, plain.stderr);
      assert.equal(plain.stdout, "", "nothing on stdout for a malformed value");
      assert.match(plain.stderr, /^qa-test-globs: malformed: \S/);
    } else {
      assert.equal(plain.status, 0, plain.stderr);
      assert.equal(plain.stderr, "");
      // stdout is the array and nothing else, so $(…) binds it and JSON.parse reads it.
      assert.deepEqual(JSON.parse(plain.stdout), globs);
      assert.equal(plain.stdout, `${JSON.stringify(globs)}\n`);
    }
    const json = JSON.parse(run(dir, ["--json"]).stdout);
    assert.equal(json.reason, reason);
    assert.deepEqual(json.globs, globs);
    assert.equal(json.exitCode, reason === "malformed" ? 2 : 0);
  });
}

test("a __proto__ key in the file does not reach the decision", () => {
  const dir = root("__proto__:\n  testArtifactGlobs:\n    - x\n");
  const r = run(dir);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), []);
});

test("this repository's own configuration reads as its block list", () => {
  const r = spawnSync(
    process.execPath,
    [CLI, "--root", join(__dirname, "..", "..", "..")],
    {
      encoding: "utf8",
    },
  );
  assert.equal(r.status, 0, r.stderr);
  const globs = JSON.parse(r.stdout);
  assert.ok(Array.isArray(globs) && globs.length > 0, r.stdout);
  assert.ok(globs.includes("shared/resources/tests/**"), r.stdout);
});

test("a skills-config.yaml that is a directory is malformed, not absent", () => {
  const dir = root();
  mkdirSync(join(dir, "skills-config.yaml"));
  const r = run(dir);
  assert.equal(r.status, 2);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /not a regular file/);
});

test("a skills-config.yaml with no read permission is malformed, not absent", (t) => {
  if (typeof process.getuid === "function" && process.getuid() === 0) {
    return t.skip(
      "running as root: a mode-000 file is still readable, so this case cannot be built",
    );
  }
  const dir = root("qa:\n  testArtifactGlobs:\n    - a\n");
  chmodSync(join(dir, "skills-config.yaml"), 0o000);
  const r = run(dir);
  assert.equal(r.status, 2);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /could not be read/);
});

test("an unknown argument is a usage error, exit 2", () => {
  const r = spawnSync(process.execPath, [CLI, "--bogus"], { encoding: "utf8" });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /usage: unknown argument --bogus/);
});

test("--root defaults to the current directory", () => {
  const dir = root("qa:\n  testArtifactGlobs:\n    - only/**\n");
  const r = spawnSync(process.execPath, [CLI], { encoding: "utf8", cwd: dir });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), ["only/**"]);
});
