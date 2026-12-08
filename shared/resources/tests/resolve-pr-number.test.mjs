// resolve-pr-number.test.mjs — finalise judges its own PR, not the first one its document cites
// (task 175; observation #184).
//
// finalise Step 3a read `pr_number:` and, when that was absent, the first `PR #N` anywhere in the
// body. Inside a pipeline the frontmatter never has `pr_number:` yet, so the body rule always ran,
// and three runs picked a PR their document merely cited (task.146 → #472, task.147 → #207,
// task.166 → #505). resolve-pr-number.sh reads the sources that KNOW the PR first — the caller, the
// branch, the pipeline lock — and confirms a body citation against the current branch before using
// it.
//
// Part 1 runs the resolver in a fixture repository (branch `feature/x`) with a `gh` stub, one case
// per rung, each with the rungs above it empty, under every shell in SHELLS. Part 2 pins finalise
// itself: Step 3a calls the resolver, and no finalise site derives the number from the document.

import test, { describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ROOT,
  SHELLS,
  readDoc,
  fixtureRepo,
  write,
  run,
  git,
  ghStub,
  ghCalls,
  cleanup,
} from "./lib/executed-prose.mjs";

const SCRIPT = path.join(ROOT, "shared/resources/resolve-pr-number.sh");
const DOC_DIR = "docs/tasks/task.9.fx";
const DOC = `${DOC_DIR}/task.9.fx.md`;
const SHA = "a".repeat(40);

// The stub answers what pr-read.sh asks: `gh pr view [N] --json … --jq …`, printing the jq-shaped
// line "number head base headBranch" itself. `branchPr` is the current branch's PR (null: none);
// `prs` maps a PR number to its head branch.
function stubBody({ branchPr = null, prs = {}, closing = null } = {}) {
  // A PR is a head-branch string, or { head, state, merge } for one the forge reports as merged
  // (task 357): the stub then prints pr-read.sh's six jq fields, "-" for an absent one.
  const arms = Object.entries(prs)
    .map(([n, pr]) => {
      const {
        head,
        state = null,
        merge = null,
      } = typeof pr === "string" ? { head: pr } : pr;
      const tail = state === null ? "" : ` ${state} ${merge ?? "-"}`;
      return `    ${n}) echo "${n} ${SHA} develop ${head}${tail}" ;;`;
    })
    .join("\n");
  // `gh issue view N --json closedByPullRequestsReferences --jq …`: the stub prints the jq result
  // itself — the newest closing PR's number, or nothing when the issue has none.
  const issueArm =
    closing === null
      ? ""
      : [
          'if [ "$1" = "issue" ] && [ "$2" = "view" ]; then',
          closing === "none" ? "  exit 0" : `  echo "${closing}"; exit 0`,
          "fi",
        ].join("\n");
  return [
    issueArm,
    'if [ "$1" = "pr" ] && [ "$2" = "view" ]; then',
    '  case "$3" in',
    branchPr === null
      ? "    --json) exit 1 ;;"
      : `    --json) echo "${branchPr} ${SHA} develop feature/x" ;;`,
    arms,
    "    *) exit 1 ;;",
    "  esac",
    "  exit 0",
    "fi",
    "exit 1",
  ]
    .filter(Boolean)
    .join("\n");
}

function docText({ frontmatterPr = null, body = "" } = {}) {
  const fm = ["---", "id: task.9", "type: task", "status: in-progress"];
  if (frontmatterPr !== null) fm.push(`pr_number: ${frontmatterPr}`);
  fm.push("---");
  return `${fm.join("\n")}\n\n# Task 9\n\n${body}\n`;
}

function lock(work, { dir = DOC_DIR, prUrl = "" } = {}) {
  write(
    work,
    ".claude/state/develop-pipeline.lock",
    JSON.stringify({
      skill: "develop-task",
      task_or_story_directory: dir,
      pr_url: prUrl,
    }),
  );
}

