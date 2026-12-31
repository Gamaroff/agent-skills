#!/usr/bin/env node
// check-ci-skip.mjs — an optional guard for a docs-only CI skip wired from this template.
//
// OPTIONAL CONSUMER TEMPLATE (agent-skills task.324). Copy it beside classify-changes.sh and run it
// in a job that is never skipped, on every pull request: a code change is what adds a reader.
// Guide: docs/runbooks/ci-docs-only-skip.md in agent-skills.
//
// It checks five rules and needs nothing but Node (no YAML package: the template is copied, so it
// cannot ask for one):
//
//   1 gate        every heavy job needs `changes` and gates on one of two exact `if:` forms, or
//                 needs a gated job and has no `if:` of its own
//   2 aggregate   the aggregate job has `if: always()`, needs `changes` and every heavy job, and
//                 its steps read `needs.<job>.result` for each of them
//   3 trigger     in every workflow not exempt, `push` is limited to long-lived branches (or tags)
//   4 never docs  no tracked test file, script, build config or workflow reads as docs
//   5 reader      no test or build config names a tracked file that reads as docs, unless the
//                 pair is on the accept list
//
// Rules 4 and 5 ask YOUR classify-changes.sh (sourced, with the workflow's DOCS_PATTERNS and
// CODE_PATTERNS), so there is one matcher, not two.
//
// It reads block-style YAML only, the style the snippet uses. A shape it cannot read — a flow
// mapping of jobs, an anchor or alias in `on:` or `jobs:`, a tab, a duplicate key, an expression as
// DOCS_PATTERNS, a reusable-workflow job, a folded `if:` — is exit 2 with the line, never a pass.
//
// Usage:
//   node check-ci-skip.mjs --workflow .github/workflows/ci.yml
//     [--root .] [--classifier scripts/ci/classify-changes.sh]
//     [--light "lint docs"] [--aggregate ci-ok] [--long-lived "main master develop release/**"]
//     [--exempt "release.yml"] [--accept .github/ci-skip-accept.txt]
//   node check-ci-skip.mjs --self-test [--classifier scripts/ci/classify-changes.sh]
//
// An accept line is `<reader> <path>  # <reason>`; a line that matches no finding fails, so the
// list cannot go stale. Exit 0 pass, 1 a rule failed, 2 could not read.
//
// Covered by check-ci-skip.test.js beside this file.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const GATE_FORMS = [
  "needs.changes.outputs.code == 'true'",
  "github.event_name == 'push' || needs.changes.outputs.code == 'true'",
];
export const DEFAULTS = {
  aggregate: "ci-ok",
  light: [],
  longLived: ["main", "master", "develop", "release/**"],
  exempt: [],
  classifier: "scripts/ci/classify-changes.sh",
};
export const LIMITS = [
  "rule 2 sees that each result is read, not what is done with it: a step that reads a failed result and exits 0 passes",
  "rule 5 is a search, not a proof: it cannot see a path built from variables, a script a heavy job runs, or a file read through another file",
  "rules 4 and 5 read DOCS_PATTERNS and CODE_PATTERNS from env: and refuse the names anywhere else in the changes job's text; what an earlier step does at run time without writing the names out is not seen: a uses: action or a script it runs writing $GITHUB_ENV, a name assembled from variables, or $GITHUB_PATH changing what bash resolves to",
  "rules 4 and 5 assume a Linux or macOS runner, as the shipped snippet's ubuntu-latest does: the guard does not read runs-on:, and on a Windows runner the environment reads names without case while the guard searches values with case",
  "rules 4 and 5 check honest wiring mistakes in the shipped snippet's shape; they do not resist an author hiding a change from the guard: a shell-startup variable in env: (BASH_ENV, ENV, PATH, BASH_FUNC_*, BASHOPTS, SHELLOPTS), a container: image's own environment or shell, or a committed symlink in the classifier's path changes what runs without changing what the guard reads",
];

/** A shape the guard cannot read. Always exit 2. */
export class Unreadable extends Error {}

// ── A block-style YAML reader ────────────────────────────────────────────────────────────────
// Enough YAML for a workflow's structure: block mappings, block sequences, one-line flow lists,
// quoted and plain scalars, and block scalars (`|`, `>`), kept as raw text. Every node remembers
// its line. Anything else under `on:` or `jobs:` is refused by the callers below.

/** Removes a trailing comment: a `#` after whitespace (or at the start), outside quotes. */
function stripComment(s) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === q) {
        if (q === "'" && s[i + 1] === "'") i++;
        else q = null;
      } else if (c === "\\" && q === '"') i++;
    } else if (c === '"' || c === "'") {
      if (i === 0 || /[\s:[,{-]/.test(s[i - 1])) q = c;
    } else if (c === "#" && (i === 0 || /\s/.test(s[i - 1]))) {
      return s.slice(0, i).trimEnd();
    }
  }
  return s.trimEnd();
}

function unquote(v, file, line) {
  if (v.length >= 2 && v[0] === "'" && v.at(-1) === "'")
    return v.slice(1, -1).replace(/''/g, "'");
  if (v.length >= 2 && v[0] === '"' && v.at(-1) === '"') {
    // JSON's escapes are a subset of YAML's; one outside it (\e, \x41, a literal tab) is refused,
    // not guessed.
    try {
      return JSON.parse(v);
    } catch {
      throw new Unreadable(
        `${file}:${line}: the double-quoted string ${v} is not readable as a JSON string (an escape or control character this reader does not support)`,
      );
    }
  }
  return v;
}

/**
 * A scalar node whose value is unquoted when a rule reads it, not when it is parsed: a string no
 * rule reads (a step's `name:`) never refuses the file, and one a rule does read refuses with its
 * line.
 */
function lazyScalar(raw, line, file) {
  return {
    kind: "scalar",
    line,
    raw,
    get value() {
      return unquote(raw, file, line);
    },
  };
}

