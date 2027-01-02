/**
 * pr-readiness.sh (task.394) — a branch is made ready before the push that starts its CI.
 *
 * Every test runs the real script in a temporary repository with a bare remote, and asserts what the
 * repository holds afterwards as well as the script's `reason`.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { boundedSpawnSync } from "../bounded-spawn.js";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { neverRan, spawnBudget } from "../spawn-budget.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(resolve(HERE, ".."), "pr-readiness.sh");
const BUDGET = spawnBudget("PR_READINESS");

const ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};

const git = (cwd, ...args) =>
  execFileSync(
    "git",
    ["-c", "maintenance.auto=false", "-c", "gc.auto=0", ...args],
    {
      cwd,
      env: ENV,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 256 * 1024 * 1024,
    },
  ).trim();

function write(wt, file, text) {
  mkdirSync(dirname(join(wt, file)), { recursive: true });
  writeFileSync(join(wt, file), text);
}

function commit(wt, file, text) {
  write(wt, file, text);
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", `change ${file}`);
  return git(wt, "rev-parse", "HEAD");
}

const LINES = "1\n2\n3\n4\n5\n6\n7\n8\n9\n";

/** A repository on `feature/x` with one commit of its own, and `develop` on a bare remote. */
function fixture(t, { pipeline = "" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "pr-readiness-"));
  t.after(() =>
    rmSync(dir, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    }),
  );
  const up = join(dir, "up.git");
  const wt = join(dir, "wt");
  git(dir, "init", "-q", "--bare", up);
  git(dir, "init", "-q", "-b", "develop", wt);
  git(wt, "remote", "add", "origin", up);
  write(wt, "shared.txt", LINES);
  if (pipeline) write(wt, "skills-config.yaml", `pipeline:\n${pipeline}`);
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "base");
  git(wt, "push", "-q", "origin", "develop");
  git(wt, "checkout", "-q", "-b", "feature/x");
  commit(wt, "mine.txt", "mine\n");
  return { dir, up, wt };
}

/** Move `develop` on the remote, then return to the feature branch. */
function advanceBase(wt, file, text) {
  git(wt, "checkout", "-q", "develop");
  commit(wt, file, text);
  git(wt, "push", "-q", "origin", "develop");
  git(wt, "checkout", "-q", "feature/x");
}

function ready(wt, args = ["--base", "develop"], env = {}) {
  let r;
  for (let i = 0; i <= BUDGET.retries; i += 1) {
    r = boundedSpawnSync("bash", [SCRIPT, ...args], {
      cwd: wt,
      env: { ...ENV, ...env },
      encoding: "utf8",
      timeout: BUDGET.timeoutMs,
    });
    if (!neverRan(r)) break;
  }
  return {
    code: r.status,
    json: r.stdout.trim() ? JSON.parse(r.stdout.trim()) : null,
    err: r.stderr,
  };
}

const head = (wt) => git(wt, "rev-parse", "HEAD");

test("an unmoved base and no commands is ready, and nothing is reported as passed", (t) => {
  const { wt } = fixture(t);
  const before = head(wt);
  const r = ready(wt);
  assert.equal(r.code, 0, r.err);
  assert.equal(r.json.reason, "ready");
  assert.equal(r.json.merged, false);
  assert.equal(r.json.prepare, "not-configured");
  assert.equal(r.json.test, "not-configured");
  assert.equal(head(wt), before);
});

test("a moved base is merged, and only a file both sides changed is named as overlap", (t) => {
  const { wt } = fixture(t);
  commit(wt, "shared.txt", LINES.replace("1\n", "mine\n"));
  advanceBase(wt, "shared.txt", LINES.replace("9\n", "theirs\n"));
  advanceBase(wt, "theirs.txt", "theirs\n");
  const r = ready(wt);
  assert.equal(r.json.reason, "ready", r.err);
  assert.equal(r.json.merged, true);
  assert.deepEqual(r.json.mergeChanged.sort(), ["shared.txt", "theirs.txt"]);
  assert.deepEqual(r.json.overlap, ["shared.txt"]);
  assert.equal(
    git(wt, "merge-base", "HEAD", "origin/develop"),
    git(wt, "rev-parse", "origin/develop"),
  );
});

test("a conflicting base is refused and the tree is left as it was", (t) => {
  const { wt } = fixture(t);
  commit(wt, "shared.txt", "mine\n");
  advanceBase(wt, "shared.txt", "theirs\n");
  const before = head(wt);
  const r = ready(wt);
  assert.equal(r.code, 1);
  assert.equal(r.json.reason, "base-conflict");
  assert.deepEqual(r.json.paths, ["shared.txt"]);
  assert.equal(head(wt), before);
  assert.equal(git(wt, "status", "--porcelain"), "");
  assert.equal(existsSync(join(wt, ".git", "MERGE_HEAD")), false);
});

test("an untracked file does not block, unless the merge would overwrite it", (t) => {
  const { wt } = fixture(t);
  write(wt, "scratch.txt", "notes\n");
  assert.equal(ready(wt).json.reason, "ready");
  advanceBase(wt, "incoming.txt", "theirs\n");
  write(wt, "incoming.txt", "mine, untracked\n");
  const r = ready(wt);
  assert.equal(r.json.reason, "base-conflict");
  assert.equal(
    readFileSync(join(wt, "incoming.txt"), "utf8"),
    "mine, untracked\n",
  );
});

test("a modified or staged tracked file is a dirty tree, before anything is merged", (t) => {
  const { wt } = fixture(t);
  advanceBase(wt, "theirs.txt", "theirs\n");
  const before = head(wt);
  write(wt, "mine.txt", "edited\n");
  const r = ready(wt);
  assert.equal(r.json.reason, "dirty-tree");
  assert.deepEqual(r.json.paths, ["mine.txt"]);
  assert.equal(head(wt), before);
});

test("a base the remote does not have is base-unreadable", (t) => {
  const { wt } = fixture(t);
  const r = ready(wt, ["--base", "no-such-branch"]);
  assert.equal(r.code, 1);
  assert.equal(r.json.reason, "base-unreadable");
});

test("refreshBase: false leaves a moved base alone", (t) => {
  const { wt } = fixture(t, { pipeline: "  refreshBase: false\n" });
  advanceBase(wt, "theirs.txt", "theirs\n");
  const before = head(wt);
  const r = ready(wt);
  assert.equal(r.json.reason, "ready", r.err);
  assert.equal(r.json.merged, false);
  assert.equal(head(wt), before);
});

