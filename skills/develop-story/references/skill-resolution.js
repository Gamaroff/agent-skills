#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/skill-resolution.js. Regenerate via `npm run bundle`.
/**
 * skill-resolution — did the Skill tool load THIS repository's copy of a sub-skill?
 * (task 311, from observations #69 and #232.)
 *
 * The Skill tool resolves a skill by name, and a same-named user-level copy (for example one a
 * sync tool left under `~/.claude/skills/synced/`) can be loaded in place of the repository's. The
 * orchestrators then follow a copy that lacks the publish boundary, the probe plan or a flag, and
 * the run still looks complete. The tool's result carries `Base directory for this skill: <path>`,
 * so the identity check is one comparison, and this is it.
 *
 * One command:
 *
 *   check --name <skill> --base-dir <path> --root <repo> [--json]
 *
 * It resolves `--base-dir` through symlinks and says whether it is one of the repository's homes
 * for that skill: `<root>/skills/<name>`, `<root>/.agents/skills/<name>` or
 * `<root>/.claude/skills/<name>`, each also resolved through symlinks.
 *
 * Reasons and exit codes (peer of finalise-record-preflight.js; read `reason`, never the exit code
 * alone):
 *
 *   repo        the base directory is the repository's copy              exit 0
 *   shadowed    the base directory is some other path for that name      exit 1
 *   unreadable  the base directory does not resolve, so identity is
 *               unknown: fails safe, never reads as `repo`               exit 1
 *   usage       a missing or malformed argument, or a root that is not
 *               a directory                                              exit 2
 *
 * `check --name <skill> --no-base-dir --root <repo>` records `unreadable` for the two cases the rule
 * treats as one: the tool's result has no `Base directory` line, or it says "Unknown skill".
 *
 * THE LOAD RECORD (task 323, obs #179). Inside a pipeline run — a lock at `$PIPELINE_LOCK`, else
 * `<root>/.claude/state/develop-pipeline.lock` — `check` also writes
 * `skill_loads.<name> = {at, reason, base, after_pause}` on the lock. Its exit code and output do not change, and a
 * failed write is one line on stderr. A paused mark is cleared first, through the sibling
 * `advance-pipeline-lock.sh --clear-pause`, as set-waiting-on.sh does: a load is the first thing a
 * session does after a compaction. A lock that is absent or not a JSON object is left alone.
 *
 *   loaded --name <skill> [--root <repo>] [--json]
 *
 *   recorded      a record made after the last pause (and later than `paused.at` while set)  exit 0
 *   not-recorded  no record, or one made before the last pause                               exit 1
 *   no-lock       no lock, or one that is not a JSON object: nothing to check           exit 1
 *   usage         a malformed call                                                      exit 2
 *
 * `at` is written as UTC ISO-8601 in whole seconds. `after_pause` is the `last_pause_at` value the
 * load followed (null when there was none): the clear runs first, so the load comes after it. A
 * cleared pause is judged by identity — the record is current while `last_pause_at` still holds
 * that value — so a pause in the same second as a load, or a pause time that does not parse, needs
 * no clock. The identity is the value itself: two pauses that leave the same `last_pause_at` (two
 * marks stamped with one `at`, which the PreCompact hook writes only for two compactions inside one
 * wall-clock second) read as one pause. A `paused` mark still set (the clear did not run: the
 * helper is absent or failed) is compared as a moment: equal is not later, and a mark with no
 * readable `at` is one no load follows, so the load stays stale until the mark is cleared. Such a
 * load names the mark's `at` as `after_pause`, the value the clear will keep, so it stays current
 * once the same pause is cleared; a mark with no `at` is stamped at an unknown time, and that load
 * then reads stale. A record with no `after_pause`
 * (written before the field existed) is judged by time against `last_pause_at` too. The record proves a load was not forgotten. It does not prove one was not faked, and a
 * compaction is seen only through the PreCompact hook's `paused` mark.
 *
 * `classify` has no side effects; `main` is the only writer.
 */

"use strict";

// bundle-dependency: shared/resources/advance-pipeline-lock.sh

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

// Where a skill of a given name may live inside a repository: the source tree, the consumer
// install, and the harness's own directory.
const HOMES = Object.freeze(["skills", ".agents/skills", ".claude/skills"]);

