/**
 * finalise bug mode — the skip list is stated once, and the prose agrees with it.
 *
 * task.125 (obs #69). `/finalise` is story/task-shaped: an AC agent, a Change
 * Log acceptance row, `status: accepted`, a sprint review, a registry tick. A bug
 * report has none of those — no ACs, a FORBIDDEN Change Log, a `closed` status
 * written by develop-bug Part B — so every real bug run took the "inline DoD
 * fallback" and hand-wrote the same file (bug.13, bug.14). Bug mode replaces the
 * judgement "does this step apply to a bug?" with a lookup: one table in
 * SKILL.md, § "What bug mode runs and skips", each row keyed, and a
 * `**Bug mode (`key`):** skip|run` marker beside the step it governs.
 *
 * This test holds the table and the markers together in BOTH directions. A row
 * with no marker is a skip the reader executing the prose never sees; a marker
 * with no row is a skip the table does not admit to. Either drifts silently and
 * in the worst direction — a bug-forbidden writer reachable in bug mode. The
 * exclusion that makes the Change Log row forbidden is READ from
 * `document-change-log.md` §Exclusions, never restated here.
 *
 * Mutation proofs (task.125 §9): remove a `skip` row from the table → the
 * bidirectional check goes red; remove the `change-log-row` marker → red; add a
 * `## Change Log` writer to the bug template → red.
 *
 * Run via: node --test evals/shared/tests/finalise-bug-mode.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readFileSync,
  readdirSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  chmodSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeConsumerRoot } from "../lib/consumer-root.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
// Every extracted snippet runs from a CONSUMER-shaped root, never from the
// repo root. The SKILL.md blocks source
// `.agents/skills/finalise/references/newest-numbered.sh` — the path a consumer
// has because setup-consumer.sh vendors it. The repo root only has it through
// the developer's gitignored `.agents/skills -> ../skills` symlink, which is
// how this file passed 71/71 locally while CI (no `.agents/` at all) failed 19
// — the suite was certifying a symlink, not the code. Reproduce that failure
// by running with the symlink moved aside (`npm run test:clean-checkout`); this
// fixture must pass without it.
const CONSUMER_ROOT = makeConsumerRoot(REPO_ROOT, "finalise-consumer-");
const SKILL = path.join(REPO_ROOT, "skills", "finalise", "SKILL.md");
const TEMPLATE = path.join(
  REPO_ROOT,
  "skills",
  "finalise",
  "assets",
  "bug-dod-template.md",
);
const PROMPT = path.join(
  REPO_ROOT,
  "shared",
  "resources",
  "finalise-dod-fix-evidence-prompt.md",
);
const CHANGE_LOG_SPEC = path.join(
  REPO_ROOT,
  "shared",
  "resources",
  "document-change-log.md",
);
const STEP7 = path.join(
  REPO_ROOT,
  "skills",
  "develop-bug",
  "references",
  "develop-bug-step-7-close-bug.md",
);

const skill = readFileSync(SKILL, "utf8");

// The table: `| \`key\` | Step | story/task | bug |`, under the section heading.
function parseSkipTable(text) {
  const start = text.indexOf("#### What bug mode runs and skips");
  assert.ok(start > -1, 'SKILL.md carries § "What bug mode runs and skips"');
  // Bounded at the next heading: an unbounded slice would read any later four-column
  // table whose first cell is a backticked token as skip-table rows (cycle-7 CR-4).
  const next = text.slice(start + 1).search(/\n#{2,4} /);
  const body =
    next === -1 ? text.slice(start) : text.slice(start, start + 1 + next);
  const rows = [];
  for (const line of body.split("\n")) {
    const m = line.match(
      /^\|\s*`([a-z0-9-]+)`\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(.+?)\s*\|$/,
    );
    if (!m) continue;
    const [, key, step, storyTask, bug] = m;
    rows.push({
      key,
      step,
      storyTask,
      bug,
      verb: /^\*\*skip/.test(bug) ? "skip" : "run",
    });
  }
  return rows;
}

// The markers: `**Bug mode (\`key\`):** skip …` / `run …` — the placeholder
// `key` in the explanatory sentence is excluded by the literal-key test below.
function parseMarkers(text) {
  const out = new Map();
  const re = /\*\*Bug mode \(`([a-z0-9-]+)`\):\*\*\s+(skip|run)\b/g;
  let m;
  while ((m = re.exec(text))) {
    if (m[1] === "key") continue;
    const list = out.get(m[1]) || [];
    list.push(m[2]);
    out.set(m[1], list);
  }
  return out;
}

const rows = parseSkipTable(skill);
const markers = parseMarkers(skill);

// The whole mapping, enumerated — every key the table carries and the verb each
// must read. A non-vacuity floor over an un-enumerated remainder is not a
// mapping (relationship-assertion rule D); this is the one place the expected
// shape is spelled out, and the table is held to it exactly.
const EXPECTED_VERBS = {
  "running-summary": "run",
  preconditions: "run", // task 272 — a bug runs it on its own inputs (verdict + PR), not a gate
  "verification-complete": "run",
  "read-document": "run",
  "qa-reports": "run",
  "rerun-scope": "skip", // task 242 — a bug has no criteria list to scope
  "record-preflight": "skip", // task 259 — a bug has no criteria list to check
  "rerun-at-head": "skip", // task 319 — nor one that could name a command
  "ac-agent": "skip",
  "fix-evidence": "run",
  "frontmatter-accepted": "skip",
  "change-log-row": "skip",
  "status-history-row": "run",
  "registry-tick": "run",
  "body-dod-section": "skip",
  "sprint-review": "skip",
  "acceptance-commit": "run",
  "pushed-assertions": "run",
  "ci-reading-2": "run",
  "pr-comment": "run",
  "tracker-done": "run",
  // Step 8 — the GAPS path (task.152, obs #148). New keys, because a key may
  // carry only one marker and Step 7's markers are already spent.
  "gaps-verification-complete": "run",
  "gaps-change-log-row": "skip",
  "gaps-status-history-row": "run",
  "gaps-body-section": "skip",
  "gaps-pr-comment": "run",
};

test("the skip table carries exactly the expected keys, each with its expected verb", () => {
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.deepEqual(
    Object.keys(byKey).sort(),
    Object.keys(EXPECTED_VERBS).sort(),
    "the table's key set is the enumerated set — a row added or removed is a decision this test must see",
  );
  for (const [key, verb] of Object.entries(EXPECTED_VERBS)) {
    assert.equal(
      byKey[key].verb,
      verb,
      `\`${key}\` must read "${verb}" in the bug column`,
    );
  }
});

test("every table row has exactly one prose marker, and its verb agrees with the row", () => {
  for (const r of rows) {
    const found = markers.get(r.key);
    assert.ok(
      found,
      `row \`${r.key}\` (${r.step}) has no **Bug mode (\`${r.key}\`):** marker beside its step`,
    );
    assert.equal(
      found.length,
      1,
      `row \`${r.key}\` has ${found.length} markers; expected exactly one`,
    );
    assert.equal(
      found[0],
      r.verb,
      `row \`${r.key}\` says "${r.verb}" in the table but its marker says "${found[0]}"`,
    );
  }
});

test("every prose marker has a table row — a skip the table does not admit to is red", () => {
  const keys = new Set(rows.map((r) => r.key));
  for (const [key] of markers) {
    assert.ok(
      keys.has(key),
      `marker \`${key}\` appears in the prose but has no row in the skip table`,
    );
  }
});

test("the Change Log skip is grounded in the spec's own exclusion, not restated", () => {
  const spec = readFileSync(CHANGE_LOG_SPEC, "utf8");
  const at = spec.indexOf("Exclusions");
  assert.ok(at > -1, "document-change-log.md carries an Exclusions section");
  const exclusions = spec.slice(at);
  assert.match(exclusions, /bug report/i, "§Exclusions names bug reports");
  const row = rows.find((r) => r.key === "change-log-row");
  assert.match(
    row.bug,
    /forbidden/i,
    "the table row says the Change Log row is forbidden, not merely inapplicable",
  );
  assert.match(
    row.bug,
    /document-change-log\.md/,
    "the row cites the exclusion rather than restating it",
  );
});

test("the bug DoD template exists, carries the converged sections, and no Change Log or Status header", () => {
  assert.ok(
    existsSync(TEMPLATE),
    "skills/finalise/assets/bug-dod-template.md exists",
  );
  const t = readFileSync(TEMPLATE, "utf8");
  for (const h of [
    "## Step 1: QA Report Review",
    "## Step 2: Fix Evidence",
    "#### Regression test fails without the fix, passes with it",
    "#### Bundled copies match the source",
    "#### Suite + lint green",
    "### Documentation",
    "## Step 3: Security Review",
    "## Step 4: Compliance Review",
    "## Step 4b: Docs & Changelog",
    "## Step 5: Acceptance Decision",
    "## Verification Complete",
  ]) {
    assert.ok(t.includes(h), `template carries "${h}"`);
  }
  assert.doesNotMatch(
    t,
    /^## Change Log/m,
    "the template never writes a Change Log section",
  );
  const finalStatusLines = t
    .split("\n")
    .filter((l) => /^\*\*Final Status:\*\*/.test(l));
  assert.equal(
    finalStatusLines.length,
    1,
    "exactly one **Final Status:** line (the once-only rule)",
  );
  const header = t.slice(0, t.indexOf("\n---\n"));
  assert.doesNotMatch(
    header,
    /^\*\*Status:\*\*/m,
    "no **Status:** header line — the file's status lives once, at the end",
  );
});

test("the fix-evidence prompt is a shared resource with the AC prompt's citation contract", () => {
  assert.ok(
    existsSync(PROMPT),
    "shared/resources/finalise-dod-fix-evidence-prompt.md exists",
  );
  const p = readFileSync(PROMPT, "utf8");
  assert.match(p, /^fix_evidence:/m, "returns a `fix_evidence:` YAML block");
  assert.match(p, /test_runs_per_pr/, "carries the execution rule");
  assert.match(p, /Citation rule/, "carries the citation rule");
  assert.match(
    p,
    /count.*## Change Log/i,
    "checks that the bug carries no Change Log",
  );
  assert.match(
    skill,
    /finalise-dod-fix-evidence-prompt\.md/,
    "SKILL.md dispatches the prompt in bug mode",
  );
});

test("develop-bug Step 7 Part A invokes finalise --bug and carries no inline DoD fallback", () => {
  const s = readFileSync(STEP7, "utf8");
  assert.match(
    s,
    /Skill\(finalise, args="--bug \{bug-file-path\}"\)/,
    "Part A passes --bug",
  );
  assert.doesNotMatch(
    s,
    /fall back to the equivalent inline DoD/i,
    "the fallback paragraph is gone",
  );
  assert.doesNotMatch(
    s,
    /cannot process the bug document type/i,
    "the fallback paragraph is gone",
  );
  assert.doesNotMatch(
    s,
    /or documented inline DoD fallback/i,
    "the checklist no longer offers the fallback",
  );
});

