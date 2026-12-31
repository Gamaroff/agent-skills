/**
 * tick-in-pr.js (task.335) — the decisions behind `developNext.tickVia: in-task-pr`.
 *
 * Every test RUNS the CLI. The git side is real (a temporary repository, a bare
 * `origin`, and the real tick engines writing the tick); the forge is a fake `gh`
 * on PATH, as in tick-pr.test.mjs. None greps a SKILL.md.
 *
 * Run via: node --test shared/resources/tests/tick-in-pr.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { neverRan, spawnBudget } from "../spawn-budget.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const RES = resolve(HERE, "..");
const REPO_ROOT = resolve(RES, "..", "..");
const CLI = join(RES, "tick-in-pr.js");
const ROADMAP_TICK = join(RES, "roadmap-tick.js");
const REGISTRY_TICK = join(RES, "registry-tick.js");
const SELECTOR = join(
  REPO_ROOT,
  "skills",
  "develop-next",
  "scripts",
  "select-next.mjs",
);
const BUDGET = spawnBudget("TICK_IN_PR");
const ITEM_BRANCH = "feature/task.1.x";
const ROADMAP = "docs/development/roadmap.md";
const REGISTRY = "docs/tasks/task-registry.md";

const GIT_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
delete GIT_ENV.VCS;
const git = (cwd, ...args) =>
  execFileSync(
    "git",
    ["-c", "maintenance.auto=false", "-c", "gc.auto=0", ...args],
    {
      cwd,
      env: GIT_ENV,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 256 * 1024 * 1024,
    },
  ).trim();

const ROADMAP_TEXT = (changeLogHeader = "| Date | Change |") =>
  [
    "# Roadmap",
    "",
    "## PHASE 1 — test",
    "",
    "- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md",
    "- [ ] **T2** Second thing · deps: none · /develop-task docs/tasks/task.2.y/task.2.y.md",
    "",
    "## Change Log",
    "",
    changeLogHeader,
    changeLogHeader.replace(/[^|]+/g, " --- "),
    changeLogHeader.includes("Version")
      ? "| 2026-01-01 | 1.0 | Roadmap created |"
      : "| 2026-01-01 | Roadmap created |",
    "",
  ].join("\n");

const REGISTRY_TEXT = [
  "# Task Registry",
  "",
  "**Next Available Task Number:** **3**",
  "",
  "| #  | Title | Status | Category | Priority | Created | Issue | Depends on |",
  "|----|-------|--------|----------|----------|---------|-------|------------|",
  "| 1 | [T1](task.1.x/task.1.x.md) | accepted | infrastructure | Medium | 2026-01-01 | — | — |",
  "| 2 | [T2](task.2.y/task.2.y.md) | ready-for-development | infrastructure | Medium | 2026-01-01 | — | — |",
  "",
].join("\n");

/**
 * A repository shaped like a consumer: a roadmap, a task registry, a symlinked
 * selector (excluded, never committed), a bare `origin` on `develop`, and an
 * item branch pushed with one commit of its own.
 */
