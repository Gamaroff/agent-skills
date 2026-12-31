/**
 * Tests for check-ci-skip.mjs beside this file (agent-skills task.324): every row of task.324 § 8's
 * guard table, plus the two self-checks of § 8 "Guard self-checks".
 *
 * Each case builds a REAL temporary git repository (the files are `git add`ed, so `git ls-files` sees
 * them), copies this directory's classify-changes.sh into it as the consumer would, and runs the
 * guard's CLI against it. What is asserted is the exit code and the rules named in the output.
 */
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

// CHECK_CI_SKIP_GUARD points the suite at a mutated copy (task.324 § 8 mutation tests).
const GUARD =
  process.env.CHECK_CI_SKIP_GUARD || path.join(__dirname, "check-ci-skip.mjs");
const CLASSIFIER = fs.readFileSync(
  path.join(__dirname, "classify-changes.sh"),
  "utf8",
);
const SNIPPET = fs.readFileSync(
  path.join(__dirname, "changes-job.yml"),
  "utf8",
);

const tmpDirs = [];
test.after(() => {
  for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true });
});

// ── Workflow builders ─────────────────────────────────────────────────────────────────────────

const GATE = "needs.changes.outputs.code == 'true'";
const ON = "on:\n  pull_request:\n  push:\n    branches: [main, develop]\n";

/** One job's text. `needs` is a list or a scalar; `cond` is the `if:` or null. */
function job(id, { needs = "changes", cond = GATE } = {}) {
  const n = Array.isArray(needs) ? `[${needs.join(", ")}]` : needs;
  return [
    `  ${id}:`,
    ...(needs === null ? [] : [`    needs: ${n}`]),
    ...(cond === null ? [] : [`    if: ${cond}`]),
    "    runs-on: ubuntu-latest",
    "    steps:",
    `      - run: echo ${id}`,
    "",
  ].join("\n");
}

/** The aggregate: `needs` it lists, `reads` the results its step reads, `cond` its `if:`. */
function aggregate({ needs, reads = needs, cond = "always()" }) {
  return [
    "  ci-ok:",
    `    needs: [${needs.join(", ")}]`,
    ...(cond === null ? [] : [`    if: ${cond}`]),
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - run: |",
    `          echo "${reads.map((r) => `\${{ needs.${r}.result }}`).join(":")}"`,
    "",
  ].join("\n");
}

/** A whole workflow: `on`, the changes job (with `env` lines), `heavy` jobs, the aggregate. */
function wf({ on = ON, env = "", heavy = [job("tests")], agg } = {}) {
  const ids = heavy.map((h) => /^ {2}([\w-]+):/.exec(h)[1]);
  return [
    on.trimEnd(),
    "jobs:",
    "  changes:",
    "    runs-on: ubuntu-latest",
    "    outputs:",
    "      code: ${{ steps.filter.outputs.code }}",
    "    steps:",
    "      - id: filter",
    "        env:",
    "          CI_WORKFLOW_PATH: .github/workflows/ci.yml",
    ...(env ? [env.trimEnd()] : []),
    "        run: bash scripts/ci/classify-changes.sh",
    ...heavy.map((h) => h.trimEnd()),
    aggregate(agg ?? { needs: ["changes", ...ids] }).trimEnd(),
    "",
  ].join("\n");
}

// ── The repository and the run ───────────────────────────────────────────────────────────────

const BASE_FILES = () => ({
  ".github/workflows/ci.yml": wf(),
  "scripts/ci/classify-changes.sh": CLASSIFIER,
  "tests/a.test.js": "// reads nothing that is docs\n",
  "docs/guide.md": "# guide\n",
  "src/a.js": "export {};\n",
});

/** Builds a repository from the base files and `files` (null deletes one), then runs the guard. */
function run(files = {}, args = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-ci-skip-"));
  tmpDirs.push(dir);
  const all = { ...BASE_FILES(), ...files };
  for (const [f, body] of Object.entries(all)) {
    if (body === null) continue;
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), body);
  }
  for (const a of [
    ["init", "-q"],
    ["add", "-A"],
  ]) {
    const g = spawnSync("git", a, {
      cwd: dir,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    assert.equal(g.status, 0, g.stderr);
  }
  const r = spawnSync(
    process.execPath,
    [GUARD, "--workflow", ".github/workflows/ci.yml", "--root", dir, ...args],
    { encoding: "utf8" },
  );
  const rules = [
    ...new Set(
      [...r.stdout.matchAll(/^rule (\d) /gm)].map((m) => Number(m[1])),
    ),
  ].sort();
  return { status: r.status, out: r.stdout + r.stderr, rules, dir };
}

/** Asserts exit 1 with exactly `rule` firing, and every `named` substring in the output. */
function fails(r, rule, ...named) {
  assert.equal(r.status, 1, r.out);
  assert.deepEqual(r.rules, [rule], r.out);
  for (const n of named)
    assert.ok(r.out.includes(n), `expected '${n}' in:\n${r.out}`);
}

function passes(r) {
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /ok: every rule passed/);
}

