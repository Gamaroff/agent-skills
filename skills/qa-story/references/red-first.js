#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/red-first.js. Regenerate via `npm run bundle`.
/**
 * red-first — check a red-first criterion against the LIST of tests a branch adds, never against a
 * sample (task 322, obs #177).
 *
 * On task 319 eight QA gates passed "every new test was red before its change (QA report)", and
 * `/finalise` found 45 new tests in no row. Nothing listed the members, so the claim was graded from
 * the tests QA chose to mention. This engine compares the list with the report's rows and names each
 * test that is missing.
 *
 * Three commands, no I/O beyond their arguments:
 *
 *   tap   --file <test file> --base-tap <tap> --head-tap <tap> [--own-tap <tap>] --out <names.json>
 *         Read the TAP of one test file and append its new tests to names.json (created when absent).
 *           --base-tap  the merge base's version of the file, run over the merge base's source
 *                       (an absent or empty file: the test file is new on the branch)
 *           --head-tap  the head's version of the file, run over the merge base's source
 *           --own-tap   the head's version over the head's source; read only when --head-tap is a
 *                       load failure, for the names the failed load hid. Without it a load failure
 *                       exits 3 (`needs-own-tap`) and writes nothing
 *         A --head-tap or --own-tap with no top-level plan line (`1..N`) exits 2 (`no-report`) and
 *         writes nothing: node writes the plan even for a file with no tests, so a stream without
 *         one is a runner that did not finish, not a file that adds nothing (T322-QA-8).
 *         A new test is a name the head reports and the base does not. A suite's own summary line
 *         (its diagnostic says `type: 'suite'`) is not a test: it fails only when a test in it
 *         fails (T322-QA-9). Its `result` is `red`
 *         (`not ok` in --head-tap), `green` (`ok`, or a `# SKIP` / `# TODO` directive: a skipped
 *         test is neither red nor green, so it is treated as green and needs a proof), or
 *         `load-failure` (the file did not load over the merge base's source).
 *
 *   table --names <names.json>
 *         Print the QA report's table, one row per entry, in the form `check` reads. The Why and
 *         Proof cells are left for QA to fill.
 *
 *   check --names <names.json> --report <qa-report.md> [--json]
 *         Compare the list with the rows of the report.
 *
 * `check` answers, in this order of precedence:
 *
 *   reason     exit  when
 *   no-tests     1   the list is empty. A branch that adds no test cannot meet the criterion, and a
 *                    broken listing looks the same
 *   missing      1   at least one entry has no row; each is named (an `unproven` entry is named too)
 *   unproven     1   at least one `green` or `load-failure` entry has a row and no proof
 *   ok           0   every entry has a row, and every `green` or `load-failure` row names a proof
 *   usage        2   an unreadable or malformed input, or a bad argument
 *
 * `tap` answers `ok` (exit 0), `usage` (2), `no-report` (2), `own-load-failure` (2) or
 * `needs-own-tap` (3); which stream shapes it accepts is one closed table, above tapEntries.
 *
 * A row is a line of a Markdown table whose header names a `File` and a `Test` column, outside any
 * fenced block (the fence rule of `criteria-section.js`). The key is the file and the test name,
 * each trimmed, `\|` undone, a newline read as a space, and one surrounding code span removed from
 * the file. A test name is its suite path (`suite > test`). A proof counts when the row's Proof cell
 * reads `<mutation> → <test that went red> → <outcome>` and its outcome token is exactly `covered`,
 * the one outcome token of `mutation-proving.md` that means a held proof (see hasProof).
 * `subject absent` in the Why column meets a
 * red-first criterion and is not a mutation proof.
 *
 * Peer of `finalise-record-preflight.js`: `--json` prints a `reason`; read `reason`, never the exit
 * code alone. The exit code is set with `process.exitCode`, never `process.exit()` after a write.
 */

"use strict";

const fs = require("fs");
const { makeFenceTracker } = require("./criteria-section.js");

