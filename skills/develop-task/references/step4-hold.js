#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/step4-hold.js. Regenerate via `npm run bundle`.
// step4-hold.js — move untracked files the PR must not hold out of the tree, and put them back (task.395).
//
// Usage, from anywhere inside the work tree:
//   step4-hold.js hold --item <work-item-dir>
//   step4-hold.js restore
//
// `hold` moves every untracked path outside the Step 4 scope (.claude/state/step4-scope-paths.txt) into
// one hold directory. `restore` moves each one back. Both can be run again after a failure.
//
// Some untracked paths stay: the scope, the pipeline's state in .claude, and the installed skills in
// .agents/skills, which every later block runs from. So does what these lead to, when one is a link into
// the project. A directory that contains one of them stays too, and what is beside it there is held.
// When the state, or anything the skills in .agents/skills and .claude/skills reach, lies on any other
// untracked path, `hold` stops and moves nothing.
//
// A move is one rename(2): it happens or it does not. `mv` and `cp` copy when the two sides are on
// different filesystems, and a copy that stops half way left files in both places, which no later run
// could finish. So the hold directory is made on the work tree's own filesystem: in the git directory,
// which no tool that walks the project looks into, or in .claude/state when that is the one that fits.
//
// Nothing is overwritten. A held path that came back in the tree with other content stops `restore`
// before it moves anything, and stops `hold` in the same way.
//
// Records, in .claude/state:
//   step4-hold-dir.txt    the hold directory, then how many lines step4-held-paths.txt had before it was
//                         made; present until `restore` has emptied it. A second `hold` reuses it, for
//                         the same work item only. advance-pipeline-lock.sh reads it too (`--hold-state`)
//   step4-held-paths.txt  the work item, then each held path on its own line; Step 8 checks each one
//
// A name is bytes, not text: it can hold a space, a quote or bytes that are not UTF-8. One that holds a
// newline cannot be written to a list of lines, so it is refused.
//
// Exit 0 done, 1 stopped (a HALT line on stdout says what to do), 2 usage error.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const STATE = ".claude/state";
const SCOPE = `${STATE}/step4-scope-paths.txt`;
const HOLD_RECORD = `${STATE}/step4-hold-dir.txt`;
const HELD_RECORD = `${STATE}/step4-held-paths.txt`;
const HOLD_NAME = "pipeline-hold-";

class Halt extends Error {}
const halt = (message) => {
  throw new Halt(message);
};

const SLASH = Buffer.from("/");
const join = (a, b) => Buffer.concat([Buffer.from(a), SLASH, Buffer.from(b)]);
const parent = (p) => p.subarray(0, p.lastIndexOf(SLASH));
const show = (p) => p.toString("utf8");

function git(args) {
  const r = spawnSync("git", args, { maxBuffer: 256 * 1024 * 1024 });
  if (r.error || r.status !== 0) {
    const why = r.error ? r.error.message : show(r.stderr).trim();
    halt(`git ${args[0]} failed: ${why || `exit ${r.status}`}`);
  }
  return r.stdout;
}

// null when the file is not there; any other failure is not "absent" and stops the run.
function readRecord(file) {
  try {
    return fs.readFileSync(file);
  } catch (e) {
    if (e.code === "ENOENT") return null;
    return halt(`${file} cannot be read (${e.code})`);
  }
}
const firstLine = (buf) => (buf === null ? "" : show(buf).split("\n")[0]);
// latin1 maps each byte to one character, so two names are equal exactly when their bytes are.
const lines = (buf) => buf.toString("latin1").split("\n").filter(Boolean);

// ENOTDIR: a file stands where the path needs a directory, so the path itself is not there.
function stat(p) {
  try {
    return fs.lstatSync(p);
  } catch (e) {
    if (e.code === "ENOENT" || e.code === "ENOTDIR") return null;
    return halt(`${show(Buffer.from(p))} cannot be read (${e.code})`);
  }
}

// The directory the record names, or null when there is none. `restore` empties and deletes what this
// returns, so a record that names anything but a hold directory is refused.
function holdDir() {
  const record = readRecord(HOLD_RECORD);
  const dir = firstLine(record);
  if (!dir) return null;
  if (!path.isAbsolute(dir) || !path.basename(dir).startsWith(HOLD_NAME))
    halt(`${HOLD_RECORD} names ${dir}, which is not a hold directory`);
  const s = stat(dir);
  if (s && !s.isDirectory()) halt(`${dir} is not a directory`);
  if (s) return dir;
  // `restore` removes the directory last, so a run cut off there left every file in the tree.
  const held = readRecord(HELD_RECORD);
  // What an earlier hold listed is not asked for: it was restored, and can have been deleted since.
  const earlier = Number(show(record).split("\n")[1]) || 1;
  const lost = held
    ? lines(held)
        .slice(earlier)
        .map((n) => Buffer.from(n.replace(/\/$/, ""), "latin1"))
        .filter((n) => !stat(n))
        .map(show)
    : [`unknown: ${HELD_RECORD} is missing too`];
  if (lost.length)
    halt(
      [
        `${dir} has gone, and it held files that are not in the tree. Find them, or delete ${HOLD_RECORD} to go on without them`,
        ...lost.map((n) => `  - ${n}`),
      ].join("\n"),
    );
  return null;
}

