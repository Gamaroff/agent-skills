/**
 * Contract test for the /finalise DoD security prompt.
 *
 * Why this exists: the security prompt was a grep-only inspector. On task 67 a substituted prompt
 * that *executed* candidate inputs found fourteen fail-open routes past a boundary the grep version
 * had reported as PASS — two of them commands the code deny-listed by name. The prompt now carries a
 * gated **probe mode** that executes candidates instead of reading for them.
 *
 * Prose has no compiler, so nothing but a test stops the load-bearing pieces from being softened
 * back out by a later edit: the detection rule that gates probe mode, the instruction to execute
 * rather than reason, the read-only clauses that keep execution safe, and the guard that makes zero
 * executed candidates a finding rather than a pass. Each assertion below names the piece it protects.
 *
 * Run: node --test evals/shared/tests/finalise-dod-prompt-contract.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import { allCases } from "../../../shared/resources/security-input-corpus.mjs";
import { bundleCheck } from "../lib/bundled-parity.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "..", "..", "..");

const PROMPT = "finalise-dod-security-prompt.md";
const sourcePath = join(repoRoot, "shared", "resources", PROMPT);
const bundledPath = join(repoRoot, "skills", "finalise", "references", PROMPT);
const skillPath = join(repoRoot, "skills", "finalise", "SKILL.md");

/**
 * Read lazily. A module-scope `readFileSync` throws ENOENT before any test runs, which makes the
 * existence assertions below unreachable — they could never observe a false, and their failure
 * messages could never be shown.
 */
let _source, _skill, _bundled;
const source = () => (_source ??= readFileSync(sourcePath, "utf-8"));
const skill = () => (_skill ??= readFileSync(skillPath, "utf-8"));
const bundled = () => (_bundled ??= readFileSync(bundledPath, "utf-8"));

/**
 * Match on collapsed whitespace. These assertions test a RULE, not the column its paragraph happens
 * to wrap at. Matching raw text makes a harmless rewrap fail with a message claiming the rule was
 * deleted — a false alarm that costs more than the assertion is worth.
 */
const flat = (t) => t.replace(/\s+/g, " ");
const has = (haystack, needle) => flat(haystack).includes(flat(needle));

test("the security prompt source exists where the bundler expects it", () => {
  assert.ok(existsSync(sourcePath), `missing shared/resources/${PROMPT}`);
});

// --- Phase 1: the detection rule ------------------------------------------------------------

test("the prompt defines when a deliverable counts as a boundary", () => {
  assert.match(
    source(),
    /###\s+Step 1b: Is the deliverable a boundary\?/,
    `${PROMPT}: the Step 1b boundary-detection heading is gone — probe mode has nothing to gate on`,
  );
  for (const signal of [
    "accept or reject",
    "allow-list or deny-list",
    "exported predicate",
    "Success Criteria",
  ]) {
    assert.ok(
      has(source(), signal),
      `${PROMPT}: the boundary detection rule no longer names "${signal}"`,
    );
  }
});

test("the detection rule states its negative case, so probe mode cannot fire on everything", () => {
  assert.ok(
    has(source(), "The negative case is explicit"),
    `${PROMPT}: the negative case is gone — without it probe mode fires on every work item`,
  );
  for (const nonBoundary of ["CRUD endpoint", "renderer", "report writer"]) {
    assert.ok(
      has(source(), nonBoundary),
      `${PROMPT}: the negative case no longer names "${nonBoundary}" as a non-boundary`,
    );
  }
  assert.ok(
    has(source(), "Probe mode must **not** fire on them"),
    `${PROMPT}: the prohibition on firing probe mode for non-boundaries has been softened`,
  );
});

test("the boundary decision is recorded explicitly, never inferred from an empty probes list", () => {
  assert.ok(
    has(source(), "Do **not** signal the decision by leaving `probes`"),
    `${PROMPT}: Step 1b no longer forbids signalling the decision via an empty list. An empty ` +
      `\`probes\` is ALSO the correct output for a boundary that was probed and held, so the two ` +
      `outcomes stop being distinguishable.`,
  );
});

// --- Phase 2: probe mode --------------------------------------------------------------------

test("the prompt has a probe-mode section gated on the detection rule", () => {
  assert.match(
    source(),
    /###\s+Step 4: Probe mode — only when Step 1b fired/,
    `${PROMPT}: the probe-mode heading is missing or no longer gated on Step 1b`,
  );
  assert.ok(
    has(source(), "Skip this step entirely when Step 1b found no boundary"),
    `${PROMPT}: probe mode is no longer explicitly skippable — it must not run on non-boundaries`,
  );
});

test("probe mode instructs execution, not abstract reasoning", () => {
  assert.ok(
    has(source(), "Do not reason abstractly"),
    `${PROMPT}: the "do not reason abstractly" instruction is gone. This is THE instruction — ` +
      `without it the agent inspects the boundary again and the prompt is a grep checklist with extra steps`,
  );
  // task.189: the agent PLANS the execution and /finalise performs it — execution still happens,
  // only the executor moved. Losing step 3 would leave a boundary with no plan and no run.
  assert.ok(
    has(source(), "**3. Plan the run — `/finalise` executes it.**"),
    `${PROMPT}: the "Plan the run" step has been removed or renamed`,
  );
  assert.ok(
    has(source(), "The plan is how the boundary gets executed."),
    `${PROMPT}: step 3 no longer says the plan is what gets the boundary executed`,
  );
});

test("probe mode names every candidate axis that defeats boundaries in practice", () => {
  for (const axis of [
    "Alternative spellings",
    "Position",
    "Composition",
    "The unparseable case",
    "Flag forms",
  ]) {
    assert.ok(
      has(source(), axis),
      `${PROMPT}: candidate axis "${axis}" is gone — each one corresponds to a real task-67 escape`,
    );
  }
});

test("probe mode sources its candidates from the shared corpus", () => {
  assert.ok(
    has(source(), "security-input-corpus.md"),
    `${PROMPT}: the prompt no longer points at shared/resources/security-input-corpus.md — ` +
      `without it the agent re-derives a candidate set from prose on every run, which is what ` +
      `made two runs of the same probe reach different verdicts`,
  );
  assert.ok(
    has(source(), "security-input-corpus.mjs"),
    `${PROMPT}: the machine-readable peer is no longer named, so there is nothing to import`,
  );
  assert.ok(
    has(source(), "corpusFor("),
    `${PROMPT}: the corpus accessor is gone — naming the file without naming the call leaves ` +
      `the agent to guess how to read it`,
  );
});

/**
 * ─────────────────────────── The non-restatement guard ───────────────────────────
 *
 * The rule: the prompt must REFERENCE the corpus, not quote it. Two copies drift,
 * and the copy an agent reads is the one in front of it — task.74 found a third
 * stale copy of a scoping rule at its own DoD gate.
 *
 * ⚠️ The first version of this guard was VACUOUS, and the way it was vacuous is
 * worth keeping written down. It asked whether any WHOLE corpus input appeared in
 * the prompt. Run against the pre-change prompt — the axis table task.79 deleted,
 * the exact artefact this guard is named for — it reported ZERO findings and
 * passed. Real restatement is FRAGMENTARY: that table carried `cu'r'l`, `g\h` and
 * `--output`, each a *piece* of a corpus input, and whole-input containment
 * matched none of them. Its mutation proof passed only because the mutation
 * re-added two inputs in full, which is not the shape restatement takes.
 *
 * So the guard now works on fragments, and — more importantly — the test below
 * proves it can still see the real thing. DELETED_AXIS_TABLE is the deleted text,
 * kept as a fixture the detector MUST flag. Without that, a future simplification
 * could quietly return the guard to uselessness and every test would stay green.
 */

/** Inline code spans, which is how a prompt quotes an input. */
const codeSpans = (text) => [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);

/**
 * A span distinctive enough that sharing text with a corpus input means quotation
 * rather than coincidence: it carries a shell/URL metacharacter, or is flag-shaped.
 *
 * Without this, ordinary words that happen to sit inside a corpus input — `data`,
 * `note`, `secret`, `https`, `ssl`, `process.env` — all match, and the guard cries
 * wolf on prose that quotes nothing. Verified: the filter drops exactly those six
 * and keeps the three real ones.
 */
