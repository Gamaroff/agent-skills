/**
 * Executed test of `/finalise` 6a's registry handling (task 245).
 *
 * 6a used to `git add docs/tasks/task-registry.md`, which stages the WHOLE file:
 * a parallel session's uncommitted row in the same checkout rode into the
 * acceptance commit (obs #127). The row is now staged by Step 7.4's
 * `registry-tick.js --stage`, and 6a adds no registry at all.
 *
 * This test slices the real 6a block out of `skills/finalise/SKILL.md` — from the
 * `STEM=` binding up to the push — and RUNS it in a scratch git repository whose
 * registry holds a parallel row. It asserts on what the commit contains, never on
 * the prose. `finalise-bug-mode.test.mjs` slices the same block only up to its
 * `--- acceptance artefacts resolved ---` marker, before any registry handling,
 * so this case is new.
 *
 * Run via: node --test shared/resources/tests/finalise-6a-registry-staging.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  copyFileSync,
  symlinkSync,
  rmSync,
} from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const SKILL = readFileSync(
  path.join(REPO_ROOT, "skills", "finalise", "SKILL.md"),
  "utf8",
);
const TICK = path.join(REPO_ROOT, "shared", "resources", "registry-tick.js");
const SELECTOR_REL = path.join(
  "skills",
  "develop-next",
  "scripts",
  "select-next.mjs",
);
const NEWEST_REL = path.join(
  "skills",
  "finalise",
  "references",
  "newest-numbered.sh",
);

const TICK_REL = path.join(
  "skills",
  "finalise",
  "references",
  "registry-tick.js",
);

const SHELLS = [
  "bash",
  ...(spawnSync("zsh", ["-c", "true"], { stdio: "ignore" }).status === 0
    ? ["zsh"]
    : []),
];

const HEADER = [
  "# Task Registry",
  "",
  "**Next Available Task Number:** **99**",
  "",
  "| #  | Title | Status | Category | Priority | Created | Issue | Depends on |",
  "|----|-------|--------|----------|----------|---------|-------|------------|",
];
const row = (n, status) =>
  `| ${n} | [T${n}](task.${n}.demo/task.${n}.demo.md) | ${status} | infrastructure | Medium | 2026-01-01 | — | — |`;

/** The 6a block, from the STEM binding to just before the push, inputs substituted. */
function sixABlock(stem = "task.9", kind = "task", skill = SKILL) {
  const end = skill.indexOf(
    'git push origin "$BRANCH"',
    skill.indexOf("6a. **Acceptance commit"),
  );
  assert.ok(end > -1, "6a push line present");
  const start = skill.lastIndexOf('STEM="{', end);
  assert.ok(start > -1, "6a STEM binding present");
  return skill
    .slice(start, end)
    .replace(/^ {3}/gm, "")
    .replace(/\{document-directory\}/g, '"$DIR"')
    .replace(/\{document-path\}/g, '"$DOC"')
    .replace(/STEM="\{[^\n]*\}"/, `STEM="${stem}"`)
    .replace(/DOC_KIND="\{[^\n]*\}"/, `DOC_KIND="${kind}"`);
}

/**
 * Step 7.4's bug registry stage (task 359): the fenced block that opens with this marker, up to its
 * closing fence. An empty slice is a red test with a clear message, never a silent pass.
 */
const STAGE_74_MARKER = "# --- 7.4 bug registry stage (task 359) ---";
/** Step 7.4's task registry tick (task 360), sliced the same way. */
const TICK_74_MARKER = "# --- 7.4 task registry tick (task 360) ---";
/** A marked 7.4 block exactly as the skill prints it: `{document-path}` left unsubstituted. */
function raw74Block(marker, skill = SKILL) {
  const start = skill.indexOf(marker);
  assert.ok(start > -1, `Step 7.4 carries the "${marker}" block`);
  const end = skill.indexOf("```", start);
  assert.ok(end > start, `the "${marker}" block closes its fence`);
  return skill.slice(start, end).replace(/^ {3}/gm, "");
}
const substituted = (block) => block.replace(/\{document-path\}/g, '"$DOC"');
const stage74Block = (skill = SKILL) =>
  substituted(raw74Block(STAGE_74_MARKER, skill));
