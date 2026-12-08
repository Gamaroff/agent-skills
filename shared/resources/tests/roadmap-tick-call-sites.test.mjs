/**
 * Every roadmap tick site carries `developNext.roadmapChangeLog` (task.341).
 *
 * Two halves. The population half reads every fenced bash block of
 * develop-next's and develop-batch's SKILL.md and checks that each one that
 * runs `roadmap-tick.js`, a file-reading `tick-in-pr.js` command or a roadmap
 * tick commit passes the mode, with a floor on how many it found: a collector
 * that silently stops finding sites must not read as "every site is fine".
 * The behaviour half RUNS the Step 4 tick blocks that `tick-in-pr-blocks`
 * does not (the push arm's engine call and both skills' commit blocks) in a
 * temporary repository, and asserts what they did to it.
 *
 * Run via: node --test shared/resources/tests/roadmap-tick-call-sites.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const RES = resolve(HERE, "..");
const REPO_ROOT = resolve(RES, "..", "..");
const SKILLS = ["develop-next", "develop-batch"];
const SELECTOR = join(REPO_ROOT, "skills/develop-next/scripts/select-next.mjs");

const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.invalid",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.invalid",
  GIT_CONFIG_NOSYSTEM: "1",
  HOME: tmpdir(),
};
const git = (cwd, ...args) =>
  execFileSync("git", ["-c", "maintenance.auto=false", ...args], {
    cwd,
    env: GIT_ENV,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 256 * 1024 * 1024,
  }).trim();

/** Every fenced bash block of a skill, de-indented, with its skill name. */
function bashBlocks(skill) {
  const text = readFileSync(
    join(REPO_ROOT, "skills", skill, "SKILL.md"),
    "utf8",
  );
  return [...text.matchAll(/^( *)```bash\n([\s\S]*?)^ *```$/gm)].map((m) => ({
    skill,
    body: m[2]
      .split("\n")
      .map((l) => (l.startsWith(m[1]) ? l.slice(m[1].length) : l))
      .join("\n"),
  }));
}
const ALL = SKILLS.flatMap(bashBlocks);

/** The logical command starting at each line matching `re` (continuations joined). */
function commands(body, re) {
  const lines = body.split("\n");
  const out = [];
  lines.forEach((l, i) => {
    if (!re.test(l)) return;
    let cmd = l;
    for (
      let j = i;
      lines[j].trimEnd().endsWith("\\") && j + 1 < lines.length;
      j++
    )
      cmd += `\n${lines[j + 1]}`;
    out.push(cmd);
  });
  return out;
}

const ENGINE_RE = /roadmap-tick\.js"? --file/;
// The path prefix makes it an invocation, not a HALT message naming the script.
const TICK_IN_PR_RE = /\/tick-in-pr\.js"? (probe|needs-rebase|drop|refusal) /;
const COMMIT_RE = /git commit .*docs\(roadmap\): tick/;

test("population: every roadmap-tick.js call passes the mode array, bound from roadmapChangeLog (floor 3)", () => {
  const sites = ALL.flatMap((b) =>
    commands(b.body, ENGINE_RE).map((cmd) => ({ ...b, cmd })),
  );
  assert.ok(
    sites.length >= 3,
    `found ${sites.length} engine calls, expected at least 3`,
  );
  for (const s of sites) {
    assert.match(
      s.cmd,
      /"\$\{CL_ARGS\[@\]\}"/,
      `${s.skill}: ${s.cmd.split("\n")[0]}`,
    );
    assert.match(
      s.body,
      /CL="\{roadmapChangeLog\}"/,
      `${s.skill}: CL is not bound from {roadmapChangeLog}`,
    );
  }
});

test("population: every block that calls roadmap-tick.js binds CLT from roadmapChangeLogTable and passes it only with a path (task.348, floor 3; develop-batch's in-PR blocks since task.336, floor 2)", () => {
  const blocks = ALL.filter(
    (b) =>
      (b.skill === "develop-next" || b.skill === "develop-batch") &&
      /CL="\{roadmapChangeLog\}"/.test(b.body) &&
      ENGINE_RE.test(b.body),
  );
  const count = (skill) => blocks.filter((b) => b.skill === skill).length;
  assert.ok(
    count("develop-next") >= 3,
    `found ${count("develop-next")} develop-next engine blocks binding CL, expected at least 3`,
  );
  assert.ok(
    count("develop-batch") >= 2,
    `found ${count("develop-batch")} develop-batch engine blocks binding CL, expected at least 2`,
  );
  for (const b of blocks) {
    const first = b.body.split("\n")[0];
    assert.match(b.body, /CLT="\{roadmapChangeLogTable\}"/, first);
    assert.match(
      b.body,
      /\$CL\$CLT"? in \*'\{'\*\)/,
      `${first}: CLT not in the substitution guard`,
    );
    assert.match(
      b.body,
      /\[ -z "\$CLT" \] \|\| CL_ARGS\+=\(--change-log-table "\$CLT"\)/,
      `${first}: CLT never reaches CL_ARGS`,
    );
  }
});

