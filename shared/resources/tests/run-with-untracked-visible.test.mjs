// run-with-untracked-visible — a fast gate sees the cycle's untracked QA artifacts (task.375, obs #184).
//
// The doc-links corpus check reads the index, so a link into an untracked QA report or bug report
// read as dead and turned the cycle's fast gate red (task 320 cycle 5). The wrapper stages the
// work item directory's untracked files for the gate's run and returns them to untracked, so the
// QA loop's step 0 (`git diff --stat HEAD`) still sees only what qa-fix changed.

import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  ROOT,
  SHELLS,
  fixtureRepo,
  write,
  git,
  run,
  cleanup,
} from "./lib/executed-prose.mjs";

const SCRIPT = path.join(
  ROOT,
  "shared/resources/run-with-untracked-visible.sh",
);
const DOC_LINKS = path.join(ROOT, "shared/resources/doc-links.js");

const DIR = "docs/tasks/task.9.fx";
const QA = `${DIR}/task.9.qa.1.fx.md`;
const BUG = `${DIR}/task.9.bug.1.fx.md`;
const PROBE = `${DIR}/probe [1] file.txt`;
const OUTSIDE = "docs/other.md";
const ARTIFACTS = [PROBE, BUG, QA].sort();

const quote = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
// SIGKILL the wrapper from inside its command. The trailing `exit` keeps the calling shell from
// replacing itself with the wrapper, which would kill the shell under test instead.
const KILL_WRAPPER = "bash -c 'kill -9 $PPID'; exit $?";

function withRepo(fn) {
  const fx = fixtureRepo();
  try {
    write(
      fx.work,
      `${DIR}/task.9.fx.md`,
      "# Task\n\n[qa](task.9.qa.1.fx.md)\n",
    );
    git(fx.work, "add", "-A");
    git(fx.work, "commit", "-q", "-m", "work item");
    write(fx.work, QA, "# QA 1\n\n[bug](task.9.bug.1.fx.md#what-happened)\n");
    write(fx.work, BUG, "# Bug\n\n## What happened\n\nboom\n");
    write(fx.work, PROBE, "probe\n");
    return fn(fx);
  } finally {
    cleanup(fx.dir);
  }
}

function wrapped(sh, fx, command, dir = DIR) {
  return run(sh, `bash ${quote(SCRIPT)} ${quote(dir)} -- ${command}`, {
    cwd: fx.work,
  });
}

const status = (work) =>
  git(work, "status", "--porcelain", "-uall", "-z")
    .split("\0")
    .filter(Boolean)
    .sort();
const lines = (s) => s.split("\n").filter(Boolean).sort();
const allUntracked = () => ARTIFACTS.map((p) => `?? ${p}`).sort();

