// Guards for the config `setup-consumer.sh` generates, and for the detector that
// recognises the narrowing statusMap older versions of it used to write.
//
// (1) The wizard must not emit an ACTIVE statusMap. A commented one is the point:
//     an override REPLACES the built-in candidate list, so a generated override
//     narrows matching to one name per status on every consumer it touches.
// (2) The generated file must still parse under every hand-rolled reader in the
//     repo — the new block is all comments, and each reader handles comments its
//     own way.
// (3) detectNarrowingStatusMap must recognise exactly the historical block, leave
//     a deliberate list-valued override alone, and — the failure mode that
//     motivated a dedicated test — never be fed loadStatusMap()'s merged output.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const REPO = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const WIZARD = path.join(REPO, "scripts", "setup-consumer.sh");

const {
  DEFAULT_STATUS_MAP,
  loadStatusMap,
  loadStatusMapOverrides,
  detectNarrowingStatusMap,
  narrowingStatusMapAdvice,
  summariseStatusOutcome,
  parseJiraScalar,
} = require(path.join(REPO, "shared", "resources", "jira-sync.js"));

// The exact block setup-consumer.sh generated before this was fixed.
const HISTORICAL_BLOCK = {
  draft: "To Do",
  planned: "To Do",
  "ready-for-development": "To Do",
  "in-progress": "In Progress",
  "ready-for-review": "In Review",
  accepted: "Done",
  cancelled: "Cancelled",
};

