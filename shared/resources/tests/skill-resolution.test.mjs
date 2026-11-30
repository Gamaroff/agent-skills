// skill-resolution — task 311. The Skill tool can load a user-level copy of a sub-skill in place of
// this repository's; `check` compares the base directory the tool reported against the repository's
// own homes for that name. Each case builds REAL directories and symlinks: the engine resolves
// symlinks, and a fake path would only test the fake.

import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnBudget } from "../spawn-budget.mjs";

const BUDGET = spawnBudget("SKILL_RESOLUTION");
const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const ENGINE_PATH = join(__dirname, "..", "skill-resolution.js");
const eng = require(ENGINE_PATH);

const made = [];
after(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

function tmp(prefix) {
  const d = mkdtempSync(join(tmpdir(), prefix));
  made.push(d);
  return d;
}

// A repository shape: <root>/skills/<name>/SKILL.md, with the harness directory a symlink to it,
// as it is on a development checkout (`.claude/skills` -> `skills`).
function makeRepo(name) {
  const root = tmp("skill-resolution-repo-");
  mkdirSync(join(root, "skills", name), { recursive: true });
  writeFileSync(join(root, "skills", name, "SKILL.md"), "# repo copy\n");
  mkdirSync(join(root, ".claude"), { recursive: true });
  symlinkSync(join(root, "skills"), join(root, ".claude", "skills"));
  return root;
}

// The shadow: a same-named copy under a user-level directory, outside the repository.
function makeSynced(name) {
  const home = tmp("skill-resolution-home-");
  const dir = join(home, ".claude", "skills", "synced", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), "# user-level copy\n");
  return dir;
}

test("a repository path classifies as repo", () => {
  const root = makeRepo("finalise");
  const r = eng.classify({
    name: "finalise",
    baseDir: join(root, "skills", "finalise"),
    root,
  });
  assert.equal(r.reason, "repo");
  assert.equal(eng.exitCodeFor(r.reason), 0);
});

test("the harness path, a symlink into the repository, classifies as repo", () => {
  const root = makeRepo("qa-task");
  const r = eng.classify({
    name: "qa-task",
    baseDir: join(root, ".claude", "skills", "qa-task"),
    root,
  });
  assert.equal(r.reason, "repo");
});

test("a synced user-level path classifies as shadowed", () => {
  const root = makeRepo("finalise");
  const r = eng.classify({
    name: "finalise",
    baseDir: makeSynced("finalise"),
    root,
  });
  assert.equal(r.reason, "shadowed");
  assert.equal(eng.exitCodeFor(r.reason), 1);
});

test("a user-level symlink that points into the repository is the repository's copy", () => {
  const root = makeRepo("create-pr");
  const home = tmp("skill-resolution-link-");
  const link = join(home, "create-pr");
  symlinkSync(join(root, "skills", "create-pr"), link);
  assert.equal(
    eng.classify({ name: "create-pr", baseDir: link, root }).reason,
    "repo",
  );
});

test("a missing path classifies as unreadable, never as repo", () => {
  const root = makeRepo("review-pr");
  const r = eng.classify({
    name: "review-pr",
    baseDir: join(root, "no-such-dir"),
    root,
  });
  assert.equal(r.reason, "unreadable");
  assert.equal(eng.exitCodeFor(r.reason), 1);
});

test("the repository's copy of another skill does not vouch for this name", () => {
  const root = makeRepo("finalise");
  mkdirSync(join(root, "skills", "qa-task"), { recursive: true });
  const r = eng.classify({
    name: "finalise",
    baseDir: join(root, "skills", "qa-task"),
    root,
  });
  assert.equal(r.reason, "shadowed");
});

test("a bad name, an empty base directory or a non-directory root is a usage error", () => {
  const root = makeRepo("finalise");
  const base = join(root, "skills", "finalise");
  assert.equal(
    eng.classify({ name: "../x", baseDir: base, root }).reason,
    "usage",
  );
  assert.equal(
    eng.classify({ name: "finalise", baseDir: "", root }).reason,
    "usage",
  );
  assert.equal(
    eng.classify({ name: "finalise", baseDir: base, root: join(root, "nope") })
      .reason,
    "usage",
  );
  assert.equal(eng.exitCodeFor("usage"), 2);
});

