#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/tick-in-pr.js. Regenerate via `npm run bundle`.
/**
 * tick-in-pr — the decisions behind `developNext.tickVia: in-task-pr` (task.335).
 *
 * Under `in-task-pr` the roadmap or registry tick is the item branch's last
 * commit, so it reaches the base inside the item's own merge. Every decision
 * that route needs lives here, as code a test can run, rather than in SKILL.md
 * prose a test can only grep. Peer of `ci-tree-equivalence.js` and
 * `roadmap-tick.js`: `--json` prints `{ reason, … }`; exit 0 is an answer,
 * exit 1 a guard or HALT answer, exit 2 a usage error. It writes nothing except
 * `drop`'s one `git reset --hard`, which its guard confines to the tick commit.
 *
 * Usage:
 *   node tick-in-pr.js route --tick-via <push|pr|in-task-pr> --skill <develop-next|develop-batch>
 *                            [--pr-base <b> --base <b>] [--json]
 *     → in-task-pr | pr {why?: epic-integration} | push                      (exit 0)
 *   node tick-in-pr.js probe --branch <item-branch> --source <roadmap|task-registry>
 *                            --file <path> --item <id> --pr <n> [--json]
 *     → none | on-branch {sha} | on-branch-unpushed {sha}                     (exit 0)
 *     | uncommitted | unknown {detail}                                        (exit 1)
 *   node tick-in-pr.js needs-rebase --base <b> --file <path> [--json]
 *     → fresh | stale (exit 0) | unknown {detail} (exit 1)
 *   node tick-in-pr.js drop --commit <sha> --file <path> [--json]
 *     → dropped {head} (exit 0) | refused {why} (exit 1)
 *   node tick-in-pr.js refusal --pr <n> --base <b> --file <path> [--vcs github|bitbucket] [--json]
 *     → retick | wait (exit 0) | halt {why} (exit 1)
 *
 *   probe, needs-rebase, drop and refusal take [--log-file <path>] (task.341):
 *   the Change Log file the roadmap tick also writes when
 *   `developNext.roadmapChangeLog` is a path. With it, `probe`'s dirty check,
 *   `needs-rebase` and `refusal` cover both files, and `drop` accepts a tick
 *   commit that changed `--file` and `--log-file` (or `--file` alone).
 *
 * ## Why each answer is shaped the way it is
 *
 * - `route` keeps the fallback `pr`, never `push`: a base that needs the tick
 *   inside a PR refuses direct pushes, so `push` would fail exactly where the
 *   fallback is needed. An epic-integration PR (its base is not the base the
 *   roadmap lives on) falls back. `/develop-batch` ticks in the PR as
 *   `/develop-next` does (task 336): `skill` is validated, never routed on.
 * - `probe` never answers `none` on a read it could not make. `none` means "tick
 *   now", and a tick written over an unread one is the double tick this whole
 *   route exists to prevent. So a failed fetch, a missing ref and a selector it
 *   cannot locate are all `unknown`.
 * - `needs-rebase` asks only about `--file`: the base moving in other files is
 *   no reason to drop a tick, and a rebase for it would spend the one retry.
 * - `drop` refuses unless HEAD is the tick commit, the commit changed `--file`
 *   and nothing else, and the tracked tree is clean. Those three are what make
 *   its `git reset --hard` safe.
 * - `refusal` maps a failed or unrecognised read to `halt`, never `retick`: a
 *   wrong `retick` drops a commit and spends the one retry on a refusal a rebase
 *   cannot cure. Bitbucket exposes no merge-state field this repository reads,
 *   so there it asks `needs-rebase`: `stale` → `retick`, `fresh` → `halt`. On
 *   GitHub a `DIRTY` or `BEHIND` state asks `needs-rebase` too, and only `stale`
 *   is a `retick`: a rebase happens only when the base changed the tick file.
 *   `BLOCKED` and an unrecognised state are answered without reading git.
 *
 * The roadmap and registry rows are read by the selector's own parsers
 * (`parseRoadmap`, `parseRegistry`, `mergedPrNotes` from `select-next.mjs`),
 * located with `registry-tick.js`'s `locateSelector`, and a roadmap row's tick
 * marker by `roadmap-tick.js`'s `tickedPrs` — never a second pattern.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { boundedSpawnSync } = require("./bounded-spawn.js");
const { locateSelector } = require("./registry-tick.js");
const { tickedPrs } = require("./roadmap-tick.js");
// The repository's one branch-name rule (task.344): a --base or --branch value
// reaches `git fetch origin <value>`, where a refspec writes a ref and a
// leading dash is an option.
const { isRefName, REF_NAME_RULE } = require("./pipeline-answers.js");

const TICK_VIAS = ["push", "pr", "in-task-pr"];
const SKILLS = ["develop-next", "develop-batch"];
const SOURCES = ["roadmap", "task-registry"];

class UsageError extends Error {}
// A --base or --branch that isRefName declines. isRefName is narrower than git, so
// the name may be git-valid: answering `usage` would read as a malformed call.
class RefNameRefused extends UsageError {}

// ── pure decisions ───────────────────────────────────────────────────────────

/** The route a tick takes. Pure. */
function decideRoute({ tickVia, skill, prBase, base }) {
  if (tickVia === "push") return { reason: "push" };
  if (tickVia === "pr") return { reason: "pr" };
  if (prBase !== base)
    return {
      reason: "pr",
      why: "epic-integration",
      message: `the item PR targets ${prBase}, not ${base} — its merge does not reach the base the roadmap lives on, so the \`pr\` route ticks after the epic lands`,
    };
  return { reason: "in-task-pr" };
}

