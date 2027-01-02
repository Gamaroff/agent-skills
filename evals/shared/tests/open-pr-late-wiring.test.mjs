// open-pr-late-wiring.test.mjs — `pipeline.openPr` (task 394).
//
// The blocks the pipeline documents ship are cut out and RUN, in a throwaway clone with a bare
// origin that records every push it receives. The test plays the orchestrator: it reads the answer
// a block prints and does only what that answer says (`/create-pr` is one push plus one PR).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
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
  ghStub,
  cleanup,
} from "../../../shared/resources/tests/lib/executed-prose.mjs";
import ciTreeEquivalence from "../../../shared/resources/ci-tree-equivalence.js";

const { parsePipelineConfig } = ciTreeEquivalence;

const STEP1 = "shared/resources/develop-pipeline-step-1-create-branch.md";
const STEP4 = "shared/resources/develop-pipeline-step-4-create-pr.md";
const LOOP = "shared/resources/develop-pipeline-step-5-6-qa-loop.md";
const BUG_CLOSE =
  "skills/develop-bug/references/develop-bug-step-7-close-bug.md";
const SKILL_PH = "{develop-story|develop-task|develop-bug}";

const recordOpenPr = blockBy(readDoc(STEP1), ".open_pr = $v");
const step4Route = blockBy(
  readDoc(STEP4),
  "openPr, from the lock Step 1 wrote",
);
const readiness = blockBy(readDoc(STEP4), "pr-readiness.sh");
const noPr = blockBy(readDoc(LOOP), 'echo "NO_PR=');
const cyclePush = blockBy(readDoc(LOOP), "--site qa-cycle");
const bugClose = blockBy(readDoc(BUG_CLOSE), "BUG_CLOSE=$ACTION");
const taskHalt = blockBy(
  readDoc("skills/develop-task/SKILL.md"),
  "push-held.sh --site halt",
);
const haltBlock = blockBy(
  readDoc("skills/develop-bug/SKILL.md"),
  "advance-pipeline-lock.sh --halt",
);
const ontoBase = blockBy(readDoc(BUG_CLOSE), "Onto the merged base");
const recordCarry = blockBy(readDoc(LOOP), "--record-carry");
const GREEN_REPORT =
  "shared/resources/tests/fixtures/report-lint/green/task.123.md";
const BUG_LOOP =
  "skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md";
const bugRecordCarry = blockBy(readDoc(BUG_LOOP), "--record-carry");
const bugRecordCarryOf = (paths) =>
  bind(bugRecordCarry, { "{applied-paths}": paths });
// The PASS record the verify loop writes, as its document shows it.
const bugPassRecord = readDoc(BUG_LOOP).match(
  /```markdown\n(#### QA Verification[\s\S]*?)```/,
)[1];
const DIR = "docs/tasks/task.1.x";
const batchRefusal = blockBy(
  readDoc("skills/develop-batch/SKILL.md"),
  "/develop-batch needs early",
);

const step1 = (code) =>
  bind(code, { "{develop-story|develop-task|develop-bug}": "develop-task" });
const loopBlock = (code) =>
  bind(code, { "{develop-story|develop-task}": "develop-task" });

// The one line `pr_read` asks `gh pr view` for: number, head, base, head branch, state, merge commit.
const prView = (state) => `echo "1 0123abc develop feature/x ${state} -"`;