function cli(args) {
  const r = spawnSync(process.execPath, [ENGINE_PATH, ...args], {
    encoding: "utf8",
    timeout: BUDGET.timeoutMs,
  });
  assert.notEqual(
    r.status,
    null,
    `engine did not finish: ${r.error ?? r.signal}`,
  );
  return r;
}

test("CLI: the exit code and the JSON reason agree for repo, shadowed and unreadable", () => {
  const root = makeRepo("finalise");
  const repo = cli([
    "check",
    "--name",
    "finalise",
    "--base-dir",
    join(root, "skills", "finalise"),
    "--root",
    root,
    "--json",
  ]);
  assert.equal(repo.status, 0);
  assert.equal(JSON.parse(repo.stdout).reason, "repo");

  const shadow = cli([
    "check",
    "--name",
    "finalise",
    "--base-dir",
    makeSynced("finalise"),
    "--root",
    root,
    "--json",
  ]);
  assert.equal(shadow.status, 1);
  assert.equal(JSON.parse(shadow.stdout).reason, "shadowed");

  const gone = cli([
    "check",
    "--name",
    "finalise",
    "--base-dir",
    join(root, "gone"),
    "--root",
    root,
    "--json",
  ]);
  assert.equal(gone.status, 1);
  assert.equal(JSON.parse(gone.stdout).reason, "unreadable");
});

test("CLI: a missing flag or an unknown command exits 2 with reason usage", () => {
  const noFlag = cli([
    "check",
    "--name",
    "finalise",
    "--root",
    tmp("skill-resolution-usage-"),
    "--json",
  ]);
  assert.equal(noFlag.status, 2);
  assert.equal(JSON.parse(noFlag.stdout).reason, "usage");
  const unknown = cli(["frobnicate", "--json"]);
  assert.equal(unknown.status, 2);
  assert.equal(JSON.parse(unknown.stdout).reason, "usage");
});

// ── task 323: the load record ───────────────────────────────────────────────
//
// `check` writes skill_loads.<name> on a present pipeline lock; `loaded` reads it. Every case runs
// the real CLI over a real lock file and, where the case needs it, the real advance-pipeline-lock.sh
// beside the engine — the record's invalidation lives in that helper.

const PAST = "2020-01-01T00:00:00Z";

function lockDir() {
  const d = tmp("skill-resolution-lock-");
  mkdirSync(join(d, "state"), { recursive: true });
  return {
    lock: join(d, "state", "lock"),
    snap: join(d, "state", "last-halt.json"),
    dir: d,
  };
}

function writeLock(lock, obj) {
  writeFileSync(lock, `${JSON.stringify(obj)}\n`);
}

function readLockFile(lock) {
  return JSON.parse(readFileSync(lock, "utf8"));
}

function run(args, env, engine = ENGINE_PATH) {
  const r = spawnSync(process.execPath, [engine, ...args], {
    encoding: "utf8",
    timeout: BUDGET.timeoutMs,
    env: { ...process.env, ...env },
  });
  assert.notEqual(
    r.status,
    null,
    `engine did not finish: ${r.error ?? r.signal}`,
  );
  return r;
}

function checkRepo(root, name, env, engine) {
  return run(
    [
      "check",
      "--name",
      name,
      "--base-dir",
      join(root, "skills", name),
      "--root",
      root,
      "--json",
    ],
    env,
    engine,
  );
}

function loaded(name, env, engine) {
  const r = run(["loaded", "--name", name, "--json"], env, engine);
  return { ...JSON.parse(r.stdout), status: r.status };
}

function pauseLock(lock, at) {
  const cur = readLockFile(lock);
  cur.paused = { at, step: cur.current_step ?? 7, reason: "precompact" };
  writeLock(lock, cur);
}