test("population: every file-reading tick-in-pr.js call passes the log-file array (floor 4)", () => {
  const sites = ALL.flatMap((b) =>
    commands(b.body, TICK_IN_PR_RE).map((cmd) => ({ ...b, cmd })),
  );
  assert.ok(
    sites.length >= 4,
    `found ${sites.length} tick-in-pr.js calls, expected at least 4`,
  );
  for (const s of sites)
    assert.match(
      s.cmd,
      /"\$\{LF_ARGS\[@\]\}"/,
      `${s.skill}: ${s.cmd.split("\n")[0]}`,
    );
});

test("population: every roadmap tick commit stages the ADD array, which takes the log path (floor 3)", () => {
  const sites = ALL.filter((b) => COMMIT_RE.test(b.body));
  assert.ok(
    sites.length >= 3,
    `found ${sites.length} tick commit blocks, expected at least 3`,
  );
  for (const s of sites) {
    assert.match(
      s.body,
      /git add "\$\{ADD\[@\]\}"/,
      `${s.skill}: the tick commit does not stage ADD`,
    );
    assert.match(
      s.body,
      /ADD\+=\("(?:\$CL|<roadmapChangeLog>)"\)/,
      `${s.skill}: ADD never takes the log path`,
    );
  }
});

// ── Behaviour: the Step 4 blocks, run ────────────────────────────────────────

const ROADMAP = "docs/development/roadmap.md";
const HISTORY = "docs/development/roadmap-history.md";
const NO_LOG = [
  "# Roadmap",
  "",
  "## PHASE 1 — test",
  "",
  "- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md",
  "",
].join("\n");
const HISTORY_TEXT = [
  "# History",
  "",
  "## Change Log",
  "",
  "| Date | Change |",
  "| --- | --- |",
  "| 2026-01-01 | Moved here |",
  "",
].join("\n");

function repo(t) {
  const wt = mkdtempSync(join(tmpdir(), "roadmap-tick-sites-"));
  t.after(() =>
    rmSync(wt, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    }),
  );
  git(wt, "init", "-q", "-b", "develop");
  writeFileSync(join(wt, ".git/info/exclude"), "skills/\n.agents/\n.claude/\n");
  mkdirSync(join(wt, "skills/develop-next/scripts"), { recursive: true });
  symlinkSync(
    SELECTOR,
    join(wt, "skills/develop-next/scripts/select-next.mjs"),
  );
  for (const skill of SKILLS) {
    const refs = join(wt, ".agents/skills", skill, "references");
    mkdirSync(refs, { recursive: true });
    for (const f of readdirSync(RES).filter((n) => n.endsWith(".js")))
      copyFileSync(join(RES, f), join(refs, f));
    writeFileSync(join(refs, "push-policy.sh"), "echo defer\n");
  }
  mkdirSync(join(wt, "docs/development"), { recursive: true });
  mkdirSync(join(wt, ".claude/state"), { recursive: true });
  writeFileSync(join(wt, ROADMAP), NO_LOG);
  writeFileSync(join(wt, HISTORY), HISTORY_TEXT);
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "base");
  const sh = (block) => {
    const r = spawnSync("bash", ["-u", "-c", block], {
      cwd: wt,
      env: GIT_ENV,
      encoding: "utf8",
    });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  return { wt, sh, g: (...a) => git(wt, ...a) };
}

const ANGLE = (mode) => ({
  "<roadmapPath>": ROADMAP,
  "<roadmapChangeLog>": mode,
  "<id>": "T1",
  "<short summary>": "first thing",
  "<baseBranch>": "develop",
});
const subst = (body, map) =>
  Object.entries(map).reduce((s, [k, v]) => s.replaceAll(k, v), body);

const commitBlocks = () =>
  ALL.filter((b) => COMMIT_RE.test(b.body) && b.body.includes("<roadmapPath>"));

