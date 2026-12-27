// criteria-grades.js — QA's per-criterion grades held to finalise's rules (task.374).
// Unit tests: `resolve` is a stub map, so no git is needed.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const {
  CRITERION_KINDS,
  SET_SIGNAL,
  gradeProblems,
} = require("../criteria-grades.js");
const { classify } = require("../finalise-record-preflight.js");
const { parseYamlSubset } = require("../yaml-subset.js");

const FILES = {
  "src/a.js": 40,
  "tests/a.test.mjs": 60,
  "docs/x.md": 10,
  "d/task.9.x.qa.1.x.md": 30,
  "d/task.9.x.qa.3.x.md": 30,
  "d/task.9.x.gate.3.x.yml": 30,
  "d/task.9.x.implementation.1.x.md": 30,
};
const resolve = (p) => (Object.hasOwn(FILES, p) ? FILES[p] : null);

const crit = (...lines) => lines.map((line) => ({ line, continuation: [] }));
const PLAIN = "The parser reads one file.";

const behaviour = (id, over = {}) => ({
  id,
  kind: "behaviour",
  status: "PASS",
  code_citation: "src/a.js:4",
  test_citation: "tests/a.test.mjs:9",
  ...over,
});

const run = (over) =>
  gradeProblems({
    criteria: crit(PLAIN),
    grades: [behaviour(1)],
    resolve,
    gate: { decision: "PASS", openIssues: 0 },
    ...over,
  });

const has = (problems, re) =>
  assert.ok(
    problems.some((p) => re.test(p)),
    problems.join("\n") || "(no problems)",
  );

// ── kinds ────────────────────────────────────────────────────────────────────

test("CRITERION_KINDS is behaviour plus the kinds finalise-dod-ac-prompt.md lists", () => {
  const prompt = readFileSync(
    new URL("../finalise-dod-ac-prompt.md", import.meta.url),
    "utf8",
  );
  const from = prompt.indexOf("**Six kinds of criterion");
  assert.ok(from > 0, "the list heading moved");
  // The list runs from its first bullet to the first line that is neither a
  // bullet, nor indented under one, nor blank.
  const bullets = [];
  let inList = false;
  for (const line of prompt.slice(from).split("\n").slice(1)) {
    const m = /^- \*\*(.+?)\*\*/.exec(line);
    if (m) {
      bullets.push(m[1]);
      inList = true;
    } else if (inList && line.trim() && !/^\s/.test(line)) break;
  }
  const ids = {
    '"No unit tests applicable."': "no-unit-tests",
    "A documentation criterion.": "documentation",
    "A measured criterion.": "measured",
    "A process criterion.": "process",
    "A CI-state criterion.": "ci-state",
    "A re-run criterion.": "re-run",
  };
  assert.equal(
    bullets.length,
    Object.keys(ids).length,
    `the prompt lists ${bullets.join(" | ")}`,
  );
  assert.deepEqual(
    [...CRITERION_KINDS],
    ["behaviour", ...bullets.map((b) => ids[b])],
  );
});

// ── clean ────────────────────────────────────────────────────────────────────

test("a fully cited grade over a plain criterion has no problems", () => {
  assert.deepEqual(run(), []);
});

test("no criteria, nothing to grade", () => {
  assert.deepEqual(run({ criteria: [], grades: undefined }), []);
});

// ── 1. coverage (#221) ───────────────────────────────────────────────────────

test("a missing index is named, and grading all of them is clean", () => {
  const criteria = crit(...Array.from({ length: 13 }, (_, i) => `Item ${i}.`));
  const grades = criteria.map((_, i) => behaviour(i + 1));
  assert.deepEqual(run({ criteria, grades }), []);
  const problems = run({ criteria, grades: grades.filter((g) => g.id !== 12) });
  assert.deepEqual(problems, ["criterion #12 has no grade in criteria_grades"]);
});

test("no criteria_grades block at all is a problem", () => {
  has(run({ grades: undefined }), /gate has no criteria_grades/);
});

