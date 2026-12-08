/**
 * develop-batch's in-PR tick blocks (task.336), RUN as written.
 *
 * The blocks that call `tick-in-pr.js` (Step 0.1's tick reconcile, Step 3.1a's
 * route and tick, Step 3.3's merge refusal) and Step 3.5's `roadmap-tick.js
 * --check` confirm are extracted from skills/develop-batch/SKILL.md and run
 * with `bash -u` in a temporary repository shaped like a batch: a main tree, a
 * bare `origin`, and one linked worktree per item, holding that item's branch.
 * The engines are the real ones, copied into the main tree's
 * `.agents/skills/develop-batch/references/`; only the forge (`gh`),
 * `push-policy.sh` and `resolve-platform.sh` are stubbed. No assertion greps the
 * SKILL.md: each one reads what the blocks did to the repositories and the run
 * state.
 *
 * Run via: node --test shared/resources/tests/tick-in-pr-batch-blocks.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { neverRan, spawnBudget } from "../spawn-budget.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const RES = resolve(HERE, "..");
const REPO_ROOT = resolve(RES, "..", "..");
const SKILL = join(REPO_ROOT, "skills", "develop-batch", "SKILL.md");
const SELECTOR = join(REPO_ROOT, "skills/develop-next/scripts/select-next.mjs");
const BUDGET = spawnBudget("TICK_IN_PR_BATCH_BLOCKS");
const ROADMAP = "docs/development/roadmap.md";
const STATE = ".claude/state/develop-batch.state.json";
const ITEMS = [
  { id: "T1", pr: 7, branch: "feature/task.1.x", dir: ".worktrees/batch-t1" },
  { id: "T2", pr: 8, branch: "feature/task.2.y", dir: ".worktrees/batch-t2" },
];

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

/** Every fenced bash block of the SKILL.md, de-indented, with its section. */
function allBlocks() {
  const skill = readFileSync(SKILL, "utf8");
  const step3 = skill.indexOf("## Step 3 — Serial finalize lane");
  const step4 = skill.indexOf("\n## Step 4", step3);
  return [...skill.matchAll(/^( *)```bash\n([\s\S]*?)^ *```$/gm)].map((m) => ({
    inStep3: m.index > step3 && m.index < step4,
    inStep0: m.index < skill.indexOf("## Step 1 — Select the batch"),
    body: m[2]
      .split("\n")
      .map((l) => (l.startsWith(m[1]) ? l.slice(m[1].length) : l))
      .join("\n"),
  }));
}

/** The blocks under test, by name — exactly one each, or the test fails (non-vacuity floor). */
function blocks() {
  const all = allBlocks();
  const one = (name, pred) => {
    const b = all.filter(pred);
    assert.equal(b.length, 1, `exactly one develop-batch block: ${name}`);
    return b[0].body;
  };
  const runs = (cmd) => (x) =>
    new RegExp(`tick-in-pr\\.js"? ${cmd} `).test(x.body);
  return {
    reconcile: one(
      "Step 0 probe reconcile",
      (x) => x.inStep0 && runs("probe")(x),
    ),
    route: one("Step 3 route", (x) => x.inStep3 && runs("route")(x)),
    tick: one("Step 3 tick", (x) => x.inStep3 && runs("probe")(x)),
    refusal: one("Step 3 refusal", (x) => x.inStep3 && runs("refusal")(x)),
    rebase: one(
      "Step 3.1 rebase",
      (x) => x.inStep3 && /push-policy\.sh"? --site batch-rebase/.test(x.body),
    ),
    confirm: one(
      "Step 3.5 --check confirm",
      (x) => x.inStep3 && /roadmap-tick\.js[\s\S]*--check --json/.test(x.body),
    ),
  };
}

/** Step 0.1's merge reconcile (unchanged by task.336, no inputs): it answers state (f). */
function mergeReconcileBlock() {
  const b = allBlocks().filter(
    (x) => x.inStep0 && /gh pr view "\$PR_NUMBER" --json state/.test(x.body),
  );
  assert.equal(
    b.length,
    1,
    "exactly one develop-batch Step 0 merge reconcile block",
  );
  return b[0].body;
}

const roadmapText = (versioned) =>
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
    versioned ? "| Date | Version | Change |" : "| Date | Change |",
    versioned ? "| --- | --- | --- |" : "| --- | --- |",
    versioned
      ? "| 2026-01-01 | 1.0 | Roadmap created |"
      : "| 2026-01-01 | Roadmap created |",
    "",
  ].join("\n");

