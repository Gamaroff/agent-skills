// doc-links.js — a document's relative Markdown links resolve from its OWN
// location, against the tracked tree (task.139, obs #154). Fixture tests prove
// the extractor and the resolver — each named after the QA cycle 3 finding it
// pins — and the corpus guard at the end keeps every work-item document in
// the repository clean, with the pre-existing dead links pinned in KNOWN so
// the guard only ever tightens.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import {
  UNPREFIXED_ARTIFACTS,
  isWorkItemDocument,
  parseWorkItemName,
} from "../finalise-fix-and-recheck.mjs";

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..", "..");
const ENGINE = path.join(REPO_ROOT, "shared", "resources", "doc-links.js");
const {
  extractRelativeLinks,
  checkDocument,
  repoRoot,
  trackedSet,
  anchorsOf,
  githubSlug,
} = require(ENGINE);

const targets = (text) => extractRelativeLinks(text).map((l) => l.target);

// A fixture directory that git will NOT see as inside this repository, even
// when TMPDIR itself sits inside a worktree (CR-8): GIT_CEILING_DIRECTORIES
// stops discovery at the fixture's parent.
function withNonRepoFixture(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "doc-links-"));
  const prev = process.env.GIT_CEILING_DIRECTORIES;
  process.env.GIT_CEILING_DIRECTORIES = path.dirname(dir);
  try {
    assert.equal(
      repoRoot(dir),
      null,
      "fixture must not be inside a repository",
    );
    return fn(dir);
  } finally {
    if (prev === undefined) delete process.env.GIT_CEILING_DIRECTORIES;
    else process.env.GIT_CEILING_DIRECTORIES = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function withRepoFixture(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "doc-links-git-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: dir });
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("extractor: a quoted relative link in prose IS a link; inside a code span or fence it is not", () => {
  const text = [
    'Quoting a skill: "the one-liner is in [x § y](references/x.md)". Also `[not](a.md)`.',
    "```bash",
    "[in-fence](b.md)",
    "```",
    "See [#anchor](#only-anchor) and [abs](https://example.com/z.md) and [mail](mailto:a@b).",
    "![img](./img/pic.png) and [dir](../sibling/)",
  ].join("\n");
  assert.deepEqual(
    extractRelativeLinks(text).map((l) => `${l.line}:${l.target}`),
    ["1:references/x.md", "6:./img/pic.png", "6:../sibling/"],
  );
});

test("extractor (CR-1): a line-initial backtick run with a backtick in its info string is a code span, not a fence", () => {
  // task.42's document, line 315: a four-backtick span quoting a three-backtick fence.
  const text = [
    "```` ``` ```` or `~~~` fenced block. Then [after](after.md).",
    "",
    "Later [still-seen](later.md).",
  ].join("\n");
  const r = extractRelativeLinks(text);
  assert.deepEqual(
    r.map((l) => l.target),
    ["after.md", "later.md"],
  );
  assert.equal(r.unterminatedFence, null);
});

test("extractor (CR-1): a fence still open at EOF is reported, not silently skipped past", () => {
  const text = "[seen](a.md)\n```\n[unscanned](b.md)\n";
  const r = extractRelativeLinks(text);
  assert.deepEqual(
    r.map((l) => l.target),
    ["a.md"],
  );
  assert.equal(r.unterminatedFence, 2);
});

test("extractor: fence closers must be the same character, at least as long, and bare", () => {
  const text = [
    "~~~~",
    "[in](a.md)",
    "~~~", // shorter — does not close
    "[still-in](b.md)",
    "~~~~ trailing", // not bare — does not close
    "[still-in-2](c.md)",
    "````", // wrong character — does not close
    "[still-in-3](d.md)",
    "~~~~~",
    "[out](e.md)",
  ].join("\n");
  assert.deepEqual(targets(text), ["e.md"]);
});

test("extractor (CR-7): a backticked quotation wrapped across a line break is still code; an unmatched run is literal and bounded by its paragraph", () => {
  const wrapped = "a `[wrapped](w.md) still\ncode` then [real](r.md)\n";
  assert.deepEqual(targets(wrapped), ["r.md"]);
  // The shape task.139's own document has at line 85: an escaped backtick
  // leaves a `` run with no closer; it must not pair with a run in a later
  // paragraph and blank every link in between.
  const odd =
    "`through \\`x\\``, phrase [x](x.md)\n\nnext paragraph [y](y.md) `` tail\n";
  assert.deepEqual(targets(odd), ["x.md", "y.md"]);
});

test("extractor (C4-CR-1): CRLF input — fences open, paragraphs split, and an open fence is still reported", () => {
  assert.deepEqual(
    targets("`open [x](x.md)\r\n\r\nnext [y](y.md) ` tail\r\n[z](z.md)"),
    ["x.md", "y.md", "z.md"],
  );
  assert.deepEqual(targets("```\r\n[in](a.md)\r\n```\r\n[out](b.md)\r\n"), [
    "b.md",
  ]);
  assert.equal(
    extractRelativeLinks("```\r\n[in](a.md)\r\n").unterminatedFence,
    1,
  );
});

test("extractor (C4-CR-3): a failed code-span match does not retry from inside a backtick run", () => {
  assert.deepEqual(targets("``[x](a.md)` then [y](b.md)"), ["a.md", "b.md"]);
});

test("extractor (C4-CR-4): a fence indented inside a list item is a fence", () => {
  assert.deepEqual(
    targets(
      "- item\n\n    ```\n    [in](a.md)\n\n    [in2](b.md)\n    ```\n[out](c.md)",
    ),
    ["c.md"],
  );
});

test("extractor (C4-CR-5): a prose line shaped like a reference definition is not one; an escaped bracket is not a link", () => {
  assert.deepEqual(
    targets("[Note]: see below\n[ref]: refs/x.md\n\\[not\\](a.md) [yes](b.md)"),
    ["refs/x.md", "b.md"],
  );
});

test("extractor (CR-6): reference definitions, HTML href/src, nested brackets, <spaced targets>, titles and parenthesised targets", () => {
  const text = [
    "[ref]: references/ref.md",
    '[r2]: <refs/with space.md> "title"',
    '<a href="html/a.md">a</a> <img src="img/b.png">',
    "[see [x]](nested.md) and [t](title.md 'single') and [p](paren.md (title))",
    "[sp](<spaced target.md>) and [pp](a(b).md)",
    '[abs](http://x/y.md) <a href="https://x/y">no</a>',
  ].join("\n");
  assert.deepEqual(targets(text), [
    "references/ref.md",
    "refs/with space.md",
    "html/a.md",
    "img/b.png",
    "nested.md",
    "title.md",
    "paren.md",
    "spaced target.md",
    "a(b).md",
  ]);
});

test("resolver: resolves against the DOCUMENT's directory, not the cwd, and reports line + resolved path", () => {
  withNonRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "docs", "tasks", "task.1.x"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(dir, "skills", "s", "references"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(dir, "skills", "s", "references", "x.md"),
      "# x\n",
    );
    fs.writeFileSync(
      path.join(dir, "docs", "tasks", "task.1.x", "task.1.x.md"),
      "Quote: [x](references/x.md). Real: [self](./task.1.x.md). Up: [s](../../../skills/s/references/x.md).\n",
    );
    const r = checkDocument("docs/tasks/task.1.x/task.1.x.md", { root: dir });
    assert.equal(r.tracked, false);
    assert.equal(r.links, 3);
    assert.deepEqual(
      r.broken.map((b) => [b.line, b.target, b.resolved]),
      [[1, "references/x.md", "docs/tasks/task.1.x/references/x.md"]],
    );
  });
});