// Run the wizard's config writer in isolation. SETUP_CONSUMER_NO_MAIN keeps
// `main` from running on source; the three blank lines accept the path defaults.
function generateConfig(tracker) {
  const dir = mkdtempSync(path.join(tmpdir(), "setup-consumer-"));
  try {
    execFileSync("bash", ["-c", `source '${WIZARD}'; write_skills_config`], {
      cwd: dir,
      input: "\n\n\n",
      env: { ...process.env, SETUP_CONSUMER_NO_MAIN: "1", TRACKER: tracker },
      stdio: ["pipe", "ignore", "ignore"],
    });
    return readFileSync(path.join(dir, "skills-config.yaml"), "utf-8");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// A throwaway repo root holding just the config, for the readers that take one.
function withConfig(body, fn) {
  const dir = mkdtempSync(path.join(tmpdir(), "config-root-"));
  try {
    writeFileSync(path.join(dir, "skills-config.yaml"), body);
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The PyYAML warning follows the config reader's rule: every python on PATH is asked, and after the
// first only those outside the project (bug 35). The pythons are stubs; `yes` can import anything.
function warnsAboutPyyaml(layout) {
  const dir = mkdtempSync(path.join(tmpdir(), "setup-consumer-"));
  try {
    const repo = path.join(dir, "repo");
    const bin = {
      no: path.join(dir, "no"),
      yes: path.join(dir, "yes"),
      inRepo: path.join(repo, "tools"),
      link: path.join(dir, "link"),
    };
    for (const d of [bin.no, bin.yes, bin.inRepo]) {
      mkdirSync(d, { recursive: true });
      const code = d === bin.no ? 1 : 0;
      writeFileSync(path.join(d, "python3"), `#!/bin/sh\nexit ${code}\n`, {
        mode: 0o755,
      });
    }
    symlinkSync(bin.inRepo, bin.link);
    bin.slashes = `/${bin.inRepo}`;
    const r = spawnSync(
      "/bin/bash",
      ["-c", `source '${WIZARD}'; PATH="$STUBS"; _any_python_has_yaml`],
      {
        cwd: repo,
        env: {
          ...process.env,
          SETUP_CONSUMER_NO_MAIN: "1",
          STUBS: layout.map((k) => bin[k]).join(":"),
        },
      },
    );
    return r.status !== 0;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("the PyYAML warning asks every python the config reader would", () => {
  assert.equal(warnsAboutPyyaml(["no"]), true);
  assert.equal(warnsAboutPyyaml(["no", "yes"]), false);
  assert.equal(warnsAboutPyyaml(["no", "inRepo"]), true);
  assert.equal(warnsAboutPyyaml(["no", "link"]), true);
  assert.equal(warnsAboutPyyaml(["no", "slashes"]), true);
  assert.equal(warnsAboutPyyaml(["inRepo"]), false);
  assert.equal(warnsAboutPyyaml([]), true);
});

test("the wizard emits no active jira.statusMap", () => {
  const out = generateConfig("jira");
  assert.ok(
    !/^\s*statusMap:/m.test(out),
    "setup-consumer.sh must not generate an active jira.statusMap — it narrows the candidate lists",
  );
  assert.match(
    out,
    /#\s*statusMap/,
    "the commented guidance should still be present",
  );
  assert.match(
    out,
    /--probe-workflow(?![-\w])/,
    "the guidance should point at the probe",
  );
});

test("the wizard's github config carries no jira block at all", () => {
  const out = generateConfig("github");
  assert.ok(!/^\s*statusMap:/m.test(out));
  assert.ok(!/^jira:/m.test(out));
});

// task 83: the config must NAME its tracker on both platforms. GitHub used to be
// the implicit default and was written as nothing at all, which left
// install_skills' resolver with nothing to read on the --update path (where
// select_platform never runs) — so the platform skill filter was silently inert
// for exactly the consumers it was built for.
test("the wizard writes a scalar tracker: key for both platforms", () => {
  assert.match(generateConfig("github"), /^tracker: github$/m);
  assert.match(generateConfig("jira"), /^tracker: jira$/m);
});

test("the generated jira config parses under every hand-rolled reader", () => {
  const out = generateConfig("jira");

  withConfig(out, (root) => {
    // jira-sync.js: the two scanners that walk the `jira:` block by indentation.
    assert.deepEqual(
      loadStatusMapOverrides(root),
      {},
      "an all-comment jira block must yield no overrides",
    );
    assert.deepEqual(
      loadStatusMap(root),
      { ...DEFAULT_STATUS_MAP },
      "with no overrides the effective map is exactly the defaults",
    );

    // A live `jira.` scalar must still resolve past the comment block.
    const withScalar = out.replace(
      /^jira:$/m,
      "jira:\n  devEstimateField: customfield_10594",
    );
    assert.equal(
      parseJiraScalar(withScalar, "devEstimateField"),
      "customfield_10594",
    );

    // The three shell readers.
    const sh = (script) =>
      execFileSync("bash", ["-c", script], {
        cwd: root,
        encoding: "utf-8",
        env: { ...process.env, SETUP_CONSUMER_NO_MAIN: "1" },
        stdio: ["pipe", "pipe", "ignore"],
      }).trim();

    assert.equal(
      sh(
        `source '${path.join(REPO, "shared/resources/resolve-platform.sh")}'; echo "$TRACKER"`,
      ),
      "jira",
    );
    assert.equal(
      sh(
        `source '${path.join(REPO, "shared/resources/resolve-paths.sh")}'; echo "$PRD_ROOT"`,
      ),
      "docs/prd",
    );
    assert.equal(
      sh(`source '${WIZARD}'; _read_config_path prdShardedLocation`),
      "docs/prd",
    );

    // generate-prd-epic-index.mjs resolves the same key with its own scanner.
    assert.equal(
      execFileSync(
        "node",
        [
          "-e",
          `process.chdir(${JSON.stringify(root)});
           const s=require('fs').readFileSync('skills-config.yaml','utf8');
           const m=s.match(/^prd:\\s*$([\\s\\S]*?)^\\S/m)||[];
           process.stdout.write((/prdShardedLocation:\\s*(\\S+)/.exec(m[1]||'')||[])[1]||'');`,
        ],
        { encoding: "utf-8" },
      ),
      "docs/prd",
    );
  });
});

test("detectNarrowingStatusMap recognises the historical wizard block", () => {
  const r = detectNarrowingStatusMap(HISTORICAL_BLOCK);
  assert.equal(r.wholeMap, true);
  assert.equal(r.keys.length, 7);
});

test("detectNarrowingStatusMap leaves deliberate overrides alone", () => {
  // A list is always deliberate.
  assert.equal(
    detectNarrowingStatusMap({
      "ready-for-review": ["Waiting for Review", "In Review"],
    }).wholeMap,
    false,
  );
  // A scalar that is not candidates[0] is a real choice, not the wizard's.
  assert.equal(
    detectNarrowingStatusMap({ "ready-for-review": "Waiting for Review" })
      .wholeMap,
    false,
  );
  // One narrowed key among deliberate ones is not the whole-map fingerprint.
  const mixed = detectNarrowingStatusMap({
    "ready-for-review": "In Review",
    accepted: ["Shipped", "Done"],
  });
  assert.equal(mixed.wholeMap, false);
  assert.deepEqual(mixed.keys, ["ready-for-review"]);
});

test("detectNarrowingStatusMap ignores an empty or absent map", () => {
  for (const empty of [{}, null, undefined]) {
    assert.deepEqual(detectNarrowingStatusMap(empty), {
      keys: [],
      wholeMap: false,
    });
  }
});

// The partial case is the reason this advice exists: a project that hand-fixed
// one status is the one closest to noticing the problem, and gating on "every
// entry" would keep the warning silent for exactly them.
test("advice fires for a PARTIALLY narrowed map, not only the full fingerprint", () => {
  const partial = {
    ...HISTORICAL_BLOCK,
    "ready-for-review": "Waiting for Review",
  };
  assert.equal(
    detectNarrowingStatusMap(partial).wholeMap,
    false,
    "precondition",
  );
  assert.equal(detectNarrowingStatusMap(partial).keys.length, 6);

  const advice = narrowingStatusMapAdvice(partial);
  assert.notEqual(advice, "", "6 narrowed entries must not be silent");
  assert.match(advice, /6 jira\.statusMap entries/);
  assert.doesNotMatch(
    advice,
    /Every jira\.statusMap entry/,
    "that is the whole-map wording",
  );
  // Phrased as a question, not a verdict — a partial map may be deliberate.
  assert.match(advice, /Deliberate\?/);
});

test("advice keeps the whole-map wording for the generated fingerprint", () => {
  const advice = narrowingStatusMapAdvice(HISTORICAL_BLOCK);
  assert.match(advice, /Every jira\.statusMap entry/);
  assert.match(advice, /older setup-consumer\.sh/);
});

test("advice is silent when nothing is narrowed", () => {
  assert.equal(narrowingStatusMapAdvice({}), "");
  assert.equal(narrowingStatusMapAdvice(null), "");
  assert.equal(
    narrowingStatusMapAdvice({ "ready-for-review": ["Waiting for Review"] }),
    "",
  );
});

test("targeted advice names the candidates the override discarded", () => {
  const advice = narrowingStatusMapAdvice(HISTORICAL_BLOCK, {
    localStatus: "ready-for-review",
  });
  assert.match(
    advice,
    /pins "ready-for-review" to the single name "In Review"/,
  );
  for (const discarded of [
    "Code Review",
    "Waiting for Review",
    "Peer Review",
  ]) {
    assert.match(advice, new RegExp(`"${discarded}"`));
  }
});

test("targeted advice stays silent for a status that is not narrowed", () => {
  const partial = {
    ...HISTORICAL_BLOCK,
    "ready-for-review": "Waiting for Review",
  };
  // This status was hand-fixed, so it is not the reason for any skip.
  assert.equal(
    narrowingStatusMapAdvice(partial, { localStatus: "ready-for-review" }),
    "",
  );
  // A sibling still pinned to candidates[0] does speak up.
  assert.notEqual(
    narrowingStatusMapAdvice(partial, { localStatus: "accepted" }),
    "",
  );
});

test("a status skip surfaces the narrowing advice inline", () => {
  const yaml = `jira:
  statusMap:
${Object.entries(HISTORICAL_BLOCK)
  .map(([k, v]) => `    ${k}: ${v}`)
  .join("\n")}
`;
  withConfig(yaml, (root) => {
    const warnings = [];
    const exit = summariseStatusOutcome(
      {
        transitioned: false,
        reason: "no-match",
        issueKey: "PROJ-1",
        localStatus: "ready-for-review",
        from: "Backlog",
      },
      { output: { warn: (m) => warnings.push(m) }, repoRoot: root },
    );
    assert.equal(exit, 0, "advice must not change the exit code");
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /Status NOT synced for PROJ-1/);
    assert.match(
      warnings[0],
      /pins "ready-for-review"/,
      "the diagnosis must be inline",
    );
  });
});

test("a status skip on a clean config adds nothing", () => {
  withConfig("tracker: jira\n", (root) => {
    const warnings = [];
    summariseStatusOutcome(
      {
        transitioned: false,
        reason: "no-match",
        issueKey: "PROJ-2",
        localStatus: "ready-for-review",
      },
      { output: { warn: (m) => warnings.push(m) }, repoRoot: root },
    );
    assert.equal(warnings.length, 1);
    assert.doesNotMatch(warnings[0], /jira\.statusMap pins/);
  });
});

test("the detector must be fed raw overrides, never the merged map", () => {
  const yaml = `tracker: jira

jira:
  statusMap:
${Object.entries(HISTORICAL_BLOCK)
  .map(([k, v]) => `    ${k}: ${v}`)
  .join("\n")}
`;

  withConfig(yaml, (root) => {
    // Raw: exactly the seven keys the project wrote, and the fingerprint fires.
    const raw = loadStatusMapOverrides(root);
    assert.deepEqual(raw, HISTORICAL_BLOCK);
    assert.equal(detectNarrowingStatusMap(raw).wholeMap, true);

    // Merged: DEFAULT_STATUS_MAP's aliases are still arrays, so wholeMap can
    // never be true. This is the wiring mistake the detector must not be given —
    // it would ship, pass, and silently never fire.
    const merged = loadStatusMap(root);
    assert.ok(Object.keys(merged).length > Object.keys(raw).length);
    assert.equal(detectNarrowingStatusMap(merged).wholeMap, false);
  });
});

// ---------------------------------------------------------------------------
// The one shared resource that is vendored OUTSIDE .agents/.
//
// `setup-consumer.sh` copies the shared `generate-prd-epic-index.mjs` to a
// consumer's `scripts/generate-prd-epic-index.mjs`, so their `docs:epic-index` npm
// script can reach it. That destination is the problem: it lands in `scripts/`,
// beside the consumer's own tooling, and `--update` overwrites it silently.
//
// Every other shared resource is protected twice — it lives under `.agents/`, which
// consumers' AGENTS.md documents as vendored, AND it carries the bundler's
// AUTO-GENERATED header. This file's `scripts/` copy has neither, because
// setup-consumer copies the SOURCE, not the bundled output the header is injected into.
//
// A downstream repo hit exactly that: it fixed a YAML quote-escaping bug in its own
// `scripts/` copy and lost the fix twice to `--update` before anyone noticed. Nothing
// failed — the fix simply stopped existing.
//
// So the header has to live in the SOURCE for this file, not only in the bundled
// copies. The trap for a future reader is that the bundler *does* add it to
// `skills/*/references/`, which makes the source header look redundant. It is not:
// deleting it silently un-protects every consumer's `scripts/` copy.
test("the epic-index generator carries its DO-NOT-EDIT header in the SOURCE", () => {
  const src = readFileSync(
    path.join(REPO, "shared", "resources", "generate-prd-epic-index.mjs"),
    "utf8",
  );

  const head = src.slice(0, 400);
  assert.match(
    head,
    /AUTO-GENERATED — DO NOT EDIT/,
    "source must carry the marker — setup-consumer.sh vendors THIS file, not the bundled copy",
  );
  assert.match(
    head,
    /setup-consumer\.sh/,
    "the header must name the second destination, or it reads as bundler-only boilerplate",
  );

  // The shebang must stay line 1 or the script stops being directly executable.
  assert.equal(
    src.split("\n")[0],
    "#!/usr/bin/env node",
    "header must sit AFTER the shebang",
  );
});

test("setup-consumer.sh still vendors the epic-index generator from shared/resources", () => {
  // If this ever changes to copy a bundled copy instead, the source-header
  // requirement above becomes unnecessary — and this test is what will say so,
  // rather than the header quietly outliving its reason.
  const sh = readFileSync(WIZARD, "utf8");
  assert.match(
    sh,
    /shared\/resources\/generate-prd-epic-index\.mjs/,
    "vendoring source changed — re-check whether the source header is still the right fix",
  );
  assert.match(
    sh,
    /cp\s+"\$_gen_src"\s+scripts\/generate-prd-epic-index\.mjs/,
    "destination changed — re-check the scripts/ trap this header guards",
  );
});

// ── task.41: tracker-workflow.yaml scaffolding ───────────────────────────────
//
// The never-overwrite guard is the whole safety story here. tracker-workflow.yaml
// encodes a board's real column names — hand-tuned against a live board, and not
// re-derivable from anything the wizard asks. Clobbering it is SILENT: the
// pipelines keep running and simply stop moving cards.

/** Run just the workflow writer in a scratch dir, returning {out, body}. */
function runWorkflowWriter(seed) {
  const dir = mkdtempSync(path.join(tmpdir(), "setup-tw-"));
  try {
    if (seed !== undefined)
      writeFileSync(path.join(dir, "tracker-workflow.yaml"), seed);
    const out = execFileSync(
      "bash",
      [
        "-c",
        `source '${WIZARD}'; write_tracker_workflow; print_summary 2>/dev/null || true`,
      ],
      {
        cwd: dir,
        input: "\n",
        env: {
          ...process.env,
          SETUP_CONSUMER_NO_MAIN: "1",
          VCS: "github",
          TRACKER: "github",
        },
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    let body = null;
    try {
      body = readFileSync(path.join(dir, "tracker-workflow.yaml"), "utf-8");
    } catch (_) {}
    return { out, body };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("scaffolds tracker-workflow.yaml when absent", () => {
  const { body } = runWorkflowWriter(undefined);
  assert.ok(body, "a fresh run must write the file");
  assert.match(body, /^statuses:/m);
  assert.match(body, /^pipeline:/m);
  assert.match(body, /work-started:/);
  // The template must announce that it IS a template — a generic ladder that
  // does not match the board resolves nothing, and fails silently.
  assert.match(body, /GENERATED FROM A TEMPLATE, NOT FROM YOUR BOARD/);
});

test("NEVER overwrites an existing tracker-workflow.yaml, and says it kept it", () => {
  const mine = "statuses:\n  - My Very Own Column\n";
  const { out, body } = runWorkflowWriter(mine);
  assert.equal(body, mine, "an existing ladder must survive byte-identical");
  assert.match(out, /kept \(existing\)|already exists/);
});

test("a re-run leaves the scaffolded file byte-identical", () => {
  // The consumer test from §8: run the wizard twice, second run is a no-op.
  const first = runWorkflowWriter(undefined).body;
  const second = runWorkflowWriter(first);
  assert.equal(second.body, first, "the second run must not rewrite the file");
});

test("the scaffolded template parses as a valid workflow", () => {
  const { body } = runWorkflowWriter(undefined);
  const tw = require(
    path.join(REPO, "shared", "resources", "tracker-workflow.js"),
  );
  const dir = mkdtempSync(path.join(tmpdir(), "setup-tw-parse-"));
  try {
    writeFileSync(path.join(dir, "tracker-workflow.yaml"), body);
    const wf = tw.loadWorkflow({ repoRoot: dir });
    assert.equal(wf.source, "file");
    const errors = (tw.validateWorkflow(wf) || []).filter(
      (f) => f.level === "error",
    );
    assert.deepEqual(
      errors,
      [],
      "the file the wizard writes must pass --check --offline",
    );
    // And its enabled moments must actually resolve on its own ladder.
    assert.ok(tw.resolveMoment("work-started", wf));
    assert.equal(tw.resolveMoment("work-started", wf).offLadder, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the two opt-in moments are commented out in the scaffolded template", () => {
  // A consumer who upgrades must see no new card movement until they opt in.
  const { body } = runWorkflowWriter(undefined);
  for (const m of ["changes-requested", "pr-merged"]) {
    assert.ok(
      new RegExp(`^\\s*#\\s*${m}:`, "m").test(body),
      `${m} must be present but COMMENTED — visible, and off`,
    );
    assert.ok(
      !new RegExp(`^ {2}${m}:`, "m").test(body),
      `${m} must not be live in a scaffolded file`,
    );
  }
});

// ── task.41 / TASK-41-BUG-3: the live-probe branch ───────────────────────────
//
// The tests above all run where `.agents/skills/…` does not exist, so `-f
// "$_cli"` is false and every one of them takes the heredoc path. That left the
// probe branch — the branch that decides whether a consumer ends up with a file
// at all — with ZERO coverage, which is exactly why TASK-41-BUG-1 shipped green.
//
// These three pin the wizard's CONTRACT WITH THE CLI: what it must do for each
// of the three outcomes the CLI can produce. A stub is the right tool — it needs
// no credentials and no board, and it fails loudly if anyone re-introduces
// exit-code inference.

/**
 * Run the workflow writer with a stub CLI installed at the path
 * write_tracker_workflow resolves for GitHub.
 *
 * @param body shell body for the stub (decides exit code and whether it writes)
 */
function runWithStubCli(body) {
  const dir = mkdtempSync(path.join(tmpdir(), "setup-tw-stub-"));
  const cliDir = path.join(
    dir,
    ".agents",
    "skills",
    "develop-task",
    "references",
  );
  execFileSync("mkdir", ["-p", cliDir]);
  const cli = path.join(cliDir, "gh-stage.js");
  writeFileSync(cli, body);
  execFileSync("chmod", ["+x", cli]);
  try {
    const out = execFileSync(
      "bash",
      ["-c", `source '${WIZARD}'; write_tracker_workflow`],
      {
        cwd: dir,
        input: "\n",
        env: {
          ...process.env,
          SETUP_CONSUMER_NO_MAIN: "1",
          VCS: "github",
          TRACKER: "github",
        },
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    let body2 = null;
    try {
      body2 = readFileSync(path.join(dir, "tracker-workflow.yaml"), "utf-8");
    } catch (_) {}
    return { out, body: body2 };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("probe branch: a CLI that exits 0 WITHOUT writing still leaves a file (TASK-41-BUG-1)", () => {
  // The regression. `gh-stage.js --init-workflow` exits 0 on `no-credentials`
  // (gh not authenticated — not a wizard prerequisite) and `no-repo-context`,
  // writing nothing. The wizard used to read that 0 as success, report
  // "generated from your live board", and return — leaving the consumer with no
  // workflow file at all.
  const { out, body } = runWithStubCli(
    "#!/usr/bin/env node\nprocess.exit(0);\n",
  );
  assert.ok(
    body,
    "the wizard MUST fall through to the template when nothing was written",
  );
  assert.match(body, /^statuses:/m);
  assert.ok(
    !/generated from your live board/.test(out),
    "must not claim board provenance for a file the CLI did not write",
  );
});

test("probe branch: a CLI that writes a record-derived file is reported as board-derived", () => {
  const { out, body } = runWithStubCli(
    "#!/usr/bin/env node\n" +
      'require("fs").writeFileSync("tracker-workflow.yaml", "statuses:\\n  - From Board\\n");\n' +
      'console.log(JSON.stringify({ reason: "written", written: true, fromRecord: true }));\n',
  );
  assert.match(
    body,
    /From Board/,
    "the CLI's file must be kept, not overwritten by the template",
  );
  assert.match(out, /generated from your live board/);
});

test("probe branch: a CLI that writes a GENERIC file is labelled as a template, loudly", () => {
  // TASK-41-BUG-2: jira-stage writes a generic ladder when it has no record to
  // convert. Reporting that as board-derived hides a ladder that resolves
  // nothing, and the wizard's own `>/dev/null 2>&1` swallowed the CLI's warning.
  const { out, body } = runWithStubCli(
    "#!/usr/bin/env node\n" +
      'require("fs").writeFileSync("tracker-workflow.yaml", "statuses:\\n  - Generic\\n");\n' +
      'console.log(JSON.stringify({ reason: "written", written: true, fromRecord: false }));\n',
  );
  assert.match(body, /Generic/);
  assert.ok(
    !/generated from your live board/.test(out),
    "a generic ladder must NOT be reported as board-derived",
  );
  assert.match(
    out,
    /GENERIC ladder/,
    "the warning the redirect used to swallow must surface",
  );
});

test("probe branch: a CLI that exits non-zero falls through to the template", () => {
  const { out, body } = runWithStubCli(
    "#!/usr/bin/env node\nprocess.exit(2);\n",
  );
  assert.ok(body, "a failing probe must still leave a usable file");
  assert.match(body, /GENERATED FROM A TEMPLATE/);
  assert.ok(!/generated from your live board/.test(out));
});

test("the scaffolded template ends with a newline", () => {
  const { body } = runWorkflowWriter(undefined);
  assert.ok(
    body.endsWith("\n"),
    "command substitution strips the heredoc's trailing newline",
  );
});

// ── task.218: the summary names the checklist /tracker-reconcile ticks ──────
//
// The `/tracker-reconcile` line is shared by the `approve` and `else` branches
// of print_summary. Under `approve` the sentence before it is about the *.sh,
// so "ticks that checklist" had no referent (task.199 gate 4, QA-10).

/** Render print_summary under one tracker access mode, from a scratch dir. */
function renderSummary(mode) {
  const dir = mkdtempSync(path.join(tmpdir(), "setup-summary-"));
  try {
    return execFileSync("bash", ["-c", `source '${WIZARD}'; print_summary`], {
      cwd: dir,
      env: {
        ...process.env,
        SETUP_CONSUMER_NO_MAIN: "1",
        ACCESS_TRACKER: mode,
      },
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("rendered summary names the checklist /tracker-reconcile ticks", () => {
  for (const mode of ["approve", "command"]) {
    const out = renderSummary(mode);
    assert.match(out, new RegExp(`Tracker access is ${mode}:`), mode);
    const reconcile = out
      .split("\n")
      .filter((l) => l.includes("/tracker-reconcile"));
    assert.equal(reconcile.length, 1, `${mode}: one /tracker-reconcile line`);
    assert.ok(
      reconcile[0].includes("*.handover.*.md"),
      `${mode}: the /tracker-reconcile line names the checklist — got: ${reconcile[0]}`,
    );
    assert.ok(
      !out.includes("ticks that checklist"),
      `${mode}: no dangling "that checklist"`,
    );
  }
  assert.ok(
    renderSummary("command").includes(
      "After a run, work the committed *.handover.*.md checklist",
    ),
    "command: the branch line is unchanged",
  );
});
