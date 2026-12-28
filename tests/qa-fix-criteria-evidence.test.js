"use strict";

/**
 * qa-fix Step 5a — criterion evidence goes on a continuation line (task.375, obs #252).
 *
 * Runs the Step 5a block cut from skills/qa-fix/SKILL.md, in a fixture repository holding a
 * committed work item, under bash and (when present) zsh. `.agents/skills` in the fixture links
 * to this repository's `skills/`, so the block runs the bundled criterion-evidence-shape.sh and,
 * through it, criteria-drift.js.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const DOC = "docs/tasks/task.9.fx/task.9.fx.md";
const ANCHOR = "criterion-evidence-shape.sh --base";

const BASE = `---
type: task
---

# Task 9

## 9. Success Criteria

- [ ] The runner exits 2 on a missing config.
  Note: the run ends within 5 seconds.
- [ ] The log names the missing file.

## 10. Risk Assessment

None.
`;

async function harness() {
  const h = await import("../shared/resources/tests/lib/executed-prose.mjs");
  const block = h.bind(
    h.blockBy(h.readDoc("skills/qa-fix/SKILL.md"), ANCHOR, "Step 5a"),
    { "{story-or-task-file}": DOC },
  );
  return { h, block };
}

// Commit `before`, leave `after` in the working tree, run the block.
function judge(h, block, shell, before, after) {
  const fx = h.fixtureRepo();
  try {
    fs.mkdirSync(path.join(fx.work, ".agents"));
    fs.symlinkSync(
      path.join(ROOT, "skills"),
      path.join(fx.work, ".agents", "skills"),
    );
    h.write(fx.work, DOC, before);
    h.git(fx.work, "add", "--", DOC);
    h.git(fx.work, "commit", "-q", "-m", "work item");
    h.write(fx.work, DOC, after);
    return h.run(shell, block, { cwd: fx.work });
  } finally {
    h.cleanup(fx.dir);
  }
}

const edit = (from, to) => {
  assert.ok(BASE.includes(from), `fixture lacks ${JSON.stringify(from)}`);
  return BASE.replace(from, to);
};

const CRITERION = "- [ ] The runner exits 2 on a missing config.";

const CASES = [
  {
    name: "evidence on the criterion line → exit 1",
    after: edit(
      CRITERION,
      "- [x] The runner exits 2 on a missing config. (Evidence: x.test.js)",
    ),
    status: 1,
    out: /reworded/,
  },
  {
    name: "the same evidence on a continuation line → exit 0",
    after: edit(
      "within 5 seconds.",
      "within 5 seconds.\n  Evidence: x.test.js",
    ),
    status: 0,
    out: /evidence shape: ok/,
  },
  {
    // A line between the criterion and its note reads as a rewording (task.375, bug 9).
    name: "evidence above an existing note → exit 1, and says where it goes",
    after: edit(CRITERION, `${CRITERION}\n  Evidence: x.test.js`),
    status: 1,
    out: /after the criterion's last indented line[\s\S]*reworded/,
  },
  {
    name: "approved rewording → exit 0",
    after: edit(
      CRITERION,
      "- [ ] The runner exits 3 on a missing config (approved by Sam Lee).",
    ),
    status: 0,
    out: /evidence shape: ok/,
  },
  {
    name: "a bound changed inside a continuation line → exit 1",
    after: edit("within 5 seconds", "within 50 ms"),
    status: 1,
    out: /reworded/,
  },
  {
    name: "a removed criterion → exit 1",
    after: edit("- [ ] The log names the missing file.\n", ""),
    status: 1,
    out: /removed/,
  },
  {
    name: "an added criterion → exit 1",
    after: edit(
      "- [ ] The log names the missing file.\n",
      "- [ ] The log names the missing file.\n- [ ] And one more.\n",
    ),
    status: 1,
    out: /added/,
  },
  {
    name: "tick only → exit 0",
    after: edit(CRITERION, "- [x] The runner exits 2 on a missing config."),
    status: 0,
    out: /evidence shape: ok/,
  },
  {
    name: "a document that never had a criteria section → exit 0",
    before: "# Bug 9\n\n## Summary\n\nboom\n",
    after: "# Bug 9\n\n## Summary\n\nfixed\n",
    status: 0,
    out: /no criteria section/,
  },
  {
    name: "a removed criteria section → exit 1",
    after: edit("## 9. Success Criteria", "## 9. Goals"),
    status: 1,
    out: /is gone from/,
  },
];

test("Step 5a judges each edit shape", async (t) => {
  const { h, block } = await harness();
  for (const shell of h.SHELLS) {
    for (const c of CASES) {
      await t.test(`[${shell}] ${c.name}`, () => {
        const r = judge(h, block, shell, c.before ?? BASE, c.after);
        assert.equal(r.status, c.status, r.stdout + r.stderr);
        assert.match(r.stdout, c.out);
      });
    }
    await t.test(`[${shell}] an engine that cannot judge → HALT`, () => {
      // No work item on disk: criteria-drift.js exits 2 (usage). Never read as clean.
      const fx = h.fixtureRepo();
      try {
        fs.mkdirSync(path.join(fx.work, ".agents"));
        fs.symlinkSync(
          path.join(ROOT, "skills"),
          path.join(fx.work, ".agents", "skills"),
        );
        const r = h.run(shell, block, { cwd: fx.work });
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stdout, /HALT: criteria-drift\.js could not judge/);
      } finally {
        h.cleanup(fx.dir);
      }
    });
  }
});

// Node exits 1 when it crashes, the same status as `no-criteria`.
test("Step 5a halts on an engine that crashes, not reads it as no criteria", async (t) => {
  const { h, block } = await harness();
  for (const shell of h.SHELLS) {
    await t.test(`[${shell}]`, () => {
      const fx = h.fixtureRepo();
      try {
        const refs = path.join(fx.work, ".agents/skills/qa-fix/references");
        fs.cpSync(path.join(ROOT, "skills/qa-fix/references"), refs, {
          recursive: true,
        });
        fs.writeFileSync(
          path.join(refs, "criteria-drift.js"),
          'throw new Error("crashed");\n',
        );
        h.write(fx.work, DOC, "# Bug 9\n\n## Summary\n\nboom\n");
        const r = h.run(shell, block, { cwd: fx.work });
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stdout, /HALT: criteria-drift\.js could not judge/);
      } finally {
        h.cleanup(fx.dir);
      }
    });
  }
});

test("Step 5a compares the work item with HEAD, never a remote ref", async () => {
  const { block } = await harness();
  assert.match(block, /--base HEAD\b/);
  assert.doesNotMatch(block, /origin\//);
});
