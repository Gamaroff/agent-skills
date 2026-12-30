// repeat-subject.test.mjs — trigger (b) of qa-fix's structural-move offer is a rule, not a judgement
// (task.297, obs #162).
//
// On task.295 the container-name guard drew a finding at gates 3, 4 and 5 and the structural move
// came only at the third. The rule: a file is a repeat subject when an OPEN finding in the current
// gate names it, a finding in the previous gate also named it, and the fix between them changed it.
// Each clause has a control below that must stay silent; dropping the clause makes its control red.
//
// Fixtures: inline gate text for the library, and task.295's own committed gates for the CLI. One
// test copies the script into a temporary directory, and removes it.

import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  gateFiles,
  repeatSubjects,
} from "../../../shared/resources/repeat-subject.mjs";

const ROOT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const SCRIPT = path.join(ROOT, "shared/resources/repeat-subject.mjs");
const T295 = "docs/tasks/task.295.test-remote-lan-server-route";
const GATE3 = `${T295}/task.295.gate.3.test-remote-lan-server-route.yml`;
const GATE4 = `${T295}/task.295.gate.4.test-remote-lan-server-route.yml`;

const gate = (...issues) =>
  [
    "schema: 2",
    "gate: FAIL",
    "top_issues:",
    ...issues.flatMap(({ file, status }) => [
      "  - id: 'X-1'",
      "    severity: medium",
      `    file: ${file}`,
      "    finding: 'a finding'",
      ...(status ? [`    status: ${status}`] : []),
    ]),
    "waiver:",
    "  active: false",
    "",
  ].join("\n");

test("fires: the current gate names a file the previous gate named and the fix changed", () => {
  const out = repeatSubjects({
    current: gate({ file: "'scripts/run.sh'" }),
    previous: gate({ file: "'scripts/run.sh'" }),
    changed: ["scripts/run.sh", "README.md"],
  });
  assert.deepEqual(out, ["scripts/run.sh"]);
});

test("control: a different file in the current gate is a new subject, not a repeat", () => {
  assert.deepEqual(
    repeatSubjects({
      current: gate({ file: "b.sh" }),
      previous: gate({ file: "a.sh" }),
      changed: ["a.sh", "b.sh"],
    }),
    [],
  );
});

test("control: a shared file the previous fix did not edit is one unfixed finding, not a repeat", () => {
  assert.deepEqual(
    repeatSubjects({
      current: gate({ file: "a.sh" }),
      previous: gate({ file: "a.sh" }),
      changed: ["somewhere-else.md"],
    }),
    [],
  );
});

test("control: a closed finding in the current gate is not a subject (an absent status is open)", () => {
  for (const status of ["resolved", "fixed", "closed", "waived", "deferred"]) {
    assert.deepEqual(
      repeatSubjects({
        current: gate({ file: "a.sh", status }),
        previous: gate({ file: "a.sh" }),
        changed: ["a.sh"],
      }),
      [],
      status,
    );
  }
  assert.deepEqual(
    repeatSubjects({
      current: gate({ file: "a.sh", status: "open" }),
      previous: gate({ file: "a.sh", status: "resolved" }),
      changed: ["a.sh"],
    }),
    ["a.sh"],
    "the PREVIOUS gate's status does not matter: it named the file",
  );
});

test("paths compare after quoting and a leading ./ are removed; duplicates collapse", () => {
  assert.deepEqual(
    repeatSubjects({
      current: gate({ file: '"./a.sh"' }, { file: "'a.sh'" }),
      previous: gate({ file: "a.sh" }),
      changed: ["./a.sh"],
    }),
    ["a.sh"],
  );
});

test("gateFiles reads only the top_issues block", () => {
  const text = `${gate({ file: "a.sh" })}evidence:\n  file: not-an-issue.sh\n`;
  assert.deepEqual(gateFiles(text), ["a.sh"]);
});

const flowGate = (...entries) =>
  [
    "gate: FAIL",
    "top_issues:",
    ...entries.map((e) => `  - ${e}`),
    "waiver:",
    "  active: false",
    "",
  ].join("\n");