/** A GitHub `mergeStateStatus` → the refusal's answer. Pure. */
function classifyMergeState(state) {
  const s = String(state || "").trim();
  if (s === "DIRTY" || s === "BEHIND")
    return {
      reason: "retick",
      message: `mergeStateStatus ${s}: the base moved — drop the tick, rebase, re-tick`,
    };
  if (s === "BLOCKED")
    return {
      reason: "wait",
      message:
        "mergeStateStatus BLOCKED: required checks or reviews are pending — wait, do not drop the tick",
    };
  return {
    reason: "halt",
    why: "unrecognised-merge-state",
    message: `mergeStateStatus ${s ? `"${s}"` : "(empty)"} is not one a re-tick cures — HALT`,
  };
}

// ── git and forge thunks ─────────────────────────────────────────────────────

function makeExec(cwd, env = process.env) {
  return (cmd, args) => {
    // The command is a variable: bounded through bounded-spawn.js (task 358).
    const r = boundedSpawnSync(cmd, args, { cwd, env, encoding: "utf8" });
    return {
      code: r.error ? -1 : r.status,
      out: (r.stdout || "").replace(/\n$/, ""),
      err: (r.stderr || r.error?.message || "").trim(),
    };
  };
}

const unknown = (detail) => ({
  reason: "unknown",
  exitCode: 1,
  detail,
  message: detail,
});

/** The file's path relative to the repository root, or a usage error. */
function repoRelative(exec, cwd, file) {
  const top = exec("git", ["rev-parse", "--show-toplevel"]);
  if (top.code !== 0) throw new UsageError(`not a git repository: ${cwd}`);
  const real = (p) => {
    try {
      return fs.realpathSync(p);
    } catch (_) {
      return path.resolve(p);
    }
  };
  const abs = path.resolve(cwd, file);
  const rel = path.relative(
    real(top.out),
    path.join(real(path.dirname(abs)), path.basename(abs)),
  );
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel))
    throw new UsageError(`--file ${file} is outside the repository`);
  return rel.split(path.sep).join("/");
}

/**
 * The files a tick commit writes: `--file`, plus `--log-file` when the Change
 * Log lives in another file (task.341). Repository-relative, deduplicated.
 */
function tickPaths(exec, cwd, o) {
  const rel = repoRelative(exec, cwd, o.file);
  if (!o.logFile) return [rel];
  const logRel = repoRelative(exec, cwd, o.logFile);
  return logRel === rel ? [rel] : [rel, logRel];
}