function unreadable(r, ...named) {
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /^cannot read: /m);
  for (const n of named) assert.match(r.out, n);
}

// ── Pass ─────────────────────────────────────────────────────────────────────────────────────

test("the shipped snippet passes", () => {
  passes(run({ ".github/workflows/ci.yml": SNIPPET }));
});

test("a clean repository passes, and the summary counts the jobs", () => {
  const r = run();
  passes(r);
  assert.match(
    r.out,
    /read 1 workflow: 3 jobs, 0 light, 1 heavy, aggregate ci-ok/,
  );
});

test("needs as a block list and an if: wrapped in ${{ }} still read as gated", () => {
  const heavy = [
    [
      "  tests:",
      "    needs:",
      "      - changes",
      `    if: \${{ ${GATE} }}`,
      "    runs-on: ubuntu-latest",
      "    steps:",
      "      - run: echo '# not a comment'",
      "",
    ].join("\n"),
  ];
  passes(run({ ".github/workflows/ci.yml": wf({ heavy }) }));
});

test("the push-or-gate form is accepted", () => {
  const heavy = [
    job("tests", { cond: `github.event_name == 'push' || ${GATE}` }),
  ];
  passes(run({ ".github/workflows/ci.yml": wf({ heavy }) }));
});

// ── Rule 1 ───────────────────────────────────────────────────────────────────────────────────

for (const [name, cond] of [
  ["no if:", null],
  ["if: always()", "always()"],
  ["a near miss (!= 'false')", "needs.changes.outputs.code != 'false'"],
]) {
  test(`rule 1: a heavy job with ${name} fails, and is named`, () => {
    const heavy = [job("tests"), job("build", { cond })];
    fails(run({ ".github/workflows/ci.yml": wf({ heavy }) }), 1, "job 'build'");
  });
}

test("rule 1: a heavy job with the gate but no needs: changes fails", () => {
  const heavy = [job("tests"), job("build", { needs: null })];
  fails(
    run({ ".github/workflows/ci.yml": wf({ heavy }) }),
    1,
    "job 'build'",
    "does not need changes",
  );
});

test("rule 1: an ungated job on the light list passes", () => {
  const heavy = [job("tests"), job("lint", { needs: null, cond: null })];
  const agg = { needs: ["changes", "tests"] };
  passes(
    run({ ".github/workflows/ci.yml": wf({ heavy, agg }) }, [
      "--light",
      "lint",
    ]),
  );
});

test("rule 1: a job that needs a gated job, with no if:, is gated through it", () => {
  const heavy = [job("tests"), job("e2e", { needs: "tests", cond: null })];
  passes(run({ ".github/workflows/ci.yml": wf({ heavy }) }));
});

test("rule 1: the same job with if: always() is not gated", () => {
  const heavy = [
    job("tests"),
    job("e2e", { needs: "tests", cond: "always()" }),
  ];
  fails(run({ ".github/workflows/ci.yml": wf({ heavy }) }), 1, "job 'e2e'");
});

// ── Rule 2 ───────────────────────────────────────────────────────────────────────────────────

const TWO = [job("tests"), job("build")];
for (const [name, agg, named] of [
  [
    "without one heavy job",
    { needs: ["changes", "tests"] },
    "does not need 'build'",
  ],
  ["without changes", { needs: ["tests", "build"] }, "does not need 'changes'"],
  [
    "without if: always()",
    { needs: ["changes", "tests", "build"], cond: null },
    "lacks if: always()",
  ],
  [
    "with a heavy job whose result no step reads",
    { needs: ["changes", "tests", "build"], reads: ["changes", "tests"] },
    "no step reads needs.build.result",
  ],
]) {
  test(`rule 2: the aggregate ${name} fails`, () => {
    fails(
      run({ ".github/workflows/ci.yml": wf({ heavy: TWO, agg }) }),
      2,
      named,
    );
  });
}

// ── Rule 3 ───────────────────────────────────────────────────────────────────────────────────

