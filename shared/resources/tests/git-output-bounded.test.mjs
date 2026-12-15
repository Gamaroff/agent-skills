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
//      "Sets `maxBuffer`" in both guards means a literal bound (`LITERAL_BOUND`): numbers and
//      UPPER_SNAKE constants. The key alone is not enough, since `maxBuffer: undefined` means no
//      limit (T358-CR-1).
//
//   3. A second guard (task 358) — every SYNC spawn of a NON-LITERAL command (`execFileSync` /
//      `spawnSync` / `execSync` whose first argument is not a string literal) either sets
//      `maxBuffer`, captures no output (`stdio: "ignore"`), runs a command of an exempt category
//      (`EXEMPT_COMMANDS`, each with its reason), or sits in a file of
//      `VARIABLE_SPAWN_ALLOWLIST` (each with its reason). A wrapper runs what its caller names, so
//      the check is on what the call does, not on what it runs; wrappers call bounded-spawn.js,
//      whose bound is defined once. Calibrated on the pre-bug-26 `makeExec` before it is trusted.
//
//      A template literal with an interpolation (`ls ${dir}`) is a non-literal command too (task
//      362); under `execSync` one that starts with `git ` stays the direct-call scan's, so one call
//      meets one scan. Options are read only from the argument Node reads (see lastOptionValues).
//
// NOT covered: async `exec` / `execFile` (they buffer too, but are a different call shape), a
// caller of an injected `exec("git", …)` (held by the injected default and its bounded options
// constant, `EXEC_OPTS` / `GIT_EXEC_OPTS`), and a literal command other than "git" — a string
// literal (`execFileSync("gh", …)`) or a template with no interpolation (`ls docs`) — which
// neither scan reads. Neither scan reads a backtick `git` in the argv shape either
// (execFileSync(`git`, ["ls-files"])): the direct-call scan's ARGV_CALL takes a quoted "git" only,
// and the variable scan reads a template with no interpolation as a literal command (T362-CR-3).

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
      if (hasLiteralBound(call, src, m[1])) continue;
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
  // The key alone is not a bound (T358-CR-1): Node reads an explicit undefined as no limit.
  const undefinedBound = `execFileSync("git", ["ls-files"], { cwd, maxBuffer: undefined });`;
  assert.equal(
    unboundedGitCalls(undefinedBound).length,
    1,
    "maxBuffer: undefined",
  );
  const forwarded = `execFileSync("git", ["ls-files"], { cwd, maxBuffer: opts.maxBuffer });`;
  assert.equal(unboundedGitCalls(forwarded).length, 1, "forwarded maxBuffer");
  // A bound a later spread can undo, or one that is not on the options object (T358-CR-3).
  const spreadAfter = `execFileSync("git", ["ls-files"], { cwd, maxBuffer: 1 << 28, ...opts });`;
  assert.equal(
    unboundedGitCalls(spreadAfter).length,
    1,
    "spread after the bound",
  );
  const nestedBound = `execFileSync("git", ["ls-files"], mk({ cwd, maxBuffer: 1 << 28 }));`;
  assert.equal(
    unboundedGitCalls(nestedBound).length,
    1,
    "bound inside a nested call",
  );
  const infinite = `execFileSync("git", ["ls-files"], { cwd, maxBuffer: 2 ** 1024 });`;
  assert.equal(unboundedGitCalls(infinite).length, 1, "an Infinity bound");
  const computedAfter = `execFileSync("git", ["ls-files"], { cwd, maxBuffer: 1 << 28, ["maxBuffer"]: undefined });`;
  assert.equal(
    unboundedGitCalls(computedAfter).length,
    1,
    "a later computed key",
  );
  const spreadBefore = `execFileSync("git", ["ls-files"], { ...opts, cwd, maxBuffer: 1 << 28 });`;
  assert.equal(
    unboundedGitCalls(spreadBefore).length,
    0,
    "spread before the bound",
  );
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

// ── 3. the variable-command guard (task 358) ────────────────────────────────

/**
 * A sync spawn whose first argument is not a string literal; group 2 is how the command is spelled.
 * A template literal is matched too. `variableSpawnMatches` then keeps a template only when it holds
 * an interpolation, since a template without one is a literal command (task 362, T358-CR-9), and
 * leaves an `execSync` template that starts with `git ` to the direct-call scan, whose shell shape
 * reads execSync only. Under `execFileSync` / `spawnSync` such a template is this scan's: the
 * direct-call scan does not read it (T362-CR-2).
 */
