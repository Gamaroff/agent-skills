/**
 * commit-reviewed-doc — commits the reviewed document with its review report (task.352, obs #193).
 *
 * Every case runs the engine through a CALLER shell (`bash -c` and, where installed, `zsh -c`) that
 * starts a bash child, from a cwd that is not the document's repository: the pipeline's Step 2 block
 * runs in whichever shell the agent has, and the engine must anchor every git call to the
 * document's own repository. The last cases run the Step 2 block itself, extracted from the shipped
 * Markdown, never restated, so the test runs what the pipeline says.
 *
 * Run: node --test shared/resources/tests/commit-reviewed-doc.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

import { extractBlocks, zshAvailable } from "../qa-execute-snippets.mjs";
import { makeConsumerRoot } from "../../../evals/shared/lib/consumer-root.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(here, "..", "..", "..");
const ENGINE = join(here, "..", "commit-reviewed-doc.sh");
const RECORD = join(here, "..", "record-reviewed-blob.js");
const STEP2 = join(here, "..", "develop-pipeline-step-2-review.md");
const SHELLS = ["bash", ...(zshAvailable() ? ["zsh"] : [])];

const REL_DOC = "docs/tasks/task.9.x/task.9.x.md";
const REL_REPORT = "docs/tasks/task.9.x/task.9.review.1.x.md";
const REL_IMPL = "docs/tasks/task.9.x/task.9.implementation.1.x.md";

/** A scratch repository, removed by the test's own `t.after`, holding a reviewed and stamped task. */
function fixture(t, { committedDoc = false, stamp = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "commit-reviewed-doc-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const g = (...a) => {
    const r = spawnSync("git", a, {
      cwd: dir,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    assert.equal(r.status, 0, `git ${a.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  g("init", "-q", "-b", "develop");
  g("config", "user.email", "t@example.com");
  g("config", "user.name", "t");
  g("config", "commit.gpgsign", "false");
  // A global core.hooksPath would replace this repository's hooks directory and the hook cases below
  // would never fire their hooks (T352-QA-8); the local value wins over the global one.
  g("config", "core.hooksPath", join(dir, ".git", "hooks"));
  mkdirSync(join(dir, "docs", "tasks", "task.9.x"), { recursive: true });
  writeFileSync(join(dir, "README.md"), "base\n");
  writeFileSync(join(dir, "other.txt"), "other\n");
  writeFileSync(join(dir, REL_DOC), "- [ ] before the review\n");
  g("add", ".");
  g("commit", "-qm", "base");
  const doc = join(dir, REL_DOC);
  const report = join(dir, REL_REPORT);
  // The review edits the document and writes its report.
  writeFileSync(doc, "- [ ] before the review\n- [ ] added by the review\n");
  writeFileSync(report, "# Review\n\n**Reviewed:** 2026-12-05\n");
  if (stamp) {
    const r = spawnSync(
      process.execPath,
      [RECORD, "--doc", doc, "--report", report, "--json"],
      { cwd: tmpdir(), encoding: "utf8" },
    );
    assert.equal(JSON.parse(r.stdout).reason, "written");
  }
  if (committedDoc) {
    g("add", REL_DOC);
    g("commit", "-qm", "document already committed");
  }
  return { dir, g, doc, report };
}

/** Run the engine from a caller shell and a foreign cwd; return { status, j }. */
function run(shell, args, cwd = tmpdir(), env = process.env) {
  const r = spawnSync(shell, ["-c", 'bash "$0" "$@"', ENGINE, ...args], {
    cwd,
    encoding: "utf8",
    env,
  });
  let j = null;
  try {
    j = JSON.parse(r.stdout);
  } catch {
    /* text mode, or a usage error */
  }
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, j };
}

const go = (shell, f, extra = []) =>
  run(shell, ["--doc", f.doc, "--report", f.report, "--json", ...extra]);

for (const shell of SHELLS) {
  test(`[${shell}] committed: the document and the report are in HEAD, and HEAD:<doc> is the stamped blob`, (t) => {
    const f = fixture(t);
    const { status, j } = go(shell, f);
    assert.equal(status, 0);
    assert.equal(j.reason, "committed");
    assert.equal(j.exitCode, 0);
    assert.equal(j.commit, f.g("rev-parse", "HEAD"));
    assert.deepEqual(
      f.g("show", "--name-only", "--format=", "HEAD").split("\n").sort(),
      [REL_DOC, REL_REPORT].sort(),
    );
    assert.equal(f.g("rev-parse", `HEAD:${REL_DOC}`), j.stamp);
    assert.match(f.g("log", "-1", "--format=%s"), /^docs\(task\.9\): review/);
  });

  test(`[${shell}] already-committed: a second run changes nothing`, (t) => {
    const f = fixture(t);
    assert.equal(go(shell, f).j.reason, "committed");
    const head = f.g("rev-parse", "HEAD");
    const r = go(shell, f);
    assert.equal(r.j.reason, "already-committed");
    assert.equal(f.g("rev-parse", "HEAD"), head);
  });

  test(`[${shell}] a document already committed as reviewed still commits the new report`, (t) => {
    const f = fixture(t, { committedDoc: true });
    const r = go(shell, f);
    assert.equal(r.j.reason, "committed");
    assert.deepEqual(
      f.g("show", "--name-only", "--format=", "HEAD").split("\n"),
      [REL_REPORT],
    );
  });

  test(`[${shell}] stale-stamp: a document edited after its stamp is not committed`, (t) => {
    const f = fixture(t);
    const head = f.g("rev-parse", "HEAD");
    writeFileSync(f.doc, "- [x] edited after the review\n");
    const r = go(shell, f);
    assert.equal(r.j.reason, "stale-stamp");
    assert.equal(f.g("rev-parse", "HEAD"), head);
    assert.equal(f.g("diff", "--cached", "--name-only"), "");
  });

  test(`[${shell}] no-stamp, no-report and no-doc commit nothing`, (t) => {
    const f = fixture(t, { stamp: false });
    const head = f.g("rev-parse", "HEAD");
    assert.equal(go(shell, f).j.reason, "no-stamp");
    assert.equal(
      run(shell, ["--doc", f.doc, "--report", join(f.dir, "nope.md"), "--json"])
        .j.reason,
      "no-report",
    );
    assert.equal(
      run(shell, [
        "--doc",
        join(f.dir, "nope.md"),
        "--report",
        f.report,
        "--json",
      ]).j.reason,
      "no-doc",
    );
    assert.equal(f.g("rev-parse", "HEAD"), head);
  });

  test(`[${shell}] git-failed: a document outside any repository`, (t) => {
    const dir = mkdtempSync(join(tmpdir(), "commit-reviewed-doc-norepo-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    writeFileSync(join(dir, "task.9.x.md"), "x\n");
    writeFileSync(join(dir, "task.9.review.1.x.md"), "# R\n");
    const r = run(shell, [
      "--doc",
      join(dir, "task.9.x.md"),
      "--report",
      join(dir, "task.9.review.1.x.md"),
      "--json",
    ]);
    assert.equal(r.status, 0);
    assert.equal(r.j.reason, "git-failed");
  });

  test(`[${shell}] only the two paths are committed: unrelated dirty, pre-staged and the implementation report stay out`, (t) => {
    const f = fixture(t);
    writeFileSync(join(f.dir, "other.txt"), "dirty\n");
    writeFileSync(join(f.dir, "staged.txt"), "staged\n");
    f.g("add", "staged.txt");
    writeFileSync(join(f.dir, REL_IMPL), "# Implementation report\n");
    const r = go(shell, f);
    assert.equal(r.j.reason, "committed");
    assert.deepEqual(
      f.g("show", "--name-only", "--format=", "HEAD").split("\n").sort(),
      [REL_DOC, REL_REPORT].sort(),
    );
    const status = f.g("status", "--short");
    assert.match(status, /^A {2}staged\.txt$/m); // still staged, not committed
    // `g` trims its output, which eats the leading space of the first status line.
    assert.match(status, /^ ?M other\.txt$/m); // still dirty, not staged
    assert.match(status, new RegExp(`^\\?\\? ${REL_IMPL}$`, "m")); // still untracked
  });

  test(`[${shell}] commit-failed: a hook refusal is reported with git's output and nothing is committed`, (t) => {
    const f = fixture(t);
    const hook = join(f.dir, ".git", "hooks", "pre-commit");
    writeFileSync(hook, "#!/bin/sh\necho 'refused by test hook' >&2\nexit 1\n");
    chmodSync(hook, 0o755);
    const head = f.g("rev-parse", "HEAD");
    const r = go(shell, f);
    assert.equal(r.status, 0);
    assert.equal(r.j.reason, "commit-failed");
    assert.match(r.j.detail, /refused by test hook/);
    assert.equal(f.g("rev-parse", "HEAD"), head);
  });

  test(`[${shell}] unverified: a commit whose document is not the stamped blob`, (t) => {
    const f = fixture(t);
    // A hook that rewrites the document into the commit: the committed blob is no longer the stamp.
    const hook = join(f.dir, ".git", "hooks", "pre-commit");
    writeFileSync(
      hook,
      `#!/bin/sh\necho 'rewritten' >> ${REL_DOC}\ngit add ${REL_DOC}\n`,
    );
    chmodSync(hook, 0o755);
    const r = go(shell, f);
    assert.equal(r.j.reason, "unverified");
    assert.equal(r.status, 0);
  });

  test(`[${shell}] usage: an unknown flag, a missing value and a missing input exit 2`, (t) => {
    const f = fixture(t);
    for (const args of [
      ["--doc", f.doc, "--report", f.report, "--bogus"],
      ["--doc"],
      ["--doc", f.doc],
      ["--report", f.report],
      [],
    ]) {
      assert.equal(run(shell, args).status, 2, args.join(" "));
    }
  });

  // T352-QA-3: a relative path that starts with a dash. dirname and basename took it for an option,
  // `cd ""` succeeded without moving, and the run ended in a git-failed that misnamed the cause.
  test(`[${shell}] a dash-leading relative document path is committed like any other`, (t) => {
    const f = fixture(t, { stamp: false });
    const doc = join(f.dir, "-x.md");
    const report = join(f.dir, "rev.md");
    writeFileSync(doc, "- [ ] a dash-named document\n");
    writeFileSync(report, "# Review\n\n**Reviewed:** 2026-12-05\n");
    const s = spawnSync(
      process.execPath,
      [RECORD, "--doc", doc, "--report", report, "--json"],
      { cwd: tmpdir(), encoding: "utf8" },
    );
    assert.equal(JSON.parse(s.stdout).reason, "written");
    const r = run(
      shell,
      ["--doc", "-x.md", "--report", "rev.md", "--json"],
      f.dir,
    );
    assert.equal(r.j.reason, "committed", r.stderr);
    assert.ok(
      f
        .g("show", "--name-only", "--format=", "HEAD")
        .split("\n")
        .includes("-x.md"),
    );
  });

  test(`[${shell}] text mode prints one line and exits 0`, (t) => {
    const f = fixture(t);
    const r = run(shell, ["--doc", f.doc, "--report", f.report]);
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), "commit-reviewed-doc: committed");
  });
}