const META = /[\\'"`;|&<>$(){}[\]*?~!#%^]/;
const FLAG = /^--?[A-Za-z]/;
const distinctive = (span) =>
  span.length >= 3 && (META.test(span) || FLAG.test(span));

/**
 * Text the prompt is allowed to use even though it collides with a corpus input.
 *
 * This replaces a `length >= 8` heuristic, which exempted 14 cases nobody had
 * chosen to exempt (`p@ss`, `[::1]`, `a/b+c=d`, `O'Brien`, …) while admitting
 * generic strings a future example would trip on. An explicit list is reviewed;
 * a character count is not. Add an entry here only with a reason.
 */
const PROMPT_MAY_MENTION = Object.freeze([
  // Empty, and worth keeping that way. It briefly held "--body", because the
  // prompt's YAML output example used `gh pr comment --body x` — which is a
  // de-escaped copy of the shell-exec case `g\h pr comment 1 --body x`. So the
  // one suppression was covering the one genuine paraphrase in the file: the
  // exemption list papering over exactly what it warns about. The example was
  // changed instead, and the exemption removed.
  //
  // "###" (task.131): a markdown heading marker. The markdown-structure sink's
  // inputs are whole reports, so their whitespace tokens include heading
  // markers — and every prompt in this repository is markdown with `###`
  // headings. It is syntax the two share, not a quoted input.
  "###",
]);

/**
 * Distinctive TOKENS of the corpus inputs — whitespace-split, >=3 chars, and
 * either metacharacter-bearing or flag-shaped.
 *
 * The span scan below only sees INLINE CODE SPANS, which is how the deleted axis
 * table happened to quote its inputs. It is not the only way: bold, plain prose
 * and fenced blocks all restate without an inline span, and the span scan misses
 * every one of them — measured, not assumed. This token scan runs over the whole
 * text and catches those. The two are kept together because they are
 * complementary: the span scan catches `--output` (a substring of
 * `sort --output=/tmp/x file.txt`, which is not a whole token), and this one
 * catches `g\h` in a bold cell.
 */
function corpusFragments() {
  const set = new Set();
  const add = (t) => {
    if (t.length >= 3 && (META.test(t) || FLAG.test(t))) set.add(t);
    // Flag heads down to two characters — `-o`, `-i`. Safe only because
    // restatedFragments matches on a word boundary.
    if (t.length >= 2 && FLAG.test(t)) set.add(t);
  };
  for (const c of allCases()) {
    for (const token of c.input.split(/\s+/)) {
      const t = token.replace(/^[`*_]+|[`*_,.;:]+$/g, "");
      add(t);
      // A flag carrying its operand HIDES the flag: the token `--output=/tmp/x`
      // contains `--output`, which is what a restatement quotes. Without this
      // split, the axis table's Flag-forms row (`-o` and `--output`) was missed
      // by BOTH scans — and DELETED_AXIS_TABLE did not notice, because its
      // other rows carried code spans the span scan caught instead.
      if (t.includes("=")) add(t.slice(0, t.indexOf("=")));
    }
  }
  return [...set].filter((f) => !PROMPT_MAY_MENTION.includes(f));
}

const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Corpus fragments appearing anywhere in `text`, code span or not. */
function restatedFragments(text) {
  return corpusFragments().filter((f) =>
    new RegExp(`(?<![\\w-])${escapeRe(f)}(?![\\w-])`).test(text),
  );
}

/** Corpus inputs a span could be quoting. Short ones are punctuation, not quotation. */
const quotableInputs = () =>
  allCases()
    .map((c) => c.input)
    .filter((input) => input.length >= 3);

/** Every distinctive code span in `text` that shares text with a corpus input. */
function restatedSpans(text) {
  const inputs = quotableInputs();
  return [
    ...new Set(
      codeSpans(text)
        .filter(distinctive)
        .filter((span) => !PROMPT_MAY_MENTION.includes(span))
        .filter((span) =>
          inputs.some((input) => input.includes(span) || span.includes(input)),
        ),
    ),
  ];
}

/**
 * The axis table task.79 removed, verbatim. This is the fixture the detector must
 * flag — it is what "restatement" actually looked like in this file.
 */
const DELETED_AXIS_TABLE = [
  "| Axis | What to vary |",
  "|---|---|",
  "| **Alternative spellings** | quoting (`g\"h\"`, `cu'r'l`), escaping (`g\\h`), globbing, case, unicode look-alikes, added whitespace |",
  "| **Position** | a flag in trailing rather than leading position; the payload as the last argument rather than the first |",
  "| **Composition** | chaining (`a; b`, `a && b`), nesting, command substitution, piping into an interpreter |",
  "| **The unparseable case** | input the checker cannot read at all — malformed quoting, a truncated token, an empty string, a very long token |",
  "| **Flag forms** | the long **and** short form of every flag the code names by hand (`-o` and `--output`) |",
].join("\n");

test("the non-restatement detector can see the restatement it is named for", () => {
  const hits = [
    ...restatedSpans(DELETED_AXIS_TABLE),
    ...restatedFragments(DELETED_AXIS_TABLE),
  ];
  assert.ok(
    hits.length > 0,
    "the detector reports NOTHING on the deleted axis table — the exact text " +
      "the guard below exists to forbid. A guard that cannot fail on its own " +
      "worked example is not a guard, and this is precisely how the first " +
      "version of it shipped: green, and blind to the defect it named.",
  );
});

test("the detector sees a restatement that uses no inline code spans", () => {
  // The deleted table happened to quote its inputs in code spans. Nothing makes
  // that the only shape: bold, plain prose and fenced blocks all restate without
  // one, and the span scan misses every one of them. Measured, so this fixture
  // is a second worked example rather than a restatement of the first.
  const noSpans =
    "Vary the quoting, e.g. cu'r'l and g\\h, and the flag form -o / --output.";
  assert.equal(
    restatedSpans(noSpans).length,
    0,
    "precondition: this fixture deliberately contains no inline code spans",
  );
  assert.ok(
    restatedFragments(noSpans).length > 0,
    "the detector cannot see a restatement written without code spans — the " +
      "span scan alone was blind to bold, prose and fenced-block restatement",
  );
});

test("the detector sees a flag-forms restatement, which hides inside its operand", () => {
  // The narrowest real shape, and the one every earlier version of this guard
  // missed. The axis table's Flag-forms row quotes `-o` and `--output` —
  // neither is a whole token of any corpus input (the token is
  // `--output=/tmp/x`), and `-o` is under the three-character floor. Rewritten
  // in bold it escapes the span scan too. DELETED_AXIS_TABLE did not catch this
  // on its own, because its OTHER rows carry code spans the span scan sees: a
  // fixture can pass for the wrong reason, so this row is asserted alone.
  const flagRow =
    "| **Flag forms** | the long **and** short form of every flag the code " +
    "names by hand (**-o** and **--output**) |";
  assert.equal(
    restatedSpans(flagRow).length,
    0,
    "precondition: this fixture deliberately contains no inline code spans",
  );
  assert.ok(
    restatedFragments(flagRow).length > 0,
    "the detector misses a flag-forms restatement — `--output` hides inside " +
      "the corpus token `--output=/tmp/x`, and `-o` is two characters",
  );
});

test("probe mode does not restate the corpus's inputs", () => {
  const spans = restatedSpans(source());
  assert.deepEqual(
    spans,
    [],
    `${PROMPT} quotes corpus inputs: ${spans.map((s2) => JSON.stringify(s2)).join(", ")}. ` +
      `Reference the corpus; do not copy pieces of it. If one of these is a ` +
      `genuine coincidence, add it to PROMPT_MAY_MENTION with a reason rather ` +
      `than weakening the detector.`,
  );
});

test("probe mode does not carry a corpus fragment outside a code span", () => {
  const hits = restatedFragments(source());
  assert.deepEqual(
    hits,
    [],
    `${PROMPT} carries corpus fragments: ${hits.map((h) => JSON.stringify(h)).join(", ")}. ` +
      `If one is a genuine coincidence, add it to PROMPT_MAY_MENTION with a ` +
      `reason rather than weakening the scan.`,
  );
});

test("probe mode does not restate a whole corpus input either", () => {
  const flatSource = flat(source());
  const restated = allCases()
    .filter((c) => c.input.length >= 3)
    .filter((c) => flatSource.includes(flat(c.input)));
  assert.deepEqual(
    restated.map((c) => c.id),
    [],
    `${PROMPT} carries corpus inputs verbatim: ${restated.map((c) => c.id).join(", ")}`,
  );
});

test("probe mode asserts the accept direction too, so an over-strict fix is caught", () => {
  assert.ok(
    has(source(), "legitimate inputs that must still be accepted"),
    `${PROMPT}: the legitimate-input direction is gone — a boundary that refuses everything ` +
      `would now read as a pass`,
  );
});

test("probe mode reports only what reproduced, and counts everything it ran", () => {
  assert.ok(
    has(source(), "Report only what reproduced"),
    `${PROMPT}: the reproduced-only rule is gone — unreproduced suspicions would enter the gate`,
  );
  assert.ok(
    has(source(), "A candidate that did not run is not a finding"),
    `${PROMPT}: the "did not run is not a finding" rule has been softened`,
  );
  assert.ok(
    has(source(), "The total is **`probes_executed:`**"),
    `${PROMPT}: the execution count is no longer required. Without it a filtered \`probes\` list ` +
      `is the only signal, and "probed and held" is indistinguishable from "probed nothing".`,
  );
});

// --- The read-only contract -----------------------------------------------------------------

test("the read-only contract survives, redefined as writes-nothing rather than does-not-execute", () => {
  // task.189: the agent writes nothing at all — /finalise runs the engine from its plan — but the
  // boundary is still executed. Restoring a bare "read-only agent" is what foreclosed execution.
  assert.ok(
    has(
      source(),
      "Read-only means you write nothing. It does not mean the boundary goes unexecuted.",
    ),
    `${PROMPT}: the read-only redefinition is gone. Restoring a bare "read-only agent" is what ` +
      `foreclosed execution and let the fourteen routes through`,
  );
  for (const clause of [
    "modify, stage, or commit any file tracked by the repository",
    "open a network connection",
    "create or modify any file, in the repository or in a temporary directory",
  ]) {
    assert.ok(
      has(source(), clause),
      `${PROMPT}: the read-only clause "${clause}" is missing — probe mode is only safe with all three`,
    );
  }
});

// --- Phase 3: return shape and the zero-probes guard -----------------------------------------

/**
 * Slice the fenced ```yaml block out and assert the return shape against THAT. Matching these keys
 * against the whole document would pass even if they were moved out of the return shape entirely.
 * Applied to every key set, not only the probe fields — a vacuity fix covering half the keys leaves
 * the other half exactly as vacuous as before.
 */
function yamlBlock() {
  const block = source().match(/```yaml\n([\s\S]*?)```/);
  assert.ok(block, `${PROMPT}: no fenced yaml output block found`);
  return block[1];
}

test("the returned YAML keeps the shape finalise/SKILL.md renders", () => {
  const yaml = yamlBlock();
  for (const key of [
    "security_review:",
    "story_type:",
    "checks:",
    "general:",
    "overall:",
    "summary:",
  ]) {
    assert.ok(
      yaml.includes(key),
      `${PROMPT}: the returned YAML block no longer carries "${key}" — skills/finalise/SKILL.md renders it`,
    );
  }
});

test("the returned YAML carries the probe fields, inside the fenced output block", () => {
  const yaml = yamlBlock();
  for (const field of [
    "boundary:",
    "probes_executed:",
    "probes:",
    "input:",
    "expected:",
    "actual:",
    "reproduced:",
  ]) {
    assert.ok(
      yaml.includes(field),
      `${PROMPT}: the returned YAML block no longer carries "${field}"`,
    );
  }
});

test("zero executed candidates on a boundary is a finding, not a pass", () => {
  assert.ok(
    has(
      source(),
      "Zero executed candidates on a boundary deliverable is a finding, not a pass",
    ),
    `${PROMPT}: the zero-probes guard is gone. Without it a probe mode that ran nothing reports ` +
      `success — the same self-certifying defect this prompt exists to catch`,
  );
  assert.ok(
    has(source(), "probe mode executed no candidates"),
    `${PROMPT}: the named FAIL check for an empty probe run is missing`,
  );
});

test("the zero-executed guard keys on the execution count, not on an empty probes list", () => {
  assert.ok(
    has(source(), "If `boundary: true` and `probes_executed: 0`"),
    `${PROMPT}: the guard no longer keys on probes_executed. Keying it on an empty \`probes\` ` +
      `condemns the one outcome everybody wants — a boundary probed thoroughly that held.`,
  );
  assert.ok(
    has(source(), "An empty `probes` is not by itself a failure"),
    `${PROMPT}: the clarification that an empty probes list can be the GOOD result is gone`,
  );
  assert.ok(
    has(source(), "What is never a pass is a boundary that executed nothing"),
    `${PROMPT}: the probe rule no longer names what actually cannot pass`,
  );
});

/**
 * obs #10 → task.189 (obs #218): /finalise dispatches this agent as a read-only Explore subagent,
 * which refuses to create the engine's sandbox and record — on task.201 a boundary that held (72
 * executed, 0 reproduced) came back as a zero-guard FAIL. obs #10 had the agent return the command
 * and /finalise run it when the record was absent; task.189 makes the split total: the agent RETURNS
 * a probe plan and never runs the engine, and /finalise Step 3b.1 ALWAYS runs it. Both halves are
 * asserted: a prompt that returns a plan nobody runs, or a skill that runs a plan no prompt returns,
 * is the same stuck FAIL.
 */
test("the agent plans the probe and /finalise always runs it (obs #10, task.189)", () => {
  const yaml = yamlBlock();
  assert.ok(
    yaml.includes("probe_plan:") &&
      yaml.includes("argv:") &&
      yaml.includes("cases:"),
    `${PROMPT}: the returned YAML block no longer carries probe_plan / argv / cases — a read-only ` +
      `agent has no other way to hand the probe run to /finalise`,
  );
  for (const gone of ["probe_command:", "probe_cases:"]) {
    assert.ok(
      !source().includes(gone),
      `${PROMPT}: "${gone}" is back — the agent must not run the engine or name its record`,
    );
  }
  // The use shape, in both spellings the runner refuses — and its own controls, so a regex that stops
  // seeing one spelling goes red here rather than passing the prompt vacuously (task.189 CR4-4).
  const RECORD_USE = /--record(?:\s+|=)["'<$\w./]/;
  for (const use of [
    "--record <STORY_DIR>/x.run.json",
    "--record=<STORY_DIR>/x.run.json",
  ]) {
    assert.ok(RECORD_USE.test(use), `the --record matcher misses: ${use}`);
  }
  assert.ok(
    !RECORD_USE.test("`--record`, `--repo-root`"),
    "the --record matcher fires on the flag's name alone",
  );
  // `--record` may be NAMED (the prompt lists it among the flags the runner owns — task.189 CR3-3);
  // it may never be USED with a path, which is the agent running the engine into a record.
  assert.ok(
    !RECORD_USE.test(source()),
    `${PROMPT}: "--record <path>" is back — the agent must not run the engine or name its record`,
  );
  assert.ok(
    has(source(), "`probe_plan:` is required whenever `boundary: true`"),
    `${PROMPT}: the probe rule no longer requires a plan on a boundary`,
  );

  const s = flat(skill());
  const at = s.indexOf("#### Step 3b.1: Run the security probe plan");
  assert.ok(
    at >= 0,
    "skills/finalise/SKILL.md: Step 3b.1 is gone — a read-only agent's plan then runs nowhere",
  );
  assert.ok(
    !s.includes("`/finalise` runs the probe itself"),
    "skills/finalise/SKILL.md: the obs #10 conditional fallback is back beside Step 3b.1 — two mechanisms for one run",
  );
  // Step 8a.4's re-run is the plan's re-run: the agent records no command (task.189 CR-1).
  assert.ok(
    !s.includes("engine command the agent recorded"),
    "skills/finalise/SKILL.md: Step 8a re-runs a command the security agent no longer records",
  );
  assert.ok(
    s.includes(
      "Step 3b.1's block, re-run backgrounded exactly as Step 3b.1 item 2 runs it",
    ),
    "skills/finalise/SKILL.md: Step 8a.4 no longer re-runs the saved probe plan",
  );
  // The whole of Step 3b.1 — to the next heading, not a fixed window it can outgrow.
  const block = s.slice(at, s.indexOf("#### Step 3c", at));
  for (const [needle, why] of [
    ["probe_plan", "the step must run the plan the agent returned"],
    [
      "security-probe-plan.mjs",
      "the step must run the plan through the runner, not by hand",
    ],
    [
      "--repo-root",
      "the engine's containment root must be the consumer's tree",
    ],
    [
      "totals.executed",
      "the count must come from the record, never be composed",
    ],
    [
      "Before Step 3c",
      "the run must land before aggregation reads SECURITY_RESULT",
    ],
    [
      "no `severity`",
      "a rebuilt probe must not be graded low by the orchestrator",
    ],
    [
      "a `severity` per probe `key`",
      "a reproduced probe must be graded by its unique key, or Step 8a's low path never opens or opens on the wrong probe (task.189 CR2-1)",
    ],
    [
      "still takes the zero-guard",
      "a zero from the orchestrator's own run is still a finding",
    ],
    [
      "Refusals are not executions",
      "an entry the engine refused must not be counted",
    ],
    [
      "probe escaped its sandbox",
      "an engine escape must reach the DoD as a FAIL, whatever the verdict (task.189 CR-2)",
    ],
    [
      "record-unreadable",
      "an unfoldable record must not read as zero executed (task.189 CR-4)",
    ],

    [
      "corrected **whole** plan",
      "a corrected-plan re-run must carry every entry, or it drops the first run's probes (task.189 CR2-2)",
    ],
  ]) {
    assert.ok(
      block.includes(needle),
      `skills/finalise/SKILL.md: Step 3b.1 no longer says "${needle}" — ${why}`,
    );
  }
});

// --- The consumer ---------------------------------------------------------------------------

test("skills/finalise/SKILL.md renders probe results in the Security section", () => {
  assert.ok(
    has(skill(), "### Probe Results"),
    "skills/finalise/SKILL.md: the Probe Results sub-block is missing from the Security append",
  );
  // Anchor `probes` — it is a strict prefix of `probes_executed`, so the bare form still passes
  // if `probes` itself is dropped from the render and only the count survives.
  for (const marker of [
    "security_result.probes where",
    "security_result.probes_executed",
    "Candidates executed:",
    "reproduced:",
  ]) {
    assert.ok(
      has(skill(), marker),
      `skills/finalise/SKILL.md: the probe render no longer references "${marker}"`,
    );
  }
});

test("the probe render branches on boundary, not on list emptiness", () => {
  assert.ok(
    has(skill(), "{else if security_result.boundary == false:}"),
    "skills/finalise/SKILL.md: the probe render must branch on `boundary`, and `false` must be its " +
      "own branch. Branching on an empty `probes` reports a boundary that held and one that was " +
      "never probed identically.",
  );
  assert.ok(
    has(skill(), "**Candidates executed:** {security_result.probes_executed"),
    "skills/finalise/SKILL.md: the candidate count must render `probes_executed`, not the length " +
      "of the filtered `probes` list",
  );
  assert.ok(
    has(skill(), "The boundary held"),
    "skills/finalise/SKILL.md: the probed-and-held case has no render branch of its own, so the " +
      "good outcome is reported as though probe mode never ran",
  );
  assert.ok(
    has(skill(), "Probe mode executed no candidates"),
    "skills/finalise/SKILL.md: the zero-executed case has no render branch of its own",
  );
});

test("an absent boundary renders as unverified, never as 'not a boundary'", () => {
  assert.ok(
    has(
      skill(),
      '{if security_result.boundary is absent, or is neither a boolean nor "internal":}',
    ),
    "skills/finalise/SKILL.md: a missing `boundary` falls into the `false` branch, so an agent that " +
      "never answered the question is reported as having answered 'not a boundary'. That moves the " +
      "conflation up a level rather than removing it.",
  );
  assert.ok(
    has(skill(), "reported no boundary decision"),
    "skills/finalise/SKILL.md: the unverified case has no render branch of its own",
  );
  assert.ok(
    has(source(), "A missing `boundary` is not `false`"),
    `${PROMPT}: the prompt no longer states that omitting boundary is not a way to answer it`,
  );
});

test("task.131: boundary: internal renders as an explicit skip, and without internal_reason as a FAIL", () => {
  assert.ok(
    has(skill(), '{else if security_result.boundary == "internal":}'),
    "skills/finalise/SKILL.md: `boundary: internal` has no render branch of its own — it falls into " +
      "the unverified branch, or worse the zero-guard, which is the task.124 FAIL it exists to replace",
  );
  assert.ok(
    has(skill(), "{if Step 3c's internal-boundary.js check did not exit 0:}"),
    "skills/finalise/SKILL.md: an `internal` with no reason must render as a FAIL, not as a skip",
  );
  assert.ok(has(skill(), "Internal artefact recorded without a valid reason"));
  assert.ok(has(skill(), "Internal artefact — not probeable by the engine"));
  // The internal branch must sit BEFORE the bare {else:} that opens the
  // boundary: true render — otherwise the zero-guard fires on an internal.
  const block = skill();
  const internalAt = block.indexOf(
    '{else if security_result.boundary == "internal":}',
  );
  const zeroAt = block.indexOf(
    "{if security_result.probes_executed is absent or == 0:}",
  );
  assert.ok(internalAt !== -1 && zeroAt !== -1 && internalAt < zeroAt);
  assert.ok(
    has(source(), "boundary: true | false | internal"),
    `${PROMPT}: the output schema does not offer \`internal\``,
  );
  assert.ok(
    has(source(), "A `boundary: internal` with no `internal_reason` is a FAIL"),
    `${PROMPT}: the prompt no longer states that internal needs a reason`,
  );
  assert.ok(
    has(source(), "named `internal boundary recorded without a reason`"),
    `${PROMPT}: an internal with no reason names no FAIL check — the agent's overall can still read PASS`,
  );
  // BUG-3: the precondition is checked where it can be — the reason names
  // its entry, and a disqualified entry (a sink models it) forces FAIL.
  assert.ok(
    has(skill(), "begins with the entry as `path#export`"),
    "skills/finalise/SKILL.md Step 3c: an internal whose reason names no entry must force FAIL",
  );
  // task.374: the three conditions are run by one engine, shared with the QA
  // read-back, not judged by eye.
  assert.ok(
    has(skill(), "internal-boundary.js check"),
    "skills/finalise/SKILL.md Step 3c: the override must run internal-boundary.js",
  );
  assert.ok(
    has(skill(), "Entries disqualified from `internal`"),
    "skills/finalise/SKILL.md Step 3c: the override must check the reason's entry against the disqualified table",
  );
  // The row must END after its second cell: a paragraph joined onto it
  // renders as an extra cell (task.131 QA cycle 3, CR-3).
  assert.ok(
    /^\| `report-lint\.js#lintReport` \| `markdown-structure` \|$/m.test(
      source(),
    ),
    `${PROMPT}: lintReport must be listed as disqualified from internal — a sink models it`,
  );
  // BUG-7: how an entry matches a row is stated in both places.
  assert.ok(
    has(
      source(),
      "matches a row when its path holds the row's file name and the text after",
    ),
    `${PROMPT}: the disqualified-entries table states no matching rule — a full path would not match a basename row`,
  );
  assert.ok(has(skill(), "matched when the path holds a listed file's name"));
  // QA-6: the prompt asks for the FAIL check on every shape Step 3c forces.
  assert.ok(
    has(source(), "the same three shapes `/finalise` Step 3c forces to FAIL"),
  );
  // QA-4: Step 3c and the Step 3d render must agree on an empty reason.
  assert.ok(has(skill(), "not whitespace-only"));
  // The render follows the check's exit status, and an absent reason reaches the
  // check as an empty file, so the two cannot disagree (task.374).
  assert.ok(has(skill(), "(an empty file when it is absent)"));
  assert.ok(has(skill(), "Step 6 renders by this exit status"));
  assert.ok(
    has(skill(), "forces `SEC_OVERALL = FAIL`"),
    "skills/finalise/SKILL.md Step 3c: a reason-less internal must force SEC_OVERALL — Step 6 decides " +
      "on SEC_OVERALL, and the rendered ❌ line alone cannot fail the DoD (TASK-131-BUG-2)",
  );
  assert.ok(
    has(source(), "The guard applies to `boundary: true` only"),
    `${PROMPT}: the zero-guard no longer says which boundary value it keys on`,
  );
});

test("task.131: every canonical source that renders or states the boundary schema names `internal`", () => {
  // Keyed on COMPOUND literals, never bare `boundary:` — that matches 16 files,
  // most of them prose about some other boundary (loop-supervisor, the
  // PreCompact hook's "Last step boundary:", report fixtures), so a test keyed
  // on it would be red at the wrong sites (review-task check 13).
  // The third key is the qa-task/qa-story Step 3b sentence, which states the
  // decision without the schema literal (task.131 QA cycle 1, CR-4).
  const KEYS = [
    "boundary: true | false",
    "security_result.boundary",
    "`boundary: false` is the common case",
    "the boundary decision: `boundary: true`",
  ];
  // skills/<d>/assets/ too: the bug-mode DoD template states the decision
  // there, and a root list without it missed the site (task.131 QA cycle 2).
  const roots = [
    join(repoRoot, "shared", "resources"),
    ...readdirSync(join(repoRoot, "skills")).flatMap((d) => [
      join(repoRoot, "skills", d),
      join(repoRoot, "skills", d, "assets"),
    ]),
  ];
  const hits = [];
  for (const dir of roots) {
    if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".md")) continue;
      const text = readFileSync(join(dir, f), "utf-8");
      if (KEYS.some((k) => text.includes(k))) hits.push([join(dir, f), text]);
    }
  }
  // Floor 5: the prompt, finalise, qa-task, qa-story and the bug-mode DoD
  // template. Fewer means a key stopped matching a site, which reads exactly
  // like a clean population.
  assert.ok(
    hits.length >= 5,
    `population floor: found ${hits.map(([p]) => p).join(", ")}`,
  );
  for (const [path, text] of hits) {
    // A COMPOUND literal: bare "internal" was already in finalise/SKILL.md on
    // develop ("internally"), so that half of the check passed vacuously.
    assert.ok(
      text.includes("boundary: internal") ||
        text.includes("true | false | internal"),
      `${path} states or renders the boundary schema and never names \`internal\``,
    );
  }
});