function fixture(t, { changeLogHeader } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tick-in-pr-"));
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
  const bin = join(dir, "bin");
  mkdirSync(bin);
  git(dir, "init", "-q", "--bare", "-b", "develop", up);
  git(dir, "init", "-q", "-b", "develop", wt);
  git(wt, "remote", "add", "origin", up);
  mkdirSync(join(wt, "skills", "develop-next", "scripts"), { recursive: true });
  symlinkSync(
    SELECTOR,
    join(wt, "skills/develop-next/scripts/select-next.mjs"),
  );
  writeFileSync(join(wt, ".git", "info", "exclude"), "skills/\n");
  mkdirSync(join(wt, "docs", "development"), { recursive: true });
  mkdirSync(join(wt, "docs", "tasks", "task.1.x"), { recursive: true });
  writeFileSync(join(wt, ROADMAP), ROADMAP_TEXT(changeLogHeader));
  writeFileSync(join(wt, REGISTRY), REGISTRY_TEXT);
  writeFileSync(
    join(wt, "docs/tasks/task.1.x/task.1.x.md"),
    "---\ntype: task\nstatus: accepted\n---\n# T1\n",
  );
  writeFileSync(join(wt, "other.txt"), "base\n");
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "base");
  git(wt, "push", "-q", "-u", "origin", "develop");
  git(wt, "checkout", "-q", "-b", ITEM_BRANCH);
  writeFileSync(join(wt, "work.txt"), "the item's work\n");
  git(wt, "add", "work.txt");
  git(wt, "commit", "-q", "-m", "work");
  git(wt, "push", "-q", "-u", "origin", ITEM_BRANCH);

  // A fake `gh`: `pr view … mergeStateStatus` prints the state file, or exits 1
  // when the state file holds FAIL.
  const state = join(dir, "merge-state");
  writeFileSync(state, "CLEAN\n");
  writeFileSync(
    join(bin, "gh"),
    `#!/bin/sh
s="$(cat "${state}")"
case "$*" in
  *mergeStateStatus*) [ "$s" = FAIL ] && { echo "gh: boom" >&2; exit 1; }; echo "$s" ;;
  *) exit 3 ;;
esac
`,
  );
  chmodSync(join(bin, "gh"), 0o755);
  const env = { ...GIT_ENV, PATH: `${bin}:${process.env.PATH}` };

  const cli = (args, extraEnv = {}) => {
    let r;
    for (let i = 0; i <= BUDGET.retries; i += 1) {
      r = spawnSync(process.execPath, [CLI, ...args, "--json"], {
        cwd: wt,
        env: { ...env, ...extraEnv },
        encoding: "utf8",
        timeout: BUDGET.timeoutMs,
      });
      if (!neverRan(r)) break;
    }
    let out = null;
    try {
      out = JSON.parse(r.stdout);
    } catch (_) {}
    return { code: r.status, out, err: r.stderr };
  };
  const node = (script, args) =>
    execFileSync(process.execPath, [script, ...args], {
      cwd: wt,
      env: GIT_ENV,
      encoding: "utf8",
    });
  /** Tick T1 for `pr` on the current branch with the real engine, and commit it. */
  const tickRoadmap = (pr = 7, wording = "accepted") => {
    writeFileSync(join(dir, "change.md"), "Landed T1.\n");
    node(ROADMAP_TICK, [
      "--file",
      ROADMAP,
      "--item",
      "T1",
      "--pr",
      String(pr),
      "--pr-url",
      `https://example.invalid/pr/${pr}`,
      "--change-file",
      join(dir, "change.md"),
      "--date",
      "2026-02-01",
      "--wording",
      wording,
      "--json",
    ]);
    git(wt, "add", ROADMAP);
    git(wt, "commit", "-q", "-m", `tick T1 (PR #${pr})`);
    return git(wt, "rev-parse", "HEAD");
  };
  /** Advance `develop` on origin from a scratch clone, as another PR's merge would. */
  const advanceBase = (mutate, msg = "base moves") => {
    const other = join(dir, `other-${Math.random().toString(36).slice(2)}`);
    git(dir, "clone", "-q", "-b", "develop", up, other);
    mkdirSync(join(other, "skills", "develop-next", "scripts"), {
      recursive: true,
    });
    symlinkSync(
      SELECTOR,
      join(other, "skills/develop-next/scripts/select-next.mjs"),
    );
    writeFileSync(join(other, ".git", "info", "exclude"), "skills/\n");
    mutate(other);
    git(other, "add", "-A");
    git(other, "commit", "-q", "-m", msg);
    git(other, "push", "-q", "origin", "develop");
  };
  return {
    dir,
    up,
    wt,
    state,
    cli,
    git: (...a) => git(wt, ...a),
    node,
    tickRoadmap,
    advanceBase,
  };
}

const probeArgs = (source = "roadmap", pr = 7, file = ROADMAP, item = "T1") => [
  "probe",
  "--branch",
  ITEM_BRANCH,
  "--source",
  source,
  "--file",
  file,
  "--item",
  item,
  "--pr",
  String(pr),
];

// ── route ────────────────────────────────────────────────────────────────────

test("route: in-task-pr on the base → in-task-pr for either skill (develop-batch since task.336); an epic-integration PR → pr with its why; push and pr pass through; a bad value or a missing base exits 2", (t) => {
  const f = fixture(t);
  const route = (via, skill, prBase = "develop", base = "develop") =>
    f.cli([
      "route",
      "--tick-via",
      via,
      "--skill",
      skill,
      "--pr-base",
      prBase,
      "--base",
      base,
    ]);
  let r = route("in-task-pr", "develop-next");
  assert.equal(r.code, 0);
  assert.deepEqual([r.out.reason, r.out.why], ["in-task-pr", undefined]);
  r = route("in-task-pr", "develop-next", "epic/1.2.x");
  assert.deepEqual(
    [r.code, r.out.reason, r.out.why],
    [0, "pr", "epic-integration"],
  );
  // task.336: develop-batch ticks inside the item PR too, under the same
  // epic-integration fallback (a batch PR targets the base, bug.18).
  r = route("in-task-pr", "develop-batch");
  assert.deepEqual(
    [r.code, r.out.reason, r.out.why],
    [0, "in-task-pr", undefined],
  );
  r = route("in-task-pr", "develop-batch", "epic/1.2.x");
  assert.deepEqual(
    [r.code, r.out.reason, r.out.why],
    [0, "pr", "epic-integration"],
  );
  assert.equal(route("push", "develop-next").out.reason, "push");
  assert.equal(route("pr", "develop-next").out.reason, "pr");
  for (const bad of [
    ["route", "--tick-via", "bogus", "--skill", "develop-next"],
    [
      "route",
      "--tick-via",
      "in-task-pr",
      "--skill",
      "develop-other",
      "--pr-base",
      "develop",
      "--base",
      "develop",
    ],
    ["route", "--tick-via", "in-task-pr", "--skill", "develop-next"],
    ["route", "--tick-via", "in-task-pr", "--skill", "develop-batch"],
    ["nonsense"],
  ]) {
    const u = f.cli(bad);
    assert.equal(u.code, 2, bad.join(" "));
    assert.equal(u.out.reason, "usage");
  }
});