test("resolver: against a git repo it is the TRACKED tree — an untracked file on disk does not resolve", () => {
  withRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "docs"), { recursive: true });
    fs.writeFileSync(path.join(dir, "docs", "a.md"), "[b](b.md) [c](c.md)\n");
    fs.writeFileSync(path.join(dir, "docs", "b.md"), "# b\n");
    fs.writeFileSync(
      path.join(dir, "docs", "c.md"),
      "# c — on disk, untracked\n",
    );
    execFileSync("git", ["add", "docs/a.md", "docs/b.md"], { cwd: dir });
    const r = checkDocument("docs/a.md", { root: dir });
    assert.equal(r.tracked, true);
    assert.deepEqual(
      r.broken.map((b) => b.target),
      ["c.md"],
    );
  });
});

test("resolver (CR-2): the answer does not depend on the cwd — launched from a subdirectory, links that escape it still resolve", () => {
  withRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "docs", "tasks", "t"), { recursive: true });
    fs.mkdirSync(path.join(dir, "skills", "s", "references"), {
      recursive: true,
    });
    fs.writeFileSync(path.join(dir, "shared.md"), "# shared\n");
    fs.writeFileSync(
      path.join(dir, "docs", "tasks", "t", "t.md"),
      "[up](../../../shared.md) [dead](nope.md)\n",
    );
    fs.writeFileSync(
      path.join(dir, "skills", "s", "references", "doc-links.js"),
      fs.readFileSync(ENGINE),
    );
    execFileSync("git", ["add", "-A"], { cwd: dir });
    // Library call from a subdirectory root.
    const r = checkDocument("../../docs/tasks/t/t.md", {
      root: path.join(dir, "skills", "s"),
    });
    assert.equal(r.file, "docs/tasks/t/t.md");
    assert.deepEqual(
      r.broken.map((b) => b.target),
      ["nope.md"],
    );
    // CLI launched from the skill directory, addressing the engine bare.
    let out;
    try {
      execFileSync(
        "node",
        ["references/doc-links.js", "--file", "../../docs/tasks/t/t.md"],
        {
          cwd: path.join(dir, "skills", "s"),
          encoding: "utf8",
        },
      );
      assert.fail("expected exit 1");
    } catch (e) {
      out = e.stdout;
      assert.equal(e.status, 1);
    }
    assert.match(out, /^✖ docs\/tasks\/t\/t\.md:1 → nope\.md/m);
    assert.doesNotMatch(out, /shared\.md/);
  });
});