// One fixture per case: { work, bin, argvLog }.
function fixture(
  t,
  { doc, branchPr = null, prs = {}, closing = null, docPath = DOC } = {},
) {
  const f = fixtureRepo();
  t.after(() => cleanup(f.dir));
  write(f.work, docPath, doc ?? docText());
  write(f.work, "skills-config.yaml", "vcs: github\ntracker: github\n");
  const { bin, argvLog } = ghStub(f.dir, stubBody({ branchPr, prs, closing }));
  return { work: f.work, dir: f.dir, bin, argvLog };
}

const BUG_DOC = "docs/bugs/bug.5.fx/bug.5.fx.md";
const bugText = (issue) =>
  `---\nid: bug.5\ntype: bug\nstatus: fixed\n${issue === null ? "" : `github_issue: ${issue}\n`}---\n\n# Bug 5\n`;

function resolve(shell, fx, args = ["--doc", DOC, "--json"], env = {}) {
  const quoted = args.map((a) => `'${a}'`).join(" ");
  return run(shell, `bash '${SCRIPT}' ${quoted}`, {
    cwd: fx.work,
    bin: fx.bin,
    env,
  });
}

const parse = (r) => JSON.parse(r.stdout.trim());

for (const shell of SHELLS) {
  describe(`resolve-pr-number.sh rungs (${shell})`, () => {
    test("explicit: --pr wins and no gh call is made", (t) => {
      const fx = fixture(t, { branchPr: 550 });
      const r = resolve(shell, fx, ["--doc", DOC, "--pr", "7", "--json"]);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 7, source: "explicit" });
      assert.deepEqual(ghCalls(fx.argvLog), []);
    });

    test("branch: the current branch's PR beats a stale pr_number: and a cited PR", (t) => {
      const fx = fixture(t, {
        branchPr: 550,
        doc: docText({
          frontmatterPr: 999,
          body: "Follows obs #204, merged via PR #505.",
        }),
      });
      const r = resolve(shell, fx);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 550, source: "branch" });
    });

    test("lock: the lock's pr_url answers when its directory is this document's", (t) => {
      const fx = fixture(t, { doc: docText({ frontmatterPr: 552 }) });
      lock(fx.work, {
        dir: `./${DOC_DIR}/`,
        prUrl: "https://github.com/o/r/pull/551",
      });
      const r = resolve(shell, fx);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 551, source: "lock" });
    });

    test("lock: another work item's lock is skipped, never used", (t) => {
      const fx = fixture(t, { doc: docText({ frontmatterPr: 552 }) });
      write(fx.work, "docs/tasks/task.8.other/task.8.other.md", "x\n");
      lock(fx.work, {
        dir: "docs/tasks/task.8.other",
        prUrl: "https://github.com/o/r/pull/551",
      });
      const r = resolve(shell, fx);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 552, source: "frontmatter" });
      assert.match(
        r.stderr,
        /lock: the lock is for 'docs\/tasks\/task\.8\.other'/,
      );
    });

    test("frontmatter: pr_number: answers when the branch and the lock do not", (t) => {
      const fx = fixture(t, { doc: docText({ frontmatterPr: 550 }) });
      const r = resolve(shell, fx);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 550, source: "frontmatter" });
    });

    test("frontmatter: a pr_number: line in the body is not frontmatter", (t) => {
      const fx = fixture(t, {
        doc: docText({ body: "```yaml\npr_number: 789\n```" }),
      });
      const r = resolve(shell, fx);
      assert.equal(r.status, 1, r.stdout);
      assert.equal(parse(r).pr, null);
    });

    test("body: a cited PR whose head is another branch is refused — exit 1, no number", (t) => {
      const fx = fixture(t, {
        prs: { 505: "feature/obs-204" },
        doc: docText({ body: "obs #204's change merged via PR #505." }),
      });
      const r = resolve(shell, fx);
      assert.equal(r.status, 1, r.stdout);
      assert.deepEqual(parse(r), { pr: null, source: "none", reason: "none" });
      assert.match(
        r.stderr,
        /PR #505 cited, but its head branch is 'feature\/obs-204'/,
      );

      const plain = resolve(shell, fx, ["--doc", DOC]);
      assert.equal(plain.status, 1);
      assert.equal(plain.stdout, "", "a refused resolution prints no number");
    });

    test("body: a cited PR whose head IS the current branch is used", (t) => {
      const fx = fixture(t, {
        prs: { 550: "feature/x" },
        doc: docText({ body: "Implemented in PR #550." }),
      });
      const r = resolve(shell, fx);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 550, source: "body" });
    });

    // ── Merged arm (task 357) ─────────────────────────────────────────────────────────────────
    // The fixture's HEAD is on `feature/x`; the document is task.9.fx, so its own branch is
    // `feature/task.9.fx`. `ancestor` is a commit on HEAD's history; `stray` is a real commit that
    // is NOT an ancestor of HEAD (the differential oracle's "another line of history").
    function mergedFixture(t, pr, { docPath = DOC, doc } = {}) {
      const fx = fixture(t, {
        docPath,
        doc: doc ?? docText({ body: "Merged via PR #77." }),
      });
      git(fx.work, "commit", "--allow-empty", "-q", "-m", "merge stand-in");
      const ancestor = git(fx.work, "rev-parse", "HEAD").trim();
      const tree = git(fx.work, "rev-parse", "HEAD^{tree}").trim();
      const stray = git(fx.work, "commit-tree", tree, "-m", "stray").trim();
      const merge =
        pr.merge === "ancestor"
          ? ancestor
          : pr.merge === "ancestor12"
            ? ancestor.slice(0, 12)
            : pr.merge === "stray"
              ? stray
              : pr.merge;
      // The stub is already linked; its per-test behaviour is the sourced body file (ghStub).
      fs.writeFileSync(
        path.join(fx.dir, "gh-body.sh"),
        `${stubBody({ prs: { 77: { ...pr, merge } } })}\n`,
      );
      return fx;
    }

    test("body, merged: the item's own merged PR whose merge commit is an ancestor of HEAD is used", (t) => {
      const fx = mergedFixture(t, {
        head: "feature/task.9.fx",
        state: "MERGED",
        merge: "ancestor",
      });
      const r = resolve(shell, fx);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 77, source: "body" });
    });

    test("body, merged: a 12-character merge hash (Bitbucket) resolves locally and is used", (t) => {
      const fx = mergedFixture(t, {
        head: "feature/task.9.fx",
        state: "MERGED",
        merge: "ancestor12",
      });
      const r = resolve(shell, fx);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 77, source: "body" });
    });

    test("body, merged: a bug's own branch is bugfix/<stem>", (t) => {
      const fx = mergedFixture(
        t,
        { head: "bugfix/bug.5.fx", state: "MERGED", merge: "ancestor" },
        { docPath: BUG_DOC, doc: `${bugText(null)}\nFixed in PR #77.\n` },
      );
      const r = resolve(shell, fx, ["--doc", BUG_DOC, "--json"]);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 77, source: "body" });
    });

    // Differential oracle: every shape below is refused today and must stay refused.
    for (const [name, pr, msg] of [
      [
        "another item's merged PR (obs #184), even with an ancestor merge commit",
        { head: "feature/task.8.other", state: "MERGED", merge: "ancestor" },
        /merged, but its head branch is 'feature\/task\.8\.other', not this item's 'feature\/task\.9\.fx'/,
      ],
      [
        "a merged PR whose merge commit is not an ancestor of HEAD",
        { head: "feature/task.9.fx", state: "MERGED", merge: "stray" },
        /is not an ancestor of HEAD/,
      ],
      [
        "a merged PR whose merge commit is not in this clone",
        { head: "feature/task.9.fx", state: "MERGED", merge: "b".repeat(40) },
        /is not in this clone/,
      ],
      [
        "a merged PR with no merge commit from the forge",
        { head: "feature/task.9.fx", state: "MERGED", merge: "-" },
        /the forge gave no merge commit/,
      ],
      // A ref name resolves under rev-parse and names a real ancestor, so the hash form is checked
      // first (T357-QA-1): each of these confirmed PR #77 before that check.
      ...["HEAD", "HEAD~1", "@", "feature/x", "develop", "ABCDEF1"].map(
        (ref) => [
          `a merged PR whose merge commit is the ref name '${ref}', not a hash`,
          { head: "feature/task.9.fx", state: "MERGED", merge: ref },
          new RegExp(
            `merge commit '${ref.replace(/[.*+?^${}()|[\]\\~@/]/g, "\\$&")}' is not a commit hash — refused`,
          ),
        ],
      ),
      [
        "a CLOSED PR on the item's own branch",
        { head: "feature/task.9.fx", state: "CLOSED", merge: "ancestor" },
        /its head branch is 'feature\/task\.9\.fx', not 'feature\/x' — refused/,
      ],
      [
        "a DECLINED PR on the item's own branch",
        { head: "feature/task.9.fx", state: "DECLINED", merge: "ancestor" },
        /its head branch is 'feature\/task\.9\.fx', not 'feature\/x' — refused/,
      ],
      [
        "an unreadable state on the item's own branch",
        { head: "feature/task.9.fx" },
        /its head branch is 'feature\/task\.9\.fx', not 'feature\/x' — refused/,
      ],
      [
        "an open PR on another branch",
        { head: "feature/task.8.other", state: "OPEN", merge: "-" },
        /its head branch is 'feature\/task\.8\.other', not 'feature\/x' — refused/,
      ],
    ]) {
      test(`body, merged: refused — ${name}`, (t) => {
        const fx = mergedFixture(t, pr);
        const r = resolve(shell, fx);
        assert.equal(r.status, 1, r.stdout);
        assert.deepEqual(parse(r), {
          pr: null,
          source: "none",
          reason: "none",
        });
        assert.match(r.stderr, msg);
      });
    }

    test("linked-issue: a bug finalised after its PR merged resolves through its github_issue", (t) => {
      const fx = fixture(t, {
        docPath: BUG_DOC,
        doc: bugText(651),
        closing: 651,
      });
      const r = resolve(shell, fx, ["--doc", BUG_DOC, "--json"]);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 651, source: "linked-issue" });
      assert.ok(
        ghCalls(fx.argvLog).some((c) => /issue view 651/.test(c)),
        "the rung asked gh about the bug's issue",
      );
    });

    test("linked-issue: control — an issue no PR closes is a miss, never a guess", (t) => {
      const fx = fixture(t, {
        docPath: BUG_DOC,
        doc: bugText(651),
        closing: "none",
      });
      const r = resolve(shell, fx, ["--doc", BUG_DOC, "--json"]);
      assert.equal(r.status, 1, r.stdout);
      assert.deepEqual(parse(r), { pr: null, source: "none", reason: "none" });
      assert.match(r.stderr, /linked-issue: no PR is linked to issue #651/);
    });

    test("linked-issue: control — a bug with no github_issue: names the gap and asks gh nothing", (t) => {
      const fx = fixture(t, {
        docPath: BUG_DOC,
        doc: bugText(null),
        closing: 651,
      });
      const r = resolve(shell, fx, ["--doc", BUG_DOC, "--json"]);
      assert.equal(r.status, 1, r.stdout);
      assert.match(r.stderr, /linked-issue: the bug has no github_issue:/);
      assert.ok(
        !ghCalls(fx.argvLog).some((c) => /^issue /.test(c)),
        "no issue lookup without an issue",
      );
    });

    test("linked-issue: control — a task document never takes the rung", (t) => {
      const fx = fixture(t, {
        doc: `---\nid: task.9\ngithub_issue: 651\n---\n\n# Task 9\n`,
        closing: 651,
      });
      const r = resolve(shell, fx, ["--doc", DOC, "--json"]);
      assert.equal(r.status, 1, r.stdout);
      assert.ok(
        !ghCalls(fx.argvLog).some((c) => /^issue /.test(c)),
        "only a bug reads its linked issue",
      );
    });

    test("none: no source at all → exit 1 and no number", (t) => {
      const fx = fixture(t);
      const r = resolve(shell, fx, ["--doc", DOC]);
      assert.equal(r.status, 1);
      assert.equal(r.stdout, "");
    });

    test("usage errors exit 2", (t) => {
      const fx = fixture(t);
      for (const args of [
        [],
        ["--doc"],
        ["--doc", "docs/missing.md"],
        ["--doc", DOC, "--pr", "abc"],
        ["--doc", DOC, "--pr", "0"],
        ["--doc", DOC, "--bogus"],
      ]) {
        const r = resolve(shell, fx, args);
        assert.equal(
          r.status,
          2,
          `args ${JSON.stringify(args)} → ${r.status}: ${r.stderr}`,
        );
        assert.equal(r.stdout, "");
      }
    });

    test("Bitbucket: the branch rung reads the one open PR from the branch", (t) => {
      const fx = fixture(t);
      write(fx.work, "skills-config.yaml", "vcs: bitbucket\ntracker: github\n");
      git(
        fx.work,
        "config",
        "remote.origin.url",
        "git@bitbucket.org:acme/wallet.git",
      );
      const body = path.join(fx.dir, "bb-body.json");
      fs.writeFileSync(
        body,
        JSON.stringify({
          values: [
            {
              id: 601,
              source: {
                branch: { name: "feature/x" },
                commit: { hash: "abcdef123456" },
              },
              destination: { branch: { name: "develop" } },
            },
          ],
        }),
      );
      fs.writeFileSync(
        path.join(fx.bin, "curl"),
        '#!/bin/sh\nout=""\nwhile [ $# -gt 0 ]; do case "$1" in -o) out="$2"; shift 2 ;; *) shift ;; esac; done\n' +
          `[ -n "$out" ] && cat '${body}' > "$out"\nprintf 200\n`,
        { mode: 0o755 },
      );
      const r = resolve(shell, fx, ["--doc", DOC, "--json"], {
        BITBUCKET_ACCESS_TOKEN: "t",
      });
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(parse(r), { pr: 601, source: "branch" });
    });
  });
}

