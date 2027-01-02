// step-4-leak-check.test.mjs — the Step 4 leak check names out-of-scope files and nothing else
// (task.147; obs #141).
//
// The check walked `git log -1 --name-only HEAD | tail -n +3`, which skips the `commit` and
// `Author:` lines and then treats every remaining line as a path — the `Date:` header and the
// whole commit message included. Every commit therefore reported a LEAK, the doc said a LEAK
// "does not warrant a halt — investigate", and every run paid for an investigation of nothing
// (task.128: "printed a false LEAK; re-checked with `git show --name-only --pretty=format:` → no
// leak").
//
// Each block runs as an agent runs it: ITS OWN SHELL, one `run()` per block, binding only the
// documented placeholders. QA cycle 1 found the first version of this test prepending
// `SCOPE_PATHS=(…)` to the leak block. The shipped block read an array that only the derivation
// block, a separate shell, had bound, so as shipped it judged every file a LEAK, and the test could
// not see it (task.147 CR-4). The scope now travels in `.claude/state/step4-scope-paths.txt`; the
// held-file directory travels the same way, from the Pre-flight Guard to the Restore block.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  SHELLS,
  readDoc,
  blockBy,
  bind,
  fixtureRepo,
  write,
  git,
  run,
  cleanup,
} from "./lib/executed-prose.mjs";

const STEP4 = "shared/resources/develop-pipeline-step-4-create-pr.md";
const WORK_ITEM = "docs/tasks/task.9.fx";
const TAIL = `done | grep -q 'LEAK' && echo "LEAK DETECTED" || echo "OK"`;
const PLACEHOLDERS = { "{work-item-dir}": WORK_ITEM, "{Q2_answer}": "develop" };

const md = readDoc(STEP4);
const derivation = () => bind(blockBy(md, "Scope-derivation"), PLACEHOLDERS);
const guard = () => bind(blockBy(md, "HOLD_DIR=$(mktemp -d"), PLACEHOLDERS);
const restore = () => bind(blockBy(md, 'cp -RP "$HOLD_DIR"/. .'), PLACEHOLDERS);

// The guard block makes its hold directory with `mktemp -d /tmp/pipeline-hold-XXXXXX` — a fixed
// /tmp, not $TMPDIR — and the Restore block leaves it there. Read the directory from the record the
// guard writes and remove it once the file's tests finish; it escaped to /tmp on every `npm test`
// (task 231, obs #83). The block itself is unchanged: this is the test's own debris.
const HOLD_DIRS = new Set();
test.after(() => {
  for (const d of HOLD_DIRS) fs.rmSync(d, { recursive: true, force: true });
});
function runGuard(sh, cwd) {
  const r = run(sh, guard(), { cwd });
  const record = path.join(cwd, ".claude/state/step4-hold-dir.txt");
  if (fs.existsSync(record)) {
    const d = fs.readFileSync(record, "utf8").trim();
    if (d) HOLD_DIRS.add(d);
  }
  return r;
}

function leakBlock() {
  const code = bind(blockBy(md, "LEAK DETECTED"), PLACEHOLDERS);
  assert.ok(
    code.includes(TAIL),
    "the leak check's verdict line moved or changed",
  );
  return code;
}
// The shipped block prints one verdict; the per-line form (verdict stripped) prints each LEAK, so
// a test can see WHICH paths the loop judged out of scope.
const verdict = () => leakBlock();
const perLine = () => leakBlock().replace(TAIL, "done");

// A branch whose work sits in the work item and in src/, left UNCOMMITTED — the normal state at
// Step 4 — so the derivation block sees it and writes the scope file.
function stepFourFixture() {
  const fx = fixtureRepo();
  write(fx.work, `${WORK_ITEM}/task.md`, "v1\n");
  write(fx.work, "src/b.js", "v1\n");
  git(fx.work, "add", "-A");
  git(fx.work, "commit", "-q", "-m", "base files");
  git(fx.work, "update-ref", "refs/heads/develop", "HEAD");
  write(fx.work, `${WORK_ITEM}/task.md`, "v2\n");
  write(fx.work, "src/b.js", "v2\n");
  return fx;
}