test("gateFiles reads one-line {…} entries, with --severity and openOnly applied", () => {
  const text = flowGate(
    "{id: 'A', severity: high, file: 'a.sh'}",
    "{id: 'B', severity: low, file: b.sh, status: resolved}",
    "{id: 'C', severity: HIGH, finding: 'x, file: no.sh', file: ./c.sh}",
  );
  assert.deepEqual(gateFiles(text), ["a.sh", "b.sh", "c.sh"]);
  assert.deepEqual(gateFiles(text, { severity: "high" }), ["a.sh", "c.sh"]);
  assert.deepEqual(gateFiles(text, { openOnly: true }), ["a.sh", "c.sh"]);
  assert.deepEqual(
    repeatSubjects({
      current: text,
      previous: text,
      changed: ["a.sh"],
      severity: "high",
    }),
    ["a.sh"],
  );
});

test("gateFiles reads a one-line entry in a CRLF file, past a brace in a comment, and never from a block scalar", () => {
  const high = "{id: 'A', severity: high, file: a.sh}";
  const crlf = flowGate(`${high} # note`).replaceAll("\n", "\r\n");
  assert.deepEqual(gateFiles(crlf, { severity: "high" }), ["a.sh"]);

  const commented = flowGate(`${high} # status: fixed, see {cycle 1}`);
  assert.deepEqual(gateFiles(commented, { openOnly: true }), ["a.sh"]);
  const quoted = flowGate(
    "{id: 'A', finding: 'it''s } # no comment', severity: high, file: a.sh}",
  );
  assert.deepEqual(gateFiles(quoted, { severity: "high" }), ["a.sh"]);

  // A `- {…}` line inside a block scalar, and a list nested in an entry, start no entry.
  const block = flowGate(
    "id: 'A'\n    severity: medium\n    finding: |\n      The example row is:\n      - {severity: high, file: b.sh}\n    file: a.sh",
  );
  assert.deepEqual(gateFiles(block, { severity: "high" }), []);
  assert.deepEqual(gateFiles(block), ["a.sh"]);
  const nested = flowGate(
    "id: 'A'\n    severity: high\n    refs:\n      - x.md\n    file: a.sh",
  );
  assert.deepEqual(gateFiles(nested, { severity: "high" }), ["a.sh"]);
});

test("gateFiles keeps a quoted path that holds a comma or braces", () => {
  for (const file of ["app/{id}/route.ts", "a,b.sh"]) {
    assert.deepEqual(gateFiles(gate({ file: `'${file}'` })), [file]);
    assert.deepEqual(gateFiles(flowGate(`{id: 'A', file: "${file}"}`)), [file]);
  }
});

test("gateFiles keeps an unquoted block path that holds a comma or braces", () => {
  for (const file of ["app/{id}/route.ts", "a,b.sh"]) {
    assert.deepEqual(gateFiles(gate({ file })), [file]);
  }
});