// A clone whose bare origin appends one line per received push, with the shipped scripts where an
// installed skill keeps them, and `pipeline:` committed on the branch.
function pipeline(t, pipelineYaml = "") {
  const { dir, work, origin } = fixtureRepo();
  t.after(() => cleanup(dir));
  const pushes = path.join(dir, "pushes.log");
  fs.writeFileSync(
    path.join(origin, "hooks", "post-receive"),
    `#!/bin/sh\necho push >> "${pushes}"\n`,
    { mode: 0o755 },
  );
  for (const skill of ["develop-task", "develop-batch", "develop-bug"]) {
    const skillDir = path.join(work, ".agents", "skills", skill);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.symlinkSync(
      path.join(ROOT, "shared", "resources"),
      path.join(skillDir, "references"),
    );
  }
  fs.appendFileSync(path.join(work, ".git", "info", "exclude"), ".agents/\n");
  if (pipelineYaml) {
    write(work, "skills-config.yaml", `pipeline:\n${pipelineYaml}`);
    git(work, "add", "skills-config.yaml");
    git(work, "commit", "-q", "-m", "config");
  }
  write(
    work,
    ".claude/state/develop-pipeline.lock",
    JSON.stringify({
      branch: "feature/x",
      current_step: 1,
      pr_url: "",
      skill: "develop-task",
      task_or_story_id: "1",
      task_or_story_directory: DIR,
    }),
  );
  return {
    dir,
    work,
    pushCount: () =>
      fs.existsSync(pushes)
        ? fs.readFileSync(pushes, "utf8").split("\n").filter(Boolean).length
        : 0,
  };
}

function lock(work) {
  return JSON.parse(
    fs.readFileSync(
      path.join(work, ".claude/state/develop-pipeline.lock"),
      "utf8",
    ),
  );
}

function setLock(work, patch) {
  write(
    work,
    ".claude/state/develop-pipeline.lock",
    JSON.stringify({ ...lock(work), ...patch }),
  );
}

function commitWork(work, n) {
  write(work, `src/change-${n}.js`, `module.exports = ${n};\n`);
  git(work, "add", "-A", "src");
  git(work, "commit", "-q", "-m", `fix ${n}`);
}

function ok(shell, script, work) {
  const r = run(shell, script, { cwd: work });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  return r.stdout;
}

// The loop passes: qa-task's gate names the commit it judged, and is committed with the records.
function passGate(work) {
  const sha = git(work, "rev-parse", "HEAD").trim();
  write(work, `${DIR}/task.1.gate.1.x.yml`, `gate: PASS\nhead: '${sha}'\n`);
  git(work, "add", "-A", DIR);
  git(work, "commit", "-q", "-m", "gate");
}

// Step 1, Step 4, two fix cycles, and the PR opening after the loop. Returns what reached the forge.
function drive(t, shell, yaml) {
  const p = pipeline(t, yaml);
  const forge = { prs: 0, pushesBeforeLoopEnd: null, prsBeforeLoopEnd: null };
  const createPr = () => {
    git(p.work, "push", "-q", "origin", "HEAD");
    forge.prs += 1;
    setLock(p.work, { pr_url: "https://forge.test/o/r/pull/1" });
  };
  const before = p.pushCount();

  ok(shell, step1(recordOpenPr), p.work);
  commitWork(p.work, 0);
  if (ok(shell, step4Route, p.work).includes("STEP4=readiness-then-create-pr"))
    createPr();
  for (const n of [1, 2]) {
    commitWork(p.work, n);
    ok(shell, loopBlock(cyclePush), p.work);
  }
  forge.pushesBeforeLoopEnd = p.pushCount() - before;
  forge.prsBeforeLoopEnd = forge.prs;

  if (ok(shell, noPr, p.work).includes("NO_PR=yes")) {
    passGate(p.work);
    ok(shell, loopBlock(recordCarry), p.work);
    ok(
      shell,
      bind(readiness, { [SKILL_PH]: "develop-task", "{Q2_answer}": "develop" }),
      p.work,
    );
    createPr();
  }
  return { ...forge, pushes: p.pushCount() - before, lock: lock(p.work) };
}

