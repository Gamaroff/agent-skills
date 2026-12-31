// internal-boundary.js — finalise Step 3c's `internal` conditions as one check (task.374).

import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  rmSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ENGINE = fileURLToPath(
  new URL("../internal-boundary.js", import.meta.url),
);
const PROMPT = fileURLToPath(
  new URL("../finalise-dod-security-prompt.md", import.meta.url),
);
const { readDisqualified, internalReasonProblems } = require(ENGINE);

const table = readDisqualified(readFileSync(PROMPT, "utf8"));

test("the real prompt yields at least the three rows it has today", () => {
  const names = table.map((r) => `${r.file}#${r.exportName}`);
  for (const want of [
    "report-lint.js#lintReport",
    "ci-tree-equivalence.js#isDocsPath",
    "pipeline-answers.js#isRefName",
  ])
    assert.ok(names.includes(want), names.join(", "));
});

test("a missing or empty table throws rather than disqualifying nothing", () => {
  assert.throws(() => readDisqualified("# no table here\n"), /no rows/);
  assert.throws(
    () =>
      readDisqualified(
        "**Entries disqualified from `internal`**\n\n| Entry | Sink |\n| --- | --- |\n",
      ),
    /no rows/,
  );
});

test("a row that gives no entry throws rather than dropping out of the list", () => {
  const head =
    "**Entries disqualified from `internal`**\n\n| Entry | Sink |\n| --- | --- |\n| `a.js#f` | x |\n";
  assert.equal(readDisqualified(head).length, 1);
  for (const row of [
    "| `new-thing.js#Parser.parse` | x |",
    "| new-thing.js#Parser | x |",
    "| `new-thing.js#Parser`, `b.js#g` | x |",
    "`new-thing.js#Parser` | x",
    "\n| `new-thing.js#Parser` | x |",
  ])
    assert.throws(
      () => readDisqualified(`${head}${row}\n`),
      /gives no entry|blank line splits/,
      row,
    );
  assert.throws(
    () =>
      readDisqualified(
        "**Entries disqualified from `internal`**\n\n| `a.js#f` | x |\n| `b.js#g` | x |\n",
      ),
    /no delimiter row/,
  );
});

test("an empty, a prose-led and a disqualified reason are refused", () => {
  const refused = (reason, re) => {
    const p = internalReasonProblems(reason, table);
    assert.equal(p.length, 1, reason);
    assert.match(p[0], re);
  };
  refused("", /is empty/);
  refused("   ", /is empty/);
  refused(undefined, /is empty/);
  refused("Unchanged from gate 1.", /does not begin with path#export/);
  // What the YAML reader leaves of an unquoted path#export.
  refused("skills/x/references/a.js", /does not begin with path#export/);
  refused(
    "skills/x/references/report-lint.js#lintReport — pure",
    /disqualified/,
  );
  refused("`shared/resources/report-lint.js#lintReport`", /disqualified/);
  refused("./shared/resources/report-lint.js#lintReport", /disqualified/);
  // task.374: no mark around an entry may hide it from the table.
  for (const reason of [
    '"report-lint.js#lintReport — pure"',
    "'report-lint.js#lintReport'",
    "**report-lint.js#lintReport**",
    "_report-lint.js#lintReport_",
    "-report-lint.js#lintReport",
    "@report-lint.js#lintReport",
    "<report-lint.js#lintReport>",
    "(report-lint.js#lintReport)",
    "[report-lint.js#lintReport](x)",
    "``report-lint.js``#lintReport",
    "report-lint.js#`lintReport`",
    "report-lint.js:12#lintReport",
    "report-lint#lintReport",
    "report-lint.js:12:5#lintReport",
    "report-lint.js:1:2:3#lintReport",
    "report-lint.js:12-14:3#lintReport",
    "shared\\resources\\report-lint.js#lintReport",
    "shared/resources\\report-lint.js#lintReport",
    "report-lint.js#report.lintReport",
    "report-lint.js#main, lintReport",
    "report-lint.js#L12 lintReport",
    "shared/resources/#report-lint.js#lintReport",
    "x/#pipeline-answers.js#isRefName — ours",
    // The whole text after # is searched, so a note naming the export refuses too.
    "report-lint.js#otherExport: unlike lintReport",
    // A longer name holding a listed one is refused too: probing is the safe side.
    "shared/resources/report-linter.js#lintReport",
  ])
    refused(reason, /disqualified/);
});

test("a path#export is accepted whatever its path holds", () => {
  // Real shapes: framework route files, a scoped package, a script with no
  // extension. The last two share only one of the two names with a listed entry.
  for (const reason of [
    "pages/[slug].tsx#getStaticProps: ours",
    "app/routes/users.$id.tsx#loader: ours",
    "scripts/check-thing#main: ours",
    "shared/resources/report-lint.js#otherExport: ours",
    "shared/resources/other-lint.js#lintReport: ours",
    "shared/resources/other.js#parse: unlike report-lint.js#lintReport, ours",
  ])
    assert.deepEqual(internalReasonProblems(reason, table), [], reason);
});

test("a path#export entry the table does not name holds", () => {
  for (const reason of [
    "shared/resources/criteria-grades.js#gradeProblems — no sink models a grade list",
    "`skills/x/references/report-lint.js#otherExport`",
    "app/(admin)/[id]/route.ts#parseParams: its input is ours",
    "@scope/pkg/.eslintrc.cjs#rule",
  ])
    assert.deepEqual(internalReasonProblems(reason, table), []);
});

test("CLI: exit 0 / 1 / 2, and a row added to the table is read", (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "internal-boundary-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "reason.txt");
  const engine = path.join(dir, "internal-boundary.js");
  const prompt = path.join(dir, "finalise-dod-security-prompt.md");
  copyFileSync(ENGINE, engine);
  copyFileSync(PROMPT, prompt);
  const run = (reason, ...args) => {
    writeFileSync(file, reason);
    const r = spawnSync(
      process.execPath,
      [engine, ...(args.length ? args : ["check", "--reason-file", file])],
      { encoding: "utf8" },
    );
    return r;
  };
  const added = "src/new-thing.js#parse — pure";
  assert.equal(run(added).status, 0);
  assert.equal(run("Unchanged from gate 1.").status, 1);
  writeFileSync(
    prompt,
    readFileSync(prompt, "utf8").replace(
      "| `report-lint.js#lintReport` |",
      "| `new-thing.js#parse` | `git-name` |\n| `report-lint.js#lintReport` |",
    ),
  );
  assert.equal(run(added).status, 1);
  assert.equal(run(added, "check").status, 2);
  writeFileSync(prompt, "# table removed\n");
  const broken = run(added);
  assert.equal(broken.status, 2);
  assert.match(broken.stderr, /could-not-look/);
});
