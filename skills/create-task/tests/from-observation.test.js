"use strict";
/**
 * create-task --from-observation: the seed, the refusal, and the park round trip
 * (task.150, obs #147).
 *
 * `seedFromObservations` turns observation-log entries into the answers
 * create-task would otherwise have asked for, and into the `set-status` vectors
 * that park those entries. The vectors are only worth anything if the REAL
 * engine accepts them. So the round trip below runs them through
 * `observation-log.js`'s own `run()` against a scratch workspace and reads the
 * result back with `scan`, instead of asserting the vector's shape.
 *
 * The scratch workspace is REPO-LOCAL, never `os.tmpdir()`: the engine refuses
 * `/tmp` as ephemeral, so a tmpdir workspace is green on macOS (`/var/folders`)
 * and red in Linux CI. Same pattern and in-process assertion as
 * the observation-log engine's own test suite (its SCRATCH_ROOT). That suite is
 * named here without its path on purpose: a `shared/resources/` literal in a
 * skill's .js file is a bundling instruction, and would copy the suite into this
 * skill's references/.
 *
 * The engine is required by REPOSITORY path, not through `.agents/skills`, which
 * is a gitignored local symlink that CI does not have.
 *
 * Run: node --test skills/create-task/tests/from-observation.test.js
 */

const fs = require("fs");
const path = require("path");
const test = require("node:test");
const assert = require("node:assert/strict");

const lib = require("../scripts/lib.js");

const REPO = path.join(__dirname, "..", "..", "..");
const engine = require(
  path.join(REPO, "shared", "resources", "observation-log.js"),
);
const { CARD_TITLE_MAX } = require(
  path.join(REPO, "shared", "resources", "jira-sync.js"),
);

const SCRATCH_ROOT = path.join(REPO, ".observation-log-test-tmp");
fs.mkdirSync(SCRATCH_ROOT, { recursive: true });
const SCRATCH_REFUSAL = engine.ephemeralReason(fs.realpathSync(SCRATCH_ROOT));
if (SCRATCH_REFUSAL) {
  throw new Error(
    `scratch base ${SCRATCH_ROOT} is classified ephemeral (${SCRATCH_REFUSAL}) — the round trip would fail for a reason unrelated to what it asserts`,
  );
}

// Real-shaped entries: frontmatter keys as `renderObservation` writes them, and
// the Issue → Improvement → Principle body. The #128 title is the observation's
// own, 144 characters: the case the title bound exists for.
const OBS_128_TITLE =
  "create-task: frontmatter title unbounded — task.123 published a 252-char paragraph as the GitHub issue title; card preflight does not read title";