test("CLI (TQ-1, CR-9): exit 1 with ✖ lines and a FAIL summary on a dead link or an open fence (the red markers the fix-and-recheck evaluator reads); exit 0 clean; exit 2 usage — and exitCode, not exit()", () => {
  withNonRepoFixture((dir) => {
    fs.writeFileSync(path.join(dir, "bad.md"), "[dead](nope.md)\n");
    fs.writeFileSync(path.join(dir, "fence.md"), "[ok](fence.md)\n```\n");
    fs.writeFileSync(path.join(dir, "good.md"), "[self](good.md)\n");
    const run = (args) => {
      try {
        return {
          code: 0,
          out: execFileSync("node", [ENGINE, ...args], {
            cwd: dir,
            encoding: "utf8",
          }),
        };
      } catch (e) {
        return { code: e.status, out: e.stdout };
      }
    };
    const bad = run(["--file", "bad.md"]);
    assert.equal(bad.code, 1);
    assert.match(bad.out, /^✖ bad\.md:1 → nope\.md/m);
    assert.match(bad.out, /^FAIL doc-links: 1 finding\(s\) in bad\.md$/m);
    const fence = run(["--file", "fence.md"]);
    assert.equal(fence.code, 1);
    assert.match(fence.out, /^✖ fence\.md:2 → fence opened here never closes/m);
    const json = JSON.parse(run(["--file", "bad.md", "--json"]).out);
    assert.equal(json.reason, "broken");
    assert.equal(json.exitCode, 1);
    assert.equal(run(["--file", "good.md"]).code, 0);
    assert.equal(run([]).code, 2);
    assert.equal(run(["--root"]).code, 2);
    assert.equal(run(["--file"]).code, 2);
    assert.equal(run(["--file", "missing.md"]).code, 2);
    // C4-CR-8: a missing --root names --root, not the file.
    const rootErr = run(["--root", "/nope", "--file", "a.md", "--json"]);
    assert.equal(rootErr.code, 2);
    assert.match(JSON.parse(rootErr.out).error, /^--root /);
  });
  const src = fs.readFileSync(ENGINE, "utf8");
  assert.doesNotMatch(
    src,
    /process\.exit\([^)]/,
    "exit() after a stdout write truncates the write when piped (bug.3)",
  );
});

// ---------------------------------------------------------------------------
// Corpus guard: every work-item document (task, story, epic) resolves its
// relative links from its own directory. The two below were dead before this
// guard existed and are pinned by file:target (CR-10 — not by line, which an
// unrelated edit above moves); a pinned entry that is no longer dead must be
// deleted from KNOWN with its fix. The ratchet only tightens.
const KNOWN = new Set([
  "docs/tasks/task.14.implementation-report-stash-hardening/task.14.implementation-report-stash-hardening.md → ./task.14.qa.1.implementation-report-stash-hardening.md",
  "docs/tasks/task.28.develop-task-loop-iteration-audit-subagent/task.28.develop-task-loop-iteration-audit-subagent.md → ../../../../shared/resources/develop-pipeline-step-3-develop-loop.md",
]);
// "Is this a work-item document / artifact" is the evaluator's doc-id reading,
// imported — never a restated id pattern, which assumed `story.{E}.{S}` and
// stemmed a hierarchical story wrongly (task 206).
const docId = require(path.join(REPO_ROOT, "shared", "resources", "doc-id.js"));
// A work-item artifact: a doc-id name with an artifact segment, or one doc-id
// recognises as an artifact it cannot read (`task.28.validation.2026-05-10.md`,
// reason `bad-artifact`) — walked, because CI link-checks it whatever its name.
const isWorkItemArtifact = (f) => {
  const base = f.slice(f.lastIndexOf("/") + 1);
  const id = parseWorkItemName(f);
  if (id) return id.artifact !== null;
  return docId.parse(base).reason === "bad-artifact";
};

function workItemDocs() {
  return execFileSync(
    "git",
    ["ls-files", "-z", "--", "docs/tasks", "docs/prd", "docs/development"],
    {
      cwd: REPO_ROOT,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    },
  )
    .split("\0")
    .filter((f) => f && isWorkItemDocument(f));
}

test("corpus: every work-item document's relative links resolve and every fence closes (KNOWN pinned by file:target, ratchet only tightens)", () => {
  const docs = workItemDocs();
  assert.ok(
    docs.length >= 100,
    `only ${docs.length} work-item documents walked — the walk is broken, not the corpus clean`,
  );
  const repo = repoRoot(REPO_ROOT);
  const tracked = trackedSet(REPO_ROOT);
  assert.ok(
    tracked && tracked.size > 1000,
    "git ls-files returned nothing — the resolver would be answering the wrong question",
  );
  const dead = [];
  const openFences = [];
  let links = 0;
  for (const f of docs) {
    const r = checkDocument(f, { root: REPO_ROOT, tracked, repo });
    links += r.links;
    // A dead fragment is the anchor walk's (below), with its own ratchet.
    for (const b of r.broken)
      if (b.state !== "no-anchor") dead.push(`${f} → ${b.target}`);
    if (r.unterminatedFence) openFences.push(`${f}:${r.unterminatedFence}`);
  }
  assert.ok(
    links >= 200,
    `only ${links} relative links parsed across ${docs.length} documents — the extractor is blind, not the corpus link-free`,
  );
  const newDead = dead.filter((d) => !KNOWN.has(d));
  const healed = [...KNOWN].filter((k) => !dead.includes(k));
  assert.deepEqual(
    openFences,
    [],
    `fence opened and never closed — links after it were not scanned:\n  ${openFences.join("\n  ")}`,
  );
  assert.deepEqual(
    newDead,
    [],
    `dead relative link(s) in work-item documents — a quoted skill link is still a link:\n  ${newDead.join("\n  ")}`,
  );
  assert.deepEqual(
    healed,
    [],
    `KNOWN entries no longer dead — delete them so the ratchet tightens:\n  ${healed.join("\n  ")}`,
  );
});