// T352-QA-2, -4, -5: the engine never runs jq. A jq that is missing printed nothing, one that is
// present and failing printed nothing, and the id read through it fell back to `work-item`. The
// stub is the worst jq there is (junk on stdout, exit 3) and leaves a marker when it is run; the
// engine must still answer in full, name the work item in the commit subject, and never call it.
test("--json carries the full answer and the work item id, and jq is never run", (t) => {
  const f = fixture(t);
  const bin = mkdtempSync(join(tmpdir(), "commit-reviewed-doc-stubjq-"));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  const marker = join(bin, "jq-was-run");
  writeFileSync(
    join(bin, "jq"),
    `#!/bin/sh\ntouch "${marker}"\necho BROKEN\nexit 3\n`,
  );
  chmodSync(join(bin, "jq"), 0o755);
  const r = spawnSync(
    "bash",
    [ENGINE, "--doc", f.doc, "--report", f.report, "--json"],
    {
      cwd: tmpdir(),
      encoding: "utf8",
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    },
  );
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.reason, "committed");
  assert.equal(j.exitCode, 0);
  assert.equal(j.commit, f.g("rev-parse", "HEAD"));
  assert.match(f.g("log", "-1", "--format=%s"), /^docs\(task\.9\): review/);
  assert.equal(existsSync(marker), false, "the engine ran jq");
});

