// bug-moved-since.js — which commits changed the files a bug names since it was filed (task 372).
//
// Every case builds a throwaway repository with mkdtemp and removes it in t.after. Fixture git is
// isolated from the user's config (no signing, no hooks, no global identity), and every commit
// carries both author and committer dates where a case depends on them: `--since` filters on the
// committer date.
//
// Mutation proofs (recorded in the QA report):
//   1. `<baseline>..<head>` replaced by `<head>`     → "before the baseline" goes red
//   2. the `-- <files>` path filter dropped           → "unmoved" goes red
//   3. `T00:00:00` dropped from `--since`             → "same day" goes red (after 00:30 local)
// QA cycle 1 fixes (recorded in the implementation report):
//   4. `-z` dropped from diff-tree                    → "non-ASCII name" goes red
//   5. (superseded in cycle 2: `--follow` is gone; see 8–10)
//   6. the `@{` refusal disabled                      → "reflog selector" goes red
// QA cycle 2 fixes:
//   7. GIT_LITERAL_PATHSPECS removed from git()       → "glob characters" goes red
//   8. the rename walk follows any source id          → "filed over another bug's file" goes red
//   9. the rename walk never follows                  → "moved after filing", "task bug renamed" go red
//  10. the oldest add taken instead of the newest     → "path an earlier document held" goes red

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(__dirname, "..", "bug-moved-since.js");
const REPO_ROOT = join(__dirname, "..", "..", "..");
const { run } = require(ENGINE);

const GIT_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "fixture",
  GIT_AUTHOR_EMAIL: "fixture@example.invalid",
  GIT_COMMITTER_NAME: "fixture",
  GIT_COMMITTER_EMAIL: "fixture@example.invalid",
};

function makeRepo(t) {
  const root = mkdtempSync(join(tmpdir(), "bug-moved-since-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, "repo");
  mkdirSync(dir);
  const git = (args, env = {}) =>
    execFileSync(
      "git",
      ["-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args],
      {
        cwd: dir,
        encoding: "utf8",
        env: { ...GIT_ENV, ...env },
        maxBuffer: 256 * 1024 * 1024,
      },
    ).trim();
  git(["init", "-q", "-b", "main"]);
  const write = (rel, text) => {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  };
  // Commit the given files; `date` sets both author and committer date.
  const commit = (msg, files, date) => {
    for (const [rel, text] of Object.entries(files)) write(rel, text);
    git(["add", "-A"]);
    const env = date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {};
    git(["commit", "-q", "-m", msg], env);
    return git(["rev-parse", "HEAD"]);
  };
  return { root, dir, git, write, commit };
}

const BUG = "docs/bugs/bug.1.thing/bug.1.thing.md";
const bugBody = (extra = "") => `---
type: bug
created: 2020-03-10
---

# Bug 1

**Related Files**: \`src/a.js\`

${extra}
`;

function answer(r, file = BUG, extra = []) {
  return run(["--file", join(r.dir, file), "--json", ...extra]);
}

test("moved: a later commit to a named file is listed, exactly", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n", "src/b.js": "1\n" });
  r.commit("file the bug", { [BUG]: bugBody() });
  const fix = r.commit("fix a", { "src/a.js": "2\n" });
  const res = answer(r);
  assert.equal(res.reason, "moved");
  assert.equal(res.exitCode, 0);
  assert.equal(res.baseline.source, "add-commit");
  assert.deepEqual(res.files, ["src/a.js"]);
  assert.deepEqual(
    res.commits.map((c) => [c.sha, c.subject, c.files]),
    [[fix, "fix a", ["src/a.js"]]],
  );
});

test("unmoved: a later commit to a file the bug does not name is not listed", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n", "src/b.js": "1\n" });
  r.commit("file the bug", { [BUG]: bugBody() });
  r.commit("change b", { "src/b.js": "2\n" });
  const res = answer(r);
  assert.equal(res.reason, "unmoved");
  assert.equal(res.exitCode, 0);
  assert.deepEqual(res.commits, []);
});

test("a commit to a named file before the bug was filed is not listed", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("change a before filing", { "src/a.js": "2\n" });
  const filed = r.commit("file the bug", { [BUG]: bugBody() });
  const res = answer(r);
  assert.equal(res.baseline.ref, filed);
  assert.equal(res.reason, "unmoved");
  assert.deepEqual(res.commits, []);
});

