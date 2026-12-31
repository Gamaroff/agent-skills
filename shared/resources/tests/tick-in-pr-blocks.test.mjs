/**
 * develop-next Step 3's in-PR tick blocks (task.335), RUN as written.
 *
 * The three fenced blocks that call `tick-in-pr.js` are extracted from
 * skills/develop-next/SKILL.md and run with `bash -u` in a temporary repository
 * with a bare `origin`. The engines are the real ones (copied into the consumer's
 * `.agents/skills/develop-next/references/`, as a bundled install has them); only
 * the forge (`gh`), `push-policy.sh` and `resolve-platform.sh` are stubbed. No
 * assertion greps the SKILL.md: each one reads what the block did to the repo.
 *
 * Run via: node --test shared/resources/tests/tick-in-pr-blocks.test.mjs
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
const SKILL = join(REPO_ROOT, "skills", "develop-next", "SKILL.md");
const SELECTOR = join(REPO_ROOT, "skills/develop-next/scripts/select-next.mjs");
const BUDGET = spawnBudget("TICK_IN_PR_BLOCKS");
const BRANCH = "feature/task.1.x";
const ROADMAP = "docs/development/roadmap.md";
const STATE = ".claude/state/develop-next.state.json";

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

/** The Step 3 blocks that call tick-in-pr.js, by subcommand. */
function blocks() {
  const skill = readFileSync(SKILL, "utf8");
  const from = skill.indexOf("## Step 3 — Merge the green PR");
  const step3 = skill.slice(from, skill.indexOf("\n## Step 4", from));
  const found = [...step3.matchAll(/^( *)```bash\n([\s\S]*?)^ *```$/gm)]
    .map((m) =>
      m[2]
        .split("\n")
        .map((l) => (l.startsWith(m[1]) ? l.slice(m[1].length) : l))
        .join("\n"),
    )
    .filter((b) => b.includes("tick-in-pr.js"));
  const pick = (cmd) => {
    const b = found.filter((x) =>
      new RegExp(`tick-in-pr\\.js"? ${cmd} `).test(x),
    );
    assert.equal(
      b.length,
      1,
      `exactly one Step 3 block runs tick-in-pr.js ${cmd}`,
    );
    return b[0];
  };
  assert.equal(found.length, 3, "route, the tick block and the refusal block");
  return {
    route: pick("route"),
    tick: pick("probe"),
    refusal: pick("refusal"),
  };
}

const BIND = {
  "{prBase}": "develop",
  "{baseBranch}": "develop",
  "{source}": "roadmap",
  "{tickFile}": ROADMAP,
  "{id}": "T1",
  "{commandArg}": "docs/tasks/task.1.x/task.1.x.md",
  "{prBranch}": BRANCH,
  "{pr}": "7",
  "{prUrl}": "https://example.invalid/pr/7",
  "{detail}": "QA PASS 95/100",
  // developNext.roadmapChangeLog, unset: the blocks receive it empty (task.341).
  "{roadmapChangeLog}": "",
  // developNext.roadmapChangeLogTable, unset: empty too (task.348).
  "{roadmapChangeLogTable}": "",
};
const bind = (b, over = {}) =>
  Object.entries({ ...BIND, ...over }).reduce(
    (s, [k, v]) => s.replaceAll(k, v),
    b,
  );
const HISTORY = "docs/development/roadmap-history.md";
const HISTORY_TEXT = [
  "# Roadmap history",
  "",
  "## Change Log",
  "",
  "| Date | Change |",
  "| --- | --- |",
  "| 2026-01-01 | History moved out of the roadmap |",
  "",
].join("\n");

const ROADMAP_TEXT = [
  "# Roadmap",
  "",
  "## PHASE 1 — test",
  "",
  "- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md",
  "- [ ] **T2** Second thing · deps: none · /develop-task docs/tasks/task.2.y/task.2.y.md",
  "",
  "## Change Log",
  "",
  "| Date | Version | Change |",
  "| --- | --- | --- |",
  "| 2026-01-01 | 1.0 | Roadmap created |",
  "",
].join("\n");

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "tick-in-pr-blocks-"));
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
  writeFileSync(join(wt, ".git/info/exclude"), "skills/\n.agents/\n.claude/\n");
  mkdirSync(join(wt, "skills/develop-next/scripts"), { recursive: true });
  symlinkSync(
    SELECTOR,
    join(wt, "skills/develop-next/scripts/select-next.mjs"),
  );
  const refs = join(wt, ".agents/skills/develop-next/references");
  mkdirSync(refs, { recursive: true });
  // Every engine with its siblings, as a bundled references/ directory has them.
  for (const f of readdirSync(RES).filter((n) => n.endsWith(".js")))
    copyFileSync(join(RES, f), join(refs, f));
  writeFileSync(join(refs, "push-policy.sh"), "echo push\n");
  writeFileSync(join(refs, "resolve-platform.sh"), "VCS=github\n");
  mkdirSync(join(wt, "docs/development"), { recursive: true });
  mkdirSync(join(wt, "docs/tasks/task.1.x"), { recursive: true });
  writeFileSync(join(wt, ROADMAP), ROADMAP_TEXT);
  writeFileSync(join(wt, HISTORY), HISTORY_TEXT);
  writeFileSync(
    join(wt, "docs/tasks/task.1.x/task.1.x.md"),
    "---\nstatus: accepted\n---\n",
  );
  writeFileSync(join(wt, "work.txt"), "base\n");
  git(wt, "add", "-A");
  git(wt, "commit", "-q", "-m", "base");
  git(wt, "push", "-q", "-u", "origin", "develop");
  git(wt, "checkout", "-q", "-b", BRANCH);
  writeFileSync(join(wt, "work.txt"), "the item's work\n");
  git(wt, "commit", "-q", "-am", "work");
  git(wt, "push", "-q", "-u", "origin", BRANCH);
  mkdirSync(join(wt, ".claude/state"), { recursive: true });
  writeFileSync(
    join(wt, STATE),
    JSON.stringify({
      item: "T1",
      source: "roadmap",
      merged: false,
      ticked: false,
    }),
  );
  const mergeState = join(dir, "merge-state");
  writeFileSync(mergeState, "CLEAN\n");
  writeFileSync(
    join(bin, "gh"),
    `#!/bin/sh\ncase "$*" in *mergeStateStatus*) cat "${mergeState}" ;; *) exit 3 ;; esac\n`,
  );
  chmodSync(join(bin, "gh"), 0o755);
  const env = { ...GIT_ENV, PATH: `${bin}:${process.env.PATH}` };
  const sh = (block) => {
    let r;
    for (let i = 0; i <= BUDGET.retries; i += 1) {
      r = spawnSync("bash", ["-u", "-c", block], {
        cwd: wt,
        env,
        encoding: "utf8",
        timeout: BUDGET.timeoutMs,
      });
      if (!neverRan(r)) break;
    }
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const writeTickFiles = () => {
    writeFileSync(join(wt, ".claude/state/tick-change.md"), "Landed T1.\n");
    writeFileSync(join(wt, ".claude/state/tick-note.md"), "");
  };
  const state = () => JSON.parse(readFileSync(join(wt, STATE), "utf8"));
  const advanceBase = (mutate, msg) => {
    const other = join(dir, `o-${Math.random().toString(36).slice(2)}`);
    git(dir, "clone", "-q", "-b", "develop", up, other);
    mkdirSync(join(other, "skills/develop-next/scripts"), { recursive: true });
    symlinkSync(
      SELECTOR,
      join(other, "skills/develop-next/scripts/select-next.mjs"),
    );
    writeFileSync(join(other, ".git/info/exclude"), "skills/\n");
    mutate(other);
    git(other, "add", "-A");
    git(other, "commit", "-q", "-m", msg);
    git(other, "push", "-q", "origin", "develop");
  };
  return {
    dir,
    up,
    wt,
    policy: join(refs, "push-policy.sh"),
    mergeState,
    sh,
    writeTickFiles,
    state,
    advanceBase,
    g: (...a) => git(wt, ...a),
  };
}