// T352-QA-7: a hook that prints more than one argument can carry (about 128 KB). The values reach
// node on stdin, so the whole output arrives and nothing marks the answer as degraded. Control: the
// same run with a small hook is every `commit-failed` case above.
test("--json carries a hook output far over the argument limit, whole", (t) => {
  const f = fixture(t);
  const hook = join(f.dir, ".git", "hooks", "pre-commit");
  writeFileSync(
    hook,
    '#!/bin/sh\nhead -c 300000 /dev/zero | tr "\\0" x\necho\nexit 1\n',
  );
  chmodSync(hook, 0o755);
  const r = go("bash", f);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.j.reason, "commit-failed");
  assert.equal(r.j.doc, f.doc);
  assert.equal(r.j.report, f.report);
  assert.ok(r.j.detail.length >= 300000, `detail is ${r.j.detail.length} long`);
  assert.equal(r.j.degraded, undefined);
});

// The same contract when node cannot run: a reason-only line that says so. A stub `node` that fails
// stands in for a host without one; the engine needs node for the stamp, so the run ends in
// no-stamp, and both the stamp reader and the emit path fall through to the fallback.
test("--json marks the reason-only fallback as degraded when node cannot run", (t) => {
  const f = fixture(t);
  const bin = mkdtempSync(join(tmpdir(), "commit-reviewed-doc-stubnode-"));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  writeFileSync(join(bin, "node"), "#!/bin/sh\nexit 1\n");
  chmodSync(join(bin, "node"), 0o755);
  const r = spawnSync(
    "bash",
    [ENGINE, "--doc", f.doc, "--report", f.report, "--json"],
    {
      cwd: tmpdir(),
      encoding: "utf8",
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    },
  );
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), {
    reason: "no-stamp",
    exitCode: 0,
    degraded: true,
  });
});