// ---------------------------------------------------------------------------
// Corpus guard: every co-located pipeline ARTIFACT — the QA reports, DoD files,
// implementation reports, reviews and PR reviews the pipeline writes beside a
// work-item document. The walk above filters them OUT, but CI's docs-link-check
// reads every changed docs/**/*.md, and on task.139 run 2 it went red on two QA
// reports this guard could not see (task.152, obs #155). A separate ratchet, not
// a merge into KNOWN: artifacts are a larger, older corpus carrying consumer-
// layout links from before this guard existed, so they shrink their own list at
// their own pace while the document guard stays zero-tolerance. Pinned by
// file → target (links) and by file (fences) — not by line, which an unrelated
// edit above moves. Delete an entry with its fix; the ratchet only tightens.
const KNOWN_ARTIFACT_LINKS = new Set([
  "docs/tasks/task.35.okf-conformance-document-skills/task.35.plan.okf-conformance-document-skills.md → ../../shared/resources/open-knowledge-format.md",
]);
const KNOWN_ARTIFACT_FENCES = new Set([
  "docs/prd/onboarding/prd.1.onboarding/epics/epic.1.4.first-week-guided-learning-path/stories/story.1.4.4.day-4-parallel/story.1.4.4.plan.day-4-parallel.md",
  "docs/tasks/task.81.review-security-skill/task.81.bug.1.malformed-nested-fences-in-prompt.md",
]);