const leadRows = (text) =>
  text.split("\n").filter((l) => l.includes("**T1 accepted, PR #7**"));

/**
 * Make the push-policy stub push a "race" commit to the item branch from another clone before it
 * answers `push`, so the force-push the block is about to make meets a branch that moved after its
 * guard read it. The fixture checkout then fetches too (an IDE or a background fetch): its tracking
 * ref holds the racer's commit, so a bare `--force-with-lease=<branch>` would match and delete it,
 * and only a lease pinned to the SHA the block checked is refused. Without that fetch the bare and
 * pinned forms behave alike and the test could not tell them apart (task.350; develop-batch's
 * `raceOnPush` in tick-in-pr-batch-blocks.test.mjs is the same shape).
 */
function raceOnPush(f) {
  const other = join(f.dir, "racer");
  git(f.dir, "clone", "-q", "-b", BRANCH, f.up, other);
  writeFileSync(
    f.policy,
    [
      `git -C "${other}" fetch -q origin "${BRANCH}" >/dev/null 2>&1`,
      `git -C "${other}" reset -q --hard "origin/${BRANCH}" >/dev/null 2>&1`,
      `git -C "${other}" commit -q --allow-empty -m "race commit" >/dev/null 2>&1`,
      `git -C "${other}" push -q origin "HEAD:${BRANCH}" >/dev/null 2>&1`,
      `git -C "${f.wt}" fetch -q origin "${BRANCH}" >/dev/null 2>&1`,
      "echo push",
      "",
    ].join("\n"),
  );
  return () => git(f.up, "log", "--format=%s", `refs/heads/${BRANCH}`);
}

/**
 * The recovery a HALT prints, run as the owner would paste it, after a fetch: force-push local HEAD
 * with the lease the HALT names. A HALT that names no pinned lease
 * (`--force-with-lease=<branch>:<sha>`) fails here (task.350).
 */
function runRecovery(f, out) {
  const m = out.match(/--force-with-lease=(\S+?):([0-9a-f]{40})\b/);
  assert.ok(m, `a pinned recovery lease is printed: ${out}`);
  assert.equal(m[1], BRANCH);
  return f.sh(
    `git fetch -q origin ${BRANCH} && git push -q --force-with-lease=${m[1]}:${m[2]} origin HEAD:${BRANCH}`,
  );
}

test("each in-PR block HALTs on an unsubstituted input, before any engine runs", (t) => {
  const f = fixture(t);
  const head = f.g("rev-parse", "HEAD");
  for (const [name, b] of Object.entries(blocks())) {
    const r = f.sh(b);
    assert.equal(r.code, 1, name);
    assert.match(r.out, /^HALT: /, name);
  }
  assert.equal(f.g("rev-parse", "HEAD"), head);
  assert.equal(f.state().tickCommit, undefined);
});

test("route, bound: answers in-task-pr for a PR on the base", (t) => {
  const f = fixture(t);
  const r = f.sh(bind(blocks().route));
  assert.equal(r.code, 0, r.err);
  assert.equal(JSON.parse(r.out).reason, "in-task-pr");
});

test("the tick block on `none`: one accepted-wording commit, pushed, tickCommit recorded; from the base branch it checks out the item branch first", (t) => {
  const f = fixture(t);
  f.g("checkout", "-q", "develop"); // a resume starts on the base
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(f.g("rev-parse", "--abbrev-ref", "HEAD"), BRANCH);
  const head = f.g("rev-parse", "HEAD");
  assert.equal(f.state().tickCommit, head);
  assert.equal(git(f.up, "rev-parse", `refs/heads/${BRANCH}`), head, "pushed");
  assert.deepEqual(f.g("diff", "--name-only", "HEAD^", "HEAD").split("\n"), [
    ROADMAP,
  ]);
  const text = readFileSync(join(f.wt, ROADMAP), "utf8");
  assert.equal(leadRows(text).length, 1);
  assert.doesNotMatch(text, /merged/);
});

test("pre-tick needs-rebase `fresh` (the base moved only elsewhere): no rebase — the tick's parent is the original head (task.335 DoD #12)", (t) => {
  const f = fixture(t);
  const work = f.g("rev-parse", "HEAD");
  f.advanceBase(
    (o) => writeFileSync(join(o, "elsewhere.txt"), "moved\n"),
    "elsewhere",
  );
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"fresh"/);
  assert.equal(f.g("rev-parse", "HEAD^"), work, "not rebased");
  assert.equal(
    git(f.up, "rev-parse", `refs/heads/${BRANCH}`),
    f.g("rev-parse", "HEAD"),
  );
});

test("pre-tick needs-rebase `stale` (the base changed the roadmap): rebase, push, then one tick on the new base (task.335 DoD #12)", (t) => {
  const f = fixture(t);
  f.advanceBase(
    (o) =>
      writeFileSync(
        join(o, ROADMAP),
        `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
      ),
    "roadmap moved",
  );
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"stale"/);
  const head = f.g("rev-parse", "HEAD");
  assert.equal(f.state().tickCommit, head);
  assert.equal(git(f.up, "rev-parse", `refs/heads/${BRANCH}`), head, "pushed");
  assert.equal(
    f.g("merge-base", "HEAD", "origin/develop"),
    git(f.up, "rev-parse", "refs/heads/develop"),
    "rebased onto the base",
  );
  assert.deepEqual(f.g("diff", "--name-only", "HEAD^", "HEAD").split("\n"), [
    ROADMAP,
  ]);
  assert.equal(leadRows(readFileSync(join(f.wt, ROADMAP), "utf8")).length, 1);
});

test("pre-tick needs-rebase `stale` with a conflict: the rebase is aborted, nothing ticked, the run HALTs", (t) => {
  const f = fixture(t);
  const work = f.g("rev-parse", "HEAD");
  f.advanceBase((o) => {
    writeFileSync(join(o, "work.txt"), "a conflicting change\n");
    writeFileSync(
      join(o, ROADMAP),
      `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
    );
  }, "conflict");
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1);
  assert.match(r.out, /HALT: the rebase onto origin\/develop conflicts/);
  assert.equal(f.g("rev-parse", "HEAD"), work);
  assert.ok(!existsSync(join(f.wt, ".git/rebase-merge")));
  assert.equal(f.state().tickCommit, undefined);
});

