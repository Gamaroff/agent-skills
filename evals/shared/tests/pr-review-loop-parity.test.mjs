/**
 * Asserts that Step 5c — the PR conformance review — is wired into the shared
 * QA loop, wired at the right PLACE, and routes the way the contract says.
 *
 * WHY THIS EXISTS
 * ---------------
 * Three things drift independently, and none of them is caught by the protocol
 * evals (which only check that a keyword appears somewhere in the step file):
 *
 *   1. THE ROUTING. `REQUEST CHANGES` must return to 5b and consume a cycle
 *      from the shared 5-cycle budget; `APPROVE` and `CONCERNS` must exit to
 *      Step 7. A file can name review-pr and still describe the wrong graph.
 *   2. THE ORDER OF `ready-for-merge`. It moved out of 5a's outcome branching
 *      and into 5c with task 77, because signalling merge-readiness the moment
 *      a gate read PASS advertised a card as mergeable while the run could
 *      still loop back into qa-fix. A later edit that moves it back would be
 *      invisible to every other test — transition-protocol-parity only asserts
 *      the stage appears SOMEWHERE in this file.
 *   3. THE ADVISORY CONTRACT. 5c is legitimate only because /review-pr reports
 *      a verdict and the ORCHESTRATOR acts on it. If the step file ever gives
 *      5c the power to write a gate, the wiring becomes the thing task 66
 *      deliberately refused to build.
 *
 * Run: node --test evals/shared/tests/pr-review-loop-parity.test.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { extractBlocks } from "../../../shared/resources/qa-execute-snippets.mjs";

const { countOpenCoverage } = createRequire(import.meta.url)(
  "../../../shared/resources/open-coverage.js",
);

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "..", "..", "..");

const read = (p) => readFileSync(join(repoRoot, p), "utf-8");

const loopDoc = read("shared/resources/develop-pipeline-step-5-6-qa-loop.md");
const reviewPr = read("skills/review-pr/SKILL.md");
const liteMode = read("shared/resources/develop-pipeline-lite-mode.md");
const defaults = read(
  "shared/resources/develop-pipeline-autonomous-defaults.md",
);
const ingester = read("shared/resources/qa-findings-ingester-prompt.md");
const banner = read(
  "shared/resources/develop-pipeline-remaining-work-banner.md",
);

/** Line index of the first line matching `re`, or -1. */
function lineOf(text, re) {
  return text.split("\n").findIndex((l) => re.test(l));
}

/**
 * The 5c section ONLY — from its heading to the next H2.
 *
 * Two failure modes this closes, both of which made assertions silently weaker:
 *   - `indexOf` returns -1 when the section is absent, and `slice(-1)` then yields the file's LAST
 *     CHARACTER rather than an empty string. Comparisons against that index (`x > s5c`) are then
 *     trivially true.
 *   - Slicing to end-of-file swept in the whole Loop Escalation section, so a regex like
 *     /REQUEST CHANGES.*5b/s matched prose there and would have passed even if the verdict table
 *     said the opposite.
 */
/**
 * A slice of the QA-loop doc between two markers, with BOTH indices asserted.
 *
 * The -1 trap is why this is a helper rather than inline `indexOf` calls: `slice(-1)` returns the
 * file's LAST CHARACTER, not an empty string, so a renamed heading silently turns
 * `assert.doesNotMatch(section, /…/)` into a test that passes on a one-character string while
 * claiming to guard a whole section. `section5c()` was hardened against exactly this and then two
 * inline slices reproduced it verbatim — which is the argument for having one guarded path.
 *
 * The END index is asserted for the weaker cousin of the same reason: falling back to EOF on a
 * missing end marker does not fail, it silently WIDENS the slice — sweeping in the sections the
 * marker exists to exclude, which is how a `doesNotMatch` guard turns into prose-matching
 * elsewhere in the file. A renamed end marker must fail by name.
 */
function sectionBetween(startMarker, endMarker) {
  const start = loopDoc.indexOf(startMarker);
  assert.ok(
    start > -1,
    `marker not found, so nothing below is being tested: ${startMarker}`,
  );
  const end = loopDoc.indexOf(endMarker, start + startMarker.length);
  assert.ok(
    end > -1,
    `end marker not found after ${JSON.stringify(startMarker)}, so the slice would silently widen to EOF: ${JSON.stringify(endMarker)}`,
  );
  return loopDoc.slice(start, end);
}

function section5c() {
  return sectionBetween("### 5c. ", "\n## ");
}

// ── 1. Placement: 5c sits after 5b and before Loop Escalation ────────────────

