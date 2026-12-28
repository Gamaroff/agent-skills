"use strict";

/**
 * task.387: `npm run test:docs` is what this repository's docs-only CI check runs
 * (`ci.docsOnly.checkCommand`), so it must hold every test whose result a commit that edits only
 * `docs/` or `CHANGELOG.md` can change. This fails when one it detects, or one listed in HAND, is missing.
 *
 * What it answers: honest mistakes. It reads test source, so it sees a new test that reads them in
 * one of the forms listed in tests/lib/docs-reads.js. A test that reaches them any other way (a
 * helper, an unrestricted `git ls-files`, a script it runs) is listed by hand in HAND.
 *
 * Not listed on purpose: tests/test-colab-runner.test.js and tests/test-remote-runner.test.js run the
 * runners over the real tree with fake `colab`/`ssh`, and use git only to list ignored paths, so no
 * edit under `docs/` changes their result. The first alone takes longer than the check's time limit.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { readsDocsInSource } = require("./lib/docs-reads.js");

const REPO_ROOT = path.resolve(__dirname, "..");
const eng = require(
  path.join(REPO_ROOT, "shared", "resources", "ci-tree-equivalence.js"),
);

/** A test under docs/ is a reader by where it lives: a docs-only commit can edit what it tests. */
const reads = (file, source) =>
  file.startsWith("docs/") || readsDocsInSource(source);

/** Readers the detectors cannot see, each with what does the reading. */
const HAND = {
  "tests/docs-check-coverage.test.js":
    "reads the tests under docs/, so a docs-only commit that adds one must run it",
  "evals/shared/tests/bug-registry-drift.test.mjs": "loadBugs(REPO_ROOT)",
  "evals/shared/tests/doc-numbering-corpus.test.mjs": "checkCorpus(PRD_ROOT)",
  "evals/shared/tests/finalise-publish-boundary.test.mjs":
    "reads the release runbook",
  "evals/shared/tests/lint-shell-absent-binary.test.mjs":
    "lint-shell.sh lists the shell under docs/examples",
  "evals/shared/tests/qa-escalation-template.test.mjs":
    "git grep over the repository, docs/reference in scope",
  "evals/shared/tests/qa-loop-lock-fields-parity.test.mjs":
    "reads CHANGELOG.md and the troubleshooting page",
  "evals/shared/tests/repeat-subject.test.mjs": "gate files under docs/tasks",
  "evals/shared/tests/task-registry-drift.test.mjs": "the task registry",
  "shared/resources/tests/bug-moved-since.test.mjs": "a real bug report",
  "shared/resources/tests/git-output-bounded.test.mjs":
    "lists every tracked .js, docs/examples included",
  "shared/resources/tests/jira-stage.test.mjs":
    "jira-sync.js looks for docs/development/jira-workflow.json",
  "shared/resources/tests/open-coverage.test.mjs":
    "git ls-files of the PR review reports",
  "shared/resources/tests/pipeline-answers-generic.test.mjs":
    "walks docs/reference and docs/operations",
  "shared/resources/tests/stdout-drain-on-exit.test.mjs":
    "runs the PRD epic index check",
  "tests/bundled-links.test.js": "resolves links against every tracked file",
  "tests/ci-tool-skips.test.js": "lists every tracked test",
  "tests/doc-id-chokepoint.test.js": "scans every tracked .md",
  "tests/shell-suite-guard.test.js": "lists every tracked .test.sh",
  "tests/test-runner-reach.test.js": "lists every tracked file",
  "tests/untrusted-content-rule.test.js": "runs blocks in the real docs tree",
};

/** Detected, and reading nothing of this repository's. */
const NOT_A_READ = {
  "shared/resources/tests/migrate-doc-numbering.test.mjs":
    "the docs paths are in a fixture tree",
  "tests/key-lookup-single-statement.test.js":
    "`$ROOT/docs` is in a comment and in sample greps; it reads skills/ and shared/",
  "shared/resources/verify-push-state.test.sh":
    "`$(pwd -P)/docs` is read inside a fixture repository it `cd`s into",
};

const scripts = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"),
).scripts;

/**
 * The test files a suite script runs: every operand of `node --test`, and the one
 * script of each `bash` call (a second one is only an argument to the first).
 */