/** `fresh` | `stale` | `unknown`, after fetching the base. `rels`: one path or several. */
function needsRebase(exec, base, rels) {
  const list = [].concat(rels);
  const rel = list.join(", ");
  const f = exec("git", ["fetch", "-q", "origin", base]);
  if (f.code !== 0)
    return unknown(
      `could not fetch origin/${base} (${f.err || `exit ${f.code}`}) — an unread base is not a fresh one`,
    );
  const mb = exec("git", ["merge-base", "HEAD", `origin/${base}`]);
  if (mb.code !== 0 || !mb.out)
    return unknown(`no merge-base between HEAD and origin/${base}`);
  const d = exec("git", [
    "diff",
    "--quiet",
    mb.out,
    `origin/${base}`,
    "--",
    ...list,
  ]);
  if (d.code === 0)
    return {
      reason: "fresh",
      exitCode: 0,
      mergeBase: mb.out,
      message: `origin/${base} has not changed ${rel} since the merge-base`,
    };
  if (d.code === 1)
    return {
      reason: "stale",
      exitCode: 0,
      mergeBase: mb.out,
      message: `origin/${base} changed ${rel} since the merge-base — the tick must be re-written on the new base`,
    };
  return unknown(`git diff failed (exit ${d.code}): ${d.err}`);
}

// ── probe ────────────────────────────────────────────────────────────────────

/** Whether `text` holds this item's tick for this PR, read by the selector. */
function hasTick(text, { source, item, pr }, selector) {
  if (source === "roadmap") {
    const lines = text.split("\n");
    return selector
      .parseRoadmap(text)
      .rows.filter((r) => r.id === item && r.ticked)
      .some((r) => tickedPrs(lines[r.line - 1] || "").includes(pr));
  }
  const n = Number(String(item).replace(/^(?:task\.|T)/i, ""));
  const rows = selector
    .parseRegistry(text, "task", "docs/tasks/task-registry.md")
    .rows.filter((r) => r.n === n);
  // Every note, through the selector (task.346, T335-CR-204): `registry-tick.js --annotate`
  // appends one per PR, so a task landed by a second PR carries two. An installed
  // select-next.mjs older than task.346 has only mergedPrNote: read its first note, as before,
  // rather than throw.
  const notes =
    typeof selector.mergedPrNotes === "function"
      ? selector.mergedPrNotes
      : (raw) => [selector.mergedPrNote(raw)].filter((x) => x !== null);
  return rows.some((r) =>
    notes(r.raw).some((note) => new RegExp(`^PR #${pr} `).test(note)),
  );
}