function fixture(t, { versioned = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tick-in-pr-batch-blocks-"));
  t.after(() =>
    rmSync(dir, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    }),
  );
  const up = join(dir, "up.git");
  const main = join(dir, "main");
  const bin = join(dir, "bin");
  mkdirSync(bin);
  git(dir, "init", "-q", "--bare", "-b", "develop", up);
  git(dir, "init", "-q", "-b", "develop", main);
  git(main, "remote", "add", "origin", up);
  writeFileSync(
    join(main, ".git/info/exclude"),
    "skills/\n.agents/\n.claude/\n.worktrees/\n",
  );
  mkdirSync(join(main, "skills/develop-next/scripts"), { recursive: true });
  symlinkSync(
    SELECTOR,
    join(main, "skills/develop-next/scripts/select-next.mjs"),
  );
  const refs = join(main, ".agents/skills/develop-batch/references");
  mkdirSync(refs, { recursive: true });
  for (const f of readdirSync(RES).filter((n) => n.endsWith(".js")))
    copyFileSync(join(RES, f), join(refs, f));
  const policy = join(refs, "push-policy.sh");
  writeFileSync(policy, "echo push\n");
  writeFileSync(join(refs, "resolve-platform.sh"), "VCS=github\n");
  mkdirSync(join(main, "docs/development"), { recursive: true });
  writeFileSync(join(main, ROADMAP), roadmapText(versioned));
  writeFileSync(join(main, "work.txt"), "base\n");
  git(main, "add", "-A");
  git(main, "commit", "-q", "-m", "base");
  git(main, "push", "-q", "-u", "origin", "develop");
  for (const it of ITEMS) {
    git(main, "branch", "-q", it.branch, "develop");
    git(main, "worktree", "add", "-q", it.dir, it.branch);
    const wt = join(main, it.dir);
    writeFileSync(join(wt, `${it.id}.txt`), `${it.id}'s work\n`);
    git(wt, "add", "-A");
    git(wt, "commit", "-q", "-m", `${it.id} work`);
    git(wt, "push", "-q", "-u", "origin", it.branch);
  }
  mkdirSync(join(main, ".claude/state"), { recursive: true });
  writeFileSync(
    join(main, STATE),
    JSON.stringify({
      schemaVersion: 2,
      items: ITEMS.map((it) => ({
        id: it.id,
        source: "roadmap",
        dir: it.dir,
        branch: it.branch,
        prNumber: it.pr,
        pipelineDone: true,
        merged: false,
        ticked: false,
        halted: false,
      })),
    }),
  );
  const mergeState = join(dir, "merge-state");
  writeFileSync(mergeState, "CLEAN\n");
  // PR numbers the platform reports MERGED, one per line (`gh pr view <n> --json state`).
  const mergedPrs = join(dir, "merged-prs");
  writeFileSync(mergedPrs, "");
  writeFileSync(
    join(bin, "gh"),
    [
      "#!/bin/sh",
      'case "$*" in',
      `  *mergeStateStatus*) cat "${mergeState}" ;;`,
      `  "pr view "*" --json state"*) if grep -qx "$3" "${mergedPrs}"; then echo MERGED; else echo OPEN; fi ;;`,
      "  *) exit 3 ;;",
      "esac",
      "",
    ].join("\n"),
  );
  chmodSync(join(bin, "gh"), 0o755);
  const env = { ...GIT_ENV, PATH: `${bin}:${process.env.PATH}` };
  const sh = (block, cwd = main) => {
    let r;
    for (let i = 0; i <= BUDGET.retries; i += 1) {
      r = spawnSync("bash", ["-u", "-c", block], {
        cwd,
        env,
        encoding: "utf8",
        timeout: BUDGET.timeoutMs,
      });
      if (!neverRan(r)) break;
    }
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const item = (id) => ITEMS.find((x) => x.id === id);
  const wt = (id) => join(main, item(id).dir);
  const bind = (b, id, over = {}) => {
    const it = item(id);
    const map = {
      "{prBase}": "develop",
      "{baseBranch}": "develop",
      "{roadmapPath}": ROADMAP,
      "{id}": it.id,
      "{prBranch}": it.branch,
      "{pr}": String(it.pr),
      "{prUrl}": `https://example.invalid/pr/${it.pr}`,
      "{detail}": "QA PASS 95/100",
      "{roadmapChangeLog}": "",
      "{roadmapChangeLogTable}": "",
      ...over,
    };
    return Object.entries(map).reduce((s, [k, v]) => s.replaceAll(k, v), b);
  };
  const writeTickFiles = (id) => {
    writeFileSync(
      join(main, ".claude/state/tick-change.md"),
      `Landed ${id}.\n`,
    );
    writeFileSync(join(main, ".claude/state/tick-note.md"), "");
  };
  const state = () => JSON.parse(readFileSync(join(main, STATE), "utf8"));
  const entry = (id) => state().items.find((x) => x.id === id);
  const setEntry = (id, patch) => {
    const s = state();
    Object.assign(
      s.items.find((x) => x.id === id),
      patch,
    );
    writeFileSync(join(main, STATE), JSON.stringify(s));
  };
  /** The platform's merge of an item PR into the base, then the main tree's pull. */
  const merge = (id) => {
    git(main, "fetch", "-q", "origin");
    git(
      main,
      "merge",
      "-q",
      "--no-ff",
      "-m",
      `Merge ${id}`,
      `origin/${item(id).branch}`,
    );
    git(main, "push", "-q", "origin", "develop");
    writeFileSync(
      mergedPrs,
      `${readFileSync(mergedPrs, "utf8")}${item(id).pr}\n`,
    );
  };
  /** Step 3.1, run as written: the SKILL.md's own rebase block, in the item's worktree (T336-CR-1). */
  const rebase = (id) => sh(bind(blocks().rebase, id), wt(id));
  const tick = (id) => {
    writeTickFiles(id);
    return sh(bind(blocks().tick, id), wt(id));
  };
  const originRoadmap = () => git(up, "show", `develop:${ROADMAP}`);
  const tickBranches = () =>
    [
      git(main, "branch", "--list", "docs/*-tick-*"),
      git(up, "branch", "--list", "docs/*-tick-*"),
    ]
      .join("")
      .trim();
  return {
    dir,
    up,
    main,
    policy,
    mergeState,
    sh,
    bind,
    wt,
    item,
    tick,
    merge,
    rebase,
    state,
    entry,
    setEntry,
    originRoadmap,
    tickBranches,
    g: (id, ...a) => git(wt(id), ...a),
  };
}

const leadRows = (text, id, pr) =>
  text.split("\n").filter((l) => l.includes(`**${id} accepted, PR #${pr}**`));
const tickedRow = (text, id) =>
  text
    .split("\n")
    .filter((l) => new RegExp(`^- \\[x\\] \\*\\*${id}\\*\\*`).test(l));

test("each batch block HALTs on an unsubstituted input, before any engine runs", (t) => {
  const f = fixture(t);
  const before = JSON.stringify(f.state());
  for (const [name, b] of Object.entries(blocks())) {
    const cwd =
      name === "tick" ||
      name === "refusal" ||
      name === "route" ||
      name === "rebase"
        ? f.wt("T1")
        : f.main;
    const r = f.sh(b, cwd);
    assert.equal(r.code, 1, name);
    assert.match(r.out, /HALT: /, name);
  }
  assert.equal(JSON.stringify(f.state()), before);
});

test("each block that derives the main tree HALTs outside a repository, never reading it as / (CR-4)", (t) => {
  const f = fixture(t);
  const outside = join(f.dir, "not-a-repo");
  mkdirSync(outside);
  // The premise: git must refuse here, or the case proves nothing.
  const probe = f.sh("git rev-parse --git-common-dir", outside);
  assert.notEqual(
    probe.code,
    0,
    "the probe directory must not be inside a repository",
  );
  // Every fenced bash block of the SKILL.md, not a fixed list of named ones (task.349, CR-1): a
  // seventh block that derives the main tree is caught here without anyone editing this test.
  // The one block that reads --git-common-dir WITHOUT deriving the main tree appends to
  // info/exclude (Step 0, the worktree root's gitignore): it never walks up from the common
  // directory, so there is nothing to read as "/" and nothing to HALT. Named by content, so a
  // reworded line fails loudly instead of silently joining the exception.
  const NOT_DERIVING = [(body) => body.includes("/info/exclude")];
  const matching = allBlocks().filter(({ body }) =>
    body.includes("--git-common-dir"),
  );
  const deriving = matching.filter(
    ({ body }) => !NOT_DERIVING.some((is) => is(body)),
  );
  // Exactly the rebase, route, tick and refusal blocks. Not "at least": a fifth is a block someone
  // added, and it either joins this set or is listed above as an exception with its reason.
  assert.equal(
    deriving.length,
    4,
    `blocks deriving the main tree (expected the 3.1 rebase, 3.1a route, 3.1a tick and 3.3 refusal):\n${deriving
      .map(({ body }) => body.split("\n")[0])
      .join("\n")}`,
  );
  assert.equal(
    matching.length - deriving.length,
    NOT_DERIVING.length,
    "the info/exclude exception matches exactly one block",
  );
  for (const { body } of deriving) {
    const r = f.sh(f.bind(body, "T1"), outside);
    assert.equal(r.code, 1, body.split("\n")[0]);
    assert.match(
      r.out,
      /^HALT: the main tree could not be found$/m,
      body.split("\n")[0],
    );
  }
});

test("route, bound for develop-batch: answers in-task-pr for a PR on the base", (t) => {
  const f = fixture(t);
  const r = f.sh(f.bind(blocks().route, "T1"), f.wt("T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(JSON.parse(r.out).reason, "in-task-pr");
});

for (const versioned of [true, false])
  test(`two-item serial batch (${versioned ? "versioned" : "no Version column — control"}): two ticked rows, two Change Log rows, no tick branch, each tick the pushed head`, (t) => {
    const f = fixture(t, { versioned });
    // Item 1: tick in its worktree; the tick is the pushed head, only T1's tickCommit is written.
    let r = f.tick("T1");
    assert.equal(r.code, 0, r.out + r.err);
    const t1 = f.g("T1", "rev-parse", "HEAD");
    assert.equal(
      git(f.up, "rev-parse", `refs/heads/${f.item("T1").branch}`),
      t1,
      "pushed",
    );
    assert.equal(f.entry("T1").tickCommit, t1);
    assert.equal(
      f.entry("T2").tickCommit,
      undefined,
      "the other item is untouched",
    );
    assert.deepEqual(
      f.g("T1", "diff", "--name-only", "HEAD^", "HEAD").split("\n"),
      [ROADMAP],
    );
    f.merge("T1");
    r = f.sh(f.bind(blocks().confirm, "T1"));
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /^TICKED: /m);
    assert.equal(f.entry("T1").ticked, true);
    // Item 2: Step 3.1 rebases it onto the new base (T1's code and tick), so item 1a answers fresh.
    r = f.rebase("T2");
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /^rebased: /m);
    assert.equal(
      git(f.up, "rev-parse", `refs/heads/${f.item("T2").branch}`),
      f.g("T2", "rev-parse", "HEAD"),
      "the rebased head is on origin before the tick runs (T336-CR-1)",
    );
    r = f.tick("T2");
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /"reason":"fresh"/);
    assert.equal(
      f.g("T2", "merge-base", "HEAD", "origin/develop"),
      git(f.up, "rev-parse", "refs/heads/develop"),
      "item 2 sits on the base tip that carries item 1",
    );
    const t2 = f.g("T2", "rev-parse", "HEAD");
    assert.equal(
      git(f.up, "rev-parse", `refs/heads/${f.item("T2").branch}`),
      t2,
      "pushed",
    );
    f.merge("T2");
    r = f.sh(f.bind(blocks().confirm, "T2"));
    assert.equal(r.code, 0, r.out + r.err);
    assert.equal(f.entry("T2").ticked, true);
    const text = f.originRoadmap();
    assert.equal(tickedRow(text, "T1").length, 1);
    assert.equal(tickedRow(text, "T2").length, 1);
    assert.equal(leadRows(text, "T1", 7).length, 1);
    assert.equal(leadRows(text, "T2", 8).length, 1);
    if (versioned) {
      const v = (id, pr) => leadRows(text, id, pr)[0].split("|")[2].trim();
      // Item 2's version is derived after item 1's tick reached its base: strictly later.
      assert.ok(
        Number(v("T2", 8)) > Number(v("T1", 7)),
        `T1 ${v("T1", 7)}, T2 ${v("T2", 8)}`,
      );
    }
    assert.equal(f.tickBranches(), "", "no docs/*-tick-* branch");
    assert.doesNotMatch(
      git(f.main, "status", "--porcelain", "--untracked-files=no"),
      /\S/,
    );
  });