const listedIn = (suite) =>
  suite.split(/&&|;/).flatMap((command) => {
    const [runner, ...operands] = command
      .trim()
      .split(/\s+/)
      .map((word) => word.replace(/^'|'$/g, ""));
    const files = operands.filter((w) => !w.startsWith("-"));
    const run =
      runner === "bash" ? files.slice(0, 1) : runner === "node" ? files : [];
    return run.filter((w) => /\.test\.(?:sh|js|mjs)$/.test(w));
  });

const listed = new Set(listedIn(scripts["test:docs:suite"]));

const tracked = execFileSync(
  "git",
  ["ls-files", "-z", "--", "*.test.js", "*.test.mjs", "*.test.sh"],
  { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
)
  .split("\0")
  .filter((f) => f && !/(^|\/)references\//.test(f));

const detected = tracked.filter((f) =>
  reads(f, fs.readFileSync(path.join(REPO_ROOT, f), "utf8")),
);

const required = new Set([
  ...detected.filter((f) => !(f in NOT_A_READ)),
  ...Object.keys(HAND),
]);

test("the detectors see each spelling, and not a fixture's", () => {
  for (const sample of [
    'path.join(REPO_ROOT, "docs", "tasks")',
    'join(__dirname, "..", "..", "docs")',
    'read("docs/reference/configuration.md")',
    'readFileSync(join(ROOT, "CHANGELOG.md"))',
    '["ls-files", "-z", "--", "docs/**/*.md"]',
    'CONFIG_DOC="$HERE/../../docs/reference/configuration.md"',
    'const root = path.resolve(__dirname, "..");\npath.join(root, "docs")',
    'const root = fileURLToPath(new URL("../..", import.meta.url));\njoin(root, "CHANGELOG.md")',
    'join(HERE, "..", "..", "..", "docs", "a.md")',
    'join(HERE, "../../docs/a.md")',
    'readFileSync("CHANGELOG.md", "utf8")',
    'readFileSync(new URL("../../../CHANGELOG.md", import.meta.url))',
    'const repo = resolve(HERE, "../..");\njoin(repo, "docs", "a.md")',
    'const top = path.join(\n  path.dirname(fileURLToPath(import.meta.url)),\n  "..",\n);\npath.join(top, "docs")',
    "const up = join(__dirname, '..');\nexecSync(`ls ${up}/docs/tasks`)",
    'join(__dirname, "..", "docs", "tasks")',
    "path.join(\n  REPO_ROOT,\n  'docs',\n  'tasks',\n);",
    'readFileSync(`docs/reference/configuration.md`, "utf8")',
    'readFileSync(new URL("../CHANGELOG.md", import.meta.url))',
    'readFileSync(`${repoRoot}/docs/reference/configuration.md`, "utf8")',
    'readFileSync(`${REPO}/CHANGELOG.md`, "utf8")',
    'readFileSync(REPO_ROOT + "/docs/reference/configuration.md", "utf8")',
    'readdirSync(join(process.cwd(), "docs", "tasks"))',
    'assert.ok(existsSync("docs/reference/configuration.md"));',
    'const c = require("../docs/examples/ci/github-actions/classify-changes.js");',
    'import { classify } from "../docs/examples/ci/github-actions/classify-changes.js";',
    '["grep", "-c", "task 387", "--", "CHANGELOG.md"]',
    'readdirSync(join("docs", "tasks"))',
    'execSync("cat docs/reference/configuration.md")',
    'readFileSync(__dirname + "/../docs/reference/configuration.md")',
    "const top = resolve(HERE, '..');\nreadFileSync(top + '/CHANGELOG.md')",
    'readFileSync(join(REPO_ROOT, "..", "..", "docs", "a.md"))',
    'readFileSync(join(REPO_ROOT, ".", "docs", "a.md"))',
    "readFileSync(`${__dirname}/../docs/a.md`)",
    // As a shell test spells them.
    'cat "$(dirname "$0")/../../docs/a.md"',
    'cat "$(dirname -- "$0")"/../docs/a.md',
    'cat "$(cd "$(dirname "$0")" && pwd)/../../docs/a.md"',
    'cat "$(dirname "${BASH_SOURCE[0]}")/../CHANGELOG.md"',
    'cat "${0%/*}/../docs/a.md"',
    'cat "$REPO_ROOT"/docs/a.md',
    'cat "$HERE"/../docs/a.md',
    'cat "$PWD/docs/a.md"',
    'cat "$(pwd)/CHANGELOG.md"',
    'cat "$(git rev-parse --show-toplevel)/docs/a.md"',
    // Each form the detector's header lists and nothing above spells.
    'join(here, "../docs/a.md")',
    'join(import.meta.dirname, "..", "docs", "a.md")',
    '["ls-files", "-z", "--", "*.md"]',
    'exec("tool --root=docs", done)',
  ])
    assert.ok(reads("tests/new.test.js", sample), sample);
  // Every root name in every one-step form.
  for (const root of ["REPO", "ROOT", "REPO_ROOT", "repoRoot", "process.cwd()"])
    for (const sample of [
      `join(${root}, "docs", "a.md")`,
      `readdirSync(\`\${${root}}/docs\`)`,
      `readFileSync(\`\${${root}}/CHANGELOG.md\`)`,
      `readFileSync(${root} + "/docs/a.md")`,
    ])
      assert.ok(reads("tests/new.test.js", sample), sample);
  for (const sample of [
    'path.join(tmp, "docs", "tasks")',
    'path.join(root, "docs", "tasks")',
    'const root = makeConsumerRoot(REPO_ROOT, "x-");\njoin(root, "docs")',
    'const root = path.join(__dirname, "fixtures");\njoin(root, "docs")',
    'const root = resolve(HERE, "../../fixtures");\njoin(root, "docs")',
    'join(__dirname, "fixtures", "docs")',
    'const citation = "docs/tasks/task.1.x.md";',
    'const root = path.join(__dirname, "fixtures");\njoin(root, "docs", "a.md")',
    'new URL("./fixtures/docs/a.md", import.meta.url)',
    'readFileSync(join(tmp, "CHANGELOG.md"))',
    'readFileSync(join(REPO_ROOT, "package.json"), "utf8")',
    "",
    'readFileSync(tmp + "/docs/a.md")',
    "readdirSync(`${tmp}/docs`)",
    "readFileSync(`${ROOT}/docsite/a.md`)",
    'const rel = join("docs", "a.md");',
    'require("./fixtures/docs/a.js")',
    'require("../scripts/docs.js")',
    // A docs folder further down is not the repository's.
    'join(REPO_ROOT, "tests", "fixtures", "docs")',
    'resolve(ROOT, tmp, "docs")',
    // Beside the test, with no step up.
    "readdirSync(`${__dirname}/docs`)",
    'cat "$(dirname "$0")/docs/a.md"',
    'cat "$TMP/docs/a.md"',
    'cat "$(mktemp -d)/docs/a.md"',
  ])
    assert.ok(!reads("tests/new.test.js", sample), sample);
});

test("a suite runs one script for each bash call, and every node --test file", () => {
  assert.deepEqual(
    listedIn(
      "bash a.test.sh b.test.sh && bash c.test.sh && node --test --x=\"${N:-4}\" 'd.test.js' e.test.mjs",
    ),
    ["a.test.sh", "c.test.sh", "d.test.js", "e.test.mjs"],
  );
});

test("every test that reads docs/ or CHANGELOG.md is in test:docs", () => {
  assert.deepEqual(
    [...required].filter((f) => !listed.has(f)).sort(),
    [],
    "add these to test:docs:suite in package.json (or to NOT_A_READ here, with why)",
  );
});

test("every test in test:docs is one this guard would miss if it were removed", () => {
  assert.deepEqual(
    [...listed].filter((f) => !required.has(f)).sort(),
    [],
    "add these to HAND here, with what they read",
  );
});

test("the hand lists name tracked files, and no NOT_A_READ entry is stale", () => {
  for (const f of [...Object.keys(HAND), ...Object.keys(NOT_A_READ)])
    assert.ok(tracked.includes(f), `${f} is not a tracked test`);
  for (const f of Object.keys(NOT_A_READ))
    assert.ok(detected.includes(f), `${f} is no longer detected: drop it`);
});

test("the docs-only check runs the format check, test:docs and eval:all", () => {
  const cfg = eng.parseConfig(
    fs.readFileSync(path.join(REPO_ROOT, "skills-config.yaml"), "utf8"),
  );
  for (const step of ["format:check", "test:docs", "eval:all"])
    assert.match(cfg.checkCommand, new RegExp(`npm run ${step}\\b`));
  assert.match(scripts["test:docs"], /test-tmpdir\.mjs -- .*test:docs:suite/);
});

// Last on purpose: relationship-assertion-lint pairs a `.length >= N` floor with the next inline
// loop in the file, and no loop here enumerates the files these two floors count.
test("the scan finds readers, so an empty result cannot pass", () => {
  assert.ok(detected.length >= 40, `only ${detected.length} detected`);
  assert.ok(listed.size >= 60, `only ${listed.size} listed in test:docs`);
});