test("a failing test command is tests-failed with the command and its exit code", (t) => {
  const { wt } = fixture(t, { pipeline: "  affectedTestCommand: exit 3\n" });
  const r = ready(wt);
  assert.equal(r.code, 1);
  assert.equal(r.json.reason, "tests-failed");
  assert.deepEqual(r.json.test, { command: "exit 3", exit: 3 });
});

test("a command's own output does not reach the JSON line", (t) => {
  const { wt } = fixture(t, {
    pipeline: "  affectedTestCommand: echo from-the-tests\n",
  });
  const r = ready(wt);
  assert.equal(r.json.reason, "ready");
  assert.deepEqual(r.json.test, { command: "echo from-the-tests", exit: 0 });
  assert.match(r.err, /from-the-tests/);
});

test("a failing prepare command ends the run before the tests", (t) => {
  const { wt } = fixture(t, {
    pipeline: "  prepareCommand: exit 7\n  affectedTestCommand: exit 0\n",
  });
  const r = ready(wt);
  assert.equal(r.json.reason, "prepare-failed");
  assert.deepEqual(r.json.prepare, { command: "exit 7", exit: 7 });
  assert.equal(r.json.test, "not-run");
});

test("a command that commits or rewrites a tracked file is not ready (T394-C4-CR-2)", (t) => {
  for (const [key, command, paths] of [
    ["affectedTestCommand", "echo two > mine.txt", ["mine.txt"]],
    [
      "affectedTestCommand",
      "echo two > mine.txt && git commit -qam from-the-test",
      ["mine.txt"],
    ],
    [
      "prepareCommand",
      "echo two > mine.txt && git commit -qam from-prepare",
      ["mine.txt"],
    ],
    // HEAD moves and no file differs: still not the commit that was checked.
    ["affectedTestCommand", "git commit -q --allow-empty -m empty", []],
  ]) {
    const { wt } = fixture(t, { pipeline: `  ${key}: ${command}\n` });
    const r = ready(wt);
    assert.equal(
      r.json.reason,
      "command-changed-branch",
      `${command} ${r.err}`,
    );
    assert.equal(r.code, 1);
    assert.deepEqual(r.json.paths, paths, command);
  }
});

test("a command that only writes an untracked file is still ready", (t) => {
  const { wt } = fixture(t, {
    pipeline: "  affectedTestCommand: echo report > coverage.txt\n",
  });
  assert.equal(ready(wt).json.reason, "ready");
});

test("a prepare command that changes files stops, names them and commits nothing", (t) => {
  const { wt } = fixture(t, {
    pipeline:
      "  prepareCommand: echo two > mine.txt && echo new > generated.txt\n",
  });
  const before = head(wt);
  const r = ready(wt);
  assert.equal(r.json.reason, "prepare-changed-files");
  assert.deepEqual(r.json.paths.sort(), ["generated.txt", "mine.txt"]);
  assert.equal(head(wt), before);
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "regenerated");
  assert.equal(ready(wt).json.reason, "ready");
});

test("the commands are read at HEAD: an uncommitted edit changes nothing", (t) => {
  const { wt } = fixture(t, { pipeline: "  affectedTestCommand: exit 0\n" });
  write(wt, "untracked.txt", "x\n");
  write(wt, "skills-config.yaml", "pipeline:\n  affectedTestCommand: exit 9\n");
  assert.equal(ready(wt).json.reason, "dirty-tree");
});

test("a command the merge brings from the base is the one that runs", (t) => {
  const { wt } = fixture(t);
  advanceBase(
    wt,
    "skills-config.yaml",
    "pipeline:\n  affectedTestCommand: exit 4\n",
  );
  const r = ready(wt);
  assert.equal(r.json.reason, "tests-failed");
  assert.equal(r.json.merged, true);
});

test("a configuration the reader refuses is config-invalid, naming the key", (t) => {
  for (const [line, key] of [
    ["  refreshBase: sometimes\n", /refreshBase/],
    ["  affectedTestCommand: >-\n    npm test\n", /under pipeline/],
    ["  affectedTestCommand: >-\n", /affectedTestCommand/],
    ["  testCommand: npm test\n", /testCommand/],
  ]) {
    const { wt } = fixture(t, { pipeline: line });
    const r = ready(wt);
    assert.equal(r.json.reason, "config-invalid", line);
    assert.match(r.json.detail, key);
  }
});

const LOCK = ".claude/state/develop-pipeline.lock";
const DIR = "docs/tasks/task.1.x";

const lockOf = (wt) => JSON.parse(readFileSync(join(wt, LOCK), "utf8"));
const setLock = (wt, patch) =>
  write(wt, LOCK, JSON.stringify({ ...lockOf(wt), ...patch }));

/** The gate qa-task leaves: the decision, and the commit it judged. */
const gate = (wt, { n = 1, verdict = "PASS", sha = head(wt), dir = DIR }) =>
  write(
    wt,
    `${dir}/task.1.gate.${n}.x.yml`,
    `schema: 1\ngate: ${verdict}\n${sha ? `head: '${sha}'\n` : ""}`,
  );

/** A reviewed branch: an `openPr: late` lock, a PASS gate on the head, `.claude/` ignored. */
function reviewed(t, { pipeline = "" } = {}) {
  const { wt } = fixture(t, { pipeline });
  write(wt, ".git/info/exclude", ".claude/\n");
  commit(wt, "shared.txt", LINES.replace("1\n", "mine\n"));
  commit(wt, `${DIR}/task.md`, "task\n");
  write(
    wt,
    LOCK,
    JSON.stringify({
      skill: "develop-task",
      open_pr: "late",
      task_or_story_id: "1",
      task_or_story_directory: DIR,
    }),
  );
  gate(wt, {});
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "gate");
  return wt;
}

function unreviewed(wt, paths, message) {
  const r = ready(wt);
  assert.equal(
    r.json.reason,
    "unreviewed-commits",
    `${message ?? ""} ${r.err}`,
  );
  assert.deepEqual(r.json.paths, paths, message);
  assert.equal(r.code, 1);
  return r;
}

test("a reviewed branch with only its records added is ready", (t) => {
  const wt = reviewed(t);
  const r = ready(wt);
  assert.equal(r.json.reason, "ready", r.err);
  assert.equal(r.json.merged, false);
});