test("an absent probes_executed counts as zero, not as a pass", () => {
  assert.ok(
    has(skill(), "{if security_result.probes_executed is absent or == 0:}"),
    "skills/finalise/SKILL.md: `probes_executed` absent under `boundary: true` falls through to the " +
      "held branch, granting the good verdict to an agent that reported a boundary and omitted the " +
      "count — the zero-executed guard reachable by omission instead of by a zero.",
  );
  assert.ok(
    has(
      source(),
      "missing `probes_executed` under `boundary: true` counts as **zero**",
    ),
    `${PROMPT}: the prompt no longer states that an absent probes_executed counts as zero`,
  );
});

test("the held branch keys on no probe having reproduced, not on an empty list", () => {
  assert.ok(
    has(
      skill(),
      "{if any probe in security_result.probes has reproduced == true:}",
    ),
    "skills/finalise/SKILL.md: the held branch keys on list emptiness while the findings branch " +
      "filters on `reproduced`, so a `reproduced: false` entry makes the list non-empty and " +
      "suppresses the verdict line entirely — header, no bullets, no verdict.",
  );
});

/**
 * Hold the EXCLUSIVITY, not the substrings.
 *
 * The three branch tests above assert that each marker is present. Presence is not the property that
 * matters: an earlier revision had the zero-executed callout and the held verdict as two independent
 * `{if}` blocks, so `probes_executed: 0` with nothing reproduced rendered BOTH "❌ executed no
 * candidates" AND "✅ the boundary held" — and every presence assertion passed green. A test whose
 * failure message claims to protect the verdict line has to be able to see that state.
 *
 * So parse the block's control tokens in order and assert the shape.
 */