test("created-date fallback: an untracked bug uses its created date", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" }, "2020-03-01T12:00:00");
  const after = r.commit("fix a", { "src/a.js": "2\n" }, "2020-03-12T12:00:00");
  r.write(BUG, bugBody());
  const res = answer(r);
  assert.equal(res.reason, "moved");
  assert.deepEqual(res.baseline, { ref: "2020-03-10", source: "created-date" });
  assert.deepEqual(
    res.commits.map((c) => c.sha),
    [after],
    "the seed commit before the created date is not listed",
  );
});

test("created-date fallback counts from local midnight: a 00:30 commit that day is listed", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" }, "2020-03-01T12:00:00");
  const early = r.commit(
    "early fix",
    { "src/a.js": "2\n" },
    "2020-03-10T00:30:00",
  );
  r.write(BUG, bugBody());
  const res = answer(r);
  assert.equal(res.reason, "moved");
  assert.deepEqual(
    res.commits.map((c) => c.sha),
    [early],
  );
});

test("header-only bug: the created date is read from the **Created** line", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" }, "2020-03-01T12:00:00");
  const after = r.commit("fix a", { "src/a.js": "2\n" }, "2020-03-12T12:00:00");
  r.write(
    BUG,
    "# Bug 1\n\n**Status**: New\n**Created**: 2020-03-10\n\nSee `src/a.js:3`.\n",
  );
  const res = answer(r);
  assert.deepEqual(res.baseline, { ref: "2020-03-10", source: "created-date" });
  assert.deepEqual(
    res.commits.map((c) => c.sha),
    [after],
  );
});

test("no-baseline: untracked with no created date exits 1", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.write(BUG, "# Bug 1\n\nSee `src/a.js`.\n");
  const res = answer(r);
  assert.equal(res.reason, "no-baseline");
  assert.equal(res.exitCode, 1);
  assert.deepEqual(res.files, ["src/a.js"], "it got past the files step");
});

test("shallow: a depth-1 clone answers shallow, exit 1", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file the bug", { [BUG]: bugBody() });
  r.commit("fix a", { "src/a.js": "2\n" });
  const clone = join(r.root, "clone");
  execFileSync(
    "git",
    ["clone", "-q", "--depth", "1", `file://${r.dir}`, clone],
    { env: GIT_ENV, maxBuffer: 256 * 1024 * 1024 },
  );
  const res = run(["--file", join(clone, BUG), "--json"]);
  assert.equal(res.reason, "shallow");
  assert.equal(res.exitCode, 1);
});

test("no-files: backticked tokens that are not tracked paths", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file the bug", {
    [BUG]: "---\ntype: bug\n---\n\nRun `npm test` at `aa7fcba67`.\n",
  });
  const res = answer(r);
  assert.equal(res.reason, "no-files");
  assert.equal(res.exitCode, 0);
});

test("directories, globs and . are not named files", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file the bug", {
    [BUG]: "---\ntype: bug\n---\n\nSee `src`, `src/*.js`, `src/` and `.`.\n",
  });
  r.commit("change a", { "src/a.js": "2\n" });
  const res = answer(r);
  assert.equal(res.reason, "no-files");
  assert.deepEqual(res.files, []);
});

test("a line-anchored token counts as its file", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n", "src/b.js": "1\n" });
  r.commit("file the bug", {
    [BUG]:
      "---\ntype: bug\n---\n\nSee `src/a.js:3` and `src/b.js:3-5` and `src/a.js`.\n",
  });
  const res = answer(r);
  assert.deepEqual(res.files, ["src/a.js", "src/b.js"]);
});

test("the bug file and its own directory are not named files", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file the bug", {
    [BUG]: `---\ntype: bug\n---\n\nThis is \`${BUG}\`; its report is \`docs/bugs/bug.1.thing/bug.1.thing.review.1.md\`.\n`,
    "docs/bugs/bug.1.thing/bug.1.thing.review.1.md": "r\n",
  });
  // A later commit to the review report: were it a named file, the answer would be `moved`.
  r.commit("touch the review", {
    "docs/bugs/bug.1.thing/bug.1.thing.review.1.md": "r2\n",
  });
  const res = answer(r);
  assert.equal(res.reason, "no-files");
  assert.deepEqual(res.files, []);
});

test("usage: unknown argument, missing --file, option-like --head exit 2", () => {
  assert.equal(run(["--bogus"]).exitCode, 2);
  assert.equal(run(["--json"]).exitCode, 2);
  assert.equal(run(["--file", ENGINE, "--head", "--all"]).exitCode, 2);
});