const ON_CASES = [
  ["on: [push, pull_request]", "on: [push, pull_request]\n", "has no branches"],
  [
    "push: with no branches",
    "on:\n  pull_request:\n  push:\n",
    "has no branches",
  ],
  [
    "push on feature/**",
    "on:\n  push:\n    branches: [main, 'feature/**']\n",
    "'feature/**'",
  ],
  ["push on **", "on:\n  push:\n    branches: ['**']\n", "'**'"],
  [
    "push with branches-ignore",
    "on:\n  push:\n    branches-ignore: [wip]\n",
    "branches-ignore",
  ],
];

for (const [name, on, named] of ON_CASES) {
  test(`rule 3: ${name} fails`, () => {
    fails(run({ ".github/workflows/ci.yml": wf({ on }) }), 3, named);
  });
}

/** A second, minimal workflow file. */
const other = (on) =>
  `${on.trimEnd()}\njobs:\n  x:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo x\n`;

test("rule 3: the same trigger in a second workflow file fails, and names the file", () => {
  const r = run({
    ".github/workflows/nightly.yml": other("on: [push, pull_request]"),
  });
  fails(r, 3, ".github/workflows/nightly.yml");
});

test("rule 3: a push-only workflow on feature/** beside a pull-request one fails, and is named", () => {
  const r = run({
    ".github/workflows/push.yml": other(
      "on:\n  push:\n    branches: ['feature/**']",
    ),
  });
  fails(r, 3, ".github/workflows/push.yml", "'feature/**'");
});

test("rule 3: a push limited to tags passes", () => {
  passes(
    run({
      ".github/workflows/release.yml": other("on:\n  push:\n    tags: ['v*']"),
    }),
  );
});

test("rule 3: a workflow on the exempt list passes", () => {
  const files = { ".github/workflows/release.yml": other("on: [push]") };
  fails(run(files), 3, "release.yml");
  passes(run(files, ["--exempt", "release.yml"]));
});

// ── Rule 4 ───────────────────────────────────────────────────────────────────────────────────

test("rule 4: DOCS_PATTERNS='*' with CODE_PATTERNS empty makes tests and scripts docs", () => {
  const env = '          DOCS_PATTERNS: "*"\n          CODE_PATTERNS: ""\n';
  fails(
    run({ ".github/workflows/ci.yml": wf({ env }) }),
    4,
    "tests/a.test.js reads as docs",
    "scripts/ci/classify-changes.sh reads as docs",
    ".github/workflows/ci.yml reads as docs",
  );
});

// The classifier step inherits the workflow-level env:, so the guard must read it too (TASK-324-QA-1).
const rootEnv = (lines) => wf().replace("\njobs:\n", `\nenv:\n${lines}jobs:\n`);

test("rule 4: the same patterns in the workflow-level env: fail too", () => {
  fails(
    run({ [WF]: rootEnv('  DOCS_PATTERNS: "*"\n  CODE_PATTERNS: ""\n') }),
    4,
    "tests/a.test.js reads as docs",
    ".github/workflows/ci.yml reads as docs",
  );
});

test("rule 4: a step-level DOCS_PATTERNS overrides the workflow-level one; CODE_PATTERNS still inherits", () => {
  const text = rootEnv('  DOCS_PATTERNS: "*"\n  CODE_PATTERNS: ""\n').replace(
    "          CI_WORKFLOW_PATH:",
    '          DOCS_PATTERNS: "*.md docs/*"\n          CI_WORKFLOW_PATH:',
  );
  passes(run({ [WF]: text }));
});

test("rule 4: a workflow-level env: without either variable changes nothing", () => {
  passes(run({ [WF]: rootEnv("  NODE_ENV: test\n") }));
});

// Only the classifier step's own chain counts: a sibling step's env is not what the classifier
// sees, and job then step override in order (TASK-324-QA-3, TASK-324-QA-6).
const BAD = '  DOCS_PATTERNS: "*"\n  CODE_PATTERNS: ""\n';
const withSibling = (text, body) =>
  text.replace(
    "    steps:\n      - id: filter",
    `    steps:\n${body}      - id: filter`,
  );
const withJobEnv = (text, lines) =>
  text.replace(
    "    steps:\n      - id: filter",
    `    env:\n${lines}    steps:\n      - id: filter`,
  );
const withStepEnv = (text, lines) =>
  text.replace(
    "          CI_WORKFLOW_PATH:",
    `${lines}          CI_WORKFLOW_PATH:`,
  );
const SIBLING_DOCS =
  '      - name: show\n        env:\n          DOCS_PATTERNS: "docs/*"\n        run: echo hi\n';

test("rule 4: a sibling step's DOCS_PATTERNS does not stand in for the classifier's", () => {
  fails(
    run({ [WF]: withSibling(rootEnv(BAD), SIBLING_DOCS) }),
    4,
    "tests/a.test.js reads as docs",
  );
});