for (const shell of SHELLS) {
  test(`[${shell}] openPr late: nothing is pushed and no PR opens until the loop passes, then one push and one PR`, (t) => {
    const r = drive(t, shell, "  openPr: late\n");
    assert.equal(r.lock.open_pr, "late");
    assert.equal(r.pushesBeforeLoopEnd, 0, "a work commit left the branch");
    assert.equal(r.prsBeforeLoopEnd, 0, "a PR opened before the loop passed");
    assert.equal(r.pushes, 1, "one push of work commits");
    assert.equal(r.prs, 1);
  });

  test(`[${shell}] openPr unset: Step 4 opens the PR and each fix cycle pushes, as before`, (t) => {
    const r = drive(t, shell, "");
    assert.equal(r.lock.open_pr, "early");
    assert.equal(r.prsBeforeLoopEnd, 1);
    assert.equal(r.pushes, 3, "the Step 4 push and two cycle pushes");
    assert.equal(r.prs, 1);
  });

  test(`[${shell}] a failing affected-test command stops Step 4 before /create-pr, naming command and exit code`, (t) => {
    const p = pipeline(t, '  affectedTestCommand: "exit 3"\n');
    const r = run(
      shell,
      bind(readiness, { [SKILL_PH]: "develop-task", "{Q2_answer}": "develop" }),
      { cwd: p.work },
    );
    assert.equal(r.status, 1, r.stdout);
    const record = JSON.parse(
      fs.readFileSync(path.join(p.work, ".claude/state/pr-readiness.json")),
    );
    assert.equal(record.reason, "tests-failed");
    assert.deepEqual(record.test, { command: "exit 3", exit: 3 });
    assert.match(r.stdout, /HALT: the branch is not ready for a PR/);
  });

  test(`[${shell}] the readiness step merges a moved base unless refreshBase is false`, (t) => {
    for (const [yaml, merged] of [
      ["", true],
      ["  refreshBase: false\n", false],
    ]) {
      const p = pipeline(t, yaml);
      git(p.work, "checkout", "-q", "develop");
      write(p.work, "base-moved.txt", "moved\n");
      git(p.work, "add", "base-moved.txt");
      git(p.work, "commit", "-q", "-m", "base moved");
      git(p.work, "push", "-q", "origin", "develop");
      git(p.work, "checkout", "-q", "feature/x");
      ok(
        shell,
        bind(readiness, {
          [SKILL_PH]: "develop-task",
          "{Q2_answer}": "develop",
        }),
        p.work,
      );
      assert.equal(
        fs.existsSync(path.join(p.work, "base-moved.txt")),
        merged,
        `refreshBase ${merged ? "default" : "false"}`,
      );
    }
  });

  // The `untracked-files` row, acted out with the shipped blocks (task 395).
  test(`[${shell}] openPr late: an untracked file is held for the readiness step and comes back after it`, (t) => {
    const p = pipeline(
      t,
      '  openPr: late\n  affectedTestCommand: "test ! -f notes.txt"\n',
    );
    const step4 = {
      [SKILL_PH]: "develop-task",
      "{work-item-dir}": DIR,
      "{Q2_answer}": "develop",
    };
    const scope = bind(blockBy(readDoc(STEP4), "Scope-derivation"), step4);
    const guard = bind(blockBy(readDoc(STEP4), "step4-hold.js hold"), step4);
    const restore = bind(
      blockBy(readDoc(STEP4), "step4-hold.js restore"),
      step4,
    );
    const ready = bind(readiness, {
      [SKILL_PH]: "develop-task",
      "{Q2_answer}": "develop",
    });
    ok(shell, step1(recordOpenPr), p.work);
    commitWork(p.work, 0);
    ok(shell, scope, p.work);
    passGate(p.work);
    ok(shell, loopBlock(recordCarry), p.work);

    write(p.work, "notes.txt", "another session\n");
    const r = run(shell, ready, { cwd: p.work });
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /"reason":"untracked-files"/);
    assert.match(r.stdout, /"paths":\["notes\.txt"\]/);

    ok(shell, guard, p.work);
    assert.match(ok(shell, ready, p.work), /"reason":"ready"/);
    ok(shell, restore, p.work);
    assert.equal(
      fs.readFileSync(path.join(p.work, "notes.txt"), "utf8"),
      "another session\n",
    );
  });

  for (const stop of ["pause", "halt"]) {
    // A terminal HALT sends the branch out, which is its only copy until the PR opens; a pause does not.
    const sent = stop === "halt" ? 1 : 0;
    test(`[${shell}] openPr late: a ${stop} in the loop pushes ${sent} time(s), and the restored run is back at its loop step and still defers`, (t) => {
      // eager: a pause commit would push by setting, so only the late rule can hold it.
      const p = pipeline(t, "  openPr: late\n  pushRecordCommits: eager\n");
      const { bin } = ghStub(p.dir, "exit 1");
      const sh = (script) => {
        const r = run(shell, script, { cwd: p.work, bin });
        assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
        return r.stdout;
      };
      const refs = ".agents/skills/develop-task/references";
      const report = `${DIR}/task.1.implementation.1.x.md`;
      sh(step1(recordOpenPr));
      commitWork(p.work, 0);
      // A report that passes report-lint: the pause hook commits no report that fails it.
      write(p.work, report, readDoc(GREEN_REPORT));
      git(p.work, "add", "-A", DIR);
      git(p.work, "commit", "-q", "-m", "report");
      setLock(p.work, {
        current_step: 5,
        qa_phase: "5b",
        report_path: report,
      });
      const before = p.pushCount();

      if (stop === "pause") {
        sh(`bash ${refs}/develop-pipeline-on-precompact.sh </dev/null`);
        assert.equal(lock(p.work).paused.step, 5, "the pause was not recorded");
        assert.match(
          git(p.work, "log", "-1", "--format=%s"),
          /pipeline paused at step 5/,
          "the pause made no commit, so it never reached its push decision",
        );
      } else {
        sh(
          bind(taskHalt, {
            "{halt_reason}": "x",
            "{halt_step}": "5",
            "{task-directory}": DIR,
          }),
        );
      }
      assert.equal(p.pushCount() - before, sent, `the ${stop}'s own pushes`);
      sh(`bash ${refs}/advance-pipeline-lock.sh --restore ${DIR}`);

      const resumed = lock(p.work);
      assert.equal(resumed.paused, undefined);
      assert.equal(resumed.current_step, 5);
      assert.equal(resumed.qa_phase, "5b");
      assert.equal(resumed.open_pr, "late");
      assert.equal(resumed.pr_url, "");
      assert.match(sh(noPr), /NO_PR=yes/);
      commitWork(p.work, 1);
      sh(loopBlock(cyclePush));
      assert.equal(p.pushCount() - before, sent, "the resumed cycle pushed");
    });
  }

  test(`[${shell}] the bug close: early or develop-next finalise in the PR; an attended late run waits for the merge`, (t) => {
    const p = pipeline(t);
    const { bin } = ghStub(p.dir, prView('$(cat "$here/state")'));
    const state = (s) => fs.writeFileSync(path.join(p.dir, "state"), `${s}\n`);
    const answer = (mode, inPr) => {
      setLock(p.work, {
        open_pr: mode,
        pr_url: "https://forge.test/o/r/pull/1",
      });
      const r = run(shell, bind(bugClose, { "{finalise-in-pr}": inPr }), {
        cwd: p.work,
        bin,
      });
      assert.equal(r.status, 0, r.stderr);
      return r.stdout.match(/BUG_CLOSE=(\S+)/)[1];
    };
    state("OPEN");
    assert.equal(answer("early", "no"), "finalise");
    assert.equal(answer("late", "no"), "halt-ready-to-merge");
    assert.equal(answer("late", "yes"), "finalise");
    state("MERGED");
    assert.equal(answer("late", "no"), "finalise-post-merge");
    assert.equal(lock(p.work).push_hold, undefined);
    // Not open and not merged is never "ready to merge" (T394-C2-CR-6), and pushes nothing either.
    for (const [seen, want] of [
      ["CLOSED", "halt-pr-closed"],
      ["DECLINED", "halt-pr-closed"],
      ["", "halt-pr-unread"],
    ]) {
      state(seen);
      assert.equal(answer("late", "no"), want, `state '${seen}'`);
      assert.equal(lock(p.work).push_hold, want);
    }
    const down = ghStub(path.join(p.dir, "down"), "exit 1");
    setLock(p.work, {
      open_pr: "late",
      pr_url: "https://forge.test/o/r/pull/1",
    });
    const r = run(shell, bind(bugClose, { "{finalise-in-pr}": "no" }), {
      cwd: p.work,
      bin: down.bin,
    });
    assert.match(r.stdout, /BUG_CLOSE=halt-pr-unread/, r.stderr);
  });

  test(`[${shell}] /develop-batch refuses openPr late, naming the key`, (t) => {
    const late = pipeline(t, "  openPr: late\n");
    const r = run(shell, batchRefusal, { cwd: late.work });
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /pipeline\.openPr is late/);
    ok(shell, batchRefusal, pipeline(t).work);

    // A configuration that cannot be read is not `early` (T394-CR-7).
    const bad = run(shell, batchRefusal, {
      cwd: pipeline(t, "  openPr: sometimes\n").work,
    });
    assert.equal(bad.status, 1, bad.stdout);
    assert.match(bad.stdout, /could not be read/);
  });

  test(`[${shell}] the ready-to-merge HALT pushes nothing and keeps the report (T394-CR-5)`, (t) => {
    const p = pipeline(t);
    git(p.work, "push", "-q", "origin", "HEAD");
    commitWork(p.work, 1);
    const { bin } = ghStub(p.dir, prView("OPEN"));
    setLock(p.work, {
      skill: "develop-bug",
      tracker_step: "opened",
      open_pr: "late",
      current_step: 7,
      pr_url: "https://forge.test/o/r/pull/1",
      task_or_story_directory: "docs/bugs/bug.1.x",
    });
    write(p.work, "docs/bugs/bug.1.x/report.md", "uncommitted\n");
    const close = run(shell, bind(bugClose, { "{finalise-in-pr}": "no" }), {
      cwd: p.work,
      bin,
    });
    assert.match(close.stdout, /BUG_CLOSE=halt-ready-to-merge/, close.stderr);
    const before = p.pushCount();
    ok(
      shell,
      bind(haltBlock, {
        "{halt_reason}": "ready-to-merge",
        "{halt_step}": "7",
        "{bug-directory}": "docs/bugs/bug.1.x",
      }),
      p.work,
    );
    assert.equal(p.pushCount(), before, "the HALT pushed to the open PR");
    const snap = JSON.parse(
      fs.readFileSync(
        path.join(p.work, ".claude/state/develop-pipeline.last-halt.json"),
      ),
    );
    assert.equal(snap.halt_reason, "ready-to-merge");
  });

  test(`[${shell}] the post-merge close starts from the merged base, not the bugfix branch (T394-CR-6)`, (t) => {
    const p = pipeline(t);
    const { bin } = ghStub(p.dir, prView("MERGED"));
    setLock(p.work, { pr_url: "https://forge.test/o/r/pull/1" });
    // A run as it really stands: the report is tracked, the PR merged on the remote while the local
    // develop is stale, one record commit was never pushed, and the report has a later edit.
    const report = (text) => write(p.work, "docs/report.md", text);
    const commitReport = (text) => {
      report(text);
      git(p.work, "add", "docs/report.md");
      git(p.work, "commit", "-q", "-m", text.trim());
    };
    commitReport("in the PR\n");
    git(p.work, "push", "-q", "origin", "HEAD:develop");
    commitReport("held record commit\n");
    report("uncommitted\n");
    const r = run(
      shell,
      bind(ontoBase, { "{implementation-report-path}": "docs/report.md" }),
      { cwd: p.work, bin },
    );
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.equal(git(p.work, "branch", "--show-current").trim(), "develop");
    assert.equal(
      git(p.work, "rev-parse", "HEAD"),
      git(p.work, "rev-parse", "origin/develop"),
    );
    assert.equal(
      fs.readFileSync(path.join(p.work, "docs/report.md"), "utf8"),
      "uncommitted\n",
    );
  });

  test(`[${shell}] a readiness re-run after the loop still names the base merge (T394-CR-3)`, (t) => {
    const p = pipeline(t, "  openPr: late\n");
    ok(shell, step1(recordOpenPr), p.work);
    commitWork(p.work, 0);
    passGate(p.work);
    ok(shell, loopBlock(recordCarry), p.work);
    git(p.work, "checkout", "-q", "develop");
    write(p.work, "base-moved.txt", "moved\n");
    git(p.work, "add", "base-moved.txt");
    git(p.work, "commit", "-q", "-m", "base moved");
    git(p.work, "push", "-q", "origin", "develop");
    git(p.work, "checkout", "-q", "feature/x");
    const step = bind(readiness, {
      [SKILL_PH]: "develop-task",
      "{Q2_answer}": "develop",
    });
    const record = () =>
      JSON.parse(
        fs.readFileSync(path.join(p.work, ".claude/state/pr-readiness.json")),
      );
    ok(shell, step, p.work);
    ok(shell, loopBlock(recordCarry), p.work);
    ok(shell, step, p.work);
    assert.equal(record().merged, true, "the re-run forgot the merge");
  });

  // Each loop's review leaves its own record of the commit it judged: a gate, or for a bug run the
  // PASS record in the bug report, taken here from the template its document shows.
  const passBugRecord = (work) => {
    const sha = git(work, "rev-parse", "HEAD").trim();
    setLock(work, {
      skill: "develop-bug",
      task_or_story_id: "bug.1",
      task_or_story_directory: "docs/bugs/bug.1.x",
    });
    const entry = bugPassRecord.replace(
      /\{the full output of `git rev-parse HEAD`[^}]*\}/,
      sha,
    );
    assert.notEqual(entry, bugPassRecord, "no Verified head slot to fill");
    write(work, "docs/bugs/bug.1.x/bug.1.x.md", `# Bug\n\n${entry}`);
    git(work, "add", "-A", "docs/bugs");
    git(work, "commit", "-q", "-m", "verified");
  };
  for (const [who, pass, record] of [
    ["story/task", passGate, loopBlock(recordCarry)],
    ["bug", passBugRecord, bugRecordCarryOf("")],
  ]) {
    test(`[${shell}] the ${who} carry block clears what it staged, and nothing committed after (T394-C2-CR-2)`, (t) => {
      const p = pipeline(t, "  openPr: late\n");
      ok(shell, step1(recordOpenPr), p.work);
      commitWork(p.work, 0);
      pass(p.work);
      write(p.work, "docs/guide one.md", "carried fix\n");
      git(p.work, "add", "docs/guide one.md");
      ok(shell, record, p.work);
      git(p.work, "commit", "-q", "-m", "carry");
      const step = bind(readiness, {
        [SKILL_PH]: "develop-task",
        "{Q2_answer}": "develop",
      });
      ok(shell, step, p.work);

      commitWork(p.work, 9);
      // A second pass of the record block must not move the record onto the unread commit.
      ok(shell, record, p.work);
      const r = run(shell, step, { cwd: p.work });
      assert.equal(r.status, 1, r.stdout);
      assert.match(r.stdout, /"reason":"unreviewed-commits"/);
      assert.match(r.stdout, /src\/change-9\.js/);
    });
  }

  // The verify loop applies its non-blocking findings and stages nothing itself: its close block does.
  test(`[${shell}] a non-blocking fix applied on a passing bug verify needs no second verify (T394-C4-CR-1)`, (t) => {
    const p = pipeline(t, "  openPr: late\n");
    ok(shell, step1(recordOpenPr), p.work);
    commitWork(p.work, 0);
    passBugRecord(p.work);
    write(p.work, "src/change-0.js", "module.exports = 'tidied';\n");
    ok(shell, bugRecordCarryOf("src/change-0.js"), p.work);
    git(p.work, "commit", "-q", "-m", "close");
    const r = run(
      shell,
      bind(readiness, { [SKILL_PH]: "develop-bug", "{Q2_answer}": "develop" }),
      { cwd: p.work },
    );
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /"reason":"ready"/);
  });

  test(`[${shell}] the bug carry block halts on an unfilled path list`, (t) => {
    const p = pipeline(t, "  openPr: late\n");
    ok(shell, step1(recordOpenPr), p.work);
    passBugRecord(p.work);
    const r = run(shell, bugRecordCarry, { cwd: p.work });
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /HALT: the carried fixes were not recorded/);
  });
}

