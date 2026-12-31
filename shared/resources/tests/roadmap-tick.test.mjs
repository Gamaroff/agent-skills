/**
 * Behavioural tests for `roadmap-tick.js` — the one writer of the roadmap tick
 * (task.337).
 *
 * Every test RUNS the CLI against a throwaway roadmap and asserts what it did to
 * the bytes on disk. None greps a SKILL.md.
 *
 * Run via: node --test shared/resources/tests/roadmap-tick.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chmodSync,
  copyFileSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadSensitive, spawnBudget } from "../spawn-budget.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const RES = path.join(REPO_ROOT, "shared", "resources");
const CLI = path.join(RES, "roadmap-tick.js");
const SELECTOR_REL = path.join(
  "skills",
  "develop-next",
  "scripts",
  "select-next.mjs",
);
const SELECTOR = path.join(REPO_ROOT, SELECTOR_REL);
const { parseRoadmap } = await import(pathToFileURL(SELECTOR).href);

const URL7 = "https://example.invalid/pr/7";

const ROWS = [
  "# Roadmap",
  "",
  "## PHASE 1 — test",
  "",
  "- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md",
  "- [x] **T2** Second thing · deps: none · /develop-task docs/tasks/task.2.y/task.2.y.md — ✅ **accepted + merged** ([PR #5](https://example.invalid/pr/5), QA PASS 90/100)",
  "",
];

const TWO_COL = [
  ...ROWS,
  "## Change Log",
  "",
  "Rows are appended, newest last.",
  "",
  "| Date       | Change |",
  "| ---------- | ------ |",
  "| 2026-01-01 | Roadmap created |",
  // A row that names T1 and PR #7 but is not the tick's row (the :257 shape).
  "| 2026-01-02 | **Phase 1 opened** with T1 (PR #7 planned) |",
  "",
].join("\n");

function versioned(header, rows) {
  const sep = `|${header
    .split("|")
    .slice(1, -1)
    .map(() => " --- ")
    .join("|")}|`;
  return [...ROWS, "## Change Log", "", header, sep, ...rows, ""].join("\n");
}

/** A sandbox shaped like a repository: a roadmap and a symlinked selector. */
function sandbox(t, text) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "roadmap-tick-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // Root every test in its own sandbox (T341-QA-9): without a .git here,
  // repoRoot walks up and, under a TMPDIR inside some git repository, resolves
  // --change-log against that repository instead.
  mkdirSync(path.join(dir, ".git"));
  mkdirSync(path.join(dir, "skills", "develop-next", "scripts"), {
    recursive: true,
  });
  symlinkSync(SELECTOR, path.join(dir, SELECTOR_REL));
  mkdirSync(path.join(dir, "docs", "development"), { recursive: true });
  const file = path.join(dir, "docs", "development", "roadmap.md");
  writeFileSync(file, text);
  const change = path.join(dir, "change.md");
  writeFileSync(change, "Landed the thing.\n");
  return { dir, file, change };
}

function run(sb, args, cli = CLI) {
  const r = spawnSync(
    process.execPath,
    [cli, "--file", sb.file, ...args, "--json"],
    {
      cwd: sb.dir,
      encoding: "utf8",
    },
  );
  let out = null;
  try {
    out = JSON.parse(r.stdout);
  } catch (_) {}
  return { status: r.status, out, stderr: r.stderr };
}

const tick = (sb, item, pr, extra = []) =>
  run(sb, [
    "--item",
    item,
    "--pr",
    String(pr),
    "--pr-url",
    `https://example.invalid/pr/${pr}`,
    "--detail",
    "QA PASS 95/100",
    "--change-file",
    sb.change,
    "--date",
    "2026-02-01",
    ...extra,
  ]);

const tableRows = (text) => {
  const lines = text.split("\n");
  const h = lines.findIndex((l) => /^\| *(?:Date|Version|Change) *\|/.test(l));
  const out = [];
  for (let i = h; i < lines.length && lines[i].startsWith("|"); i++)
    out.push(lines[i]);
  return out;
};
const cellCount = (line) => line.replace(/\\\|/g, "").split("|").length - 2;
const leadRows = (text, id, pr) =>
  tableRows(text).filter((l) =>
    l.includes(`**${id} accepted + merged — PR #${pr}**`),
  );

// ── This repository's shape ──────────────────────────────────────────────────

test("two-column table: one tick, row ticked with the marker, one row appended, still two columns", (t) => {
  const sb = sandbox(t, TWO_COL);
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.out.reason, "ticked");
  const text = readFileSync(sb.file, "utf8");
  const row = text.split("\n").find((l) => l.includes("**T1**"));
  assert.equal(
    row,
    `- [x] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md — ✅ **accepted + merged** ([PR #7](${URL7}), QA PASS 95/100)`,
  );
  const rows = tableRows(text);
  assert.equal(rows.length, 5, "header, separator, two old rows, one new row");
  assert.equal(
    rows.at(-1),
    "| 2026-02-01 | **T1 accepted + merged — PR #7** Landed the thing. |",
  );
  for (const l of rows) assert.equal(cellCount(l), 2, `reshaped: ${l}`);
  assert.equal(
    parseRoadmap(text).rows.find((x) => x.id === "T1").ticked,
    true,
    "round trip",
  );
});

test("a note follows the marker; pipes and newlines in the change text stay inside one cell", (t) => {
  const sb = sandbox(t, TWO_COL);
  const note = path.join(sb.dir, "note.md");
  writeFileSync(note, "Two\nlines.\n");
  writeFileSync(sb.change, "a | b\nc\n");
  const r = tick(sb, "T1", 7, ["--note-file", note]);
  assert.equal(r.out.reason, "ticked");
  const text = readFileSync(sb.file, "utf8");
  assert.match(text, /QA PASS 95\/100\)\. Two lines\.\n/);
  const last = tableRows(text).at(-1);
  assert.equal(
    last,
    "| 2026-02-01 | **T1 accepted + merged — PR #7** a \\| b c |",
  );
  assert.equal(cellCount(last), 2);
});

// ── A versioned shape, and the column-order control ──────────────────────────

test("versioned table: 1.23 → 1.24, columns filled by header name", (t) => {
  const sb = sandbox(
    t,
    versioned("| Date | Version | Change | Author |", [
      "| 2026-01-01 | 1.23 | Earlier | Claude |",
    ]),
  );
  assert.equal(tick(sb, "T1", 7).out.reason, "ticked");
  assert.equal(
    tableRows(readFileSync(sb.file, "utf8")).at(-1),
    "| 2026-02-01 | 1.24 | **T1 accepted + merged — PR #7** Landed the thing. | Claude |",
  );
});

test("column-order control: | Version | Date | Description | Author | gets the same answer", (t) => {
  const sb = sandbox(
    t,
    versioned("| Version | Date | Description | Author |", [
      "| 1.23 | 2026-01-01 | Earlier | Claude |",
    ]),
  );
  assert.equal(tick(sb, "T1", 7).out.reason, "ticked");
  assert.equal(
    tableRows(readFileSync(sb.file, "utf8")).at(-1),
    "| 1.24 | 2026-02-01 | **T1 accepted + merged — PR #7** Landed the thing. | Claude |",
  );
});

test("an integer version increments (7 → 8); a blank newest version is stepped over", (t) => {
  const sb = sandbox(
    t,
    versioned("| Date | Version | Change | Author |", [
      "| 2026-01-01 | 7 | Earlier | Claude |",
      "| 2026-01-02 |  | Status change | Claude |",
    ]),
  );
  const r = tick(sb, "T1", 7);
  assert.equal(r.out.reason, "ticked");
  assert.equal(r.out.version, "8");
});

// ── Idempotence ──────────────────────────────────────────────────────────────

test("re-tick: the second call is `already`, the file is byte-identical, one lead row", (t) => {
  const sb = sandbox(t, TWO_COL);
  assert.equal(tick(sb, "T1", 7).out.reason, "ticked");
  const once = readFileSync(sb.file, "utf8");
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 0);
  assert.equal(r.out.reason, "already");
  assert.equal(r.out.written, false);
  assert.equal(readFileSync(sb.file, "utf8"), once);
  assert.equal(leadRows(once, "T1", 7).length, 1);
});

test("a CRLF roadmap ticks: every line keeps its CRLF, the result is the LF tick with CRLF endings, and a re-tick is `already` (CR-6)", (t) => {
  const crlf = TWO_COL.replace(/\n/g, "\r\n");
  const lfBox = sandbox(t, TWO_COL);
  const sb = sandbox(t, crlf);
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.out.reason, "ticked");
  assert.equal(tick(lfBox, "T1", 7).out.reason, "ticked");
  const got = readFileSync(sb.file, "utf8");
  assert.equal(
    got,
    readFileSync(lfBox.file, "utf8").replace(/\n/g, "\r\n"),
    "the CRLF result is the LF result with CRLF endings",
  );
  assert.equal(
    got.split("\n").length - 1,
    got.split("\r\n").length - 1,
    "no bare LF",
  );
  const again = tick(sb, "T1", 7);
  assert.equal(again.out.reason, "already");
  assert.equal(readFileSync(sb.file, "utf8"), got);
});

test("crash between the two writes: row ticked with PR #5, no lead row → `completed`, one row", (t) => {
  const sb = sandbox(t, TWO_COL);
  const r = tick(sb, "T2", 5);
  assert.equal(r.out.reason, "completed");
  const text = readFileSync(sb.file, "utf8");
  assert.equal(leadRows(text, "T2", 5).length, 1);
  assert.equal(
    text.split("\n").filter((l) => l.includes("**T2**")).length,
    1,
    "the row itself is not rewritten",
  );
  assert.equal(tick(sb, "T2", 5).out.reason, "already");
});

test("a non-tick row naming the item and the PR is not the tick's row → `completed`; control: with the lead row → `already`", (t) => {
  // T1 ticked with PR #7 by hand; the only Change Log row naming T1 and PR #7 is the
  // "Phase 1 opened" row, which is not the tick's.
  const ticked = TWO_COL.replace(
    "- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md",
    `- [x] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md — ✅ **accepted + merged** ([PR #7](${URL7}))`,
  );
  const sb = sandbox(t, ticked);
  const r = tick(sb, "T1", 7);
  assert.equal(
    r.out.reason,
    "completed",
    "a row that merely names T1 and PR #7 must not read as already",
  );
  assert.equal(leadRows(readFileSync(sb.file, "utf8"), "T1", 7).length, 1);

  const withLead = ticked.replace(
    "| 2026-01-02 | **Phase 1 opened** with T1 (PR #7 planned) |",
    "| 2026-01-02 | **Phase 1 opened** with T1 (PR #7 planned) |\n| 2026-01-03 | **T1 accepted + merged — PR #7** done |",
  );
  const sb2 = sandbox(t, withLead);
  assert.equal(tick(sb2, "T1", 7).out.reason, "already");
  assert.equal(readFileSync(sb2.file, "utf8"), withLead);
});