async function probe(exec, cwd, o) {
  const rels = tickPaths(exec, cwd, o);
  const rel = rels[0];
  // Dirty first, exactly as Step 0.1's `uncommitted` rule: an uncommitted edit
  // to the file — or to the Change Log file a tick also writes (task.341: a
  // crash between the engine's two renames leaves only the log dirty) — is
  // neither a tick nor its absence.
  const dirty = exec("git", ["diff", "--quiet", "HEAD", "--", ...rels]);
  if (dirty.code === 1)
    return {
      reason: "uncommitted",
      exitCode: 1,
      message: `${rels.join(" or ")} has uncommitted changes — neither a tick nor its absence; the owner decides`,
    };
  if (dirty.code !== 0)
    return unknown(
      `git diff on ${rels.join(", ")} failed (exit ${dirty.code}): ${dirty.err}`,
    );

  const selPath = locateSelector(path.dirname(path.resolve(cwd, o.file)));
  if (!selPath)
    return unknown(
      "could not locate select-next.mjs — the row is read by the selector's parser, never a second one",
    );
  const { pathToFileURL } = require("url");
  const selector = await import(pathToFileURL(selPath).href);

  const f = exec("git", ["fetch", "-q", "origin", o.branch]);
  if (f.code !== 0)
    return unknown(
      `could not fetch origin/${o.branch} (${f.err || `exit ${f.code}`}) — an unread branch is not an unticked one`,
    );

  const read = (ref) => {
    const tip = exec("git", ["rev-parse", "--verify", "-q", `${ref}^{commit}`]);
    if (tip.code !== 0) return { error: `ref ${ref} does not resolve` };
    const show = exec("git", ["show", `${tip.out}:${rel}`]);
    if (show.code !== 0)
      return { error: `${rel} is not readable at ${ref} (${show.err})` };
    return { tip: tip.out, ticked: hasTick(show.out, o, selector) };
  };
  const remote = read(`refs/remotes/origin/${o.branch}`);
  if (remote.error) return unknown(remote.error);
  const local = read(`refs/heads/${o.branch}`);
  if (local.error) return unknown(local.error);

  if (!remote.ticked && !local.ticked)
    return {
      reason: "none",
      exitCode: 0,
      message: `${o.item} carries no tick for PR #${o.pr} on ${o.branch} (local or origin)`,
    };

  // The commit that ticked it must be the branch tip: a tick buried under later
  // commits means someone committed on top, and the owner decides.
  const ref = remote.ticked ? `origin/${o.branch}` : o.branch;
  const tip = remote.ticked ? remote.tip : local.tip;
  const last = exec("git", ["log", "-1", "--format=%H", tip, "--", rel]);
  if (last.code !== 0 || !last.out)
    return unknown(
      `could not find the commit that last changed ${rel} on ${ref}`,
    );
  if (last.out !== tip)
    return unknown(
      `the tick on ${ref} (${last.out.slice(0, 12)}) is not the branch tip (${tip.slice(0, 12)}) — commits landed on top of it`,
    );
  if (remote.ticked) {
    // The local branch may lag origin; it must not carry commits origin lacks.
    if (
      local.tip !== tip &&
      exec("git", ["merge-base", "--is-ancestor", local.tip, tip]).code !== 0
    )
      return unknown(
        `local ${o.branch} (${local.tip.slice(0, 12)}) has commits origin/${o.branch} lacks, beyond the tick`,
      );
    return {
      reason: "on-branch",
      exitCode: 0,
      sha: tip,
      message: `${o.item} is ticked for PR #${o.pr} by ${tip.slice(0, 12)}, the tip of origin/${o.branch}`,
    };
  }
  return {
    reason: "on-branch-unpushed",
    exitCode: 0,
    sha: tip,
    message: `${o.item} is ticked for PR #${o.pr} by ${tip.slice(0, 12)} on local ${o.branch}, not yet pushed`,
  };
}

// ── drop ─────────────────────────────────────────────────────────────────────

function drop(exec, cwd, o) {
  const rels = tickPaths(exec, cwd, o);
  const rel = rels.join(" + ");
  const refused = (why, message) => ({
    reason: "refused",
    exitCode: 1,
    why,
    message,
  });
  const head = exec("git", ["rev-parse", "HEAD"]);
  const sha = exec("git", [
    "rev-parse",
    "--verify",
    "-q",
    `${o.commit}^{commit}`,
  ]);
  if (head.code !== 0 || sha.code !== 0)
    return refused("unresolvable", `could not resolve HEAD or ${o.commit}`);
  if (head.out !== sha.out)
    return refused(
      "not-head",
      `HEAD is ${head.out.slice(0, 12)}, not the tick commit ${sha.out.slice(0, 12)} — nothing dropped`,
    );
  const names = exec("git", ["diff", "--name-only", `${sha.out}^`, sha.out]);
  if (names.code !== 0)
    return refused(
      "unreadable",
      `could not list the files ${sha.out.slice(0, 12)} changed`,
    );
  const changed = names.out.split("\n").filter(Boolean);
  // A tick-only commit changes exactly the tick file, or (task.341) exactly the
  // tick file and its Change Log file. Without --log-file only the first is a tick.
  const key = (a) => [...a].sort().join("\n");
  const allowed = [[rels[0]], rels].map(key);
  if (!allowed.includes(key(changed)))
    return refused(
      "not-tick-only",
      `${sha.out.slice(0, 12)} changes ${changed.join(", ") || "nothing"}, not exactly ${rel} — it is not a tick-only commit`,
    );
  const st = exec("git", ["status", "--porcelain", "--untracked-files=no"]);
  if (st.code !== 0 || st.out !== "")
    return refused(
      "dirty",
      "the tracked tree has uncommitted changes — a hard reset would discard them",
    );
  const reset = exec("git", ["reset", "-q", "--hard", `${sha.out}^`]);
  if (reset.code !== 0)
    return refused("reset-failed", `git reset failed: ${reset.err}`);
  const now = exec("git", ["rev-parse", "HEAD"]);
  return {
    reason: "dropped",
    exitCode: 0,
    head: now.out,
    message: `dropped the tick commit ${sha.out.slice(0, 12)}; HEAD is ${now.out.slice(0, 12)}`,
  };
}