/** Splits a one-line flow list's body on top-level commas, quote-aware. */
function splitFlow(body, line, file) {
  const out = [];
  let cur = "";
  let q = null;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (q) {
      cur += c;
      if (c === q) q = null;
    } else if (c === '"' || c === "'") {
      q = c;
      cur += c;
    } else if (c === "[" || c === "{") {
      throw new Unreadable(`${file}:${line}: a nested flow collection`);
    } else if (c === ",") {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  if (q)
    throw new Unreadable(
      `${file}:${line}: an unterminated quote in a flow list`,
    );
  if (cur.trim() !== "") out.push(cur.trim());
  return out;
}

function scalar(raw, line, file) {
  const v = raw.trim();
  if (v === "" || v === "~" || v === "null") return { kind: "null", line };
  if (/^[&*]/.test(v)) return { kind: "anchor", line, raw: v };
  if (v.startsWith("[")) {
    if (!v.endsWith("]"))
      throw new Unreadable(`${file}:${line}: a flow list that spans lines`);
    return {
      kind: "list",
      line,
      items: splitFlow(v.slice(1, -1), line, file).map((s) =>
        lazyScalar(s, line, file),
      ),
    };
  }
  if (v.startsWith("{")) return { kind: "flowmap", line, raw: v };
  return lazyScalar(v, line, file);
}

/**
 * Parses YAML text into nodes: {kind: "map", entries: Map<key, node>, line}, {kind: "seq", items},
 * {kind: "scalar", value}, {kind: "block", text} (a block scalar), {kind: "list"} (a flow list),
 * {kind: "null"}, {kind: "flowmap"}, {kind: "anchor"}. `raw` on map and seq nodes is the source
 * text of their lines, for rule 2's read of the aggregate's steps.
 */
export function parseYaml(text, file = "workflow") {
  const src = text.replace(/\r\n?/g, "\n").split("\n");
  const lines = [];
  for (let i = 0; i < src.length; i++) {
    const raw = src[i];
    const m = /^([ \t]*)(.*)$/.exec(raw);
    if (m[1].includes("\t"))
      throw new Unreadable(`${file}:${i + 1}: a tab in the indentation`);
    lines.push({ no: i + 1, indent: m[1].length, raw, body: m[2] });
  }
  let pos = 0;

  const isBlank = (l) => {
    const t = l.body.trim();
    return t === "" || t.startsWith("#");
  };
  const skipBlank = () => {
    while (pos < lines.length && isBlank(lines[pos])) pos++;
  };

  function blockScalar(parentIndent) {
    const start = pos;
    while (
      pos < lines.length &&
      (lines[pos].body.trim() === "" || lines[pos].indent > parentIndent)
    )
      pos++;
    let end = pos;
    while (end > start && lines[end - 1].body.trim() === "") end--;
    pos = end;
    return lines
      .slice(start, end)
      .map((l) => l.raw)
      .join("\n");
  }

  /** A value after `key:` or `- `: inline, a block scalar, or a nested block. */
  function value(rest, line, ownIndent) {
    const v = stripComment(rest).trim();
    if (/^[|>][-+0-9]*$/.test(v))
      return {
        kind: "block",
        line,
        style: v[0],
        text: blockScalar(ownIndent),
      };
    if (v !== "") return scalar(v, line, file);
    skipBlank();
    if (pos < lines.length && lines[pos].indent > ownIndent)
      return node(lines[pos].indent);
    // A sequence may sit at the same indent as its key.
    if (
      pos < lines.length &&
      lines[pos].indent === ownIndent &&
      /^-( |$)/.test(lines[pos].body)
    ) {
      return node(ownIndent);
    }
    return { kind: "null", line };
  }

  function node(indent) {
    skipBlank();
    const first = lines[pos];
    return /^-( |$)/.test(first.body) ? seq(indent) : map(indent);
  }

  function map(indent, inline = null) {
    const startLine = (inline || lines[pos]).no;
    const entries = new Map();
    const startPos = pos;
    let item = inline;
    for (;;) {
      if (!item) {
        skipBlank();
        if (pos >= lines.length || lines[pos].indent < indent) break;
        const l = lines[pos];
        if (l.indent > indent)
          throw new Unreadable(`${file}:${l.no}: unexpected indentation`);
        if (/^-( |$)/.test(l.body)) break;
        item = { no: l.no, body: l.body };
        pos++;
      }
      const body = stripComment(item.body);
      if (body === "---" || body.startsWith("%")) {
        item = null;
        continue;
      }
      const m =
        /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s"'#][^:]*?)\s*:(?:\s+(.*)|$)/.exec(
          body,
        );
      if (!m)
        throw new Unreadable(
          `${file}:${item.no}: not a block mapping entry: ${body.trim()}`,
        );
      const key = unquote(m[1].trim(), file, item.no);
      if (key === "<<") throw new Unreadable(`${file}:${item.no}: a merge key`);
      if (entries.has(key))
        throw new Unreadable(`${file}:${item.no}: a duplicate key '${key}'`);
      const v = value(m[2] || "", item.no, indent);
      entries.set(key, v);
      item = null;
    }
    const raw = lines
      .slice(startPos, pos)
      .map((l) => l.raw)
      .join("\n");
    return { kind: "map", line: startLine, entries, raw };
  }

  function seq(indent) {
    const startLine = lines[pos].no;
    const startPos = pos;
    const items = [];
    for (;;) {
      skipBlank();
      if (
        pos >= lines.length ||
        lines[pos].indent !== indent ||
        !/^-( |$)/.test(lines[pos].body)
      )
        break;
      const l = lines[pos];
      const rest = l.body.replace(/^-\s?/, "");
      const inner = indent + (l.body.length - rest.length);
      pos++;
      const restBody = stripComment(rest).trim();
      if (restBody === "") {
        items.push(value("", l.no, indent));
      } else if (
        /^("[^"]*"|'[^']*'|[^\s"'[{#][^:]*?)\s*:(\s|$)/.test(restBody)
      ) {
        items.push(map(inner, { no: l.no, body: rest }));
      } else {
        items.push(value(rest, l.no, inner));
      }
    }
    const raw = lines
      .slice(startPos, pos)
      .map((x) => x.raw)
      .join("\n");
    return { kind: "seq", line: startLine, items, raw };
  }

  skipBlank();
  if (pos >= lines.length) throw new Unreadable(`${file}: empty`);
  if (lines[pos].indent !== 0)
    throw new Unreadable(
      `${file}:${lines[pos].no}: the document does not start at column 0`,
    );
  const root = node(0);
  skipBlank();
  if (pos < lines.length)
    throw new Unreadable(`${file}:${lines[pos].no}: unexpected content`);
  if (root.kind !== "map")
    throw new Unreadable(`${file}: the document is not a mapping`);
  return root;
}