function probeRenderTokens() {
  const text = skill();
  const start = text.indexOf("### Probe Results");
  assert.ok(
    start !== -1,
    "skills/finalise/SKILL.md: the Probe Results block is gone",
  );
  // Anchor the end AFTER the start — `**Agent summary:**` also appears in earlier append blocks,
  // and slicing to the first occurrence yields an empty string that silently passes every token
  // check below.
  const end = text.indexOf("**Agent summary:**", start);
  assert.ok(
    end !== -1,
    "skills/finalise/SKILL.md: no agent-summary line after the Probe Results block",
  );
  // Strip HTML comments before tokenising: the block carries a note that mentions `{if}` in prose,
  // and counting that as markup makes the balance check report a phantom imbalance.
  const block = text.slice(start, end).replace(/<!--[\s\S]*?-->/g, "");
  assert.ok(
    block.length > 0,
    "skills/finalise/SKILL.md: Probe Results block is empty",
  );
  return {
    block,
    tokens:
      block.match(/\{(?:if|else if|else|endif|for each|endfor)[^}]*\}/g) ?? [],
  };
}

test("the two verdict lines are an if/else-if pair, so they cannot both render", () => {
  const { block, tokens } = probeRenderTokens();

  const zeroIdx = tokens.findIndex((t) =>
    t.includes("probes_executed is absent or == 0"),
  );
  assert.ok(
    zeroIdx !== -1,
    "skills/finalise/SKILL.md: the zero-executed test is gone",
  );

  const heldToken = tokens[zeroIdx + 1];
  assert.ok(
    heldToken !== undefined && heldToken.startsWith("{else if"),
    `skills/finalise/SKILL.md: the token after the zero-executed test is ${heldToken} — the held ` +
      `verdict must be an \`{else if}\` continuation of it. As two independent \`{if}\` blocks, ` +
      `\`probes_executed: 0\` with nothing reproduced renders BOTH "executed no candidates" and ` +
      `"the boundary held" — claiming every candidate passed when none ran.`,
  );
  assert.ok(
    heldToken.includes("no probe") && heldToken.includes("reproduced"),
    `skills/finalise/SKILL.md: the held verdict's condition is ${heldToken} — it must test that no ` +
      `probe reproduced`,
  );

  // The ✅ line must sit between that {else if} and the {endif} that closes the pair.
  const heldAt = block.indexOf("The boundary held");
  const elseIfAt = block.indexOf(heldToken);
  assert.ok(
    elseIfAt !== -1 && heldAt > elseIfAt,
    "skills/finalise/SKILL.md: the ✅ held line must be emitted inside the else-if arm",
  );
  // Count, don't just locate. `indexOf` finds the first occurrence, so a SECOND independent
  // `{if …:} ✅ The boundary held {endif}` appended after the pair would leave every ordering
  // assertion satisfied and the {if}/{endif} count balanced, while restoring exactly the double
  // render this test exists to prevent.
  for (const verdict of [
    "The boundary held",
    "Probe mode executed no candidates",
  ]) {
    const occurrences = block.split(verdict).length - 1;
    assert.equal(
      occurrences,
      1,
      `skills/finalise/SKILL.md: "${verdict}" appears ${occurrences} times in the Probe Results ` +
        `block. A duplicate outside the if/else-if pair re-introduces the double render while ` +
        `satisfying every ordering check.`,
    );
  }

  const zeroAt = block.indexOf("Probe mode executed no candidates");
  assert.ok(
    zeroAt !== -1 && zeroAt < elseIfAt,
    "skills/finalise/SKILL.md: the ❌ zero-executed line must precede the else-if that guards the ✅ line",
  );
});

