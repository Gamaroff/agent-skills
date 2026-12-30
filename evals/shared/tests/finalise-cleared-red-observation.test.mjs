/**
 * task.384: finalise logs a red that one re-run cleared.
 *
 * The block is EXECUTED, extracted from skills/finalise/SKILL.md and run from a consumer-shaped root
 * against a real observation workspace. What is asserted is what lands on disk and the line the block
 * prints for the DoD running summary.
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import {
  readFileSync,
  readdirSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeConsumerRoot } from "../lib/consumer-root.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const CONSUMER_ROOT = makeConsumerRoot(REPO_ROOT, "finalise-cleared-red-");
const skill = readFileSync(
  path.join(REPO_ROOT, "skills", "finalise", "SKILL.md"),
  "utf8",
);

// The resolver refuses a workspace under /tmp or in a linked worktree, so the scratch base is the
// main checkout's, as observation-log.test.mjs does it.
function mainCheckout(here) {
  const r = spawnSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-common-dir"],
    { cwd: here, encoding: "utf8" },
  );
  const common = r.status === 0 ? r.stdout.trim() : "";
  return common ? path.dirname(common) : here;
}
const SCRATCH = path.join(mainCheckout(REPO_ROOT), ".observation-log-test-tmp");
mkdirSync(SCRATCH, { recursive: true });
after(() => rmSync(CONSUMER_ROOT, { recursive: true, force: true }));

function block(files) {
  const at = skill.indexOf("# Step 6, log a red that one re-run cleared.");
  const end = skill.indexOf("\n```", at);
  assert.ok(
    at > -1 && end > at,
    "the block is a fenced bash block in SKILL.md",
  );
  return skill
    .slice(at, end)
    .replace(/^\{failed-files\}$/m, () => files.join("\n"))
    .replace('"{run-id}"', '"4242"')
    .replace('"{sha12}"', '"abc123def456"');
}

function run(workspace, files) {
  const r = spawnSync("bash", ["-c", block(files)], {
    cwd: CONSUMER_ROOT,
    encoding: "utf8",
    env: { ...process.env, OBS_WORKSPACE: workspace },
  });
  assert.equal(r.status, 0, `the block never blocks: ${r.stderr}`);
  return r.stdout.trim().split("\n");
}

function workspaceFor(t, base = SCRATCH) {
  const dir = mkdtempSync(path.join(base, "cleared-red-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const entries = (ws) => {
  const log = path.join(ws, "skill-observations", "observation-log");
  return existsSync(log)
    ? readdirSync(log).filter((f) => /^\d+-.*\.md$/.test(f))
    : [];
};

const A = "shared/resources/tests/push-policy.test.mjs";
const B = "shared/resources/tests/ci-tree-equivalence.test.mjs";

test("one entry per file, and a file already named is not logged again", (t) => {
  const ws = workspaceFor(t);
  const [first] = run(ws, [A]);
  assert.match(
    first,
    /^observation logged: #\d+ \(.*push-policy\.test\.mjs\)$/,
  );
  assert.equal(entries(ws).length, 1);
  const body = readFileSync(
    path.join(ws, "skill-observations", "observation-log", entries(ws)[0]),
    "utf8",
  );
  assert.match(
    body,
    /`shared\/resources\/tests\/push-policy\.test\.mjs` failed in CI run 4242 at abc123def456/,
  );

  const [second] = run(ws, [A]);
  assert.match(second, /^observation not logged: #\d+ already names /);
  assert.equal(entries(ws).length, 1);
});

test("a second failing file gets its own entry, though its title resembles the first", (t) => {
  const ws = workspaceFor(t);
  const lines = run(ws, [A, B]);
  assert.equal(lines.length, 2, lines.join("\n"));
  for (const line of lines) assert.match(line, /^observation logged: #\d+ /);
  assert.equal(entries(ws).length, 2);
});

test("a workspace that cannot be used is said, writes nothing and does not block", (t) => {
  // /tmp by name: the resolver refuses it, and not a TMPDIR that points somewhere else.
  const ws = workspaceFor(t, "/tmp");
  const [line] = run(ws, [A]);
  assert.match(line, /^observation not logged: no observation workspace \(/);
  assert.deepEqual(entries(ws), []);
});
