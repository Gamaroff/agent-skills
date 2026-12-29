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
  mkdirSync,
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
    // The merge commit the forge reports: "-" for none, "local" for a real commit made in the
    // fixture clone (its full SHA; "local12" for Bitbucket's 12 characters), or a literal hash.
    merge = "-",
    script = `CI_HEAD_2=${PUSHED}; PR_NUMBER=650\n${headCheck()}\necho HEAD-OK`,
  },
) {
  const root = makeConsumerRoot(REPO_ROOT, "finalise-6c-");
  writeFileSync(
    path.join(root, "skills-config.yaml"),
    `vcs: ${vcs}\ntracker: github\n`,
  );
  const gitEnv = {
    ...process.env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_AUTHOR_NAME: "t",
    GIT_AUTHOR_EMAIL: "t@example.com",
    GIT_COMMITTER_NAME: "t",
    GIT_COMMITTER_EMAIL: "t@example.com",
  };
  const g = (...a) =>
    spawnSync("git", a, {
      cwd: root,
      env: gitEnv,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
  g("init", "-q", "-b", "feature/x");
  g(
    "remote",
    "add",
    "origin",
    `git@${vcs === "bitbucket" ? "bitbucket.org" : "github.com"}:acme/wallet.git`,
  );
  let mergeSha = null;
  if (merge === "local" || merge === "local12") {
    g("commit", "--allow-empty", "-q", "--no-gpg-sign", "-m", "merge stand-in");
    mergeSha = g("rev-parse", "HEAD").stdout.trim();
    merge = merge === "local" ? mergeSha : mergeSha.slice(0, 12);
  }
  const stubDir = mkdtempSync(path.join(tmpdir(), "finalise-6c-stub-"));
  t.after(() => rmSync(stubDir, { recursive: true, force: true }));
  // The stub ignores --jq, so it prints what the real `--jq` would: number head base branch state merge.
  const { bin, argvLog } = ghStub(
    stubDir,
    [
      'case "$*" in',
      "  *reviewDecision*) echo APPROVED; exit 0 ;;",
      `  "pr view"*) echo "650 ${prHead} develop feature/x ${prState} ${merge}"; exit 0 ;;`,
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
      ...(merge === "-" ? {} : { merge_commit: { hash: merge } }),
    }),
  );
  writeFileSync(
    path.join(bin, "curl"),
    `#!/bin/sh\necho "curl $*" >> "${curlLog}"\nout=""\nwhile [ $# -gt 0 ]; do case "$1" in -o) out="$2"; shift 2 ;; *) shift ;; esac; done\n[ -n "$out" ] && cat "${body}" > "$out"\nprintf 200\n`,
    { mode: 0o755 },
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
  return { ...r, gh: lines(argvLog), curl: lines(curlLog), mergeSha, root };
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

// ── Merged arm (task 357, owner decision: option b) ─────────────────────────────────────────────
// A merged PR's head no longer follows its branch. 6c compares nothing with it, resolves the merge
// commit, and launches the poll on that commit with --commit, floor 0 and no docs-only engine.
const POLL_SHAPE = `CI_HEAD_2=${PUSHED}; PR_NUMBER=650; CI_CHECKS_1=3\n${headCheck()}\necho "POLL $POLL_HEAD \${POLL_ARGS[*]}"`;
const OTHER_HEAD = "0123456789ab".padEnd(40, "0");

for (const vcs of ["github", "bitbucket"]) {
  test(`6c merged on ${vcs}: the poll reads the merge commit, floor 0, no engine — the PR head is not compared`, (t) => {
    const r = run(t, {
      vcs,
      prHead: OTHER_HEAD,
      prState: "MERGED",
      merge: vcs === "bitbucket" ? "local12" : "local",
      script: POLL_SHAPE,
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const m = r.mergeSha;
    assert.match(
      r.stdout,
      new RegExp(
        `PR #650 is MERGED: CI reading 2 reads its merge commit ${m.slice(0, 12)}; the acceptance commit ${PUSHED.slice(0, 12)} itself is not gated`,
      ),
    );
    assert.match(r.stdout, new RegExp(`^POLL ${m} 0 --commit ${m}$`, "m"));
    assert.doesNotMatch(r.stdout, /≠ pushed acceptance head/);
  });
}

test("6c merged: a merge commit that does not resolve in this clone HALTs, naming the fetch", (t) => {
  const r = run(t, {
    vcs: "github",
    prHead: OTHER_HEAD,
    prState: "MERGED",
    merge: "e".repeat(40),
    script: POLL_SHAPE,
  });
  assert.notEqual(r.status, 0);
  assert.match(
    r.stdout,
    /HALT: PR #650 is MERGED but its merge commit 'e{40}' does not resolve in this clone — git fetch origin/,
  );
  assert.doesNotMatch(r.stdout, /^POLL /m);
});

// rev-parse resolves a ref name too, and HEAD would name the acceptance commit itself: CI would be
// read on the commit the merged arm says it did not gate (T357-QA-1). The hash form is checked first.
for (const ref of ["HEAD", "@", "feature/x"]) {
  test(`6c merged: a merge commit given as the ref name '${ref}' HALTs before any poll`, (t) => {
    const r = run(t, {
      vcs: "github",
      prHead: PUSHED,
      prState: "MERGED",
      merge: ref,
      script: POLL_SHAPE,
    });
    assert.notEqual(r.status, 0);
    assert.ok(
      r.stdout.includes(
        `HALT: PR #650 is MERGED but its merge commit '${ref}' is not a commit hash — refusing to read CI on it`,
      ),
      r.stdout,
    );
    assert.doesNotMatch(r.stdout, /^POLL /m);
  });
}

test("6c merged: no merge commit from the forge HALTs — never a pass", (t) => {
  const r = run(t, {
    vcs: "github",
    prHead: PUSHED,
    prState: "MERGED",
    script: POLL_SHAPE,
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /merge commit 'none given' does not resolve/);
});

test("6c control: an open PR keeps the head check, reading 1's floor and the docs-only engine", (t) => {
  const r = run(t, { vcs: "github", prHead: PUSHED, script: POLL_SHAPE });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(
    r.stdout,
    new RegExp(
      `^POLL ${PUSHED} 3 \\.agents/skills/finalise/references/ci-tree-equivalence\\.js$`,
      "m",
    ),
  );
  assert.doesNotMatch(r.stdout, /is MERGED/);
});

/** The later-turn reader block, dedented: the first bash fence after "**On a later turn**". */
function readerBlock() {
  const at = SKILL.indexOf("**On a later turn**, read the result");
  assert.ok(at > -1, "the reader is present");
  const from = SKILL.indexOf("```bash\n", at) + "```bash\n".length;
  const to = SKILL.indexOf("\n   ```", from);
  const text = SKILL.slice(from, to);
  assert.match(
    text,
    /CI reading 2:/,
    "non-vacuity: the cut holds the record line",
  );
  return text
    .split("\n")
    .map((l) => l.replace(/^ {3}/, ""))
    .join("\n");
}

function runReader(t, { head2, merged, result, boundHead = "", pollLog }) {
  const root = makeConsumerRoot(REPO_ROOT, "finalise-6c-reader-");
  const state = path.join(root, ".claude", "state");
  spawnSync("mkdir", ["-p", state]);
  if (pollLog)
    writeFileSync(path.join(state, "finalise-ci-poll.log"), `${pollLog}\n`);
  writeFileSync(path.join(state, "finalise-ci-head-2.txt"), `${head2}\n`);
  if (merged)
    writeFileSync(path.join(state, "finalise-ci-merged.txt"), `${merged}\n`);
  writeFileSync(path.join(state, "finalise-ci-result.txt"), `${result}\n`);
  return spawnSync(
    "bash",
    ["-c", `${boundHead ? `CI_HEAD_2=${boundHead}\n` : ""}${readerBlock()}`],
    {
      cwd: root,
      encoding: "utf8",
      env: { PATH: process.env.PATH, HOME: process.env.HOME },
    },
  );
}

const MERGE_C = "c".repeat(40);

test("6c reader: the docs-only check's reason, which the poll wrote to its log, is shown with the reading", (t) => {
  const why =
    "ci-tree-equivalence: check-failed: ci.docsOnly.checkCommand timed out after 570s";
  const r = runReader(t, {
    head2: PUSHED,
    result: `PENDING ${PUSHED} 3 1500s TREE_EQ=`,
    pollLog: `ci-tree-equivalence off: not this line\n${why}`,
  });
  assert.ok(r.stdout.split("\n").includes(why), r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /not this line/);
});

test("6c reader, merged: the record names the merge commit and says the acceptance commit was not gated", (t) => {
  // The shell may still carry the acceptance head; the merged record decides which head was polled.
  const r = runReader(t, {
    head2: MERGE_C,
    merged: `650 ${PUSHED}`,
    result: `SUCCESS ${MERGE_C} 4 30s TREE_EQ=`,
    boundHead: PUSHED,
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(
    r.stdout,
    new RegExp(
      `^CI reading 2: SUCCESS @ ${MERGE_C.slice(0, 12)} \\(merge commit of PR #650; the acceptance commit ${PUSHED.slice(0, 12)} itself was not gated\\) over 4 checks after 30s$`,
      "m",
    ),
  );
});

test("6c reader, merged: a result sampled on another commit still HALTs", (t) => {
  const r = runReader(t, {
    head2: MERGE_C,
    merged: `650 ${PUSHED}`,
    result: `SUCCESS ${PUSHED} 4 30s TREE_EQ=`,
  });
  assert.notEqual(r.status, 0);
  assert.match(
    r.stdout,
    /HALT: CI was sampled on abcdef123456, not the acceptance head cccccccccccc/,
  );
});

// Step 7's merged branch publishes `@ ${CI_HEAD_2:0:12} (merge commit of PR #N …)` in its own shell.
// A CI_HEAD_2 carried from 6a is the acceptance commit, so the branch binds it from 6c's head file
// (T357-QA-3). Cut from the `# Merged PR` comment through the closing `fi`, then print the line.
function step7Merged() {
  const at = SKILL.indexOf("# Merged PR (task 357): reading 2 was CI");
  assert.ok(at > -1, "Step 7's merged branch is present");
  const close = SKILL.indexOf("\n   fi\n", at);
  assert.ok(close > at, "the merged branch closes");
  const text = SKILL.slice(at, close + "\n   fi\n".length);
  assert.match(
    text,
    /HEAD_DESC="merge commit of PR/,
    "non-vacuity: the cut holds the label",
  );
  return (
    text
      .split("\n")
      .map((l) => l.replace(/^ {3}/, ""))
      .join("\n") + '\necho "LINE @ ${CI_HEAD_2:0:12} (${HEAD_DESC})"\n'
  );
}

function runStep7(t, { head2, merged, boundHead }) {
  const root = mkdtempSync(path.join(tmpdir(), "finalise-step7-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, ".claude", "state"), { recursive: true });
  writeFileSync(
    path.join(root, ".claude/state/finalise-ci-merged.txt"),
    `${merged}\n`,
  );
  if (head2 !== null)
    writeFileSync(
      path.join(root, ".claude/state/finalise-ci-head-2.txt"),
      `${head2}\n`,
    );
  return spawnSync("bash", ["-c", step7Merged()], {
    cwd: root,
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      CI_HEAD_2: boundHead,
      HEAD_DESC: "pushed acceptance head",
    },
  });
}

test("Step 7 merged: the published head is 6c's merge commit, even when the shell carries 6a's head", (t) => {
  const r = runStep7(t, {
    head2: MERGE_C,
    merged: `650 ${PUSHED}`,
    boundHead: PUSHED,
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(
    r.stdout.trim(),
    `LINE @ ${MERGE_C.slice(0, 12)} (merge commit of PR #650; the acceptance commit ${PUSHED.slice(0, 12)} itself was not gated)`,
  );
});

for (const [why, head2] of [
  ["no head file", null],
  ["a head file naming the acceptance commit", PUSHED],
]) {
  test(`Step 7 merged: ${why} HALTs rather than label the acceptance commit as the merge commit`, (t) => {
    const r = runStep7(t, {
      head2,
      merged: `650 ${PUSHED}`,
      boundHead: PUSHED,
    });
    assert.notEqual(r.status, 0);
    assert.match(
      r.stdout,
      /HALT: PR #650 was read on its merge commit, but \.claude\/state\/finalise-ci-head-2\.txt does not name it — re-run 6c/,
    );
    assert.doesNotMatch(r.stdout, /^LINE /m);
  });
}

test("6c reader control: an open PR's record is unchanged", (t) => {
  const r = runReader(t, {
    head2: PUSHED,
    merged: null,
    result: `SUCCESS ${PUSHED} 4 30s TREE_EQ=`,
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(
    r.stdout,
    new RegExp(
      `^CI reading 2: SUCCESS @ ${PUSHED.slice(0, 12)} over 4 checks after 30s$`,
      "m",
    ),
  );
  assert.doesNotMatch(r.stdout, /not gated/);
});