// ── Refusals: exit 1, nothing written ────────────────────────────────────────

const refusals = [
  ["ticked-other", TWO_COL, "T2", 6],
  ["no-row", TWO_COL, "T9", 7],
  [
    "duplicate-row",
    TWO_COL.replace(
      "## Change Log",
      "- [ ] **T1** Again · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md\n\n## Change Log",
    ),
    "T1",
    7,
  ],
  ["no-change-log", ROWS.join("\n"), "T1", 7],
  [
    "no-change-log",
    [
      ...ROWS,
      "## Change Log",
      "",
      "| Date | Notes |",
      "| --- | --- |",
      "| 2026-01-01 | x |",
      "",
    ].join("\n"),
    "T1",
    7,
  ],
  [
    "version-unparseable",
    versioned("| Date | Version | Change | Author |", [
      "| 2026-01-01 | v1-beta | Earlier | Claude |",
    ]),
    "T1",
    7,
  ],
];
for (const [reason, text, item, pr] of refusals) {
  test(`${reason} (${item}, PR #${pr}): exit 1, the file is unchanged`, (t) => {
    const sb = sandbox(t, text);
    const r = tick(sb, item, pr);
    assert.equal(r.status, 1, r.stderr);
    assert.equal(r.out.reason, reason);
    assert.equal(readFileSync(sb.file, "utf8"), text);
  });
}

// ── Fences and recap rows (T337-QA-1, T337-QA-2) ─────────────────────────────

const FENCED_EXAMPLE = [
  "# Roadmap",
  "",
  "How a Change Log looks:",
  "",
  "```markdown",
  "## Change Log",
  "",
  "| Date | Change |",
  "| --- | --- |",
  "| 2000-01-01 | example |",
  "```",
  "",
  "~~~",
  "| Date | Change |",
  "| --- | --- |",
  "~~~",
  "",
  ...ROWS.slice(2),
  "## Change Log",
  "",
  "| Date       | Change |",
  "| ---------- | ------ |",
  "| 2026-01-01 | Roadmap created |",
  "",
].join("\n");

test("a fenced example Change Log above the real one: the row lands in the real table, the fences are byte-identical", (t) => {
  const sb = sandbox(t, FENCED_EXAMPLE);
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.out.reason, "ticked");
  const before = FENCED_EXAMPLE.split("\n");
  const after = readFileSync(sb.file, "utf8").split("\n");
  assert.deepEqual(after.slice(0, 16), before.slice(0, 16), "fences untouched");
  const realLog = after.lastIndexOf("## Change Log");
  assert.equal(
    after[realLog + 5],
    "| 2026-02-01 | **T1 accepted + merged — PR #7** Landed the thing. |",
  );
  assert.equal(after.length, before.length + 1, "exactly one line added");
  assert.equal(tick(sb, "T1", 7).out.reason, "already");
});

test("control: a fenced Change Log and no real one → `no-change-log`, file unchanged", (t) => {
  const text = FENCED_EXAMPLE.slice(
    0,
    FENCED_EXAMPLE.lastIndexOf("## Change Log"),
  );
  const sb = sandbox(t, text);
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 1, r.stderr);
  assert.equal(r.out.reason, "no-change-log");
  assert.equal(readFileSync(sb.file, "utf8"), text);
});

const RECAP = TWO_COL.replace(
  "## Change Log",
  "## Recap\n\n- [x] **T1** First thing (recap of the phase above)\n\n## Change Log",
);

test("a ticked recap row restating the id: the outstanding row is ticked, the recap is untouched; re-tick is `already`", (t) => {
  const sb = sandbox(t, RECAP);
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.out.reason, "ticked");
  const text = readFileSync(sb.file, "utf8");
  assert.ok(
    text.includes("- [x] **T1** First thing (recap of the phase above)\n"),
  );
  const t1 = text
    .split("\n")
    .filter((l) => l.includes("**T1** First thing · deps"));
  assert.equal(t1.length, 1);
  assert.match(t1[0], /^- \[x\] .*\[PR #7\]/);
  assert.equal(tick(sb, "T1", 7).out.reason, "already");
  assert.equal(readFileSync(sb.file, "utf8"), text, "re-tick byte-identical");
});

test("control: two ticked rows for one id, neither naming this PR → `ticked-other`, file unchanged", (t) => {
  const text = TWO_COL.replace("- [ ] **T1**", "- [x] **T1**").replace(
    "## Change Log",
    "- [x] **T1** recap\n\n## Change Log",
  );
  const sb = sandbox(t, text);
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 1, r.stderr);
  assert.equal(r.out.reason, "ticked-other");
  assert.equal(readFileSync(sb.file, "utf8"), text);
});

// ── QA cycle 2 (T337-QA-4 … -7) ──────────────────────────────────────────────

test("a heading with a 20000-blank run is read in linear time; the log after it is still found", (t) => {
  const text = TWO_COL.replace(
    "## Change Log",
    `# a${" ".repeat(20000)}b\n\n## Change Log`,
  );
  const sb = sandbox(t, text);
  // A hard limit on the child: a backtracking match would otherwise hang the suite.
  const r = spawnSync(
    process.execPath,
    [
      CLI,
      "--file",
      sb.file,
      "--item",
      "T1",
      "--pr",
      "7",
      "--pr-url",
      URL7,
      "--change-file",
      sb.change,
      "--date",
      "2026-02-01",
      "--json",
    ],
    {
      cwd: sb.dir,
      encoding: "utf8",
      timeout: spawnBudget("ROADMAP_TICK").timeoutMs,
      killSignal: "SIGKILL",
    },
  );
  assert.equal(
    r.signal,
    null,
    "killed at the spawn budget — the heading scan is not linear",
  );
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).reason, "ticked");
  const { parseHeading } = createRequire(import.meta.url)("../roadmap-tick.js");
  assert.deepEqual(parseHeading("## Change Log ##  "), {
    depth: 2,
    title: "Change Log",
  });
  assert.deepEqual(parseHeading("## C# notes"), {
    depth: 2,
    title: "C# notes",
  });
  assert.equal(parseHeading("#hashtag"), null);
});

test("parseHeading stays under a fixed in-process ceiling on long blank runs, with and without a mid-line CR (T337-QA-10, -11)", () => {
  const { parseHeading } = createRequire(import.meta.url)("../roadmap-tick.js");
  // A fixed ceiling, not the spawn budget: a linear scan of 64k characters takes
  // well under a millisecond, the backtracking forms took seconds at 16k.
  const lines = [
    `# a${" ".repeat(64000)}b`,
    `# ${" ".repeat(64000)}a\rb`,
    `#${" \t".repeat(32000)}#`,
  ];
  for (const l of lines) {
    const started = process.hrtime.bigint();
    parseHeading(l);
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    assert.ok(
      ms < 250,
      loadSensitive(
        `parseHeading on ${JSON.stringify(l.slice(0, 4))}… took ${ms.toFixed(0)} ms (ceiling 250 ms; linear is under 5 ms)`,
      ),
    );
  }
  assert.equal(parseHeading("# a\rb"), null, "a mid-line CR is not a heading");
  assert.deepEqual(parseHeading("## Change Log\r"), {
    depth: 2,
    title: "Change Log",
  });
});

test("parseHeading answers exactly what the original heading regex answered, over every short string of an alphabet holding all four line terminators and a sample of the other whitespace (T337-QA-12)", () => {
  const { parseHeading } = createRequire(import.meta.url)("../roadmap-tick.js");
  // The oracle: the regex the engine shipped with (af06c3df9), title trimmed.
  const original = (l) => {
    const m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
    return m ? { depth: m[1].length, title: m[2].trim() } : null;
  };
  const ch = (...cps) => String.fromCharCode(...cps);
  // Built from code points: NBSP, U+3000, the line separators and the controls
  // stay visible. Every member of LINE_END_CHARS is here (CR, LF, U+2028,
  // U+2029), plus U+FEFF, which `\s` matches and `trim` strips (CR-2).
  const alphabet = [
    "#",
    " ",
    "\t",
    "a",
    ch(0x0c),
    ch(0x0b),
    ch(0xa0),
    ch(0x3000),
    "\r",
    "\n",
    ch(0x2028),
    ch(0x2029),
    ch(0xfeff),
  ];
  let checked = 0;
  const differ = [];
  const walk = (s, left) => {
    if (s) {
      checked++;
      const got = JSON.stringify(parseHeading(s));
      const want = JSON.stringify(original(s));
      if (got !== want && differ.length < 5)
        differ.push(`${JSON.stringify(s)}: ${got} ≠ ${want}`);
    }
    if (left > 0) for (const c of alphabet) walk(s + c, left - 1);
  };
  walk("", 5);
  assert.equal(checked, 402233, "every string of length 1 to 5 was compared");
  assert.deepEqual(differ, []);
  // The walk's length cap of 5 never builds a 6- or 7-hash opening, so the
  // depth bound is held by name (CR-1).
  for (const l of ["###### x", "####### x"])
    assert.deepEqual(parseHeading(l), original(l), JSON.stringify(l));
  assert.deepEqual(parseHeading("###### x"), { depth: 6, title: "x" });
  assert.equal(
    parseHeading("####### x"),
    null,
    "seven hashes is not a heading",
  );
  // Named cases from the review, so a reader sees what the fuzz holds.
  assert.deepEqual(parseHeading(`## Change Log #${ch(0xa0)}`), {
    depth: 2,
    title: "Change Log",
  });
  assert.deepEqual(parseHeading(`# ${ch(0x2028)}Change Log`), {
    depth: 1,
    title: "Change Log",
  });
});

const NOTED = (note) =>
  TWO_COL.replace(
    "- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md",
    `- [x] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md — ✅ **accepted + merged** ([PR #5](https://example.invalid/pr/5))${note}`,
  );

test("a ticked row whose note names another PR: that PR is `ticked-other`, nothing written; control: the marker's PR is `completed`", (t) => {
  const text = NOTED(". Supersedes PR #4");
  const sb = sandbox(t, text);
  const r = tick(sb, "T1", 4);
  assert.equal(r.status, 1, r.stderr);
  assert.equal(r.out.reason, "ticked-other");
  assert.equal(readFileSync(sb.file, "utf8"), text);
  const ok = tick(sb, "T1", 5);
  assert.equal(ok.out.reason, "completed");
  assert.equal(leadRows(readFileSync(sb.file, "utf8"), "T1", 4).length, 0);
  assert.equal(leadRows(readFileSync(sb.file, "utf8"), "T1", 5).length, 1);
});