// QA cycle 1, T372-QA-1: diff-tree without -z C-quoted a non-ASCII name, so its commit was
// listed with `files: []`. The plain file's commit is the control: it must list only itself.
test("a named file with a non-ASCII name is reported on the commit that changed it", (t) => {
  const r = makeRepo(t);
  const odd = "src/ské.js";
  r.commit("seed", { [odd]: "1\n", "src/a.js": "1\n" });
  r.commit("file the bug", {
    [BUG]: `---\ntype: bug\n---\n\nSee \`${odd}\` and \`src/a.js\`.\n`,
  });
  const fixOdd = r.commit("fix odd", { [odd]: "2\n" });
  const fixA = r.commit("fix a", { "src/a.js": "2\n" });
  const res = answer(r);
  assert.deepEqual(res.files, [odd, "src/a.js"]);
  assert.deepEqual(
    res.commits.map((c) => [c.sha, c.files]),
    [
      [fixA, ["src/a.js"]],
      [fixOdd, [odd]],
    ],
  );
});

// QA cycle 1, T372-QA-2: a bug moved after filing took the move as its add commit, and a fix
// between filing and the move fell before the baseline (`unmoved`). Should merge: same bug id.
test("a bug moved after filing keeps its filing commit as the baseline", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("change a before filing", { "src/a.js": "2\n" });
  const filed = r.commit("file the bug", { [BUG]: bugBody() });
  const fix = r.commit("fix a", { "src/a.js": "3\n" });
  const moved = "docs/bugs/bug.1.moved/bug.1.moved.md";
  mkdirSync(join(r.dir, "docs/bugs/bug.1.moved"), { recursive: true });
  r.git(["mv", BUG, moved]);
  r.git(["commit", "-q", "-m", "move the bug"]);
  const res = answer(r, moved);
  assert.deepEqual(res.baseline, { ref: filed, source: "add-commit" });
  assert.equal(res.reason, "moved");
  assert.deepEqual(
    res.commits.map((c) => c.sha),
    [fix],
    "the fix is listed; the pre-filing change still is not",
  );
});

// QA cycle 2, T372-QA-5, should merge: a task bug renamed within its own id, from a real
// `task.{id}.bug.{n}.{name}.md` shape.
test("a task bug renamed within its id keeps its filing commit", (t) => {
  const r = makeRepo(t);
  const from = "docs/tasks/task.5.x/task.5.bug.1.first.md";
  const to = "docs/tasks/task.5.x/task.5.bug.1.renamed.md";
  r.commit("seed", { "src/a.js": "1\n" });
  const filed = r.commit("file the bug", { [from]: bugBody() });
  const fix = r.commit("fix a", { "src/a.js": "2\n" });
  r.git(["mv", from, to]);
  r.git(["commit", "-q", "-m", "rename the bug"]);
  const res = answer(r, to);
  assert.deepEqual(res.baseline, { ref: filed, source: "add-commit" });
  assert.deepEqual(
    res.commits.map((c) => c.sha),
    [fix],
  );
});

// QA cycle 2, T372-QA-5, should not merge: a bug filed by renaming another bug's file into a
// template is a different bug. `--follow` matched the two on content and took bug 1's add.
test("a bug filed over another bug's file is not that bug: its own add is the baseline", (t) => {
  const r = makeRepo(t);
  const other = "docs/bugs/bug.2.other/bug.2.other.md";
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file bug 1", { [BUG]: bugBody() });
  r.commit("fix a for bug 1", { "src/a.js": "2\n" });
  mkdirSync(join(r.dir, "docs/bugs/bug.2.other"), { recursive: true });
  r.git(["mv", BUG, other]);
  r.write(other, bugBody().replace("# Bug 1", "# Bug 2"));
  r.git(["add", "-A"]);
  r.git(["commit", "-q", "-m", "file bug 2 from bug 1's file"]);
  const filed2 = r.git(["rev-parse", "HEAD"]);
  assert.match(
    r.git(["show", "-M", "--name-status", "--format=", filed2]),
    /^R\d+\t/,
    "precondition: git sees this commit as a rename",
  );
  const res = answer(r, other);
  assert.deepEqual(res.baseline, { ref: filed2, source: "add-commit" });
  assert.equal(res.reason, "unmoved", "bug 1's fix is not bug 2's evidence");
});