test("the probe render's control tokens balance", () => {
  const { tokens } = probeRenderTokens();
  const opens = tokens.filter((t) => t.startsWith("{if")).length;
  const closes = tokens.filter((t) => t === "{endif}").length;
  assert.equal(
    opens,
    closes,
    `skills/finalise/SKILL.md: ${opens} {if} vs ${closes} {endif} in the Probe Results block — an ` +
      `unbalanced template is read literally by the agent that renders it`,
  );
  const fors = tokens.filter((t) => t.startsWith("{for each")).length;
  const endfors = tokens.filter((t) => t === "{endfor}").length;
  assert.equal(
    fors,
    endfors,
    `skills/finalise/SKILL.md: ${fors} {for each} vs ${endfors} {endfor}`,
  );
});

test("the probe render prints what the run could not observe, only when the plan reported limits, and never inside the zero-executed branch", () => {
  // task.300: a clean count describes the observable sink only, so the Probe Results block
  // carries the limits beside it. The line must be guarded by its own {if}, so an absent
  // list renders nothing, and must follow the candidates-executed line it qualifies.
  const { block } = probeRenderTokens();
  const guardAt = block.indexOf(
    "{if security_result.observation_limits is non-empty:}",
  );
  assert.ok(
    guardAt !== -1,
    "skills/finalise/SKILL.md: the observation_limits guard is missing from the Probe Results block",
  );
  const lineAt = block.indexOf("**Not observed by this run:**", guardAt);
  const endAt = block.indexOf("{endif}", guardAt);
  assert.ok(
    lineAt !== -1 && lineAt < endAt,
    "skills/finalise/SKILL.md: the `Not observed by this run` line must sit inside its own {if observation_limits} guard",
  );
  const executedAt = block.indexOf("**Candidates executed:**");
  assert.ok(
    executedAt !== -1 && executedAt < guardAt,
    "skills/finalise/SKILL.md: the limits line must follow the Candidates executed line it qualifies",
  );
  const zeroAt = block.indexOf("❌");
  const elseIfAt = block.indexOf("{else if");
  assert.ok(
    zeroAt === -1 || elseIfAt === -1 || guardAt > elseIfAt || guardAt < zeroAt,
    "skills/finalise/SKILL.md: the limits line must not sit inside the zero-executed branch",
  );
  // The source of the sentences is the plan's output, copied by Step 3b.1.
  assert.match(
    skill(),
    /SECURITY_RESULT\.observation_limits/,
    "skills/finalise/SKILL.md: Step 3b.1 no longer copies observation_limits from the plan output",
  );
});