test("work committed after the review is unreviewed-commits, and stays so until reviewed (T394-C2-CR-2)", (t) => {
  const wt = reviewed(t);
  commit(wt, "src/late fix.js", "1\n");
  for (const run of [1, 2]) unreviewed(wt, ["src/late fix.js"], `run ${run}`);
});

test("a deleted file and a file outside the work item count too", (t) => {
  const wt = reviewed(t);
  git(wt, "rm", "-q", "mine.txt");
  git(wt, "commit", "-q", "-m", "drop");
  commit(wt, "docs/tasks/task.2.y/task.md", "other\n");
  unreviewed(wt, ["docs/tasks/task.2.y/task.md", "mine.txt"]);
});

test("a later passing gate clears the work, with nothing on the lock to delete", (t) => {
  const wt = reviewed(t);
  commit(wt, "src/a.js", "1\n");
  unreviewed(wt, ["src/a.js"]);
  gate(wt, { n: 2, verdict: "CONCERNS" });
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "gate 2");
  assert.equal(ready(wt).json.reason, "ready");
});

test("a merge of another branch after the review is unreviewed (T394-C3-CR-2)", (t) => {
  const wt = reviewed(t);
  git(wt, "checkout", "-q", "-b", "side", "develop");
  commit(wt, "evil.js", "1\n");
  git(wt, "checkout", "-q", "feature/x");
  git(wt, "merge", "-q", "--no-edit", "side");
  unreviewed(wt, ["evil.js"]);
});

test("content added inside a merge of the base is unreviewed (T394-C3-CR-2)", (t) => {
  const wt = reviewed(t);
  advanceBase(wt, "theirs.txt", "theirs\n");
  git(wt, "fetch", "-q", "origin");
  git(wt, "merge", "-q", "--no-commit", "--no-ff", "origin/develop");
  write(wt, "evil.js", "1\n");
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "merge base");
  unreviewed(wt, ["evil.js"]);
});

test("a conflict resolved by hand after the review is unreviewed, markers and all", (t) => {
  for (const resolution of ["resolved\n", null]) {
    const wt = reviewed(t);
    advanceBase(wt, "shared.txt", LINES.replace("1\n", "theirs\n"));
    git(wt, "fetch", "-q", "origin");
    assert.throws(() => git(wt, "merge", "-q", "--no-edit", "origin/develop"));
    if (resolution) write(wt, "shared.txt", resolution);
    git(wt, "add", "-A");
    git(wt, "commit", "-q", "-m", "merge base");
    unreviewed(wt, ["shared.txt"], `resolution ${JSON.stringify(resolution)}`);
  }
});

test("a file the base deleted and a hand merge kept is unreviewed, though the tree matches", (t) => {
  const wt = reviewed(t);
  git(wt, "checkout", "-q", "develop");
  git(wt, "rm", "-q", "shared.txt");
  git(wt, "commit", "-q", "-m", "delete");
  git(wt, "push", "-q", "origin", "develop");
  git(wt, "checkout", "-q", "feature/x");
  git(wt, "fetch", "-q", "origin");
  assert.throws(() => git(wt, "merge", "-q", "--no-edit", "origin/develop"));
  git(wt, "add", "shared.txt");
  git(wt, "commit", "-q", "-m", "merge base, keep ours");
  unreviewed(wt, ["shared.txt"]);
});

test("a re-run after a failed test still names the merge made since the reviewed commit (T394-CR-3)", (t) => {
  const wt = reviewed(t, {
    pipeline: "  affectedTestCommand: test -f .claude/ok\n",
  });
  advanceBase(wt, "shared.txt", LINES.replace("9\n", "theirs\n"));

  const first = ready(wt);
  assert.equal(first.json.reason, "tests-failed", first.err);
  assert.deepEqual(first.json.overlap, ["shared.txt"]);

  // `.claude/` is ignored: it lets the test command pass without a commit no review has read.
  write(wt, ".claude/ok", "ok\n");
  // Every later run answers the same: nothing was stored that a resume could lose (T394-C3-CR-1).
  for (const run of [2, 3]) {
    const r = ready(wt);
    assert.equal(r.json.reason, "ready", `run ${run}: ${r.err}`);
    assert.equal(r.json.merged, true);
    assert.deepEqual(r.json.overlap, ["shared.txt"]);
  }
});

test("a file the base renamed still counts as overlap (T394-C3-CR-3)", (t) => {
  for (const setup of [reviewed, (x) => fixture(x).wt]) {
    const wt = setup(t);
    if (setup !== reviewed)
      commit(wt, "shared.txt", LINES.replace("1\n", "mine\n"));
    git(wt, "checkout", "-q", "develop");
    git(wt, "mv", "shared.txt", "moved.txt");
    git(wt, "commit", "-q", "-m", "rename");
    git(wt, "push", "-q", "origin", "develop");
    git(wt, "checkout", "-q", "feature/x");
    const r = ready(wt);
    assert.equal(r.json.reason, "ready", r.err);
    assert.deepEqual(r.json.overlap, ["shared.txt"]);
  }
});

test("with refreshBase false, a base merged by hand is compared and its overlap named", (t) => {
  const wt = reviewed(t, { pipeline: "  refreshBase: false\n" });
  advanceBase(wt, "shared.txt", LINES.replace("9\n", "theirs\n"));
  git(wt, "fetch", "-q", "origin");
  git(wt, "merge", "-q", "--no-edit", "origin/develop");
  const r = ready(wt);
  assert.equal(r.json.reason, "ready", r.err);
  assert.equal(r.json.merged, true);
  assert.deepEqual(r.json.overlap, ["shared.txt"]);
});

test("the records in the work item's directory need no second review, however the lock spells it", (t) => {
  for (const spell of [(d) => d, (d) => `${d}/`, (d, wt) => join(wt, d)]) {
    const wt = reviewed(t);
    setLock(wt, { task_or_story_directory: spell(DIR, wt) });
    commit(wt, `${DIR}/report.md`, "report\n");
    const r = ready(wt);
    assert.equal(r.json.reason, "ready", `${spell(DIR, wt)}: ${r.err}`);
  }
});