const RESULTS = Object.freeze(["red", "green", "load-failure"]);
const REASONS = Object.freeze([
  "ok",
  "missing",
  "unproven",
  "no-tests",
  "usage",
  "no-report",
  "own-load-failure",
  "needs-own-tap",
]);
const COLUMNS = Object.freeze([
  "File",
  "Test",
  "On the merge base",
  "Why",
  "Proof",
]);

const USAGE = [
  "usage: red-first.js check --names <names.json> --report <qa-report.md> [--json]",
  "       red-first.js table --names <names.json>",
  "       red-first.js tap --file <test file> --base-tap <tap> --head-tap <tap> [--own-tap <tap>] --out <names.json>",
].join("\n");

class UsageError extends Error {}
// `tap` met a load failure and was given no --own-tap: exit 3, so a caller can run the head's own
// tree and call again, and tell this apart from a usage error (exit 2).
class NeedsOwnTap extends Error {}
// A head or own TAP stream with no top-level plan: the runner did not finish. Exit 2, like a usage
// error, because nothing was read; its own reason, because the remedy is to rerun, not to fix a call.
class NoReport extends Error {}
// The head failed to load over the merge base AND in its own tree: no stream names its tests. Exit 2.
class OwnLoadFailure extends Error {}

// ---- keys ------------------------------------------------------------------------------------

/** A test name as a row carries it: a newline is a space, the ends are trimmed. */
function normName(s) {
  return String(s).replace(/\r?\n/g, " ").trim();
}

/** A file as a row carries it: trimmed, with one surrounding code span removed. */
function normFile(s) {
  const t = normName(s);
  const m = /^(`+)\s?([\s\S]*?)\s?\1$/.exec(t);
  return m ? m[2] : t;
}

function keyOf(file, name) {
  return `${normFile(file)}\u0000${normName(name)}`;
}

/** The text of a cell as the table writer escapes it: a pipe is `\|`, a newline is a space. */
function escapeCell(s) {
  return normName(s).replace(/\|/g, "\\|");
}

// ---- reading a report --------------------------------------------------------------------------

/** Split one table line into cells on every `|` that is not escaped, then undo `\|`. */
function splitRow(line) {
  let t = line.trim();
  if (!t.startsWith("|")) return null;
  t = t.slice(1);
  if (t.endsWith("|") && !t.endsWith("\\|")) t = t.slice(0, -1);
  const cells = [];
  let cur = "";
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === "\\" && t[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (c === "|") {
      cells.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

const isSeparator = (cells) =>
  cells !== null &&
  cells.length > 0 &&
  cells.every((c) => /^:?-{1,}:?$/.test(c));

/** Every row of every red-first table in the report, outside fenced blocks: [{file, name, proof}]. */
function readRows(markdown) {
  const lines = String(markdown).split(/\r?\n/);
  const isFenceLine = makeFenceTracker();
  const rows = [];
  let cols = null; // column indexes of the current table, or null outside one
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isFenceLine(line)) {
      cols = null;
      continue;
    }
    const cells = splitRow(line);
    if (cells === null) {
      cols = null;
      continue;
    }
    if (cols === null) {
      const next = i + 1 < lines.length ? splitRow(lines[i + 1]) : null;
      if (!isSeparator(next)) continue;
      const lower = cells.map((c) => c.toLowerCase());
      const file = lower.indexOf("file");
      const test = lower.indexOf("test");
      if (file === -1 || test === -1) continue;
      cols = { file, test, proof: lower.indexOf("proof") };
      i++; // the separator
      continue;
    }
    rows.push({
      file: normFile(cells[cols.file] ?? ""),
      name: normName(cells[cols.test] ?? ""),
      proof: cols.proof === -1 ? "" : (cells[cols.proof] ?? ""),
    });
  }
  return rows;
}

/**
 * A proof has one grammar: `<mutation> → <test that went red> → <outcome>`, at least three
 * non-empty `→` steps, and it counts only when its outcome token is exactly `covered`. The outcome
 * token is the last `·` part of the last step. Backticks are dropped, and trailing whitespace, `·`,
 * `→` and full stops are stripped first, so the recorded form `… → red · covered ·` reads as written
 * (T322-QA-7). Fewer than three steps names no mutation or no red test, so a bare `covered` is not a
 * proof (T322-QA-5). The token must be exactly `covered`, so `… → red · not covered` is not one
 * either (T322-QA-1). One grammar parsed once, replacing a rule per shape.
 */
function hasProof(cell) {
  const text = String(cell)
    .replace(/`/g, "")
    .trim()
    .replace(/[\s→·.]+$/, "");
  const steps = text.split("→").map((s) => s.trim());
  if (steps.length < 3 || steps.some((s) => s === "")) return false;
  const outcome = steps[steps.length - 1].split("·").pop().trim();
  return outcome === "covered";
}

