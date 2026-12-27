// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/tests/qa-read-back.test.mjs. Regenerate via `npm run bundle`.
// qa-read-back.js — the QA read-back, executed against real git repositories
// (task.149; TASK-149-BUG-2, -3, -5, -6, -7).
//
// Each case builds a scratch repository holding one work item — task-shaped or
// story-shaped — with its gate, QA report, bug report and a Change Log row, then
// breaks exactly one thing and asserts the verdict and the named problem. The
// script is what qa-task Step 12b and qa-story item 3e run; these cases are the
// behaviour those steps promise.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { loadSensitive } from "../spawn-budget.mjs";

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.join(HERE, "..", "qa-read-back.js");
const { readBack, hasUnreadText } = require(ENGINE);

const SHAPES = {
  task: { dir: "docs/tasks/task.9.x", stem: "task.9", qa: "qa-task" },
  story: {
    dir: "docs/prd/p/epics/e/stories/story.9.1.x",
    stem: "story.9.1",
    qa: "qa-story",
  },
};

function repo(shape = "task", mutate) {
  const root = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "qa-read-back-")),
  );
  const git = (...a) =>
    execFileSync("git", ["-c", "user.email=a@b", "-c", "user.name=a", ...a], {
      cwd: root,
      stdio: "ignore",
      maxBuffer: 256 * 1024 * 1024,
    });
  git("init", "-q");
  fs.writeFileSync(path.join(root, ".gitignore"), "*.log\n");
  git("add", ".gitignore");
  git("commit", "-qm", "init");
  // The PR base: criteria-drift.js's merge-base fallback, which the read-back re-runs (task.248).
  git("update-ref", "refs/remotes/origin/develop", "HEAD");
  const { dir: d, stem, qa } = SHAPES[shape];
  const dir = path.join(root, d);
  fs.mkdirSync(dir, { recursive: true });
  const doc = path.join(dir, `${path.basename(d)}.md`);
  fs.writeFileSync(
    doc,
    [
      "---",
      "type: task",
      "updated: 2026-09-26",
      "---",
      "# W",
      "",
      `- [r](./${stem}.qa.1.x.md) [g](./${stem}.gate.1.x.yml) [b](./${stem}.bug.1.y.md)`,
      "",
      // task.192 — what Step 12 writes: the section's verdict and the QA row both name
      // the gate's token, so a complete cycle reads clean.
      "## QA Testing Results",
      "",
      "**QA Status**: ❌ FAIL",
      "**Gate Decision**: FAIL",
      "",
      "## Change Log",
      "",
      "| Date | Version | Description | Author |",
      "| -- | -- | -- | -- |",
      "| 2026-09-26 | | x | a |",
      `| 2026-09-26 | | QA gate FAIL (40/100) — 1 finding | ${qa} |`,
      "",
    ].join("\n"),
  );
  fs.writeFileSync(path.join(dir, `${stem}.gate.1.x.yml`), "gate: FAIL\n");
  fs.writeFileSync(path.join(dir, `${stem}.qa.1.x.md`), "# r\n");
  fs.writeFileSync(path.join(dir, `${stem}.bug.1.y.md`), "# b\n");
  if (mutate) mutate({ root, dir, doc, stem, qa });
  return {
    root,
    dir,
    doc,
    stem,
    qa,
    done: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

const append = (f, s) => fs.appendFileSync(f, s);
const edit = (f, from, to) =>
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(from, to));

function verdict(shape, mutate, opts) {
  const w = repo(shape, mutate);
  try {
    return { ...readBack(w.doc, opts), root: w.root };
  } finally {
    w.done();
  }
}

for (const shape of Object.keys(SHAPES)) {
  test(`${shape}: a complete cycle reads clean, and staging brings every linked artifact into the index`, () => {
    const w = repo(shape);
    try {
      const r = readBack(w.doc);
      assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
      assert.equal(r.cycle, "1");
      const indexed = execFileSync("git", ["ls-files"], {
        cwd: w.root,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
      });
      assert.match(
        indexed,
        new RegExp(`${w.stem}\\.bug\\.1\\.y\\.md`),
        "pass 1 stages the linked bug report",
      );
    } finally {
      w.done();
    }
  });
}