const VARIABLE_SPAWN =
  /\b(execFileSync|spawnSync|execSync)\(\s*(?!["'])([^\s,)]+)/;

/**
 * True when the template literal whose opening backtick is at `at` holds an interpolation before it
 * closes. The first `${` decides, so a template nested inside an interpolation cannot end the read
 * early; an escaped `\${` is text. A template the text never closes is unreadable and reads as
 * variable, as every ambiguous shape here reads toward red.
 */
function templateHasInterpolation(src, at) {
  for (let i = at + 1; i < src.length; i++) {
    if (src[i] === "\\") {
      i++;
      continue;
    }
    if (src[i] === "`") return false;
    if (src[i] === "$" && src[i + 1] === "{") return true;
  }
  return true;
}

/** Every variable-command sync spawn match in `src`: not on a comment line, and a template only with an interpolation. */
function variableSpawnMatches(src) {
  const out = [];
  const g = new RegExp(VARIABLE_SPAWN.source, "g");
  let m;
  while ((m = g.exec(src))) {
    if (onCommentLine(src, m.index)) continue;
    const at = m.index + m[0].length - m[2].length;
    if (src[at] === "`" && !templateHasInterpolation(src, at)) continue;
    if (m[1] === "execSync" && /^`git\s/.test(src.slice(at, at + 5))) continue;
    out.push(m);
  }
  return out;
}

/** Command spellings exempt by category, each with its reason. */
const EXEMPT_COMMANDS = [
  [
    /^process\.execPath$/,
    "a node CLI of this repository prints a JSON payload or a short report, not a listing that grows with the tree; its own git reads are held by the direct-call scan above",
  ],
  [
    /^(shell|sh|bash|BASH|ZSH|binFor\(sh)$/,
    "a shell-snippet runner in a test executes a fixed snippet the test wrote, whose output the test itself bounds",
  ],
];

/** Files whose variable-command spawns are not checked, each with the reason. */
const VARIABLE_SPAWN_ALLOWLIST = new Map([
  [
    "evals/develop-story/protocol/install-hooks-behavior.test.mjs",
    "runs the installed Stop-hook command once; the hook prints one short JSON decision",
  ],
  [
    "evals/shared/tests/lint-secrets.test.mjs",
    "runs the secret-lint script under a sandbox bash whose output is a handful of finding lines",
  ],
  [
    "evals/shared/tests/lint-shell-absent-binary.test.mjs",
    "runs the shell lint under a sandbox bash with one tool removed; it prints one refusal line",
  ],
]);

/** The helper itself: its spawns take their bound from `withBound`, which this text scan cannot read. */
const HELPER = "shared/resources/bounded-spawn.js";

/** How many variable-command sync spawns the scanner recognises in `src`, bounded or not. */
export function variableSpawnCount(src) {
  return variableSpawnMatches(src).length;
}

/**
 * `text` with every comment removed, strings kept. A comment is one blank, so token boundaries hold.
 */
function stripComments(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const two = text.slice(i, i + 2);
    if (two === "//") {
      const nl = text.indexOf("\n", i);
      i = nl < 0 ? text.length : nl;
      out += " ";
      continue;
    }
    if (two === "/*") {
      const end = text.indexOf("*/", i + 2);
      i = end < 0 ? text.length : end + 2;
      out += " ";
      continue;
    }
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      const start = i;
      i++;
      while (i < text.length && text[i] !== c) {
        if (text[i] === "\\") i++;
        i++;
      }
      i++;
      out += text.slice(start, i);
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

/** `text` split at its depth-0 commas, ignoring commas inside strings and nested brackets. */
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      i++;
      while (i < text.length && text[i] !== c) {
        if (text[i] === "\\") i++;
        i++;
      }
    } else if ("([{".includes(c)) {
      depth++;
    } else if (")]}".includes(c)) {
      depth--;
    } else if (c === "," && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
    i++;
  }
  parts.push(text.slice(start));
  return parts;
}

/**
 * The value of `expr` when it is a plain number expression: numbers (decimal, hex, exponent), the
 * names in `names` (a Map of name to value), `+ - * ** <<` with JavaScript's precedence, and
 * parentheses. It is evaluated, not matched, so the answer is the number Node would see: `2 ** 1024`
 * and `1e999` are Infinity and a negative or zero value is no bound either, and each reads as
 * `null` (T358-CR-5). Anything else — an identifier nothing defines, a member read, a call,
 * `undefined`, a unary sign — also reads as `null`, because it stands for a value this scan cannot see.
 */
function evalBound(expr, names) {
  const token =
    /\s*(0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?|[A-Za-z_$][\w$]*|\*\*|<<|[*+\-()])/y;
  const body = expr.trim();
  const toks = [];
  for (let at = 0; at < body.length;) {
    token.lastIndex = at;
    const m = token.exec(body);
    if (!m) return null;
    toks.push(m[1]);
    at = token.lastIndex;
  }
  let p = 0;
  const bad = Symbol("not-a-number-expression");
  const primary = () => {
    const t = toks[p++];
    if (t === undefined) return bad;
    if (t === "(") {
      const v = shift();
      if (v === bad || toks[p++] !== ")") return bad;
      return v;
    }
    if (/^[A-Za-z_$]/.test(t)) return names.has(t) ? names.get(t) : bad;
    if (/^\d/.test(t)) return Number(t.replace(/_/g, ""));
    return bad;
  };
  const power = () => {
    const base = primary();
    if (base === bad || toks[p] !== "**") return base;
    p++;
    const exp = power();
    return exp === bad ? bad : base ** exp;
  };
  const product = () => {
    let v = power();
    while (v !== bad && toks[p] === "*") {
      p++;
      const r = power();
      v = r === bad ? bad : v * r;
    }
    return v;
  };
  const sum = () => {
    let v = product();
    while (v !== bad && (toks[p] === "+" || toks[p] === "-")) {
      const op = toks[p++];
      const r = product();
      v = r === bad ? bad : op === "+" ? v + r : v - r;
    }
    return v;
  };
  const shift = () => {
    let v = sum();
    while (v !== bad && toks[p] === "<<") {
      p++;
      const r = sum();
      v = r === bad ? bad : v << r;
    }
    return v;
  };
  const value = shift();
  if (value === bad || p !== toks.length) return null;
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * The UPPER_SNAKE constants `src` defines as a plain number expression, name to value. A name that
 * is ever defined as anything else (`const MAX_BUFFER = undefined`) is not trusted at all, wherever
 * else it is a number: this scan reads text, not scopes (T358-CR-7). `MAX_BUFFER` has no standing of
 * its own — a file that uses it defines it as a number, as `bounded-spawn.js` does.
 */
function numericNames(src) {
  const names = new Map();
  const poisoned = new Set();
  const g = /\bconst\s+([A-Z][A-Z0-9_]*)\s*=\s*([^;\n]+)/g;
  const code = stripComments(src); // once per source, not once per match (CR-2, gate 4)
  let m;
  while ((m = g.exec(code))) {
    const v = evalBound(m[2], names);
    if (v !== null && !poisoned.has(m[1])) names.set(m[1], v);
    else {
      poisoned.add(m[1]);
      names.delete(m[1]);
    }
  }
  return names;
}

/**
 * True when `call` (the text of one spawn call) hands the spawn an options object whose LAST
 * `maxBuffer` property is a bound by its text, with no spread after it. The options object is read
 * structurally, not searched for text, because Node reads an explicit `maxBuffer: undefined` as no
 * limit and a spread placed after the literal can bring one back: a text match accepted
 * `{ maxBuffer: 1 << 28, ...opts }`, a literal inside a nested call and an undefined constant
 * (T358-CR-1, T358-CR-3). This is the narrowed contract: every ambiguous shape reads as unbounded,
 * and the caller bounds the call by writing the literal plainly or by going through bounded-spawn.js.
 */
function hasLiteralBound(call, src, callee) {
  const names = numericNames(src);
  return lastOptionValues(call, "maxBuffer", callee).some(
    (v) => evalBound(v, names) !== null,
  );
}

/**
 * The text of the LAST `key` value in each options object literal passed to `call`, for every object
 * where that value is still the one Node reads: the key is spelled plainly (`key`, `"key"`, `'key'`),
 * has a value (not the shorthand `{ key }`), and only plain `name: value` or shorthand properties
 * follow it. A spread, a computed key (`["key"]: undefined`), a getter, a setter or a method placed
 * after it could set the option again from text this scan cannot evaluate, so such an object
 * contributes nothing (T358-CR-6). A comment is not a property (stripComments), and a later duplicate
 * key wins, as in Node. This is the one reader of the options object: the `maxBuffer` bound and the
 * `stdio: "ignore"` exemption both read through it, so a rule about how an option is read cannot be
 * fixed for one and missed for the other (T358-CR-8).
 */
function lastOptionValues(call, key, callee) {
  const code = stripComments(call);
  const inner = code.slice(code.indexOf("(") + 1, code.lastIndexOf(")"));
  const named = new RegExp(`^(?:${key}|"${key}"|'${key}')\\s*(?::|$)`);
  const plain = /^(?:[A-Za-z_$][\w$]*|"[^"]*"|'[^']*')\s*(?::|$)/;
  // Node reads ONE options argument, at a fixed position, and ignores every argument after it
  // (task 362, T358-CR-10, T362-CR-1). `exec` / `execSync` read `arg[1]`; `execFile(Sync)` and
  // `spawn(Sync)` read `arg[1]` when it is an object (args left out) and `arg[2]` otherwise. Only that
  // argument is read, and only when it is an object literal: an option in any later argument, or a
  // variable in the options position, is no bound and no exemption. One shape stays undecidable from
  // the text: `spawnSync(cmd, opts, { maxBuffer })` with `opts` a variable holding options is read
  // as args plus a bounded literal, as the common `spawnSync(cmd, args, { … })` is.
  const args = splitTopLevel(inner).map((arg) => arg.trim());
  const isObject = (text) =>
    typeof text === "string" && text.startsWith("{") && text.endsWith("}");
  const at = /^(?:exec|execSync)$/.test(callee) || isObject(args[1]) ? 1 : 2;
  const objects = isObject(args[at]) ? [args[at]] : [];
  const values = [];
  for (const text of objects) {
    const props = splitTopLevel(text.slice(1, -1))
      .map((p) => p.trim())
      .filter(Boolean);
    let last = -1;
    props.forEach((p, i) => {
      if (named.test(p)) last = i;
    });
    if (last < 0) continue;
    if (props.slice(last + 1).some((p) => !plain.test(p))) continue;
    const colon = props[last].indexOf(":");
    if (colon < 0) continue;
    values.push(props[last].slice(colon + 1).trim());
  }
  return values;
}

/** True when the options object's last `stdio` is the string "ignore": the child's stdout is not captured. */
function ignoresStdio(call, callee) {
  return lastOptionValues(call, "stdio", callee).some((v) =>
    /^(?:"ignore"|'ignore')$/.test(v),
  );
}

/** Every variable-command sync spawn in `src` that can buffer without bound: `[{ line, command, call }]`. */
export function unboundedVariableSpawns(src, exempt = EXEMPT_COMMANDS) {
  const found = [];
  for (const m of variableSpawnMatches(src)) {
    const command = m[2];
    if (exempt.some(([re]) => re.test(command))) continue;
    const call = callText(src, m.index + m[0].indexOf("("));
    if (hasLiteralBound(call, src, m[1])) continue;
    // `stdio: "ignore"` captures nothing, so nothing is buffered. Only the string form: an array
    // such as ["ignore", "pipe", "pipe"] still pipes stdout. Read from the options object, not
    // searched in the text: a later spread, a later `stdio` key or a comment each made the text
    // match accept a call Node runs with stdout piped (T358-CR-8).
    if (ignoresStdio(call, m[1])) continue;
    const line = src.slice(0, m.index).split("\n").length;
    found.push({ line, command, call: call.replace(/\s+/g, " ").slice(0, 90) });
  }
  return found;
}

// tick-in-pr.js's `makeExec` before bug 26 bounded it (tick-in-pr.js at `62ddca428^`, line 124),
// inlined: a shallow clone has no history to read it from.
const PRE_BUG_26_MAKE_EXEC = `function makeExec(cwd, env = process.env) {
  return (cmd, args) => {
    const r = spawnSync(cmd, args, { cwd, env, encoding: "utf8" });
    return { code: r.error ? -1 : r.status };
  };
}`;

test("variable-spawn calibration: the scanner flags the pre-bug-26 makeExec and passes its bounded forms", () => {
  assert.equal(
    unboundedVariableSpawns(PRE_BUG_26_MAKE_EXEC).length,
    1,
    "the unbounded makeExec that bug 26 fixed",
  );
  const bounded = PRE_BUG_26_MAKE_EXEC.replace(
    'encoding: "utf8" }',
    'encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }',
  );
  assert.equal(unboundedVariableSpawns(bounded).length, 0, "maxBuffer set");
  const helper = PRE_BUG_26_MAKE_EXEC.replace(
    "spawnSync(cmd,",
    "boundedSpawnSync(cmd,",
  );
  assert.equal(unboundedVariableSpawns(helper).length, 0, "through the helper");

  // The key alone is not a bound (T358-CR-1): Node reads an explicit undefined as no limit.
  for (const [value, label] of [
    ["maxBuffer: undefined", "explicit undefined"],
    ["maxBuffer: opts.maxBuffer", "forwarded from the caller"],
    ["maxBuffer", "shorthand"],
    [
      "maxBuffer: opts.maxBuffer ?? MAX_BUFFER",
      "a fallback the text cannot vouch for",
    ],
    ["maxBuffer: Infinity", "Infinity is no bound"],
    // A spread after the literal can bring `maxBuffer: undefined` back (T358-CR-3).
    ["maxBuffer: 1 << 28, ...opts", "a spread after the literal"],
    [
      "maxBuffer: 1 << 28, ...{ maxBuffer: undefined }",
      "a spread that sets undefined",
    ],
    [
      "maxBuffer: 1 << 28, ...(x ? { stdio: [] } : {})",
      "any later spread, even a conditional one",
    ],
    ["...{ maxBuffer: 1 << 28 }", "a bound that only a spread carries"],
    ["maxBuffer: UNDEF", "an UPPER_SNAKE name nothing defines"],
    ["maxBuffer: 1 << 28 + undefined", "an expression with a free name"],
    // The value is evaluated, so an Infinity, zero or negative result is no bound (T358-CR-5).
    ["maxBuffer: 2 ** 1024", "evaluates to Infinity"],
    ["maxBuffer: 1e999", "an exponent literal that is Infinity"],
    ["maxBuffer: 1 - 1", "evaluates to zero"],
    ["maxBuffer: 1 - 2", "evaluates to a negative number"],
    // Only a plain key may follow the last maxBuffer (T358-CR-6).
    ['maxBuffer: 1 << 28, ["maxBuffer"]: undefined', "a later computed key"],
    ["maxBuffer: 1 << 28, get maxBuffer() {}", "a later getter"],
    ["maxBuffer: 1 << 28, maxBuffer() {}", "a later method"],
    ["maxBuffer: 1 << 28, maxBuffer", "a later shorthand maxBuffer"],
    // MAX_BUFFER has no standing of its own (T358-CR-7): undefined here, so no bound.
    ["maxBuffer: MAX_BUFFER", "MAX_BUFFER with no definition in the file"],
  ]) {
    const src = PRE_BUG_26_MAKE_EXEC.replace(
      'encoding: "utf8" }',
      `encoding: "utf8", ${value} }`,
    );
    assert.equal(unboundedVariableSpawns(src).length, 1, label);
  }
  const nested = PRE_BUG_26_MAKE_EXEC.replace(
    '{ cwd, env, encoding: "utf8" }',
    'mk({ cwd, env, encoding: "utf8", maxBuffer: 1 << 28 })',
  );
  assert.notEqual(nested, PRE_BUG_26_MAKE_EXEC, "the nested form was built");
  assert.equal(
    unboundedVariableSpawns(nested).length,
    1,
    "a literal inside a nested call is not the options object",
  );

  // A name redefined as anything but a number is not trusted, wherever else it is a number.
  for (const [pre, label] of [
    ["const MAX_BUFFER = undefined;\n", "MAX_BUFFER defined as undefined"],
    [
      "const MAX_BUFFER = 1 << 28;\nconst MAX_BUFFER = undefined;\n",
      "a number, then redefined as undefined",
    ],
    [
      "const MAX_BUFFER = undefined;\nconst MAX_BUFFER = 1 << 28;\n",
      "undefined first, then a number in another scope",
    ],
    ["const MAX_BUFFER = 2 ** 1024;\n", "MAX_BUFFER defined as Infinity"],
    [
      'import { MAX_BUFFER } from "./bounded-spawn.js";\n',
      "imported, so its value is not in this text",
    ],
  ]) {
    const src =
      pre +
      PRE_BUG_26_MAKE_EXEC.replace(
        'encoding: "utf8" }',
        'encoding: "utf8", maxBuffer: MAX_BUFFER }',
      );
    assert.equal(unboundedVariableSpawns(src).length, 1, label);
  }

  // Must still leave alone: every spelling a real call site could use for a plain bound.
  const prelude =
    "const ONE_MIB = 1024 * 1024;\nconst MAX_BUFFER = 256 * ONE_MIB;\n";
  for (const value of [
    "64 * 1024 * 1024",
    "16 * ONE_MIB",
    "1 << 28",
    "MAX_BUFFER",
    "10_000_000",
    "1e9",
    "1024 ** 3",
    "(256 * 1024 * 1024)",
    "256 * 1024 * 1024 + 1",
    "0x10000000",
    "2 ** 28",
  ]) {
    const src =
      prelude +
      PRE_BUG_26_MAKE_EXEC.replace(
        'encoding: "utf8" }',
        `encoding: "utf8", maxBuffer: ${value} }`,
      );
    assert.equal(
      unboundedVariableSpawns(src).length,
      0,
      `literal bound ${value}`,
    );
  }
  for (const [value, label] of [
    ['"maxBuffer": 1 << 28', "a quoted key"],
    [
      "...opts, maxBuffer: 1 << 28",
      "a spread BEFORE the literal is overridden",
    ],
    ["maxBuffer: 1, maxBuffer: 1 << 28", "the last maxBuffer wins"],
    ["maxBuffer: 1 << 28, windowsHide: true", "a plain key after the bound"],
    ["maxBuffer: 1 << 28, cwd", "a shorthand key after the bound"],
  ]) {
    const src = PRE_BUG_26_MAKE_EXEC.replace(
      'encoding: "utf8" }',
      `encoding: "utf8", ${value} }`,
    );
    assert.equal(unboundedVariableSpawns(src).length, 0, label);
  }
  const lastWins = PRE_BUG_26_MAKE_EXEC.replace(
    'encoding: "utf8" }',
    'encoding: "utf8", maxBuffer: 1 << 28, maxBuffer: undefined }',
  );
  assert.equal(
    unboundedVariableSpawns(lastWins).length,
    1,
    "the last maxBuffer wins, and it is undefined",
  );
  const trailingComment = PRE_BUG_26_MAKE_EXEC.replace(
    'encoding: "utf8" }',
    'encoding: "utf8",\n      maxBuffer: 256 * 1024 * 1024 // grows with the repo\n    }',
  );
  assert.equal(
    unboundedVariableSpawns(trailingComment).length,
    0,
    "bound with a trailing comment",
  );

  const multiline = `execFileSync(argv[0], argv.slice(1), {\n  encoding: "utf8",\n  cwd: root,\n});`;
  assert.equal(
    unboundedVariableSpawns(multiline).length,
    1,
    "options on later lines",
  );
  assert.equal(
    unboundedVariableSpawns("const out = execSync(cmd, { input });").length,
    1,
    "the shell form with a variable command",
  );
  const commented = `// spawnSync(cmd, args, { cwd })\n * execFileSync(bin, args)`;
  assert.equal(
    unboundedVariableSpawns(commented).length,
    0,
    "a comment is not a call",
  );
  assert.equal(
    unboundedVariableSpawns(`spawnSync("git", ["ls-files"], {});`).length,
    0,
    "a literal command belongs to the direct-call scan, not this one",
  );
  assert.equal(
    unboundedVariableSpawns(
      `spawnSync(cmd, args, { ...opts, stdio: "ignore" });`,
    ).length,
    0,
    'stdio: "ignore" captures nothing',
  );
  assert.equal(
    unboundedVariableSpawns(
      `spawnSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });`,
    ).length,
    1,
    "an stdio array still pipes stdout",
  );
  // T358-CR-8: the exemption reads the options object, so a later spread, a later duplicate key, a
  // comment, a computed key and a shorthand can no longer reach it. Each case is one the old text
  // match (/\bstdio\s*:\s*["']ignore["']/) accepted, so each turns red if that match comes back
  // (task 362: the computed-key and shorthand cases were rewritten to discriminate).
  for (const [call, why] of [
    [`{ stdio: "ignore", ...opts }`, "a spread after stdio can set it again"],
    [`{ stdio: "ignore", stdio: "pipe" }`, "the later stdio key wins"],
    [`{ /* stdio: "ignore" */ cwd }`, "a comment is not an option"],
    [`{ stdio: "ignore", ["stdio"]: "pipe" }`, "a computed key after it"],
    [`{ stdio, /* stdio: "ignore" */ cwd }`, "shorthand names no value"],
  ]) {
    assert.equal(
      unboundedVariableSpawns(`spawnSync(cmd, args, ${call});`).length,
      1,
      why,
    );
  }
  // The controls: shapes Node runs with nothing captured stay exempt.
  for (const [call, why] of [
    [`{ stdio: "ignore" }`, "the plain form"],
    [`{ ...opts, stdio: "ignore" }`, "a spread before it is overridden"],
    [`{ stdio: "pipe", stdio: "ignore" }`, "the later stdio key wins"],
    [`{ 'stdio': 'ignore', cwd }`, "plain properties may follow, any quoting"],
  ]) {
    assert.equal(
      unboundedVariableSpawns(`spawnSync(cmd, args, ${call});`).length,
      0,
      why,
    );
  }
});

// Task 362, T358-CR-9: a template literal with an interpolation is a variable command. Before task
// 362 the variable scan skipped every backtick, and the direct-call scan reads only a template that
// starts with `git `, so `ls ${dir}` was read by neither.
//
// One test() per case (task 362, DoD #4): a test stops at its first failed assertion, so a mutation
// that breaks several cases in one test names only the first. Here each case goes red on its own.
// No nested-template case: templateHasInterpolation returns at the first `${`, which always comes
// before a nested template's backtick, so no change to nested handling could turn one red.

/** Each calibration case's scan, by name: the count a case expects is the count this returns. */
const SCANS = {
  variable: (src) => unboundedVariableSpawns(src).length,
  count: (src) => variableSpawnCount(src),
  git: (src) => unboundedGitCalls(src).length,
  either: (src) =>
    unboundedVariableSpawns(src).length + unboundedGitCalls(src).length,
};

/** Registers one test per [label, src, scan, expected] case under `prefix`. */
function calibrationCases(prefix, cases) {
  for (const [label, src, scan, expected] of cases) {
    test(`${prefix}: ${label}`, () => {
      assert.equal(SCANS[scan](src), expected, `${scan} scan of ${src}`);
    });
  }
}

calibrationCases("template calibration", [
  [
    "a template with an interpolation and no bound",
    "execSync(`ls ${dir}/docs`, { encoding: 'utf8' });",
    "variable",
    1,
  ],
  [
    "the count sees the template too",
    "execSync(`ls ${dir}/docs`, { encoding: 'utf8' });",
    "count",
    1,
  ],
  [
    "the same call with a literal bound",
    "execSync(`ls ${dir}/docs`, { encoding: 'utf8', maxBuffer: 1 << 28 });",
    "variable",
    0,
  ],
  [
    "an interpolation at the very start",
    "spawnSync(`${bin}`, args, { encoding: 'utf8' });",
    "variable",
    1,
  ],
  [
    "a template the text does not close reads as variable",
    "execSync(`ls ",
    "variable",
    1,
  ],
  // The controls: a template with no interpolation is a literal command, and a `git` template is
  // the direct-call scan's, as a "git" string literal already is. One call is judged by one scan.
  [
    "a template with no interpolation is a literal command",
    "execSync(`ls docs`, { encoding: 'utf8' });",
    "variable",
    0,
  ],
  [
    "an escaped \\${ is not an interpolation",
    "execSync(`echo \\${HOME}`, { encoding: 'utf8' });",
    "variable",
    0,
  ],
  [
    "a git template under execSync is left to the direct-call scan",
    "execSync(`git log ${x}`, { encoding: 'utf8' });",
    "variable",
    0,
  ],
  [
    "and the direct-call scan flags it",
    "execSync(`git log ${x}`, { encoding: 'utf8' });",
    "git",
    1,
  ],
  // T362-CR-2: the direct-call scan reads a git template under execSync only, so under
  // execFileSync / spawnSync the same template is this scan's, or no scan reads it.
  [
    "exactly one scan flags a git template under spawnSync",
    "spawnSync(`git log ${x}`, { shell: true });",
    "either",
    1,
  ],
  [
    "exactly one scan flags a git template under execFileSync",
    "execFileSync(`git ls-files ${x}`);",
    "either",
    1,
  ],
  [
    "a bounded git template under spawnSync passes",
    "spawnSync(`git log ${x}`, { shell: true, maxBuffer: 1 << 28 });",
    "variable",
    0,
  ],
]);

// Task 362, T358-CR-10 / T362-CR-1: Node reads one options argument, at a fixed position, and ignores
// every argument after it, so an option in a later argument is no bound and no exemption, whether
// the options position holds an object literal or a variable.
calibrationCases("options calibration", [
  [
    "the bound sits in an argument Node ignores",
    `spawnSync(cmd, args, { encoding: "utf8" }, { maxBuffer: 1 << 28 });`,
    "variable",
    1,
  ],
  [
    "the exemption sits in an argument Node ignores",
    `spawnSync(cmd, args, { encoding: "utf8" }, { stdio: "ignore" });`,
    "variable",
    1,
  ],
  [
    "the direct-call scan reads the bound through the same reader",
    `execFileSync("git", ["ls-files"], { cwd }, { maxBuffer: 1 << 28 });`,
    "git",
    1,
  ],
  // T362-CR-1: a variable in the options position, then a literal Node never reads.
  [
    "bound after variable options",
    `spawnSync(cmd, args, opts, { maxBuffer: 1 << 28 });`,
    "variable",
    1,
  ],
  [
    "exemption after variable options",
    `execSync(cmd, opts, { stdio: "ignore" });`,
    "variable",
    1,
  ],
  [
    "exemption in a fourth argument",
    `execFileSync(file, args, opts, { stdio: "ignore" });`,
    "variable",
    1,
  ],
  [
    "the direct-call scan: bound after variable options",
    `execFileSync("git", ["ls-files"], opts, { maxBuffer: 1 << 28 });`,
    "git",
    1,
  ],
  [
    "the direct-call scan: execSync reads its second argument only",
    "execSync(`git log`, opts, { maxBuffer: 1 << 28 });",
    "git",
    1,
  ],
  // The controls: one options object, with the bound or the exemption, whatever precedes it.
  [
    "one options object, bounded",
    `spawnSync(cmd, args, { maxBuffer: 1 << 28 });`,
    "variable",
    0,
  ],
  [
    "args left out",
    `execFileSync(file, { maxBuffer: 1 << 28 });`,
    "variable",
    0,
  ],
  [
    "an object inside the args array",
    `spawnSync(cmd, [a, { b }], { stdio: "ignore" });`,
    "variable",
    0,
  ],
  [
    "an object inside a nested call",
    `spawnSync(cmd, mk({ x }), { maxBuffer: 1 << 28 });`,
    "variable",
    0,
  ],
  [
    "execSync reads its second argument",
    `execSync(cmd, { stdio: "ignore" });`,
    "variable",
    0,
  ],
  [
    "a callback after the options is not read",
    `spawnSync(cmd, args, { maxBuffer: 1 << 28 }, (e) => e);`,
    "variable",
    0,
  ],
  [
    "the direct-call control",
    `execFileSync("git", ["ls-files"], { cwd, maxBuffer: 1 << 28 });`,
    "git",
    0,
  ],
]);

test("variable-spawn calibration: the exempt categories pass only through EXEMPT_COMMANDS", () => {
  const node = `spawnSync(process.execPath, [cli, "--json"], { encoding: "utf8" });`;
  const shell = `spawnSync(sh, ["-c", code], { encoding: "utf8" });`;
  assert.equal(unboundedVariableSpawns(node).length, 0, "node CLI exempt");
  assert.equal(unboundedVariableSpawns(shell).length, 0, "shell runner exempt");
  // Without the table, the same calls are flagged: the exemption is the table, not the matcher.
  assert.equal(
    unboundedVariableSpawns(node, []).length,
    1,
    "node CLI unexempted",
  );
  assert.equal(
    unboundedVariableSpawns(shell, []).length,
    1,
    "shell runner unexempted",
  );
});

test("every variable-command sync spawn in a tracked script is bounded, exempt or allow-listed", () => {
  const files = population();
  const offenders = [];
  let matched = 0;
  for (const f of files) {
    if (f === HELPER) continue;
    const src = readFileSync(join(REPO, f), "utf8");
    matched += variableSpawnCount(src);
    if (VARIABLE_SPAWN_ALLOWLIST.has(f)) continue;
    for (const o of unboundedVariableSpawns(src)) {
      offenders.push(`${f}:${o.line}  ${o.command}  ${o.call}`);
    }
  }
  // Non-vacuity on the matcher: 311 variable-command sync spawns were matched when this floor was
  // set (2026-12-08, after the wrappers moved to bounded-spawn.js); the floor sits well below that.
  // relationship-assertion-lint: allow — a matcher-sanity floor on the recognised call count, not a row mapping; every match is then judged by the same rule below
  assert.ok(
    matched > 250,
    `the scanner matched only ${matched} variable-command sync spawns across ${files.length} files: its pattern no longer sees the tree`,
  );
  assert.deepEqual(
    offenders,
    [],
    "these sync spawns run a variable command with Node's 1 MiB default buffer; call boundedSpawnSync / boundedExecFileSync from bounded-spawn.js, or set maxBuffer",
  );
});

test("every VARIABLE_SPAWN_ALLOWLIST entry and exempt category gives a reason", () => {
  const tracked = new Set(
    execFileSync("git", ["ls-files", "-z"], {
      cwd: REPO,
      encoding: "utf8",
      maxBuffer: 256 * ONE_MIB,
    })
      .split("\0")
      .filter(Boolean),
  );
  for (const [f, why] of VARIABLE_SPAWN_ALLOWLIST) {
    assert.ok(
      tracked.has(f),
      `VARIABLE_SPAWN_ALLOWLIST names ${f}, which is not tracked`,
    );
    assert.ok(
      why.length > 20,
      `VARIABLE_SPAWN_ALLOWLIST entry ${f} has no real reason`,
    );
  }
  for (const [re, why] of EXEMPT_COMMANDS) {
    assert.ok(
      why.length > 20,
      `EXEMPT_COMMANDS entry ${re} has no real reason`,
    );
  }
  assert.ok(tracked.has(HELPER), `${HELPER} is not tracked`);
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
