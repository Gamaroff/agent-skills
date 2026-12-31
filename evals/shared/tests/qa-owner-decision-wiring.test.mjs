// qa-owner-decision-wiring.test.mjs — runs the fenced blocks task.381 added to the QA loop and its
// resume contract (obs #200, #206, #209, #228, #253).
//
// A string in a document proves nothing about what a run does, so each block is EXTRACTED and RUN
// from a temporary directory laid out like a consumer install: the engines under
// `./.agents/skills/develop-task/references/`, never this repository's gitignored symlink.
//
// Blocks under test:
//   1. Owner-decision halt     — which decision the loop takes on a gate (and the phase it writes)
//   2. Gate comment ensure     — one tracker call, under the QA skill's own stage
//   3. Owner-decision refusal  — a resume is refused while nothing changed
//   4. Acceptance offer gate   — offered only where accept-qa-residual would record it
//
// Run: node --test evals/shared/tests/qa-owner-decision-wiring.test.mjs

import test, { after } from "node:test";
import assert from "node:assert/strict";
import {
  appendFileSync,
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  spawnBudget,
  neverRan,
} from "../../../shared/resources/spawn-budget.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const RES = join(ROOT, "shared/resources");
const FIXTURES = join(RES, "tests/fixtures/qa-diminishing-returns");
const T348 = join(
  ROOT,
  "docs/tasks/task.348.roadmap-tick-newest-first-change-log",
);
const GATE_2 = join(
  T348,
  "task.348.gate.2.roadmap-tick-newest-first-change-log.yml",
);
const GATE_3 = join(
  T348,
  "task.348.gate.3.roadmap-tick-newest-first-change-log.yml",
);
const ENGINE_FILE = "shared/resources/roadmap-tick.js";
const PLACEHOLDER = "{develop-story|develop-task}";
const { timeoutMs, retries } = spawnBudget("QA_OWNER_DECISION");

const loopDoc = readFileSync(
  join(RES, "develop-pipeline-step-5-6-qa-loop.md"),
  "utf8",
);
const resumeDoc = readFileSync(
  join(RES, "develop-pipeline-resume-contract.md"),
  "utf8",
);

/** Every ```bash block of `doc`, dedented, in order. */
function bashBlocks(doc) {
  const out = [];
  for (const m of doc.matchAll(
    /^([ \t]*)```bash\n([\s\S]*?)\n[ \t]*```[ \t]*$/gm,
  )) {
    const indent = m[1].length;
    out.push(
      m[2]
        .split("\n")
        .map((l) => l.slice(indent))
        .join("\n"),
    );
  }
  return out;
}

/** The one block holding `marker`; two or none is a test that lost its subject. */
function blockWith(doc, marker) {
  const hits = bashBlocks(doc).filter((b) => b.includes(marker));
  assert.equal(
    hits.length,
    1,
    `exactly one bash block holds ${JSON.stringify(marker)}`,
  );
  return hits[0].split(PLACEHOLDER).join("develop-task");
}

/** Substitute a block's `NAME="{…}"` input lines, as the step that runs it does. */
function fill(block, inputs) {
  let out = block;
  for (const [name, value] of Object.entries(inputs)) {
    const line = new RegExp(`^${name}="\\{[^"]*\\}"`, "m");
    assert.match(out, line, `the block binds no ${name}="{…}" input`);
    out = out.replace(line, () => `${name}="${value}"`);
  }
  return out;
}

const made = [];
after(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

/** A consumer-shaped directory holding the named engines. */
function consumer(files) {
  const dir = mkdtempSync(join(tmpdir(), "qa-owner-decision-"));
  made.push(dir);
  const refs = join(dir, ".agents/skills/develop-task/references");
  mkdirSync(refs, { recursive: true });
  for (const f of files) copyFileSync(join(RES, f), join(refs, f));
  return { dir, refs };
}

function git(dir, ...args) {
  const r = spawnSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 16,
  });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

function put(dir, file, body) {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), body);
}

function commit(dir, file, body, subject) {
  put(dir, file, body);
  git(dir, "add", "--", file);
  git(dir, "commit", "-q", "-m", subject);
}

function initRepo(dir) {
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "t@example.com");
  git(dir, "config", "user.name", "Test Owner");
  git(dir, "config", "commit.gpgsign", "false");
  git(dir, "config", "core.hooksPath", "/dev/null");
}