const HALTS = [
  [
    "a linked artifact that was never written",
    ({ dir, stem }) => fs.rmSync(path.join(dir, `${stem}.bug.1.y.md`)),
    /bug\.1\.y\.md.*is missing/,
  ],
  [
    "a gitignored link target",
    ({ dir, doc }) => {
      append(doc, "[l](./run.log)\n");
      fs.writeFileSync(path.join(dir, "run.log"), "x\n");
    },
    /run\.log.*is ignored/,
  ],
  [
    "a case-mismatched link",
    ({ doc, stem }) =>
      append(doc, `[c](./${stem.replace("t", "T")}.qa.1.x.md)\n`),
    /is missing/,
  ],
  [
    "a stale updated:",
    ({ doc }) => edit(doc, "updated: 2026-09-26", "updated: 2026-09-25"),
    /dated after updated: 2026-09-25/,
  ],
  [
    "no QA report",
    ({ dir, doc, stem }) => {
      fs.rmSync(path.join(dir, `${stem}.qa.1.x.md`));
      edit(doc, `[r](./${stem}.qa.1.x.md) `, "");
    },
    /cycle 1 QA report: no regular qa file for cycle 1/,
  ],
  [
    "no gate",
    ({ dir, doc, stem }) => {
      fs.rmSync(path.join(dir, `${stem}.gate.1.x.yml`));
      edit(doc, `[g](./${stem}.gate.1.x.yml) `, "");
    },
    /no numbered gate/,
  ],
  [
    "no Change Log row",
    ({ doc }) => edit(doc, /## Change Log[\s\S]*$/, ""),
    /no Change Log row/,
  ],
  [
    "a stage that fails",
    ({ root }) => fs.writeFileSync(path.join(root, ".git", "index.lock"), ""),
    /could not stage/,
  ],
  // TASK-149-BUG-7 — staging stays inside the work item.
  [
    "an untracked link target outside the work item",
    ({ root, doc }) => {
      fs.writeFileSync(path.join(root, "wip.md"), "# someone else's work\n");
      append(
        doc,
        `[w](${path.relative(path.dirname(doc), path.join(root, "wip.md"))})\n`,
      );
    },
    /wip\.md.*untracked and outside/,
  ],
  [
    "an untracked directory link inside the work item",
    ({ dir, doc }) => {
      fs.mkdirSync(path.join(dir, "notes"));
      fs.writeFileSync(path.join(dir, "notes", "n.md"), "# n\n");
      append(doc, "[n](./notes/)\n");
    },
    /notes\/ .*untracked and outside .* \(or not a regular file\)/,
  ],
];

for (const [name, mutate, says] of HALTS) {
  test(`halts on ${name}`, () => {
    // No real backoff: the lock case is timed by its own tests below.
    const r = verdict("task", mutate, { sleepMs: () => {} });
    assert.equal(r.exitCode, 1, JSON.stringify(r));
    assert.match(r.problems.join("\n"), says);
  });
}

test("a linked untracked file inside the work item is staged, and nothing outside it is", () => {
  const w = repo("task", ({ root, dir, doc }) => {
    fs.writeFileSync(path.join(dir, "notes.md"), "# n\n");
    append(doc, "[n](./notes.md)\n");
    fs.writeFileSync(path.join(root, "unrelated.md"), "# not linked\n");
  });
  try {
    const r = readBack(w.doc);
    assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
    const indexed = execFileSync("git", ["ls-files"], {
      cwd: w.root,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    assert.match(indexed, /notes\.md/);
    assert.doesNotMatch(indexed, /unrelated\.md/);
  } finally {
    w.done();
  }
});

test("the CLI: exit 0 / 1 / 2, and an unsubstituted placeholder or a missing sibling engine is 'could not look', never a pass", () => {
  const w = repo("task");
  const lonely = fs.mkdtempSync(path.join(os.tmpdir(), "qa-read-back-lonely-"));
  try {
    const run = (script, args) =>
      spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
    assert.equal(run(ENGINE, ["--doc", w.doc]).status, 0);
    edit(w.doc, "updated: 2026-09-26", "updated: 2026-09-25");
    const halt = run(ENGINE, ["--doc", w.doc]);
    assert.equal(halt.status, 1);
    assert.match(halt.stdout, /^HALT qa-read-back:/m);
    assert.equal(run(ENGINE, ["--doc", "{task-file}"]).status, 2);
    assert.equal(run(ENGINE, []).status, 2);
    const copy = path.join(lonely, "qa-read-back.js");
    fs.copyFileSync(ENGINE, copy);
    const alone = run(copy, ["--doc", w.doc]);
    assert.equal(alone.status, 2, alone.stderr);
    assert.match(alone.stderr, /could not look/);
  } finally {
    w.done();
    fs.rmSync(lonely, { recursive: true, force: true });
  }
});

// TASK-149-BUG-8 — every "could not look" is exit 2, never a pass and never a HALT.
test("a directory --doc is refused with exit 2 before anything is staged", () => {
  const w = repo("task", ({ dir }) =>
    fs.writeFileSync(path.join(dir, "wip.md"), "# w\n"),
  );
  try {
    const r = readBack(w.dir);
    assert.equal(r.exitCode, 2, JSON.stringify(r));
    assert.match(r.error, /not a regular file/);
    const staged = execFileSync("git", ["diff", "--cached", "--name-only"], {
      cwd: w.root,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    assert.equal(staged, "", "nothing may be staged");
  } finally {
    w.done();
  }
});

test("an index git cannot read is could-not-look, not a clean read on the disk", () => {
  const w = repo("task", ({ root }) =>
    fs.writeFileSync(path.join(root, ".git", "index"), "garbage"),
  );
  try {
    const r = readBack(w.doc);
    assert.equal(r.exitCode, 2, JSON.stringify(r));
    assert.equal(r.reason, "could-not-look");
  } finally {
    w.done();
  }
});

test("an unreadable document is exit 2 from the CLI, not a stack trace read as a HALT", () => {
  const w = repo("task");
  try {
    fs.chmodSync(w.doc, 0o000);
    if (process.getuid && process.getuid() === 0) return; // root reads anything
    const r = spawnSync(process.execPath, [ENGINE, "--doc", w.doc], {
      encoding: "utf8",
    });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /could not look/);
  } finally {
    fs.chmodSync(w.doc, 0o644);
    w.done();
  }
});

// TASK-149-BUG-9 — the gate grammar is qa-cycle.sh's.
for (const name of ["task.9.gate.1.yml", "task.9.gate.01.x.yml"]) {
  test(`a gate named ${name} — counted by qa-cycle.sh — is found, staged and read clean`, () => {
    const w = repo("task", ({ dir, doc }) => {
      fs.renameSync(
        path.join(dir, "task.9.gate.1.x.yml"),
        path.join(dir, name),
      );
      edit(doc, "./task.9.gate.1.x.yml", `./${name}`);
    });
    try {
      const r = readBack(w.doc);
      assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
      assert.equal(path.basename(r.gate), name);
    } finally {
      w.done();
    }
  });
}

// TASK-149 CR6-2 — the LAST `.gate.N.` segment is the cycle, as qa-cycle.sh's greedy sed reads it.
test("a gate name with two .gate.N. segments is read by its last one, as qa-cycle.sh counts it", () => {
  const w = repo("task", ({ dir, doc }) => {
    const gate = "task.9.gate.1.b.gate.2.yml";
    fs.renameSync(path.join(dir, "task.9.gate.1.x.yml"), path.join(dir, gate));
    fs.renameSync(
      path.join(dir, "task.9.qa.1.x.md"),
      path.join(dir, "task.9.qa.2.x.md"),
    );
    edit(doc, "./task.9.gate.1.x.yml", `./${gate}`);
    edit(doc, "./task.9.qa.1.x.md", "./task.9.qa.2.x.md");
  });
  try {
    const r = readBack(w.doc);
    assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
    assert.equal(r.cycle, "2");
    assert.equal(path.basename(r.gate), "task.9.gate.1.b.gate.2.yml");
  } finally {
    w.done();
  }
});

// TASK-149 CR-5 — the "misnamed" branch: qa-cycle.sh counts the name, but it is no regular file.
test("a directory named like the cycle's gate halts as misnamed, and nothing under it is staged", () => {
  const w = repo("task", ({ dir }) => {
    const gate = path.join(dir, "task.9.gate.1.x.yml");
    fs.rmSync(gate);
    fs.mkdirSync(gate);
    fs.writeFileSync(path.join(gate, "inner.md"), "# i\n");
  });
  try {
    const r = readBack(w.doc);
    assert.equal(r.exitCode, 1, JSON.stringify(r));
    assert.match(
      r.problems.join("\n"),
      /cycle 1 gate: no regular gate file for cycle 1/,
    );
    const indexed = execFileSync("git", ["ls-files"], {
      cwd: w.root,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    assert.doesNotMatch(indexed, /inner\.md/);
  } finally {
    w.done();
  }
});

// TASK-149 CR6-4 — `..notes.md` is a child of the work item, not an escape from it.
test("an untracked link target whose name begins with two dots is inside the work item and is staged", () => {
  const w = repo("task", ({ dir, doc }) => {
    fs.writeFileSync(path.join(dir, "..notes.md"), "# n\n");
    append(doc, "[n](./..notes.md)\n");
  });
  try {
    const r = readBack(w.doc);
    assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
    assert.ok(
      r.staged.some((s) => s.endsWith("/..notes.md")),
      r.staged.join(),
    );
  } finally {
    w.done();
  }
});

// TASK-149-BUG-10 — an unverifiable link is a HALT (the check ran), with a remedy that says
// what happened; it is not "write the artifact", and it is not exit 2 (the run did not fail).
test("a link git cannot verify halts with its own remedy, not the missing-artifact one", () => {
  const w = repo("task", ({ root, dir, doc }) => {
    fs.mkdirSync(path.join(root, "docs", "other"), { recursive: true });
    fs.writeFileSync(path.join(root, "docs", "other", "file.md"), "# f\n");
    fs.symlinkSync("../../other", path.join(dir, "sub"));
    execFileSync(
      "git",
      ["add", "docs/other", path.relative(root, path.join(dir, "sub"))],
      { cwd: root },
    );
    execFileSync(
      "git",
      ["-c", "user.email=a@b", "-c", "user.name=a", "commit", "-qm", "s"],
      { cwd: root, maxBuffer: 256 * 1024 * 1024 },
    );
    append(doc, "[s](./sub/file.md)\n");
  });
  try {
    const r = readBack(w.doc);
    assert.equal(r.exitCode, 1, JSON.stringify(r));
    const said = r.problems.join("\n");
    assert.match(
      said,
      /sub\/file\.md .*is unverifiable — git answered neither yes nor no/,
    );
    assert.doesNotMatch(said, /sub\/file\.md .*write the artifact/);
  } finally {
    w.done();
  }
});

// TASK-149-BUG-11 — one definition of "this cycle's file": qa-cycle.sh --path. A dotfile the
// glob never counts is never chosen, and two files claiming one cycle are refused, not picked.
test("a same-cycle dotfile beside the gate is ignored — the real gate is read and only it is staged", () => {
  const w = repo("task", ({ dir }) =>
    fs.writeFileSync(path.join(dir, "._task.9.gate.1.x.yml"), "x"),
  );
  try {
    const r = readBack(w.doc);
    assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
    assert.equal(path.basename(r.gate), "task.9.gate.1.x.yml");
    assert.ok(!r.staged.some((p) => p.includes("._task")), r.staged.join());
  } finally {
    w.done();
  }
});

test("two regular files claiming the cycle's gate halt, naming both, and neither is staged as the gate", () => {
  const w = repo("task", ({ dir }) =>
    fs.writeFileSync(path.join(dir, "task.9.gate.01.old.yml"), "gate: FAIL\n"),
  );
  try {
    const r = readBack(w.doc);
    assert.equal(r.exitCode, 1, JSON.stringify(r));
    assert.match(
      r.problems.join("\n"),
      /cycle 1 gate: 2 gate files claim cycle 1 .*refusing to choose/,
    );
    assert.equal(r.gate, "");
  } finally {
    w.done();
  }
});

// task.158 (task.149 5c CR-1) — existence is not the claim. From cycle 2 on the
// document must link THIS cycle's gate and report; before this check a document
// left linking gate.1 / qa.1 read clean because every link still resolved.
function cycleTwo({ root, dir, doc, stem, qa }, relink) {
  execFileSync(
    "git",
    ["-c", "user.email=a@b", "-c", "user.name=a", "add", "-A"],
    { cwd: root, maxBuffer: 256 * 1024 * 1024 },
  );
  execFileSync(
    "git",
    ["-c", "user.email=a@b", "-c", "user.name=a", "commit", "-qm", "cycle 1"],
    { cwd: root, maxBuffer: 256 * 1024 * 1024 },
  );
  fs.writeFileSync(path.join(dir, `${stem}.gate.2.x.yml`), "gate: PASS\n");
  fs.writeFileSync(
    path.join(dir, `${stem}.qa.2.x.md`),
    "# r2\n\n## Findings\n",
  );
  // Cycle 2's verdict lands; these cases isolate the links (task.192 checks the verdict).
  edit(doc, "**Gate Decision**: FAIL", "**Gate Decision**: PASS");
  append(
    doc,
    `| 2026-09-26 | | QA gate PASS (100/100) — 0 findings | ${qa} |\n`,
  );
  if (relink) relink();
}

for (const shape of Object.keys(SHAPES)) {
  test(`${shape}: a cycle-2 document still linking cycle 1's gate and report halts, naming both`, () => {
    const r = verdict(shape, (w) => cycleTwo(w));
    assert.equal(r.exitCode, 1, JSON.stringify(r));
    assert.equal(r.cycle, "2");
    const p = r.problems.join("\n");
    const { stem } = SHAPES[shape];
    assert.match(
      p,
      new RegExp(
        `does not link this cycle's gate ${stem}\\.gate\\.2\\.x\\.yml`,
      ),
    );
    assert.match(
      p,
      new RegExp(
        `does not link this cycle's QA report ${stem}\\.qa\\.2\\.x\\.md`,
      ),
    );
  });

  test(`${shape}: the same cycle-2 document re-linked to gate.2 / qa.2 reads clean`, () => {
    const r = verdict(shape, (w) =>
      cycleTwo(w, () => {
        edit(w.doc, `./${w.stem}.qa.1.x.md`, `./${w.stem}.qa.2.x.md`);
        edit(w.doc, `./${w.stem}.gate.1.x.yml`, `./${w.stem}.gate.2.x.yml`);
      }),
    );
    assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
    assert.equal(r.cycle, "2");
  });
}

test("a bare (no ./) link to this cycle's gate and report counts as linked", () => {
  const r = verdict("task", (w) =>
    cycleTwo(w, () => {
      edit(w.doc, `./${w.stem}.qa.1.x.md`, `${w.stem}.qa.2.x.md`);
      edit(w.doc, `./${w.stem}.gate.1.x.yml`, `${w.stem}.gate.2.x.yml`);
    }),
  );
  assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
});

test("a link with a #fragment to this cycle's gate counts as linked", () => {
  const r = verdict("task", (w) =>
    cycleTwo(w, () => {
      edit(w.doc, `./${w.stem}.qa.1.x.md`, `./${w.stem}.qa.2.x.md#findings`);
      edit(w.doc, `./${w.stem}.gate.1.x.yml`, `./${w.stem}.gate.2.x.yml`);
    }),
  );
  assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
});

// task 231 — the fragment is checked too: one that names no heading in this
// cycle's report halts with its own remedy, not "write the artifact".
test("a link whose #fragment names no heading in this cycle's report halts as no-anchor", () => {
  const r = verdict("task", (w) =>
    cycleTwo(w, () => {
      edit(
        w.doc,
        `./${w.stem}.qa.1.x.md`,
        `./${w.stem}.qa.2.x.md#no-such-section`,
      );
      edit(w.doc, `./${w.stem}.gate.1.x.yml`, `./${w.stem}.gate.2.x.yml`);
    }),
  );
  assert.equal(r.exitCode, 1, JSON.stringify(r));
  assert.match(
    JSON.stringify(r.problems),
    /#no-such-section \(line \d+\) is no-anchor — the file exists but its #fragment names no heading/,
  );
});

// task.192 (obs #205) — the verdict is the claim too. A document whose links name
// this cycle's gate but whose `**Gate Decision**` or newest QA row still carries a
// previous verdict read clean before this check.
const VERDICT_HALTS = [
  [
    "a **Gate Decision** that differs from the gate's token",
    ({ doc }) =>
      edit(doc, "**Gate Decision**: FAIL", "**Gate Decision**: CONCERNS"),
    /\*\*Gate Decision\*\* is CONCERNS but this cycle's gate task\.9\.gate\.1\.x\.yml says FAIL/,
  ],
  [
    "a newest QA row that names another verdict",
    ({ doc }) =>
      edit(doc, "QA gate FAIL (40/100)", "QA gate CONCERNS (80/100)"),
    /newest QA Change Log row reads "QA gate CONCERNS \(80\/100\) — 1 finding" but this cycle's gate task\.9\.gate\.1\.x\.yml says FAIL/,
  ],
  [
    "a QA section with no **Gate Decision** line",
    ({ doc }) => edit(doc, "**Gate Decision**: FAIL\n", ""),
    /the QA section has no \*\*Gate Decision\*\* line/,
  ],
  [
    "no QA section at all",
    ({ doc }) =>
      edit(doc, /## QA Testing Results[\s\S]*?(?=## Change Log)/, ""),
    /no ## QA Testing Results section/,
  ],
  [
    "no qa-task row",
    ({ doc }) => edit(doc, /\n\| 2026-09-26 \| \| QA gate FAIL.*\n/, "\n"),
    /no qa-task\/qa-story Change Log row/,
  ],
  [
    "a row that only begins with the token (QA gate FAILED is not FAIL)",
    ({ doc }) => edit(doc, "QA gate FAIL (40/100)", "QA gate FAILED (40/100)"),
    /newest QA Change Log row reads/,
  ],
  [
    "a gate with no readable gate: token",
    ({ dir, stem }) =>
      fs.writeFileSync(path.join(dir, `${stem}.gate.1.x.yml`), "decision: ?\n"),
    /gate task\.9\.gate\.1\.x\.yml has no readable gate: token/,
  ],
  [
    "a second QA section left at the previous verdict",
    ({ doc }) =>
      edit(
        doc,
        "## Change Log",
        "## QA Testing Results\n\n**Gate Decision**: PASS\n\n## Change Log",
      ),
    /\*\*Gate Decision\*\* is PASS but this cycle's gate .* says FAIL/,
  ],
  [
    // task.192 QA-2: the first line matches, a later one is stale — the probe case
    // stale-decision-after-current, which read clean when only the first line was read.
    "a stale **Gate Decision** after a current one in the same section",
    ({ doc }) =>
      edit(
        doc,
        "**Gate Decision**: FAIL\n",
        "**Gate Decision**: FAIL\n\n### History\n\n**Gate Decision**: PASS\n",
      ),
    /\*\*Gate Decision\*\* is PASS but this cycle's gate .* says FAIL/,
  ],
  [
    // task.192 QA2-1: the previous cycle's row names the same token, and a qa-fix row after it
    // shows this cycle wrote none. A token-only check read this clean.
    "a cycle that repeats the verdict but wrote no row after the qa-fix row",
    ({ doc }) =>
      append(doc, "| 2026-09-26 | | QA findings fixed — cycle 1 | qa-fix |\n"),
    /comes before a qa-fix row — this cycle's gate task\.9\.gate\.1\.x\.yml has no Change Log row of its own/,
  ],
  [
    // task.192 QA2-2, the remaining half: with no QA gate row, a status row is not taken for one.
    "only a status row written by QA",
    ({ doc }) =>
      edit(doc, "QA gate FAIL (40/100) — 1 finding", "Status → in-progress"),
    /no qa-task\/qa-story Change Log row naming a QA gate verdict/,
  ],
];

for (const [name, mutate, says] of VERDICT_HALTS) {
  test(`halts on ${name}`, () => {
    const r = verdict("task", mutate);
    assert.equal(r.exitCode, 1, JSON.stringify(r));
    assert.match(r.problems.join("\n"), says);
  });
}

// The controls: the rule reads the newest QA gate row, not the newest row and not the newest
// qa-* row. A QA run's own `Status →` row after its verdict row is the corpus shape that halted a
// correct FAIL document (task.192 QA2-2; task.160 carries one).
for (const shape of Object.keys(SHAPES)) {
  const skill = shape === "story" ? "qa-story" : "qa-task";
  test(`${shape}: a status row and a finalise row after the QA gate row still read clean`, () => {
    const r = verdict(shape, ({ doc }) =>
      append(
        doc,
        `| 2026-09-26 | | Status → in-progress | ${skill} |\n| 2026-09-26 | | DoD | finalise |\n`,
      ),
    );
    assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
  });
}

// The other direction of QA2-1: a qa-fix row BETWEEN two cycles' rows is the normal loop, and the
// newest cycle's row after it reads clean.
test("a qa-fix row followed by this cycle's own QA gate row reads clean", () => {
  const r = verdict("task", ({ doc }) =>
    append(
      doc,
      "| 2026-09-26 | | QA findings fixed — cycle 1 | qa-fix |\n| 2026-09-26 | | QA gate FAIL (50/100) — 1 finding | qa-task |\n",
    ),
  );
  assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
});

test("a **Gate Decision** written with a leading emoji is read by its token", () => {
  const r = verdict("task", ({ doc }) =>
    edit(doc, "**Gate Decision**: FAIL", "**Gate Decision**: ❌ FAIL"),
  );
  assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
});

// task.192 (obs #216) — a held index.lock is waited out; nothing else is.
const lockOf = (root) => path.join(root, ".git", "index.lock");

test("a lock released during the backoff stages cleanly, on the second attempt", () => {
  let lock;
  const sleeps = [];
  const r = verdict(
    "task",
    ({ root }) => {
      lock = lockOf(root);
      fs.writeFileSync(lock, "");
    },
    {
      // The other git process finishes while we wait.
      sleepMs: (ms) => {
        sleeps.push(ms);
        fs.rmSync(lock, { force: true });
      },
    },
  );
  assert.equal(r.exitCode, 0, JSON.stringify(r.problems));
  assert.equal(r.stageAttempts["docs/tasks/task.9.x/task.9.x.md"], 2);
  assert.deepEqual(sleeps, [200]);
  assert.ok(r.staged.includes("docs/tasks/task.9.x/task.9.x.md"));
});

test("a lock that outlasts the backoff is reported after 4 attempts", () => {
  const sleeps = [];
  const r = verdict("task", ({ root }) => fs.writeFileSync(lockOf(root), ""), {
    sleepMs: (ms) => sleeps.push(ms),
  });
  assert.equal(r.exitCode, 1, JSON.stringify(r));
  assert.match(
    r.problems.join("\n"),
    /could not stage docs\/tasks\/task\.9\.x\/task\.9\.x\.md [\s\S]*index\.lock[\s\S]*\(after 4 attempts\)/,
  );
  assert.equal(r.stageAttempts["docs/tasks/task.9.x/task.9.x.md"], 4);
  // One backoff for the run: the gate and report, staged after, try once each.
  assert.equal(r.stageAttempts["docs/tasks/task.9.x/task.9.gate.1.x.yml"], 1);
  assert.equal(r.stageAttempts["docs/tasks/task.9.x/task.9.qa.1.x.md"], 1);
  assert.deepEqual(sleeps, [200, 400, 800]);
});

test("a failure that is not a lock is reported on the first attempt, with no wait", () => {
  const sleeps = [];
  const r = verdict(
    "task",
    // A gitignored gate: `git add` refuses it, and no wait will change that.
    ({ root }) => append(path.join(root, ".gitignore"), "*.yml\n"),
    { sleepMs: (ms) => sleeps.push(ms) },
  );
  assert.equal(r.exitCode, 1, JSON.stringify(r));
  const gate = "docs/tasks/task.9.x/task.9.gate.1.x.yml";
  assert.equal(r.stageAttempts[gate], 1);
  assert.deepEqual(sleeps, []);
  const said = r.problems.find((p) => p.startsWith(`could not stage ${gate}`));
  assert.ok(said, r.problems.join("\n"));
  assert.match(said, /\(after 1 attempt\)$/);
  assert.doesNotMatch(said, /index\.lock/);
});

test("the CLI waits out a lock another process releases in real time", async () => {
  const w = repo("task");
  const lock = lockOf(w.root);
  fs.writeFileSync(lock, "");
  try {
    const { spawn } = await import("node:child_process");
    const child = spawn(process.execPath, [ENGINE, "--doc", w.doc, "--json"]);
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    // The child's Atomics.wait blocks only the child; this timer runs meanwhile.
    setTimeout(() => fs.rmSync(lock, { force: true }), 300);
    const code = await new Promise((res) => child.on("close", res));
    assert.equal(code, 0, out);
    const indexed = execFileSync("git", ["ls-files"], {
      cwd: w.root,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    assert.match(indexed, /task\.9\.x\.md/);
  } finally {
    w.done();
  }
});

// task.248 — the gate answers two finalise rules: the boundary signal in the
// criteria (obs #140) and an appended criterion (obs #139).
const SIGNAL_CRITERIA = [
  "## Success Criteria",
  "",
  "- [ ] 1. The parser must never accept a path outside the root.",
  "",
].join("\n");
const withCriteria = ({ doc }) =>
  edit(
    doc,
    "## QA Testing Results",
    `${SIGNAL_CRITERIA}\n## QA Testing Results`,
  );
// A complete `criteria_grades` block (task.374): one documentation PASS per id,
// each citing the fixture document's own first line.
const gradesFor = ({ root, doc }, ids = [1], extra = "") =>
  "criteria_grades:\n" +
  ids
    .map(
      (id) =>
        `  - id: ${id}\n    kind: documentation\n    status: PASS\n    code_citation: '${path.relative(root, doc)}:1'\n    test_citation: 'NOT_APPLICABLE: documentation criterion'\n${extra}`,
    )
    .join("");
const gateWith = (yaml) => (w) =>
  fs.writeFileSync(
    path.join(w.dir, `${w.stem}.gate.1.x.yml`),
    `gate: FAIL\n${yaml}${gradesFor(w)}`,
  );
const both =
  (...fs_) =>
  (w) =>
    fs_.forEach((f) => f(w));

test("task.248: a criteria signal with boundary: false and no reason halts, naming the phrase", () => {
  const r = verdict(
    "task",
    both(
      withCriteria,
      gateWith(
        "nfr_validation:\n  security:\n    status: PASS\n    boundary: false\n",
      ),
    ),
  );
  assert.equal(r.exitCode, 1);
  assert.ok(
    r.problems.some((p) =>
      /no nfr_validation\.security\.boundary_signals.*"never"/.test(p),
    ),
    r.problems.join("\n"),
  );
  assert.ok(
    r.problems.some((p) =>
      /boundary: false beside the criteria signal "never" with no boundary_reason/.test(
        p,
      ),
    ),
    r.problems.join("\n"),
  );
});

test("task.248: the same signal reads clean with boundary_signals and a boundary_reason, or with boundary: true", () => {
  for (const sec of [
    '    boundary: false\n    boundary_signals: ["never"]\n    boundary_reason: "a criterion about wording, no input gate"\n',
    '    boundary: true\n    boundary_signals: ["never"]\n',
  ]) {
    const r = verdict(
      "task",
      both(
        withCriteria,
        gateWith(`nfr_validation:\n  security:\n    status: PASS\n${sec}`),
      ),
    );
    assert.equal(r.exitCode, 0, r.problems.join("\n"));
  }
});

test("task.248: no criteria signal asks nothing of the gate (control)", () => {
  const r = verdict(
    "task",
    gateWith(
      "nfr_validation:\n  security:\n    status: PASS\n    boundary: false\n",
    ),
  );
  assert.equal(r.exitCode, 0, r.problems.join("\n"));
});

test("task.248: an appended criteria_drift entry must answer relaxes with a reason", () => {
  const drift = (entry) =>
    `criteria_drift:\n  reason: drift\n  changed:\n    - id: "#1"\n      kind: appended\n${entry}`;
  let r = verdict("task", gateWith(drift("      approved: false\n")));
  assert.equal(r.exitCode, 1);
  assert.ok(
    r.problems.some((p) =>
      /criteria_drift entry #1 .* is appended but does not answer relaxes/.test(
        p,
      ),
    ),
    r.problems.join("\n"),
  );
  r = verdict(
    "task",
    gateWith(drift('      relaxes: true\n      relaxes_reason: ""\n')),
  );
  assert.equal(r.exitCode, 1, "an empty reason is no answer");
  r = verdict(
    "task",
    gateWith(
      drift(
        '      relaxes: false\n      relaxes_reason: "an evidence note; the bound is unchanged"\n',
      ),
    ),
  );
  assert.equal(r.exitCode, 0, r.problems.join("\n"));
  // A reworded entry is QA's MEDIUM finding, not an answer the read-back asks for.
  // (Here the document has no criteria, so the engine reports nothing to compare.)
  r = verdict(
    "task",
    gateWith(
      'criteria_drift:\n  reason: drift\n  changed:\n    - id: "#1"\n      kind: reworded\n',
    ),
  );
  assert.equal(r.exitCode, 0, r.problems.join("\n"));
});

// task.248 QA cycle 2, T248-QA2-4: the read-back re-derives the drift rather than trusting the
// gate's block. The criterion is committed at the PR base, then text is appended to it.
const amendedSinceBase = ({ root, doc }, criteria = SIGNAL_CRITERIA) => {
  edit(doc, "## QA Testing Results", `${criteria}\n## QA Testing Results`);
  const git = (...a) =>
    execFileSync("git", ["-c", "user.email=a@b", "-c", "user.name=a", ...a], {
      cwd: root,
      stdio: "ignore",
      maxBuffer: 256 * 1024 * 1024,
    });
  git("add", ".");
  git("commit", "-qm", "base");
  git("update-ref", "refs/remotes/origin/develop", "HEAD");
  // A continuation line: text added under the criterion, its own line unchanged.
  edit(
    doc,
    "outside the root.\n",
    "outside the root.\n  Evidence: t.test.js.\n",
  );
};
const SIGNAL_SEC =
  'nfr_validation:\n  security:\n    status: PASS\n    boundary: true\n    boundary_signals: ["never"]\n';

test("task.248: a gate that leaves out a criterion the engine reports changed halts", () => {
  for (const [label, block] of [
    ["no block at all", ""],
    ["an empty block", "criteria_drift:\n  reason: clean\n  changed: []\n"],
  ]) {
    const r = verdict(
      "task",
      both(amendedSinceBase, gateWith(SIGNAL_SEC + block)),
    );
    assert.equal(r.exitCode, 1, label);
    assert.ok(
      r.problems.some((p) =>
        /criteria-drift\.js reports (criterion #1 appended|1 changed criteria)/.test(
          p,
        ),
      ),
      `${label}: ${r.problems.join("\n")}`,
    );
  }
});

test("task.248: the same gate reads clean when it records the engine's entry, answered", () => {
  const r = verdict(
    "task",
    both(
      amendedSinceBase,
      gateWith(
        SIGNAL_SEC +
          'criteria_drift:\n  reason: drift\n  changed:\n    - id: "#1"\n      kind: appended\n      approved: false\n      relaxes: false\n      relaxes_reason: "an evidence note"\n',
      ),
    ),
  );
  assert.equal(r.exitCode, 0, r.problems.join("\n"));
});

// task.248 QA cycle 3, T248-QA3-1: the document decides whether to look, not the gate's keys.
test("task.248: a gate with no task.248 key is still asked to re-derive, and halts over an amended criterion", () => {
  // No boundary signal in this criterion, so the gate owes no boundary answer either.
  const plain = [
    "## Success Criteria",
    "",
    "- [ ] 1. The parser reads a path outside the root.",
    "",
  ].join("\n");
  const r = verdict(
    "task",
    both((w) => amendedSinceBase(w, plain), gateWith("")),
  );
  assert.equal(r.exitCode, 1, r.problems.join("\n"));
  assert.ok(
    r.problems.some((p) =>
      /has no criteria_drift block, but criteria-drift\.js reports 1 changed criteria/.test(
        p,
      ),
    ),
    r.problems.join("\n"),
  );
});

test("task.248: a key-less gate over unchanged criteria reads clean", () => {
  const plain = [
    "## Success Criteria",
    "",
    "- [ ] 1. The parser reads a path outside the root.",
    "",
  ].join("\n");
  const r = verdict(
    "task",
    both((w) => {
      amendedSinceBase(w, plain);
      // Undo the amendment: the criterion now matches its base.
      edit(w.doc, "  Evidence: t.test.js.\n", "");
    }, gateWith("")),
  );
  assert.equal(r.exitCode, 0, r.problems.join("\n"));
});

test("task.248: an engine that cannot resolve a base is could-not-look, never a pass", () => {
  const r = verdict("task", both(amendedSinceBase, gateWith(SIGNAL_SEC)), {
    target: "no-such-branch",
  });
  // The reviewed criterion still resolves from the merge-base only through the target.
  assert.equal(r.exitCode, 2, JSON.stringify(r));
  assert.match(r.error, /criteria-drift\.js could not compare.*--target/);
});

// task.374 — every criterion is graded by finalise's rules, and a
// boundary: internal reason is checked where QA writes it (obs #221, #203, #258).
const twoCriteria = ({ doc }) =>
  edit(
    doc,
    "## QA Testing Results",
    "## Success Criteria\n\n- [ ] 1. The parser reads one file.\n- [ ] 2. The parser reports one error.\n\n## QA Testing Results",
  );
const gateYaml = (w, yaml) =>
  fs.writeFileSync(
    path.join(w.dir, `${w.stem}.gate.1.x.yml`),
    `gate: FAIL\n${yaml}`,
  );

test("task.374: a gate that grades every criterion but one halts, naming it", () => {
  const partial = verdict("task", (w) => {
    twoCriteria(w);
    gateYaml(w, gradesFor(w, [1]));
  });
  assert.equal(partial.exitCode, 1, partial.problems.join("\n"));
  assert.ok(
    partial.problems.some((p) => /criterion #2 has no grade/.test(p)),
    partial.problems.join("\n"),
  );
  const full = verdict("task", (w) => {
    twoCriteria(w);
    gateYaml(w, gradesFor(w, [1, 2]));
  });
  assert.equal(full.exitCode, 0, full.problems.join("\n"));
});

test("task.374: a criteria section with text and no readable entry halts; an empty one does not", () => {
  const section = (body) =>
    verdict("task", (w) => {
      const file = w.doc;
      fs.writeFileSync(
        file,
        fs
          .readFileSync(file, "utf8")
          .replace(
            "## Change Log",
            `## Success Criteria\n\n${body}\n## Change Log`,
          ),
      );
      gateYaml(w, "");
    });
  const bullets = section("- The parser reads one file.\n");
  assert.equal(bullets.exitCode, 1);
  assert.ok(
    bullets.problems.some((p) => /no numbered or checkbox entry/.test(p)),
    bullets.problems.join("\n"),
  );
  const headings = section("### SC1: the gate halts on a missing grade\n");
  assert.equal(headings.exitCode, 1, "a heading may be the criterion");
  const empty = section("<!-- none\nyet -->\n\n---\n");
  assert.equal(empty.exitCode, 0, empty.problems.join("\n"));
});

test("task.374: an unclosed comment hides nothing, and the unread-text check stays linear", () => {
  assert.equal(hasUnreadText("<!--\n- never closed\n"), true);
  assert.equal(hasUnreadText("<!-- a <!-- b -->"), true);
  assert.equal(hasUnreadText("<!-- a --><!-- b -->\n***\n"), false);
  // Quadratic forms took over ten seconds here; the linear ones take
  // milliseconds, so the bound holds on a loaded runner.
  const started = Date.now();
  hasUnreadText("<!--".repeat(100000));
  hasUnreadText(`${" ".repeat(100000)}x`);
  const ms = Date.now() - started;
  assert.ok(
    ms < 3000,
    loadSensitive(`hasUnreadText took ${ms} ms (< 3000 ms)`),
  );
});

test("task.374: an untracked citation halts, and an unstaged repository file does not resolve", () => {
  const r = verdict("task", (w) => {
    twoCriteria(w);
    fs.writeFileSync(path.join(w.root, "loose.js"), "x\n");
    gateYaml(
      w,
      gradesFor(w, [1, 2]).replace(
        /code_citation: '[^']+'/,
        "code_citation: 'loose.js:1'",
      ),
    );
  });
  assert.equal(r.exitCode, 1);
  assert.ok(
    r.problems.some((p) =>
      /loose\.js, which is not a tracked or staged file/.test(p),
    ),
    r.problems.join("\n"),
  );
});

test("task.374: boundary: internal with a prose-led reason halts; a path#export reason reads clean", () => {
  const internal = (reason) => (w) =>
    gateYaml(
      w,
      `nfr_validation:\n  security:\n    boundary: internal\n    internal_reason: ${reason}\n`,
    );
  const prose = verdict("task", internal('"Unchanged from gate 1."'));
  assert.equal(prose.exitCode, 1);
  assert.ok(
    prose.problems.some((p) => /does not begin with path#export/.test(p)),
    prose.problems.join("\n"),
  );
  const ok = verdict("task", internal("'src/a.js#parse — pure, no sink'"));
  assert.equal(ok.exitCode, 0, ok.problems.join("\n"));
});

test("task.374: a story AC naming the QA report needs a record citation into it", () => {
  const story = (record) => (w) => {
    edit(
      w.doc,
      "## QA Testing Results",
      "## Acceptance Criteria\n\n1. The refusal is recorded in the QA report.\n\n## QA Testing Results",
    );
    gateYaml(
      w,
      gradesFor(w, [1], record(path.relative(w.root, w.dir), w.stem)),
    );
  };
  const without = verdict(
    "story",
    story(() => ""),
  );
  assert.equal(without.exitCode, 1, without.problems.join("\n"));
  assert.ok(
    without.problems.some((p) => /no record citation into one/.test(p)),
    without.problems.join("\n"),
  );
  const withRecord = verdict(
    "story",
    story((dir, stem) => `    record: '${dir}/${stem}.qa.1.x.md:1'\n`),
  );
  assert.equal(withRecord.exitCode, 0, withRecord.problems.join("\n"));
});