// ── ref names (task.344) ─────────────────────────────────────────────────────

test("ref names: a --base or --branch that is not a branch name exits 2 before any git call, and writes no ref (task.344)", (t) => {
  const f = fixture(t);
  // `-m` and the two refspecs pass the generic `/^--/` "needs a value" guard,
  // so they hold the new check on their own (obs #154).
  const BAD = [
    "develop:refs/heads/main",
    "+develop:refs/heads/main",
    "-m",
    "a..b",
    "foo.lock",
    "a b",
    "@{-1}",
  ];
  for (const v of BAD) {
    for (const [flag, args] of [
      ["--base", ["needs-rebase", "--base", v, "--file", ROADMAP]],
      ["--base", ["refusal", "--pr", "7", "--base", v, "--file", ROADMAP]],
      [
        "--branch",
        probeArgs().map((a, i, all) => (all[i - 1] === "--branch" ? v : a)),
      ],
    ]) {
      const r = f.cli(args);
      const what = `${args[0]} ${flag} ${JSON.stringify(v)}`;
      assert.equal(r.code, 2, what);
      assert.equal(r.out.reason, "ref-name-refused", what);
      assert.match(r.out.message, /must be a branch name/, what);
      assert.ok(r.out.message.startsWith(flag), `${what}: names the flag`);
    }
  }
  // The behaviour the guard exists for: a refspec fetch must not write a ref.
  assert.throws(
    () => f.git("rev-parse", "-q", "--verify", "refs/heads/main"),
    undefined,
    "refs/heads/main must not exist after the refspec runs",
  );

  // Controls: a slash name and a dotted version name are still accepted as
  // --base (through route, which touches no git), and the fixture's own
  // `feature/task.1.x` as --branch (probe answers none, exit 0).
  for (const ok of ["epic/1.2.x", "hotfix/v0.73.1"]) {
    const r = f.cli([
      "route",
      "--tick-via",
      "in-task-pr",
      "--skill",
      "develop-next",
      "--pr-base",
      "develop",
      "--base",
      ok,
    ]);
    assert.equal(r.code, 0, ok);
  }
  assert.equal(f.cli(probeArgs()).code, 0, ITEM_BRANCH);
});

test("ref names: a git-valid name isRefName declines answers ref-name-refused and names the accepted set (task.353)", async (t) => {
  const f = fixture(t);
  const { createRequire } = await import("node:module");
  // Imported, not restated: the assertion follows the constant.
  const { REF_NAME_RULE } = createRequire(import.meta.url)(
    join(RES, "pipeline-answers.js"),
  );
  assert.ok(REF_NAME_RULE && REF_NAME_RULE.length > 0, "the rule text exists");
  // git check-ref-format --branch accepts every one of these; isRefName does not.
  const NARROWED = ["fix/a+b", "feat/x@y", "feat/ä", "topic/c++", "a=b"];
  for (const v of NARROWED) {
    for (const [flag, args] of [
      ["--base", ["needs-rebase", "--base", v, "--file", ROADMAP]],
      ["--base", ["refusal", "--pr", "7", "--base", v, "--file", ROADMAP]],
      [
        "--branch",
        probeArgs().map((a, i, all) => (all[i - 1] === "--branch" ? v : a)),
      ],
    ]) {
      const r = f.cli(args);
      const what = `${args[0]} ${flag} ${JSON.stringify(v)}`;
      assert.equal(r.code, 2, what);
      assert.equal(r.out.reason, "ref-name-refused", what);
      // endsWith, not includes: the message ends with the whole rule, so a copy
      // that only starts like it does not pass.
      assert.ok(
        r.out.message.endsWith(`: ${REF_NAME_RULE}`),
        `${what}: names the set`,
      );
      assert.ok(r.out.message.startsWith(flag), `${what}: names the flag`);
    }
  }
  // Control: a generic malformed call is still a usage error, not a refused name.
  const u = f.cli(["probe", "--bogus"]);
  assert.equal(u.code, 2);
  assert.equal(u.out.reason, "usage");
});