test("rule 4: the same sibling step leaves a clean workflow clean", () => {
  passes(run({ [WF]: withSibling(wf(), SIBLING_DOCS) }));
});

test("rule 4: a job-level env: is read, and the classifier step's env: overrides it", () => {
  const jobBad = withJobEnv(
    wf(),
    '      DOCS_PATTERNS: "*"\n      CODE_PATTERNS: ""\n',
  );
  fails(run({ [WF]: jobBad }), 4, "tests/a.test.js reads as docs");
  passes(
    run({
      [WF]: withStepEnv(
        jobBad,
        '          DOCS_PATTERNS: "*.md docs/*"\n          CODE_PATTERNS: "tests/*"\n',
      ),
    }),
  );
});

// The classifier step is the one outputs.code reads, never a step found by name (TASK-324-QA-12,
// -13): the name proxy failed four cycles running, each time on a different way the named step and
// the step that gates the heavy jobs could differ.
const RUN = "run: bash scripts/ci/classify-changes.sh";
const PREVIEW =
  "      - name: preview\n        run: bash scripts/ci/classify-changes.sh\n";
const withFilterRun = (text, run_) => text.replace(RUN, `run: ${run_}`);

test("exit 2: a changes job with no outputs.code, with the line named", () => {
  unreadable(
    run({
      [WF]: wf().replace(
        "    outputs:\n      code: ${{ steps.filter.outputs.code }}\n",
        "",
      ),
    }),
    /ci\.yml:\d+: the changes job's outputs\.code is not \$\{\{ steps\.<id>\.outputs\.code \}\}/,
  );
});

test("exit 2: outputs.code reads a step id no step has", () => {
  unreadable(
    run({ [WF]: wf().replace("steps.filter.outputs", "steps.nope.outputs") }),
    /outputs\.code reads steps\.nope, and 0 steps of the changes job have id nope/,
  );
});

test("exit 2: two steps share the id outputs.code reads", () => {
  unreadable(
    run({
      [WF]: withSibling(
        wf(),
        "      - id: filter\n        run: bash scripts/ci/classify-changes.sh\n",
      ),
    }),
    /outputs\.code reads steps\.filter, and 2 steps of the changes job have id filter/,
  );
});

// Acceptance is an exact match, never a parse (third strike, gate 6): every false pass in cycles
// 3–6 sat where a shell parser or a text count said yes.
const NOT_THE_LINE =
  /ci\.yml:\d+: step filter's run: is not the one line `bash scripts\/ci\/classify-changes\.sh`/;

test("exit 2: the classifier step's run: is anything but `bash <classifier>`", () => {
  for (const run_ of [
    "echo none",
    "make classify",
    "if bash scripts/ci/classify-changes.sh; then echo done; fi",
    "shellcheck scripts/ci/classify-changes.sh",
    'echo "; bash scripts/ci/classify-changes.sh"',
    "echo \\; bash scripts/ci/classify-changes.sh",
    "exec -a scripts/ci/classify-changes.sh true",
    // JS trim() strips these; bash keeps them as part of the path (TASK-324-QA-22).
    '"bash scripts/ci/classify-changes.sh\\u00a0"',
    '"\\ufeffbash scripts/ci/classify-changes.sh"',
    // A committed symlink resolves .. after the link; normalising as text does not (QA-23).
    "bash scripts/ci/x/../classify-changes.sh",
    "bash scripts/ci/./classify-changes.sh",
    "bash scripts//ci/classify-changes.sh",
    "bash tools/classify-changes.sh",
    "bash -x scripts/ci/classify-changes.sh",
    "sh scripts/ci/classify-changes.sh",
    "source scripts/ci/classify-changes.sh",
    "./scripts/ci/classify-changes.sh",
    "cd . && bash scripts/ci/classify-changes.sh",
    "|\n          bash scripts/ci/classify-changes.sh",
    ">\n          echo start\n          bash scripts/ci/classify-changes.sh",
    "|\n          cat <<'X'\n          bash scripts/ci/classify-changes.sh\n          X",
  ])
    unreadable(run({ [WF]: withFilterRun(wf(), run_) }), NOT_THE_LINE);
});

test("exit 2: the classifier step carries a key that changes whether or what it runs", () => {
  for (const key of [
    "if: false",
    "shell: cat {0}",
    "working-directory: sub",
    "continue-on-error: true",
    "timeout-minutes: 1",
  ])
    unreadable(
      run({
        [WF]: wf().replace(`        ${RUN}`, `        ${key}\n        ${RUN}`),
      }),
      /step filter \(the one outputs\.code reads\) carries [\w-]+ — the classifier step may carry only id, name, env and run/,
    );
});