const REASONS = Object.freeze(["repo", "shadowed", "unreadable", "usage"]);

const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function safeReal(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return null;
  }
}

/**
 * @param {{name: string, baseDir: string, root: string}} input
 * @returns {{reason: "repo"|"shadowed"|"unreadable"|"usage", message: string, baseDir?: string, error?: string}}
 */
function classify({ name, baseDir, root }) {
  if (typeof name !== "string" || !NAME_PATTERN.test(name)) {
    return {
      reason: "usage",
      message: "--name must be a skill name (letters, digits, '.', '_', '-')",
    };
  }
  if (typeof baseDir !== "string" || baseDir === "") {
    return { reason: "usage", message: "--base-dir is required" };
  }
  if (typeof root !== "string" || root === "") {
    return { reason: "usage", message: "--root is required" };
  }
  const realRoot = safeReal(root);
  if (realRoot === null || !fs.statSync(realRoot).isDirectory()) {
    return { reason: "usage", message: `--root ${root} is not a directory` };
  }
  const real = safeReal(baseDir);
  if (real === null) {
    return {
      reason: "unreadable",
      message: `${baseDir} does not resolve — identity unknown`,
    };
  }
  const homes = HOMES.map((d) => safeReal(path.join(realRoot, d, name)));
  if (homes.includes(real)) {
    return {
      reason: "repo",
      message: `${name} resolves to this repository`,
      baseDir: real,
    };
  }
  return {
    reason: "shadowed",
    message: `${name} resolves to ${real}, not to this repository's copy`,
    baseDir: real,
  };
}

function exitCodeFor(reason) {
  if (reason === "repo" || reason === "recorded") return 0;
  if (reason === "usage") return 2;
  return 1;
}

const LOADED_REASONS = Object.freeze([
  "recorded",
  "not-recorded",
  "no-lock",
  "usage",
]);

/** The lock's path: `$PIPELINE_LOCK`, else under `<root>`. */
function lockPath(root) {
  return (
    process.env.PIPELINE_LOCK ||
    path.join(
      root || process.cwd(),
      ".claude",
      "state",
      "develop-pipeline.lock",
    )
  );
}