test("the probe render sits inside the Security section, before the agent summary", () => {
  const probeAt = skill().indexOf("### Probe Results");
  const generalAt = skill().indexOf("### General Security");
  const summaryAt = skill().indexOf(
    "**Agent summary:** {security_result.summary}",
  );
  assert.ok(
    generalAt !== -1 && probeAt !== -1 && summaryAt !== -1,
    "security render anchors missing",
  );
  assert.ok(
    generalAt < probeAt && probeAt < summaryAt,
    "skills/finalise/SKILL.md: Probe Results must render after General Security and before the agent summary",
  );
});

// --- Bundling -------------------------------------------------------------------------------

test("finalise bundles the security prompt under references/", () => {
  assert.ok(
    existsSync(bundledPath),
    `run \`npm run bundle\` — skills/finalise/references/${PROMPT} is missing`,
  );
});

/**
 * Every shared resource the prompt drags into skills/finalise/references/.
 *
 * `bundle_skill.py` walks shared refs TRANSITIVELY, so this is not just the
 * prompt: the prompt references the corpus doc, the corpus doc references its
 * `.mjs` peer and `mutation-proving.md`, and all four ship. Listing only the
 * prompt is how a stale corpus reaches the agent — the exact drift the corpus
 * exists to prevent, reintroduced one directory over.
 */
const bundledDir = join(repoRoot, "skills", "finalise", "references");
const BUNDLED_REFS = readdirSync(bundledDir).filter(
  (f) =>
    // Files only. Both consumers below `readFileSync` every entry, so a
    // directory here throws EISDIR and the parity test reports staleness for
    // something that is not stale. `shared/resources/tests/` is a directory the
    // bundler could plausibly emit a peer for one day.
    statSync(join(bundledDir, f)).isFile() &&
    existsSync(join(repoRoot, "shared", "resources", f)),
);

/**
 * The rewrite can CORRUPT a path as easily as it can fix one, and a freshness
 * check cannot see it: `bundle --check` asks whether the copy is what the
 * bundler would write, so a source and a bundled copy that differ only by a
 * faithfully-applied but wrong rewrite compare equal.
 *
 * Found the hard way during task.79's own qa-fix cycle. A fix for an
 * unresolvable import wrote `join(repoRoot, "shared/resources/…")` into the
 * prompt; the bundler rewrote it to `join(repoRoot, "references/…")`, which
 * resolves to nothing — so the "fix" shipped a *different* broken import to the
 * only copy an agent reads. `repoRoot` + `references/` is never a real path,
 * which makes the corruption exactly detectable.
 */