// ── probe ────────────────────────────────────────────────────────────────────

test("probe: no tick on the item branch → none (exit 0)", (t) => {
  const f = fixture(t);
  const r = f.cli(probeArgs());
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out.reason, "none");
});

test("probe: the tick committed and pushed → on-branch with its SHA", (t) => {
  const f = fixture(t);
  const sha = f.tickRoadmap();
  f.git("push", "-q", "origin", ITEM_BRANCH);
  const r = f.cli(probeArgs());
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out.reason, "on-branch");
  assert.equal(r.out.sha, sha);
});

test("probe: a `merged`-wording tick is recognised too (one recogniser for both wordings)", (t) => {
  const f = fixture(t);
  const sha = f.tickRoadmap(7, "merged");
  f.git("push", "-q", "origin", ITEM_BRANCH);
  assert.equal(f.cli(probeArgs()).out.sha, sha);
});

test("probe: the tick committed, not pushed → on-branch-unpushed with its SHA", (t) => {
  const f = fixture(t);
  const sha = f.tickRoadmap();
  const r = f.cli(probeArgs());
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out.reason, "on-branch-unpushed");
  assert.equal(r.out.sha, sha);
});

test("probe: the roadmap edited but not committed → uncommitted (exit 1)", (t) => {
  const f = fixture(t);
  writeFileSync(
    join(f.wt, ROADMAP),
    `${readFileSync(join(f.wt, ROADMAP), "utf8")}x\n`,
  );
  const r = f.cli(probeArgs());
  assert.equal(r.code, 1);
  assert.equal(r.out.reason, "uncommitted");
});

test("probe: an unreachable origin → unknown, never none (calibrated: the same branch answers none with origin reachable)", (t) => {
  const f = fixture(t);
  assert.equal(f.cli(probeArgs()).out.reason, "none", "calibration");
  f.git("remote", "set-url", "origin", join(f.dir, "missing.git"));
  const r = f.cli(probeArgs());
  assert.equal(r.code, 1);
  assert.equal(r.out.reason, "unknown");
});

test("probe: a tick buried under a later commit → unknown (exit 1)", (t) => {
  const f = fixture(t);
  f.tickRoadmap();
  writeFileSync(join(f.wt, "work.txt"), "more\n");
  f.git("commit", "-q", "-am", "on top");
  f.git("push", "-q", "origin", ITEM_BRANCH);
  const r = f.cli(probeArgs());
  assert.equal(r.code, 1);
  assert.equal(r.out.reason, "unknown");
  assert.match(r.out.detail, /not the branch tip/);
});

test("probe: a tick for another PR is not this PR's tick → none", (t) => {
  const f = fixture(t);
  f.tickRoadmap(8);
  f.git("push", "-q", "origin", ITEM_BRANCH);
  assert.equal(f.cli(probeArgs("roadmap", 7)).out.reason, "none");
  assert.equal(f.cli(probeArgs("roadmap", 8)).out.reason, "on-branch");
});

test("probe, registry arm: a row noting `PR #N accepted` or `PR #N merged` → on-branch; a row naming another PR → none", (t) => {
  for (const wording of ["accepted", "merged"]) {
    const f = fixture(t);
    f.node(REGISTRY_TICK, [
      "--annotate",
      "--file",
      "docs/tasks/task.1.x/task.1.x.md",
      "--pr",
      "7",
      "--wording",
      wording,
      "--json",
    ]);
    assert.match(
      readFileSync(join(f.wt, REGISTRY), "utf8"),
      new RegExp(`PR #7 ${wording}`),
    );
    f.git("add", REGISTRY);
    f.git("commit", "-q", "-m", "annotate");
    f.git("push", "-q", "origin", ITEM_BRANCH);
    const sha = f.git("rev-parse", "HEAD");
    const r = f.cli(probeArgs("task-registry", 7, REGISTRY, "task.1"));
    assert.equal(r.out.reason, "on-branch", wording);
    assert.equal(r.out.sha, sha);
    assert.equal(
      f.cli(probeArgs("task-registry", 77, REGISTRY, "task.1")).out.reason,
      "none",
    );
  }
});

test("probe, registry arm: a row noting two PRs is ticked for each, and not for a third (task.346, T335-CR-204)", (t) => {
  const f = fixture(t);
  for (const pr of ["10", "20"]) {
    f.node(REGISTRY_TICK, [
      "--annotate",
      "--file",
      "docs/tasks/task.1.x/task.1.x.md",
      "--pr",
      pr,
      "--wording",
      "accepted",
      "--json",
    ]);
  }
  assert.match(
    readFileSync(join(f.wt, REGISTRY), "utf8"),
    /PR #10 accepted · PR #20 accepted/,
  );
  f.git("add", REGISTRY);
  f.git("commit", "-q", "-m", "annotate twice");
  f.git("push", "-q", "origin", ITEM_BRANCH);
  const sha = f.git("rev-parse", "HEAD");
  for (const pr of [10, 20]) {
    const r = f.cli(probeArgs("task-registry", pr, REGISTRY, "task.1"));
    assert.equal(r.out.reason, "on-branch", `PR ${pr}`);
    assert.equal(r.out.sha, sha);
  }
  assert.equal(
    f.cli(probeArgs("task-registry", 77, REGISTRY, "task.1")).out.reason,
    "none",
  );
});