function artifactDocs() {
  return execFileSync(
    "git",
    ["ls-files", "-z", "--", "docs/tasks", "docs/prd", "docs/development"],
    { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
  )
    .split("\0")
    .filter(
      (f) =>
        f &&
        f.endsWith(".md") &&
        (isWorkItemArtifact(f) ||
          // The unprefixed artifacts finalise writes beside a document — the
          // evaluator's own list. The walk is a SUPERSET of what 8a admits: it
          // also reads `.bug.` reports and summaries with no document beside
          // them, because CI link-checks those too; 8a refuses both.
          UNPREFIXED_ARTIFACTS.includes(f.slice(f.lastIndexOf("/") + 1))),
    );
}

test("corpus: every co-located pipeline artifact's relative links resolve and every fence closes (KNOWN_ARTIFACT_* pinned, ratchet only tightens)", () => {
  const docs = artifactDocs();
  assert.ok(
    docs.length >= 1000,
    `only ${docs.length} artifacts walked — the walk is broken, not the corpus clean`,
  );
  // The unprefixed sprint-review summaries finalise writes are walked too
  // (112 tracked on 2026-09-26) — the floor holds the walk to the shared list.
  const unprefixed = docs.filter((f) =>
    f.endsWith("/sprint-review-summary.md"),
  );
  assert.ok(
    unprefixed.length >= 100,
    `only ${unprefixed.length} unprefixed sprint-review summaries walked — the walk has dropped UNPREFIXED_ARTIFACTS`,
  );
  const repo = repoRoot(REPO_ROOT);
  const tracked = trackedSet(REPO_ROOT);
  const dead = [];
  const openFences = [];
  let links = 0;
  for (const f of docs) {
    const r = checkDocument(f, { root: REPO_ROOT, tracked, repo });
    links += r.links;
    for (const b of r.broken)
      if (b.state !== "no-anchor") dead.push(`${f} → ${b.target}`);
    if (r.unterminatedFence) openFences.push(f);
  }
  assert.ok(
    links >= 1000,
    `only ${links} relative links parsed across ${docs.length} artifacts — the extractor is blind, not the corpus link-free`,
  );
  const newDead = dead.filter((d) => !KNOWN_ARTIFACT_LINKS.has(d));
  const healed = [...KNOWN_ARTIFACT_LINKS].filter((k) => !dead.includes(k));
  const newFences = openFences.filter((f) => !KNOWN_ARTIFACT_FENCES.has(f));
  const closedFences = [...KNOWN_ARTIFACT_FENCES].filter(
    (f) => !openFences.includes(f),
  );
  assert.deepEqual(
    newFences,
    [],
    `fence opened and never closed in an artifact — links after it were not scanned:\n  ${newFences.join("\n  ")}`,
  );
  assert.deepEqual(
    newDead,
    [],
    `dead relative link(s) in pipeline artifacts — a quoted finding that renders as a link is still a link:\n  ${newDead.join("\n  ")}`,
  );
  assert.deepEqual(
    healed,
    [],
    `KNOWN_ARTIFACT_LINKS entries no longer dead — delete them so the ratchet tightens:\n  ${healed.join("\n  ")}`,
  );
  assert.deepEqual(
    closedFences,
    [],
    `KNOWN_ARTIFACT_FENCES entries now close — delete them so the ratchet tightens:\n  ${closedFences.join("\n  ")}`,
  );
});

// ---------------------------------------------------------------------------
// Corpus guard: anchors (task 231, obs #80). Every tracked Markdown file, not
// only docs/: the fragments live mostly in skills/ and shared/ (381 checked on
// 2026-10-26, 6 of them under docs/), so a docs-only walk would hold a floor of
// six. Two ratchets, as for paths: pipeline artifacts shrink their own list at
// their own pace. Both were empty when measured — every fragment in the tree
// named a heading — so any entry here is a regression pinned on purpose.
// Pinned by file → target; delete an entry with its fix.
const KNOWN_ANCHORS = new Set([]);
const KNOWN_ARTIFACT_ANCHORS = new Set([]);

test("corpus: every fragment in a tracked Markdown file names a heading or explicit anchor (KNOWN_ANCHORS / KNOWN_ARTIFACT_ANCHORS, ratchet only tightens)", () => {
  const files = execFileSync("git", ["ls-files", "-z", "--", "*.md"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
  assert.ok(files.length >= 3000, `only ${files.length} Markdown files walked`);
  const artifacts = new Set(artifactDocs());
  const repo = repoRoot(REPO_ROOT);
  const tracked = trackedSet(REPO_ROOT);
  const dead = [];
  const deadArtifacts = [];
  let checked = 0;
  for (const f of files) {
    const r = checkDocument(f, { root: REPO_ROOT, tracked, repo });
    checked += r.anchorsChecked;
    for (const b of r.broken)
      if (b.state === "no-anchor")
        (artifacts.has(f) ? deadArtifacts : dead).push(`${f} → ${b.target}`);
  }
  // Zero dead fragments is also what a blind check reports.
  assert.ok(
    checked >= 300,
    `only ${checked} fragments checked against an anchor set — the anchor check is blind, not the corpus clean`,
  );
  for (const [found, known, name] of [
    [dead, KNOWN_ANCHORS, "KNOWN_ANCHORS"],
    [deadArtifacts, KNOWN_ARTIFACT_ANCHORS, "KNOWN_ARTIFACT_ANCHORS"],
  ]) {
    assert.deepEqual(
      found.filter((d) => !known.has(d)),
      [],
      `fragment(s) naming no heading — rename the fragment to the heading's slug, or the heading back:\n  ${found.join("\n  ")}`,
    );
    const healed = [...known].filter((k) => !found.includes(k));
    assert.deepEqual(
      healed,
      [],
      `${name} entries now resolve — delete them so the ratchet tightens:\n  ${healed.join("\n  ")}`,
    );
  }
});

// ---------------------------------------------------------------------------
// Anchors (task 231, obs #80): a fragment on a link to a .md file, and a
// same-file fragment, must name a GitHub heading slug or an explicit anchor.
test("anchors: githubSlug matches GitHub on the repository's own headings", () => {
  assert.equal(githubSlug("A — B"), "a--b");
  assert.equal(githubSlug("Key → document lookup"), "key--document-lookup");
  assert.equal(githubSlug("Step 0.1 reconciliation"), "step-01-reconciliation");
  assert.equal(
    githubSlug("Find the item's merged PR"),
    "find-the-items-merged-pr",
  );
  assert.equal(githubSlug("snake_case and Ünïcode"), "snake_case-and-ünïcode");
});

test("anchors: anchorsOf reads ATX, setext, nested and explicit anchors, suffixes duplicates, and skips fenced headings", () => {
  const a = anchorsOf(
    [
      "# Real heading",
      "## A — B",
      "## A — B",
      "```",
      "# not a heading",
      "```",
      "<a id=\"Explicit\"></a> <a name='named'></a>",
      "## `set-waiting-on.sh` rule and [a link](x.md) **bold**",
      "Setext title",
      "===",
      "- item",
      "    #### Nested in a list",
      "> ## Quoted",
    ].join("\n"),
  );
  for (const want of [
    "real-heading",
    "a--b",
    "a--b-1",
    "explicit",
    "named",
    "set-waiting-onsh-rule-and-a-link-bold",
    "setext-title",
    "nested-in-a-list",
    "quoted",
  ])
    assert.ok(a.has(want), `missing ${want}: ${[...a].join(", ")}`);
  assert.equal(
    a.has("not-a-heading"),
    false,
    "a heading inside a fence is not an anchor",
  );
});

test("anchors: a dead cross-file or same-file fragment is [no-anchor]; a live one, and a fragment on a non-.md target, pass", () => {
  withNonRepoFixture((dir) => {
    fs.writeFileSync(
      path.join(dir, "other.md"),
      '# Real heading\n\n## A — B\n\n## A — B\n\n<a id="x"></a>\n',
    );
    fs.writeFileSync(path.join(dir, "data.yml"), "k: v\n");
    fs.writeFileSync(
      path.join(dir, "doc.md"),
      [
        "# Here",
        "",
        "[ok](other.md#real-heading) [dash](other.md#a--b) [dup](other.md#a--b-1)",
        "[explicit](other.md#x) [case](other.md#Real-Heading)",
        "[yml](data.yml#anything) [self](#here)",
        "[nope](other.md#nope)",
        "[gone](#gone)",
        "`[code](other.md#in-code)`",
      ].join("\n"),
    );
    const r = checkDocument("doc.md", { root: dir });
    assert.deepEqual(
      r.broken.map((b) => [b.line, b.target, b.state]),
      [
        [6, "other.md#nope", "no-anchor"],
        [7, "#gone", "no-anchor"],
      ],
    );
    // Six cross-file .md fragments (the .yml one is not checked) and two same-file; the code span is no link.
    assert.equal(r.anchorsChecked, 8);
  });
});

test("anchors: in a repository the target's TRACKED text is read — a heading renamed on disk but not staged still answers", () => {
  withRepoFixture((dir) => {
    fs.writeFileSync(path.join(dir, "t.md"), "# Old name\n");
    fs.writeFileSync(
      path.join(dir, "a.md"),
      "[x](t.md#old-name) [y](t.md#new-name)\n",
    );
    execFileSync("git", ["add", "t.md", "a.md"], { cwd: dir });
    fs.writeFileSync(path.join(dir, "t.md"), "# New name\n");
    const r = checkDocument("a.md", { root: dir });
    assert.deepEqual(
      r.broken.map((b) => b.target),
      ["t.md#new-name"],
      "the index blob, not the disk, decides — the same tree the path check reads",
    );
  });
});

test("anchors: a tracked symlink is read through to its target — a live fragment passes, a dead one is still [no-anchor] (TASK-231-CR-1)", () => {
  withRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "sub"));
    fs.writeFileSync(
      path.join(dir, "sub", "real.md"),
      "# Real\n\n## Testing\n",
    );
    fs.symlinkSync("sub/real.md", path.join(dir, "link.md"));
    fs.symlinkSync("link.md", path.join(dir, "chain.md"));
    fs.writeFileSync(
      path.join(dir, "a.md"),
      "[x](link.md#testing) [y](chain.md#testing) [z](link.md#nope)\n",
    );
    execFileSync("git", ["add", "-A"], { cwd: dir });
    // The premise: the index blob of a symlink is its target path, not text.
    assert.equal(
      execFileSync("git", ["show", ":link.md"], {
        cwd: dir,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
      }),
      "sub/real.md",
    );
    const r = checkDocument("a.md", { root: dir });
    assert.deepEqual(
      r.broken.map((b) => `${b.target} ${b.state}`),
      ["link.md#nope no-anchor"],
      "a symlink and a chain of them answer with their target's anchors",
    );
    assert.equal(r.anchorsChecked, 3);
  });
});