function makeHoldDir() {
  const device = fs.statSync(".").dev;
  const common = show(git(["rev-parse", "--git-common-dir"])).replace(
    /\n$/,
    "",
  );
  const at = [common, STATE]
    .map((d) => path.resolve(d))
    .find((d) => fs.statSync(d).dev === device);
  if (!at) halt("no directory on the work tree's filesystem can hold files");
  const dir = fs.mkdtempSync(path.join(at, HOLD_NAME));
  const earlier = lines(readRecord(HELD_RECORD)).length;
  fs.writeFileSync(HOLD_RECORD, `${dir}\n${earlier}\n`);
  return dir;
}

// The untracked paths git lists: a directory with nothing tracked in it as one name ending in a slash
// (`normal`), or every file (`all`).
function untracked(mode) {
  // Named in full: status.showUntrackedFiles and status.renames must not change what this lists.
  const args = [
    "--porcelain",
    "-z",
    "--no-renames",
    `--untracked-files=${mode}`,
  ];
  const out = git(["status", ...args]);
  const names = [];
  for (let from = 0, to; (to = out.indexOf(0, from)) !== -1; from = to + 1)
    if (out.subarray(from, from + 3).equals(Buffer.from("?? ")))
      names.push(out.toString("latin1", from + 3, to));
  return names;
}

// A path written the way git writes it, from the top of the work tree. "" for the top itself and for
// anything outside it.
function inTree(name) {
  const top = Buffer.from(process.cwd()).toString("latin1");
  const from = path.relative(top, path.resolve(top, name));
  return from === ".." || from.startsWith("../") ? "" : from;
}

// What is at a path, or `none` when nothing is there. Any other failure stops the run.
function look(name, none, read) {
  const p = Buffer.from(name, "latin1");
  try {
    return read(p);
  } catch (e) {
    // ELOOP: a link that leads back to itself, so to nothing.
    if (["ENOENT", "ENOTDIR", "ELOOP"].includes(e.code)) return none;
    return halt(`${show(p)} cannot be read (${e.code})`);
  }
}

// What the guard never moves. Each path is named twice, as it is written and where it leads, because a
// link into the project leaves its target listed under its own name.
function kept(scopes) {
  const SKILLS = ".agents/skills"; // every later block runs from there, and so does `restore`
  const roots = [".claude", STATE, SKILLS]; // the state holds the lock and these records
  for (const scope of scopes)
    roots.push(
      inTree(scope) ||
        halt(
          `${SCOPE} names ${show(Buffer.from(scope, "latin1"))}, which is not a path inside the work tree`,
        ),
    );
  // One skill can be a link of its own.
  const skills = look(SKILLS, [], (p) => fs.readdirSync(p, "latin1"));
  const leads = [...roots, ...skills.map((s) => `${SKILLS}/${s}`)].map((name) =>
    inTree(look(name, "", (p) => fs.realpathSync.native(p, "latin1"))),
  );
  return [...new Set([...roots, ...leads])].filter(Boolean);
}

// What to hold: every untracked path that is not in `scopes` and that no later block needs.
function outside(scopes) {
  const keep = kept(scopes);
  const slashed = (name) => (name.endsWith("/") ? name : `${name}/`);
  const inside = (name) => keep.some((k) => slashed(name).startsWith(`${k}/`));
  const contains = (name) => keep.some((k) => k.startsWith(slashed(name)));

  const names = untracked("normal").filter((name) => !inside(name));
  // A directory that contains a path to keep cannot be moved, but what stands beside that path can.
  const open = names.filter((name) => name.endsWith("/") && contains(name));
  const outermost = (name, dir) => {
    for (let i = dir.length; (i = name.indexOf("/", i) + 1) > 0;)
      if (!contains(name.slice(0, i))) return name.slice(0, i);
    return name;
  };
  const beside = open.length ? untracked("all") : [];
  for (const dir of open)
    for (const name of beside)
      if (name.startsWith(dir) && !inside(name))
        names.push(outermost(name, dir));
  // What still contains one is a link, or a repository git does not look into.
  return [...new Set(names)]
    .filter((name) => !contains(name))
    .map((name) => Buffer.from(name, "latin1"));
}

