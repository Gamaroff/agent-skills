"use strict";
/**
 * create-task § 1: look for the task that already exists (task 373, obs #219),
 * and the two SKILL.md blocks that take their input from a file (the duplicate
 * check and § 1.1's seed split). Each block is extracted from SKILL.md and run.
 *
 * Run: node --test skills/create-task/tests/overlapping-tasks.test.js
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { pathToFileURL } = require("url");
const test = require("node:test");
const assert = require("node:assert/strict");

const lib = require("../scripts/lib.js");

const REPO = path.join(__dirname, "..", "..", "..");
const SKILL = path.join(__dirname, "..");
// Built with path.join: a `shared/resources/` literal in a skill's .js file is a
// bundling instruction.
const SNIPPETS = path.join(
  REPO,
  "shared",
  "resources",
  "qa-execute-snippets.mjs",
);

function scratch(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "overlapping-tasks-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function writeTask(root, id, { status, title, description }) {
  const name = `task.${id}.fixture-${id}`;
  const dir = path.join(root, "docs", "tasks", name);
  fs.mkdirSync(dir, { recursive: true });
  const fm = ["---", `id: task.${id}`, `title: "${title}"`];
  if (description !== undefined) fm.push(`description: "${description}"`);
  if (status !== undefined) fm.push(`status: ${status}`);
  fs.writeFileSync(
    path.join(dir, `${name}.md`),
    [...fm, "---", "", "# Body", ""].join("\n"),
  );
  // A sibling artefact, which is never a task document.
  fs.writeFileSync(
    path.join(dir, `task.${id}.plan.fixture-${id}.md`),
    '---\ntitle: "tickVia plan"\nstatus: planned\n---\n',
  );
}

function tree(t) {
  const root = scratch(t);
  writeTask(root, 1, {
    status: "planned",
    title: "One",
    description: "Reads the tickVia key",
  });
  writeTask(root, 2, { status: "accepted", title: "tickVia accepted" });
  writeTask(root, 3, { status: "cancelled", title: "tickVia cancelled" });
  writeTask(root, 4, { status: "superseded", title: "tickVia superseded" });
  // No description: matched through its registry row.
  writeTask(root, 5, { status: "in-progress", title: "Five" });
  // No registry row: a parallel-batch sibling.
  writeTask(root, 6, { status: "draft", title: "Six about TICKVIA" });
  writeTask(root, 7, { status: "planned", title: "Unrelated" });
  const registry = [
    "| Number | Title | Status |",
    "| --- | --- | --- |",
    "| 1 | [One](task.1.fixture-1/task.1.fixture-1.md) | planned |",
    "| 5 | [Move the tickVia tick into the PR](task.5.fixture-5/task.5.fixture-5.md) | in-progress |",
    "",
  ].join("\n");
  fs.writeFileSync(
    path.join(root, "docs", "tasks", "task-registry.md"),
    registry,
  );
  return { root, registry, tasksRoot: path.join(root, "docs", "tasks") };
}

test("lists every open task holding a term, by description, registry title or no row at all", (t) => {
  const { tasksRoot, registry } = tree(t);
  const hits = lib.findOverlappingTasks({
    terms: ["tickvia"],
    tasksRoot,
    registryText: registry,
  });
  assert.deepEqual(
    hits.map((h) => h.id),
    [1, 5, 6],
    "accepted, cancelled and superseded tasks and plan files are not listed",
  );
  assert.deepEqual(hits[0], {
    id: 1,
    title: "One",
    status: "planned",
    path: path.join(tasksRoot, "task.1.fixture-1", "task.1.fixture-1.md"),
    matched: ["tickvia"],
  });
});

test("an empty term list and a term outside the alphabet are refused", (t) => {
  const { tasksRoot } = tree(t);
  assert.throws(
    () => lib.findOverlappingTasks({ terms: [], tasksRoot }),
    /at least one search term/,
  );
  for (const term of ["a'b", "$HOME", "two words", ""]) {
    assert.throws(
      () => lib.findOverlappingTasks({ terms: [term], tasksRoot }),
      /outside \[A-Za-z0-9\._\/-\]/,
      term,
    );
  }
});

// ---------------------------------------------------------------------------
// The SKILL.md blocks
// ---------------------------------------------------------------------------
async function block(needle) {
  const { extractBlocks } = await import(pathToFileURL(SNIPPETS));
  const hits = extractBlocks(
    fs.readFileSync(path.join(SKILL, "SKILL.md"), "utf8"),
  ).filter((b) => b.code.includes(needle));
  assert.equal(hits.length, 1, `exactly one bash block calls ${needle}`);
  return hits[0].code;
}

// A consumer-shaped tree: the block names `.agents/skills/create-task/…`.
function consumer(t) {
  const made = tree(t);
  fs.mkdirSync(path.join(made.root, ".agents", "skills"), { recursive: true });
  fs.symlinkSync(
    SKILL,
    path.join(made.root, ".agents", "skills", "create-task"),
  );
  fs.mkdirSync(path.join(made.root, ".claude", "state"), { recursive: true });
  return made;
}

function run(code, root, file, content) {
  const input = path.join(root, ".claude", "state", file);
  fs.writeFileSync(input, content);
  const r = spawnSync("bash", ["-c", code], { cwd: root, encoding: "utf8" });
  return { ...r, inputLeft: fs.existsSync(input) };
}

test("the § 1 block reads its terms from the file, prints the open matches and deletes the file", async (t) => {
  const code = await block("findOverlappingTasks");
  const { root } = consumer(t);
  const r = run(code, root, "create-task-terms.txt", "tickVia\n\n");
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(
    JSON.parse(r.stdout).map((h) => h.id),
    [1, 5, 6],
  );
  assert.equal(r.inputLeft, false, "a stale terms file is never read again");
});

test("the § 1 block refuses a term holding a quote, and runs nothing", async (t) => {
  const code = await block("findOverlappingTasks");
  const { root } = consumer(t);
  const marker = path.join(root, "marker");
  const r = run(
    code,
    root,
    "create-task-terms.txt",
    `x'; touch ${marker}; '\n`,
  );
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /outside \[A-Za-z0-9\._\/-\]/);
  assert.equal(r.stdout, "");
  assert.equal(fs.existsSync(marker), false);
});

test("the § 1.1 split block prints one slot pair per task", async (t) => {
  const code = await block("planSeedRuns");
  const { root } = consumer(t);
  const r = run(
    code,
    root,
    "create-task-seed-split.json",
    JSON.stringify({
      selected: [124, 127],
      groups: [
        { taskId: 150, ids: [124] },
        { taskId: 151, ids: [127] },
      ],
    }),
  );
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), [
    { taskId: 150, TASK_ID: "150", OBS_IDS: "124" },
    { taskId: 151, TASK_ID: "151", OBS_IDS: "127" },
  ]);
  assert.equal(r.inputLeft, false);
});

test("the § 1.1 split block refuses an id in two tasks", async (t) => {
  const code = await block("planSeedRuns");
  const { root } = consumer(t);
  const r = run(
    code,
    root,
    "create-task-seed-split.json",
    JSON.stringify({
      selected: [124],
      groups: [
        { taskId: 150, ids: [124] },
        { taskId: 151, ids: [124] },
      ],
    }),
  );
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /#124 is in both task\.150 and task\.151/);
  assert.equal(r.stdout, "");
});