test("an outstanding row beside a row this engine ticked for the same PR → `duplicate-row`, nothing written; control: a recap that only mentions the PR is ticked past", (t) => {
  const marked = TWO_COL.replace(
    "## Change Log",
    "## Recap\n\n- [x] **T1** recap — ✅ **accepted + merged** ([PR #7](https://example.invalid/pr/7))\n\n## Change Log",
  );
  const sb = sandbox(t, marked);
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 1, r.stderr);
  assert.equal(r.out.reason, "duplicate-row");
  assert.equal(readFileSync(sb.file, "utf8"), marked);
  const mention = TWO_COL.replace(
    "## Change Log",
    "## Recap\n\n- [x] **T1** recap (PR #7)\n\n## Change Log",
  );
  const sb2 = sandbox(t, mention);
  assert.equal(tick(sb2, "T1", 7).out.reason, "ticked");
});

test("fixture 1 (task.348, was T337-QA-7's refusal): a newest-first Version column gets 1.3 directly under the separator; a re-run is `already`; control: ascending gets 1.2 appended", (t) => {
  const desc = versioned("| Date | Version | Change | Author |", [
    "| 2026-01-03 | 1.2 | c | Claude |",
    "| 2026-01-02 | 1.1 | b | Claude |",
    "| 2026-01-01 | 1.0 | a | Claude |",
  ]);
  const sb = sandbox(t, desc);
  const check = tick(sb, "T1", 7, ["--check"]);
  assert.equal(check.out.reason, "would-tick");
  assert.equal(check.out.version, "1.3");
  assert.equal(check.out.order, "newest-first");
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.out.reason, "ticked");
  assert.equal(r.out.version, "1.3");
  const after = readFileSync(sb.file, "utf8");
  const lines = after.split("\n");
  const header = lines.findIndex((l) => l.startsWith("| Date | Version |"));
  assert.match(
    lines[header + 2],
    /^\| 2026-02-01 \| 1\.3 \| \*\*T1 accepted \+ merged — PR #7\*\*/,
  );
  assert.match(lines[header + 3], /\| 1\.2 \|/);
  const again = tick(sb, "T1", 7);
  assert.equal(again.out.reason, "already");
  assert.equal(readFileSync(sb.file, "utf8"), after);
  const asc = versioned("| Date | Version | Change | Author |", [
    "| 2026-01-01 | 1.0 | a | Claude |",
    "| 2026-01-02 | 1.1 | b | Claude |",
  ]);
  const sb2 = sandbox(t, asc);
  assert.equal(tick(sb2, "T1", 7).out.version, "1.2");
});

test("an older Version cell that is not a version is skipped: 1.0, draft, 1.1 → 1.2 (T337-QA-9); control: a bottom cell that is not a version is still refused", (t) => {
  const mid = versioned("| Date | Version | Change | Author |", [
    "| 2026-01-01 | 1.0 | a | Claude |",
    "| 2026-01-02 | draft | b | Claude |",
    "| 2026-01-03 | 1.1 | c | Claude |",
  ]);
  const sb = sandbox(t, mid);
  const r = tick(sb, "T1", 7);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.out.reason, "ticked");
  assert.equal(r.out.version, "1.2");
  const bottom = versioned("| Date | Version | Change | Author |", [
    "| 2026-01-01 | 1.0 | a | Claude |",
    "| 2026-01-02 | draft | b | Claude |",
  ]);
  const sb2 = sandbox(t, bottom);
  const r2 = tick(sb2, "T1", 7);
  assert.equal(r2.status, 1, r2.stderr);
  assert.equal(r2.out.reason, "version-unparseable");
  assert.match(r2.out.message, /"draft"/);
  assert.equal(readFileSync(sb2.file, "utf8"), bottom);
});

test("a four-backtick fence holding three-backtick lines and a Change Log stays fenced", (t) => {
  // The lone ``` cannot close the ```` fence; a fence closed by any run would
  // expose the example log below it.
  const text = [
    "````markdown",
    "```",
    "",
    "",
    "## Change Log",
    "",
    "| Date | Change |",
    "| --- | --- |",
    "| 2000-01-01 | example |",
    "````",
    "",
    TWO_COL,
  ].join("\n");
  const sb = sandbox(t, text);
  assert.equal(tick(sb, "T1", 7).out.reason, "ticked");
  const after = readFileSync(sb.file, "utf8").split("\n");
  assert.deepEqual(after.slice(0, 10), text.split("\n").slice(0, 10));
  const at = after.findIndex((l) =>
    l.includes("**T1 accepted + merged — PR #7**"),
  );
  assert.ok(
    at > after.lastIndexOf("## Change Log"),
    "the row is in the real log",
  );
  assert.equal(after.length, text.split("\n").length + 1);
});

// ── --check ──────────────────────────────────────────────────────────────────

test("--check writes nothing in every state and answers what a run would", (t) => {
  const cases = [
    [TWO_COL, "T1", 7, "would-tick", 0],
    [TWO_COL, "T2", 5, "would-complete", 0],
    [TWO_COL, "T2", 6, "ticked-other", 1],
    [TWO_COL, "T9", 7, "no-row", 1],
  ];
  for (const [text, item, pr, reason, status] of cases) {
    const sb = sandbox(t, text);
    const r = tick(sb, item, pr, ["--check"]);
    assert.equal(r.out.reason, reason, `${item}/${pr}`);
    assert.equal(r.status, status);
    assert.equal(readFileSync(sb.file, "utf8"), text);
  }
  const sb = sandbox(t, TWO_COL);
  tick(sb, "T1", 7);
  const done = readFileSync(sb.file, "utf8");
  assert.equal(tick(sb, "T1", 7, ["--check"]).out.reason, "already");
  assert.equal(readFileSync(sb.file, "utf8"), done);
});

// ── Usage ────────────────────────────────────────────────────────────────────

test("usage errors exit 2 and write nothing", (t) => {
  const sb = sandbox(t, TWO_COL);
  for (const args of [
    ["--item", "T1", "--pr", "7", "--pr-url", URL7], // no --change-file
    ["--item", "T1", "--pr", "x", "--pr-url", URL7, "--change-file", sb.change],
    [
      "--item",
      "T1",
      "--pr",
      "7",
      "--pr-url",
      URL7,
      "--change-file",
      sb.change,
      "--date",
      "01/02/2026",
    ],
    [
      "--item",
      "T1",
      "--pr",
      "7",
      "--pr-url",
      URL7,
      "--change-file",
      sb.change,
      "--bogus",
    ],
  ]) {
    const r = run(sb, args);
    assert.equal(r.status, 2, args.join(" "));
    assert.equal(r.out.reason, "usage");
  }
  writeFileSync(sb.change, "  \n");
  assert.equal(
    tick(sb, "T1", 7).status,
    2,
    "an empty change text is a usage error",
  );
  assert.equal(readFileSync(sb.file, "utf8"), TWO_COL);
});

test("--pr-url must be an http(s) URL with no whitespace or parenthesis: each hostile URL is a usage error and writes nothing; control: http and https URLs tick", (t) => {
  const sb = sandbox(t, TWO_COL);
  const withUrl = (url) =>
    run(sb, [
      "--item",
      "T1",
      "--pr",
      "7",
      "--pr-url",
      url,
      "--change-file",
      sb.change,
      "--date",
      "2026-02-01",
    ]);
  for (const url of [
    "https://example.invalid/7)](javascript:alert(1)", // the DoD's spec challenge
    "https://example.invalid/7)",
    "https://example.invalid/7(",
    "https://example.invalid/7 x",
    "javascript:alert(1)",
    "ftp://example.invalid/7",
    "example.invalid/pull/7",
    "https://",
  ]) {
    const r = withUrl(url);
    assert.equal(r.status, 2, url);
    assert.equal(r.out.reason, "usage", url);
    assert.match(r.out.message, /--pr-url must be an http\(s\) URL/, url);
  }
  assert.equal(readFileSync(sb.file, "utf8"), TWO_COL, "nothing written");
  // Controls: both schemes, any case, query and fragment, all accepted.
  assert.equal(
    withUrl("HTTPS://example.invalid/pull/7?x=1#y").out.reason,
    "ticked",
  );
  const sb2 = sandbox(t, TWO_COL);
  const r2 = run(sb2, [
    "--item",
    "T1",
    "--pr",
    "7",
    "--pr-url",
    "http://example.invalid/pull/7",
    "--change-file",
    sb2.change,
    "--check",
  ]);
  assert.equal(r2.status, 0, r2.stderr);
});

// ── Bundled resolution ───────────────────────────────────────────────────────

test("a bundled copy under skills/develop-batch/references/ finds the selector by walking up", (t) => {
  const sb = sandbox(t, TWO_COL);
  const refs = path.join(sb.dir, "skills", "develop-batch", "references");
  mkdirSync(refs, { recursive: true });
  for (const f of ["roadmap-tick.js", "registry-tick.js", "yaml-subset.js"])
    copyFileSync(path.join(RES, f), path.join(refs, f));
  const r = tick({ ...sb }, "T1", 7, []);
  assert.equal(r.out.reason, "ticked", "control: the source copy");
  const sb2 = sandbox(t, TWO_COL);
  const refs2 = path.join(sb2.dir, "skills", "develop-batch", "references");
  mkdirSync(refs2, { recursive: true });
  for (const f of ["roadmap-tick.js", "registry-tick.js", "yaml-subset.js"])
    copyFileSync(path.join(RES, f), path.join(refs2, f));
  const r2 = spawnSync(
    process.execPath,
    [
      path.join(refs2, "roadmap-tick.js"),
      "--file",
      sb2.file,
      "--item",
      "T1",
      "--pr",
      "7",
      "--pr-url",
      URL7,
      "--change-file",
      sb2.change,
      "--json",
    ],
    { cwd: sb2.dir, encoding: "utf8" },
  );
  assert.equal(JSON.parse(r2.stdout).reason, "ticked", r2.stderr);
});

test("no selector reachable → `unreadable`, exit 1, file unchanged", (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "roadmap-tick-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "roadmap.md");
  const change = path.join(dir, "change.md");
  writeFileSync(file, TWO_COL);
  writeFileSync(change, "x\n");
  const r = run({ dir, file }, [
    "--item",
    "T1",
    "--pr",
    "7",
    "--pr-url",
    URL7,
    "--change-file",
    change,
  ]);
  assert.equal(r.status, 1, r.stderr);
  assert.equal(r.out.reason, "unreadable");
  assert.equal(readFileSync(file, "utf8"), TWO_COL);
});

// ── Integration: this repository's roadmap ───────────────────────────────────