test("anchors: the CLI prints [no-anchor] and exits 1", () => {
  withNonRepoFixture((dir) => {
    fs.writeFileSync(path.join(dir, "doc.md"), "# Here\n\n[x](#nope)\n");
    const r = spawnSync(
      process.execPath,
      [ENGINE, "--file", "doc.md", "--root", dir],
      {
        encoding: "utf8",
        env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) },
      },
    );
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /#nope .*\[no-anchor\]/);
  });
});

// ---------------------------------------------------------------------------
// Writer sites (task.152, obs #155): the three skills that write the co-located
// reports check each report as they write it — the cheapest place to catch a
// quoted finding that renders as a link, before a push and a CI round trip.
// Section-scoped: a mention anywhere else in the file is not the step running it.
// This proves the check is STATED at the step, not that an agent runs it.
const WRITER_SITES = [
  ["skills/qa-task/SKILL.md", "### Step 11: Write QA Report", "qa-task"],
  ["skills/qa-story/SKILL.md", "#### Output 1: QA Report File", "qa-story"],
  [
    "skills/review-pr/SKILL.md",
    "### Step 7 — Write the review report",
    "review-pr",
  ],
  // The develop pipelines' implementation report, before its first commit at
  // Step 4 (obs #198). One step doc serves all three orchestrators, so the
  // skill segment is the {a|b|c} invocation spelling.
  [
    "shared/resources/develop-pipeline-step-4-create-pr.md",
    "## Check the Report's Links",
    "{develop-story|develop-task|develop-bug}",
  ],
];

/** The section under `heading`, to the next heading of the same or a higher
 *  level — fences are skipped for heading detection only, since the report
 *  templates these sections carry are full of `#` lines. */
