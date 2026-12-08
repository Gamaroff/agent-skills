// git-output-bounded — task 351, phase 1.
//
// Node's `execFileSync` and `spawnSync` cap a child's output at 1 MiB unless the call sets
// `maxBuffer`. A repository whose `git ls-files -z` prints more than that made
// `finalise-rerun-scope.js merge` exit 2 with `spawnSync git ENOBUFS`, and `qa-read-back.js` fail
// the same way. `doc-links.js` was worse: `spawnSync` reports the overflow as a null status, and
// its helper turns a null status into `null`, so an oversized listing read as "git said no".
//
// Two checks, because each catches what the other cannot:
//   1. Behaviour — a real repository whose index lists more than 1 MiB of paths, read through the
//      exported functions that list it.
//   2. A guard — every DIRECT git call (`execFileSync` / `spawnSync` / `execFile` / `spawn` with a
//      literal "git" first argument, or the shell form of `execSync` / `exec`) in every tracked
//      script either sets `maxBuffer` or runs a subcommand whose output is bounded by construction
//      (bug 26 widened it from the top level of this directory). The guard's scanner is calibrated
//      on fixtures first: a guard that has not caught a known-bad call proves nothing.
//
// NOT covered: a git call routed through a wrapper whose command is a variable — an injected
// `exec("git", …)` / `sh("git", …)` whose definition is `spawnSync(cmd, args, …)`. The scanner sees
// the caller, not the definition, and a sync spawn of a non-literal command is not checked at all
// (git or not). Bug 26 bounded the wrapper definitions it found by hand; the population check is
// observation #239's follow-up.

import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const RES = join(HERE, "..");

// ── 1. behaviour ────────────────────────────────────────────────────────────

const ONE_MIB = 1024 * 1024;
const PATHS = 18000;

/** A repository whose index holds PATHS long names and no working-tree file for any of them. */
function bigRepo() {
  const dir = mkdtempSync(join(tmpdir(), "git-bounded-"));
  const run = (args, input) => {
    const r = spawnSync("git", args, {
      cwd: dir,
      input,
      encoding: "utf8",
      maxBuffer: 256 * ONE_MIB,
    });
    assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout;
  };
  run(["init", "-q"]);
  const blob = run(["hash-object", "-w", "--stdin"], "x\n").trim();
  const pad = "n".repeat(48);
  let lines = "";
  for (let i = 0; i < PATHS; i++) {
    lines += `100644 ${blob} 0\tdocs/${pad}/file-${String(i).padStart(6, "0")}.md\n`;
  }
  run(["update-index", "--add", "--index-info"], lines);
  const listed = run(["ls-files", "-z"]);
  assert.ok(
    Buffer.byteLength(listed) > ONE_MIB,
    `fixture too small to exercise the limit: ${Buffer.byteLength(listed)} bytes`,
  );
  return dir;
}