test("on a copy of this repository's roadmap: the ticked row is no longer selected; the table keeps two columns", (t) => {
  const real = readFileSync(
    path.join(
      REPO_ROOT,
      "docs",
      "development",
      "project-completion-roadmap.md",
    ),
    "utf8",
  );
  // A synthetic outstanding phase row, so the test holds whatever the live roadmap's state.
  const text = real.replace(
    /\n## Deferred/,
    "\n## PHASE 999 — roadmap-tick test\n\n- [ ] **T99999** Synthetic · deps: none · /develop-task docs/tasks/task.99999.x/task.99999.x.md\n\n## Deferred",
  );
  assert.notEqual(text, real, "the fixture inserted its phase");
  const sb = sandbox(t, text);
  const before = parseRoadmap(text).rows.find((r) => r.id === "T99999");
  assert.equal(before.ticked, false);
  const r = tick(sb, "T99999", 7);
  assert.equal(r.out.reason, "ticked", r.stderr);
  const after = readFileSync(sb.file, "utf8");
  assert.equal(
    parseRoadmap(after).rows.find((x) => x.id === "T99999").ticked,
    true,
  );
  const sel = spawnSync(
    process.execPath,
    [SELECTOR, "--dry-run", "--roadmap", sb.file],
    {
      cwd: sb.dir,
      encoding: "utf8",
    },
  );
  const out = JSON.parse(sel.stdout);
  assert.notEqual(
    out.item && out.item.id,
    "T99999",
    "the ticked row is not selected again",
  );
  const rows = tableRows(after);
  assert.ok(rows.length > 100, "the real Change Log table was found");
  assert.equal(cellCount(rows[0]), 2, "the header still has two columns");
  assert.equal(cellCount(rows.at(-1)), 2, "the appended row has two cells");
  assert.ok(
    rows.at(-1).includes("**T99999 accepted + merged — PR #7**"),
    "appended last",
  );
  // Nothing but the row and the one appended line differs from the input.
  const a = text.split("\n");
  const b = after.split("\n");
  assert.equal(b.length, a.length + 1, "exactly one line was added");
  const changed = b.filter((l, i) => !a.includes(l));
  assert.equal(
    changed.length,
    2,
    "the ticked row and the new Change Log row, nothing else",
  );
});

// ── task.335: the pre-merge `accepted` wording ───────────────────────────────

const WORDINGS = ["merged", "accepted"];
const MARKER = {
  merged: "**accepted + merged**",
  accepted: "**accepted**",
};
const LEAD = {
  merged: (id, pr) => `**${id} accepted + merged — PR #${pr}**`,
  accepted: (id, pr) => `**${id} accepted, PR #${pr}**`,
};
const wordingArgs = (w) => (w === undefined ? [] : ["--wording", w]);