function section(text, heading) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l === heading);
  if (start === -1) return null;
  const level = heading.match(/^#+/)[0].length;
  let fence = null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^\s*(`{3,}|~{3,})/);
    if (m) {
      if (!fence) fence = m[1];
      else if (m[1][0] === fence[0] && m[1].length >= fence.length)
        fence = null;
      continue;
    }
    if (fence) continue;
    const h = lines[i].match(/^(#{1,6}) /);
    if (h && h[1].length <= level) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join("\n");
}

test("writer sites: qa-task Step 11, qa-story Output 1, review-pr Step 7 and develop Step 4 each stage the report and run doc-links.js on it (task.152, obs #155, #198)", () => {
  let found = 0;
  for (const [file, heading, skill] of WRITER_SITES) {
    const body = section(
      fs.readFileSync(path.join(REPO_ROOT, file), "utf8"),
      heading,
    );
    assert.ok(body, `${file}: section "${heading}" not found`);
    found++;
    assert.match(
      body,
      new RegExp(
        `node \\.agents/skills/${skill.replace(/[{}|]/g, "\\$&")}/references/doc-links\\.js --file`,
      ),
      `${file} § ${heading} does not run references/doc-links.js --file on the report it writes`,
    );
    assert.match(
      body,
      /^git add /m,
      `${file} § ${heading} does not stage before checking`,
    );
    assert.ok(
      body.indexOf("git add ") < body.indexOf("doc-links.js --file"),
      `${file} § ${heading} checks before it stages — the engine resolves against the index`,
    );
    // A path that does not exist yet makes `git add` fatal, and a fatal `git add`
    // stages NOTHING — not even the report. qa-story writes its gate after this
    // step (Output 2 / qa-gate), so its block must not name the gate; qa-task
    // writes the gate first (Step 10) and may (task.152 QA cycle 1, CR-1).
    if (skill === "qa-story") {
      const addLine = body.split("\n").find((l) => l.startsWith("git add "));
      assert.doesNotMatch(
        addLine,
        /\.gate\./,
        `${file} § ${heading} stages the gate before it is written — git add fails and stages nothing`,
      );
    }
    for (const one of skill.replace(/[{}]/g, "").split("|")) {
      assert.ok(
        fs.existsSync(
          path.join(REPO_ROOT, "skills", one, "references", "doc-links.js"),
        ),
        `skills/${one}/references/doc-links.js is not bundled — run npm run bundle`,
      );
    }
  }
  assert.equal(found, WRITER_SITES.length, "every writer section was found");
});

test("state (task.149, obs #164): a broken link says whether the target is untracked on disk or missing, and the red markers are unchanged", () => {
  withRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "docs"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, "docs", "a.md"),
      "[report](report.md) [gate](gate.yml) [ok](b.md)\n",
    );
    fs.writeFileSync(path.join(dir, "docs", "b.md"), "# b\n");
    fs.writeFileSync(
      path.join(dir, "docs", "report.md"),
      "# written, not committed\n",
    );
    execFileSync("git", ["add", "docs/a.md", "docs/b.md"], { cwd: dir });

    const r = checkDocument("docs/a.md", { root: dir });
    assert.deepEqual(
      r.broken.map((b) => [b.target, b.state]),
      [
        ["report.md", "untracked"],
        ["gate.yml", "missing"],
      ],
    );

    let out;
    try {
      execFileSync("node", [ENGINE, "--file", "docs/a.md"], {
        cwd: dir,
        encoding: "utf8",
      });
    } catch (e) {
      out = e.stdout;
    }
    assert.match(out, /^✖ docs\/a\.md:1 → report\.md .*\[untracked\]$/m);
    assert.match(out, /^✖ docs\/a\.md:1 → gate\.yml .*\[missing\]$/m);
    assert.match(out, /^FAIL doc-links: 2 finding\(s\) in docs\/a\.md$/m);
  });
});

test("state (task.149): outside a repository the disk was already read, so a broken link can only be missing", () => {
  withNonRepoFixture((dir) => {
    fs.writeFileSync(path.join(dir, "a.md"), "[x](x.md)\n");
    const r = checkDocument("a.md", { root: dir });
    assert.equal(r.tracked, false);
    assert.deepEqual(
      r.broken.map((b) => b.state),
      ["missing"],
    );
  });
});

test("state (task.149 CR-2): a gitignored target on disk is ignored, not untracked — it can never be committed", () => {
  withRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "docs"), { recursive: true });
    fs.writeFileSync(path.join(dir, ".gitignore"), "*.log\n");
    fs.writeFileSync(
      path.join(dir, "docs", "a.md"),
      "[log](run.log) [new](new.md)\n",
    );
    fs.writeFileSync(path.join(dir, "docs", "run.log"), "x\n");
    fs.writeFileSync(path.join(dir, "docs", "new.md"), "# new\n");
    execFileSync("git", ["add", ".gitignore", "docs/a.md"], { cwd: dir });
    const r = checkDocument("docs/a.md", { root: dir });
    assert.deepEqual(
      r.broken.map((b) => [b.target, b.state]),
      [
        ["run.log", "ignored"],
        ["new.md", "untracked"],
      ],
    );
  });
});

test("state (TASK-149-BUG-4): a case-mismatched link is missing on every filesystem, and a link above the repository is outside-repo — never untracked", () => {
  withRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "docs"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, "docs", "a.md"),
      "[r](Report.md) [d](../Docs/b.md) [o](../../outside.md) [ok](new.md)\n",
    );
    fs.writeFileSync(path.join(dir, "docs", "report.md"), "# r\n");
    fs.writeFileSync(path.join(dir, "docs", "b.md"), "# b\n");
    fs.writeFileSync(path.join(dir, "docs", "new.md"), "# new\n");
    fs.writeFileSync(path.join(path.dirname(dir), "outside.md"), "# o\n");
    try {
      execFileSync("git", ["add", "docs/a.md"], { cwd: dir });
      const r = checkDocument("docs/a.md", { root: dir });
      assert.deepEqual(
        r.broken.map((b) => [b.target, b.state]),
        [
          ["Report.md", "missing"],
          ["../Docs/b.md", "missing"],
          ["../../outside.md", "outside-repo"],
          ["new.md", "untracked"],
        ],
      );
    } finally {
      fs.rmSync(path.join(path.dirname(dir), "outside.md"), { force: true });
    }
  });
});

test("state (TASK-149 CR3-1): a symlinked link target is untracked only when it leads to something real inside the repository", () => {
  withRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "docs"), { recursive: true });
    fs.writeFileSync(path.join(dir, "docs", "real.md"), "# r\n");
    fs.symlinkSync("real.md", path.join(dir, "docs", "inside.md"));
    fs.symlinkSync("nowhere.md", path.join(dir, "docs", "dangling.md"));
    fs.symlinkSync(os.tmpdir(), path.join(dir, "docs", "ext"));
    fs.writeFileSync(
      path.join(dir, "docs", "a.md"),
      "[i](inside.md) [d](dangling.md) [e](ext)\n",
    );
    execFileSync("git", ["add", "docs/a.md", "docs/real.md"], { cwd: dir });
    const r = checkDocument("docs/a.md", { root: dir });
    assert.deepEqual(
      r.broken.map((b) => [b.target, b.state]),
      [
        ["inside.md", "untracked"],
        ["dangling.md", "missing"],
        ["ext", "outside-repo"],
      ],
    );
  });
});

// task.158 — checkDocument returns every link's resolved path (resolved and
// broken alike), so qa-read-back can ask "does this document link X?" with the
// one resolution rule rather than a second one. Fragments are stripped and `./`
// is normalised away; a pure-anchor link resolves to nothing and is not listed.
test("resolver: `resolved[]` lists every link's repository-relative path, resolved and broken alike (task.158)", () => {
  withNonRepoFixture((dir) => {
    fs.mkdirSync(path.join(dir, "docs", "t"), { recursive: true });
    fs.writeFileSync(path.join(dir, "docs", "t", "g.yml"), "x\n");
    fs.writeFileSync(
      path.join(dir, "docs", "t", "t.md"),
      // `# Only` makes `#only` a live same-file anchor (task 231 checks them), so
      // every broken entry below is a path, as this test is about.
      "# Only\n\n[g](./g.yml) [q](q.md#part) [up](../u.md) [a](#only)\n",
    );
    const r = checkDocument("docs/t/t.md", { root: dir });
    assert.deepEqual(r.resolved, ["docs/t/g.yml", "docs/t/q.md", "docs/u.md"]);
    assert.deepEqual(
      r.broken.map((b) => b.resolved),
      ["docs/t/q.md", "docs/u.md"],
      "the broken ones are listed in resolved[] too",
    );
  });
});

