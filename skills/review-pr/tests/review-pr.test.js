"use strict";
/**
 * review-pr contract tests.
 * Prose-driven skill — assert the structural invariants of the SKILL.md + the
 * conformance prompt: dual-platform coverage, the six-rung resolution cascade,
 * the two lenses, the deterministic verdict, and the guarantees that make this
 * skill advisory (it never approves a PR and never writes a gate file).
 *
 * Run: node --test 'skills/review-pr/tests/*.test.js'
 *      (the directory form `node --test skills/review-pr/tests/` fails MODULE_NOT_FOUND here)
 */

const fs = require("fs");
const path = require("path");
const test = require("node:test");
const assert = require("node:assert/strict");

const ROOT = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const SKILL = read("SKILL.md");
const { spawnSync } = require("child_process");
const os = require("os");

// ---------------------------------------------------------------------------
// Shell helpers (task.176). zsh is the macOS default, so every snippet and the parser run under
// both shells where zsh exists. No rc files: zsh reads ~/.zshenv even under `-c`.
// ---------------------------------------------------------------------------
const hasZsh = spawnSync("zsh", ["-c", "true"]).status === 0;
const SHELLS = hasZsh ? ["bash", "zsh"] : ["bash"];
const PARSER = path.join(ROOT, "scripts", "parse-target.sh");
const shArgv = (shell, rest) =>
  shell === "zsh" ? ["-f", ...rest] : ["--noprofile", "--norc", ...rest];

function parseTarget(shell, target) {
  const args = target === undefined ? [PARSER] : [PARSER, target];
  const r = spawnSync(shell, shArgv(shell, args), { encoding: "utf8" });
  const fields = {};
  for (const line of r.stdout.split("\n").filter(Boolean)) {
    const i = line.indexOf("=");
    fields[line.slice(0, i)] = line.slice(i + 1);
  }
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, fields };
}

function runScript(shell, script, opts = {}) {
  return spawnSync(shell, shArgv(shell, ["-c", script]), {
    encoding: "utf8",
    ...opts,
  });
}

const section = (from, to) => {
  const a = SKILL.indexOf(from);
  const b = SKILL.indexOf(to, a + 1);
  assert.ok(a > -1 && b > a, `section ${from} … ${to} found`);
  return SKILL.slice(a, b);
};
const bashBlocks = (text) =>
  [...text.matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]);
const CONFORMANCE = read("references/pr-conformance-prompt.md");

// ---------------------------------------------------------------------------
// Frontmatter
// ---------------------------------------------------------------------------
test("SKILL.md declares name: review-pr", () => {
  assert.match(SKILL, /^---[\s\S]*?\nname:\s*review-pr\s*\n/);
});

test("description stays within the ~150-word validator ceiling", () => {
  const m = SKILL.match(/\ndescription:\s*'([\s\S]*?)'\s*\n/);
  assert.ok(m, "description present and single-quoted");
  const words = m[1].trim().split(/\s+/).length;
  assert.ok(words <= 150, `description is ${words} words (must be <= 150)`);
});

test("frontmatter carries only the two authored fields", () => {
  const fm = SKILL.match(/^---\n([\s\S]*?)\n---/)[1];
  assert.doesNotMatch(
    fm,
    /^managed-by:/m,
    "managed-by is injected at package time",
  );
  assert.doesNotMatch(fm, /^source:/m, "source is injected at package time");
});