test("--wording accepted writes `**accepted**` and the lead `**<id> accepted, PR #<n>**`, and no `merged` anywhere it wrote (task.335)", (t) => {
  const sb = sandbox(t, TWO_COL);
  const r = tick(sb, "T1", 7, ["--wording", "accepted"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.out.reason, "ticked");
  const text = readFileSync(sb.file, "utf8");
  const row = text.split("\n").find((l) => l.includes("**T1**"));
  assert.equal(
    row,
    `- [x] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md — ✅ **accepted** ([PR #7](${URL7}), QA PASS 95/100)`,
  );
  assert.equal(
    tableRows(text).at(-1),
    "| 2026-02-01 | **T1 accepted, PR #7** Landed the thing. |",
  );
  // Only the two lines the engine wrote are new; neither says `merged`.
  const before = TWO_COL.split("\n");
  const written = text.split("\n").filter((l) => !before.includes(l));
  assert.equal(written.length, 2);
  for (const l of written) assert.doesNotMatch(l, /merged/, l);
});

test("the default wording is byte-identical to `--wording merged`, and both are today's output (task.335)", (t) => {
  const a = sandbox(t, TWO_COL);
  const b = sandbox(t, TWO_COL);
  assert.equal(tick(a, "T1", 7).out.reason, "ticked");
  assert.equal(tick(b, "T1", 7, ["--wording", "merged"]).out.reason, "ticked");
  const da = readFileSync(a.file, "utf8");
  assert.equal(readFileSync(b.file, "utf8"), da);
  assert.ok(da.includes("— ✅ **accepted + merged** ([PR #7]("));
  assert.equal(leadRows(da, "T1", 7).length, 1);
});

test("cross-wording idempotency: a complete tick in either wording is `already` to a re-run in either wording, nothing written (task.335)", (t) => {
  for (const written of WORDINGS)
    for (const rerun of WORDINGS) {
      const sb = sandbox(t, TWO_COL);
      assert.equal(
        tick(sb, "T1", 7, wordingArgs(written)).out.reason,
        "ticked",
      );
      const once = readFileSync(sb.file, "utf8");
      const r = tick(sb, "T1", 7, wordingArgs(rerun));
      assert.equal(r.status, 0, `${written} → ${rerun}`);
      assert.equal(r.out.reason, "already", `${written} → ${rerun}`);
      assert.equal(
        readFileSync(sb.file, "utf8"),
        once,
        `${written} → ${rerun}`,
      );
    }
});

test("cross-wording completion: a row ticked in one wording with no lead row → `completed`, exactly one lead row in the re-run's wording (task.335)", (t) => {
  for (const written of WORDINGS)
    for (const rerun of WORDINGS) {
      const ticked = TWO_COL.replace(
        "- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md",
        `- [x] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md — ✅ ${MARKER[written]} ([PR #7](${URL7}), QA PASS 95/100)`,
      );
      assert.notEqual(ticked, TWO_COL, "fixture substituted");
      const sb = sandbox(t, ticked);
      const r = tick(sb, "T1", 7, wordingArgs(rerun));
      assert.equal(r.out.reason, "completed", `${written} → ${rerun}`);
      const text = readFileSync(sb.file, "utf8");
      const leads = tableRows(text).filter(
        (l) =>
          l.includes(LEAD.merged("T1", 7)) ||
          l.includes(LEAD.accepted("T1", 7)),
      );
      assert.equal(leads.length, 1, `${written} → ${rerun}`);
      assert.ok(
        leads[0].includes(LEAD[rerun]("T1", 7)),
        `${written} → ${rerun}`,
      );
      assert.equal(
        tick(sb, "T1", 7, wordingArgs(written)).out.reason,
        "already",
        `${written} → ${rerun}: re-read in the first wording`,
      );
    }
});

test("cross-wording ticked-other: a row ticked in either wording naming another PR is `ticked-other` to either wording, nothing written (task.335)", (t) => {
  for (const written of WORDINGS)
    for (const rerun of WORDINGS) {
      const sb = sandbox(t, TWO_COL);
      assert.equal(
        tick(sb, "T1", 7, wordingArgs(written)).out.reason,
        "ticked",
      );
      const once = readFileSync(sb.file, "utf8");
      const r = tick(sb, "T1", 8, wordingArgs(rerun));
      assert.equal(r.status, 1, `${written} → ${rerun}`);
      assert.equal(r.out.reason, "ticked-other", `${written} → ${rerun}`);
      assert.match(r.out.message, /PR #7/);
      assert.equal(readFileSync(sb.file, "utf8"), once);
    }
});

test("a lead for another PR or another item is not this tick's lead, in the accepted wording (task.335)", (t) => {
  // PR #7's row is ticked; the Change Log holds the accepted lead of PR #77 and of T11.
  const text = TWO_COL.replace(
    "- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md",
    `- [x] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md — ✅ **accepted** ([PR #7](${URL7}))`,
  ).replace(
    "| 2026-01-02 |",
    "| 2026-01-03 | **T1 accepted, PR #77** x |\n| 2026-01-04 | **T11 accepted, PR #7** y |\n| 2026-01-02 |",
  );
  const sb = sandbox(t, text);
  assert.equal(
    tick(sb, "T1", 7, ["--wording", "accepted"]).out.reason,
    "completed",
  );
});

test("--wording takes merged or accepted; anything else is a usage error, exit 2, nothing written (task.335)", (t) => {
  const sb = sandbox(t, TWO_COL);
  for (const bad of ["bogus", "Merged", "accepted ", ""]) {
    const r = tick(sb, "T1", 7, ["--wording", bad]);
    assert.equal(r.status, 2, JSON.stringify(bad));
    assert.equal(r.out.reason, "usage");
    assert.match(r.out.message, /--wording/);
  }
  const r = run(sb, [
    "--item",
    "T1",
    "--pr",
    "7",
    "--pr-url",
    URL7,
    "--change-file",
    sb.change,
    "--wording",
  ]);
  assert.equal(r.status, 2, "a missing value");
  assert.equal(readFileSync(sb.file, "utf8"), TWO_COL);
});

test("leadFor keeps its two-argument form; the wording is an optional third (task.335)", () => {
  const { leadFor, tickedPrs } = createRequire(import.meta.url)(
    "../roadmap-tick.js",
  );
  assert.equal(leadFor("T1", 7), "**T1 accepted + merged — PR #7**");
  assert.equal(leadFor("T1", 7, "merged"), "**T1 accepted + merged — PR #7**");
  assert.equal(leadFor("T1", 7, "accepted"), "**T1 accepted, PR #7**");
  assert.deepEqual(tickedPrs("x — ✅ **accepted** ([PR #7](u))"), [7]);
  assert.deepEqual(tickedPrs("x — ✅ **accepted + merged** ([PR #7](u))"), [7]);
  assert.deepEqual(tickedPrs("x — ✅ **accepted by hand** ([PR #7](u))"), []);
});

// ── Where the Change Log lives (task.341) ────────────────────────────────────

const NO_LOG = ROWS.join("\n");
const HIST_REL = "docs/development/roadmap-history.md";
const HIST_ONE = [
  "# Roadmap history",
  "",
  "## Change Log",
  "",
  "| Change | Date |",
  "| --- | --- |",
  "| Roadmap restructured | 2026-01-01 |",
  "",
].join("\n");

function withHistory(t, roadmap, history) {
  const sb = sandbox(t, roadmap);
  const hist = path.join(sb.dir, HIST_REL);
  writeFileSync(hist, history);
  return { ...sb, hist };
}

test("no Change Log in the roadmap: unset refuses, `none` ticks the row only, a path ticks and logs there", (t) => {
  const unset = sandbox(t, NO_LOG);
  const r0 = tick(unset, "T1", 7);
  assert.equal(r0.out.reason, "no-change-log");
  assert.equal(r0.status, 1);
  assert.equal(readFileSync(unset.file, "utf8"), NO_LOG);

  const none = sandbox(t, NO_LOG);
  const r1 = tick(none, "T1", 7, ["--change-log", "none"]);
  assert.equal(r1.out.reason, "ticked-no-log");
  assert.equal(r1.status, 0);
  const after = readFileSync(none.file, "utf8").split("\n");
  const before = NO_LOG.split("\n");
  assert.equal(after.length, before.length);
  const changed = after.filter((l, i) => l !== before[i]);
  assert.equal(changed.length, 1, "only the row line changes");
  assert.match(
    changed[0],
    /^- \[x\] \*\*T1\*\* .* — ✅ \*\*accepted \+ merged\*\* \(\[PR #7\]\(https:\/\/example\.invalid\/pr\/7\), QA PASS 95\/100\)$/,
  );

  const file = withHistory(t, NO_LOG, HIST_ONE);
  const r2 = tick(file, "T1", 7, ["--change-log", HIST_REL]);
  assert.equal(r2.out.reason, "ticked");
  assert.equal(r2.out.changeLogFile, HIST_REL);
  assert.match(readFileSync(file.file, "utf8"), /- \[x\] \*\*T1\*\*/);
  assert.doesNotMatch(readFileSync(file.file, "utf8"), /Change Log/);
  const hist = readFileSync(file.hist, "utf8");
  assert.equal(leadRows(hist, "T1", 7).length, 1);
});

test("`none` without --change-file: re-run is `already`, byte-identical; --check answers would-tick-no-log then already", (t) => {
  const sb = sandbox(t, NO_LOG);
  const args = (extra = []) => [
    "--item",
    "T1",
    "--pr",
    "7",
    "--pr-url",
    URL7,
    "--change-log",
    "none",
    ...extra,
  ];
  assert.equal(run(sb, args(["--check"])).out.reason, "would-tick-no-log");
  assert.equal(readFileSync(sb.file, "utf8"), NO_LOG, "--check writes nothing");
  const r = run(sb, args());
  assert.equal(r.out.reason, "ticked-no-log", JSON.stringify(r.out));
  const once = readFileSync(sb.file, "utf8");
  assert.equal(run(sb, args()).out.reason, "already");
  assert.equal(run(sb, args(["--check"])).out.reason, "already");
  assert.equal(readFileSync(sb.file, "utf8"), once);
});

test("`none` on a row ticked for another PR → ticked-other, exit 1, nothing written", (t) => {
  const sb = sandbox(t, NO_LOG);
  const r = tick(sb, "T2", 7, ["--change-log", "none"]);
  assert.equal(r.out.reason, "ticked-other");
  assert.equal(r.status, 1);
  assert.equal(readFileSync(sb.file, "utf8"), NO_LOG);
});

test("`none` on a roadmap that HAS a Change Log leaves the table alone", (t) => {
  const sb = sandbox(t, TWO_COL);
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", "none"]).out.reason,
    "ticked-no-log",
  );
  assert.deepEqual(
    tableRows(readFileSync(sb.file, "utf8")),
    tableRows(TWO_COL),
  );
});

test("F1: a consumer-shaped bug row, outstanding, no Change Log anywhere → `none` ticks it (task.341)", (t) => {
  const roadmap = [
    "# Completion roadmap",
    "",
    "## Phase 8 — hardening",
    "",
    "- [ ] **8.4.4-bug1** Fix the stale cache on resume · deps: 8.4.4 · /develop-bug docs/bugs/bug.3.stale-cache/bug.3.stale-cache.md",
    "",
  ].join("\n");
  const sb = sandbox(t, roadmap);
  const r = tick(sb, "8.4.4-bug1", 7, ["--change-log", "none"]);
  assert.equal(r.status, 0);
  assert.equal(r.out.reason, "ticked-no-log");
  assert.match(
    readFileSync(sb.file, "utf8"),
    /^- \[x\] \*\*8\.4\.4-bug1\*\* .*\*\*accepted \+ merged\*\* \(\[PR #7\]/m,
  );
});

test("path mode: columns matched by header name in the other file, table not reshaped; re-run is `already`", (t) => {
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  const r = tick(sb, "T1", 7, ["--change-log", HIST_REL]);
  assert.equal(r.out.reason, "ticked");
  const hist = readFileSync(sb.hist, "utf8");
  const rows = tableRows(hist);
  assert.equal(rows.length, 4);
  assert.equal(cellCount(rows[3]), 2, "two columns, not widened");
  assert.match(
    rows[3],
    /^\| \*\*T1 accepted \+ merged — PR #7\*\* Landed the thing\. \| 2026-02-01 \|$/,
  );
  const [r1, h1] = [readFileSync(sb.file, "utf8"), hist];
  const again = tick(sb, "T1", 7, ["--change-log", HIST_REL]);
  assert.equal(again.out.reason, "already");
  assert.equal(readFileSync(sb.file, "utf8"), r1);
  assert.equal(readFileSync(sb.hist, "utf8"), h1);
});

test("path mode: a file with two Change Log tables → ambiguous-change-log, both files unchanged", (t) => {
  const two = [
    HIST_ONE,
    "## Later",
    "",
    "## Change Log",
    "",
    "| Date | Change |",
    "| --- | --- |",
    "| 2026-03-01 | Second table |",
    "",
  ].join("\n");
  const sb = withHistory(t, NO_LOG, two);
  for (const extra of [[], ["--check"]]) {
    const r = tick(sb, "T1", 7, ["--change-log", HIST_REL, ...extra]);
    assert.equal(r.out.reason, "ambiguous-change-log", JSON.stringify(extra));
    assert.equal(r.status, 1);
  }
  assert.equal(readFileSync(sb.file, "utf8"), NO_LOG);
  assert.equal(readFileSync(sb.hist, "utf8"), two);
});

test("path mode: a missing file → unreadable, roadmap unchanged; a path naming the roadmap reads as unset", (t) => {
  const sb = sandbox(t, TWO_COL);
  const r = tick(sb, "T1", 7, ["--change-log", "docs/development/nope.md"]);
  assert.equal(r.out.reason, "unreadable");
  assert.equal(r.status, 1);
  assert.equal(readFileSync(sb.file, "utf8"), TWO_COL);
  const self = tick(sb, "T1", 7, [
    "--change-log",
    "docs/development/roadmap.md",
  ]);
  assert.equal(self.out.reason, "ticked");
  assert.equal(self.out.changeLogFile, undefined);
  assert.equal(leadRows(readFileSync(sb.file, "utf8"), "T1", 7).length, 1);
});

/**
 * Run one path-mode tick with the roadmap's directory read-only, so the engine
 * itself fails between its two writes (T341-QA-3: the crash is produced, never
 * written by hand, so the write order decides what is left). The log sits in
 * another directory. Returns null under root, which ignores directory modes.
 */
function tickWithRoadmapUnwritable(t) {
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  mkdirSync(path.join(sb.dir, "logs"));
  const hist = path.join(sb.dir, "logs", "history.md");
  writeFileSync(hist, HIST_ONE);
  if (process.getuid && process.getuid() === 0) return null;
  const roadmapDir = path.dirname(sb.file);
  chmodSync(roadmapDir, 0o555);
  try {
    return {
      sb,
      hist,
      r: tick(sb, "T1", 7, ["--change-log", "logs/history.md"]),
    };
  } finally {
    chmodSync(roadmapDir, 0o755); // before the sandbox's own removal
  }
}

test("path mode crash state: the engine fails between its writes → partial-write, the log row written, the roadmap not; a re-run ticks the row, no second log row", (t) => {
  const run = tickWithRoadmapUnwritable(t);
  if (!run) return t.skip("root ignores directory modes");
  const { sb, hist, r } = run;
  assert.equal(r.out.reason, "partial-write", JSON.stringify(r.out));
  assert.equal(r.status, 1);
  assert.equal(r.out.changeLogFile, "logs/history.md");
  assert.equal(
    readFileSync(sb.file, "utf8"),
    NO_LOG,
    "the roadmap is untouched",
  );
  assert.equal(leadRows(readFileSync(hist, "utf8"), "T1", 7).length, 1);
  // The directory is writable again: the re-run the message asks for.
  const again = tick(sb, "T1", 7, ["--change-log", "logs/history.md"]);
  assert.equal(again.out.reason, "ticked");
  assert.match(readFileSync(sb.file, "utf8"), /- \[x\] \*\*T1\*\*/);
  assert.equal(leadRows(readFileSync(hist, "utf8"), "T1", 7).length, 1);
});

test("partial-write, the documented develop-next recovery: discard the log edit, re-run from clean → ticked, one log row (T341-QA-7)", (t) => {
  const run = tickWithRoadmapUnwritable(t);
  if (!run) return t.skip("root ignores directory modes");
  const { sb, hist, r } = run;
  assert.equal(r.out.reason, "partial-write", JSON.stringify(r.out));
  assert.match(r.out.message, /discard the edit/);
  writeFileSync(hist, HIST_ONE); // what `git checkout -- <log file>` leaves
  const again = tick(sb, "T1", 7, ["--change-log", "logs/history.md"]);
  assert.equal(again.out.reason, "ticked");
  assert.match(readFileSync(sb.file, "utf8"), /- \[x\] \*\*T1\*\*/);
  assert.equal(leadRows(readFileSync(hist, "utf8"), "T1", 7).length, 1);
});

test("path mode writes the log before the roadmap (the crash order the re-run finishes)", (t) => {
  const run = tickWithRoadmapUnwritable(t);
  if (!run) return t.skip("root ignores directory modes");
  assert.equal(
    leadRows(readFileSync(run.hist, "utf8"), "T1", 7).length,
    1,
    "the log was written first",
  );
});

test("a failed FIRST write is still `unreadable` and leaves both files untouched (control for partial-write)", (t) => {
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  mkdirSync(path.join(sb.dir, "logs"));
  const hist = path.join(sb.dir, "logs", "history.md");
  writeFileSync(hist, HIST_ONE);
  if (process.getuid && process.getuid() === 0)
    return t.skip("root ignores directory modes");
  chmodSync(path.dirname(hist), 0o555);
  let r;
  try {
    r = tick(sb, "T1", 7, ["--change-log", "logs/history.md"]);
  } finally {
    chmodSync(path.dirname(hist), 0o755);
  }
  assert.equal(r.out.reason, "unreadable", JSON.stringify(r.out));
  assert.equal(readFileSync(hist, "utf8"), HIST_ONE);
  assert.equal(readFileSync(sb.file, "utf8"), NO_LOG);
});

test("--change-log outside the repository is refused before anything is written, and the outside file is never read: absolute, ../ and a symlink out (T341-QA-2)", (t) => {
  const outside = mkdtempSync(path.join(os.tmpdir(), "roadmap-tick-out-"));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  const out = path.join(outside, "history.md");
  writeFileSync(out, HIST_ONE);
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  // sandbox() roots the repository at sb.dir (T341-QA-6, T341-QA-9).
  symlinkSync(outside, path.join(sb.dir, "escape"));
  for (const value of [out, path.relative(sb.dir, out), "escape/history.md"]) {
    const r = tick(sb, "T1", 7, ["--change-log", value]);
    assert.equal(r.out.reason, "usage", value);
    assert.equal(r.status, 2, value);
    assert.match(r.out.message, /outside the repository/, value);
  }
  assert.equal(
    readFileSync(out, "utf8"),
    HIST_ONE,
    "the outside file is untouched",
  );
  assert.equal(readFileSync(sb.file, "utf8"), NO_LOG);
  // Control: a path inside the repository, and one whose name only starts with
  // `..`, still tick.
  writeFileSync(path.join(sb.dir, "..history.md"), HIST_ONE);
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", "..history.md", "--check"]).out.reason,
    "would-tick",
  );
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", HIST_REL]).out.reason,
    "ticked",
  );
});

// task.342: a refusal is usage, exit 2, a message naming the cause, and no write.
function assertRefused(sb, value, target, cause) {
  for (const extra of [[], ["--check"]]) {
    const r = tick(sb, "T1", 7, ["--change-log", value, ...extra]);
    const label = `${value} ${extra.join(" ")}`;
    assert.equal(r.out.reason, "usage", `${label}: ${JSON.stringify(r.out)}`);
    assert.equal(r.status, 2, label);
    assert.match(r.out.message, cause, label);
  }
  assert.equal(readFileSync(sb.file, "utf8"), NO_LOG, `${value}: roadmap`);
  if (target)
    assert.equal(readFileSync(target, "utf8"), HIST_ONE, `${value}: target`);
}

test("Test A — --change-log NONE / None / nOnE is a usage error, nothing written, even with a file of that name (task.342)", (t) => {
  for (const value of ["NONE", "None", "nOnE"]) {
    const sb = withHistory(t, NO_LOG, HIST_ONE);
    assertRefused(sb, value, null, /lower-case none/);
  }
  // A file named NONE is neither read as the log nor written.
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  const named = path.join(sb.dir, "NONE");
  writeFileSync(named, HIST_ONE);
  assertRefused(sb, "NONE", named, /lower-case none/);
});

test("Test B — --change-log none still ticks with no log row (task.342 control)", (t) => {
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", "none"]).out.reason,
    "ticked-no-log",
  );
});

test("Test C — --change-log inside .git, direct or nested, is a usage error, nothing written (task.342)", (t) => {
  for (const rel of [".git/info/history.md", "sub/.git/h.md"]) {
    const sb = withHistory(t, NO_LOG, HIST_ONE);
    const target = path.join(sb.dir, rel);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, HIST_ONE);
    assertRefused(sb, rel, target, /inside a \.git directory/);
  }
});

test("Test D — --change-log under .GIT is a usage error: the segment compares lower-case (task.342)", (t) => {
  // Proves the segment compare is lower-cased only where `.GIT` and `.git` are
  // different directories: a case-sensitive filesystem (CI is Linux). On a
  // case-insensitive one `.GIT` names the sandbox's own `.git`, so the test no
  // longer isolates the lower-casing. mkdirSync is recursive and does not throw
  // on an existing directory.
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  const target = path.join(sb.dir, ".GIT", "h.md");
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, HIST_ONE);
  assertRefused(sb, ".GIT/h.md", target, /inside a \.git directory/);
});

