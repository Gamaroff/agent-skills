// finalise Step 6c — the PR head check, EXECUTED from SKILL.md (task 351, phase 4).
//
// 6c confirms the PR's head is the commit 6a just pushed before it gates CI. It read the head with
// `gh pr view … headRefOid`, which cannot address a Bitbucket PR, so every Bitbucket run HALTed on an
// empty head. The check now reads through pr-read.sh. This test cuts the check out of the shipped
// block and runs it against a stub forge on each side: GitHub (a `gh` stub, no curl) and Bitbucket (a
// `curl` stub, no gh, a 12-character head).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeConsumerRoot } from "../lib/consumer-root.mjs";
import { ghStub } from "../../../shared/resources/tests/lib/executed-prose.mjs";

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
);
const SKILL = readFileSync(
  path.join(REPO_ROOT, "skills", "finalise", "SKILL.md"),
  "utf8",
);

/** The 6c lines from the input guard through the head comparison, dedented. */
function headCheck() {
  const at = SKILL.indexOf("6c. **Second CI reading");
  assert.ok(at > -1, "6c is present");
  const from = SKILL.indexOf(': "${CI_HEAD_2:?', at);
  const to = SKILL.indexOf("# Bounded poll", from);
  assert.ok(from > at && to > from, "the head check's anchors are present");
  const text = SKILL.slice(from, to);
  assert.match(text, /pr_read --pr/, "non-vacuity: the cut holds the read");
  return text
    .split("\n")
    .map((l) => l.replace(/^ {3}/, ""))
    .join("\n");
}

/** Step 3a's one PR read (task 351): from `PR_STATE=unknown` through its `**PR state:**` printf. */
function step3aRead() {
  const at = SKILL.indexOf("#### Step 3a: Prepare Shared Context");
  assert.ok(at > -1, "Step 3a is present");
  const from = SKILL.indexOf("PR_STATE=unknown; PR_BASE=", at);
  const end = SKILL.indexOf("printf '**PR state:**", from);
  assert.ok(from > at && end > from, "Step 3a's PR read anchors are present");
  return SKILL.slice(from, SKILL.indexOf("\n", end));
}

const PUSHED = "abcdef1234567890abcdef1234567890abcdef12";

function run(
  t,
  {
    vcs,
    prHead,
    prState = "OPEN",
    script = `CI_HEAD_2=${PUSHED}; PR_NUMBER=650\n${headCheck()}\necho HEAD-OK`,
  },
) {
  const root = makeConsumerRoot(REPO_ROOT, "finalise-6c-");
  writeFileSync(
    path.join(root, "skills-config.yaml"),
    `vcs: ${vcs}\ntracker: github\n`,
  );
  const stubDir = mkdtempSync(path.join(tmpdir(), "finalise-6c-stub-"));
  t.after(() => rmSync(stubDir, { recursive: true, force: true }));
  // The stub ignores --jq, so it prints what the real `--jq` would: number head base branch state merge.
  const { bin, argvLog } = ghStub(
    stubDir,
    [
      'case "$*" in',
      "  *reviewDecision*) echo APPROVED; exit 0 ;;",
      `  "pr view"*) echo "650 ${prHead} develop feature/x ${prState} -"; exit 0 ;;`,
      "esac",
      "exit 9",
    ].join("\n"),
  );
  const curlLog = path.join(stubDir, "curl.log");
  const body = path.join(stubDir, "bb.json");
  writeFileSync(
    body,
    JSON.stringify({
      id: 650,
      state: prState,
      source: {
        commit: { hash: prHead.slice(0, 12) },
        branch: { name: "feature/x" },
      },
      destination: { branch: { name: "develop" } },
    }),
  );
  writeFileSync(
    path.join(bin, "curl"),
    `#!/bin/sh\necho "curl $*" >> "${curlLog}"\nout=""\nwhile [ $# -gt 0 ]; do case "$1" in -o) out="$2"; shift 2 ;; *) shift ;; esac; done\n[ -n "$out" ] && cat "${body}" > "$out"\nprintf 200\n`,
    { mode: 0o755 },
  );
  const g = (...a) =>
    spawnSync("git", a, {
      cwd: root,
      maxBuffer: 256 * 1024 * 1024,
      env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" },
    });
  g("init", "-q", "-b", "feature/x");
  g(
    "remote",
    "add",
    "origin",
    `git@${vcs === "bitbucket" ? "bitbucket.org" : "github.com"}:acme/wallet.git`,
  );
  const r = spawnSync("bash", ["-c", script], {
    cwd: root,
    encoding: "utf8",
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      HOME: process.env.HOME,
      CI: "true",
      GIT_CONFIG_GLOBAL: "/dev/null",
      ...(vcs === "bitbucket" ? { BITBUCKET_ACCESS_TOKEN: "t" } : {}),
    },
  });
  const lines = (f) =>
    existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean) : [];
  return { ...r, gh: lines(argvLog), curl: lines(curlLog) };
}