test("the QA loop carries a 5c section between 5b and Loop Escalation", () => {
  const s5a = lineOf(loopDoc, /^### 5a\. /);
  const s5b = lineOf(loopDoc, /^### 5b\. /);
  const s5c = lineOf(loopDoc, /^### 5c\. /);
  const esc = lineOf(loopDoc, /^## Loop Escalation /);

  assert.ok(s5a > -1, "5a heading must exist");
  assert.ok(s5b > -1, "5b heading must exist");
  assert.ok(s5c > -1, "5c must exist — this is the exit gate task 77 adds");
  assert.ok(esc > -1, "Loop Escalation heading must exist");
  assert.ok(
    s5a < s5b && s5b < s5c && s5c < esc,
    `expected 5a(${s5a}) < 5b(${s5b}) < 5c(${s5c}) < escalation(${esc})`,
  );
});

// ── 2. The gate hands to 5c, rather than exiting on its own ──────────────────

test("a clean QA gate routes to 5c, not straight to Step 7", () => {
  const branching = sectionBetween(
    "### Outcome branching (shared)",
    "### Convergence check",
  );

  for (const gate of ["PASS", "WAIVED"]) {
    const arm = branching
      .split("\n")
      .find((l) => l.startsWith(`- \`${gate}\``));
    assert.ok(arm, `${gate} arm must exist in outcome branching`);
    assert.match(
      arm,
      /proceed to 5c/i,
      `the ${gate} arm must hand to 5c — a clean gate is no longer the loop's exit`,
    );
  }
});

// ── 2b. Route 3: a CONCERNS gate with no open finding is a reservation, not a queue ──
//
// task.116 / obs #51. Gate rule 4 makes any NFR-level CONCERNS a CONCERNS gate with an
// EMPTY top_issues[]. Before route 3 existed, the outcome branching keyed on the verdict
// token ("CONCERNS, FAIL, or has top_issues → 5b"), so that gate went to 5b, whose
// no-code-change HALT ended the run on a gate that said "fine, with reservations".
// These assertions pin the router to the QUEUE: 5c admits the shape, and 5b's entry
// condition names an open finding rather than the bare token.

/**
 * The full text of the outcome-branching bullet whose first line starts with `prefix` —
 * the line itself plus its indented continuation lines. A wrapped arm is one arm; testing
 * only its first line is how "proceed to 5c" on line two goes unasserted.
 */
function branchingArm(prefix, extra = () => true) {
  const lines = sectionBetween(
    "### Outcome branching (shared)",
    "### Convergence check",
  ).split("\n");
  const start = lines.findIndex((l) => l.startsWith(prefix) && extra(l));
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && /^\s{2,}\S/.test(lines[end])) end++;
  return lines
    .slice(start, end)
    .map((l) => l.trim())
    .join(" ");
}

test("a CONCERNS gate with no open top_issues[] entry routes to 5c (route 3)", () => {
  // The route-3 arm begins with the CONCERNS token AND qualifies it with the empty /
  // no-open-entry condition. Finding the token alone is not enough — the 5b arm may
  // legitimately mention CONCERNS too.
  const arm = branchingArm("- `CONCERNS`", (l) =>
    /no open entry|empty/i.test(l),
  );
  assert.ok(
    arm,
    "outcome branching must carry a CONCERNS arm qualified by 'no open entry' / 'empty' — route 3",
  );
  assert.match(
    arm,
    /proceed to 5c/i,
    "the CONCERNS-with-no-open-entry arm must hand to 5c",
  );
  assert.doesNotMatch(
    arm,
    /run the \*\*Convergence check\*\*|Proceed to 5b/,
    "route 3 must not run the queue-reasoning guards or proceed to 5b — it has no queue to reason about",
  );
});

test("5b is entered on an open finding, never on the verdict token", () => {
  // The arm that runs the Convergence check is the road to 5b. It must key on an OPEN
  // entry in top_issues[], not on the bare token.
  const road = branchingArm("- ", (l) => /^- `FAIL`|Convergence check/.test(l));
  assert.ok(
    road,
    "the arm that runs the Convergence check (the road to 5b) must exist",
  );
  assert.match(
    road,
    /Convergence check/,
    "the road to 5b runs the Convergence check",
  );
  assert.match(
    road,
    /open entry in `top_issues\[\]`/,
    "the road to 5b must be gated on an OPEN top_issues[] entry — the queue, not the token",
  );
  // The pre-task.116 shape must be gone: a bare "CONCERNS, FAIL, or has top_issues" arm routes
  // a reservation into a fix loop.
  assert.equal(
    branchingArm("- `CONCERNS`, `FAIL`, or has `top_issues`"),
    null,
    "the verdict-token arm ('CONCERNS, FAIL, or has top_issues') must not be the road to 5b",
  );
  // And 5c's own accepting-route list names route 3 explicitly — the set is stated once, in 5c.
  const s5c = section5c();
  assert.match(
    s5c,
    /four routes out of 5a/,
    "5c must state that four routes reach it — the accepting-route set is stated once, in 5c",
  );
  assert.match(
    s5c,
    /3\. a gate that reads \*\*`CONCERNS` with no open entry in `top_issues\[\]`\*\*/,
    "5c must enumerate route 3 (CONCERNS with no open top_issues[] entry) in its numbered list",
  );
  // task.123: route 2b joins the set in the same list, not as a paraphrase elsewhere. (Route 2c,
  // the gate-the-last-fix half-cycle's gate, joined it too and was removed in task.244.)
  assert.match(
    s5c,
    /4\. \*\*\(route 2b\)\*\* a gate that took the \*\*Cosmetic-residue exit\*\*/,
    "5c must enumerate route 2b (the Cosmetic-residue exit) as item 4 of its numbered list",
  );
  assert.doesNotMatch(
    s5c,
    /5\. \*\*\(route 2c\)\*\*/,
    "5c must not enumerate route 2c: the gate-the-last-fix half-cycle was removed in task.244",
  );
});

test("the outcome-branching arms are exhaustive: every gate × queue cell names exactly one route (CR-1/CR-4, task.116)", () => {
  // The first cut of route 3 dropped the old catch-all, leaving PASS+open-LOW and inactive-WAIVED
  // unrouted; the second cut restored a catch-all but used two definitions of "no queue" (arm 1
  // "no top_issues" vs arm 3 "no open entry"), so PASS with all-closed entries HALTed as malformed.
  // A presence-only test stayed green on both. So this test is driven from the MATRIX: each cell
  // of {PASS, active WAIVED, inactive WAIVED, CONCERNS, FAIL} × {no open entry, open entry} names
  // the arm that must route it and the phrase that arm must use to claim the cell, and the
  // definition of "open" must be stated once above the arms and used — not restated — by arm 1.
  // Collapse wrapped lines so a sentence spanning a line break is one sentence to the regex.
  const branching = sectionBetween(
    "### Outcome branching (shared)",
    "### Convergence check",
  ).replace(/\s+/g, " ");
  assert.match(
    branching,
    /an entry in `top_issues\[\]` is \*\*open\*\* when its `status:` is absent or reads `open`/,
    "the definition of an OPEN entry must be stated once, above the arms",
  );
  const ARM = {
    pass: "- `PASS` with **no open entry",
    waivedActive: "- `WAIVED` with `waiver.active: true`",
    concernsNoOpen: "- `CONCERNS` with **no open entry",
    failOrOpen: "- `FAIL`, or `CONCERNS` with an **open entry",
    anyOtherOpen: "- **Any other gate — read by its queue.**",
    malformed: "- A gate that matches **none** of the arms above",
  };
  const arms = Object.fromEntries(
    Object.entries(ARM).map(([k, p]) => [k, branchingArm(p)]),
  );
  for (const [name, arm] of Object.entries(arms))
    assert.ok(arm, `arm '${name}' must exist`);
  // Arm 1 must use the shared definition, not the empty-list reading the CR-4 mutant reintroduces.
  assert.doesNotMatch(
    arms.pass,
    /with no `top_issues`/,
    "arm 1 must say 'no open entry', not 'no top_issues' (an empty list)",
  );

  // cell → [arm that routes it, phrase the arm uses to claim it, destination]
  const CELLS = [
    [
      "PASS × no open entry",
      "pass",
      /`PASS` with \*\*no open entry/,
      /proceed to 5c/,
    ],
    [
      "PASS × open entry",
      "anyOtherOpen",
      /`PASS` carrying open LOW entries/,
      /same road as the `FAIL` arm/,
    ],
    [
      "active WAIVED × any",
      "waivedActive",
      /`waiver\.active: true`/,
      /proceed to 5c/,
    ],
    [
      "inactive WAIVED × open entry",
      "anyOtherOpen",
      /`waiver\.active` is not `true` and whose queue has an open entry/,
      /same road as the `FAIL` arm/,
    ],
    [
      "inactive WAIVED × no open entry",
      "anyOtherOpen",
      /\*\*and\*\* whose queue has no open entry → \*\*proceed to 5c\*\*/,
      /proceed to 5c/,
    ],
    [
      "CONCERNS × no open entry",
      "concernsNoOpen",
      /`CONCERNS` with \*\*no open entry/,
      /proceed to 5c/,
    ],
    [
      "CONCERNS × open entry",
      "failOrOpen",
      /`CONCERNS` with an \*\*open entry/,
      /Convergence check/,
    ],
    ["FAIL × any", "failOrOpen", /^- `FAIL`,/, /Convergence check/],
  ];
  for (const [cell, armKey, claim, dest] of CELLS) {
    assert.match(
      arms[armKey],
      claim,
      `cell '${cell}' must be claimed by arm '${armKey}'`,
    );
    assert.match(
      arms[armKey],
      dest,
      `cell '${cell}' must route where the arm says`,
    );
    // Exactly one arm claims the cell: no other arm may carry the same claiming phrase.
    const claimants = Object.entries(arms)
      .filter(([k, a]) => k !== "malformed" && claim.test(a))
      .map(([k]) => k);
    assert.deepEqual(
      claimants,
      [armKey],
      `cell '${cell}' must be claimed by exactly one arm (got ${claimants.join(", ")})`,
    );
  }
  assert.match(
    arms.malformed,
    /\*\*HALT\*\*/,
    "a gate matching no arm must HALT, not be routed by guesswork",
  );
  // The receiver (§5c route 1) must be qualified the way the router is — an unqualified
  // "PASS or WAIVED" is broader than arms 1, 2 and 5 (CR-3, cycle 3).
  const s5c = section5c();
  assert.doesNotMatch(
    s5c,
    /1\. a gate that reads \*\*`PASS` or `WAIVED`\*\*/,
    "§5c route 1 must not be the unqualified token pair",
  );
  assert.match(
    s5c,
    /1\. a gate with \*\*no open finding\*\*/,
    "§5c route 1 must be qualified as 'no open finding', matching the arms",
  );
});

test("the accepting-route set is stated once: consumers point at §5c and read the mechanical signal, never a paraphrase (task.116 cycles 2–3)", () => {
  // Cycle 2 found the set restated (stale) in the resume contract and the conformance prompt;
  // cycle 3 found the replacement paraphrase — "non-FAIL with no open entry, or active WAIVED" —
  // was two of §5c's three routes. A test that only forbids the OLD phrase stays green on every
  // new one. So this test forbids paraphrase in every consumer, requires the pointer, and
  // requires the two load-bearing consumers (which must DECIDE whether a gate reached 5c) to
  // read the mechanical record 5a writes — the cycle entry's `Action` row — rather than the gate.
  const consumers = {
    "resume contract": read(
      "shared/resources/develop-pipeline-resume-contract.md",
    ),
    "conformance prompt": read("shared/resources/pr-conformance-prompt.md"),
    "ingester prompt": read("shared/resources/qa-findings-ingester-prompt.md"),
    "qa-flow runbook": read("docs/runbooks/qa-flow.md"),
    "story-development runbook": read("docs/runbooks/story-development.md"),
    "task-development runbook": read("docs/runbooks/task-development.md"),
    "review-pr skill": read("skills/review-pr/SKILL.md"),
  };
  // task.123 QA cycle 1, CR-4: §5c grew from three routes to five and the count was edited
  // where the diff happened to look — seven consumers still said "three". The cardinality is
  // a restatement of the set, and a stale count is the same drift as a stale token pair. The
  // §5c count is read from the doc so the next growth cannot leave a consumer behind.
  const routeCount = (section5c().match(/\*\*(\w+) routes out of 5a\*\*/) ||
    [])[1];
  assert.ok(
    routeCount,
    "§5c must state its route count as '**N routes out of 5a**'",
  );
  // QA cycle 2 (C2-CR-3): the first form filtered three hard-coded regexes with the current
  // count, and the alternation omitted "five" — so at "six routes" the whole alternation was
  // dropped and "three routes" passed again. Derive the stale words from a full list minus the
  // current one, so the regex survives every future count and the current word becomes stale
  // the moment it is superseded.
  const STALE_COUNTS = staleRouteCountPatterns(routeCount);
  assert.ok(
    STALE_COUNTS.some((re) => re.test("three routes")) &&
      STALE_COUNTS.some((re) => re.test("routes 1–3")),
    "the stale-count patterns must catch the historical spellings at any current count",
  );
  assert.ok(
    !STALE_COUNTS.some((re) => re.test(`${routeCount} routes`)),
    "the stale-count patterns must not catch the current count",
  );
  // A wider population than `consumers`: these need not point at §5c, but if they state a
  // count it must be the current one.
  const restaters = {
    ...consumers,
    "loop doc itself": loopDoc,
    "develop-task skill": read("skills/develop-task/SKILL.md"),
    "develop-story skill": read("skills/develop-story/SKILL.md"),
    "step-4 create-pr doc": read(
      "shared/resources/develop-pipeline-step-4-create-pr.md",
    ),
    "step-7 finalise doc": read(
      "shared/resources/develop-pipeline-step-7-finalise.md",
    ),
    "remaining-work banner": read(
      "shared/resources/develop-pipeline-remaining-work-banner.md",
    ),
    "finalise skill": read("skills/finalise/SKILL.md"),
    "qa-fix skill": read("skills/qa-fix/SKILL.md"),
  };
  for (const [name, text] of Object.entries(restaters)) {
    for (const re of STALE_COUNTS) {
      assert.doesNotMatch(
        text,
        re,
        `${name} states a route count that is not §5c's (${routeCount}): ${re}`,
      );
    }
  }
  const PARAPHRASES = [
    /reads `PASS`\/`WAIVED`/,
    /gate is not PASS or WAIVED/,
    /a `PASS`\/`WAIVED` gate hands to/,
    /gate is already `PASS`\/`WAIVED`/,
    /non-`?FAIL`? gate with no open (entry|finding)/,
    /Gate file exists and is PASS or WAIVED/,
    /gate reads `PASS` or `WAIVED`/,
    /reads `PASS` or `WAIVED`, a DoD/,
  ];
  for (const [name, text] of Object.entries(consumers)) {
    for (const re of PARAPHRASES) {
      assert.doesNotMatch(
        text,
        re,
        `${name} must not restate the accepting-route set (${re})`,
      );
    }
    assert.match(text, /§5c/, `${name} must point at §5c by name`);
  }
  for (const name of ["resume contract", "conformance prompt"]) {
    assert.match(
      consumers[name],
      /`\*\*Action\*\*`[^\n]{0,40}`Proceeding to 5c`|\*\*Action\*\*: Proceeding to 5c/,
      `${name} must decide "reached 5c" from the cycle entry's Action row, not from the gate`,
    );
  }
  // And the set itself lives in exactly one enumerated list: §5c's "four routes out of 5a".
  assert.match(
    section5c(),
    /four routes out of 5a/,
    "§5c must be the one enumerated statement of the set",
  );
  assert.doesNotMatch(
    sectionBetween("### Convergence check", "### Diminishing-returns exit"),
    /hands to 5c \(`PASS` \/ `WAIVED`\)/,
    "the Convergence check preamble must not carry the two-route premise",
  );
});

test("the route-count guard survives the next growth (C2-CR-3 mutation row)", () => {
  // At any hypothetical count the historical words stay forbidden and only the current word
  // is allowed. Cycle 1's guard dropped its whole alternation at "six".
  for (const current of ["five", "six", "seven", "nine"]) {
    const pats = staleRouteCountPatterns(current);
    for (const stale of [
      "three routes",
      "three accepting routes",
      "§5c's three routes",
      "routes 1–3",
      "five routes",
      "four routes",
    ]) {
      const shouldCatch = !stale.startsWith(current);
      assert.equal(
        pats.some((re) => re.test(stale)),
        shouldCatch,
        `at "${current}", "${stale}" must ${shouldCatch ? "" : "NOT "}be caught`,
      );
    }
    assert.ok(
      !pats.some((re) => re.test(`${current} routes`)),
      `"${current} routes" is the current count`,
    );
  }
});

test("the Action row the consumers read has a writer on every route: post-guard write, On-exit step 1, closed value set (task.116 cycle 4)", () => {
  // Cycle 3 made "reached 5c" the cycle entry's Action row. Cycle 4 found nothing told the
  // Diminishing-returns exit to WRITE it — the entry is opened before the guards run, so a
  // route-2 run could leave the 5b value in place and both consumers would then decide the gate
  // never reached 5c. Pin the writer: the preamble states the post-guard write and the closed
  // value set; the exit's On-exit list writes the row as its first step; the template offers no
  // unreachable value.
  const branching = sectionBetween(
    "### Outcome branching (shared)",
    "### Convergence check",
  ).replace(/\s+/g, " ");
  assert.match(
    branching,
    /post-guard write/,
    "the preamble must state that the Action row is written after the guards resolve",
  );
  assert.match(
    branching,
    /value set is exactly `\{Proceeding to 5c \(PR conformance review\), Running qa-fix \(cycle \{N\} of \{QA_MAX_CYCLES\}\), Escalating — loop not converging, Escalating — loop limit reached, Halting — owner decision required, Halting — design decision required\}`/,
    "the preamble must state the closed value set of the Action row (task.123: 'of {QA_MAX_CYCLES}', plus the half-cycle's 'Escalating — loop limit reached'; task.381: the two owner-decision halts)",
  );
  // task.123: the Cosmetic-residue exit writes the row as its first step too, and the
  // half-cycle's fourth resolution has a writer sentence.
  const onExit2b = sectionBetween(
    "### Cosmetic-residue exit (shared)",
    "### 5b. Run QA Fix (shared)",
  );
  assert.match(
    onExit2b,
    /^1\. \*\*Overwrite the cycle entry's routing rows first\*\*/m,
    "the Cosmetic-residue On-exit list must write the Action / PR Review rows as its FIRST step",
  );
  assert.match(
    branching,
    /Loop limit\*\* trigger on \*\*every\*\* path[^.]*`\*\*Action\*\*: Escalating — loop limit reached`/,
    "the post-guard write must name the loop-limit resolution on EVERY escalation path (C2-CR-4): Action 'Escalating — loop limit reached'",
  );
  // C3-CR-1: the loop-limit write is Action-ONLY — a real REQUEST CHANGES on cycle N's PR Review
  // row (loop-limit-via-review) must survive it. The "On continue" step must say so, and must not
  // pair the Action value with the not-reached PR Review value as one write.
  // task.244: the half-cycle section that carried the "On `continue`" step is gone; the loop-limit
  // write now sits in the paragraph that says the limit is written at 5a or 5c, never after a fix.
  const onContinue = sectionBetween(
    "**The loop limit is written at 5a or 5c, never after a fix.**",
    "Before halting, write a thorough escalation entry",
  ).replace(/\s+/g, " ");
  assert.match(
    onContinue,
    /overwrite cycle `N`'s `\*\*Action\*\*` row[^.]*\*\*and only that row\*\*/i,
    "the loop-limit 'On continue' write must name the Action row and only that row (C3-CR-1)",
  );
  assert.doesNotMatch(
    onContinue,
    /`\*\*Action\*\*: Escalating — loop limit reached`\s+and `\*\*PR Review\*\*: not reached/,
    "the loop-limit write must not blank the PR Review row alongside the Action row (C3-CR-1)",
  );
  // Cycle 5: the rule named the 5c and 5b values only. The third resolution — the Convergence
  // check trips and the run leaves the loop without reaching 5c — had a value in the closed set
  // but no sentence telling the arm to write it, or what PR Review reads on that route.
  assert.match(
    branching,
    /Convergence check trips[^.]*`\*\*Action\*\*: Escalating — loop not converging` and `\*\*PR Review\*\*: not reached — gate did not exit the loop`/,
    "the post-guard write must name the Convergence-trip resolution: Action 'Escalating — loop not converging' and PR Review 'not reached — gate did not exit the loop'",
  );
  assert.doesNotMatch(
    loopDoc,
    /Proceeding to finalise/,
    "the entry template must not offer the unreachable value 'Proceeding to finalise'",
  );
  const onExit = sectionBetween("#### On exit", "> **This is not a licence");
  assert.match(
    onExit,
    /^1\. \*\*Overwrite the cycle entry's routing rows first\*\*/m,
    "the Diminishing-returns On-exit list must write the Action / PR Review rows as its FIRST step",
  );
  assert.match(
    onExit,
    /`\*\*Action\*\*: Proceeding to 5c \(PR conformance\s+review\)`/,
    "On-exit step 1 must name the 5c value",
  );
  assert.match(
    onExit,
    /`\*\*PR Review\*\*: pending — 5c not yet run`/,
    "On-exit step 1 must also reset the PR Review placeholder",
  );
});

/**
 * The stale route-count patterns for a given current count word. Every number word that is not
 * the current one is forbidden, in the three spellings consumers have used; "routes 1–3" is the
 * ordinal form of the original three. Built from a full list minus the current word — never a
 * hard-coded alternation filtered by the current word — so the guard survives every growth.
 */
function staleRouteCountPatterns(current) {
  const NUMBER_WORDS = [
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
  ];
  const stale = NUMBER_WORDS.filter(
    (w) => w !== String(current).toLowerCase(),
  ).join("|");
  return [
    new RegExp(`\\b(${stale}) (accepting )?routes\\b`, "i"),
    // The ASCII-hyphen spelling of the ordinal form; the en-dash one is below.
    /routes 1-3\b/,
    /routes 1–3\b/,
  ];
}

// ── 3. Verdict routing — the graph, not just the vocabulary ──────────────────

/**
 * The 5c verdict table, parsed into {verdict, action} rows.
 *
 * WHY PARSED, NOT MATCHED. The assertion this replaces was
 * `/\|[^|\n]*REQUEST CHANGES[^|\n]*\|[^|\n]*5b[^|\n]*\|/` — a row-shaped regex, which reads as a
 * mapping check and is not one. The REQUEST CHANGES action cell contains the clause "5b's step 7
 * increments it", so it supplies the `5b` the regex wants no matter where the row actually routes.
 * Gate 10 rewrote that row to `5a`, and to "exit to Step 7", and the suite stayed 18/18 green — on
 * the loop's PRIMARY routing table. Same defect class as the resume guard, fifth instance in this
 * task: a MENTION standing in for a MAPPING.
 *
 * A verdict's destination is carried by its own row's action cell, so that is what gets read.
 */
function verdictRows() {
  const s5c = section5c();
  const start = s5c.indexOf("| Verdict | Action |");
  assert.ok(start > -1, "the 5c verdict table must exist");
  const end = s5c.indexOf("\n\n", start);
  assert.ok(
    end > -1,
    "the verdict table must be followed by a blank line — without one this slice would run past the table",
  );
  const rows = s5c
    .slice(start, end)
    .split("\n")
    .filter((l) => l.startsWith("|") && !/^\|[\s-]+\|[\s-]+\|?$/.test(l))
    .map((l) => l.replace(/^\|/, "").split("|"))
    .filter((c) => c.length >= 2)
    .map((c) => ({ verdict: c[0].trim(), action: c[1].trim() }))
    .filter((r) => r.verdict !== "Verdict");
  assert.ok(
    rows.length >= 4,
    `expected at least 4 verdict rows, parsed ${rows.length} — if this drops the parse broke and every assertion below is vacuous`,
  );
  return rows;
}

/** The single row whose verdict cell names `v`. */
function verdictRow(v) {
  const matches = verdictRows().filter((r) => r.verdict.includes(v));
  assert.equal(
    matches.length,
    1,
    `expected exactly ONE verdict row for "${v}", found ${matches.length}: ${verdictRows()
      .map((r) => r.verdict)
      .join(" / ")}`,
  );
  return matches[0].action;
}

test("each 5c verdict maps to ONE destination, read off its own row", () => {
  // Gate 10's mutations 33-36 and 45, which were all green against the old assertion.
  const rc = verdictRow("REQUEST CHANGES");
  assert.match(
    rc,
    /Return to \*\*5b\*\*/,
    "REQUEST CHANGES must route back to 5b as a DIRECTIVE — a clause elsewhere in the cell mentioning 5b is not a destination",
  );
  assert.doesNotMatch(
    rc,
    /exit the loop|proceed to Step 7|Return to \*\*5a\*\*/,
    "REQUEST CHANGES is still inside the loop — it must not exit, and must not re-enter at 5a",
  );

  const approve = verdictRow("APPROVE");
  assert.match(approve, /exit the loop/, "APPROVE must exit the loop");
  assert.match(approve, /Step 7/, "APPROVE must proceed to Step 7");
  assert.doesNotMatch(
    approve,
    /[Rr]eturn to \*\*5[ab]\*\*/,
    "APPROVE is terminal for the loop — it must not route back into 5a or 5b",
  );

  // CONCERNS is conditional since task.238: an open coverage finding takes the REQUEST CHANGES arm
  // (back to 5b, never 5a); otherwise it exits. Both halves are read off the one row, in order — the
  // condition first, then the exit it overrides.
  const concerns = verdictRow("CONCERNS");
  const cond = concerns.search(/open `category: coverage` entry/);
  const back = concerns.search(/return to \*\*5b\*\*/);
  const otherwise = concerns.search(/\*\*Otherwise\*\*/);
  const exits = concerns.search(/exit the loop, proceed to Step 7/);
  assert.ok(
    cond > -1,
    "the CONCERNS row must name the open-coverage condition",
  );
  assert.ok(back > cond, "an open coverage finding must return the run to 5b");
  assert.ok(
    otherwise > back,
    "the exit must be the condition's OTHERWISE branch",
  );
  assert.ok(
    exits > otherwise,
    "a CONCERNS without an open coverage finding must still exit to Step 7",
  );
  assert.doesNotMatch(
    concerns,
    /[Rr]eturn to \*\*5a\*\*/,
    "the coverage route re-enters 5b, never 5a",
  );

  const failed = verdictRow("Review failed");
  assert.match(failed, /\bHALT\b/, "the failure arm must HALT");
  assert.match(
    failed,
    /Do \*\*not\*\* fall through to Step 7/,
    "the failure arm must forbid falling through — 5c is the only exit, so a skipped review silently finalises",
  );
  assert.doesNotMatch(
    failed,
    /exit the loop/,
    "a failed review is not an exit",
  );
});

test("lite mode maps to low effort and standard to medium, not the reverse", () => {
  // Gate 10's mutation 45: swapping the two levels left the suite green, because the lite-mode
  // assertion only checked that `--effort low` appeared SOMEWHERE.
  assert.match(
    section5c(),
    /`--effort`\*\*: `medium` in standard mode, `low` in lite mode/,
    "the effort mapping is directional — swapping the levels degrades the standard path and over-runs the lite one",
  );
});

test("REQUEST CHANGES returns to 5b and consumes a shared cycle", () => {
  const s5c = section5c();
  // Task 89: these two were the LAST survivors of the class gate 10 named — a row-scoped regex
  // whose second half is satisfied by any cell after the verdict, not by the action cell itself.
  // They stood harmlessly beside the `verdictRow()` reads above, which is exactly what makes them
  // dangerous: a reader auditing this file finds an assertion that says it checks the row. Read the
  // action cell instead, with the mechanism this file already carries.
  const rc = verdictRow("REQUEST CHANGES");
  assert.match(
    rc,
    /Return to \*\*5b\*\*/,
    "the REQUEST CHANGES table ROW must route back to 5b — not merely prose mentioning both",
  );
  // NOT `budget is **shared**` — that sentence predates the fixes and is already asserted by
  // "the 5-cycle bound covers 5c". Assert what this path actually needs to work: the row points at
  // the invocation block, and that block exists and passes the report.
  assert.match(
    rc,
    /see the invocation below/,
    "the REQUEST CHANGES row must point at the invocation that delivers the findings",
  );
  assert.match(
    s5c,
    /#### Invoking `\/qa-fix` on a REQUEST CHANGES verdict/,
    "that invocation block must exist — without it the path has no way to pass its findings",
  );
  assert.match(
    s5c,
    /#### Invoking `\/qa-fix` on a REQUEST CHANGES verdict, or a CONCERNS with an open coverage finding\n/,
    "the invocation block serves the coverage route too (task.238) — its heading says so",
  );
  assert.match(
    s5c,
    /re-enters 5b, not 5a/i,
    "entering at 5a would re-run QA against an unchanged tree",
  );
});

test("APPROVE exits; CONCERNS exits unless an open coverage finding sends it to 5b (task.238)", () => {
  // The APPROVE row's wording is unchanged from the original 5c section, so asserting it alone
  // pins nothing. CONCERNS is the verdict whose behaviour is easy to get wrong: since task.238 it
  // blocks on exactly one thing — an open coverage finding — and on nothing else.
  // Task 89: read off each row's own action cell, not "CONCERNS somewhere, then an exit phrase
  // somewhere later" — same class as the two above.
  assert.match(
    verdictRow("APPROVE"),
    /exit the loop|Step 7/,
    "the APPROVE table ROW must exit the loop",
  );
  const concerns = verdictRow("CONCERNS");
  assert.match(
    concerns,
    /open `category: coverage` entry\*\* \(one without `provenance: pre-existing`/,
    "the condition is an OPEN coverage entry — one review-pr marked pre-existing is not open",
  );
  assert.match(
    concerns,
    /take the \*\*REQUEST CHANGES\*\* arm/,
    "an open coverage finding takes the REQUEST CHANGES arm, so it inherits its invocation and cycle accounting",
  );
  assert.match(
    concerns,
    /\*\*Otherwise\*\* record the findings[^|]*\*\*Do not block\.\*\*[^|]*Step 7/,
    "every other CONCERNS records findings, does not block, and still exits to Step 7",
  );
});

// ── task.238: the open-coverage check, executed ─────────────────────────────────────────────────
// The rule a CONCERNS routes on is a block in §5c, not a judgement. Run it against review reports
// shaped like review-pr's Machine-Readable Findings and read the count it prints.

function reviewReport(findings) {
  const entries = findings
    .map(
      (f, i) =>
        `  - id: PC-${i + 1}\n    category: ${f.category}\n    severity: ${f.severity ?? "medium"}\n    confidence: high\n    ref: "Success Criteria ${i + 1}"\n` +
        (f.pre
          ? `    provenance: ${f.pre === true ? "pre-existing" : f.pre}\n`
          : "") +
        `    finding: x\n    suggested_action: y\n`,
    )
    .join("");
  return `# PR Review\n\n**Verdict:** CONCERNS\n\n## Machine-Readable Findings\n\n\`\`\`yaml\nreviewed_gate: task.1.gate.1.x.yml\nfindings:\n${entries}truncated_count: 0\n\`\`\`\n\n## Recommended Actions\n\n1. category: coverage (prose after the block must not count)\n`;
}

// `body` is the report's text, or null for a path that does not exist. Returns the count, or the
// literal `unreadable`. `env` replaces the block's environment (the failing-awk case).
function openCoverageOf(body, env = process.env) {
  const blocks = extractBlocks(loopDoc).filter((b) =>
    b.code.includes("OPEN_COVERAGE=$("),
  );
  assert.equal(
    blocks.length,
    1,
    "expected exactly one open-coverage block in the QA loop doc",
  );
  const dir = mkdtempSync(join(tmpdir(), "open-coverage-"));
  try {
    const report = join(dir, "task.1.pr-review.1.x.md");
    if (body !== null) writeFileSync(report, body);
    // The block calls the reader at its consumer path. Run it from a consumer-shaped cwd whose
    // `.agents/skills/develop-task` is the tracked skill, so the test reads the bundled copy and
    // never leans on a local, gitignored `.agents/skills` symlink (task.240).
    mkdirSync(join(dir, ".agents", "skills"), { recursive: true });
    symlinkSync(
      join(repoRoot, "skills", "develop-task"),
      join(dir, ".agents", "skills", "develop-task"),
    );
    const code = blocks[0].code
      .split("{the PR review report this cycle's 5c wrote}")
      .join(report)
      .split("{develop-story|develop-task}")
      .join("develop-task");
    const runIn = (sh) => {
      const r = spawnSync(sh, ["-c", code], {
        encoding: "utf8",
        env,
        cwd: dir,
      });
      if (r.error?.code === "ENOENT") return undefined; // zsh absent on this runner
      assert.equal(r.status, 0, `${sh}: ${r.stderr}`);
      const m = r.stdout.match(/^OPEN_COVERAGE=(\d+|unreadable)$/m);
      assert.ok(m, `${sh}: no OPEN_COVERAGE line:\n${r.stdout}`);
      return m[1] === "unreadable" ? m[1] : Number(m[1]);
    };
    const got = runIn("bash");
    const zsh = runIn("zsh");
    if (zsh !== undefined) assert.equal(zsh, got, "bash and zsh disagree");
    return got;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function openCoverage(findings) {
  return openCoverageOf(reviewReport(findings));
}

const COVERAGE_CASES = [
  ["an open coverage finding (medium) → 5b", [{ category: "coverage" }], 1],
  [
    "an open coverage finding at low severity still routes",
    [{ category: "coverage", severity: "low" }],
    1,
  ],
  [
    "a coverage finding marked provenance: pre-existing → Step 7",
    [{ category: "coverage", pre: true }],
    0,
  ],
  [
    "control (obs #176): a medium consistency finding only → Step 7",
    [{ category: "consistency" }],
    0,
  ],
  [
    "trail and scope only → Step 7",
    [{ category: "trail" }, { category: "scope" }],
    0,
  ],
  ["no findings → Step 7", [], 0],
  // YAML allows a quoted scalar; a bare-only match read it as no coverage (task.238 DoD 1).
  [
    'a double-quoted category: "coverage" still routes',
    [{ category: '"coverage"' }],
    1,
  ],
  [
    "a single-quoted category: 'coverage' still routes",
    [{ category: "'coverage'" }],
    1,
  ],
  [
    'a quoted provenance: "pre-existing" still exempts',
    [{ category: '"coverage"', pre: '"pre-existing"' }],
    0,
  ],
  [
    // Was 0 until bug.17: review-pr writes six category tokens, and any other is refused rather
    // than read as "a category, not coverage".
    "a category that only contains the word is a token review-pr does not write",
    [{ category: "coverage-gap" }],
    "unreadable",
  ],
  [
    "the last entry is read too (no trailing `- id:` closes it)",
    [
      { category: "consistency" },
      { category: "coverage", pre: true },
      { category: "coverage" },
    ],
    1,
  ],
];

// The same tables, two harnesses (task.240 SC-1): every case also runs straight through the reader
// the §5c block calls, so a shape the pure function gets wrong is named here, not only as a shell
// value.
const readerSays = (text) => {
  const r = countOpenCoverage(text);
  return "count" in r ? r.count : "unreadable";
};

for (const [label, findings, want] of COVERAGE_CASES) {
  test(`open-coverage check: ${label}`, () => {
    assert.equal(openCoverage(findings), want);
    assert.equal(readerSays(reviewReport(findings)), want, "countOpenCoverage");
  });
}

// Every valid YAML spelling of a finding is read, and a block the check cannot account for reads
// `unreadable` (task.238 bug.8): each of the first four printed OPEN_COVERAGE=0.
const rawReport = (yaml) =>
  `# PR Review\n\n**Verdict:** CONCERNS\n\n## Machine-Readable Findings\n\n\`\`\`yaml\nreviewed_gate: task.1.gate.1.x.yml\nfindings:\n${yaml}truncated_count: 0\n\`\`\`\n\n## Recommended Actions\n\n1. x\n`;
const RAW_CASES = [
  [
    "a trailing comment after the category",
    "  - id: PC-1\n    category: coverage       # coverage | scope | trail | consistency\n    severity: medium\n",
    1,
  ],
  [
    "category as the list item's first key",
    "  - category: coverage\n    id: PC-1\n  - category: trail\n    id: PC-2\n",
    1,
  ],
  // The reader reads one key per line (task.240): the flow form, which no review-pr template or
  // tracked report uses, is refused rather than parsed.
  [
    "the flow form",
    "  - {id: PC-1, category: coverage, severity: medium}\n",
    "unreadable",
  ],
  [
    "the flow form with provenance: pre-existing",
    "  - {id: PC-1, category: coverage, provenance: pre-existing}\n",
    "unreadable",
  ],
  ["a capitalised value", "  - id: PC-1\n    category: Coverage\n", 1],
  [
    "list items at column 0",
    "- id: PC-1\n  category: coverage\n- id: PC-2\n  category: coverage\n  provenance: pre-existing\n",
    1,
  ],
  // The entry's keys sit at its first key's column (task.240 bug.5): a key at `dash + 2` after a
  // wider dash is a block YAML rejects, and it printed 0.
  [
    "a key at dash + 2 after a two-space dash",
    "  -  category: coverage\n    provenance: pre-existing\n",
    "unreadable",
  ],
  [
    "keys lined up after a two-space dash",
    "  -  category: coverage\n     provenance: pre-existing\n",
    0,
  ],
  [
    "a nested list inside an entry is a deeper line",
    "  - id: PC-1\n    category: coverage\n    evidence:\n      - a.md\n      - b.md\n",
    "unreadable",
  ],
  [
    "a commented-out category is not one",
    "  - id: PC-1\n    category: trail\n    # category: coverage\n",
    0,
  ],
  [
    "an entry with no recognised category",
    "  - id: PC-1\n    category: coverage\n  - id: PC-2\n    categry: coverage\n",
    "unreadable",
  ],
  [
    "a findings list written inline",
    "",
    "unreadable",
    (b) =>
      b.replace("findings:\n", "findings: [{id: PC-1, category: coverage}]\n"),
  ],
  // Keys are read only in key position (task.238 bug.15): each of these printed 0. Free text that
  // holds `: ` is quoted; written plain it is a line YAML rejects, refused since task.240.
  [
    "provenance: pre-existing quoted in a finding's free text does not exempt it",
    '  - id: PC-1\n    category: coverage\n    finding: "QA filed its CI red with provenance: pre-existing, which hid it"\n',
    1,
  ],
  [
    "the same free text written plain is refused",
    "  - id: PC-1\n    category: coverage\n    finding: QA filed its CI red with provenance: pre-existing, which hid it\n",
    "unreadable",
  ],
  [
    "provenance: pre-existing inside a quoted flow value is refused with the flow entry",
    '  - {id: PC-1, finding: "a, provenance: pre-existing", category: coverage}\n',
    "unreadable",
  ],
  [
    "provenance: pre-existing in a block scalar is refused with the block scalar",
    "  - id: PC-1\n    category: coverage\n    finding: >-\n      the base read it as\n      provenance: pre-existing\n",
    "unreadable",
  ],
  [
    "category: coverage in another entry's free text is not a coverage finding",
    "  - id: PC-1\n    category: trail\n    finding: 'unlike category: coverage, this one'\n",
    0,
  ],
  // A shape outside the allow-list reads unreadable, never 0 (task.238 bug.16).
  [
    "a bare dash with the entry's keys on the following lines",
    "  -\n    id: PC-1\n    category: coverage\n",
    "unreadable",
  ],
  [
    "a flow sequence on the line after findings:",
    "  [{id: PC-1, category: coverage}]\n",
    "unreadable",
  ],
  [
    "a key at an indent no entry owns",
    "  - id: PC-1\n   category: coverage\n",
    "unreadable",
  ],
  [
    "a flow entry the reader cannot tokenise",
    '  - {id: PC-1, category: coverage, finding: "an \\"escaped\\" quote"}\n',
    "unreadable",
  ],
  // Values are allow-listed as well as lines (task.238 bug.17): each of these printed 0.
  [
    "a block-scalar category",
    "  - id: PC-1\n    category: >-\n      coverage\n",
    "unreadable",
  ],
  [
    "a tagged category",
    "  - id: PC-1\n    category: !!str coverage\n",
    "unreadable",
  ],
  [
    "an anchored category",
    "  - id: PC-1\n    category: &c coverage\n",
    "unreadable",
  ],
  [
    "a provenance value continued on a deeper line",
    "  - id: PC-1\n    category: coverage\n    provenance: pre-existing\n      on the base only\n",
    "unreadable",
  ],
  [
    "provenance given twice in one entry",
    "  - id: PC-1\n    category: coverage\n    provenance: pre-existing\n    provenance: new\n",
    "unreadable",
  ],
  [
    "a comment inside a flow entry, which swallows its closing brace",
    "  - {id: PC-1, category: coverage #x}\n",
    "unreadable",
  ],
  [
    "a comment inside a flow entry before a readable category",
    "  - {id: PC-1 #x, category: trail}\n",
    "unreadable",
  ],
  // review-pr's documented shape still reads: one exempted coverage entry, a trail entry and a
  // quoted finding whose text names both keys.
  [
    "review-pr's documented block, coverage exempted",
    '  - id: PC-1\n    category: coverage\n    severity: medium\n    confidence: high\n    ref: "SC-3"\n    provenance: pre-existing\n    anchor_check: no-line\n    finding: "category: coverage, provenance: new"\n    suggested_action: file a follow-up\n  - id: CR-1\n    category: bug\n    severity: low\n    ref: "x.js:3"\n    finding: a typo\n',
    0,
  ],
  // A flow entry is complete on its line (task.238 bug.19): a key after it is invalid YAML, and it
  // printed 0 by exempting the flow entry's coverage finding.
  [
    "a key line after a one-line flow entry",
    "  - {id: PC-1, category: coverage}\n    provenance: pre-existing\n",
    "unreadable",
  ],
  [
    "a deeper text line after a one-line flow entry",
    "  - {id: PC-1, category: coverage}\n      more text\n",
    "unreadable",
  ],
  [
    "a flow entry before a block entry is refused with it",
    "  - {id: PC-1, category: trail}\n  - id: PC-2\n    category: coverage\n",
    "unreadable",
  ],
  // A long value wrapped onto deeper lines is valid YAML, and task.240 bug.1 made the first reader
  // accept it. Every later wrap shape YAML rejects was one more bug (bugs 2, 3, 6), so the reader
  // now reads one line per key and refuses a wrap whatever it holds.
  [
    "a plain finding: value wrapped onto a deeper line",
    "  - id: PC-1\n    category: trail\n    finding: a long plain value that\n      wraps onto a deeper line\n",
    "unreadable",
  ],
  [
    "a double-quoted finding: value wrapped onto a deeper line",
    '  - id: PC-1\n    category: coverage\n    finding: "a long quoted value that\n      wraps onto a deeper line"\n',
    "unreadable",
  ],
  [
    "a single-quoted finding: value wrapped onto a deeper line",
    "  - id: PC-1\n    finding: 'it''s long\n      and wraps'\n    category: coverage\n",
    "unreadable",
  ],
  // The trap: a quote still open at the key indent. YAML reads `category: coverage` here as quoted
  // text; reading it as a key would count it, so the reader refuses rather than guess.
  [
    "a quoted value still open at the entry's key indent",
    '  - id: PC-1\n    finding: "text\n    category: coverage"\n    category: trail\n',
    "unreadable",
  ],
  // The same trap one line lower (task.240 bug.2): a quote opened under an empty key runs, in
  // YAML, over the key-indent lines below it. Read as keys, they printed a false 0.
  [
    "a quoted value opened on the line after an empty key",
    '  - id: PC-1\n    category: coverage\n    finding:\n      "open\n    provenance: pre-existing\n    note: end"\n',
    "unreadable",
  ],
  // An escape in a deciding value (task.240 bug.4): kept literally, `pr\e-existing` read as
  // pre-existing and printed 0; YAML decodes it and reads the entry open.
  [
    "an escape in a quoted provenance value",
    '  - id: PC-1\n    category: coverage\n    provenance: "pr\\e-existing"\n',
    "unreadable",
  ],
  [
    "an escape in a quoted category value",
    '  - id: PC-1\n    category: "cover\\age"\n',
    "unreadable",
  ],
  // The same trap behind a prefix the opener scan did not strip (task.240 bug.3): each printed 0.
  ...[
    ["inside a flow collection", '[a, "b]'],
    ["behind a nested dash", '- - "open'],
    ["behind an anchor", '- &a "open'],
    ["behind a key with a space", '- sub key: "open'],
  ].map(([where, line]) => [
    `a nested quote opened ${where}`,
    `  - id: PC-1\n    category: coverage\n    evidence:\n      ${line}\n    provenance: pre-existing\n    note: x"]\n`,
    "unreadable",
  ]),
  // A list cut short reads unreadable, not the count of what survived (task.238 CR9-3): a column-0
  // `## ` line inside the fence ends the section the check reads.
  [
    "a findings list cut short by a column-0 heading line",
    "  - id: CR-1\n    category: bug\n## a comment\n  - id: PC-1\n    category: coverage\n",
    "unreadable",
  ],
];

for (const [label, yaml, want, edit = (b) => b] of RAW_CASES) {
  test(`open-coverage check: ${label} → ${want}`, () => {
    assert.equal(openCoverageOf(edit(rawReport(yaml))), want);
    assert.equal(readerSays(edit(rawReport(yaml))), want, "countOpenCoverage");
  });
}

// "Found none" and "could not look" must not print the same value (task.238 bug.1): each of these
// printed OPEN_COVERAGE=0 and exited the loop to Step 7.
const UNREADABLE_CASES = [
  ["a report path that does not exist", null],
  [
    "a report with no Machine-Readable Findings block",
    "# PR Review\n\n**Verdict:** CONCERNS\n\n## Recommended Actions\n\n1. x\n",
  ],
  [
    "a findings heading with no findings: key",
    "# PR Review\n\n## Machine-Readable Findings\n\n```yaml\nreviewed_gate: none\n```\n\n## Recommended Actions\n",
  ],
  [
    "a findings list with no terminator after it (a report cut off mid-block)",
    "# PR Review\n\n## Machine-Readable Findings\n\n```yaml\nfindings:\n  - id: PC-1\n    category: trail\n",
  ],
];

for (const [label, body] of UNREADABLE_CASES) {
  test(`open-coverage check: ${label} → unreadable, never 0`, () => {
    assert.equal(openCoverageOf(body), "unreadable");
    if (body !== null)
      assert.equal(readerSays(body), "unreadable", "countOpenCoverage");
  });
}

// A reader that does not run prints nothing, and an empty value took the Otherwise exit to Step 7
// (task.238 bug.18). A stub `node` that exits 2 stands in for a missing binary or a crashed reader
// (task.240: the reader is open-coverage.js, so the stub moved from awk to node).
test("open-coverage check: a reader that fails → unreadable, never an empty value", () => {
  const bin = mkdtempSync(join(tmpdir(), "failing-node-"));
  try {
    writeFileSync(join(bin, "node"), "#!/bin/sh\nexit 2\n", { mode: 0o755 });
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
    assert.equal(
      openCoverageOf(rawReport("  - id: PC-1\n    category: coverage\n"), env),
      "unreadable",
    );
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

// SC-5 (task.240): the check costs one `node` call and nothing else — no awk program comes back.
test("open-coverage check: the §5c block runs exactly one `command node` call and no awk", () => {
  const [block] = extractBlocks(loopDoc).filter((b) =>
    b.code.includes("OPEN_COVERAGE=$("),
  );
  assert.ok(block, "the open-coverage block moved");
  assert.equal(block.code.match(/\bcommand node\b/g)?.length ?? 0, 1);
  assert.doesNotMatch(block.code, /\bawk\b/);
});

test("open-coverage check: an empty findings list (`findings: []`) reads 0, not unreadable", () => {
  assert.equal(
    openCoverageOf(
      "# PR Review\n\n## Machine-Readable Findings\n\n```yaml\nreviewed_gate: none\nfindings: []\ntruncated_count: 0\n```\n",
    ),
    0,
  );
});

test("§5c routes an unreadable open-coverage check to the Review failed arm, never to Step 7", () => {
  const sec = loopDoc.slice(loopDoc.indexOf("OPEN_COVERAGE=$("));
  const prose = sec.slice(
    sec.indexOf("```", 10),
    sec.indexOf("> **Why the failure arm"),
  );
  assert.match(prose, /`unreadable`[^.]*\*\*Review failed\*\*/);
  const row = loopDoc
    .split("\n")
    .find((l) => l.startsWith("| ❌ **Review failed**"));
  assert.ok(row, "the Review failed row moved");
  assert.match(row, /unreadable/);
});

test("SC-4a: /qa-fix's ladder works a pr-review coverage finding at any severity, and the ingester keeps its category", () => {
  // Routing a CONCERNS to 5b is only half the fix: a `medium` coverage finding had no row in qa-fix's
  // priority order, so qa-fix changed nothing and 5b step 0's no-change HALT fired on a real gap.
  const qaFix = read("skills/qa-fix/SKILL.md");
  const start = qaFix.indexOf("**Priority Order** (highest first):");
  assert.ok(start > -1, "qa-fix Step 2's priority order moved");
  const ladder = qaFix
    .slice(start, qaFix.indexOf("\n\n", qaFix.indexOf("\n1. ", start)))
    .split("\n")
    .filter((l) => /^\d+\. /.test(l));
  const row = ladder.findIndex((l) =>
    /pr-review `coverage` findings, at any severity/.test(l),
  );
  assert.ok(
    row > -1,
    `no ladder row for pr-review coverage findings:\n${ladder.join("\n")}`,
  );
  const medium = ladder.findIndex((l) =>
    /\*\*Medium severity\*\* bug reports/.test(l),
  );
  assert.ok(
    row < medium,
    "the coverage row must outrank medium bug reports — /finalise fails the criterion",
  );
  assert.match(
    qaFix,
    /Treat a `category: coverage` finding as work at any severity/,
    "Step 1b must say the same",
  );
  // The ingester feeds qa-fix its findings: a dropped category makes the row unreachable.
  assert.match(ingester, /\| `category` \| `category` \| \*\*Carried\*\*/);
  assert.doesNotMatch(ingester, /\| `category` \| — \| \*\*Dropped/);
});

// Task 237: the doc-only carry is invoked by BOTH exiting verdicts. The rule lives in three places —
// the two rows, the "Classify on …" sentence and the CARRY_FIXED sentence — and the last is the one
// task.179's run obeyed when it left an APPROVE's doc-only finding for /finalise to halt on. Pinning
// the rows alone would leave that sentence free to revert.
test("APPROVE and CONCERNS both carry doc-only findings into the acceptance commit (task.237)", () => {
  for (const v of ["APPROVE", "CONCERNS"]) {
    assert.match(
      verdictRow(v),
      /doc-only findings may be fixed there/,
      `the ${v} row must carry the doc-only clause — an APPROVE carries low findings, and a doc-only one left unfixed halts /finalise (observation #109)`,
    );
  }
});

test("the carry prose names no verdict where it decides whether to fix (task.237)", () => {
  const s5c = section5c();
  const start = s5c.indexOf("#### Carry the review into the acceptance commit");
  assert.ok(
    start > -1,
    "the Carry section heading moved — acceptance-commit-carries-5c.test.mjs locates its blocks by it",
  );
  const carry = sectionBetween(
    "#### Carry the review into the acceptance commit",
    "\n#### ",
  );
  assert.match(
    carry,
    /Classify on `APPROVE` or `CONCERNS`/,
    "the Carry section must classify on APPROVE as well as CONCERNS",
  );
  assert.match(
    carry,
    /[Ww]hen the classify block cleared no path, or no\s+fix changed a cleared path, leave\s+`CARRY_FIXED`\s+empty/,
    "the Carry section must key an empty CARRY_FIXED on what was cleared and changed, not on a verdict",
  );
  // Judge the clause that decides, not a span scanned from a verdict (TASK-237-BUG-2). A clause
  // ends at a semicolon, or at a period followed by a capital, backtick, `*` or `(` — so "task.179"
  // and "e.g. a" do not end one, and a verdict in a neighbouring clause is not read as this one's.
  const deciding = carry
    .split(/;\s+|\.\s+(?=[A-Z`*(])/)
    .filter((clause) => /leave\s+`CARRY_FIXED`\s+empty/i.test(clause));
  assert.ok(
    deciding.length > 0,
    "no clause says when to leave CARRY_FIXED empty, so the verdict check below reads nothing",
  );
  for (const clause of deciding) {
    assert.doesNotMatch(
      clause,
      /APPROVE|CONCERNS/,
      `a clause that decides an empty CARRY_FIXED names a verdict — that is what left task.179's doc-only finding unfixed: ${clause.replace(/\s+/g, " ")}`,
    );
  }
});

test("the 5-cycle bound covers 5c rather than being extended by it", () => {
  const s5c = section5c();
  assert.match(
    s5c,
    /budget is \*\*shared\*\*, not additional/i,
    "5c must share the existing 5-cycle budget, never add to it",
  );
});

// ── 4. ready-for-merge fires AFTER the review, not on the QA gate ────────────

test("ready-for-merge sits inside 5c, after the review clears", () => {
  // CONTAINMENT, not ordering. This compared `indexOf("--stage ready-for-merge") > indexOf("### 5c.")`,
  // which is satisfied by ANY position after 5c begins — including inside Loop Escalation, i.e.
  // signalling a card merge-ready on a run that failed. Gate 11 relocated the call there and the
  // suite stayed 20/0 green. `section5c()` is already bounded at the next H2, so ask the question
  // directly: is the stage call in 5c?
  // The lookahead is load-bearing: `--stage ready-for-merge` is a PREFIX of
  // `--stage ready-for-merge-RELOCATED`, so a bare match is satisfied by a renamed call. Caught by
  // mutating this very fix — the substring trap that produced six findings, one level down.
  assert.match(
    section5c(),
    /--stage ready-for-merge(?![-\w])/,
    "ready-for-merge must sit INSIDE 5c. Before task 77 it fired in 5a's " +
      "outcome branching, which advertised a card as merge-ready while the " +
      "run could still loop back into qa-fix — and an ordering-only check let " +
      "it drift forward into Loop Escalation instead.",
  );

  // And it must not have been left behind in the outcome branching too.
  const branching = sectionBetween(
    "### Outcome branching (shared)",
    "### Convergence check",
  );
  assert.doesNotMatch(
    branching,
    /--stage ready-for-merge/,
    "outcome branching must no longer signal ready-for-merge",
  );
});

test("ready-for-merge is not signalled on REQUEST CHANGES", () => {
  const s5c = section5c();
  assert.match(
    s5c,
    /never on REQUEST CHANGES/i,
    "a run still inside the loop must not be advertised as merge-ready",
  );
});

// ── 5. The advisory contract survives the wiring ─────────────────────────────

test("5c consults /review-pr; it does not let it gate", () => {
  const s5c = section5c();
  assert.match(
    s5c,
    /writes no gate/i,
    "the step file must restate that /review-pr writes no gate",
  );
  assert.match(
    reviewPr,
    /Being consulted by a pipeline is not the same as gating one/,
    "review-pr's own SKILL.md must keep the consulted-vs-gating distinction",
  );
  assert.match(
    reviewPr,
    /Gate files remain the exclusive output of `\/qa-story` and `\/qa-task`/,
  );
});

// ── 6. Lite mode degrades, never skips ───────────────────────────────────────

test("lite mode degrades 5c to --effort low and never skips it", () => {
  assert.match(liteMode, /Step 5c \(review-pr\)/, "lite mode must name 5c");
  assert.match(liteMode, /--effort low/);
  assert.match(
    liteMode,
    /never skipped|never skips/i,
    "skipping would remove the conformance check entirely, not shorten it",
  );
});

// ── 7. --comment is passed explicitly, because the pipeline cannot prompt ────

test("the autonomous defaults record the explicit --comment", () => {
  assert.match(
    defaults,
    /`--comment`/,
    "the pipeline passes --comment explicitly — /review-pr otherwise asks first",
  );
  assert.match(defaults, /Step 5c/);
});

// ── 8. The prose names a skill that actually exists ──────────────────────────

test("the skill 5c invokes is installed and named as this file expects", () => {
  // The existsSync + frontmatter pair are preconditions, not claims about task 77 — /review-pr
  // shipped before this change. They are kept so that a rename or deletion fails HERE with a
  // clear message rather than as a confusing mismatch below.
  assert.ok(
    existsSync(join(repoRoot, "skills/review-pr/SKILL.md")),
    "5c invokes /review-pr — its SKILL.md must exist",
  );
  assert.match(
    reviewPr,
    /^name: review-pr$/m,
    "frontmatter name must match the invocation",
  );

  // This is the assertion that is actually about 5c.
  //
  // Pinned as the TWO CONCRETE invocations rather than a `{medium|low}` placeholder. The
  // placeholder form was a zsh parse error inside a ```bash fence — zsh reads a word-initial `{`
  // as a brace group — which is Risk 1, the defect class task 66 shipped, in the line that invokes
  // the review. This assertion held the broken form in place, so it is part of the fix, not a
  // casualty of it: both effort levels must appear AND each must carry `--comment`.
  for (const effort of ["medium", "low"]) {
    assert.match(
      section5c(),
      new RegExp(`/review-pr --effort ${effort} --comment --no-code`),
      `the ${effort}-effort invocation must carry --comment, and --no-code: 5a already ran the code reviewer over this diff`,
    );
  }
  // And the unparseable form must not come back.
  assert.doesNotMatch(
    section5c(),
    /--effort \{medium\|low\}/,
    "the `{medium|low}` placeholder is a zsh parse error in a bash fence — use the two concrete invocations",
  );
});

test("the REQUEST CHANGES path can actually deliver its findings to qa-fix", () => {
  // The regression this pins: 5c runs on a PASS/WAIVED gate, so a REQUEST CHANGES verdict has no
  // gate `top_issues[]` to travel in. If the ingester does not glob the pr-review report AND 5c
  // does not pass its path, qa-fix reads a clean gate, changes nothing, and the loop HALTs
  // reporting the findings as unfixable when they were never delivered.
  const ingester = read("shared/resources/qa-findings-ingester-prompt.md");
  assert.match(
    ingester,
    /PR Review:\s+<pr_review>/,
    "the findings ingester must read the PR review report qa-fix selected",
  );
  // The selection, not a bare highest-number glob: a superseded REQUEST CHANGES report was re-read
  // as open HIGH work on every later cycle. The selector's behaviour is pinned in
  // shared/resources/tests/pr-review-current.test.mjs; this pins that qa-fix calls it and feeds it in.
  const qaFix = read("skills/qa-fix/SKILL.md");
  assert.match(
    qaFix,
    /pr-review-current\.js --dir/,
    "qa-fix must select the report with the selector",
  );
  assert.match(
    qaFix,
    /`<pr_review>`: substitute with `PR_REVIEW`/,
    "qa-fix must pass the selection to the ingester",
  );
  assert.match(
    section5c(),
    /pr_review=/,
    "5c must pass the PR review report path into the qa-fix invocation",
  );
});

test("Loop Setup does not still claim a clean gate exits the loop", () => {
  // The highest-value contradiction: Loop Setup is the first section an agent reads, and if it
  // says a clean PASS exits immediately, 5c is never entered and the whole feature is a silent
  // no-op. Scope to Loop Setup so 5c's own prose cannot satisfy this.
  const start = loopDoc.indexOf("## Loop Setup");
  assert.ok(start > -1, "Loop Setup section must exist");
  const setup = loopDoc.slice(start, loopDoc.indexOf("\n## ", start));
  assert.doesNotMatch(
    setup,
    /clean PASS on any[^.]*exits the loop immediately/i,
    "Loop Setup must not say a clean PASS exits the loop — it hands to 5c",
  );
  assert.match(
    setup,
    /hands to \*\*5c\*\*/,
    "Loop Setup must name 5c as where a clean gate goes",
  );
});

test("the cycle counter is incremented in exactly one place", () => {
  // 5b step 7 increments on exit. If 5c ALSO increments, one review-driven fix pass burns two of
  // the five cycles and resume desynchronises (it reconstructs the count from `### QA Cycle`
  // headings, which the extra increment does not write).
  assert.match(
    section5c(),
    /Do not increment the counter here/i,
    "5c must defer the increment to 5b step 7, not perform its own",
  );

  // The rule is stated in TWO files, and an earlier version of this test could only see one of
  // them. The QA loop was corrected while develop-pipeline-autonomous-defaults.md — the table an
  // UNATTENDED run actually consults for this fork — still said to increment at 5c, and this test
  // was green throughout. A test named "exactly one place" that cannot see the second place is
  // worse than no test: it certifies the contradiction it was written to prevent.
  assert.doesNotMatch(
    defaults,
    /return to 5b and increment the shared cycle counter/i,
    "the autonomous-defaults table must not instruct a second increment at 5c",
  );
  assert.match(
    defaults,
    /incremented once, by 5b step 7, on exit/i,
    "the autonomous-defaults table must name 5b step 7 as the single increment site",
  );
});

test("5c has a failure arm, and it does not fall through to Step 7", () => {
  // 5c is the loop's only exit, so an unhandled /review-pr failure is the one state that could
  // silently finalise a run with no review at all. The PASS->5c path also skips 5b step 5's
  // mid-loop PR-state poll, so a PR closed underneath the run is FIRST discovered by /review-pr.
  const s5c = section5c();
  assert.match(
    s5c,
    /Review failed/i,
    "the verdict table must carry a failure row, not only the three verdicts",
  );
  assert.match(
    s5c,
    /Do \*\*not\*\* fall through to Step 7/i,
    "a 5c failure must HALT — falling through skips the check the step exists to add",
  );
  assert.match(
    loopDoc,
    /\*\*PR Review\*\*: \{[^}]*review failed[^}]*\}/i,
    "the QA Cycle template enum must be able to record a failed review for resume",
  );
});

// ── 9. The ingester and the report agree on a finding's shape ────────────────

test("the ingester describes the format /review-pr actually renders", () => {
  // THE defect this pins: the ingester block once described the SUBAGENT output contract
  // (`severity:`, `file:line`) — YAML consumed in memory and never written to disk. The report
  // actually carries a rendered three-line shape. Since the PR review report is the ONLY carrier
  // of findings on the REQUEST CHANGES path, a mismatch here makes that whole path silently
  // deliver nothing: qa-fix reads a clean gate, changes nothing, and 5b step 0 HALTs reporting
  // the findings as unfixable. The two files shared no assertion until this one.
  const header = /\[(?:PC|CR)-1\] \w+ · \w+ · confidence: \w+ —/;

  assert.match(
    reviewPr,
    header,
    "review-pr must render the header shape the ingester is told to parse",
  );

  // The ingester parses the Step 7 REPORT, not the Step 6 terminal example. Without these, the
  // report template could lose its findings sections and this test would stay green while the
  // parse became unperformable — the exact failure its name warns about.
  assert.match(
    reviewPr,
    /^## Conformance Findings$/m,
    "the report template must keep the section the ingester reads PC-* findings from",
  );
  assert.match(
    reviewPr,
    /^## Code Review Findings$/m,
    "the report template must keep the section the ingester reads CR-* findings from",
  );
  assert.match(
    reviewPr,
    /→ suggested action/,
    "the continuation line the ingester is told to parse must exist in the renderer",
  );
  assert.match(
    ingester,
    /→/,
    "the ingester must describe the arrow continuation it parses",
  );
  assert.match(
    ingester,
    header,
    "the ingester must quote the header shape review-pr renders",
  );

  // The specific wrong turn, forbidden by name so it cannot come back quietly.
  //
  // This assertion was RE-SCOPED by task 85, not relaxed. It used to require the sentence "there is
  // no `severity:` key anywhere in the file" — a claim about the whole report, which the
  // machine-readable block falsifies the moment it exists. The dangerous repair was deletion: the
  // wrong turn it forbids (searching the RENDERED text for a `severity:` key) is still a wrong turn,
  // and deleting the warning would have gone green while removing the guard. So the claim is now
  // scoped to the rendered shape, and the scoping is what is asserted.
  assert.match(
    ingester,
    /rendered shape has no `severity:` key/i,
    "the ingester must still warn against searching the RENDERED text for a severity: key",
  );
  assert.doesNotMatch(
    ingester,
    /no `severity:` key anywhere in the file/i,
    "the whole-file claim is false once the machine-readable block exists — it must stay scoped",
  );
  assert.match(
    ingester,
    /`ref` is not always a `file:line`/i,
    "conformance findings carry an AC id or a section ref, not a file:line",
  );

  // And the finding must have somewhere to go once parsed.
  assert.match(
    ingester,
    /source: gate\|report\|pr-review\|bug/,
    "the ingester's own output enum must admit a pr-review source",
  );
});

test("the PR review report carries a machine-readable findings block", () => {
  // Task 85. The rendered three-line shape above is a RENDERING; parsing it means an agent matching
  // a text format described in another file. The block puts the fields on disk instead, so the
  // REQUEST CHANGES path stops depending on that match. These assertions pin the emitter half.
  assert.match(
    reviewPr,
    /^## Machine-Readable Findings$/m,
    "Step 7's report template must carry the section the ingester anchors on",
  );

  // A yaml-TAGGED fence, specifically: the rendered findings sit in untagged ``` fences, so an
  // untagged block here would be indistinguishable from them to anything scanning for it.
  assert.match(
    reviewPr,
    /## Machine-Readable Findings\n\n```yaml\n/,
    "the block must be a yaml-tagged fence, not an untagged one",
  );

  const block = reviewPr.match(
    /## Machine-Readable Findings\n\n```yaml\n([\s\S]*?)```/,
  );
  assert.ok(block, "the Machine-Readable Findings fence must have a body");
  const body = block[1];

  for (const key of [
    "reviewed_gate:",
    "findings:",
    "id:",
    "category:",
    "severity:",
    "confidence:",
    "ref:",
    "finding:",
    "suggested_action:",
    "truncated_count:",
  ]) {
    assert.ok(
      body.includes(key),
      `the block schema must carry \`${key}\` — a silently dropped field reads as undefined downstream`,
    );
  }

  // Both lenses in ONE block, so the ingester has exactly one anchor to find. Asserted on the id
  // SHAPE rather than on literal `PC-1` / `CR-1`: the block is a template an agent fills in, so
  // pinning example values would make the test fail on a correct placeholder rewrite — and it did,
  // which is how this assertion was found to be over-fitted.
  assert.match(
    body,
    /PC-n|PC-\d/,
    "the block must show conformance findings (PC-*)",
  );
  assert.match(body, /CR-n|CR-\d/, "the block must show code findings (CR-*)");
  assert.match(
    body,
    /conformance first then code/i,
    "the block must state the lens ordering that mirrors the rendered sections",
  );

  // The trap: `pr_conformance` emits `ref:` but `code_review` emits `file_line:`. Step 6's
  // "deliberately parallel" field list omits the location field entirely, which is how the
  // discrepancy stays invisible. Emitting `file_line` for CR-* entries would re-create, one layer
  // down, the parse-by-position problem this block exists to remove.
  //
  // Matched against a whitespace-collapsed copy: the sentence is prose and wraps, so a literal
  // pattern would break on a reflow that changed nothing about the rule. Asserted with `ok` rather
  // than `match` so a failure prints the message instead of the whole 40KB skill file.
  assert.ok(
    /`CR-\*` entry's `ref` is its subagent `file_line` verbatim/.test(
      reviewPr.replace(/\s+/g, " "),
    ),
    "review-pr must state the ref <- file_line normalisation for code findings",
  );
  assert.doesNotMatch(
    body,
    /file_line:/,
    "the block must normalise to `ref` — never emit `file_line` for CR-* entries",
  );

  // An absent section must mean "legacy report" and never "no findings". If a findings-free report
  // omitted the block, a bug in emitting it would be indistinguishable from a pre-task-85 report,
  // and the ingester would take the fallback on a report that was supposed to have a block.
  assert.match(
    reviewPr,
    /findings: \[\]/,
    "review-pr must say an empty review still emits the section as `findings: []`",
  );
});

test("the ingester prefers the block and keeps the legacy fallback", () => {
  // Task 85, consumer half. Two arms must survive together: without preference the ingester may
  // parse the rendered text of a report that has a block; without the fallback every report written
  // before task 85 becomes unparseable.
  assert.match(
    ingester,
    /## Machine-Readable Findings/,
    "the ingester must name the section it reads the block from",
  );
  assert.match(
    ingester,
    /Prefer the structured block/i,
    "the ingester must state which source wins when both are present",
  );
  assert.match(
    ingester,
    /Fallback — the rendered three-line shape/i,
    "the ingester must retain the rendered parse for reports written before the block existed",
  );
  assert.match(
    ingester,
    /`findings: \[\]` is a real answer, not a missing block/i,
    "an empty block must not be mistaken for an absent one — that is what selects the fallback",
  );
  // `ref` is free-form on the block too, so the coercion warning has to survive the move.
  assert.match(
    ingester,
    /`ref` → `file`/,
    "the ingester must say how the block's polymorphic `ref` maps onto its own `file` field",
  );

  // QA cycle 1, TASK85-001. The mapping was first written as prose and contradicted itself:
  // `suggested_action` was said to "carry across by name" AND to "become `suggested_fix_path`",
  // while the output schema defines no `suggested_action` key at all — and `id`, `category` and
  // `confidence` were given no destination. An ambiguous mapping in the consumer half defeats the
  // point of putting typed fields on disk, so every block field must name a destination or an
  // explicit drop.
  for (const field of [
    "id",
    "severity",
    "finding",
    "suggested_action",
    "ref",
    "category",
    "confidence",
  ]) {
    assert.ok(
      new RegExp(`\\|\\s*\`${field}\``).test(ingester),
      `the block-to-output mapping table must give \`${field}\` a destination or an explicit drop`,
    );
  }
  assert.match(
    ingester,
    /\*\*No field carries across by name\*\*/,
    "the mapping must not claim fields carry across by name — the two schemas' names differ",
  );
  assert.match(
    ingester,
    /\*\*Dropped\.\*\*/,
    "fields with no destination must be marked dropped, not left unmentioned",
  );
});

test("a real legacy PR review report still parses via the fallback", () => {
  // The fallback arm needs a real file to fire on, not a synthetic fixture. This is the report
  // task.85's own success criteria name: written before the block existed, so it must carry the
  // rendered shape and NOT the block. If someone back-fills a block into it, this test says so —
  // the fallback would then be exercised by nothing.
  const legacyPath =
    "docs/tasks/task.66.review-pr/task.66.pr-review.1.review-pr.md";
  assert.ok(
    existsSync(join(repoRoot, legacyPath)),
    `${legacyPath} is the fallback's only real fixture — it must not be moved or deleted without replacing it here`,
  );
  const legacy = read(legacyPath);

  assert.doesNotMatch(
    legacy,
    /^## Machine-Readable Findings$/m,
    "the legacy fixture must stay legacy — a back-filled block leaves the fallback untested",
  );
  assert.match(
    legacy,
    /\[(?:PC|CR)-\d+\] \w+ · \w+ · confidence: \w+ —/,
    "the legacy fixture must match the rendered header shape the fallback parses",
  );
  assert.match(
    legacy,
    /^## Conformance Findings$/m,
    "the fallback reads PC-* findings from this section",
  );
  assert.match(
    legacy,
    /^## Code Review Findings$/m,
    "the fallback reads CR-* findings from this section",
  );
});

test("5c's two banner firing points are instructed, and belong to 5c", () => {
  // CR-3 was "two firing points declared mandatory with nothing instructing them". The fix added
  // the instructions; nothing pinned them, so gate 11 deleted both from §5c and swapped the two
  // rows in the banner table — 20/0 green each time. Firing point and owner are a MAPPING: the
  // banner table declares the moment, §5c instructs it, and each must name the other's position
  // line verbatim or the two documents drift while each stays self-consistent.
  const s5c = section5c();
  const pairs = [
    ["PR conformance review", "before invoking\n`/review-pr`"],
    ["review requested changes", "before re-entering 5b"],
  ];
  for (const [line] of pairs) {
    const position = `Steps 5–6/8 — QA LOOP ⏳ ${line}, cycle {CYCLE}/5`;
    assert.ok(
      banner.includes(position),
      `the banner table must declare the firing point "${line}"`,
    );
    // relationship-assertion-lint: allow — `position` is the full constructed instruction line,
    // not a short enumerated value, and the haystack is the 5c slice rather than the whole file.
    // Containment of a whole distinctive line inside a bounded section IS the mapping; this is the
    // mechanism rule C recommends, not the one rules A and B exist to catch.
    assert.ok(
      s5c.includes(position),
      `§5c must INSTRUCT the "${line}" block it owns, with the position line the banner table declares verbatim — a declared-but-uninstructed firing point is CR-3`,
    );
  }

  // And the two must not be interchangeable: the review block precedes the REQUEST CHANGES block,
  // because one runs before the review and the other only on an adverse verdict.
  assert.ok(
    s5c.indexOf("QA LOOP ⏳ PR conformance review") <
      s5c.indexOf("QA LOOP ⏳ review requested changes"),
    "the pre-review block must be instructed before the REQUEST-CHANGES block — swapping them inverts which moment each describes",
  );
});

test("Step 0's 5c completeness condition lives on the QA-loop row", () => {
  // Gate 11: the condition could be deleted from develop-task's progress table, or MOVED to the
  // Step 7 row, with the suite green — an ownership claim that was never asserted as one.
  // task.124 moved the report templates out of step-0 §0e into the one template file that
  // report-lint.js also reads; the progress rows live there now.
  const step0 = read("shared/resources/implementation-report-template.md");
  const condition = "`**PR Review**` row on the highest `### QA Cycle {N}`";
  for (const loop of ["qa-story / qa-fix loop", "qa-task / qa-fix loop"]) {
    const row = step0
      .split("\n")
      .find((l) => l.includes(loop) && l.startsWith("|"));
    assert.ok(row, `Step 0 must carry a progress row for the ${loop}`);
    // relationship-assertion-lint: allow — `row` is a SINGLE table row already keyed on the loop
    // name three lines above, so this reads the condition off that row's own text. Row-scoped
    // keying is exactly the replacement this lint suggests; flagging it would punish the fix.
    assert.ok(
      row.includes(condition),
      `the 5c completeness condition belongs to the ${loop} ROW — moving it to another step's row makes it unreachable at the resume moment it exists for`,
    );
  }
});

test("the banner doc carries the PR review verdict in the Steps 5-6 exit line", () => {
  // 5c states the exit position line as `({N} cycles, {gate}, PR review {verdict})` and points at
  // the banner doc as the format authority for it. That doc rendered the parenthetical WITHOUT the
  // verdict in both its format line and its worked example — the authority omitting the one field
  // task 77 exists to add. It was fixed, and held by nothing: reverting the example went green.
  assert.match(
    banner,
    /PR review \{verdict\}/,
    "the banner doc must state that the Steps 5-6 exit parenthetical carries the PR review verdict",
  );
  assert.match(
    banner,
    /QA LOOP ✅ complete \([^)]*PR review [A-Z]+\)/,
    "the worked example must RENDER the verdict, not merely describe it — the example is what gets copied",
  );
  // BOTH examples, not just the worked one. The Format block's parenthetical is the sample a reader
  // copies before ever reaching the worked example, and pinning only one of the two left the other
  // free to be reverted with the suite green.
  assert.match(
    banner,
    /optional short parenthetical: "\([^)]*PR review [A-Z]+\)"/,
    "the Format block's sample parenthetical must carry the verdict too",
  );
  // And 5c must still state the line the banner doc is the authority for, so the two documents
  // cannot drift apart while each looks self-consistent.
  assert.match(
    section5c(),
    /QA LOOP ✅ complete \(\{N\} cycles, \{gate\}, PR review \{verdict\}\)/,
    "5c must state the exit line the banner doc is the format authority for",
  );
});

test("the 5c resume check reads the report, not the filesystem", () => {
  // Replaces a predicate that failed three consecutive QA cycles: it compared gate.{N} (per QA
  // cycle) with pr-review.{n} (per 5c INVOCATION), and its shell implementation returned a false
  // PASS under zsh when the glob matched nothing — verifying a run with no artifacts at all as
  // complete. The repo's third-strike rule says replace the mechanism rather than patch again.
  const resume = read("shared/resources/develop-pipeline-resume-contract.md");

  assert.doesNotMatch(
    resume,
    /pr-review\.\{n\}.*must be \*\*≥/,
    "the index-comparison predicate must not come back",
  );
  assert.doesNotMatch(
    resume,
    /ls \*\.gate\.\*\.yml/,
    "no bare relative glob — it matches nothing from the repo root and zsh turns that into a pass",
  );
  assert.match(
    resume,
    /`\*\*PR Review\*\*` row must hold a \*\*terminal verdict\*\*/,
    "completeness is decided by the report row, which is written every cycle by contract",
  );

  // The deleted predicate had TWO homes. Removing it from the resume contract while it survived
  // in Step 0's progress table left two documents defining Step 5-6 completeness differently at
  // the same resume moment — the cycle-1-to-3 pattern (fix the sentence, not the contract) again.
  // The progress rows moved to the template file with task.124 (see the test above).
  const step0 = read("shared/resources/implementation-report-template.md");
  assert.doesNotMatch(
    step0,
    /pr-review\.\{n\}\.\*\.md` \(Step 5c\)/,
    "Step 0's progress rows must not require the pr-review FILE — same rule, one statement",
  );
  assert.match(
    step0,
    /`\*\*PR Review\*\*` row on the highest `### QA Cycle \{N\}`/,
    "Step 0 must state the same report-row condition the resume contract does",
  );
  // Every non-terminal value must have a stated resume action.
  //
  // THIRD ATTEMPT AT THIS GUARD; the first two both passed on the regression they named, which is
  // why this one reads the table as a TABLE rather than searching it as text.
  //   v1 — `resume.includes(v)` over the whole file. The artifact-table sentences at ~:82 and ~:92
  //        name every value in passing, so deleting a sub-state row left the suite green.
  //   v2 — same `includes`, haystack narrowed to the table. `not reached` appears backticked inside
  //        the `pending` row's own prose, so deleting the `not reached` row STILL left it green —
  //        and `not reached` is the table's default arm.
  // The defect both versions share is searching for a MENTION. What the contract owes each value is
  // a resume ACTION, and an action is carried by a row's key. So: parse rows, key on the first cell,
  // and require the action cell to name where the run re-enters. A value named anywhere else in the
  // file — including inside another row's prose — is not a resume action and must not satisfy this.
  const tableStart = resume.indexOf(
    "| `**PR Review**` reads | Resume action |",
  );
  assert.ok(tableStart > -1, "the resume sub-state table must exist");
  const tableEnd = resume.indexOf("\n>\n", tableStart);
  assert.ok(
    tableEnd > -1,
    "the sub-state table must be followed by its rationale block — without an end marker this slice runs to EOF and the row parse below would absorb the rows of any blockquote table added later in the file",
  );

  const subStateRows = resume
    .slice(tableStart, tableEnd)
    .split("\n")
    .map((l) => l.replace(/^>\s*/, ""))
    .filter((l) => l.startsWith("|") && !/^\|[\s-]+\|[\s-]+\|?$/.test(l))
    .map((l) => l.replace(/^\|/, "").split("|"))
    .filter((cells) => cells.length >= 2)
    .map((cells) => ({ key: cells[0].trim(), action: cells[1].trim() }))
    .filter((r) => !r.key.includes("reads"));

  // PARSE SANITY WITHOUT A ROW COUNT. This was `subStateRows.length >= 5`, and that canary fired
  // FIRST on every single-row deletion — so all four published mutations proved only that the table
  // still had five rows. A guard that merely counted rows would have produced a byte-identical
  // mutation matrix (gate 8, CY8-3): the proof could not discriminate the mechanism it cited.
  // Well-formedness is the check that belongs here. With no count in the way, deleting a row falls
  // through to the keying assertion below and fails by name.
  assert.ok(
    subStateRows.length > 0,
    "the sub-state table parsed to zero rows — the parse is broken, so every assertion below would be vacuous",
  );
  for (const r of subStateRows) {
    assert.ok(
      r.key.length > 0 && r.action.length > 0,
      `every sub-state row needs both a key and an action; got key=${JSON.stringify(r.key)} action=${JSON.stringify(r.action)}`,
    );
  }

  // C4-CR-3 (task.123): an Escalating Action wins over every PR Review value, and the REQUEST
  // CHANGES row is qualified by its Action so a loop-limit-via-review entry matches one row only.
  assert.match(
    resume,
    /\*\*Precedence:\s*(?:>\s*)?an `\*\*Action\*\*` that begins `Escalating —` wins over every PR Review value\*\*/,
    "the 5c sub-state preamble must state that an Escalating Action takes precedence",
  );
  // task.381: an owner-decision halt left the loop too, and its two rows say where the run goes.
  assert.match(
    resume,
    /an `\*\*Action\*\*` that begins `Halting —` wins over every PR(?:\s*>)?\s+Review value/,
    "the 5c sub-state preamble must state that a Halting Action takes precedence",
  );
  for (const value of [
    "Halting — owner decision required",
    "Halting — design decision required",
  ])
    assert.ok(
      subStateRows.some((r) => r.key.includes(`\`${value}\``)),
      `the resume table needs a row for '${value}'`,
    );
  const rcRow = subStateRows.find((r) => r.key.includes("`REQUEST CHANGES`"));
  assert.ok(rcRow, "the REQUEST CHANGES row must exist");
  assert.match(
    rcRow.key,
    /an `\*\*Action\*\*` of `Proceeding to 5c` or `Running qa-fix`/,
    "the REQUEST CHANGES row must be qualified by a non-escalating Action",
  );

  const claimedBy = new Map();
  for (const v of [
    "pending — 5c not yet run",
    "REQUEST CHANGES",
    "review failed",
    "not reached",
  ]) {
    const matches = subStateRows.filter((r) => r.key.includes("`" + v + "`"));
    assert.equal(
      matches.length,
      1,
      `expected exactly ONE sub-state row keyed on PR Review = "${v}", found ${matches.length}. Being mentioned inside another row's prose is not a resume action — that is how the two previous versions of this guard stayed green with the row deleted. Rows present: ${subStateRows.map((r) => r.key).join(" / ")}`,
    );
    const row = matches[0];

    // ONE ROW PER VALUE. Merging several values into a single key and padding the table with
    // decoys satisfied "every value has a row" while destroying per-value routing (gate 8, CY8-5):
    // four values sharing one action is not four resume actions.
    assert.ok(
      !claimedBy.has(row.key),
      `"${v}" shares row "${row.key}" with "${claimedBy.get(row.key)}" — each value needs its OWN row, because each resumes somewhere different`,
    );
    claimedBy.set(row.key, v);

    // A DESTINATION IS NOT AN ACTION. This was one mention-match, `/\b5[abc]\b|Step 7|escalat/i`,
    // which an action reading "n/a — nothing to do here; see the 5c notes above" satisfied on the
    // bare substring `5c` (gate 8, CY8-4) — while three artifacts described the assertion as
    // requiring the row to say where the run resumes. Verb and destination are now separate.
    assert.match(
      row.action,
      /re-enter|go to|proceed to|escalat/i,
      `the row for "${v}" must state what the run DOES (re-enter / go to / proceed to / escalate); got: ${JSON.stringify(row.action.slice(0, 120))}`,
    );
    assert.match(
      row.action,
      /\b5[abc]\b|Step 7|Loop Escalation/i,
      `the row for "${v}" must name WHERE it resumes (5a/5b/5c, Step 7, or Loop Escalation); got: ${JSON.stringify(row.action.slice(0, 120))}`,
    );
  }

  // PER-VALUE DESTINATION (gate 9's CY9-3, and the same defect class as gate 10's CY10-1 on the
  // verdict table). The assertions above prove each value has a row, a verb and *a* destination —
  // not that it is the RIGHT destination. Gate 9 demonstrated the gap: `REQUEST CHANGES` could be
  // repointed at 5c, `APPROVE` at 5a, and `review failed` could lose its escalation bound, all
  // green. Each value resumes somewhere specific, so each is asserted specifically — INCLUDING the
  // terminal APPROVE/CONCERNS arm below, which the first version of this block omitted while
  // claiming otherwise (gate 11, CY11-1).
  const dest = (v) =>
    subStateRows.find((r) => r.key.includes("`" + v + "`")).action;

  assert.match(
    dest("REQUEST CHANGES"),
    /re-enter at \*\*5b\*\*/,
    "a run killed after 5c routed back must resume at 5b — 5a would re-run QA against an unchanged tree and re-derive the gate that just passed",
  );
  assert.match(
    dest("review failed"),
    /re-enter at \*\*5c\*\*/,
    "`review failed` resumes at 5c — the review is what did not run",
  );
  assert.match(
    dest("review failed"),
    /second\*{0,2} consecutive|escalate to Loop Escalation/i,
    "the `review failed` retry must stay bounded — its usual cause is not self-healing, so an unbounded retry loops forever",
  );
  // THE EXIT ARM, asserted explicitly — it is the row that decides Step 5-6 is COMPLETE, and it was
  // the one value the first version of this block left out. Gate 11 deleted the row outright and
  // repointed it at 5a; both stayed 20/0 green, while this block's own comment claimed "each is
  // asserted specifically". A guard that covers four of five values, omitting the terminal one, is
  // the sixth instance of mention-standing-in-for-mapping in this task.
  //
  // task.238 split the arm in three: one row keyed on `APPROVE`, and two on `CONCERNS` — one whose
  // review holds an open coverage finding (5c routed back, like REQUEST CHANGES: re-enter at 5b) and
  // one whose review holds none (cleared: Step 7). QA cycle 1 (bug.1) added a third: a check that
  // printed `unreadable` could not look, so it re-runs 5c like `review failed` and never exits.
  // Each is asserted by its own destination.
  const approveRows = subStateRows.filter((r) => r.key.includes("`APPROVE`"));
  assert.equal(
    approveRows.length,
    1,
    `expected exactly ONE sub-state row keyed on APPROVE. Rows present: ${subStateRows.map((r) => r.key).join(" / ")}`,
  );
  const concernsRows = subStateRows.filter((r) => r.key.includes("`CONCERNS`"));
  assert.equal(
    concernsRows.length,
    3,
    `expected exactly THREE sub-state rows keyed on CONCERNS (open coverage, none, unreadable). Rows present: ${subStateRows.map((r) => r.key).join(" / ")}`,
  );
  const concernsUnreadable = concernsRows.find((r) =>
    /prints `unreadable`/.test(r.key),
  );
  assert.ok(
    concernsUnreadable,
    "a CONCERNS row must key on an `unreadable` check",
  );
  assert.match(concernsUnreadable.action, /re-enter at \*\*5c\*\* once/);
  assert.doesNotMatch(
    concernsUnreadable.action,
    /go to Step 7/,
    "an unreadable review is not an exit — it could not look",
  );
  const concernsOpen = concernsRows.find((r) =>
    /holds an open coverage finding/.test(r.key),
  );
  const concernsNone = concernsRows.find((r) =>
    /holds no open coverage finding/.test(r.key),
  );
  assert.ok(
    concernsOpen && concernsNone,
    "the two CONCERNS rows must be split on an open coverage finding",
  );
  for (const exit of [approveRows[0], concernsNone]) {
    assert.match(
      exit.action,
      /Step 5–6 is complete/,
      "the exit arm must state that Step 5-6 is COMPLETE — that is the whole content of the verdict",
    );
    assert.match(
      exit.action,
      /go to Step 7/,
      "the exit arm must route to Step 7",
    );
    assert.doesNotMatch(
      exit.action,
      /re-enter at \*\*5[abc]\*\*/,
      "a cleared 5c does not re-enter the loop — re-entering would re-run QA against a tree that already passed",
    );
  }
  assert.match(
    concernsOpen.action,
    /set the counter to `N`, re-enter at \*\*5b\*\*/,
    "a run killed after a CONCERNS with an open coverage finding resumes at 5b, as REQUEST CHANGES does — Step 7 would hand /finalise the gap it is certain to fail",
  );
  assert.doesNotMatch(
    concernsOpen.action,
    /go to Step 7/,
    "the coverage arm is not an exit",
  );
  // The three states the row must hold in (task.238 § 3): before 5b starts, inside 5b, and after 5b
  // exits — when the next 5a's entry is the highest and this row stops selecting.
  assert.match(concernsOpen.action, /dies before 5b starts/);
  assert.match(concernsOpen.action, /dies inside 5b/);
  assert.match(
    concernsOpen.action,
    /once 5b exits and increments the counter[^|]*no longer selects/,
  );

  for (const v of ["pending — 5c not yet run", "not reached"]) {
    assert.match(
      dest(v),
      /re-enter at \*\*5c\*\*/,
      `"${v}" resumes at 5c when the gate is clean`,
    );
    assert.match(
      dest(v),
      /otherwise at \*\*5a\*\*/,
      `"${v}" resumes at 5a when the gate is not clean — the conditional is the whole point of the row`,
    );
  }
});