// `/create-pr` hands its scopes to `/commit-changes`, which stages `git add -- <scopes>`. After the
// readiness step a code directory among them would commit a file nothing checked.
test("no /create-pr invocation of Step 4 stages an untracked code file (T394-C4-CR-3)", (t) => {
  const calls = readDoc(STEP4)
    .split("\n")
    .filter((line) => line.startsWith("/create-pr --base "));
  assert.equal(calls.length, 2, "the story and the task invocation");
  for (const call of calls) {
    const scopes = [...call.matchAll(/--scope (\S+)/g)].map((m) =>
      m[1].replace("{work-item-dir}", DIR).replace(/\{code-dir-\d+\}/, "src"),
    );
    assert.ok(scopes.length > 0, "no scope at all stages the whole tree");
    const p = pipeline(t);
    commitWork(p.work, 0);
    write(p.work, `${DIR}/task.1.implementation.1.x.md`, "report\n");
    write(p.work, "src/unchecked.js", "module.exports = 0;\n");
    git(p.work, "add", "--", ...scopes);
    const staged = git(p.work, "diff", "--cached", "--name-only")
      .split("\n")
      .filter(Boolean);
    assert.deepEqual(staged, [`${DIR}/task.1.implementation.1.x.md`], call);
  }
});

test("the parser refuses a command whose quotes hold an escape (T394-C2-CR-8)", () => {
  const block = (v) => `pipeline:\n  prepareCommand: ${v}\n`;
  for (const v of [`"echo \\"a b\\""`, `'echo ''a b'''`, `"grep '\\\\.'"`]) {
    assert.throws(
      () => parsePipelineConfig(block(v)),
      /escape inside quotes/,
      v,
    );
  }
  for (const [v, want] of [
    [`'echo "a b"'`, `echo "a b"`],
    [`"echo 'a b'"`, `echo 'a b'`],
    [`printf 'a\\n'`, `printf 'a\\n'`],
    [`""`, ""],
    [`'' # none`, ""],
  ]) {
    assert.equal(parsePipelineConfig(block(v)).prepareCommand || "", want, v);
  }
});

