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

function ready(wt, args = ["--base", "develop"]) {
  let r;
  for (let i = 0; i <= BUDGET.retries; i += 1) {
    r = boundedSpawnSync("bash", [SCRIPT, ...args], {
      cwd: wt,
      env: ENV,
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

test("a re-run after a failed test still names the merge made since the reviewed commit (T394-CR-3)", (t) => {
  const { wt } = fixture(t, {
    pipeline: "  affectedTestCommand: test -f ok\n",
  });
  commit(wt, "shared.txt", LINES.replace("1\n", "mine\n"));
  write(wt, ".git/info/exclude", ".claude/\n");
  write(wt, LOCK, JSON.stringify({ reviewed_head: head(wt) }));
  advanceBase(wt, "shared.txt", LINES.replace("9\n", "theirs\n"));

  const first = ready(wt);
  assert.equal(first.json.reason, "tests-failed", first.err);
  assert.deepEqual(first.json.overlap, ["shared.txt"]);

  // `ok` is untracked: it lets the test command pass without a commit no review has read.
  write(wt, "ok", "ok\n");
  const second = ready(wt);
  assert.equal(second.json.reason, "ready", second.err);
  assert.equal(second.json.merged, true);
  assert.deepEqual(second.json.overlap, ["shared.txt"]);

  // A commit that is not behind HEAD says nothing about the merges since: refuse.
  write(wt, LOCK, JSON.stringify({ reviewed_head: "0".repeat(40) }));
  const bad = ready(wt);
  assert.equal(bad.code, 2, bad.err);
  assert.match(bad.err, /reviewed_head/);
});

/** A reviewed branch: the lock as the loop leaves it, with `.claude/` ignored. */
function reviewed(
  t,
  { pipeline = "", blobs, dir = "docs/tasks/task.1.x" } = {},
) {
  const { wt } = fixture(t, { pipeline });
  write(wt, ".git/info/exclude", ".claude/\n");
  write(wt, `${dir}/task.md`, "task\n");
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "work item");
  const lock = { reviewed_head: head(wt), task_or_story_directory: dir };
  write(
    wt,
    LOCK,
    JSON.stringify({ ...lock, ...(blobs && { reviewed_blobs: blobs }) }),
  );
  return wt;
}

test("work committed after the review is unreviewed-commits, and stays so until reviewed (T394-C2-CR-2)", (t) => {
  const wt = reviewed(t);
  commit(wt, "src/late fix.js", "1\n");
  for (const run of [1, 2]) {
    const r = ready(wt);
    assert.equal(r.json.reason, "unreviewed-commits", `run ${run}: ${r.err}`);
    assert.deepEqual(r.json.paths, ["src/late fix.js"]);
    assert.equal(r.code, 1);
  }
});

test("a deleted file and a file outside the work item count too", (t) => {
  const wt = reviewed(t);
  git(wt, "rm", "-q", "mine.txt");
  git(wt, "commit", "-q", "-m", "drop");
  commit(wt, "docs/tasks/task.2.y/task.md", "other\n");
  const r = ready(wt);
  assert.equal(r.json.reason, "unreviewed-commits", r.err);
  assert.deepEqual(r.json.paths, ["docs/tasks/task.2.y/task.md", "mine.txt"]);
});

test("the records in the work item's directory need no second review, however the lock spells it", (t) => {
  for (const spell of [(d) => d, (d) => `${d}/`, (d, wt) => join(wt, d)]) {
    const wt = reviewed(t);
    const dir = "docs/tasks/task.1.x";
    const lock = JSON.parse(readFileSync(join(wt, LOCK), "utf8"));
    lock.task_or_story_directory = spell(dir, wt);
    write(wt, LOCK, JSON.stringify(lock));
    commit(wt, `${dir}/report.md`, "report\n");
    const r = ready(wt);
    assert.equal(r.json.reason, "ready", `${spell(dir, wt)}: ${r.err}`);
  }
});

test("the carry's recorded content passes; a later edit of the same file does not", (t) => {
  const wt = reviewed(t);
  write(wt, "docs/guide.md", "fixed\n");
  const blob = git(wt, "hash-object", "docs/guide.md");
  const lock = JSON.parse(readFileSync(join(wt, LOCK), "utf8"));
  write(
    wt,
    LOCK,
    JSON.stringify({ ...lock, reviewed_blobs: { "docs/guide.md": [blob] } }),
  );
  commit(wt, "docs/guide.md", "fixed\n");
  assert.equal(ready(wt).json.reason, "ready");

  commit(wt, "docs/guide.md", "rewritten\n");
  const r = ready(wt);
  assert.equal(r.json.reason, "unreviewed-commits", r.err);
  assert.deepEqual(r.json.paths, ["docs/guide.md"]);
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

test("an unreadable work item directory excludes nothing", (t) => {
  const wt = reviewed(t);
  const lock = JSON.parse(readFileSync(join(wt, LOCK), "utf8"));
  write(
    wt,
    LOCK,
    JSON.stringify({ ...lock, task_or_story_directory: "docs/gone" }),
  );
  commit(wt, "src/a.js", "1\n");
  assert.deepEqual(ready(wt).json.paths, ["src/a.js"]);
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
