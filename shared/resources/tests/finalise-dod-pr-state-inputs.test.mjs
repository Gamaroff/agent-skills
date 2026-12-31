/**
 * finalise-dod-pr-state-inputs — the DoD agents read the PR's state from their caller, never from
 * `gh` (task 351 for the AC agent; task 357 for bug mode's fix-evidence agent).
 *
 * A `gh pr view` inside an agent prompt cannot address a Bitbucket PR, so a bug finalised on
 * Bitbucket read no state at all. Both prompts now take `<PR_STATE>` and `<PR_REVIEW_DECISION>`,
 * which finalise Step 3a reads once on either forge, and finalise's dispatch passes both.
 *
 * Run: node --test shared/resources/tests/finalise-dod-pr-state-inputs.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

const PROMPTS = {
  "AC traceability": "shared/resources/finalise-dod-ac-prompt.md",
  "fix-evidence (bug mode)":
    "shared/resources/finalise-dod-fix-evidence-prompt.md",
};

/** The prompt's "### Step 2: Check PR status" section, up to the next ### heading. */
function step2(text, label) {
  const at = text.indexOf("### Step 2: Check PR status");
  assert.ok(at > -1, `${label}: Step 2 is present`);
  const end = text.indexOf("\n### ", at + 1);
  return text.slice(at, end === -1 ? undefined : end);
}

for (const [label, rel] of Object.entries(PROMPTS)) {
  test(`${label}: Step 2 runs no gh and reads the caller's <PR_STATE> and <PR_REVIEW_DECISION>`, () => {
    const s = step2(read(rel), label);
    assert.doesNotMatch(
      s,
      /\bgh\s+pr\s+view\b/,
      "the prompt reads the PR itself",
    );
    assert.doesNotMatch(s, /^Run: `/m, "Step 2 runs a command");
    assert.match(s, /<PR_STATE>/);
    assert.match(s, /<PR_REVIEW_DECISION>/);
    assert.match(
      s,
      /`unknown`/,
      "an unreadable answer has a name, never a default",
    );
  });

  test(`${label}: the prompt's frontmatter lists both inputs for substitution`, () => {
    const fm = read(rel).split("\n---")[0];
    assert.match(fm, /<PR_STATE>/);
    assert.match(fm, /<PR_REVIEW_DECISION>/);
  });
}

test("finalise's bug-mode dispatch passes <PR_STATE> and <PR_REVIEW_DECISION> from Step 3a", () => {
  const skill = read("skills/finalise/SKILL.md");
  const at = skill.indexOf("**Bug mode (`fix-evidence`):** run — dispatch");
  assert.ok(at > -1, "the bug-mode dispatch line is present");
  const line = skill.slice(at, skill.indexOf("\n", at));
  assert.match(line, /`<PR_STATE>`, `<PR_REVIEW_DECISION>`/);
  assert.match(line, /Step 3a's `\$PR_STATE`, `\$PR_REVIEW_DECISION`/);
});