test("load record: check after the lock was made → loaded answers recorded", () => {
  const root = makeRepo("finalise");
  const { lock } = lockDir();
  writeLock(lock, { current_step: 7 });
  const c = checkRepo(root, "finalise", { PIPELINE_LOCK: lock });
  assert.equal(c.status, 0);
  const rec = readLockFile(lock).skill_loads.finalise;
  assert.equal(rec.reason, "repo");
  assert.match(rec.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  const l = loaded("finalise", { PIPELINE_LOCK: lock });
  assert.equal(l.reason, "recorded");
  assert.equal(l.status, 0);
});

test("load record: no check → not-recorded, exit 1", () => {
  const { lock } = lockDir();
  writeLock(lock, {
    current_step: 7,
    skill_loads: { other: { at: PAST, reason: "repo" } },
  });
  const l = loaded("finalise", { PIPELINE_LOCK: lock });
  assert.equal(l.reason, "not-recorded");
  assert.equal(l.status, 1);
});

test("load record: check, then a pause mark → not-recorded", () => {
  const { lock } = lockDir();
  writeLock(lock, {
    current_step: 7,
    skill_loads: { finalise: { at: PAST, reason: "repo" } },
  });
  pauseLock(lock, "2020-01-01T00:00:01Z");
  assert.equal(
    loaded("finalise", { PIPELINE_LOCK: lock }).reason,
    "not-recorded",
  );
});

test("load record: check, a pause, the pause cleared → not-recorded (last_pause_at kept)", () => {
  const { lock, snap } = lockDir();
  writeLock(lock, {
    current_step: 7,
    skill_loads: { finalise: { at: PAST, reason: "repo" } },
  });
  pauseLock(lock, "2020-01-01T00:00:01Z");
  const helper = join(__dirname, "..", "advance-pipeline-lock.sh");
  const r = spawnSync("bash", [helper, "--clear-pause"], {
    env: { ...process.env, PIPELINE_LOCK: lock, PIPELINE_HALT_SNAPSHOT: snap },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  const cur = readLockFile(lock);
  assert.equal(cur.paused, undefined);
  assert.equal(cur.last_pause_at, "2020-01-01T00:00:01Z");
  assert.equal(
    loaded("finalise", { PIPELINE_LOCK: lock }).reason,
    "not-recorded",
  );
});

test("load record: a pause, then check while the mark is set → recorded; mark gone, snapshot consumed", () => {
  const root = makeRepo("finalise");
  const { lock, snap, dir } = lockDir();
  writeLock(lock, { current_step: 7, task_or_story_directory: dir });
  pauseLock(lock, PAST);
  writeFileSync(
    snap,
    `${JSON.stringify({ current_step: 7, task_or_story_directory: dir, pause_reason: "precompact", paused_at: PAST, halt_step: 7 })}\n`,
  );
  const env = { PIPELINE_LOCK: lock, PIPELINE_HALT_SNAPSHOT: snap };
  const c = checkRepo(root, "finalise", env);
  assert.equal(c.status, 0);
  assert.equal(
    JSON.parse(c.stdout).reason,
    "repo",
    "check's JSON is unchanged by the write",
  );
  const cur = readLockFile(lock);
  assert.equal(cur.paused, undefined, "the mark is cleared");
  assert.equal(cur.last_pause_at, PAST);
  assert.equal(existsSync(snap), false, "the pause's snapshot is consumed");
  assert.equal(loaded("finalise", env).reason, "recorded");
});

test("load record: with no advance-pipeline-lock.sh beside the script, the mark stays and the load records", () => {
  const root = makeRepo("finalise");
  const alone = tmp("skill-resolution-alone-");
  const engine = join(alone, "skill-resolution.js");
  copyFileSync(ENGINE_PATH, engine);
  const { lock } = lockDir();
  writeLock(lock, { current_step: 7 });
  pauseLock(lock, PAST);
  const c = checkRepo(root, "finalise", { PIPELINE_LOCK: lock }, engine);
  assert.equal(c.status, 0);
  const cur = readLockFile(lock);
  assert.equal(cur.paused.at, PAST, "the mark stays");
  assert.equal(
    loaded("finalise", { PIPELINE_LOCK: lock }, engine).reason,
    "recorded",
  );
});

test("load record: a load made while the clear could not run reads stale once the mark is cleared, even after a repeat compaction (T323-QA-10, -11)", () => {
  const root = makeRepo("finalise");
  const alone = tmp("skill-resolution-alone-");
  const engine = join(alone, "skill-resolution.js");
  copyFileSync(ENGINE_PATH, engine);
  const helper = join(__dirname, "..", "advance-pipeline-lock.sh");
  const clear = (lock, snap) =>
    spawnSync("bash", [helper, "--clear-pause"], {
      env: {
        ...process.env,
        PIPELINE_LOCK: lock,
        PIPELINE_HALT_SNAPSHOT: snap,
      },
      encoding: "utf8",
    });
  // Must catch (T323-QA-11): a load under a standing mark, then a second compaction — the
  // PreCompact hook's already-paused branch writes nothing to the lock — then the clear. The load
  // may have come before that compaction, so it must read stale.
  for (const prior of [undefined, "2019-01-01T00:00:00Z"]) {
    const { lock, snap } = lockDir();
    writeLock(
      lock,
      prior === undefined
        ? { current_step: 7 }
        : { current_step: 7, last_pause_at: prior },
    );
    pauseLock(lock, PAST);
    checkRepo(root, "finalise", { PIPELINE_LOCK: lock }, engine);
    assert.equal(readLockFile(lock).paused.at, PAST, "the mark stays");
    // The repeat compaction: no write.
    assert.equal(clear(lock, snap).status, 0);
    assert.equal(readLockFile(lock).last_pause_at, PAST);
    assert.equal(
      loaded("finalise", { PIPELINE_LOCK: lock }).reason,
      "not-recorded",
      `prior last_pause_at ${prior}: a load that may precede a repeat compaction stays stale`,
    );
    // Must leave alone: one more load, with the helper, clears it.
    checkRepo(root, "finalise", { PIPELINE_LOCK: lock });
    assert.equal(
      loaded("finalise", { PIPELINE_LOCK: lock }).reason,
      "recorded",
      "a load after the clear is current",
    );
  }
  // Must still catch: a later pause after that clear.
  {
    const { lock, snap } = lockDir();
    writeLock(lock, { current_step: 7 });
    pauseLock(lock, PAST);
    checkRepo(root, "finalise", { PIPELINE_LOCK: lock }, engine);
    assert.equal(clear(lock, snap).status, 0);
    pauseLock(lock, "2021-01-01T00:00:00Z");
    assert.equal(clear(lock, snap).status, 0);
    assert.equal(
      loaded("finalise", { PIPELINE_LOCK: lock }).reason,
      "not-recorded",
    );
  }
});

test("load record: a record in the same second as the pause is not later → not-recorded", () => {
  const { lock } = lockDir();
  const t = "2024-05-05T05:05:05Z";
  writeLock(lock, {
    current_step: 7,
    last_pause_at: t,
    skill_loads: { finalise: { at: t, reason: "repo" } },
  });
  assert.equal(
    loaded("finalise", { PIPELINE_LOCK: lock }).reason,
    "not-recorded",
  );
  // Anti-vacuity: one second later is recorded.
  writeLock(lock, {
    current_step: 7,
    last_pause_at: t,
    skill_loads: { finalise: { at: "2024-05-05T05:05:06Z", reason: "repo" } },
  });
  assert.equal(loaded("finalise", { PIPELINE_LOCK: lock }).reason, "recorded");
});

test("load record: a pause in any time form is compared as a moment; an unreadable pause invalidates (T323-QA-1)", () => {
  const { lock } = lockDir();
  const rec = { finalise: { at: "2026-11-10T00:00:05Z", reason: "repo" } };
  // Must now catch: a load before a pause spelled with fractions, with an offset, or not at all.
  for (const pause of [
    { last_pause_at: "2026-11-10T00:00:09.123Z" },
    { last_pause_at: "2026-11-10T02:00:09+02:00" },
    { paused: { reason: "precompact" } },
    { paused: { at: "soon", reason: "precompact" } },
    { last_pause_at: null },
    { last_pause_at: "2026-11-10" },
    { last_pause_at: "2026-11-10T00:00:09" },
  ]) {
    writeLock(lock, { current_step: 7, skill_loads: rec, ...pause });
    assert.equal(
      loaded("finalise", { PIPELINE_LOCK: lock }).reason,
      "not-recorded",
      `stale load against ${JSON.stringify(pause)}`,
    );
  }
  // Must still leave alone: a load after a pause spelled the same ways, and a lock never paused.
  for (const pause of [
    { last_pause_at: "2026-11-10T00:00:04.999Z" },
    { last_pause_at: "2026-11-10T01:59:00+02:00" },
    {},
  ]) {
    writeLock(lock, { current_step: 7, skill_loads: rec, ...pause });
    assert.equal(
      loaded("finalise", { PIPELINE_LOCK: lock }).reason,
      "recorded",
      `fresh load against ${JSON.stringify(pause)}`,
    );
  }
});

test("load record: a load after any unreadable or untimed pause is recorded on the first load, and a load before it stays stale (T323-QA-4, -5)", () => {
  const root = makeRepo("finalise");
  // Each shape is one no later write used to replace (QA-4), or a mark the clear stamps in the
  // same second as the record (QA-5). One check, then loaded, must read recorded: a run told to
  // "load it again" must be able to.
  for (const pause of [
    { last_pause_at: null },
    { last_pause_at: "soon" },
    { last_pause_at: "" },
    { last_pause_at: 1764000000 },
    { last_pause_at: "2026-11-10" },
    { paused: { step: 7, reason: "precompact" } },
    { paused: { at: "", step: 7 } },
    { paused: { at: 1764000000, step: 7 } },
    { paused: true },
    { paused: "precompact" },
    { paused: [] },
  ]) {
    const { lock } = lockDir();
    writeLock(lock, {
      current_step: 7,
      skill_loads: { other: { at: PAST, reason: "repo" } },
      ...pause,
    });
    const env = { PIPELINE_LOCK: lock };
    assert.equal(checkRepo(root, "finalise", env).status, 0);
    const l = loaded("finalise", env);
    assert.equal(
      l.reason,
      "recorded",
      `first load after ${JSON.stringify(pause)}: ${l.message}`,
    );
    const cur = readLockFile(lock);
    assert.equal(
      cur.paused,
      undefined,
      `mark gone after ${JSON.stringify(pause)}`,
    );
    // Must still catch: a record made before the pause is not revived by the repair.
    assert.equal(
      loaded("other", env).reason,
      "not-recorded",
      `older record stays stale after ${JSON.stringify(pause)}`,
    );
  }
  // Must leave alone: a readable pause already earlier than the load keeps its value.
  const { lock } = lockDir();
  writeLock(lock, { current_step: 7, last_pause_at: PAST });
  checkRepo(root, "finalise", { PIPELINE_LOCK: lock });
  assert.equal(readLockFile(lock).last_pause_at, PAST);
  assert.equal(loaded("finalise", { PIPELINE_LOCK: lock }).reason, "recorded");
});

test("load record: a pause between two skills' loads in one second leaves the first stale and the second current (T323-QA-7)", () => {
  const root = makeRepo("a");
  mkdirSync(join(root, "skills", "b"), { recursive: true });
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  // Must catch: `a` was loaded, then the hook paused, then `b` loaded, all in one whole second.
  // Both record shapes `a` can carry: one written with the marker, and one written before it.
  for (const aRec of [
    { at: now, reason: "repo", after_pause: null },
    { at: now, reason: "repo" },
  ]) {
    const { lock } = lockDir();
    writeLock(lock, {
      current_step: 7,
      skill_loads: { a: aRec },
      paused: { at: now, step: 7, reason: "precompact" },
    });
    const env = { PIPELINE_LOCK: lock };
    assert.equal(checkRepo(root, "b", env).status, 0);
    const cur = readLockFile(lock);
    assert.equal(cur.last_pause_at, now, "the shared pause time is not moved");
    assert.equal(
      loaded("a", env).reason,
      "not-recorded",
      `a load before the pause stays stale (${JSON.stringify(aRec)})`,
    );
    assert.equal(
      loaded("b", env).reason,
      "recorded",
      "the load after it is current",
    );
  }
  // Must leave alone: two loads with no pause between them are both current, and a pause time
  // in the future (clock skew) does not refuse the load that cleared it.
  const { lock } = lockDir();
  writeLock(lock, { current_step: 7, last_pause_at: PAST });
  const env = { PIPELINE_LOCK: lock };
  checkRepo(root, "a", env);
  checkRepo(root, "b", env);
  assert.equal(loaded("a", env).reason, "recorded");
  assert.equal(loaded("b", env).reason, "recorded");
  writeLock(lock, {
    current_step: 7,
    paused: { at: "2999-01-01T00:00:00Z", step: 7, reason: "precompact" },
  });
  checkRepo(root, "b", env);
  assert.equal(loaded("b", env).reason, "recorded");
});

test("load record: check, a halt, --restore → not-recorded", () => {
  const root = makeRepo("finalise");
  const { lock, snap, dir } = lockDir();
  writeLock(lock, { current_step: 5, task_or_story_directory: dir });
  checkRepo(root, "finalise", { PIPELINE_LOCK: lock });
  // A HALT: the lock becomes the snapshot and is removed.
  const halted = {
    ...readLockFile(lock),
    halted_at: "t",
    halt_reason: "loop-limit",
    halt_step: "5",
  };
  writeFileSync(snap, `${JSON.stringify(halted)}\n`);
  rmSync(lock);
  const helper = join(__dirname, "..", "advance-pipeline-lock.sh");
  const r = spawnSync("bash", [helper, "--restore", dir], {
    env: { ...process.env, PIPELINE_LOCK: lock, PIPELINE_HALT_SNAPSHOT: snap },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(
    loaded("finalise", { PIPELINE_LOCK: lock }).reason,
    "not-recorded",
  );
});

for (const [label, dodText, expected, step] of [
  [
    "a hold on a DoD with gaps",
    "**Final Status:** ❌ GAPS\n",
    "not-recorded",
    7,
  ],
  ["a hold with no --dod", null, "recorded", 7],
  ["an accepted advance", "**Final Status:** ✅ ACCEPTED\n", "recorded", 8],
]) {
  test(`load record: check finalise, then ${label} → ${expected}`, () => {
    const root = makeRepo("finalise");
    const { lock, snap, dir } = lockDir();
    writeLock(lock, { current_step: 7, task_or_story_directory: dir });
    checkRepo(root, "finalise", { PIPELINE_LOCK: lock });
    const args = ["--skill", "finalise"];
    if (dodText !== null) {
      const dod = join(dir, "task.1.dod.1.x.md");
      writeFileSync(dod, dodText);
      args.push("--dod", dod);
    }
    const helper = join(__dirname, "..", "advance-pipeline-lock.sh");
    const r = spawnSync("bash", [helper, ...args], {
      env: {
        ...process.env,
        PIPELINE_LOCK: lock,
        PIPELINE_HALT_SNAPSHOT: snap,
      },
      encoding: "utf8",
    });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readLockFile(lock).current_step, step);
    assert.equal(loaded("finalise", { PIPELINE_LOCK: lock }).reason, expected);
  });
}

test("load record: a shadowed check is recorded, with its reason kept", () => {
  const root = makeRepo("qa-task");
  const { lock } = lockDir();
  writeLock(lock, { current_step: 5 });
  const c = run(
    [
      "check",
      "--name",
      "qa-task",
      "--base-dir",
      makeSynced("qa-task"),
      "--root",
      root,
      "--json",
    ],
    { PIPELINE_LOCK: lock },
  );
  assert.equal(c.status, 1);
  assert.equal(JSON.parse(c.stdout).reason, "shadowed");
  assert.equal(readLockFile(lock).skill_loads["qa-task"].reason, "shadowed");
  const l = loaded("qa-task", { PIPELINE_LOCK: lock });
  assert.equal(l.reason, "recorded");
  assert.equal(l.loadReason, "shadowed");
});

test("load record: check --no-base-dir records unreadable, exit 1", () => {
  const root = makeRepo("finalise");
  const { lock } = lockDir();
  writeLock(lock, { current_step: 7 });
  const c = run(
    ["check", "--name", "finalise", "--no-base-dir", "--root", root, "--json"],
    {
      PIPELINE_LOCK: lock,
    },
  );
  assert.equal(c.status, 1);
  assert.equal(JSON.parse(c.stdout).reason, "unreadable");
  assert.equal(readLockFile(lock).skill_loads.finalise.reason, "unreadable");
  assert.equal(loaded("finalise", { PIPELINE_LOCK: lock }).reason, "recorded");
  // --no-base-dir with --base-dir is a usage error, and records nothing.
  writeLock(lock, { current_step: 7 });
  const both = run(
    [
      "check",
      "--name",
      "finalise",
      "--no-base-dir",
      "--base-dir",
      root,
      "--root",
      root,
      "--json",
    ],
    { PIPELINE_LOCK: lock },
  );
  assert.equal(both.status, 2);
  assert.equal(readLockFile(lock).skill_loads, undefined);
});

test("load record: no lock, or a lock that is not JSON → no-lock, and the file is left as it was", () => {
  const root = makeRepo("finalise");
  const { lock } = lockDir();
  assert.equal(loaded("finalise", { PIPELINE_LOCK: lock }).reason, "no-lock");
  const c = checkRepo(root, "finalise", { PIPELINE_LOCK: lock });
  assert.equal(c.status, 0);
  assert.equal(existsSync(lock), false, "check creates no lock");
  for (const text of ["not json\n", "[1,2]\n", ""]) {
    writeFileSync(lock, text);
    const cc = checkRepo(root, "finalise", { PIPELINE_LOCK: lock });
    assert.equal(cc.status, 0);
    assert.equal(
      readFileSync(lock, "utf8"),
      text,
      `lock ${JSON.stringify(text)} untouched`,
    );
    const l = loaded("finalise", { PIPELINE_LOCK: lock });
    assert.equal(l.reason, "no-lock");
    assert.equal(l.status, 1);
  }
});

test("load record: check's exit code and JSON are the same with and without a lock", () => {
  const root = makeRepo("finalise");
  const strip = (s) => JSON.parse(s);
  const without = checkRepo(root, "finalise", {
    PIPELINE_LOCK: join(tmp("skill-resolution-none-"), "lock"),
  });
  const { lock } = lockDir();
  writeLock(lock, { current_step: 7 });
  const withLock = checkRepo(root, "finalise", { PIPELINE_LOCK: lock });
  assert.equal(withLock.status, without.status);
  assert.deepEqual(strip(withLock.stdout), strip(without.stdout));
});

test("load record: loaded refuses a malformed call with usage, exit 2", () => {
  for (const args of [
    ["loaded"],
    ["loaded", "--name", "__proto__"],
    ["loaded", "--name", "finalise", "--base-dir", "/x"],
  ]) {
    const r = run([...args, "--json"], {});
    assert.equal(r.status, 2, args.join(" "));
    assert.equal(JSON.parse(r.stdout).reason, "usage");
  }
});

test("load record: a skill named constructor reads its own record, not Object's", () => {
  const { lock } = lockDir();
  writeLock(lock, { current_step: 7, skill_loads: {} });
  assert.equal(
    loaded("constructor", { PIPELINE_LOCK: lock }).reason,
    "not-recorded",
  );
});

test("the three homes are the source tree, the consumer install and the harness directory", () => {
  assert.deepEqual(
    [...eng.HOMES],
    ["skills", ".agents/skills", ".claude/skills"],
  );
});