test("6c on Bitbucket: a 12-character head that matches the pushed commit passes, with no gh call", (t) => {
  const r = run(t, { vcs: "bitbucket", prHead: PUSHED });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /HEAD-OK/);
  assert.deepEqual(r.gh, [], "a Bitbucket run calls no gh");
  assert.ok(r.curl.length > 0);
});

test("6c on Bitbucket: a head that differs HALTs, naming both", (t) => {
  const r = run(t, {
    vcs: "bitbucket",
    prHead: "0123456789ab".padEnd(40, "0"),
  });
  assert.notEqual(r.status, 0);
  assert.match(
    r.stdout,
    /HALT: PR head 0123456789ab ≠ pushed acceptance head abcdef123456/,
  );
});

test("6c on GitHub: the head is read through gh, with no curl call", (t) => {
  const r = run(t, { vcs: "github", prHead: PUSHED });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /HEAD-OK/);
  assert.deepEqual(r.curl, [], "a GitHub run makes no REST call");
  assert.ok(r.gh.some((c) => c.startsWith("pr view 650")));
});

test("6c: a failed read HALTs — an empty head is never a match", (t) => {
  const r = run(t, { vcs: "bitbucket", prHead: PUSHED });
  assert.equal(r.status, 0, "premise");
  const root = makeConsumerRoot(REPO_ROOT, "finalise-6c-");
  writeFileSync(path.join(root, "skills-config.yaml"), "vcs: bitbucket\n");
  // No credential, so pr_read fails before any request.
  const f = spawnSync(
    "bash",
    ["-c", `CI_HEAD_2=${PUSHED}; PR_NUMBER=650\n${headCheck()}\necho HEAD-OK`],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        GIT_CONFIG_GLOBAL: "/dev/null",
      },
    },
  );
  assert.notEqual(f.status, 0);
  assert.doesNotMatch(f.stdout, /HEAD-OK/);
  assert.match(f.stdout, /HALT: PR head {2}≠ pushed acceptance head/);
});

// ── Step 3a: the one PR read that feeds the AC agent (task 351) ─────────────────────────────────
const step3a = () =>
  `PR_NUMBER=650\n${step3aRead()}\necho "BOUND $PR_STATE|$PR_BASE|$PR_REVIEW_DECISION"`;

test("Step 3a on Bitbucket: state and base are bound with no gh call; the review decision stays unknown", (t) => {
  const r = run(t, {
    vcs: "bitbucket",
    prHead: PUSHED,
    prState: "DECLINED",
    script: step3a(),
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(
    r.stdout,
    /^BOUND CLOSED\|develop\|unknown$/m,
    "DECLINED reads as CLOSED",
  );
  assert.match(
    r.stdout,
    /^\*\*PR state:\*\* CLOSED \(base develop, review unknown\)$/m,
  );
  assert.deepEqual(r.gh, [], "a Bitbucket run calls no gh");
});

test("Step 3a on GitHub: state, base and review decision are bound with no curl call", (t) => {
  const r = run(t, {
    vcs: "github",
    prHead: PUSHED,
    prState: "MERGED",
    script: step3a(),
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^BOUND MERGED\|develop\|APPROVED$/m);
  assert.deepEqual(r.curl, [], "a GitHub run makes no REST call");
});