test("the script runs alone in a consumer whose package is type: module", (t) => {
  // The bundled copy lands under the consumer's package.json, which decides how a `.js` file loads.
  const dir = mkdtempSync(path.join(tmpdir(), "repeat-subject-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(path.join(dir, "package.json"), '{"type":"module"}\n');
  copyFileSync(SCRIPT, path.join(dir, "repeat-subject.mjs"));
  const r = spawnSync(
    "node",
    [
      path.join(dir, "repeat-subject.mjs"),
      "--current",
      GATE4,
      "--previous",
      GATE3,
      "--changed",
      "scripts/remote-test/run.sh",
    ],
    { cwd: ROOT, encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).reason, "ok");
});

// ── the CLI, on task.295's real gates ───────────────────────────────────────────────────────────

function cli(args) {
  return spawnSync("node", [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8" });
}

test("CLI on task.295 gates 3 and 4: the container-name guard's file is a repeat subject", () => {
  const r = cli([
    "--current",
    GATE4,
    "--previous",
    GATE3,
    "--changed",
    "scripts/remote-test/run.sh",
  ]);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.reason, "ok");
  assert.deepEqual(out.subjects, ["scripts/remote-test/run.sh"]);
});

test("CLI control: the same gates with a fix that touched another file print an empty list, exit 0", () => {
  const r = cli([
    "--current",
    GATE4,
    "--previous",
    GATE3,
    "--changed",
    "docs/unrelated.md",
  ]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), { reason: "ok", subjects: [] });
});

test("CLI --fix-commit takes the changed files from git; a bad commit is an error, not an empty list", () => {
  const good = cli([
    "--current",
    GATE4,
    "--previous",
    GATE3,
    "--fix-commit",
    "HEAD",
  ]);
  assert.equal(good.status, 0, good.stderr);
  assert.equal(JSON.parse(good.stdout).reason, "ok");
  const bad = cli([
    "--current",
    GATE4,
    "--previous",
    GATE3,
    "--fix-commit",
    "0000000000000000000000000000000000000000",
  ]);
  assert.equal(bad.status, 1);
  assert.equal(
    bad.stdout,
    "",
    "an unreadable input must not print a subject list",
  );
});

// ── --severity (task.381, obs #228): the QA loop's design trigger asks for two HIGH strikes ──

const T348 = "docs/tasks/task.348.roadmap-tick-newest-first-change-log";
const T348_G2 = `${T348}/task.348.gate.2.roadmap-tick-newest-first-change-log.yml`;
const T348_G3 = `${T348}/task.348.gate.3.roadmap-tick-newest-first-change-log.yml`;
const ENGINE_FILE = "shared/resources/roadmap-tick.js";

const sevGate = (severity) =>
  [
    "top_issues:",
    "  - id: 'X-1'",
    `    severity: ${severity}`,
    "    file: a.sh",
    "waiver:",
    "",
  ].join("\n");

test("--severity high: task.348 gates 2 and 3 name roadmap-tick.js twice at HIGH", () => {
  const args = [
    "--current",
    T348_G3,
    "--previous",
    T348_G2,
    "--changed",
    ENGINE_FILE,
  ];
  for (const extra of [[], ["--severity", "high"], ["--severity", "HIGH"]]) {
    const r = cli([...args, ...extra]);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout).subjects, [ENGINE_FILE]);
  }
});

test("--severity high: a HIGH that was MEDIUM on either gate is not two strikes; without the flag it repeats", () => {
  for (const [current, previous] of [
    ["high", "medium"],
    ["medium", "high"],
  ]) {
    const input = {
      current: sevGate(current),
      previous: sevGate(previous),
      changed: ["a.sh"],
    };
    assert.deepEqual(repeatSubjects({ ...input, severity: "high" }), []);
    assert.deepEqual(repeatSubjects(input), ["a.sh"]);
  }
});

test("control: --severity high on a file the fix did not touch stays silent", () => {
  assert.deepEqual(
    repeatSubjects({
      current: sevGate("high"),
      previous: sevGate("high"),
      changed: ["other.sh"],
      severity: "high",
    }),
    [],
  );
});

test("--severity with any other value is a usage error", () => {
  const r = cli([
    "--current",
    GATE4,
    "--previous",
    GATE3,
    "--changed",
    "a",
    "--severity",
    "urgent",
  ]);
  assert.equal(r.status, 2);
  assert.equal(r.stdout, "");
});

test("CLI refusals: usage is exit 2, an unreadable or block-less gate is exit 1, and neither prints a list", () => {
  for (const [args, status, message] of [
    [[], 2, /--current and --previous are required/],
    [["--current", GATE4, "--previous", GATE3], 2, /exactly one of/],
    [
      [
        "--current",
        GATE4,
        "--previous",
        GATE3,
        "--changed",
        "a",
        "--fix-commit",
        "HEAD",
      ],
      2,
      /exactly one of/,
    ],
    [["--bogus"], 2, /unknown argument: --bogus/],
    [
      ["--current", "no-such.yml", "--previous", GATE3, "--changed", "a"],
      1,
      /unreadable gate/,
    ],
    [
      // A markdown file has no top_issues block: that is not "no findings".
      ["--current", "README.md", "--previous", GATE3, "--changed", "a"],
      1,
      /no top_issues block/,
    ],
  ]) {
    const r = cli(args);
    assert.equal(r.status, status, `${args.join(" ")}: ${r.stdout}${r.stderr}`);
    assert.equal(r.stdout, "", args.join(" "));
    assert.match(r.stderr, message, args.join(" "));
  }
});