for (const sh of SHELLS) {
  test(`[${sh}] calibration: without the script the artifacts are not listed`, () => {
    withRepo((fx) => {
      const r = run(sh, `git ls-files -- ${DIR}`, { cwd: fx.work });
      assert.deepEqual(lines(r.stdout), [`${DIR}/task.9.fx.md`]);
    });
  });

  test(`[${sh}] the artifacts are listed during the run`, () => {
    withRepo((fx) => {
      const r = wrapped(sh, fx, `git ls-files -- ${DIR}`);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(
        lines(r.stdout),
        [...ARTIFACTS, `${DIR}/task.9.fx.md`].sort(),
      );
    });
  });

  test(`[${sh}] \`git diff --stat HEAD\` prints nothing after the run, and each file is untracked again`, () => {
    withRepo((fx) => {
      const r = wrapped(sh, fx, "true");
      assert.equal(r.status, 0, r.stderr);
      assert.equal(git(fx.work, "diff", "--stat", "HEAD"), "");
      assert.deepEqual(status(fx.work), allUntracked());
    });
  });

  test(`[${sh}] a file already staged stays staged`, () => {
    withRepo((fx) => {
      write(fx.work, `${DIR}/staged-before.md`, "mine\n");
      git(fx.work, "add", "--", `${DIR}/staged-before.md`);
      const r = wrapped(sh, fx, "true");
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(
        status(fx.work),
        [...allUntracked(), `A  ${DIR}/staged-before.md`].sort(),
      );
    });
  });

  test(`[${sh}] with nothing untracked, a staged file stays staged`, () => {
    const fx = fixtureRepo();
    try {
      write(fx.work, `${DIR}/task.9.fx.md`, "# Task\n");
      git(fx.work, "add", "-A");
      git(fx.work, "commit", "-q", "-m", "work item");
      write(fx.work, OUTSIDE, "staged elsewhere\n");
      git(fx.work, "add", "--", OUTSIDE);
      const r = wrapped(sh, fx, "true");
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(status(fx.work), [`A  ${OUTSIDE}`]);
    } finally {
      cleanup(fx.dir);
    }
  });

  test(`[${sh}] an untracked file outside the directory is not touched`, () => {
    withRepo((fx) => {
      write(fx.work, OUTSIDE, "elsewhere\n");
      const r = wrapped(sh, fx, `git ls-files -- docs`);
      assert.equal(r.status, 0, r.stderr);
      assert.ok(!lines(r.stdout).includes(OUTSIDE), r.stdout);
      assert.deepEqual(
        status(fx.work),
        [...allUntracked(), `?? ${OUTSIDE}`].sort(),
      );
    });
  });

  test(`[${sh}] the command's exit status is the script's`, () => {
    withRepo((fx) => {
      const r = wrapped(sh, fx, "bash -c 'exit 3'");
      assert.equal(r.status, 3, r.stderr);
      assert.deepEqual(status(fx.work), allUntracked());
    });
  });

  test(`[${sh}] a run ended by TERM still leaves the files reset`, () => {
    withRepo((fx) => {
      const r = wrapped(sh, fx, "bash -c 'kill -TERM $PPID; sleep 0.2'");
      assert.equal(r.status, 143, r.stderr);
      assert.deepEqual(status(fx.work), allUntracked());
    });
  });

  test(`[${sh}] a fragment link into an untracked bug report resolves during the run`, () => {
    withRepo((fx) => {
      const check = `node ${quote(DOC_LINKS)} --file ${quote(QA)}`;
      const bare = run(sh, check, { cwd: fx.work });
      assert.equal(bare.status, 1, "calibration: the link reads dead unstaged");
      const r = wrapped(sh, fx, check);
      assert.equal(r.status, 0, r.stdout + r.stderr);
    });
  });

  test(`[${sh}] a reset that fails is reported, and a passing command does not exit 0`, () => {
    for (const [command, expected] of [
      ["touch .git/index.lock", 3],
      ["bash -c 'touch .git/index.lock; exit 5'", 5],
    ]) {
      withRepo((fx) => {
        const r = wrapped(sh, fx, command);
        assert.equal(r.status, expected, r.stderr);
        assert.match(r.stderr, /they are still staged/);
        assert.ok(r.stderr.includes(QA), r.stderr);
      });
    }
  });

  test(`[${sh}] an intent-to-add file has its content during the run, and is intent-to-add after it`, () => {
    withRepo((fx) => {
      git(fx.work, "add", "-N", "--", BUG);
      const before = status(fx.work);
      assert.ok(before.includes(` A ${BUG}`), before.join(" | "));
      const r = wrapped(sh, fx, `git show ${quote(`:${BUG}`)}`);
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /## What happened/);
      assert.deepEqual(status(fx.work), before);
    });
  });

  // SIGKILL runs no trap, so only the next run can return the files (task.375, bug 8).
  test(`[${sh}] the next run returns what a killed run left staged`, () => {
    withRepo((fx) => {
      git(fx.work, "add", "-N", "--", BUG);
      const before = status(fx.work);
      const killed = wrapped(sh, fx, KILL_WRAPPER);
      assert.equal(killed.status, 137, killed.stderr);
      assert.ok(
        status(fx.work).includes(`A  ${QA}`),
        "calibration: the killed run leaves it staged",
      );
      // Staged by hand, and on no record: the recovery must leave it alone.
      write(fx.work, OUTSIDE, "other\n");
      git(fx.work, "add", "--", OUTSIDE);
      const r = wrapped(sh, fx, "true");
      assert.equal(r.status, 0, r.stderr);
      assert.ok(r.stderr.includes(QA), r.stderr);
      assert.deepEqual(status(fx.work), [...before, `A  ${OUTSIDE}`].sort());
    });
  });

  test(`[${sh}] a killed run's file that was committed since keeps its staged edit`, () => {
    withRepo((fx) => {
      wrapped(sh, fx, KILL_WRAPPER);
      git(fx.work, "commit", "-q", "-m", "keep the artifacts");
      write(fx.work, QA, "# QA 1\n\nedited\n");
      git(fx.work, "add", "--", QA);
      const r = wrapped(sh, fx, "true");
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(status(fx.work), [`M  ${QA}`]);
    });
  });

  test(`[${sh}] a running wrapper's record is not taken for a killed one`, () => {
    withRepo((fx) => {
      // The inner run sees the outer one alive: its files stay staged until the outer one ends.
      const inner = `bash ${quote(SCRIPT)} ${quote(DIR)} -- true`;
      const r = wrapped(
        sh,
        fx,
        `bash -c ${quote(`${inner} && git diff --cached --name-only`)}`,
      );
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(lines(r.stdout), ARTIFACTS);
      assert.deepEqual(status(fx.work), allUntracked());
    });
  });

  test(`[${sh}] a directory outside the repository, or no command, exits 2`, () => {
    withRepo((fx) => {
      const marker = "git ls-files";
      assert.equal(wrapped(sh, fx, marker, fx.dir).status, 2);
      const noCommand = run(sh, `bash ${quote(SCRIPT)} ${DIR} --`, {
        cwd: fx.work,
      });
      assert.equal(noCommand.status, 2);
      assert.deepEqual(status(fx.work), allUntracked());
    });
  });
}