test("every base read in the QA skills also reads the no-PR base (T394-C2-CR-7)", () => {
  for (const skill of ["qa-task", "qa-story"]) {
    const lines = readDoc(`skills/${skill}/SKILL.md`)
      .split("\n")
      .filter((l) => l.includes("--json baseRefName"));
    assert.ok(lines.length > 0, `${skill}: no base read found`);
    for (const l of lines) {
      assert.match(l, /\.claude\/state\/qa-pr-none-base/, `${skill}: ${l}`);
    }
  }
});

test("the pipeline block configuration.md shows is one the parser accepts (T394-CR-2)", () => {
  const block = readDoc("docs/reference/configuration.md").match(
    /^pipeline: #.*\n(?: {2}.*\n)+/m,
  );
  assert.ok(block, "no pipeline block in configuration.md");
  assert.match(block[0], /affectedTestCommand: ""/);
  const cfg = parsePipelineConfig(block[0]);
  assert.equal(cfg.openPr, "early");
  assert.ok(!cfg.prepareCommand && !cfg.affectedTestCommand, "no command");
});

test("/develop-next tells a bug run to finalise in the PR", () => {
  // The sentence is the input of the bug-close block above; the block's `yes` arm is proven there.
  assert.match(
    readDoc("skills/develop-next/SKILL.md"),
    /A bug item adds one sentence to the directive: "Finalise in the PR\."/,
  );
});
