"use strict";

/**
 * qa-fix: fix in the safe direction (task.376).
 *
 * Two rules are held here:
 *
 *   - Step 3.5 (obs #211, #230) — for a rule whose two errors cost differently,
 *     the probe lists what read restrictive before the fix, tests the costly
 *     direction, and scopes an undecidable boundary instead of tightening it.
 *   - Step 3 (obs #222) — a new automatic recovery on shared state defaults to a
 *     HALT that prints both sides, and each new arm goes in the Step 7 summary.
 *
 * This holds that each rule is STATED, in its step. It cannot hold that a fixer
 * APPLIES it. That evidence is the hand-run control case in the QA report.
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const test = require("node:test");
const assert = require("node:assert/strict");

const ROOT = path.resolve(__dirname, "..");
const QA_FIX = "skills/qa-fix/SKILL.md";
const doc = fs.readFileSync(path.join(ROOT, QA_FIX), "utf8");

// From a `### ` heading to the next `### ` heading.
function stepSection(heading) {
  const start = doc.indexOf(`\n${heading}`);
  if (start === -1) return "";
  const next = doc.indexOf("\n### ", start + 1);
  return doc.slice(start, next === -1 ? undefined : next);
}

const step3 = stepSection("### Step 3: Apply Changes");
const step35 = stepSection("### Step 3.5");

const COSTLY_LEAD =
  "**For a rule whose two errors cost differently, test the costly side";
const CLASSIFIER_LEAD = "**For a fix that widens or narrows a classifier";
const WRITER_LEAD = "**For a fix to a writer, a refusal or an input class";

// The costly-side block alone: its lead to the next probe family's lead, with
// the line wrapping collapsed so a phrase may span two lines.
function costlyBlock() {
  const start = step35.indexOf(COSTLY_LEAD);
  const end = step35.indexOf(WRITER_LEAD);
  return start === -1 || end === -1 ? "" : step35.slice(start, end);
}
const flat = (s) => s.replace(/\s+/g, " ");

test("the costly-side probe sits in Step 3.5, after the classifier probe", () => {
  const classifier = step35.indexOf(CLASSIFIER_LEAD);
  const costly = step35.indexOf(COSTLY_LEAD);
  const writer = step35.indexOf(WRITER_LEAD);
  assert.ok(classifier !== -1, "the classifier probe is missing");
  assert.ok(costly !== -1, "the costly-side probe is missing from Step 3.5");
  assert.ok(costly > classifier, "it must follow the classifier probe");
  assert.ok(costly < writer, "it must precede the writer probe");
});

test("the costly-side probe names its population and carries its three rows", () => {
  const block = costlyBlock();
  assert.ok(block.length > 0, "costly-side block not found");
  const text = flat(block);
  assert.match(text, /staleness, invalidation or permission rule/);
  assert.match(text, /advises an irreversible action/);
  for (const row of [
    "What read restrictive before the fix?",
    "Which direction loses data or permits wrongly?",
    "Can the rule decide this boundary at all?",
  ]) {
    assert.match(
      block,
      new RegExp(`^\\| \\*\\*${row.replace(/\?/g, "\\?")}\\*\\* \\|`, "m"),
      `row missing: ${row}`,
    );
  }
  assert.match(text, /assert in a test that each still does after it/);
  // Without the exception, a false-restrictive finding can never be fixed.
  assert.match(
    text,
    /an input the finding itself shows was wrongly restricted: name it, say why that was wrong, and assert its new outcome/,
  );
  assert.match(text, /even when the finding named only the other direction/);
});

test("an undecidable boundary is scoped with approval, and a safe-side low may be waived", () => {
  const text = flat(costlyBlock());
  assert.match(text, /\*\*Scope the claim\*\*/);
  assert.match(text, /it needs approval \(Step 2a\)/);
  assert.match(text, /leave the finding open/);
  assert.match(text, /\*\*Waive\*\*/);
  assert.match(text, /obs #211, #230/);
});

// The one bullet, from its lead to the end of its line.
const sharedStateBullet =
  step3
    .split("\n")
    .find((l) =>
      l.startsWith(
        "- **A fix that adds an automatic recovery acting on shared state defaults to a HALT that prints both sides**",
      ),
    ) || "";

test("Step 3 makes a new recovery on shared state a HALT unless evidence rules out another actor", () => {
  assert.ok(
    sharedStateBullet,
    "the shared-state bullet is missing from Step 3",
  );
  assert.match(sharedStateBullet, /\(obs #222\)/);
  assert.match(
    sharedStateBullet,
    /only when the fix names the evidence that rules out another actor/,
  );
  assert.match(sharedStateBullet, /`Recovery arms:` block/);
});

test("the Step 7 fix summary renders its Recovery arms line with literal backticks", () => {
  const m = doc.match(/^FIX_SUMMARY="[\s\S]*?\n"$/m);
  assert.ok(m, "no FIX_SUMMARY assignment in Step 7");
  // Run the assignment as the step does: an unescaped backtick runs a command
  // (and writes to stderr), an unescaped `$` empties. `-e` fails on either exit.
  const out = execFileSync(
    "bash",
    ["-e", "-c", `${m[0]}\nprintf '%s' "$FIX_SUMMARY" 2>&1`],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  assert.ok(
    out.includes(
      "`Recovery arms: {what it does} — HALT | automatic: {evidence that rules out another actor}`",
    ),
    "the rendered summary does not carry the Recovery arms line",
  );
});