test("state (c): resume after the tick was pushed, before tickCommit was recorded — Step 0 records it, the tick block writes no second row", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  const sha = f.g("T1", "rev-parse", "HEAD");
  f.setEntry("T1", { tickCommit: null }); // the crash: the flag write never happened
  const r = f.sh(f.bind(blocks().reconcile, "T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(f.entry("T1").tickCommit, sha);
  assert.match(
    r.out,
    /^T2: no tick on feature\/task\.2\.y$/m,
    "T2 was probed, not skipped",
  );
  assert.equal(f.entry("T2").tickCommit, undefined, "T2 has no tick: none");
  assert.equal(f.tick("T1").code, 0);
  assert.equal(f.g("T1", "rev-parse", "HEAD"), sha, "no second tick commit");
  f.merge("T1");
  assert.equal(leadRows(f.originRoadmap(), "T1", 7).length, 1);
});

test("state (d): tickCommit recorded, merge not yet run — re-running the tick block (the lane resuming at verify) writes no second tick", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  const sha = f.g("T1", "rev-parse", "HEAD");
  assert.equal(f.entry("T1").tickCommit, sha);
  const r = f.tick("T1");
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"on-branch"/);
  assert.equal(f.g("T1", "rev-parse", "HEAD"), sha, "no second tick commit");
  assert.equal(f.entry("T1").tickCommit, sha);
  f.merge("T1");
  const text = f.originRoadmap();
  assert.equal(tickedRow(text, "T1").length, 1);
  assert.equal(leadRows(text, "T1", 7).length, 1);
});