test("exit 2: defaults: run at the job or the workflow level", () => {
  unreadable(
    run({
      [WF]: wf().replace(
        "    steps:\n      - id: filter",
        "    defaults:\n      run:\n        shell: sh\n    steps:\n      - id: filter",
      ),
    }),
    /the changes job sets defaults: run/,
  );
  unreadable(
    run({
      [WF]: wf().replace(
        "jobs:\n",
        "defaults:\n  run:\n    working-directory: sub\njobs:\n",
      ),
    }),
    /the workflow sets defaults: run/,
  );
});

test("the accepted forms: bash <classifier>, with ./ or quotes on the whole line", () => {
  for (const run_ of [
    "bash scripts/ci/classify-changes.sh",
    "bash ./scripts/ci/classify-changes.sh",
    '"bash scripts/ci/classify-changes.sh"',
    "bash scripts/ci/classify-changes.sh  ",
  ])
    passes(run({ [WF]: withFilterRun(wf(), run_) }));
});

test("the gate-4 false pass: an unrecognised filter form beside a preview runner exits 2", () => {
  const text = withSibling(
    withFilterRun(
      withStepEnv(
        wf(),
        '          DOCS_PATTERNS: "*"\n          CODE_PATTERNS: ""\n',
      ),
      "if bash scripts/ci/classify-changes.sh; then echo done; fi",
    ),
    PREVIEW,
  );
  unreadable(run({ [WF]: text }), NOT_THE_LINE);
});

test("the gate-5 false pass: a runner written on its dash line is the one read", () => {
  const dash = withStepEnv(
    wf(),
    '          DOCS_PATTERNS: "*"\n          CODE_PATTERNS: ""\n',
  )
    .replace(`\n        ${RUN}\n`, "\n")
    .replace("      - id: filter\n", `      - ${RUN}\n        id: filter\n`);
  fails(
    run({ [WF]: withSibling(dash, PREVIEW) }),
    4,
    "tests/a.test.js reads as docs",
  );
});

test("the gate-5 false pass: an indirect filter beside a preview runner exits 2", () => {
  const text = withSibling(
    withFilterRun(
      withStepEnv(
        wf(),
        '          DOCS_PATTERNS: "*"\n          CODE_PATTERNS: ""\n',
      ),
      "make classify",
    ),
    PREVIEW,
  );
  unreadable(run({ [WF]: text }), NOT_THE_LINE);
});

test("other steps that run, lint or cat the classifier do not affect the choice", () => {
  for (const sib of [
    PREVIEW,
    "      - name: lint\n        run: shellcheck scripts/ci/classify-changes.sh\n",
    "      - name: show\n        run: cat scripts/ci/classify-changes.sh | head\n",
  ])
    passes(run({ [WF]: withSibling(wf(), sib) }));
});

// The patterns come only from env: keys (TASK-324-QA-14, -17, -18). Walked on the parsed tree:
// no comment strip to fool, no count to pad.
test("exit 2: DOCS_PATTERNS or CODE_PATTERNS anywhere but as an env: key", () => {
  const sib = (body) => withSibling(wf(), body);
  for (const [text, how] of [
    [
      sib(
        '      - name: leak\n        run: echo "CODE_PATTERNS=" >> "$GITHUB_ENV"\n',
      ),
      "appears in a value",
    ],
    // Only the decoded value names it: a YAML escape inside a double-quoted run:.
    [
      sib(
        '      - name: leak\n        run: "echo DOCS\\u005fPATTERNS=* >> $GITHUB_ENV"\n',
      ),
      "appears in a value",
    ],
    [
      sib(
        '      - name: leak\n        run: |\n          echo a"b # "; echo DOCS_PATTERNS=* >> "$GITHUB_ENV"; echo c"\n          "\n',
      ),
      "appears in a value",
    ],
    [
      sib(
        '      - name: leak\n        env:\n          "DOCS\\u005fPATTERNS": unused\n        run: echo "DOCS_PATTERNS=*" >> "$GITHUB_ENV"\n',
      ),
      "appears in a value",
    ],
    [
      sib(
        "      - name: leak\n        with:\n          DOCS_PATTERNS: x\n        uses: ./a\n",
      ),
      "is a key outside an env: mapping",
    ],
    [
      wf().replace(
        "    steps:\n      - id: filter",
        '    container:\n      image: node:22\n      env:\n        DOCS_PATTERNS: "*"\n    steps:\n      - id: filter',
      ),
      "is a key outside an env: mapping",
    ],
  ])
    unreadable(
      run({ [WF]: text }),
      new RegExp(`DOCS_PATTERNS or CODE_PATTERNS ${how}`),
    );
});