test("a file under the work item's directory that is not a record needs review (T395)", (t) => {
  for (const name of [
    "tool.sh",
    "perf/measure.ts",
    "md", // no extension, though it spells one
    "notes.md.sh",
    "task.1.qa.sh", // no cycle number
    "task.1.qa.1", // nothing after the number
  ]) {
    const wt = reviewed(t);
    commit(wt, `${DIR}/${name}`, "1\n");
    unreviewed(wt, [`${DIR}/${name}`], name);
  }
});

test("every kind of record under the work item's directory is left out (T395)", (t) => {
  const wt = reviewed(t);
  for (const ext of "md yml yaml json txt svg png jpg jpeg gif".split(" "))
    write(wt, `${DIR}/deep er/a record.${ext}`, "1\n");
  write(wt, `${DIR}/task.1.qa.1.security.setup.sh`, "1\n");
  write(wt, `${DIR}/task.1.x.qa.12.probe.js`, "1\n");
  commit(wt, `${DIR}/last.md`, "1\n");
  assert.equal(ready(wt).json.reason, "ready");

  // The same names elsewhere are not this item's records, a directory that only starts alike included.
  commit(wt, `${DIR}-other/a.md`, "1\n");
  commit(wt, "src/task.1.qa.1.setup.sh", "1\n");
  unreviewed(wt, [`${DIR}-other/a.md`, "src/task.1.qa.1.setup.sh"]);
});

test("a deleted file under the directory is judged by its name too (T395)", (t) => {
  const wt = reviewed(t);
  write(wt, `${DIR}/tool.sh`, "1\n");
  commit(wt, `${DIR}/notes.md`, "1\n");
  gate(wt, { n: 2 });
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "gate 2");
  assert.equal(ready(wt).json.reason, "ready");
  git(wt, "rm", "-q", `${DIR}/tool.sh`, `${DIR}/notes.md`);
  git(wt, "commit", "-q", "-m", "drop");
  unreviewed(wt, [`${DIR}/tool.sh`]);
});

test("a conflict under the directory counts for a script and not for a record (T395)", (t) => {
  for (const [name, paths] of [
    ["tool.sh", [`${DIR}/tool.sh`]],
    ["notes.md", []],
  ]) {
    const wt = reviewed(t);
    const file = `${DIR}/${name}`;
    commit(wt, file, "mine\n");
    gate(wt, { n: 2 });
    git(wt, "add", "-A");
    git(wt, "commit", "-q", "-m", "gate 2");
    advanceBase(wt, file, "theirs\n");
    git(wt, "fetch", "-q", "origin");
    assert.throws(() => git(wt, "merge", "-q", "--no-edit", "origin/develop"));
    write(wt, file, "resolved\n");
    git(wt, "add", "-A");
    git(wt, "commit", "-q", "-m", "merge base");
    if (paths.length) unreviewed(wt, paths, name);
    else assert.equal(ready(wt).json.reason, "ready", name);
  }
});

test("a lock that names the repository root makes no file a record (T395)", (t) => {
  const wt = reviewed(t);
  write(wt, "task.1.gate.1.x.yml", `gate: PASS\nhead: '${head(wt)}'\n`);
  setLock(wt, { task_or_story_directory: "." });
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "gate");
  commit(wt, "notes.md", "1\n");
  unreviewed(wt, ["notes.md", "task.1.gate.1.x.yml"]);
});

test("an untracked file stops the run before any configured command (T395)", (t) => {
  for (const key of ["prepareCommand", "affectedTestCommand"]) {
    // The defect: the test passes here because of a file the PR will not hold.
    const { wt } = fixture(t, {
      pipeline: `  ${key}: echo ran >> .git/ran; . ./helper.sh\n`,
    });
    write(wt, "helper.sh", "true\n");
    write(wt, "sub dir/other.js", "1\n");
    const r = ready(wt);
    assert.equal(r.json.reason, "untracked-files", `${key} ${r.err}`);
    assert.equal(r.code, 1);
    assert.deepEqual(r.json.paths, ["helper.sh", "sub dir/other.js"]);
    assert.equal(existsSync(join(wt, ".git/ran")), false, `${key} ran`);
    for (const step of [r.json.prepare, r.json.test])
      assert.match(String(step), /^not-(run|configured)$/);

    git(wt, "add", "-A");
    git(wt, "commit", "-q", "-m", "committed");
    assert.equal(ready(wt).json.reason, "ready");
  }
});

test("ignored files, .claude/ and this item's records do not stop the run (T395)", (t) => {
  const { wt } = fixture(t, { pipeline: "  affectedTestCommand: exit 0\n" });
  write(wt, ".git/info/exclude", "ignored.txt\n");
  write(wt, "ignored.txt", "1\n");
  write(
    wt,
    LOCK,
    JSON.stringify({ skill: "develop-task", task_or_story_directory: DIR }),
  );
  write(wt, `${DIR}/task.1.implementation.1.x.md`, "report\n");
  write(wt, `${DIR}/task.1.qa.1.security.setup.sh`, "1\n");
  assert.equal(ready(wt).json.reason, "ready");

  write(wt, `${DIR}/tool.sh`, "1\n");
  const r = ready(wt);
  assert.equal(r.json.reason, "untracked-files");
  assert.deepEqual(r.json.paths, [`${DIR}/tool.sh`]);

  // With no lock there is no work item, so nothing is a record.
  rmSync(join(wt, LOCK));
  assert.equal(ready(wt).json.paths.length, 3);
});

test("a modified tracked file is named before an untracked one (T395)", (t) => {
  const { wt } = fixture(t, { pipeline: "  affectedTestCommand: exit 0\n" });
  write(wt, "helper.sh", "true\n");
  write(wt, "mine.txt", "edited\n");
  assert.equal(ready(wt).json.reason, "dirty-tree");
});

test("more untracked names than one argument can hold are still reported (T395)", (t) => {
  const { wt } = fixture(t, { pipeline: "  affectedTestCommand: exit 0\n" });
  mkdirSync(join(wt, "out"));
  // Linux caps one environment string at 128 KiB; these names come to about 300 KiB.
  for (let i = 0; i < 1500; i += 1)
    writeFileSync(join(wt, "out", `${"n".repeat(200)}${i}.html`), "");
  const r = ready(wt);
  assert.equal(r.json?.reason, "untracked-files", r.err);
  assert.equal(r.json.paths.length, 1500);
});

// git prints such a name in quotes unless it is asked for NUL separators.
const AWKWARD = ['a "q"', "back\\slash", "tab\there", "new\nline", "sp ace é"];