test("the fixture's path list is larger than Node's default 1 MiB buffer", () => {
  const dir = bigRepo();
  try {
    const r = spawnSync("git", ["ls-files", "-z"], { cwd: dir });
    assert.equal(
      r.error && r.error.code,
      "ENOBUFS",
      "without maxBuffer this listing must overflow, or the cases below prove nothing",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("finalise-rerun-scope reads a tracked list larger than 1 MiB", () => {
  const dir = bigRepo();
  try {
    const { gitIo } = require(join(RES, "finalise-rerun-scope.js"));
    assert.equal(gitIo(dir).tracked().length, PATHS);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("finalise-record-preflight lists a directory larger than 1 MiB", () => {
  const dir = bigRepo();
  try {
    const { readListings } = require(join(RES, "finalise-record-preflight.js"));
    const { tracked, changed } = readListings(dir, "docs");
    assert.equal(tracked.length, PATHS);
    assert.equal(changed.length, PATHS, "every path is absent from the tree");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("doc-links reads a tracked set larger than 1 MiB, not null", () => {
  const dir = bigRepo();
  try {
    const { trackedSet } = require(join(RES, "doc-links.js"));
    const set = trackedSet(dir);
    assert.notEqual(
      set,
      null,
      "an oversized listing must not read as git failing",
    );
    assert.equal(set.size, PATHS);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// qa-read-back.js's own git calls (`rev-parse`, `add`) print a line each; the ENOBUFS it hit came
// through `criteria-drift.js`, the CLI it spawns, whose `git show <base>:<doc>` returns the whole
// document. Held on a document larger than 1 MiB, read through the CLI as qa-read-back runs it.
test("criteria-drift reads a document larger than 1 MiB at its base", () => {
  const dir = mkdtempSync(join(tmpdir(), "git-bounded-"));
  try {
    const run = (args) => {
      const r = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
      assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    };
    run(["init", "-q"]);
    const doc = join(dir, "task.9.big.md");
    writeFileSync(
      doc,
      "---\nid: task.9\ntype: task\n---\n# T\n\n## 9. Success Criteria\n\n- [ ] the thing works\n\n## Notes\n\n" +
        "a".repeat(ONE_MIB + 4096) +
        "\n",
    );
    run(["add", "."]);
    run(["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "x"]);
    const cli = spawnSync(
      process.execPath,
      [
        join(RES, "criteria-drift.js"),
        "--doc",
        doc,
        "--base",
        "HEAD",
        "--json",
      ],
      { cwd: dir, encoding: "utf8", maxBuffer: 16 * ONE_MIB },
    );
    const out = JSON.parse(cli.stdout);
    assert.equal(
      out.reason,
      "clean",
      `criteria-drift answered ${out.reason}: ${out.error || ""}`,
    );
    assert.equal(cli.status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ── 2. the guard ────────────────────────────────────────────────────────────

/** Subcommands whose output is small by construction, so a default buffer is enough. */
const BOUNDED = new Set([
  "add",
  "check-ignore",
  "checkout",
  "commit",
  "config",
  "fetch",
  "hash-object",
  "init",
  "merge-base",
  "push",
  "remote",
  "rev-parse",
  "switch",
  "symbolic-ref",
  "update-index",
  "worktree",
  "--version",
]);

/** The text of the call whose `(` is at `open`, found by balancing parentheses outside strings and comments. */
function callText(src, open) {
  let depth = 0;
  let i = open;
  while (i < src.length) {
    const c = src[i];
    const two = src.slice(i, i + 2);
    if (two === "//") {
      i = src.indexOf("\n", i);
      if (i < 0) break;
      continue;
    }
    if (two === "/*") {
      i = src.indexOf("*/", i) + 2;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const q = c;
      i++;
      while (i < src.length && src[i] !== q) {
        if (src[i] === "\\") i++;
        i++;
      }
    } else if (c === "(") {
      depth++;
    } else if (c === ")") {
      depth--;
      if (depth === 0) return src.slice(open, i + 1);
    }
    i++;
  }
  return src.slice(open);
}

// The two direct-call shapes. No `g` flag: each scan builds its own global RegExp from `.source`,
// so no `lastIndex` is shared between callers.
const ARGV_CALL =
  /\b(execFileSync|spawnSync|execFile|spawn)\(\s*["']git["']\s*,/;
const SHELL_CALL = /\b(execSync|exec)\(\s*[`"']git\s/;

/** True when the match at `index` sits on a comment line: prose, not a call. */
function onCommentLine(src, index) {
  const lineStart = src.lastIndexOf("\n", index) + 1;
  return /\/\/|^\s*\*|^\s*\/\*/.test(src.slice(lineStart, index));
}

/** How many direct git calls the scanner recognises in `src`, bounded or not. */
export function directGitCallCount(src) {
  let n = 0;
  for (const re of [ARGV_CALL, SHELL_CALL]) {
    const g = new RegExp(re.source, "g");
    let m;
    while ((m = g.exec(src))) if (!onCommentLine(src, m.index)) n++;
  }
  return n;
}

/** Every git call in `src` that can print without bound and sets no `maxBuffer`: `[{ line, call }]`. */
export function unboundedGitCalls(src) {
  const found = [];
  const argv = new RegExp(ARGV_CALL.source, "g");
  const shell = new RegExp(SHELL_CALL.source, "g");
  for (const [re, shape] of [
    [argv, "argv"],
    [shell, "shell"],
  ]) {
    let m;
    while ((m = re.exec(src))) {
      // A match on a comment line is prose, not a call. Only comments are skipped: a string or a
      // regex literal could hide a real call, so those stay flagged (the guard errs toward red).
      if (onCommentLine(src, m.index)) continue;
      const open = m.index + m[0].indexOf("(");
      const call = callText(src, open);
      if (/\bmaxBuffer\b/.test(call)) continue;
      const first =
        shape === "argv"
          ? /,\s*\[\s*["'`]([A-Za-z-]+)["'`]/.exec(call)
          : /^\(\s*[`"']git\s+([A-Za-z-]+)/.exec(call);
      if (first && BOUNDED.has(first[1])) continue;
      const line = src.slice(0, m.index).split("\n").length;
      found.push({ line, call: call.replace(/\s+/g, " ").slice(0, 90) });
    }
  }
  return found;
}

test("guard calibration: the scanner flags a known-bad call and passes the bounded ones", () => {
  const bad = `const out = execFileSync("git", ["ls-files", "-z"], { cwd, encoding: "utf8" });`;
  assert.equal(unboundedGitCalls(bad).length, 1, "ls-files with no maxBuffer");
  const viaVariable = `function git(a){ return execFileSync("git", a, { cwd }); }`;
  assert.equal(unboundedGitCalls(viaVariable).length, 1, "args unknown");
  const spread = `spawnSync("git", [...GIT, ...args], { cwd });`;
  assert.equal(unboundedGitCalls(spread).length, 1, "spread args unknown");
  const shellBad = "execSync(`git log --oneline`, { encoding: 'utf8' });";
  assert.equal(unboundedGitCalls(shellBad).length, 1, "shell form, log");
  const multiline = `spawnSync("git", ["diff", "--name-only"], {\n  cwd,\n  encoding: "utf8",\n});`;
  assert.equal(
    unboundedGitCalls(multiline).length,
    1,
    "options on later lines",
  );

  const bounded = `execFileSync("git", ["ls-files"], { cwd, maxBuffer: 1 << 28 });`;
  assert.equal(unboundedGitCalls(bounded).length, 0, "maxBuffer set");
  const small = `spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd });`;
  assert.equal(unboundedGitCalls(small).length, 0, "rev-parse is bounded");
  const quoted = `// execFileSync("git", ["ls-files"])\n * spawnSync("git", ["diff"])`;
  assert.equal(
    unboundedGitCalls(quoted).length,
    0,
    "a comment or a string is not a call",
  );
});

// The population is every tracked script in the repository, not one directory (bug 26). Task 351
// scanned only the top level of shared/resources/, so the same unbounded `git ls-files` calls in
// tests/, evals/, scripts/ and this tests directory were never seen, and they failed CI with
// ENOBUFS the day the tracked-file list passed 1 MiB.
const REPO = join(RES, "..", "..");

/** Files the guard does not scan, each with the reason. A file here is never silently clean. */
const NOT_SCANNED = new Map([
  [
    "shared/resources/tests/git-output-bounded.test.mjs",
    "this guard: its calibration fixtures and its ENOBUFS premise test are unbounded on purpose",
  ],
]);

/**
 * A bundled copy: `skills/<skill>/references/<tail>` whose `<tail>` exists as
 * the same `<tail>` under the shared source root. The source is scanned; its copies would only repeat it. A file under a
 * `references/` directory with no shared source is hand-written (loop-supervisor's), and is scanned.
 */
function isBundledCopy(f, tracked) {
  const m = /^skills\/[^/]+\/references\/(.+)$/.exec(f);
  return m !== null && tracked.has(`shared/resources/${m[1]}`);
}

/** Every tracked script the guard owns: sources, never the bundler's `references/` copies. */
function population() {
  const out = execFileSync(
    "git",
    ["ls-files", "-z", "--", "*.js", "*.mjs", "*.cjs"],
    {
      cwd: REPO,
      encoding: "utf8",
      maxBuffer: 256 * ONE_MIB,
    },
  );
  const tracked = new Set(out.split("\0").filter(Boolean));
  return [...tracked]
    .filter((f) => !isBundledCopy(f, tracked))
    .filter((f) => !NOT_SCANNED.has(f));
}

test("every git call in a tracked script sets maxBuffer, or runs a bounded subcommand", () => {
  const files = population();
  // relationship-assertion-lint: allow — a listing-sanity floor on the file count, not a row mapping; every file is then scanned by the same rule below, and the directory list is a reach probe
  assert.ok(
    files.length > 400,
    `scanned ${files.length} files: the listing failed or the scope collapsed`,
  );
  // Non-vacuity: the population reaches past shared/resources/, which is the gap bug 26 was, and
  // keeps the hand-written sources that happen to live under a `references/` directory.
  for (const dir of [
    "tests/",
    "evals/",
    "scripts/",
    "shared/resources/tests/",
    "skills/loop-supervisor/references/",
  ]) {
    assert.ok(
      files.some((f) => f.startsWith(dir)),
      `no scanned file under ${dir}: the population no longer covers it`,
    );
  }
  const offenders = [];
  let matched = 0;
  for (const f of files) {
    const src = readFileSync(join(REPO, f), "utf8");
    matched += directGitCallCount(src);
    for (const o of unboundedGitCalls(src)) {
      offenders.push(`${f}:${o.line}  ${o.call}`);
    }
  }
  // Non-vacuity on the matcher, not only the file list: a scanner that stops recognising the
  // call shapes the tree actually uses finds zero offenders and would pass. 274 direct calls were
  // matched when this floor was set (2026-12-08); the floor sits well below that.
  assert.ok(
    matched > 200,
    `the scanner matched only ${matched} direct git calls across ${files.length} files: its patterns no longer see the tree`,
  );
  assert.deepEqual(
    offenders,
    [],
    "these git calls cap their output at Node's 1 MiB default; add `maxBuffer` (bounded, e.g. 256 MiB)",
  );
});

test("every NOT_SCANNED entry names a tracked file and gives a reason", () => {
  const tracked = new Set(
    execFileSync("git", ["ls-files", "-z"], {
      cwd: REPO,
      encoding: "utf8",
      maxBuffer: 256 * ONE_MIB,
    })
      .split("\0")
      .filter(Boolean),
  );
  for (const [f, why] of NOT_SCANNED) {
    assert.ok(tracked.has(f), `NOT_SCANNED names ${f}, which is not tracked`);
    assert.ok(why.length > 20, `NOT_SCANNED entry ${f} has no real reason`);
  }
});
