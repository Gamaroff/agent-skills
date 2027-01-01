/**
 * release.yml runs the same `npm test` as test.yml, so it must install the same
 * apt packages. tests/ci-tool-skips.test.js fails under CI when a tool a suite
 * probes for is missing, and v0.56.0's first release run failed exactly there:
 * test.yml had gained zsh and release.yml had not. A comment asking for the two
 * lists to stay equal is how they drifted apart, so this asserts it.
 *
 * Run via: node --test tests/release-workflow-tools.test.js
 */
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const WF = path.join(__dirname, "..", ".github", "workflows");

/**
 * The Python versions and PyYAML installs of one workflow's text, comments dropped. Each is a list,
 * so a second setup step or install that disagrees is seen too.
 */
function pythonTools(text) {
  const live = text
    .split("\n")
    .filter((l) => !/^\s*#/.test(l))
    .join("\n");
  return {
    python: [...live.matchAll(/python-version:\s*['"]?([^\s'"#]+)/g)].map(
      (m) => m[1],
    ),
    pyyaml: [
      ...live.matchAll(/\bpip3? install\b[^\n]*?\b(pyyaml[^\s'"]*)/gi),
    ].map((m) => m[1].toLowerCase()),
  };
}

/** What is wrong with a set of `{file: text}` workflows; empty when all pin the same versions. */
function pythonProblems(workflows) {
  const problems = [];
  const seen = { python: new Set(), pyyaml: new Set() };
  for (const [file, text] of Object.entries(workflows)) {
    const tools = pythonTools(text);
    for (const [name, exact] of [
      ["python", /^3\.\d+$/],
      ["pyyaml", /^pyyaml==\d+\.\d+\.\d+$/],
    ]) {
      if (!tools[name].length) problems.push(`${file}: no ${name} version`);
      for (const v of tools[name]) {
        seen[name].add(v);
        if (!exact.test(v)) problems.push(`${file}: ${v} is not a pin`);
      }
    }
  }
  for (const [name, versions] of Object.entries(seen)) {
    if (versions.size > 1)
      problems.push(`${name} differs: ${[...versions].join(", ")}`);
  }
  return problems;
}

/** Every workflow that installs PyYAML or sets up Python, read from the folder. */
function pythonWorkflows() {
  const out = {};
  for (const f of fs.readdirSync(WF).filter((n) => /\.ya?ml$/.test(n))) {
    const text = fs.readFileSync(path.join(WF, f), "utf8");
    if (/setup-python@|install[^\n]*pyyaml/i.test(text)) out[f] = text;
  }
  return out;
}

test("every workflow that uses Python pins the same Python and PyYAML (task 396)", () => {
  const workflows = pythonWorkflows();
  for (const must of ["test.yml", "release.yml", "validate.yml"]) {
    assert.ok(workflows[must], `${must} was not read`);
  }
  assert.deepEqual(pythonProblems(workflows), []);
});

test("control: a version that differs, is missing or is not pinned is reported", () => {
  const good = pythonWorkflows();
  const broken = (edit) =>
    pythonProblems({ ...good, "test.yml": edit(good["test.yml"]) });
  const cases = {
    "another PyYAML": (t) => t.replace(/pyyaml==[\d.]+/, "pyyaml==6.0.4"),
    "an unpinned PyYAML": (t) => t.replace(/pyyaml==[\d.]+/, "pyyaml"),
    "another Python": (t) => t.replace(/(python-version: )'[^']+'/, "$1'3.12'"),
    "an open Python": (t) => t.replace(/(python-version: )'[^']+'/, "$1'3.x'"),
    "no Python": (t) => t.replace(/python-version: .*/, ""),
    "a commented-out install": (t) =>
      t.replace(/run: pip install pyyaml.*/, "# $&"),
  };
  for (const [name, edit] of Object.entries(cases)) {
    assert.notEqual(edit(good["test.yml"]), good["test.yml"], `${name}: no-op`);
    assert.notDeepEqual(broken(edit), [], `${name} was not reported`);
  }
});

/** Every package named on an `apt-get install` line in a workflow file. */
function aptPackages(file) {
  const text = fs.readFileSync(path.join(WF, file), "utf8");
  const pkgs = new Set();
  for (const m of text.matchAll(/apt-get install\b([^\n]*)/g)) {
    for (const word of m[1].trim().split(/\s+/)) {
      if (word && !word.startsWith("-")) pkgs.add(word);
    }
  }
  return pkgs;
}

test("release.yml installs every apt package test.yml installs", () => {
  const wanted = aptPackages("test.yml");
  // Non-vacuity: an empty test.yml list would make this pass on anything.
  assert.ok(wanted.has("zsh"), "test.yml's install list was not read");
  const have = aptPackages("release.yml");
  const missing = [...wanted].filter((p) => !have.has(p)).sort();
  assert.deepEqual(
    missing,
    [],
    `release.yml runs npm test without: ${missing.join(", ")}`,
  );
});