test("pre-tick `stale` push: a push to the branch after the guard is refused, nothing ticked, and the printed recovery cannot delete it either (task.350)", (t) => {
  const f = fixture(t);
  f.advanceBase(
    (o) =>
      writeFileSync(
        join(o, ROADMAP),
        `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
      ),
    "roadmap moved",
  );
  const lease = git(f.up, "rev-parse", `refs/heads/${BRANCH}`);
  const originLog = raceOnPush(f);
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /"reason":"stale"/);
  assert.match(
    r.out,
    new RegExp(
      `HALT: the rebased branch could not be pushed\\. If origin/feature/task\\.1\\.x still holds ${lease} .*--force-with-lease=feature/task\\.1\\.x:${lease} origin HEAD:feature/task\\.1\\.x`,
    ),
    "the HALT names the SHA the guard checked",
  );
  assert.match(originLog(), /race commit/, "the racer's commit survived");
  assert.equal(f.state().tickCommit, undefined, "nothing ticked");
  writeFileSync(f.policy, "echo push\n");
  const rec = runRecovery(f, r.out);
  assert.notEqual(rec.code, 0, "the pinned recovery is refused");
  assert.match(
    originLog(),
    /race commit/,
    "and the racer's commit still survives",
  );
});

test("a crash between the pre-tick rebase and its push: the resume HALTs on the divergence, ticks nothing and names the owner's push; after that push it ticks once (task.335 QA cycle 5, CR-501)", (t) => {
  const f = fixture(t);
  f.advanceBase(
    (o) =>
      writeFileSync(
        join(o, ROADMAP),
        `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
      ),
    "roadmap moved",
  );
  // The crash: the block's rebase ran, its force-push did not.
  f.g("fetch", "-q", "origin", "develop");
  f.g("rebase", "-q", "origin/develop");
  const rebased = f.g("rev-parse", "HEAD");
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(
    r.out,
    /HALT: origin\/feature\/task\.1\.x carries commits local feature\/task\.1\.x lacks — nothing ticked\. An origin line marked = matches .*git range-diff origin\/develop origin\/feature\/task\.1\.x HEAD, .*force-push local HEAD to origin\/feature\/task\.1\.x with --force-with-lease=feature\/task\.1\.x:[0-9a-f]{40} and re-run/,
  );
  // Both sides are named, so the owner can tell an unpushed rebase from someone else's push (CR-602).
  // Pre-rebase copies are marked `=`, and the base's own commit is not listed (CR-701, task.345):
  // each list is exactly one line, so a base commit that leaked back in breaks the match.
  assert.match(
    r.out,
    /Only on origin\/feature\/task\.1\.x:\n= [0-9a-f]+ work\nOnly on local/,
  );
  assert.match(
    r.out,
    /Only on local feature\/task\.1\.x:\n= [0-9a-f]+ work\nHALT:/,
  );
  assert.doesNotMatch(r.out, /roadmap moved/);
  assert.equal(f.g("rev-parse", "HEAD"), rebased, "nothing ticked");
  assert.equal(f.state().tickCommit, undefined);
  // The owner's push, as the HALT names it (pinned to the SHA the guard checked, task.350); the
  // tick block then ticks once.
  const rec = runRecovery(f, r.out);
  assert.equal(rec.code, 0, rec.out + rec.err);
  f.writeTickFiles();
  const again = f.sh(bind(blocks().tick));
  assert.equal(again.code, 0, again.out + again.err);
  assert.match(again.out, /"reason":"fresh"/);
  assert.equal(f.g("rev-parse", "HEAD^"), rebased);
  const head = f.g("rev-parse", "HEAD");
  assert.equal(git(f.up, "rev-parse", `refs/heads/${BRANCH}`), head, "pushed");
  assert.equal(leadRows(readFileSync(join(f.wt, ROADMAP), "utf8")).length, 1);
});

test("the tick block on `none` with commits pushed to origin from elsewhere: HALT, never a fast-forward — nothing ticked, origin untouched (task.335 QA cycle 6, CR-601)", (t) => {
  const f = fixture(t);
  const work = f.g("rev-parse", "HEAD");
  writeFileSync(join(f.wt, "more.txt"), "pushed from elsewhere\n");
  f.g("add", "more.txt");
  f.g("commit", "-q", "-m", "outside");
  f.g("push", "-q", "origin", `HEAD:${BRANCH}`);
  const outside = f.g("rev-parse", "HEAD");
  f.g("reset", "-q", "--hard", work); // local now lags origin
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(
    r.out,
    /Only on origin\/feature\/task\.1\.x:\n\+ [0-9a-f]+ outside\n/,
  );
  assert.match(
    r.out,
    /An origin line marked \+ matches none of local's own commits — an outside push, a merge, or a commit the base already took — and it needs review first/,
  );
  assert.equal(f.g("rev-parse", "HEAD"), work, "no fast-forward, no tick");
  assert.equal(
    git(f.up, "rev-parse", `refs/heads/${BRANCH}`),
    outside,
    "origin untouched",
  );
  assert.equal(f.state().tickCommit, undefined);
});

test("the divergence listing marks `=` only for copies of local's own commits: a copy the base already holds reads `+`, beside an outside push (task.345 QA cycle 2, T345-QA-1/T345-QA-4)", (t) => {
  const f = fixture(t);
  // A second branch commit whose change the base then takes too: the rebase drops it.
  writeFileSync(join(f.wt, "up.txt"), "upstreamed\n");
  f.g("add", "up.txt");
  f.g("commit", "-q", "-m", "already");
  f.g("push", "-q", "origin", `HEAD:${BRANCH}`);
  f.advanceBase(
    (o) => writeFileSync(join(o, "up.txt"), "upstreamed\n"),
    "base takes it",
  );
  // Someone else pushes to the branch, then the local rebase runs and is never pushed.
  const other = join(f.dir, "outsider");
  git(f.dir, "clone", "-q", "-b", BRANCH, f.up, other);
  writeFileSync(join(other, "more.txt"), "pushed from elsewhere\n");
  git(other, "add", "more.txt");
  git(other, "commit", "-q", "-m", "outside");
  git(other, "push", "-q", "origin", BRANCH);
  f.g("fetch", "-q", "origin");
  f.g("rebase", "-q", "origin/develop");
  const rebased = f.g("rev-parse", "HEAD");
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1, r.out + r.err);
  // Exactly these three origin lines, newest first. `already` has no copy among local's own
  // commits (the rebase dropped it), so it reads `+`: the safe direction, review asked for.
  assert.match(
    r.out,
    /Only on origin\/feature\/task\.1\.x:\n\+ [0-9a-f]+ outside\n\+ [0-9a-f]+ already\n= [0-9a-f]+ work\nOnly on local/,
  );
  assert.match(
    r.out,
    /Only on local feature\/task\.1\.x:\n= [0-9a-f]+ work\nHALT:/,
  );
  assert.equal(f.g("rev-parse", "HEAD"), rebased, "nothing ticked");
});