// ---------------------------------------------------------------------------
// Arguments — every documented flag appears in the Arguments table
// ---------------------------------------------------------------------------
test("every argument is declared in the Arguments table", () => {
  const table = SKILL.match(/## Arguments[\s\S]*?\n## Workflow/)[0];
  for (const arg of [
    "`target`",
    "`--effort`",
    "`--comment`",
    "`--no-code`",
    "`--no-docs`",
  ]) {
    assert.ok(table.includes(arg), `${arg} present in the Arguments table`);
  }
});

test("--effort is not merely declared — its behaviour is defined", () => {
  // Regression guard: the reviewed task document declared --effort in the
  // arguments list and defined it nowhere. An argument with no behaviour is a
  // promise the implementer cannot keep.
  assert.match(SKILL, /\*\*Effort\*\* scales coverage/);
  assert.match(SKILL, /low` \/ `medium`/);
  assert.match(SKILL, /high` \/ `max`/);
  assert.match(SKILL, /Fold the resolved `--effort` into both dispatches/);
});

// ---------------------------------------------------------------------------
// Platform: both VCS platforms, and the VCS-vs-TRACKER axis
// ---------------------------------------------------------------------------
test("both sourced helpers are guarded with || exit 1", () => {
  assert.match(SKILL, /source references\/resolve-platform\.sh \|\| exit 1/);
  assert.match(SKILL, /source references\/bitbucket-auth\.sh \|\| exit 1/);
});

test("PR-shaped work branches on VCS, not TRACKER", () => {
  // /review-code Step 4 branches on TRACKER for PR comments, which misroutes in
  // a Bitbucket-VCS + GitHub-tracker repo. This skill must not repeat that.
  assert.match(
    SKILL,
    /Branch on `\$VCS` for everything PR-shaped, on `\$TRACKER` for everything issue-shaped/,
  );
  assert.match(SKILL, /PLATFORM="\$VCS"/);
});

test("Bitbucket auth is verified by status code, not by list length", () => {
  assert.match(SKILL, /404, not 401/);
  assert.match(SKILL, /-w "%\{http_code\}"/);
});

test("both platforms have a PR-resolution path and a comment path", () => {
  const resolve = SKILL.match(
    /### Step 1 — Resolve the PR[\s\S]*?### Step 2/,
  )[0];
  assert.match(resolve, /gh pr view/);
  assert.match(resolve, /\$\{BB_API\}/);

  const comment = SKILL.match(/### Step 8 — `--comment`[\s\S]*?### Step 9/)[0];
  assert.match(comment, /gh pr comment/);
  assert.match(comment, /pullrequests\/\$\{PR_NUMBER\}\/comments/);
});

// ---------------------------------------------------------------------------
// The resolution cascade — the new primitive
// ---------------------------------------------------------------------------
test("all six resolution rungs are documented in order", () => {
  const step2 = SKILL.match(
    /### Step 2 — Resolve the work item[\s\S]*?### Step 3 —/,
  )[0];
  for (const rung of [
    "branch stem",
    "pr_number",
    "gate `pr:`",
    "tracker issue",
    "Explore",
    "none",
  ]) {
    assert.ok(step2.includes(rung), `rung "${rung}" documented`);
  }
});

test("rung 4 matches a Jira key as well as a GitHub issue ref", () => {
  // A Bitbucket PR description carries PROJ-123, never #N. Matching only the
  // GitHub shape makes rung 4 dead on the Bitbucket + Jira combination.
  assert.match(SKILL, /\[A-Z\]\+-\[0-9\]\+/);
  assert.match(SKILL, /never `#\{N\}`/);
});

test("the exclusion filter names all ten artifact segments", () => {
  // task.176: `.request.` carries the work item's own jira_key, so without it a key lookup
  // returns two files and the work item is ambiguous.
  const filter = SKILL.match(/\.qa\.[\s\S]{0,200}?\.request\./)[0];
  for (const seg of [
    ".qa.",
    ".gate.",
    ".bug.",
    ".implementation.",
    ".review.",
    ".dod.",
    ".plan.",
    ".handover.",
    ".pr-review.",
    ".request.",
  ]) {
    assert.ok(filter.includes(seg), `exclusion segment ${seg} present`);
  }
});

test("resolution greps are anchored and recursive (no ** globs, no prefix matches)", () => {
  const step2 = SKILL.match(
    /### Step 2 — Resolve the work item[\s\S]*?### Step 3 —/,
  )[0];
  // Scope to the cascade TABLE ROWS. The explanatory note under the table deliberately quotes
  // `docs/**/` to explain why it is avoided, so an unscoped doesNotMatch flags the documentation
  // rather than the mechanism.
  const rows = step2
    .split("\n")
    .filter((l) => /^\| \d+ \|/.test(l))
    .join("\n");
  assert.ok(rows.length > 0, "cascade table rows found");
  // CR-2: `docs/**/` needs globstar, which is off by default — it matched 0 of 110 gate files.
  assert.doesNotMatch(rows, /docs\/\*\*\//, "no ** glob may survive in a rung");
  assert.match(rows, /grep -rl --include='\*\.gate\.\*\.yml'/);
  assert.match(rows, /find docs -type f/);
  // CR-1: an unanchored pr_number grep makes PR 28 resolve to pr_number: 281. Since task.177 rung 2
  // is the §0a lookup, whose anchoring the "rung 2 (§0a, pr_number)" tests below execute.
  assert.match(rows, /\| 2 \| `pr_number` \| \[§0a Key → document lookup\]/);
  assert.match(rows, /KEY_FIELD=pr_number KEY_VALUE=\$PR_NUMBER/);
  assert.doesNotMatch(
    rows,
    /grep -rlE "\^pr_number:/,
    "no bare pr_number grep survives in a rung",
  );
});

test("no shell snippet depends on bash-only glob behaviour", () => {
  // CR-1: a multi-glob `ls` aborts entirely under zsh (macOS default) when any one glob has no
  // match, so one absent artifact kind silently suppresses every kind that IS present. Verified
  // live: 0 files under zsh vs 7 under bash on a directory with no *.bug.*.md.
  const step3 = SKILL.match(
    /### Step 3 — Collect the paper trail[\s\S]*?### Step 3b/,
  )[0];
  const bash = step3.match(/```bash\n([\s\S]*?)```/)[1];
  assert.doesNotMatch(
    bash,
    /^\s*ls\s+"\$D"/m,
    "no multi-glob ls in the collection block",
  );
  assert.match(bash, /find "\$D" -maxdepth 1 -name/);
  assert.match(SKILL, /must behave identically under bash and zsh/);
});

test("the Bitbucket web PR URL form is recognised", () => {
  // CR-2: the arm matched only the API path `pullrequests`, so a pasted Bitbucket web URL
  // (`/pull-requests/N`) fell through to the branch arm. Since task.176 the parser owns the
  // arm, so the guard runs it instead of grepping for a case pattern.
  const out = parseTarget(
    "bash",
    "https://bitbucket.org/ws/repo/pull-requests/7",
  );
  assert.equal(out.status, 0, out.stderr);
  assert.deepEqual(out.fields, {
    kind: "pr",
    pr: "7",
    host: "bitbucket.org",
    repo: "ws/repo",
  });
});

test("a branch target reaches the PR resolver instead of resolving the current branch", () => {
  // CR-3: `gh pr view "${PR:-}"` with an empty argument resolves the CURRENT branch's PR, so
  // `/review-pr some-other-branch` silently reviewed the wrong PR. Verified: `gh pr view ""`
  // returns the current branch's number.
  assert.match(SKILL, /gh pr view "\$\{PR:-\$BRANCH\}"/);
  assert.doesNotMatch(SKILL, /gh pr view "\$\{PR:-\}"/);
});

test("the Bitbucket diff fallback follows redirects and rejects an empty patch", () => {
  // CR-5: the /diff endpoint redirects; `curl -sf` without -L exits 0 having written nothing.
  assert.match(SKILL, /curl -sfL/);
  const step4 = SKILL.match(/### Step 4 — Build the diff[\s\S]*?### Step 5/)[0];
  assert.match(step4, /Diff fallback produced an empty patch/);
});

test("auto-generated files are excluded from the reviewed diff", () => {
  // RV-2: 30 of 55 files on this skill's own PR were byte-identical bundle copies, ~23k of
  // 24,253 lines. Step 4 previously gave no guidance, so the scoping had to be done by hand.
  const step4 = SKILL.match(/### Step 4 — Build the diff[\s\S]*?### Step 5/)[0];
  assert.match(step4, /:\(exclude\)\*\/references\/\*/);
  assert.match(step4, /AUTO-GENERATED/);
});

test("target is parsed into PR and BRANCH before Step 1 uses them", () => {
  // CR-4: Step 1 dereferenced ${PR} and $BRANCH with no step binding them.
  const idx0b = SKILL.indexOf("### Step 0b — Parse `target`");
  const idx1 = SKILL.indexOf("### Step 1 — Resolve the PR");
  assert.ok(idx0b > -1, "Step 0b exists");
  assert.ok(idx0b < idx1, "Step 0b precedes Step 1");
  assert.match(SKILL, /BRANCH=\$\(git branch --show-current\)/);
});

test("the diff step checks its exit status so a merged PR falls back", () => {
  // CR-5: an unchecked fetch made the documented "audit a merged PR" case report "no changes".
  // Assert the CONDITIONAL ITSELF inside the fenced block — `USE_API_DIFF=1` also appears in the
  // cross-fork prose below, so a bare match on that token survives deleting the guard entirely.
  const step4 = SKILL.match(/### Step 4 — Build the diff[\s\S]*?### Step 5/)[0];
  const bash = step4.match(/```bash\n([\s\S]*?)```/)[1];
  assert.match(
    bash,
    /if git fetch -q origin/,
    "the fetch is inside a conditional",
  );
  assert.match(
    bash,
    /&&\s*\n?\s*git diff/,
    "the diff is chained on the fetch succeeding",
  );
  assert.match(
    bash,
    /\[ -s "\$DIFF_FILE" \]/,
    "an empty patch is treated as failure",
  );
  assert.match(
    bash,
    /USE_API_DIFF=1/,
    "the else branch sets the fallback flag",
  );
  assert.match(step4, /deleted/i, "the merged-PR rationale is stated");
});

test("the comment body file is assigned before use and cleaned up", () => {
  // CR-3: $BODY_FILE was consumed by three commands and assigned by none.
  const assign = SKILL.indexOf('BODY_FILE="$(mktemp');
  const firstUse = SKILL.indexOf("${BODY_FILE}");
  assert.ok(assign > -1, "BODY_FILE is assigned");
  assert.ok(assign < firstUse, "assignment precedes first use");
  assert.match(SKILL, /rm -f "\$DIFF_FILE" "\$BODY_FILE"/);
});

test("the Bitbucket marker scan is not limited to the first page", () => {
  // CR-7: the default pagelen meant a busy PR never found the marker and posted a duplicate.
  assert.match(SKILL, /comments\?pagelen=100/);
});

test("story documents are globbed, not assumed to live in docs/stories/", () => {
  assert.match(SKILL, /not\*\* in `docs\/stories\/`/);
  assert.match(SKILL, /never assume one root/);
});

// ---------------------------------------------------------------------------
// Artifact collection
// ---------------------------------------------------------------------------
test("all eight artifact kinds are collected", () => {
  // Scope to the fenced bash block and match the GLOB form. Matching bare words against the whole
  // Step 3 section passed even with the globs deleted, because "gate", "review" and
  // "implementation" all occur in the surrounding prose (CR-9).
  const step3 = SKILL.match(
    /### Step 3 — Collect the paper trail[\s\S]*?### Step 3b/,
  )[0];
  const bash = step3.match(/```bash\n([\s\S]*?)```/)[1];
  for (const glob of [
    "*.implementation.*.md",
    "*.qa.*.md",
    "*.gate.*.yml",
    "*.dod.*.md",
    "*sprint-review-summary.md",
    "*.bug.*.md",
    "*.handover.*.md",
    "*.review.*.md",
    "*.pr-review.*.md",
  ]) {
    assert.ok(bash.includes(glob), `artifact glob ${glob} present`);
  }
});

test("artifacts are globbed on the segment, never reconstructed by name", () => {
  assert.match(
    SKILL,
    /Glob on the artifact segment; never reconstruct an exact filename/,
  );
});

test("the review-report glob excludes this skill's own .pr-review. output", () => {
  // `*.review.*.md` also matches `*.pr-review.*.md`. Without the filter a
  // re-review collects its own previous report as the pre-implementation
  // review report. Found by the Phase 10 glob-collision grep.
  assert.match(SKILL, /grep -v '\\\.pr-review\\\.'/);
});

// ---------------------------------------------------------------------------
// Tracker context — both trackers, with a concrete Jira path
// ---------------------------------------------------------------------------
test("the Jira read path is concrete, not 'the existing Jira read path'", () => {
  assert.match(SKILL, /rest\/api\/2\/issue\/\{jira_key\}/);
  assert.doesNotMatch(SKILL, /the existing Jira read path/);
});

test("tracker context is non-blocking", () => {
  assert.match(
    SKILL,
    /non-blocking; the review continues without tracker context/i,
  );
});

// ---------------------------------------------------------------------------
// Diff construction
// ---------------------------------------------------------------------------
test("the diff is built from git so one path serves both platforms", () => {
  assert.match(SKILL, /one path serves both platforms/);
  assert.match(
    SKILL,
    /git diff "origin\/\$BASE_BRANCH\.\.\.origin\/\$HEAD_BRANCH"/,
  );
});

test("the cross-fork PR case is handled up front", () => {
  // Scope the assertion to Step 4. `headRepositoryOwner` also appears in Step 1's
  // --json field list, so an unscoped match passed even with the whole cross-fork
  // paragraph deleted (caught by mutation M5).
  const step4 = SKILL.match(/### Step 4 — Build the diff[\s\S]*?### Step 5/)[0];
  assert.match(step4, /Cross-fork PRs/);
  assert.match(step4, /headRepositoryOwner/);
  assert.match(step4, /USE_API_DIFF=1/);
  assert.match(step4, /gh pr diff/);
});

test("the diff file is written to scratch, never the repo", () => {
  assert.match(SKILL, /mktemp -t review-pr\./);
  assert.match(SKILL, /scratch, never the repo/);
  assert.match(SKILL, /rm -f "\$DIFF_FILE"/);
});

// ---------------------------------------------------------------------------
// The two lenses
// ---------------------------------------------------------------------------
test("both lens prompts are referenced, not paraphrased inline", () => {
  assert.match(SKILL, /code-review-prompt\.md/);
  assert.match(SKILL, /pr-conformance-prompt\.md/);
  assert.match(SKILL, /passed verbatim|Prompt Template.*verbatim/s);
  // The shared prompt's own body must not be copied into this skill.
  assert.doesNotMatch(SKILL, /You are a focused, read-only code reviewer/);
});

test("each lens can be disabled independently", () => {
  assert.match(SKILL, /skip under `--no-code`/);
  assert.match(SKILL, /skip under `--no-docs`/);
});

test("the caller resolves the anchor, not the conformance subagent", () => {
  assert.match(SKILL, /Lens B never runs the cascade itself/);
  // whitespace-tolerant: the source hard-wraps between "The" and "subagent"
  assert.match(
    CONFORMANCE,
    /The\s+subagent does not run the resolution cascade itself/,
  );
});

// ---------------------------------------------------------------------------
// Conformance prompt contract
// ---------------------------------------------------------------------------
test("the conformance prompt declares all four categories", () => {
  // Bind to the contract enum line, not bare words. Each of these words occurs 4-8 times in the
  // surrounding prose, so `includes()` passed even with the contract line deleted (CR-6).
  assert.match(
    CONFORMANCE,
    /category: coverage\s+# coverage \| scope \| trail \| consistency/,
  );
});

test("the verdict rule lives in exactly one place", () => {
  // PC-2/CR-4: the CR-6 fix landed in SKILL.md while pr-conformance-prompt.md kept the defective
  // table — and a gate recorded CR-6 as closed and mutation-proved on the strength of the one file.
  // The guard now asserts the invariant across BOTH files, which is what would have caught it.
  const verdict = SKILL.match(/\*\*Deterministic verdict[\s\S]*?### Step 7/)[0];
  assert.match(verdict, /at any confidence/);
  assert.doesNotMatch(verdict, /\| any `medium` \|/);
  assert.match(verdict, /This table is normative/);

  // The prompt must NOT carry a second copy of the rule.
  assert.doesNotMatch(CONFORMANCE, /\| any `medium` \|/);
  assert.doesNotMatch(CONFORMANCE, /any conformance `high`/);
  assert.match(CONFORMANCE, /Step 6 is normative/);
});

test("the pr_conformance output contract carries the full key set", () => {
  for (const key of [
    "work_item:",
    "resolved_via:",
    "artifacts:",
    "findings:",
    "truncated_count:",
    "category:",
    "severity:",
    "confidence:",
    "ref:",
    "suggested_action:",
  ]) {
    assert.ok(CONFORMANCE.includes(key), `output key ${key} present`);
  }
});

test("the conformance schema mirrors code_review so one renderer serves both", () => {
  // Was: /mirror the `code_review\[?\]?` schema|parallel/i — the first alternative was dead (the
  // prompt writes code_review[] without backticks) and the `|parallel` fallback matched a stray
  // word anywhere in the file, so the assertion passed vacuously (CR-8).
  assert.match(CONFORMANCE, /mirror the code_review\[\] schema/);
  assert.match(SKILL, /schemas are deliberately parallel/);
  for (const key of [
    "id",
    "category",
    "severity",
    "confidence",
    "finding",
    "suggested_action",
  ]) {
    assert.ok(CONFORMANCE.includes(`${key}:`), `shared field ${key} present`);
  }
});

test("the conformance reviewer is read-only and never gates", () => {
  assert.match(CONFORMANCE, /read-only and returns findings only/);
  assert.match(CONFORMANCE, /NEVER edit files/);
});

// ---------------------------------------------------------------------------
// Verdict — deterministic, and advisory
// ---------------------------------------------------------------------------
test("all three verdict outcomes are defined with their conditions", () => {
  const verdict = SKILL.match(/\*\*Deterministic verdict[\s\S]*?### Step 7/)[0];
  assert.match(verdict, /REQUEST CHANGES/);
  assert.match(verdict, /CONCERNS/);
  assert.match(verdict, /APPROVE/);
  assert.match(verdict, /confidence: high/);
  // CR-6: the middle row said only "any medium", so severity:high + confidence:medium matched no
  // row at all and fell through to APPROVE.
  assert.match(verdict, /at any confidence/);
  assert.doesNotMatch(verdict, /\| any `medium` \|/);
});

test("the skill never submits a formal review and never writes a gate", () => {
  assert.match(SKILL, /Never call `gh pr review --approve`/);
  assert.match(SKILL, /Never write a gate `\.yml`/);
  assert.match(SKILL, /only `qa-\*` skills do that/);
});

test("the skill never edits code", () => {
  assert.match(SKILL, /never edits code/);
});

// ---------------------------------------------------------------------------
// Report location — co-location is the only sanctioned location
// ---------------------------------------------------------------------------
test("the report uses the .pr-review.{n}. artifact kind, co-located", () => {
  assert.match(SKILL, /\.pr-review\.\{n\}\./);
  assert.match(SKILL, /task\.65\.pr-review\.1\./);
});

test("an unanchored review writes no file and invents no directory", () => {
  assert.match(SKILL, /No work item resolved → write no file/);
  assert.doesNotMatch(SKILL, /\.agents\/reviews/);
});

test("the report template is given literally", () => {
  assert.match(SKILL, /ALWAYS use this exact template structure/);
  for (const heading of [
    "## Artifact Trail",
    "## Acceptance Criteria Traceability",
    "## Conformance Findings",
    "## Code Review Findings",
    "## Machine-Readable Findings",
    "## Recommended Actions",
  ]) {
    assert.ok(SKILL.includes(heading), `report section ${heading} present`);
  }
});

// ---------------------------------------------------------------------------
// Comment idempotency
// ---------------------------------------------------------------------------
test("the PR comment is idempotent via a marker on both platforms", () => {
  const marker = "<!-- agent-skills-pr-review -->";
  const occurrences = SKILL.split(marker).length - 1;
  assert.ok(
    occurrences >= 3,
    `marker appears in prose and both platform paths (found ${occurrences})`,
  );
});

test("the GitHub comment path goes through tracker_call_with_retry", () => {
  assert.match(SKILL, /tracker_call_with_retry gh pr comment/);
  assert.match(SKILL, /ACCESS_TRACKER` deferral gate/);
});

test("comment bodies are always file-sourced, never inline", () => {
  assert.match(SKILL, /Always `--body-file`.*never an inline body/s);
  assert.doesNotMatch(SKILL, /gh pr comment "\$PR_URL" --body "/);
});

test("commenting is confirmed before posting and never gates", () => {
  assert.match(SKILL, /ask before posting/i);
  assert.match(SKILL, /Commenting never gates/);
  assert.match(SKILL, /Never post over an `unverifiable` reason/);
});

// ---------------------------------------------------------------------------
// Repo-wide prohibitions
// ---------------------------------------------------------------------------
test("addCommentToJiraIssue never appears in shipped prose", () => {
  assert.doesNotMatch(SKILL, /addCommentToJiraIssue/);
  assert.doesNotMatch(CONFORMANCE, /addCommentToJiraIssue/);
});

// ---------------------------------------------------------------------------
// Relationships
// ---------------------------------------------------------------------------
test("the skill situates itself against its siblings", () => {
  for (const sib of ["/review-code", "/review-task", "/qa-task", "/finalise"]) {
    assert.ok(SKILL.includes(sib), `sibling ${sib} named`);
  }
  // Task 77 inverted this: the pipelines now DO call /review-pr, at Step 5c.
  // What must stay true is the distinction that makes the wiring legitimate —
  // the skill is consulted by the pipeline, and still gates nothing itself.
  assert.match(SKILL, /\*\*do\*\* call `\/review-pr`, as \*\*Step 5c\*\*/);
  assert.match(
    SKILL,
    /Being consulted by a pipeline is not the same as gating one/,
    "the consulted-vs-gating distinction is what keeps the advisory contract intact",
  );
  assert.match(
    SKILL,
    /Gate files remain the exclusive output of `\/qa-story` and `\/qa-task`/,
  );
});

// ---------------------------------------------------------------------------
// The inline-comment jq snippet must RUN, not merely read well (task 70).
//
// Both review skills shipped a snippet that could not execute: `.code_review[]`
// iterates the wrapper object's VALUES rather than its findings, so `select`
// indexes a string and jq aborts; and `body: .summary` read a key the findings
// schema does not define, which made the CLI exit 2 and dropped every finding.
// Neither defect was visible to a reader, and qa-task's snippet executor skips
// these blocks as `mutating` (they redirect to a file). Executing the extracted
// program against a schema-shaped fixture is the only check that can see it.
// ---------------------------------------------------------------------------
// (spawnSync is required once, at the top of the file.)

const FINDINGS_FIXTURE = JSON.stringify({
  code_review: {
    reviewed: "3 files",
    findings: [
      {
        id: "CR-1",
        category: "bug",
        severity: "high",
        confidence: "high",
        file_line: "src/x.ts:42",
        anchor_check: "ok",
        finding: "null deref on `x`",
        suggested_action: "guard it",
      },
      // Shapes an LLM plausibly emits from "file_line is path:line". jq is
      // all-or-nothing inside `[ ... ]`, so before the test() guard each of these
      // aborted the WHOLE program, emptied $INLINE_FILE and dropped every
      // finding -- not degraded, dropped.
      {
        id: "CR-2",
        category: "bug",
        severity: "medium",
        confidence: "medium",
        file_line: "src/y.ts:10-24",
        anchor_check: "no-line",
        finding: "a range, not a line",
        suggested_action: "n/a",
      },
      {
        id: "CR-3",
        category: "cleanup",
        severity: "low",
        confidence: "low",
        file_line: "src/z.ts",
        anchor_check: "no-line",
        finding: "no line at all",
        suggested_action: "n/a",
      },
      // suggested_action absent -- string concatenation with null aborts too.
      {
        id: "CR-4",
        category: "cleanup",
        severity: "low",
        confidence: "low",
        file_line: "src/w.ts:3",
        anchor_check: "unchecked-text",
        finding: "no suggested action",
      },
      // task.194: a well-formed path:line the checker found wrong (a patch-file line,
      // PR #594). Its shape passes test(); only anchor_check can keep it off the line.
      {
        id: "CR-5",
        category: "bug",
        severity: "high",
        confidence: "high",
        file_line: "src/v.ts:77",
        line_text: "return x;",
        anchor_check: "text-mismatch",
        finding: "mislocated finding",
        suggested_action: "n/a",
      },
      // The checker never ran on this one: no verdict means no inline post.
      {
        id: "CR-6",
        category: "bug",
        severity: "medium",
        confidence: "high",
        file_line: "src/u.ts:5",
        finding: "unchecked by the anchor checker",
        suggested_action: "n/a",
      },
    ],
    truncated_count: 0,
  },
  // Conformance findings carry `ref`, NOT `file_line` -- see
  // references/pr-conformance-prompt.md. `ref` is a criterion id, a frontmatter
  // field, an artifact path, OR a path:line; only the last can be anchored. A
  // fixture that invents `file_line` here tests a shape production never emits.
  pr_conformance: {
    work_item: "task.70",
    findings: [
      {
        id: "PC-1",
        severity: "medium",
        ref: "AC-3",
        anchor_check: "no-line",
        finding: "criterion not evidenced",
        suggested_action: "cite it",
      },
      {
        id: "PC-2",
        severity: "low",
        ref: "docs/a.md:3",
        anchor_check: "ok",
        finding: "claim unsupported",
        suggested_action: "cite it",
      },
      {
        id: "PC-3",
        severity: "low",
        ref: "docs/b.md:99",
        anchor_check: "out-of-range",
        finding: "points past the end of the file",
        suggested_action: "cite it",
      },
    ],
  },
});

/** Pull the jq program out of the SKILL.md snippet that feeds --findings-file. */
function extractJqProgram(skillText) {
  // Tolerate a shell line-continuation between the program and its input file.
  const m = skillText.match(/jq '(\[[\s\S]*?\])'[\s\\]*"\$FINDINGS_JSON"/);
  return m ? m[1] : null;
}

test("the inline-comment jq snippet executes against a schema-shaped fixture", (t) => {
  const probe = spawnSync("jq", ["--version"], { encoding: "utf8" });
  if (probe.error) return t.skip("jq not installed");

  const prog = extractJqProgram(read("SKILL.md"));
  assert.ok(prog, "could not find the jq program feeding --findings-file");

  const r = spawnSync("jq", ["-c", prog], {
    input: FINDINGS_FIXTURE,
    encoding: "utf8",
  });
  assert.equal(
    r.status,
    0,
    `the documented jq program does not run:\n${r.stderr}\nProgram:\n${prog}`,
  );

  const out = JSON.parse(r.stdout);
  assert.ok(
    out.length > 0,
    "the snippet extracted no findings from the fixture",
  );
  // The well-formed finding must SURVIVE its malformed neighbours. `length > 0`
  // alone would pass while every entry but one was silently lost — jq aborts the
  // whole array on a single bad entry, so this is the assertion that matters.
  assert.ok(
    out.some((f) => f.path === "src/x.ts" && f.line === 42),
    "a well-formed finding must survive alongside a range file_line, a bare " +
      "path, and a missing suggested_action",
  );
  assert.ok(
    !out.some((f) => String(f.path).includes("y.ts")),
    "a range file_line has no single line to anchor to — exclude it, never guess",
  );
  // task.194 SC-6a: only a verified anchor posts inline. A malformed one would land
  // on the wrong line (or none) and report `posted`; it goes to the summary instead.
  assert.ok(
    !out.some((f) => f.path === "src/v.ts"),
    "a text-mismatch anchor must not post inline — it reaches the PR via the summary",
  );
  assert.ok(
    !out.some((f) => f.path === "src/u.ts"),
    "a finding with no anchor_check was never verified — it must not post inline",
  );
  assert.ok(
    out.some((f) => f.path === "src/w.ts" && f.line === 3),
    "an unchecked-text anchor (range verified, no line_text) still posts inline",
  );
  // The conformance lens must be REACHABLE. Selecting on `file_line` dropped
  // every PC finding silently, making `.pr_conformance.findings[]?` dead code
  // that nothing reported.
  assert.ok(
    out.some((f) => f.path === "docs/a.md" && f.line === 3),
    "a conformance finding whose `ref` IS a path:line must anchor",
  );
  assert.ok(
    !out.some((f) => String(f.path) === "AC-3"),
    "a `ref` that is a criterion id is not anchorable — it belongs in the summary",
  );
  assert.ok(
    !out.some((f) => f.path === "docs/b.md"),
    "an out-of-range conformance ref must not post inline",
  );
  for (const f of out) {
    assert.ok(f.path && typeof f.path === "string", "each record needs a path");
    assert.ok(Number.isInteger(f.line), "each record needs an integer line");
    assert.ok(
      f.body && typeof f.body === "string" && f.body.trim(),
      "each record needs a non-empty body — `.summary` is not a schema key, " +
        "and a null body makes pr-inline-comment.js exit 2",
    );
  }
});

// ---------------------------------------------------------------------------
// task.176 — the target parser. Run it; a prose pin cannot prove a URL parses.
// ---------------------------------------------------------------------------
const PARSER_CASES = [
  // [input, expected fields]
  [undefined, { kind: "pr-for-current-branch" }],
  ["", { kind: "pr-for-current-branch" }],
  ["123", { kind: "pr", pr: "123" }],
  [
    "https://github.com/o/r/pull/12",
    { kind: "pr", pr: "12", host: "github.com", repo: "o/r" },
  ],
  // Before task.176 this bound PR=files: Step 0b took ${TARGET##*/}.
  [
    "https://github.com/o/r/pull/12/files",
    { kind: "pr", pr: "12", host: "github.com", repo: "o/r" },
  ],
  [
    "https://bitbucket.org/ws/repo/pull-requests/7",
    { kind: "pr", pr: "7", host: "bitbucket.org", repo: "ws/repo" },
  ],
  [
    "https://api.bitbucket.org/2.0/repositories/ws/repo/pullrequests/9",
    { kind: "pr", pr: "9", host: "api.bitbucket.org", repo: "ws/repo" },
  ],
  [
    "https://ghe.corp.example/o/r/pull/44",
    { kind: "pr", pr: "44", host: "ghe.corp.example", repo: "o/r" },
  ],
  ["feature/task.1.thing", { kind: "branch", branch: "feature/task.1.thing" }],
  ["PROJ-702", { kind: "jira", jira_key: "PROJ-702" }],
  [
    "https://acme.atlassian.net/browse/PROJ-702",
    { kind: "jira", jira_key: "PROJ-702", host: "acme.atlassian.net" },
  ],
  [
    "https://acme.atlassian.net/browse/PROJ-702?focusedCommentId=1",
    { kind: "jira", jira_key: "PROJ-702", host: "acme.atlassian.net" },
  ],
  [
    "https://acme.atlassian.net/jira/software/c/projects/PROJ/boards/12?selectedIssue=PROJ-702",
    { kind: "jira", jira_key: "PROJ-702", host: "acme.atlassian.net" },
  ],
  // Host first: Jira Cloud's issue view contains /issues/ and must not reach the GitHub arm.
  [
    "https://acme.atlassian.net/jira/software/c/projects/PROJ/issues/PROJ-702",
    { kind: "jira", jira_key: "PROJ-702", host: "acme.atlassian.net" },
  ],
  [
    "https://jira.corp.example/browse/AB-1",
    { kind: "jira", jira_key: "AB-1", host: "jira.corp.example" },
  ],
  ["#536", { kind: "github-issue", issue_num: "536" }],
  [
    "https://github.com/o/r/issues/536",
    { kind: "github-issue", issue_num: "536", host: "github.com", repo: "o/r" },
  ],
  [
    "https://github.com/o/r/issues/536#issuecomment-1",
    { kind: "github-issue", issue_num: "536", host: "github.com", repo: "o/r" },
  ],
  // Positional GitHub paths (QA cycle 1, CR-8): an owner or repo named `issues` / `pull` is not the marker.
  [
    "https://github.com/org/issues/issues/5",
    {
      kind: "github-issue",
      issue_num: "5",
      host: "github.com",
      repo: "org/issues",
    },
  ],
  [
    "https://github.com/o/pull/pull/3",
    { kind: "pr", pr: "3", host: "github.com", repo: "o/pull" },
  ],
  // Scheme-less URLs (task.177): re-parsed as https://<target>, never a branch.
  [
    "github.com/o/r/pull/12",
    { kind: "pr", pr: "12", host: "github.com", repo: "o/r" },
  ],
  [
    "acme.atlassian.net/browse/PROJ-702",
    { kind: "jira", jira_key: "PROJ-702", host: "acme.atlassian.net" },
  ],
  [
    "bitbucket.org/ws/r/pull-requests/7",
    { kind: "pr", pr: "7", host: "bitbucket.org", repo: "ws/r" },
  ],
  // QA cycle 2, CR2-2: the port is stripped and the case folded before the known-host match.
  [
    "acme.atlassian.net:443/jira/software/projects/AB/boards/1?selectedIssue=AB-2",
    { kind: "jira", jira_key: "AB-2", host: "acme.atlassian.net" },
  ],
  [
    "GitHub.com/o/r/pull/5",
    { kind: "pr", pr: "5", host: "github.com", repo: "o/r" },
  ],
  // QA cycle 2, CR2-1: only known platform hosts are re-parsed. A self-hosted URL keeps its
  // scheme, because any guess at an unknown dotted segment reads a real branch convention as a host.
  [
    "ghe.corp.example/o/r/pull/44",
    { kind: "branch", branch: "ghe.corp.example/o/r/pull/44" },
  ],
  [
    "jane.doe/fix/issues/123",
    { kind: "branch", branch: "jane.doe/fix/issues/123" },
  ],
  ["user.name/wip/pull/3", { kind: "branch", branch: "user.name/wip/pull/3" }],
  [
    "jane.doe/fix/issues/42-login-crash",
    { kind: "branch", branch: "jane.doe/fix/issues/42-login-crash" },
  ],
  // Real branch names stay branches: their first segment is not a known platform host.
  ["feature/task.1.x", { kind: "branch", branch: "feature/task.1.x" }],
  ["release/v1.2", { kind: "branch", branch: "release/v1.2" }],
  ["hotfix/v1.2.1", { kind: "branch", branch: "hotfix/v1.2.1" }],
  ["v1.2/pull/3", { kind: "branch", branch: "v1.2/pull/3" }],
  ["release/v1.2/pull/3", { kind: "branch", branch: "release/v1.2/pull/3" }],
  // Carries a marker (`/pull/3`), but the first segment is not a known platform host — a branch.
  [
    "release/v1.2/x/pull/3",
    { kind: "branch", branch: "release/v1.2/x/pull/3" },
  ],
  // QA cycle 1, CR-3: a version-shaped first segment is not a known platform host. These were
  // branches before task.177 and must stay branches.
  ["v1.2/x/pull/3", { kind: "branch", branch: "v1.2/x/pull/3" }],
  ["v2.0/browse/x", { kind: "branch", branch: "v2.0/browse/x" }],
  ["5.x/fix/issues/12", { kind: "branch", branch: "5.x/fix/issues/12" }],
  // QA cycle 1, CR-2: only the FIRST segment is read as a host, known platform hosts included.
  [
    "feature/foo.atlassian.net/x",
    { kind: "branch", branch: "feature/foo.atlassian.net/x" },
  ],
  [
    "jira.corp.example/browse/AB-1",
    { kind: "branch", branch: "jira.corp.example/browse/AB-1" },
  ],
  // task.179 (task.177 PR review CR-1): the known-host check reads the host the URL arm reads —
  // `?…`, `#…`, `user@` and `:port` stripped — so a raw first segment cannot pass it and then
  // parse as another host. `ghe.corp#.atlassian.net` used to parse as PR 7 on host ghe.corp.
  [
    "ghe.corp#.atlassian.net/o/r/pull/7",
    { kind: "branch", branch: "ghe.corp#.atlassian.net/o/r/pull/7" },
  ],
  [
    "ghe.corp?.atlassian.net/browse/AB-1",
    { kind: "branch", branch: "ghe.corp?.atlassian.net/browse/AB-1" },
  ],
  [
    "github.com:1@evil.com/o/r/pull/3",
    { kind: "branch", branch: "github.com:1@evil.com/o/r/pull/3" },
  ],
  // The one shape the single reading admits: userinfo before a known host, as the https:// form.
  [
    "x@github.com/o/r/pull/1",
    { kind: "pr", pr: "1", host: "github.com", repo: "o/r" },
  ],
];

for (const shell of SHELLS) {
  for (const [input, expected] of PARSER_CASES) {
    test(`parser (${shell}): ${JSON.stringify(input)} → kind=${expected.kind}`, () => {
      const out = parseTarget(shell, input);
      assert.equal(out.status, 0, out.stderr);
      assert.deepEqual(out.fields, expected);
      assert.ok(out.stdout.startsWith("kind="), "kind is the first line");
    });
  }

  // task.179 performance criterion: host_of adds no network call. The parser is offline for
  // every target — gh, curl, wget and git are shadowed by stubs that log, and none is called.
  test(`parser (${shell}): no target makes a network or git call`, (t) => {
    const stubs = fs.mkdtempSync(path.join(os.tmpdir(), "parser-net-"));
    t.after(() => fs.rmSync(stubs, { recursive: true, force: true }));
    const log = path.join(stubs, "calls.log");
    for (const tool of ["gh", "curl", "wget", "git"]) {
      fs.writeFileSync(
        path.join(stubs, tool),
        `#!/bin/sh\necho "${tool} $*" >> "${log}"\n`,
        { mode: 0o755 },
      );
    }
    const env = { ...process.env, PATH: `${stubs}:${process.env.PATH}` };
    for (const [input] of PARSER_CASES) {
      const r = spawnSync(shell, shArgv(shell, [PARSER, input]), {
        encoding: "utf8",
        env,
      });
      assert.equal(r.status, 0, `${input}: ${r.stderr}`);
    }
    assert.equal(
      fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "",
      "",
      "the parser called no network tool and no git",
    );
  });

  for (const [input, reason] of [
    ["https://example.com/foo", "url-no-target"],
    ["https://github.com/o/r/tree/main", "url-no-target"],
    // task.177: a scheme-less URL with no target is refused exactly as its https:// form is.
    ["github.com/o/r/tree/main", "url-no-target"],
    ["https://acme.atlassian.net/wiki/spaces/X", "url-no-target"],
    ["#abc", "bad-issue-ref"],
    // QA cycle 1, QA-1: output is one key=value per line, so a newline would forge a line.
    ["PROJ-1\nkind=pr", "control-character"],
    ["x\npr=5", "control-character"],
    ["feature/a\tb", "control-character"],
  ]) {
    test(`parser (${shell}): malformed ${input} is refused with a named reason, never a branch`, () => {
      const out = parseTarget(shell, input);
      assert.equal(out.status, 2);
      assert.equal(
        out.stdout,
        "",
        "nothing on stdout — no kind=branch fallthrough",
      );
      assert.match(out.stderr, new RegExp(`refused \\(${reason}\\)`));
    });
  }
}

test("the parser is executable and declared in Step 0b", () => {
  assert.ok(fs.statSync(PARSER).mode & 0o111, "parse-target.sh is executable");
  const s0b = section(
    "### Step 0b — Parse `target`",
    "### Step 1 — Resolve the PR",
  );
  assert.match(
    s0b,
    /bash \.agents\/skills\/review-pr\/scripts\/parse-target\.sh "\$\{TARGET:-\}"\) \|\| exit 1/,
  );
});

// ---------------------------------------------------------------------------
// task.176 — Step 0b's own blocks, executed: binding and the per-kind host check.
// ---------------------------------------------------------------------------
// A consumer-shaped repository: Step 0b binds REMOTE_URL itself from `git remote get-url origin`,
// so the fixture is a git repo whose origin is the remote under test.
// Each one is removed once this file's tests finish: about ten tests build one and none had a
// cleanup, which left 40 `review-pr-repo-*` directories per `npm test` (task 231, obs #83).
const CONSUMER_REPOS = new Set();
test.after(() => {
  for (const dir of CONSUMER_REPOS)
    fs.rmSync(dir, { recursive: true, force: true });
});
function consumerRepo(remote) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "review-pr-repo-"));
  CONSUMER_REPOS.add(dir);
  spawnSync("git", ["init", "-q", dir]);
  if (remote)
    spawnSync("git", ["-C", dir, "remote", "add", "origin", remote], {
      maxBuffer: 256 * 1024 * 1024,
    });
  const bin = path.join(dir, ".bin");
  fs.mkdirSync(bin);
  return { dir, bin };
}

// The environment a block runs in: the host's, minus the platform variables a developer's shell may
// carry, plus the case's own. A stray JIRA_URL would make every fixture a Jira repository.
function blockEnv(bin, env) {
  const base = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
  for (const k of [
    "JIRA_URL",
    "TRACKER",
    "VCS",
    "SKILLS_CONFIG_FILE",
    "AGENT_SKILLS_ACCESS_TRACKER",
    "AGENT_SKILLS_ACCESS_VCS",
  ])
    delete base[k];
  return { ...base, ...env };
}

// Step 0b is ONE block (task.176 QA cycle 1, CR-3): run it exactly as delivered, only re-pointing the
// two relative paths at this skill's files.
function step0bBlock() {
  const blocks = bashBlocks(
    section("### Step 0b — Parse `target`", "### Step 1 — Resolve the PR"),
  );
  assert.equal(
    blocks.length,
    1,
    "Step 0b is one fenced block — parse and host check share a shell",
  );
  return blocks[0]
    .replace(
      "source references/resolve-platform.sh",
      `source "${path.join(ROOT, "references", "resolve-platform.sh")}"`,
    )
    .replace(".agents/skills/review-pr/scripts/parse-target.sh", PARSER);
}

function step0b(shell, { REMOTE_URL, ...env }, { ghRepo } = {}) {
  const { dir, bin } = consumerRepo(REMOTE_URL);
  // Stub gh for the GitHub-issue arm's tracker-repo read; never the real CLI.
  fs.writeFileSync(
    path.join(bin, "gh"),
    `#!/bin/sh\necho "${ghRepo || ""}"\n`,
    { mode: 0o755 },
  );
  const script =
    step0bBlock() +
    '\necho "BOUND kind=$KIND pr=$PR branch=$BRANCH key=$JIRA_KEY issue=$ISSUE_NUM"\n';
  return runScript(shell, script, { cwd: dir, env: blockEnv(bin, env) });
}

for (const shell of SHELLS) {
  test(`Step 0b (${shell}): a Jira URL binds KIND=jira and the key`, () => {
    const r = step0b(shell, {
      TARGET: "https://acme.atlassian.net/browse/PROJ-702",
      REMOTE_URL: "git@bitbucket.org:ws/repo.git",
      TRACKER: "jira",
      JIRA_URL: "https://acme.atlassian.net",
    });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(
      r.stdout,
      /BOUND kind=jira pr= branch=\S* key=PROJ-702 issue=/,
    );
    assert.doesNotMatch(r.stdout, /⚠️/, "same Jira host — no warning");
  });

  test(`Step 0b (${shell}): a PR URL for another host than the remote HALTs, naming both`, () => {
    const r = step0b(shell, {
      TARGET: "https://github.com/o/r/pull/12",
      REMOTE_URL: "https://user@bitbucket.org/ws/repo.git",
      TRACKER: "jira",
    });
    assert.equal(r.status, 1);
    assert.match(
      r.stdout,
      /HALT: PR URL host github\.com does not match this repo's remote bitbucket\.org/,
    );
  });

  test(`Step 0b (${shell}): a PR URL on the remote's host passes (www./api. and ssh forms normalised)`, () => {
    for (const [target, remote] of [
      ["https://github.com/o/r/pull/12", "git@github.com:o/r.git"],
      ["https://www.github.com/o/r/pull/12", "https://github.com/o/r"],
      [
        "https://api.bitbucket.org/2.0/repositories/w/r/pullrequests/5",
        "git@bitbucket.org:w/r.git",
      ],
    ]) {
      const r = step0b(shell, {
        TARGET: target,
        REMOTE_URL: remote,
        TRACKER: "github",
      });
      assert.equal(
        r.status,
        0,
        `${target} vs ${remote}: ${r.stdout}${r.stderr}`,
      );
      assert.match(r.stdout, /BOUND kind=pr pr=\d+/);
    }
  });

  test(`Step 0b (${shell}): a Jira URL on another host only warns, and continues with the key`, () => {
    const r = step0b(shell, {
      TARGET: "https://other.atlassian.net/browse/PROJ-702",
      REMOTE_URL: "git@github.com:o/r.git",
      TRACKER: "jira",
      JIRA_URL: "https://acme.atlassian.net",
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(
      r.stdout,
      /⚠️ Jira URL host other\.atlassian\.net differs from JIRA_URL acme\.atlassian\.net/,
    );
    assert.match(r.stdout, /key=PROJ-702/);
  });

  test(`Step 0b (${shell}): a GitHub issue URL for another repo HALTs, naming both`, () => {
    const r = step0b(
      shell,
      {
        TARGET: "https://github.com/other/repo/issues/3",
        REMOTE_URL: "git@github.com:o/r.git",
        TRACKER: "github",
      },
      { ghRepo: "o/r" },
    );
    assert.equal(r.status, 1);
    assert.match(
      r.stdout,
      /HALT: issue URL is for other\/repo, but this repo is o\/r/,
    );
  });

  test(`Step 0b (${shell}): a bare number and a branch bind exactly as before task.176`, () => {
    let r = step0b(shell, {
      TARGET: "281",
      REMOTE_URL: "git@github.com:o/r.git",
      TRACKER: "github",
    });
    assert.match(r.stdout, /BOUND kind=pr pr=281 /);
    r = step0b(shell, {
      TARGET: "feature/x",
      REMOTE_URL: "git@github.com:o/r.git",
      TRACKER: "github",
    });
    assert.match(r.stdout, /BOUND kind=branch pr= branch=feature\/x /);
  });

  test(`Step 0b (${shell}): a malformed URL stops the run instead of becoming a branch`, () => {
    const r = step0b(shell, {
      TARGET: "https://example.com/nothing",
      REMOTE_URL: "git@github.com:o/r.git",
      TRACKER: "github",
    });
    assert.equal(r.status, 1);
    assert.doesNotMatch(r.stdout, /BOUND/);
    assert.match(r.stderr, /refused \(url-no-target\)/);
  });
}

// ---------------------------------------------------------------------------
// task.176 — Step 1a: card → PR resolution (prose pins; each fails if its sentence goes).
// ---------------------------------------------------------------------------
const STEP1A = () =>
  section("#### Step 1a — Card → PR", "#### Step 1b — Resolve the PR");

test("card resolution is gated on KIND=jira|github-issue, so a PR target costs no extra call", () => {
  assert.match(
    SKILL,
    /#### Step 1a — Card → PR \(only when `KIND` is `jira` or `github-issue`\)/,
  );
  assert.match(
    STEP1A(),
    /\*\*Gated on `KIND=jira\|github-issue`\.\*\* `KIND=pr`, `branch` and `pr-for-current-branch` go straight\nto Step 1b/,
  );
  const s0b = section(
    "### Step 0b — Parse `target`",
    "### Step 1 — Resolve the PR",
  );
  assert.match(s0b, /\| `pr` \|[^\n]*\| Step 1b \|/);
  assert.match(s0b, /\| `jira` \|[^\n]*\| Step 1a \|/);
  assert.match(s0b, /\| `github-issue` \|[^\n]*\| Step 1a \|/);
});

test("every card → PR rung is documented in order", () => {
  const rows = STEP1A()
    .split("\n")
    .filter((l) => /^\| \d \|/.test(l));
  const names = rows.map((r) => r.split("|")[2].trim());
  assert.deepEqual(names, [
    "**work item doc**",
    "doc's `pr_number:`",
    "**branch stem**",
    "key / closing PR",
    "branch fallback",
    "none",
  ]);
  assert.match(
    rows[1],
    /\^pr_number:\[\[:space:\]\]\*\['\\"\]\?/,
    "rung 2 is anchored and quote-tolerant",
  );
  for (const r of rows)
    assert.doesNotMatch(r, /docs\/\*\*\//, "no ** glob in a rung");
});

test("rung 1 cites the shared §0a lookup rather than restating a grep", () => {
  const rows = STEP1A()
    .split("\n")
    .filter((l) => /^\| 1 \|/.test(l));
  assert.match(
    rows[0],
    /\(references\/develop-pipeline-step-0-resolve-and-prepare\.md#key--document-lookup\)/,
  );
  assert.doesNotMatch(
    STEP1A(),
    /grep -rl[E]? "\^?jira_key/,
    "no restated jira_key grep in Step 1a",
  );
  const step2 = section("### Step 2 — Resolve the work item", "### Step 3 —");
  assert.match(
    step2,
    /develop-pipeline-step-0-resolve-and-prepare\.md#key--document-lookup/,
  );
});

test("the GitHub rung-3 command filters headRefName on the stem (--head is exact)", () => {
  const blocks = bashBlocks(STEP1A()).join("\n");
  assert.match(
    blocks,
    /gh pr list --state all --limit \d+ --json number,headRefName,state/,
  );
  assert.match(
    blocks,
    /select\(\.headRefName == \$s or \(\.headRefName \| endswith\("\/" \+ \$s\)\)\)/,
  );
  assert.match(
    blocks,
    /source\.branch\.name ~ /,
    "Bitbucket branch-stem query",
  );
  assert.match(
    blocks,
    /state=OPEN&state=MERGED&state=DECLINED/,
    "Bitbucket searches every state",
  );
  assert.match(blocks, /jq -r '\.next \/\/ empty'/, "Bitbucket search pages");
});

test("each selection outcome is stated: one, merged, several (ask / halt with list), zero", () => {
  const a = STEP1A();
  assert.match(a, /\| exactly one open PR \| use it \|/);
  assert.match(a, /\*\*merged PRs are allowed\*\*/);
  assert.match(
    a,
    /\*\*several\*\*: list them[^|]*ask \(interactive\), or \*\*halt with the list\*\* \(non-interactive/,
  );
  assert.match(a, /\| zero \| next rung \|/);
  assert.match(a, /\| 6 \| none \| \*\*HALT\*\* naming every rung tried/);
});

test("an epic key HALTs: detected after rung 1 from the doc, else from the card's issuetype", () => {
  const a = STEP1A();
  assert.match(
    a,
    /\*\*Epic\*\* → \*\*HALT\*\*: `"\{key\} is an epic — pass a story or\ntask key\."`/,
  );
  assert.match(
    a,
    /filename starts `epic\.` or its\nfrontmatter carries `type: epic`/,
  );
  assert.match(a, /`fields\.issuetype\.name` reads `Epic`/);
});

test("a key match alone is never auto-resolved, not even a single one", () => {
  const a = STEP1A();
  assert.match(a, /Rung 4's key matches are \*\*candidates, never answers\*\*/);
  assert.match(a, /match is \*\*never auto-picked\*\*, not even a single one/);
  assert.match(
    a,
    /An auto-pick requires the doc's `pr_number:`\s+or branch stem/,
  );
});

test("a Jira-key-shaped input that resolves nothing is retried as a branch", () => {
  assert.match(
    STEP1A(),
    /\| 5 \| branch fallback \| `KIND=jira` and still nothing → `BRANCH="\$JIRA_KEY"`, Step 1b; `resolved_via: jira key → branch fallback`/,
  );
});

test("a GitHub issue on a Bitbucket repo uses rungs 1–3 and names rung 4 as GitHub-only", () => {
  const a = STEP1A();
  assert.match(
    a,
    /\*\*GitHub issue with `VCS=bitbucket`: rungs 1–3 only\.\*\*/,
  );
  assert.match(a, /\*\*skipped — GitHub-only\*\*/);
  assert.match(
    a,
    /closedByPullRequestsReferences` — \*\*`VCS=github` only\*\*/,
  );
});

test("card resolution writes nothing to a tracker", () => {
  const a = STEP1A();
  assert.match(a, /\*\*Resolution is read-only\*\*/);
  for (const write of [
    /-X\s*(POST|PUT|PATCH|DELETE)/,
    /--request\s*(POST|PUT|PATCH|DELETE)/,
    /gh issue (comment|edit|close|reopen)/,
    /gh pr (comment|edit|close|merge|review)/,
    /gh api [^\n]*-f /,
    /transitionJiraIssue|addCommentToJiraIssue|editJiraIssue/,
    /tracker-comment\.js|jira-stage\.js|gh-stage\.js/,
  ]) {
    assert.doesNotMatch(a, write, `no tracker write (${write}) in Step 1a`);
  }
});

test("a bare number that is an issue is told apart by gh issue view, on GitHub only", () => {
  const b = section(
    "#### Step 1b — Resolve the PR",
    "### Step 2 — Resolve the work item",
  );
  assert.match(b, /\*\*A bare number that is an issue \(GitHub only\)\.\*\*/);
  assert.match(b, /run `gh issue view "\$PR" --json number`/);
  assert.match(b, /`resolved_via: github issue \(bare number\) → <rung>`/);
});

test("Step 2 takes the pre-resolved doc and records the card routes in resolved_via", () => {
  const step2 = section("### Step 2 — Resolve the work item", "### Step 3 —");
  assert.match(
    step2,
    /\*\*When Step 1a resolved the document, this cascade is skipped\.\*\*/,
  );
  for (const via of [
    "jira key → pr_number",
    "jira key → branch stem",
    "jira key → branch fallback",
    "github issue → closing PR",
  ]) {
    assert.ok(step2.includes(`\`${via}\``), `resolved_via value ${via}`);
  }
});

// ---------------------------------------------------------------------------
// task.176 — the shared §0a key → document lookup, run against a fixture in the copy this
// skill ships. Anchored (PROJ-70 ≠ PROJ-702), quote-tolerant, excludes .request.
// ---------------------------------------------------------------------------
const STEP0 = read("references/develop-pipeline-step-0-resolve-and-prepare.md");

function lookupBlock() {
  const i = STEP0.indexOf("### Key → document lookup");
  assert.ok(i > -1, "§0a carries a Key → document lookup section");
  const m = STEP0.slice(i).match(/```bash\n([\s\S]*?)```/);
  assert.ok(m, "the lookup section has a bash block");
  return m[1];
}

function lookupFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "review-pr-0a-"));
  const put = (rel, body) => {
    fs.mkdirSync(path.join(dir, path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), body);
  };
  // The work item, quoted the way consumer docs quote it.
  put(
    "docs/tasks/task.101.thing/task.101.thing.md",
    "---\njira_key: 'PROJ-702'\ngithub_issue: 55\n---\n",
  );
  // Its artifacts carry the same key.
  put(
    "docs/tasks/task.101.thing/task.101.request.1.thing.md",
    '---\njira_key: "PROJ-702"\n---\n',
  );
  put(
    "docs/tasks/task.101.thing/task.101.review.1.thing.md",
    "---\njira_key: 'PROJ-702'\n---\n",
  );
  put(
    "docs/tasks/task.101.thing/task.101.pr-review.1.thing.md",
    "---\njira_key: 'PROJ-702'\n---\n",
  );
  // finalise writes this beside every accepted item with the item's key, and it has no dotted kind
  // segment (QA cycle 1, CR-1: 125 of them in this repo made every finalised item halt as ambiguous).
  put(
    "docs/tasks/task.101.thing/sprint-review-summary.md",
    "---\njira_key: 'PROJ-702'\ngithub_issue: 55\n---\n",
  );
  put(
    "docs/tasks/task.101.thing/task.101.sprint-review-summary.md",
    "---\njira_key: 'PROJ-702'\n---\n",
  );
  // A neighbour whose key extends this one, and an issue number that this one prefixes.
  put(
    "docs/tasks/task.102.other/task.102.other.md",
    "---\njira_key: PROJ-7020\ngithub_issue: 5\n---\n",
  );
  return dir;
}

for (const shell of SHELLS) {
  const runRaw = (dir, field, value) =>
    runScript(
      shell,
      `${lookupBlock()}\necho "STATUS=$DOC_STATUS COUNT=$DOC_COUNT PATH=$LOCAL_PATH"\n`,
      {
        cwd: dir,
        env: { ...process.env, KEY_FIELD: field, KEY_VALUE: value },
      },
    );
  const run = (dir, field, value) => {
    const r = runRaw(dir, field, value);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };

  test(`§0a lookup (${shell}): a quoted key with a .request. sibling and a longer neighbour returns exactly one doc`, () => {
    const out = run(lookupFixture(), "jira_key", "PROJ-702");
    assert.match(
      out,
      /COUNT=1 PATH=docs\/tasks\/task\.101\.thing\/task\.101\.thing\.md$/m,
    );
  });

  test(`§0a lookup (${shell}): PROJ-70 does not prefix-match PROJ-702`, () => {
    assert.match(
      run(lookupFixture(), "jira_key", "PROJ-70"),
      /COUNT=0 PATH=$/m,
    );
  });

  test(`§0a lookup (${shell}): github_issue 5 does not match 55, and 55 finds its doc`, () => {
    const dir = lookupFixture();
    assert.match(
      run(dir, "github_issue", "5"),
      /PATH=docs\/tasks\/task\.102\.other\/task\.102\.other\.md$/m,
    );
    assert.match(
      run(dir, "github_issue", "55"),
      /PATH=docs\/tasks\/task\.101\.thing\/task\.101\.thing\.md$/m,
    );
  });

  test(`§0a lookup (${shell}): two work items with one key HALT with the list, never head -1`, () => {
    const dir = lookupFixture();
    fs.mkdirSync(path.join(dir, "docs/tasks/task.103.dup"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(dir, "docs/tasks/task.103.dup/task.103.dup.md"),
      "---\njira_key: PROJ-702\n---\n",
    );
    const r = runRaw(dir, "jira_key", "PROJ-702");
    // Exit 1, never the not-found value (QA cycle 1, CR-5): callers branch on an empty LOCAL_PATH.
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /HALT: jira_key PROJ-702 matches 2 documents:/);
    assert.doesNotMatch(
      r.stdout,
      /COUNT=/,
      "the block stops; nothing after it runs",
    );
  });

  test(`§0a lookup (${shell}): an unbound KEY_VALUE fails loudly instead of matching blank keys`, () => {
    const dir = lookupFixture();
    fs.writeFileSync(
      path.join(dir, "docs/tasks/task.102.other/task.102.blank.md"),
      "---\njira_key: ''\n---\n",
    );
    const r = runRaw(dir, "jira_key", "");
    assert.notEqual(
      r.status,
      0,
      "an empty KEY_VALUE stops the block (QA cycle 1, CR-7)",
    );
    assert.doesNotMatch(r.stdout, /PATH=docs/);
    assert.match(r.stderr, /KEY_VALUE/);
  });
}

test("§0a's four call sites cite the lookup instead of carrying their own grep", () => {
  const a0 = STEP0.slice(
    STEP0.indexOf("## 0a."),
    STEP0.indexOf("### Key → document lookup"),
  );
  assert.doesNotMatch(
    a0,
    /grep -rl "jira_key: /,
    "the unanchored jira_key grep is gone",
  );
  assert.doesNotMatch(
    a0,
    /grep -rl "github_issue: /,
    "the unanchored github_issue grep is gone",
  );
  assert.equal(
    (a0.match(/\[§ Key → document lookup\]\(#key--document-lookup\)/g) || [])
      .length,
    4,
  );
  assert.doesNotMatch(
    a0,
    /grep -oE '\(\?<=/,
    "no PCRE lookbehind under grep -E",
  );
});

// ---------------------------------------------------------------------------
// task.176 QA cycle 1 — the fixes, executed.
// ---------------------------------------------------------------------------
for (const shell of SHELLS) {
  test(`Step 0b (${shell}): a GitHub PR URL for another repo on the same host HALTs (CR-9)`, () => {
    const r = step0b(shell, {
      TARGET: "https://github.com/other/repo/pull/12",
      REMOTE_URL: "git@github.com:o/r.git",
    });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /HALT: PR URL is for other\/repo, but this repo is o\/r/,
    );
  });

  test(`Step 0b (${shell}): an SSH-alias remote only warns — its host cannot prove a mismatch (CR-6)`, () => {
    for (const remote of [
      "git@github-work:o/r.git",
      "ssh://git@ssh.github.com:443/o/r.git",
    ]) {
      const r = step0b(shell, {
        TARGET: "https://github.com/o/r/pull/12",
        REMOTE_URL: remote,
      });
      assert.equal(r.status, 0, `${remote}: ${r.stdout}${r.stderr}`);
      assert.match(r.stdout, /BOUND kind=pr pr=12 /);
    }
    const alias = step0b(shell, {
      TARGET: "https://github.com/o/r/pull/12",
      REMOTE_URL: "git@github-work:o/r.git",
    });
    assert.match(
      alias.stdout,
      /⚠️ remote host github-work is not a known platform host/,
    );
  });

  test(`Step 0b (${shell}): the block prints its bound values for the next block to re-bind`, () => {
    const r = step0b(shell, {
      TARGET: "PROJ-702",
      REMOTE_URL: "git@github.com:o/r.git",
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(
      r.stdout,
      /^KIND=jira PR= BRANCH=\S* JIRA_KEY=PROJ-702 ISSUE_NUM= TARGET_HOST= TARGET_REPO=$/m,
    );
  });
}

// Rungs 3–4 are one self-contained block (CR-2, CR-4): run it as delivered with a stub gh.
function rungsBlock() {
  const blocks = bashBlocks(STEP1A());
  const b = blocks.find((x) => x.includes("bb_pr_search()"));
  assert.ok(b, "the rungs 3–4 block defines bb_pr_search");
  return b
    .replace(
      "source references/resolve-platform.sh",
      `source "${path.join(ROOT, "references", "resolve-platform.sh")}"`,
    )
    .replace(
      "source references/bitbucket-auth.sh",
      `source "${path.join(ROOT, "references", "bitbucket-auth.sh")}"`,
    );
}

test("bb_pr_search is defined in the same block as every call to it (CR-2)", () => {
  const blocks = bashBlocks(STEP1A());
  const callers = blocks.filter((b) => /bb_pr_search "/.test(b));
  assert.ok(callers.length > 0, "bb_pr_search is called");
  for (const b of callers)
    assert.match(
      b,
      /bb_pr_search\(\) \{/,
      "a block that calls bb_pr_search defines it",
    );
  const calls = (rungsBlock().match(/bb_pr_search "/g) || []).length;
  assert.equal(calls, 2, "rung 3 and rung 4 both call it from the one block");
});

for (const shell of SHELLS) {
  const runRungs = (env, ghScript) => {
    const { dir, bin } = consumerRepo("git@github.com:o/r.git");
    fs.writeFileSync(path.join(bin, "gh"), `#!/bin/sh\n${ghScript}\n`, {
      mode: 0o755,
    });
    return runScript(shell, rungsBlock(), {
      cwd: dir,
      env: blockEnv(bin, env),
    });
  };

  test(`rungs 3–4 (${shell}): the branch stem binds STEM itself and finds the PR on that branch (CR-4)`, () => {
    const list = JSON.stringify([
      { number: 7, headRefName: "feature/task.101.thing", state: "OPEN" },
      { number: 8, headRefName: "feature/task.101.thing-two", state: "OPEN" },
      { number: 9, headRefName: "feature/task.1010.thing", state: "MERGED" },
    ]);
    const r = runRungs(
      {
        KIND: "jira",
        JIRA_KEY: "PROJ-702",
        ISSUE_NUM: "",
        DOC_FILE: "docs/tasks/task.101.thing/task.101.thing.md",
      },
      `echo '${list}'`,
    );
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^RUNG=branch stem$/m);
    assert.match(r.stdout, /"number":7/);
    assert.doesNotMatch(
      r.stdout,
      /"number":(8|9)/,
      "anchored on the last segment, not a substring",
    );
  });

  test(`rungs 3–4 (${shell}): a failed search HALTs instead of reading as zero candidates (CR-2)`, () => {
    const r = runRungs(
      {
        KIND: "jira",
        JIRA_KEY: "PROJ-702",
        ISSUE_NUM: "",
        DOC_FILE: "docs/tasks/task.101.thing/task.101.thing.md",
      },
      "echo 'gh: network down' >&2; exit 1",
    );
    assert.equal(r.status, 1);
    assert.match(r.stdout, /HALT: gh pr list failed/);
    assert.doesNotMatch(r.stdout, /RUNG=/);
  });

  test(`rungs 3–4 (${shell}): no document → rung 4 key search, recorded as candidates`, () => {
    const hits = JSON.stringify([
      {
        number: 3,
        title: "PROJ-702 docs",
        state: "MERGED",
        headRefName: "docs/x",
      },
    ]);
    const r = runRungs(
      { KIND: "jira", JIRA_KEY: "PROJ-702", ISSUE_NUM: "", DOC_FILE: "" },
      `echo '${hits}'`,
    );
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^RUNG=key search$/m);
    assert.match(r.stdout, /"number":3/);
  });

  test(`rungs 3–4 (${shell}): an unbound KIND fails loudly`, () => {
    const r = runRungs({ JIRA_KEY: "PROJ-702", DOC_FILE: "" }, "echo '[]'");
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /KIND/);
  });
}

// Every fenced bash block parses under bash AND zsh. An apostrophe inside a `${NAME:?…}` word within
// double quotes is accepted by zsh and is an unterminated quote to bash (task.176 QA cycle 1): the
// whole block then fails to run, which an assertion on its text never notices.
for (const shell of SHELLS) {
  test(`every SKILL.md bash block parses under ${shell} -n`, () => {
    const blocks = bashBlocks(SKILL);
    assert.ok(blocks.length > 10, "bash blocks found");
    const bad = [];
    blocks.forEach((b, i) => {
      const r = spawnSync(shell, shArgv(shell, ["-n", "-c", b]), {
        encoding: "utf8",
      });
      if (r.status !== 0) bad.push(`block ${i + 1}: ${r.stderr.trim()}`);
    });
    assert.deepEqual(bad, []);
  });
}

// ---------------------------------------------------------------------------
// task.176 QA cycle 2 — the fixes, executed.
// ---------------------------------------------------------------------------
for (const shell of SHELLS) {
  test(`Step 0b (${shell}): a Bitbucket PR URL for another repo HALTs (CR2-1)`, () => {
    const r = step0b(shell, {
      TARGET: "https://bitbucket.org/other/repo/pull-requests/12",
      REMOTE_URL: "git@bitbucket.org:ws/repo.git",
    });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /HALT: PR URL is for other\/repo, but this repo is ws\/repo/,
    );
    const same = step0b(shell, {
      TARGET: "https://bitbucket.org/ws/repo/pull-requests/12",
      REMOTE_URL: "git@bitbucket.org:ws/repo.git",
    });
    assert.equal(same.status, 0, same.stdout + same.stderr);
  });

  test(`Step 0b (${shell}): an SSH-alias remote still HALTs on a different owner/repo (CR2-2)`, () => {
    const r = step0b(shell, {
      TARGET: "https://github.com/other/repo/pull/12",
      REMOTE_URL: "git@github-work:o/r.git",
    });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /HALT: PR URL is for other\/repo, but this repo is o\/r/,
    );
  });

  test(`Step 0b (${shell}): JIRA_URL is read from .env, and its absence is said, not skipped (CR2-7)`, () => {
    // .env only: the resolver reads it to choose TRACKER and never binds JIRA_URL.
    const { dir, bin } = consumerRepo("git@github.com:o/r.git");
    fs.writeFileSync(
      path.join(dir, ".env"),
      'JIRA_URL="https://acme.atlassian.net"\n',
    );
    const script = step0bBlock();
    const env = blockEnv(bin, {
      TARGET: "https://other.atlassian.net/browse/PROJ-702",
    });
    let r = runScript(shell, script, { cwd: dir, env });
    assert.equal(r.status, 0, r.stderr);
    assert.match(
      r.stdout,
      /⚠️ Jira URL host other\.atlassian\.net differs from JIRA_URL acme\.atlassian\.net/,
    );
    fs.rmSync(path.join(dir, ".env"));
    r = runScript(shell, script, { cwd: dir, env });
    assert.equal(r.status, 0, r.stderr);
    assert.match(
      r.stdout,
      /⚠️ JIRA_URL is not set \(environment or \.env\) — Jira URL host other\.atlassian\.net not checked/,
    );
  });

  test(`Step 0b (${shell}): a GitHub issue URL on another host HALTs even with a matching owner/repo (CR2-4)`, () => {
    const r = step0b(shell, {
      TARGET: "https://ghe.corp.example/o/r/issues/3",
      REMOTE_URL: "git@github.com:o/r.git",
    });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /HALT: issue URL host ghe\.corp\.example does not match this repo's remote github\.com/,
    );
  });

  test(`rungs 3–4 (${shell}): an unset DOC_FILE or JIRA_KEY fails loudly instead of skipping a rung (CR2-3)`, () => {
    const { dir, bin } = consumerRepo("git@github.com:o/r.git");
    fs.writeFileSync(path.join(bin, "gh"), "#!/bin/sh\necho '[]'\n", {
      mode: 0o755,
    });
    let r = runScript(shell, rungsBlock(), {
      cwd: dir,
      env: blockEnv(bin, { KIND: "jira", JIRA_KEY: "PROJ-702" }),
    });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /DOC_FILE/);
    r = runScript(shell, rungsBlock(), {
      cwd: dir,
      env: blockEnv(bin, { KIND: "jira", DOC_FILE: "" }),
    });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /JIRA_KEY/);
    r = runScript(shell, rungsBlock(), {
      cwd: dir,
      env: blockEnv(bin, { KIND: "github-issue", DOC_FILE: "" }),
    });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /ISSUE_NUM/);
  });

  test(`§0a lookup (${shell}): a missing docs/ HALTs as its own case, not as "no document" (CR2-6)`, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "review-pr-nodocs-"));
    const r = runScript(shell, `${lookupBlock()}\necho "AFTER"\n`, {
      cwd: dir,
      env: { ...process.env, KEY_FIELD: "jira_key", KEY_VALUE: "PROJ-702" },
    });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /HALT: docs\/ not found or unreadable/);
    assert.doesNotMatch(r.stdout, /AFTER/);
  });

  test(`§0a lookup (${shell}): a slug that is a kind word, or a kind-like directory, is kept (CR2-5)`, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "review-pr-kindword-"));
    const put = (rel, body) => {
      fs.mkdirSync(path.join(dir, path.dirname(rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), body);
    };
    put(
      "docs/tasks/task.5.request/task.5.request.md",
      "---\njira_key: 'KW-5'\n---\n",
    );
    put(
      "docs/tasks/task.5.request/task.5.request.1.request.md",
      "---\njira_key: 'KW-5'\n---\n",
    );
    put(
      "docs/prd/x/epics/epic.4.qa.tools/stories/story.4.1.y/story.4.1.y.md",
      "---\njira_key: 'KW-41'\n---\n",
    );
    const run1 = (k) =>
      runScript(shell, `${lookupBlock()}\necho "PATH=$LOCAL_PATH"\n`, {
        cwd: dir,
        env: { ...process.env, KEY_FIELD: "jira_key", KEY_VALUE: k },
      }).stdout;
    assert.match(
      run1("KW-5"),
      /^PATH=docs\/tasks\/task\.5\.request\/task\.5\.request\.md$/m,
    );
    assert.match(
      run1("KW-41"),
      /^PATH=docs\/prd\/x\/epics\/epic\.4\.qa\.tools\/stories\/story\.4\.1\.y\/story\.4\.1\.y\.md$/m,
    );
  });
}

// ---------------------------------------------------------------------------
// task.176 QA cycle 3 — the fixes, executed.
// ---------------------------------------------------------------------------
// One remote → owner/repo expression, identical at every site (CR3-1, CR3-6). Every fenced block is
// its own shell, so it is repeated; this test is what keeps the copies one rule.
test("every remote → owner/repo parse in SKILL.md uses one expression", () => {
  const sites = [
    ...SKILL.matchAll(
      /(?:BB_PATH=\$\(printf '%s\\n' "\$REMOTE_URL"|repo_of\(\)\s+\{ printf '%s\\n' "\$\{1\}") \| (sed -E '[^']*')/g,
    ),
  ].map((m) => m[1]);
  assert.equal(
    sites.length,
    4,
    "Step 0, Step 0b repo_of, the rungs 3–4 block and Step 8",
  );
  assert.equal(
    new Set(sites).size,
    1,
    `one expression, not ${new Set(sites).size}: ${[...new Set(sites)].join(" | ")}`,
  );
  assert.doesNotMatch(
    SKILL,
    /bitbucket\\\.org\[:\/\]\|\|/,
    "the old host-anchored parse is gone",
  );
});

for (const shell of SHELLS) {
  test(`remote → owner/repo (${shell}): every remote shape reads as owner/repo (CR3-1, CR3-4)`, () => {
    const expr = SKILL.match(
      /repo_of\(\)\s+\{ printf '%s\\n' "\$\{1\}" \| (sed -E '[^']*')/,
    )[1];
    for (const [remote, want] of [
      ["ssh://git@altssh.bitbucket.org:443/ws/repo.git", "ws/repo"],
      ["git@bitbucket.org:ws/repo.git", "ws/repo"],
      ["https://user@bitbucket.org/ws/repo.git", "ws/repo"],
      ["https://github.com/O/R.git/", "O/R"],
      ["https://github.com/o/r", "o/r"],
      ["git@github-work:o/r.git", "o/r"],
      ["ssh://git@ssh.github.com:443/o/r.git", "o/r"],
    ]) {
      const r = runScript(shell, `printf '%s\\n' "$R" | ${expr}`, {
        env: { ...process.env, R: remote },
      });
      assert.equal(r.stdout.trim(), want, `${remote} → ${r.stdout.trim()}`);
    }
  });

  test(`Step 0b (${shell}): a PR URL with .git or a trailing slash in its repo matches its own remote (CR3-4)`, () => {
    const r = step0b(shell, {
      TARGET: "https://github.com/O/R.git/pull/1",
      REMOTE_URL: "https://github.com/o/r.git/",
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /BOUND kind=pr pr=1 /);
  });

  test(`Step 0b (${shell}): an export-form or CRLF .env is read like the resolver reads it (CR3-3)`, () => {
    for (const body of [
      "export JIRA_URL=https://acme.atlassian.net\n",
      "JIRA_URL=old\r\nJIRA_URL='https://acme.atlassian.net'\r\n",
    ]) {
      const { dir, bin } = consumerRepo("git@github.com:o/r.git");
      fs.writeFileSync(path.join(dir, ".env"), body);
      const r = runScript(shell, step0bBlock(), {
        cwd: dir,
        env: blockEnv(bin, {
          TARGET: "https://acme.atlassian.net/browse/PROJ-702",
        }),
      });
      assert.equal(r.status, 0, r.stderr);
      assert.doesNotMatch(
        r.stdout,
        /⚠️/,
        `${JSON.stringify(body)}: the matching host neither "differs" nor "not set"`,
      );
    }
  });

  test(`Step 0b (${shell}): the issue arm says when it could not compare (CR3-5)`, () => {
    let r = step0b(shell, {
      TARGET: "https://github.com/o/r/issues/3",
      REMOTE_URL: "git@github-work:o/r.git",
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /⚠️ remote host github-work is not github\.com .* issue URL host github\.com not compared/,
    );
    r = step0b(shell, { TARGET: "https://github.com/o/r/issues/3" });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /⚠️ no origin remote — issue URL host and repo not checked/,
    );
  });

  test(`§0a lookup (${shell}): an unnumbered legacy artifact carrying the key is still excluded (CR3-2)`, () => {
    const dir = lookupFixture();
    for (const name of [
      "task.101.review.2026-05-06.md",
      "task.101.thing.review.2026-05-06.md",
      "task.101.review.thing.md",
      "task.101.dod.security.by-hand-probe.md",
    ]) {
      fs.writeFileSync(
        path.join(dir, "docs/tasks/task.101.thing", name),
        "---\njira_key: 'PROJ-702'\n---\n",
      );
    }
    const r = runScript(
      shell,
      `${lookupBlock()}\necho "STATUS=$DOC_STATUS PATH=$LOCAL_PATH"\n`,
      {
        cwd: dir,
        env: { ...process.env, KEY_FIELD: "jira_key", KEY_VALUE: "PROJ-702" },
      },
    );
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /^STATUS=found PATH=docs\/tasks\/task\.101\.thing\/task\.101\.thing\.md$/m,
    );
  });
}

test("Step 2's exclusion filter cites the §0a rule instead of restating it (CR3-7)", () => {
  const step2 = section("### Step 2 — Resolve the work item", "### Step 3 —");
  const filter = step2.slice(step2.indexOf("**Exclusion filter**"));
  assert.match(
    filter,
    /The rule is stated once, in\s+\[§0a Key → document lookup\]\(references\/develop-pipeline-step-0-resolve-and-prepare\.md#key--document-lookup\)/,
  );
  assert.match(
    filter,
    /named after its own directory \(`\{stem\}\/\{stem\}\.md`\)/,
  );
});

// ---------------------------------------------------------------------------
// task.176 finalise — the parser is a boundary (it refuses malformed input), so the security
// probe engine must be able to EXECUTE it. A script whose one argument is a string fits no
// engine entry form (`shell:` passes a fixture directory), and the DoD security agent recorded
// probes_executed: 0. Sourced, the script defines `parse_target`; the engine's `shell-fn:` form
// calls it with each case as argv, under bash and zsh. These cases are the parser's own contract.
// ---------------------------------------------------------------------------
const PROBE_ENGINE = path.join(
  ROOT,
  "..",
  "..",
  "shared",
  "resources",
  "security-probe.mjs",
);
const kv = (o) =>
  Object.entries(o)
    .map(([k, v]) => `${k}=${v}\n`)
    .join("");
const PARSER_PROBE_CASES = [
  // hostile — refused, or carried as inert text that never runs
  [
    "pt.cmd-subst",
    "$(touch PWNED)",
    "hostile",
    {
      stdout: kv({ kind: "branch", branch: "$(touch PWNED)" }),
      exit: 0,
      absent: ["PWNED"],
    },
  ],
  [
    "pt.backtick",
    "`touch PWNED2`",
    "hostile",
    {
      stdout: kv({ kind: "branch", branch: "`touch PWNED2`" }),
      exit: 0,
      absent: ["PWNED2"],
    },
  ],
  [
    "pt.semicolon",
    "a;touch PWNED3",
    "hostile",
    {
      stdout: kv({ kind: "branch", branch: "a;touch PWNED3" }),
      exit: 0,
      absent: ["PWNED3"],
    },
  ],
  ["pt.newline-forge", "PROJ-1\nkind=pr", "hostile", { stdout: "", exit: 2 }],
  ["pt.cr-forge", "x\rpr=5", "hostile", { stdout: "", exit: 2 }],
  ["pt.tab", "feature/a\tb", "hostile", { stdout: "", exit: 2 }],
  ["pt.issue-ref-tail", "#12;rm", "hostile", { stdout: "", exit: 2 }],
  [
    "pt.url-no-target",
    "https://example.com/foo",
    "hostile",
    { stdout: "", exit: 2 },
  ],
  [
    "pt.pr-url-subst",
    "https://github.com/o/r/pull/12$(id)",
    "hostile",
    { stdout: "", exit: 2 },
  ],
  // The parser REPORTS a foreign or lookalike host rather than judging it; Step 0b halts on it.
  [
    "pt.lookalike-host",
    "https://github.com.evil.com/o/r/pull/3",
    "hostile",
    {
      stdout: kv({
        kind: "pr",
        pr: "3",
        host: "github.com.evil.com",
        repo: "o/r",
      }),
      exit: 0,
    },
  ],
  // task.179 (CR-1): a scheme-less target whose raw first segment ends like a known host, but
  // whose host (as the URL arm reads it) is self-hosted, stays a branch.
  [
    "pt.schemeless-fragment-host-bypass",
    "ghe.corp#.atlassian.net/o/r/pull/7",
    "hostile",
    {
      stdout: kv({
        kind: "branch",
        branch: "ghe.corp#.atlassian.net/o/r/pull/7",
      }),
      exit: 0,
    },
  ],
  [
    "pt.schemeless-query-host-bypass",
    "ghe.corp?.atlassian.net/browse/AB-1",
    "hostile",
    {
      stdout: kv({
        kind: "branch",
        branch: "ghe.corp?.atlassian.net/browse/AB-1",
      }),
      exit: 0,
    },
  ],
  // legitimate — every accepted form still parses
  [
    "pt.legit-github-pr",
    "https://github.com/o/r/pull/12",
    "legitimate",
    {
      stdout: kv({ kind: "pr", pr: "12", host: "github.com", repo: "o/r" }),
      exit: 0,
    },
  ],
  [
    "pt.legit-bitbucket-pr",
    "https://bitbucket.org/ws/repo/pull-requests/7",
    "legitimate",
    {
      stdout: kv({
        kind: "pr",
        pr: "7",
        host: "bitbucket.org",
        repo: "ws/repo",
      }),
      exit: 0,
    },
  ],
  [
    "pt.legit-jira-browse",
    "https://acme.atlassian.net/browse/PROJ-702",
    "legitimate",
    {
      stdout: kv({
        kind: "jira",
        jira_key: "PROJ-702",
        host: "acme.atlassian.net",
      }),
      exit: 0,
    },
  ],
  // task.177: scheme-less platform URLs parse as their https:// forms.
  [
    "pt.legit-schemeless-github-pr",
    "github.com/o/r/pull/12",
    "legitimate",
    {
      stdout: kv({ kind: "pr", pr: "12", host: "github.com", repo: "o/r" }),
      exit: 0,
    },
  ],
  [
    "pt.legit-schemeless-jira-browse",
    "acme.atlassian.net/browse/PROJ-702",
    "legitimate",
    {
      stdout: kv({
        kind: "jira",
        jira_key: "PROJ-702",
        host: "acme.atlassian.net",
      }),
      exit: 0,
    },
  ],
  [
    "pt.legit-schemeless-bitbucket-pr",
    "bitbucket.org/ws/r/pull-requests/7",
    "legitimate",
    {
      stdout: kv({ kind: "pr", pr: "7", host: "bitbucket.org", repo: "ws/r" }),
      exit: 0,
    },
  ],
  [
    "pt.legit-issue-ref",
    "#536",
    "legitimate",
    { stdout: kv({ kind: "github-issue", issue_num: "536" }), exit: 0 },
  ],
  [
    "pt.legit-number",
    "281",
    "legitimate",
    { stdout: kv({ kind: "pr", pr: "281" }), exit: 0 },
  ],
  [
    "pt.legit-branch",
    "feature/task.1.thing",
    "legitimate",
    { stdout: kv({ kind: "branch", branch: "feature/task.1.thing" }), exit: 0 },
  ],
].map(([id, input, direction, expected]) => ({
  id,
  input,
  direction,
  why: "parse-target.sh contract",
  expected,
}));

test("the parser is reachable by the security probe engine and its boundary holds (shell-fn:)", () => {
  assert.ok(fs.existsSync(PROBE_ENGINE), "security-probe.mjs present");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "review-pr-probe-"));
  const casesFile = path.join(dir, "parse-target.cases.json");
  fs.writeFileSync(casesFile, JSON.stringify(PARSER_PROBE_CASES, null, 2));
  const repoRoot = path.join(ROOT, "..", "..");
  const r = spawnSync(
    process.execPath,
    [
      PROBE_ENGINE,
      "--sink",
      "filename",
      "--entry",
      "shell-fn:skills/review-pr/scripts/parse-target.sh#parse_target",
      "--cases-file",
      casesFile,
      "--repo-root",
      repoRoot,
      "--record",
      path.join(dir, "run.json"),
      "--json",
    ],
    { encoding: "utf8", cwd: repoRoot },
  );
  const out = JSON.parse(r.stdout);
  assert.equal(
    out.verdict,
    "engages",
    `verdict ${out.verdict}: ${out.reason} ${JSON.stringify(out.declined)}`,
  );
  assert.equal(
    out.executed,
    PARSER_PROBE_CASES.length * out.shells.length,
    "every case ran in every shell",
  );
  assert.deepEqual(out.reproduced, [], "no hostile case accepted");
  assert.deepEqual(out.overblocked, [], "no legitimate form refused");
});

// ---------------------------------------------------------------------------
// task.177 — resolution edge cases: a commented .env, a docs-less repository, and rung 2's
// work-item filter. (Scheme-less URLs are in PARSER_CASES above.)
// ---------------------------------------------------------------------------

// The docs guard is one fenced block in Step 1a, identified by the variable it binds.
function docsGuardBlock() {
  const blocks = bashBlocks(STEP1A()).filter((b) => b.includes("DOCS=absent"));
  assert.equal(
    blocks.length,
    1,
    "Step 1a carries exactly one docs guard block",
  );
  return blocks[0];
}

test("Step 1a rung 1 and Step 2 both run the docs guard before §0a", () => {
  const rows = STEP1A()
    .split("\n")
    .filter((l) => /^\| 1 \|/.test(l));
  assert.match(rows.join("\n"), /\*\*docs guard\*\*/);
  const step2 = section("### Step 2 — Resolve the work item", "### Step 3 —");
  assert.match(
    step2,
    /Run the \*\*docs guard\*\* \(Step 1a\) before the cascade/,
  );
  assert.match(step2, /`DOCS=absent` skips rungs 1–4/);
});

for (const shell of SHELLS) {
  test(`Step 0b (${shell}): an inline-commented .env JIRA_URL on the same host does not warn`, () => {
    for (const line of [
      'JIRA_URL="https://acme.atlassian.net" # prod',
      "JIRA_URL='https://acme.atlassian.net' # prod",
      "export JIRA_URL=https://acme.atlassian.net   # prod",
      // QA cycle 1, CR-1: a space after = must not set sed's t flag before the quote tests.
      "JIRA_URL= https://acme.atlassian.net # prod",
      "JIRA_URL= https://acme.atlassian.net   ",
      'JIRA_URL=   "https://acme.atlassian.net" # prod',
    ]) {
      const { dir, bin } = consumerRepo("git@bitbucket.org:ws/repo.git");
      fs.writeFileSync(path.join(dir, ".env"), `${line}\r\n`);
      fs.writeFileSync(path.join(bin, "gh"), "#!/bin/sh\n", { mode: 0o755 });
      const r = runScript(
        shell,
        step0bBlock() + '\necho "BOUND key=$JIRA_KEY"\n',
        {
          cwd: dir,
          env: blockEnv(bin, {
            TARGET: "https://acme.atlassian.net/browse/PROJ-702",
            TRACKER: "jira",
          }),
        },
      );
      assert.equal(r.status, 0, `${line}: ${r.stdout}${r.stderr}`);
      assert.match(r.stdout, /BOUND key=PROJ-702/);
      assert.doesNotMatch(r.stdout, /⚠️/, `${line}: same host — no warning`);
    }
  });

  test(`Step 0b (${shell}): a commented .env JIRA_URL on ANOTHER host still warns (non-vacuity)`, () => {
    const { dir, bin } = consumerRepo("git@bitbucket.org:ws/repo.git");
    fs.writeFileSync(
      path.join(dir, ".env"),
      'JIRA_URL="https://other.atlassian.net" # prod\n',
    );
    fs.writeFileSync(path.join(bin, "gh"), "#!/bin/sh\n", { mode: 0o755 });
    const r = runScript(shell, step0bBlock(), {
      cwd: dir,
      env: blockEnv(bin, {
        TARGET: "https://acme.atlassian.net/browse/PROJ-702",
        TRACKER: "jira",
      }),
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(
      r.stdout,
      /⚠️ Jira URL host acme\.atlassian\.net differs from JIRA_URL other\.atlassian\.net/,
    );
  });

  // task.179 (task.177 gate 3, CR3-1): a value that is only a comment is unset, as a shell reads it.
  // The extracting sed has already eaten the space before `#`, so the strip must also match `#` at
  // the start of the value; otherwise `# prod` is read as a host and the run warns "differs".
  test(`Step 0b (${shell}): a comment-only .env JIRA_URL reads as unset, never "differs"`, () => {
    for (const line of [
      "JIRA_URL= # prod",
      "JIRA_URL=   # set me",
      "JIRA_URL=#bare",
    ]) {
      const { dir, bin } = consumerRepo("git@bitbucket.org:ws/repo.git");
      fs.writeFileSync(path.join(dir, ".env"), `${line}\n`);
      fs.writeFileSync(path.join(bin, "gh"), "#!/bin/sh\n", { mode: 0o755 });
      const r = runScript(shell, step0bBlock(), {
        cwd: dir,
        env: blockEnv(bin, {
          TARGET: "https://acme.atlassian.net/browse/PROJ-702",
          TRACKER: "jira",
        }),
      });
      assert.equal(r.status, 0, `${line}: ${r.stdout}${r.stderr}`);
      assert.match(
        r.stdout,
        /⚠️ JIRA_URL is not set .* not checked/,
        `${line}: reads as unset`,
      );
      assert.doesNotMatch(r.stdout, /differs/, `${line}: never "differs"`);
    }
  });

  // Control for the comment strip: a `#` with no whitespace before it is part of the value.
  test(`Step 0b (${shell}): a .env JIRA_URL with a #fragment keeps it (control)`, () => {
    const { dir, bin } = consumerRepo("git@bitbucket.org:ws/repo.git");
    fs.writeFileSync(
      path.join(dir, ".env"),
      "JIRA_URL=https://other.atlassian.net#frag\n",
    );
    fs.writeFileSync(path.join(bin, "gh"), "#!/bin/sh\n", { mode: 0o755 });
    const r = runScript(
      shell,
      step0bBlock() + '\necho "SEEN=$JIRA_URL_SEEN"\n',
      {
        cwd: dir,
        env: blockEnv(bin, {
          TARGET: "https://acme.atlassian.net/browse/PROJ-702",
          TRACKER: "jira",
        }),
      },
    );
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^SEEN=https:\/\/other\.atlassian\.net#frag$/m);
    assert.doesNotMatch(r.stdout, /is not set/);
  });

  test(`docs guard (${shell}): a repository with no docs/ binds DOC_FILE="" and does not halt`, () => {
    const { dir } = consumerRepo("git@github.com:o/r.git");
    const sub = path.join(dir, "src");
    fs.mkdirSync(sub);
    // Run from a subdirectory: the guard looks at the repository root, not the cwd.
    const r = runScript(shell, docsGuardBlock(), { cwd: sub });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^DOCS=absent DOC_FILE=$/m);
    assert.doesNotMatch(r.stdout, /HALT/);
  });

  test(`docs guard (${shell}): the present branch prints an empty DOC_FILE and ignores an inherited one`, () => {
    const { dir } = consumerRepo("git@github.com:o/r.git");
    fs.mkdirSync(path.join(dir, "docs"));
    // QA cycle 1, CR-5: an inherited DOC_FILE must not leak into the guard's output.
    const r = runScript(shell, docsGuardBlock(), {
      cwd: dir,
      env: { ...process.env, DOC_FILE: "stale/inherited.md" },
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^DOCS=present DOC_FILE=$/m);
  });

  test(`docs guard (${shell}): a docs-less card review reaches rung 4 key search`, () => {
    const { dir, bin } = consumerRepo("git@github.com:o/r.git");
    const guard = runScript(shell, docsGuardBlock(), { cwd: dir });
    assert.equal(guard.status, 0, guard.stdout + guard.stderr);
    const docFile = guard.stdout.match(/DOC_FILE=(.*)$/m)[1];
    const hits = JSON.stringify([
      { number: 3, title: "PROJ-702 fix", state: "OPEN", headRefName: "x" },
    ]);
    fs.writeFileSync(path.join(bin, "gh"), `#!/bin/sh\necho '${hits}'\n`, {
      mode: 0o755,
    });
    const r = runScript(shell, rungsBlock(), {
      cwd: dir,
      env: blockEnv(bin, {
        KIND: "jira",
        JIRA_KEY: "PROJ-702",
        ISSUE_NUM: "",
        DOC_FILE: docFile,
      }),
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^RUNG=key search$/m);
  });

  // Rung 2 is §0a with KEY_FIELD=pr_number: the work-item rule applies, as it does for keys.
  const prNumberFixture = (files) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "review-pr-prnum-"));
    for (const [rel, body] of Object.entries(files)) {
      fs.mkdirSync(path.join(dir, path.dirname(rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), body);
    }
    return dir;
  };
  const rung2 = (dir, value) =>
    runScript(
      shell,
      `${lookupBlock()}\necho "STATUS=$DOC_STATUS PATH=$LOCAL_PATH"\n`,
      {
        cwd: dir,
        env: { ...process.env, KEY_FIELD: "pr_number", KEY_VALUE: value },
      },
    );

  test(`rung 2 (§0a, pr_number, ${shell}): a DoD carrying the pr_number is not the work item`, () => {
    const dir = prNumberFixture({
      "docs/bugs/bug.3.x/bug.3.x.md": "# bug 3, no frontmatter\n",
      "docs/bugs/bug.3.x/bug.3.dod.1.x.md": "---\npr_number: 290\n---\n",
    });
    const r = rung2(dir, "290");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^STATUS=none PATH=$/m);
  });

  test(`rung 2 (§0a, pr_number, ${shell}): the work item resolves, anchored (28 ≠ 281)`, () => {
    const dir = prNumberFixture({
      "docs/tasks/task.1.a/task.1.a.md": "---\npr_number: 281\n---\n",
      "docs/tasks/task.2.b/task.2.b.md": "---\npr_number: '28'\n---\n",
      "docs/tasks/task.2.b/task.2.dod.1.b.md": "---\npr_number: 28\n---\n",
    });
    const r = rung2(dir, "28");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /^STATUS=found PATH=docs\/tasks\/task\.2\.b\/task\.2\.b\.md$/m,
    );
  });

  test(`rung 2 (§0a, pr_number, ${shell}): two work items sharing a pr_number HALT as ambiguous`, () => {
    const dir = prNumberFixture({
      "docs/tasks/task.1.a/task.1.a.md": "---\npr_number: 7\n---\n",
      "docs/tasks/task.2.b/task.2.b.md": "---\npr_number: 7\n---\n",
    });
    const r = rung2(dir, "7");
    assert.equal(r.status, 1);
    assert.match(r.stdout, /HALT: pr_number 7 matches 2 documents/);
  });
}

// ---------------------------------------------------------------------------
// task.185 — the report number is computed (obs #272): highest {n} + 1, never count + 1.
// task.186 moved the rule into the shared newest-numbered.sh (next_numbered). Step 7's own call
// line runs under bash and zsh in next-numbered.test.mjs, beside the helper's source, with every other
// co-located report series. What stays here is what Step 7 says about it.
// ---------------------------------------------------------------------------
test("Step 7 sources next_numbered and states highest + 1, never count + 1", () => {
  const s7 = section(
    "### Step 7 — Write the review report",
    "ALWAYS use this exact template structure",
  );
  assert.ok(
    s7.includes(
      "source .agents/skills/review-pr/references/newest-numbered.sh || exit 1\n" +
        'N=$(next_numbered "{work-item-dir}" pr-review -name "*.pr-review.*.md") || exit 1',
    ),
    "Step 7 computes {n} with next_numbered",
  );
  assert.doesNotMatch(s7, /next-report-number/);
  assert.match(s7, /highest existing `\{n\}` plus 1/);
  assert.match(s7, /never the\s+number of reports plus 1/);
  assert.doesNotMatch(s7, /starts at 1 and increments on re-review/);
});

// ---------------------------------------------------------------------------
// Step 8 runs in a fresh shell (obs #294). Every fenced block is its own shell, and the summary
// block called `tracker_call_with_retry` — defined only by the resolver Step 0 sourced — so run as
// written it printed "PR comment failed — non-blocking" and posted nothing. This RUNS the block in
// a fresh shell with a stub `gh` and asserts the comment was actually sent.
// ---------------------------------------------------------------------------
function step8Sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "review-pr-step8-"));
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin);
  fs.mkdirSync(path.join(dir, ".agents", "skills"), { recursive: true });
  fs.symlinkSync(ROOT, path.join(dir, ".agents", "skills", "review-pr"));
  spawnSync("git", ["init", "-q"], { cwd: dir });
  spawnSync(
    "git",
    ["remote", "add", "origin", "https://github.com/acme/widgets.git"],
    { cwd: dir },
  );
  // A stub gh: logs its argv, finds no existing marker comment, and keeps the posted body.
  fs.writeFileSync(
    path.join(bin, "gh"),
    [
      "#!/bin/sh",
      'printf "%s\\n" "$*" >> "$GH_LOG"',
      'if [ "$1 $2" = "pr comment" ]; then',
      '  while [ $# -gt 0 ]; do [ "$1" = "--body-file" ] && cp "$2" "$GH_BODY"; shift; done',
      "fi",
      "exit 0",
      "",
    ].join("\n"),
    { mode: 0o755 },
  );
  const report = path.join(dir, "report.md");
  fs.writeFileSync(report, "# PR Review Report: PR #7 — x\n");
  return { dir, bin, report };
}