test("state (b): a tick committed and never pushed — Step 0 records it, the tick block pushes it, one row", (t) => {
  const f = fixture(t);
  writeFileSync(f.policy, "echo defer\n");
  assert.equal(f.tick("T1").code, 0);
  const sha = f.g("T1", "rev-parse", "HEAD");
  assert.notEqual(
    git(f.up, "rev-parse", `refs/heads/${f.item("T1").branch}`),
    sha,
    "not pushed",
  );
  f.setEntry("T1", { tickCommit: null });
  writeFileSync(f.policy, "echo push\n");
  let r = f.sh(f.bind(blocks().reconcile, "T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /on-branch-unpushed/);
  assert.equal(f.entry("T1").tickCommit, sha);
  r = f.tick("T1");
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(
    git(f.up, "rev-parse", `refs/heads/${f.item("T1").branch}`),
    sha,
    "pushed now",
  );
  assert.equal(
    leadRows(readFileSync(join(f.wt("T1"), ROADMAP), "utf8"), "T1", 7).length,
    1,
  );
});

test("state (a): an uncommitted tick edit in a worktree — Step 0 halts that item only", (t) => {
  const f = fixture(t);
  writeFileSync(
    join(f.wt("T1"), ROADMAP),
    `${readFileSync(join(f.wt("T1"), ROADMAP), "utf8")}x\n`,
  );
  const r = f.sh(f.bind(blocks().reconcile, "T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(f.entry("T1").halted, true);
  assert.equal(f.entry("T1").haltKind, "tick-reconcile");
  assert.match(
    r.out,
    /^T2: no tick on feature\/task\.2\.y$/m,
    "T2 was probed, not skipped",
  );
  assert.equal(f.entry("T2").halted, false, "the batch is not sunk");
});

test("Step 0 reconcile: two items with pushed, unrecorded ticks — both recorded, each to its own entry", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  assert.equal(f.tick("T2").code, 0);
  const sha = {
    T1: f.g("T1", "rev-parse", "HEAD"),
    T2: f.g("T2", "rev-parse", "HEAD"),
  };
  f.setEntry("T1", { tickCommit: null });
  f.setEntry("T2", { tickCommit: null });
  const r = f.sh(f.bind(blocks().reconcile, "T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(f.entry("T1").tickCommit, sha.T1);
  assert.equal(f.entry("T2").tickCommit, sha.T2);
});

test("first item, base changed the roadmap since the branch left it: needs-rebase `stale` — rebase, push, one tick on the new base", (t) => {
  const f = fixture(t);
  writeFileSync(
    join(f.main, ROADMAP),
    `${readFileSync(join(f.main, ROADMAP), "utf8")}\n`,
  );
  git(f.main, "commit", "-q", "-am", "roadmap moved");
  git(f.main, "push", "-q", "origin", "develop");
  const r = f.tick("T1");
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"stale"/);
  const head = f.g("T1", "rev-parse", "HEAD");
  assert.equal(
    git(f.up, "rev-parse", `refs/heads/${f.item("T1").branch}`),
    head,
    "pushed",
  );
  assert.equal(
    f.g("T1", "merge-base", "HEAD", "origin/develop"),
    git(f.up, "rev-parse", "refs/heads/develop"),
    "rebased onto the base",
  );
  assert.equal(
    leadRows(readFileSync(join(f.wt("T1"), ROADMAP), "utf8"), "T1", 7).length,
    1,
  );
});

test("state (f): merged on the platform with merged: false — the merge reconcile sets merged, the confirm reads the tick, one row", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  f.merge("T1"); // the crash: merged on the platform, the flag never written
  assert.equal(f.entry("T1").merged, false);
  let r = f.sh(mergeReconcileBlock());
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(f.entry("T1").merged, true);
  assert.equal(f.entry("T2").merged, false, "T2's PR is open");
  r = f.sh(f.bind(blocks().confirm, "T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^TICKED: /m);
  assert.equal(f.entry("T1").ticked, true);
  assert.equal(
    leadRows(readFileSync(join(f.main, ROADMAP), "utf8"), "T1", 7).length,
    1,
  );
});

test("state (g): merged, ticked flag lost — the confirm block reads the tick on the base, twice, and never writes a row", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  f.merge("T1");
  f.setEntry("T1", { merged: true, ticked: false });
  const head = git(f.main, "rev-parse", "HEAD");
  for (let i = 0; i < 2; i += 1) {
    const r = f.sh(f.bind(blocks().confirm, "T1"));
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /^TICKED: /m);
  }
  assert.equal(f.entry("T1").ticked, true);
  assert.equal(git(f.main, "rev-parse", "HEAD"), head, "nothing committed");
  assert.equal(
    leadRows(readFileSync(join(f.main, ROADMAP), "utf8"), "T1", 7).length,
    1,
  );
});

test("an item merged with no in-PR tick: the confirm block answers ROUTE pr and writes nothing", (t) => {
  const f = fixture(t);
  f.merge("T1");
  const r = f.sh(f.bind(blocks().confirm, "T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^ROUTE pr: /m);
  assert.notEqual(f.entry("T1").ticked, true);
});

test("Step 3.1 never force-pushes over a commit only origin has; once it is local, the rebase keeps it (T336-CR-5)", (t) => {
  const f = fixture(t);
  const { branch } = f.item("T2");
  // A reviewer pushes to T2's branch from another clone.
  const other = join(f.dir, "other");
  git(f.dir, "clone", "-q", "-b", branch, f.up, other);
  writeFileSync(join(other, "review.txt"), "a reviewer's fix\n");
  git(other, "add", "-A");
  git(other, "commit", "-q", "-m", "reviewer fix");
  git(other, "push", "-q", "origin", branch);
  const reviewed = git(other, "rev-parse", "HEAD");
  // The base moves, so the rebase would rewrite T2 and push.
  writeFileSync(join(f.main, "work.txt"), "base moved\n");
  git(f.main, "commit", "-q", "-am", "base moved");
  git(f.main, "push", "-q", "origin", "develop");
  // Should not merge: the reviewer's commit and local T2 are two histories — HALT, nothing pushed.
  const local = f.g("T2", "rev-parse", "HEAD");
  let r = f.rebase("T2");
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /HALT: origin\/\S+ carries commits local \S+ lacks/);
  assert.match(r.out, /reviewer fix/);
  assert.equal(git(f.up, "rev-parse", `refs/heads/${branch}`), reviewed);
  assert.equal(f.g("T2", "rev-parse", "HEAD"), local, "nothing rebased");
  // Should merge: once the reviewer's commit is in local T2, the rebase and push carry it.
  f.g("T2", "merge", "-q", "--ff-only", `origin/${branch}`);
  r = f.rebase("T2");
  assert.equal(r.code, 0, r.out + r.err);
  const pushed = git(f.up, "rev-parse", `refs/heads/${branch}`);
  assert.equal(pushed, f.g("T2", "rev-parse", "HEAD"));
  assert.match(git(f.up, "log", "--format=%s", pushed), /reviewer fix/);
  assert.equal(
    git(f.up, "merge-base", pushed, "refs/heads/develop"),
    git(f.up, "rev-parse", "refs/heads/develop"),
    "rebased onto the moved base",
  );
});

/**
 * Make the push-policy stub push a "race" commit to `id`'s branch from another clone before it
 * answers `push`: the push the block is about to make then meets a branch that moved after its fetch.
 * The item's worktree then fetches too (an IDE or a background fetch), so its tracking ref holds the
 * racer's commit: a bare `--force-with-lease=<branch>` would now match and delete it, and only a lease
 * pinned to the SHA the block checked is refused (QA cycle 4: without this fetch the bare and pinned
 * forms behave alike and the test cannot tell them apart).
 */
function raceOnPush(f, id) {
  const { branch } = f.item(id);
  const other = join(f.dir, `racer-${id}`);
  git(f.dir, "clone", "-q", "-b", branch, f.up, other);
  writeFileSync(
    f.policy,
    [
      `git -C "${other}" fetch -q origin "${branch}" >/dev/null 2>&1`,
      `git -C "${other}" reset -q --hard "origin/${branch}" >/dev/null 2>&1`,
      `git -C "${other}" commit -q --allow-empty -m "race commit" >/dev/null 2>&1`,
      `git -C "${other}" push -q origin "HEAD:${branch}" >/dev/null 2>&1`,
      `git -C "${f.wt(id)}" fetch -q origin "${branch}" >/dev/null 2>&1`,
      "echo push",
      "",
    ].join("\n"),
  );
  return () => git(f.up, "log", "--format=%s", `refs/heads/${branch}`);
}

/**
 * The recovery a HALT prints, run as the owner would: force-push local HEAD to the item's branch with
 * the lease the HALT names. A HALT that names no pinned lease (`--force-with-lease=<branch>:<sha>`)
 * fails here.
 */
function runRecovery(f, id, out) {
  const { branch } = f.item(id);
  const m = out.match(/--force-with-lease=(\S+?):([0-9a-f]{40})\b/);
  assert.ok(m, `a pinned recovery lease is printed: ${out}`);
  assert.equal(m[1], branch);
  // The owner's tree has fetched by now, so a bare lease would match whatever origin holds.
  return f.sh(
    `git fetch -q origin ${branch} && git push -q --force-with-lease=${m[1]}:${m[2]} origin HEAD:${branch}`,
    f.wt(id),
  );
}

for (const [where, run] of [
  ["Step 3.1's push", (f) => f.rebase("T2")],
  ["item 1a's stale-arm push", (f) => f.tick("T2")],
]) {
  test(`${where}: a push to the branch after the fetch is refused, and the printed recovery cannot delete it (QA cycle 3)`, (t) => {
    const f = fixture(t);
    writeFileSync(
      join(f.main, ROADMAP),
      `${readFileSync(join(f.main, ROADMAP), "utf8")}\n`,
    );
    git(f.main, "commit", "-q", "-am", "roadmap moved"); // 3.1 rewrites; 1a answers stale
    git(f.main, "push", "-q", "origin", "develop");
    const originLog = raceOnPush(f, "T2");
    const r = run(f);
    assert.equal(r.code, 1, r.out + r.err);
    assert.match(r.out, /HALT: the rebased \S+ could not be pushed/);
    assert.match(originLog(), /race commit/, "the racer's commit survived");
    writeFileSync(f.policy, "echo push\n");
    const rec = runRecovery(f, "T2", r.out);
    assert.notEqual(rec.code, 0, "the pinned recovery is refused");
    assert.match(originLog(), /race commit/, "and still survives");
  });
}

test("Step 3.3's refusal push is pinned to the tick commit: a racer's push survives (QA cycle 3)", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  assert.equal(f.tick("T2").code, 0);
  f.merge("T1");
  writeFileSync(f.mergeState, "DIRTY\n");
  const originLog = raceOnPush(f, "T2");
  const r = f.sh(f.bind(blocks().refusal, "T2"), f.wt("T2"));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /HALT: the rebased branch could not be pushed/);
  assert.match(originLog(), /race commit/);
  writeFileSync(f.policy, "echo push\n");
  assert.notEqual(runRecovery(f, "T2", r.out).code, 0);
  assert.match(originLog(), /race commit/);
});

test("Step 3.1 resume after a crash between its rebase and its push: HALT lists the item's own commits, and the printed recovery completes it", (t) => {
  const f = fixture(t);
  writeFileSync(join(f.main, "work.txt"), "base moved\n");
  git(f.main, "commit", "-q", "-am", "base moved");
  git(f.main, "push", "-q", "origin", "develop");
  // The crashed run: rebased, never pushed.
  f.g("T2", "fetch", "-q", "origin");
  f.g("T2", "rebase", "-q", "origin/develop");
  let r = f.rebase("T2");
  assert.equal(r.code, 1);
  const local = r.out.split("Only on local")[1].split("HALT:")[0];
  assert.match(local, /T2 work/);
  assert.doesNotMatch(
    local,
    /base moved/,
    "the base's commits are not listed as the item's",
  );
  assert.equal(runRecovery(f, "T2", r.out).code, 0);
  r = f.rebase("T2");
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(
    git(f.up, "rev-parse", `refs/heads/${f.item("T2").branch}`),
    f.g("T2", "rev-parse", "HEAD"),
  );
});

test("item 1a after a rebase that was never pushed: HALT lists the item's own commits, nothing ticked, and the printed recovery completes it", (t) => {
  const f = fixture(t);
  writeFileSync(join(f.main, "work.txt"), "base moved\n");
  git(f.main, "commit", "-q", "-am", "base moved");
  git(f.main, "push", "-q", "origin", "develop");
  f.g("T2", "fetch", "-q", "origin");
  f.g("T2", "rebase", "-q", "origin/develop");
  let r = f.tick("T2");
  assert.equal(r.code, 1);
  assert.match(r.out, /nothing ticked/);
  const local = r.out.split("Only on local")[1].split("HALT:")[0];
  assert.match(local, /T2 work/);
  assert.doesNotMatch(local, /base moved/);
  assert.equal(runRecovery(f, "T2", r.out).code, 0);
  r = f.tick("T2");
  assert.equal(r.code, 0, r.out + r.err);
});

test("Step 3.1 names a rebase left in progress instead of blaming the worktree (CR-6)", (t) => {
  const f = fixture(t);
  const marker = resolve(
    f.wt("T2"),
    f.g("T2", "rev-parse", "--git-path", "rebase-merge"),
  );
  mkdirSync(marker, { recursive: true });
  const r = f.rebase("T2");
  assert.equal(r.code, 1);
  assert.match(r.out, /HALT: a rebase is still in progress in T2's worktree/);
});

test("the tick block refuses to run outside the item's worktree", (t) => {
  const f = fixture(t);
  const head = git(f.main, "rev-parse", "HEAD");
  writeFileSync(join(f.main, ".claude/state/tick-change.md"), "x\n");
  writeFileSync(join(f.main, ".claude/state/tick-note.md"), "");
  const r = f.sh(f.bind(blocks().tick, "T1"), f.main);
  assert.equal(r.code, 1);
  assert.match(r.out, /HALT: this is not T1's worktree/);
  assert.equal(git(f.main, "rev-parse", "HEAD"), head);
  assert.equal(f.entry("T1").tickCommit, undefined);
});

test("states (d)–(e): a refused merge drops, rebases and re-ticks once; a second refusal HALTs with the retry spent", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  assert.equal(f.tick("T2").code, 0);
  f.merge("T1"); // T1's tick changes the roadmap on the base: T2's PR now conflicts
  writeFileSync(f.mergeState, "DIRTY\n");
  let r = f.sh(f.bind(blocks().refusal, "T2"), f.wt("T2"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^RETICK: /m);
  assert.equal(f.entry("T2").tickRetried, true);
  assert.equal(f.entry("T2").tickCommit, null);
  assert.equal(f.entry("T1").tickRetried, undefined, "only T2's entry");
  assert.equal(
    leadRows(readFileSync(join(f.wt("T2"), ROADMAP), "utf8"), "T2", 8).length,
    0,
    "the tick was dropped",
  );
  r = f.tick("T2");
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"fresh"/);
  const sha = f.g("T2", "rev-parse", "HEAD");
  assert.equal(f.entry("T2").tickCommit, sha);
  assert.equal(
    leadRows(readFileSync(join(f.wt("T2"), ROADMAP), "utf8"), "T2", 8).length,
    1,
    "one row after the re-tick",
  );
  // The base changes the roadmap again: a second refusal a re-tick would cure, but the retry is spent.
  writeFileSync(
    join(f.main, ROADMAP),
    `${readFileSync(join(f.main, ROADMAP), "utf8")}\n`,
  );
  git(f.main, "commit", "-q", "-am", "another roadmap edit");
  git(f.main, "push", "-q", "origin", "develop");
  r = f.sh(f.bind(blocks().refusal, "T2"), f.wt("T2"));
  assert.equal(r.code, 1);
  assert.match(r.out, /already spent/);
  assert.equal(f.g("T2", "rev-parse", "HEAD"), sha, "nothing reset");
});

// ---------------------------------------------------------------------------------------------
// task.349 — CR-2 (roadmap-only reconcile and tick) and CR-3 (one entry per id before each write).
// Every case runs the shipped block as written, against the real repositories of `fixture()`.
// ---------------------------------------------------------------------------------------------

const stateBytes = (f) => readFileSync(join(f.main, STATE), "utf8");
const writeState = (f, s) =>
  writeFileSync(join(f.main, STATE), JSON.stringify(s));
/** The id's entry twice: what a hand edit or a double append leaves behind. */
const dupEntry = (f, id) => {
  const s = f.state();
  s.items.push({ ...s.items.find((x) => x.id === id) });
  writeState(f, s);
};
/** The id's entry gone: what a hand edit or a renumbered batch leaves behind. */
const dropEntry = (f, id) => {
  const s = f.state();
  s.items = s.items.filter((x) => x.id !== id);
  writeState(f, s);
};
const HALT_ENTRIES = (n, id) =>
  new RegExp(
    `^HALT: run state holds ${n} entries for ${id} — nothing written$`,
    "m",
  );

test("CR-2 Step 0.1: a non-roadmap item is not probed and the skip is named; a legacy item with no source is reconciled (control)", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  assert.equal(f.tick("T2").code, 0);
  f.setEntry("T1", { tickCommit: null });
  f.setEntry("T2", { tickCommit: null, source: "task-registry" });
  let r = f.sh(f.bind(blocks().reconcile, "T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(
    r.out,
    /^T2: not reconciled — source task-registry is not roadmap$/m,
  );
  assert.doesNotMatch(
    r.out,
    /^T2: (no tick|reconciled)/m,
    "T2 was never probed",
  );
  assert.equal(f.entry("T2").tickCommit, null, "T2's entry is untouched");
  assert.equal(
    f.entry("T1").tickCommit,
    f.g("T1", "rev-parse", "HEAD"),
    "the roadmap item beside it is still reconciled",
  );
  // Control: a run state written before `source` existed has no field, and every such item was a roadmap item.
  f.setEntry("T1", { tickCommit: null });
  f.setEntry("T2", { source: undefined });
  r = f.sh(f.bind(blocks().reconcile, "T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.doesNotMatch(r.out, /not reconciled/);
  assert.equal(f.entry("T1").tickCommit, f.g("T1", "rev-parse", "HEAD"));
  assert.equal(f.entry("T2").tickCommit, f.g("T2", "rev-parse", "HEAD"));
});

test("CR-2 Step 3.1a: the route and the tick skip a non-roadmap item and commit nothing; a legacy item with no source is ticked (control)", (t) => {
  const f = fixture(t);
  f.setEntry("T1", { source: "task-registry" });
  const head = f.g("T1", "rev-parse", "HEAD");
  const upBranch = () =>
    git(f.up, "rev-parse", `refs/heads/${f.item("T1").branch}`);
  const pushed = upBranch();
  let r = f.sh(f.bind(blocks().route, "T1"), f.wt("T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(
    r.out,
    /^SKIP: T1 is task-registry-sourced — no in-PR tick; Step 5 ticks it after the merge$/m,
  );
  assert.doesNotMatch(r.out, /in-task-pr/, "the route engine was never asked");
  r = f.tick("T1");
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^SKIP: T1 is task-registry-sourced/m);
  assert.equal(f.g("T1", "rev-parse", "HEAD"), head, "no tick commit");
  assert.equal(upBranch(), pushed, "nothing pushed");
  assert.equal(f.entry("T1").tickCommit, undefined);
  // Control: no `source` field at all.
  f.setEntry("T1", { source: undefined });
  r = f.sh(f.bind(blocks().route, "T1"), f.wt("T1"));
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(JSON.parse(r.out).reason, "in-task-pr");
  r = f.tick("T1");
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(f.entry("T1").tickCommit, f.g("T1", "rev-parse", "HEAD"));
  assert.notEqual(
    f.g("T1", "rev-parse", "HEAD"),
    head,
    "the legacy item was ticked",
  );
});

test("CR-3 Step 0.1: an id held twice HALTs before either reconcile write, and the run state is byte-identical", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  f.setEntry("T1", { tickCommit: null });
  dupEntry(f, "T1");
  let before = stateBytes(f);
  let r = f.sh(f.bind(blocks().reconcile, "T1"));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, HALT_ENTRIES(2, "T1"));
  assert.equal(stateBytes(f), before, "the tickCommit write did not happen");
  assert.equal(
    existsSync(join(f.main, `${STATE}.items`)),
    false,
    "scratch removed",
  );
  // The other write: an uncommitted tick edit halts the item, and the halt mark needs one entry too.
  writeFileSync(
    join(f.wt("T2"), ROADMAP),
    `${readFileSync(join(f.wt("T2"), ROADMAP), "utf8")}x\n`,
  );
  dropEntry(f, "T1");
  dupEntry(f, "T2");
  before = stateBytes(f);
  r = f.sh(f.bind(blocks().reconcile, "T1"));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, HALT_ENTRIES(2, "T2"));
  assert.equal(stateBytes(f), before, "the halt mark was not written");
});

test("CR-3 Step 3.1a: an id held twice or not at all HALTs in the route and the tick before anything is committed or pushed", (t) => {
  const f = fixture(t);
  const head = f.g("T1", "rev-parse", "HEAD");
  const pushed = git(f.up, "rev-parse", `refs/heads/${f.item("T1").branch}`);
  dupEntry(f, "T1");
  let before = stateBytes(f);
  for (const [name, run, n] of [
    ["route", () => f.sh(f.bind(blocks().route, "T1"), f.wt("T1")), 2],
    ["tick", () => f.tick("T1"), 2],
  ]) {
    const r = run();
    assert.equal(r.code, 1, `${name}: ${r.out}${r.err}`);
    assert.match(r.out, HALT_ENTRIES(n, "T1"), name);
  }
  assert.equal(stateBytes(f), before);
  dropEntry(f, "T1");
  dropEntry(f, "T1");
  before = stateBytes(f);
  for (const [name, run] of [
    ["route", () => f.sh(f.bind(blocks().route, "T1"), f.wt("T1"))],
    ["tick", () => f.tick("T1")],
  ]) {
    const r = run();
    assert.equal(r.code, 1, `${name}: ${r.out}${r.err}`);
    assert.match(r.out, HALT_ENTRIES(0, "T1"), name);
  }
  assert.equal(stateBytes(f), before);
  assert.equal(f.g("T1", "rev-parse", "HEAD"), head, "no tick commit");
  assert.equal(
    git(f.up, "rev-parse", `refs/heads/${f.item("T1").branch}`),
    pushed,
    "nothing pushed",
  );
});

test("CR-3 Step 3.3: an id held twice HALTs before the retry is spent; a state that gains a twin mid-block HALTs before tickCommit is cleared", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  assert.equal(f.tick("T2").code, 0);
  f.merge("T1"); // T1's tick changes the roadmap on the base: T2's PR now conflicts
  writeFileSync(f.mergeState, "DIRTY\n");
  const sha = f.g("T2", "rev-parse", "HEAD");
  // 1. The twin is there from the start: the tickRetried write is refused.
  dupEntry(f, "T2");
  const before = stateBytes(f);
  let r = f.sh(f.bind(blocks().refusal, "T2"), f.wt("T2"));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, HALT_ENTRIES(2, "T2"));
  assert.equal(stateBytes(f), before, "tickRetried was not spent");
  assert.equal(f.g("T2", "rev-parse", "HEAD"), sha, "nothing reset");
  // 2. The twin appears while the block runs (its `drop` step): the tickCommit write is refused.
  writeState(f, {
    ...f.state(),
    items: f
      .state()
      .items.filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i),
  });
  const real = join(
    f.main,
    ".agents/skills/develop-batch/references/tick-in-pr.js",
  );
  copyFileSync(real, `${real}.real`);
  writeFileSync(
    real,
    [
      'const fs = require("fs"), path = require("path"), cp = require("child_process");',
      'if (process.argv[2] === "drop") {',
      '  const p = path.join(__dirname, "../../../../.claude/state/develop-batch.state.json");',
      "  const s = JSON.parse(fs.readFileSync(p, 'utf8'));",
      '  s.items.push({ ...s.items.find((x) => x.id === "T2") });',
      "  fs.writeFileSync(p, JSON.stringify(s));",
      "}",
      'const r = cp.spawnSync(process.execPath, [real, ...process.argv.slice(2)], { stdio: "inherit" });',
      "process.exit(r.status === null ? 1 : r.status);",
    ]
      .join("\n")
      .replace("[real,", `[${JSON.stringify(`${real}.real`)},`),
  );
  r = f.sh(f.bind(blocks().refusal, "T2"), f.wt("T2"));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, HALT_ENTRIES(2, "T2"));
  assert.ok(
    f
      .state()
      .items.filter((x) => x.id === "T2")
      .every((x) => x.tickCommit === sha),
    "tickCommit was not cleared on either entry",
  );
});