// The kind block is bash, so it is EXECUTED — extracted from the SKILL.md,
// the one template slot substituted with argv, run under bash and (when the
// host has it) zsh. QA cycle 1 found `DOC_KIND=""` on a general bug without
// the flag by running it; a grep of the text would have passed (TASK-125-BUG-5).
function kindBlock() {
  const i = skill.indexOf('DOC_KIND=""');
  const j = skill.indexOf("```", i);
  assert.ok(
    i > -1 && j > i,
    "the Document-kind block is present as a fenced bash block",
  );
  return (
    skill
      .slice(i, j)
      .replace(
        'DOC_FILE="{the document path argument}"',
        'DOC_FILE="$1"; shift',
      )
      // The flag is a substituted input beside the path (cycle-5 CR-3); the
      // executed cases feed it through env so argv-less runs are covered too.
      .replace(/BUG_FLAG="\{[^\n]*\}"/, 'BUG_FLAG="${BUG_FLAG_IN:-}"') +
    '\nprintf "DOC_KIND=%s\\n" "$DOC_KIND"\n'
  );
}
const SHELLS = [
  "bash",
  ...(spawnSync("zsh", ["-c", "true"], { stdio: "ignore" }).status === 0
    ? ["zsh"]
    : []),
];
const KIND_CASES = [
  // A bug path without --bug HALTs before anything runs (task 360). Step 0b would refuse a general
  // bug's name later anyway; a story or task bug passes Step 0b on its parent's gate, so 7.2 would
  // write `status: accepted` into it and 7.7 would refuse only after 6a pushed that.
  { args: ["docs/bugs/bug.14.x/bug.14.name.md"], halt: true },
  { args: ["docs/bugs/bug.14.x/bug.14.name.md", "--bug"], kind: "bug" },
  { args: ["docs/tasks/task.125.x/task.125.name.md"], kind: "task" },
  { args: ["docs/tasks/task.67.x/task.67.bug.3.name.md"], halt: true },
  {
    args: ["docs/tasks/task.67.x/task.67.bug.3.name.md", "--bug"],
    kind: "bug",
  },
  { args: ["docs/x/story.7.4.bug.4.name.md"], halt: true },
  { args: ["docs/x/story.7.4.bug.4.name.md", "--bug"], kind: "bug" },
  { args: ["docs/x/story.7.4.name.md"], kind: "story" },
  // Near misses: "bug" in a slug is not the `.bug.{N}.` segment, and must never HALT.
  { args: ["docs/tasks/task.9.x/task.9.fix-bug.3.md"], kind: "task" },
  { args: ["docs/tasks/task.9.x/task.9.bug-report-links.md"], kind: "task" },
];
for (const shell of SHELLS) {
  test(`[${shell}] the kind block, executed: every non-bug input resolves to a DEFINED kind, and a bug path without --bug HALTs (task 360)`, () => {
    for (const c of KIND_CASES) {
      const label = c.args.join(" ");
      const r = spawnSync(shell, ["-s", "--", ...c.args], {
        input: kindBlock(),
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
      });
      const kind = (r.stdout.match(/^DOC_KIND=(.*)$/m) || [])[1];
      assert.doesNotMatch(r.stdout, /^hint: /m, `${label}: no hint remains`);
      if (c.halt) {
        assert.equal(r.status, 1, `${label} exits 1: ${r.stdout}${r.stderr}`);
        assert.ok(
          r.stdout.includes(
            `HALT: ${path.basename(c.args[0])} is a bug report — re-run as /finalise --bug ${c.args[0]}`,
          ),
          `${label}: the HALT names the --bug re-run: ${r.stdout}`,
        );
        assert.equal(kind, undefined, `${label} resolves no kind`);
        continue;
      }
      assert.equal(r.status, 0, `${label}: ${r.stdout}${r.stderr}`);
      assert.doesNotMatch(r.stdout, /^HALT: /m, label);
      assert.equal(kind, c.kind, `${label} → DOC_KIND=${JSON.stringify(kind)}`);
    }
  });
}