function run(code, env, cwd) {
  let r;
  for (let attempt = 0; attempt <= retries; attempt++) {
    r = spawnSync("bash", ["-c", code], {
      cwd,
      env: { ...process.env, ...env },
      encoding: "utf8",
      timeout: timeoutMs,
    });
    if (!neverRan(r)) break;
  }
  return r;
}

// ── 1. the owner-decision halt ──────────────────────────────────────────────

const decisionBlock = blockWith(loopDoc, 'echo "OWNER_DECISION=$DECISION"');
const DECISION_ENGINES = [
  "qa-diminishing-returns.js",
  "glob-match.js",
  "repeat-subject.mjs",
];

/** A branch whose cycle 2 fix touched `fixed`; another work item's cycle 2 fix is newer. */
function loopRepo({ fixed = ENGINE_FILE, subject, engines } = {}) {
  const c = consumer(engines ?? DECISION_ENGINES);
  initRepo(c.dir);
  commit(c.dir, "README.md", "base\n", "chore: base");
  git(c.dir, "update-ref", "refs/remotes/origin/develop", "HEAD");
  if (fixed)
    commit(
      c.dir,
      fixed,
      "fixed\n",
      subject ?? "fix(task.348): qa-fix cycle 2 — a fix",
    );
  // The control: a bare `qa-fix cycle 2` grep would pick this one, which touched nothing relevant.
  commit(
    c.dir,
    "other.txt",
    "x\n",
    "fix(task.999): qa-fix cycle 2 — another item",
  );
  put(c.dir, "report.md", "## Decisions Log\n\n- startup\n");
  return c;
}

function decide(c, inputs) {
  const r = run(
    fill(decisionBlock, {
      CYCLE: "3",
      GATE_N: GATE_3,
      GATE_N1: GATE_2,
      WORK_ITEM: "task.348",
      BASE: "develop",
      REPORT: "report.md",
      THIRD_STRIKE: "",
      ...inputs,
    }),
    {},
    c.dir,
  );
  assert.equal(r.status, 0, r.stderr);
  const lines = r.stdout.trim().split("\n");
  const at = lines.findIndex((l) => l.startsWith("OWNER_DECISION="));
  return {
    decision: lines[at].slice("OWNER_DECISION=".length),
    subjects: lines.slice(at + 1).filter(Boolean),
    stderr: r.stderr,
  };
}

test("owner-only queue: the loop halts for the owner", () => {
  const c = loopRepo();
  const out = decide(c, {
    CYCLE: "3",
    GATE_N: join(FIXTURES, "owner-only-t371-gate-3.yml"),
  });
  assert.equal(out.decision, "owner-decision", out.stderr);
});

test("a queue with one dev entry falls through to the budget test", () => {
  const c = loopRepo();
  const out = decide(c, {
    CYCLE: "1",
    GATE_N: join(FIXTURES, "owner-mixed-t371-gate-2.yml"),
    GATE_N1: "",
  });
  assert.equal(out.decision, "none", out.stderr);
});

test("two HIGH strikes on one file the fix changed: halt for a design decision", () => {
  const out = decide(loopRepo(), {});
  assert.equal(out.decision, "design-decision", out.stderr);
  assert.deepEqual(out.subjects, [ENGINE_FILE]);
});