// T352-QA-6: with CDPATH set, a relative path with no ./ prefix resolved through it, `cd` printed the
// directory it found, and the run ended in a git-failed that named the wrong cause. The decoy tree
// holds the same relative directory, so a lookup through CDPATH lands somewhere else.
for (const shell of SHELLS) {
  test(`[${shell}] a set CDPATH does not redirect a relative path`, (t) => {
    const f = fixture(t);
    const decoy = mkdtempSync(join(tmpdir(), "commit-reviewed-doc-cdpath-"));
    t.after(() => rmSync(decoy, { recursive: true, force: true }));
    mkdirSync(join(decoy, "docs", "tasks", "task.9.x"), { recursive: true });
    const r = run(
      shell,
      ["--doc", REL_DOC, "--report", REL_REPORT, "--json"],
      f.dir,
      { ...process.env, CDPATH: decoy },
    );
    assert.equal(r.j.reason, "committed", r.stdout);
    assert.deepEqual(
      f.g("show", "--name-only", "--format=", "HEAD").split("\n").sort(),
      [REL_DOC, REL_REPORT].sort(),
    );
  });
}

// ── the Step 2 call itself, extracted from the shipped document ───────────────

/** The fenced block in the Step 2 document that calls the engine, with its placeholders filled. */
function step2Block({ doc, report, skill = "develop-task" }) {
  const blocks = extractBlocks(readFileSync(STEP2, "utf8")).filter((b) =>
    b.code.includes("commit-reviewed-doc.sh"),
  );
  assert.equal(blocks.length, 1, "exactly one Step 2 block calls the engine");
  // skill = null leaves the script-path placeholder as shipped.
  return blocks[0].code
    .replaceAll(
      "{develop-task|develop-story}",
      skill ?? "{develop-task|develop-story}",
    )
    .replace("{task-file | story-file}", doc)
    .replace("{the newest review report}", report);
}

for (const shell of SHELLS) {
  test(`[${shell}] the Step 2 block, extracted from the shipped document, commits the document and report`, (t) => {
    const root = makeConsumerRoot(REPO_ROOT, "commit-reviewed-doc-block-");
    const g = (...a) => {
      const r = spawnSync("git", a, {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
      });
      assert.equal(r.status, 0, `git ${a.join(" ")}: ${r.stderr}`);
      return r.stdout.trim();
    };
    g("init", "-q", "-b", "feature/x");
    g("config", "user.email", "t@example.com");
    g("config", "user.name", "t");
    g("config", "commit.gpgsign", "false");
    writeFileSync(join(root, ".git", "info", "exclude"), ".agents\n");
    mkdirSync(join(root, "docs", "tasks", "task.9.x"), { recursive: true });
    writeFileSync(join(root, "README.md"), "base\n");
    g("add", ".");
    g("commit", "-qm", "base");
    writeFileSync(join(root, REL_DOC), "- [ ] added by the review\n");
    writeFileSync(
      join(root, REL_REPORT),
      "# Review\n\n**Reviewed:** 2026-12-05\n",
    );
    const s = spawnSync(
      process.execPath,
      [RECORD, "--doc", REL_DOC, "--report", REL_REPORT, "--json"],
      { cwd: root, encoding: "utf8" },
    );
    assert.equal(JSON.parse(s.stdout).reason, "written");

    const block = step2Block({ doc: REL_DOC, report: REL_REPORT });
    const r = spawnSync(shell, ["-s", "--"], {
      input: block,
      encoding: "utf8",
      cwd: root,
      env: { PATH: process.env.PATH, HOME: process.env.HOME },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(r.stdout).reason, "committed");
    assert.deepEqual(
      g("show", "--name-only", "--format=", "HEAD").split("\n").sort(),
      [REL_DOC, REL_REPORT].sort(),
    );
  });
}

test("the Step 2 block refuses an unsubstituted placeholder", () => {
  const block = step2Block({ doc: "{task-file | story-file}", report: "r.md" });
  const r = spawnSync("bash", ["-s", "--"], {
    input: block,
    encoding: "utf8",
    cwd: tmpdir(),
  });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /HALT: substitute DOC, REPORT/);
});

// T352-QA-1: DOC and REPORT filled, the skill name in the script path left as shipped. The guard
// must see it: before, the call ran, exited 127 and printed no reason.
test("the Step 2 block refuses an unsubstituted skill name in the script path", () => {
  const block = step2Block({ doc: REL_DOC, report: REL_REPORT, skill: null });
  const r = spawnSync("bash", ["-s", "--"], {
    input: block,
    encoding: "utf8",
    cwd: tmpdir(),
  });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /HALT: substitute DOC, REPORT and the skill name/);
});