// ── Part 2: finalise uses the resolver, and nothing in it derives the number from the document ──

const FINALISE = "skills/finalise/SKILL.md";
const PROMPTS = [
  "shared/resources/finalise-dod-ac-prompt.md",
  "shared/resources/finalise-dod-fix-evidence-prompt.md",
];

// Each of these is a way finalise used to take a PR number from the document body.
const FORBIDDEN = [
  ["the body regex", "PR #([0-9]+)|pull/([0-9]+)"],
  ["the prompts' derivation bullet", "PR number from frontmatter"],
  ["Step 7.2's body-to-frontmatter copy", "add if only in body"],
  [
    "the bug-mode note's citation of the old rule",
    "Step 3a's existing derivation",
  ],
];

describe("finalise resolves the PR number through resolve-pr-number.sh", () => {
  test("Step 3a calls the resolver (non-vacuity floor)", () => {
    const text = readDoc(FINALISE);
    const at = text.indexOf("#### Step 3a: Prepare Shared Context");
    assert.ok(at >= 0, "finalise has no Step 3a heading");
    const end = text.indexOf("\n#### ", at + 1);
    const step3a = text.slice(at, end < 0 ? undefined : end);
    const calls = step3a
      .split("\n")
      .filter((l) => l.includes("resolve-pr-number.sh --doc "));
    assert.equal(calls.length, 1, "Step 3a calls the resolver exactly once");
    // No PR argument reaches finalise, so a `--pr` here would read a variable nothing binds.
    assert.doesNotMatch(calls[0], /--pr\b/, "Step 3a's call passes no --pr");
  });

  for (const file of [FINALISE, ...PROMPTS]) {
    test(`${file} derives no PR number from the document`, () => {
      const text = readDoc(file);
      for (const [what, literal] of FORBIDDEN) {
        assert.ok(
          !text.includes(literal),
          `${file} still carries ${what}: ${literal}`,
        );
      }
    });
  }

  test("both agent prompts read the number they are given", () => {
    for (const file of PROMPTS) {
      assert.match(
        readDoc(file),
        /The PR number is `<PR_NUMBER>`, resolved by the caller/,
        file,
      );
    }
  });
});