test("a duplicate and an out-of-range id are problems", () => {
  has(run({ grades: [behaviour(1), behaviour(1)] }), /more than one grade/);
  has(run({ grades: [behaviour(1), behaviour(2)] }), /#2 is not a criterion/);
});

// ── 2. kind and status ───────────────────────────────────────────────────────

test("an unknown kind or status is a problem", () => {
  has(run({ grades: [behaviour(1, { kind: "vibes" })] }), /kind "vibes"/);
  has(run({ grades: [behaviour(1, { status: "OK" })] }), /status "OK"/);
});

test("DEFERRED-CI is allowed only for a ci-state criterion", () => {
  has(
    run({ grades: [behaviour(1, { status: "DEFERRED-CI" })] }),
    /only a ci-state criterion is deferred/,
  );
  assert.deepEqual(
    run({ grades: [{ id: 1, kind: "ci-state", status: "DEFERRED-CI" }] }),
    [],
  );
});

// ── 3. citation by kind (#198) ───────────────────────────────────────────────

test("a behaviour PASS with an empty test_citation is a problem", () => {
  has(
    run({ grades: [behaviour(1, { test_citation: "" })] }),
    /behaviour PASS with no test_citation/,
  );
  has(
    run({
      grades: [
        behaviour(1, { test_citation: "NOT_APPLICABLE: nobody wrote one" }),
      ],
    }),
    /behaviour PASS with no test_citation/,
  );
});

test("a documentation PASS may say NOT_APPLICABLE or cite its pinning test", () => {
  const doc = (test_citation) => ({
    id: 1,
    kind: "documentation",
    status: "PASS",
    code_citation: "docs/x.md:3",
    test_citation,
  });
  assert.deepEqual(
    run({ grades: [doc("NOT_APPLICABLE: documentation criterion")] }),
    [],
  );
  assert.deepEqual(run({ grades: [doc("tests/a.test.mjs:9")] }), []);
  has(run({ grades: [doc("")] }), /with no test_citation/);
});

test("a PASS with no code_citation is a problem; a FAIL needs none", () => {
  has(
    run({ grades: [behaviour(1, { code_citation: "" })] }),
    /with no code_citation/,
  );
  assert.deepEqual(
    run({
      grades: [{ id: 1, kind: "behaviour", status: "FAIL" }],
      gate: { decision: "FAIL", openIssues: 1 },
    }),
    [],
  );
});

// ── 4. citations resolve ─────────────────────────────────────────────────────

test("a citation into an untracked file, or past the end, is a problem", () => {
  has(
    run({ grades: [behaviour(1, { code_citation: "src/gone.js:1" })] }),
    /src\/gone\.js, which is not a tracked or staged file/,
  );
  has(
    run({ grades: [behaviour(1, { test_citation: "tests/a.test.mjs:61" })] }),
    /line 61 of tests\/a\.test\.mjs, which has 60/,
  );
  has(
    run({ grades: [behaviour(1, { code_citation: "src/a.js:38-44" })] }),
    /line 44 of src\/a\.js/,
  );
});

// ── 5. sets and parity (#194, #227) ──────────────────────────────────────────

const SET = "Every new test is red before its change.";
const members = (passing, total) =>
  Array.from({ length: total }, (_, i) => ({
    member: `t${i + 1}`,
    evidence: i < passing ? "tests/a.test.mjs:9" : "",
    status: i < passing ? "PASS" : "FAIL",
  }));

test("a set criterion PASS with 7 of 10 members PASS names the other three", () => {
  const problems = run({
    criteria: crit(SET),
    grades: [behaviour(1, { members: members(7, 10) })],
  });
  has(problems, /3 of 10 members are not PASS: t8, t9, t10/);
});

test("a flagged PASS needs members or a set_reason", () => {
  has(
    run({ criteria: crit(SET) }),
    /says "Every" and carries neither members nor a set_reason/,
  );
  assert.deepEqual(
    run({
      criteria: crit(SET),
      grades: [behaviour(1, { set_reason: "one test file" })],
    }),
    [],
  );
});

// Controls the observations never name (obs #176).
test("a parity criterion with no flag name is still flagged", () => {
  has(
    run({ criteria: crit("The live output matches the dry run.") }),
    /says "matches"/,
  );
  has(
    run({ criteria: crit("The live output agrees with the dry run.") }),
    /says "agrees"/,
  );
});

test("a criterion with no set or parity word is not flagged", () => {
  assert.deepEqual(
    run({ criteria: crit("The live output is printed after the dry run.") }),
    [],
  );
});

test("a correct set grade is left alone", () => {
  assert.deepEqual(
    run({
      criteria: crit(SET),
      grades: [behaviour(1, { members: members(3, 3) })],
    }),
    [],
  );
});

test("the flag reads continuation lines", () => {
  has(
    run({
      criteria: [
        { line: "Refusals are reported.", continuation: ["For each mode."] },
      ],
    }),
    /says "each"/,
  );
  assert.ok(!SET_SIGNAL.test("The parser reads one file."));
});

test("a PASS member with no evidence is a problem", () => {
  has(
    run({
      criteria: crit(SET),
      grades: [
        behaviour(1, {
          members: [{ member: "t1", evidence: "", status: "PASS" }],
        }),
      ],
    }),
    /PASS members with no evidence: t1/,
  );
});

// ── 6. measured ──────────────────────────────────────────────────────────────

test("a measured PASS may not cite the implementation report", () => {
  const m = (code_citation) => ({
    id: 1,
    kind: "measured",
    status: "PASS",
    code_citation,
    test_citation: "NOT_APPLICABLE: measured criterion",
  });
  has(
    run({ grades: [m("d/task.9.x.implementation.1.x.md:3")] }),
    /citing the implementation report/,
  );
  assert.deepEqual(run({ grades: [m("d/task.9.x.qa.3.x.md:3")] }), []);
});

// ── QA cycle 1 (task.374 CR-1, CR-4, CR-5) ───────────────────────────────────

const documentation = (extra = {}) => ({
  id: 1,
  kind: "documentation",
  status: "PASS",
  code_citation: "docs/x.md:1",
  test_citation: "NOT_APPLICABLE: documentation criterion",
  ...extra,
});

test("a members value the gate reader did not read as a list of maps is refused", () => {
  // Parsed by the reader the read-back uses, so these are the real shapes.
  const gate = (members) =>
    parseYamlSubset(
      `criteria_grades:\n  - id: 1\n    kind: documentation\n    status: PASS\n    code_citation: 'docs/x.md:1'\n    test_citation: 'NOT_APPLICABLE: documentation criterion'\n${members}`,
    ).criteria_grades;
  const FAILING = "member: one, evidence: 'docs/x.md:1', status: FAIL";
  for (const [shape, block] of [
    ["flow list", `    members: [{ ${FAILING} }]\n`],
    ["inline map item", `    members:\n      - { ${FAILING} }\n`],
    [
      "list at the key's own indent",
      `    members:\n    - member: one\n      status: FAIL\n`,
    ],
    ["empty key", "    members:\n"],
  ])
    assert.ok(
      run({ grades: gate(block) }).some((p) =>
        /members is not a block list of maps/.test(p),
      ),
      shape,
    );
  assert.deepEqual(run({ grades: gate("    members: []\n") }), []);
  has(
    run({
      grades: gate(
        "    members:\n      - member: one\n        evidence: 'docs/x.md:1'\n        status: FAIL\n",
      ),
    }),
    /1 of 1 members are not PASS: one/,
  );
});

test("a measured PASS cites a QA report, a gate or a DoD", () => {
  const m = (code_citation) =>
    documentation({
      kind: "measured",
      code_citation,
      test_citation: "NOT_APPLICABLE: measured criterion",
    });
  has(
    run({ grades: [m("src/a.js:1")] }),
    /measured PASS citing src\/a\.js — cite the line of the QA report/,
  );
  for (const file of ["d/task.9.x.qa.3.x.md", "d/task.9.x.gate.3.x.yml"])
    assert.deepEqual(run({ grades: [m(`${file}:3`)] }), [], file);
  // A DoD from an earlier run is not one of this cycle's files.
  const anywhere = { resolve: () => 10 };
  assert.deepEqual(
    run({ grades: [m("d/task.9.x.dod.1.x.md:3")], ...anywhere }),
    [],
  );
  // A probe artefact carries .qa.N. or .dod.N. and records no figure.
  for (const file of [
    "d/task.9.x.qa.1.security.cases.json",
    "d/task.9.x.qa.1.security.internal-reason.js",
    "d/bug.24.dod.1.security.run.json",
  ])
    has(
      run({ grades: [m(`${file}:1`)], ...anywhere }),
      /measured PASS citing d\//,
    );
});

test("a reversed line range is a problem", () => {
  has(
    run({ grades: [documentation({ code_citation: "docs/x.md:999-1" })] }),
    /reversed range 999-1 of docs\/x\.md/,
  );
  assert.deepEqual(
    run({ grades: [documentation({ code_citation: "docs/x.md:1-10" })] }),
    [],
  );
});

// ── 7. records (#190, #258) ──────────────────────────────────────────────────

const RECORD = "Each mutation is recorded in the QA report.";
const listing = classify([RECORD], {
  tracked: ["d/task.9.x.qa.1.x.md"],
  changed: [],
});
const cycleFiles = {
  "qa-report": "d/task.9.x.qa.3.x.md",
  gate: "d/task.9.x.gate.3.x.yml",
};
const proc = (over) => ({
  id: 1,
  kind: "process",
  status: "PASS",
  code_citation: "d/task.9.x.qa.1.x.md:2",
  test_citation: "NOT_APPLICABLE: process criterion",
  members: [
    { member: "M1", evidence: "d/task.9.x.qa.1.x.md:3", status: "PASS" },
  ],
  record: "d/task.9.x.qa.1.x.md:2",
  ...over,
});
const runRecord = (grade) =>
  run({ criteria: crit(RECORD), grades: [grade], listing, cycleFiles });

test("a record in an earlier cycle's committed QA report still counts", () => {
  assert.equal(listing[0].location, "qa-report");
  assert.deepEqual(runRecord(proc()), []);
});

test("a record in this cycle's staged report counts", () => {
  assert.deepEqual(
    runRecord(
      proc({
        record: "d/task.9.x.qa.3.x.md:2",
        members: [
          { member: "M1", evidence: "d/task.9.x.qa.3.x.md:3", status: "PASS" },
        ],
      }),
    ),
    [],
  );
});

test("a record criterion PASS with no record into a QA report is a problem", () => {
  has(runRecord(proc({ record: "" })), /no record citation into one/);
  has(runRecord(proc({ record: "src/a.js:4" })), /no record citation into one/);
});

test("a process member recorded elsewhere is named", () => {
  has(
    runRecord(
      proc({
        members: [{ member: "M2", evidence: "src/a.js:4", status: "PASS" }],
      }),
    ),
    /members have no record there: M2/,
  );
});

test("a criterion that also names the DoD is left to finalise", () => {
  const text = "The figure is recorded in the QA report or the DoD.";
  const both = classify([text], { tracked: [], changed: [] });
  assert.deepEqual(
    run({
      criteria: crit(text),
      grades: [behaviour(1)],
      listing: both,
      cycleFiles,
    }),
    [],
  );
});

// ── 8. the verdict agrees with the grades ────────────────────────────────────

const failing = (status = "FAIL") => [{ id: 1, kind: "behaviour", status }];

test("a FAIL grade beside a gate that leaves the loop is a problem", () => {
  for (const gate of [
    { decision: "PASS", openIssues: 0 },
    { decision: "PASS", openIssues: 2 },
    { decision: "CONCERNS", openIssues: 0 },
    { decision: "WAIVED", openIssues: 0, waived: false },
  ])
    for (const status of ["FAIL", "UNVERIFIED"])
      has(run({ grades: failing(status), gate }), /would fail it/);
});

test("a FAIL grade beside a gate that stays in the loop is allowed", () => {
  for (const gate of [
    { decision: "FAIL", openIssues: 0 },
    { decision: "CONCERNS", openIssues: 1 },
    { decision: "WAIVED", openIssues: 0, waived: true },
  ])
    assert.deepEqual(run({ grades: failing(), gate }), []);
});