test("a name git would quote is judged and reported as it is (T395-CR-5)", (t) => {
  // Committed after the review, then untracked beside a command: both read the same rule.
  const late = reviewed(t);
  const { wt: early } = fixture(t, {
    pipeline: "  affectedTestCommand: exit 0\n",
  });
  write(
    early,
    LOCK,
    JSON.stringify({ skill: "develop-task", task_or_story_directory: DIR }),
  );
  for (const wt of [late, early])
    for (const name of AWKWARD) write(wt, `${DIR}/${name}.md`, "1\n");
  git(late, "add", "-A");
  git(late, "commit", "-q", "-m", "records");
  for (const wt of [late, early]) {
    const r = ready(wt);
    assert.equal(r.json.reason, "ready", JSON.stringify(r.json));
  }

  const scripts = AWKWARD.map((name) => `${DIR}/${name}.sh`);
  for (const wt of [late, early])
    for (const file of scripts) write(wt, file, "1\n");
  git(late, "add", "-A");
  git(late, "commit", "-q", "-m", "scripts");
  assert.deepEqual(ready(late).json.paths.sort(), [...scripts].sort());
  const r = ready(early);
  assert.equal(r.json.reason, "untracked-files");
  assert.deepEqual(r.json.paths.sort(), [...scripts].sort());
});

test("a conflict, a dirty file and an overlap are named as they are (T395-CR-5)", (t) => {
  const { wt } = fixture(t);
  const name = 'a\t"q".txt';
  git(wt, "checkout", "-q", "develop");
  commit(wt, name, LINES);
  git(wt, "push", "-q", "origin", "develop");
  git(wt, "checkout", "-q", "feature/x");
  git(wt, "merge", "-q", "--no-edit", "develop");
  commit(wt, name, LINES.replace("1\n", "mine\n"));

  write(wt, name, "edited\n");
  const dirty = ready(wt).json;
  assert.equal(dirty.reason, "dirty-tree");
  assert.deepEqual(dirty.paths, [name]);
  git(wt, "checkout", "-q", "--", name);

  advanceBase(wt, name, LINES.replace("9\n", "theirs\n"));
  const merged = ready(wt).json;
  assert.equal(merged.reason, "ready");
  assert.deepEqual(merged.overlap, [name]);

  advanceBase(wt, name, LINES.replace("1\n", "theirs\n"));
  const conflict = ready(wt).json;
  assert.equal(conflict.reason, "base-conflict");
  assert.deepEqual(conflict.paths, [name]);
});

test("a conflict resolved by hand is judged by its own name (T395-CR-5)", (t) => {
  for (const [ext, paths] of [
    ["md", []],
    ["sh", [`${DIR}/a\t"q".sh`]],
  ]) {
    const wt = reviewed(t);
    const file = `${DIR}/a\t"q".${ext}`;
    commit(wt, file, "mine\n");
    gate(wt, { n: 2 });
    git(wt, "add", "-A");
    git(wt, "commit", "-q", "-m", "gate 2");
    advanceBase(wt, file, "theirs\n");
    git(wt, "fetch", "-q", "origin");
    assert.throws(() => git(wt, "merge", "-q", "--no-edit", "origin/develop"));
    write(wt, file, "resolved\n");
    git(wt, "add", "-A");
    git(wt, "commit", "-q", "-m", "merge base");
    if (paths.length) unreviewed(wt, paths, ext);
    else assert.equal(ready(wt).json.reason, "ready", ext);
  }
});

test("carried and prepared content under such a name needs no second review (T395-CR-5)", (t) => {
  const wt = reviewed(t, {
    pipeline: "  prepareCommand: sh ./.git/prepare.sh\n",
  });
  write(wt, ".git/prepare.sh", "exit 0\n");
  for (const name of AWKWARD) write(wt, `docs/${name}.md`, "fixed\n");
  git(wt, "add", "docs");
  assert.equal(ready(wt, ["--record-carry"]).json.reason, "recorded");
  git(wt, "commit", "-q", "-m", "carry");
  assert.equal(ready(wt).json.reason, "ready");

  write(
    wt,
    ".git/prepare.sh",
    'for f in docs/*.md; do echo made > "$f"; done\n',
  );
  const made = ready(wt).json;
  assert.equal(made.reason, "prepare-changed-files");
  assert.deepEqual(
    made.paths.sort(),
    AWKWARD.map((name) => `docs/${name}.md`).sort(),
  );
  git(wt, "commit", "-q", "-am", "prepared");
  assert.equal(ready(wt).json.reason, "ready");

  // Content, not name: an edit of one of them is still seen.
  commit(wt, `docs/${AWKWARD[0]}.md`, "mine\n");
  write(wt, ".git/prepare.sh", "exit 0\n");
  unreviewed(wt, [`docs/${AWKWARD[0]}.md`]);
});

// macOS refuses to create such a name.
test(
  "carried and prepared content under a name that is not UTF-8 needs no second review (T395-CR4-7)",
  { skip: process.platform === "darwin" },
  (t) => {
    const wt = reviewed(t, {
      pipeline: "  prepareCommand: sh ./.git/prepare.sh\n",
    });
    const lock = join(wt, ".claude/state/develop-pipeline.lock");
    // Every other writer of the lock reads it and writes it back as text.
    const rewritten = () =>
      writeFileSync(lock, execFileSync("jq", [".", lock]));
    write(wt, ".git/prepare.sh", "exit 0\n");
    mkdirSync(join(wt, "docs"), { recursive: true });
    for (const byte of [0xe8, 0xe9])
      writeFileSync(
        Buffer.concat([
          Buffer.from(`${wt}/docs/caf`),
          Buffer.from([byte]),
          Buffer.from(".md"),
        ]),
        `${byte}\n`,
      );
    git(wt, "add", "docs");
    assert.equal(ready(wt, ["--record-carry"]).json.reason, "recorded");
    rewritten();
    git(wt, "commit", "-q", "-m", "carry");
    assert.equal(ready(wt).json.reason, "ready");

    write(
      wt,
      ".git/prepare.sh",
      'for f in docs/caf*; do echo made > "$f"; done\n',
    );
    assert.equal(ready(wt).json.reason, "prepare-changed-files");
    rewritten();
    git(wt, "commit", "-q", "-am", "prepared");
    assert.equal(ready(wt).json.reason, "ready");
  },
);