// The 6b derivation is bash, so it is EXECUTED over a fixture directory that
// holds a PARENT task's DoD and gate beside a task BUG's DoD and implementation
// report — the layout docs/tasks/task.67.* actually has. QA cycle 2 found the
// directory-wide glob picking the parent's files (`.b` sorts before `.d`)
// (TASK-125-BUG-8); QA cycle 3 found the first version of this test INJECTING
// DOC_KIND and VERIFY_VERDICT through env, so it could not see that no command
// bound them in the block (TASK-125-BUG-12). Only STEM and DIR are inputs here;
// the kind comes from argv and the verdict from the fixture report.
function derivationBlock() {
  const i = skill.indexOf('MARKER="<!-- finalise-canonical-summary -->"');
  const j = skill.indexOf("# The plain-language lead", i);
  assert.ok(i > -1 && j > i, "the 6b derivation lines are present");
  return (
    skill
      .slice(i, j)
      .replace(/^ {3}/gm, "")
      .replace(/\{document-directory\}/g, '"$DIR"')
      // Both inputs are substituted placeholders in the block (TASK-125-BUG-15);
      // the harness feeds them through env, and a case that leaves one unset is
      // exactly the run the block must refuse.
      .replace(/STEM="\{[^\n]*\}"/, 'STEM="${STEM_IN:-}"')
      .replace(/DOC_KIND="\{[^\n]*\}"/, 'DOC_KIND="${KIND_IN:-}"') +
    '\nprintf "DOD_PATH=%s\\nFINAL_GATE=%s\\nDOC_KIND=%s\\nCLOSING=%s\\nCYCLES=%s\\nBASIS=%s\\n" "$DOD_PATH" "$FINAL_GATE" "$DOC_KIND" "$CLOSING_LINE" "$CYCLES" "${VERDICT_BASIS:-}"\n'
  );
}
// `shape` is the implementation report's filename: "short" is the prefix
// develop-bug specifies (`task.67.bug.3.implementation.1.*`); "full" is the bug
// file's whole stem (`task.67.bug.3.six-b.implementation.1.*`), which the three
// most recent real develop-bug runs wrote and the short-only glob could not see
// (TASK-125-BUG-13).
function sixBFixture({ verdict = "PASS", shape = "short" } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "finalise-6b-"));
  for (const f of ["task.67.dod.1.parent.md", "task.67.bug.3.dod.1.fix.md"])
    writeFileSync(path.join(dir, f), "");
  writeFileSync(path.join(dir, "task.67.gate.2.parent.yml"), "gate: FAIL\n");
  writeFileSync(
    path.join(
      dir,
      shape === "full"
        ? "task.67.bug.3.six-b.implementation.1.run.md"
        : "task.67.bug.3.implementation.1.run.md",
    ),
    verdict === null
      ? "## QA Iteration History\n\n### Verify Cycle 1\n**Regression test**: pass\n"
      : `## QA Iteration History\n\n### Verify Cycle 1\n**Verdict**: FAIL\n\n### Verify Cycle 2\n**Verdict**: ${verdict}\n`,
  );
  return dir;
}
for (const shell of SHELLS) {
  // `kind` is the value the block's DOC_KIND placeholder is substituted with;
  // undefined leaves it EMPTY, as does an undefined `stem`.
  const run = (dir, stem, kind) =>
    spawnSync(shell, ["-s", "--"], {
      input: derivationBlock(),
      encoding: "utf8",
      cwd: CONSUMER_ROOT,
      // NOTHING but the inputs the block documents. No VERIFY_VERDICT, no argv.
      env: {
        PATH: process.env.PATH,
        DIR: dir,
        ...(stem === undefined ? {} : { STEM_IN: stem }),
        ...(kind === undefined ? {} : { KIND_IN: kind }),
      },
    });

  test(`[${shell}] 6b, executed with --bug: the bug's DoD, the verify loop's LAST verdict, the bug closing line — nothing injected`, () => {
    const dir = sixBFixture();
    try {
      const r = run(dir, "task.67.bug.3", "bug");
      assert.equal(r.status, 0, r.stderr + r.stdout);
      assert.match(
        r.stdout,
        /DOD_PATH=.*\/task\.67\.bug\.3\.dod\.1\.fix\.md$/m,
        r.stdout,
      );
      assert.match(
        r.stdout,
        /^FINAL_GATE=PASS$/m,
        "the last **Verdict**: line, never the parent's gate",
      );
      assert.match(r.stdout, /^DOC_KIND=bug$/m);
      // The cycle count is derived in THIS block from the same report (TASK-125-BUG-22):
      // the fixture report carries two Verify Cycle headings.
      assert.match(
        r.stdout,
        /^CYCLES=2$/m,
        `cycle count published by 6b: ${r.stdout}`,
      );
      assert.match(
        r.stdout,
        /^CLOSING=.*Bug fix accepted/m,
        "the closing line names a bug, not status: accepted",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b, executed without the flag in the same directory: the task branch, the parent's own artefacts`, () => {
    const dir = sixBFixture();
    try {
      const r = run(dir, "task.67", "task");
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /DOD_PATH=.*\/task\.67\.dod\.1\.parent\.md$/m);
      assert.match(r.stdout, /^FINAL_GATE=FAIL$/m);
      assert.match(r.stdout, /^DOC_KIND=task$/m);
      assert.match(r.stdout, /^CLOSING=.*Story\/task accepted/m);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b in bug mode with NO **Verdict** line HALTs — never an N/A that looks like a verdict`, () => {
    const dir = sixBFixture({ verdict: null });
    try {
      const r = run(dir, "task.67.bug.3", "bug");
      assert.equal(r.status, 1, "exit 1 is the HALT");
      assert.match(
        r.stdout + r.stderr,
        /HALT: bug mode — no \*\*Verdict\*\*: PASS\|FAIL line found/,
      );
      assert.doesNotMatch(r.stdout, /^FINAL_GATE=/m, "nothing was derived");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // task 272 (obs #38): a bug fixed outside /develop-bug and finalised after its PR merged has no
  // implementation report. Its own `#### QA Verification` line is the verdict then — and only then.
  const noReportFixture = (result, { report = null } = {}) => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-6b-noreport-"));
    writeFileSync(path.join(dir, "task.67.bug.3.dod.1.fix.md"), "");
    writeFileSync(
      path.join(dir, "task.67.bug.3.six-b.md"),
      `---\nid: task.67.bug.3\n---\n\n# Bug\n\n#### QA Verification\n\n**Verification Result**: ${result}\n`,
    );
    if (report !== null) {
      writeFileSync(
        path.join(dir, "task.67.bug.3.implementation.1.run.md"),
        report,
      );
    }
    return dir;
  };

  test(`[${shell}] 6b with NO implementation report takes the bug report's QA Verification ✅ Fixed as the verdict and says so (task 272)`, () => {
    const dir = noReportFixture("✅ Fixed");
    try {
      const r = run(dir, "task.67.bug.3", "bug");
      assert.equal(r.status, 0, r.stderr + r.stdout);
      assert.match(r.stdout, /^FINAL_GATE=PASS$/m, r.stdout + r.stderr);
      assert.match(
        r.stdout,
        /^BASIS=the bug report's QA Verification \(no implementation report exists\)$/m,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b with no report still HALTs on anything but ✅ Fixed — Still Failing, the template placeholder (task 272 control)`, () => {
    for (const result of [
      "⚠️ Still Failing",
      "✅ Fixed | ⚠️ Still Failing",
      "",
    ]) {
      const dir = noReportFixture(result);
      try {
        const r = run(dir, "task.67.bug.3", "bug");
        assert.equal(r.status, 1, `${result}: ${r.stdout}${r.stderr}`);
        assert.match(
          r.stdout,
          /HALT: bug mode — no \*\*Verdict\*\*: PASS\|FAIL line found/,
          result,
        );
        assert.match(
          r.stdout,
          /Verification Result\*\*: ✅ Fixed under #### QA Verification/,
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  test(`[${shell}] 6b: a report that EXISTS decides alone — a FAIL is published, a report with no verdict HALTs, the bug's own ✅ Fixed overrides neither (task 272 control)`, () => {
    const fail = noReportFixture("✅ Fixed", {
      report:
        "## QA Iteration History\n\n### Verify Cycle 1\n**Verdict**: FAIL\n",
    });
    const none = noReportFixture("✅ Fixed", {
      report:
        "## QA Iteration History\n\n### Verify Cycle 1\n**Regression test**: pass\n",
    });
    try {
      const f = run(fail, "task.67.bug.3", "bug");
      assert.equal(f.status, 0, f.stderr + f.stdout);
      assert.match(f.stdout, /^FINAL_GATE=FAIL$/m);
      assert.match(f.stdout, /^BASIS=the develop-bug verify loop$/m);
      const n = run(none, "task.67.bug.3", "bug");
      assert.equal(n.status, 1, n.stdout + n.stderr);
      assert.match(
        n.stdout,
        /HALT: bug mode — no \*\*Verdict\*\*: PASS\|FAIL line found/,
      );
    } finally {
      rmSync(fail, { recursive: true, force: true });
      rmSync(none, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b finds the report in the FULL-stem shape develop-bug's recent runs wrote (TASK-125-BUG-13)`, () => {
    const dir = sixBFixture({ shape: "full" });
    try {
      const r = run(dir, "task.67.bug.3", "bug");
      assert.equal(r.status, 0, r.stderr + r.stdout);
      assert.match(
        r.stdout,
        /^FINAL_GATE=PASS$/m,
        `the full-stem report's verdict, not a HALT: ${r.stdout}${r.stderr}`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b publishes the bare verdict token when the line is bolded — 9 of 25 real reports write **Verdict**: **PASS** (cycle-4 CR-3)`, () => {
    const dir = sixBFixture({ verdict: "**PASS** — proceeding to Step 7" });
    try {
      const r = run(dir, "task.67.bug.3", "bug");
      assert.equal(r.status, 0, r.stderr + r.stdout);
      assert.match(r.stdout, /^FINAL_GATE=PASS$/m, r.stdout);
      assert.doesNotMatch(
        r.stdout,
        /FINAL_GATE=\*\*/,
        "no asterisks reach the comment",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b HALTs on a **Verdict** line that names neither PASS nor FAIL — a token that is not a verdict is not published (cycle-4 CR-3)`, () => {
    const dir = sixBFixture({ verdict: "pending" });
    try {
      const r = run(dir, "task.67.bug.3", "bug");
      assert.equal(r.status, 1, "exit 1 is the HALT");
      assert.doesNotMatch(r.stdout, /^FINAL_GATE=/m, "nothing was derived");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b with a bug STEM and DOC_KIND=task HALTs — a bug prefix with a stale kind is the block run with the wrong input, not a task (cycle-4 CR-2)`, () => {
    const dir = sixBFixture();
    try {
      const r = run(dir, "task.67.bug.3", "task");
      assert.equal(r.status, 1, "exit 1 is the HALT: " + r.stdout + r.stderr);
      assert.match(
        r.stdout + r.stderr,
        /HALT: STEM task\.67\.bug\.3 is a bug prefix but DOC_KIND is task/,
      );
      assert.doesNotMatch(
        r.stdout,
        /^CLOSING=.*Story\/task accepted/m,
        "the task branch did not publish",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b with DOC_KIND=bug and the PARENT's STEM HALTs — the cross-check is symmetric, so a bug run cannot publish the parent task's verdict (cycle-5 CR-6)`, () => {
    const dir = sixBFixture();
    try {
      writeFileSync(
        path.join(dir, "task.67.implementation.1.parent.md"),
        "**Verdict**: FAIL\n",
      );
      const r = run(dir, "task.67", "bug");
      assert.equal(r.status, 1, "exit 1 is the HALT: " + r.stdout + r.stderr);
      assert.match(
        r.stdout + r.stderr,
        /HALT: DOC_KIND is bug but STEM task\.67 is not a bug prefix/,
      );
      assert.doesNotMatch(r.stdout, /^FINAL_GATE=/m, "nothing was derived");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(
    `[${shell}] 6b HALTs on an UNREADABLE report as unreadable — never as "no verdict line found" (obs #146, task.138)`,
    {
      skip:
        process.getuid && process.getuid() === 0
          ? "root reads everything"
          : false,
    },
    () => {
      const dir = sixBFixture({ verdict: "PASS" });
      try {
        const report = path.join(dir, "task.67.bug.3.implementation.1.run.md");
        chmodSync(report, 0o000);
        const r = run(dir, "task.67.bug.3", "bug");
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(
          r.stdout + r.stderr,
          /HALT: bug mode — .*implementation\.1\.run\.md exists but is not readable/,
        );
        assert.doesNotMatch(
          r.stdout + r.stderr,
          /no \*\*Verdict\*\*: PASS\|FAIL line found/,
        );
      } finally {
        chmodSync(
          path.join(dir, "task.67.bug.3.implementation.1.run.md"),
          0o644,
        );
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );

  test(`[${shell}] 6b's verdict is the FIRST word after the colon, exactly PASS/FAIL — template placeholders and remnants are refused with a diagnostic naming the line; a brace in trailing prose is prose (TASK-125-BUG-23, BUG-24)`, () => {
    const refused = [
      ["{PASS / FAIL}", "the verify-loop template's own placeholder"],
      ["PASS / FAIL", "the placeholder with its braces dropped"],
      ["PASS/FAIL", "the placeholder, no spaces"],
      ["PASS|FAIL", "the placeholder as an alternation"],
      ["pending — PASS expected", "PASS is not the first word"],
      ["**PASSED**", "PASSED is not PASS"],
      ["✅ PASS", "a leading glyph"],
      [
        "PASS or FAIL",
        "the placeholder reworded with 'or' — read PASS before task.138 (obs #146)",
      ],
      ["PASS OR FAIL", "the reworded placeholder, upper-case"],
      ["FAIL or PASS", "the reworded placeholder, other order"],
      ["PASS FAIL", "both tokens, no separator"],
    ];
    for (const [verdict, why] of refused) {
      const dir = sixBFixture({ verdict });
      try {
        const r = run(dir, "task.67.bug.3", "bug");
        assert.equal(r.status, 1, `${why}: ${r.stdout}${r.stderr}`);
        // The diagnostic pins WHICH guard refused (cycle-10 CR-4): the line exists, so it is
        // named — never the "no verdict line found" text.
        assert.match(
          r.stdout + r.stderr,
          /HALT: bug mode — the last \*\*Verdict\*\*: line in .* is not an exact PASS or FAIL: \*\*Verdict\*\*: /,
          why,
        );
        assert.doesNotMatch(
          r.stdout + r.stderr,
          /no \*\*Verdict\*\*: PASS\|FAIL line found/,
          why,
        );
        assert.doesNotMatch(
          r.stdout,
          /^FINAL_GATE=/m,
          `${why}: nothing published`,
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
    const accepted = [
      ["**FAIL**", "FAIL"],
      ["FAIL — fix cycle 2", "FAIL"],
      ["PASS — proceeding to Step 7", "PASS"],
      ["PASS — the `{bug-prefix}` reader now accepts both shapes", "PASS"], // a brace in prose (BUG-24)
      ["**PASS** — closed by {develop-bug} Part B", "PASS"],
    ];
    for (const [verdict, want] of accepted) {
      const dir = sixBFixture({ verdict });
      try {
        const r = run(dir, "task.67.bug.3", "bug");
        assert.equal(r.status, 0, `${verdict}: ${r.stderr}${r.stdout}`);
        assert.match(
          r.stdout,
          new RegExp(`^FINAL_GATE=${want}$`, "m"),
          `${verdict}: ${r.stdout}`,
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  test(`[${shell}] 6b, 7.6a and 7.6b HALT on a missing document directory with a diagnostic that names the directory, not the DoD (cycle-9 CR-4)`, () => {
    const missing = path.join(
      tmpdir(),
      "finalise-does-not-exist-" + process.pid,
    );
    const blocks = [
      ["6b", derivationBlock()],
      ["7.6a", sixABlock()],
      ["7.6b", sixBAssertBlock()],
    ];
    for (const [name, block] of blocks) {
      const r = spawnSync(shell, ["-s", "--"], {
        input: block,
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
        env: {
          PATH: process.env.PATH,
          DIR: missing,
          DOC: "x",
          STEM_IN: "task.67",
          KIND_IN: "task",
        },
      });
      assert.equal(r.status, 1, `${name}: ${r.stdout}${r.stderr}`);
      assert.match(r.stdout + r.stderr, /HALT: .* is not a directory/, name);
      assert.doesNotMatch(
        r.stdout + r.stderr,
        /beside the document/,
        `${name} names the directory, not the DoD`,
      );
    }
  });

  test(`[${shell}] 6b with STEM unset HALTs — an empty stem is a HALT, never an empty DoD path and gate published at exit 0 (TASK-125-BUG-15)`, () => {
    const dir = sixBFixture();
    try {
      const r = run(dir, undefined, "bug");
      assert.equal(r.status, 1, "exit 1 is the HALT: " + r.stdout + r.stderr);
      assert.match(
        r.stdout + r.stderr,
        /HALT: STEM and DOC_KIND must be bound in this block/,
      );
      assert.doesNotMatch(
        r.stdout,
        /^DOD_PATH=/m,
        "nothing was derived, nothing would post",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b with both report shapes on disk picks the NEWEST by number, not the last by path (TASK-125-BUG-14)`, () => {
    // Full-stem implementation.1 says FAIL; short-prefix implementation.2 says PASS.
    // `{name}` here sorts after `i`, which is exactly when a path sort picks the old one.
    const dir = sixBFixture({ shape: "full", verdict: "FAIL" });
    try {
      writeFileSync(
        path.join(dir, "task.67.bug.3.implementation.2.run.md"),
        "## QA Iteration History\n\n### Verify Cycle 1\n**Verdict**: PASS\n",
      );
      const r = run(dir, "task.67.bug.3", "bug");
      assert.equal(r.status, 0, r.stderr + r.stdout);
      assert.match(
        r.stdout,
        /^FINAL_GATE=PASS$/m,
        `implementation.2 wins: ${r.stdout}`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

// 7.6a and 7.6b branch on the kind IN THE BLOCK — the artefact list, the commit
// message and the final assertion. Until TASK-125-BUG-16 the bug variants lived
// only in the marker prose beside each block, so both HALTed verbatim on every
// bug run. Each block is sliced up to its "resolved" marker and EXECUTED with the
// two inputs substituted; nothing git-related runs.
function sliceBlock(startNeedle, endNeedle, before) {
  const end = skill.indexOf(endNeedle, before);
  assert.ok(end > -1, `${endNeedle} present`);
  const start = skill.lastIndexOf(startNeedle, end);
  assert.ok(
    start > -1 && start > before,
    `${startNeedle} present before the marker`,
  );
  return skill
    .slice(start, end)
    .replace(/^ {3}/gm, "")
    .replace(/\{document-directory\}/g, '"$DIR"')
    .replace(/\{document-path\}/g, '"$DOC"')
    .replace(/STEM="\{[^\n]*\}"/, 'STEM="${STEM_IN:-}"')
    .replace(/DOC_KIND="\{[^\n]*\}"/, 'DOC_KIND="${KIND_IN:-}"');
}
const SIX_A_START = skill.indexOf("### Document kind");
function sixABlock() {
  return (
    sliceBlock('STEM="{', "# --- acceptance artefacts resolved", SIX_A_START) +
    '\nprintf "N=%s\\n" "${#ADD_PATHS[@]}"; printf "P=%s\\n" "${ADD_PATHS[@]}"; printf "MSG=%s\\n" "$COMMIT_MSG"\n'
  );
}
function sixBAssertBlock() {
  return (
    sliceBlock('STEM="{', "# --- assertions resolved", SIX_A_START) +
    '\nprintf "N=%s\\n" "${#ARTIFACTS[@]}"; printf "A=%s\\n" "${ARTIFACTS[@]}"; printf "PAT=%s\\nAT=%s\\n" "$FINAL_ASSERT_PATTERN" "$FINAL_ASSERT_PATH"\n'
  );
}
for (const shell of SHELLS) {
  const runBlock = (block, dir, stem, kind) =>
    spawnSync(shell, ["-s", "--"], {
      input: block,
      encoding: "utf8",
      cwd: CONSUMER_ROOT,
      env: {
        PATH: process.env.PATH,
        DIR: dir,
        DOC: `${dir}/${stem}.name.md`,
        STEM_IN: stem,
        KIND_IN: kind,
      },
    });

  test(`[${shell}] 7.6a in bug mode stages the bug report + DoD only and commits as "DoD verified — finalise --bug"; task mode adds the sprint review (TASK-125-BUG-16)`, () => {
    const dir = sixBFixture();
    try {
      const bug = runBlock(sixABlock(), dir, "task.67.bug.3", "bug");
      assert.equal(bug.status, 0, bug.stderr + bug.stdout);
      assert.match(bug.stdout, /^N=2$/m, bug.stdout);
      assert.doesNotMatch(bug.stdout, /sprint-review-summary/);
      assert.match(bug.stdout, /^P=.*task\.67\.bug\.3\.dod\.1\.fix\.md$/m);
      assert.match(
        bug.stdout,
        /^MSG=docs\(task\.67\.bug\.3\): DoD verified — finalise --bug$/m,
      );
      const task = runBlock(sixABlock(), dir, "task.67", "task");
      assert.equal(task.status, 0, task.stderr + task.stdout);
      assert.match(task.stdout, /^N=3$/m, task.stdout);
      assert.match(task.stdout, /^P=.*sprint-review-summary\.md$/m);
      assert.match(
        task.stdout,
        /^MSG=docs\(task\.67\): accept — DoD, sprint review$/m,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 7.6b in bug mode asserts **Final Status:** ✅ ACCEPTED on the DoD file — a state only 7.1 writes, never the heading the template ships, never status: accepted on the bug; task mode asserts accepted on the document (TASK-125-BUG-16, obs #146)`, () => {
    const dir = sixBFixture();
    try {
      const bug = runBlock(sixBAssertBlock(), dir, "task.67.bug.3", "bug");
      assert.equal(bug.status, 0, bug.stderr + bug.stdout);
      assert.match(bug.stdout, /^N=2$/m, bug.stdout);
      assert.match(
        bug.stdout,
        /^PAT=\^\\\*\\\*Final Status:\\\*\\\* ✅ ACCEPTED$/m,
        bug.stdout,
      );
      assert.match(bug.stdout, /^AT=.*task\.67\.bug\.3\.dod\.1\.fix\.md$/m);
      const task = runBlock(sixBAssertBlock(), dir, "task.67", "task");
      assert.equal(task.status, 0, task.stderr + task.stdout);
      assert.match(task.stdout, /^N=3$/m);
      assert.match(task.stdout, /^PAT=\^status: accepted\$$/m);
      assert.match(task.stdout, /^AT=.*task\.67\.name\.md$/m);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // task 242, QA cycle 1 (CR-5, CR-7): 6a stages this run's AC record and 6b
  // asserts the same one pushed. Both derive it from the run's DoD file, never
  // the newest record in the series — on an unparseable run that is an earlier
  // run's.
  test(`[${shell}] 7.6b asserts THIS run's AC record pushed when Step 3c wrote one, and never an earlier run's (task 242 CR-5, CR-7)`, () => {
    const dir = sixBFixture();
    try {
      writeFileSync(path.join(dir, "task.67.dod.0.ac.json"), "{}");
      const without = runBlock(sixBAssertBlock(), dir, "task.67", "task");
      assert.equal(without.status, 0, without.stderr + without.stdout);
      assert.match(
        without.stdout,
        /^N=3$/m,
        "an earlier run's record is not this run's",
      );
      assert.doesNotMatch(without.stdout, /ac\.json/);
      writeFileSync(path.join(dir, "task.67.dod.1.ac.json"), "{}");
      const withRec = runBlock(sixBAssertBlock(), dir, "task.67", "task");
      assert.equal(withRec.status, 0, withRec.stderr + withRec.stdout);
      assert.match(withRec.stdout, /^N=4$/m, withRec.stdout);
      assert.match(withRec.stdout, /^A=.*\/task\.67\.dod\.1\.ac\.json$/m);
      const bug = runBlock(sixBAssertBlock(), dir, "task.67.bug.3", "bug");
      assert.doesNotMatch(bug.stdout, /ac\.json/, "a bug run has no AC record");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 7.6a and 7.6b derive the same AC record path from the DoD file (task 242 CR-5)`, () => {
    // The two lines each block uses, lifted out and run with the same inputs.
    const derive = (start) => {
      const at = skill.indexOf("DOD_REST=${DOD_PATH##*/}", start);
      assert.ok(at > -1, "derivation present");
      const end = skill.indexOf('.ac.json"', at) + '.ac.json"'.length;
      return skill
        .slice(at, end)
        .replace(/^ {3}/gm, "")
        .replace(/\{document-directory\}/g, "/w");
    };
    const sixA = derive(
      skill.indexOf("This run's AC record (Step 3c, task 242)"),
    );
    const sixB = derive(
      skill.indexOf("This run's AC record (task 242), when Step 3c wrote one"),
    );
    for (const [dod, want] of [
      ["/w/task.67.dod.3.parent.md", "/w/task.67.dod.3.ac.json"],
      ["/w/task.67.dod.12.x.y.md", "/w/task.67.dod.12.ac.json"],
    ]) {
      const out = [sixA, sixB].map(
        (d) =>
          spawnSync(shell, ["-c", `${d}\nprintf '%s' "$AC_RECORD"`], {
            encoding: "utf8",
            env: { PATH: process.env.PATH, DOD_PATH: dod, STEM: "task.67" },
          }).stdout,
      );
      assert.deepEqual(out, [want, want], `${dod}: ${out.join(" | ")}`);
    }
  });

  test(`[${shell}] 7.6a / 7.6b with an input unbound HALT rather than run the task branch (TASK-125-BUG-15 class)`, () => {
    const dir = sixBFixture();
    try {
      for (const block of [sixABlock(), sixBAssertBlock()]) {
        const r = spawnSync(shell, ["-s", "--"], {
          input: block,
          encoding: "utf8",
          cwd: CONSUMER_ROOT,
          env: { PATH: process.env.PATH, DIR: dir, DOC: "x" },
        });
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(
          r.stdout + r.stderr,
          /HALT: STEM and DOC_KIND must be bound in this block/,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b / 7.6a / 7.6b with a placeholder left VERBATIM HALT — non-empty is not bound (cycle-6 CR-3)`, () => {
    const dir = sixBFixture();
    const PH = "{story.{epic}.{story} | task.{id} | bug mode: the bug prefix}";
    try {
      for (const [name, block] of [
        ["6b", derivationBlock()],
        ["7.6a", sixABlock()],
        ["7.6b", sixBAssertBlock()],
      ]) {
        const r = spawnSync(shell, ["-s", "--"], {
          input: block,
          encoding: "utf8",
          cwd: CONSUMER_ROOT,
          env: {
            PATH: process.env.PATH,
            DIR: dir,
            DOC: "x",
            STEM_IN: PH,
            KIND_IN: "task",
          },
        });
        assert.equal(r.status, 1, `${name}: ${r.stdout}${r.stderr}`);
        assert.match(r.stdout + r.stderr, /unsubstituted placeholder/, name);
        assert.doesNotMatch(
          r.stdout,
          /^(DOD_PATH|N)=/m,
          `${name} derived nothing`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b and 7.6b HALT when no DoD file is beside the document — never an empty path in the canonical comment (cycle-6 CR-3)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-nodod-"));
    try {
      writeFileSync(
        path.join(dir, "task.67.gate.2.parent.yml"),
        "gate: FAIL\n",
      );
      const six = spawnSync(shell, ["-s", "--"], {
        input: derivationBlock(),
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
        env: {
          PATH: process.env.PATH,
          DIR: dir,
          STEM_IN: "task.67",
          KIND_IN: "task",
        },
      });
      assert.equal(six.status, 1, six.stdout + six.stderr);
      assert.match(
        six.stdout + six.stderr,
        /HALT: no task\.67\.dod\.\*\.md beside the document/,
      );
      const asr = runBlock(sixBAssertBlock(), dir, "task.67", "task");
      assert.equal(asr.status, 1, asr.stdout + asr.stderr);
      assert.match(
        asr.stdout + asr.stderr,
        /HALT: no task\.67\.dod\.\*\.md beside the document/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b's task branch HALTs on a missing gate file instead of publishing an empty Final Gate (cycle-7 CR-3)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-nogate-"));
    try {
      writeFileSync(path.join(dir, "task.67.dod.1.parent.md"), "");
      const r = spawnSync(shell, ["-s", "--"], {
        input: derivationBlock(),
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
        env: {
          PATH: process.env.PATH,
          DIR: dir,
          STEM_IN: "task.67",
          KIND_IN: "task",
        },
      });
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(
        r.stdout + r.stderr,
        /HALT: no task\.67\.gate\.\*\.yml beside the document/,
      );
      assert.doesNotMatch(r.stdout, /^FINAL_GATE=/m);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 6b picks gate.19 over gate.9 and dod.10 over dod.9 — numbered artefacts are ordered by number, not by path (TASK-125-BUG-21)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-order-"));
    try {
      writeFileSync(path.join(dir, "task.67.dod.9.old.md"), "");
      writeFileSync(path.join(dir, "task.67.dod.10.new.md"), "");
      writeFileSync(path.join(dir, "task.67.gate.9.old.yml"), "gate: FAIL\n");
      writeFileSync(path.join(dir, "task.67.gate.19.new.yml"), "gate: PASS\n");
      const r = spawnSync(shell, ["-s", "--"], {
        input: derivationBlock(),
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
        env: {
          PATH: process.env.PATH,
          DIR: dir,
          STEM_IN: "task.67",
          KIND_IN: "task",
        },
      });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(
        r.stdout,
        /^DOD_PATH=.*task\.67\.dod\.10\.new\.md$/m,
        r.stdout,
      );
      assert.match(
        r.stdout,
        /^FINAL_GATE=PASS$/m,
        `gate.19's verdict, not gate.9's: ${r.stdout}`,
      );
      // 7.6a and 7.6b resolve the DoD the same way.
      for (const [name, block] of [
        ["7.6a", sixABlock()],
        ["7.6b", sixBAssertBlock()],
      ]) {
        const b = runBlock(block, dir, "task.67", "task");
        assert.equal(b.status, 0, `${name}: ${b.stdout}${b.stderr}`);
        assert.match(
          b.stdout,
          /task\.67\.dod\.10\.new\.md/,
          `${name} picks dod.10: ${b.stdout}`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 7.6a with no DoD beside the document HALTs with the same diagnostic in both shells — no bare glob reaches the array assignment (cycle-8 CR-5)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-nodod-a-"));
    try {
      const r = runBlock(sixABlock(), dir, "task.67", "task");
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(
        r.stdout + r.stderr,
        /HALT: no task\.67\.dod\.\*\.md beside the document/,
      );
      assert.doesNotMatch(
        r.stderr,
        /no matches found/,
        "zsh's own nomatch error never appears",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] the kind block HALTs when BUG_FLAG or DOC_FILE is left as its placeholder — a --bug run must not continue as task (TASK-125-BUG-20)`, () => {
    const i = skill.indexOf('DOC_KIND=""');
    const j = skill.indexOf("```", i);
    const raw = skill.slice(i, j) + '\nprintf "DOC_KIND=%s\\n" "$DOC_KIND"\n'; // NO substitution
    const r = spawnSync(shell, ["-s"], {
      input: raw,
      encoding: "utf8",
      cwd: CONSUMER_ROOT,
      env: { PATH: process.env.PATH },
    });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(
      r.stdout + r.stderr,
      /HALT: BUG_FLAG or DOC_FILE is an unsubstituted placeholder/,
    );
    assert.doesNotMatch(r.stdout, /^DOC_KIND=/m, "no kind was resolved");
  });

  test(`[${shell}] the kind block resolves bug from the substituted BUG_FLAG input with NO argv flag — a block run through a tool has no positional parameters (cycle-5 CR-3)`, () => {
    const r = spawnSync(
      shell,
      ["-s", "--", "docs/bugs/bug.14.x/bug.14.name.md"],
      {
        input: kindBlock(),
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
        env: { PATH: process.env.PATH, BUG_FLAG_IN: "--bug" },
      },
    );
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^DOC_KIND=bug$/m, r.stdout);
  });

  test(`[${shell}] 6b's cycle count LOCATES the report itself — either shape, newest by number — reads BOTH heading names, and never yields "0\\n0" (TASK-125-BUG-17, cycle-6 CR-2)`, () => {
    const block =
      sliceBlock('STEM="{', "# --- cycle count resolved", SIX_A_START) +
      '\nprintf "[%s]\\n" "$CYCLES"\n';
    const run = (dir, stem, extraEnv = {}, kind = "bug") =>
      spawnSync(shell, ["-s"], {
        input: block,
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
        env: {
          PATH: process.env.PATH,
          DIR: dir,
          STEM_IN: stem,
          KIND_IN: kind,
          ...extraEnv,
        },
      });
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-cycles-"));
    try {
      // 6b checks the DoD before it counts (cycle-6 CR-3); the count is now derived in 6b
      // (TASK-125-BUG-22), so the fixtures carry one DoD per stem the cases bind.
      for (const f of [
        "bug.14.dod.1.x.md",
        "bug.99.dod.1.x.md",
        "task.67.dod.1.x.md",
        "task.67.bug.3.dod.1.x.md",
      ])
        writeFileSync(path.join(dir, f), "");
      writeFileSync(
        path.join(dir, "bug.14.precompact-hook.implementation.1.run.md"),
        "### Verify Cycle 1\n### Verify Cycle 2\n### Verify Cycle 3\n",
      );
      const bug = run(dir, "bug.14");
      assert.equal(bug.status, 0, bug.stderr);
      assert.equal(
        bug.stdout.trim(),
        "[3]",
        `located without an env var: ${JSON.stringify(bug.stdout)}`,
      );
      writeFileSync(
        path.join(dir, "bug.14.implementation.2.run.md"),
        "### Verify Cycle 1\n",
      );
      assert.equal(
        run(dir, "bug.14").stdout.trim(),
        "[1]",
        "implementation.2 wins",
      );
      const qa = path.join(dir, "task.md");
      writeFileSync(qa, "### QA Cycle 1\n### QA Cycle 2\n");
      assert.equal(
        run(dir, "bug.14", { IMPLEMENTATION_REPORT: qa }).stdout.trim(),
        "[2]",
      );
      assert.equal(run(dir, "bug.99").stdout.trim(), "[0]");
      // A TASK beside its own bug: the parent's count, never the bug's higher-numbered
      // report — the full-stem shape is a bug-only shape (TASK-125-BUG-19).
      writeFileSync(
        path.join(dir, "task.67.implementation.1.run.md"),
        "### QA Cycle 1\n",
      );
      writeFileSync(
        path.join(dir, "task.67.bug.3.implementation.2.fix.md"),
        "### Verify Cycle 1\n### Verify Cycle 2\n### Verify Cycle 3\n",
      );
      const parent = run(dir, "task.67", {}, "task");
      assert.equal(parent.status, 0, parent.stderr);
      assert.equal(
        parent.stdout.trim(),
        "[1]",
        `the parent's own report: ${parent.stdout}`,
      );
      const child = run(dir, "task.67.bug.3", {}, "bug");
      assert.equal(child.stdout.trim(), "[3]", "the bug still reads its own");
      const ph = run(dir, "{story.{epic}.{story} | task.{id}}");
      assert.equal(ph.status, 1, ph.stdout + ph.stderr);
      assert.match(ph.stdout + ph.stderr, /unsubstituted placeholder/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

// The contract the cycle-4 fix stated — every reader of a bug's implementation
// report accepts BOTH filename shapes — was applied by hand at three sites and
// missed two (TASK-125-BUG-17). This enumerates the population: every non-comment
// line in the bug pipeline's sources that keys `implementation.*` on the bug prefix
// must name both shapes. A floor keeps it from passing on an empty population.
test("every stem-keyed implementation.* reader in develop-bug and finalise accepts both filename shapes (TASK-125-BUG-17)", () => {
  const files = [
    "skills/finalise/SKILL.md",
    "skills/develop-bug/SKILL.md",
    ...readdirSync(path.join(REPO_ROOT, "skills/develop-bug/references"))
      .filter((f) => f.endsWith(".md"))
      .map((f) => `skills/develop-bug/references/${f}`),
  ];
  const sites = [];
  for (const f of files) {
    const text = readFileSync(path.join(REPO_ROOT, f), "utf8");
    text.split("\n").forEach((line, n) => {
      if (!/(implementation|review)\.\*/.test(line)) return;
      if (!/\{bug-prefix\}|\$\{STEM\}/.test(line)) return;
      if (/^\s*#/.test(line)) return; // a comment may describe one shape per line
      sites.push({ file: f, line: n + 1, text: line });
    });
  }
  assert.ok(
    sites.length >= 4,
    `non-vacuity floor: expected ≥ 4 reader sites, found ${sites.length}`,
  );
  for (const s of sites) {
    const short =
      /(\{bug-prefix\}|\$\{STEM\})\.(implementation|review)\.\*/.test(s.text);
    const full =
      /(\{bug-prefix\}|\$\{STEM\})\.(\*|\{name\})\.(implementation|review)\.\*/.test(
        s.text,
      );
    // A reader that names one shape ON PURPOSE says so on the line, with the reason:
    // story/task reports never carry the full-stem shape, and reading it there
    // matched a co-located bug's report (TASK-125-BUG-19). The annotation is the
    // recorded judgement, the same shape as `--siblings-checked none`.
    if (/# short-shape-only: .{20,}/.test(s.text) && short && !full) continue;
    assert.ok(
      short && full,
      `${s.file}:${s.line} names one shape only: ${s.text.trim().slice(0, 140)}`,
    );
  }
});

// The readers above key on `{bug-prefix}`; the DEFINITION they key on lived in one file and
// said the opposite of every consumer (TASK-125-BUG-18). One definition, and the test reads it.
test("develop-bug defines {bug-prefix} ONCE, as the short id, and {bug-file-stem} as the full stem (TASK-125-BUG-18)", () => {
  const step0 = readFileSync(
    path.join(
      REPO_ROOT,
      "skills/develop-bug/references/develop-bug-step-0-resolve-bug.md",
    ),
    "utf8",
  );
  const defs = step0
    .split("\n")
    .filter((l) => /`\{bug-prefix\}` is the \*\*short id\*\*/.test(l));
  assert.equal(
    defs.length,
    1,
    "exactly one definition line for {bug-prefix}, naming the short id",
  );
  assert.match(
    defs[0],
    /`bug\.7`/,
    "the short example is bug.7, not bug.7.stale-token",
  );
  assert.match(defs[0], /bug_id/, "the definition is bug-doc.js's bug_id");
  const stem = step0
    .split("\n")
    .filter((l) =>
      /`\{bug-file-stem\}` is the \*\*full filename stem\*\*/.test(l),
    );
  assert.equal(
    stem.length,
    1,
    "exactly one definition line for {bug-file-stem}",
  );
  assert.match(stem[0], /bug_stem/);
  const bugSources = [
    "skills/develop-bug/SKILL.md",
    ...readdirSync(path.join(REPO_ROOT, "skills/develop-bug/references"))
      .filter((f) => f.endsWith(".md"))
      .map((f) => `skills/develop-bug/references/${f}`),
  ];
  for (const f of bugSources) {
    const t = readFileSync(path.join(REPO_ROOT, f), "utf8");
    assert.doesNotMatch(
      t,
      /`\{bug-prefix\}` \(the filename stem before `\.md`/,
      `${f} redefines {bug-prefix} as the full stem`,
    );
  }
  const step7 = readFileSync(
    path.join(
      REPO_ROOT,
      "skills/develop-bug/references/develop-bug-step-7-close-bug.md",
    ),
    "utf8",
  );
  assert.doesNotMatch(
    step7,
    /\(\.\/\{bug-prefix\}\.md\)/,
    "a link to the bug file must use {bug-file-stem}",
  );
  assert.match(step7, /\(\.\/\{bug-file-stem\}\.md\)/);
});

test("Step 2's bug-mode marker scopes the QA globs to the bug stem (TASK-125-BUG-9)", () => {
  const m = skill.match(
    /\*\*Bug mode \(`qa-reports`\):\*\*[\s\S]*?(?=\n\n\d+\. )/,
  );
  assert.ok(m, "qa-reports marker present");
  assert.match(
    m[0],
    /\$\{STEM\}\.qa\.\*\.md/,
    "QA report glob keyed on the stem",
  );
  assert.match(
    m[0],
    /\$\{STEM\}\.gate\.\*\.yml/,
    "gate glob keyed on the stem",
  );
  assert.match(m[0], /parent/i, "names the parent-directory hazard");
});

test("SKILL.md resolves the kind once and HALTs on a bug path without --bug", () => {
  assert.match(skill, /DOC_KIND=bug/, "the --bug flag sets DOC_KIND");
  assert.match(
    skill,
    /bug\\\.\[0-9\]\+\\\./,
    "the path check keys on the `.bug.{N}.` segment",
  );
  assert.match(
    skill,
    /echo "HALT: [^\n]*is a bug report — re-run as \/finalise --bug/,
    "a bug path without the flag HALTs and names the re-run",
  );
});

// task 360: the prose that described the old hint-and-continue path. The claim is bounded to these
// five phrases in these two files; another wording of the same idea is outside it.
const STALE_PHRASES = [
  "the hint is all the path check does",
  "continuing in $DOC_KIND mode as invoked",
  "run without the flag — continues as a TASK",
  "Document-kind block warns about",
  "prints a hint naming the mode",
];
const CLOSE_BUG = path.join(
  REPO_ROOT,
  "skills",
  "develop-bug",
  "references",
  "develop-bug-step-7-close-bug.md",
);
/** Leading `#` comment markers stripped and whitespace collapsed, so a wrapped sentence still matches. */
const stalePhrasesIn = (text) => {
  const flat = text.replace(/^[ \t]*#+[ \t]?/gm, "").replace(/\s+/g, " ");
  return STALE_PHRASES.filter((p) => flat.includes(p));
};

test("no finalise or develop-bug Step 7 prose describes hint-and-continue (task 360)", () => {
  for (const file of [SKILL, CLOSE_BUG]) {
    assert.deepEqual(
      stalePhrasesIn(readFileSync(file, "utf8")),
      [],
      path.relative(REPO_ROOT, file),
    );
  }
});

test("the hint-and-continue scan flags each of the five pre-change sentences (non-vacuity, task 360)", () => {
  const before = [
    "**`--bug` is opt-in, and the hint is all the path check does.** `/finalise <bug-file>` without the\nflag continues to do what it did before",
    '    echo "hint: $(basename "$DOC_FILE") is a bug report — run \\`/finalise --bug $DOC_FILE\\` for the fix-evidence DoD; continuing in $DOC_KIND mode as invoked"',
    "    # Anything else — a general bug `bug.{N}.{name}.md` run without the flag —\n    # continues as a TASK: that is the DoD every such run took before task.125,",
    "whose 7.2 wrote `accepted` — the unsupported path the Document-kind block warns about and 7.7 refuses",
    "`/finalise <bug-file>` without `--bug` runs the story/task DoD, prints a hint naming the mode, and would then try to write",
  ];
  assert.deepEqual(
    before.map((s) => stalePhrasesIn(s)),
    STALE_PHRASES.map((p) => [p]),
  );
});

// ── task.138 (obs #146): the residuals task.125's eleven gates never closed ──────────────

function fillBlock() {
  const needle = 'DOD_PATH="{dod-path';
  const at = skill.indexOf(needle);
  assert.ok(at > -1, "7.1's bug-mode fill block is present");
  const start = skill.lastIndexOf('DOC_KIND="{', at);
  const end = skill.indexOf("   ```", at);
  return skill
    .slice(start, end)
    .replace(/^ {3}/gm, "")
    .replace(/DOC_KIND="\{[^\n]*\}"/, 'DOC_KIND="${KIND_IN:-}"')
    .replace(/DOD_PATH="\{[^\n]*\}"/, 'DOD_PATH="${DOD:-}"');
}
const TEMPLATE_TEXT = readFileSync(
  path.join(REPO_ROOT, "skills/finalise/assets/bug-dod-template.md"),
  "utf8",
);
const countHeadings = (s) =>
  (s.match(/^## Verification Complete$/gm) || []).length;
const countStatus = (s) => (s.match(/^\*\*Final Status:\*\*/gm) || []).length;

for (const shell of SHELLS) {
  const runFill = (dod, kind) =>
    spawnSync(shell, ["-s", "--"], {
      input: fillBlock(),
      encoding: "utf8",
      cwd: CONSUMER_ROOT,
      env: { PATH: process.env.PATH, DOD: dod, KIND_IN: kind },
    });

  test(`[${shell}] 7.1 bug mode FILLS the template's block — one heading, one Final Status, and it reads ACCEPTED; a second run changes nothing (5c CR-2, obs #146)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-71-"));
    try {
      const dod = path.join(dir, "bug.14.dod.1.x.md");
      writeFileSync(dod, TEMPLATE_TEXT);
      assert.equal(
        countStatus(TEMPLATE_TEXT),
        1,
        "the template carries the placeholder line",
      );
      assert.doesNotMatch(
        TEMPLATE_TEXT,
        /\*\*Final Status:\*\* ✅ ACCEPTED/,
        "and it is a placeholder, not a verdict",
      );
      const r = runFill(dod, "bug");
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const once = readFileSync(dod, "utf8");
      assert.equal(countHeadings(once), 1);
      assert.equal(countStatus(once), 1);
      assert.match(once, /^\*\*Final Status:\*\* ✅ ACCEPTED$/m);
      assert.match(
        once,
        /^\*\*Completion Time:\*\* \d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/m,
        "the timestamp placeholder was filled too",
      );
      const r2 = runFill(dod, "bug");
      assert.equal(r2.status, 0, r2.stdout + r2.stderr);
      assert.equal(readFileSync(dod, "utf8"), once, "idempotent");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 7.1 fill block is inert for a story/task run — the append path is theirs`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-71-"));
    try {
      const dod = path.join(dir, "task.7.dod.1.x.md");
      writeFileSync(
        dod,
        "# running summary\n\n## Verification Complete\n\n**Final Status:** ✅ ACCEPTED\n",
      );
      const before = readFileSync(dod, "utf8");
      const r = runFill(dod, "task");
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(readFileSync(dod, "utf8"), before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 7.1 fill block refuses unbound inputs and a doubled file`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-71-"));
    try {
      const dod = path.join(dir, "bug.14.dod.1.x.md");
      writeFileSync(
        dod,
        TEMPLATE_TEXT +
          "\n## Verification Complete\n\n**Final Status:** ✅ ACCEPTED\n",
      );
      const r = runFill(dod, "bug");
      assert.equal(r.status, 1);
      assert.match(
        r.stdout + r.stderr,
        /exactly one ## Verification Complete heading and one \*\*Final Status:\*\* line/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test("7.6b's bug-mode pattern matches a FILLED DoD and not the template — the heading the template ships is not the state Step 7 writes (5c CR-1, obs #146)", () => {
  const m = skill.match(
    /FINAL_ASSERT_PATTERN='(\^\\\*\\\*Final Status:\\\*\\\* ✅ ACCEPTED)'/,
  );
  assert.ok(m, "7.6b's bug branch asserts the Final Status line");
  const re = new RegExp(m[1].replace(/\\\*/g, "\\*"), "m");
  assert.doesNotMatch(
    TEMPLATE_TEXT,
    re,
    "a template-only DoD must fail the pushed assertion",
  );
  assert.match(
    TEMPLATE_TEXT.replace(
      /\*\*Final Status:\*\* \{[^\n]*\}/,
      "**Final Status:** ✅ ACCEPTED",
    ),
    re,
  );
  assert.doesNotMatch(
    skill.slice(skill.indexOf('FINAL_ASSERT_PATH="$DOD_PATH"')),
    /FINAL_ASSERT_PATTERN='\^## Verification Complete'/,
    "the old heading assertion is gone",
  );
});

test("newest_numbered has ONE definition — the bundled helper — and SKILL.md defines it nowhere (gate 9 future, obs #146)", () => {
  assert.equal(
    (skill.match(/newest_numbered\(\) \{/g) || []).length,
    0,
    "no inline definition in SKILL.md",
  );
  const sources =
    skill.match(
      /source \.agents\/skills\/finalise\/references\/newest-numbered\.sh \|\| exit 1/g,
    ) || [];
  assert.ok(
    sources.length >= 3,
    `sourced in 6b, 7.6a and 7.6b — found ${sources.length}`,
  );
  const shared = readFileSync(
    path.join(REPO_ROOT, "shared/resources/newest-numbered.sh"),
    "utf8",
  );
  const bundled = readFileSync(
    path.join(REPO_ROOT, "skills/finalise/references/newest-numbered.sh"),
    "utf8",
  );
  // The bundler stamps one provenance line on the copy; everything else is the source.
  assert.equal(
    bundled.replace(/^# AUTO-GENERATED[^\n]*\n/m, ""),
    shared,
    "the bundled copy is the shared source (banner aside)",
  );
});

for (const shell of SHELLS) {
  test(`[${shell}] newest-numbered.sh picks .19 over .9 for dod, gate and implementation, and prints nothing for an empty series`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-nn-"));
    try {
      for (const [kind, ext] of [
        ["dod", "md"],
        ["gate", "yml"],
        ["implementation", "md"],
      ]) {
        writeFileSync(path.join(dir, `task.7.${kind}.9.a.${ext}`), "");
        writeFileSync(path.join(dir, `task.7.${kind}.19.b.${ext}`), "");
      }
      const script = `source .agents/skills/finalise/references/newest-numbered.sh || exit 1
for k in dod gate implementation; do printf '%s\\n' "$(newest_numbered "$DIR" "$k" -name "task.7.$k.*")"; done
printf 'EMPTY=[%s]\\n' "$(newest_numbered "$DIR" qa -name "task.7.qa.*")"`;
      const r = spawnSync(shell, ["-s", "--"], {
        input: script,
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
        env: { PATH: process.env.PATH, DIR: dir },
      });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      for (const kind of ["dod", "gate", "implementation"])
        assert.match(r.stdout, new RegExp(`task\\.7\\.${kind}\\.19\\.b\\.`));
      assert.match(r.stdout, /^EMPTY=\[\]$/m);
      assert.doesNotMatch(r.stderr, /no matches found/i);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

// ── task.152 (obs #148): the GAPS path — one fill helper, Step 8 in bug mode ─────────────

const FILL_HELPER = path.join(
  REPO_ROOT,
  "skills/finalise/references/fill-verification-complete.sh",
);
const GAPS_LINE = "**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED";
const ACCEPTED_LINE = "**Final Status:** ✅ ACCEPTED";
// A template-shaped DoD whose Step 5 Outcome carries two gap lines — what 8.1
// writes before it fills the verdict.
const withGaps = (gaps) =>
  TEMPLATE_TEXT.replace(
    /^\*\*Outcome:\*\* \{[^\n]*\}$/m,
    "**Outcome:**\n\n" + gaps.map((g) => `- [ ] ${g}`).join("\n"),
  );

for (const shell of SHELLS) {
  const runHelper = (dod, verdict) =>
    spawnSync(shell, [FILL_HELPER, dod, verdict], {
      encoding: "utf8",
      cwd: CONSUMER_ROOT,
      env: { PATH: process.env.PATH },
    });

  test(`[${shell}] the fill helper writes GAPS on the template, is idempotent, and refuses to overwrite it with ACCEPTED (task.152)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-fill-"));
    try {
      const dod = path.join(dir, "bug.14.dod.1.x.md");
      writeFileSync(dod, withGaps(["regression test missing", "CI red"]));
      const r = runHelper(dod, "gaps");
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const once = readFileSync(dod, "utf8");
      assert.equal(countHeadings(once), 1);
      assert.equal(countStatus(once), 1);
      assert.ok(once.split("\n").includes(GAPS_LINE), "the line reads GAPS");
      assert.ok(!once.includes(ACCEPTED_LINE), "and never ACCEPTED");
      const r2 = runHelper(dod, "gaps");
      assert.equal(r2.status, 0, r2.stdout + r2.stderr);
      assert.equal(readFileSync(dod, "utf8"), once, "idempotent");
      const r3 = runHelper(dod, "accepted");
      assert.equal(r3.status, 1, "a decided file is not re-decided");
      assert.match(r3.stdout + r3.stderr, /already reads ❌ GAPS/);
      assert.equal(readFileSync(dod, "utf8"), once, "and is left untouched");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] the fill helper refuses GAPS over ACCEPTED, an unknown verdict and an unbound path (task.152)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-fill-"));
    try {
      const dod = path.join(dir, "bug.14.dod.1.x.md");
      writeFileSync(dod, withGaps(["one gap"]));
      assert.equal(runHelper(dod, "accepted").status, 0);
      const accepted = readFileSync(dod, "utf8");
      const r = runHelper(dod, "gaps");
      assert.equal(r.status, 1);
      assert.match(r.stdout + r.stderr, /already reads ✅ ACCEPTED/);
      assert.equal(readFileSync(dod, "utf8"), accepted);
      const bad = runHelper(dod, "ACCEPTED");
      assert.equal(bad.status, 1);
      assert.match(
        bad.stdout + bad.stderr,
        /VERDICT must be accepted, gaps or count/,
      );
      const unbound = runHelper("{dod-path}", "gaps");
      assert.equal(unbound.status, 1);
      assert.match(unbound.stdout + unbound.stderr, /DOD_PATH must be bound/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

for (const shell of SHELLS) {
  const runHelper = (dod, verdict) =>
    spawnSync(shell, [FILL_HELPER, dod, verdict], {
      encoding: "utf8",
      cwd: CONSUMER_ROOT,
      env: { PATH: process.env.PATH },
    });

  test(`[${shell}] the helper refuses GAPS on a DoD with no gap line BEFORE writing, and \`count\` reports the gap list without writing (task.152 QA cycle 2, CR-1)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-fill-"));
    try {
      const dod = path.join(dir, "bug.14.dod.1.x.md");
      writeFileSync(dod, TEMPLATE_TEXT);
      const r = runHelper(dod, "gaps");
      assert.equal(r.status, 1);
      assert.match(
        r.stdout + r.stderr,
        /no '- \[ \]' gap line under Step 5 Outcome/,
      );
      assert.equal(
        readFileSync(dod, "utf8"),
        TEMPLATE_TEXT,
        "nothing was written",
      );
      const zero = runHelper(dod, "count");
      assert.equal(zero.status, 0, zero.stdout + zero.stderr);
      assert.equal(zero.stdout.trim(), "0");
      writeFileSync(dod, withGaps(["a", "b", "c"]));
      const before = readFileSync(dod, "utf8");
      const three = runHelper(dod, "count");
      assert.equal(three.stdout.trim(), "3");
      assert.equal(readFileSync(dod, "utf8"), before, "count writes nothing");
      // No Step 5 section at all is "could not look", not "no gaps" (CR-4, cycle 3),
      // and the reason goes to stderr (CR-1, cycle 3).
      const noStep5 = TEMPLATE_TEXT.replace(
        /^## Step 5: Acceptance Decision$/m,
        "## Step 5: Something Else",
      );
      writeFileSync(dod, noStep5);
      for (const v of ["count", "gaps"]) {
        const r5 = runHelper(dod, v);
        assert.equal(r5.status, 1, `${v} on a DoD with no Step 5`);
        assert.equal(
          r5.stdout,
          "",
          "nothing on stdout — a captured count must not swallow the reason",
        );
        assert.match(r5.stderr, /no '## Step 5: Acceptance Decision' section/);
      }
      // ACCEPTED does not need a gap list: its Outcome is prose.
      writeFileSync(dod, TEMPLATE_TEXT);
      assert.equal(runHelper(dod, "accepted").status, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test("the Verification Complete fill has ONE definition — the bundled helper — called from 7.1 (accepted) and 8.1 (gaps) (task.152, obs #148)", () => {
  assert.doesNotMatch(
    skill,
    /s\/\^\\\*\\\*Final Status/,
    "no inline Final Status sed left in SKILL.md",
  );
  const call = (v) =>
    new RegExp(
      `bash \\.agents/skills/finalise/references/fill-verification-complete\\.sh "\\$DOD_PATH" ${v} \\|\\| exit 1`,
      "g",
    );
  assert.equal(
    (skill.match(call("accepted")) || []).length,
    1,
    "7.1 calls it once",
  );
  assert.equal(
    (skill.match(call("gaps")) || []).length,
    1,
    "8.1 calls it once",
  );
  // The bug-mode gap count has one definition — the helper's `count` — used at
  // 8.3 and 8.5 (task.152 QA cycle 3, CR-6).
  const counts =
    skill.match(
      /\$\(bash \.agents\/skills\/finalise\/references\/fill-verification-complete\.sh "\$DOD_PATH" count\) \|\| exit 1/g,
    ) || [];
  assert.equal(
    counts.length,
    2,
    "8.3 and 8.5 both take the count from the helper",
  );
  const gapsAt = skill.search(call("gaps"));
  assert.ok(
    gapsAt > skill.indexOf("### Step 8: Report Gaps") &&
      gapsAt < skill.indexOf("### Step 8a:"),
    "the gaps call sits in Step 8",
  );
  const shared = readFileSync(
    path.join(REPO_ROOT, "shared/resources/fill-verification-complete.sh"),
    "utf8",
  );
  assert.equal(
    readFileSync(FILL_HELPER, "utf8").replace(/^# AUTO-GENERATED[^\n]*\n/m, ""),
    shared,
    "the bundled copy is the shared source (banner aside)",
  );
});

// 8.5: extracted from the DOC_KIND binding to the fence end, placeholders fed
// through env. The block calls the real bundled stakeholder-summary-cli.js
// through the consumer root, so the lead is rendered, not stubbed.
function gapsCommentBlock() {
  const needle = 'DOC_FILE="{story-or-task-file}"';
  const at = skill.indexOf(needle);
  assert.ok(at > -1, "8.5's block is present");
  const start = skill.lastIndexOf('DOC_KIND="{', at);
  assert.ok(
    start > skill.indexOf("### Step 8: Report Gaps"),
    "8.5 binds DOC_KIND",
  );
  const end = skill.indexOf("   ```", at);
  return (
    skill
      .slice(start, end)
      .replace(/^ {3}/gm, "")
      .replace(/DOC_KIND="\{[^\n]*\}"/, 'DOC_KIND="${KIND_IN:-}"')
      .replace(/DOC_FILE="\{[^\n]*\}"/, 'DOC_FILE="${DOCF:-}"')
      .replace(/DOD_PATH="\{[^\n]*\}"/, 'DOD_PATH="${DOD:-}"') +
    '\nprintf "GAP_COUNT=%s\\n" "$GAP_COUNT"\nprintf "%s\\n" "$PR_COMMENT_BODY"\n'
  );
}

for (const shell of SHELLS) {
  const run85 = (env) =>
    spawnSync(shell, ["-s", "--"], {
      input: gapsCommentBlock(),
      encoding: "utf8",
      cwd: CONSUMER_ROOT,
      env: { PATH: process.env.PATH, ...env },
    });

  test(`[${shell}] 8.5 in bug mode builds the comment from the DoD file's Step 5 — GAP_COUNT is the gap lines (task.152)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-85-"));
    try {
      const dod = path.join(dir, "bug.14.dod.1.x.md");
      writeFileSync(
        dod,
        withGaps(["regression test missing", "CI red on lint"]),
      );
      const fill = spawnSync(shell, [FILL_HELPER, dod, "gaps"], {
        encoding: "utf8",
        cwd: CONSUMER_ROOT,
        env: { PATH: process.env.PATH },
      });
      assert.equal(fill.status, 0, fill.stdout + fill.stderr);
      // The bug report has no gap section — 8.4 is skipped in bug mode.
      const bugDoc = path.join(dir, "bug.14.x.md");
      writeFileSync(bugDoc, "# Bug 14\n\n## Status History\n");
      const r = run85({ KIND_IN: "bug", DOD: dod, DOCF: bugDoc });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /^GAP_COUNT=2$/m);
      assert.match(r.stdout, /- \[ \] regression test missing/);
      assert.match(r.stdout, /- \[ \] CI red on lint/);
      assert.doesNotMatch(
        r.stdout,
        /## Verification Complete/,
        "bounded at the next ## — Verification Complete is not pasted in",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // The gap section in Step 8.4's shape (task 222): gaps under `### Missing Criteria:`,
  // actions under `### Next Steps:`.
  test(`[${shell}] 8.5 for a story/task still reads the document body, bounded at the next ## (task.152)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-85-"));
    try {
      const doc = path.join(dir, "task.7.x.md");
      writeFileSync(
        doc,
        "# Task 7\n\n## Definition of Done - Gaps Identified\n\n### Missing Criteria:\n\n1. **Acceptance Criteria:**\n   - [ ] one\n   - [ ] two\n   - ⚠️ three\n\n### Next Steps:\n\n- [ ] close one\n\n## Progress Tracking\n\n- [ ] not a gap\n",
      );
      const r = run85({ KIND_IN: "task", DOCF: doc, DOD: "" });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /^GAP_COUNT=3$/m);
      assert.doesNotMatch(r.stdout, /not a gap/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // task 222 (obs #24): the lead counted Next Steps boxes as gaps — task.213's two gaps read
  // "(4 of them)". The rendered lead now states the Missing Criteria count.
  test(`[${shell}] 8.5's lead for a two-gap report with two Next Steps reads "(2 of them)" (task 222)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-85-"));
    try {
      const doc = path.join(dir, "task.7.x.md");
      writeFileSync(
        doc,
        "# Task 7\n\n## Definition of Done - Gaps Identified\n\n### Missing Criteria:\n\n1. **Acceptance Criteria:**\n   - [ ] AC8 re-measured on the PR head\n\n2. **Documentation:**\n   - [ ] CHANGELOG entry\n\n### Next Steps:\n\n- [ ] Re-measure AC8\n- [ ] Add the CHANGELOG entry\n\n## Change Log\n",
      );
      const r = run85({ KIND_IN: "task", DOCF: doc, DOD: "" });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /^GAP_COUNT=2$/m);
      assert.match(r.stdout, /\(2 of them\)/);
      assert.doesNotMatch(r.stdout, /\(4 of them\)/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // QA-222-11: the body and the lead read one section. A re-run retitles the earlier gaps
  // section; a prefix-matched body posted its items under the current ones while the lead
  // counted only the current section.
  test(`[${shell}] 8.5 on a re-run posts only the current gaps section, and its lead counts that section (task 222)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-85-"));
    try {
      const doc = path.join(dir, "task.7.x.md");
      writeFileSync(
        doc,
        "# Task 7\n\n## Definition of Done - Gaps Identified — run 1 (historical, superseded)\n\n### Missing Criteria:\n\n- [x] historical gap one\n- [x] historical gap two\n\n## Definition of Done - Gaps Identified\n\n### Missing Criteria:\n\n- [ ] current gap\n\n### Next Steps:\n\n- [ ] close it\n\n## Change Log\n",
      );
      const r = run85({ KIND_IN: "task", DOCF: doc, DOD: "" });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /^GAP_COUNT=1$/m);
      assert.match(r.stdout, /current gap/);
      assert.doesNotMatch(r.stdout, /historical gap/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 8.5 for a story/task refuses a gap section with no Missing Criteria item (task 222)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-85-"));
    try {
      const doc = path.join(dir, "task.7.x.md");
      writeFileSync(
        doc,
        "# Task 7\n\n## Definition of Done - Gaps Identified\n\n- [ ] one\n\n## Change Log\n",
      );
      const r = run85({ KIND_IN: "task", DOCF: doc, DOD: "" });
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stderr, /no '### Missing Criteria'/);
      assert.doesNotMatch(
        r.stdout,
        /^GAP_COUNT=/m,
        "nothing was built for posting",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 8.5 in bug mode refuses a DoD whose Step 5 carries no gap line — the non-empty check alone cannot see it (task.152 QA cycle 1, CR-2)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-85-"));
    try {
      const dod = path.join(dir, "bug.14.dod.1.x.md");
      // A GAPS-decided DoD with no gap line — the helper now refuses to make
      // one (CR-1, cycle 2), so it is written directly: 8.5 is the backstop for
      // a DoD edited after 8.1. Step 5 still carries Decision / QA record / CI
      // rollup, so it is not empty.
      writeFileSync(
        dod,
        TEMPLATE_TEXT.replace(/^\*\*Final Status:\*\* \{[^\n]*\}$/m, GAPS_LINE),
      );
      const r = run85({ KIND_IN: "bug", DOD: dod, DOCF: "" });
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(
        r.stdout + r.stderr,
        /no '- \[ \]' gap line under Step 5 Outcome/,
      );
      assert.doesNotMatch(
        r.stdout,
        /^GAP_COUNT=/m,
        "nothing was built for posting",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] 8.5 refuses an unbound DOC_KIND, and a bug run with an unbound DoD path (task.152)`, () => {
    const r = run85({ KIND_IN: "" });
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, /DOC_KIND must be bound/);
    const r2 = run85({ KIND_IN: "bug", DOD: "" });
    assert.equal(r2.status, 1);
    assert.match(r2.stdout + r2.stderr, /DOD_PATH must be bound/);
  });
}

// 8.3's bug-mode Status History call: every value it writes is bound in the
// block and refused while a placeholder survives (task.152 QA cycle 1, CR-5).
function statusHistoryBlock() {
  const needle = 'BUG_STATUS="{';
  // Searched from Step 8's heading: Step 7.3's block also binds BUG_STATUS (task.365).
  const at = skill.indexOf(needle, skill.indexOf("### Step 8: Report Gaps"));
  assert.ok(at > -1, "8.3's bug-mode block is in Step 8");
  const start = skill.lastIndexOf('DOC_FILE="{', at);
  const end = skill.indexOf("   ```", at);
  return skill
    .slice(start, end)
    .replace(/^ {3}/gm, "")
    .replace(/DOC_FILE="\{[^\n]*\}"/, 'DOC_FILE="${DOCF-}"')
    .replace(/BUG_STATUS="\{[^\n]*\}"/, 'BUG_STATUS="${ST-}"')
    .replace(/DOD_PATH="\{[^\n]*\}"/, 'DOD_PATH="${DOD-}"');
}

for (const shell of SHELLS) {
  test(`[${shell}] 8.3 bug mode writes a Title Case Status History row whose gap count and DoD name are DERIVED from the DoD file, and refuses any unbound input (task.152 QA cycles 1–2, CR-5 / CR-1)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-83-"));
    try {
      const bug = path.join(dir, "bug.14.x.md");
      writeFileSync(
        bug,
        "# Bug 14\n\n## Status History\n\n| Date | Status | Changed By | Notes |\n| --- | --- | --- | --- |\n| 2026-09-20 | New | qa | filed |\n",
      );
      const dod = path.join(dir, "bug.14.dod.3.x.md");
      writeFileSync(dod, withGaps(["one", "two"]));
      const run = (env) =>
        spawnSync(shell, ["-s", "--"], {
          input: statusHistoryBlock(),
          encoding: "utf8",
          cwd: CONSUMER_ROOT,
          env: { PATH: process.env.PATH, ...env },
        });
      const good = { DOCF: bug, ST: "in-progress", DOD: dod };
      const ok = run(good);
      assert.equal(ok.status, 0, ok.stdout + ok.stderr);
      assert.equal(JSON.parse(ok.stdout).reason, "updated");
      assert.match(
        readFileSync(bug, "utf8"),
        /\| In Progress \| finalise \| DoD incomplete — 2 gap\(s\) — bug\.14\.dod\.3\.x\.md \|/,
        "count and name come from the DoD file, not from the caller",
      );
      // An unreadable DoD: the helper's reason reaches the terminal, not the
      // captured count (CR-1, cycle 3).
      const gone = run({ ...good, DOD: path.join(dir, "absent.dod.md") });
      assert.equal(gone.status, 1);
      assert.match(gone.stderr, /is not readable/);
      // A DoD whose Step 5 has no gap line: 8.3 refuses 0 rather than writing
      // "0 gap(s)" (CR-4, cycle 3).
      const empty = path.join(dir, "bug.14.dod.4.x.md");
      writeFileSync(empty, TEMPLATE_TEXT);
      const zero = run({ ...good, DOD: empty });
      assert.equal(zero.status, 1);
      assert.match(zero.stdout + zero.stderr, /carries no gap line/);
      for (const missing of Object.keys(good)) {
        const unbound = run({ ...good, [missing]: "{still a placeholder}" });
        assert.equal(unbound.status, 1, `${missing} placeholder must halt`);
        assert.match(unbound.stdout, /must be bound in this block/);
        assert.equal(
          run({ ...good, [missing]: "" }).status,
          1,
          `${missing} empty must halt`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

// task.365: every bash block in SKILL.md is its own shell, so a block that reads $DOC_FILE without
// setting it reads an empty variable. Two did: the PRIOR_DOD count (silent: it answered 0 whatever the
// document held, so the reopened-work rule never applied) and the Step 7.3 Status History call (loud:
// the engine exited 2). The POPULATION is every fenced bash/sh block — fences may be indented, as they
// are inside a numbered list — whose text reads `$DOC_FILE` or `${DOC_FILE`; BOUND means a line of the
// same block starts with `DOC_FILE=`. The population is measured from the file, never listed by hand.
function fencedShellBlocks(text) {
  const blocks = [];
  let open = null;
  text.split("\n").forEach((line, i) => {
    const fence = line.match(/^\s*```(\w*)\s*$/);
    if (!fence) {
      if (open) open.lines.push(line);
      return;
    }
    if (open) {
      blocks.push(open);
      open = null;
    } else {
      open = { lang: fence[1], line: i + 1, lines: [] };
    }
  });
  return blocks.filter((b) => b.lang === "bash" || b.lang === "sh");
}

test("every bash block in finalise/SKILL.md that reads $DOC_FILE sets it first (task.365)", () => {
  const readers = fencedShellBlocks(skill).filter((b) =>
    /\$\{?DOC_FILE/.test(b.lines.join("\n")),
  );
  // Non-vacuity: a change to the fences, or to this parser, must not make the test pass on nothing.
  assert.ok(
    readers.length > 0,
    "found no bash block that reads $DOC_FILE — the fence parser or the document changed",
  );
  // BOUND is stricter than "a DOC_FILE= line exists" (QA cycle 1, T365-QA-2): the line must take a
  // `{placeholder}` value, because `DOC_FILE="$DOC_FILE"` binds nothing in a fresh shell, and it must
  // come before the first line that reads the variable, because a binding after the read is too late.
  const isBinding = (l) => /^\s*DOC_FILE=["']?\{/.test(l);
  const readsDocFile = (l) => /\$\{?DOC_FILE/.test(l);
  const unbound = readers
    .filter((b) => {
      const bind = b.lines.findIndex(isBinding);
      const read = b.lines.findIndex((l) => readsDocFile(l) && !isBinding(l));
      return bind === -1 || bind > read;
    })
    .map((b) => `the block opened at SKILL.md:${b.line}`);
  assert.deepEqual(
    unbound,
    [],
    `each of these reads $DOC_FILE and never sets it (a block is its own shell): ${unbound.join("; ")}`,
  );
});

// The two blocks task.365 binds are EXECUTED, each run under every shell in SHELLS, placeholders fed
// through env, as 8.3's block above is.
function blockAround(needle) {
  const at = skill.indexOf(needle);
  assert.ok(at > -1, `the block holding ${needle} is present`);
  // One needle, one block: a second occurrence would silently test the wrong block (CR-3).
  assert.equal(
    skill.indexOf(needle, at + 1),
    -1,
    `${needle} occurs more than once in SKILL.md`,
  );
  const open = skill.lastIndexOf("```bash", at);
  const start = skill.indexOf("\n", open) + 1;
  const end = skill.indexOf("```", at);
  assert.ok(open > -1 && end > at, `${needle} sits inside a fenced bash block`);
  return skill
    .slice(start, end)
    .replace(/^ {3}/gm, "")
    .replace(/DOC_FILE="\{[^\n]*\}"/, 'DOC_FILE="${DOCF-}"')
    .replace(/BUG_STATUS="\{[^\n]*\}"/, 'BUG_STATUS="${ST-}"')
    .replace(/DOD_NAME="\{[^\n]*\}"/, 'DOD_NAME="${DODN-}"');
}

for (const shell of SHELLS) {
  const runBlock = (block, env) =>
    spawnSync(shell, ["-s", "--"], {
      input: block,
      encoding: "utf8",
      cwd: CONSUMER_ROOT,
      env: { PATH: process.env.PATH, ...env },
    });

  test(`[${shell}] the PRIOR_DOD count block prints one number for a bound document, and HALTs on a placeholder, an empty value or an unreadable file (task.365)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-priordod-"));
    try {
      const block = blockAround("PRIOR_DOD=$(");
      const doc = (name, body) => {
        const p = path.join(dir, name);
        writeFileSync(p, body);
        return p;
      };
      const none = doc("task.7.none.md", "# Task 7\n\n## Notes\n");
      const one = doc(
        "task.7.one.md",
        "# Task 7\n\n## Definition of Done - PASSED ✅\n\nbody\n",
      );
      const two = doc(
        "task.7.two.md",
        "# Task 7\n\n## Definition of Done - PASSED ✅\n\n## Definition of Done — run 2 ✅\n",
      );
      for (const [file, want] of [
        [none, "0"],
        [one, "1"],
        [two, "2"],
      ]) {
        const r = runBlock(block, { DOCF: file });
        assert.equal(r.status, 0, r.stdout + r.stderr);
        // ONE line, one number: `grep -c … || echo 0` printed `0` twice on no match.
        assert.equal(
          r.stdout.trim(),
          `PRIOR_DOD=${want}`,
          `${path.basename(file)} → ${JSON.stringify(r.stdout)}`,
        );
      }
      for (const bad of ["{still a placeholder}", ""]) {
        const r = runBlock(block, { DOCF: bad });
        assert.equal(r.status, 1, `DOC_FILE=${JSON.stringify(bad)} must halt`);
        assert.match(r.stdout, /DOC_FILE must be bound in this block/);
        assert.doesNotMatch(r.stdout, /^PRIOR_DOD=/m);
      }
      const gone = runBlock(block, { DOCF: path.join(dir, "absent.md") });
      assert.equal(gone.status, 1);
      assert.match(gone.stdout, /HALT: cannot read /);
      assert.doesNotMatch(gone.stdout, /^PRIOR_DOD=/m);
      // T365-QA-3: a directory is readable (`-r`) and grep -c on it exits 2 with no count, which
      // `|| true` once turned into `PRIOR_DOD=0` at exit 0. It must HALT and print no count.
      const asDir = runBlock(block, { DOCF: dir });
      assert.equal(asDir.status, 1, `a directory must halt: ${asDir.stdout}`);
      assert.match(asDir.stdout, /HALT: (cannot|could not) read /);
      assert.doesNotMatch(asDir.stdout, /^PRIOR_DOD=/m);
      // The status check on its own: a readable regular file whose grep fails (a stub that exits 2)
      // must HALT, not print a count. No file-type guard can see this case.
      const stub = path.join(dir, "stub-bin");
      mkdirSync(stub);
      writeFileSync(path.join(stub, "grep"), "#!/bin/sh\nexit 2\n");
      chmodSync(path.join(stub, "grep"), 0o755);
      const broken = runBlock(block, {
        DOCF: one,
        PATH: `${stub}:${process.env.PATH}`,
      });
      assert.equal(
        broken.status,
        1,
        `a failing grep must halt: ${broken.stdout}`,
      );
      assert.match(broken.stdout, /HALT: could not read .*grep status 2/);
      assert.doesNotMatch(broken.stdout, /^PRIOR_DOD=/m);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`[${shell}] the Step 7.3 Status History block writes its row when bound, and HALTs on a placeholder or an empty value with the bug report unchanged (task.365)`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "finalise-73-"));
    try {
      const block = blockAround('--notes "DoD verified');
      const bug = path.join(dir, "bug.14.x.md");
      const original =
        "# Bug 14\n\n## Status History\n\n| Date | Status | Changed By | Notes |\n| --- | --- | --- | --- |\n| 2026-09-20 | New | qa | filed |\n";
      writeFileSync(bug, original);
      const good = {
        DOCF: bug,
        ST: "in-progress",
        DODN: "bug.14.dod.3.x.md",
      };
      for (const missing of Object.keys(good)) {
        for (const bad of ["{still a placeholder}", ""]) {
          const r = runBlock(block, { ...good, [missing]: bad });
          assert.equal(
            r.status,
            1,
            `${missing}=${JSON.stringify(bad)} must halt: ${r.stdout}${r.stderr}`,
          );
          assert.match(r.stdout, /must be bound in this block/);
          assert.equal(
            readFileSync(bug, "utf8"),
            original,
            `${missing}=${JSON.stringify(bad)} must change nothing`,
          );
        }
      }
      const ok = runBlock(block, good);
      assert.equal(ok.status, 0, ok.stdout + ok.stderr);
      assert.match(
        readFileSync(bug, "utf8"),
        /\| In Progress \| finalise \| DoD verified — bug\.14\.dod\.3\.x\.md \|/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}
