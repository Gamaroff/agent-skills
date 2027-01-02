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
import os from "node:os";
import path from "node:path";
import {
  ROOT,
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
// The two one-line blocks call a script; bind its installed path to the source this file tests.
const HOLD_SCRIPT = {
  ".agents/skills/{develop-story|develop-task|develop-bug}/references/step4-hold.js":
    path.join(ROOT, "shared/resources/step4-hold.js"),
  ...PLACEHOLDERS,
};
const guard = () => bind(blockBy(md, "step4-hold.js hold"), HOLD_SCRIPT);
const restore = () => bind(blockBy(md, "step4-hold.js restore"), HOLD_SCRIPT);
const runGuard = (sh, cwd) => run(sh, guard(), { cwd });
// The hold directory is the record's first line.
const HOLD_RECORD = ".claude/state/step4-hold-dir.txt";
const holdOf = (work) =>
  fs.readFileSync(path.join(work, HOLD_RECORD), "utf8").split("\n")[0];
// A mode stops root from nothing, so a case that needs one to refuse cannot run as root.
const asRoot = process.getuid?.() === 0;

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

test("the leak check reads the scope from the file the derivation block writes", () => {
  assert.match(derivation(), /step4-scope-paths\.txt/);
  assert.match(leakBlock(), /step4-scope-paths\.txt/);
  assert.doesNotMatch(
    leakBlock(),
    /SCOPE_PATHS=\("/,
    "the leak block binds its own literal scope",
  );
});

for (const sh of SHELLS) {
  // The hold script is one program whichever shell starts it: its own cases run once.
  const once = sh === SHELLS[0] ? test : () => {};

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
        dirs.push(holdOf(fx.work));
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
    once(
      `[${sh}] a guard re-run that meets ${what} again stops, and no version is lost`,
      () => {
        const fx = stepFourFixture();
        const at = (p) => path.join(fx.work, p);
        const hold = () => holdOf(fx.work);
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
      },
    );
  }

  once(
    `[${sh}] a Restore cut off before it removed the hold directory finishes on the next run`,
    () => {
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
    },
  );

  once(
    `[${sh}] a broken symlink that came back under a held name replaces nothing either`,
    () => {
      const fx = stepFourFixture();
      const link = path.join(fx.work, "link");
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        fs.symlinkSync("gone-1", link);
        assert.equal(runGuard(sh, fx.work).status, 0);
        const hold = holdOf(fx.work);
        fs.symlinkSync("gone-2", link);
        assert.equal(runGuard(sh, fx.work).status, 1);
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 1);
        assert.equal(fs.readlinkSync(link), "gone-2");
        assert.equal(fs.readlinkSync(path.join(hold, "link")), "gone-1");
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  // `cmp` follows a link, so it compared what two links point at and not the links (T395-CR-1).
  for (const [what, held, back, same] of [
    ["a link and a file of equal content", "absolute link", "file", false],
    ["a file and a link to equal content", "file", "link", false],
    ["two links to one target", "link", "link", true],
    ["two links to different targets", "link", "other link", false],
  ]) {
    once(
      `[${sh}] Restore takes ${what} for ${same ? "one version" : "two"}`,
      () => {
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
          const hold = holdOf(fx.work);
          put(back, "n");
          const now = look(at("n"));
          const r = run(sh, restore(), { cwd: fx.work });
          assert.equal(r.status, same ? 0 : 1, r.stdout);
          assert.equal(
            look(at("n")),
            now,
            "the tree's own version was replaced",
          );
          if (same) assert.equal(fs.existsSync(hold), false);
          else assert.equal(look(path.join(hold, "n")), before);
        } finally {
          cleanup(fx.dir);
        }
      },
    );
  }

  once(
    `[${sh}] a cut-off Restore finishes past a read-only file it had copied (T395-CR-2)`,
    () => {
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
    },
  );

  once(
    `[${sh}] the guard stops at a held name that is back as a directory, and moves nothing (T395-CR-3)`,
    () => {
      for (const [back, pre, message, first, name = "foo"] of [
        ["foo/x.txt", "", /HALT: foo\/ is already held in /],
        // A tracked file beside it makes git name the file, so the held `foo` is where its directory goes.
        ["foo/x.txt", "tracked", /HALT: foo is already held in /],
        // Through a held link the file would land where the link leads (T395-CR4-3).
        ["foo/x.txt", "tracked", /HALT: foo is already held in /, "link"],
        ["foo/b/x.txt", "tracked", /HALT: foo is already held in /, "link"],
        // Below a directory that is a real one in the hold directory too.
        ["a/foo/x.txt", "tracked", /HALT: a\/foo is already/, "link", "a/foo"],
      ]) {
        const fx = stepFourFixture();
        const at = (p) => path.join(fx.work, p);
        const elsewhere = path.join(fx.dir, "elsewhere");
        try {
          // A tracked file in `a`, on the base too, so git names what is beside it and `a` is not in scope.
          write(fx.work, "a/kept.txt", "1\n");
          git(fx.work, "add", "a/kept.txt");
          git(fx.work, "commit", "-q", "-m", "a");
          git(fx.work, "update-ref", "refs/heads/develop", "HEAD");
          assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
          fs.mkdirSync(elsewhere);
          if (first === "link") fs.symlinkSync(elsewhere, at(name));
          else write(fx.work, name, "first\n");
          assert.equal(runGuard(sh, fx.work).status, 0);
          if (pre === "tracked") {
            write(fx.work, `${name}/kept.txt`, "1\n");
            git(fx.work, "add", `${name}/kept.txt`);
            git(fx.work, "commit", "-q", "-m", `${name} is a directory now`);
          }
          write(fx.work, back, "second\n");
          const g = runGuard(sh, fx.work);
          assert.equal(g.status, 1, g.stdout);
          assert.match(g.stdout, message);
          assert.equal(fs.readFileSync(at(back), "utf8"), "second\n");
          assert.deepEqual(fs.readdirSync(elsewhere), []);
          assert.equal(
            fs.readFileSync(at(".claude/state/step4-held-paths.txt"), "utf8"),
            `${WORK_ITEM}\n${name}\n`,
          );
        } finally {
          cleanup(fx.dir);
        }
      }
    },
  );

  once(
    `[${sh}] a file that cannot be moved stays where it was, and is not recorded as held (T395-CR-3)`,
    { skip: asRoot },
    () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        write(fx.work, "a.txt", "1\n");
        assert.equal(runGuard(sh, fx.work).status, 0);
        const dir = holdOf(fx.work);
        fs.chmodSync(dir, 0o555);
        write(fx.work, "b.txt", "1\n");
        const g = runGuard(sh, fx.work);
        fs.chmodSync(dir, 0o755);
        assert.equal(g.status, 1, g.stdout);
        assert.match(g.stdout, /HALT: b\.txt could not be held in .*EACCES/);
        assert.ok(fs.existsSync(at("b.txt")));
        assert.equal(
          fs.readFileSync(at(".claude/state/step4-held-paths.txt"), "utf8"),
          `${WORK_ITEM}\na.txt\n`,
        );
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] another work item cannot hold files until the first one's are restored (T395-CR4-6)`,
    () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      const other = "docs/tasks/task.8.other";
      const held = at(".claude/state/step4-held-paths.txt");
      const second = () =>
        run(
          sh,
          bind(blockBy(md, "step4-hold.js hold"), {
            ...HOLD_SCRIPT,
            "{work-item-dir}": other,
          }),
          { cwd: fx.work },
        );
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        write(fx.work, "a.txt", "1\n");
        assert.equal(runGuard(sh, fx.work).status, 0);
        write(fx.work, ".claude/state/step4-scope-paths.txt", `${other}\n`);
        // With nothing of its own to hold as well: the list would be replaced all the same.
        for (const stray of [null, "b.txt"]) {
          if (stray) write(fx.work, stray, "1\n");
          const g = second();
          assert.equal(g.status, 1, g.stdout);
          assert.match(
            g.stdout,
            /HALT: .* holds the files of docs\/tasks\/task\.9\.fx\. Run Restore Held Files/,
          );
          assert.equal(fs.readFileSync(held, "utf8"), `${WORK_ITEM}\na.txt\n`);
        }
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        assert.equal(second().status, 0);
        assert.equal(fs.readFileSync(held, "utf8"), `${other}\na.txt\nb.txt\n`);
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] a scope path is read however it is written, and must be inside the work tree (T395-CR4-9)`,
    () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      const item = "notes/t";
      const guardFor = (scope) => {
        write(fx.work, ".claude/state/step4-scope-paths.txt", `${scope}\n`);
        return run(
          sh,
          bind(blockBy(md, "step4-hold.js hold"), {
            ...HOLD_SCRIPT,
            "{work-item-dir}": scope,
          }),
          { cwd: fx.work },
        );
      };
      try {
        for (const f of [`${item}/task.md`, "notes/stray.md"])
          write(fx.work, f, "1\n");
        for (const scope of ["..", "../x", ".", "/", `${fx.dir}/x`]) {
          const g = guardFor(scope);
          assert.equal(g.status, 1, scope);
          assert.match(g.stdout, /HALT: .* not a path inside the work tree/);
          assert.ok(fs.existsSync(at("notes/stray.md")), scope);
        }
        const top = git(fx.work, "rev-parse", "--show-toplevel").trim();
        for (const scope of [
          item,
          `${item}/`,
          `./${item}`,
          "notes//t",
          "src/../notes/t",
          `${top}/${item}`,
        ]) {
          const g = guardFor(scope);
          assert.equal(g.status, 0, `${scope}: ${g.stdout}`);
          assert.ok(fs.existsSync(at(`${item}/task.md`)), scope);
          assert.equal(fs.existsSync(at("notes/stray.md")), false, scope);
          assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        }
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  test(`[${sh}] a Restore that stops the run leaves the PR on the lock (T395-CR4-5)`, () => {
    const fx = stepFourFixture();
    const lock = path.join(fx.work, ".claude/state/develop-pipeline.lock");
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      write(fx.work, "a.txt", "first\n");
      assert.equal(runGuard(sh, fx.work).status, 0);
      write(fx.work, "a.txt", "second\n");
      fs.writeFileSync(lock, '{"current_step": 4, "pr_url": ""}\n');
      // The blocks that follow /create-pr, in the document's own order, up to the first that fails.
      const after = ["step4-hold.js restore", ".pr_url = $url"]
        .map((anchor) => blockBy(md, anchor))
        .sort((a, b) => md.indexOf(a) - md.indexOf(b));
      const stopped = after.find(
        (block) =>
          run(
            sh,
            bind(block, { ...HOLD_SCRIPT, "{PR_URL}": "https://x/pull/7" }),
            { cwd: fx.work },
          ).status !== 0,
      );
      assert.match(stopped ?? "", /step4-hold\.js restore/);
      assert.equal(
        JSON.parse(fs.readFileSync(lock, "utf8")).pr_url,
        "https://x/pull/7",
      );
    } finally {
      cleanup(fx.dir);
    }
  });

  once(
    `[${sh}] the guard holds untracked files whatever status.showUntrackedFiles says (T395-CR-4)`,
    () => {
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
    },
  );

  // A move to another filesystem was a copy, and one that stopped half way left files on both sides
  // that no later Restore could finish (T395-CR2-3).
  once(
    `[${sh}] a directory that cannot be moved stays whole, and Restore finishes (T395-CR2-3)`,
    { skip: asRoot },
    () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      const hold = at(".claude/state/step4-hold-dir.txt");
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        write(fx.work, "a.txt", "a\n");
        write(fx.work, "ro/b.txt", "b\n");
        fs.chmodSync(at("ro"), 0o555);
        const g = runGuard(sh, fx.work);
        assert.equal(g.status, 1, g.stdout);
        assert.match(g.stdout, /HALT: ro\/ could not be held in .*EACCES/);
        const dir = holdOf(fx.work);
        assert.deepEqual(fs.readdirSync(dir), ["a.txt"]);
        assert.equal(
          fs.statSync(dir).dev,
          fs.statSync(fx.work).dev,
          "the hold directory is on another filesystem, where a move is a copy",
        );

        const r = run(sh, restore(), { cwd: fx.work });
        assert.equal(r.status, 0, r.stdout);
        assert.equal(fs.readFileSync(at("a.txt"), "utf8"), "a\n");
        assert.equal(fs.readFileSync(at("ro/b.txt"), "utf8"), "b\n");
        assert.equal(fs.existsSync(hold), false);
      } finally {
        fs.chmodSync(at("ro"), 0o755);
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] a read-only directory inside a held one comes back with its mode, over a partial copy too`,
    { skip: asRoot },
    () => {
      for (const partial of [false, true]) {
        const fx = stepFourFixture();
        const at = (p) => path.join(fx.work, p);
        const pkg = () => {
          write(fx.work, "mod/pkg/a.txt", "a\n");
          fs.chmodSync(at("mod/pkg"), 0o555);
        };
        try {
          assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
          pkg();
          assert.equal(runGuard(sh, fx.work).status, 0);
          assert.equal(fs.existsSync(at("mod")), false);
          if (partial) pkg();
          const r = run(sh, restore(), { cwd: fx.work });
          assert.equal(r.status, 0, r.stdout);
          assert.equal(fs.readFileSync(at("mod/pkg/a.txt"), "utf8"), "a\n");
          assert.equal(fs.statSync(at("mod/pkg")).mode & 0o777, 0o555);
          assert.deepEqual(
            fs
              .readdirSync(at(".git"))
              .filter((n) => n.startsWith("pipeline-hold-")),
            [],
            "the hold directory was left behind",
          );
        } finally {
          fs.chmodSync(at("mod/pkg"), 0o755);
          cleanup(fx.dir);
        }
      }
    },
  );

  once(
    `[${sh}] Restore names what it cannot put back, and the next run finishes`,
    { skip: asRoot },
    () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        for (const f of ["stray/a.txt", "other.txt"]) write(fx.work, f, "1\n");
        assert.equal(runGuard(sh, fx.work).status, 0);
        fs.mkdirSync(at("stray"));
        fs.chmodSync(at("stray"), 0o555);
        const r = run(sh, restore(), { cwd: fx.work });
        assert.equal(r.status, 1, r.stdout);
        assert.match(r.stdout, /HALT: [\s\S]*- stray\/a\.txt \(EACCES\)/);
        assert.equal(fs.existsSync(at("other.txt")), true);
        fs.chmodSync(at("stray"), 0o755);
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        assert.equal(fs.readFileSync(at("stray/a.txt"), "utf8"), "1\n");
      } finally {
        fs.chmodSync(at("stray"), 0o755);
        cleanup(fx.dir);
      }
    },
  );

  once(`[${sh}] a listing that fails stops the guard (T395-CR2-4)`, () => {
    const fx = stepFourFixture();
    const stray = path.join(fx.work, "stray.txt");
    try {
      assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
      write(fx.work, "stray.txt", "1\n");
      git(fx.work, "config", "status.branch", "bogus");
      const g = runGuard(sh, fx.work);
      assert.equal(g.status, 1, g.stdout);
      assert.match(g.stdout, /HALT: git status failed: .*status\.branch/);
      git(fx.work, "config", "--unset", "status.branch");
      assert.equal(runGuard(sh, fx.work).status, 0);
      assert.equal(fs.existsSync(stray), false);
    } finally {
      cleanup(fx.dir);
    }
  });

  once(
    `[${sh}] the executable bit is part of a version, other mode bits are not (T395-CR2-6)`,
    () => {
      for (const [held, back, same] of [
        [0o755, 0o644, false],
        [0o644, 0o755, false],
        [0o755, 0o700, true],
        [0o644, 0o444, true],
      ]) {
        const fx = stepFourFixture();
        const tool = path.join(fx.work, "tool");
        const put = (mode) => {
          write(fx.work, "tool", "t\n");
          fs.chmodSync(tool, mode);
        };
        try {
          assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
          put(held);
          assert.equal(runGuard(sh, fx.work).status, 0);
          put(back);
          const r = run(sh, restore(), { cwd: fx.work });
          const label = `${held.toString(8)} ${back.toString(8)} ${r.stdout}`;
          assert.equal(r.status, same ? 0 : 1, label);
          assert.equal(fs.statSync(tool).mode & 0o777, back, label);
        } finally {
          cleanup(fx.dir);
        }
      }
    },
  );

  once(
    `[${sh}] a name is held as its bytes; one with a newline moves nothing (T395-CR2-7)`,
    () => {
      const fx = stepFourFixture();
      const names = [Buffer.from('a "quoted" \\name.txt')];
      // macOS refuses to create a name that is not UTF-8.
      if (process.platform !== "darwin")
        names.push(Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x2e, 0x74, 0x78]));
      const at = (n) => Buffer.concat([Buffer.from(`${fx.work}/`), n]);
      const held = path.join(fx.work, ".claude/state/step4-held-paths.txt");
      const newline = path.join(fx.work, "new\nline");
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        for (const n of names) fs.writeFileSync(at(n), "1\n");
        fs.writeFileSync(newline, "1\n");
        const g = runGuard(sh, fx.work);
        assert.equal(g.status, 1, g.stdout);
        assert.match(g.stdout, /HALT: "new\\nline" has a newline in its name/);
        for (const n of names) assert.ok(fs.existsSync(at(n)), "a file moved");
        assert.equal(fs.readFileSync(held, "utf8"), `${WORK_ITEM}\n`);

        fs.rmSync(newline);
        assert.equal(runGuard(sh, fx.work).status, 0);
        const record = fs.readFileSync(held);
        for (const n of names) {
          assert.equal(fs.existsSync(at(n)), false);
          assert.ok(record.includes(Buffer.concat([n, Buffer.from("\n")])));
        }
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        for (const n of names) assert.ok(fs.existsSync(at(n)), "not restored");
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] the guard leaves a linked .claude, a scope path's own directory, and no more`,
    () => {
      // The link leads out of the project, or to a directory git lists as untracked (T395-CR4-2).
      for (const to of ["../shared-claude", "dot-claude"]) {
        const fx = stepFourFixture();
        const at = (p) => path.join(fx.work, p);
        const scope = ".claude/state/step4-scope-paths.txt";
        try {
          fs.mkdirSync(at(to));
          fs.symlinkSync(to, at(".claude"));
          assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
          fs.appendFileSync(at(scope), "fresh/deep\n");
          for (const f of ["fresh/deep/a.txt", "src/new.js", "src2/c.txt"])
            write(fx.work, f, "1\n");
          const g = runGuard(sh, fx.work);
          assert.equal(g.status, 0, g.stdout);
          assert.ok(fs.lstatSync(at(".claude")).isSymbolicLink());
          assert.ok(fs.existsSync(at(scope)), to);
          assert.ok(fs.existsSync(at("fresh/deep/a.txt")));
          assert.ok(fs.existsSync(at("src/new.js")));
          assert.equal(
            fs.existsSync(at("src2/c.txt")),
            false,
            "src is not src2",
          );
          assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
          assert.ok(fs.existsSync(at("src2/c.txt")));
        } finally {
          cleanup(fx.dir);
        }
      }
    },
  );

  // Every later block runs from the installed skills, the Restore block included (T395-CR3-1).
  for (const [what, setup] of [
    ["untracked", (_, install) => install(".agents/skills")],
    [
      "committed without the new script",
      (fx, install) => {
        write(fx.work, ".agents/skills/develop-task/SKILL.md", "1\n");
        git(fx.work, "add", ".agents");
        git(fx.work, "commit", "-q", "-m", "skills");
        install(".agents/skills");
      },
    ],
    [
      "behind a linked .agents",
      (fx, install) => {
        fs.mkdirSync(path.join(fx.dir, "shared-agents"));
        fs.symlinkSync(
          path.join(fx.dir, "shared-agents"),
          path.join(fx.work, ".agents"),
        );
        install(".agents/skills");
      },
    ],
    [
      "a link into the project",
      (fx, install) => {
        write(fx.work, "tools/committed.md", "1\n");
        git(fx.work, "add", "tools");
        git(fx.work, "commit", "-q", "-m", "tools");
        install("tools");
        fs.mkdirSync(path.join(fx.work, ".agents"));
        fs.symlinkSync("../tools", path.join(fx.work, ".agents/skills"));
      },
    ],
    [
      "each a link into the project",
      (fx, install) => {
        install("tools");
        fs.mkdirSync(path.join(fx.work, "tools/create-pr"));
        fs.mkdirSync(path.join(fx.work, ".agents/skills"), { recursive: true });
        // One leads nowhere, which is not this step's to judge.
        for (const skill of ["develop-task", "create-pr", "gone"])
          fs.symlinkSync(
            `../../tools/${skill}`,
            path.join(fx.work, ".agents/skills", skill),
          );
        return ["tools/other/SKILL.md"];
      },
    ],
  ])
    once(
      `[${sh}] the guard leaves the installed skills when they are ${what} (T395-CR3-1)`,
      () => {
        const fx = stepFourFixture();
        const at = (p) => path.join(fx.work, p);
        const script = "develop-task/references/step4-hold.js";
        const install = (dir) =>
          write(
            fx.work,
            `${dir}/${script}`,
            fs.readFileSync(
              path.join(ROOT, "shared/resources/step4-hold.js"),
              "utf8",
            ),
          );
        const block = (name) =>
          bind(blockBy(md, name), {
            "{develop-story|develop-task|develop-bug}": "develop-task",
            ...PLACEHOLDERS,
          });
        try {
          const more = setup(fx, install);
          // What the setup committed is on the base too, so it is not in this branch's scope.
          git(fx.work, "update-ref", "refs/heads/develop", "HEAD");
          const linked = fs.lstatSync(at(".agents")).isSymbolicLink();
          const strays = ["stray.txt", ".agents-x"];
          // git lists nothing behind a link.
          if (!linked) strays.push(".agents/plans/p.md");
          if (Array.isArray(more)) strays.push(...more);
          // Another skill: the blocks after the guard call more than this one's scripts.
          const stays = [
            `.agents/skills/${script}`,
            ".agents/skills/create-pr/SKILL.md",
          ];
          assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
          for (const f of [...strays, ...stays.slice(1)])
            write(fx.work, f, "1\n");
          const g = run(sh, block("step4-hold.js hold"), { cwd: fx.work });
          assert.equal(g.status, 0, g.stdout + g.stderr);
          for (const f of stays) assert.ok(fs.existsSync(at(f)), f);
          for (const f of strays) assert.equal(fs.existsSync(at(f)), false, f);
          const r = run(sh, block("step4-hold.js restore"), { cwd: fx.work });
          assert.equal(r.status, 0, r.stdout + r.stderr);
          for (const f of strays) assert.ok(fs.existsSync(at(f)), f);
        } finally {
          cleanup(fx.dir);
        }
      },
    );

  // The guard moves nothing when a later block would lose its way to a skill or to the state.
  const link = (fx, to, name) => {
    const at = Buffer.from(`${fx.work}/${name}`, "latin1");
    fs.mkdirSync(path.dirname(path.join(fx.work, name)), { recursive: true });
    fs.symlinkSync(Buffer.from(to, "latin1"), at);
  };
  const commitFile = (fx, name) => {
    write(fx.work, name, "1\n");
    git(fx.work, "add", "--", path.dirname(name));
    git(fx.work, "commit", "-qm", "more");
  };
  for (const [what, cut, setup] of [
    [
      "the skills, behind two links",
      "a",
      (fx) => {
        write(fx.work, "b/develop-task/SKILL.md", "1\n");
        link(fx, "b", "a");
        link(fx, "../a", ".agents/skills");
      },
    ],
    [
      "the skills, behind a held link that comes after two ignored ones",
      "a",
      (fx) => {
        fs.appendFileSync(path.join(fx.work, ".git/info/exclude"), "hop*\n");
        write(fx.work, "b/develop-task/SKILL.md", "1\n");
        link(fx, "b", "a");
        link(fx, "a", "hop2");
        link(fx, "hop2", "hop1");
        link(fx, "../hop1", ".agents/skills");
      },
    ],
    [
      "the skills, behind a name that is not UTF-8",
      "\ufffd",
      (fx) => {
        write(fx.work, "b/develop-task/SKILL.md", "1\n");
        link(fx, "b", "\xe9");
        link(fx, "../\xe9", ".agents/skills");
      },
    ],
    [
      "one skill, behind a linked directory",
      "tools",
      (fx) => {
        write(fx.work, "vendor/create-pr/SKILL.md", "1\n");
        link(fx, `${fs.realpathSync(fx.work)}/vendor`, "tools");
        link(fx, "../../tools/create-pr", ".agents/skills/create-pr");
      },
    ],
    [
      "a directory inside one skill",
      "common",
      (fx) => {
        write(fx.work, "common/refs/x.md", "1\n");
        write(fx.work, ".agents/skills/one/deep/SKILL.md", "1\n");
        link(fx, "../../../../common/refs", ".agents/skills/one/deep/refs");
      },
    ],
    [
      "a directory inside a skill that is a link out of the project",
      "common",
      (fx) => {
        write(fx.work, "common/x.md", "1\n");
        write(fx.dir, "elsewhere/one/SKILL.md", "1\n");
        fs.symlinkSync(
          path.join(fs.realpathSync(fx.work), "common"),
          path.join(fx.dir, "elsewhere/one/refs"),
        );
        link(fx, "../../../elsewhere/one", ".agents/skills/one");
      },
    ],
    [
      "the skills the agent loads",
      "mine",
      (fx) => {
        write(fx.work, "mine/one/SKILL.md", "1\n");
        link(fx, "../mine", ".claude/skills");
      },
    ],
    [
      "a new skill the agent loads from beside a committed one",
      "mine/create-pr",
      (fx) => {
        commitFile(fx, "mine/one/SKILL.md");
        write(fx.work, "mine/create-pr/SKILL.md", "1\n");
        link(fx, "../mine", ".claude/skills");
      },
    ],
    [
      "a file beside a committed one that a skill links to",
      "common/new.md",
      (fx) => {
        commitFile(fx, "common/x.md");
        write(fx.work, "common/new.md", "1\n");
        write(fx.work, ".agents/skills/one/SKILL.md", "1\n");
        link(fx, "../../../common", ".agents/skills/one/refs");
      },
    ],
    [
      "a directory behind a second link, in what a skill links to",
      "lib",
      (fx) => {
        link(fx, "../lib", "common/lib");
        commitFile(fx, "common/x.md");
        write(fx.work, "lib/z.md", "1\n");
        write(fx.work, ".agents/skills/one/SKILL.md", "1\n");
        link(fx, "../../../common", ".agents/skills/one/refs");
      },
    ],
    [
      "the pipeline's state",
      "a",
      (fx) => {
        fs.renameSync(
          path.join(fx.work, ".claude/state"),
          path.join(fx.work, "state"),
        );
        link(fx, "state", "a");
        link(fx, "../a", ".claude/state");
      },
    ],
  ])
    once(
      `[${sh}] the guard stops before it cuts off ${what} (T395-CR5-1, CR6-1, CR6-3)`,
      () => {
        const fx = stepFourFixture();
        const tree = () =>
          git(fx.work, "ls-files", "--others", "-z")
            .split("\0")
            .filter((p) => !p.includes("step4-held-paths"));
        try {
          assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
          setup(fx);
          write(fx.work, "stray.txt", "1\n");
          const before = tree();
          const g = runGuard(sh, fx.work);
          assert.equal(g.status, 1, g.stdout);
          assert.ok(
            g.stdout.includes(` leads through ${cut}, which is in no commit`),
            g.stdout,
          );
          assert.deepEqual(tree(), before);
          assert.equal(
            fs.existsSync(path.join(fx.work, HOLD_RECORD)),
            false,
            "a hold was started",
          );
        } finally {
          cleanup(fx.dir);
        }
      },
    );

  once(
    `[${sh}] a link in the skills that loses nothing does not stop the guard (T395-CR5-1, CR6-4 to CR6-6)`,
    () => {
      const fx = stepFourFixture();
      const skill = ".agents/skills/one";
      try {
        fs.appendFileSync(path.join(fx.work, ".git/info/exclude"), "hidden\n");
        write(fx.work, `${skill}/SKILL.md`, "1\n");
        write(fx.work, "b/two/SKILL.md", "1\n");
        link(fx, "b", "hidden"); // ignored, so it is not held
        link(fx, "../../hidden/two", ".agents/skills/two");
        link(fx, "SKILL.md", `${skill}/same.md`);
        link(fx, "../../../src/b.js", `${skill}/committed.js`);
        link(fx, "../../..", `${skill}/project`);
        link(fx, "round", `${skill}/round`);
        link(fx, "gone/away", `${skill}/gone`);
        link(fx, "../../../stray.txt/x", `${skill}/through-a-file`);
        link(fx, "/", `${skill}/root`);
        link(fx, "..", `${skill}/up`);
        link(fx, "../../../src2/gone", `${skill}/gone-in-a-held-one`);
        // The same three as skills, and a link that the project itself holds.
        link(fx, "../..", ".agents/skills/project");
        link(fx, "round", ".agents/skills/round");
        link(fx, "../../src2/gone", ".agents/skills/gone-in-a-held-one");
        link(fx, "src2/c.txt", "latest");
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        write(fx.work, "src2/c.txt", "1\n");
        const g = runGuard(sh, fx.work);
        assert.equal(g.status, 0, g.stdout);
        assert.equal(fs.existsSync(path.join(fx.work, "src2")), false);
        assert.ok(
          fs.existsSync(path.join(fx.work, ".agents/skills/two/SKILL.md")),
        );
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        assert.ok(fs.existsSync(path.join(fx.work, "src2/c.txt")));
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] the guard leaves the records where .claude/state is a link into the project (T395-CR6-1)`,
    () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        commitFile(fx, "st/keep.md");
        fs.cpSync(at(".claude/state"), at("st"), { recursive: true });
        fs.rmSync(at(".claude/state"), { recursive: true });
        link(fx, "../st", ".claude/state");
        write(fx.work, "stray.txt", "1\n");
        const g = runGuard(sh, fx.work);
        assert.equal(g.status, 0, g.stdout + g.stderr);
        assert.equal(fs.existsSync(at("stray.txt")), false);
        assert.ok(fs.existsSync(at(".claude/state/step4-scope-paths.txt")));
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        assert.ok(fs.existsSync(at("stray.txt")));
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] a hold directory that has gone asks for the files of its own hold only (T395-CR5-3)`,
    () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      const lock = path.join(ROOT, "shared/resources/advance-pipeline-lock.sh");
      const state = () =>
        run(sh, `bash "${lock}" --hold-state`, { cwd: fx.work }).stdout;
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        for (const f of ["old-1.txt", "old-2.txt"]) write(fx.work, f, "1\n");
        assert.equal(runGuard(sh, fx.work).status, 0);
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        for (const f of ["old-1.txt", "old-2.txt"]) fs.rmSync(at(f));
        // A second hold in the same directory belongs to the same hold.
        for (const f of ["new-1.txt", "new-2.txt"]) {
          write(fx.work, f, "1\n");
          assert.equal(runGuard(sh, fx.work).status, 0);
        }
        fs.rmSync(holdOf(fx.work), { recursive: true });
        for (const [back, lost] of [
          [null, "new-1.txt"],
          ["new-1.txt", "new-2.txt"],
        ]) {
          if (back) write(fx.work, back, "1\n");
          const r = run(sh, restore(), { cwd: fx.work });
          assert.equal(r.status, 1, r.stdout);
          assert.match(r.stdout, new RegExp(`- ${lost}`));
          assert.doesNotMatch(r.stdout, /- old-/);
          assert.match(state(), new RegExp(`^pending: .* ${lost} is not in`));
        }
        write(fx.work, "new-2.txt", "1\n");
        assert.equal(state(), "clear\n");
        const r = run(sh, restore(), { cwd: fx.work });
        assert.equal(r.status, 0, r.stdout);
        assert.equal(fs.existsSync(at(HOLD_RECORD)), false);
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] what stands beside an untracked work item is held, and the work item stays (T395-CR3-2)`,
    () => {
      const fx = fixtureRepo();
      const at = (p) => path.join(fx.work, p);
      const others = (...args) =>
        git(fx.work, "ls-files", "--others", ...args)
          .split("\n")
          .filter((p) => p && !p.startsWith(".claude/"))
          .sort();
      try {
        write(fx.work, ".git/info/exclude", ".claude/\n*.log\n");
        const item = [`${WORK_ITEM}/sub/b.js`, `${WORK_ITEM}/task.md`];
        // A sibling whose name starts with the work item's is not in it.
        const beside = [
          "docs/stray.md",
          `${WORK_ITEM}-2/c.js`,
          "docs/tasks/other/deep/d.js",
          "docs/tasks/other/e.js",
        ];
        for (const f of [...item, ...beside]) write(fx.work, f, `${f}\n`);
        write(fx.work, "docs/kept.log", "ignored\n");
        const all = others();
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        const g = runGuard(sh, fx.work);
        assert.equal(g.status, 0, g.stdout);
        assert.deepEqual(others("--exclude-standard"), item);
        assert.ok(fs.existsSync(at("docs/kept.log")), "an ignored file moved");
        // Each directory is held whole, so what is empty or ignored in it goes along.
        assert.deepEqual(
          fs
            .readFileSync(at(".claude/state/step4-held-paths.txt"), "utf8")
            .trim()
            .split("\n")
            .slice(1)
            .sort(),
          ["docs/stray.md", "docs/tasks/other/", `${WORK_ITEM}-2/`].sort(),
        );
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        assert.deepEqual(others(), all);
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] a hold directory that has gone stops both blocks, unless every file is back (T395-CR3-3)`,
    () => {
      const fx = stepFourFixture();
      const at = (p) => path.join(fx.work, p);
      const record = at(".claude/state/step4-hold-dir.txt");
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        for (const f of ["a.txt", "dir/b.txt"]) write(fx.work, f, "1\n");
        assert.equal(runGuard(sh, fx.work).status, 0);
        const dir = holdOf(fx.work);
        fs.renameSync(dir, path.join(fx.dir, "elsewhere"));
        write(fx.work, "a.txt", "1\n");
        for (const script of [restore(), guard()]) {
          const r = run(sh, script, { cwd: fx.work });
          assert.equal(r.status, 1, r.stdout);
          assert.match(r.stdout, /HALT: .* has gone, and it held files/);
          assert.match(r.stdout, /\n {2}- dir\n$/);
          assert.equal(holdOf(fx.work), dir);
          assert.ok(fs.existsSync(at("a.txt")));
        }
        // A Restore cut off after it removed the directory: every file is in the tree.
        write(fx.work, "dir/b.txt", "1\n");
        assert.equal(run(sh, restore(), { cwd: fx.work }).status, 0);
        assert.equal(fs.existsSync(record), false);

        // An earlier work item's list names its lost files, so the guard must not replace it.
        const held = at(".claude/state/step4-held-paths.txt");
        fs.writeFileSync(record, `${dir}\n`);
        fs.writeFileSync(held, "docs/tasks/task.8.x\nlost.txt\n");
        const g = runGuard(sh, fx.work);
        assert.equal(g.status, 1, g.stdout);
        assert.match(g.stdout, /\n {2}- lost\.txt\n$/);
        assert.match(fs.readFileSync(held, "utf8"), /lost\.txt/);

        // With no list of what was held, nobody can say that it is all back.
        fs.rmSync(held);
        const r = run(sh, restore(), { cwd: fx.work });
        assert.equal(r.status, 1, r.stdout);
        assert.match(r.stdout, /unknown: .*step4-held-paths\.txt is missing/);
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  once(
    `[${sh}] a file whose record cannot be written is not moved (T395-CR3-4)`,
    { skip: asRoot },
    () => {
      const fx = stepFourFixture();
      const held = path.join(fx.work, ".claude/state/step4-held-paths.txt");
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        assert.equal(runGuard(sh, fx.work).status, 0);
        write(fx.work, "stray.txt", "1\n");
        fs.chmodSync(held, 0o444);
        const g = runGuard(sh, fx.work);
        assert.equal(g.status, 1, g.stdout);
        assert.match(g.stdout, /HALT: stray\.txt could not be held .*EACCES/);
        assert.ok(fs.existsSync(path.join(fx.work, "stray.txt")));
        fs.chmodSync(held, 0o644);
        assert.equal(runGuard(sh, fx.work).status, 0);
        assert.equal(
          fs.readFileSync(held, "utf8"),
          `${WORK_ITEM}\nstray.txt\n`,
        );
      } finally {
        cleanup(fx.dir);
      }
    },
  );

  // A linked worktree: the repository's own git directory holds the files, so removing the worktree
  // cannot delete them; on another filesystem they stay with the worktree, where a move is a rename.
  for (const [what, parent, at] of [
    ["beside the repository", null, (fx) => path.join(fx.work, ".git")],
    ["on another filesystem", "/dev/shm", (fx, wt) => `${wt}/.claude/state`],
  ]) {
    const other =
      !parent ||
      (fs.existsSync(parent) &&
        fs.statSync(parent).dev !== fs.statSync(os.tmpdir()).dev);
    once(
      `[${sh}] a linked worktree ${what} holds and restores`,
      { skip: !other },
      () => {
        const fx = stepFourFixture();
        const dir = fs.mkdtempSync(path.join(parent ?? fx.dir, "step4-wt-"));
        const wt = path.join(dir, "wt");
        try {
          git(fx.work, "worktree", "add", "-q", "-b", "other", wt, "develop");
          write(wt, "src/b.js", "v2\n");
          assert.equal(run(sh, derivation(), { cwd: wt }).status, 0);
          write(wt, "stray/a.txt", "1\n");
          const g = runGuard(sh, wt);
          assert.equal(g.status, 0, g.stdout);
          assert.equal(fs.existsSync(path.join(wt, "stray")), false);
          const hold = holdOf(wt);
          assert.equal(
            fs.realpathSync(path.dirname(hold)),
            fs.realpathSync(at(fx, wt)),
          );
          assert.equal(run(sh, restore(), { cwd: wt }).status, 0);
          assert.ok(fs.existsSync(path.join(wt, "stray/a.txt")));
        } finally {
          cleanup(dir);
          cleanup(fx.dir);
        }
      },
    );
  }

  once(
    `[${sh}] a hold record that names no hold directory is refused, and nothing is deleted`,
    () => {
      for (const named of [".", "src", "{work}", "{work}/src"]) {
        const fx = stepFourFixture();
        const record = path.join(fx.work, ".claude/state/step4-hold-dir.txt");
        try {
          assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
          write(fx.work, "stray.txt", "1\n");
          fs.writeFileSync(record, `${named.replace("{work}", fx.work)}\n`);
          for (const script of [restore(), guard()]) {
            const r = run(sh, script, { cwd: fx.work });
            assert.equal(r.status, 1, `${named}: ${r.stdout}`);
            assert.match(r.stdout, /HALT: .*which is not a hold directory/);
          }
          for (const f of ["stray.txt", "src/b.js", "README.md"])
            assert.ok(fs.existsSync(path.join(fx.work, f)), `${named}: ${f}`);
          assert.ok(fs.existsSync(record));
        } finally {
          cleanup(fx.dir);
        }
      }
    },
  );

  once(
    `[${sh}] a Restore that meets a file where a held directory goes keeps the held files and says so`,
    () => {
      const fx = stepFourFixture();
      try {
        assert.equal(run(sh, derivation(), { cwd: fx.work }).status, 0);
        write(fx.work, "stray/a.txt", "held\n");
        assert.equal(runGuard(sh, fx.work).status, 0);
        const hold = holdOf(fx.work);
        write(fx.work, "stray", "a file where the held directory was\n");
        const r = run(sh, restore(), { cwd: fx.work });
        assert.equal(r.status, 1, r.stdout);
        assert.equal(
          fs.readFileSync(path.join(hold, "stray/a.txt"), "utf8"),
          "held\n",
        );
        assert.equal(holdOf(fx.work), hold);
      } finally {
        cleanup(fx.dir);
      }
    },
  );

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