test("a cycle-10 fix commit is not cycle 1's", () => {
  const c = loopRepo({ subject: "fix(task.348): qa-fix cycle 10 — later" });
  const out = decide(c, { CYCLE: "2" });
  assert.equal(out.decision, "none");
  assert.match(out.stderr, /could not look \(no cycle 1 fix commit/);
});

test("control: a logged Design decision for the file suppresses the second halt", () => {
  const c = loopRepo();
  appendFileSync(
    join(c.dir, "report.md"),
    `- Design decision: ${ENGINE_FILE} — keep by Test Owner\n`,
  );
  assert.equal(decide(c, {}).decision, "none");
});

test("control: a file on its third strike is the third-strike rule's", () => {
  assert.equal(
    decide(loopRepo(), { THIRD_STRIKE: ENGINE_FILE }).decision,
    "none",
  );
});

test("control: a fix that did not touch the file is not a second strike", () => {
  assert.equal(
    decide(loopRepo({ fixed: "docs/note.md" }), {}).decision,
    "none",
  );
});

test("no fix commit of this work item is 'could not look', not a quiet no", () => {
  const out = decide(loopRepo({ fixed: null }), {});
  assert.equal(out.decision, "none");
  assert.match(out.stderr, /design check could not look/);
  assert.match(out.stderr, /none ran, or it used another subject/);
});

test("an unreadable history is named apart from a missing fix commit", () => {
  const out = decide(loopRepo(), { BASE: "no-such-branch" });
  assert.equal(out.decision, "none");
  assert.match(out.stderr, /could not look \(git log failed/);
  assert.doesNotMatch(out.stderr, /none ran/);
});

// The logged answer must reach qa-fix on every 5b entry, not only the one that
// follows the halt (task.381 QA-381-4).
const decisionsBlock = blockWith(loopDoc, "design decisions: could not look");

function decisions(report) {
  const c = consumer([]);
  if (report !== null) put(c.dir, "report.md", report);
  const r = run(fill(decisionsBlock, { REPORT: "report.md" }), {}, c.dir);
  return { status: r.status, out: r.stdout.trim() };
}

test("5b entry: a logged design decision is printed for the invocation", () => {
  const line = `- Design decision: ${ENGINE_FILE} — replace by Test Owner`;
  assert.deepEqual(decisions(`## Decisions Log\n\n${line}\n`), {
    status: 0,
    out: line,
  });
});

test("5b entry: no decision, and no readable report, answer differently", () => {
  assert.deepEqual(
    decisions("## Issues Log\n\n### Design Decision Required — 2026-12-30\n"),
    { status: 0, out: "design decisions: none" },
  );
  const missing = decisions(null);
  assert.equal(missing.status, 1);
  assert.match(missing.out, /could not look/);
});

test("a broken repeat-subject engine is 'could not look'", () => {
  const c = loopRepo();
  writeFileSync(join(c.refs, "repeat-subject.mjs"), "process.exit(1);\n");
  const out = decide(c, {});
  assert.equal(out.decision, "none");
  assert.match(out.stderr, /repeat-subject failed/);
});

test("a missing owner engine is 'could not look'", () => {
  const c = loopRepo({ engines: ["repeat-subject.mjs"] });
  const out = decide(c, {
    CYCLE: "1",
    GATE_N: join(FIXTURES, "owner-only-t371-gate-3.yml"),
  });
  assert.equal(out.decision, "none");
  assert.match(out.stderr, /owner check could not look \(engine-did-not-run\)/);
});

test("an unsubstituted or empty input HALTs, never a skipped check", () => {
  const raw = run(decisionBlock, {}, loopRepo().dir);
  assert.equal(raw.status, 1);
  assert.match(raw.stdout, /HALT: substitute every input/);
  const c = loopRepo();
  const empty = run(
    fill(decisionBlock, {
      CYCLE: "",
      GATE_N: GATE_3,
      GATE_N1: GATE_2,
      WORK_ITEM: "task.348",
      BASE: "develop",
      REPORT: "report.md",
      THIRD_STRIKE: "",
    }),
    {},
    c.dir,
  );
  assert.equal(empty.status, 1);
  assert.match(empty.stdout, /HALT: an input .* is empty/);
});

test("the halt writes the resume phase and spends no budget", () => {
  const phaseBlock = blockWith(loopDoc, "set-qa-phase.sh {5a|5b}");
  for (const phase of ["5a", "5b"]) {
    const c = consumer(["set-qa-phase.sh"]);
    put(
      c.dir,
      ".claude/state/develop-pipeline.lock",
      JSON.stringify({ current_step: 5, qa_phase: "5c", qa_max_cycles: 5 }),
    );
    const r = run(phaseBlock.split("{5a|5b}").join(phase), {}, c.dir);
    assert.equal(r.status, 0, r.stderr);
    const lock = JSON.parse(
      readFileSync(join(c.dir, ".claude/state/develop-pipeline.lock"), "utf8"),
    );
    assert.deepEqual(lock, {
      current_step: 5,
      qa_phase: phase,
      qa_max_cycles: 5,
    });
  }
});

// ── 2. the gate comment ─────────────────────────────────────────────────────

const commentBlock = blockWith(loopDoc, "qa-gate-ensure-body.md");

function commentRun(answer, inputs = {}) {
  const c = consumer(["qa-cycle.sh", "gate-open-count.js"]);
  writeFileSync(
    join(c.refs, "tracker-comment.js"),
    [
      'const fs = require("fs");',
      "const a = process.argv.slice(2);",
      'const body = fs.readFileSync(a[a.indexOf("--body-file") + 1], "utf8");',
      'fs.appendFileSync("calls.jsonl", JSON.stringify({ a, body }) + "\\n");',
      `console.log(JSON.stringify({ reason: ${JSON.stringify(answer)} }, null, 2));`,
      "",
    ].join("\n"),
  );
  put(
    c.dir,
    "doc/task.42.gate.3.example.yml",
    [
      "schema: 2",
      "gate: CONCERNS",
      "top_issues:",
      "  - id: 'X-1'",
      "    severity: high",
      "    status: open",
      "  - id: 'X-2'",
      "    severity: low",
      "    status: resolved",
      "waiver:",
      "  active: false",
      "quality_score: 70",
      "",
    ].join("\n"),
  );
  const code =
    inputs === null
      ? commentBlock
      : fill(commentBlock, {
          DOC_DIR: "doc",
          TRACKER_ISSUE: "7",
          PR_NUMBER: "9",
          PR_URL: "https://example.test/pull/9",
          ...inputs,
        });
  const r = run(code, {}, c.dir);
  const log = join(c.dir, "calls.jsonl");
  const calls = existsSync(log)
    ? readFileSync(log, "utf8").trim().split("\n").map(JSON.parse)
    : [];
  return { r, calls };
}

for (const [answer, line] of [
  ["already", /qa-gate-3 is on the issue/],
  ["posted", /qa-gate-3 was MISSING, posted by the loop/],
  ["unverifiable", /unverifiable for qa-gate-3/],
]) {
  test(`gate comment: one call, and '${answer}' is reported`, () => {
    const { r, calls } = commentRun(answer);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, line);
    assert.equal(calls.length, 1);
    const [{ a, body }] = calls;
    const arg = (k) => a[a.indexOf(k) + 1];
    assert.equal(arg("--issue"), "7");
    assert.equal(arg("--stage"), "qa-gate-3");
    assert.deepEqual(
      a.filter((_, i) => a[i - 1] === "--slot"),
      ["verdict=CONCERNS", "blocking_count=1", "open_count=1"],
    );
    assert.equal(
      body,
      "QA CONCERNS (70/100) — PR #9: https://example.test/pull/9\n",
    );
  });
}

test("gate comment: no tracker issue, no call", () => {
  const { r, calls } = commentRun("posted", { TRACKER_ISSUE: "" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(calls.length, 0);
});

test("gate comment: unsubstituted inputs are 'could not look', no call", () => {
  const { r, calls } = commentRun("posted", null);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /could not look \(inputs not substituted\)/);
  assert.equal(calls.length, 0);
});

test("gate comment: no readable gate is 'could not look', no call", () => {
  const { r, calls } = commentRun("posted", { DOC_DIR: "no-such-dir" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /could not look/);
  assert.equal(calls.length, 0);
});

// ── 3. the resume refusal ───────────────────────────────────────────────────

const refusalBlock = blockWith(resumeDoc, "owner-change-since-gate.sh");
const DOC = "docs/tasks/task.42.x";
const GATE = `${DOC}/task.42.gate.3.x.yml`;

/** The halt's shape: the gate commit holds the gate and the document, after the gated head. */
function haltedRepo({ commitGate = true } = {}) {
  const c = consumer(["owner-change-since-gate.sh", "qa-cycle.sh"]);
  initRepo(c.dir);
  commit(c.dir, `${DOC}/task.42.x.md`, "criterion\n", "chore: base");
  put(c.dir, `${DOC}/task.42.gate.3.x.yml`, "gate: CONCERNS\n");
  put(c.dir, `${DOC}/task.42.implementation.1.x.md`, "report\n");
  put(c.dir, `${DOC}/task.42.x.md`, "criterion\nQA results\n");
  if (commitGate) {
    git(c.dir, "add", "--", "docs");
    git(c.dir, "commit", "-q", "-m", "docs(task.42): QA cycle 3 gate + report");
  }
  return c;
}

const EXIT_OF = { changed: 0, unchanged: 1, "could-not-look": 2 };

/** Run the contract's block with `docDir` in its slot; the printed answer and the exit must agree. */
function refusal(c, docDir = DOC) {
  const block = refusalBlock.replace("{doc-directory}", () => docDir);
  const r = run(block, {}, c.dir);
  const verdict = r.stdout.trim().replace("OWNER_CHANGE=", "");
  assert.equal(r.status, EXIT_OF[verdict], `${r.stdout}${r.stderr}`);
  return verdict;
}

test("resume: nothing changed since the halt is refused, report edits notwithstanding", () => {
  const c = haltedRepo();
  appendFileSync(
    join(c.dir, `${DOC}/task.42.implementation.1.x.md`),
    "a later report line\n",
  );
  assert.equal(refusal(c), "unchanged");
});

test("resume: a committed owner change re-enters", () => {
  const c = haltedRepo();
  commit(c.dir, `${DOC}/task.42.x.md`, "criterion (approved)\n", "docs: ok");
  assert.equal(refusal(c), "changed");
});

test("resume: an uncommitted owner change re-enters", () => {
  const c = haltedRepo();
  put(c.dir, `${DOC}/task.42.x.md`, "criterion (approved)\n");
  assert.equal(refusal(c), "changed");
});

test("resume: a gate that was never committed is 'could not look'", () => {
  assert.equal(refusal(haltedRepo({ commitGate: false })), "could-not-look");
});

test("resume: a halt committed in two parts reads as changed, so the halt commits once", () => {
  const c = haltedRepo({ commitGate: false });
  git(c.dir, "add", "--", GATE);
  git(c.dir, "commit", "-q", "-m", "docs(task.42): gate");
  git(c.dir, "add", "--", "docs");
  git(c.dir, "commit", "-q", "-m", "docs(task.42): report");
  assert.equal(refusal(c), "changed");
});

test("resume: an unsubstituted or wrong directory is 'could not look'", () => {
  const c = haltedRepo();
  assert.equal(refusal(c, "{doc-directory}"), "could-not-look");
  assert.equal(refusal(c, ""), "could-not-look");
  assert.equal(refusal(c, "docs/tasks/nowhere"), "could-not-look");
});

test("resume: two files claiming the newest gate are 'could not look'", () => {
  const c = haltedRepo();
  put(c.dir, `${DOC}/task.42.gate.3.y.yml`, "gate: PASS\n");
  assert.equal(refusal(c), "could-not-look");
});

// ── 4. the acceptance offer ─────────────────────────────────────────────────

const offerBlock = blockWith(resumeDoc, "accept-qa-residual.sh --check");

function offer(verdict) {
  const c = consumer([
    "accept-qa-residual.sh",
    "accept-qa-residual.js",
    "qa-diminishing-returns.js",
    "glob-match.js",
    "qa-cycle.sh",
  ]);
  chmodSync(join(c.refs, "qa-cycle.sh"), 0o755);
  put(
    c.dir,
    "doc/task.42.gate.5.example.yml",
    [
      "schema: 1",
      `gate: ${verdict}`,
      "updated: '2026-11-02T00:00:00Z'",
      "top_issues:",
      "  - id: 'X-1'",
      "    severity: medium",
      "    status: open",
      "waiver:",
      "  active: false",
      "",
    ].join("\n"),
  );
  put(
    c.dir,
    "doc/report.md",
    [
      "# Implementation Report",
      "",
      "## Decisions Log",
      "",
      "- startup",
      "",
      "---",
      "",
      "## QA Iteration History",
      "",
      "### QA Cycle 5 — 2026-11-02",
      "**Gate Result**: CONCERNS",
      "**Loop exit**: n/a — this exit not taken",
      "**Action**: Escalating — loop limit reached",
      "",
      "---",
      "",
      "## Completion",
      "",
    ].join("\n"),
  );
  const r = run(
    fill(offerBlock, { DOC_DIR: "doc", REPORT: "doc/report.md" }),
    {},
    c.dir,
  );
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

test("acceptance is offered on a CONCERNS gate and not on a FAIL gate", () => {
  assert.equal(offer("CONCERNS"), "ACCEPT_OFFER=yes");
  assert.equal(offer("FAIL"), "ACCEPT_OFFER=no reason=fail-gate");
});