test("Test E — --change-log through a symlink into .git is a usage error: the resolved path is checked (task.342)", (t) => {
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  symlinkSync(path.join(sb.dir, ".git"), path.join(sb.dir, "logs"));
  const target = path.join(sb.dir, ".git", "history.md");
  writeFileSync(target, HIST_ONE);
  assertRefused(sb, "logs/history.md", target, /inside a \.git directory/);
});

test("Test F — .github/, git/ and .gitignore-notes.md are not .git segments and still tick (task.342 control)", (t) => {
  for (const rel of [
    ".github/history.md",
    "git/history.md",
    ".gitignore-notes.md",
  ]) {
    const sb = withHistory(t, NO_LOG, HIST_ONE);
    const target = path.join(sb.dir, rel);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, HIST_ONE);
    assert.equal(
      tick(sb, "T1", 7, ["--change-log", rel]).out.reason,
      "ticked",
      rel,
    );
  }
});

test("Test G — --change-log padded none (none␠, ␠none, NONE␠, \\tnone) is a usage error; a padded real path still ticks (task.343)", (t) => {
  for (const value of ["none ", " none", "NONE ", "\tnone"]) {
    const sb = withHistory(t, NO_LOG, HIST_ONE);
    assertRefused(sb, value, null, /lower-case none/);
  }
  // A file named `none ` is neither read as the log nor written.
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  const named = path.join(sb.dir, "none ");
  writeFileSync(named, HIST_ONE);
  assertRefused(sb, "none ", named, /lower-case none/);
  // Control: padding alone is not refused — only a value that trims to the keyword.
  const sb2 = withHistory(t, NO_LOG, HIST_ONE);
  writeFileSync(path.join(sb2.dir, " history.md"), HIST_ONE);
  assert.equal(
    tick(sb2, "T1", 7, ["--change-log", " history.md"]).out.reason,
    "ticked",
  );
});

test("Test H — --change-log none carrying a format character (U+200B, U+200C, U+200D, U+2060, U+00AD; trailing, leading, interior) is a usage error; a path that does not fold to none still ticks (task.356)", (t) => {
  for (const value of [
    "none\u{200B}",
    "none\u{200C}",
    "none\u{200D}",
    "none\u{2060}",
    "none\u{00AD}",
    "\u{200B}none",
    "no\u{200B}ne",
  ]) {
    const sb = withHistory(t, NO_LOG, HIST_ONE);
    assertRefused(sb, value, null, /lower-case none.*invisible characters/);
  }
  // The refusal names the invisible character, which would otherwise print as nothing.
  const sbm = withHistory(t, NO_LOG, HIST_ONE);
  assert.match(
    tick(sbm, "T1", 7, ["--change-log", "none\u{200B}"]).out.message,
    /"none\\u\{200B\}"/,
  );
  // A file named `none` + U+200B is neither read as the log nor written.
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  const named = path.join(sb.dir, "none\u{200B}");
  writeFileSync(named, HIST_ONE);
  assertRefused(sb, "none\u{200B}", named, /lower-case none/);
  // Controls: a format character in a path that does not fold to none, and a
  // file named none.md, are paths; plain none still ticks with no log row.
  for (const name of ["hist\u{200B}ory.md", "none.md"]) {
    const sbc = withHistory(t, NO_LOG, HIST_ONE);
    writeFileSync(path.join(sbc.dir, name), HIST_ONE);
    assert.equal(
      tick(sbc, "T1", 7, ["--change-log", name]).out.reason,
      "ticked",
      name,
    );
  }
  const sbn = withHistory(t, NO_LOG, HIST_ONE);
  assert.equal(
    tick(sbn, "T1", 7, ["--change-log", "none"]).out.reason,
    "ticked-no-log",
  );
});

test("path mode: a prose Change Log heading before the tabled one → the tabled one is the log (T341-QA-4)", (t) => {
  const hist = [
    "# History",
    "",
    "## Change Log",
    "",
    "The table moved below.",
    "",
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "| ---- | ------- | ----------- | ------ |",
    "| 2026-01-01 | 1.0 | Created | someone |",
    "",
  ].join("\n");
  const sb = withHistory(t, NO_LOG, hist);
  const r = tick(sb, "T1", 7, ["--change-log", HIST_REL]);
  assert.equal(r.out.reason, "ticked", JSON.stringify(r.out));
  assert.equal(leadRows(readFileSync(sb.hist, "utf8"), "T1", 7).length, 1);
});

test("unset mode keeps its rule: a prose `## Change Log` in the roadmap is no-change-log, even with a tabled Change Log later (T341 QA cycle 2)", (t) => {
  // The roadmap moved its log elsewhere and left a note; an epic section further
  // down keeps its own small Change Log table. Unset mode must not append the
  // tick row to that epic's table: it refuses, and the operator sets the key.
  const roadmap = [
    ...ROWS,
    "## Change Log",
    "",
    "Moved to roadmap-history.md.",
    "",
    "## Epic notes",
    "",
    "### Change Log",
    "",
    "| Date | Change |",
    "| --- | --- |",
    "| 2026-01-01 | Epic created |",
    "",
  ].join("\n");
  const sb = sandbox(t, roadmap);
  for (const extra of [[], ["--check"]]) {
    const r = tick(sb, "T1", 7, extra);
    assert.equal(r.out.reason, "no-change-log", JSON.stringify(extra));
    assert.equal(r.status, 1);
  }
  assert.equal(readFileSync(sb.file, "utf8"), roadmap);
});

test("--check matches a real run in path mode: would-tick ↔ ticked, already ↔ already", (t) => {
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", HIST_REL, "--check"]).out.reason,
    "would-tick",
  );
  assert.equal(readFileSync(sb.hist, "utf8"), HIST_ONE);
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", HIST_REL]).out.reason,
    "ticked",
  );
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", HIST_REL, "--check"]).out.reason,
    "already",
  );
});

test("--check matches a real run in path mode: would-complete ↔ completed, then already", (t) => {
  const sb = withHistory(t, NO_LOG, HIST_ONE);
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", HIST_REL]).out.reason,
    "ticked",
  );
  // The roadmap row stays ticked with PR #7; the log file loses its lead row.
  writeFileSync(sb.hist, HIST_ONE);
  const ticked = readFileSync(sb.file, "utf8");
  const check = tick(sb, "T1", 7, ["--change-log", HIST_REL, "--check"]);
  assert.equal(check.out.reason, "would-complete");
  assert.equal(check.status, 0);
  assert.equal(readFileSync(sb.hist, "utf8"), HIST_ONE);
  assert.equal(readFileSync(sb.file, "utf8"), ticked);
  const run = tick(sb, "T1", 7, ["--change-log", HIST_REL]);
  assert.equal(run.out.reason, "completed");
  assert.equal(readFileSync(sb.file, "utf8"), ticked);
  const lead = readFileSync(sb.hist, "utf8")
    .split("\n")
    .filter((l) => l.includes("PR #7"));
  assert.equal(lead.length, 1, "exactly one lead row in the log file");
  assert.equal(
    tick(sb, "T1", 7, ["--change-log", HIST_REL, "--check"]).out.reason,
    "already",
  );
});

test("--change-log with an empty value is a usage error", (t) => {
  const sb = sandbox(t, NO_LOG);
  const r = tick(sb, "T1", 7, ["--change-log", ""]);
  assert.equal(r.status, 2);
  assert.equal(r.out.reason, "usage");
});

// ── task.348: order from the newest row, and the named table ────────────────

const LEAD7 = "**T1 accepted + merged — PR #7**";
const V_HEAD = "| Date | Version | Change | Author |";

/**
 * Ticks a fresh sandbox twice — `--check`, then a real run — and asserts the
 * two agree (§ 8: every fixture runs both ways). `make(t)` builds the sandbox.
 * Returns the real run and the sandbox.
 */
function bothWays(t, make, extra = []) {
  const sb = make(t);
  const before = readFileSync(sb.file, "utf8");
  const beforeHist = sb.hist ? readFileSync(sb.hist, "utf8") : null;
  const check = tick(sb, "T1", 7, [...extra, "--check"]);
  assert.equal(readFileSync(sb.file, "utf8"), before, "--check writes nothing");
  if (sb.hist) assert.equal(readFileSync(sb.hist, "utf8"), beforeHist);
  const real = tick(sb, "T1", 7, extra);
  const pair = { "would-tick": "ticked" };
  assert.equal(
    pair[check.out.reason] || check.out.reason,
    real.out.reason,
    `--check ${check.out.reason} vs run ${real.out.reason}`,
  );
  assert.equal(check.status, real.status);
  if (real.out.reason === "ticked") {
    assert.equal(check.out.version, real.out.version);
    assert.equal(check.out.order, real.out.order);
  }
  return { real, sb, before, beforeHist };
}