// The env context (and a Windows runner's environment) reads names without case, so another
// spelling may stand in for the one read — at every level the patterns resolve from (QA-23, -24).
test("exit 2: a pattern name spelt in any case but upper, as a key at any env: level", () => {
  const MISSPELT = (key) =>
    new RegExp(
      `is spelt ${key} \\(the env context, and the environment on Windows runners, read names without case`,
    );
  for (const key of ["docs_patterns", "Code_Patterns"]) {
    unreadable(
      run({ [WF]: withStepEnv(wf(), `          ${key}: "*"\n`) }),
      MISSPELT(key),
    );
    unreadable(
      run({
        [WF]: withSibling(
          wf(),
          `      - name: other\n        env:\n          ${key}: x\n        run: echo hi\n`,
        ),
      }),
      MISSPELT(key),
    );
    unreadable(
      run({ [WF]: rootEnv(`  ${key}: "*"\n`) }),
      new RegExp(`${MISSPELT(key).source}.*in the workflow-level env:`),
    );
  }
});

// A key named like the variable but not it gets a message true of it: it is already upper case, so
// "write it in upper case" would be false (TASK-324-QA-28, task 339).
test("exit 2: DOCS_PATTERNS-x as an env: key is not the exact name, and is not told to use upper case", () => {
  const r = run({
    [WF]: withStepEnv(wf(), '          DOCS_PATTERNS-x: "*"\n'),
  });
  unreadable(
    r,
    /is a key named like the variable but not the exact name DOCS_PATTERNS or CODE_PATTERNS \(DOCS_PATTERNS-x\)/,
  );
  assert.doesNotMatch(r.out, /upper case/);
});

// Any case counts only in an env: map, where the name is read without case. A with: input becomes
// INPUT_<NAME>, never the variable (TASK-324-QA-29, task 339).
test("a lower-case pattern name as a with: input of a sibling step passes", () => {
  passes(
    run({
      [WF]: withSibling(
        wf(),
        '      - name: other\n        uses: x/y@v1\n        with:\n          docs_patterns: "*"\n',
      ),
    }),
  );
});

test("names that only contain the pattern name pass as classifier env: keys", () => {
  for (const key of ["MY_DOCS_PATTERNS", "docs_patterns_x"])
    passes(run({ [WF]: withStepEnv(wf(), `          ${key}: "*"\n`) }));
});

test("exit 2: a lower-case pattern name in a sibling step's or a container's env: is still refused", () => {
  unreadable(
    run({
      [WF]: withSibling(
        wf(),
        '      - name: other\n        env:\n          docs_patterns: "*"\n        run: echo hi\n',
      ),
    }),
    /is spelt docs_patterns/,
  );
  unreadable(
    run({
      [WF]: wf().replace(
        "    steps:\n      - id: filter",
        '    container:\n      image: node:22\n      env:\n        docs_patterns: "*"\n    steps:\n      - id: filter',
      ),
    }),
    /is a key outside an env: mapping \(docs_patterns\)/,
  );
});

// The rules' runner assumption is printed with the other limits (TASK-324-QA-27, task 339).
test("the limits printed with every result state the Linux or macOS runner assumption", () => {
  const r = run();
  passes(r);
  assert.match(
    r.out,
    /^note: rules 4 and 5 assume a Linux or macOS runner, as the shipped snippet's ubuntu-latest does/m,
  );
});

// A value is searched for the upper-case names only: lower-case text is not the variable (QA-26).
test("lower-case text in a value of the changes job is not refused", () => {
  passes(
    run({
      [WF]: withSibling(
        wf(),
        "      - name: lint docs_patterns.txt\n        run: cat ci/docs_patterns.txt\n",
      ),
    }),
  );
});

test("leading spaces or a tab before bash on the classifier's run: line are accepted", () => {
  for (const run_ of [
    '"  bash scripts/ci/classify-changes.sh"',
    '"\\tbash scripts/ci/classify-changes.sh"',
  ])
    passes(run({ [WF]: withFilterRun(wf(), run_) }));
});

test("the names as env: keys, quoted or escaped, are read as the keys they decode to", () => {
  fails(
    run({
      [WF]: withStepEnv(
        wf(),
        '          "DOCS\\u005fPATTERNS": "*"\n          CODE_PATTERNS: ""\n',
      ),
    }),
    4,
    "tests/a.test.js reads as docs",
  );
});

// Traded deliberately (gate 6): the walk decodes every value of the changes job, so an escape the
// reader cannot decode refuses there again. Outside the changes job it still does not (QA-4).
test("exit 2: a YAML-only escape in a value of the changes job", () => {
  const sib =
    '      - name: banner\n        run: "printf \\"\\e[32mstart\\""\n';
  unreadable(
    run({ [WF]: withSibling(wf(), sib) }),
    /is not readable as a JSON string/,
  );
});