test("a git listing that fails is never read as an empty one (T395-CR-5)", (t) => {
  const real = execFileSync("bash", ["-c", "command -v git"], {
    encoding: "utf8",
  }).trim();
  const moved = (wt) => {
    advanceBase(wt, "theirs.txt", "1\n");
    return wt;
  };
  const commands = (keys) =>
    fixture(t, { pipeline: keys.map((k) => `  ${k}: exit 0\n`).join("") }).wt;
  const both = ["prepareCommand", "affectedTestCommand"];
  // The n-th call of that git command fails, and only that one.
  for (const [broken, nth, wt, reason] of [
    ["ls-files", 1, commands(["affectedTestCommand"]), "untracked-files"],
    ["diff-tree", 1, reviewed(t), "no-passing-review"],
    ["merge-tree", 1, moved(reviewed(t)), "no-passing-review"],
    // Before the merge, on each side of prepareCommand, and after the tests (T395-CR2-1).
    ...[1, 2, 3, 4].map((n) => ["status", n, commands(both), "dirty-tree"]),
    // What the base changed, what the branch had changed, and what a command committed.
    // "-z" leaves out the calls of the engine that reads the configuration.
    ["diff -z", 1, moved(fixture(t).wt), "base-unreadable"],
    ["diff -z", 2, moved(fixture(t).wt), "base-unreadable"],
    ["diff -z", 3, moved(fixture(t).wt), "dirty-tree"],
  ]) {
    const label = `${broken} call ${nth}`;
    const bin = join(wt, ".git/shim");
    mkdirSync(bin);
    writeFileSync(
      join(bin, "git"),
      `#!/bin/sh
case " $* " in *" ${broken} "*)
  echo x >> '${bin}/calls'
  [ "$(grep -c x '${bin}/calls')" -ne ${nth} ] || exit 128 ;;
esac
exec '${real}' "$@"
`,
      { mode: 0o755 },
    );
    const r = ready(wt, undefined, { PATH: `${bin}:${ENV.PATH}` });
    assert.equal(r.json?.reason, reason, `${label} ${r.err}`);
    assert.equal(r.code, 1, label);
    assert.deepEqual(r.json.paths, [], label);
    assert.notEqual(r.json.detail, "", label);
    assert.equal(ready(wt).json.reason, "ready", `${label} control`);
  }
});

// macOS refuses to create such a name.
test(
  "a name that is not UTF-8 is listed in a UTF-8 locale (T395-CR2-5)",
  { skip: process.platform === "darwin" },
  (t) => {
    const { wt } = fixture(t, {
      pipeline: "  prepareCommand: sh ./.git/prepare.sh\n",
    });
    write(wt, ".git/prepare.sh", "exit 0\n");
    const file = Buffer.concat([
      Buffer.from(`${wt}/caf`),
      Buffer.from([0xe9]),
      Buffer.from(".txt"),
    ]);
    const save = (text) => {
      writeFileSync(file, text);
      git(wt, "add", "-A");
      git(wt, "commit", "-q", "-m", "save");
    };
    save(LINES);
    git(wt, "push", "-q", "origin", "HEAD:develop");
    git(wt, "branch", "-f", "develop", "HEAD");
    save(LINES.replace("1\n", "mine\n"));
    git(wt, "checkout", "-q", "develop");
    save(LINES.replace("9\n", "theirs\n"));
    git(wt, "push", "-q", "origin", "develop");
    git(wt, "checkout", "-q", "feature/x");
    const utf8 = { LC_ALL: "C.UTF-8" };
    const shown = "caf\ufffd.txt"; // JSON holds text, so the byte is shown replaced
    const r = ready(wt, undefined, utf8);
    assert.equal(r.json.reason, "ready", r.err);
    assert.deepEqual(r.json.mergeChanged, [shown]);
    assert.deepEqual(r.json.overlap, [shown]);

    write(wt, ".git/prepare.sh", 'for f in caf*; do echo made > "$f"; done\n');
    const made = ready(wt, undefined, utf8).json;
    assert.equal(made.reason, "prepare-changed-files");
    assert.deepEqual(made.paths, [shown]);
  },
);

test("a gate with a byte that is not UTF-8 on a line the script reads is still a pass (T395)", (t) => {
  const wt = reviewed(t);
  const file = join(wt, `${DIR}/task.1.gate.1.x.yml`);
  const plain = readFileSync(file, "latin1");
  for (const key of ["gate", "head"]) {
    const noted = plain.replace(
      new RegExp(`^${key}: .*$`, "m"),
      (line) => `${line} # caf\xe9`,
    );
    assert.notEqual(noted, plain, key);
    writeFileSync(file, noted, "latin1");
    git(wt, "commit", "-q", "-am", `a note on the ${key} line`);
    const r = ready(wt, undefined, { LC_ALL: "C.UTF-8" });
    assert.equal(r.json.reason, "ready", `${key}: ${r.json.detail} ${r.err}`);
  }
});

// The tools of macOS fail on such a byte where those of Linux do not, so this asks what each one is given.
test("every filter the script runs gets the C locale, whatever the caller has (T395)", (t) => {
  const wt = reviewed(t);
  commit(wt, "late.txt", "1\n");
  const bin = join(wt, ".git/shim");
  mkdirSync(bin);
  const tools = ["awk", "cut", "grep", "sed", "sort", "tr"];
  for (const tool of tools) {
    const real = execFileSync("bash", ["-c", `type -P ${tool}`], {
      encoding: "utf8",
    }).trim();
    writeFileSync(
      join(bin, tool),
      `#!/bin/sh\necho "${tool} $LC_ALL" >> '${bin}/calls'\nexec '${real}' "$@"\n`,
      { mode: 0o755 },
    );
  }
  const utf8 = { LC_ALL: "C.UTF-8", PATH: `${bin}:${ENV.PATH}` };
  assert.deepEqual(ready(wt, undefined, utf8).json.paths, ["late.txt"]);
  write(wt, "late.txt", "2\n");
  assert.equal(ready(wt, undefined, utf8).json.reason, "dirty-tree");
  // qa-cycle.sh, a script of its own, keeps the caller's locale, so the calls in C are the ones to count.
  const calls = readFileSync(join(bin, "calls"), "utf8").trim().split("\n");
  const inC = new Set(
    calls.filter((c) => c.endsWith(" C")).map((c) => c.split(" ")[0]),
  );
  assert.deepEqual([...inC].sort(), tools);
});