test("an outside commit whose patch matches a base commit the base later reverted reads `+`, never `=` (task.345 QA cycle 2, T345-QA-4)", (t) => {
  const f = fixture(t);
  f.advanceBase(
    (o) => writeFileSync(join(o, "feature.txt"), "feature\n"),
    "feature",
  );
  f.advanceBase((o) => rmSync(join(o, "feature.txt")), "revert feature");
  // Someone else re-applies the same change on the branch; local rebases and never pushes.
  const other = join(f.dir, "outsider");
  git(f.dir, "clone", "-q", "-b", BRANCH, f.up, other);
  writeFileSync(join(other, "feature.txt"), "feature\n");
  git(other, "add", "feature.txt");
  git(other, "commit", "-q", "-m", "reapply feature");
  git(other, "push", "-q", "origin", BRANCH);
  f.g("fetch", "-q", "origin");
  f.g("rebase", "-q", "origin/develop");
  const rebased = f.g("rev-parse", "HEAD");
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(
    r.out,
    /Only on origin\/feature\/task\.1\.x:\n\+ [0-9a-f]+ reapply feature\n= [0-9a-f]+ work\nOnly on local/,
  );
  assert.equal(f.g("rev-parse", "HEAD"), rebased, "nothing ticked");
  assert.ok(!existsSync(join(f.wt, "feature.txt")), "local lacks the change");
});

test("an outside amend that only re-indents a line reads `=` (a patch-id ignores whitespace), so the HALT certifies no force-push: it names the range-diff comparison first (task.345 QA cycle 3, T345-QA-6)", (t) => {
  const f = fixture(t);
  writeFileSync(join(f.wt, "a.py"), "if x:\n  y()\nz()\n");
  f.g("add", "a.py");
  f.g("commit", "-q", "-m", "indent");
  f.g("push", "-q", "origin", `HEAD:${BRANCH}`);
  f.advanceBase(
    (o) => writeFileSync(join(o, "elsewhere.txt"), "moved\n"),
    "elsewhere",
  );
  // Someone else amends `indent` so z() moves under the if, and force-pushes.
  const other = join(f.dir, "outsider");
  git(f.dir, "clone", "-q", "-b", BRANCH, f.up, other);
  writeFileSync(join(other, "a.py"), "if x:\n  y()\n  z()\n");
  git(other, "commit", "-q", "-a", "--amend", "--no-edit");
  git(other, "push", "-q", "-f", "origin", BRANCH);
  f.g("fetch", "-q", "origin");
  f.g("rebase", "-q", "origin/develop");
  const rebased = f.g("rev-parse", "HEAD");
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1, r.out + r.err);
  // The limitation the caveat exists for: the changed commit still reads `=`.
  assert.match(
    r.out,
    /Only on origin\/feature\/task\.1\.x:\n= [0-9a-f]+ indent\n= [0-9a-f]+ work\nOnly on local/,
  );
  assert.match(
    r.out,
    /patch-id, which ignores whitespace and pairs empty commits: a hint .* not proof\..* Before any force-push, compare the two sides with git range-diff origin\/develop origin\/feature\/task\.1\.x HEAD/,
  );
  assert.doesNotMatch(r.out, /If every origin line is marked =/);
  assert.equal(f.g("rev-parse", "HEAD"), rebased, "nothing ticked");
  assert.equal(
    readFileSync(join(f.wt, "a.py"), "utf8"),
    "if x:\n  y()\nz()\n",
    "local lacks the outside edit",
  );
});

test("an outside merge on origin reads `+`, and the HALT says the range-diff it names skips merges, so every `+` line is reviewed on its own (task.345 QA cycle 4, T345-QA-8)", (t) => {
  const f = fixture(t);
  f.advanceBase(
    (o) => writeFileSync(join(o, "elsewhere.txt"), "moved\n"),
    "elsewhere",
  );
  // Someone else merges the moved base into the branch, adding a file in the merge, and pushes.
  const other = join(f.dir, "outsider");
  git(f.dir, "clone", "-q", "-b", BRANCH, f.up, other);
  git(other, "merge", "-q", "--no-ff", "--no-commit", "origin/develop");
  writeFileSync(join(other, "evil.txt"), "only in the merge\n");
  git(other, "add", "evil.txt");
  git(other, "commit", "-q", "-m", "Merge develop");
  git(other, "push", "-q", "origin", BRANCH);
  f.g("fetch", "-q", "origin");
  f.g("rebase", "-q", "origin/develop");
  const rebased = f.g("rev-parse", "HEAD");
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(
    r.out,
    /Only on origin\/feature\/task\.1\.x:\n\+ [0-9a-f]+ Merge develop\n= [0-9a-f]+ work\nOnly on local/,
  );
  assert.match(
    r.out,
    /git range-diff origin\/develop origin\/feature\/task\.1\.x HEAD, which skips merge commits, so review every \+ line on its own too/,
  );
  assert.equal(f.g("rev-parse", "HEAD"), rebased, "nothing ticked");
  assert.ok(!existsSync(join(f.wt, "evil.txt")), "local lacks the merge");
});

test("the divergence listing HALTs on its own when origin moved only onto base commits — an empty origin list never draws the force-push advice (task.345 QA cycle 2)", (t) => {
  const f = fixture(t);
  const work = f.g("rev-parse", "HEAD");
  f.advanceBase(
    (o) => writeFileSync(join(o, "elsewhere.txt"), "moved\n"),
    "elsewhere",
  );
  // origin's branch is reset to the newer base: nothing on it lies outside origin/develop.
  f.g("fetch", "-q", "origin");
  f.g("push", "-q", "-f", "origin", `origin/develop:refs/heads/${BRANCH}`);
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(
    r.out,
    /HALT: origin\/feature\/task\.1\.x carries commits local feature\/task\.1\.x lacks — nothing ticked, and they could not be listed outside origin\/develop/,
  );
  assert.doesNotMatch(r.out, /--force-with-lease/);
  assert.doesNotMatch(r.out, /Only on origin/);
  assert.equal(f.g("rev-parse", "HEAD"), work, "nothing ticked");
});

