"use strict";

/**
 * qa-fix keeps the contract it was given (task.375).
 *
 * TEXT CHECKS. Each asserts that a rule is present in the shipped skill, at the step that needs it,
 * and cites its observation. That proves presence, not behaviour: whether an agent following the
 * rule catches the case is shown by one replay per rule, recorded in the task's QA report. The two
 * mechanical rules have behavioural tests instead: qa-fix-criteria-evidence.test.js (Step 5a) and
 * shared/resources/tests/run-with-untracked-visible.test.mjs (the gate wrapper).
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const SKILL = read("skills/qa-fix/SKILL.md");
const LOOP = read("shared/resources/develop-pipeline-step-5-6-qa-loop.md");

// The text from one heading (or bold lead) to the next marker, with line wrapping removed.
function between(doc, from, to) {
  const start = doc.indexOf(from);
  assert.ok(start >= 0, `not found: ${from}`);
  const end = doc.indexOf(to, start + from.length);
  assert.ok(end > start, `not found after ${from}: ${to}`);
  return doc.slice(start, end).replace(/\s+/g, " ");
}

const step2a = () =>
  between(SKILL, "**Step 2a: Identify Ambiguities", "#### Step 2b");
const step2b = () => between(SKILL, "#### Step 2b", "### Step 2.5");
const step3 = () => between(SKILL, "### Step 3: Apply Changes", "### Step 3.5");
const step4 = () => between(SKILL, "### Step 4: Validate", "### Step 5");
const step5 = () =>
  between(SKILL, "### Step 5: Update Story File", "#### Step 5a");

test("Step 2b states both criterion-conflict triggers and the disposition", () => {
  const s = step2b();
  assert.match(s, /changes or bans wording that a criterion quotes or names/);
  assert.match(s, /removes or changes behaviour that a criterion describes/);
  assert.match(s, /A criterion conflict is not fixed\.\*\*/);
  assert.match(s, /Leave the finding `open`/);
  assert.match(s, /Criterion conflict: \{finding id\} vs criterion \{n\}/);
  assert.match(s, /obs #195/);
});

test("Step 3 ends by re-reading every criterion the diff touches", () => {
  const s = step3();
  assert.match(s, /Before leaving Step 3, re-read every criterion/);
  assert.match(s, /revert that hunk/);
  assert.match(s, /Never reword the criterion/);
});