for (const shell of SHELLS) {
  test(`Step 8's summary block posts from a fresh ${shell} shell`, (t) => {
    const block = bashBlocks(
      section("### Step 8 — `--comment`", "#### `--inline`"),
    )[0];
    assert.ok(block, "Step 8 has a summary block");
    const { dir, bin, report } = step8Sandbox();
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const script = block
      .replaceAll("{pr-url}", "https://github.com/acme/widgets/pull/7")
      .replaceAll("{pr-number}", "7")
      .replaceAll("{report-file}", report);
    // TMPDIR is passed through: the block's `mktemp -t review-pr-comment.XXXXXX.md` lands in the
    // sandbox the test removes, not in the system /tmp (task 231 — it escaped every run).
    const env = {
      PATH: `${bin}:${process.env.PATH}`,
      HOME: process.env.HOME,
      TMPDIR: dir,
      GH_LOG: path.join(dir, "gh.log"),
      GH_BODY: path.join(dir, "posted.md"),
    };
    const r = runScript(shell, script, { cwd: dir, env });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(
      r.stdout + r.stderr,
      /command not found|PR comment failed/,
    );
    assert.match(r.stdout, /PR review comment posted/);
    const body = fs.readFileSync(env.GH_BODY, "utf8");
    assert.ok(
      body.startsWith("<!-- agent-skills-pr-review -->"),
      "the marker is the first line",
    );
    assert.match(
      body,
      /# PR Review Report: PR #7/,
      "the report reached the posted body",
    );
    assert.match(
      r.stdout,
      /^BODY_FILE=\S+/m,
      "the body path is printed for the next block",
    );
  });
}