test("the divergence listing HALTs on its own when git log cannot list a side — never the force-push advice over an empty list (task.345 QA cycle 1, T345-QA-2)", (t) => {
  const f = fixture(t);
  writeFileSync(join(f.wt, "more.txt"), "pushed from elsewhere\n");
  f.g("add", "more.txt");
  f.g("commit", "-q", "-m", "outside");
  f.g("push", "-q", "origin", `HEAD:${BRANCH}`);
  f.g("reset", "-q", "--hard", "HEAD^"); // local lags origin
  const work = f.g("rev-parse", "HEAD");
  f.writeTickFiles();
  // A base whose remote ref does not exist: both listings carry `^origin/$BASE`, and the origin one
  // fails first (T345-QA-7).
  const r = f.sh(bind(blocks().tick, { "{baseBranch}": "no-such-base" }));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(
    r.out,
    /HALT: origin\/feature\/task\.1\.x carries commits local feature\/task\.1\.x lacks — nothing ticked, and they could not be listed outside origin\/no-such-base/,
  );
  assert.doesNotMatch(r.out, /--force-with-lease/);
  assert.doesNotMatch(r.out, /Only on origin/);
  assert.equal(f.g("rev-parse", "HEAD"), work, "nothing ticked");
});

test("the tick block on a resume (`on-branch`): no second tick, no commit, tickCommit kept", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  const head = f.g("rev-parse", "HEAD");
  writeFileSync(
    join(f.wt, STATE),
    JSON.stringify({ item: "T1", merged: false }),
  );
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"on-branch"/);
  assert.equal(f.g("rev-parse", "HEAD"), head, "no second commit");
  assert.equal(f.state().tickCommit, head, "recorded from the probe");
  assert.equal(leadRows(readFileSync(join(f.wt, ROADMAP), "utf8")).length, 1);
});

test("the tick block HALTs when probe cannot read the branch (unreachable origin), writing nothing", (t) => {
  const f = fixture(t);
  f.g("remote", "set-url", "origin", join(f.dir, "missing.git"));
  const head = f.g("rev-parse", "HEAD");
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 1);
  assert.match(r.out, /HALT: tick-in-pr\.js probe answered unknown/);
  assert.equal(f.g("rev-parse", "HEAD"), head);
  assert.equal(readFileSync(join(f.wt, ROADMAP), "utf8"), ROADMAP_TEXT);
});

test("refusal BLOCKED → WAIT: nothing dropped, the retry not spent", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  const head = f.g("rev-parse", "HEAD");
  writeFileSync(f.mergeState, "BLOCKED\n");
  const r = f.sh(bind(blocks().refusal));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^WAIT: /m);
  assert.equal(f.g("rev-parse", "HEAD"), head);
  assert.notEqual(f.state().tickRetried, true);
  assert.equal(f.state().tickCommit, head);
});

test("refusal DIRTY after another tick reached the base: drop, rebase, push without the tick; the tick block then re-ticks once; a second refusal HALTs with the state kept", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  f.advanceBase((o) => {
    writeFileSync(join(o, "change.md"), "Landed T2.\n");
    execFileSync(
      process.execPath,
      [
        join(RES, "roadmap-tick.js"),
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
        "--wording",
        "accepted",
        "--json",
      ],
      { cwd: o, env: GIT_ENV },
    );
    rmSync(join(o, "change.md"));
  }, "T2 ticked");
  writeFileSync(f.mergeState, "DIRTY\n");
  const r = f.sh(bind(blocks().refusal));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^RETICK: /m);
  assert.equal(f.state().tickRetried, true);
  assert.equal(f.state().tickCommit, null);
  const head = f.g("rev-parse", "HEAD");
  assert.equal(
    git(f.up, "rev-parse", `refs/heads/${BRANCH}`),
    head,
    "rebased branch pushed",
  );
  assert.equal(
    git(f.up, "rev-parse", "refs/heads/develop"),
    f.g("rev-parse", "HEAD^"),
    "rebased onto the base",
  );
  // The tick block again: probe now answers none, and one T1 row lands after T2's.
  f.writeTickFiles();
  const again = f.sh(bind(blocks().tick));
  assert.equal(again.code, 0, again.out + again.err);
  assert.match(
    again.out,
    /"reason":"fresh"/,
    "the refusal already rebased: no second rebase",
  );
  assert.equal(
    f.g("rev-parse", "HEAD^"),
    head,
    "the re-tick sits on the refusal's rebased head",
  );
  const rows = readFileSync(join(f.wt, ROADMAP), "utf8")
    .split("\n")
    .filter((l) => /^\| 20/.test(l));
  assert.equal(leadRows(rows.join("\n")).length, 1);
  assert.deepEqual(
    rows.map((l) => l.split("|")[2].trim()),
    ["1.0", "1.1", "1.2"],
  );
  // A second refusal, the base having changed the roadmap again: it HALTs and keeps the state.
  const tick = f.state().tickCommit;
  f.advanceBase(
    (o) =>
      writeFileSync(
        join(o, ROADMAP),
        `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
      ),
    "roadmap moved again",
  );
  const second = f.sh(bind(blocks().refusal));
  assert.equal(second.code, 1);
  assert.match(
    second.out,
    /HALT: refused again, and the one automatic re-tick is already spent/,
  );
  assert.equal(f.state().tickCommit, tick);
  assert.equal(f.g("rev-parse", "HEAD"), tick);
});

test("refusal block push: a push to the branch after the tick is refused, the state kept for the owner, and the printed recovery cannot delete it either (task.350)", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  const tick = f.state().tickCommit;
  assert.equal(git(f.up, "rev-parse", `refs/heads/${BRANCH}`), tick);
  f.advanceBase(
    (o) =>
      writeFileSync(
        join(o, ROADMAP),
        `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
      ),
    "another item touched the roadmap",
  );
  writeFileSync(f.mergeState, "DIRTY\n");
  const originLog = raceOnPush(f);
  const r = f.sh(bind(blocks().refusal));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(
    r.out,
    new RegExp(
      `HALT: the rebased branch could not be pushed\\. If origin/feature/task\\.1\\.x still holds ${tick} .*--force-with-lease=feature/task\\.1\\.x:${tick} origin HEAD:feature/task\\.1\\.x`,
    ),
    "the HALT names the refused tick commit",
  );
  assert.match(originLog(), /race commit/, "the racer's commit survived");
  assert.equal(f.state().tickCommit, tick, "tickCommit kept");
  writeFileSync(f.policy, "echo push\n");
  const rec = runRecovery(f, r.out);
  assert.notEqual(rec.code, 0, "the pinned recovery is refused");
  assert.match(
    originLog(),
    /race commit/,
    "and the racer's commit still survives",
  );
});

