/**
 * Executes the QA loop's route-classifier block (the Diminishing-returns exit's
 * ```bash block in `shared/resources/develop-pipeline-step-5-6-qa-loop.md`) from a
 * consumer-shaped working directory (task 323, obs #175).
 *
 * WHY THIS EXISTS
 * ---------------
 * Before task 323 the block read `$TEST_ARTIFACT_GLOBS_JSON` from a table row that
 * said where the value came from, and the orchestrator made it by hand. On task 319
 * cycle 5 a hand-written reader returned YAML text and the classifier threw on
 * `JSON.parse`. The block now binds the value itself, by `qa-test-globs.js`, and a
 * value the reader refuses leaves `ROUTE=continue` with the reason on stderr. No test
 * ran this block before; `qa-loop-route.test.mjs` reads only the On-exit sections.
 * This one extracts it and RUNS it, in bash and zsh, never from this repository's
 * root (its `.agents/skills` symlink is gitignored and absent on CI).
 *
 * Run: node --test evals/shared/tests/qa-loop-route-block-wiring.test.mjs
 */
import test, { after } from "node:test";
import assert from "node:assert/strict";
import {
  readFileSync,
  mkdtempSync,
  mkdirSync,
  copyFileSync,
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
import { zshAvailable } from "../../../shared/resources/qa-execute-snippets.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "..", "..", "..");

const { timeoutMs: SPAWN_TIMEOUT_MS, retries: SPAWN_RETRIES } = spawnBudget(
  "QA_LOOP_ROUTE_BLOCK",
);

const LOOP_DOC = "shared/resources/develop-pipeline-step-5-6-qa-loop.md";
const HEADING = "### Diminishing-returns exit";
const PLACEHOLDER = "{develop-story|develop-task}";
const FIXTURES = join(
  repoRoot,
  "shared/resources/tests/fixtures/qa-diminishing-returns",
);
const GATE = join(FIXTURES, "residue-cycle3.yml");

const doc = readFileSync(join(repoRoot, LOOP_DOC), "utf8");

/** The section from its heading to the next heading of the same or a higher level. */
function sectionOf(text, heading) {
  const start = text.indexOf(`\n${heading}`);
  if (start < 0) return null;
  const rest = text.slice(start + 1);
  // `## ` or `### ` only: a bash comment (`# …`) inside a fenced block is not a heading.
  const next = rest.slice(heading.length).search(/\n#{2,3} /);
  return next < 0 ? rest : rest.slice(0, heading.length + next);
}

const section = sectionOf(doc, HEADING);

/** The section's bash block that calls the route classifier — selected by content, not position. */
function routeBlock() {
  const blocks = [...section.matchAll(/```bash\n([\s\S]*?)\n```/g)].map(
    (m) => m[1],
  );
  const hits = blocks.filter((b) => b.includes("classifyLoopRoute"));
  assert.equal(
    hits.length,
    1,
    `expected one classifyLoopRoute block, found ${hits.length}`,
  );
  return hits[0];
}

const made = [];
after(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

function consumerRoot(configText) {
  const root = mkdtempSync(join(tmpdir(), "qa-loop-route-block-"));
  made.push(root);
  const refs = join(root, ".agents/skills/develop-task/references");
  mkdirSync(refs, { recursive: true });
  for (const f of [
    "qa-diminishing-returns.js",
    "glob-match.js",
    "qa-test-globs.js",
    "yaml-subset.js",
  ]) {
    copyFileSync(join(repoRoot, "shared/resources", f), join(refs, f));
  }
  if (configText !== undefined)
    writeFileSync(join(root, "skills-config.yaml"), configText);
  return root;
}

function runBlock(config, { shell = "bash", env = {} } = {}) {
  const code = routeBlock().split(PLACEHOLDER).join("develop-task");
  const base = {
    CYCLE: "3",
    HIGH_SEQUENCE_JSON: "[2,0,0]",
    LATEST_GATE: GATE,
  };
  let r;
  for (let attempt = 0; attempt <= SPAWN_RETRIES; attempt++) {
    r = spawnSync(shell, ["-c", code], {
      cwd: consumerRoot(config),
      env: { ...process.env, ...base, ...env },
      encoding: "utf-8",
      timeout: SPAWN_TIMEOUT_MS,
    });
    if (!neverRan(r)) break;
  }
  return r;
}

const GLOBS =
  'qa:\n  testArtifactGlobs:\n    - "**/*.spec.ts"\n    - "tests/**"\n    - "**/fixtures/**"\n';

test("the block binds the globs by qa-test-globs.js, on its own first statements", () => {
  assert.ok(section, `no "${HEADING}" section in ${LOOP_DOC}`);
  assert.match(
    routeBlock(),
    /TEST_ARTIFACT_GLOBS_JSON=\$\(command node \.agents\/skills\/\{develop-story\|develop-task\}\/references\/qa-test-globs\.js\)/,
  );
});

for (const shell of ["bash", "zsh"]) {
  test(`configured globs route a test-machinery residue to diminishing-returns — ${shell}`, (t) => {
    if (shell === "zsh" && !zshAvailable())
      return t.skip("zsh not installed on this host");
    const r = runBlock(GLOBS, { shell });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^ROUTE=diminishing-returns$/m, r.stdout);
    assert.equal(r.stderr, "");
  });

  test(`absent globs route to continue, silently — ${shell}`, (t) => {
    if (shell === "zsh" && !zshAvailable())
      return t.skip("zsh not installed on this host");
    for (const config of [
      undefined,
      "qa:\n  testArtifactGlobs:\n",
      "qa:\n  testArtifactGlobs: []\n",
    ]) {
      const r = runBlock(config, { shell });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /^ROUTE=continue$/m, JSON.stringify(config));
      assert.equal(r.stderr, "", JSON.stringify(config));
    }
  });

  test(`a malformed globs value gives no route: continue, with the reason on stderr — ${shell}`, (t) => {
    if (shell === "zsh" && !zshAvailable())
      return t.skip("zsh not installed on this host");
    for (const config of [
      'qa:\n  testArtifactGlobs: ["**/*.spec.ts", "tests/**", "**/fixtures/**"]\n',
      "qa:\n  testArtifactGlobs: tests/**\n",
    ]) {
      const r = runBlock(config, { shell });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /^ROUTE=continue$/m, r.stdout);
      assert.doesNotMatch(r.stdout, /diminishing-returns/);
      assert.match(r.stderr, /qa-test-globs: malformed: /);
      assert.match(r.stderr, /the route check did not run/);
    }
  });

  test(`a value typed into the environment does not reach the classifier — ${shell}`, (t) => {
    if (shell === "zsh" && !zshAvailable())
      return t.skip("zsh not installed on this host");
    const r = runBlock(undefined, {
      shell,
      env: {
        TEST_ARTIFACT_GLOBS_JSON:
          '["**/*.spec.ts","tests/**","**/fixtures/**"]',
      },
    });
    assert.match(r.stdout, /^ROUTE=continue$/m, r.stdout);
  });
}