/** The lock as an object, or null when it is absent, unreadable or not a JSON object. */
function readLock(p) {
  let v;
  try {
    v = JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
  return v !== null && typeof v === "object" && !Array.isArray(v) ? v : null;
}

/** UTC ISO-8601 in whole seconds — the form the PreCompact hook writes `paused.at` in. */
function nowSeconds() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

/**
 * An ISO-8601 date-time with a zone (`Z` or `±hh:mm`), as milliseconds; null for anything else.
 * A bare date or a zone-less time is refused: `Date.parse` would read it in local time.
 */
function epoch(s) {
  if (
    typeof s !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/.test(s)
  )
    return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

/**
 * The value `clear_pause` will keep as `last_pause_at` for a mark still set: its `at`, read as
 * jq's `.paused.at // …` reads it (only null and false fall through). `has` is false when no mark
 * is set, when it is not an object, or when it has no such `at` — then the clear stamps an
 * unknown time.
 */
function pendingPauseAt(lockObj) {
  const p = lockObj.paused;
  if (
    p === undefined ||
    p === null ||
    typeof p !== "object" ||
    Array.isArray(p) ||
    p.at === undefined ||
    p.at === null ||
    p.at === false
  )
    return { has: false };
  return { has: true, value: p.at };
}

/**
 * Record a load on a present lock. Never throws and never changes the check's result: every
 * failure is one line on stderr.
 */
function recordLoad(lock, name, result) {
  if (!fs.existsSync(lock) || readLock(lock) === null) return;
  // A load is this session carrying on: the PreCompact hook's paused mark goes first, through
  // the one helper that clears it and consumes that pause's snapshot.
  const helper = path.join(__dirname, "advance-pipeline-lock.sh");
  if (fs.existsSync(helper)) {
    const r = spawnSync("bash", [helper, "--clear-pause"], {
      env: { ...process.env, PIPELINE_LOCK: lock },
      encoding: "utf8",
    });
    if (r.stderr) process.stderr.write(r.stderr);
    if (r.stdout) process.stderr.write(r.stdout);
  }
  const cur = readLock(lock);
  if (cur === null) {
    process.stderr.write(
      `skill-resolution: ${lock} is not a JSON object — load not recorded\n`,
    );
    return;
  }
  const loads =
    cur.skill_loads !== null &&
    typeof cur.skill_loads === "object" &&
    !Array.isArray(cur.skill_loads)
      ? cur.skill_loads
      : {};
  const at = nowSeconds();
  // A `paused` that is not an object (as the helper's jq reads it, so an array counts) is a mark
  // the helper cannot clear. Drop it here, and record it as a pause: `last_pause_at` takes a new
  // value, so a record made before it no longer matches (task 323 QA cycle 2, T323-QA-4).
  if (
    cur.paused !== undefined &&
    cur.paused !== null &&
    (typeof cur.paused !== "object" || Array.isArray(cur.paused))
  ) {
    delete cur.paused;
    cur.last_pause_at = at;
  }
  const entry = { at, reason: result.reason };
  if (result.baseDir) entry.base = result.baseDir;
  // The pause this load follows, by identity rather than by time: the clear above has consumed any
  // mark, so this load comes after whatever `last_pause_at` now holds, readable or not. judgeLoaded
  // reads the record as current while that value is unchanged. A per-record marker, never a
  // rewrite of the shared time: moving that time revived other skills' records made before the
  // pause in the same second (task 323 QA cycle 3, T323-QA-7), and a time compare refused this
  // load whenever the clear stamped its own second (T323-QA-5).
  entry.after_pause = Object.hasOwn(cur, "last_pause_at")
    ? cur.last_pause_at
    : null;
  // A mark still set means the clear did not run (the helper is absent, or jq is). This load is
  // judged against the mark by time while it stands; once a later writer clears it, `clear_pause`
  // writes `.paused.at // now`. Name that value now, so the same pause does not invalidate a load
  // made after it (task 323 QA cycle 4, T323-QA-10). jq's `//` falls through on null and false
  // only. A mark with no usable `at` will be stamped at an unknown clear time: the old value stays,
  // and the load reads stale once that pause is cleared — the safe direction.
  const pending = pendingPauseAt(cur);
  if (pending.has) entry.after_pause = pending.value;
  loads[name] = entry;
  cur.skill_loads = loads;
  const tmp = path.join(
    path.dirname(lock),
    `.skill-resolution.${process.pid}.${Math.random().toString(36).slice(2, 10)}`,
  );
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(cur)}\n`, {
      flag: "wx",
      mode: 0o600,
    });
    fs.renameSync(tmp, lock);
  } catch (e) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {
      // nothing to clean
    }
    process.stderr.write(
      `skill-resolution: load not recorded on ${lock}: ${e.message}\n`,
    );
  }
}

/** `loaded`: is there a record for `name` later than the last pause? Pure over the lock object. */
function judgeLoaded(lockObj, name) {
  if (lockObj === null) {
    return {
      reason: "no-lock",
      message: "no pipeline lock — nothing to check",
    };
  }
  const loads = lockObj.skill_loads;
  const rec =
    loads !== null && typeof loads === "object" && Object.hasOwn(loads, name)
      ? loads[name]
      : null;
  if (rec === null || typeof rec !== "object" || epoch(rec.at) === null) {
    return {
      reason: "not-recorded",
      message: `no load of ${name} is recorded on the lock`,
    };
  }
  // A cleared pause is judged by identity when the record names the one it followed: any change
  // to `last_pause_at` since the record was written is a later pause (task 323 QA cycle 3,
  // T323-QA-7). A record with no `after_pause` (written before that field existed) falls back to
  // the time comparison below.
  // A mark still set is read as the value its clear will keep (T323-QA-10), so a load made after
  // it compares equal both before and after the clear.
  const pending = pendingPauseAt(lockObj);
  const current = pending.has
    ? pending.value
    : Object.hasOwn(lockObj, "last_pause_at")
      ? lockObj.last_pause_at
      : null;
  if (
    Object.hasOwn(rec, "after_pause") &&
    JSON.stringify(rec.after_pause) !== JSON.stringify(current)
  ) {
    return {
      reason: "not-recorded",
      message: `${name} was loaded at ${rec.at}, before the pause now recorded (${JSON.stringify(current)}) — load it again`,
      at: rec.at,
    };
  }
  // A mark still set, and a legacy record's cleared pause, are compared as moments, whatever their
  // spelling. A time that cannot be read — a value that does not parse, or a `paused` mark with no
  // `at` — is one no load can be shown to follow, so it invalidates rather than being skipped
  // (task 323 QA cycle 1, T323-QA-1: a filter on the whole-second form passed a stale load).
  const pauses = [];
  if (
    !Object.hasOwn(rec, "after_pause") &&
    Object.hasOwn(lockObj, "last_pause_at")
  )
    pauses.push(lockObj.last_pause_at);
  if (lockObj.paused !== undefined && lockObj.paused !== null)
    pauses.push(
      typeof lockObj.paused === "object" ? lockObj.paused.at : undefined,
    );
  const recAt = epoch(rec.at);
  // findIndex, not find: the pause that blocks may itself be `undefined` (a mark with no `at`).
  const blocking = pauses.findIndex((p) => {
    const t = epoch(p);
    return t === null || !(recAt > t);
  });
  if (blocking !== -1) {
    const p = pauses[blocking];
    const at = typeof p === "string" ? p : `an unreadable time (${String(p)})`;
    return {
      reason: "not-recorded",
      message: `${name} was loaded at ${rec.at}, not after the pause at ${at} — load it again`,
      at: rec.at,
    };
  }
  return {
    reason: "recorded",
    message: `${name} loaded at ${rec.at} (${rec.reason})`,
    at: rec.at,
    loadReason: rec.reason,
  };
}

function parseArgs(argv) {
  const out = { json: false, noBaseDir: false };
  const valued = {
    "--name": "name",
    "--base-dir": "baseDir",
    "--root": "root",
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--json") out.json = true;
    else if (a === "--no-base-dir") out.noBaseDir = true;
    else if (Object.prototype.hasOwnProperty.call(valued, a)) {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) {
        return { error: `${a} needs a value` };
      }
      out[valued[a]] = v;
      i += 1;
    } else {
      return { error: `unknown argument ${a}` };
    }
  }
  return out;
}

const USAGE =
  "usage: check --name <skill> (--base-dir <path> | --no-base-dir) --root <repo> [--json]  |  loaded --name <skill> [--root <repo>] [--json]";

function main(argv) {
  const json = argv.includes("--json");
  if (argv[0] !== "check" && argv[0] !== "loaded") {
    return finish({ reason: "usage", message: USAGE }, json);
  }
  const args = parseArgs(argv.slice(1));
  if (args.error) {
    return finish({ reason: "usage", message: args.error }, json);
  }
  if (typeof args.name !== "string" || !NAME_PATTERN.test(args.name)) {
    return finish(
      {
        reason: "usage",
        message: "--name must be a skill name (letters, digits, '.', '_', '-')",
      },
      json,
    );
  }
  if (argv[0] === "loaded") {
    if (args.baseDir !== undefined || args.noBaseDir) {
      return finish(
        { reason: "usage", message: "loaded takes --name and --root only" },
        json,
      );
    }
    return finish(judgeLoaded(readLock(lockPath(args.root)), args.name), json);
  }
  let result;
  if (args.noBaseDir) {
    if (args.baseDir !== undefined) {
      return finish(
        {
          reason: "usage",
          message: "--base-dir and --no-base-dir exclude each other",
        },
        json,
      );
    }
    if (typeof args.root !== "string" || args.root === "") {
      return finish({ reason: "usage", message: "--root is required" }, json);
    }
    result = {
      reason: "unreadable",
      message: `${args.name}: the Skill result named no base directory — identity unknown`,
    };
  } else {
    result = classify(args);
  }
  if (result.reason !== "usage")
    recordLoad(lockPath(args.root), args.name, result);
  return finish(result, json);
}

function finish(result, json) {
  const exitCode = exitCodeFor(result.reason);
  if (json) {
    process.stdout.write(`${JSON.stringify({ ...result, exitCode })}\n`);
  } else {
    process.stdout.write(`${result.reason}: ${result.message}\n`);
  }
  return exitCode;
}

module.exports = {
  classify,
  exitCodeFor,
  parseArgs,
  judgeLoaded,
  HOMES,
  REASONS,
  LOADED_REASONS,
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