test("hasTick, registry arm: reads every note through mergedPrNotes; an older selector with only mergedPrNote keeps the first-note read and does not throw (task.346)", async () => {
  const { createRequire } = await import("node:module");
  const { hasTick } = createRequire(import.meta.url)(CLI);
  const real = await import(pathToFileURL(SELECTOR).href);
  const raw = "| 1 | x | PR #10 merged · PR #20 merged |";
  const stubParse = {
    parseRegistry: () => ({ rows: [{ n: 1, raw }] }),
  };
  const full = {
    ...stubParse,
    mergedPrNote: real.mergedPrNote,
    mergedPrNotes: real.mergedPrNotes,
  };
  const old = { ...stubParse, mergedPrNote: real.mergedPrNote };
  const ask = (selector, pr, item = "task.1") =>
    hasTick("ignored", { source: "task-registry", item, pr }, selector);
  // pr arrives from parseArgs as a string.
  assert.equal(ask(full, "20"), true, "second note, full selector");
  assert.equal(ask(full, "10"), true, "first note, full selector");
  assert.equal(ask(full, "77"), false, "a PR the row does not name");
  assert.equal(ask(full, "2"), false, "a prefix of 20 is not PR 20");
  assert.equal(ask(full, "20", "task.2"), false, "another task's row");
  assert.equal(ask(old, "10"), true, "older selector: first note still read");
  assert.equal(
    ask(old, "20"),
    false,
    "older selector: today's first-note read",
  );
});

// ── needs-rebase ─────────────────────────────────────────────────────────────

test("needs-rebase: the base moved only elsewhere → fresh; the base changed the roadmap → stale", (t) => {
  const f = fixture(t);
  const nr = () =>
    f.cli(["needs-rebase", "--base", "develop", "--file", ROADMAP]);
  assert.equal(nr().out.reason, "fresh", "nothing moved");
  f.advanceBase((o) => writeFileSync(join(o, "other.txt"), "moved\n"));
  const moved = nr();
  assert.equal(moved.code, 0);
  assert.equal(moved.out.reason, "fresh", "moved elsewhere only");
  f.advanceBase((o) =>
    writeFileSync(
      join(o, ROADMAP),
      `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
    ),
  );
  const stale = nr();
  assert.equal(stale.code, 0);
  assert.equal(stale.out.reason, "stale");
});

test("needs-rebase: an unreachable origin → unknown (exit 1), never fresh", (t) => {
  const f = fixture(t);
  f.git("remote", "set-url", "origin", join(f.dir, "missing.git"));
  const r = f.cli(["needs-rebase", "--base", "develop", "--file", ROADMAP]);
  assert.equal(r.code, 1);
  assert.equal(r.out.reason, "unknown");
});

// ── drop ─────────────────────────────────────────────────────────────────────

test("drop: the tick commit at HEAD, touching only the file → dropped, HEAD at its parent", (t) => {
  const f = fixture(t);
  const parent = f.git("rev-parse", "HEAD");
  const sha = f.tickRoadmap();
  const r = f.cli(["drop", "--commit", sha, "--file", ROADMAP]);
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out.reason, "dropped");
  assert.equal(f.git("rev-parse", "HEAD"), parent);
});

test("drop: refuses when HEAD is not the given commit, nothing moved", (t) => {
  const f = fixture(t);
  const sha = f.tickRoadmap();
  writeFileSync(join(f.wt, "work.txt"), "more\n");
  f.git("commit", "-q", "-am", "on top");
  const head = f.git("rev-parse", "HEAD");
  const r = f.cli(["drop", "--commit", sha, "--file", ROADMAP]);
  assert.equal(r.code, 1);
  assert.deepEqual([r.out.reason, r.out.why], ["refused", "not-head"]);
  assert.equal(f.git("rev-parse", "HEAD"), head);
});

test("drop: refuses a commit that touches more than the file, nothing moved", (t) => {
  const f = fixture(t);
  writeFileSync(
    join(f.wt, ROADMAP),
    `${readFileSync(join(f.wt, ROADMAP), "utf8")}x\n`,
  );
  writeFileSync(join(f.wt, "work.txt"), "also\n");
  f.git("commit", "-q", "-am", "tick plus work");
  const head = f.git("rev-parse", "HEAD");
  const r = f.cli(["drop", "--commit", head, "--file", ROADMAP]);
  assert.equal(r.code, 1);
  assert.deepEqual([r.out.reason, r.out.why], ["refused", "not-tick-only"]);
  assert.equal(f.git("rev-parse", "HEAD"), head);
});

test("drop: refuses on a dirty tracked tree, which a hard reset would discard", (t) => {
  const f = fixture(t);
  const sha = f.tickRoadmap();
  writeFileSync(join(f.wt, "work.txt"), "uncommitted\n");
  const r = f.cli(["drop", "--commit", sha, "--file", ROADMAP]);
  assert.equal(r.code, 1);
  assert.deepEqual([r.out.reason, r.out.why], ["refused", "dirty"]);
  assert.equal(readFileSync(join(f.wt, "work.txt"), "utf8"), "uncommitted\n");
  assert.equal(f.git("rev-parse", "HEAD"), sha);
});

// ── refusal ──────────────────────────────────────────────────────────────────

test("refusal (GitHub): DIRTY and BEHIND → retick only when the base changed the roadmap; BLOCKED → wait; UNKNOWN → halt; a failed gh read → halt, never retick", (t) => {
  const f = fixture(t);
  const refusal = () =>
    f.cli(["refusal", "--pr", "7", "--base", "develop", "--file", ROADMAP], {
      VCS: "github",
    });
  const answers = (rows) => {
    for (const [state, reason, code, why] of rows) {
      writeFileSync(f.state, `${state}\n`);
      const r = refusal();
      assert.equal(r.out.reason, reason, state);
      assert.equal(r.code, code, state);
      if (why) assert.equal(r.out.why, why, state);
    }
  };
  // The base moved only in another file: DIRTY or BEHIND is not about the tick (task.335 DoD #12).
  f.advanceBase((o) => writeFileSync(join(o, "other.txt"), "moved\n"));
  answers([
    ["DIRTY", "halt", 1, "not-the-tick"],
    ["BEHIND", "halt", 1, "not-the-tick"],
    ["BLOCKED", "wait", 0],
    ["UNKNOWN", "halt", 1, "unrecognised-merge-state"],
    ["CLEAN", "halt", 1],
    ["FAIL", "halt", 1, "unread"],
  ]);
  // The base changed the roadmap: now, and only now, a re-tick.
  f.advanceBase((o) =>
    writeFileSync(
      join(o, ROADMAP),
      `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
    ),
  );
  answers([
    ["DIRTY", "retick", 0],
    ["BEHIND", "retick", 0],
  ]);
});