function deriveThenCommit(sh, fx, extraFiles, message) {
  const d = run(sh, derivation(), { cwd: fx.work });
  assert.equal(d.status, 0, `derivation block failed: ${d.stderr}`);
  for (const f of extraFiles) write(fx.work, f, `${f}\n`);
  git(fx.work, "add", "-A");
  git(fx.work, "commit", "-q", "-m", message);
}

const MULTILINE = [
  "feat(task.9): the change",
  "",
  "A body paragraph that runs",
  "over several lines, the way",
  "a real commit message does.",
  "",
  "Refs #9",
].join("\n");

test("the leak check and the guard read the scope from the file the derivation block writes", () => {
  assert.match(derivation(), /step4-scope-paths\.txt/);
  assert.match(leakBlock(), /step4-scope-paths\.txt/);
  assert.match(guard(), /step4-scope-paths\.txt/);
  assert.doesNotMatch(
    leakBlock(),
    /SCOPE_PATHS=\("/,
    "the leak block binds its own literal scope",
  );
});

for (const sh of SHELLS) {
  test(`[${sh}] an in-scope commit with a multi-line message → OK, in a fresh shell`, () => {
    const fx = stepFourFixture();
    try {
      deriveThenCommit(sh, fx, [], MULTILINE);
      const r = run(sh, verdict(), { cwd: fx.work });
      assert.equal(r.stdout.trim(), "OK", `stderr: ${r.stderr}`);
      assert.equal(run(sh, perLine(), { cwd: fx.work }).stdout.trim(), "");
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] an in-scope commit with a one-line subject → OK, in a fresh shell`, () => {
    const fx = stepFourFixture();
    try {
      deriveThenCommit(sh, fx, [], "fix: one line");
      assert.equal(run(sh, verdict(), { cwd: fx.work }).stdout.trim(), "OK");
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] an out-of-scope file → LEAK DETECTED, naming exactly that file`, () => {
    const fx = stepFourFixture();
    try {
      deriveThenCommit(sh, fx, ["other/c.txt"], MULTILINE);
      assert.equal(
        run(sh, verdict(), { cwd: fx.work }).stdout.trim(),
        "LEAK DETECTED",
      );
      assert.equal(
        run(sh, perLine(), { cwd: fx.work }).stdout.trim(),
        "LEAK: other/c.txt",
      );
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] with no scope file the leak check refuses, rather than judging every file a LEAK`, () => {
    const fx = stepFourFixture();
    try {
      git(fx.work, "commit", "-q", "-am", "work");
      const r = run(sh, verdict(), { cwd: fx.work });
      assert.equal(r.status, 1);
      assert.match(r.stdout, /step4-scope-paths\.txt is missing/);
      assert.doesNotMatch(r.stdout, /LEAK DETECTED/);
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] a file the guard holds in one shell is restored by the Restore block in another`, () => {
    const fx = stepFourFixture();
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      write(fx.work, "stray/notes.txt", "another session\n");
      const g = runGuard(sh, fx.work);
      assert.equal(g.status, 0, g.stderr);
      assert.equal(
        fs.existsSync(path.join(fx.work, "stray/notes.txt")),
        false,
        "the guard did not hold it",
      );
      const r = run(sh, restore(), { cwd: fx.work });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(
        fs.readFileSync(path.join(fx.work, "stray/notes.txt"), "utf8"),
        "another session\n",
        "the held file was stranded, not restored",
      );
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] a guard run twice (a Step 4 retry), then Restore, brings every held file back`, () => {
    const fx = stepFourFixture();
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      write(fx.work, "stray/first.txt", "first\n");
      assert.equal(runGuard(sh, fx.work).status, 0);
      // The retry: the first file is already held; a second arrives.
      write(fx.work, "stray2/second.txt", "second\n");
      assert.equal(runGuard(sh, fx.work).status, 0);
      assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
      for (const [p, v] of [
        ["stray/first.txt", "first\n"],
        ["stray2/second.txt", "second\n"],
      ]) {
        assert.ok(
          fs.existsSync(path.join(fx.work, p)),
          `${p} was stranded by the second guard run`,
        );
        assert.equal(fs.readFileSync(path.join(fx.work, p), "utf8"), v);
      }
      for (const junk of ["Issues", "Log"]) {
        assert.equal(
          fs.existsSync(path.join(fx.work, junk)),
          false,
          `the guard wrote a "${junk}" file into the repo root`,
        );
      }
      const held = fs.readFileSync(
        path.join(fx.work, ".claude/state/step4-held-paths.txt"),
        "utf8",
      );
      assert.deepEqual(
        held.trim().split("\n").slice(1).sort(),
        ["stray/", "stray2/"],
        "the held record lists more than the fixture's strays",
      );
      assert.match(held, /stray\//);
      assert.match(held, /stray2\//);
    } finally {
      cleanup(fx.dir);
    }
  });

  // `openPr: late`: Step 4 restores straight after its commit, and the readiness step after the review
  // loop holds again (task 395).
  test(`[${sh}] a guard run after a Restore holds again, and its Restore brings every file back`, () => {
    const fx = stepFourFixture();
    const hold = path.join(fx.work, ".claude/state/step4-hold-dir.txt");
    const text = (p) => fs.readFileSync(path.join(fx.work, p), "utf8");
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      write(fx.work, "stray/first.txt", "first\n");
      const dirs = [];
      for (const round of [1, 2]) {
        if (round === 2) {
          write(fx.work, "stray/first.txt", "edited between\n");
          write(fx.work, "stray2/second.txt", "second\n");
          write(fx.work, "my  note é.txt", "spaced\n");
        }
        assert.equal(runGuard(sh, fx.work).status, 0);
        dirs.push(fs.readFileSync(hold, "utf8").trim());
        assert.equal(
          git(fx.work, "ls-files", "--others", "--exclude-standard"),
          "",
          `round ${round}: the guard left a stray`,
        );
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        assert.equal(fs.existsSync(hold), false, "the hold record outlived it");
      }
      assert.notEqual(dirs[0], dirs[1], "the removed directory was reused");
      assert.equal(text("stray/first.txt"), "edited between\n");
      assert.equal(text("stray2/second.txt"), "second\n");
      assert.equal(text("my  note é.txt"), "spaced\n");
      // Step 8 reads the held names back, one per line.
      assert.match(
        text(".claude/state/step4-held-paths.txt"),
        /^my {2}note é\.txt$/m,
      );
    } finally {
      cleanup(fx.dir);
    }
  });

  // The readiness step's `untracked-files` row runs the guard again while the first run's files are
  // still held. A file or a directory that came back under a held name must not replace the held one.
  for (const [what, held, back] of [
    ["the same file", "notes.txt", "notes.txt"],
    ["the same directory", "stray/a.txt", "stray/b.txt"],
  ]) {
    test(`[${sh}] a guard re-run that meets ${what} again stops, and no version is lost`, () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      const hold = () =>
        fs.readFileSync(at(".claude/state/step4-hold-dir.txt"), "utf8").trim();
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        write(fx.work, held, "first\n");
        assert.equal(runGuard(sh, fx.work).status, 0);
        write(fx.work, back, "second\n");
        const g = runGuard(sh, fx.work);
        assert.equal(g.status, 1, g.stdout);
        assert.match(g.stdout, /HALT: .* is already held in /);
        assert.equal(
          fs.readFileSync(path.join(hold(), held), "utf8"),
          "first\n",
        );
        assert.equal(fs.readFileSync(at(back), "utf8"), "second\n");

        // The way out of that HALT is Restore: it merges what does not clash, and keeps both copies
        // of what does.
        const r = run(sh, restore(), { cwd: fx.work });
        assert.equal(fs.readFileSync(at(back), "utf8"), "second\n");
        if (held === back) {
          assert.equal(r.status, 1, r.stdout);
          assert.match(r.stdout, /HALT: .*not restored[\s\S]*notes\.txt/);
          assert.equal(
            fs.readFileSync(path.join(hold(), held), "utf8"),
            "first\n",
          );
          // Once the owner has moved the new copy away, Restore brings the held one back.
          fs.renameSync(at(back), at("notes.new.txt"));
          assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        } else {
          assert.equal(r.status, 0, r.stdout);
        }
        assert.equal(fs.readFileSync(at(held), "utf8"), "first\n");
      } finally {
        cleanup(fx.dir);
      }
    });
  }

  test(`[${sh}] a Restore cut off before it removed the hold directory finishes on the next run`, () => {
    const fx = stepFourFixture();
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      write(fx.work, "notes.txt", "held\n");
      assert.equal(runGuard(sh, fx.work).status, 0);
      write(fx.work, "notes.txt", "held\n"); // the copy landed; the removal did not
      const r = run(sh, restore(), { cwd: fx.work });
      assert.equal(r.status, 0, r.stdout);
      assert.equal(
        fs.existsSync(path.join(fx.work, ".claude/state/step4-hold-dir.txt")),
        false,
      );
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] a broken symlink that came back under a held name replaces nothing either`, () => {
    const fx = stepFourFixture();
    const link = path.join(fx.work, "link");
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      fs.symlinkSync("gone-1", link);
      assert.equal(runGuard(sh, fx.work).status, 0);
      const hold = fs
        .readFileSync(
          path.join(fx.work, ".claude/state/step4-hold-dir.txt"),
          "utf8",
        )
        .trim();
      fs.symlinkSync("gone-2", link);
      assert.equal(runGuard(sh, fx.work).status, 1);
      assert.equal(run(sh, restore(), { cwd: fx.work }).status, 1);
      assert.equal(fs.readlinkSync(link), "gone-2");
      assert.equal(fs.readlinkSync(path.join(hold, "link")), "gone-1");
    } finally {
      cleanup(fx.dir);
    }
  });

  // `cmp` follows a link, so it compared what two links point at and not the links (T395-CR-1).
  for (const [what, held, back, same] of [
    ["a link and a file of equal content", "absolute link", "file", false],
    ["a file and a link to equal content", "file", "link", false],
    ["two links to one target", "link", "link", true],
    ["two links to different targets", "link", "other link", false],
  ]) {
    test(`[${sh}] Restore takes ${what} for ${same ? "one version" : "two"}`, () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      const put = (kind, file) => {
        if (kind === "file") write(fx.work, file, "v1\n");
        else {
          // The held copy of a relative link points at nothing; of an absolute one, at the same file.
          const target = { link: "twin", "other link": "./twin" }[kind];
          fs.symlinkSync(target ?? at("twin"), at(file));
        }
      };
      const look = (file) => {
        const link = fs.lstatSync(file).isSymbolicLink();
        return link ? `-> ${fs.readlinkSync(file)}` : "file";
      };
      try {
        write(fx.work, "twin", "v1\n");
        git(fx.work, "add", "twin");
        git(fx.work, "commit", "-q", "-m", "twin");
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        put(held, "n");
        const before = look(at("n"));
        assert.equal(runGuard(sh, fx.work).status, 0);
        const hold = fs
          .readFileSync(at(".claude/state/step4-hold-dir.txt"), "utf8")
          .trim();
        put(back, "n");
        const now = look(at("n"));
        const r = run(sh, restore(), { cwd: fx.work });
        assert.equal(r.status, same ? 0 : 1, r.stdout);
        assert.equal(look(at("n")), now, "the tree's own version was replaced");
        if (same) assert.equal(fs.existsSync(hold), false);
        else assert.equal(look(path.join(hold, "n")), before);
      } finally {
        cleanup(fx.dir);
      }
    });
  }

  test(`[${sh}] a cut-off Restore finishes past a read-only file it had copied (T395-CR-2)`, () => {
    const fx = stepFourFixture();
    const at = (p) => path.join(fx.work, p);
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      for (const f of ["ro.txt", "zz.txt"]) write(fx.work, f, "held\n");
      fs.chmodSync(at("ro.txt"), 0o444);
      assert.equal(runGuard(sh, fx.work).status, 0);
      write(fx.work, "ro.txt", "held\n");
      fs.chmodSync(at("ro.txt"), 0o444);
      const r = run(sh, restore(), { cwd: fx.work });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(fs.readFileSync(at("zz.txt"), "utf8"), "held\n");
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] the guard stops when it cannot hold a path, and records only what it held (T395-CR-3)`, () => {
    for (const [back, pre, message] of [
      ["foo/x.txt", "", /HALT: foo\/ is already held in /],
      // A tracked file beside it makes git name the file, so the held `foo` is where its directory goes.
      ["foo/x.txt", "tracked", /HALT: foo\/x\.txt could not be held in /],
      ["bar.txt", "mv() { return 1; }\n", /HALT: bar\.txt could not be held/],
    ]) {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        write(fx.work, "foo", "first\n");
        assert.equal(runGuard(sh, fx.work).status, 0);
        if (pre === "tracked") {
          write(fx.work, "foo/kept.txt", "1\n");
          git(fx.work, "add", "foo/kept.txt");
          git(fx.work, "commit", "-q", "-m", "foo is a directory now");
        }
        write(fx.work, back, "second\n");
        const shim = pre.startsWith("mv") ? pre : "";
        const g = run(sh, shim + guard(), { cwd: fx.work });
        assert.equal(g.status, 1, g.stdout);
        assert.match(g.stdout, message);
        assert.equal(fs.readFileSync(at(back), "utf8"), "second\n");
        assert.equal(
          fs.readFileSync(at(".claude/state/step4-held-paths.txt"), "utf8"),
          `${WORK_ITEM}\nfoo\n`,
        );
      } finally {
        cleanup(fx.dir);
      }
    }
  });

  test(`[${sh}] the guard holds untracked files whatever status.showUntrackedFiles says (T395-CR-4)`, () => {
    const fx = stepFourFixture();
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      git(fx.work, "config", "status.showUntrackedFiles", "no");
      // A leading dash is a name too, in the guard and in Restore.
      for (const f of ["loose.txt", "-dash.txt"]) write(fx.work, f, "1\n");
      assert.equal(runGuard(sh, fx.work).status, 0);
      for (const f of ["loose.txt", "-dash.txt"])
        assert.equal(fs.existsSync(path.join(fx.work, f)), false, f);
      write(fx.work, "-dash.txt", "1\n");
      const r = run(sh, restore(), { cwd: fx.work });
      assert.equal(r.status, 0, r.stdout);
      for (const f of ["loose.txt", "-dash.txt"])
        assert.equal(fs.existsSync(path.join(fx.work, f)), true, f);
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] a Restore whose copy fails keeps the held files and says so`, () => {
    const fx = stepFourFixture();
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      write(fx.work, "stray/a.txt", "held\n");
      assert.equal(runGuard(sh, fx.work).status, 0);
      const record = path.join(fx.work, ".claude/state/step4-hold-dir.txt");
      const hold = fs.readFileSync(record, "utf8").trim();
      write(fx.work, "stray", "a file where the held directory was\n");
      const r = run(sh, restore(), { cwd: fx.work });
      assert.equal(r.status, 1, r.stdout);
      assert.equal(
        fs.readFileSync(path.join(hold, "stray/a.txt"), "utf8"),
        "held\n",
      );
      assert.equal(fs.readFileSync(record, "utf8").trim(), hold);
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] where .claude/ is not gitignored, the guard leaves the pipeline's own state in place`, () => {
    const fx = stepFourFixture();
    try {
      write(fx.work, ".gitignore", "");
      git(fx.work, "add", ".gitignore");
      git(fx.work, "commit", "-q", "-m", "no .claude ignore");
      git(fx.work, "update-ref", "refs/heads/develop", "HEAD");
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      assert.equal(runGuard(sh, fx.work).status, 0);
      assert.ok(
        fs.existsSync(
          path.join(fx.work, ".claude/state/step4-scope-paths.txt"),
        ),
        "the guard moved .claude/ — the scope record is gone",
      );
      const leak = run(sh, verdict(), { cwd: fx.work });
      assert.doesNotMatch(leak.stdout, /is missing/);
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] a scope record for another work item is refused by the guard and the leak check`, () => {
    const fx = stepFourFixture();
    try {
      write(
        fx.work,
        ".claude/state/step4-scope-paths.txt",
        "docs/tasks/task.1.other\nsrc\n",
      );
      const g = runGuard(sh, fx.work);
      assert.equal(g.status, 1);
      assert.match(g.stdout, /stale record/);
      git(fx.work, "commit", "-q", "-am", "work");
      const l = run(sh, verdict(), { cwd: fx.work });
      assert.equal(l.status, 1);
      assert.match(l.stdout, /stale record/);
    } finally {
      cleanup(fx.dir);
    }
  });
}
