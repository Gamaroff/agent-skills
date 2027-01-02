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
// A move is one rename(2): it happens or it does not. `mv` and `cp` copy when the two sides are on
// different filesystems, and a copy that stops half way left files in both places, which no later run
// could finish. So the hold directory is made on the work tree's own filesystem: in the git directory,
// which no tool that walks the project looks into, or in .claude/state when that is the one that fits.
//
// Nothing is overwritten. A held path that came back in the tree with other content stops `restore`
// before it moves anything, and stops `hold` in the same way.
//
// Records, in .claude/state:
//   step4-hold-dir.txt    the hold directory; present until `restore` has emptied it. A second `hold`
//                         reuses it. advance-pipeline-lock.sh reads it too (`--hold-state`)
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
  if (!s) return null;
  if (!s.isDirectory()) halt(`${dir} is not a directory`);
  return dir;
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
  fs.writeFileSync(HOLD_RECORD, `${dir}\n`);
  return dir;
}

function untracked() {
  // Named in full: status.showUntrackedFiles and status.renames must not change what this lists.
  const args = [
    "--porcelain",
    "-z",
    "--no-renames",
    "--untracked-files=normal",
  ];
  const out = git(["status", ...args]);
  const names = [];
  for (let from = 0, to; (to = out.indexOf(0, from)) !== -1; from = to + 1)
    if (out.subarray(from, from + 3).equals(Buffer.from("?? ")))
      names.push(out.subarray(from + 3, to));
  return names;
}

function hold(item) {
  const scope = readRecord(SCOPE);
  if (scope === null || scope.length === 0)
    halt(`run the Build Staging Scope block first — ${SCOPE} is missing`);
  if (firstLine(scope) !== item)
    halt(
      `${SCOPE} is a stale record for another work item — re-run the Build Staging Scope block`,
    );
  // latin1 maps each byte to one character, so two names are equal exactly when their bytes are.
  const scopes = scope.toString("latin1").split("\n").filter(Boolean);
  const inScope = (name) => {
    const isDir = name.endsWith("/");
    const bare = isDir ? name.slice(0, -1) : name;
    return scopes.some(
      (s) =>
        s === bare ||
        bare.startsWith(s.endsWith("/") ? s : `${s}/`) ||
        (isDir && s.startsWith(name)), // it holds a scope path, so it cannot be moved away
    );
  };
  // The pipeline's own state is never held: it holds the lock and these records. `.claude` itself is
  // listed when it is a link.
  const strays = untracked().filter((n) => {
    const name = n.toString("latin1");
    return !/^\.claude(\/|$)/.test(name) && !inScope(name);
  });

  if (firstLine(readRecord(HELD_RECORD)) !== item)
    fs.writeFileSync(HELD_RECORD, `${item}\n`);
  if (strays.length === 0) return;

  const newline = strays.find((n) => n.includes(10));
  if (newline)
    halt(
      `${JSON.stringify(show(newline))} has a newline in its name and cannot be recorded. Nothing was moved. Rename it or move it away by hand`,
    );
  // git names a directory with a trailing slash.
  const held = (dir, n) => join(dir, n.at(-1) === 47 ? n.subarray(0, -1) : n);
  let dir = holdDir();
  const clash = dir && strays.find((n) => stat(held(dir, n)));
  if (clash)
    halt(
      `${show(clash)} is already held in ${dir}, and it is back in the tree. Run Restore Held Files, then decide which version stays`,
    );
  dir = dir || makeHoldDir();
  for (const n of strays) {
    const at = held(dir, n);
    try {
      fs.mkdirSync(parent(at), { recursive: true });
      fs.renameSync(n.at(-1) === 47 ? n.subarray(0, -1) : n, at);
    } catch (e) {
      halt(
        `${show(n)} could not be held in ${dir} (${e.code}); it is where it was. Run Restore Held Files, then move it away by hand`,
      );
    }
    fs.appendFileSync(HELD_RECORD, Buffer.concat([n, Buffer.from("\n")]));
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