// git names a directory with a trailing slash.
const bare = (n) => (n.at(-1) === 47 ? n.subarray(0, -1) : n);

// Follows a path one name at a time, each link included, and gives every path it goes through. `end` is
// where it leads, or null when it leads nowhere this process can go, which no later block can either.
function follow(name) {
  const through = [];
  const rest = name.split("/");
  let at = "/";
  for (let links = 0; rest.length;) {
    const part = rest.shift();
    if (part === "..") at = path.dirname(at);
    if (["", ".", ".."].includes(part)) continue;
    const next = path.join(at, part);
    const p = Buffer.from(next, "latin1");
    try {
      const isLink = fs.lstatSync(p).isSymbolicLink();
      through.push(next);
      if (!isLink) {
        at = next;
        continue;
      }
      if (++links > 40) return { through, end: null };
      const to = fs.readlinkSync(p, "latin1");
      if (to.startsWith("/")) at = "/";
      rest.unshift(...to.split("/"));
    } catch {
      return { through, end: null };
    }
  }
  return { through, end: at };
}

// Stops when holding `strays` would put the pipeline's state, or anything the installed skills reach, out
// of reach. One walk from the skills through every link decides that, so a layout needs no rule of its
// own. Which of those paths the run can do without is not for this step to guess.
function needed(strays) {
  const top = Buffer.from(process.cwd()).toString("latin1");
  const held = new Set(
    strays.map((n) => path.join(top, bare(n).toString("latin1"))),
  );
  const stop = (from, cut) => {
    const say = (p) => show(Buffer.from(inTree(p) || p, "latin1"));
    halt(
      `${say(from)} leads through ${say(cut)}, which is in no commit. Holding it would put the installed skills or the pipeline's state out of reach. Nothing was moved. Commit ${say(cut)} or add it to .gitignore, then run this again`,
    );
  };
  // Where a path leads. One that leads nowhere loses nothing, whatever is held on the way.
  const reach = (name) => {
    const { through, end } = follow(name);
    const cut = end !== null && through.find((p) => held.has(p));
    if (cut) stop(name, cut);
    return end;
  };
  const seen = new Set();
  const search = (dir, from) => {
    if (dir === null || seen.has(dir)) return;
    seen.add(dir);
    // A link to the project, or to a directory above it, would make every stray a part of the skills.
    const up = path.relative(dir, top);
    if (up !== ".." && !up.startsWith("../")) return;
    let entries = [];
    try {
      const options = { withFileTypes: true, encoding: "latin1" };
      entries = fs.readdirSync(Buffer.from(dir, "latin1"), options);
    } catch {
      // Not a directory, or one that nobody in this run can read.
    }
    for (const entry of entries) {
      const name = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) search(reach(name), name);
      else if (held.has(name)) stop(from, name);
      else if (entry.isDirectory()) search(name, from);
    }
  };
  reach(path.join(top, STATE));
  // The blocks run from the first; the agent loads each skill from the second.
  for (const skills of [".agents/skills", ".claude/skills"])
    search(reach(path.join(top, skills)), path.join(top, skills));
}

// The held path that stands where `n` would go: `n` itself, or a file or link held under the name of
// one of its parents. Going through that link would put `n` outside the hold directory.
function taken(dir, n) {
  for (let i = 0; (i = n.indexOf(47, i) + 1) > 0 && i < n.length;) {
    const s = stat(join(dir, n.subarray(0, i - 1)));
    if (!s) return null;
    if (!s.isDirectory()) return n.subarray(0, i - 1);
  }
  return stat(join(dir, bare(n))) && n;
}