/** Refuses an anchor, alias or flow mapping anywhere under `n`. */
function refuseOpaque(n, file, where) {
  if (!n) return;
  if (n.kind === "anchor")
    throw new Unreadable(`${file}:${n.line}: an anchor or alias in ${where}`);
  if (n.kind === "flowmap")
    throw new Unreadable(`${file}:${n.line}: a flow mapping in ${where}`);
  if (n.kind === "map")
    for (const v of n.entries.values()) refuseOpaque(v, file, where);
  if (n.kind === "seq" || n.kind === "list")
    for (const v of n.items) refuseOpaque(v, file, where);
}

/** A scalar-or-list value as a list of strings (`needs:`, `branches:`). */
function strings(n, file, what) {
  if (!n || n.kind === "null") return [];
  if (n.kind === "scalar") return [n.value];
  if (n.kind === "list") return n.items.map((i) => i.value);
  if (n.kind === "seq") {
    return n.items.map((i) => {
      if (i.kind !== "scalar")
        throw new Unreadable(
          `${file}:${i.line}: ${what} holds a non-scalar item`,
        );
      return i.value;
    });
  }
  throw new Unreadable(`${file}:${n.line}: ${what} is not a scalar or a list`);
}

/** The `on:` key. YAML 1.1 readers turn a bare `on` into true; GitHub does not, and neither do we. */
function onNode(root, file) {
  const n = root.entries.get("on") ?? root.entries.get("true");
  if (!n) throw new Unreadable(`${file}: no 'on:' key`);
  refuseOpaque(n, file, "on:");
  return n;
}

/** The workflow's events: Map<event, node|null>. */
function events(root, file) {
  const n = onNode(root, file);
  const out = new Map();
  if (n.kind === "scalar") out.set(n.value, null);
  else if (n.kind === "list") for (const i of n.items) out.set(i.value, null);
  else if (n.kind === "seq")
    for (const e of strings(n, file, "on:")) out.set(e, null);
  else if (n.kind === "map") for (const [k, v] of n.entries) out.set(k, v);
  else
    throw new Unreadable(
      `${file}:${n.line}: 'on:' is not a scalar, a list or a mapping`,
    );
  return out;
}

/** The workflow's jobs: [{id, needs[], if, line, node}]. */
export function readJobs(root, file) {
  const jobs = root.entries.get("jobs");
  if (!jobs) throw new Unreadable(`${file}: no 'jobs:' key`);
  if (jobs.kind === "flowmap")
    throw new Unreadable(`${file}:${jobs.line}: a flow mapping of jobs`);
  refuseOpaque(jobs, file, "jobs:");
  if (jobs.kind !== "map")
    throw new Unreadable(`${file}:${jobs.line}: 'jobs:' is not a mapping`);
  const out = [];
  for (const [id, j] of jobs.entries) {
    if (j.kind !== "map")
      throw new Unreadable(
        `${file}:${j.line}: job '${id}' is not a block mapping`,
      );
    if (j.entries.has("uses"))
      throw new Unreadable(
        `${file}:${j.line}: job '${id}' is a reusable-workflow job`,
      );
    const ifn = j.entries.get("if");
    let cond = null;
    if (ifn) {
      if (ifn.kind === "block")
        throw new Unreadable(
          `${file}:${ifn.line}: job '${id}' has a block-scalar 'if:'`,
        );
      if (ifn.kind !== "scalar")
        throw new Unreadable(
          `${file}:${ifn.line}: job '${id}' has an 'if:' that is not a scalar`,
        );
      cond = ifn.value;
    }
    out.push({
      id,
      needs: strings(j.entries.get("needs"), file, `job '${id}' needs:`),
      if: cond,
      line: j.line,
      node: j,
    });
  }
  return out;
}

/** An `if:` value with `${{ }}` and whitespace runs removed — never pattern-matched beyond that. */
export function normaliseIf(v) {
  let s = v.trim();
  const m = /^\$\{\{([\s\S]*)\}\}$/.exec(s);
  if (m) s = m[1].trim();
  return s.replace(/\s+/g, " ");
}

// ── Rules 1 to 3 ─────────────────────────────────────────────────────────────────────────────

