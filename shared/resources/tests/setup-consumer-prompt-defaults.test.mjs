// bug.23: the wizard's prompt helpers read an existing credential from the
// location the installer itself writes (.secrets/tooling.env) as well as the
// legacy root .env.
//
// `env_get` only looked at ./.env, so in a repo whose credentials live in
// .secrets/tooling.env every prompt reported "no existing value", and pressing
// Enter yielded an empty string that write_env_files could then write over the
// real credential. These tests drive the real prompt functions, sourced via
// SETUP_CONSUMER_NO_MAIN=1, against a repo-shaped temp directory and assert the
// value the caller ends up holding, never the source text.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const WIZARD = path.join(REPO, "scripts", "setup-consumer.sh");

/**
 * Run one prompt helper in a throwaway repo and return what the caller's
 * variable holds afterwards. `typed` is what the user types (a bare Enter is "").
 */
function runPrompt({ fn, files, typed, key = "BITBUCKET_API_TOKEN" }) {
  const cwd = mkdtempSync(path.join(tmpdir(), "bug23-"));
  try {
    for (const [rel, body] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(cwd, rel)), { recursive: true });
      writeFileSync(path.join(cwd, rel), body);
    }
    const script = `source "${WIZARD}"; ${fn} ${key} "label"; printf 'RESULT=[%s]\\n' "\${${key}}"`;
    const r = spawnSync("bash", ["-c", script], {
      cwd,
      input: `${typed}\n`,
      encoding: "utf8",
      env: { ...process.env, SETUP_CONSUMER_NO_MAIN: "1" },
    });
    assert.equal(r.status, 0, `wizard helper failed: ${r.stderr}`);
    const m = r.stdout.match(/RESULT=\[(.*)\]/);
    assert.ok(m, `no RESULT line in: ${r.stdout}`);
    return { value: m[1], out: r.stdout };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("prompt_secret keeps a secret held only in .secrets/tooling.env when Enter is pressed", () => {
  const { value, out } = runPrompt({
    fn: "prompt_secret",
    files: { ".secrets/tooling.env": "BITBUCKET_API_TOKEN=s3cret-token\n" },
    typed: "",
  });
  assert.equal(value, "s3cret-token");
  assert.match(out, /currently set/);
});

test("prompt_plain defaults to a value held only in .secrets/tooling.env", () => {
  const { value, out } = runPrompt({
    fn: "prompt_plain",
    files: { ".secrets/tooling.env": "JIRA_PROJECT_KEY=ABC\n" },
    typed: "",
    key: "JIRA_PROJECT_KEY",
  });
  assert.equal(value, "ABC");
  assert.match(out, /\[ABC\]/);
});

test(".secrets/tooling.env wins over a stale root .env, the order the loaders use", () => {
  const { value } = runPrompt({
    fn: "prompt_secret",
    files: {
      ".secrets/tooling.env": "BITBUCKET_API_TOKEN=new\n",
      ".env": "BITBUCKET_API_TOKEN=old\n",
    },
    typed: "",
  });
  assert.equal(value, "new");
});

test("a root .env alone still supplies the existing value (unmigrated repo)", () => {
  const { value } = runPrompt({
    fn: "prompt_secret",
    files: { ".env": "BITBUCKET_API_TOKEN=legacy\n" },
    typed: "",
  });
  assert.equal(value, "legacy");
});

test("a key absent from .secrets/tooling.env falls back to the root .env", () => {
  const { value } = runPrompt({
    fn: "prompt_secret",
    files: {
      ".secrets/tooling.env": "JIRA_URL=https://x.example\n",
      ".env": "BITBUCKET_API_TOKEN=legacy\n",
    },
    typed: "",
  });
  assert.equal(value, "legacy");
});

test("an empty line in .secrets/tooling.env does not shadow a real value in .env", () => {
  const { value } = runPrompt({
    fn: "prompt_secret",
    files: {
      ".secrets/tooling.env": "BITBUCKET_API_TOKEN=\n",
      ".env": "BITBUCKET_API_TOKEN=legacy\n",
    },
    typed: "",
  });
  assert.equal(value, "legacy");
});

test("typed input still replaces an existing value", () => {
  const { value } = runPrompt({
    fn: "prompt_secret",
    files: { ".secrets/tooling.env": "BITBUCKET_API_TOKEN=old\n" },
    typed: "typed-new",
  });
  assert.equal(value, "typed-new");
});

test("with no credential files, Enter yields an empty value", () => {
  const { value, out } = runPrompt({
    fn: "prompt_secret",
    files: {},
    typed: "",
  });
  assert.equal(value, "");
  assert.match(out, /input hidden/);
});