const tick74Block = (skill = SKILL) =>
  substituted(raw74Block(TICK_74_MARKER, skill));

/** A scratch consumer repo: tasks 8 and 9 committed, task 9 accepted, a parallel row 10 uncommitted. */
function scratch() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "finalise-6a-"));
  const g = (...a) =>
    execFileSync("git", ["-C", dir, ...a], {
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
  mkdirSync(path.join(dir, "skills", "develop-next", "scripts"), {
    recursive: true,
  });
  symlinkSync(path.join(REPO_ROOT, SELECTOR_REL), path.join(dir, SELECTOR_REL));
  mkdirSync(path.join(dir, "skills", "finalise", "references"), {
    recursive: true,
  });
  copyFileSync(path.join(REPO_ROOT, NEWEST_REL), path.join(dir, NEWEST_REL));
  // Step 7.4's block calls the engine by its installed path; the link resolves to the source, whose
  // own requires (yaml-subset.js) sit beside it.
  symlinkSync(TICK, path.join(dir, TICK_REL));
  mkdirSync(path.join(dir, ".agents"), { recursive: true });
  symlinkSync(path.join(dir, "skills"), path.join(dir, ".agents", "skills"));
  const taskDir = path.join(dir, "docs", "tasks", "task.9.demo");
  mkdirSync(taskDir, { recursive: true });
  const doc = path.join(taskDir, "task.9.demo.md");
  writeFileSync(
    doc,
    "---\nid: task.9\ntype: task\nstatus: ready-for-review\n---\n\n# Demo\n",
  );
  writeFileSync(path.join(taskDir, "task.9.dod.1.demo.md"), "# DoD\n");
  writeFileSync(
    path.join(taskDir, "sprint-review-summary.md"),
    "# Sprint review\n",
  );
  const registry = path.join(dir, "docs", "tasks", "task-registry.md");
  writeFileSync(
    registry,
    [...HEADER, row(8, "accepted"), row(9, "ready-for-review"), ""].join("\n"),
  );
  g("init", "-q");
  g("config", "user.email", "t@example.com");
  g("config", "user.name", "t");
  g("add", "-A");
  g("commit", "-q", "-m", "base");
  // Finalise 7.2 sets the document accepted; a PARALLEL session adds row 10 and bumps the counter.
  writeFileSync(
    doc,
    readFileSync(doc, "utf8").replace("ready-for-review", "accepted"),
  );
  writeFileSync(
    registry,
    readFileSync(registry, "utf8").replace("**99**", "**100**") +
      row(10, "draft") +
      "\n",
  );
  return { dir, g, doc, taskDir, registry };
}

function tick(s) {
  const out = execFileSync(
    process.execPath,
    [TICK, "--file", s.doc, "--stage", "--json"],
    {
      cwd: s.dir,
      encoding: "utf8",
    },
  );
  return JSON.parse(out);
}

function runBlock(shell, s, block) {
  return spawnSync(shell, ["-s", "--"], {
    input: block,
    encoding: "utf8",
    cwd: s.dir,
    env: { PATH: process.env.PATH, DIR: s.taskDir, DOC: s.doc, HOME: s.dir },
  });
}

for (const shell of SHELLS) {
  test(`[${shell}] 6a commits the ticked row and leaves a parallel registry row out of the commit (obs #127)`, () => {
    const s = scratch();
    try {
      const t = tick(s);
      assert.equal(t.reason, "ticked");
      assert.equal(t.stageReason, "staged");
      const r = runBlock(shell, s, sixABlock());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const committed = s.g("show", "HEAD:docs/tasks/task-registry.md");
      assert.match(
        committed,
        /^\| 9 \|.*accepted/m,
        "the ticked row is in the commit",
      );
      assert.doesNotMatch(
        committed,
        /^\| 10 \|/m,
        "the parallel row is NOT in the commit",
      );
      assert.doesNotMatch(
        committed,
        /\*\*100\*\*/,
        "the parallel counter bump is NOT in the commit",
      );
      const working = readFileSync(s.registry, "utf8");
      assert.match(
        working,
        /^\| 10 \|/m,
        "the parallel row is still in the working file",
      );
      assert.match(working, /\*\*100\*\*/);
      assert.match(
        s.g("log", "-1", "--format=%s"),
        /accept — DoD, sprint review; registry ticked/,
      );
    } finally {
      rmSync(s.dir, { recursive: true, force: true });
    }
  });

  // The control: put the old whole-file add back in front of the block. The same
  // assertion must now FAIL, which is what proves the test above can see the defect.
  test(`[${shell}] control — with a whole-file registry add restored, the parallel row rides into the commit`, () => {
    const s = scratch();
    try {
      tick(s);
      const r = runBlock(
        shell,
        s,
        "git add docs/tasks/task-registry.md\n" + sixABlock(),
      );
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(
        s.g("show", "HEAD:docs/tasks/task-registry.md"),
        /^\| 10 \|/m,
        "the old behaviour sweeps the parallel row in",
      );
    } finally {
      rmSync(s.dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] the 6a block carries no whole-file add of the task registry`, () => {
    assert.doesNotMatch(
      sixABlock().replace(/^\s*#.*$/gm, ""),
      /git add[^\n]*task-registry\.md/,
    );
  });

  // obs #59, task.270: the DoD security probe writes a record, a `.run.json.d/` sidecar and cases
  // files beside the DoD. Prose said 6a carried them; no block staged them.
  const SEC = (taskDir) => {
    writeFileSync(path.join(taskDir, "task.9.dod.1.security.run.json"), "{}\n");
    mkdirSync(path.join(taskDir, "task.9.dod.1.security.run.json.d"));
    writeFileSync(
      path.join(taskDir, "task.9.dod.1.security.run.json.d", "case-1.txt"),
      "probe\n",
    );
    writeFileSync(
      path.join(taskDir, "task.9.dod.1.security.cases.json"),
      "[]\n",
    );
    // Another run's artefact: not this run's to commit.
    writeFileSync(path.join(taskDir, "task.9.dod.2.security.run.json"), "{}\n");
  };

  test(`[${shell}] 6a stages this run's security record, its .d/ sidecar and cases file (obs #59)`, () => {
    const s = scratch();
    try {
      SEC(s.taskDir);
      tick(s);
      const r = runBlock(shell, s, sixABlock());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const committed = s.g("show", "--name-only", "--format=", "HEAD");
      for (const f of [
        "task.9.dod.1.security.run.json",
        "task.9.dod.1.security.run.json.d/case-1.txt",
        "task.9.dod.1.security.cases.json",
      ]) {
        assert.ok(committed.includes(f), `${f} is in the acceptance commit`);
      }
      const status = s.g(
        "status",
        "--porcelain",
        "--",
        "docs/tasks/task.9.demo",
      );
      assert.doesNotMatch(
        status,
        /dod\.1\.security/,
        "none of this run's artefacts is left untracked",
      );
      assert.match(
        status,
        /dod\.2\.security\.run\.json/,
        "another run's artefact is left alone",
      );
    } finally {
      rmSync(s.dir, { recursive: true, force: true });
    }
  });

  // Control: with the staging loop removed the same artefacts stay untracked, so the test above
  // can see the defect. A directory with NO security artefacts must still pass the block (zsh
  // aborts on an unmatched glob; `find` does not).
  test(`[${shell}] control — without the staging loop the artefacts stay untracked; with none present the block still passes`, () => {
    const loop = /while IFS= read -r SEC_PATH; do[\s\S]*?done < <\([^\n]*\)\n/;
    assert.match(sixABlock(), loop, "the staging loop is present to remove");
    const s = scratch();
    try {
      SEC(s.taskDir);
      tick(s);
      const r = runBlock(shell, s, sixABlock().replace(loop, ""));
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(
        s.g("status", "--porcelain", "--", "docs/tasks/task.9.demo"),
        /dod\.1\.security/,
        "the old behaviour leaves them untracked",
      );
    } finally {
      rmSync(s.dir, { recursive: true, force: true });
    }
    const none = scratch();
    try {
      tick(none);
      const r = runBlock(shell, none, sixABlock());
      assert.equal(r.status, 0, r.stdout + r.stderr);
    } finally {
      rmSync(none.dir, { recursive: true, force: true });
    }
  });
}

// ---------------------------------------------------------------------------
// Bug mode (task 359, obs #240). A general bug's status lives in its file AND in its
// row of docs/bugs/bug-registry.md, and bug-registry-drift fails any commit where the
// two disagree. develop-bug and /qa-fix mirror the row into the WORKING tree only, so
// 6a used to commit the report without its row (bug 26, commit 5d3d79b45). Step 7.4
// now runs `registry-tick.js --bug-status --stage`, unconditionally, and 6a's subject
// suffixes know the bug registry.
// ---------------------------------------------------------------------------

const BUG_HEADER = [
  "# Bug Registry",
  "",
  "**Next Available Bug Number:** **92**",
  "",
  "## Registry",
  "",
  "| #   | Title | Status | Severity | Priority | Created | Area |",
  "| --- | ----- | ------ | -------- | -------- | ------- | ---- |",
];
const bugRow = (n, status) =>
  `| ${n} | [B${n}](bug.${n}.sample/bug.${n}.sample.md) | ${status} | Minor | Medium | 2026-01-01 | demo |`;

/**
 * A scratch repo for a bug run, on a bugfix branch. `committed` is the row's status in HEAD (and the
 * file's status at that commit); `now` is the file's status when finalise runs. A parallel session's
 * row 91 and counter bump are left uncommitted in the working registry. `stem` / `docRel` place the
 * document: a general bug by default, or a task bug for the out-of-population control.
 */
function bugScratch({
  committed = "reopened",
  now = "ready-for-qa",
  stem = "bug.90",
  docRel = path.join("docs", "bugs", "bug.90.sample", "bug.90.sample.md"),
  withRow = true,
} = {}) {
  const s = scratch();
  const { dir, g } = s;
  g("checkout", "-q", "-b", `bugfix/${stem}.sample`);
  const doc = path.join(dir, docRel);
  const docDir = path.dirname(doc);
  mkdirSync(docDir, { recursive: true });
  const write = (status) =>
    writeFileSync(
      doc,
      `---\nid: ${stem}\ntype: bug\nstatus: ${status}\n---\n\n# Sample bug\n`,
    );
  write(committed);
  const registry = path.join(dir, "docs", "bugs", "bug-registry.md");
  mkdirSync(path.dirname(registry), { recursive: true });
  writeFileSync(
    registry,
    [
      ...BUG_HEADER,
      bugRow(89, "closed"),
      ...(withRow ? [bugRow(90, committed)] : []),
      "",
    ].join("\n"),
  );
  g("add", "-A");
  g("commit", "-q", "-m", "bug base");
  // develop-bug / qa-fix move the file on; finalise 7.2 writes the DoD file (uncommitted until 6a);
  // a parallel session adds row 91 and bumps the counter.
  write(now);
  writeFileSync(path.join(docDir, `${stem}.dod.1.sample.md`), "# DoD\n");
  writeFileSync(
    registry,
    readFileSync(registry, "utf8").replace("**92**", "**93**") +
      bugRow(91, "new") +
      "\n",
  );
  return { ...s, doc, docDir, registry, stem };
}

function runBug(shell, b, block) {
  return spawnSync(shell, ["-s", "--"], {
    input: block,
    encoding: "utf8",
    cwd: b.dir,
    env: { PATH: process.env.PATH, DIR: b.docDir, DOC: b.doc, HOME: b.dir },
  });
}

/** The JSON payload the 7.4 block printed (the engine's `--json` output). */
function payload(r) {
  const at = r.stdout.indexOf("{");
  assert.ok(
    at > -1,
    `the 7.4 block printed a JSON payload: ${r.stdout}${r.stderr}`,
  );
  return JSON.parse(r.stdout.slice(at, r.stdout.lastIndexOf("}") + 1));
}

const subject = (b) => b.g("log", "-1", "--format=%s").trim();
const headRow = (b, n) =>
  b
    .g("show", "HEAD:docs/bugs/bug-registry.md")
    .split("\n")
    .find((l) => l.startsWith(`| ${n} |`));

test("Step 7.4 holds exactly one `--bug-status` invocation, called unconditionally (task 359)", () => {
  const block = stage74Block().replace(/^\s*#.*$/gm, "");
  assert.equal(
    (block.match(/registry-tick\.js[\s\\]+--bug-status[\s\\]+--stage/g) || [])
      .length,
    1,
    block,
  );
  assert.doesNotMatch(block, /\bif\b|DOC_KIND/, "no caller-side kind guard");
});

test("6a carries no whole-file add of the bug registry (task 359)", () => {
  assert.doesNotMatch(
    sixABlock("bug.90", "bug").replace(/^\s*#.*$/gm, ""),
    /git add[^\n]*bug-registry\.md/,
  );
});

// QA-3 (task 359 QA cycle 2): no 7.4 action sends the agent to add the bug registry by hand. The
// executed case below holds the commit; this holds the instruction an agent reads.
test("no Step 7.4 reason routes to a hand `git add` of the bug registry (task 359)", () => {
  const region = SKILL.slice(
    SKILL.indexOf(STAGE_74_MARKER),
    SKILL.indexOf("**Bug mode (`registry-tick`):**"),
  );
  const rows = region.split("\n").filter((l) => /^\s*\| `/.test(l));
  assert.ok(
    rows.length >= 6,
    `the 7.4 reason table has its rows (${rows.length})`,
  );
  for (const row of rows) {
    assert.doesNotMatch(row, /git add/, `a 7.4 action adds a file: ${row}`);
  }
  const checklist = SKILL.split("\n").find((l) =>
    l.includes("Every kind: 7.4's `registry-tick.js --bug-status --stage` ran"),
  );
  assert.ok(checklist, "the 7.4 checklist line exists");
  assert.doesNotMatch(checklist, /staged by hand/);
});

for (const shell of SHELLS) {
  test(`[${shell}] bug mode: 7.4 stages the bug's mirrored row, and 6a commits it without the parallel row (task 359)`, () => {
    const b = bugScratch();
    try {
      const r = runBug(shell, b, stage74Block());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const p = payload(r);
      assert.equal(p.reason, "mirrored");
      assert.equal(p.stageReason, "staged");
      const c = runBug(shell, b, sixABlock("bug.90", "bug"));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.match(
        headRow(b, 90),
        /\| ready-for-qa \|/,
        "the row matches the file",
      );
      assert.doesNotMatch(
        headRow(b, 90),
        /closed/,
        "finalise copies the file's status; it never writes closed",
      );
      assert.equal(
        headRow(b, 91),
        undefined,
        "the parallel row is NOT committed",
      );
      assert.doesNotMatch(
        b.g("show", "HEAD:docs/bugs/bug-registry.md"),
        /\*\*93\*\*/,
        "the parallel counter bump is NOT committed",
      );
      assert.match(
        readFileSync(b.registry, "utf8"),
        /^\| 91 \|/m,
        "still in the working file",
      );
      assert.equal(
        subject(b),
        "docs(bug.90): DoD verified — finalise --bug; registry mirrored",
      );
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] bug mode, another shape: a row behind at in-progress is staged the same way`, () => {
    const b = bugScratch({ committed: "in-progress" });
    try {
      assert.equal(runBug(shell, b, stage74Block()).status, 0);
      const c = runBug(shell, b, sixABlock("bug.90", "bug"));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.match(headRow(b, 90), /\| ready-for-qa \|/);
      assert.equal(headRow(b, 91), undefined);
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] bug mode, a correct instance: a row already matching stages nothing and the subject has no registry suffix`, () => {
    const b = bugScratch({ committed: "ready-for-qa", now: "ready-for-qa" });
    try {
      const r = runBug(shell, b, stage74Block());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const p = payload(r);
      assert.equal(p.reason, "already");
      assert.equal(p.stageReason, "already-staged");
      const c = runBug(shell, b, sixABlock("bug.90", "bug"));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.equal(
        b.g(
          "diff",
          "--name-only",
          "HEAD~1",
          "HEAD",
          "--",
          "docs/bugs/bug-registry.md",
        ),
        "",
        "the acceptance commit carries no registry change",
      );
      assert.equal(subject(b), "docs(bug.90): DoD verified — finalise --bug");
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] out of population: a task bug answers not-a-general-bug and the registry is untouched`, () => {
    const b = bugScratch({
      stem: "task.67.bug.3",
      docRel: path.join(
        "docs",
        "tasks",
        "task.67.x",
        "task.67.bug.3.sample.md",
      ),
    });
    try {
      const before = b.g("show", "HEAD:docs/bugs/bug-registry.md");
      const r = runBug(shell, b, stage74Block());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const p = payload(r);
      assert.equal(p.reason, "not-a-general-bug");
      assert.equal(p.stageReason, "not-attempted");
      const c = runBug(shell, b, sixABlock("task.67.bug.3", "bug"));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.equal(b.g("show", "HEAD:docs/bugs/bug-registry.md"), before);
      assert.equal(
        subject(b),
        "docs(task.67.bug.3): DoD verified — finalise --bug",
      );
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] a task run is unchanged: 7.4's new call answers not-a-general-bug and the subject still reads "registry ticked"`, () => {
    const s = scratch();
    try {
      tick(s);
      const r = runBlock(shell, s, stage74Block());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(payload(r).reason, "not-a-general-bug");
      const c = runBlock(shell, s, sixABlock());
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.match(subject(s), /accept — DoD, sprint review; registry ticked$/);
    } finally {
      rmSync(s.dir, { recursive: true, force: true });
    }
  });

  // QA-2 (task 359 QA cycle 1): only a general-bug run counts the bug registry as its own. Staged
  // by anything else, on any other run, it is carried work and must say so.
  test(`[${shell}] a task run with a stray staged bug registry reads "5c review carried", never "registry mirrored"`, () => {
    const s = scratch();
    try {
      const bugReg = path.join(s.dir, "docs", "bugs", "bug-registry.md");
      mkdirSync(path.dirname(bugReg), { recursive: true });
      writeFileSync(
        bugReg,
        [...BUG_HEADER, bugRow(89, "closed"), ""].join("\n"),
      );
      s.g("add", "docs/bugs/bug-registry.md"); // staged by something other than 7.4
      tick(s);
      assert.equal(runBlock(shell, s, stage74Block()).status, 0);
      const c = runBlock(shell, s, sixABlock());
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.match(subject(s), /; registry ticked; 5c review carried$/);
    } finally {
      rmSync(s.dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] a task-bug run with a stray staged bug registry reads "5c review carried", never "registry mirrored"`, () => {
    const b = bugScratch({
      stem: "task.67.bug.3",
      docRel: path.join(
        "docs",
        "tasks",
        "task.67.x",
        "task.67.bug.3.sample.md",
      ),
    });
    try {
      b.g("add", "docs/bugs/bug-registry.md"); // the parallel row 91, staged by hand
      assert.equal(runBug(shell, b, stage74Block()).status, 0);
      const c = runBug(shell, b, sixABlock("task.67.bug.3", "bug"));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.equal(
        subject(b),
        "docs(task.67.bug.3): DoD verified — finalise --bug; 5c review carried",
      );
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  // QA-1 (task 359 QA cycle 1): a general bug whose row cannot be mirrored answers stageReason
  // `not-attempted`, the same value a non-general-bug answers. The 7.4 table must route the reason
  // the engine actually emits to the unstaged-row case (log it), never to "nothing" (cycle 2).
  test(`[${shell}] a general bug with no registry row: the reason the engine emits is routed to the unstaged-row case, not "nothing"`, () => {
    const b = bugScratch({ withRow: false });
    try {
      const r = runBug(shell, b, stage74Block());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const p = payload(r);
      assert.equal(p.stageReason, "not-attempted");
      assert.ok(
        !["mirrored", "already", "not-a-general-bug"].includes(p.reason),
        `a missing row is a failure reason, got ${p.reason}`,
      );
      const rows = SKILL.slice(
        SKILL.indexOf(STAGE_74_MARKER),
        SKILL.indexOf("**Bug mode (`registry-tick`):**"),
      )
        .split("\n")
        .filter((l) => /^\s*\|/.test(l));
      const row = rows.find((l) => l.split("|")[1].includes(`\`${p.reason}\``));
      assert.ok(row, `the 7.4 reason table names \`${p.reason}\``);
      assert.doesNotMatch(
        row.split("|").at(-2),
        /^\s*nothing/,
        `\`${p.reason}\` must not be routed to "nothing"`,
      );
      assert.match(
        row.split("|").at(-2),
        /unstaged row/,
        `\`${p.reason}\` is routed to the unstaged-row case`,
      );
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  // QA-3 (task 359 QA cycle 2): with the row unstaged (no hand add, as the 7.4 table now says — the
  // table text itself is held by the guard above), 6a keeps the parallel row out and claims no mirror.
  test(`[${shell}] a general bug with an unstaged row: 6a keeps the parallel row out and the subject claims no mirror`, () => {
    const b = bugScratch({ withRow: false });
    try {
      const r = runBug(shell, b, stage74Block());
      assert.equal(payload(r).reason, "no-row");
      const c = runBug(shell, b, sixABlock("bug.90", "bug"));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.equal(subject(b), "docs(bug.90): DoD verified — finalise --bug");
      assert.equal(
        headRow(b, 91),
        undefined,
        "the parallel row 91 is not committed",
      );
      assert.doesNotMatch(
        b.g("show", "HEAD:docs/bugs/bug-registry.md"),
        /\*\*93\*\*/,
        "the parallel counter bump is not committed",
      );
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  // QA-5 (task 359 QA cycle 3): a general bug finalised without --bug runs as DOC_KIND=task, and 7.2
  // writes `accepted` BEFORE 7.4, so 7.4 stages nothing. A bug registry staged on that run is
  // something else's and reads as carried, never as a mirror. (Cycle 2's version of this case
  // skipped 7.2 and pinned a state the flow never reaches.)
  test(`[${shell}] a general bug finalised without --bug (DOC_KIND=task, 7.2 accepted): 7.4 stages nothing, and a stray staged registry reads "5c review carried"`, () => {
    const b = bugScratch();
    try {
      // What 7.2 does in task mode: the document is accepted, the sprint review written.
      writeFileSync(
        b.doc,
        readFileSync(b.doc, "utf8").replace(
          "status: ready-for-qa",
          "status: accepted",
        ),
      );
      writeFileSync(
        path.join(b.docDir, "sprint-review-summary.md"),
        "# Sprint review\n",
      );
      const p = payload(runBug(shell, b, stage74Block()));
      assert.equal(p.reason, "not-a-lifecycle-status");
      assert.equal(p.stageReason, "not-attempted");
      // The 7.4 row for the reason the engine emits: the unstaged-row case, with no instruction to
      // edit the status and no re-run that could not succeed (QA cycles 3–4).
      const action = SKILL.slice(
        SKILL.indexOf(STAGE_74_MARKER),
        SKILL.indexOf("**Bug mode (`registry-tick`):**"),
      )
        .split("\n")
        .find(
          (l) =>
            /^\s*\| `/.test(l) && l.split("|")[1].includes(`\`${p.reason}\``),
        )
        ?.split("|")
        .at(-2);
      assert.ok(action, `the 7.4 table routes \`${p.reason}\``);
      assert.match(action, /unstaged row/);
      assert.match(action, /never edit the status/);
      assert.doesNotMatch(action, /re-run/);
      b.g("add", "docs/bugs/bug-registry.md"); // staged by something other than 7.4
      const c = runBug(shell, b, sixABlock("bug.90", "task"));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.match(subject(b), /; 5c review carried$/);
      assert.doesNotMatch(subject(b), /registry mirrored/);
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  // Mutations: each change the task makes is removed in turn, and the case above that holds it goes red.
  test(`[${shell}] control — without the 7.4 block the commit carries the stale row (the defect bug 26 shipped)`, () => {
    const b = bugScratch();
    try {
      const c = runBug(shell, b, sixABlock("bug.90", "bug"));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.match(headRow(b, 90), /\| reopened \|/, "the row lags the file");
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] control — without the bug registry in 6a's EXPECTED, the staged row reads as "5c review carried"`, () => {
    const mutated = SKILL.replace(
      / docs\/tasks\/task-registry\.md \$\{BUG_REG:\+"\$BUG_REG"\} \$\{AC_RECORD/,
      " docs/tasks/task-registry.md ${AC_RECORD",
    );
    assert.notEqual(mutated, SKILL, "6a's EXPECTED names the bug registry");
    const b = bugScratch();
    try {
      assert.equal(runBug(shell, b, stage74Block()).status, 0);
      const c = runBug(shell, b, sixABlock("bug.90", "bug", mutated));
      assert.equal(c.status, 0, c.stdout + c.stderr);
      assert.match(subject(b), /5c review carried/);
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });
}

// ── task 360: both 7.4 calls refuse a bad input and a failed engine ──────────────────────────────

/**
 * Replace the scratch repo's engine with a stub that records it ran and exits `code`. `scratch()`
 * links the engine path to the real source, so the link is removed first: a write through it would
 * overwrite the real `registry-tick.js`.
 */
function stubEngine(s, code) {
  const engine = path.join(s.dir, TICK_REL);
  const ran = path.join(s.dir, "engine-ran");
  rmSync(engine);
  writeFileSync(
    engine,
    `require("node:fs").writeFileSync(${JSON.stringify(ran)}, "");\nprocess.stderr.write("stub engine failed\\n");\nprocess.exit(${code});\n`,
  );
  return ran;
}

const CALLS_74 = [
  { name: "task tick", marker: TICK_74_MARKER, reason: "ticked" },
  {
    name: "bug registry stage",
    marker: STAGE_74_MARKER,
    reason: "not-a-general-bug",
  },
];

for (const shell of SHELLS) {
  for (const { name, marker, reason } of CALLS_74) {
    test(`[${shell}] 7.4 ${name}: an unsubstituted or empty {document-path} HALTs before the engine runs (task 360)`, () => {
      const s = scratch();
      try {
        const ran = stubEngine(s, 0);
        for (const [label, block] of [
          ["unsubstituted", raw74Block(marker)],
          ["empty", raw74Block(marker).replace(/\{document-path\}/g, "")],
        ]) {
          const r = runBlock(shell, s, block);
          assert.equal(r.status, 1, `${label}: ${r.stdout}${r.stderr}`);
          assert.match(r.stdout, /^HALT: .*DOC_PATH/m, label);
          assert.equal(
            existsSync(ran),
            false,
            `${label}: the engine never ran`,
          );
        }
      } finally {
        rmSync(s.dir, { recursive: true, force: true });
      }
    });

    test(`[${shell}] 7.4 ${name}: an engine that exits non-zero HALTs the block, with its stderr kept (task 360)`, () => {
      const s = scratch();
      try {
        const ran = stubEngine(s, 2);
        const r = runBlock(shell, s, substituted(raw74Block(marker)));
        assert.equal(existsSync(ran), true, "the stub engine ran");
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stdout, /^HALT: registry-tick\.js exited non-zero/m);
        assert.match(r.stderr, /stub engine failed/);
      } finally {
        rmSync(s.dir, { recursive: true, force: true });
      }
    });

    test(`[${shell}] 7.4 ${name}: control — the substituted block with the real engine prints a reason at exit 0 (task 360)`, () => {
      const s = scratch();
      try {
        const r = runBlock(shell, s, substituted(raw74Block(marker)));
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.equal(payload(r).reason, reason);
      } finally {
        rmSync(s.dir, { recursive: true, force: true });
      }
    });
  }
}

test("Step 7.4: each table says a non-zero exit HALTs, and the not-a-lifecycle-status row addresses the status owner (task 360)", () => {
  const tickAt = SKILL.indexOf(TICK_74_MARKER);
  const stageAt = SKILL.indexOf(STAGE_74_MARKER);
  const end = SKILL.indexOf("**Bug mode (`registry-tick`):**");
  assert.ok(tickAt > -1 && stageAt > tickAt && end > stageAt, "7.4 order");
  for (const [name, region] of [
    ["task tick", SKILL.slice(tickAt, stageAt)],
    ["bug registry stage", SKILL.slice(stageAt, end)],
  ]) {
    const row = region
      .split("\n")
      .find((l) => /^\s*\|/.test(l) && /exits non-zero/.test(l));
    assert.ok(row, `the ${name} table has a non-zero-exit row`);
    assert.match(row, /HALT/, name);
  }
  const row = SKILL.slice(stageAt, end)
    .split("\n")
    .find((l) => /^\s*\| `not-a-lifecycle-status` \|/.test(l));
  assert.ok(row, "the not-a-lifecycle-status row exists");
  assert.doesNotMatch(row, /warns/);
  assert.match(row, /status owner/);
  const action = row.split("|").at(-2);
  assert.match(action, /unstaged row/);
  assert.match(action, /never edit the status/);
  assert.doesNotMatch(action, /re-run/);
});