/**
 * Wrap git on the blocks' PATH so every network-shaped call (fetch, ls-remote, pull, remote) is
 * logged, with the command that ran it, before the real git runs. Installed per test, never in
 * fixture(). The real git is resolved
 * from the test's own PATH, which does not hold the fixture's bin, so the shim cannot call itself.
 */
function logNetworkGit(f) {
  const real = execFileSync("sh", ["-c", "command -v git"], {
    encoding: "utf8",
  }).trim();
  const log = join(f.dir, "git-network.log");
  writeFileSync(log, "");
  const shim = join(f.dir, "bin", "git");
  writeFileSync(
    shim,
    [
      "#!/bin/sh",
      'for a in "$@"; do',
      `  case "$a" in fetch|ls-remote|pull|remote) printf '%s %s\\n' "$(ps -o comm= -p $PPID | tr -d ' ')" "$*" >> "${log}"; break ;; esac`,
      "done",
      `exec "${real}" "$@"`,
      "",
    ].join("\n"),
  );
  chmodSync(shim, 0o755);
  return () => readFileSync(log, "utf8");
}

test("the pinned leases add no network call on the item branch: the stale arm and the refusal block neither fetch nor ls-remote it (task.350 P1)", (t) => {
  const f = fixture(t);
  f.advanceBase(
    (o) =>
      writeFileSync(
        join(o, ROADMAP),
        `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
      ),
    "roadmap moved",
  );
  f.writeTickFiles();
  const network = logNetworkGit(f);
  const tick = f.sh(bind(blocks().tick));
  assert.equal(tick.code, 0, tick.out + tick.err);
  assert.match(tick.out, /"reason":"stale"/);
  f.advanceBase(
    (o) =>
      writeFileSync(
        join(o, ROADMAP),
        `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
      ),
    "another item touched the roadmap",
  );
  writeFileSync(f.mergeState, "DIRTY\n");
  const refusal = f.sh(bind(blocks().refusal));
  assert.equal(refusal.code, 0, refusal.out + refusal.err);
  // Each line is "<parent command> <git args>". The engines (node) fetch the branch and the base by
  // design and are unchanged by task.350; what P1 holds is the blocks' own shell lines.
  const own = network()
    .split("\n")
    .filter((l) => l && !/^\S*node/.test(l));
  // Calibration: the refusal block's own `git fetch -q origin "$BASE"` is logged, so the shim and
  // the parent split both work.
  assert.ok(
    own.some((l) => /fetch -q origin develop$/.test(l)),
    `the shim saw the blocks' own fetch: ${own.join(" | ")}`,
  );
  assert.deepEqual(
    own.filter((l) => l.includes(BRANCH)),
    [],
    "no network call of the blocks' own names the item branch",
  );
});

test("a HALT after a successful rebase (the force-push refused) resumes as probe `unknown`, never a fast-forward; the owner's push lets the tick block re-tick (task.335 QA cycle 3, CR-301)", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  const oldTick = f.state().tickCommit;
  f.advanceBase((o) => {
    writeFileSync(
      join(o, ROADMAP),
      `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
    );
  }, "another item touched the roadmap");
  // origin refuses the rebased branch's force-push.
  git(f.up, "config", "receive.denyNonFastForwards", "true");
  writeFileSync(f.mergeState, "DIRTY\n");
  const r = f.sh(bind(blocks().refusal));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(
    r.out,
    /HALT: the rebased branch could not be pushed\. If origin\/feature\/task\.1\.x still holds [0-9a-f]{40} .*--force-with-lease=feature\/task\.1\.x:[0-9a-f]{40} origin HEAD:feature\/task\.1\.x/,
  );
  assert.equal(git(f.up, "rev-parse", `refs/heads/${BRANCH}`), oldTick);
  const rebased = f.g("rev-parse", "HEAD");
  // Resume: local carries commits origin lacks, so probe answers unknown and nothing moves.
  f.writeTickFiles();
  const resume = f.sh(bind(blocks().tick));
  assert.equal(resume.code, 1, resume.out + resume.err);
  assert.match(resume.out, /HALT: tick-in-pr\.js probe answered unknown/);
  assert.equal(f.g("rev-parse", "HEAD"), rebased, "no fast-forward, no reset");
  // The owner's recovery, as the HALT names it, then the tick block re-ticks once.
  git(f.up, "config", "receive.denyNonFastForwards", "false");
  const rec = runRecovery(f, r.out);
  assert.equal(rec.code, 0, rec.out + rec.err);
  f.writeTickFiles();
  const again = f.sh(bind(blocks().tick));
  assert.equal(again.code, 0, again.out + again.err);
  assert.match(again.out, /"reason":"none"/);
  assert.equal(f.g("rev-parse", "HEAD^"), rebased);
  assert.equal(leadRows(readFileSync(join(f.wt, ROADMAP), "utf8")).length, 1);
  // The recorded tick moved to the re-tick (task.346, T335-CR-305).
  assert.equal(
    f.state().tickCommit,
    f.g("rev-parse", "HEAD"),
    "tickCommit is the re-tick",
  );
  assert.notEqual(f.state().tickCommit, oldTick);
});

test("refusal DIRTY or BEHIND when the base moved only outside the tick file: HALT before drop — nothing reset, the retry unspent, tickCommit kept (task.335 DoD #12)", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  const tick = f.state().tickCommit;
  f.advanceBase(
    (o) => writeFileSync(join(o, "elsewhere.txt"), "moved\n"),
    "elsewhere",
  );
  for (const state of ["DIRTY", "BEHIND"]) {
    writeFileSync(f.mergeState, `${state}\n`);
    const r = f.sh(bind(blocks().refusal));
    assert.equal(r.code, 1, state);
    assert.match(r.out, /"why":"not-the-tick"/, state);
    assert.match(
      r.out,
      /HALT: the merge refusal is not one a re-tick cures/,
      state,
    );
    assert.equal(f.g("rev-parse", "HEAD"), tick, `${state}: nothing dropped`);
    assert.notEqual(
      f.state().tickRetried,
      true,
      `${state}: the retry is not spent`,
    );
    assert.equal(f.state().tickCommit, tick, `${state}: tickCommit kept`);
  }
});

test("refusal DIRTY with a conflict outside the tick: the rebase is aborted and the run HALTs", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  f.advanceBase((o) => {
    writeFileSync(join(o, "work.txt"), "a conflicting change\n");
    writeFileSync(
      join(o, ROADMAP),
      `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
    );
  }, "conflict");
  writeFileSync(f.mergeState, "DIRTY\n");
  const r = f.sh(bind(blocks().refusal));
  assert.equal(r.code, 1);
  assert.match(
    r.out,
    /HALT: the rebase onto origin\/develop conflicts outside the tick/,
  );
  assert.ok(
    !existsSync(join(f.wt, ".git/rebase-merge")),
    "no rebase left in progress",
  );
  assert.ok(
    !existsSync(join(f.wt, ".git/rebase-apply")),
    "no rebase left in progress",
  );
  assert.equal(f.g("status", "--porcelain", "--untracked-files=no"), "");
});