test("the configured commands keep the caller's locale", (t) => {
  const { wt } = fixture(t, {
    pipeline: '  affectedTestCommand: test "$LC_ALL" = C.UTF-8\n',
  });
  assert.equal(
    ready(wt, undefined, { LC_ALL: "C.UTF-8" }).json.reason,
    "ready",
  );
});

test("a linked .claude does not stop the run (T395-CR2-2)", (t) => {
  const { dir, wt } = fixture(t, {
    pipeline: "  affectedTestCommand: exit 0\n",
  });
  // `.claude/` ignores a directory, and git lists the link.
  write(wt, ".git/info/exclude", ".claude/\n");
  mkdirSync(join(dir, "shared-claude"));
  symlinkSync(join(dir, "shared-claude"), join(wt, ".claude"));
  assert.equal(git(wt, "status", "--porcelain"), "?? .claude");
  assert.equal(ready(wt).json.reason, "ready");
  write(wt, ".claude-notes", "1\n");
  assert.deepEqual(ready(wt).json.paths, [".claude-notes"]);
});

test("a staged rename names the old path and the new one (T395-CR-5)", (t) => {
  const { wt } = fixture(t);
  git(wt, "mv", "mine.txt", "other.txt");
  const r = ready(wt).json;
  assert.equal(r.reason, "dirty-tree");
  assert.deepEqual(r.paths.sort(), ["mine.txt", "other.txt"]);
});

test("one run runs each configured command once (T395)", (t) => {
  const { wt } = fixture(t, {
    pipeline:
      "  prepareCommand: echo prepare >> .git/ran\n  affectedTestCommand: echo test >> .git/ran\n",
  });
  assert.equal(ready(wt).json.reason, "ready");
  assert.equal(readFileSync(join(wt, ".git/ran"), "utf8"), "prepare\ntest\n");
});

test("--record-carry passes the staged fixes once; nothing staged later is taken for reviewed", (t) => {
  const wt = reviewed(t);
  write(wt, "docs/guide.md", "fixed\n");
  git(wt, "add", "docs/guide.md");
  const first = ready(wt, ["--record-carry"]);
  assert.equal(first.json.reason, "recorded", first.err);
  assert.equal(first.code, 0);
  git(wt, "commit", "-q", "-m", "carry");
  assert.equal(ready(wt).json.reason, "ready");

  // A re-run after a HALT: what is staged now was not carried by the review.
  write(wt, "src/a.js", "1\n");
  git(wt, "add", "src/a.js");
  assert.equal(ready(wt, ["--record-carry"]).json.reason, "already");
  git(wt, "commit", "-q", "-m", "later");
  unreviewed(wt, ["src/a.js"]);

  commit(wt, "docs/guide.md", "rewritten\n");
  unreviewed(wt, ["docs/guide.md", "src/a.js"]);
});

test("--record-carry records again for the next review's carry", (t) => {
  const wt = reviewed(t);
  assert.equal(ready(wt, ["--record-carry"]).json.reason, "recorded");
  commit(wt, "src/a.js", "1\n");
  gate(wt, { n: 2 });
  write(wt, "docs/guide.md", "fixed\n");
  git(wt, "add", "-A");
  assert.equal(ready(wt, ["--record-carry"]).json.reason, "recorded");
  git(wt, "commit", "-q", "-m", "carry");
  assert.equal(ready(wt).json.reason, "ready");
});

test("content noted for an earlier review allows nothing after a newer one", (t) => {
  const wt = reviewed(t);
  commit(wt, "docs/guide.md", "first\n");
  gate(wt, { n: 2 });
  write(wt, "docs/guide.md", "carried\n");
  git(wt, "add", "-A");
  assert.equal(ready(wt, ["--record-carry"]).json.reason, "recorded");
  git(wt, "commit", "-q", "-m", "carry");
  commit(wt, "docs/guide.md", "newer\n");
  gate(wt, { n: 3 });
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "gate 3");
  // Putting the earlier carry's content back is a change gate 3 never read.
  commit(wt, "docs/guide.md", "carried\n");
  unreviewed(wt, ["docs/guide.md"]);
});

test("--record-carry without an openPr: late lock is refused", (t) => {
  const wt = reviewed(t);
  setLock(wt, { open_pr: null });
  const r = ready(wt, ["--record-carry"]);
  assert.equal(r.json.reason, "no-late-lock", r.err);
  assert.equal(r.code, 1);
  rmSync(join(wt, LOCK));
  assert.equal(ready(wt, ["--record-carry"]).json.reason, "no-late-lock");
});

test("what prepareCommand changed is committed and ready, with no second review", (t) => {
  const wt = reviewed(t, {
    pipeline:
      "  prepareCommand: echo generated > gen.txt; echo g > 'a b.txt'; rm -f mine.txt\n",
  });
  const first = ready(wt);
  assert.equal(first.json.reason, "prepare-changed-files", first.err);
  assert.equal(first.json.paths.length, 3, String(first.json.paths));
  git(wt, "add", "-A", "gen.txt", "a b.txt", "mine.txt");
  git(wt, "commit", "-q", "-m", "generated");
  const second = ready(wt);
  assert.equal(second.json.reason, "ready", second.err);
});

test("without a passing gate that names a commit, nothing is ready under openPr: late", (t) => {
  for (const [spoil, detail] of [
    [(wt) => gate(wt, { n: 2, verdict: "FAIL" }), /gate: FAIL/],
    [(wt) => gate(wt, { sha: "" }), /names no head/],
    [(wt) => gate(wt, { sha: "0".repeat(40) }), /not in this checkout/],
    [(wt) => rmSync(join(wt, DIR, "task.1.gate.1.x.yml")), /gate/],
    [
      (wt) => setLock(wt, { task_or_story_directory: "docs/gone" }),
      /docs\/gone/,
    ],
  ]) {
    const wt = reviewed(t);
    spoil(wt);
    git(wt, "add", "-A");
    git(wt, "commit", "-q", "--allow-empty", "-m", "spoiled");
    const r = ready(wt);
    assert.equal(r.json.reason, "no-passing-review", `${detail} ${r.err}`);
    assert.match(r.json.detail, detail);
    assert.equal(r.code, 1);
  }
});