export function wiringFindings(jobs, opts) {
  const findings = [];
  const byId = new Map(jobs.map((j) => [j.id, j]));
  if (!byId.has("changes"))
    throw new Unreadable(`${opts.workflow}: no job named 'changes'`);
  const heavy = jobs.filter(
    (j) =>
      j.id !== "changes" &&
      j.id !== opts.aggregate &&
      !opts.light.includes(j.id),
  );
  if (heavy.length === 0)
    throw new Unreadable(
      `${opts.workflow}: no heavy job (every job is changes, the aggregate or light)`,
    );

  // Rule 1: gated directly, or with no `if:` and a need on a gated job. Iterated to a fixpoint.
  const gated = new Set();
  const direct = (j) =>
    j.needs.includes("changes") &&
    j.if !== null &&
    GATE_FORMS.includes(normaliseIf(j.if));
  for (const j of heavy) if (direct(j)) gated.add(j.id);
  for (let changed = true; changed;) {
    changed = false;
    for (const j of heavy) {
      if (
        !gated.has(j.id) &&
        j.if === null &&
        j.needs.some((n) => gated.has(n))
      ) {
        gated.add(j.id);
        changed = true;
      }
    }
  }
  for (const j of heavy) {
    if (gated.has(j.id)) continue;
    let why;
    if (j.if === null) why = "has no gate: no if:, and it needs no gated job";
    else if (!GATE_FORMS.includes(normaliseIf(j.if)))
      why = `if: '${j.if}' is not one of the two gate forms`;
    else why = "gates on needs.changes but does not need changes";
    findings.push({
      rule: 1,
      text: `rule 1 gate: job '${j.id}' (${opts.workflow}:${j.line}) ${why}`,
    });
  }

  // Rule 2: the aggregate.
  const agg = byId.get(opts.aggregate);
  if (!agg) {
    findings.push({
      rule: 2,
      text: `rule 2 aggregate: no job named '${opts.aggregate}' (--aggregate)`,
    });
  } else {
    const where = `job '${agg.id}' (${opts.workflow}:${agg.line})`;
    if (agg.if === null || normaliseIf(agg.if) !== "always()") {
      findings.push({
        rule: 2,
        text: `rule 2 aggregate: ${where} lacks if: always()`,
      });
    }
    const steps = agg.node.entries.get("steps");
    const stepsText = steps ? (steps.raw ?? steps.text ?? "") : "";
    for (const id of ["changes", ...heavy.map((j) => j.id)]) {
      if (!agg.needs.includes(id)) {
        findings.push({
          rule: 2,
          text: `rule 2 aggregate: ${where} does not need '${id}'`,
        });
      } else if (!stepsText.includes(`needs.${id}.result`)) {
        findings.push({
          rule: 2,
          text: `rule 2 aggregate: ${where} needs '${id}' but no step reads needs.${id}.result`,
        });
      }
    }
  }
  return { findings, heavy: heavy.map((j) => j.id) };
}

export function triggerFindings(root, file, longLived) {
  const findings = [];
  const ev = events(root, file);
  if (!ev.has("push")) return findings;
  const push = ev.get("push");
  const say = (why) =>
    findings.push({ rule: 3, text: `rule 3 trigger: ${file}: push ${why}` });
  if (!push || push.kind === "null")
    return (say("has no branches: — it runs on every branch"), findings);
  if (push.kind !== "map")
    throw new Unreadable(`${file}:${push.line}: on.push is not a mapping`);
  if (push.entries.has("branches-ignore"))
    say("uses branches-ignore: — it runs on every other branch");
  if (push.entries.has("branches")) {
    for (const b of strings(
      push.entries.get("branches"),
      file,
      "on.push.branches",
    )) {
      if (!longLived.includes(b))
        say(
          `names '${b}', which is not a long-lived branch (${longLived.join(" ")})`,
        );
    }
  } else if (
    !push.entries.has("tags") &&
    !push.entries.has("branches-ignore")
  ) {
    say("has no branches: — it runs on every branch");
  }
  return findings;
}

// ── The tracked tree, and rules 4 and 5 ──────────────────────────────────────────────────────

const VENDORED = /^(\.agents|\.claude)\//;

/** A test file, test-tree file or build config: the files rule 5 searches, and rule 4 checks. */
export function isReaderCandidate(p) {
  if (VENDORED.test(p)) return false;
  const segs = p.split("/");
  const base = segs.at(-1);
  if (
    segs
      .slice(0, -1)
      .some((s) => s === "test" || s === "tests" || s === "__tests__")
  )
    return true;
  if (/\.(test|spec)\./.test(base) || /\.config\./.test(base)) return true;
  if (
    [
      "project.json",
      "package.json",
      "nx.json",
      "turbo.json",
      "Makefile",
    ].includes(base)
  )
    return true;
  return /^tsconfig.*\.json$/.test(base);
}

/** Rule 4's set: the reader candidates, plus scripts and workflows. */
export function isNeverDocs(p) {
  if (VENDORED.test(p)) return false;
  if (isReaderCandidate(p)) return true;
  if (p.split("/").slice(0, -1).includes("scripts")) return true;
  return p.startsWith(".github/workflows/");
}

function git(root, args) {
  const r = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  if (r.status !== 0)
    throw new Unreadable(
      `git ${args.join(" ")} failed in ${root}: ${(r.stderr || "").trim()}`,
    );
  return r.stdout;
}