/** Index of the new lead row, and of the header row of the table holding it. */
function landed(text) {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => l.includes(LEAD7));
  let header = at;
  while (header > 0 && !isSep(lines[header - 1])) header--;
  return { lines, at, header: header - 2 };
}
const isSep = (l) => /^\|\s*:?-{3,}/.test(l);

test("fixture 2: oldest-first 1.0, 1.1 → 1.2 appended after the last row (unchanged)", (t) => {
  const text = versioned(V_HEAD, [
    "| 2026-01-01 | 1.0 | a | Claude |",
    "| 2026-01-02 | 1.1 | b | Claude |",
  ]);
  const { real, sb } = bothWays(t, (tt) => sandbox(tt, text));
  assert.equal(real.out.version, "1.2");
  assert.equal(real.out.order, "oldest-first");
  const { lines, at } = landed(readFileSync(sb.file, "utf8"));
  assert.match(lines[at - 1], /\| 1\.1 \|/);
  assert.equal(lines[at + 1], "");
});

test("fixture 3: newest-first with history quirks (duplicate, inversion, older oldest-first run, trailing draft) → 9.4 at the top", (t) => {
  const text = versioned(V_HEAD, [
    "| 2026-01-09 | 9.3 | i | Claude |",
    "| 2026-01-08 | 9.2 | h | Claude |",
    "| 2026-01-07 | 9.2 | g | Claude |",
    "| 2026-01-06 | 8.1 | f | Claude |",
    "| 2026-01-05 | 8.5 | e | Claude |",
    "| 2026-01-04 | 1.0 | d | Claude |",
    "| 2026-01-03 | 1.1 | c | Claude |",
    "| 2026-01-02 | draft | b | Claude |",
  ]);
  const { real, sb } = bothWays(t, (tt) => sandbox(tt, text));
  assert.equal(real.out.reason, "ticked", real.out.message);
  assert.equal(real.out.version, "9.4");
  const { lines, at, header } = landed(readFileSync(sb.file, "utf8"));
  assert.equal(at, header + 2);
  assert.match(lines[at + 1], /\| 9\.3 \|/);
});

test("fixtures 4 and 5: the greatest version in the middle, or at both ends → version-unparseable naming both ends, nothing written", (t) => {
  for (const [rows, ends] of [
    [
      ["1.0", "2.0", "1.5"],
      ["1.0", "1.5"],
    ],
    [
      ["2.0", "1.0", "2.0"],
      ["2.0", "2.0"],
    ],
  ]) {
    const text = versioned(
      V_HEAD,
      rows.map((v, i) => `| 2026-01-0${i + 1} | ${v} | x | Claude |`),
    );
    const { real, sb, before } = bothWays(t, (tt) => sandbox(tt, text));
    assert.equal(real.status, 1);
    assert.equal(real.out.reason, "version-unparseable");
    assert.ok(
      real.out.message.includes(`top "${ends[0]}", bottom "${ends[1]}"`),
      real.out.message,
    );
    assert.equal(readFileSync(sb.file, "utf8"), before);
  }
});

test("fixture 6: one versioned row, dates newest-first through an older version-less row → top insert, next version", (t) => {
  const text = versioned(V_HEAD, [
    "| 2026-01-03 | 1.0 | b | Claude |",
    "| 2026-01-01 |  | a | Claude |",
  ]);
  const { real, sb } = bothWays(t, (tt) => sandbox(tt, text));
  assert.equal(real.out.order, "newest-first");
  assert.equal(real.out.version, "1.1");
  const { at, header } = landed(readFileSync(sb.file, "utf8"));
  assert.equal(at, header + 2);
});

test("fixture 7: one row, no Date column → appended (today)", (t) => {
  const text = versioned("| Version | Change |", ["| 1.0 | a |"]);
  const { real, sb } = bothWays(t, (tt) => sandbox(tt, text));
  assert.equal(real.out.order, "oldest-first");
  assert.equal(real.out.version, "1.1");
  const { lines, at } = landed(readFileSync(sb.file, "utf8"));
  assert.match(lines[at - 1], /^\| 1\.0 \| a \|$/);
});

test("fixture 8: a version-less `| Date | Change |` table with dates newest-first → top insert; control: oldest-first appends", (t) => {
  const desc = versioned("| Date | Change |", [
    "| 2026-01-02 | b |",
    "| 2026-01-01 | a |",
  ]);
  const r1 = bothWays(t, (tt) => sandbox(tt, desc));
  assert.equal(r1.real.out.order, "newest-first");
  const top = landed(readFileSync(r1.sb.file, "utf8"));
  assert.equal(top.at, top.header + 2);
  const asc = versioned("| Date | Change |", [
    "| 2026-01-01 | a |",
    "| 2026-01-02 | b |",
  ]);
  const r2 = bothWays(t, (tt) => sandbox(tt, asc));
  assert.equal(r2.real.out.order, "oldest-first");
  const bottom = landed(readFileSync(r2.sb.file, "utf8"));
  assert.match(bottom.lines[bottom.at - 1], /2026-01-02/);
});

test("fixture 9: a CRLF newest-first table → the inserted line ends \\r and no line loses its \\r", (t) => {
  const text = versioned(V_HEAD, [
    "| 2026-01-02 | 1.1 | b | Claude |",
    "| 2026-01-01 | 1.0 | a | Claude |",
  ])
    .split("\n")
    .join("\r\n");
  const { real, sb } = bothWays(t, (tt) => sandbox(tt, text));
  assert.equal(real.out.reason, "ticked", real.out.message);
  const out = readFileSync(sb.file, "utf8").split("\n");
  const at = out.findIndex((l) => l.includes(LEAD7));
  assert.ok(out[at].endsWith("\r"));
  assert.match(out[at - 1], /^\| *---/);
  for (const l of out.slice(0, -1))
    assert.ok(l.endsWith("\r"), JSON.stringify(l));
});

test("fixture 10: T337-QA-9 applied to the newest end — a newest-first table whose top cell is `draft` → version-unparseable naming it", (t) => {
  const text = versioned(V_HEAD, [
    "| 2026-01-03 | draft | c | Claude |",
    "| 2026-01-02 | 1.2 | b | Claude |",
    "| 2026-01-01 | 1.1 | a | Claude |",
  ]);
  const { real, sb, before } = bothWays(t, (tt) => sandbox(tt, text));
  assert.equal(real.status, 1);
  assert.equal(real.out.reason, "version-unparseable");
  assert.match(real.out.message, /"draft"/);
  assert.equal(readFileSync(sb.file, "utf8"), before);
});

const TABLE = (rows) => [V_HEAD, "| --- | --- | --- | --- |", ...rows];
const THREE = [
  "# History",
  "",
  "```markdown",
  "## Change Log",
  "",
  "| Date | Version | Change | Author |",
  "| --- | --- | --- | --- |",
  "| 2026-01-01 | 0.1 | example in a fence | Claude |",
  "```",
  "",
  "## Change Log",
  "",
  ...TABLE([
    "| 2026-01-06 | 3.1 | live b | Claude |",
    "| 2026-01-05 | 3.0 | live a | Claude |",
  ]),
  "",
  "## Change Log (continued) — v2.0–v2.x",
  "",
  ...TABLE([
    "| 2026-01-04 | 2.1 | cont b | Claude |",
    "| 2026-01-03 | 2.0 | cont a | Claude |",
  ]),
  "",
  "## Change Log",
  "",
  ...TABLE([
    "| 2026-01-02 | 1.1 | arch b | Claude |",
    "| 2026-01-01 | 1.0 | arch a | Claude |",
  ]),
  "",
].join("\n");

test("changeLogTables: Change Log tables in file order, numbered from 1; fenced, tableless and non-Change-Log headings not counted (fixture 16's rule)", () => {
  const { changeLogTables, countChangeLogs } = createRequire(import.meta.url)(
    CLI,
  );
  const lines = THREE.split("\n");
  const t = changeLogTables(lines);
  assert.deepEqual(
    t.map((x) => [x.n, lines[x.headingLine]]),
    [
      [1, "## Change Log"],
      [2, "## Change Log"],
    ],
  );
  assert.ok(t[0].headingLine < t[1].headingLine);
  assert.equal(countChangeLogs(lines), t.length, "one count, two readers");
  // A Change Log heading with no table is not a table.
  assert.equal(
    changeLogTables([
      "## Change Log",
      "",
      "prose",
      "## Change Log",
      "",
      ...TABLE([]),
    ]).length,
    1,
  );
});

test("fixtures 11 and 16: --change-log-table 1 writes only the first live table (a fenced `## Change Log` before it is not counted); the others are byte-identical", (t) => {
  const { real, sb, beforeHist } = bothWays(
    t,
    (tt) => withHistory(tt, NO_LOG, THREE),
    ["--change-log", HIST_REL, "--change-log-table", "1"],
  );
  assert.equal(real.out.reason, "ticked", real.out.message);
  assert.equal(real.out.version, "3.2");
  assert.deepEqual(real.out.table, {
    n: 1,
    line: THREE.split("\n").indexOf("## Change Log", 10) + 1,
    heading: "## Change Log",
  });
  const after = readFileSync(sb.hist, "utf8");
  const a = after.split("\n");
  const b = beforeHist.split("\n");
  assert.equal(a.length, b.length + 1);
  const at = a.findIndex((l) => l.includes(LEAD7));
  assert.match(a[at - 1], /^\| --- /);
  assert.match(a[at + 1], /\| 3\.1 \| live b \|/);
  assert.deepEqual(
    [...a.slice(0, at), ...a.slice(at + 1)],
    b,
    "only one line added",
  );
  const again = tick(sb, "T1", 7, [
    "--change-log",
    HIST_REL,
    "--change-log-table",
    "1",
  ]);
  assert.equal(again.out.reason, "already");
  assert.equal(readFileSync(sb.hist, "utf8"), after);
});

test("fixture 12: --change-log-table 2 writes the last table (the `(continued)` heading is not a Change Log heading, so it is not counted)", (t) => {
  const { real, sb } = bothWays(t, (tt) => withHistory(tt, NO_LOG, THREE), [
    "--change-log",
    HIST_REL,
    "--change-log-table",
    "2",
  ]);
  assert.equal(real.out.version, "1.2");
  assert.equal(real.out.table.n, 2);
  const a = readFileSync(sb.hist, "utf8").split("\n");
  const at = a.findIndex((l) => l.includes(LEAD7));
  assert.match(a[at + 1], /\| 1\.1 \| arch b \|/);
});