test("refusal (GitHub): an unread base is a halt, never a retick; BLOCKED and an unknown state read no git", (t) => {
  const f = fixture(t);
  f.git("remote", "set-url", "origin", join(f.dir, "no-such-origin.git"));
  const refusal = (state) => {
    writeFileSync(f.state, `${state}\n`);
    return f.cli(
      ["refusal", "--pr", "7", "--base", "develop", "--file", ROADMAP],
      {
        VCS: "github",
      },
    );
  };
  for (const state of ["DIRTY", "BEHIND"]) {
    const r = refusal(state);
    assert.deepEqual(
      [r.code, r.out.reason, r.out.why],
      [1, "halt", "unread"],
      state,
    );
  }
  // With no origin to fetch, any git read would fail: these answers prove none was made.
  assert.deepEqual(
    [refusal("BLOCKED").out.reason, refusal("BLOCKED").code],
    ["wait", 0],
  );
  const u = refusal("UNKNOWN");
  assert.deepEqual([u.code, u.out.why], [1, "unrecognised-merge-state"]);
});

test("refusal (Bitbucket): the base changed the roadmap → retick; the base moved only elsewhere → halt", (t) => {
  const f = fixture(t);
  writeFileSync(f.state, "FAIL\n"); // the GitHub read must not be consulted
  const refusal = () =>
    f.cli(["refusal", "--pr", "7", "--base", "develop", "--file", ROADMAP], {
      VCS: "bitbucket",
    });
  f.advanceBase((o) => writeFileSync(join(o, "other.txt"), "moved\n"));
  let r = refusal();
  assert.deepEqual(
    [r.code, r.out.reason, r.out.why],
    [1, "halt", "not-the-tick"],
  );
  f.advanceBase((o) =>
    writeFileSync(
      join(o, ROADMAP),
      `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
    ),
  );
  r = refusal();
  assert.deepEqual([r.code, r.out.reason], [0, "retick"]);
});

// ── the Step 3 sequence, end to end ──────────────────────────────────────────

const changeLogRows = (text) =>
  text.split("\n").filter((l) => /^\| 20\d\d-/.test(l) && l.includes("T1"));

/** Merge the item branch into develop on origin, as the forge's merge would. */
function forgeMerge(f) {
  f.git("push", "-q", "origin", ITEM_BRANCH);
  f.git("fetch", "-q", "origin", "develop");
  f.git("checkout", "-q", "develop");
  f.git("reset", "-q", "--hard", "origin/develop");
  f.git("merge", "-q", "--no-ff", "-m", "merge", ITEM_BRANCH);
  f.git("push", "-q", "origin", "develop");
  return readFileSync(join(f.wt, ROADMAP), "utf8");
}

test("resume after the tick commit: probe answers on-branch, no second tick is written, the base ends with one row", (t) => {
  const f = fixture(t);
  f.tickRoadmap();
  f.git("push", "-q", "origin", ITEM_BRANCH);
  // The resumed run asks before it writes.
  const p = f.cli(probeArgs());
  assert.equal(p.out.reason, "on-branch");
  const base = forgeMerge(f);
  assert.equal(changeLogRows(base).length, 1);
  // The `pr` fallback's `merged`-wording call reads the arrived tick as done.
  writeFileSync(join(f.dir, "change.md"), "Landed T1.\n");
  const again = JSON.parse(
    f.node(ROADMAP_TICK, [
      "--file",
      ROADMAP,
      "--item",
      "T1",
      "--pr",
      "7",
      "--pr-url",
      "https://example.invalid/pr/7",
      "--change-file",
      join(f.dir, "change.md"),
      "--json",
    ]),
  );
  assert.equal(again.reason, "already");
  assert.equal(readFileSync(join(f.wt, ROADMAP), "utf8"), base);
});

for (const [label, header] of [
  ["a Version column", "| Date | Version | Change |"],
  [
    "no Version column (this repository's shape; the obs #176 control)",
    "| Date | Change |",
  ],
]) {
  test(`two concurrent item PRs, ${label}: B's tick goes stale, is dropped, rebased and re-ticked; the base ends with one row each`, (t) => {
    const f = fixture(t, { changeLogHeader: header });
    // A: another item ticks T2 on its own branch and merges first.
    f.advanceBase((o) => {
      writeFileSync(join(o, "change.md"), "Landed T2.\n");
      execFileSync(
        process.execPath,
        [
          ROADMAP_TICK,
          "--file",
          ROADMAP,
          "--item",
          "T2",
          "--pr",
          "6",
          "--pr-url",
          "https://example.invalid/pr/6",
          "--change-file",
          join(o, "change.md"),
          "--date",
          "2026-02-01",
          "--wording",
          "accepted",
          "--json",
        ],
        { cwd: o, env: GIT_ENV },
      );
      rmSync(join(o, "change.md"));
    }, "A: tick T2");
    // B ticked before A merged.
    const sha = f.tickRoadmap(7);
    f.git("push", "-q", "origin", ITEM_BRANCH);
    // B's merge is refused; the engine says what to do.
    writeFileSync(f.state, "DIRTY\n");
    const ref = f.cli(
      ["refusal", "--pr", "7", "--base", "develop", "--file", ROADMAP],
      { VCS: "github" },
    );
    assert.equal(ref.out.reason, "retick");
    assert.equal(
      f.cli(["needs-rebase", "--base", "develop", "--file", ROADMAP]).out
        .reason,
      "stale",
    );
    assert.equal(
      f.cli(["drop", "--commit", sha, "--file", ROADMAP]).out.reason,
      "dropped",
    );
    f.git("rebase", "-q", "origin/develop");
    // A crash here resumes into a probe that sees the old tick still on origin
    // and a local branch that has moved off it: never `none` (which would tick
    // again over the pushed tick), but `unknown`, a HALT for the owner.
    assert.equal(
      f.cli(probeArgs()).out.reason,
      "unknown",
      "dropped locally, still on origin",
    );
    f.tickRoadmap(7);
    f.git("push", "-q", "--force-with-lease", "origin", ITEM_BRANCH);
    assert.equal(f.cli(probeArgs()).out.reason, "on-branch");
    const base = forgeMerge(f);
    const rows = base.split("\n").filter((l) => /^\| 20\d\d-02-01/.test(l));
    assert.equal(rows.length, 2, `one row per item:\n${rows.join("\n")}`);
    assert.equal(
      rows.filter((l) => l.includes("**T1 accepted, PR #7**")).length,
      1,
    );
    assert.equal(
      rows.filter((l) => l.includes("**T2 accepted, PR #6**")).length,
      1,
    );
    if (header.includes("Version")) {
      const versions = rows.map((l) => l.split("|")[2].trim());
      assert.deepEqual(versions, ["1.1", "1.2"], "consecutive, no duplicate");
    }
  });
}

test("registry arm, end to end: the `PR #N accepted` note merged into the base is passed over by the selector", async (t) => {
  const f = fixture(t);
  f.node(REGISTRY_TICK, [
    "--annotate",
    "--file",
    "docs/tasks/task.1.x/task.1.x.md",
    "--pr",
    "7",
    "--wording",
    "accepted",
    "--json",
  ]);
  f.git("add", REGISTRY);
  f.git("commit", "-q", "-m", "annotate");
  forgeMerge(f);
  // The base's registry, read by the selector's own frontier. The document is
  // read as in-progress, so only the note keeps T1 from re-selection.
  const { registryFrontier } = await import(pathToFileURL(SELECTOR).href);
  const fr = registryFrontier({
    taskRegistry: {
      path: REGISTRY,
      text: f.git("show", `origin/develop:${REGISTRY}`),
    },
    bugRegistry: { path: "docs/bugs/bug-registry.md", text: "" },
    readStatus: (p) =>
      p.includes("task.1.") ? "in-progress" : "ready-for-development",
  });
  const t1 = fr.passedOver.find((p) => p.n === 1);
  assert.ok(t1, JSON.stringify(fr.passedOver));
  assert.match(t1.reason, /PR #7 accepted/);
  assert.equal(fr.selected && fr.selected.id, "T2");
});

// ── --log-file: the Change Log in another file (task.341) ────────────────────

// A tracked file of the fixture's base stands in for the history file: what is
// asserted is which paths each command looks at, not the file's contents.
const LOG = "other.txt";
const append = (wt, rel, s = "x\n") =>
  writeFileSync(join(wt, rel), `${readFileSync(join(wt, rel), "utf8")}${s}`);

test("drop --log-file: a tick commit of the roadmap and the log → dropped; without the flag → not-tick-only; a third file → not-tick-only", (t) => {
  const f = fixture(t);
  const parent = f.git("rev-parse", "HEAD");
  append(f.wt, ROADMAP);
  append(f.wt, LOG);
  f.git("commit", "-q", "-am", "two-file tick");
  const sha = f.git("rev-parse", "HEAD");

  const bare = f.cli(["drop", "--commit", sha, "--file", ROADMAP]);
  assert.deepEqual(
    [bare.out.reason, bare.out.why],
    ["refused", "not-tick-only"],
  );
  assert.equal(f.git("rev-parse", "HEAD"), sha);

  const r = f.cli([
    "drop",
    "--commit",
    sha,
    "--file",
    ROADMAP,
    "--log-file",
    LOG,
  ]);
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out.reason, "dropped");
  assert.equal(f.git("rev-parse", "HEAD"), parent);

  append(f.wt, ROADMAP);
  append(f.wt, LOG);
  append(f.wt, "work.txt");
  f.git("commit", "-q", "-am", "tick plus work");
  const three = f.git("rev-parse", "HEAD");
  const r3 = f.cli([
    "drop",
    "--commit",
    three,
    "--file",
    ROADMAP,
    "--log-file",
    LOG,
  ]);
  assert.deepEqual([r3.out.reason, r3.out.why], ["refused", "not-tick-only"]);
  assert.equal(f.git("rev-parse", "HEAD"), three);
});

test("needs-rebase --log-file: a base that changed only the log file → stale; without the flag → fresh", (t) => {
  const f = fixture(t);
  const nr = (extra = []) =>
    f.cli(["needs-rebase", "--base", "develop", "--file", ROADMAP, ...extra]);
  assert.equal(nr(["--log-file", LOG]).out.reason, "fresh", "nothing moved");
  f.advanceBase((o) => append(o, LOG, "moved\n"));
  assert.equal(nr().out.reason, "fresh", "the roadmap alone did not move");
  const stale = nr(["--log-file", LOG]);
  assert.equal(stale.code, 0);
  assert.equal(stale.out.reason, "stale");
});

test("refusal --log-file (Bitbucket): a base that changed only the log file → retick", (t) => {
  const f = fixture(t);
  f.advanceBase((o) => append(o, LOG, "moved\n"));
  const args = [
    "refusal",
    "--pr",
    "7",
    "--base",
    "develop",
    "--file",
    ROADMAP,
    "--vcs",
    "bitbucket",
  ];
  assert.equal(f.cli(args).out.reason, "halt");
  assert.equal(f.cli([...args, "--log-file", LOG]).out.reason, "retick");
});

test("probe --log-file: only the log file dirty (a crash between the engine's renames) → uncommitted; without the flag → none", (t) => {
  const f = fixture(t);
  append(f.wt, LOG);
  assert.equal(f.cli(probeArgs()).out.reason, "none");
  const r = f.cli([...probeArgs(), "--log-file", LOG]);
  assert.equal(r.code, 1);
  assert.equal(r.out.reason, "uncommitted");
});