// ── refusal ──────────────────────────────────────────────────────────────────

function resolveVcs(exec, explicit, env) {
  const want = String(explicit || env.VCS || "")
    .trim()
    .toLowerCase();
  if (want === "github" || want === "bitbucket") return want;
  if (want) throw new UsageError(`unknown vcs "${want}" (github|bitbucket)`);
  const url = exec("git", ["remote", "get-url", "origin"]);
  return url.code === 0 && /bitbucket\.org/i.test(url.out)
    ? "bitbucket"
    : "github";
}

function refusal(exec, cwd, o, env) {
  const rels = tickPaths(exec, cwd, o);
  const rel = rels.join(" or ");
  const vcs = resolveVcs(exec, o.vcs, env);
  if (vcs === "bitbucket") {
    const nr = needsRebase(exec, o.base, rels);
    if (nr.reason === "stale")
      return {
        reason: "retick",
        exitCode: 0,
        vcs,
        message: `${nr.message} — drop the tick, rebase, re-tick`,
      };
    return {
      reason: "halt",
      exitCode: 1,
      vcs,
      why: nr.reason === "fresh" ? "not-the-tick" : "unread",
      message:
        nr.reason === "fresh"
          ? `the base has not touched ${rel}: the refusal is not about the tick — HALT`
          : `${nr.message} — HALT`,
    };
  }
  const r = exec("gh", [
    "pr",
    "view",
    String(o.pr),
    "--json",
    "mergeStateStatus",
    "-q",
    ".mergeStateStatus",
  ]);
  if (r.code !== 0)
    return {
      reason: "halt",
      exitCode: 1,
      vcs,
      why: "unread",
      message: `could not read PR #${o.pr}'s mergeStateStatus (${r.err || `exit ${r.code}`}) — HALT, never a re-tick on an unread refusal`,
    };
  const c = classifyMergeState(r.out);
  const mergeStateStatus = r.out.trim();
  if (c.reason !== "retick")
    return {
      ...c,
      exitCode: c.reason === "halt" ? 1 : 0,
      vcs,
      mergeStateStatus,
    };
  // DIRTY or BEHIND says the base moved, not that it moved in the tick file. A rebase happens only
  // when needs-rebase answers `stale` (task.335 DoD #12): a base that moved in other files alone is
  // not a refusal a re-tick cures, and dropping the tick for it would spend the one retry.
  const nr = needsRebase(exec, o.base, rels);
  if (nr.reason === "stale")
    return { ...c, exitCode: 0, vcs, mergeStateStatus };
  return {
    reason: "halt",
    exitCode: 1,
    vcs,
    mergeStateStatus,
    why: nr.reason === "fresh" ? "not-the-tick" : "unread",
    message:
      nr.reason === "fresh"
        ? `mergeStateStatus ${mergeStateStatus}, but origin/${o.base} has not changed ${rel} since the merge-base: the refusal is not about the tick — HALT; the owner updates the branch`
        : `mergeStateStatus ${mergeStateStatus}, and ${nr.message} — HALT`,
  };
}

// ── CLI ──────────────────────────────────────────────────────────────────────

const FLAGS = {
  "--tick-via": "tickVia",
  "--skill": "skill",
  "--pr-base": "prBase",
  "--base": "base",
  "--branch": "branch",
  "--source": "source",
  "--file": "file",
  "--item": "item",
  "--pr": "pr",
  "--commit": "commit",
  "--vcs": "vcs",
  "--log-file": "logFile",
};
const REQUIRED = {
  route: ["tickVia", "skill"],
  probe: ["branch", "source", "file", "item", "pr"],
  "needs-rebase": ["base", "file"],
  drop: ["commit", "file"],
  refusal: ["pr", "base", "file"],
};
const flagOf = (k) => Object.keys(FLAGS).find((f) => FLAGS[f] === k);