test("CR-3 Step 3.5: an id held twice or not at all HALTs before ticked is written", (t) => {
  const f = fixture(t);
  assert.equal(f.tick("T1").code, 0);
  f.merge("T1");
  f.setEntry("T1", { merged: true, ticked: false });
  dupEntry(f, "T1");
  let before = stateBytes(f);
  let r = f.sh(f.bind(blocks().confirm, "T1"));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, HALT_ENTRIES(2, "T1"));
  assert.equal(stateBytes(f), before, "ticked was not written");
  dropEntry(f, "T1");
  dropEntry(f, "T1");
  before = stateBytes(f);
  r = f.sh(f.bind(blocks().confirm, "T1"));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, HALT_ENTRIES(0, "T1"));
  assert.equal(stateBytes(f), before);
});

test("P1: the new guards make no network call — gh, curl, wget, ssh and nc are logged, and every refusal and skip path leaves the log empty", (t) => {
  const f = fixture(t);
  const bin = join(f.dir, "bin");
  const log = join(f.dir, "net.log");
  writeFileSync(log, "");
  // gh keeps its fixture behaviour but now logs each call; the others fail loudly if reached.
  copyFileSync(join(bin, "gh"), join(bin, "gh.real"));
  chmodSync(join(bin, "gh.real"), 0o755);
  writeFileSync(
    join(bin, "gh"),
    `#!/bin/sh\necho "gh $*" >> "${log}"\nexec "$0.real" "$@"\n`,
  );
  chmodSync(join(bin, "gh"), 0o755);
  for (const n of ["curl", "wget", "ssh", "nc"]) {
    writeFileSync(
      join(bin, n),
      `#!/bin/sh\necho "${n} $*" >> "${log}"\nexit 9\n`,
    );
    chmodSync(join(bin, n), 0o755);
  }
  const calls = () => readFileSync(log, "utf8");
  // Positive control: the logger records a call, so an empty log below means something.
  f.sh("gh pr view 7 --json state");
  assert.match(calls(), /^gh pr view 7/m, "the logger sees a gh call");
  // Setup, outside the measured window: T1 gets its tick so the reconcile has a write to refuse.
  assert.equal(f.tick("T1").code, 0);
  f.merge("T1");
  f.setEntry("T1", { tickCommit: null });
  writeFileSync(log, "");
  // Skip paths: a non-roadmap item at the route and the tick.
  f.setEntry("T2", { source: "task-registry" });
  assert.equal(f.sh(f.bind(blocks().route, "T2"), f.wt("T2")).code, 0);
  assert.equal(f.tick("T2").code, 0);
  // Refusal paths: an id held twice at the reconcile, the route, the tick and the confirm.
  dupEntry(f, "T1");
  assert.equal(f.sh(f.bind(blocks().reconcile, "T1")).code, 1);
  assert.equal(f.sh(f.bind(blocks().route, "T1"), f.wt("T1")).code, 1);
  assert.equal(f.tick("T1").code, 1);
  // The confirm only reaches its write once the item is merged: mark both twins merged.
  const s = f.state();
  s.items = s.items.map((x) =>
    x.id === "T1" ? { ...x, merged: true, ticked: false } : x,
  );
  writeState(f, s);
  assert.equal(f.sh(f.bind(blocks().confirm, "T1")).code, 1);
  assert.equal(calls(), "", "no network tool was called on any guard path");
});