test("under openPr: early, or with no lock, no review is asked for", (t) => {
  const wt = reviewed(t);
  commit(wt, "src/a.js", "1\n");
  setLock(wt, { open_pr: null });
  assert.equal(ready(wt).json.reason, "ready");
  rmSync(join(wt, LOCK));
  assert.equal(ready(wt).json.reason, "ready");
});

/** A bug run: no gate; the bug report's QA Verification names the commit the verify judged. */
function verified(t, records) {
  const { wt } = fixture(t);
  write(wt, ".git/info/exclude", ".claude/\n");
  const sha = head(wt);
  const dir = "docs/bugs/bug.5.x";
  write(
    wt,
    LOCK,
    JSON.stringify({
      skill: "develop-bug",
      open_pr: "late",
      task_or_story_id: "bug.5",
      task_or_story_directory: dir,
    }),
  );
  for (const [name, blocks] of Object.entries(records(sha)))
    write(wt, `${dir}/${name}`, `# Bug\n\n## Developer Fix Cycle\n\n${blocks}`);
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "records");
  return wt;
}

const verification = (decision, sha) =>
  `### Iteration 1\n\n#### QA Verification (Ready for QA → Closed/Reopened)\n\n` +
  (sha ? `**Verified head**: ${sha}\n\n` : "") +
  `**Decision**: ${decision}\n\n`;

test("a bug run takes the reviewed commit from the passing QA Verification", (t) => {
  const wt = verified(t, (sha) => ({
    "bug.5.x.md":
      verification("Reopened") +
      verification("Closed (finalised in Step 7)", sha),
    "bug.5.implementation.1.x.md": "no verification here\n",
  }));
  assert.equal(ready(wt).json.reason, "ready");
  commit(wt, "src/a.js", "1\n");
  unreviewed(wt, ["src/a.js"]);
});

test("a heading inside a fence in the Notes does not cut the verification (T394-C4-CR-4)", (t) => {
  const notes = (fence) =>
    `**Notes**:\n\n${fence}\n# tests 12\n#### QA Verification\n**Decision**: Reopened\n${fence}\n\n`;
  for (const fence of ["```", "~~~", "````"]) {
    const wt = verified(t, (sha) => ({
      "bug.5.x.md": verification("Closed", sha).replace(
        "**Decision**",
        `${notes(fence)}**Decision**`,
      ),
    }));
    const r = ready(wt);
    assert.equal(r.json.reason, "ready", `${fence} ${r.json.detail} ${r.err}`);
  }
});

test("a fenced pass record in a bug report is not a verification", (t) => {
  const wt = verified(t, (sha) => ({
    "bug.5.x.md":
      verification("Reopened") +
      "````markdown\n```\n" +
      verification("Closed", sha) +
      "````\n",
  }));
  const r = ready(wt);
  assert.equal(r.json.reason, "no-passing-review", r.err);
  assert.match(r.json.detail, /not a pass/);
});

test("a later failure is read past anything that only looks like a fence", (t) => {
  for (const [before, after] of [
    ["```a``` is inline code\n\n", "````\n```\n````\n"],
    ["````\n```\n````\n\n", "```\nlater\n```\n"],
    ["```bash\n```bash\n```\n\n", "```\nlater\n```\n"],
  ]) {
    const wt = verified(t, (sha) => ({
      "bug.5.x.md":
        verification("Closed", sha) + before + verification("Reopened") + after,
    }));
    const r = ready(wt);
    assert.equal(r.json.reason, "no-passing-review", `${before} ${r.err}`);
    assert.match(r.json.detail, /not a pass/);
  }
});

test("a fence that never closes is refused, wherever it sits (T394-C5-CR-1)", (t) => {
  const unclosed = "```\nnever closed\n\n";
  for (const report of [
    // A real failure after the open fence.
    (sha) => verification("Closed", sha) + unclosed + verification("Reopened"),
    // A fenced pass example after a real failure, then an unclosed fence: the example is not read.
    (sha) =>
      verification("Reopened") +
      "```\n" +
      verification("Closed", sha) +
      "```\n\n" +
      unclosed,
    // An odd fence count, which pairs the failure into a block.
    (sha) =>
      verification("Closed", sha) +
      unclosed +
      verification("Reopened") +
      "```\nlater\n```\n",
  ]) {
    const wt = verified(t, (sha) => ({ "bug.5.x.md": report(sha) }));
    const r = ready(wt);
    assert.equal(r.json.reason, "no-passing-review", r.err);
    assert.match(r.json.detail, /fence that never closes/);
  }
});

test("an unclosed fence in a sibling that holds no verification is ignored", (t) => {
  const wt = verified(t, (sha) => ({
    "bug.5.x.md": verification("Closed", sha),
    "bug.5.review.1.x.md": "```\nnever closed\n",
  }));
  const r = ready(wt);
  assert.equal(r.json.reason, "ready", `${r.json.detail} ${r.err}`);
});

test("a bug run with no passing verification that names a commit is not ready", (t) => {
  for (const [records, detail] of [
    [
      (sha) => ({
        "bug.5.x.md": verification("Closed", sha) + verification("Reopened"),
      }),
      /not a pass/,
    ],
    [() => ({ "bug.5.x.md": verification("Closed") }), /no Verified head/],
    [() => ({ "bug.5.x.md": "### Iteration 1\n" }), /no one bug report/],
    [
      (sha) => ({ "bug.50.x.md": verification("Closed", sha) }),
      /no one bug report/,
    ],
  ]) {
    const r = ready(verified(t, records));
    assert.equal(r.json.reason, "no-passing-review", `${detail} ${r.err}`);
    assert.match(r.json.detail, detail);
  }
});

test("a base written as a refspec is refused and no local ref is written (T394-SEC-1)", (t) => {
  const { wt } = fixture(t);
  const r = ready(wt, ["--base", "develop:refs/heads/planted"]);
  assert.equal(r.code, 2, r.err);
  assert.equal(r.json, null);
  assert.equal(git(wt, "branch", "--list", "planted"), "");
});

test("a usage error exits 2 and prints no record", (t) => {
  const { wt } = fixture(t);
  for (const args of [[], ["--base"], ["--base", "-x"], ["--nope"]]) {
    const r = ready(wt, args);
    assert.equal(r.code, 2, args.join(" "));
    assert.equal(r.json, null);
  }
});