// ── Rule 5 ───────────────────────────────────────────────────────────────────────────────────

const READERS = [
  [
    "a literal path",
    { "tests/a.test.js": 'fs.readFileSync("docs/guide.md");\n' },
    "tests/a.test.js docs/guide.md",
  ],
  [
    "adjacent literals joined",
    {
      "tests/a.test.js":
        'fs.readFileSync(path.join(ROOT, "docs", "guide.md"));\n',
    },
    "tests/a.test.js docs/guide.md",
  ],
  [
    "a project input in a list",
    {
      "project.json": JSON.stringify({
        targets: {
          test: {
            inputs: [
              "{projectRoot}/src/**",
              "{projectRoot}/docs/guide.md",
              "default",
            ],
          },
        },
      }),
    },
    "project.json docs/guide.md",
  ],
  [
    "a directory, in a file that reads a directory",
    {
      "tests/a.test.js":
        'fs.readdirSync(path.join(__dirname, "..", "docs"));\n',
    },
    "tests/a.test.js docs/",
  ],
  [
    "a same-directory file",
    {
      "apps/web/README.md": "# web\n",
      "apps/web/jest.config.js": 'module.exports = { setup: "./README.md" };\n',
    },
    "apps/web/jest.config.js apps/web/README.md",
  ],
];

for (const [name, files, finding] of READERS) {
  test(`rule 5: ${name} is found, with reader and path named`, () => {
    fails(run(files), 5, `rule 5 reader: ${finding}`);
  });
}

test("rule 5: an accepted pair passes; an accept line that matches nothing fails", () => {
  const reader = { "tests/a.test.js": 'fs.readFileSync("docs/guide.md");\n' };
  const accept = (line) => ({ ".github/ci-skip-accept.txt": `${line}\n` });
  const args = ["--accept", ".github/ci-skip-accept.txt"];
  passes(
    run(
      {
        ...reader,
        ...accept("tests/a.test.js docs/guide.md  # read for its heading only"),
      },
      args,
    ),
  );
  fails(
    run(accept("tests/a.test.js docs/guide.md  # stale"), args),
    5,
    "matches no finding — remove it",
  );
});

test("rule 5: a path in a comment or inside a longer message is not a finding", () => {
  const body = [
    "// see docs/guide.md for the format",
    'throw new Error("missing docs/guide.md, run setup first");',
    "",
  ].join("\n");
  passes(run({ "tests/a.test.js": body }));
});

test("rule 5: a directory name in a file that reads no directory is not a finding", () => {
  passes(
    run({ "tests/a.test.js": 'const where = path.join(ROOT, "docs");\n' }),
  );
});

// ── Exit 2: shapes it cannot read ────────────────────────────────────────────────────────────

const WF = ".github/workflows/ci.yml";

for (const [name, text, named] of [
  [
    "flow-style jobs",
    "on: [pull_request]\njobs: {changes: {runs-on: x}}\n",
    /ci\.yml:2: a flow mapping of jobs/,
  ],
  [
    "an anchor on a job",
    wf().replace("  tests:\n", "  tests: &t\n"),
    /ci\.yml:\d+: /,
  ],
  // An alias on a key nothing else reads: only the anchor/alias refusal stands between it and a pass.
  [
    "an alias in jobs:",
    wf().replace(
      "    runs-on: ubuntu-latest\n    steps:\n      - run: echo tests",
      "    runs-on: *runner\n    steps:\n      - run: echo tests",
    ),
    /ci\.yml:\d+: an anchor or alias in jobs:/,
  ],
  // A merge key with a plain mapping value: only the merge-key refusal catches it.
  [
    "a merge key in jobs:",
    wf().replace(
      "    runs-on: ubuntu-latest\n    steps:\n      - run: echo tests",
      "    <<:\n      timeout-minutes: 5\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo tests",
    ),
    /ci\.yml:\d+: a merge key/,
  ],
  [
    "a tab in the indentation",
    wf().replace("  tests:\n", "\ttests:\n"),
    /ci\.yml:\d+: a tab/,
  ],
  [
    "a duplicate key",
    wf()
      .replace("  tests:\n", "  tests:\n    runs-on: a\n")
      .replace(
        "    runs-on: a\n    needs",
        "    runs-on: a\n    runs-on: b\n    needs",
      ),
    /ci\.yml:\d+: a duplicate key/,
  ],
  [
    "an expression as DOCS_PATTERNS",
    wf({ env: "          DOCS_PATTERNS: ${{ vars.DOCS }}\n" }),
    /ci\.yml:\d+: DOCS_PATTERNS is an expression/,
  ],
  [
    "a reusable-workflow job",
    wf({
      heavy: [
        job("tests"),
        "  deploy:\n    needs: changes\n    uses: ./.github/workflows/deploy.yml\n",
      ],
    }),
    /ci\.yml:\d+: job 'deploy' is a reusable-workflow job/,
  ],
  [
    "a folded if:",
    wf({
      heavy: [
        job("tests", { cond: ">\n      needs.changes.outputs.code == 'true'" }),
      ],
    }),
    /ci\.yml:\d+: job 'tests' has a block-scalar 'if:'/,
  ],
]) {
  test(`exit 2: ${name}, with the line named`, () => {
    unreadable(run({ [WF]: text }), named);
  });
}