// ---- the list ----------------------------------------------------------------------------------

function validateNames(value) {
  if (!Array.isArray(value))
    throw new UsageError(
      "names: expected a JSON array of {file, name, result}",
    );
  value.forEach((e, i) => {
    if (
      e === null ||
      typeof e !== "object" ||
      typeof e.file !== "string" ||
      typeof e.name !== "string" ||
      !RESULTS.includes(e.result)
    ) {
      throw new UsageError(
        `names[${i}]: expected {file: string, name: string, result: ${RESULTS.join(" | ")}}`,
      );
    }
  });
  return value;
}

function readJsonFile(file, label) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    throw new UsageError(`cannot read ${label} ${file}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new UsageError(`${label} ${file} is not JSON`);
  }
}

// ---- check -------------------------------------------------------------------------------------

function check(names, markdown) {
  if (names.length === 0) {
    return {
      reason: "no-tests",
      exitCode: 1,
      missing: [],
      unproven: [],
      message:
        "the list of new tests is empty: a branch that adds no test cannot meet a red-first criterion, and a broken listing reads the same",
    };
  }
  const rows = readRows(markdown);
  const byKey = new Map();
  for (const r of rows) {
    const k = keyOf(r.file, r.name);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(r);
  }
  const missing = [];
  const unproven = [];
  for (const e of names) {
    const hits = byKey.get(keyOf(e.file, e.name));
    const entry = {
      file: normFile(e.file),
      name: normName(e.name),
      result: e.result,
    };
    if (!hits) missing.push(entry);
    else if (e.result !== "red" && !hits.some((r) => hasProof(r.proof)))
      unproven.push(entry);
  }
  const total = names.length;
  if (missing.length > 0) {
    return {
      reason: "missing",
      exitCode: 1,
      missing,
      unproven,
      message: `${missing.length} of ${total} new test(s) have no row in the report`,
    };
  }
  if (unproven.length > 0) {
    return {
      reason: "unproven",
      exitCode: 1,
      missing,
      unproven,
      message: `${unproven.length} of ${total} new test(s) were not red over the merge base and their row names no proof ending in \`covered\``,
    };
  }
  return {
    reason: "ok",
    exitCode: 0,
    missing,
    unproven,
    message: `every one of ${total} new test(s) has a row; every green or load-failure row names a proof (proofs are read as written: check does not rerun a mutation)`,
  };
}

// ---- table -------------------------------------------------------------------------------------

function table(names) {
  const out = [
    `| ${COLUMNS.join(" | ")} |`,
    `| ${COLUMNS.map(() => ":--").join(" | ")} |`,
  ];
  for (const e of names) {
    out.push(
      `| \`${escapeCell(e.file)}\` | ${escapeCell(e.name)} | ${e.result} |  |  |`,
    );
  }
  return out.join("\n") + "\n";
}

// ---- tap ---------------------------------------------------------------------------------------

/**
 * Undo node's TAP escapes in a test name. Node writes a backslash as two, a newline as two
 * backslashes and `n`, a tab as two backslashes and `t`, and `#` as `\#` (measured on node 26). A
 * name holding a literal backslash followed by `n` reads as a newline: the escape is ambiguous, and
 * the row writer turns a newline into a space either way.
 */
