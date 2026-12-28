"use strict";

/**
 * task.387: `npm run test:docs` is what this repository's docs-only CI check runs
 * (`ci.docsOnly.checkCommand`), so it must hold every test whose result a commit that edits only
 * `docs/` or `CHANGELOG.md` can change. This fails when one is missing.
 *
 * What it answers: honest mistakes. It reads test source, so it sees a new test that builds a path to
 * the repository's `docs/` or `CHANGELOG.md`, and does not see one that reaches them some other way
 * (a helper, an unrestricted `git ls-files`, a script it runs). Those are listed by hand in HAND.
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

const REPO_ROOT = path.resolve(__dirname, "..");
const eng = require(
  path.join(REPO_ROOT, "shared", "resources", "ci-tree-equivalence.js"),
);

const ROOTISH = "(?:REPO|ROOT|REPO_ROOT|repoRoot)";
const DOC = "[\"'`](?:docs(?:\\/[^\"'`]*)?|CHANGELOG\\.md)[\"'`]";

/** How test source usually names the repository's own documents. */
const DETECTORS = [
  new RegExp(`(?:join|resolve)\\(\\s*${ROOTISH}\\s*,[^()]*?${DOC}`),
  new RegExp(
    `(?:join|resolve)\\(\\s*__dirname\\s*,(?:\\s*["']\\.\\.["']\\s*,)+\\s*${DOC}`,
  ),
  new RegExp(`\\bread(?:Outside|Doc)?\\(\\s*${DOC}`),
  /["'](?:ls-files|grep)["'][^\]]{0,200}?["'](?:docs(?:\/[^"']*)?|(?:\*\*?\/)?\*[\w.-]*\.md)["']/,
  /\$\{?(?:HERE|ROOT|REPO_ROOT)\}?(?:\/\.\.)*\/(?:docs\/|CHANGELOG\.md)/,
];

/** A test under docs/ is a reader by where it lives: a docs-only commit can edit what it tests. */
const reads = (file, source) =>
  file.startsWith("docs/") || DETECTORS.some((re) => re.test(source));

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
  "shared/resources/tests/jira-sync-card-summary.test.mjs": "ls of docs/tasks",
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
};

const scripts = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"),
).scripts;

const listed = new Set(
  [
    ...scripts["test:docs:suite"].matchAll(
      /(?:^|\s)'?([\w./-]+\.test\.(?:sh|js|mjs))'?(?=\s|$)/g,
    ),
  ].map((m) => m[1]),
);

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
  ])
    assert.ok(reads("tests/new.test.js", sample), sample);
  for (const sample of [
    'path.join(tmp, "docs", "tasks")',
    'const citation = "docs/tasks/task.1.x.md";',
  ])
    assert.ok(!reads("tests/new.test.js", sample), sample);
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
