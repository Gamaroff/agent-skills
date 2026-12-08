/**
 * Layer-1 unit tests for the qa-next UAT registry tool (skills/qa-next/scripts/uat-status.mjs).
 *
 * The pure functions are tested on an inline registry; the CLI is exercised end-to-end against a
 * throwaway story corpus in a temp dir (init → author rows → coverage → next → set → accept → check),
 * because the rules the registry intro promises are only real if the CLI refuses what the intro
 * says it refuses.
 *
 * Run via: node --test evals/qa-next/unit/uat-status.test.mjs
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, execFile } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  rmSync,
  utimesSync,
  readdirSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.resolve(
  __dirname,
  "../../../skills/qa-next/scripts/uat-status.mjs",
);
const {
  parseRegistry,
  nextItem,
  checkRegistry,
  checkCoverage,
  scoreboard,
  storyIds,
  scanStories,
  surfaceKeyWarnings,
  specPaths,
  parseFindings,
  checkFindings,
  isOpenFinding,
  verifyResolution,
  listRunFiles,
  itemById,
  runPathFor,
  writeStateFile,
  STATE_FIELDS,
  STATE_PHASES,
  STATES,
  COLUMNS,
  BUG_LINK_RULE,
} = await import(TOOL);

const HEAD = `| # | Function | What it does | Entry | Stories | Items | Automated by | UAT | Last run | Notes / bug |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |`;
const RUN = "[2026-09-21-lan](runs/D.2/2026-09-21-lan.md)";
const REGISTRY = `
### A. Shell

${HEAD}
| A.1 | Open the site signed out | A visitor lands on Home. | / | 1.7.1 · 1.40.1 | A.1.1–A.1.3 | apps/portal/e2e/smoke/catalog.smoke.spec.ts | ${STATES.untested} |  |  |
| A.2 | Use the account menu | A signed-in user opens the menu. | / | [1.40.6](../prd/s.md) |  | manual only | ${STATES.na} |  | menu is chrome, accepted with A.1 |

### D. Score

${HEAD}
| D.1 | Play a game | A visitor plays in the sandboxed iframe. | /games/:slug | 1.7.5 | D.1.1–D.1.5 | apps/portal/e2e/smoke/play-score.smoke.spec.ts · apps/portal/src/x.spec.ts | ${STATES.accepted} | ${RUN} | accepted 2026-09-21 |
| D.2 | Submit a score | A game posts SCORE_SUBMIT. | /games/:slug | 1.7.5 · 1.31.1 | D.2.1–D.2.9 | \`apps/portal/e2e/smoke/play-score.smoke.spec.ts\` | ${STATES.fail} | ${RUN} | [bug.92.x](../bugs/bug.92.x.md) |
| D.3 | Theater mode | A player expands the frame. | /games/:slug | 1.31.2 |  |  | ${STATES.blocked} |  | flag off in test env |
| D.4 | See the leaderboard | A visitor reads the rail. | /games/:slug | 1.31.3 |  |  | ${STATES.untested} |  |  |
`;
const cfg = { storyNa: {}, uatSpecPattern: "^apps/portal/e2e/(smoke|uat)/" };
const story = (id, status = "accepted", surface = "D") => ({
  id,
  title: `Story ${id}`,
  path: `docs/prd/p/story.${id}.md`,
  status,
  surface,
});
const stories = [
  "1.7.1",
  "1.40.1",
  "1.40.6",
  "1.7.5",
  "1.31.1",
  "1.31.2",
  "1.31.3",
].map((id) => story(id));

test("parseRegistry is header-driven: cells are keyed by column name, the separator is skipped", () => {
  const { sections } = parseRegistry(REGISTRY);
  assert.deepEqual(
    sections.map((s) => s.letter),
    ["A", "D"],
  );
  assert.deepEqual(sections[0].columns, COLUMNS);
  assert.deepEqual(
    sections[1].rows.map((r) => r.id),
    ["D.1", "D.2", "D.3", "D.4"],
  );
  const d2 = sections[1].rows[1];
  assert.equal(d2.title, "Submit a score");
  assert.equal(d2.cells.Entry, "/games/:slug");
  assert.equal(d2.state, STATES.fail);
  assert.equal(d2.run, RUN);
  assert.equal(d2.cellCount, 10);
  // reordered + extra column still parses by name
  const reordered = parseRegistry(`### Z. Any

| UAT | # | Owner | Last run | Notes / bug |
| :--- | :--- | :--- | :--- | :--- |
| ${STATES.untested} | Z.1 | me |  |  |
`);
  const z = reordered.sections[0].rows[0];
  assert.equal(z.id, "Z.1");
  assert.equal(z.state, STATES.untested);
  assert.equal(z.cells.Owner, "me");
});

test("storyIds and specPaths read their cells", () => {
  assert.deepEqual(storyIds("[1.7.5](../x.md) · 1.31.1 · 1.7.5"), [
    "1.7.5",
    "1.31.1",
  ]);
  assert.deepEqual(storyIds(""), []);
  assert.deepEqual(
    specPaths("`apps/portal/e2e/smoke/a.spec.ts` · apps/portal/src/b.spec.ts"),
    ["apps/portal/e2e/smoke/a.spec.ts", "apps/portal/src/b.spec.ts"],
  );
  assert.deepEqual(specPaths("manual only"), []);
});

test("nextItem is the first ⬜ row in file order; blocked and n/a are skipped", () => {
  assert.equal(nextItem(parseRegistry(REGISTRY)).id, "A.1");
  const aDone = REGISTRY.replace(
    `| ${STATES.untested} |  |  |\n| A.2`,
    `| ${STATES.pass} | ${RUN} |  |\n| A.2`,
  );
  assert.equal(nextItem(parseRegistry(aDone)).id, "D.4", "skips ⏸ D.3");
  assert.equal(
    nextItem(parseRegistry(REGISTRY.replaceAll(STATES.untested, STATES.na))),
    null,
  );
});

test("checkRegistry: a clean registry has no errors and no warnings", () => {
  assert.deepEqual(checkRegistry(parseRegistry(REGISTRY), stories, cfg), {
    errors: [],
    warns: [],
  });
});

test("checkRegistry flags duplicate, wrong-section, ragged and malformed rows and a missing required column", () => {
  const t = parseRegistry(
    REGISTRY +
      `| D.4 | again | x | / |  |  |  | ${STATES.untested} |  |  |
| E.9 | wrong letter | x | / |  |  |  | ${STATES.untested} |  |  |
| D.5 | ragged | x | / |  |  | ${STATES.untested} |  |  |
| not-an-id | x | x | / |  |  |  | ${STATES.untested} |  |  |

### F. Bad header

| # | Function | Last run | Notes / bug |
| :--- | :--- | :--- | :--- |
| F.1 | no UAT column |  |  |
`,
  );
  const { errors } = checkRegistry(t, stories, cfg);
  assert.ok(errors.some((e) => e.startsWith("D.4: duplicate row")));
  assert.ok(errors.includes("E.9: row is under surface D"));
  assert.ok(errors.includes("D.5: 9 cells, header has 10"));
  assert.ok(
    errors.some((e) => e.startsWith('D: malformed row id "not-an-id"')),
  );
  assert.ok(errors.includes('F: header lacks the "UAT" column'));
});

test("checkRegistry: state rules — pass/fail/accepted need a run, fail needs a bug, na/blocked need a note; links must resolve", () => {
  const t = parseRegistry(
    REGISTRY.replace("[bug.92.x](../bugs/bug.92.x.md)", "see later")
      .replace("menu is chrome, accepted with A.1", "")
      .replace("flag off in test env", "")
      .replace(
        `| ${STATES.untested} |  |  |\n| A.2`,
        `| ${STATES.pass} |  |  |\n| A.2`,
      ),
  );
  const { errors } = checkRegistry(t, stories, cfg);
  assert.ok(errors.includes("A.1: pass requires a Last run link"));
  assert.ok(errors.includes("D.2: fail requires a bug link in Notes"));
  assert.ok(errors.includes("A.2: na requires a note saying why"));
  assert.ok(errors.includes("D.3: blocked requires a note saying why"));
  const missing = checkRegistry(
    parseRegistry(REGISTRY),
    stories,
    cfg,
    () => false,
  ).errors;
  assert.ok(
    missing.includes("D.1: run file not found: runs/D.2/2026-09-21-lan.md"),
  );
  assert.ok(missing.includes("D.2: bug file not found: ../bugs/bug.92.x.md"));
});

test("checkRegistry: Stories must name real stories; non-accepted ones and uncovered accepted ones warn", () => {
  const t = parseRegistry(
    REGISTRY.replace("| 1.7.5 · 1.31.1 |", "| 1.7.5 · 1.99.9 |"),
  );
  const { errors, warns } = checkRegistry(
    t,
    [
      ...stories.map((s) =>
        s.id === "1.31.3" ? { ...s, status: "draft" } : s,
      ),
      story("1.50.1"),
    ],
    cfg,
  );
  assert.ok(errors.includes("D.2: Stories names 1.99.9, which is not a story"));
  assert.ok(warns.includes("D.4: story 1.31.3 is draft, not accepted"));
  assert.ok(
    warns.includes(
      "1.50.1: accepted story is covered by no function — --coverage",
    ),
  );
  assert.ok(
    warns.includes(
      "1.31.1: accepted story is covered by no function — --coverage",
    ),
    "1.31.1 lost its only reference when D.2 was edited",
  );
});

test("checkCoverage: unmapped carries a suggested surface; storyNa and non-accepted are excluded; unknown ids listed", () => {
  const c = checkCoverage(
    parseRegistry(REGISTRY.replace("| 1.7.5 · 1.31.1 |", "| 1.7.5 · 1.99.9 |")),
    [
      ...stories,
      story("1.50.1", "accepted", "F"),
      story("1.50.2", "draft", "F"),
    ],
    { ...cfg, storyNa: { "1.31.1": "renamed away" } },
  );
  assert.deepEqual(
    c.unmapped.map((s) => [s.id, s.suggestedSurface]),
    [["1.50.1", "F"]],
    "1.31.1 is n/a, 1.50.2 is not accepted",
  );
  assert.deepEqual(c.unknown, ["1.99.9"]);
  assert.deepEqual(c.na, [{ id: "1.31.1", note: "renamed away" }]);
  assert.deepEqual(c.notAccepted, []);
});

test("scoreboard counts per surface and in total", () => {
  const { counts, total } = scoreboard(parseRegistry(REGISTRY));
  assert.equal(counts.A.na, 1);
  assert.equal(counts.A.untested, 1);
  assert.deepEqual(
    [counts.D.accepted, counts.D.fail, counts.D.blocked, counts.D.untested],
    [1, 1, 1, 1],
  );
  assert.equal(total.rows, 6);
});

// ---------- CLI end-to-end on a throwaway corpus ----------

// Every scratch directory this file creates is removed once its tests finish. corpus() and the
// one-off roots below have no test context to hang a cleanup on, and left 60 `qa-next-*`
// directories per `npm test` (task 231, obs #83).
const SCRATCH = new Set();
function scratchDir(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  SCRATCH.add(dir);
  return dir;
}
after(() => {
  for (const dir of SCRATCH) rmSync(dir, { recursive: true, force: true });
});

function corpus() {
  const root = scratchDir("qa-next-");
  const story = (prd, epic, n, status, extra = "") => {
    const dir = path.join(
      root,
      "docs/prd",
      prd,
      "epics",
      `epic.1.${epic}.e`,
      "stories",
      `story.1.${epic}.${n}.s`,
    );
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, `story.1.${epic}.${n}.s.md`),
      `---\ntitle: "Story 1.${epic}.${n}"\nstatus: ${status}\n${extra}---\n`,
    );
    // a sidecar that must NOT be read as a story
    writeFileSync(
      path.join(dir, `story.1.${epic}.${n}.qa.1.s.md`),
      `---\ntitle: sidecar\nstatus: accepted\n---\n`,
    );
  };
  story("prd.live", 7, 1, "accepted", "story_type: infra\n");
  story("prd.live", 7, 5, "accepted");
  story("prd.live", 31, 1, "accepted");
  story("prd.live", 31, 9, "draft");
  story("prd.legacy", 1, 1, "accepted");
  mkdirSync(path.join(root, "docs/qa"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/qa/uat-surfaces.json"),
    JSON.stringify({
      excludedPrds: ["prd.legacy"],
      defaultSurface: "Z",
      surfaces: [
        { letter: "A", title: "Shell" },
        { letter: "D", title: "Score" },
        { letter: "Z", title: "Unmapped" },
      ],
      epicSurface: { 1.7: "D", 1.31: "D" },
      storySurface: { "1.7.1": "A" },
      storyNa: { "1.7.1": "monorepo scaffolding — nothing observable" },
    }),
  );
  return root;
}

function run(root, ...args) {
  try {
    return {
      code: 0,
      out: execFileSync("node", [TOOL, "--root", root, ...args], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    };
  } catch (e) {
    return { code: e.status, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

const REG = (root) => path.join(root, "docs/qa/uat-registry.md");
// Rows go under their own section: after the separator row that follows `### <letter>.`.
function addRows(root, letter, rows) {
  const lines = readFileSync(REG(root), "utf8").split("\n");
  const head = lines.findIndex((l) => l.startsWith(`### ${letter}. `));
  const sep = lines.findIndex((l, i) => i > head && /^\| :---/.test(l));
  lines.splice(sep + 1, 0, ...rows.trimEnd().split("\n"));
  writeFileSync(REG(root), lines.join("\n"));
}
const D_ROWS = `| D.1 | Play a game | A visitor plays. | /games/:slug | 1.7.5 |  | apps/portal/e2e/smoke/play-score.smoke.spec.ts · apps/portal/src/x.spec.ts | ⬜ untested |  |  |
| D.2 | Submit a score | A game posts a score. | /games/:slug | 1.7.5 · 1.31.1 | D.2.1–D.2.3, S2 |  | ⬜ untested |  |  |
`;

test("CLI: init writes an empty skeleton per surface and refuses to overwrite; rows are authored by hand", () => {
  const root = corpus();
  const { code, out } = run(root, "--init");
  assert.equal(code, 0);
  assert.match(out, /3 empty surface sections/);
  const text = readFileSync(REG(root), "utf8");
  assert.match(
    text,
    /^### A\. Shell\n\n\| # \| Function \| What it does \| Entry \| Stories \| Items \| Automated by \| UAT \| Last run \| Notes \/ bug \|\n\| :--- /m,
  );
  assert.equal((text.match(/^### /gm) ?? []).length, 3);
  assert.ok(existsSync(path.join(root, "docs/qa/runs")), "runs/ is created");
  assert.equal(
    run(root, "--init").code,
    2,
    "refuses to overwrite without --force",
  );
  assert.equal(run(root, "--sync").code, 2, "--sync no longer exists");
  assert.match(run(root, "--sync").out, /unknown option --sync/);
  assert.equal(
    run(root, "--next").code,
    3,
    "an empty registry has nothing untested",
  );
});

test("CLI: coverage names accepted stories no function covers, honouring storyNa and excluded PRDs", () => {
  const root = corpus();
  run(root, "--init");
  let { code, out } = run(root, "--coverage");
  assert.equal(code, 0);
  assert.match(out, /^unmapped {3}1\.7\.5 {2}Story 1\.7\.5 {2}→ surface D$/m);
  assert.match(out, /^unmapped {3}1\.31\.1 /m);
  assert.doesNotMatch(
    out,
    /^unmapped +(1\.7\.1|1\.1\.1|1\.31\.9) /m,
    "n/a, excluded and draft stories are not unmapped",
  );
  assert.match(
    out,
    /^coverage: 2 accepted stories covered by no function · 1 n\/a · 0 referenced but not accepted · 0 unknown · 0 warning\(s\)$/m,
  );
  addRows(root, "D", D_ROWS);
  ({ code, out } = run(root, "--coverage", "--json"));
  assert.equal(code, 0);
  assert.deepEqual(JSON.parse(out).unmapped, []);
  assert.match(run(root).out, /^next: D\.1 — Play a game \(D\)$/m);
  assert.doesNotMatch(
    run(root).out,
    /^stories:/m,
    "scoreboard is silent when everything is covered",
  );
});

test("CLI: next resolves stories, filters UAT-lane specs and finds the checklists that hold the items", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  writeFileSync(
    path.join(root, "docs/qa/qa.d.score.md"),
    "# D\n\n## D.2 — Submit a score\n\n### D.2.1 Happy path\n\n- x\n",
  );
  writeFileSync(
    path.join(root, "docs/qa/qa.smoke.core.md"),
    "# S\n\n### S2 — Log in\n\n- x\n\n### S20 — other\n",
  );
  writeFileSync(
    path.join(root, "docs/qa/qa.a.shell.md"),
    "# A\n\n### A.1.1 Landing\n",
  );
  const d1 = JSON.parse(run(root, "--next", "--json").out);
  assert.equal(d1.id, "D.1");
  assert.equal(d1.function, "Play a game");
  assert.deepEqual(d1.stories, [
    {
      id: "1.7.5",
      title: "Story 1.7.5",
      path: "docs/prd/prd.live/epics/epic.1.7.e/stories/story.1.7.5.s/story.1.7.5.s.md",
      storyType: "",
    },
  ]);
  assert.deepEqual(d1.automatedBy, [
    "apps/portal/e2e/smoke/play-score.smoke.spec.ts",
    "apps/portal/src/x.spec.ts",
  ]);
  assert.deepEqual(
    d1.uatSpecs,
    ["apps/portal/e2e/smoke/play-score.smoke.spec.ts"],
    "only the UAT lane counts as lane evidence",
  );
  assert.deepEqual(d1.checklists, [], "D.1 has no items yet");
  run(root, "--set", "D.1", "na", "--note", "folded into D.2");
  const d2 = JSON.parse(run(root, "--next", "--json").out);
  assert.equal(d2.id, "D.2");
  assert.deepEqual(
    d2.stories.map((s) => s.id),
    ["1.7.5", "1.31.1"],
  );
  assert.deepEqual(d2.uatSpecs, []);
  assert.deepEqual(
    d2.checklists,
    ["docs/qa/qa.d.score.md", "docs/qa/qa.smoke.core.md"],
    "by function heading and by the S2 item; S20 is not S2",
  );
  const text = run(root, "--next").out;
  assert.match(text, /^next: D\.2 — Submit a score$/m);
  assert.match(
    text,
    /^ {2}checklists: docs\/qa\/qa\.d\.score\.md, docs\/qa\/qa\.smoke\.core\.md$/m,
  );
});

test("CLI: set → items → automated → accept round-trip; refusals are real; untouched rows are byte-identical", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  const d1Before = readFileSync(REG(root), "utf8")
    .split("\n")
    .find((l) => l.startsWith("| D.1 |"));
  assert.equal(
    run(root, "--accept", "D.2").code,
    2,
    "cannot accept an untested row",
  );
  assert.equal(run(root, "--set", "D.2", "na").code, 2, "n/a needs a note");
  assert.equal(run(root, "--set", "D.2", "pass").code, 2, "pass needs --run");
  assert.equal(
    run(root, "--set", "D.2", "fail", "--run", "runs/D.2/r.md").code,
    2,
    "fail needs --bug",
  );
  assert.equal(run(root, "--items", "D.2").code, 2, "--items needs a value");
  assert.equal(run(root, "--items", "D.2", "D.2.1–D.2.9").code, 0);
  assert.equal(
    run(root, "--automated", "D.2", "apps/portal/e2e/uat/D.2.uat.spec.ts").code,
    0,
  );
  assert.equal(
    run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r.md").code,
    0,
  );
  assert.equal(run(root, "--check").code, 1, "run file does not exist yet");
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.2/r.md"), "# run\n");
  assert.equal(run(root, "--check").code, 0, "a nested Last run link resolves");
  assert.equal(
    readFileSync(REG(root), "utf8")
      .split("\n")
      .find((l) => l.startsWith("| D.1 |")),
    d1Before,
    "the D.1 row is byte-identical after four writes to D.2",
  );
  assert.equal(run(root, "--accept", "D.2", "--note", "looks right").code, 0);
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(path.join(root, "docs/bugs/bug.1.x.md"), "# bug\n");
  assert.equal(
    run(
      root,
      "--set",
      "D.1",
      "fail",
      "--run",
      "runs/D.2/r.md",
      "--bug",
      "docs/bugs/bug.1.x.md",
    ).code,
    0,
  );
  assert.equal(run(root, "--check").code, 0);
  const text = readFileSync(REG(root), "utf8");
  assert.match(
    text,
    /^\| D\.2 \| Submit a score \| A game posts a score\. \| \/games\/:slug \| 1\.7\.5 · 1\.31\.1 \| D\.2\.1–D\.2\.9 \| apps\/portal\/e2e\/uat\/D\.2\.uat\.spec\.ts \| ✅ accepted \| \[r\]\(runs\/D\.2\/r\.md\) \| accepted \d{4}-\d{2}-\d{2} — looks right \|$/m,
  );
  assert.match(
    text,
    /^\| D\.1 \|.*\| ❌ fail \| \[r\]\(runs\/D\.2\/r\.md\) \| \[bug\.1\.x\]\(\.\.\/bugs\/bug\.1\.x\.md\) \|$/m,
  );
  assert.equal(run(root, "--next").code, 3, "nothing untested left");
  assert.equal(run(root, "--next", "--json").out.trim(), "null");
});

test("CLI: check reports a ragged hand-edited row and a Stories id with no story file", () => {
  const root = corpus();
  run(root, "--init");
  addRows(
    root,
    "D",
    "| D.1 | Play | x | / | 1.7.5 · 1.8.8 |  | ⬜ untested |  |  |\n",
  );
  const { code, out } = run(root, "--check");
  assert.equal(code, 1);
  assert.match(out, /\[ERROR\] D\.1: 9 cells, header has 10/);
  assert.match(
    out,
    /\[ERROR\] D\.1: Stories names 1\.8\.8, which is not a story/,
  );
  assert.match(
    out,
    /\[warn \] 1\.31\.1: accepted story is covered by no function/,
  );
});

test("CLI: a missing surfaces file is scaffolded from the template and the run stops", () => {
  const root = scratchDir("qa-next-");
  mkdirSync(path.join(root, "docs/prd"), { recursive: true });
  const { code, out } = run(root, "--init");
  assert.equal(code, 2);
  assert.match(out, /a template was written there/);
  assert.ok(existsSync(path.join(root, "docs/qa/uat-surfaces.json")));
});

// obs #57: only --init scaffolds. A read with no surfaces file used to write the template into the
// tree — found when `--check` was run from a repository root that keeps no UAT registry.
test("CLI: a missing surfaces file is refused, never scaffolded, by every command but --init", () => {
  const tree = (root) => {
    const out = [];
    const walk = (dir) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        out.push(path.relative(root, p));
        if (e.isDirectory()) walk(p);
      }
    };
    walk(root);
    return out.sort();
  };
  const commands = [
    ["--check"],
    ["--coverage"],
    ["--next"],
    ["--item", "D.1"],
    [],
  ];
  for (const withRegistry of [false, true]) {
    const root = scratchDir("qa-next-");
    mkdirSync(path.join(root, "docs/prd"), { recursive: true });
    if (withRegistry) {
      mkdirSync(path.dirname(REG(root)), { recursive: true });
      writeFileSync(REG(root), "# UAT registry\n");
    }
    const before = tree(root);
    for (const args of commands) {
      const label = `${args.join(" ") || "(scoreboard)"}, registry ${withRegistry ? "present" : "absent"}`;
      const { code, out } = run(root, ...args);
      assert.equal(code, 2, `${label}: ${out}`);
      assert.match(out, /uat-surfaces\.json not found — run --init/, label);
      assert.deepEqual(tree(root), before, `${label} wrote to the tree`);
    }
  }
});

// ---------- findings ----------

const RUN_FILE = `# UAT run — D.2

## Items

### D.2.1 Score

- **Result:** pass

## Verdict

All items passed.

## Findings

Prose before the table is ignored, as are the header and separator rows.

| # | Where | What was observed | Severity | Filed as |
| :--- | :--- | :--- | :--- | :--- |
| 1 | /health | body has no redis field | Minor | note |
| 2 | /u/nobody | 500 instead of 404 | Major | [bug.3.x](../../bugs/bug.3.x/bug.3.x.md) |

## After

| 9 | not | a finding | Trivial | note |
`;

test("parseFindings reads only the Findings table; a link becomes bug, anything else is a note", () => {
  const f = parseFindings(RUN_FILE);
  assert.deepEqual(
    f.map((x) => [x.n, x.where, x.severity, x.bug]),
    [
      [1, "/health", "Minor", null],
      [2, "/u/nobody", "Major", "../../bugs/bug.3.x/bug.3.x.md"],
    ],
    "the row under a later heading is not a finding",
  );
  assert.equal(f[0].what, "body has no redis field");
  assert.deepEqual(parseFindings("# run\n\n## Findings\n\n_None._\n"), []);
  assert.deepEqual(parseFindings("# run\n\n## Verdict\n\nok\n"), []);
});

test("checkFindings names a finding whose bug link does not resolve; open = note or non-closed bug", () => {
  const rows = [
    { run: "runs/a.md", n: 1, bug: null, bugStatus: null },
    { run: "runs/a.md", n: 2, bug: "../../bugs/b.md", bugStatus: "missing" },
    { run: "runs/b.md", n: 1, bug: "../../bugs/c.md", bugStatus: "closed" },
    { run: "runs/b.md", n: 2, bug: "../../bugs/d.md", bugStatus: "new" },
  ];
  assert.deepEqual(checkFindings(rows), [
    "runs/a.md finding 2: bug file not found: ../../bugs/b.md",
  ]);
  assert.deepEqual(rows.map(isOpenFinding), [true, true, false, true]);
});

test("CLI: --findings walks runs/<id>/ recursively, oldest first across directories; --check fails on a dangling bug link", () => {
  const root = corpus();
  run(root, "--init");
  const runs = path.join(root, "docs/qa/runs");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.closed.md"),
    "---\ntype: bug\nstatus: closed\n---\n",
  );
  writeFileSync(
    path.join(root, "docs/bugs/bug.2.open.md"),
    "---\ntype: bug\nstatus: new\n---\n",
  );
  const table = (rows) =>
    `# run\n\n## Findings\n\n| # | Where | What was observed | Severity | Filed as |\n| :--- | :--- | :--- | :--- | :--- |\n${rows.join("\n")}\n`;
  // D.2 is written first and sorts first by directory; the walk must still order by date.
  mkdirSync(path.join(runs, "D.2"), { recursive: true });
  mkdirSync(path.join(runs, "A.1"), { recursive: true });
  writeFileSync(
    path.join(runs, "D.2/2026-09-22-lan.md"),
    table([
      "| 1 | /play | toast fires twice | Minor | [bug.2.open](../../../bugs/bug.2.open.md) |",
    ]),
  );
  writeFileSync(
    path.join(runs, "A.1/2026-09-21-lan.md"),
    table([
      "| 1 | /health | no redis field | Minor | note |",
      "| 2 | /u/x | 500 | Major | [bug.1.closed](../../../bugs/bug.1.closed.md) |",
    ]),
  );
  writeFileSync(path.join(runs, "A.1/notes.txt"), "not a run file");
  writeFileSync(
    path.join(runs, "README.md"),
    "# runs\n\nno Findings section here\n",
  );
  assert.deepEqual(
    listRunFiles(runs),
    [
      "runs/A.1/2026-09-21-lan.md",
      "runs/D.2/2026-09-22-lan.md",
      "runs/README.md",
    ],
    "every .md at any depth, ordered by file name (date) before directory",
  );

  const open = JSON.parse(run(root, "--findings", "--json").out);
  assert.deepEqual(
    open.map((f) => [f.run, f.n, f.bugStatus]),
    [
      ["runs/A.1/2026-09-21-lan.md", 1, null],
      ["runs/D.2/2026-09-22-lan.md", 1, "new"],
    ],
    "the closed bug's finding is not open; runs are oldest first across directories",
  );
  assert.equal(
    JSON.parse(run(root, "--findings", "--all", "--json").out).length,
    3,
  );
  const text = run(root, "--findings").out;
  assert.match(
    text,
    /^runs\/A\.1\/2026-09-21-lan\.md\n {3}1 {2}Minor {4}\/health — no redis field {2}\[note\]$/m,
  );
  assert.match(text, /\[bug\.2\.open \(new\)\]/);
  assert.match(
    text,
    /^findings: 2 open \(1 unfiled, 1 in open bugs\) · 1 closed — --all to include them$/m,
  );
  assert.match(
    run(root).out,
    /^findings: 2 open — --findings to list them$/m,
    "the scoreboard surfaces the count",
  );
  assert.equal(run(root, "--check").code, 0, "no rows, links resolve");

  mkdirSync(path.join(runs, "D.3"), { recursive: true });
  writeFileSync(
    path.join(runs, "D.3/2026-09-23-lan.md"),
    table([
      "| 1 | /x | gone | Trivial | [bug.9.gone](../../../bugs/bug.9.gone.md) |",
    ]),
  );
  const check = run(root, "--check");
  assert.equal(check.code, 1);
  assert.match(
    check.out,
    /\[ERROR\] runs\/D\.3\/2026-09-23-lan\.md finding 1: bug file not found: \.\.\/\.\.\/\.\.\/bugs\/bug\.9\.gone\.md/,
  );
});

// ---------- task 141: targeting one named row, and re-running it ----------

test("itemById resolves any row whatever its state, attaching the section title; unknown ids are null", () => {
  const reg = parseRegistry(REGISTRY);
  assert.equal(itemById(reg, "D.3").title, "Theater mode");
  assert.equal(
    itemById(reg, "D.3").surfaceTitle,
    "Score",
    "the section carries the title, the row does not",
  );
  assert.equal(
    itemById(reg, "D.1").state,
    STATES.accepted,
    "a ✅ row resolves — the selector would never reach it",
  );
  assert.equal(itemById(reg, "Z.9"), null);
});

test("runPathFor: the day's first run is unsuffixed, then -02 … -10, zero-padded", () => {
  assert.equal(runPathFor([], "2026-09-22", "lan"), "2026-09-22-lan.md");
  const files = [];
  for (let i = 0; i < 10; i++)
    files.push(runPathFor(files, "2026-09-22", "lan"));
  assert.deepEqual(files.slice(0, 3), [
    "2026-09-22-lan.md",
    "2026-09-22-lan-02.md",
    "2026-09-22-lan-03.md",
  ]);
  assert.equal(
    files[9],
    "2026-09-22-lan-10.md",
    "padded, so -10 sorts after -02",
  );
  assert.equal(new Set(files).size, 10, "every path is distinct");
  assert.equal(
    runPathFor(["2026-09-22-lan.md"], "2026-09-22", "ci"),
    "2026-09-22-ci.md",
    "a different env label is a different sequence",
  );
  assert.equal(
    runPathFor(["runs/D.2/2026-09-22-lan.md"], "2026-09-22", "lan"),
    "2026-09-22-lan-02.md",
    "existing entries are compared by basename, so full paths work too",
  );
  // An env label ending in -NN would be indistinguishable from a run sequence, so seqKey would
  // sort run 1 last again — the inversion the sort key exists to remove. Refused at write time,
  // because at read time nothing knows the env.
  assert.throws(
    () => runPathFor([], "2026-09-22", "ci-02"),
    /may not end in -NN/,
    "an ambiguous env label is refused rather than written",
  );
  assert.equal(
    runPathFor([], "2026-09-22", "ci-2"),
    "2026-09-22-ci-2.md",
    "one digit is not a sequence — only the two-digit form is ambiguous",
  );
});

test("CLI: --run-path refuses an env label that would be read as a run sequence", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  const { code, out } = run(root, "--run-path", "D.2", "--env", "ci-02");
  assert.equal(code, 2, "a usage error, not a written file");
  assert.match(out, /an env label may not end in -NN/);
  // A refusal that has already created the directory is a refusal the caller cannot trust — and
  // asserting the exit code alone would not have noticed: the first version of this fix validated
  // AFTER mkdirSync and passed every assertion above.
  assert.equal(
    existsSync(path.join(root, "docs/qa/runs/D.2")),
    false,
    "a refused --run-path writes nothing at all",
  );
  assert.equal(
    run(root, "--run-path", "D.2", "--env", "ci").code,
    0,
    "the ordinary label is unaffected",
  );
});

test("listRunFiles puts the day's unsuffixed first run BEFORE its sequenced re-runs", () => {
  // The assertion the whole sequencing scheme rests on. A plain basename sort fails it: "." sorts
  // after "-", so ["…-lan.md","…-lan-02.md"].sort() yields ["…-lan-02.md","…-lan.md"] and the
  // day's FIRST run reads as its last. The ordering test above at "CLI: --findings walks runs/…"
  // uses two DIFFERENT dates and passes either way — it is not cover for this case.
  const root = scratchDir("qa-next-runs-");
  const runs = path.join(root, "runs");
  mkdirSync(path.join(runs, "D.2"), { recursive: true });
  for (const name of [
    "2026-09-22-lan-10.md",
    "2026-09-22-lan-02.md",
    "2026-09-22-lan.md",
    "2026-09-23-lan.md",
  ])
    writeFileSync(path.join(runs, "D.2", name), "# run\n");
  assert.deepEqual(
    listRunFiles(runs).map((p) => path.basename(p)),
    [
      "2026-09-22-lan.md",
      "2026-09-22-lan-02.md",
      "2026-09-22-lan-10.md",
      "2026-09-23-lan.md",
    ],
    "chronological across the mixed set [plain, -02, -10] and into the next day",
  );
});

test("CLI: --item describes a named row exactly as --next describes it, and reaches rows --next never would", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  const viaNext = JSON.parse(run(root, "--next", "--json").out);
  const viaItem = JSON.parse(run(root, "--item", "D.1", "--json").out);
  assert.equal(viaNext.id, "D.1");
  assert.deepEqual(
    viaItem,
    viaNext,
    "field-identical — this is what pins the single describeRow; a source grep would not",
  );
  assert.deepEqual(
    JSON.parse(run(root, "--item", "d.1", "--json").out),
    viaNext,
    "a lowercase id resolves",
  );
  assert.deepEqual(
    [
      viaItem.state,
      viaItem.lastRun,
      viaItem.priorRuns,
      viaItem.notes,
      viaItem.bug,
    ],
    ["untested", null, [], "", null],
    "the re-run fields on a function that has never run",
  );

  // Take D.1 out of ⬜ so --next can no longer reach it, then resolve it by id.
  mkdirSync(path.join(root, "docs/qa/runs/D.1"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/qa/runs/D.1/2026-09-20-lan.md"),
    "# run\n",
  );
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.7.x.md"),
    "---\nstatus: new\n---\n",
  );
  assert.equal(
    run(
      root,
      "--set",
      "D.1",
      "fail",
      "--run",
      "runs/D.1/2026-09-20-lan.md",
      "--bug",
      "docs/bugs/bug.7.x.md",
    ).code,
    0,
  );
  assert.equal(
    JSON.parse(run(root, "--next", "--json").out).id,
    "D.2",
    "the selector has moved on",
  );
  const failed = JSON.parse(run(root, "--item", "D.1", "--json").out);
  assert.equal(failed.state, "fail");
  assert.equal(failed.lastRun, "runs/D.1/2026-09-20-lan.md");
  assert.deepEqual(failed.priorRuns, ["runs/D.1/2026-09-20-lan.md"]);
  assert.equal(
    failed.bug,
    "docs/bugs/bug.7.x.md",
    "the bug link is parsed with checkRegistry's own regex, so Step 4 need not re-parse the registry",
  );
  assert.match(run(root, "--item", "D.1").out, /^item: D\.1 — Play a game$/m);
});

test("CLI: --item on an unknown id exits 4 and leaves the registry byte-identical", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  const before = readFileSync(REG(root), "utf8");
  const { code, out } = run(root, "--item", "Z.9");
  assert.equal(
    code,
    4,
    "4 is 'no such row', distinct from the usage family's 2",
  );
  assert.match(out, /Z\.9: no registry row/);
  assert.equal(run(root, "--item", "Z.9", "--json").code, 4);
  assert.equal(readFileSync(REG(root), "utf8"), before, "nothing was written");
});

test("CLI: --run-path returns the next free run file and creates its directory; an unknown id exits 4", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  const first = run(root, "--run-path", "D.2", "--env", "lan");
  assert.equal(first.code, 0);
  const p1 = first.out.trim();
  assert.match(p1, /^runs\/D\.2\/\d{4}-\d{2}-\d{2}-lan\.md$/);
  assert.ok(
    existsSync(path.join(root, "docs/qa/runs/D.2")),
    "the function's directory is created",
  );
  writeFileSync(path.join(root, "docs/qa", p1), "# run\n");
  const p2 = run(root, "--run-path", "d.2", "--env", "lan").out.trim();
  assert.match(
    p2,
    /-lan-02\.md$/,
    "a lowercase id resolves, and the day's second run is sequenced",
  );
  assert.notEqual(
    p1,
    p2,
    "a same-day re-run never returns the path already on disk",
  );
  assert.match(
    run(root, "--run-path", "D.2").out.trim(),
    /-local\.md$/,
    "--env defaults to local",
  );
  assert.equal(run(root, "--run-path", "Z.9").code, 4);
});

test("CLI: only a fail moves an ✅ accepted row — pass, blocked and n/a keep it and update Last run", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  for (const n of ["r1", "r2", "r3"])
    writeFileSync(path.join(root, `docs/qa/runs/D.2/${n}.md`), "# run\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.x.md"),
    "---\nstatus: new\n---\n",
  );
  const state = () =>
    readFileSync(REG(root), "utf8")
      .split("\n")
      .find((l) => l.startsWith("| D.2 |"))
      .split("|")
      .map((c) => c.trim());

  run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r1.md");
  assert.equal(run(root, "--accept", "D.2", "--note", "looks right").code, 0);
  assert.equal(state()[8], STATES.accepted);
  const acceptedNote = state()[10];
  assert.match(acceptedNote, /^accepted \d{4}-\d{2}-\d{2} — looks right$/);

  // pass on ✅ — kept, Last run updated, and the tool SAYS it took that branch.
  const passed = run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r2.md");
  assert.equal(passed.code, 0);
  assert.match(passed.out, /^D\.2: ✅ accepted \(kept\) · \[r2\]/m);
  assert.equal(
    state()[8],
    STATES.accepted,
    "the owner's sign-off survives a machine re-pass",
  );
  assert.equal(state()[9], "[r2](runs/D.2/r2.md)");
  assert.equal(state()[10], acceptedNote, "and so does its provenance");
  assert.equal(run(root, "--check").code, 0);

  // blocked and n/a on ✅ — the rule is over the verdict set, not over "pass". These two MANDATE
  // --note, so a guard that REFUSED --note here made them impossible against an accepted row,
  // which SKILL.md and the README both say is allowed. The kept path appends instead: the verdict
  // gets its say and the sign-off survives.
  for (const verdict of ["blocked", "na"]) {
    const r = run(root, "--set", "D.2", verdict, "--note", `env: ${verdict}`);
    assert.equal(r.code, 0, `${verdict} is legitimate against an accepted row`);
    assert.match(r.out, /✅ accepted \(kept\)/);
    assert.equal(state()[8], STATES.accepted);
    assert.ok(
      state()[10].startsWith(acceptedNote),
      `the owner's sign-off survives a ${verdict} re-run — appended to, never replaced`,
    );
    assert.match(
      state()[10],
      new RegExp(`env: ${verdict}$`),
      "and the verdict's note is there too",
    );
  }
  assert.equal(run(root, "--check").code, 0);

  // THE DOOR THE ENUMERATION MISSED. --bug also writes that cell, took the kept branch, and
  // replaced the sign-off with a bug link while --check stayed green. Under the append rule no
  // flag can reopen it, so this leg is the property test for every future one.
  const withBug = run(
    root,
    "--set",
    "D.2",
    "pass",
    "--run",
    "runs/D.2/r1.md",
    "--bug",
    "docs/bugs/bug.1.x.md",
  );
  assert.equal(withBug.code, 0);
  assert.match(withBug.out, /✅ accepted \(kept\)/);
  assert.ok(
    state()[10].startsWith(acceptedNote),
    "--bug appends to the sign-off rather than replacing it",
  );
  assert.match(state()[10], /bug\.1\.x/);
  assert.equal(run(root, "--check").code, 0);

  // untested — the DEMOTION, not a verdict. It must move the row: it is the documented way to
  // take an owner's ✅ back, and keeping ✅ for it left an accepted row whose Last run had been
  // cleared by the untested block below, which --check rejects (TASK-141-BUG-1). This is the leg
  // the original group never sent, which is why all ten mutations went red and none caught it.
  const demoted = run(root, "--set", "D.2", "untested", "--note", "reopening");
  assert.equal(demoted.code, 0);
  assert.doesNotMatch(
    demoted.out,
    /\(kept\)/,
    "untested is the demotion — it is never kept",
  );
  assert.equal(state()[8], STATES.untested);
  assert.equal(state()[9], "", "untested clears Last run, as it always has");
  assert.equal(state()[10], "reopening");
  assert.equal(
    run(root, "--check").code,
    0,
    "an ⬜ row needs no run link — the registry is valid after the documented demotion",
  );
  assert.equal(
    JSON.parse(run(root, "--item", "D.2", "--json").out).state,
    "untested",
    "and the demoted row is back in the selector's queue (D.1 still shadows it in file order, which is why this asserts the row's state rather than --next)",
  );

  // Put it back to ✅ for the fail leg below.
  run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r1.md");
  run(root, "--accept", "D.2", "--note", "re-accepted");

  // fail — the one verdict that moves it, from ✅ directly.
  const failed = run(
    root,
    "--set",
    "D.2",
    "fail",
    "--run",
    "runs/D.2/r3.md",
    "--bug",
    "docs/bugs/bug.1.x.md",
  );
  assert.equal(failed.code, 0);
  assert.doesNotMatch(failed.out, /\(kept\)/);
  assert.equal(state()[8], STATES.fail);
  assert.equal(run(root, "--check").code, 0);

  // and a non-accepted row is untouched by the rule: pass still writes 🟡.
  run(root, "--set", "D.1", "pass", "--run", "runs/D.2/r1.md");
  assert.equal(
    readFileSync(REG(root), "utf8")
      .split("\n")
      .find((l) => l.startsWith("| D.1 |"))
      .split("|")
      .map((c) => c.trim())[8],
    STATES.pass,
  );
});

test("CLI: --clear-note empties Notes / bug, and is refused where clearing would lose something", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  for (const n of ["r1", "r2"])
    writeFileSync(path.join(root, `docs/qa/runs/D.2/${n}.md`), "# run\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.x.md"),
    "---\nstatus: new\n---\n",
  );
  const notes = (id) =>
    readFileSync(REG(root), "utf8")
      .split("\n")
      .find((l) => l.startsWith(`| ${id} |`))
      .split("|")
      .map((c) => c.trim())[10];

  run(
    root,
    "--set",
    "D.2",
    "fail",
    "--run",
    "runs/D.2/r1.md",
    "--bug",
    "docs/bugs/bug.1.x.md",
  );
  assert.match(notes("D.2"), /^\[bug\.1\.x\]/);
  assert.equal(
    run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r2.md", "--clear-note")
      .code,
    0,
  );
  assert.equal(
    notes("D.2"),
    "",
    "a 🟡 that follows a ❌ carries no stale bug link",
  );
  assert.equal(run(root, "--check").code, 0);

  const bad = run(
    root,
    "--set",
    "D.2",
    "pass",
    "--run",
    "runs/D.2/r2.md",
    "--clear-note",
    "--note",
    "x",
  );
  assert.equal(bad.code, 2);
  assert.match(bad.out, /--clear-note cannot be combined with --note or --bug/);
  assert.equal(
    run(
      root,
      "--set",
      "D.2",
      "fail",
      "--run",
      "runs/D.2/r2.md",
      "--bug",
      "docs/bugs/bug.1.x.md",
      "--clear-note",
    ).code,
    2,
    "--clear-note beside --bug is refused, which is why the fail row of the note table says --bug",
  );

  // On an accepted row the note cell holds the owner's sign-off, and --check imposes no note
  // requirement there — so the refusal has to live in cmdSet or the loss would be silent.
  run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r1.md");
  run(root, "--accept", "D.2", "--note", "signed off");
  const signOff = notes("D.2");
  const refused = run(
    root,
    "--set",
    "D.2",
    "pass",
    "--run",
    "runs/D.2/r2.md",
    "--clear-note",
  );
  assert.equal(refused.code, 2);
  assert.match(
    refused.out,
    /--clear-note cannot empty an accepted row's sign-off note/,
    "clearing is the one operation append cannot express, so it stays refused",
  );
  assert.equal(notes("D.2"), signOff, "byte-identical — nothing was written");
  assert.equal(run(root, "--check").code, 0);
});

test("CLI: --item → --run-path → --set → --check composes, and a same-day re-run keeps the first run's findings", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.2.open.md"),
    "---\nstatus: new\n---\n",
  );
  const finding = (n, what) =>
    `# run\n\n## Findings\n\n| # | Where | What was observed | Severity | Filed as |\n| :--- | :--- | :--- | :--- | :--- |\n| ${n} | /g | ${what} | Minor | [bug.2.open](../../../bugs/bug.2.open.md) |\n`;

  const id = JSON.parse(run(root, "--item", "D.2", "--json").out).id;
  const first = run(root, "--run-path", id, "--env", "lan").out.trim();
  writeFileSync(
    path.join(root, "docs/qa", first),
    finding(1, "toast fires twice"),
  );
  assert.equal(run(root, "--set", id, "pass", "--run", first).code, 0);
  assert.equal(run(root, "--check").code, 0);

  const second = run(root, "--run-path", id, "--env", "lan").out.trim();
  assert.notEqual(
    second,
    first,
    "the same day, the same env — a different file",
  );
  writeFileSync(
    path.join(root, "docs/qa", second),
    finding(1, "still fires twice"),
  );
  assert.equal(
    run(root, "--set", id, "pass", "--run", second, "--clear-note").code,
    0,
  );
  assert.equal(run(root, "--check").code, 0);

  const findings = JSON.parse(run(root, "--findings", "--json").out);
  assert.deepEqual(
    findings.map((f) => [f.run, f.what]),
    [
      [first, "toast fires twice"],
      [second, "still fires twice"],
    ],
    "both runs' findings survive, oldest first — the first run was not overwritten",
  );
  const payload = JSON.parse(run(root, "--item", id, "--json").out);
  assert.deepEqual(
    payload.priorRuns,
    [first, second],
    "and priorRuns cites both, in order",
  );
  assert.equal(payload.lastRun, second);
});

test("CLI: the commands task 141 does not touch keep their arguments, output and exit codes", () => {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  assert.equal(
    run(root, "--accept", "D.2").code,
    2,
    "--accept still refuses a non-🟡",
  );
  assert.equal(
    run(root, "--set", "D.2", "accepted").code,
    2,
    "--set still refuses accepted",
  );
  assert.equal(
    run(root, "--set", "D.2", "pass").code,
    2,
    "pass still needs --run",
  );
  assert.equal(run(root, "--check").code, 0);
  assert.equal(run(root, "--coverage").code, 0);
  assert.equal(run(root, "--findings").code, 0);
  assert.equal(
    run(root, "--item").code,
    2,
    "a bare --item is a USAGE error — 'you named no row' is not 'you named a row that is not there', and Step 1 maps exit 4 to STOP unknown-item",
  );
  assert.equal(
    run(root, "--item", "--json").code,
    2,
    "and a flag-shaped value is not an id either",
  );
  assert.equal(run(root, "--run-path").code, 2, "same for --run-path");
  assert.equal(
    run(root, "--clear-note").code,
    0,
    "--clear-note alone is not a command",
  );
  run(root, "--set", "D.1", "na", "--note", "x");
  run(root, "--set", "D.2", "na", "--note", "x");
  assert.equal(
    run(root, "--next").code,
    3,
    "--next still exits 3 when nothing is untested",
  );
  assert.equal(run(root, "--next", "--json").out.trim(), "null");
});

test("the run template and SKILL.md state ONE evidence path (TASK-141-BUG-2)", () => {
  // The skill argues the rule; the template is what the agent fills in. Two authored statements of
  // one path is the enumeration class, and this pair had already drifted: SKILL.md Step 3 moved to
  // the run-file basename so a same-day re-run cannot overwrite the first run's screenshots, while
  // the template still named `<date>-<env>/` — the colliding path the change set exists to remove.
  // A prose fix nothing enforces drifts again, so the agreement is asserted rather than trusted.
  const skillDir = path.resolve(__dirname, "../../../skills/qa-next");
  const skill = readFileSync(path.join(skillDir, "SKILL.md"), "utf8");
  const template = readFileSync(
    path.join(skillDir, "assets", "run.template.md"),
    "utf8",
  );
  const EVIDENCE_DIR = /\.claude\/state\/qa-next\/<id>\/([^/\s`}]+)\//g;

  const seg = (text) => [...text.matchAll(EVIDENCE_DIR)].map((m) => m[1]);
  const inSkill = seg(skill);
  const inTemplate = seg(template);

  // Non-vacuity floor: a regex that matches nothing would make this test pass on exactly the
  // defect it was written for — "found nothing" and "could not look" must not be one result.
  assert.ok(
    inSkill.length >= 1,
    "SKILL.md must name the evidence directory at least once — if this fails the matcher is broken, not the docs",
  );
  assert.ok(
    inTemplate.length >= 2,
    "the template names it on both its Report and Evidence lines",
  );
  assert.deepEqual(
    [...new Set([...inSkill, ...inTemplate])],
    ["<run-file-basename>"],
    "every statement of the evidence directory, in both files, is the run-file basename",
  );
});

test("every command that takes a row id accepts it case-insensitively (TASK-141-BUG-6)", () => {
  // The POPULATION, enumerated. `normaliseId` was added to --item and --run-path, the two commands
  // this task introduced, and the four that already took an id kept comparing raw — each site
  // correct alone, the set never listed. A run carrying the owner's spelling resolved and computed
  // a run path, then failed at --set: the RECORDING step, after the function had been exercised.
  // Sampling two of six is what let that through, so this test names all six.
  const ID_TAKING_COMMANDS = [
    { label: "--item", argv: (id) => ["--item", id, "--json"] },
    { label: "--run-path", argv: (id) => ["--run-path", id, "--env", "lan"] },
    {
      label: "--set",
      argv: (id) => ["--set", id, "pass", "--run", "runs/D.2/r1.md"],
    },
    { label: "--items", argv: (id) => ["--items", id, "D.2.1"] },
    { label: "--automated", argv: (id) => ["--automated", id, "a/b.spec.ts"] },
    { label: "--accept", argv: (id) => ["--accept", id] },
  ];

  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.2/r1.md"), "# run\n");

  const rejected = [];
  for (const { label, argv } of ID_TAKING_COMMANDS) {
    const { code, out } = run(root, ...argv("d.2"));
    if (code !== 0 || /no registry row/.test(out))
      rejected.push(`${label} (${code})`);
  }
  assert.deepEqual(
    rejected,
    [],
    "every id-taking command must accept the lowercase id the Arguments table promises",
  );
  // Non-vacuity: the loop above is only evidence if it actually ran every command.
  assert.equal(ID_TAKING_COMMANDS.length, 6);
});

test("a missing id is a usage error on every id-taking command, not a missing row (TASK-141-CR3-4)", () => {
  // The same population as the case-insensitivity test, asserted for the other boundary property.
  // `requireIdValue` was applied to the two readers only, so `--accept` with no id produced the
  // subjectless `uat-status: : no registry row` and `--accept --force` reported
  // `--FORCE: no registry row` — a flag read as an id. Enumerating the population is what closes it.
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  const bare = [
    ["--item"],
    ["--run-path"],
    ["--set"],
    ["--items"],
    ["--automated"],
    ["--accept"],
    ["--accept", "--force"],
  ];
  const wrong = [];
  for (const argv of bare) {
    const { code, out } = run(root, ...argv);
    if (code !== 2 || /no registry row/.test(out))
      wrong.push(`${argv.join(" ")} (${code})`);
  }
  assert.deepEqual(
    wrong,
    [],
    "a missing or flag-shaped id is exit 2 everywhere — 'you named no row' is never 'no such row'",
  );
  assert.equal(bare.length, 7);
});

test("a pipe in a note survives the render/parse round-trip (TASK-141-BUG-9)", () => {
  // renderRow and splitCells were written for each other and never met: splitCells has honoured
  // `\|` through a (?<!\\) lookbehind all along, and renderRow emitted the raw character. A pipe
  // in a --note therefore split the row, and --check reported a cell-count error that /qa-next
  // Step 0 treats as HALT `registry-invalid`. On a kept ✅ that became unrepairable in-tool.
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.2/r1.md"), "# run\n");

  assert.equal(
    run(root, "--set", "D.2", "blocked", "--note", "env a | b is down").code,
    0,
  );
  assert.equal(
    run(root, "--check").code,
    0,
    "the row still has its header's cell count — a pipe no longer splits it",
  );
  const payload = JSON.parse(run(root, "--item", "D.2", "--json").out);
  assert.equal(payload.state, "blocked");
  assert.match(
    readFileSync(REG(root), "utf8"),
    /env a \\\| b is down/,
    "the pipe is stored escaped, which is what splitCells reads back",
  );
});

test("the NEWEST bug link wins on an appended note cell (TASK-141-BUG-10)", () => {
  // The append rule makes Notes / bug multi-valued on a kept ✅ — `--bug` is not refused there, it
  // appends — and SKILL.md Step 4 re-links "the open bug" from this field, so the FIRST match is
  // the superseded one. (An earlier draft of this test used --clear-note between the two bugs and
  // proved nothing: the clear wiped the cell, so it never held both. The cell only accumulates on
  // the kept path, which is the path the rule created.)
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.2/r1.md"), "# run\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  for (const n of ["bug.1.old", "bug.7.new"])
    writeFileSync(
      path.join(root, `docs/bugs/${n}.md`),
      "---\nstatus: new\n---\n",
    );

  run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r1.md");
  run(root, "--accept", "D.2", "--note", "signed off");
  run(
    root,
    "--set",
    "D.2",
    "pass",
    "--run",
    "runs/D.2/r1.md",
    "--bug",
    "docs/bugs/bug.1.old.md",
  );
  run(
    root,
    "--set",
    "D.2",
    "pass",
    "--run",
    "runs/D.2/r1.md",
    "--bug",
    "docs/bugs/bug.7.new.md",
  );

  const notes = readFileSync(REG(root), "utf8")
    .split("\n")
    .find((l) => l.startsWith("| D.2 |"))
    .split("|")
    .map((c) => c.trim())[10];
  assert.match(
    notes,
    /bug\.1\.old/,
    "the cell really does hold both — otherwise this proves nothing",
  );
  assert.match(notes, /bug\.7\.new/);

  const payload = JSON.parse(run(root, "--item", "D.2", "--json").out);
  assert.equal(
    payload.bug,
    "docs/bugs/bug.7.new.md",
    "the most recent bug link, not the first one in the cell",
  );
  assert.equal(run(root, "--check").code, 0);
});

test("the append never drops a note, and repetition is the accepted cost (TASK-141-CR4-3)", () => {
  // Duplicate suppression was removed after three formulations each dropped a genuinely new note:
  // ` · ` is the registry's separator AND legal inside one, so no comparison can tell a tail
  // SEGMENT from a compound note's tail. This test pins the trade that was chosen instead — never
  // lose a note — so that a future attempt to re-add suppression has to face it.
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.2/r1.md"), "# run\n");
  const notes = () =>
    readFileSync(REG(root), "utf8")
      .split("\n")
      .find((l) => l.startsWith("| D.2 |"))
      .split("|")
      .map((c) => c.trim())[10];

  run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r1.md");
  run(root, "--accept", "D.2", "--note", "signed off");

  // The ambiguous case, which every suppression rule got wrong in one direction or the other.
  run(root, "--set", "D.2", "blocked", "--note", "spec a · spec b");
  run(root, "--set", "D.2", "blocked", "--note", "spec b");
  assert.match(
    notes(),
    /spec a · spec b · spec b$/,
    "the atomic note is kept even though a compound note's tail reads the same — losing it would be silent data loss",
  );

  // The accepted cost, asserted so it is a documented property rather than a surprise.
  for (let i = 0; i < 3; i++)
    run(root, "--set", "D.2", "blocked", "--note", "no credential");
  assert.equal(
    (notes().match(/no credential/g) ?? []).length,
    3,
    "an identical reason repeats — noise a reader can see, chosen over a rule that silently drops",
  );

  // A blank note is still nothing, and never leaves a dangling separator.
  const before = notes();
  run(root, "--set", "D.2", "blocked", "--note", "   ");
  assert.equal(
    notes(),
    before,
    "a whitespace-only note leaves the cell untouched",
  );
  assert.doesNotMatch(notes(), /·\s*$/);
  assert.equal(run(root, "--check").code, 0);
  assert.ok(
    notes().startsWith("accepted"),
    "and the owner's sign-off is still first",
  );
});

test("every state in STATES is classified by each of cmdSet's three rules (TASK-141-CR4-4)", () => {
  // The append rule replaced an enumeration of FLAGS with an enumeration of STATES. This is the
  // forcing function for the second one: the population is Object.keys(STATES), listed once, and a
  // seventh state fails here until all three questions are answered for it AND asserted against the
  // tool. An earlier version probed the tool only when a requirement was TRUE and discarded the
  // moves-accepted column entirely — so a state classified [false, false, false], the exact default
  // the finding was raised about, passed having executed no assertion at all.
  const RULES = {
    // state → { movesAccepted, needsRun, needsNote }
    untested: { movesAccepted: true, needsRun: false, needsNote: false },
    pass: { movesAccepted: false, needsRun: true, needsNote: false },
    fail: { movesAccepted: true, needsRun: true, needsNote: false },
    blocked: { movesAccepted: false, needsRun: false, needsNote: true },
    na: { movesAccepted: false, needsRun: false, needsNote: true },
    accepted: null, // --set refuses it outright; --accept owns this transition
  };
  assert.deepEqual(
    Object.keys(STATES).sort(),
    Object.keys(RULES).sort(),
    "a state was added to STATES without answering the three cmdSet rules for it",
  );

  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.2/r1.md"), "# run\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.x.md"),
    "---\nstatus: new\n---\n",
  );

  assert.equal(
    run(root, "--set", "D.2", "accepted").code,
    2,
    "--set refuses accepted",
  );

  const accept = () => {
    run(root, "--set", "D.2", "untested", "--note", "reset");
    run(root, "--set", "D.2", "pass", "--run", "runs/D.2/r1.md");
    run(root, "--accept", "D.2", "--note", "signed off");
  };
  const stateCell = () =>
    readFileSync(REG(root), "utf8")
      .split("\n")
      .find((l) => l.startsWith("| D.2 |"))
      .split("|")
      .map((c) => c.trim())[8];

  let asserted = 0;
  for (const [state, rule] of Object.entries(RULES)) {
    if (!rule) continue;
    const { movesAccepted, needsRun, needsNote } = rule;

    // BOTH polarities — a `false` is a claim too, and asserting only the `true`s is how a
    // [false,false,false] state slips through having been tested for nothing.
    const bare = run(root, "--set", "D.2", state);
    if (needsRun || needsNote) {
      assert.equal(
        bare.code,
        2,
        `${state} must refuse a call without its required flag`,
      );
    } else {
      assert.equal(bare.code, 0, `${state} requires neither --run nor --note`);
    }
    asserted++;

    // The moves-accepted column, asserted rather than tabulated.
    accept();
    const args =
      state === "fail"
        ? [
            "--set",
            "D.2",
            "fail",
            "--run",
            "runs/D.2/r1.md",
            "--bug",
            "docs/bugs/bug.1.x.md",
          ]
        : needsRun
          ? ["--set", "D.2", state, "--run", "runs/D.2/r1.md"]
          : needsNote
            ? ["--set", "D.2", state, "--note", `probe ${state}`]
            : ["--set", "D.2", state, "--note", `probe ${state}`];
    assert.equal(
      run(root, ...args).code,
      0,
      `${state} against an accepted row should succeed`,
    );
    assert.equal(
      stateCell() !== STATES.accepted,
      movesAccepted,
      `${state}: movesAccepted is tabulated as ${movesAccepted} — the tool disagrees`,
    );
    asserted++;
  }
  // The floor is DERIVED, not a literal: it still catches a `continue` that skips a state, but a
  // sixth state added to both STATES and RULES — the correct extension this test exists to force —
  // must not red here with a message pointing at the wrong thing.
  assert.equal(
    asserted,
    Object.values(RULES).filter(Boolean).length * 2,
    "every classified state contributed both of its assertions against the tool",
  );
  assert.equal(run(root, "--check").code, 0);
});

test("render and parse are inverses — a pipe does not accumulate backslashes (TASK-141-BUG-11)", () => {
  // renderRow escapes `|`; splitCells must unescape it. Without the unescape every --set
  // re-escaped an already-escaped pipe, so a hand-authored `a \| b` gained one backslash per
  // rewrite, --check stayed green throughout, and --item --json handed the backslashes to the
  // skill. The assertion is idempotence of the WHOLE round trip, which is the property the two
  // functions have to hold jointly — asserting either one alone would have missed it.
  const root = corpus();
  run(root, "--init");
  addRows(
    root,
    "D",
    "| D.9 | Submit a \\| b | It posts a \\| b. | /g | 1.7.5 |  |  | ⬜ untested |  |  |\n",
  );
  mkdirSync(path.join(root, "docs/qa/runs/D.9"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.9/r1.md"), "# run\n");

  const rowOf = () =>
    readFileSync(REG(root), "utf8")
      .split("\n")
      .find((l) => l.startsWith("| D.9 |"));

  run(root, "--set", "D.9", "blocked", "--note", "first");
  const afterFirst = rowOf();
  for (let i = 0; i < 5; i++)
    run(root, "--set", "D.9", "blocked", "--note", `n${i}`);
  const afterMany = rowOf();

  const fnCell = (row) => row.split(/(?<!\\)\|/).map((c) => c.trim())[2];
  assert.equal(
    fnCell(afterMany),
    fnCell(afterFirst),
    "the Function cell is byte-identical after five further rewrites — no backslash growth",
  );
  assert.match(
    fnCell(afterFirst),
    /^Submit a \\\| b$/,
    "and it is stored escaped exactly once",
  );
  assert.equal(
    JSON.parse(run(root, "--item", "D.9", "--json").out).function,
    "Submit a | b",
    "the skill receives the unescaped value",
  );
  assert.equal(run(root, "--check").code, 0);
});

test("--check validates every bug link in the cell, including the one --item hands out (TASK-141-BUG-12)", () => {
  // describeRow returns the LAST bug link; checkRegistry validated the FIRST. So --check could
  // prove a different file exists from the one SKILL.md Step 4 opens to append a re-test section.
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  mkdirSync(path.join(root, "docs/qa/runs/D.2"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.2/r1.md"), "# run\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.old.md"),
    "---\nstatus: new\n---\n",
  );

  // A ❌ row whose cell holds a resolving FIRST link and a missing SECOND one.
  run(
    root,
    "--set",
    "D.2",
    "fail",
    "--run",
    "runs/D.2/r1.md",
    "--bug",
    "docs/bugs/bug.1.old.md",
  );
  const reg = REG(root);
  const text = readFileSync(reg, "utf8").replace(
    "[bug.1.old](../bugs/bug.1.old.md)",
    "[bug.1.old](../bugs/bug.1.old.md) · [bug.7.new](../bugs/bug.7.new.md)",
  );
  writeFileSync(reg, text);

  assert.equal(
    JSON.parse(run(root, "--item", "D.2", "--json").out).bug,
    "docs/bugs/bug.7.new.md",
    "the payload hands out the newest link",
  );
  const check = run(root, "--check");
  assert.equal(
    check.code,
    1,
    "and --check refuses the row, because that link does not resolve",
  );
  assert.match(check.out, /bug file not found: \.\.\/bugs\/bug\.7\.new\.md/);
});

test("--check validates relative bug links on EVERY row, and leaves prose URLs alone (BUG-14/BUG-15)", () => {
  // Two findings, one rule. Cycle 5 validated every bug-shaped link but only on `fail` rows, which
  // (a) made a prose URL in a fail note a hard error on a legal registry — /qa-next Step 0 HALTs
  // on a non-zero --check — and (b) left the path describeRow PUBLISHES unchecked on the other
  // four states, which is where SKILL.md Step 4 opens it to append a re-test section.
  const root = corpus();
  run(root, "--init");
  mkdirSync(path.join(root, "docs/qa/runs/D.1"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.1/r.md"), "# run\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.real.md"),
    "---\nstatus: new\n---\n",
  );

  // A fail row whose note carries a real link AND a prose URL.
  addRows(
    root,
    "D",
    "| D.1 | Submit | A game posts. | /g | 1.7.5 |  |  | ❌ fail | [r](runs/D.1/r.md) | [bug.1.real](../bugs/bug.1.real.md) — see [bug.99 discussion](https://example.com/issues/99) |\n",
  );
  let check = run(root, "--check");
  assert.equal(
    check.code,
    0,
    "a scheme-qualified link is a human's prose reference, not a path the tool wrote",
  );
  assert.doesNotMatch(check.out, /example\.com/);

  // A blocked row — never validated before — whose published link does not resolve.
  addRows(
    root,
    "D",
    "| D.2 | Board | A visitor reads. | /g | 1.7.5 |  |  | ⏸ blocked |  | stale [bug.7.gone](../bugs/bug.7.gone.md) |\n",
  );
  assert.equal(
    JSON.parse(run(root, "--item", "D.2", "--json").out).bug,
    "docs/bugs/bug.7.gone.md",
    "the payload publishes it, so --check must cover it",
  );
  check = run(root, "--check");
  assert.equal(check.code, 1, "a stale link on a non-fail row is now caught");
  assert.match(
    check.out,
    /D\.2: bug file not found: \.\.\/bugs\/bug\.7\.gone\.md/,
  );

  // And the fail-only rule is still fail-only: a blocked row needs no bug link at all.
  writeFileSync(
    path.join(root, "docs/bugs/bug.7.gone.md"),
    "---\nstatus: new\n---\n",
  );
  assert.equal(run(root, "--check").code, 0);
});

test("the link --check validates IS the link --item publishes (TASK-141-BUG-16)", () => {
  // Cycle 6 closed the validated-vs-published divergence on the ROW-STATE axis and reopened it on
  // the LINK-SHAPE axis: checkRegistry learned to skip a prose URL, describeRow did not, so the
  // very fixture the cycle-6 test declares legal was --check green while the payload handed the
  // skill `https://example.com/issues/99` — which SKILL.md Step 4 opens to append a re-test
  // section. Both now consume one `bugLinkPaths` (predicate + fragment strip, cycle 8), so this
  // asserts the PROPERTY (the two agree) rather than either behaviour alone.
  const root = corpus();
  run(root, "--init");
  mkdirSync(path.join(root, "docs/qa/runs/D.1"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.1/r.md"), "# run\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.real.md"),
    "---\nstatus: new\n---\n",
  );

  addRows(
    root,
    "D",
    "| D.1 | Submit | A game posts. | /g | 1.7.5 |  |  | ❌ fail | [r](runs/D.1/r.md) | [bug.1.real](../bugs/bug.1.real.md) — see [bug.99 discussion](https://example.com/issues/99) |\n",
  );
  assert.equal(
    run(root, "--check").code,
    0,
    "a prose URL is not a check error",
  );
  assert.equal(
    JSON.parse(run(root, "--item", "D.1", "--json").out).bug,
    "docs/bugs/bug.1.real.md",
    "and the payload publishes the tool-written link, never the prose URL",
  );

  // A fail row whose ONLY bug-shaped link is prose does not satisfy the requirement — the base
  // exited 1 here, and skipping the link must not have quietly relaxed the rule.
  const root2 = corpus();
  run(root2, "--init");
  mkdirSync(path.join(root2, "docs/qa/runs/D.1"), { recursive: true });
  writeFileSync(path.join(root2, "docs/qa/runs/D.1/r.md"), "# run\n");
  addRows(
    root2,
    "D",
    "| D.1 | Submit | A game posts. | /g | 1.7.5 |  |  | ❌ fail | [r](runs/D.1/r.md) | see [bug.99 discussion](https://example.com/issues/99) |\n",
  );
  const only = run(root2, "--check");
  assert.equal(
    only.code,
    1,
    "a URL alone does not satisfy 'fail requires a bug link'",
  );
  assert.match(only.out, /D\.1: fail requires a bug link in Notes/);
  assert.equal(JSON.parse(run(root2, "--item", "D.1", "--json").out).bug, null);
});

test("a #fragment on a relative bug link resolves, and the payload is the path that was verified (TASK-141-CR7-3, BUG-18)", () => {
  // `../bugs/bug.1.real.md#repro` names a file that exists. Reporting it missing is a check that
  // is wrong about the filesystem, and on a fail row it HALTs the consuming skill. And the payload
  // must publish the path --check called `exists` on, not the href: cycle 7 stripped the fragment
  // on the checking side only, so --check passed a link whose published form Step 4 cannot open.
  const root = corpus();
  run(root, "--init");
  mkdirSync(path.join(root, "docs/qa/runs/D.1"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.1/r.md"), "# run\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.real.md"),
    "---\nstatus: new\n---\n",
  );
  addRows(
    root,
    "D",
    "| D.1 | Submit | A game posts. | /g | 1.7.5 |  |  | ❌ fail | [r](runs/D.1/r.md) | [bug.1.real](../bugs/bug.1.real.md#repro) |\n",
  );
  assert.equal(
    run(root, "--check").code,
    0,
    "the fragment is stripped before the exists check",
  );
  const payload = JSON.parse(run(root, "--item", "D.1", "--json").out);
  assert.equal(
    payload.bug,
    "docs/bugs/bug.1.real.md",
    "the payload is the verified path — a path ending #repro is not a file",
  );
  assert.ok(
    existsSync(path.join(root, payload.bug)),
    "and it opens from the repo root",
  );
  assert.match(
    payload.notes,
    /bug\.1\.real\.md#repro/,
    "the anchor as the author wrote it is still in notes",
  );
});

test("the bug-link rule is stated once: the skeleton writes BUG_LINK_RULE and the README quotes it verbatim (TASK-141-BUG-19)", () => {
  // The rule had three statements — the code, the README, the skeleton --init writes — and cycles
  // 6, 7 and 8 each found one of them stale. One string, held here, is the property; re-reading
  // three sites by hand is the alignment that kept failing.
  const root = corpus();
  run(root, "--init");
  assert.ok(
    readFileSync(REG(root), "utf8").includes(BUG_LINK_RULE),
    "the skeleton --init writes carries the rule",
  );
  const readme = readFileSync(
    path.resolve(__dirname, "../../../skills/qa-next/README.md"),
    "utf8",
  );
  const enforces = readme
    .split("\n")
    .find((l) => l.startsWith("`--check` enforces:"));
  assert.ok(enforces, "the README has its --check enforces paragraph");
  assert.ok(
    enforces.includes(BUG_LINK_RULE),
    "the README quotes the rule verbatim, in the --check paragraph",
  );
  assert.match(
    enforces,
    /are warnings, not errors/,
    "and still says what --check only warns about",
  );
});

test("each clause of BUG_LINK_RULE is what --check does (TASK-141-BUG-20)", () => {
  // The constant was held to the README and the skeleton, and to behaviour only by keywords — and
  // cycle 8 pinned the wrong one: it said "repo-relative" while links resolve against the
  // registry. One row per clause, run through --check, so the words are held to the behaviour.
  assert.match(BUG_LINK_RULE, /relative to the registry file/);
  const cases = [
    [
      "resolves against the registry",
      "❌ fail",
      "[bug.1.real](../bugs/bug.1.real.md)",
      0,
      "docs/bugs/bug.1.real.md",
    ],
    [
      "a #fragment is ignored",
      "❌ fail",
      "[bug.1.real](../bugs/bug.1.real.md#repro)",
      0,
      "docs/bugs/bug.1.real.md",
    ],
    [
      "a repo-relative target is NOT the base",
      "❌ fail",
      "[bug.1.real](docs/bugs/bug.1.real.md)",
      1,
    ],
    [
      "on ANY row — a stale link on ⏸ fails",
      "⏸ blocked",
      "stale [bug.9](../bugs/bug.9.gone.md)",
      1,
    ],
    [
      "a scheme is prose, skipped",
      "⏸ blocked",
      "see [bug.9](https://example.com/9)",
      0,
      null,
    ],
    [
      "a //host is prose, skipped",
      "⏸ blocked",
      "see [bug.9](//example.com/9)",
      0,
      null,
    ],
    [
      "an #anchor alone is prose, skipped",
      "⏸ blocked",
      "see [bug.9](#nine)",
      0,
      null,
    ],
    [
      "`bug.` after an ASCII letter is not a bug link — a debug log is not one",
      "❌ fail",
      "[bug.1.real](../bugs/bug.1.real.md) · see [debug.log](../logs/debug.log)",
      0,
      "docs/bugs/bug.1.real.md",
    ],
    [
      "an underscore or digit before `bug.` is not a bug link either",
      "❌ fail",
      "[bug.1.real](../bugs/bug.1.real.md) · [x_bug.9](../bugs/gone.md) · [1bug.9](../bugs/gone.md)",
      0,
      "docs/bugs/bug.1.real.md",
    ],
    [
      "a NON-ASCII letter before `bug.` does not block it — \\b is ASCII-only, and the rule says ASCII",
      "❌ fail",
      "[bug.1.real](../bugs/bug.1.real.md) · [ébug.9](../bugs/gone.md)",
      1,
      "docs/bugs/gone.md",
    ],
  ];
  // The 5th column is what the payload publishes: a skipped link is prose, so it is never handed
  // to the skill as `bug`. Exit code alone cannot see a skip removed — an anchor-only link then
  // resolves to "" (the registry directory, which exists) and --check stays green.
  for (const [clause, state, notes, want, wantBug] of cases) {
    const root = corpus();
    run(root, "--init");
    mkdirSync(path.join(root, "docs/qa/runs/D.1"), { recursive: true });
    writeFileSync(path.join(root, "docs/qa/runs/D.1/r.md"), "# run\n");
    mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
    writeFileSync(
      path.join(root, "docs/bugs/bug.1.real.md"),
      "---\nstatus: new\n---\n",
    );
    const runCell = state === "❌ fail" ? "[r](runs/D.1/r.md)" : "";
    addRows(
      root,
      "D",
      `| D.1 | Submit | A game posts. | /g | 1.7.5 |  |  | ${state} | ${runCell} | ${notes} |\n`,
    );
    assert.equal(run(root, "--check").code, want, clause);
    if (wantBug !== undefined)
      assert.equal(
        JSON.parse(run(root, "--item", "D.1", "--json").out).bug,
        wantBug,
        `${clause} — published bug`,
      );
  }
});

test("the payload's bug round-trips through --set fail --bug (TASK-141-BUG-21)", () => {
  // SKILL.md Step 4: a repeat failure reads `bug` and links the same bug again. The payload was
  // registry-relative and --bug takes a repo-relative path, so following Step 4 literally wrote
  // [bug.1.real](../../../bugs/bug.1.real.md) and turned --check red — from the original commit.
  const root = corpus();
  run(root, "--init");
  mkdirSync(path.join(root, "docs/qa/runs/D.1"), { recursive: true });
  writeFileSync(path.join(root, "docs/qa/runs/D.1/r.md"), "# run\n");
  writeFileSync(path.join(root, "docs/qa/runs/D.1/r2.md"), "# run 2\n");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.real.md"),
    "---\nstatus: new\n---\n",
  );
  addRows(
    root,
    "D",
    "| D.1 | Submit | A game posts. | /g | 1.7.5 |  |  | ❌ fail | [r](runs/D.1/r.md) | [bug.1.real](../bugs/bug.1.real.md) |\n",
  );
  const { bug } = JSON.parse(run(root, "--item", "D.1", "--json").out);
  assert.equal(
    bug,
    "docs/bugs/bug.1.real.md",
    "repo-relative — the form --bug takes",
  );
  assert.ok(
    existsSync(path.join(root, bug)),
    "and it opens from the repo root",
  );
  const set = run(
    root,
    "--set",
    "D.1",
    "fail",
    "--run",
    "runs/D.1/r2.md",
    "--bug",
    bug,
  );
  assert.equal(set.code, 0, set.out);
  assert.match(
    readFileSync(REG(root), "utf8"),
    /\(\.\.\/bugs\/bug\.1\.real\.md\) \|/,
    "the re-linked bug is written back in the registry's own form",
  );
  const check = run(root, "--check");
  assert.equal(check.code, 0, check.out);
});

// ---------- the run state file (task 143) ----------
//
// The state file's contract used to be sentences in SKILL.md, and each of task.141's QA cycles 10–12
// found one defect in them (BUG-21/22/23). It is now owned by uat-status.mjs; these tests are what
// hold it. Every population below is derived from the STATE_FIELDS export, never restated.

const STATE = (root) => path.join(root, ".claude/state/qa-next.state.json");
const readStateFile = (root) => JSON.parse(readFileSync(STATE(root), "utf8"));
// A sample value per --state-set parser, so the loops below need no per-field table.
const SAMPLE = {
  phase: "resolved",
  path: "runs/D.2/2026-09-24-lan.md",
  json: '{"exit":0,"report":"r"}',
};

function stateCorpus() {
  const root = corpus();
  run(root, "--init");
  addRows(root, "D", D_ROWS);
  return root;
}

test("STATE_FIELDS is the whole state: --state-init writes exactly its fields, --state-set writes exactly the mutable ones", () => {
  const root = stateCorpus();
  const init = run(root, "--state-init", "--item", "D.2", "--json");
  assert.equal(init.code, 0, init.out);
  const written = readStateFile(root);
  assert.deepEqual(
    Object.keys(written).sort(),
    Object.keys(STATE_FIELDS).sort(),
    "a field in the schema that init does not write, or one init writes that the schema does not name, is a reader with no writer",
  );
  const fields = Object.entries(STATE_FIELDS);
  assert.ok(
    fields.some(([, f]) => f.writer === "init") &&
      fields.some(([, f]) => f.writer === "set"),
    "non-vacuous: both writers are populated",
  );
  for (const [name, spec] of fields) {
    const before = readStateFile(root);
    const r = run(root, "--state-set", name, SAMPLE[spec.value] ?? "x");
    if (spec.writer === "set") {
      assert.equal(r.code, 0, `${name}: ${r.out}`);
      assert.deepEqual(
        readStateFile(root)[name],
        spec.value === "json" ? JSON.parse(SAMPLE.json) : SAMPLE[spec.value],
        `--state-set writes ${name}`,
      );
    } else {
      assert.equal(r.code, 2, `${name} is init-only: ${r.out}`);
      assert.match(r.out, new RegExp(`--state-set ${name}: init-only`));
      assert.deepEqual(readStateFile(root), before, "and nothing is written");
    }
  }
});

test("--state-init records the payload --item and --next print, and prints it unchanged", () => {
  const root = stateCorpus();
  const item = run(root, "--item", "D.2", "--json");
  const init = run(root, "--state-init", "--item", "D.2", "--json");
  assert.equal(init.code, 0, init.out);
  assert.equal(init.out, item.out, "the same payload, byte for byte");
  const payload = JSON.parse(item.out);
  const state = readStateFile(root);
  assert.equal(state.item, payload.id);
  assert.equal(state.function, payload.function);
  assert.equal(state.surface, payload.surface);
  assert.deepEqual(
    state.stories,
    payload.stories.map((s) => s.id),
  );
  assert.deepEqual(state.uatSpecs, payload.uatSpecs);
  assert.deepEqual(state.priorRuns, payload.priorRuns);
  assert.equal(state.bug, payload.bug);
  assert.equal(state.targeted, true);
  assert.equal(state.phase, "selected");
  assert.equal(state.runFile, null);
  assert.equal(state.filedBug, null);
  assert.equal(state.lane, null);

  const root2 = stateCorpus();
  const next = run(root2, "--next", "--json");
  const init2 = run(root2, "--state-init", "--next", "--json");
  assert.equal(init2.code, 0, init2.out);
  assert.equal(init2.out, next.out);
  assert.equal(readStateFile(root2).targeted, false, "--next is untargeted");
});

test("--state-init refuses ANY existing state with exit 5 and writes nothing; exit 3 and 4 write nothing (TASK-143-BUG-1)", () => {
  // Exit 0 means one thing — a fresh selection printed as the payload. Resuming is --state-get's
  // job (Step 0); a state file seen here is another run, whatever item it names. The first version
  // printed the stored state on exit 0 for the same item or --next, a shape Step 1 read as a payload.
  const root = stateCorpus();
  assert.equal(run(root, "--state-init", "--item", "D.2").code, 0);
  const before = readFileSync(STATE(root), "utf8");
  for (const args of [["--item", "D.1"], ["--item", "d.2"], ["--next"]]) {
    const again = run(root, "--state-init", ...args, "--json");
    assert.equal(again.code, 5, `${args}: ${again.out}`);
    assert.match(
      again.out,
      /run-in-progress: a qa-next run for D\.2 is in flight/,
    );
    assert.equal(
      again.out.includes('"id"'),
      false,
      `${args}: no payload printed`,
    );
    assert.equal(readFileSync(STATE(root), "utf8"), before, "nothing written");
  }

  const empty = stateCorpus();
  const unknown = run(empty, "--state-init", "--item", "Q.9");
  assert.equal(unknown.code, 4);
  assert.equal(existsSync(STATE(empty)), false, "exit 4 writes nothing");
  for (const id of ["D.1", "D.2"])
    run(empty, "--set", id, "blocked", "--note", "no env");
  const none = run(empty, "--state-init", "--next");
  assert.equal(none.code, 3, none.out);
  assert.equal(existsSync(STATE(empty)), false, "exit 3 writes nothing");
  assert.equal(run(empty, "--state-init").code, 2, "neither --item nor --next");
});

test("eight concurrent --state-init calls: exactly one wins, the rest exit 5 run-in-progress (CR-3)", async () => {
  // With the exclusive create this holds by construction — link() lets exactly one process place the
  // file. Without it, processes that all passed the existence check each write, and several exit 0.
  const root = stateCorpus();
  const one = () =>
    new Promise((resolve) =>
      execFile(
        "node",
        [TOOL, "--root", root, "--state-init", "--next", "--json"],
        (err, stdout, stderr) =>
          resolve({ code: err ? err.code : 0, out: stdout + stderr }),
      ),
    );
  const results = await Promise.all(Array.from({ length: 8 }, one));
  const codes = results.map((r) => r.code).sort();
  assert.deepEqual(
    codes,
    [0, 5, 5, 5, 5, 5, 5, 5],
    JSON.stringify(results.map((r) => r.out.slice(0, 80))),
  );
  const winner = results.find((r) => r.code === 0);
  assert.equal(
    readStateFile(root).item,
    JSON.parse(winner.out).id,
    "the file is the winner's",
  );
  assert.deepEqual(
    readdirSync(path.dirname(STATE(root))),
    ["qa-next.state.json"],
    "no temp file left behind",
  );
});

test("the lock is created exclusively: a state file that appears after the check is not overwritten (CR-3)", () => {
  // --state-init checks, then creates. The create is link(), which fails if the file exists, so a
  // second init that passed the check in the same instant loses instead of replacing the winner.
  const dir = scratchDir("qa-next-lock-");
  const p = path.join(dir, "qa-next.state.json");
  writeStateFile(p, { item: "D.1", phase: "selected" }, { exclusive: true });
  const winner = readFileSync(p, "utf8");
  assert.throws(
    () =>
      writeStateFile(
        p,
        { item: "D.2", phase: "selected" },
        { exclusive: true },
      ),
    (e) =>
      e.code === 5 && /run-in-progress: a qa-next run for D\.1/.test(e.message),
  );
  assert.equal(readFileSync(p, "utf8"), winner, "the first lock survives");
  writeStateFile(p, { item: "D.1", phase: "resolved" });
  assert.equal(
    JSON.parse(readFileSync(p, "utf8")).phase,
    "resolved",
    "an update replaces",
  );
  assert.deepEqual(
    readdirSync(dir),
    ["qa-next.state.json"],
    "no temp file left behind on either path",
  );
});

test("--state-get exits 6 with no state; --state-clear is idempotent", () => {
  const root = stateCorpus();
  const get = run(root, "--state-get");
  assert.equal(get.code, 6, get.out);
  assert.match(get.out, /no-state/);
  assert.equal(run(root, "--state-set", "phase", "resolved").code, 6);
  assert.equal(run(root, "--state-init", "--item", "D.2").code, 0);
  assert.equal(run(root, "--state-get").code, 0);
  assert.equal(run(root, "--state-clear").code, 0);
  assert.equal(existsSync(STATE(root)), false);
  assert.equal(run(root, "--state-clear").code, 0, "a second clear is a no-op");
  assert.equal(run(root, "--state-get").code, 6);
});

test("--state-set: phase moves forward only; paths take null; lane takes JSON; unknown fields and values are refused", () => {
  const root = stateCorpus();
  run(root, "--state-init", "--item", "D.2");
  const set = (...a) => run(root, "--state-set", ...a);
  for (const ph of STATE_PHASES.slice(1, 3))
    assert.equal(set("phase", ph).code, 0, ph);
  assert.equal(
    set("phase", "executed").code,
    0,
    "re-setting the current phase is a resume",
  );
  const back = set("phase", "resolved");
  assert.equal(back.code, 2, back.out);
  assert.match(back.out, /forward only \(executed → resolved is backward\)/);
  assert.equal(
    readStateFile(root).phase,
    "executed",
    "a refused move writes nothing",
  );
  assert.equal(set("phase", "done").code, 2, "not a phase");

  assert.equal(set("filedBug", "docs/bugs/bug.1.x.md").code, 0);
  assert.equal(set("filedBug", "null").code, 0);
  assert.equal(
    readStateFile(root).filedBug,
    null,
    "the literal null clears it",
  );
  assert.equal(set("runFile", "").code, 2, "an empty path is refused");
  assert.equal(set("lane", "{not json").code, 2);
  assert.equal(set("lane", "null").code, 0);
  assert.equal(readStateFile(root).lane, null);

  const unknown = set("colour", "red");
  assert.equal(unknown.code, 2);
  assert.match(unknown.out, /unknown state field/);
  const proto = set("toString", "x");
  assert.equal(proto.code, 2);
  assert.match(
    proto.out,
    /unknown state field/,
    "a prototype key is not a field — not an init-only one either",
  );
  assert.equal(set("phase").code, 2, "a missing value is a usage error");
});

test("a run through the state commands keeps the PRE-run priorRuns and bug (TASK-141-BUG-22/23 shapes)", () => {
  const root = stateCorpus();
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  for (const b of ["bug.1.old", "bug.2.new"])
    writeFileSync(
      path.join(root, `docs/bugs/${b}.md`),
      "---\nstatus: new\n---\n",
    );
  mkdirSync(path.join(root, "docs/qa/runs/D.1"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/qa/runs/D.1/2026-09-01-lan.md"),
    "# run\n",
  );
  addRows(
    root,
    "A",
    "| A.9 | Placeholder | x | / | 1.7.5 |  |  | ⬜ untested |  |  |\n",
  );
  // D.1 re-shaped as a failed row linking bug.1.old — the re-run the id argument exists for.
  const reg = readFileSync(REG(root), "utf8").replace(
    /^\| D\.1 \|.*$/m,
    "| D.1 | Play a game | A visitor plays. | /games/:slug | 1.7.5 |  |  | ❌ fail | [r](runs/D.1/2026-09-01-lan.md) | [bug.1.old](../bugs/bug.1.old.md) |",
  );
  writeFileSync(REG(root), reg);
  assert.equal(run(root, "--check").code, 0, run(root, "--check").out);

  assert.equal(run(root, "--state-init", "--item", "D.1").code, 0);
  const runFile = run(root, "--run-path", "D.1", "--env", "lan").out.trim();
  assert.equal(run(root, "--state-set", "runFile", runFile).code, 0);
  assert.equal(run(root, "--state-set", "phase", "executed").code, 0);
  writeFileSync(path.join(root, "docs/qa", runFile), "# run 2\n");
  const set = run(
    root,
    "--set",
    "D.1",
    "fail",
    "--run",
    runFile,
    "--bug",
    "docs/bugs/bug.2.new.md",
  );
  assert.equal(set.code, 0, set.out);
  assert.equal(
    run(root, "--state-set", "filedBug", "docs/bugs/bug.2.new.md").code,
    0,
  );
  assert.equal(run(root, "--state-set", "phase", "recorded").code, 0);
  assert.equal(
    run(root, "--check").code,
    0,
    "--check stays green through the run",
  );

  // The fresh payload has moved on: it counts the run just written and links the new bug.
  const fresh = JSON.parse(run(root, "--item", "D.1", "--json").out);
  assert.deepEqual(fresh.priorRuns, ["runs/D.1/2026-09-01-lan.md", runFile]);
  assert.equal(fresh.bug, "docs/bugs/bug.2.new.md");
  // The state has not: it is the row as it was when this run began.
  const state = JSON.parse(run(root, "--state-get", "--json").out);
  assert.deepEqual(
    state.priorRuns,
    ["runs/D.1/2026-09-01-lan.md"],
    "BUG-22: the pre-run history",
  );
  assert.equal(state.bug, "docs/bugs/bug.1.old.md", "BUG-23: the pre-run bug");
  assert.equal(
    state.filedBug,
    "docs/bugs/bug.2.new.md",
    "this run's bug is a different field",
  );
  assert.equal(state.derived, undefined, "a current file derives nothing");

  assert.equal(run(root, "--state-set", "phase", "committed").code, 0);
  assert.equal(run(root, "--state-clear").code, 0);
  assert.equal(run(root, "--check").code, 0);
});

test("a v0.51.0-shape state file is answered with targeted, priorRuns, bug and filedBug derived and named", () => {
  const root = stateCorpus();
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.old.md"),
    "---\nstatus: new\n---\n",
  );
  mkdirSync(path.join(root, "docs/qa/runs/D.1"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/qa/runs/D.1/2026-09-01-lan.md"),
    "# run\n",
  );
  writeFileSync(
    path.join(root, "docs/qa/runs/D.1/2026-09-24-lan.md"),
    "# this run\n",
  );
  writeFileSync(
    REG(root),
    readFileSync(REG(root), "utf8").replace(
      /^\| D\.1 \|.*$/m,
      "| D.1 | Play a game | A visitor plays. | /games/:slug | 1.7.5 |  |  | ❌ fail | [r](runs/D.1/2026-09-01-lan.md) | [bug.1.old](../bugs/bug.1.old.md) |",
    ),
  );
  // Exactly the example object SKILL.md shipped in v0.51.0.
  const legacy = (phase) => {
    mkdirSync(path.dirname(STATE(root)), { recursive: true });
    writeFileSync(
      STATE(root),
      JSON.stringify({
        item: "D.1",
        function: "Play a game",
        surface: "D",
        stories: ["1.7.5"],
        uatSpecs: [],
        lane: null,
        runFile: "runs/D.1/2026-09-24-lan.md",
        phase,
        startedAt: "2026-09-24T00:00:00Z",
      }),
    );
    return JSON.parse(run(root, "--state-get", "--json").out);
  };

  const mid = legacy("executed");
  assert.deepEqual(mid.derived, ["targeted", "priorRuns", "bug", "filedBug"]);
  assert.equal(mid.targeted, false, "v0.51.0 had no id argument");
  assert.deepEqual(
    mid.priorRuns,
    ["runs/D.1/2026-09-01-lan.md"],
    "this run's own file excluded",
  );
  assert.equal(
    mid.bug,
    "docs/bugs/bug.1.old.md",
    "before recorded the row still links the pre-run bug",
  );
  assert.equal(mid.filedBug, null);

  const done = legacy("recorded");
  assert.equal(
    done.bug,
    null,
    "from recorded on, the reuse decision has been made",
  );
  assert.equal(
    done.filedBug,
    "docs/bugs/bug.1.old.md",
    "and the row's link is this run's bug",
  );
  assert.ok(
    !("derived" in readStateFile(root)),
    "derived on read, never written back",
  );
});

test("a real v0.51.0 file has runFile null: its own file is found by the file-name date (TASK-143-BUG-2, BUG-3)", () => {
  // The start date is LOCAL, so this test pins the timezone its child processes run in: under
  // TZ=Pacific/Kiritimati (UTC+14) 2026-09-24T12:00Z is the 25th and the own file is not excluded
  // (TASK-143-QA4-2). The two tests below pin their own zones for the same reason.
  const tz = process.env.TZ;
  process.env.TZ = "UTC";
  try {
    // v0.51.0 never recorded runFile, and wrote exactly one runs/<id>/<date>-<env>.md per date. The
    // own file is therefore the one dated on or after the run's start — not the row's Last run (a
    // na/blocked early exit leaves it naming the PREVIOUS run) and not an mtime (a checkout refreshes
    // those, and v0.51.0's startedAt was hand-written). Cycle 1 used both heuristics; each misfired.
    const root = stateCorpus();
    const runs = path.join(root, "docs/qa/runs/D.1");
    mkdirSync(runs, { recursive: true });
    const prev = path.join(runs, "2026-09-01-lan.md");
    writeFileSync(prev, "# an earlier run\n"); // mtime NOW — as a checkout leaves it
    const startedAt = "2026-09-24T12:00:00Z"; // the same calendar date in every timezone within ±12h
    const legacy = (phase, lastRun, extra = {}) => {
      writeFileSync(
        REG(root),
        readFileSync(REG(root), "utf8").replace(
          /^\| D\.1 \|.*$/m,
          `| D.1 | Play a game | A visitor plays. | /games/:slug | 1.7.5 |  |  | 🟡 pass | [r](${lastRun}) |  |`,
        ),
      );
      mkdirSync(path.dirname(STATE(root)), { recursive: true });
      writeFileSync(
        STATE(root),
        JSON.stringify({
          item: "D.1",
          function: "Play a game",
          surface: "D",
          stories: ["1.7.5"],
          uatSpecs: [],
          lane: null,
          runFile: null,
          phase,
          startedAt,
          ...extra,
        }),
      );
      return JSON.parse(run(root, "--state-get", "--json").out);
    };

    // Before `executed` this run has written nothing: the history is exact, same-day files included
    // (TASK-143-BUG-4 — the date rule used to drop a same-day PRIOR run here).
    writeFileSync(
      path.join(runs, "2026-09-24-ci.md"),
      "# an earlier run today, another env\n",
    );
    for (const phase of ["selected", "resolved"]) {
      const early = legacy(phase, "runs/D.1/2026-09-24-ci.md");
      assert.deepEqual(
        early.priorRuns,
        ["runs/D.1/2026-09-01-lan.md", "runs/D.1/2026-09-24-ci.md"],
        `${phase}: nothing excluded — this run has written no file`,
      );
      assert.equal(
        early.unverifiable,
        undefined,
        `${phase}: exact, so not flagged`,
      );
    }
    rmSync(path.join(runs, "2026-09-24-ci.md"));

    // A na/blocked early exit: no run file this run, Last run still names the previous run.
    const early = legacy("recorded", "runs/D.1/2026-09-01-lan.md");
    assert.deepEqual(
      early.priorRuns,
      ["runs/D.1/2026-09-01-lan.md"],
      "the previous run is kept",
    );
    assert.deepEqual(
      early.unverifiable,
      ["priorRuns"],
      "from executed on it is always flagged",
    );

    // A run that wrote its file: excluded by its date, at executed (not yet linked) and after.
    writeFileSync(path.join(runs, "2026-09-24-lan.md"), "# this run\n");
    for (const [phase, lastRun] of [
      ["executed", "runs/D.1/2026-09-01-lan.md"],
      ["recorded", "runs/D.1/2026-09-24-lan.md"],
    ])
      assert.deepEqual(
        legacy(phase, lastRun).priorRuns,
        ["runs/D.1/2026-09-01-lan.md"],
        `${phase}: own file excluded, the earlier run kept whatever its mtime`,
      );
    assert.deepEqual(
      legacy("executed", "runs/D.1/2026-09-01-lan.md").unverifiable,
      ["priorRuns"],
    );

    // No usable startedAt: nothing can identify the own file, and the answer says so.
    const blind = legacy("committed", "runs/D.1/2026-09-24-lan.md", {
      startedAt: "whenever",
    });
    assert.deepEqual(blind.unverifiable, ["priorRuns"]);
    assert.deepEqual(blind.priorRuns, [
      "runs/D.1/2026-09-01-lan.md",
      "runs/D.1/2026-09-24-lan.md",
    ]);
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});

test("a legacy run started near midnight counts the file named by its LOCAL date", () => {
  // v0.51.0 named the run file by the local date; 02:00Z is still the 23rd in New York, so a start
  // date taken from UTC alone would miss the run's own 2026-09-23 file.
  const root = stateCorpus();
  const runs = path.join(root, "docs/qa/runs/D.1");
  mkdirSync(runs, { recursive: true });
  writeFileSync(path.join(runs, "2026-09-01-lan.md"), "# earlier\n");
  writeFileSync(path.join(runs, "2026-09-23-lan.md"), "# this run\n");
  mkdirSync(path.dirname(STATE(root)), { recursive: true });
  writeFileSync(
    STATE(root),
    JSON.stringify({
      item: "D.1",
      runFile: null,
      phase: "executed",
      startedAt: "2026-09-24T02:00:00Z",
    }),
  );
  const out = execFileSync(
    "node",
    [TOOL, "--root", root, "--state-get", "--json"],
    {
      encoding: "utf8",
      env: { ...process.env, TZ: "America/New_York" },
    },
  );
  assert.deepEqual(JSON.parse(out).priorRuns, ["runs/D.1/2026-09-01-lan.md"]);
});

test("east of UTC the previous LOCAL day's run is kept — the start date is local, not the earlier of UTC and local (TASK-143-BUG-4)", () => {
  // 2026-09-23T20:00Z is the 24th in Tokyo. v0.51.0 named that run 2026-09-24; a genuine run on the
  // 23rd (local) must stay in priorRuns. The earlier-of-UTC-and-local date (the 23rd) dropped it.
  const root = stateCorpus();
  const runs = path.join(root, "docs/qa/runs/D.1");
  mkdirSync(runs, { recursive: true });
  writeFileSync(
    path.join(runs, "2026-09-23-lan.md"),
    "# the previous local day\n",
  );
  writeFileSync(path.join(runs, "2026-09-24-lan.md"), "# this run\n");
  mkdirSync(path.dirname(STATE(root)), { recursive: true });
  writeFileSync(
    STATE(root),
    JSON.stringify({
      item: "D.1",
      runFile: null,
      phase: "recorded",
      startedAt: "2026-09-23T20:00:00Z",
    }),
  );
  const out = execFileSync(
    "node",
    [TOOL, "--root", root, "--state-get", "--json"],
    {
      encoding: "utf8",
      env: { ...process.env, TZ: "Asia/Tokyo" },
    },
  );
  assert.deepEqual(JSON.parse(out).priorRuns, ["runs/D.1/2026-09-23-lan.md"]);
});

test("a pre-upgrade run resumed at executed records a fresh run file, and priorRuns stays flagged (TASK-143-QA4-1, BUG-6)", () => {
  // SKILL.md's resume map: runFile null at executed → --run-path, then --state-set runFile, then
  // Step 4. The recorded file is excluded, but it does not make the answer exact: it names the file
  // this run WILL write, not one an interrupted v0.51.0 Step 4 may already have written.
  const root = stateCorpus();
  const runs = path.join(root, "docs/qa/runs/D.1");
  mkdirSync(runs, { recursive: true });
  writeFileSync(path.join(runs, "2026-09-01-lan.md"), "# earlier\n");
  mkdirSync(path.dirname(STATE(root)), { recursive: true });
  writeFileSync(
    STATE(root),
    JSON.stringify({
      item: "D.1",
      runFile: null,
      phase: "executed",
      startedAt: "2026-09-24T12:00:00Z",
    }),
  );
  assert.deepEqual(
    JSON.parse(run(root, "--state-get", "--json").out).unverifiable,
    ["priorRuns"],
  );
  const runFile = run(root, "--run-path", "D.1", "--env", "lan").out.trim();
  assert.equal(run(root, "--state-set", "runFile", runFile).code, 0);
  writeFileSync(
    path.join(root, "docs/qa", runFile),
    "# this run, written in Step 4\n",
  );
  const state = JSON.parse(run(root, "--state-get", "--json").out);
  assert.deepEqual(
    state.priorRuns,
    ["runs/D.1/2026-09-01-lan.md"],
    "own file excluded by runFile",
  );
  assert.deepEqual(
    state.unverifiable,
    ["priorRuns"],
    "a legacy file is never exact from executed on, runFile or not",
  );
});

test("east of UTC a recorded runFile dated the day BEFORE the local start is still excluded (TASK-143-QA7-1)", () => {
  // --run-path names the file by the UTC date and the legacy date rule reads the LOCAL start date. In
  // Tokyo, 2026-09-23T20:00Z is the 24th locally while --run-path wrote 2026-09-23, so the date rule
  // does not catch this run's own file and only the runFile exclusion does. Anywhere at or west of
  // UTC the date rule covers it too, which is why this test pins the zone.
  const root = stateCorpus();
  const runs = path.join(root, "docs/qa/runs/D.1");
  mkdirSync(runs, { recursive: true });
  writeFileSync(path.join(runs, "2026-09-01-lan.md"), "# earlier\n");
  writeFileSync(
    path.join(runs, "2026-09-23-lan.md"),
    "# this run, --run-path's UTC date\n",
  );
  mkdirSync(path.dirname(STATE(root)), { recursive: true });
  writeFileSync(
    STATE(root),
    JSON.stringify({
      item: "D.1",
      runFile: "runs/D.1/2026-09-23-lan.md",
      phase: "recorded",
      startedAt: "2026-09-23T20:00:00Z",
    }),
  );
  const out = execFileSync(
    "node",
    [TOOL, "--root", root, "--state-get", "--json"],
    {
      encoding: "utf8",
      env: { ...process.env, TZ: "Asia/Tokyo" },
    },
  );
  const state = JSON.parse(out);
  assert.deepEqual(
    state.priorRuns,
    ["runs/D.1/2026-09-01-lan.md"],
    "the recorded runFile is this run's, whatever its date",
  );
  assert.deepEqual(state.unverifiable, ["priorRuns"], "still a legacy answer");
});

test("a pre-upgrade executed resume never reuses an existing file: a half-written one and an earlier run look the same (TASK-143-BUG-5, BUG-6)", () => {
  // v0.51.0 set phase: executed at the end of Step 3 and wrote runs/<id>/<local date>-<env>.md at
  // Step 4.1. A file of that name on resume is EITHER this run's, half-written by an interrupted
  // Step 4, OR an earlier same-day run of the same item and label, when the interruption came
  // before Step 4.1. The two are the same bytes on disk, so the resume map takes a fresh name and
  // the answer stays flagged. The date is the UTC today() that --run-path uses (TASK-143-QA6-1), and
  // TZ is pinned so the local start date is that same day.
  const tz = process.env.TZ;
  process.env.TZ = "UTC";
  try {
    const today = new Date().toISOString().slice(0, 10);
    const root = stateCorpus();
    const runs = path.join(root, "docs/qa/runs/D.1");
    mkdirSync(runs, { recursive: true });
    writeFileSync(path.join(runs, "2026-09-01-lan.md"), "# earlier\n");
    const sameName = path.join(runs, `${today}-lan.md`);
    const body = "# either half-written, or an earlier run's record\n";
    writeFileSync(sameName, body);
    mkdirSync(path.dirname(STATE(root)), { recursive: true });
    writeFileSync(
      STATE(root),
      JSON.stringify({
        item: "D.1",
        runFile: null,
        phase: "executed",
        startedAt: `${today}T12:00:00Z`,
      }),
    );
    const runFile = run(root, "--run-path", "D.1", "--env", "lan").out.trim();
    assert.equal(
      runFile,
      `runs/D.1/${today}-lan-02.md`,
      "--run-path hands out a fresh name beside the existing file",
    );
    assert.equal(run(root, "--state-set", "runFile", runFile).code, 0);
    assert.equal(
      readFileSync(sameName, "utf8"),
      body,
      "the existing file is never taken over",
    );
    const state = JSON.parse(run(root, "--state-get", "--json").out);
    assert.deepEqual(state.unverifiable, ["priorRuns"], "and not exact");
    assert.deepEqual(
      state.priorRuns,
      ["runs/D.1/2026-09-01-lan.md"],
      "best effort: the same-day file is excluded by its date, and flagged",
    );
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});

test("a state file that is not one is refused by name, exit 1", () => {
  const root = stateCorpus();
  mkdirSync(path.dirname(STATE(root)), { recursive: true });
  for (const body of [
    "{not json",
    "[]",
    '{"item":"D.2","phase":"walking"}',
    '{"phase":"selected"}',
  ]) {
    writeFileSync(STATE(root), body);
    const r = run(root, "--state-get");
    assert.equal(r.code, 1, `${body}: ${r.out}`);
    assert.match(r.out, /state-malformed/);
  }
  rmSync(STATE(root));
});

test("--state <path> moves the state file; the default is .claude/state/ under --root", () => {
  const root = stateCorpus();
  assert.equal(
    run(root, "--state-init", "--item", "D.2", "--state", "tmp/s.json").code,
    0,
  );
  assert.ok(existsSync(path.join(root, "tmp/s.json")));
  assert.equal(existsSync(STATE(root)), false);
  assert.equal(run(root, "--state-get", "--state", "tmp/s.json").code, 0);
});

test("runPathFor judges the BUILT name: a two-digit label, an empty one and a path-steering one are refused (TASK-141 PR review 2 CR-1)", () => {
  for (const env of ["10", "07"])
    assert.throws(
      () => runPathFor([], "2026-09-22", env),
      /reads as a run sequence/,
      env,
    );
  for (const env of ["", "a/b", "a\\b", "..", "../x"])
    assert.throws(
      () => runPathFor([], "2026-09-22", env),
      /may not contain|non-empty/,
      JSON.stringify(env),
    );
  for (const env of ["ci10", "env10", "7", "100"]) {
    const name = runPathFor([], "2026-09-22", env);
    assert.equal(name, `2026-09-22-${env}.md`);
    // The built name must sort as its own day's FIRST run, ahead of a re-run.
    const re = runPathFor([name], "2026-09-22", env);
    const dir = scratchDir("qa-next-seq-");
    mkdirSync(path.join(dir, "runs"));
    for (const f of [re, name]) writeFileSync(path.join(dir, "runs", f), "");
    assert.deepEqual(
      listRunFiles(path.join(dir, "runs")),
      [`runs/${name}`, `runs/${re}`],
      env,
    );
  }
});

test("CLI: --run-path refuses a two-digit or path-steering --env and creates nothing", () => {
  const root = stateCorpus();
  for (const env of ["10", "../x"]) {
    const r = run(root, "--run-path", "D.2", "--env", env);
    assert.equal(r.code, 2, r.out);
    assert.equal(existsSync(path.join(root, "docs/qa/runs/D.2")), false, env);
  }
});

// ---------- task 206: hierarchical story ids ----------

test("scanStories reads story.P.E.S through doc-id: id 1.2.3, epicSurface keyed P.E, sorted (P, E, S), and an unparseable story name is REPORTED, not skipped", () => {
  const root = scratchDir("qa-next-206-");
  const put = (rel, title, status = "accepted") => {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(
      path.join(root, rel),
      `---\ntitle: "${title}"\nstatus: ${status}\n---\n`,
    );
  };
  const S = "docs/prd/prd.1.live/epics";
  put(`${S}/epic.1.2.e/stories/story.1.2.30.s/story.1.2.30.s.md`, "thirty");
  put(`${S}/epic.1.2.e/stories/story.1.2.3.s/story.1.2.3.s.md`, "three");
  put(`${S}/epic.1.2.e/stories/story.1.2.3.s/story.1.2.3.qa.1.s.md`, "sidecar");
  put(`${S}/epic.1.2.e/stories/story.1.2.3A.s/story.1.2.3A.s.md`, "three-a");
  put(`${S}/epic.1.10.e/stories/story.1.10.1.s/story.1.10.1.s.md`, "ten");
  put(
    "docs/prd/prd.2.other/epics/epic.2.2.e/stories/story.2.2.1.s/story.2.2.1.s.md",
    "other prd",
  );
  // A legacy two-number story the old STORY_FILE regex would have read as 5.1,
  // and doc-id cannot: it must be reported, not dropped.
  put(`${S}/epic.5.e/stories/story.5.1.s/story.5.1.s.md`, "legacy");
  const cfg = {
    excludedPrds: [],
    defaultSurface: "Z",
    epicSurface: { 1.2: "D", 2.2: "B" },
    storySurface: { "1.2.3A": "A" },
    storyNa: {},
  };
  const { stories, warnings } = scanStories({ root, stories: "docs/prd" }, cfg);
  assert.deepEqual(
    stories.map((s) => [s.id, s.surface]),
    [
      ["1.2.3", "D"],
      ["1.2.3A", "A"],
      ["1.2.30", "D"],
      ["1.10.1", "Z"],
      ["2.2.1", "B"],
    ],
    "P.E.S ids; epic 2 of PRD 2 is not epic 1.2's surface; numeric (P, E, S) order",
  );
  assert.equal(warnings.length, 1);
  assert.match(
    warnings[0],
    /story\.5\.1\.s\.md: not a story id doc-id can read/,
  );
  assert.match(warnings[0], /migrate-doc-numbering/);
  rmSync(root, { recursive: true, force: true });
});

test("scanStories excludes a PRD named by its own folder in a domain-grouped tree, and keeps the flat-tree and domain-name matches (bug.22)", () => {
  const root = scratchDir("qa-next-bug22-");
  const put = (rel, title) => {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(
      path.join(root, rel),
      `---\ntitle: "${title}"\nstatus: accepted\n---\n`,
    );
  };
  const story = (prdDir, p) =>
    `${prdDir}/epics/epic.${p}.1.e/stories/story.${p}.1.1.s/story.${p}.1.1.s.md`;
  // domain-grouped: docs/prd/<domain>/prd.{P}.{slug}/…, two PRDs in ONE domain
  put(story("docs/prd/portal/prd.1.multi-game-web-portal", 1), "one");
  put(story("docs/prd/portal/prd.2.developer-toolkit", 2), "two");
  // a different domain, to show a domain-name entry still works
  put(story("docs/prd/studio/prd.3.editor", 3), "three");
  // flat tree (today's layout): the first segment IS the PRD folder
  put(story("flat/prd.4.old", 4), "four");
  const ids = (excludedPrds, stories) =>
    scanStories(
      { root, stories },
      {
        excludedPrds,
        defaultSurface: "Z",
        epicSurface: {},
        storySurface: {},
        storyNa: {},
      },
    ).stories.map((s) => s.id);

  assert.deepEqual(
    ids(["prd.1.multi-game-web-portal"], "docs/prd"),
    ["2.1.1", "3.1.1"],
    "a PRD-folder entry excludes that PRD only — not its sibling in the same domain",
  );
  assert.deepEqual(
    ids(["portal"], "docs/prd"),
    ["3.1.1"],
    "a domain-name entry still excludes the whole domain",
  );
  assert.deepEqual(
    ids(["prd.4.old"], "flat"),
    [],
    "a flat tree keeps its first-segment match",
  );
  assert.deepEqual(
    ids([], "docs/prd"),
    ["1.1.1", "2.1.1", "3.1.1"],
    "no entry excludes nothing",
  );
  rmSync(root, { recursive: true, force: true });
});

test("surfaceKeyWarnings reports a bare-number epicSurface key and a two-number story key, and accepts P.E / P.E.S (task 206)", () => {
  assert.deepEqual(
    surfaceKeyWarnings({
      epicSurface: { 1.5: "A" },
      storySurface: { "1.5.2": "B" },
      storyNa: { "1.5.3A": "n/a" },
    }),
    [],
  );
  const w = surfaceKeyWarnings({
    epicSurface: { 5: "A" },
    storySurface: { 5.2: "B" },
    storyNa: {},
  });
  assert.equal(w.length, 2);
  assert.match(w[0], /epicSurface key "5" is not an epic id P\.E/);
  assert.match(w[1], /storySurface key "5\.2" is not a story id P\.E\.S/);
});

test("storyIds collects P.E.S and sub-story tokens whole, so a Stories cell never splits 1.2.3 into 1.2 (task 206)", () => {
  assert.deepEqual(storyIds("1.2.3 · [1.2.3A](x.md) · 1.10.1 · 1.2.3"), [
    "1.2.3",
    "1.2.3A",
    "1.10.1",
  ]);
});

test("CLI: --check FAILS on, and --coverage COUNTS, an unreadable story and an old-shape surface key in their own output, not only on stderr (task.206 QA cycle 1, CR-9)", () => {
  const root = corpus();
  run(root, "--init");
  const legacy = path.join(
    root,
    "docs/prd/prd.live/epics/epic.9.e/stories/story.9.1.s",
  );
  mkdirSync(legacy, { recursive: true });
  writeFileSync(
    path.join(legacy, "story.9.1.s.md"),
    "---\ntitle: legacy\nstatus: accepted\n---\n",
  );
  const surfaces = path.join(root, "docs/qa/uat-surfaces.json");
  const cfg = JSON.parse(readFileSync(surfaces, "utf8"));
  cfg.epicSurface["5"] = "D";
  writeFileSync(surfaces, JSON.stringify(cfg));
  const check = run(root, "--check");
  assert.match(
    check.out,
    /\[ERROR\] .*story\.9\.1\.s\.md: not a story id doc-id can read/,
  );
  assert.match(
    check.out,
    /\[ERROR\] .*epicSurface key "5" is not an epic id P\.E/,
  );
  assert.match(check.out, /uat-check: [2-9]\d* error\(s\)/);
  assert.equal(
    check.code,
    1,
    "an unreadable story fails --check, which qa-next gates on (QA cycle 2, CR2-4)",
  );
  const cov = JSON.parse(run(root, "--coverage", "--json").out);
  assert.equal(cov.warnings.length, 2, JSON.stringify(cov.warnings));
  const text = run(root, "--coverage").out;
  assert.match(text, /· 2 warning\(s\)$/m);
  rmSync(root, { recursive: true, force: true });
});

// ---------- task 212: a note finding can be resolved, with evidence ----------

const FINDINGS_HEAD =
  "| # | Where | What was observed | Severity | Filed as |\n| :--- | :--- | :--- | :--- | :--- |";
const findingsFile = (rows) =>
  `# run\n\n## Verdict\n\nok\n\n## Findings\n\n${FINDINGS_HEAD}\n${rows.join("\n")}\n\n## Automation candidate\n\n_None._\n`;

// A corpus whose root is a git work tree with one commit; returns { root, sha }.
function gitCorpus() {
  const root = corpus();
  const git = (...a) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.email=qa@example.invalid",
        "-c",
        "user.name=qa",
        "-c",
        "commit.gpgsign=false",
        ...a,
      ],
      {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        maxBuffer: 256 * 1024 * 1024,
      },
    );
  git("init", "-q");
  git("commit", "-q", "--allow-empty", "-m", "fixture");
  return { root, sha: git("rev-parse", "HEAD").trim() };
}
const writeRun = (root, rel, rows) => {
  const p = path.join(root, "docs/qa", rel);
  mkdirSync(path.dirname(p), { recursive: true });
  writeFileSync(p, findingsFile(rows));
  return p;
};
const SHA_ABSENT = "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef";

test("parseFindings reads the resolution marker; an unmarked row carries NO resolution key (task 212)", () => {
  const f = parseFindings(
    findingsFile([
      "| 1 | /a | wording | Trivial | note — resolved 2026-10-16 by `96d7948e` |",
      "| 2 | /b | gone | Minor | note — resolved 2026-10-16 by `runs/A.5/2026-10-16-lan-02.md` |",
      "| 3 | /c | odd | Minor | note — resolved 2026-13-45 by `abc1234` |",
      "| 4 | /d | plain | Minor | note |",
      "| 5 | /e | bug | Major | [bug.3.x](../../bugs/bug.3.x.md) — resolved 2026-10-16 by `abc1234` |",
    ]),
  );
  assert.deepEqual(f[0].resolution, {
    date: "2026-10-16",
    evidence: "96d7948e",
  });
  assert.equal(
    f[0].bug,
    null,
    "a backticked sha is never read as the bug link",
  );
  assert.deepEqual(f[1].resolution, {
    date: "2026-10-16",
    evidence: "runs/A.5/2026-10-16-lan-02.md",
  });
  assert.equal(
    f[1].bug,
    null,
    "a backticked run path is never read as the bug link",
  );
  assert.equal(
    f[2].resolution.date,
    "2026-13-45",
    "a malformed date still parses — verify rejects it",
  );
  assert.equal(
    "resolution" in f[3],
    false,
    "unmarked rows are unchanged, key and all",
  );
  assert.equal(f[4].bug, "../../bugs/bug.3.x.md");
  assert.deepEqual(f[4].resolution, {
    date: "2026-10-16",
    evidence: "abc1234",
  });
  // The fixture that predates task 212: no row grows a key.
  assert.ok(parseFindings(RUN_FILE).every((x) => !("resolution" in x)));
});

test("verifyResolution names every reason; it is pure over injected runs and commit lookup (task 212)", () => {
  const runs = [
    "runs/A.4/2026-10-15-lan.md",
    "runs/A.5/2026-10-16-lan.md",
    "runs/A.5/2026-10-16-lan-02.md",
    "runs/A.4/2026-10-16-lan-02.md",
    "runs/A.5/2026-10-16-staging.md",
    "runs/A.4/2026-10-17-lan.md",
    "runs/zz.md",
    "runs/A.5/2026-13-45-lan.md",
  ];
  const lookup = (states) => (sha) => states[sha] ?? "absent";
  const env = { runs, commitState: lookup({ "96d7948e": "commit" }) };
  const at = (evidence, extra = {}) =>
    verifyResolution(
      {
        run: runs[1],
        bug: null,
        resolution: { date: "2026-10-16", evidence },
        ...extra,
      },
      env,
    );
  assert.equal(at("96d7948e"), null);
  assert.equal(at("abcdef0"), "commit-not-found");
  assert.equal(
    verifyResolution(
      {
        run: runs[1],
        bug: null,
        resolution: { date: "2026-10-16", evidence: "96d7948e" },
      },
      { runs, commitState: () => "no-repo" },
    ),
    "not-a-git-repo",
  );
  assert.equal(at(runs[2]), null, "a later run resolves");
  assert.equal(at(runs[1]), "run-is-self");
  assert.equal(at(runs[0]), "run-not-later");
  assert.equal(at("runs/A.5/2026-10-17-lan.md"), "run-not-found");
  // "Later" is read from the run names, not listRunFiles' order (QA cycle 1, CR-2): same-day runs
  // of another function or environment cannot be ordered, and an undated file is not a run.
  assert.equal(
    at("runs/A.4/2026-10-16-lan-02.md"),
    "run-not-later",
    "same day, other function",
  );
  assert.equal(
    at("runs/A.5/2026-10-16-staging.md"),
    "run-not-later",
    "same day, other environment",
  );
  assert.equal(
    at("runs/A.4/2026-10-17-lan.md"),
    null,
    "a later date resolves across functions",
  );
  assert.equal(
    at("runs/zz.md"),
    "run-not-later",
    "a file with no date in its name is never later",
  );
  assert.equal(
    at("runs/A.5/2026-13-45-lan.md"),
    "run-not-later",
    "an impossible date is no date (QA cycle 2, CR7)",
  );
  assert.equal(
    at("../../README.md"),
    "run-not-found",
    "a path outside runs/ is not a run",
  );
  assert.equal(at("PR #12"), "bad-evidence");
  assert.equal(at("96d7948e", { bug: "../../bugs/b.md" }), "on-a-bug-link");
  assert.equal(
    verifyResolution(
      {
        run: runs[1],
        bug: null,
        resolution: { date: "2026-02-30", evidence: "96d7948e" },
      },
      env,
    ),
    "bad-date",
  );
});

test("isOpenFinding is pure: bug link × resolution validity (task 212)", () => {
  const rows = [
    { bug: null, bugStatus: null },
    { bug: null, bugStatus: null, resolution: { valid: true } },
    {
      bug: null,
      bugStatus: null,
      resolution: { valid: false, reason: "commit-not-found" },
    },
    {
      bug: "b.md",
      bugStatus: "closed",
      resolution: { valid: false, reason: "on-a-bug-link" },
    },
    { bug: "b.md", bugStatus: "new", resolution: { valid: true } },
    { bug: "b.md", bugStatus: "missing" },
  ];
  assert.deepEqual(rows.map(isOpenFinding), [
    true,
    false,
    true,
    false,
    true,
    true,
  ]);
  assert.deepEqual(
    checkFindings(
      rows.map((r, i) => ({
        ...r,
        run: "runs/a.md",
        n: i + 1,
        ...(r.resolution
          ? { resolution: { evidence: "x", ...r.resolution } }
          : {}),
      })),
    ),
    [
      "runs/a.md finding 3: resolution does not hold (commit-not-found): x",
      "runs/a.md finding 4: resolution does not hold (on-a-bug-link): x",
      "runs/a.md finding 6: bug file not found: b.md",
    ],
  );
});

test("CLI: a validly resolved note is closed; an invalid marker stays open and fails --check naming run, n and reason (task 212)", () => {
  const { root, sha } = gitCorpus();
  run(root, "--init");
  assert.equal(run(root, "--check").code, 0, "baseline corpus checks clean");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.open.md"),
    "---\ntype: bug\nstatus: new\n---\n",
  );
  writeRun(root, "runs/A.5/2026-10-16-lan.md", [
    `| 1 | /a | wording | Trivial | note — resolved 2026-10-16 by \`${sha.slice(0, 8)}\` |`,
    `| 2 | /b | superseded | Minor | note — resolved 2026-10-16 by \`runs/A.5/2026-10-16-lan-02.md\` |`,
    `| 3 | /c | still there | Minor | note |`,
  ]);
  writeRun(root, "runs/A.5/2026-10-16-lan-02.md", [
    `| 1 | /d | bogus sha | Minor | note — resolved 2026-10-16 by \`${SHA_ABSENT}\` |`,
    `| 2 | /e | self | Minor | note — resolved 2026-10-16 by \`runs/A.5/2026-10-16-lan-02.md\` |`,
    `| 3 | /f | earlier | Minor | note — resolved 2026-10-16 by \`runs/A.5/2026-10-16-lan.md\` |`,
    `| 4 | /g | missing | Minor | note — resolved 2026-10-16 by \`runs/A.5/2026-10-20-lan.md\` |`,
    `| 5 | /h | bug | Major | [bug.1.open](../../../bugs/bug.1.open.md) — resolved 2026-10-16 by \`${sha}\` |`,
  ]);
  const open = JSON.parse(run(root, "--findings", "--json").out);
  assert.deepEqual(
    open.map((f) => [f.run.slice(-14), f.n]),
    [
      ["2026-10-16-lan.md".slice(-14), 3],
      ["10-16-lan-02.md".slice(-14), 1],
      ["10-16-lan-02.md".slice(-14), 2],
      ["10-16-lan-02.md".slice(-14), 3],
      ["10-16-lan-02.md".slice(-14), 4],
      ["10-16-lan-02.md".slice(-14), 5],
    ],
    "the sha- and later-run-resolved notes are closed; every invalid marker keeps its row open; the bug governs row 5",
  );
  assert.deepEqual(open[1].resolution, {
    date: "2026-10-16",
    evidence: SHA_ABSENT,
    valid: false,
    reason: "commit-not-found",
  });
  const text = run(root, "--findings").out;
  assert.match(
    text,
    /^findings: 6 open \(5 unfiled, 1 in open bugs\) · 2 closed — --all to include them$/m,
  );
  const all = run(root, "--findings", "--all").out;
  assert.match(
    all,
    new RegExp(`\\[note — resolved 2026-10-16 by ${sha.slice(0, 8)}\\]`),
  );
  assert.match(
    all,
    /\[note — resolved 2026-10-16 by runs\/A\.5\/2026-10-16-lan-02\.md\]/,
  );
  assert.match(all, /\[note — resolution does not hold: run-is-self\]/);
  const check = run(root, "--check");
  assert.equal(check.code, 1);
  const r2 = "runs/A.5/2026-10-16-lan-02.md";
  for (const [n, reason, ev] of [
    [1, "commit-not-found", SHA_ABSENT],
    [2, "run-is-self", r2],
    [3, "run-not-later", "runs/A.5/2026-10-16-lan.md"],
    [4, "run-not-found", "runs/A.5/2026-10-20-lan.md"],
    [5, "on-a-bug-link", sha],
  ])
    assert.ok(
      check.out.includes(
        `[ERROR] ${r2} finding ${n}: resolution does not hold (${reason}): ${ev}`,
      ),
      `${reason}\n${check.out}`,
    );
  assert.doesNotMatch(
    check.out,
    /2026-10-16-lan\.md finding [12]:/,
    "the valid markers raise nothing",
  );
  rmSync(root, { recursive: true, force: true });
});

test("CLI: a commit marker outside a git work tree is not-a-git-repo — open, never accepted unverified (task 212)", () => {
  const root = corpus();
  run(root, "--init");
  writeRun(root, "runs/A.1/2026-10-16-lan.md", [
    "| 1 | /a | x | Minor | note — resolved 2026-10-16 by `96d7948e` |",
  ]);
  // GIT_CEILING_DIRECTORIES stops git's upward search at the corpus, so the case holds wherever
  // os.tmpdir() lives — including inside some other repository (QA cycle 1, CR-5).
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(root) };
  const cli = (...args) => {
    try {
      return execFileSync("node", [TOOL, "--root", root, ...args], {
        encoding: "utf8",
        env,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (e) {
      return `${e.stdout ?? ""}${e.stderr ?? ""}`;
    }
  };
  assert.equal(JSON.parse(cli("--findings", "--json")).length, 1);
  assert.match(
    cli("--check"),
    /runs\/A\.1\/2026-10-16-lan\.md finding 1: resolution does not hold \(not-a-git-repo\): 96d7948e/,
  );
  rmSync(root, { recursive: true, force: true });
});

test("CLI: --resolve-finding writes one cell, is idempotent on the same evidence, and every refusal leaves the file byte-identical (task 212)", () => {
  const { root, sha } = gitCorpus();
  run(root, "--init");
  mkdirSync(path.join(root, "docs/bugs"), { recursive: true });
  writeFileSync(
    path.join(root, "docs/bugs/bug.1.open.md"),
    "---\ntype: bug\nstatus: new\n---\n",
  );
  const r1 = "runs/A.5/2026-10-16-lan.md";
  const r2 = "runs/A.5/2026-10-16-lan-02.md";
  const p1 = writeRun(root, r1, [
    "| 1 | /a | wording |  Trivial  |   note   |",
    "| 2 | /b | bug | Major | [bug.1.open](../../../bugs/bug.1.open.md) |",
    "| 3 | /c | another | Minor | note |",
  ]);
  const p2 = writeRun(root, r2, ["| 1 | /d | x | Minor | note |"]);
  const before = readFileSync(p1, "utf8");

  const ok = run(
    root,
    "--resolve-finding",
    r1,
    "1",
    "--by",
    sha.slice(0, 8),
    "--date",
    "2026-10-16",
  );
  assert.equal(ok.code, 0, ok.out);
  const after = readFileSync(p1, "utf8");
  const want = `| 1 | /a | wording |  Trivial  |   note — resolved 2026-10-16 by \`${sha.slice(0, 8)}\`   |`;
  assert.equal(
    after,
    before.replace("| 1 | /a | wording |  Trivial  |   note   |", want),
  );
  assert.equal(
    after.split("\n").filter((l, i) => l !== before.split("\n")[i]).length,
    1,
    "exactly one line changed",
  );
  assert.equal(
    JSON.parse(run(root, "--findings", "--json").out).some(
      (f) => f.run === r1 && f.n === 1,
    ),
    false,
  );

  // The same evidence again — on another day — is a no-op, exit 0.
  const again = run(
    root,
    "--resolve-finding",
    r1,
    "1",
    "--by",
    sha.slice(0, 8),
    "--date",
    "2026-10-20",
  );
  assert.equal(again.code, 0, again.out);
  assert.match(again.out, /already resolved/);
  assert.equal(readFileSync(p1, "utf8"), after);

  const refusals = [
    [["runs/A.5/2026-10-30-lan.md", "1", "--by", sha], 4, "no run file"],
    [[r1, "9", "--by", sha], 4, "no finding 9"],
    [[r1, "2", "--by", sha], 2, "links a bug"],
    [[r1, "1", "--by", r2], 2, "already resolved by"],
    [[r1, "3", "--by", SHA_ABSENT], 2, "commit-not-found"],
    [[r1, "3", "--by", r1], 2, "run-is-self"],
    [[r2, "1", "--by", r1], 2, "run-not-later"],
    [[r1, "3", "--by", "PR #12"], 2, "bad-evidence"],
    [[r1, "3", "--by", sha, "--date", "2026-02-30"], 2, "bad-date"],
    [[r1, "3"], 2, "--by"],
  ];
  for (const [args, code, says] of refusals) {
    const b1 = readFileSync(p1, "utf8");
    const b2 = readFileSync(p2, "utf8");
    const r = run(root, "--resolve-finding", ...args);
    assert.equal(r.code, code, `${args.join(" ")}\n${r.out}`);
    assert.ok(r.out.includes(says), `${args.join(" ")}: ${r.out}`);
    assert.equal(
      readFileSync(p1, "utf8"),
      b1,
      `${args.join(" ")} wrote nothing`,
    );
    assert.equal(
      readFileSync(p2, "utf8"),
      b2,
      `${args.join(" ")} wrote nothing`,
    );
  }

  // A later run as evidence, and the default date is today (UTC).
  const later = run(root, "--resolve-finding", r1, "3", "--by", r2);
  assert.equal(later.code, 0, later.out);
  const today = new Date().toISOString().slice(0, 10);
  assert.ok(
    readFileSync(p1, "utf8").includes(
      `| note — resolved ${today} by \`${r2}\` |`,
    ),
  );
  assert.equal(
    run(root, "--check").code,
    0,
    "everything the writer wrote verifies",
  );
  rmSync(root, { recursive: true, force: true });
});

test("CLI: --resolve-finding keeps a CRLF row's line ending (task 212)", () => {
  const { root, sha } = gitCorpus();
  run(root, "--init");
  const p = path.join(root, "docs/qa/runs/A.1/2026-10-16-lan.md");
  mkdirSync(path.dirname(p), { recursive: true });
  const crlf = findingsFile(["| 1 | /a | x | Minor | note |"]).replace(
    /\n/g,
    "\r\n",
  );
  writeFileSync(p, crlf);
  assert.equal(
    run(
      root,
      "--resolve-finding",
      "runs/A.1/2026-10-16-lan.md",
      "1",
      "--by",
      sha,
      "--date",
      "2026-10-16",
    ).code,
    0,
  );
  assert.equal(
    readFileSync(p, "utf8"),
    crlf.replace(
      "| note |\r\n",
      `| note — resolved 2026-10-16 by \`${sha}\` |\r\n`,
    ),
  );
  rmSync(root, { recursive: true, force: true });
});

test("a run file with no markers yields the same --findings, --json and --check output as before task 212", () => {
  const root = corpus();
  run(root, "--init");
  writeRun(root, "runs/A.1/2026-09-21-lan.md", [
    "| 1 | /health | no redis field | Minor | note |",
  ]);
  assert.deepEqual(JSON.parse(run(root, "--findings", "--json").out), [
    {
      n: 1,
      where: "/health",
      what: "no redis field",
      severity: "Minor",
      filedAs: "note",
      bug: null,
      run: "runs/A.1/2026-09-21-lan.md",
      bugStatus: null,
    },
  ]);
  assert.equal(
    run(root, "--findings").out,
    "runs/A.1/2026-09-21-lan.md\n   1  Minor    /health — no redis field  [note]\nfindings: 1 open (1 unfiled, 0 in open bugs) · 0 closed — --all to include them\n",
  );
  const check = run(root, "--check");
  assert.equal(check.code, 0);
  assert.doesNotMatch(check.out, /resolution/);
  rmSync(root, { recursive: true, force: true });
});

test("the run template, SKILL.md and README define the resolution marker identically and name --resolve-finding its only writer (task 212)", () => {
  const skillDir = path.resolve(__dirname, "../../../skills/qa-next");
  const read = (p) => readFileSync(path.join(skillDir, p), "utf8");
  const GRAMMAR = "— resolved YYYY-MM-DD by `<evidence>`";
  for (const file of ["assets/run.template.md", "SKILL.md", "README.md"]) {
    const text = read(file);
    assert.ok(text.includes(GRAMMAR), `${file} states the grammar verbatim`);
    assert.match(text, /--resolve-finding/, `${file} names the writer`);
  }
  const skill = read("SKILL.md");
  const never = skill.slice(
    skill.indexOf("## What this skill never does"),
    skill.indexOf("## Running as a loop"),
  );
  assert.match(
    never,
    /Overwrite a previous run file[^\n]*--resolve-finding/,
    "the one exception is stated where the rule is",
  );
  const step5 = skill.slice(
    skill.indexOf("## Step 5"),
    skill.indexOf("## Step 6"),
  );
  assert.match(
    step5,
    /resolv/i,
    "Step 5 stages the earlier run files a run resolved findings in",
  );
});

test("CLI: --resolve-finding replaces a marker that no longer holds, and reports success only over one that does (task 212, QA cycle 1 CR-1)", () => {
  const { root, sha } = gitCorpus();
  run(root, "--init");
  const r1 = "runs/A.5/2026-10-16-lan.md";
  const p1 = writeRun(root, r1, ["| 1 | /a | wording | Minor | note |"]);
  const r2 = "runs/A.5/2026-10-16-lan-02.md";
  const p2 = writeRun(root, r2, ["| 1 | /b | x | Minor | note |"]);
  assert.equal(
    run(root, "--resolve-finding", r1, "1", "--by", r2, "--date", "2026-10-16")
      .code,
    0,
  );
  rmSync(p2);
  // The marker no longer holds: the same evidence is NOT "already resolved".
  const same = run(root, "--resolve-finding", r1, "1", "--by", r2);
  assert.equal(same.code, 2, same.out);
  assert.match(same.out, /run-not-found/);
  assert.doesNotMatch(same.out, /already resolved/);
  assert.match(
    run(root, "--check").out,
    /resolution does not hold \(run-not-found\)/,
  );
  // New, valid evidence replaces it — one marker, not two.
  const fixed = run(
    root,
    "--resolve-finding",
    r1,
    "1",
    "--by",
    sha,
    "--date",
    "2026-10-17",
  );
  assert.equal(fixed.code, 0, fixed.out);
  assert.match(
    fixed.out,
    /replaced a resolution that did not hold \(run-not-found\)/,
  );
  const row = readFileSync(p1, "utf8")
    .split("\n")
    .find((l) => l.startsWith("| 1 |"));
  assert.equal(
    row,
    `| 1 | /a | wording | Minor | note — resolved 2026-10-17 by \`${sha}\` |`,
  );
  assert.equal(run(root, "--check").code, 0);
  // Once it holds again, other evidence is refused and the same evidence is a no-op.
  assert.equal(run(root, "--resolve-finding", r1, "1", "--by", r2).code, 2);
  assert.match(
    run(root, "--resolve-finding", r1, "1", "--by", sha).out,
    /already resolved/,
  );
  rmSync(root, { recursive: true, force: true });
});

test("CLI: --resolve-finding refuses a finding number two rows share, writing nothing (task 212, QA cycle 1 CR-3)", () => {
  const { root, sha } = gitCorpus();
  run(root, "--init");
  const r1 = "runs/A.5/2026-10-16-lan.md";
  const p1 = writeRun(root, r1, [
    "| 1 | /a | first | Minor | note |",
    "| 1 | /b | second | Minor | note |",
  ]);
  const before = readFileSync(p1, "utf8");
  const r = run(root, "--resolve-finding", r1, "1", "--by", sha);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /2 findings numbered 1/);
  assert.equal(readFileSync(p1, "utf8"), before);
  rmSync(root, { recursive: true, force: true });
});

test("CLI: --resolve-finding reads its row back and refuses a marker the table would not hold (task 212, QA cycle 2 CR2)", () => {
  const { root } = gitCorpus();
  run(root, "--init");
  const r1 = "runs/A.5/2026-10-16-lan.md";
  const p1 = writeRun(root, r1, ["| 1 | /a | x | Minor | note |"]);
  // Later run files whose names verify but would break the cell: a pipe splits it, a backtick
  // ends the marker's evidence early. Both are run names runPathFor does not refuse.
  for (const name of ["2026-10-17-a|b.md", "2026-10-17-a`b.md"]) {
    writeRun(root, `runs/A.5/${name}`, ["| 1 | /b | y | Minor | note |"]);
    const before = readFileSync(p1, "utf8");
    const r = run(
      root,
      "--resolve-finding",
      r1,
      "1",
      "--by",
      `runs/A.5/${name}`,
    );
    assert.equal(r.code, 2, `${name}: ${r.out}`);
    assert.match(r.out, /would not read back/);
    assert.equal(readFileSync(p1, "utf8"), before, `${name} wrote nothing`);
  }
  rmSync(root, { recursive: true, force: true });
});

test("CLI: replacing a stale marker drops every trailing marker and its dash, whatever the dash (task 212, QA cycle 2 CR-6)", () => {
  const { root, sha } = gitCorpus();
  run(root, "--init");
  const r1 = "runs/A.5/2026-10-16-lan.md";
  const p1 = writeRun(root, r1, [
    "| 1 | /a | x | Minor | note - resolved 2026-10-16 by `runs/A.5/gone-1.md` — resolved 2026-10-16 by `runs/A.5/gone-2.md` |",
  ]);
  const r = run(
    root,
    "--resolve-finding",
    r1,
    "1",
    "--by",
    sha,
    "--date",
    "2026-10-17",
  );
  assert.equal(r.code, 0, r.out);
  assert.equal(
    readFileSync(p1, "utf8")
      .split("\n")
      .find((l) => l.startsWith("| 1 |")),
    `| 1 | /a | x | Minor | note — resolved 2026-10-17 by \`${sha}\` |`,
  );
  rmSync(root, { recursive: true, force: true });
});

test("SKILL.md Step 5's staging block lists exactly the tracked run files a run edited — executed, not read (task 212, QA cycles 2–3 CR1)", () => {
  const skill = readFileSync(
    path.resolve(__dirname, "../../../skills/qa-next/SKILL.md"),
    "utf8",
  );
  const step5 = skill.slice(
    skill.indexOf("## Step 5"),
    skill.indexOf("## Step 6"),
  );
  const blocks = [...step5.matchAll(/```bash\n([\s\S]*?)```/g)].map(
    (m) => m[1],
  );
  const block = blocks.find((b) => b.includes("--changed-runs"));
  assert.ok(block, "Step 5 carries the tree-derived staging block");
  // The registry directory is the tool's to resolve; a shell default ignored qaNext.registryPath (QA cycle 3).
  assert.doesNotMatch(step5, /REGISTRY_DIR/);
  const { root } = gitCorpus();
  const git = (...a) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.email=qa@example.invalid",
        "-c",
        "user.name=qa",
        "-c",
        "commit.gpgsign=false",
        ...a,
      ],
      { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
    );
  writeRun(root, "runs/A.4/2026-10-15-lan.md", [
    "| 1 | /a | x | Minor | note |",
  ]);
  writeRun(root, "runs/A.5/2026-10-15-lan.md", [
    "| 1 | /b | y | Minor | note |",
  ]);
  git("add", "-A");
  git("commit", "-q", "-m", "runs");
  // This run: a new (untracked) run file, and one earlier run edited by --resolve-finding.
  writeRun(root, "runs/A.5/2026-10-16-lan.md", [
    "| 1 | /c | z | Minor | note |",
  ]);
  const edited = path.join(root, "docs/qa/runs/A.4/2026-10-15-lan.md");
  writeFileSync(
    edited,
    readFileSync(edited, "utf8").replace(
      "| note |",
      "| note — resolved 2026-10-16 by `runs/A.5/2026-10-16-lan.md` |",
    ),
  );
  const out = execFileSync(
    "bash",
    [
      "-c",
      block.replace(".agents/skills/qa-next/scripts/uat-status.mjs", TOOL),
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(out, "docs/qa/runs/A.4/2026-10-15-lan.md\n");
  rmSync(root, { recursive: true, force: true });
});

test("CLI: --changed-runs lists the edited run files under the registry it is given, not under docs/qa (task 212, QA cycle 3 CR1)", () => {
  const { root } = gitCorpus();
  const git = (...a) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.email=qa@example.invalid",
        "-c",
        "user.name=qa",
        "-c",
        "commit.gpgsign=false",
        ...a,
      ],
      { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
    );
  const REGISTRY = "quality/uat/uat-registry.md";
  const put = (rel, text) => {
    const p = path.join(root, rel);
    mkdirSync(path.dirname(p), { recursive: true });
    writeFileSync(p, text);
  };
  put(
    "quality/uat/runs/A.1/2026-10-15-lan.md",
    findingsFile(["| 1 | /a | x | Minor | note |"]),
  );
  put(
    "docs/qa/runs/A.1/2026-10-15-lan.md",
    findingsFile(["| 1 | /a | x | Minor | note |"]),
  );
  git("add", "-A");
  git("commit", "-q", "-m", "runs");
  put(
    "quality/uat/runs/A.1/2026-10-16-lan.md",
    findingsFile(["| 1 | /b | y | Minor | note |"]),
  );
  assert.equal(
    run(
      root,
      "--registry",
      REGISTRY,
      "--resolve-finding",
      "runs/A.1/2026-10-15-lan.md",
      "1",
      "--by",
      "runs/A.1/2026-10-16-lan.md",
    ).code,
    0,
  );
  // A stray edit under the default directory is not this registry's and is not listed.
  put("docs/qa/runs/A.1/2026-10-15-lan.md", "edited\n");
  const r = run(root, "--registry", REGISTRY, "--changed-runs");
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out, "quality/uat/runs/A.1/2026-10-15-lan.md\n");
  rmSync(root, { recursive: true, force: true });
});

test("CLI: --changed-runs outside a git work tree is a refusal, not an empty list (task 212)", () => {
  const root = corpus();
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(root) };
  let code = 0;
  let out = "";
  try {
    out = execFileSync("node", [TOOL, "--root", root, "--changed-runs"], {
      encoding: "utf8",
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e) {
    code = e.status;
    out = `${e.stdout ?? ""}${e.stderr ?? ""}`;
  }
  assert.equal(code, 2, out);
  assert.match(out, /--changed-runs needs a git work tree/);
  rmSync(root, { recursive: true, force: true });
});