const normal = (p) => path.posix.normalize(p).replace(/^\.\//, "");

/** The keys a classifier step may carry. Any other key can change whether, or what, it runs. */
const CLASSIFIER_STEP_KEYS = new Set(["id", "name", "env", "run"]);

// The names in a value are matched in upper case only: lower-case text (a docs_patterns.txt file)
// is not the variable. Keys of an env: map are matched in any case, because the ${{ env.* }}
// context — and the environment itself on a Windows runner — reads names without case, so
// docs_patterns may stand in for DOCS_PATTERNS there. Only the exact upper-case key is read; any
// other spelling of an env: key exits 2. Outside env: maps a key is matched in upper case only.
const PATTERN_VARS = /\b(?:DOCS|CODE)_PATTERNS\b/;
const PATTERN_KEY_ANY_CASE = /^(?:DOCS|CODE)_PATTERNS$/i;
const PATTERN_KEY = /^(?:DOCS|CODE)_PATTERNS$/;
const MISSPELT = (k) =>
  `is spelt ${k} (the env context, and the environment on Windows runners, read names without case; write it in upper case)`;
const NOT_THE_NAME = (k) =>
  `is a key named like the variable but not the exact name DOCS_PATTERNS or CODE_PATTERNS (${k})`;

// The run: line, matched on the untrimmed value: only ASCII space and tab around it, because JS
// trim() strips Unicode spaces (U+00A0, U+FEFF…) that bash keeps as part of the path.
const BASH_LINE = /^[ \t]*bash +(\S+)[ \t]*$/;

// The path is compared as written (one leading ./ allowed), never normalised: a committed symlink
// resolves `..` after following the link, so folding it as text could name a different file.
const asWritten = (p) => p.replace(/^\.\//, "");

/**
 * The DOCS_PATTERNS and CODE_PATTERNS the classifier step sees, resolved as GitHub resolves them:
 * the workflow-level `env:`, then the changes job's `env:`, then the classifier step's `env:` — each
 * level overriding the last. Absent at every level → unset.
 *
 * The classifier step is not found by name. It is the step the job's own output reads —
 * `outputs.code: ${{ steps.<id>.outputs.code }}` — because that is the step whose verdict decides
 * whether the heavy jobs run. Acceptance is an exact match, never a parse: the step carries only
 * `id`, `name`, `env` and `run`; its `run:` is the one line `bash <classifier>`; no `defaults.run`
 * applies; and the two variable names appear in the changes job only as keys directly under its
 * `env:` or a step's `env:` — nowhere in any value, nowhere under another key. Every other shape is
 * exit 2. (Cycles 3–6 accepted by parsing shell and counting raw text; each parser was fooled.)
 */
export function patternsFromWorkflow(
  jobs,
  file,
  workflowRoot = null,
  classifier = DEFAULTS.classifier,
) {
  const changes = jobs.find((j) => j.id === "changes");
  const steps = changes.node.entries.get("steps");
  if (!steps || steps.kind !== "seq")
    throw new Unreadable(
      `${file}:${changes.line}: the changes job has no steps: list`,
    );
  // Source text, never .value: reading a value no rule needs must not refuse the file.
  const srcText = (n) =>
    !n
      ? ""
      : n.kind === "scalar"
        ? n.raw.replace(/^(["'])([\s\S]*)\1$/, "$2")
        : n.kind === "block"
          ? n.text
          : "";

  // 1. The step the job's `code` output reads.
  const outputs = changes.node.entries.get("outputs");
  const code = outputs?.kind === "map" ? outputs.entries.get("code") : null;
  const ref = /^\$\{\{\s*steps\.([\w-]+)\.outputs\.code\s*\}\}$/.exec(
    srcText(code).trim(),
  );
  if (!ref)
    throw new Unreadable(
      `${file}:${(code ?? outputs ?? changes).line}: the changes job's outputs.code is not \${{ steps.<id>.outputs.code }} — the guard finds the classifier step through it`,
    );
  const matching = steps.items.filter(
    (s) => s.kind === "map" && srcText(s.entries.get("id")) === ref[1],
  );
  if (matching.length !== 1)
    throw new Unreadable(
      `${file}:${changes.line}: outputs.code reads steps.${ref[1]}, and ${matching.length} steps of the changes job have id ${ref[1]}`,
    );
  const step = matching[0];

  // 2. That step has exactly the accepted shape. Nothing here parses shell.
  const extra = [...step.entries.keys()].filter(
    (k) => !CLASSIFIER_STEP_KEYS.has(k),
  );
  if (extra.length)
    throw new Unreadable(
      `${file}:${step.line}: step ${ref[1]} (the one outputs.code reads) carries ${extra.join(", ")} — the classifier step may carry only id, name, env and run`,
    );
  const run = step.entries.get("run");
  const call = run?.kind === "scalar" ? BASH_LINE.exec(run.value) : null;
  if (!call || asWritten(call[1]) !== normal(classifier))
    throw new Unreadable(
      `${file}:${(run ?? step).line}: step ${ref[1]}'s run: is not the one line \`bash ${classifier}\` — the guard accepts exactly that, so what it checks is what runs`,
    );
  for (const [where, holder] of [
    ["workflow", workflowRoot],
    ["changes job", changes.node],
  ]) {
    const d = holder?.entries?.get("defaults");
    if (d && !(d.kind === "map" && !d.entries.has("run")))
      throw new Unreadable(
        `${file}:${d.line}: the ${where} sets defaults: run, which changes how step ${ref[1]} runs`,
      );
  }

  // 3. The two names appear only as keys directly under the job's env: or a step's env:. A
  //    sibling step's env cannot reach the classifier, so it is allowed; a name anywhere else — in
  //    any value (an export, a $GITHUB_ENV write, a shell: prefix) or under any other key (a
  //    container's env:) — is a value the guard would not read. Walked on the parsed tree, so a
  //    YAML comment is gone and a quoted or escaped key is compared by what it decodes to.
  const allowedEnvs = new Set(
    [changes.node, ...steps.items]
      .map((n) => n?.entries?.get("env"))
      .filter((e) => e?.kind === "map"),
  );
  const refuse = (line, how) => {
    throw new Unreadable(
      `${file}:${line}: DOCS_PATTERNS or CODE_PATTERNS ${how} in the changes job — set them only as env: keys, where the guard reads them`,
    );
  };
  // `parentKey` is the key this node is the value of. Only a map under an `env` key is read without
  // case (the env context, and a Windows runner's environment), so only there does another
  // spelling of the name stand in for it (TASK-324-QA-29). A `with:` input `docs_patterns` becomes
  // INPUT_DOCS_PATTERNS, never the variable, and is not refused.
  const walk = (n, parentKey) => {
    if (!n) return;
    if (n.kind === "map") {
      const isEnvMap = parentKey === "env";
      for (const [k, v] of n.entries) {
        const anyCase = isEnvMap && PATTERN_KEY_ANY_CASE.test(k);
        const named = PATTERN_VARS.test(k) || anyCase;
        if (named && !allowedEnvs.has(n))
          refuse(v?.line ?? n.line, `is a key outside an env: mapping (${k})`);
        // MISSPELT says "write it in upper case", true only of a key that is the name in another
        // case. Any other named key (DOCS_PATTERNS-x) is simply not the name (TASK-324-QA-28).
        if (named && !PATTERN_KEY.test(k))
          refuse(v?.line ?? n.line, anyCase ? MISSPELT(k) : NOT_THE_NAME(k));
        walk(v, k);
      }
    } else if (n.kind === "seq" || n.kind === "list") {
      n.items.forEach((item) => walk(item));
    } else if (n.kind === "scalar") {
      if (PATTERN_VARS.test(n.raw) || PATTERN_VARS.test(n.value))
        refuse(n.line, "appears in a value");
    } else if (n.kind === "block") {
      if (PATTERN_VARS.test(n.text)) refuse(n.line, "appears in a value");
    } else if (n.raw !== undefined && PATTERN_VARS.test(n.raw)) {
      refuse(n.line, "appears in a value");
    }
  };
  walk(changes.node);
  // The workflow-level env: also reaches the step, so its keys get the same spelling check.
  const rootEnv = workflowRoot?.entries?.get("env");
  if (rootEnv?.kind === "map")
    for (const [k, v] of rootEnv.entries)
      if (PATTERN_KEY_ANY_CASE.test(k) && !PATTERN_KEY.test(k))
        throw new Unreadable(
          `${file}:${v?.line ?? rootEnv.line}: DOCS_PATTERNS or CODE_PATTERNS ${MISSPELT(k)} in the workflow-level env:`,
        );
  const runners = [step];
  const take = (k, v, where) => {
    if (v.kind === "null") return "";
    if (v.kind === "scalar") {
      if (v.value.includes("${{"))
        throw new Unreadable(`${file}:${v.line}: ${k} is an expression`);
      return v.value;
    }
    throw new Unreadable(
      `${file}:${v.line}: ${k} ${where} is not a plain string`,
    );
  };
  const out = {};
  for (const [where, holder] of [
    ["workflow-level env:", workflowRoot],
    ["changes job env:", changes.node],
    ["classifier step env:", runners[0]],
  ]) {
    const env = holder?.entries?.get("env");
    if (!env || env.kind === "null") continue;
    if (env.kind !== "map")
      throw new Unreadable(
        `${file}:${env.line}: the ${where} is not a block mapping`,
      );
    for (const k of ["DOCS_PATTERNS", "CODE_PATTERNS"])
      if (env.entries.has(k))
        out[k] = take(k, env.entries.get(k), `in the ${where}`);
  }
  return out;
}

/** The tracked paths that read as docs, asked of the consumer's own is_docs. */
export function docsSet(root, classifier, patterns, paths) {
  const env = { ...process.env };
  delete env.DOCS_PATTERNS;
  delete env.CODE_PATTERNS;
  Object.assign(env, patterns);
  const r = spawnSync(
    "bash",
    [
      "-c",
      'source "$1" || exit 3; while IFS= read -r -d "" p; do is_docs "$p" && printf "%s\\0" "$p"; done; exit 0',
      "x",
      classifier,
    ],
    {
      cwd: root,
      input: paths.map((p) => p + "\0").join(""),
      encoding: "utf8",
      maxBuffer: 1 << 28,
      env,
    },
  );
  if (r.status !== 0)
    throw new Unreadable(
      `could not source the classifier ${classifier} (exit ${r.status}): ${(r.stderr || "").trim()}`,
    );
  return new Set(r.stdout.split("\0").filter(Boolean));
}

/**
 * Whole quoted strings in a reader's text. Adjacent literals (`"docs", "a.md"`) are not joined: the
 * last literal is itself a segment-boundary suffix of the same docs path, so a join finds nothing
 * the raw literals do not (task.324: 0 of 27,277 findings differed over this repository's tree).
 */
export function quotedTokens(text) {
  const t = text.replace(/\{(workspace|project)Root\}\//g, "");
  const out = new Set();
  for (const m of t.matchAll(/(?<=["'`])[\w@.][\w@./*-]*(?=["'`])/g)) {
    const tok = m[0].replace(/^(\.{1,2}\/)+/, "").replace(/[/.*]+$/, "");
    if (tok) out.add(tok);
  }
  return out;
}

const DIR_READ = /readdir|opendir|[gG]lob|walk/;

/** Rule 5's findings for one reader: [path] (a file) or [dir + "/"] (a directory). */
export function readerFindings(text, index) {
  const hits = new Set();
  const dirRead = DIR_READ.test(text);
  for (const tok of quotedTokens(text)) {
    const last = tok.split("/").at(-1);
    if (/[^/]\.[^/.]+$/.test(last) && index.files.has(tok))
      for (const p of index.files.get(tok)) hits.add(p);
    if (dirRead && index.dirs.has(tok))
      for (const d of index.dirs.get(tok)) hits.add(d + "/");
  }
  return [...hits].sort();
}

/** Segment-boundary suffix indexes of the docs set: files, and their ancestor directories. */
export function buildIndex(docs) {
  const files = new Map();
  const dirs = new Map();
  const add = (m, k, v) => (m.get(k) ?? m.set(k, new Set()).get(k)).add(v);
  for (const p of docs) {
    const segs = p.split("/");
    for (let i = 0; i < segs.length; i++)
      add(files, segs.slice(i).join("/"), p);
    for (let end = 1; end < segs.length; end++) {
      const dir = segs.slice(0, end).join("/");
      for (let i = 0; i < end; i++)
        add(dirs, segs.slice(i, end).join("/"), dir);
    }
  }
  return { files, dirs };
}

export function readAccept(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    throw new Unreadable(`the accept list ${file} cannot be read`);
  }
  const lines = [];
  text.split("\n").forEach((raw, i) => {
    const t = raw.trim();
    if (t === "" || t.startsWith("#")) return;
    const m = /^(\S+)\s+(\S+)\s+#\s*(\S.*)$/.exec(t);
    if (!m)
      throw new Unreadable(
        `${file}:${i + 1}: not '<reader> <path>  # <reason>'`,
      );
    lines.push({ reader: m[1], path: m[2], line: i + 1 });
  });
  return lines;
}

function pathFindings(root, opts, jobs, workflowRoot) {
  const findings = [];
  const notes = [];
  const tracked = git(root, ["ls-files", "-z"]).split("\0").filter(Boolean);
  const classifier = path.resolve(root, opts.classifier);
  if (!fs.existsSync(classifier))
    throw new Unreadable(
      `the classifier ${opts.classifier} does not exist (--classifier)`,
    );
  const patterns = patternsFromWorkflow(
    jobs,
    opts.workflow,
    workflowRoot,
    opts.classifier,
  );
  const docs = docsSet(root, classifier, patterns, tracked);
  const candidates = tracked.filter(isReaderCandidate);
  if (docs.size === 0)
    throw new Unreadable(
      "no tracked file reads as docs: the reader search would look at nothing",
    );
  if (candidates.length === 0)
    throw new Unreadable(
      "no tracked test or build file: the reader search would look at nothing",
    );

  // Rule 4.
  for (const p of tracked) {
    if (isNeverDocs(p) && docs.has(p))
      findings.push({ rule: 4, text: `rule 4 never docs: ${p} reads as docs` });
  }

  // Rule 5.
  const index = buildIndex(docs);
  const readers = candidates.filter((p) => !docs.has(p));
  const raw = [];
  for (const reader of readers) {
    let text;
    try {
      const st = fs.statSync(path.join(root, reader));
      if (!st.isFile() || st.size > 5 * 1024 * 1024) continue;
      text = fs.readFileSync(path.join(root, reader), "utf8");
    } catch {
      continue;
    }
    for (const p of readerFindings(text, index)) raw.push({ reader, path: p });
  }
  const accepted = opts.accept
    ? readAccept(path.resolve(root, opts.accept))
    : [];
  const key = (r, p) => `${r}\0${p}`;
  const acceptedKeys = new Set(accepted.map((a) => key(a.reader, a.path)));
  const foundKeys = new Set(raw.map((f) => key(f.reader, f.path)));
  for (const f of raw) {
    if (!acceptedKeys.has(key(f.reader, f.path)))
      findings.push({ rule: 5, text: `${f.reader} ${f.path}`, reader: true });
  }
  for (const a of accepted) {
    if (!foundKeys.has(key(a.reader, a.path))) {
      findings.push({
        rule: 5,
        text: `rule 5 reader: accept line ${opts.accept}:${a.line} '${a.reader} ${a.path}' matches no finding — remove it`,
      });
    }
  }
  const acceptedCount = accepted.filter((a) =>
    foundKeys.has(key(a.reader, a.path)),
  ).length;
  notes.push(
    `read ${tracked.length} tracked files: ${docs.size} docs, ${readers.length} readers, ${raw.length} reader finding(s), ${acceptedCount} accepted`,
  );
  return { findings, notes };
}

// ── The check ────────────────────────────────────────────────────────────────────────────────

/** Runs every rule. Returns {exit, out[]}; throws nothing (an Unreadable is exit 2). */
export function check(opts) {
  const out = [];
  try {
    const root = path.resolve(opts.root ?? ".");
    if (!opts.workflow) throw new Unreadable("--workflow is required");
    const wfPath = path.resolve(root, opts.workflow);
    let text;
    try {
      text = fs.readFileSync(wfPath, "utf8");
    } catch {
      throw new Unreadable(`the workflow ${opts.workflow} cannot be read`);
    }
    const root0 = parseYaml(text, opts.workflow);
    const jobs = readJobs(root0, opts.workflow);
    const wiring = wiringFindings(jobs, opts);
    const findings = [
      ...wiring.findings,
      ...triggerFindings(root0, opts.workflow, opts.longLived),
    ];
    out.push(
      `read 1 workflow: ${jobs.length} jobs, ${opts.light.length} light, ${wiring.heavy.length} heavy, aggregate ${opts.aggregate}`,
    );

    // Rule 3 over every other workflow file.
    const dir = path.join(root, ".github", "workflows");
    const listDir = () => {
      try {
        return fs.readdirSync(dir);
      } catch {
        throw new Unreadable(`.github/workflows cannot be listed (rule 3)`);
      }
    };
    const others = fs.existsSync(dir)
      ? listDir()
          .filter((f) => /\.ya?ml$/.test(f))
          .map((f) => path.posix.join(".github/workflows", f))
          .sort()
      : [];
    let read = 0;
    for (const f of others) {
      if (path.resolve(root, f) === wfPath) continue;
      if (
        opts.exempt.includes(f) ||
        opts.exempt.includes(path.posix.basename(f))
      )
        continue;
      let otherText;
      try {
        otherText = fs.readFileSync(path.join(root, f), "utf8");
      } catch {
        throw new Unreadable(`the workflow ${f} cannot be read (rule 3)`);
      }
      findings.push(
        ...triggerFindings(parseYaml(otherText, f), f, opts.longLived),
      );
      read++;
    }
    out.push(`read ${read} other workflow file(s) for rule 3`);

    const paths = pathFindings(root, opts, jobs, root0);
    findings.push(...paths.findings);
    out.push(...paths.notes);

    for (const f of findings)
      out.push(f.reader ? `rule 5 reader: ${f.text}` : f.text);
    out.push(...LIMITS.map((l) => `note: ${l}`));
    out.push(
      findings.length
        ? `FAIL: ${findings.length} finding(s)`
        : "ok: every rule passed",
    );
    return {
      exit: findings.length ? 1 : 0,
      out,
      rules: [...new Set(findings.map((f) => f.rule))].sort(),
    };
  } catch (e) {
    if (!(e instanceof Unreadable)) throw e;
    out.push(`cannot read: ${e.message}`);
    return { exit: 2, out, rules: [] };
  }
}

// ── --self-test ──────────────────────────────────────────────────────────────────────────────

const CLEAN_WORKFLOW = `on:
  pull_request:
  push:
    branches: [main, develop]
jobs:
  changes:
    runs-on: ubuntu-latest
    outputs:
      code: \${{ steps.filter.outputs.code }}
    steps:
      - id: filter
        env:
          CI_WORKFLOW_PATH: .github/workflows/ci.yml
        run: bash scripts/ci/classify-changes.sh
  tests:
    needs: changes
    if: needs.changes.outputs.code == 'true'
    runs-on: ubuntu-latest
    steps:
      - run: npm test
  ci-ok:
    needs: [changes, tests]
    if: always()
    runs-on: ubuntu-latest
    steps:
      - run: |
          case "\${{ needs.changes.result }}:\${{ needs.tests.result }}" in
            success:success|success:skipped) echo ok ;;
            *) exit 1 ;;
          esac
`;

/** One repository per rule, each breaking that rule alone, and the clean one. */
export const SELF_TEST_CASES = [
  ["clean", (w) => w, {}],
  [
    "1",
    // An ungated heavy job that the aggregate does track, so rule 1 alone fires.
    (w) =>
      w
        .replace(
          "  ci-ok:\n",
          "  lint:\n    needs: changes\n    runs-on: ubuntu-latest\n    steps:\n      - run: npm run lint\n  ci-ok:\n",
        )
        .replace("needs: [changes, tests]", "needs: [changes, tests, lint]")
        .replace(
          'needs.tests.result }}" in',
          'needs.tests.result }}:${{ needs.lint.result }}" in',
        ),
    {},
  ],
  ["2", (w) => w.replace("needs: [changes, tests]", "needs: [changes]"), {}],
  [
    "3",
    (w) =>
      w.replace("branches: [main, develop]", "branches: [main, 'feature/**']"),
    {},
  ],
  [
    "4",
    (w) =>
      w.replace(
        "CI_WORKFLOW_PATH: .github/workflows/ci.yml",
        'CI_WORKFLOW_PATH: .github/workflows/ci.yml\n          DOCS_PATTERNS: "*"\n          CODE_PATTERNS: ""',
      ),
    {},
  ],
  [
    "5",
    (w) => w,
    {
      "tests/a.test.js": 'require("node:fs").readFileSync("docs/guide.md");\n',
    },
  ],
];

function buildRepo(dir, workflow, classifierSrc, extra) {
  const files = {
    ".github/workflows/ci.yml": workflow,
    "scripts/ci/classify-changes.sh": fs.readFileSync(classifierSrc, "utf8"),
    "tests/a.test.js": "// reads nothing that is docs\n",
    "docs/guide.md": "# guide\n",
    "src/a.js": "export {};\n",
    ...extra,
  };
  for (const [f, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), body);
  }
  for (const args of [
    ["init", "-q"],
    ["add", "-A"],
  ]) {
    const r = spawnSync("git", args, {
      cwd: dir,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    if (r.status !== 0)
      throw new Unreadable(
        `self-test: git ${args.join(" ")} failed: ${r.stderr}`,
      );
  }
}

/** Each rule must fire on its own case and only there; the clean case must pass. */
export function selfTest(classifier) {
  const out = [];
  if (!fs.existsSync(classifier)) {
    return {
      exit: 2,
      out: [
        `cannot read: the classifier ${classifier} does not exist (--classifier)`,
      ],
    };
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "check-ci-skip-self-"));
  let bad = 0;
  try {
    for (const [name, edit, extra] of SELF_TEST_CASES) {
      const dir = path.join(tmp, name);
      fs.mkdirSync(dir);
      buildRepo(dir, edit(CLEAN_WORKFLOW), classifier, extra);
      const r = check({
        ...DEFAULTS,
        workflow: ".github/workflows/ci.yml",
        root: dir,
      });
      const want =
        name === "clean"
          ? { exit: 0, rules: [] }
          : { exit: 1, rules: [Number(name)] };
      const ok =
        r.exit === want.exit &&
        JSON.stringify(r.rules) === JSON.stringify(want.rules);
      if (!ok) bad++;
      out.push(
        `${ok ? "ok" : "FAIL"}: case ${name} — exit ${r.exit}, rules [${r.rules.join(",")}], expected exit ${want.exit}, rules [${want.rules.join(",")}]`,
      );
      if (!ok) out.push(...r.out.map((l) => `    ${l}`));
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  out.push(
    bad
      ? `self-test FAILED: ${bad} case(s)`
      : `self-test ok: ${SELF_TEST_CASES.length} cases`,
  );
  return { exit: bad ? 1 : 0, out };
}

// ── CLI ──────────────────────────────────────────────────────────────────────────────────────

const list = (v) => v.split(/[\s,]+/).filter(Boolean);

export function parseArgs(argv) {
  const opts = {
    ...DEFAULTS,
    light: [...DEFAULTS.light],
    longLived: [...DEFAULTS.longLived],
    exempt: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Unreadable(`${a} needs a value`);
      return argv[++i];
    };
    if (a === "--workflow") opts.workflow = next();
    else if (a === "--root") opts.root = next();
    else if (a === "--classifier") opts.classifier = next();
    else if (a === "--light") opts.light = list(next());
    else if (a === "--aggregate") opts.aggregate = next();
    else if (a === "--long-lived") opts.longLived = list(next());
    else if (a === "--exempt") opts.exempt = list(next());
    else if (a === "--accept") opts.accept = next();
    else if (a === "--self-test") opts.selfTest = true;
    else throw new Unreadable(`unknown argument ${a}`);
  }
  return opts;
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    if (!(e instanceof Unreadable)) throw e;
    process.stdout.write(`cannot read: ${e.message}\n`);
    return 2;
  }
  const r = opts.selfTest
    ? selfTest(path.resolve(opts.root ?? ".", opts.classifier))
    : check(opts);
  process.stdout.write(r.out.join("\n") + "\n");
  return r.exit;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = main(process.argv.slice(2));
}