// A YAML escape JSON does not have was a SyntaxError and exit 1, the rule-failed code (TASK-324-QA-2).
// …and is refused only where a rule reads the value, with the file and line (TASK-324-QA-4, -5).
test("exit 2: an unsupported escape in a value a rule reads, with the file and line named", () => {
  unreadable(
    run({ [WF]: withStepEnv(wf(), '          DOCS_PATTERNS: "docs/\\e"\n') }),
    /ci\.yml:\d+: the double-quoted string "docs\/\\e" is not readable as a JSON string/,
  );
});

test("exit 2: a literal tab inside a double-quoted value a rule reads", () => {
  unreadable(
    run({
      [WF]: withStepEnv(wf(), '          DOCS_PATTERNS: "docs/*\t*.md"\n'),
    }),
    /ci\.yml:\d+: the double-quoted string .* is not readable as a JSON string \(an escape or control character/,
  );
});

test("an unsupported escape in a value no rule reads does not refuse the file", () => {
  passes(run({ [WF]: rootEnv('  GREETING: "a \\e b"\n') }));
  const other =
    'on:\n  pull_request:\njobs:\n  x:\n    runs-on: x\n    steps:\n      - name: "\\e[31m red"\n        run: echo\n';
  passes(run({ ".github/workflows/other.yml": other }));
});

test("a double-quoted escape JSON shares with YAML still reads", () => {
  passes(run({ [WF]: rootEnv('  GREETING: "a \\n b"\n') }));
});

test("exit 2: a workflow-level env: that is not a mapping, with the line named", () => {
  unreadable(
    run({ [WF]: rootEnv("").replace("env:\n", "env: oops\n") }),
    /ci\.yml:\d+: the workflow-level env: is not a block mapping/,
  );
});

test("exit 2: another workflow file that cannot be read, with the file named", () => {
  const r = run({ ".github/workflows/broken.yml/x.txt": "x\n" });
  unreadable(
    r,
    /the workflow \.github\/workflows\/broken\.yml cannot be read \(rule 3\)/,
  );
});

test("exit 2: a .github/workflows that cannot be listed, named", () => {
  const r = run(
    {
      ".github/workflows/ci.yml": null,
      ".github/workflows": "not a directory\n",
      "ci/ci.yml": wf(),
    },
    ["--workflow", "ci/ci.yml"],
  );
  unreadable(r, /\.github\/workflows cannot be listed \(rule 3\)/);
});

test("exit 2: a missing workflow, with the file named", () => {
  unreadable(
    run({ [WF]: null }),
    /the workflow \.github\/workflows\/ci\.yml cannot be read/,
  );
});

test("exit 2: no tracked docs file — the search looked at nothing", () => {
  unreadable(run({ "docs/guide.md": null }), /no tracked file reads as docs/);
});

test("exit 2: no reader file at all — the search looked at nothing", () => {
  unreadable(run({ "tests/a.test.js": null }), /no tracked test or build file/);
});

// ── Guard self-checks (task.324 § 8) ─────────────────────────────────────────────────────────

test("--self-test exits 0 on the shipped guard", () => {
  const r = spawnSync(
    process.execPath,
    [
      GUARD,
      "--self-test",
      "--classifier",
      path.join(__dirname, "classify-changes.sh"),
    ],
    { encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^self-test ok: 6 cases$/m);
});

test("every import specifier in the guard begins with node:", () => {
  const src = fs.readFileSync(GUARD, "utf8");
  const specs = [
    ...src.matchAll(/^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm),
    ...src.matchAll(/\b(?:require|import)\(\s*["']([^"']+)["']\s*\)/g),
  ].map((m) => m[1]);
  assert.ok(specs.length >= 1, "no import specifier found: the scan is broken");
  assert.deepEqual(
    specs.filter((s) => !s.startsWith("node:")),
    [],
  );
});
