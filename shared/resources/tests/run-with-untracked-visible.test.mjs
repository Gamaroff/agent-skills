// run-with-untracked-visible — a fast gate sees the cycle's untracked QA artifacts (task.375, obs #184).
//
// The doc-links corpus check reads the index, so a link into an untracked QA report or bug report
// read as dead and turned the cycle's fast gate red (task 320 cycle 5). The wrapper stages the
// work item directory's untracked files for the gate's run and returns them to untracked, so the
// QA loop's step 0 (`git diff --stat HEAD`) still sees only what qa-fix changed.

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, rmSync } from "node:fs";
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

  // A directory name that git would read as pathspec magic: `:(top)` alone means the whole tree.
  test(`[${sh}] a directory named like pathspec magic stages only its own files`, () => {
    withRepo((fx) => {
      write(fx.work, ":(top)/in.md", "in\n");
      const r = wrapped(sh, fx, "git diff --cached --name-only", ":(top)");
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(lines(r.stdout), [":(top)/in.md"]);
      assert.deepEqual(
        status(fx.work),
        [...allUntracked(), "?? :(top)/in.md"].sort(),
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

  // A deleted file cannot be marked again, and must not stop the others (task.375, bug 11).
  test(`[${sh}] a command that deletes an intent-to-add file leaves the others intent-to-add`, () => {
    withRepo((fx) => {
      git(fx.work, "add", "-N", "--", BUG, QA);
      const r = wrapped(sh, fx, `rm ${quote(BUG)}`);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(status(fx.work), [` A ${QA}`, `?? ${PROBE}`].sort());
      // Nothing left to mark: the run still passes, and says nothing.
      const last = wrapped(sh, fx, `rm ${quote(QA)}`);
      assert.equal(last.status, 0, last.stderr);
      assert.equal(last.stderr, "");
      assert.deepEqual(status(fx.work), [`?? ${PROBE}`]);
    });
  });

  test(`[${sh}] an ignored file marked intent-to-add is marked again after the run`, () => {
    withRepo((fx) => {
      const LOG = `${DIR}/probe.log`;
      write(fx.work, ".git/info/exclude", "*.log\n");
      write(fx.work, LOG, "log\n");
      git(fx.work, "add", "-f", "-N", "--", LOG);
      const before = status(fx.work);
      assert.ok(before.includes(` A ${LOG}`), before.join(" | "));
      const r = wrapped(sh, fx, "true");
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(status(fx.work), before);
    });
  });

  // The recorded names are relative to the repository root, whatever the caller's directory and
  // diff.relative say (task.375, gate 3).
  test(`[${sh}] a run from a subdirectory stages and returns the same files`, () => {
    withRepo((fx) => {
      git(fx.work, "config", "diff.relative", "true");
      git(fx.work, "add", "-N", "--", BUG);
      const before = status(fx.work);
      const r = run(
        sh,
        `bash ${quote(SCRIPT)} task.9.fx -- git diff --cached --name-only --no-relative`,
        { cwd: path.join(fx.work, "docs/tasks") },
      );
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(lines(r.stdout), ARTIFACTS);
      assert.deepEqual(status(fx.work), before);
    });
  });

  // SIGKILL runs no trap, so only the next run can report the files (task.375, bug 8). It cannot
  // tell them from files the owner staged since, so it unstages nothing (bug.29).
  for (const [name, ownerAdds] of [
    ["left alone", () => {}],
    ["staged again by the owner, unchanged", (fx) => git(fx.work, "add", QA)],
    [
      "changed and then staged by the owner",
      (fx) => {
        write(fx.work, QA, "# QA 1\n\nowner's edit\n");
        git(fx.work, "add", "--", QA);
      },
    ],
  ]) {
    test(`[${sh}] the next run names a killed run's file and keeps it staged: ${name}`, () => {
      withRepo((fx) => {
        assert.equal(wrapped(sh, fx, KILL_WRAPPER).status, 137);
        assert.ok(
          status(fx.work).includes(`A  ${QA}`),
          "calibration: the killed run leaves it staged",
        );
        ownerAdds(fx);
        const staged = git(fx.work, "ls-files", "-s");
        // Twice: the notice stays until the owner has decided.
        for (const round of [1, 2]) {
          const r = wrapped(sh, fx, "true");
          assert.equal(r.status, 0, r.stderr);
          assert.ok(r.stderr.includes(QA), `round ${round}: ${r.stderr}`);
          assert.equal(git(fx.work, "ls-files", "-s"), staged);
        }
      });
    });
  }

  test(`[${sh}] the printed command returns a killed run's files to what they were`, () => {
    withRepo((fx) => {
      git(fx.work, "add", "-N", "--", BUG);
      const before = status(fx.work);
      assert.equal(wrapped(sh, fx, KILL_WRAPPER).status, 137);
      const r = wrapped(sh, fx, "true");
      const commands = lines(r.stderr)
        .filter((l) => l.startsWith("  git "))
        .map((l) => l.trim());
      assert.equal(commands.length, ARTIFACTS.length, r.stderr);
      for (const command of commands) {
        const ran = run(sh, command, { cwd: fx.work });
        assert.equal(ran.status, 0, `${command}: ${ran.stderr}`);
      }
      assert.deepEqual(status(fx.work), before);
      // Nothing left to decide: the next run says nothing and drops the record.
      const last = wrapped(sh, fx, "true");
      assert.equal(last.stderr, "");
      assert.equal(
        existsSync(path.join(fx.work, ".git/run-with-untracked-visible")),
        false,
      );
    });
  });

  // zsh reads a leading `=` as "the path of this command", so a bare `=ls` in a pasted command
  // names /usr/bin/ls (bug.29). Both printed forms carry the name: untracked and intent-to-add.
  test(`[${sh}] the printed command takes a name that starts with =`, () => {
    withRepo((fx) => {
      write(fx.work, "=ls", "untracked\n");
      write(fx.work, "=cat", "intent\n");
      git(fx.work, "add", "-N", "--", "=cat");
      const before = status(fx.work);
      assert.equal(wrapped(sh, fx, KILL_WRAPPER, ".").status, 137);
      const commands = lines(wrapped(sh, fx, "true").stderr)
        .filter((l) => l.startsWith("  git "))
        .map((l) => l.trim());
      assert.ok(
        commands.some((c) => c.includes("=ls")) &&
          commands.some((c) => c.includes("=cat")),
        `calibration: both names have a command: ${commands.join("\n")}`,
      );
      for (const command of commands) {
        const ran = run(sh, command, { cwd: fx.work });
        assert.equal(ran.status, 0, `${command}: ${ran.stderr}`);
      }
      assert.deepEqual(status(fx.work), before);
    });
  });

  // A dead run's record can carry the process id the next run is given (bug.29).
  test(`[${sh}] a kept record with this run's process id is not overwritten`, () => {
    withRepo((fx) => {
      git(fx.work, "add", "--", QA);
      const r = run(
        sh,
        `sh -c ${quote(
          `mkdir -p .git/run-with-untracked-visible/$$ && ` +
            `printf '%s\\0' ${quote(QA)} > .git/run-with-untracked-visible/$$/new && ` +
            `exec bash ${quote(SCRIPT)} ${quote(DIR)} -- true`,
        )}`,
        { cwd: fx.work },
      );
      assert.equal(r.status, 0, r.stderr);
      const next = wrapped(sh, fx, "true");
      assert.ok(next.stderr.includes(QA), next.stderr);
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