test("fixture 13: a table number past the last table → no-change-log listing every table with its heading and line, nothing written", (t) => {
  for (const n of ["3", "999999"]) {
    const { real, sb, before, beforeHist } = bothWays(
      t,
      (tt) => withHistory(tt, NO_LOG, THREE),
      ["--change-log", HIST_REL, "--change-log-table", n],
    );
    assert.equal(real.status, 1);
    assert.equal(real.out.reason, "no-change-log");
    assert.ok(
      real.out.message.includes(`table ${n} does not exist`),
      real.out.message,
    );
    assert.match(
      real.out.message,
      /holds 2 Change Log tables.*tables here: 1 = "## Change Log" \(line \d+\), 2 = "## Change Log" \(line \d+\)$/,
    );
    assert.equal(readFileSync(sb.file, "utf8"), before);
    assert.equal(readFileSync(sb.hist, "utf8"), beforeHist);
  }
});

// T348-QA-9: GitHub renders leading front matter as opaque, so nothing inside
// it opens a fence. Before the fix the engine opened one at "  ```", which
// closed at the lone ``` below the live table, hiding the live table: table 1
// became the next one.
const FRONT_MATTER_FENCE = [
  "---",
  "title: T",
  "notes: |",
  "  ```",
  "  # not a heading",
  "---",
  "",
  "## Change Log",
  "",
  ...TABLE(["| 2026-01-06 | 3.1 | live | Claude |"]),
  "",
  "```",
  "",
  "## Change Log",
  "",
  ...TABLE(["| 2026-01-02 | 2.0 | after an unclosed fence | Claude |"]),
  "",
].join("\n");

test("fixture 18 (T348-QA-9): front matter is opaque — a fence-looking line in it opens no fence, so table 1 is the live table, and the unclosed fence below hides the rest", (t) => {
  const { real, sb } = bothWays(
    t,
    (tt) => withHistory(tt, NO_LOG, FRONT_MATTER_FENCE),
    ["--change-log", HIST_REL, "--change-log-table", "1"],
  );
  assert.equal(real.out.reason, "ticked", real.out.message);
  assert.deepEqual(real.out.table, { n: 1, line: 8, heading: "## Change Log" });
  const a = readFileSync(sb.hist, "utf8").split("\n");
  const at = a.findIndex((l) => l.includes(LEAD7));
  assert.match(a[at - 1], /\| 3\.1 \| live \|/);
  const two = bothWays(t, (tt) => withHistory(tt, NO_LOG, FRONT_MATTER_FENCE), [
    "--change-log",
    HIST_REL,
    "--change-log-table",
    "2",
  ]).real;
  assert.equal(two.out.reason, "no-change-log");
  assert.match(two.out.message, /holds 1 Change Log table, so table 2/);
});

test("fixture 20 (T348-QA-10): a `---` rule on line 1 with a Change Log table before the next `---` is not front matter — both tables count", (t) => {
  const ruled = [
    "---",
    "## Change Log",
    "",
    ...TABLE(["| 2026-01-01 | 1.0 | first | Claude |"]),
    "",
    "---",
    "",
    "## Change Log",
    "",
    ...TABLE(["| 2026-01-02 | 5.0 | second | Claude |"]),
    "",
  ].join("\n");
  const none = bothWays(t, (tt) => withHistory(tt, NO_LOG, ruled), [
    "--change-log",
    HIST_REL,
  ]).real;
  assert.equal(none.out.reason, "ambiguous-change-log", none.out.message);
  const one = bothWays(t, (tt) => withHistory(tt, NO_LOG, ruled), [
    "--change-log",
    HIST_REL,
    "--change-log-table",
    "1",
  ]);
  assert.equal(one.real.out.reason, "ticked", one.real.out.message);
  assert.deepEqual(one.real.out.table, {
    n: 1,
    line: 2,
    heading: "## Change Log",
  });
  const a = readFileSync(one.sb.hist, "utf8").split("\n");
  const at = a.findIndex((l) => l.includes(LEAD7));
  assert.match(a[at - 1], /\| 1\.0 \| first \|/, "landed in the first table");
  // A `|` row inside the block is content too, and real YAML front matter
  // stays opaque (fixture 18 holds the T348-QA-9 shape).
  const { changeLogTables } = createRequire(import.meta.url)(
    "../roadmap-tick.js",
  );
  const rowAbove = [
    "---",
    "| x | y |",
    "---",
    "",
    "## Change Log",
    "",
    ...TABLE(["| 2026-01-01 | 1.0 | a | Claude |"]),
  ];
  assert.equal(changeLogTables(rowAbove).length, 1);
  assert.equal(changeLogTables(rowAbove)[0].headingLine, 4);
  const yaml = ["---", "title: T", "---", "", ...rowAbove.slice(4)];
  assert.equal(changeLogTables(yaml)[0].headingLine, 4);
});

test("fixture 21 (T348-QA-17, -18): front matter is decided by YAML shape — block scalars, folded scalars, # comments and CRLF stay opaque; a | row or prose at column 0 is content", () => {
  const { changeLogTables } = createRequire(import.meta.url)(
    "../roadmap-tick.js",
  );
  const LOG = [
    "## Change Log",
    "",
    "| Date | Version | Change | Author |",
    "| --- | --- | --- | --- |",
    "| 2026-01-01 | 1.0 | a | Claude |",
    "",
  ];
  const lines = (fm) => (fm ? [...fm, "", ...LOG] : LOG);
  const at = (fm) => changeLogTables(lines(fm)).map((t) => t.headingLine + 1);
  const head = (fm) => (fm ? fm.length + 2 : 1); // the ## Change Log line, 1-based
  const opaque = {
    "block scalar with a |-leading line and a fence (QA-17)": [
      "---",
      "notes: |",
      "  | a | b |",
      "  ```",
      "---",
    ],
    "folded scalar": ["---", "notes: >", "  |x", "  ```", "---"],
    "# comment, including # Changelog (QA-18)": [
      "---",
      "# Changelog",
      "title: T",
      "---",
    ],
    "list, quoted key, ... closer": [
      "---",
      "tags:",
      "  - a",
      "- b",
      '"quoted key": x',
      "...",
    ],
  };
  for (const [name, fm] of Object.entries(opaque))
    assert.deepEqual(at(fm), [head(fm)], name);
  const crlf = ["---\r", "notes: |\r", "  | a |\r", "  ```\r", "---\r"];
  assert.deepEqual(
    changeLogTables([...crlf, "\r", ...LOG.map((l) => `${l}\r`)]).map(
      (t) => t.headingLine + 1,
    ),
    [7],
    "CRLF",
  );
  // Not YAML-shaped → not front matter → scanned as Markdown.
  const ruled = ["---", "## Change Log", "", ...LOG.slice(2), "---"];
  assert.deepEqual(at(ruled), [2, 10], "a | row at column 0 (QA-10)");
  assert.deepEqual(
    at(["---", "Some prose here.", "---"]),
    [5],
    "prose: not front matter, nothing hidden",
  );
  // Comments only, no key: not front matter, so the heading in it is scanned.
  assert.deepEqual(
    changeLogTables(["---", "## Change Log", "---", ...LOG.slice(2)]).map(
      (t) => t.headingLine + 1,
    ),
    [2],
    "a comments-only block is not front matter",
  );
});

test("fixture 19: an unclosed `---` on line 1 is not front matter; a heading with markup is not a Change Log heading and is not counted", (t) => {
  const text = [
    "## _Change Log_",
    "",
    ...TABLE(["| 2026-01-09 | 9.0 | not counted | Claude |"]),
    "",
    "## Change Log",
    "",
    ...TABLE(["| 2026-01-06 | 3.1 | live | Claude |"]),
    "",
  ].join("\n");
  const { real } = bothWays(t, (tt) => withHistory(tt, NO_LOG, text), [
    "--change-log",
    HIST_REL,
    "--change-log-table",
    "1",
  ]);
  assert.equal(real.out.reason, "ticked", real.out.message);
  assert.equal(real.out.table.line, 7);
  const unclosed = [
    "---",
    "## Change Log",
    "",
    ...TABLE(["| 2026-01-06 | 3.1 | live | Claude |"]),
    "",
  ].join("\n");
  const r = bothWays(t, (tt) => withHistory(tt, NO_LOG, unclosed), [
    "--change-log",
    HIST_REL,
    "--change-log-table",
    "1",
  ]).real;
  assert.equal(r.out.reason, "ticked", JSON.stringify(r.out));
  assert.equal(r.out.table.line, 2);
});

test("fixture 14: three tables and no heading → ambiguous-change-log (task.341, unchanged)", (t) => {
  const { real, before, beforeHist, sb } = bothWays(
    t,
    (tt) => withHistory(tt, NO_LOG, THREE),
    ["--change-log", HIST_REL],
  );
  assert.equal(real.out.reason, "ambiguous-change-log");
  assert.equal(readFileSync(sb.file, "utf8"), before);
  assert.equal(readFileSync(sb.hist, "utf8"), beforeHist);
});

test("fixture 15: --change-log-table without a path, with none, with the roadmap's own path, or not a positive integer → usage, nothing written", (t) => {
  const cases = [
    ["--change-log-table", "1"],
    ["--change-log", "none", "--change-log-table", "1"],
    ["--change-log", "docs/development/roadmap.md", "--change-log-table", "1"],
    ...[
      "",
      "0",
      "01",
      "-1",
      "1.5",
      "a",
      " 1",
      "1 ",
      "change-log",
      "1234567",
    ].map((v) => ["--change-log", HIST_REL, "--change-log-table", v]),
  ];
  for (const extra of cases) {
    const sb = withHistory(t, NO_LOG, THREE);
    // --check must agree with the real run: the same usage refusal, nothing written.
    const c = tick(sb, "T1", 7, [...extra, "--check"]);
    assert.equal(c.status, 2, `--check ${JSON.stringify(extra)}`);
    assert.equal(c.out.reason, "usage", `--check ${JSON.stringify(extra)}`);
    const r = tick(sb, "T1", 7, extra);
    assert.equal(r.status, 2, JSON.stringify(extra));
    assert.equal(r.out.reason, "usage", JSON.stringify(extra));
    assert.equal(readFileSync(sb.file, "utf8"), NO_LOG);
    assert.equal(readFileSync(sb.hist, "utf8"), THREE);
  }
});

test("fixture 17: the roadmap's own Change Log written newest-first (unset mode) → top insert in the roadmap", (t) => {
  const text = versioned(V_HEAD, [
    "| 2026-01-02 | 2 | b | Claude |",
    "| 2026-01-01 | 1 | a | Claude |",
  ]);
  const { real, sb } = bothWays(t, (tt) => sandbox(tt, text));
  assert.equal(real.out.version, "3");
  const { at, header } = landed(readFileSync(sb.file, "utf8"));
  assert.equal(at, header + 2);
});