function parseArgs(argv) {
  const [cmd, ...rest] = argv;
  if (!REQUIRED[cmd])
    throw new UsageError(
      `first argument must be one of ${Object.keys(REQUIRED).join(", ")} (got ${JSON.stringify(cmd)})`,
    );
  const o = { cmd, json: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--json") o.json = true;
    else if (FLAGS[a]) {
      const v = rest[i + 1];
      if (v === undefined || /^--/.test(v))
        throw new UsageError(`${a} needs a value`);
      o[FLAGS[a]] = v;
      i++;
    } else throw new UsageError(`unknown argument: ${a}`);
  }
  for (const k of REQUIRED[cmd])
    if (!o[k]) throw new UsageError(`${cmd}: ${flagOf(k)} is required`);
  if (o.tickVia !== undefined && !TICK_VIAS.includes(o.tickVia))
    throw new UsageError(
      `--tick-via must be ${TICK_VIAS.join(" | ")} (got "${o.tickVia}")`,
    );
  if (o.skill !== undefined && !SKILLS.includes(o.skill))
    throw new UsageError(
      `--skill must be ${SKILLS.join(" | ")} (got "${o.skill}")`,
    );
  if (o.source !== undefined && !SOURCES.includes(o.source))
    throw new UsageError(
      `--source must be ${SOURCES.join(" | ")} (got "${o.source}")`,
    );
  if (o.pr !== undefined) {
    if (!/^[1-9]\d{0,8}$/.test(o.pr))
      throw new UsageError(`--pr must be a positive integer (got "${o.pr}")`);
    o.pr = Number(o.pr);
  }
  // Before any git call: `run` builds its exec only after parseArgs returns.
  for (const k of ["base", "branch"])
    if (o[k] !== undefined && !isRefName(o[k]))
      throw new RefNameRefused(
        `${flagOf(k)} must be a branch name this tool accepts (got ${JSON.stringify(o[k])}): ${REF_NAME_RULE}`,
      );
  // Both skills: without the two bases, decideRoute cannot see an
  // epic-integration PR and would answer in-task-pr for it.
  if (cmd === "route" && o.tickVia === "in-task-pr")
    for (const k of ["prBase", "base"])
      if (!o[k])
        throw new UsageError(
          `route --tick-via in-task-pr: ${flagOf(k)} is required`,
        );
  return o;
}

async function run({ argv, cwd = process.cwd(), env = process.env, exec }) {
  let o;
  try {
    o = parseArgs(argv);
  } catch (e) {
    if (e instanceof RefNameRefused)
      return {
        reason: "ref-name-refused",
        exitCode: 2,
        message: e.message,
        json: argv.includes("--json"),
      };
    if (e instanceof UsageError)
      return {
        reason: "usage",
        exitCode: 2,
        message: e.message,
        json: argv.includes("--json"),
      };
    throw e;
  }
  const x = exec || makeExec(cwd, env);
  let result;
  try {
    if (o.cmd === "route") result = { ...decideRoute(o), exitCode: 0 };
    else if (o.cmd === "probe") result = await probe(x, cwd, o);
    else if (o.cmd === "needs-rebase")
      result = needsRebase(x, o.base, tickPaths(x, cwd, o));
    else if (o.cmd === "drop") result = drop(x, cwd, o);
    else result = refusal(x, cwd, o, env);
  } catch (e) {
    if (e instanceof UsageError)
      return { reason: "usage", exitCode: 2, message: e.message, json: o.json };
    throw e;
  }
  return { ...result, json: o.json };
}

function emit(result) {
  const { json, exitCode, ...shown } = result;
  if (json) process.stdout.write(`${JSON.stringify(shown)}\n`);
  else
    process.stdout.write(
      `tick-in-pr: ${shown.reason}${shown.message ? ` — ${shown.message}` : ""}\n`,
    );
  process.exitCode = exitCode;
}

if (require.main === module) {
  run({ argv: process.argv.slice(2) })
    .then(emit)
    .catch((err) => {
      process.stderr.write(
        `tick-in-pr: ${err && err.stack ? err.stack : err}\n`,
      );
      process.exitCode = 2;
    });
}

module.exports = { decideRoute, classifyMergeState, run, parseArgs, hasTick };