test("a resume after the refusal block HALTed past `drop` fast-forwards to origin's tick, pushes, and records it (task.335 QA cycle 2, CR-201)", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  const tick = f.state().tickCommit;
  f.advanceBase((o) => {
    writeFileSync(join(o, "work.txt"), "a conflicting change\n");
    writeFileSync(
      join(o, ROADMAP),
      `${readFileSync(join(o, ROADMAP), "utf8")}\n`,
    );
  }, "conflict");
  writeFileSync(f.mergeState, "DIRTY\n");
  assert.equal(f.sh(bind(blocks().refusal)).code, 1, "HALTs after drop");
  // The strand: local is the dropped HEAD, origin still carries the tick.
  assert.equal(f.g("rev-parse", "HEAD"), `${f.g("rev-parse", `${tick}^`)}`);
  assert.equal(git(f.up, "rev-parse", `refs/heads/${BRANCH}`), tick);
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"on-branch"/);
  assert.equal(f.g("rev-parse", "HEAD"), tick, "fast-forwarded to the tick");
  assert.equal(f.state().tickCommit, tick);
  assert.equal(leadRows(readFileSync(join(f.wt, ROADMAP), "utf8")).length, 1);
  // A second refusal after the resume: the retry was spent before `drop` (task.346, T335-CR-305),
  // so it stays spent across the resume and nothing is reset, rebased or pushed.
  assert.equal(f.state().tickRetried, true, "spent by the first refusal");
  const originBefore = git(f.up, "rev-parse", `refs/heads/${BRANCH}`);
  const second = f.sh(bind(blocks().refusal));
  assert.equal(second.code, 1, second.out + second.err);
  assert.match(
    second.out,
    /HALT: refused again, and the one automatic re-tick is already spent/,
  );
  assert.equal(f.state().tickCommit, tick, "tickCommit kept");
  assert.equal(f.g("rev-parse", "HEAD"), tick, "local HEAD still the tick");
  assert.equal(
    git(f.up, "rev-parse", `refs/heads/${BRANCH}`),
    originBefore,
    "origin's branch unchanged",
  );
});

// ── Step 4's in-task-pr confirm (task.335 QA cycle 1, CR-1 and QA-2) ─────────
// Step 3 writes `merged: true` alone; on a fresh run this block is what writes
// `ticked: true` under in-task-pr, so every route that committed no tick still
// reaches the `pr` fallback, and a tick that did arrive is never written twice.

/** The Step 4 block that confirms an in-PR tick arrived with the merge. */
function step4Block() {
  const skill = readFileSync(SKILL, "utf8");
  const from = skill.indexOf("\n## Step 4");
  const step4 = skill.slice(from, skill.indexOf("\n## Step 5", from));
  const found = [...step4.matchAll(/^( *)```bash\n([\s\S]*?)^ *```$/gm)]
    .map((m) => m[2])
    .filter((b) => b.includes("# Step 4, in-task-pr:"));
  assert.equal(found.length, 1, "exactly one Step 4 in-task-pr block");
  return found[0];
}

/** Merge the item branch into develop the way the PR merge would, and record it. */
function mergeItem(f, extraState = {}) {
  f.g("checkout", "-q", "develop");
  f.g("merge", "-q", "--no-ff", "-m", "Merge PR #7", BRANCH);
  f.g("push", "-q", "origin", "develop");
  const s = f.state();
  writeFileSync(
    join(f.wt, STATE),
    JSON.stringify({ ...s, merged: true, ticked: false, ...extraState }),
  );
}

const docsBranches = (f) =>
  f
    .g("for-each-ref", "--format=%(refname)", "refs/heads", "refs/remotes")
    .split("\n")
    .filter((r) => r.includes("docs/"));

test("Step 4 in-task-pr: the tick arrived with the merge → TICKED, ticked: true, nothing written, no docs branch", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  mergeItem(f);
  const before = readFileSync(join(f.wt, ROADMAP), "utf8");
  const head = f.g("rev-parse", "HEAD");
  const r = f.sh(bind(step4Block()));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^TICKED: /m);
  assert.equal(f.state().ticked, true);
  assert.equal(readFileSync(join(f.wt, ROADMAP), "utf8"), before);
  assert.equal(f.g("rev-parse", "HEAD"), head, "no commit");
  assert.deepEqual(docsBranches(f), []);
});

test("Step 4 in-task-pr: a tick in the merged wording on the base is the same tick → TICKED", (t) => {
  const f = fixture(t);
  f.g("checkout", "-q", "develop");
  f.writeTickFiles();
  const w = spawnSync(
    "node",
    [
      ".agents/skills/develop-next/references/roadmap-tick.js",
      "--file",
      ROADMAP,
      "--item",
      "T1",
      "--pr",
      "7",
      "--pr-url",
      "https://example.invalid/pr/7",
      "--change-file",
      ".claude/state/tick-change.md",
      "--json",
    ],
    { cwd: f.wt, env: GIT_ENV, encoding: "utf8" },
  );
  assert.equal(w.status, 0, w.stdout + w.stderr);
  assert.match(readFileSync(join(f.wt, ROADMAP), "utf8"), /accepted \+ merged/);
  writeFileSync(
    join(f.wt, STATE),
    JSON.stringify({ item: "T1", merged: true, ticked: false }),
  );
  const r = f.sh(bind(step4Block()));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^TICKED: /m);
  assert.equal(f.state().ticked, true);
});

test("Step 4 in-task-pr: merged with no in-PR tick (route pr) → ROUTE pr naming why; ticked stays false, nothing written", (t) => {
  const f = fixture(t);
  mergeItem(f, { tickCommit: null });
  const r = f.sh(bind(step4Block()));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^ROUTE pr: no in-PR tick was committed/m);
  assert.equal(f.state().ticked, false);
  assert.equal(readFileSync(join(f.wt, ROADMAP), "utf8"), ROADMAP_TEXT);
  assert.deepEqual(docsBranches(f), []);
});

test("Step 4 in-task-pr: a tick commit that never reached the base → ROUTE pr naming the missing commit; ticked stays false", (t) => {
  const f = fixture(t);
  // The tick commit exists on the item branch, but the merge took the commit before it.
  f.writeTickFiles();
  assert.equal(f.sh(bind(blocks().tick)).code, 0);
  const tick = f.state().tickCommit;
  f.g("checkout", "-q", "develop");
  f.g("merge", "-q", "--no-ff", "-m", "Merge PR #7", `${tick}^`);
  writeFileSync(
    join(f.wt, STATE),
    JSON.stringify({
      item: "T1",
      merged: true,
      ticked: false,
      tickCommit: tick,
    }),
  );
  const r = f.sh(bind(step4Block()));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^ROUTE pr: the tick commit did not reach the base/m);
  assert.equal(f.state().ticked, false);
});