// QA cycle 2, T372-QA-5: a path an earlier bug held lends nothing. The newest add is the baseline.
test("a bug filed at a path an earlier document held takes its own add", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file the first bug", { [BUG]: bugBody() });
  r.commit("fix a", { "src/a.js": "2\n" });
  r.git(["rm", "-q", BUG]);
  r.git(["commit", "-q", "-m", "remove the first bug"]);
  const refiled = r.commit("file again at the same path", {
    [BUG]: bugBody("again"),
  });
  const res = answer(r);
  assert.deepEqual(res.baseline, { ref: refiled, source: "add-commit" });
  assert.equal(res.reason, "unmoved");
});

// QA cycle 2, T372-QA-4: a named file is a name, never a pattern. `[id]` is a glob class that also
// matches `app/i/page.tsx`; the control changes the named file itself.
test("a named file holding glob characters matches only itself", (t) => {
  const r = makeRepo(t);
  const named = "app/[id]/page.tsx";
  r.commit("seed", { [named]: "1\n", "app/i/page.tsx": "1\n" });
  r.commit("file the bug", {
    [BUG]: bugBody().replace("`src/a.js`", "`app/[id]/page.tsx`"),
  });
  r.commit("change the look-alike", { "app/i/page.tsx": "2\n" });
  let res = answer(r);
  assert.deepEqual(res.files, [named]);
  assert.equal(
    res.reason,
    "unmoved",
    "app/i/page.tsx is not app/[id]/page.tsx",
  );
  const fix = r.commit("change the named file", { [named]: "2\n" });
  res = answer(r);
  assert.equal(res.reason, "moved");
  assert.deepEqual(
    res.commits.map((c) => [c.sha, c.files]),
    [[fix, [named]]],
  );
});

// QA cycle 1, T372-QA-3: a reflog selector names a commit by this checkout's local history.
// Both sides: `@{` is refused; a ref name holding a bare `@` still resolves.
test("--head refuses a reflog selector and still accepts a ref name with @", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file the bug", { [BUG]: bugBody() });
  r.commit("fix a", { "src/a.js": "2\n" });
  r.git(["branch", "fix@home"]);
  for (const head of ["@{-1}", "HEAD@{1}", "main@{yesterday}"]) {
    const res = answer(r, BUG, ["--head", head]);
    assert.equal(res.reason, "usage", head);
    assert.equal(res.exitCode, 2, head);
  }
  assert.equal(answer(r, BUG, ["--head", "fix@home"]).reason, "moved");
});

test("git-failed: an unknown --head ref exits 1", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file the bug", { [BUG]: bugBody() });
  const res = answer(r, BUG, ["--head", "no-such-ref"]);
  assert.equal(res.reason, "git-failed");
  assert.equal(res.exitCode, 1);
});

test("CLI: exit code and JSON reach the caller through a pipe", (t) => {
  const r = makeRepo(t);
  r.commit("seed", { "src/a.js": "1\n" });
  r.commit("file the bug", { [BUG]: bugBody() });
  r.commit("fix a", { "src/a.js": "2\n" });
  const out = spawnSync(
    process.execPath,
    [ENGINE, "--file", join(r.dir, BUG), "--json"],
    { encoding: "utf8" },
  );
  assert.equal(out.status, 0, out.stderr);
  assert.equal(JSON.parse(out.stdout).reason, "moved");
  const bad = spawnSync(process.execPath, [ENGINE, "--nope"], {
    encoding: "utf8",
  });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown argument/);
});

// The motivating case, pinned: bug.28 was filed in 62ac735db and fixed by aa7fcba67 (task 369).
test("bug.28 calibration: the fixing commit is listed at the pinned ref", (t) => {
  const pinned = "4d27cac3f";
  const bug28 =
    "docs/bugs/bug.28.colab-runner-tests-red-on-lan-server/bug.28.colab-runner-tests-red-on-lan-server.md";
  const reachable =
    spawnSync("git", ["cat-file", "-e", `${pinned}^{commit}`], {
      cwd: REPO_ROOT,
      maxBuffer: 256 * 1024 * 1024,
    }).status === 0;
  if (!reachable || !existsSync(join(REPO_ROOT, bug28))) {
    t.skip(`${pinned} or bug.28 is not in this checkout (a shallow clone?)`);
    return;
  }
  const res = run([
    "--file",
    join(REPO_ROOT, bug28),
    "--head",
    pinned,
    "--json",
  ]);
  assert.equal(res.reason, "moved");
  assert.ok(
    res.commits.some((c) => c.sha.startsWith("aa7fcba67")),
    `aa7fcba67 among ${res.commits.map((c) => c.sha.slice(0, 9)).join(", ")}`,
  );
});