test("Step 2a copies an approved option word for word and marks each clause", () => {
  const s = step2a();
  assert.match(s, /`Approved option:` block, \*\*word for word\*\*/);
  assert.match(s, /mark each `built` or `not built — \{why\}`/);
  assert.match(s, /obs #208/);
});

test("the QA loop passes the approved text to qa-fix on a re-entry", () => {
  const s = between(LOOP, "#### Invoke qa-fix", "#### Third-strike rule");
  assert.match(s, /resolved by choosing a recommended step/);
  assert.match(s, /`Approved option: \{text, verbatim\}`/);
  assert.match(s, /in reply to the halt\s+or with the resume request/);
});

test("qa-fix states the narrowing edit list, and Step 5 authorises it for that alone", () => {
  const s = step2a();
  assert.match(s, /git grep -n -F "<phrase>" -- "<work item>" CHANGELOG\.md/);
  assert.match(s, /under `Narrowed claim:`/);
  assert.match(s, /obs #216/);
  assert.match(
    step5(),
    /Overview's Expected outcome and § Scope — only to carry a narrowing the user approved/,
  );
});

test("Step 5 puts a ticked criterion's evidence on an indented line", () => {
  const s = step5();
  assert.match(
    s,
    /evidence on an indented line under it, never on the criterion's own line/,
  );
  assert.match(s, /obs #252/);
});

// The gaps QA cycle 1 found in the rules above (task.375 gate 1).
test("the rules agree with each other and say what really happens", () => {
  assert.match(
    step5(),
    /only a criterion's checkbox tick and the indented evidence line under it/,
  );
  const a = step2a();
  assert.match(a, /two or three short fragments/);
  assert.match(a, /`not edited — outside Step 5`/);
  assert.match(
    a,
    /An absolute word \("always", "never", "at all"\) is a clause of its own/,
  );
  const b = step2b();
  assert.match(b, /Nor is a fix that makes a failing criterion true/);
  // The wording the owner approved at the 5c halt, word for word (task 375, PC-1).
  const approved =
    "A criterion conflict is not fixed.** It stays open and is listed in the fix summary on the PR. " +
    "Only a HIGH one counts towards the convergence check. A lower one does not escalate on its own: " +
    "a person sees it when the loop halts, or, when a loop exit carries it, under Deferred Work.";
  assert.ok(b.includes(approved), "Step 2b carries the approved wording");
  // An open MEDIUM conflict can still reach the loop limit: "does not escalate on its own" may
  // only appear with the clause that says a person still sees it when the loop halts.
  assert.doesNotMatch(
    SKILL.replace(/\s+/g, " "),
    /escalates on its own only|not escalate on its own(?!: a person sees it when the loop halts)/,
  );
});

test("the Step 7 summary has a slot for each contract line", () => {
  const s = between(SKILL, "### 📐 Contract", "### 🎯 Bug Report Updates");
  assert.match(s, /Criterion conflict:/);
  assert.match(s, /Approved option:/);
  assert.match(s, /Narrowed claim:/);
});

test("Step 4 runs the gate through the wrapper, in place of a bare run", () => {
  const s = step4();
  assert.match(s, /\*\*in place of\*\* a bare run of it, never in addition/);
  assert.match(
    s,
    /run-with-untracked-visible\.sh "\$\(dirname "\$STORY_FILE"\)" -- bash -c "\$GATE_COMMAND"/,
  );
  assert.match(s, /obs #184/);
});

// The block itself is executed: the gate runs as written, and an unset gate is a skip.
test("Step 4's wrapper block keeps the gate command's quoting, and skips an empty one", async (t) => {
  const h = await import("../shared/resources/tests/lib/executed-prose.mjs");
  const raw = h.blockBy(
    h.readDoc("skills/qa-fix/SKILL.md"),
    "QA_FIX_GATE_COMMAND_END",
    "Step 4 wrapper",
  );
  const run = (shell, gate) => {
    const fx = h.fixtureRepo();
    try {
      fs.mkdirSync(path.join(fx.work, ".agents"));
      fs.symlinkSync(
        path.join(ROOT, "skills"),
        path.join(fx.work, ".agents", "skills"),
      );
      h.write(fx.work, "item/task.md", "# Task\n");
      const block = h.bind(raw, {
        "{story-or-task-file}": "item/task.md",
        "{gate-command}": gate,
      });
      return h.run(shell, block, { cwd: fx.work });
    } finally {
      h.cleanup(fx.dir);
    }
  };
  for (const shell of h.SHELLS) {
    await t.test(`[${shell}] quotes, braces and $ reach the gate`, () => {
      const r = run(
        shell,
        `X=inner; printf '%s\\n' "tests/**/*.test.js" '{}' "$X" && true`,
      );
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(r.stdout, "tests/**/*.test.js\n{}\ninner\n");
    });
    await t.test(`[${shell}] an empty gate command is a recorded skip`, () => {
      const r = run(shell, "");
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /Gate: skipped \(no gate command\)/);
    });
    // A slot repeated in a comment would run the second line outside the wrapper (task.375 gate 2).
    await t.test(`[${shell}] a two-line gate runs each line once`, () => {
      const r = run(shell, "echo one\necho two");
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(r.stdout, "one\ntwo\n");
    });
    await t.test(`[${shell}] a failing gate fails the block`, () => {
      assert.equal(run(shell, "exit 4").status, 4);
    });
  }
});