function hold(item) {
  const scope = readRecord(SCOPE);
  if (scope === null || scope.length === 0)
    halt(`run the Build Staging Scope block first — ${SCOPE} is missing`);
  if (firstLine(scope) !== item)
    halt(
      `${SCOPE} is a stale record for another work item — re-run the Build Staging Scope block`,
    );
  const strays = outside(lines(scope));

  let dir = holdDir();
  const listed = firstLine(readRecord(HELD_RECORD));
  if (listed !== item) {
    // The list is the one record of what an earlier work item had held.
    if (dir)
      halt(
        `${dir} holds the files of ${listed || "a work item that is not recorded"}. Run Restore Held Files, then run this again`,
      );
    fs.writeFileSync(HELD_RECORD, `${item}\n`);
  }
  if (strays.length === 0) return;
  needed(strays);

  const newline = strays.find((n) => n.includes(10));
  if (newline)
    halt(
      `${JSON.stringify(show(newline))} has a newline in its name and cannot be recorded. Nothing was moved. Rename it or move it away by hand`,
    );
  const clash = dir && strays.map((n) => taken(dir, n)).find(Boolean);
  if (clash)
    halt(
      `${show(clash)} is already held in ${dir}, and it is back in the tree. Run Restore Held Files, then decide which version stays`,
    );
  dir = dir || makeHoldDir();
  for (const n of strays) {
    const at = join(dir, bare(n));
    const recorded = fs.statSync(HELD_RECORD).size;
    try {
      // Recorded first: a file moved with no record of it is one Step 8 never asks about.
      fs.appendFileSync(HELD_RECORD, Buffer.concat([n, Buffer.from("\n")]));
      fs.mkdirSync(parent(at), { recursive: true });
      fs.renameSync(bare(n), at);
    } catch (e) {
      try {
        fs.truncateSync(HELD_RECORD, recorded);
      } catch {
        // It could not be written either, so there is no line to take back.
      }
      halt(
        `${show(n)} could not be held in ${dir} (${e.message}); it is where it was. Run Restore Held Files, then move it away by hand`,
      );
    }
  }
  console.log(
    `Pre-flight: ${strays.length} out-of-scope file(s) held in ${dir}`,
  );
  for (const n of strays) console.log(`  - ${show(n)}`);
}

// One version: two links to one target, or two files with the same bytes that are both executable or
// both not. A link is never the same version as a file, whatever it points at.
function sameVersion(a, sa, b, sb) {
  const bytes = { encoding: "buffer" };
  if (sa.isSymbolicLink() && sb.isSymbolicLink())
    return fs.readlinkSync(a, bytes).equals(fs.readlinkSync(b, bytes));
  return (
    sa.isFile() &&
    sb.isFile() &&
    sa.size === sb.size &&
    (sa.mode & 0o100) === (sb.mode & 0o100) &&
    fs.readFileSync(a).equals(fs.readFileSync(b))
  );
}

// What `restore` has to do below one held directory. A directory on both sides is merged.
function plan(from, to, moves, clashes) {
  for (const name of fs.readdirSync(from, { encoding: "buffer" })) {
    const a = join(from, name);
    const b = to ? join(to, name) : name;
    const sa = fs.lstatSync(a);
    const sb = stat(b);
    if (!sb) moves.push([a, b]);
    else if (sa.isDirectory() && sb.isDirectory()) plan(a, b, moves, clashes);
    else if (!sameVersion(a, sa, b, sb)) clashes.push(b);
  }
}

// Only what the tree already has is left in it by now. A read-only directory refuses to be emptied.
function discard(dir) {
  const open = (d) => {
    fs.chmodSync(d, 0o700);
    for (const name of fs.readdirSync(d, { encoding: "buffer" }))
      if (fs.lstatSync(join(d, name)).isDirectory()) open(join(d, name));
  };
  open(dir);
  fs.rmSync(dir, { recursive: true });
}

function restore() {
  const dir = holdDir();
  if (dir) {
    const moves = [];
    const clashes = [];
    try {
      plan(dir, null, moves, clashes);
    } catch (e) {
      if (e instanceof Halt) throw e;
      halt(`${dir} could not be read (${e.code}); nothing was restored`);
    }
    if (clashes.length)
      halt(
        [
          `held files not restored from ${dir}: the tree has another version of these. Move one version of each away, then run this again`,
          ...clashes.map((p) => `  - ${show(p)}`),
        ].join("\n"),
      );
    const stuck = [];
    for (const [from, to] of moves) {
      try {
        fs.renameSync(from, to);
      } catch (e) {
        stuck.push(`  - ${show(to)} (${e.code})`);
      }
    }
    if (stuck.length)
      halt(
        [
          `these could not be moved back from ${dir}; each is still there. Move them by hand, then run this again`,
          ...stuck,
        ].join("\n"),
      );
    discard(dir);
    console.log(`Restored held files from ${dir}`);
  }
  fs.rmSync(HOLD_RECORD, { force: true });
}

function main(argv) {
  const [mode, flag, item, ...rest] = argv;
  const isHold = mode === "hold" && flag === "--item" && item && !rest.length;
  if (!isHold && !(mode === "restore" && argv.length === 1)) {
    console.error("usage: step4-hold.js hold --item <work-item-dir> | restore");
    return 2;
  }
  try {
    process.chdir(
      show(git(["rev-parse", "--show-toplevel"])).replace(/\n$/, ""),
    );
    if (isHold) hold(item);
    else restore();
    return 0;
  } catch (e) {
    console.log(`HALT: ${e instanceof Halt ? e.message : e.stack}`);
    return 1;
  }
}

module.exports = { main };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