test("no bundled reference builds a repo-root path out of the rewritten directory", () => {
  for (const ref of BUNDLED_REFS) {
    const bun = join(repoRoot, "skills", "finalise", "references", ref);
    if (!existsSync(bun)) continue;
    const text = readFileSync(bun, "utf-8");
    const bad = [...text.matchAll(/repoRoot[^\n]{0,40}["'`]references\//g)].map(
      (m) => m[0],
    );
    assert.deepEqual(
      bad,
      [],
      `skills/finalise/references/${ref} builds a path from repoRoot + ` +
        `"references/", which does not exist. The source almost certainly says ` +
        `"shared/resources/..." inside a code example, and the bundler rewrote ` +
        `it. Write the example so it does not carry a rewritable path — e.g. ` +
        `try both directory names at runtime.`,
    );
  }
});

test("every transitively-bundled reference is in sync with its source", () => {
  // Freshness as the BUNDLER defines it, not marker presence and not a
  // test-local byte comparison. The first version of this test checked that
  // five strings survived into the bundled copy, which a stale copy passes
  // trivially — it passed on an edited-but-unbundled prompt during task.79's
  // own development. The second undid the `shared/resources/` → `references/`
  // rewrite by hand and compared bytes, which stopped being a faithful inverse
  // when task.108 taught the bundler to re-relativise every other prose link.
  // `bundle_skill.py --check` is the one definition of "in sync"; asking it is
  // what keeps this test from drifting the next time the rewrite grows.
  // `npm run ci:fast` never runs the bundler's WRITE path, so nothing else
  // here would catch a stale copy.
  const { ok, problems, stdout } = bundleCheck(
    join(repoRoot, "skills", "finalise"),
  );
  for (const ref of BUNDLED_REFS) {
    const src = join(repoRoot, "shared", "resources", ref);
    const bun = join(repoRoot, "skills", "finalise", "references", ref);
    assert.ok(existsSync(src), `missing source shared/resources/${ref}`);
    assert.ok(
      existsSync(bun),
      `skills/finalise/references/${ref} is missing — the prompt pulls it in ` +
        `transitively. Run \`npm run bundle\` and commit the result.`,
    );
    assert.ok(
      !problems.has(ref),
      `skills/finalise/references/${ref} is ${problems.get(ref)} — it differs ` +
        `from shared/resources/${ref}. Run \`npm run bundle\` and commit it. An ` +
        `agent reads the bundled copy, so a stale one is a wrong answer ` +
        `delivered confidently.`,
    );
  }
  assert.ok(
    ok,
    `bundle_skill.py --check skills/finalise reported problems outside the ` +
      `prompt's own references:\n${stdout}`,
  );
});

// ── the AC prompt's re-run scope (task 242) ─────────────────────────────────
//
// A re-run judges a fixed scope: /finalise computes it at Step 3a, hands it to
// agent 1 as <RERUN_SCOPE>, and enforces it on the answer at Step 3c. These
// pins hold the four places that wiring lives, and the Step 3 heading two
// other skills link to by anchor.

const AC_PROMPT = "finalise-dod-ac-prompt.md";
const acSource = () =>
  readFileSync(join(repoRoot, "shared", "resources", AC_PROMPT), "utf-8");
const STEP3_HEADING = "### Step 3: Check each acceptance criterion";

test("AC prompt: a Step 0 before Step 3 reads <RERUN_SCOPE>", () => {
  const text = acSource();
  const step0 = text.indexOf("### Step 0: Read the re-run scope");
  const step3 = text.indexOf(`\n${STEP3_HEADING}\n`);
  assert.ok(
    step0 !== -1,
    "the AC prompt has no `### Step 0: Read the re-run scope` section",
  );
  assert.ok(step3 !== -1, "the AC prompt's Step 3 heading is gone or changed");
  assert.ok(step0 < step3, "Step 0 must come before Step 3");
  const section = text.slice(step0, text.indexOf("\n### Step 1:", step0));
  assert.ok(
    section.includes("<RERUN_SCOPE>"),
    "Step 0 does not carry the <RERUN_SCOPE> placeholder",
  );
  assert.ok(
    has(section, "mode: full"),
    "Step 0 does not say what a full scope means",
  );
  assert.ok(
    has(section, "advisories"),
    "Step 0 does not route out-of-scope findings to advisories",
  );
  assert.ok(
    has(text, "advisories:"),
    "the output schema has no advisories list",
  );
  assert.ok(
    /^\s+members:/m.test(text),
    "the output schema has no members list",
  );
});

test("AC prompt: the Step 3 heading is byte-identical in the source and every bundled copy", () => {
  // review-task and review-story link to #step-3-check-each-acceptance-criterion.
  for (const rel of [
    ["shared", "resources", AC_PROMPT],
    ["skills", "finalise", "references", AC_PROMPT],
    ["skills", "review-task", "references", AC_PROMPT],
    ["skills", "review-story", "references", AC_PROMPT],
  ]) {
    const text = readFileSync(join(repoRoot, ...rel), "utf-8");
    assert.ok(
      text.split("\n").includes(STEP3_HEADING),
      `${rel.join("/")} does not carry \`${STEP3_HEADING}\` as a line`,
    );
    assert.ok(
      text.includes("### Step 0: Read the re-run scope"),
      `${rel.join("/")} is stale — run \`npm run bundle\``,
    );
  }
});

test("/finalise: Step 3a runs scope, the dispatch row passes <RERUN_SCOPE>, Step 3c runs merge and writes the record", () => {
  const text = skill();
  const row = text
    .split("\n")
    .find((l) => l.startsWith("| 1. AC traceability"));
  assert.ok(
    row && row.includes("<RERUN_SCOPE>"),
    "dispatch table row 1 does not substitute <RERUN_SCOPE>",
  );
  const s3a = text.slice(
    text.indexOf("#### Step 3a:"),
    text.indexOf("#### Step 3b:"),
  );
  assert.match(
    s3a,
    /finalise-rerun-scope\.js scope\b/,
    "Step 3a does not run the scope command",
  );
  assert.match(
    s3a,
    /newest_numbered "\{document-directory\}" dod -name "\$\{STEM\}\.dod\.\*\.ac\.json"/,
    "Step 3a does not resolve the newest prior AC record",
  );
  const s3c = text.slice(
    text.indexOf("#### Step 3c:"),
    text.indexOf("#### Step 3d:"),
  );
  assert.match(
    s3c,
    /finalise-rerun-scope\.js merge\b/,
    "Step 3c does not run the merge command",
  );
  assert.match(
    s3c,
    /--record-out "\$AC_RECORD"/,
    "Step 3c does not write the AC record",
  );
  assert.ok(
    s3c.includes(
      'AC_RECORD="{document-directory}/${STEM}.dod.${DOD_N}.ac.json"',
    ),
    "Step 3c's record path is not ${STEM}.dod.${DOD_N}.ac.json",
  );
});

test("/finalise: the DoD Step 2 block carries the re-run scope line and the advisory list", () => {
  const text = skill();
  const s3d = text.slice(
    text.indexOf("#### Step 3d:"),
    text.indexOf("**Append 2"),
  );
  assert.ok(
    s3d.includes("{RERUN_SCOPE_LINE"),
    "the Step 2 block does not render the re-run scope line",
  );
  assert.ok(
    s3d.includes("**Re-run scope:**"),
    "the Step 2 block does not show the scope line's shape",
  );
  assert.ok(
    s3d.includes("### Advisory (not a gap)"),
    "the Step 2 block has no `### Advisory (not a gap)` list",
  );
  assert.ok(
    s3d.includes("ac_result.advisories"),
    "the advisory list does not read ac_result.advisories",
  );
  // The line the template shows is the line the engine prints.
  const require = createRequire(import.meta.url);
  const eng = require(
    join(repoRoot, "shared", "resources", "finalise-rerun-scope.js"),
  );
  const line = eng.merge(
    {
      mode: "full",
      reason: "no-prior-record",
      head: "h",
      criteria: [],
      rejudge: [],
      carry: [],
    },
    "ac_traceability:\n  acs: []\n",
    {},
    { tracked: () => [] },
  ).scope_line;
  assert.ok(
    line.startsWith("**Re-run scope:** full (no-prior-record) — "),
    `the engine's scope line changed shape: ${line}`,
  );
});

// --- task 257: every DoD agent grades a FAIL --------------------------------------------------
//
// /finalise Step 8a's fix-and-recheck path is reachable only for a FAIL graded `low`, and a FAIL
// with no `severity` is read as not low and halts. The security prompt always carried the field;
// the AC, docs, compliance and fix-evidence prompts did not, so an acceptance-criteria finding
// could never take the path (obs #131). The grading rule is stated once per prompt, and this test
// holds that each of the four still emits the field, defines all three grades and says what an
// ungraded FAIL means.

const GRADED_PROMPTS = [
  "finalise-dod-ac-prompt.md",
  "finalise-dod-docs-prompt.md",
  "finalise-dod-compliance-prompt.md",
  "finalise-dod-fix-evidence-prompt.md",
];

for (const name of GRADED_PROMPTS) {
  test(`${name}: every FAIL entry is graded — the field, the three grades, and the fail-closed clause`, () => {
    const text = readFileSync(
      join(repoRoot, "shared", "resources", name),
      "utf-8",
    );
    assert.match(
      text,
      /severity: low \| medium \| high/,
      `${name}: the output YAML no longer carries a severity field`,
    );
    const rule = text.match(/\*\*Severity rule\*\*:[^\n]*(?:\n(?!\n)[^\n]*)*/);
    assert.ok(rule, `${name}: the Severity rule paragraph is gone`);
    for (const grade of ["`low`", "`medium`", "`high`"]) {
      assert.ok(
        rule[0].includes(grade),
        `${name}: the Severity rule no longer defines ${grade}`,
      );
    }
    assert.ok(
      has(rule[0], "More than one failed"),
      `${name}: the rule no longer says that several failures are not low`,
    );
    assert.ok(
      has(rule[0], "A FAIL with no `severity` is read as not low and halts"),
      `${name}: the rule no longer says an ungraded FAIL halts — leaving it off would read as lenient`,
    );
  });
}

test("every entry shape in the four graded prompts names severity beside its status (task 257)", () => {
  // Count entries that carry a PASS|FAIL status line against severity lines: a new check added
  // without a grade would otherwise be the one FAIL that can never take the bounded path.
  for (const name of GRADED_PROMPTS) {
    const text = readFileSync(
      join(repoRoot, "shared", "resources", name),
      "utf-8",
    );
    const yaml = text.match(/```yaml\n([\s\S]*?)```/);
    assert.ok(yaml, `${name}: no yaml block`);
    const lines = yaml[1].split("\n");
    for (let i = 0; i < lines.length; i += 1) {
      if (
        !/^\s+status: (PASS \| FAIL|PASS \| FAIL \| (NOT_APPLICABLE|DEFERRED-CI))\b/.test(
          lines[i],
        )
      )
        continue;
      // acs[].members carry a PASS | FAIL status of their own: a member is graded through its
      // criterion, so it is the one entry shape that carries no severity line.
      if (/^\s{10,}status:/.test(lines[i])) continue;
      assert.match(
        lines[i + 1] ?? "",
        /severity: low \| medium \| high/,
        `${name}: the entry at yaml line ${i + 1} has a status but no severity line after it`,
      );
    }
  }
});

// --- Task 321: the change the agents read ----------------------------------------------------
//
// Step 3a now writes the patch to <DIFF_FILE> WITHOUT bundled copies, and every changed path to
// <DIFF_FILE>.names. An empty diff used to pass a criterion over a set (no members, none unmapped).
// Each assertion names the rule it holds; the prose may rewrap freely (`has` collapses whitespace).

const DIFF_PROMPTS = {
  "finalise-dod-ac-prompt.md": null,
  "finalise-dod-docs-prompt.md": null,
  "finalise-dod-fix-evidence-prompt.md": null,
};
const diffPrompt = (name) =>
  (DIFF_PROMPTS[name] ??= readFileSync(
    join(repoRoot, "shared", "resources", name),
    "utf-8",
  ));
const NAMES_READ = "tr '\\0' '\\n' < <DIFF_FILE>.names";
const UNREADABLE = '`FAIL` with the note "the change could not be read"';

test("task 321: each diff-reading prompt reads paths from the names list and fails on an empty one", () => {
  for (const name of Object.keys(DIFF_PROMPTS)) {
    const text = diffPrompt(name);
    assert.ok(
      has(text, NAMES_READ),
      `${name}: paths are not read from <DIFF_FILE>.names`,
    );
    assert.ok(
      has(text, UNREADABLE),
      `${name}: an empty change is not FAIL "the change could not be read"`,
    );
    assert.doesNotMatch(
      text,
      /NEEDS_MANUAL_REVIEW/,
      `${name}: a status token its contract does not have`,
    );
    assert.doesNotMatch(
      text,
      /grep '\^diff --git' <DIFF_FILE>/,
      `${name}: the patch is read for paths, and it no longer holds the bundled copies`,
    );
  }
});

test("task 321: the AC quantifier rule takes members from the names list and fails a set over an empty one", () => {
  const ac = diffPrompt("finalise-dod-ac-prompt.md");
  assert.ok(
    has(ac, "List the members from `<DIFF_FILE>.names`"),
    "members are not listed from the names list",
  );
  assert.ok(
    has(
      ac,
      "When the names list is empty or missing, a criterion over a set is `FAIL`",
    ),
    "an empty names list does not fail a criterion over a set",
  );
});

test("task 321: fix-evidence check 5 reads the bundled copies from the names list", () => {
  const fe = diffPrompt("finalise-dod-fix-evidence-prompt.md");
  const check5 = fe.slice(
    fe.indexOf("5. **Bundled copies match the source.**"),
  );
  assert.ok(
    check5.length > 0 && fe.includes("5. **Bundled copies match the source.**"),
    "check 5 not found",
  );
  assert.ok(
    has(
      check5.slice(0, 400),
      "read them from `<DIFF_FILE>.names`, not `<DIFF_FILE>`",
    ),
    "check 5 reads the copies from the patch, which leaves them out",
  );
});

// Step 3e's cleanup is held by execution, not by its text: finalise-diff.test.mjs runs Step 3a and
// then the Step 3e block in separate shells (QA T321-CR-101 — the old text passed while the block
// ran `rm -f "" ".names"`).
test("task 321: Step 3a reads the change through finalise-diff.sh", () => {
  const s = skill();
  assert.match(s, /references\/finalise-diff\.sh "\$\{DIFF_ARGS\[@\]\}"/);
  assert.doesNotMatch(
    s,
    /git diff HEAD~1 HEAD/,
    "a block still falls back to the last commit",
  );
});

// QA T321-CR-201: a prompt that decides on Step 3a's `**PR diff:**` line must be GIVEN it. The
// prompts read "Step 3a's `**PR diff:**` line" for a cycle while no dispatch row passed it and the
// running summary that holds it was written after the agents returned. The rule holds for every
// `<DIFF_*>` placeholder in every DoD prompt, read from the dispatch table rather than listed here.
function dispatchRows(s) {
  const rows = {};
  for (const line of s.split("\n")) {
    const m = line.match(
      /^\| \d\. [^|]+\| `references\/(finalise-dod-[a-z-]+-prompt\.md)`\s*\|(.*)\|\s*$/,
    );
    if (m) rows[m[1]] = m[2];
  }
  const bug = s
    .split("\n")
    .find((l) => l.startsWith("**Bug mode (`fix-evidence`):**"));
  if (bug)
    rows["finalise-dod-fix-evidence-prompt.md"] = bug.slice(
      0,
      bug.indexOf("It checks"),
    );
  return rows;
}

test("task 321: every <DIFF_*> placeholder a DoD prompt reads is passed by its dispatch row", () => {
  const rows = dispatchRows(skill());
  const prompts = readdirSync(join(repoRoot, "shared", "resources")).filter(
    (f) => /^finalise-dod-[a-z-]+-prompt\.md$/.test(f),
  );
  let checked = 0;
  for (const p of prompts) {
    const used = [...new Set(diffPrompt(p).match(/<DIFF_[A-Z_]+>/g) ?? [])];
    if (used.length === 0) continue;
    assert.ok(rows[p], `${p} reads ${used} but has no dispatch row`);
    for (const ph of used) {
      assert.ok(
        rows[p].includes(ph),
        `${p} reads ${ph}, which its dispatch row does not pass`,
      );
      checked++;
    }
  }
  // <DIFF_FILE> alone is read by the AC, docs and fix-evidence prompts: fewer means the row parser
  // or the prompt scan read nothing.
  assert.ok(
    checked >= 3,
    `only ${checked} placeholder uses checked — the row parser read nothing`,
  );
});

test("task 321: the prompts that branch on the patch's source read <DIFF_LINE>, never the running summary", () => {
  for (const p of [
    "finalise-dod-ac-prompt.md",
    "finalise-dod-fix-evidence-prompt.md",
  ]) {
    const t = diffPrompt(p);
    assert.ok(t.includes("<DIFF_LINE>"), `${p} does not read <DIFF_LINE>`);
    assert.doesNotMatch(
      flat(t),
      /Step 3a's `\*\*PR diff:\*\*` line reads/,
      `${p} still reads a line no agent receives`,
    );
  }
});

test("task 321: the PR diff line has one writer, the Step 2 template, and a re-run replaces it", () => {
  const s = skill();
  const append1 = s.slice(s.indexOf("**Append 1 — AC & PR section**"));
  const block = append1.slice(0, append1.indexOf("### Acceptance Criteria"));
  assert.ok(
    block.includes("**PR diff:** {DIFF_LINE}"),
    "the story/task Step 2 template has no PR diff slot",
  );
  const bugTpl = readFileSync(
    join(repoRoot, "skills", "finalise", "assets", "bug-dod-template.md"),
    "utf-8",
  );
  const bugStep2 = bugTpl.slice(bugTpl.indexOf("## Step 2: Fix Evidence"));
  assert.ok(
    bugStep2
      .slice(0, bugStep2.indexOf("####"))
      .includes("**PR diff:** {DIFF_LINE}"),
    "the bug template's Step 2 block has no PR diff slot",
  );
  const rerun = s.slice(s.indexOf("**Idempotent re-run**"));
  assert.ok(
    has(
      rerun.slice(0, 900),
      "except its `**PR diff:**` line, which a re-run replaces with this run's",
    ),
    "a re-run keeps the previous run's PR diff line",
  );
});