test("the Step 4 commit blocks, run: path mode commits the roadmap and the history file; none and unset commit the roadmap alone", (t) => {
  const blocks = commitBlocks();
  assert.equal(
    blocks.length,
    2,
    "develop-next Step 4 and develop-batch Step 3.5",
  );
  for (const b of blocks)
    for (const [mode, want] of [
      [HISTORY, [HISTORY, ROADMAP]],
      ["none", [ROADMAP]],
      ["", [ROADMAP]],
    ]) {
      const r = repo(t);
      writeFileSync(join(r.wt, ROADMAP), `${NO_LOG}x\n`);
      writeFileSync(join(r.wt, HISTORY), `${HISTORY_TEXT}x\n`);
      const out = r.sh(subst(b.body, ANGLE(mode)));
      assert.equal(
        out.code,
        0,
        `${b.skill} (${mode || "unset"}): ${out.out}${out.err}`,
      );
      assert.deepEqual(
        r.g("diff", "--name-only", "HEAD^", "HEAD").split("\n").sort(),
        want.sort(),
        `${b.skill} (${mode || "unset"})`,
      );
    }
});

test("the Step 4 push arm's engine block, run: a roadmap with no Change Log ticks under `none` and under a path; unset HALTs", (t) => {
  const arm = ALL.filter(
    (b) =>
      b.skill === "develop-next" &&
      /ROADMAP="\{roadmapPath\}"/.test(b.body) &&
      ENGINE_RE.test(b.body),
  );
  assert.equal(arm.length, 1, "exactly one push-arm engine block");
  const bind = (mode, table = "") =>
    subst(arm[0].body, {
      "{roadmapPath}": ROADMAP,
      "{id}": "T1",
      "{pr}": "7",
      "{prUrl}": "https://example.invalid/pr/7",
      "{detail}": "QA PASS 95/100",
      "{roadmapChangeLog}": mode,
      "{roadmapChangeLogTable}": table,
    });
  // task.348: the table number reaches the engine with a path, and is dropped with none.
  {
    const r = repo(t);
    writeFileSync(join(r.wt, ".claude/state/tick-change.md"), "Landed T1.\n");
    writeFileSync(join(r.wt, ".claude/state/tick-note.md"), "");
    const bad = r.sh(bind(HISTORY, "9"));
    assert.equal(bad.code, 1, `${bad.out}${bad.err}`);
    assert.match(bad.out, /"reason":"no-change-log"/);
    assert.match(bad.out, /table 9 does not exist/);
    // The block removes the tick files after a run.
    writeFileSync(join(r.wt, ".claude/state/tick-change.md"), "Landed T1.\n");
    writeFileSync(join(r.wt, ".claude/state/tick-note.md"), "");
    const good = r.sh(bind(HISTORY, "1"));
    assert.equal(good.code, 0, `${good.out}${good.err}`);
    assert.match(good.out, /"reason":"ticked"/);
    const r2 = repo(t);
    writeFileSync(join(r2.wt, ".claude/state/tick-change.md"), "Landed T1.\n");
    writeFileSync(join(r2.wt, ".claude/state/tick-note.md"), "");
    const none = r2.sh(bind("none", "1"));
    assert.equal(none.code, 0, `${none.out}${none.err}`);
    assert.match(none.out, /"reason":"ticked-no-log"/);
  }
  for (const [mode, code, reason] of [
    ["none", 0, "ticked-no-log"],
    [HISTORY, 0, "ticked"],
    ["", 1, "no-change-log"],
  ]) {
    const r = repo(t);
    writeFileSync(join(r.wt, ".claude/state/tick-change.md"), "Landed T1.\n");
    writeFileSync(join(r.wt, ".claude/state/tick-note.md"), "");
    const out = r.sh(bind(mode));
    assert.equal(out.code, code, `${mode || "unset"}: ${out.out}${out.err}`);
    assert.match(out.out, new RegExp(`"reason":"${reason}"`), mode || "unset");
    const roadmap = readFileSync(join(r.wt, ROADMAP), "utf8");
    if (code === 0) assert.match(roadmap, /- \[x\] \*\*T1\*\*/);
    else assert.equal(roadmap, NO_LOG);
    const hist = readFileSync(join(r.wt, HISTORY), "utf8");
    assert.equal(
      hist.includes("**T1 accepted + merged — PR #7**"),
      mode === HISTORY,
      mode || "unset",
    );
  }
});