// task.158 — one containment predicate per module system: the ESM isWithin in
// qa-execute-snippets.mjs and the CJS isWithin in doc-links.js, held to one case
// table. A third hand copy (security-probe's bare startsWith("..")) is what
// drifted; `..name` is the case that separates the right test from the wrong one.
test("isWithin parity: the ESM and the CJS definitions agree on one case table (task.158)", async () => {
  const { isWithin: esm } = await import("../qa-execute-snippets.mjs");
  const { isWithin: cjs } = require(ENGINE);
  const CASES = [
    ["/a/b", "/a/b", true],
    ["/a/b", "/a/b/c", true],
    ["/a/b", "/a/b/..c", true],
    ["/a/b", "/a/b/..c/d", true],
    ["/a/b", "/a/b/c/../d", true],
    ["/a/b", "/a", false],
    ["/a/b", "/a/bc", false],
    ["/a/b", "/a/..b/c", false],
    ["/a/b", "/a/b/../x", false],
    ["/a/b", "/a/b/c/../../../x", false],
    ["/", "/var/x", true],
    ["/a/b", "/x/y", false],
  ];
  for (const [p, c, want] of CASES) {
    assert.equal(esm(p, c), want, `esm(${p}, ${c})`);
    assert.equal(cjs(p, c), want, `cjs(${p}, ${c})`);
  }
});

test("task 253: a link whose text spans a newline reports the line its target sits on, as an additive targetLine", () => {
  const links = extractRelativeLinks(
    "a\n[multi\nline](../x.md)\n[one](../y.md)\n",
  );
  // `line` keeps its meaning (where the link opens); only a multi-line link gains targetLine.
  assert.deepEqual(
    [...links],
    [
      { target: "../x.md", line: 2, targetLine: 3 },
      { target: "../y.md", line: 4 },
    ],
  );
});

test("task 253: targetLine tracks a three-line link text and is absent for a link inside a fence", () => {
  const text = "[a\nb\nc](../x.md)\n```\n[e\nf](../z.md)\n```\n";
  assert.deepEqual(
    [...extractRelativeLinks(text)],
    [{ target: "../x.md", line: 1, targetLine: 3 }],
  );
});