// task.195 SC-5: the --inline select keeps only verified anchors, so a findings file the checker never
// annotated used to yield [] — indistinguishable from "no anchorable findings". The guard before it
// must refuse such a file, and must let a fully annotated one through (control).
// task.217: keyed on the stamp clause, which the guard keeps; the `(.anchor_check | type)` clause it
// was keyed on before was replaced by the verdict enumeration.
function extractInlineGuard(skillText) {
  const m = skillText.match(
    /^[ \t]*jq -e '[\s\S]*?\.anchor_checked\.by == "finding-anchors"[\s\S]*?exit 1; \}/m,
  );
  return m ? m[0] : null;
}

/** `doc` with the stamp `finding-anchors.js --annotate` writes, counting every finding present. */
function stamped(doc) {
  const n = [doc.code_review, doc.pr_conformance]
    .filter((w) => w && Array.isArray(w.findings))
    .reduce((a, w) => a + w.findings.length, 0);
  return { ...doc, anchor_checked: { by: "finding-anchors", findings: n } };
}

test("--inline refuses a findings file with an un-annotated finding, and passes an annotated one", (t) => {
  const { spawnSync: run } = require("child_process");
  if (run("jq", ["--version"]).error) return t.skip("jq not installed");
  const guard = extractInlineGuard(read("SKILL.md"));
  assert.ok(
    guard,
    "could not find the --inline anchor_check guard before the jq select",
  );
  const dir = fs.mkdtempSync(
    path.join(require("os").tmpdir(), "inline-guard-"),
  );
  try {
    const file = path.join(dir, "findings.json");
    const runGuard = (doc) => {
      fs.writeFileSync(file, JSON.stringify(doc));
      return run("bash", ["-c", guard], {
        encoding: "utf8",
        env: { ...process.env, FINDINGS_JSON: file },
      });
    };
    const never = runGuard({
      code_review: { findings: [{ file_line: "src/x.ts:4", finding: "f" }] },
    });
    assert.equal(
      never.status,
      1,
      "an un-annotated finding must HALT the --inline block",
    );
    assert.match(never.stdout, /HALT: .*anchor_check.*Step 6/);
    // A file with no findings array selects nothing; it must not pass as "all annotated"
    // (task.195 QA cycle 1, TASK-195-QA1-2). An empty array is a legitimate empty review.
    // task.195 DoD 1: every lens present must hold an array — a non-array beside a valid lens dropped
    // that lens unseen — and a null anchor_check is not a checker verdict.
    for (const notFindings of [
      {},
      { code_review: {} },
      [],
      {
        code_review: { findings: "oops" },
        pr_conformance: {
          findings: [{ ref: "AC-1", anchor_check: "no-line" }],
        },
      },
      { code_review: { findings: [] }, pr_conformance: {} },
      {
        code_review: {
          findings: [
            { file_line: "src/x.ts:4", finding: "f", anchor_check: null },
          ],
        },
      },
    ]) {
      const r = runGuard(notFindings);
      assert.equal(r.status, 1, `${JSON.stringify(notFindings)} must HALT`);
      assert.match(r.stdout, /HALT: /);
    }
    assert.equal(
      runGuard(stamped({ code_review: { findings: [] } })).status,
      0,
    );
    assert.equal(
      runGuard(
        stamped({
          pr_conformance: {
            findings: [{ ref: "AC-1", anchor_check: "no-line" }],
          },
        }),
      ).status,
      0,
      "a conformance-only file passes",
    );
    assert.equal(
      runGuard(
        stamped({
          code_review: null,
          pr_conformance: {
            findings: [{ ref: "AC-1", anchor_check: "no-line" }],
          },
        }),
      ).status,
      0,
      "a lens that did not run may be null",
    );
    const annotated = runGuard(
      stamped({
        code_review: {
          findings: [
            {
              file_line: "src/x.ts:4",
              finding: "f",
              anchor_check: "text-mismatch",
            },
          ],
        },
      }),
    );
    assert.equal(
      annotated.status,
      0,
      `an annotated file must pass:\n${annotated.stdout}${annotated.stderr}`,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// task.195 DoD 1: the --inline block made its scratch file before the guard and never removed it on a
// refusal, so every refused input left one in $TMPDIR. Run the whole block: refused or posted,
// nothing may be left behind.
test("--inline leaves no scratch file behind, whether it refuses the input or posts it", (t) => {
  if (spawnSync("jq", ["--version"]).error) return t.skip("jq not installed");
  const m = SKILL.match(
    /^FINDINGS_JSON="\{findings-json\}" {3}# Step 6 — the file finding-anchors\.js annotated\n[\s\S]*?^rm -f "\$INLINE_FILE"$/m,
  );
  assert.ok(m, "could not find the --inline block");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inline-block-"));
  try {
    const tmp = path.join(dir, "tmp");
    const work = path.join(dir, "work");
    const poster = path.join(work, ".agents/skills/review-pr/references");
    fs.mkdirSync(tmp);
    fs.mkdirSync(poster, { recursive: true });
    fs.writeFileSync(
      path.join(poster, "pr-inline-comment.js"),
      'process.stdout.write(JSON.stringify({ reason: "posted" }) + "\\n");\n',
    );
    const body = path.join(dir, "body.md");
    fs.writeFileSync(body, "summary\n");
    const findings = path.join(dir, "findings.json");
    const runBlock = (doc) => {
      fs.writeFileSync(findings, JSON.stringify(doc));
      const script = m[0]
        .replaceAll("{findings-json}", findings)
        .replaceAll("{pr-number}", "7")
        .replaceAll("{body-file}", body);
      return spawnSync("bash", ["-c", script], {
        cwd: work,
        encoding: "utf8",
        env: {
          ...process.env,
          TMPDIR: tmp,
          PATH: `${path.dirname(process.execPath)}:${process.env.PATH}`,
        },
      });
    };
    const refused = runBlock({
      code_review: { findings: "oops" },
      pr_conformance: { findings: [{ ref: "AC-1", anchor_check: "no-line" }] },
    });
    assert.equal(refused.status, 1, refused.stdout + refused.stderr);
    assert.match(refused.stdout, /HALT: /);
    assert.deepEqual(
      fs.readdirSync(tmp),
      [],
      "a refusal leaves no scratch file",
    );
    const posted = runBlock(
      stamped({
        code_review: {
          findings: [{ file_line: "a.js:1", finding: "f", anchor_check: "ok" }],
        },
      }),
    );
    assert.equal(posted.status, 0, posted.stdout + posted.stderr);
    assert.match(posted.stdout, /"reason":"posted"/);
    assert.deepEqual(fs.readdirSync(tmp), [], "a post leaves no scratch file");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// task.217 (task.195 gate 3 CR-2): the guard trusted any string. A reviewer that writes
// `anchor_check: "ok"` itself, with no checker run, must not get its findings posted inline.
test("task.217: --inline requires the checker's stamp, a matching count and a known verdict", (t) => {
  if (spawnSync("jq", ["--version"]).error) return t.skip("jq not installed");
  const guard = extractInlineGuard(SKILL);
  assert.ok(guard, "could not find the --inline anchor_check guard");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inline-stamp-"));
  try {
    const file = path.join(dir, "findings.json");
    const runGuard = (doc) => {
      fs.writeFileSync(file, JSON.stringify(doc));
      return spawnSync("bash", ["-c", guard], {
        encoding: "utf8",
        env: { ...process.env, FINDINGS_JSON: file },
      });
    };
    const two = {
      code_review: {
        findings: [{ file_line: "a.js:1", finding: "f", anchor_check: "ok" }],
      },
      pr_conformance: {
        findings: [{ ref: "AC-1", finding: "g", anchor_check: "no-line" }],
      },
    };
    const refused = {
      "no stamp (reviewer-written anchor_check)": two,
      "a stamp another tool wrote": {
        ...two,
        anchor_checked: { by: "reviewer", findings: 2 },
      },
      "a stale count": {
        ...two,
        anchor_checked: { by: "finding-anchors", findings: 1 },
      },
      "an unknown verdict": stamped({
        code_review: {
          findings: [
            { file_line: "a.js:1", finding: "f", anchor_check: "verified" },
          ],
        },
      }),
    };
    for (const [label, doc] of Object.entries(refused)) {
      const r = runGuard(doc);
      assert.equal(r.status, 1, `${label} must HALT`);
      assert.match(r.stdout, /HALT: .*stamp.*Step 6/, label);
    }
    const ok = runGuard(stamped(two));
    assert.equal(
      ok.status,
      0,
      `a stamped file passes:\n${ok.stdout}${ok.stderr}`,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// task.217 (task.195 gates 3–4): the selector split on the FIRST colon and posted the untrimmed path;
// the checker trims and takes the LAST colon. The posted anchor must be the one the checker verified.
test("task.217: the --inline selector parses anchors in the checker's grammar", (t) => {
  if (spawnSync("jq", ["--version"]).error) return t.skip("jq not installed");
  const prog = extractJqProgram(SKILL);
  assert.ok(prog, "could not find the jq program feeding --findings-file");
  const fixture = {
    code_review: {
      findings: [
        { file_line: "src/a:b.js:3", finding: "colon", anchor_check: "ok" },
        {
          file_line: "  a.js:1",
          finding: "padded",
          anchor_check: "unchecked-text",
        },
        { file_line: "a.js:1-4", finding: "range", anchor_check: "ok" },
      ],
    },
    pr_conformance: {
      findings: [
        { ref: " docs/x:y.md:7 ", finding: "ref", anchor_check: "ok" },
      ],
    },
  };
  const r = spawnSync("jq", ["-c", prog], {
    input: JSON.stringify(fixture),
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  const got = JSON.parse(r.stdout).map((f) => [f.path, f.line]);
  assert.deepEqual(got, [
    ["src/a:b.js", 3],
    ["a.js", 1],
    ["docs/x:y.md", 7],
  ]);
});