const TAP_ESCAPES = Object.freeze({
  "\\\\n": "\n",
  "\\\\t": "\t",
  "\\\\": "\\",
  "\\#": "#",
});
function unescapeTapName(s) {
  return s.replace(/\\\\[nt]|\\\\|\\#/g, (m) => TAP_ESCAPES[m]);
}

/** A test's suite path joins its ancestors' names and its own with this separator. */
const PATH_SEPARATOR = " > ";
// Node indents a subtest by four spaces per level (measured on node 26).
const TAP_INDENT = 4;

/**
 * The test lines of one TAP stream: [{name, ok, directive, depth}]. `name` is the test's suite path:
 * the names of the suites around it, outermost first, then its own, joined by ` > `. Node writes a
 * `# Subtest: <name>` line at each test's own indent before its children, so the ancestors are the
 * last subtest seen at each shallower depth. A top-level test's path is its own name. Keyed on the
 * leaf alone, a new `s2 > t` beside an old `s1 > t` was never listed (T322-QA-3). A test whose own
 * name holds ` > ` can share a path with a nested one; the separator is chosen to make that rare.
 */
function readTap(text) {
  const out = [];
  const suites = [];
  // A test's YAML diagnostic block runs from a `---` line to the `...` at the same indent. Its lines
  // are data (an error message can quote `ok 1 - x`), never test lines (T322-QA-6). The one key read
  // from it is the block's own `type: 'suite'`, which marks the test line just above as a suite.
  let yamlEnd = null;
  let yamlKey = null;
  let yamlOwner = -1;
  let lastWasTest = false;
  const suiteLines = new Set();
  for (const line of String(text ?? "").split(/\r?\n/)) {
    if (yamlEnd !== null) {
      if (line === yamlEnd) yamlEnd = null;
      else if (yamlOwner >= 0 && line === `${yamlKey}type: 'suite'`)
        suiteLines.add(yamlOwner);
      continue;
    }
    const y = /^( *)---$/.exec(line);
    if (y) {
      yamlEnd = `${y[1]}...`;
      yamlKey = y[1];
      yamlOwner = lastWasTest ? out.length - 1 : -1;
      lastWasTest = false;
      continue;
    }
    lastWasTest = false;
    const s = /^( *)# Subtest: (.*)$/.exec(line);
    if (s) {
      const depth = Math.floor(s[1].length / TAP_INDENT);
      suites.length = Math.min(suites.length, depth);
      while (suites.length < depth) suites.push("");
      suites.push(unescapeTapName(s[2]));
      continue;
    }
    const m = /^( *)(not )?ok \d+ - (.*)$/.exec(line);
    if (!m) continue;
    let rest = m[3];
    let directive = null;
    const d = / # (SKIP|TODO)\b.*$/i.exec(rest);
    if (d) {
      directive = d[1].toUpperCase();
      rest = rest.slice(0, d.index);
    }
    const depth = Math.floor(m[1].length / TAP_INDENT);
    const ancestors = suites.slice(0, depth).filter((n) => n !== "");
    out.push({
      name: [...ancestors, unescapeTapName(rest)].join(PATH_SEPARATOR),
      ok: !m[2],
      directive,
      depth,
    });
    lastWasTest = true;
  }
  // A suite's summary line fails only when a test in it fails, so it is not a test of its own
  // (T322-QA-9). Its name still prefixes its children's paths through the `# Subtest:` lines.
  return out.filter((_, i) => !suiteLines.has(i));
}

/** Node writes a top-level plan (`1..N`) at the end of every run it finishes, even one with no tests. */
function hasPlan(text) {
  return /^1\.\.\d+[ \t]*$/m.test(String(text ?? ""));
}

const sameFile = (a, b) => a.replace(/^\.\//, "") === b.replace(/^\.\//, "");

/** A load failure reports one top-level failure under the file's own name, and none of its tests. */
function isLoadFailure(lines, file) {
  return lines.some((l) => l.depth === 0 && !l.ok && sameFile(l.name, file));
}

function readOptional(file) {
  if (!file) return "";
  try {
    return fs.readFileSync(file, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") return "";
    throw new UsageError(`cannot read ${file}`);
  }
}

function readRequired(file, label) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    throw new UsageError(`cannot read ${label} ${file}`);
  }
}

/**
 * What one TAP stream shows about its run, from the two facts node writes: a top-level plan at the end
 * of every run it finishes, and one top-level `not ok` under the file's own name when the file does
 * not load.
 *   unfinished    no plan: the runner was killed, crashed or never started
 *   load-failure  planned, and the file did not load: its tests are not in the stream
 *   finished      planned, and the file loaded: every test it holds is in the stream
 */
function streamState(text, file) {
  if (!hasPlan(text)) return "unfinished";
  return isLoadFailure(readTap(text), file) ? "load-failure" : "finished";
}

/**
 * The accepted shapes, a closed set: `tap` lists tests from a `finished` stream and from nothing else.
 *
 *   head          own              answer
 *   finished      (any, unread)    the head's new tests, red or green
 *   load-failure  finished         the own stream's new tests, each `load-failure`
 *   load-failure  (none given)     needs-own-tap, exit 3
 *   load-failure  load-failure     own-load-failure, exit 2: the file loads in neither tree, so no
 *                                  stream names its tests (a missing dependency link, T322-QA-12)
 *   load-failure  unfinished       no-report, exit 2
 *   unfinished    (any)            no-report, exit 2
 *
 * Every refusal names the file. Before this table, three cycles each found one more shape that listed
 * nothing at exit 0 — an empty stream, an unfinished one, an own tree that also failed to load
 * (T322-QA-8, -11); a closed set refuses the shapes nobody has named yet. A finished stream with no
 * test lines is a file that holds no tests, and lists nothing. The base stream is only subtracted: a
 * base that did not finish or did not load lists too much, never too little, so it is not refused.
 */
function tapEntries(file, baseTap, headTap, ownTap) {
  const base = readTap(baseTap).filter((l) => !sameFile(l.name, file));
  const head = streamState(headTap, file);
  if (head === "finished")
    return newTests(file, base, readTap(headTap), (l) =>
      l.ok || l.directive ? "green" : "red",
    );
  const rerun = "rerun it and read its stderr";
  if (head === "unfinished")
    throw new NoReport(
      `${file}: the head's TAP has no plan line (1..N) — the runner did not finish; ${rerun}`,
    );
  if (ownTap === null)
    throw new NeedsOwnTap(
      `${file} failed to load over the merge base: run it in the head's own tree and pass --own-tap`,
    );
  const own = streamState(ownTap, file);
  if (own === "unfinished")
    throw new NoReport(
      `${file}: the head's own TAP has no plan line (1..N) — the runner did not finish; ${rerun}`,
    );
  if (own === "load-failure")
    throw new OwnLoadFailure(
      `${file} does not load in the head's own tree either, so no run names its tests — link the project's dependencies into both worktrees, or fix the file; ${rerun}`,
    );
  return newTests(
    file,
    base,
    readTap(ownTap).filter((l) => !sameFile(l.name, file)),
    () => "load-failure",
  );
}

// A green or load-failure entry needs a proof and a red one does not, so when one path is listed for
// several tests, the entry takes the result that asks for the most.
const RESULT_RANK = { red: 0, "load-failure": 1, green: 2 };

/**
 * The head's tests that the base does not have, one entry per suite path. Node allows two tests with
 * one path in a file, so tests are counted, not just looked up: a path is new when the head holds it
 * more times than the base does. A Set lookup missed a second `s > a` added beside the base's, and
 * deduping kept the first result, so a red and a green `s > x` listed only `red` (T322-QA-4). The
 * one entry for a path takes the result that asks for the most (RESULT_RANK).
 */
function newTests(file, baseLines, headLines, resultOf) {
  const baseCount = new Map();
  for (const l of baseLines)
    baseCount.set(l.name, (baseCount.get(l.name) || 0) + 1);
  const seenCount = new Map();
  const byName = new Map();
  for (const l of headLines) {
    const n = (seenCount.get(l.name) || 0) + 1;
    seenCount.set(l.name, n);
    if (n <= (baseCount.get(l.name) || 0)) continue;
    const result = resultOf(l);
    const prior = byName.get(l.name);
    if (!prior) byName.set(l.name, { file, name: l.name, result });
    else if (RESULT_RANK[result] > RESULT_RANK[prior.result])
      prior.result = result;
  }
  return [...byName.values()];
}

function dedupe(entries) {
  const seen = new Set();
  return entries.filter((e) => {
    const k = keyOf(e.file, e.name);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---- CLI ---------------------------------------------------------------------------------------

function parseArgs(argv) {
  const opts = { cmd: argv[0], json: false };
  const valued = new Set([
    "--names",
    "--report",
    "--file",
    "--base-tap",
    "--head-tap",
    "--own-tap",
    "--out",
  ]);
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") opts.json = true;
    else if (valued.has(a)) {
      if (i + 1 >= argv.length) throw new UsageError(`${a} needs a value`);
      opts[a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] =
        argv[++i];
    } else throw new UsageError(`unknown argument: ${a}`);
  }
  return opts;
}

function emit(json, payload) {
  if (json) process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
  else {
    const lines = [`${payload.reason}: ${payload.message || ""}`];
    for (const e of payload.missing || [])
      lines.push(`  [missing]  ${e.file} :: ${e.name} (${e.result})`);
    for (const e of payload.unproven || [])
      lines.push(`  [unproven] ${e.file} :: ${e.name} (${e.result})`);
    process.stdout.write(lines.join("\n") + "\n");
  }
  process.exitCode = payload.exitCode;
}

function main(argv) {
  let opts = { json: argv.includes("--json") };
  try {
    opts = parseArgs(argv);
    if (opts.cmd === "check") {
      if (!opts.names || !opts.report)
        throw new UsageError("check needs --names and --report");
      const names = validateNames(readJsonFile(opts.names, "names"));
      const markdown = readRequired(opts.report, "report");
      return emit(opts.json, check(names, markdown));
    }
    if (opts.cmd === "table") {
      if (!opts.names) throw new UsageError("table needs --names");
      process.stdout.write(
        table(validateNames(readJsonFile(opts.names, "names"))),
      );
      process.exitCode = 0;
      return undefined;
    }
    if (opts.cmd === "tap") {
      if (!opts.file || !opts.headTap || !opts.out)
        throw new UsageError("tap needs --file, --head-tap and --out");
      const prior = fs.existsSync(opts.out)
        ? validateNames(readJsonFile(opts.out, "out"))
        : [];
      const added = tapEntries(
        opts.file,
        readOptional(opts.baseTap),
        readRequired(opts.headTap, "head TAP"),
        opts.ownTap ? readRequired(opts.ownTap, "own TAP") : null,
      );
      fs.writeFileSync(
        opts.out,
        JSON.stringify(dedupe([...prior, ...added]), null, 2) + "\n",
      );
      process.stdout.write(`${opts.file}: ${added.length} new test(s)\n`);
      process.exitCode = 0;
      return undefined;
    }
    throw new UsageError(`unknown command: ${opts.cmd ?? "(none)"}`);
  } catch (err) {
    if (err instanceof OwnLoadFailure) {
      return emit(opts.json, {
        reason: "own-load-failure",
        exitCode: 2,
        message: err.message,
      });
    }
    if (err instanceof NoReport) {
      return emit(opts.json, {
        reason: "no-report",
        exitCode: 2,
        message: err.message,
      });
    }
    if (err instanceof NeedsOwnTap) {
      return emit(opts.json, {
        reason: "needs-own-tap",
        exitCode: 3,
        message: err.message,
      });
    }
    if (!(err instanceof UsageError)) throw err;
    return emit(opts.json, {
      reason: "usage",
      exitCode: 2,
      message: `${err.message}\n${USAGE}`,
    });
  }
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`red-first: ${err && err.stack ? err.stack : err}\n`);
    process.exitCode = 2;
  }
}

module.exports = {
  RESULTS,
  REASONS,
  COLUMNS,
  normName,
  normFile,
  escapeCell,
  splitRow,
  readRows,
  hasProof,
  check,
  table,
  readTap,
  unescapeTapName,
  isLoadFailure,
  tapEntries,
  main,
};