test("Step 4 in-task-pr: a row ticked for another PR → HALT, ticked stays false", (t) => {
  const f = fixture(t);
  mergeItem(f);
  const r = f.sh(
    bind(step4Block()).replace('PR="7"', 'PR="8"').replace("/pr/7", "/pr/8"),
  );
  // The row is unticked here, so another PR's check reads would-tick; make it ticked by PR 7 first.
  assert.equal(r.code, 0);
  f.writeTickFiles();
  const w = spawnSync(
    "node",
    [
      ".agents/skills/develop-next/references/roadmap-tick.js",
      "--file",
      ROADMAP,
      "--item",
      "T1",
      "--pr",
      "7",
      "--pr-url",
      "https://example.invalid/pr/7",
      "--change-file",
      ".claude/state/tick-change.md",
      "--json",
    ],
    { cwd: f.wt, env: GIT_ENV, encoding: "utf8" },
  );
  assert.equal(w.status, 0, w.stdout + w.stderr);
  const h = f.sh(
    bind(step4Block()).replace('PR="7"', 'PR="8"').replace("/pr/7", "/pr/8"),
  );
  assert.equal(h.code, 1, h.out + h.err);
  assert.match(h.out, /^HALT: roadmap-tick\.js --check answered ticked-other/m);
  assert.equal(f.state().ticked, false);
});

test("Step 4 in-task-pr block HALTs on an unsubstituted input, writing nothing", (t) => {
  const f = fixture(t);
  const r = f.sh(step4Block());
  assert.equal(r.code, 1);
  assert.match(r.out, /^HALT: /);
  assert.equal(f.state().ticked, false);
});

// ── developNext.roadmapChangeLog (task.341) ──────────────────────────────────

test("the tick block in path mode: one commit holding the roadmap and the history file, the log row in the history file", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick, { "{roadmapChangeLog}": HISTORY }));
  assert.equal(r.code, 0, r.out + r.err);
  const head = f.g("rev-parse", "HEAD");
  assert.equal(f.state().tickCommit, head);
  assert.deepEqual(
    f.g("diff", "--name-only", "HEAD^", "HEAD").split("\n").sort(),
    [HISTORY, ROADMAP].sort(),
  );
  assert.equal(leadRows(readFileSync(join(f.wt, HISTORY), "utf8")).length, 1);
  const roadmap = readFileSync(join(f.wt, ROADMAP), "utf8");
  assert.equal(
    leadRows(roadmap).length,
    0,
    "no log row in the roadmap's own table",
  );
  assert.match(roadmap, /- \[x\] \*\*T1\*\*/);
  assert.equal(
    f.g("status", "--porcelain", "--untracked-files=no"),
    "",
    "nothing left unstaged",
  );
});

test("task.348: the Step 3 tick block passes roadmapChangeLogTable with a path — a number past the last table is no-change-log, table 1 ticks; with none it is not passed", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  const bad = f.sh(
    bind(blocks().tick, {
      "{roadmapChangeLog}": HISTORY,
      "{roadmapChangeLogTable}": "9",
    }),
  );
  assert.notEqual(bad.code, 0, bad.out + bad.err);
  assert.match(bad.out + bad.err, /no-change-log/);
  assert.match(bad.out + bad.err, /table 9 does not exist/);
  assert.equal(leadRows(readFileSync(join(f.wt, HISTORY), "utf8")).length, 0);
  f.writeTickFiles(); // the block removes them after a run
  const good = f.sh(
    bind(blocks().tick, {
      "{roadmapChangeLog}": HISTORY,
      "{roadmapChangeLogTable}": "1",
    }),
  );
  assert.equal(good.code, 0, good.out + good.err);
  assert.equal(leadRows(readFileSync(join(f.wt, HISTORY), "utf8")).length, 1);
  const g = fixture(t);
  g.writeTickFiles();
  const none = g.sh(
    bind(blocks().tick, {
      "{roadmapChangeLog}": "none",
      "{roadmapChangeLogTable}": "1",
    }),
  );
  assert.equal(none.code, 0, none.out + none.err);
  assert.match(none.out, /"reason":"ticked-no-log"/);
});

test("task.348: Step 4 in-task-pr passes roadmapChangeLogTable — a number past the last table never reads as TICKED", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(
    f.sh(bind(blocks().tick, { "{roadmapChangeLog}": HISTORY })).code,
    0,
  );
  mergeItem(f);
  const bad = f.sh(
    bind(step4Block(), {
      "{roadmapChangeLog}": HISTORY,
      "{roadmapChangeLogTable}": "9",
    }),
  );
  assert.doesNotMatch(bad.out, /^TICKED:/m);
  assert.match(bad.out + bad.err, /no-change-log/);
  assert.equal(f.state().ticked, false);
  const good = f.sh(
    bind(step4Block(), {
      "{roadmapChangeLog}": HISTORY,
      "{roadmapChangeLogTable}": "1",
    }),
  );
  assert.equal(good.code, 0, good.out + good.err);
  assert.match(good.out, /^TICKED:/m);
});

test("the tick block in `none` mode: the row ticked, no log row anywhere, one file in the commit", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  const r = f.sh(bind(blocks().tick, { "{roadmapChangeLog}": "none" }));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"ticked-no-log"/);
  assert.deepEqual(f.g("diff", "--name-only", "HEAD^", "HEAD").split("\n"), [
    ROADMAP,
  ]);
  assert.equal(leadRows(readFileSync(join(f.wt, ROADMAP), "utf8")).length, 0);
  assert.equal(readFileSync(join(f.wt, HISTORY), "utf8"), HISTORY_TEXT);
});

test("Step 4 in-task-pr in `none` mode: merged with no in-PR tick → would-tick-no-log routes to ROUTE pr", (t) => {
  const f = fixture(t);
  mergeItem(f, { tickCommit: null });
  const r = f.sh(bind(step4Block(), { "{roadmapChangeLog}": "none" }));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /"reason":"would-tick-no-log"/);
  assert.match(r.out, /^ROUTE pr: no in-PR tick was committed/m);
  assert.equal(f.state().ticked, false);
  assert.equal(readFileSync(join(f.wt, ROADMAP), "utf8"), ROADMAP_TEXT);
});

test("Step 4 in-task-pr in path mode: the two-file tick arrived with the merge → TICKED", (t) => {
  const f = fixture(t);
  f.writeTickFiles();
  assert.equal(
    f.sh(bind(blocks().tick, { "{roadmapChangeLog}": HISTORY })).code,
    0,
  );
  mergeItem(f);
  const r = f.sh(bind(step4Block(), { "{roadmapChangeLog}": HISTORY }));
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^TICKED:/m);
  assert.equal(f.state().ticked, true);
});
