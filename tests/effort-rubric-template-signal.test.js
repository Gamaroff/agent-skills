"use strict";
/**
 * The effort rubric's `has_integration` signal ignores template text (task 373,
 * obs #180). The rubric is prose an agent applies, so this test holds the RULE
 * as the rubric states it: the keyword list is read from the rubric's own row,
 * and `signal` below is the two-clause rule under § Signals.
 *
 * Run: node --test tests/effort-rubric-template-signal.test.js
 */

const fs = require("fs");
const path = require("path");
const test = require("node:test");
const assert = require("node:assert/strict");

const REPO = path.join(__dirname, "..");
const read = (...p) => fs.readFileSync(path.join(REPO, ...p), "utf8");

// Built with path.join: a `shared/resources/` literal in a .js file is a
// bundling instruction.
const RUBRIC = read("shared", "resources", "effort-estimation-rubric.md");
// The two templates are the ones the RUBRIC names, by installed path, mapped to
// their source directory here. Without this the rubric's exclusion rule could be
// deleted and every test would stay green.
const NAMED = [
  ...new Set(
    [...RUBRIC.matchAll(/\.agents\/(skills\/[\w-]+\/resources\/[\w.-]+)/g)].map(
      (m) => m[1],
    ),
  ),
];
assert.deepEqual(
  NAMED,
  [
    "skills/create-task/resources/task-template.md",
    "skills/create-story/resources/story-template.yaml",
  ],
  "the rubric names the task and story templates whose lines it excludes",
);
const [TASK_TEMPLATE, STORY_TEMPLATE] = NAMED.map((p) => read(p));

function keywords() {
  const rows = RUBRIC.split("\n").filter((l) =>
    l.startsWith("| `has_integration` |"),
  );
  assert.equal(rows.length, 1, "the rubric has one has_integration row");
  const found = [...rows[0].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(found.length >= 6, `keyword list read from the row: ${found}`);
  return found;
}

// The `template: |` block scalars of the story template, indentation stripped.
function storyTemplateText(yaml) {
  const out = [];
  let indent = null;
  for (const line of yaml.split("\n")) {
    const lead = line.length - line.trimStart().length;
    if (indent !== null) {
      if (line.trim() === "" || lead > indent) {
        out.push(line.trim());
        continue;
      }
      indent = null;
    }
    if (/^\s*template:\s*\|/.test(line)) indent = lead;
  }
  return out.join("\n");
}

const normalise = (line) => line.trim().replace(/^([-*] )\[[xX]\]/, "$1[ ]");

// A leading `**Label**:`, after any list marker or checkbox.
const LABEL = /^(?:[-*] (?:\[ \] )?|\d+\. )?(\*\*[^*]+\*\*:?)/;
const labelOf = (line) => line.match(LABEL)?.[1];

function signal(body, template) {
  const lines = template.split("\n").map(normalise);
  const templateLines = new Set(lines);
  const templateLabels = new Set(lines.map(labelOf).filter(Boolean));
  const words = keywords().map((k) => k.toLowerCase());
  return body
    .split("\n")
    .map(normalise)
    .filter((l) => !l.startsWith("#") && !templateLines.has(l))
    .map((l) =>
      templateLabels.has(labelOf(l)) ? l.slice(l.match(LABEL)[0].length) : l,
    )
    .some((l) => words.some((w) => l.toLowerCase().includes(w)));
}

// The same scan with no exclusion, for the non-vacuity assertions.
const rawScan = (body) =>
  keywords().some((k) => body.toLowerCase().includes(k.toLowerCase()));

test("an empty template scores has_integration false, and only because of the exclusion", () => {
  for (const [name, template] of [
    ["task", TASK_TEMPLATE],
    ["story", storyTemplateText(STORY_TEMPLATE)],
  ]) {
    assert.ok(rawScan(template), `${name} template holds no keyword at all`);
    assert.equal(signal(template, template), false, `${name} template`);
  }
});

test("a ticked template criterion is still the template's text", () => {
  const line = TASK_TEMPLATE.split("\n").find(
    (l) => l.startsWith("- [ ]") && rawScan(l),
  );
  assert.ok(line, "the task template has a checkbox line holding a keyword");
  assert.equal(
    signal(line.replace("- [ ]", "- [x]"), TASK_TEMPLATE),
    false,
    line,
  );
});

test("tasks 321, 322 and 323 score false: their only hit was the template's heading", () => {
  const tasks = fs.readdirSync(path.join(REPO, "docs", "tasks"));
  for (const id of [321, 322, 323]) {
    const dir = tasks.find((d) => d.startsWith(`task.${id}.`));
    assert.ok(dir, `task ${id} is committed`);
    const doc = read("docs", "tasks", dir, `${dir}.md`);
    assert.ok(rawScan(doc), `task ${id} holds no keyword at all`);
    assert.equal(signal(doc, TASK_TEMPLATE), false, `task ${id}`);
  }
});

// A skill that restates the keyword list applies it without the two clauses
// (T373-QA-3), so the list lives in the rubric alone. Every SKILL.md is searched.
test("no SKILL.md restates the rubric's keyword list", () => {
  const quoted = keywords().flatMap((k) => [`\`${k}\``, `"${k}"`]);
  const skills = fs
    .readdirSync(path.join(REPO, "skills"))
    .filter((s) => fs.existsSync(path.join(REPO, "skills", s, "SKILL.md")));
  assert.ok(skills.includes("create-task"), "the walk reaches the skills");
  const offenders = skills.flatMap((s) =>
    read("skills", s, "SKILL.md")
      .split("\n")
      .filter((l) => quoted.filter((q) => l.includes(q)).length >= 3)
      .map((l) => `${s}: ${l}`),
  );
  assert.deepEqual(offenders, []);
});

test("a keyword the author wrote counts", () => {
  assert.equal(
    signal("The sync posts a webhook on every merge.", TASK_TEMPLATE),
    true,
  );
  assert.equal(
    signal(
      "**Migration Path**: a schema change for existing rows.",
      TASK_TEMPLATE,
    ),
    true,
  );
});

// The rubric gives one line of each kind; reading them from it keeps the rule
// stated there and the rule held here from parting.
test("a template label is not the author's word, but the text after it is", () => {
  const examples = [...RUBRIC.matchAll(/`(\*\*Migration Path\*\*: [^`]+)`/g)];
  assert.equal(examples.length, 2, "the rubric gives the two examples");
  const [ignored, counted] = examples.map((m) => m[1]);
  assert.ok(
    rawScan(ignored),
    "the first example holds a keyword, in its label",
  );
  assert.equal(signal(ignored, TASK_TEMPLATE), false, ignored);
  assert.equal(signal(counted, TASK_TEMPLATE), true, counted);
  // Only a label the template itself uses is skipped.
  assert.equal(signal("**Schema change**: one column.", TASK_TEMPLATE), true);
});