// `file` is part of a scan entry, and it is the entry's identity: set-status
// resolves `--id N` by the file's numeric prefix (findById), never the frontmatter.
function entry(
  id,
  {
    title,
    status = "open",
    skill = ["create-task"],
    improvement,
    file = `${String(id).padStart(4, "0")}-observation.md`,
  } = {},
) {
  return {
    frontmatter: {
      file,
      id,
      title: title || `create-task: short observation ${id}`,
      status,
      parked_until: "",
      type: "internal",
      skill,
      siblings_checked: "none",
    },
    body: [
      "## Issue",
      "",
      `What went wrong in observation ${id}. A second sentence.`,
      "",
      "## Improvement",
      "",
      improvement ||
        `Do the thing for ${id}. Then the rest of the paragraph,\nwrapped across lines.`,
      "",
      "## Principle",
      "",
      `The rule behind ${id}.`,
      "",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// planSeedRuns — one seed run per destination task (task 373, obs #241)
// ---------------------------------------------------------------------------
test("planSeedRuns: one group is one run carrying every id", () => {
  assert.deepEqual(
    lib.planSeedRuns([180, 181], [{ taskId: 373, ids: [180, 181] }]),
    [{ taskId: 373, TASK_ID: "373", OBS_IDS: "180,181" }],
  );
});

test("planSeedRuns: two groups are two runs with disjoint ids", () => {
  assert.deepEqual(
    lib.planSeedRuns(
      [180, 181, 204],
      [
        { taskId: 373, ids: [180, 204] },
        { taskId: 374, ids: [181] },
      ],
    ),
    [
      { taskId: 373, TASK_ID: "373", OBS_IDS: "180,204" },
      { taskId: 374, TASK_ID: "374", OBS_IDS: "181" },
    ],
  );
});

test("planSeedRuns: every partition defect is refused, naming the id or task", () => {
  const two = [180, 181];
  const g = (taskId, ...ids) => ({ taskId, ids });
  const cases = [
    [two, [g(373, 180)], /observation #181 is in no group/],
    [
      two,
      [g(373, 180, 181), g(374, 181)],
      /#181 is in both task\.373 and task\.374/,
    ],
    [two, [g(373, 180, 181), g(374, 999)], /999 in task\.374 was not selected/],
    [two, [g(373, 180), g(373, 181)], /task\.373 has two groups/],
    [two, [g("373", 180, 181)], /taskId "373" is not a positive integer/],
    [two, [g(0, 180, 181)], /taskId 0 is not a positive integer/],
    [two, [g(373, 180, 181), g(374)], /task\.374 has no observation ids/],
    [two, [], /no task groups/],
    [[], [g(373, 180)], /no observation ids are selected/],
    [[180, 180], [g(373, 180)], /#180 is selected twice/],
    [["180"], [g(373, "180")], /selected id "180" is not a positive integer/],
  ];
  for (const [selected, groups, message] of cases) {
    assert.throws(
      () => lib.planSeedRuns(selected, groups),
      message,
      JSON.stringify({ selected, groups }),
    );
  }
});

test("parseObservationBody splits the three sections, and a missing one is empty", () => {
  const { body } = entry(7);
  const s = lib.parseObservationBody(body);
  assert.equal(s.issue, "What went wrong in observation 7. A second sentence.");
  assert.match(s.improvement, /^Do the thing for 7\./);
  assert.equal(s.principle, "The rule behind 7.");
  assert.deepEqual(lib.parseObservationBody("## Issue\n\nonly this\n"), {
    issue: "only this",
    improvement: "",
    principle: "",
  });
  // A whole file (frontmatter included) parses too, because the frontmatter has
  // no `## ` lines. That is how the skill passes it.
  const file = `---\nid: 7\ntitle: "t"\n---\n\n${body}`;
  assert.equal(lib.parseObservationBody(file).principle, "The rule behind 7.");
});

test("seed: ids, references and the Change Log description are ascending; tags are the skill union plus `observation`", () => {
  const seed = lib.seedFromObservations(
    [
      entry(135, { skill: ["create-task", "review-task"] }),
      entry(124),
      entry(127),
    ],
    { taskId: 150 },
  );
  assert.deepEqual(seed.ids, [124, 127, 135]);
  assert.deepEqual(
    seed.references.map((r) => r.split(" — ")[0]),
    ["Observation #124", "Observation #127", "Observation #135"],
  );
  assert.equal(
    seed.changeLogDescription,
    "Initial draft — cut from observations #124, #127, #135",
  );
  assert.deepEqual(seed.tags, ["create-task", "review-task", "observation"]);
  assert.equal(
    seed.description,
    "Do the thing for 124. Do the thing for 127. Do the thing for 135.",
  );
});

test("seed: a single short entry gives a title with the skill prefix removed", () => {
  const seed = lib.seedFromObservations(
    [entry(9, { title: "create-task: a short name" })],
    {
      taskId: 150,
    },
  );
  assert.equal(seed.title, "a short name");
  assert.equal(seed.titleReason, null);
  assert.equal(
    seed.changeLogDescription,
    "Initial draft — cut from observation #9",
  );
});

test("seed: an over-bound source title gives `title: null` (obs #128's own 144-char title)", () => {
  assert.equal(OBS_128_TITLE.length, 144);
  const seed = lib.seedFromObservations(
    [entry(128, { title: OBS_128_TITLE })],
    { taskId: 150 },
  );
  assert.equal(seed.title, null);
  assert.equal(seed.titleReason, "over-bound");
  // The bound is the shared constant, not a local number: a title exactly at it passes.
  const bare = "x".repeat(CARD_TITLE_MAX - "[Task 150] ".length);
  const atBound = lib.seedFromObservations([entry(1, { title: bare })], {
    taskId: 150,
  });
  assert.equal(`[Task 150] ${atBound.title}`.length, CARD_TITLE_MAX);
  const overBound = lib.seedFromObservations(
    [entry(1, { title: `${bare}x` })],
    { taskId: 150 },
  );
  assert.equal(overBound.titleReason, "over-bound");
});

test("seed: an Improvement that opens with a numbered list seeds its first sentence, not the marker (obs #291)", () => {
  const seed = lib.seedFromObservations(
    [
      entry(290, {
        improvement:
          "1. In code-review-prompt.md, state that file_line is the head line.\n2. Add a check.",
      }),
    ],
    { taskId: 194 },
  );
  assert.equal(
    seed.description,
    "In code-review-prompt.md, state that file_line is the head line.",
  );
  assert.equal(seed.descriptionReason, null);
  const bullet = lib.seedFromObservations(
    [
      entry(291, {
        improvement:
          "- Skip a leading list marker before matching the sentence.",
      }),
    ],
    { taskId: 194 },
  );
  assert.equal(
    bullet.description,
    "Skip a leading list marker before matching the sentence.",
  );
});

test("seed: an abbreviation's dot does not end the sentence (obs #101)", () => {
  // The task.233 Improvement, verbatim: "e.g." cut it to a 66-char fragment
  // that cleared the length floor.
  const seed = lib.seedFromObservations(
    [
      entry(101, {
        improvement:
          'Make the `done` template say only what acceptance establishes, e.g. "checked and\nconfirmed working", and nothing more. A second sentence.',
      }),
    ],
    { taskId: 233 },
  );
  assert.equal(
    seed.description,
    'Make the `done` template say only what acceptance establishes, e.g. "checked and confirmed working", and nothing more.',
  );
  assert.equal(seed.descriptionReason, null);
  for (const abbr of ["i.e.", "vs.", "cf."]) {
    const s = lib.seedFromObservations(
      [
        entry(1, {
          improvement: `Read the host once, ${abbr} through host_of. More.`,
        }),
      ],
      { taskId: 1 },
    );
    assert.equal(
      s.description,
      `Read the host once, ${abbr} through host_of.`,
      abbr,
    );
  }
  // "etc." can end a sentence: it does when a capital follows, not otherwise.
  const etc = lib.seedFromObservations(
    [
      entry(1, {
        improvement: "Cover the logs, traces, etc. Then add a test.",
      }),
    ],
    { taskId: 1 },
  );
  assert.equal(etc.description, "Cover the logs, traces, etc.");
  const etcMid = lib.seedFromObservations(
    [
      entry(1, {
        improvement: "Cover the logs, traces, etc. as one record. More.",
      }),
    ],
    { taskId: 1 },
  );
  assert.equal(
    etcMid.description,
    "Cover the logs, traces, etc. as one record.",
  );
});

test("seed: a lead-in to a list is refused, not written as the description (obs #101, #109)", () => {
  // The obs #109 Improvement shape: the first sentence is "Choose one, or
  // both:" and the list marker "1." closed it — 23 chars, past the floor.
  const improvement =
    "Choose one, or both:\n\n1. The QA loop applies doc-only findings on APPROVE.\n2. finalise gives the docs prompt a severity.";
  const seed = lib.seedFromObservations([entry(109, { improvement })], {
    taskId: 237,
  });
  assert.equal(seed.description, null);
  assert.equal(seed.descriptionReason, "list-lead-in");
  // One lead-in among several entries still refuses: a description built
  // from the others would describe only part of the task.
  const two = lib.seedFromObservations(
    [entry(109, { improvement }), entry(2)],
    { taskId: 237 },
  );
  assert.equal(two.description, null);
  assert.equal(two.descriptionReason, "list-lead-in");
  // A colon inside a sentence is not a lead-in.
  const colon = lib.seedFromObservations(
    [
      entry(1, {
        improvement: "Two fixes: refuse the fragment and ask. Then test.",
      }),
    ],
    { taskId: 1 },
  );
  assert.equal(colon.description, "Two fixes: refuse the fragment and ask.");
});

test("seed: a description under the minimum is refused, not written (obs #291)", () => {
  const seed = lib.seedFromObservations(
    [entry(5, { improvement: "Fix it." })],
    { taskId: 150 },
  );
  assert.equal(seed.description, null);
  assert.equal(seed.descriptionReason, "too-short");
});

test("seed: two or more entries never name the task themselves", () => {
  const seed = lib.seedFromObservations([entry(1), entry(2)], { taskId: 150 });
  assert.equal(seed.title, null);
  assert.equal(seed.titleReason, "multiple-entries");
});

test("seed: an entry that is not `open` is refused, naming its status", () => {
  for (const status of ["parked", "actioned"]) {
    assert.throws(
      () =>
        lib.seedFromObservations([entry(1), entry(147, { status })], {
          taskId: 150,
        }),
      new RegExp(`observation #147 is ${status} — it already has a home`),
    );
  }
});

test("seed: a frontmatter id that disagrees with the file id is refused (TASK-150-BUG-1, -3)", () => {
  // The file `0124-observation.md` is entry #124 to set-status. Each frontmatter
  // id below was once ACCEPTED and converted ("0x10" → 16, "1e2" → 100, "" → 0),
  // so the park vector named a different entry. Now any disagreement refuses.
  const refused = [
    "",
    "0x10",
    "1e2",
    "-3",
    "0",
    " 12 ",
    "1.5",
    "0124",
    0,
    -1,
    1.5,
    12,
    "12",
    null,
    undefined,
    9007199254740993,
    1e21,
  ];
  for (const id of refused) {
    assert.throws(
      () =>
        lib.seedFromObservations([entry(id, { file: "0124-observation.md" })], {
          taskId: 150,
        }),
      /does not match its file id 124/,
      `frontmatter id ${JSON.stringify(id)} must be refused`,
    );
  }
  for (const id of [124, "124"]) {
    const seed = lib.seedFromObservations(
      [entry(id, { file: "0124-observation.md" })],
      { taskId: 150 },
    );
    assert.equal(
      seed.park[0][2],
      "124",
      `id ${JSON.stringify(id)} is accepted as itself`,
    );
  }
});

test("seed: an entry whose file gives no safe id is refused; two entries naming one id are refused", () => {
  for (const file of [
    "",
    "observation.md",
    "0-x.md",
    "x-0005.md",
    "9007199254740993-x.md",
  ]) {
    assert.throws(
      () => lib.seedFromObservations([entry(5, { file })], { taskId: 150 }),
      /has no usable file id/,
      `file ${JSON.stringify(file)} must be refused`,
    );
  }
  // No `file` at all (a raw frontmatter, not a scan entry). The fixture's
  // default parameter would supply one, so delete it explicitly.
  const noFile = entry(5);
  delete noFile.frontmatter.file;
  assert.throws(
    () => lib.seedFromObservations([noFile], { taskId: 150 }),
    /has no usable file id/,
  );
  // A path is accepted: the scan entry's `file` is a basename, but a caller may pass a path.
  assert.equal(
    lib.seedFromObservations([entry(5, { file: "log/0005-x.md" })], {
      taskId: 150,
    }).park[0][2],
    "5",
  );
  assert.throws(
    () =>
      lib.seedFromObservations(
        [entry(5), entry(5, { file: "0005-other.md" })],
        { taskId: 150 },
      ),
    /#5 is named by more than one entry/,
  );
});

test("seed on REAL scan output: a malformed frontmatter id is refused, not parked on another entry (TASK-150-BUG-3)", () => {
  // Scan runs parseInt on the id: `id: 1e2` in 0005-*.md arrives as 1, and the
  // cycle-1 guard, which read that 1, emitted `--id 1` — parking 0001-*. This
  // test drives the seed with what scan actually returns, not a raw value.
  const ws = fs.mkdtempSync(path.join(SCRATCH_ROOT, "from-observation-scan-"));
  try {
    assert.equal(engine.run(["init", "--workspace", ws, "--json"]).exitCode, 0);
    const logDir = path.join(ws, "skill-observations", "observation-log");
    const write = (name, id) =>
      fs.writeFileSync(
        path.join(logDir, name),
        `---\nid: ${id}\ntitle: "create-task: t"\nstatus: open\nskill:\n  - create-task\n---\n\n## Improvement\n\nDo it.\n`,
      );
    write("0001-bystander.md", "1");
    write("0005-malformed.md", "1e2");
    const scanned = engine.run(["scan", "--workspace", ws, "--json"]).entries;
    const malformed = scanned.find((e) => e.file === "0005-malformed.md");
    assert.ok(malformed, "non-vacuity: the malformed entry is scanned");
    assert.equal(
      malformed.id,
      1,
      "precondition: scan reads `id: 1e2` as 1 — the shape that bypassed the cycle-1 guard",
    );
    assert.throws(
      () =>
        lib.seedFromObservations([{ frontmatter: malformed, body: "" }], {
          taskId: 150,
        }),
      /0005-malformed\.md has frontmatter id 1, which does not match its file id 5/,
    );
    const bystander = scanned.find((e) => e.file === "0001-bystander.md");
    assert.deepEqual(
      lib
        .seedFromObservations([{ frontmatter: bystander, body: "" }], {
          taskId: 150,
        })
        .park[0].slice(0, 3),
      ["set-status", "--id", "1"],
      "a well-formed entry still seeds from scan output",
    );
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("seed: status is read by the engine's statusOf, so an entry the log lists as open is open (TASK-150-BUG-2)", () => {
  for (const status of [" open ", "", null]) {
    const fm = { ...entry(5).frontmatter, status };
    assert.equal(
      engine.statusOf(fm),
      "open",
      "precondition: the engine reads this status as open",
    );
    assert.doesNotThrow(
      () =>
        lib.seedFromObservations([{ frontmatter: fm, body: "" }], {
          taskId: 150,
        }),
      `status ${JSON.stringify(status)} must be accepted`,
    );
  }
});

test("seed: the agreement check reads the RAW frontmatter id from the file text, not scan's parseInt", () => {
  // Scan reads `id: 7abc` as 7, which matches file 0007 — checking that value
  // checks the parser against itself (cycle-3 CR-3). The file text is what the
  // skill passes as `body`, and its header still says `7abc`.
  const fm = {
    file: "0007-x.md",
    id: 7,
    title: "create-task: t",
    status: "open",
  };
  const text = (id) =>
    `---\nid: ${id}\ntitle: "t"\nstatus: open\n---\n\n## Improvement\n\nDo it.\n`;
  for (const raw of ["7abc", "5e2", "0x7", "8"]) {
    assert.throws(
      () =>
        lib.seedFromObservations([{ frontmatter: fm, body: text(raw) }], {
          taskId: 150,
        }),
      /does not match its file id 7/,
      `raw id ${raw} must be refused`,
    );
  }
  for (const raw of ["7", '"7"']) {
    assert.doesNotThrow(() =>
      lib.seedFromObservations([{ frontmatter: fm, body: text(raw) }], {
        taskId: 150,
      }),
    );
  }
});

test("park vectors carry --expect-status open, and the real engine refuses a same-prefix sibling and a changed entry (TASK-150-BUG-4)", () => {
  const ws = fs.mkdtempSync(path.join(SCRATCH_ROOT, "from-observation-park-"));
  try {
    assert.equal(engine.run(["init", "--workspace", ws, "--json"]).exitCode, 0);
    const logDir = path.join(ws, "skill-observations", "observation-log");
    const put = (name, id, status) =>
      fs.writeFileSync(
        path.join(logDir, name),
        `---\nid: ${id}\ntitle: "create-task: t"\nstatus: ${status}\nskill:\n  - create-task\n---\n\n## Improvement\n\nDo it.\n`,
      );
    const read = (name) => fs.readFileSync(path.join(logDir, name), "utf8");

    // 1. A sibling on the same prefix: the cycle-3 reproduction. The vector used
    //    to re-park the actioned sibling and report ok.
    put("0005-a-actioned.md", 4, "actioned");
    put("0005-b-target.md", 5, "open");
    const scanned = engine.run(["scan", "--workspace", ws, "--json"]).entries;
    const target = scanned.find((e) => e.file === "0005-b-target.md");
    const seed = lib.seedFromObservations(
      [{ frontmatter: target, body: read("0005-b-target.md") }],
      { taskId: 150 },
    );
    assert.deepEqual(seed.park[0].slice(-3), [
      "--expect-status",
      "open",
      "--json",
    ]);
    const r = engine.run([...seed.park[0], "--workspace", ws]);
    assert.equal(r.reason, "ambiguous-id", JSON.stringify(r));
    assert.match(read("0005-a-actioned.md"), /status: actioned/);
    assert.match(read("0005-b-target.md"), /status: open/);

    // 2. The entry changed between selection and parking.
    put("0009-changed.md", 9, "open");
    const nine = engine
      .run(["scan", "--workspace", ws, "--json"])
      .entries.find((e) => e.file === "0009-changed.md");
    const seed9 = lib.seedFromObservations(
      [{ frontmatter: nine, body: read("0009-changed.md") }],
      { taskId: 150 },
    );
    put("0009-changed.md", 9, "actioned"); // another session gave it a home
    const r9 = engine.run([...seed9.park[0], "--workspace", ws]);
    assert.equal(r9.reason, "status-changed", JSON.stringify(r9));
    assert.match(read("0009-changed.md"), /status: actioned/);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("round trip: the park vectors are accepted by the real engine and leave each entry parked on the task", () => {
  const ws = fs.mkdtempSync(path.join(SCRATCH_ROOT, "from-observation-"));
  try {
    const init = engine.run(["init", "--workspace", ws, "--json"]);
    assert.equal(init.exitCode, 0, JSON.stringify(init));

    const written = [];
    for (const title of [
      "first distinct observation",
      "second unrelated finding",
    ]) {
      const bodyFile = path.join(ws, `${written.length}.body.md`);
      fs.writeFileSync(bodyFile, entry(0).body);
      const w = engine.run([
        "write",
        "--workspace",
        ws,
        "--title",
        title,
        "--skill",
        written.length ? "review-task" : "create-task",
        "--siblings-checked",
        "none",
        "--body-file",
        bodyFile,
        "--json",
      ]);
      assert.equal(w.reason, "ok", JSON.stringify(w));
      written.push(Number(w.id));
    }

    const scanned = engine.run(["scan", "--workspace", ws, "--json"]);
    const entries = scanned.entries.map((fm) => ({
      frontmatter: fm,
      body: "",
    }));
    assert.equal(
      entries.length,
      2,
      "non-vacuity: both written entries are scanned",
    );

    const seed = lib.seedFromObservations(entries, { taskId: 150 });
    assert.equal(seed.park.length, 2);
    for (const vector of seed.park) {
      const r = engine.run([...vector, "--workspace", ws]);
      assert.equal(
        r.reason,
        "ok",
        `${vector.join(" ")} → ${JSON.stringify(r)}`,
      );
    }

    const after = engine.run(["scan", "--workspace", ws, "--json"]).entries;
    for (const id of written) {
      const e = after.find((x) => Number(x.id) === id);
      assert.ok(e, `entry #${id} still scanned`);
      assert.equal(e.status, "parked");
      assert.equal(e.parked_until, "task.150 merged to develop");
    }
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});
