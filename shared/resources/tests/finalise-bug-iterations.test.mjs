import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const CLI = path.resolve("shared/resources/finalise-preconditions.js");
const { bugIterations, bugVerdict } = require(CLI);

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bug-iterations-"));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function makeIteration(
  num,
  {
    reInv = false,
    last = false,
    decision = "Reopened",
    omitInv = false,
    omitFix = false,
    omitDecision = false,
    invBody = "Root cause narrowed to guard condition.",
    fixBody = "Updated parser and added regression test.",
  } = {},
) {
  const parts = [`### Iteration ${num}\n`];
  if (!omitInv) {
    parts.push(
      `#### ${reInv ? "Re-Investigation" : "Investigation"}\n\n**Date**: 2026-12-08\n${invBody}\n`,
    );
  }
  if (!omitFix) {
    parts.push(`#### Fix Implementation\n\n**Date**: 2026-12-08\n${fixBody}\n`);
  }
  if (last) {
    parts.push(
      `#### QA Verification\n\n**Date**: 2026-12-08\n**Verification Result**: ✅ Fixed\n**Notes**: Regression test passes (failed pre-fix).\n${omitDecision ? "" : `**Decision**: ${decision}\n`}`,
    );
  } else {
    parts.push(
      `#### QA Verification\n\n**Date**: 2026-12-08\n**Verification Result**: ⚠️ Still Failing\n${omitDecision ? "" : `**Decision**: ${decision}\n`}`,
    );
  }
  return parts.join("\n");
}

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI, ...args], {
      encoding: "utf8",
    });
    return { status: 0, stdout };
  } catch (e) {
    return {
      status: e.status ?? 1,
      stdout: e.stdout || "",
      stderr: e.stderr || "",
    };
  }
}

describe("finalise-preconditions bug-iterations", () => {
  it("passes a full 7-iteration re-entry + owner-granted fixture alongside bugVerdict", () => {
    withTempDir((dir) => {
      const bugFile = path.join(dir, "bug.199.reentry-fixture.md");
      const implReport = path.join(
        dir,
        "bug.199.implementation.1.reentry-fixture.md",
      );
      const body = [
        "---",
        "id: bug.199",
        "status: ready-for-qa",
        "---",
        "",
        "# Bug 199: Re-entry fixture",
        "",
        "## Developer Fix Cycle",
        "",
        makeIteration(1),
        makeIteration(2, { reInv: true }),
        makeIteration(3, { reInv: true }),
        makeIteration(4, { reInv: true }),
        makeIteration(5, { reInv: true }),
        // Re-entered after DoD gaps
        makeIteration(6, {
          reInv: true,
          invBody: "DoD gap required rewriting guard.",
        }),
        // Owner-granted cycle 7
        makeIteration(7, {
          reInv: true,
          last: true,
          decision: "Closed (finalised in Step 7)",
          invBody: "Confirmed edge case on empty input.",
        }),
        "",
        "## Status History",
        "| 2026-12-08 | Ready for QA | develop-bug | Verified |",
      ].join("\n");
      fs.writeFileSync(bugFile, body);
      fs.writeFileSync(
        implReport,
        [
          "# Implementation Report",
          "## QA Iteration History",
          "### Verify Cycle 6 — 2026-12-08 (owner-granted by Lorien Gamaroff)",
          "**Verdict**: FAIL",
          "### Verify Cycle 7 — 2026-12-08 (owner-granted by Lorien Gamaroff)",
          "**Verdict**: PASS",
        ].join("\n"),
      );

      const iterRes = bugIterations(bugFile);
      assert.equal(iterRes.reason, "ok");
      assert.equal(iterRes.exitCode, 0);
      assert.equal(iterRes.iterations, 7);
      assert.deepEqual(iterRes.checked, [1, 2, 3, 4, 5, 6, 7]);
      assert.deepEqual(iterRes.problems, []);

      const verdictRes = bugVerdict(dir, "bug.199");
      assert.equal(verdictRes.reason, "ok");
      assert.equal(verdictRes.verdict, "PASS");
      assert.equal(verdictRes.basis, "implementation-report");

      const cliRes = runCli(["bug-iterations", "--file", bugFile, "--json"]);
      assert.equal(cliRes.status, 0);
      const parsed = JSON.parse(cliRes.stdout);
      assert.equal(parsed.reason, "ok");
      assert.equal(parsed.iterations, 7);
    });
  });

  it("fails when a re-entered iteration omits #### Investigation", () => {
    withTempDir((dir) => {
      const bugFile = path.join(dir, "bug.200.missing-inv.md");
      const body = [
        "## Developer Fix Cycle",
        makeIteration(1),
        makeIteration(6, {
          omitInv: true,
          last: true,
          decision: "Closed (finalised in Step 7)",
        }),
      ].join("\n");
      fs.writeFileSync(bugFile, body);

      const res = bugIterations(bugFile);
      assert.equal(res.reason, "missing");
      assert.equal(res.exitCode, 1);
      assert.deepEqual(res.problems, [
        { iteration: 6, missing: ["investigation"] },
      ]);

      const cliRes = runCli(["bug-iterations", "--file", bugFile, "--json"]);
      assert.equal(cliRes.status, 1);
      const parsed = JSON.parse(cliRes.stdout);
      assert.equal(parsed.reason, "missing");
      assert.deepEqual(parsed.problems[0].missing, ["investigation"]);
    });
  });

  it("fails when an iteration omits **Decision**:", () => {
    withTempDir((dir) => {
      const bugFile = path.join(dir, "bug.201.missing-decision.md");
      const body = [
        "## Developer Fix Cycle",
        makeIteration(1, { omitDecision: true }),
        makeIteration(2, {
          reInv: true,
          last: true,
          decision: "Closed (finalised in Step 7)",
        }),
      ].join("\n");
      fs.writeFileSync(bugFile, body);

      const res = bugIterations(bugFile);
      assert.equal(res.reason, "missing");
      assert.equal(res.exitCode, 1);
      assert.deepEqual(res.problems, [{ iteration: 1, missing: ["decision"] }]);
    });
  });

  it("fails when template placeholders remain in Investigation, Fix Implementation, or Decision", () => {
    withTempDir((dir) => {
      const bugFile = path.join(dir, "bug.202.placeholders.md");
      const body = [
        "## Developer Fix Cycle",
        makeIteration(1, {
          invBody: "[TBD]",
          fixBody: "{what was changed}",
          decision: "Closed | Reopened",
          last: true,
        }),
      ].join("\n");
      fs.writeFileSync(bugFile, body);

      const res = bugIterations(bugFile);
      assert.equal(res.reason, "missing");
      assert.equal(res.exitCode, 1);
      assert.deepEqual(res.problems, [
        {
          iteration: 1,
          missing: ["investigation", "fix-implementation", "decision"],
        },
      ]);
    });
  });

  it("allows backticked path templates, double backticks, and URL path params, but rejects empty code fences", () => {
    withTempDir((dir) => {
      const bugFile = path.join(dir, "bug.203.backticks.md");
      const body = [
        "## Developer Fix Cycle",
        makeIteration(1, {
          invBody:
            "Parser missed `{bug-prefix}.dod.{N}.*.md` and ``{foo}`` on /api/bugs/{id}.",
          fixBody: "Updated matcher for `{bug-prefix}`.",
          decision: "Closed (finalised in Step 7)",
          last: true,
        }),
      ].join("\n");
      fs.writeFileSync(bugFile, body);

      const res = bugIterations(bugFile);
      assert.equal(res.reason, "ok");
      assert.equal(res.exitCode, 0);

      const emptyFenceFile = path.join(dir, "bug.204.empty-fence.md");
      const emptyFenceBody = [
        "## Developer Fix Cycle",
        "### Iteration 1",
        "#### Investigation",
        "```",
        "```",
        "#### Fix Implementation",
        "Updated parser.",
        "#### QA Verification",
        "**Decision**: Closed (finalised in Step 7)",
      ].join("\n");
      fs.writeFileSync(emptyFenceFile, emptyFenceBody);
      const fenceRes = bugIterations(emptyFenceFile);
      assert.equal(fenceRes.reason, "missing");
      assert.deepEqual(fenceRes.problems, [
        { iteration: 1, missing: ["investigation"] },
      ]);
    });
  });

  it("returns usage exit 2 when --file is omitted", () => {
    const cliRes = runCli(["bug-iterations", "--json"]);
    assert.equal(cliRes.status, 2);
    const parsed = JSON.parse(cliRes.stdout);
    assert.equal(parsed.reason, "usage");
  });
});

// task 386: the template's filler line above `### Iteration 1` is graded here, and only here.
describe("finalise-preconditions bug-iterations: template filler above the first iteration", () => {
  const FILLERS = {
    template: "[This section will be filled by developer during fix process]",
    "qa-story": "[Leave empty - Developer will fill in during fix process]",
  };
  const completeCycle = () => [
    makeIteration(1, { last: true, decision: "Closed" }),
  ];

  // A complete report whose `above` lines stand between the heading and Iteration 1.
  // Returns the verdict and the 1-based line of the first `above` line.
  function verdictWith(above) {
    return withTempDir((dir) => {
      const bugFile = path.join(dir, "bug.386.filler.md");
      const head = ["# Bug", "", "## Developer Fix Cycle", ""];
      const body = [...head, ...above, "", ...completeCycle()].join("\n");
      fs.writeFileSync(bugFile, body);
      return {
        res: bugIterations(bugFile),
        file: bugFile,
        line: head.length + 1,
        cli: runCli(["bug-iterations", "--file", bugFile]),
        cliJson: runCli(["bug-iterations", "--file", bugFile, "--json"]),
      };
    });
  }

  for (const [name, filler] of Object.entries(FILLERS)) {
    it(`fails a complete report that still holds the ${name} filler, and names its line`, () => {
      const { res, line, cli, cliJson } = verdictWith([filler]);
      assert.equal(res.reason, "missing");
      assert.equal(res.exitCode, 1);
      assert.deepEqual(res.problems, [
        {
          iteration: null,
          missing: ["filler-line-removed"],
          leftoverLines: [line],
        },
      ]);
      assert.equal(cliJson.status, 1);
      assert.equal(
        JSON.parse(cliJson.stdout).problems[0].leftoverLines[0],
        line,
      );
      assert.equal(cli.status, 1);
      assert.match(
        cli.stdout,
        new RegExp(`template filler left at line ${line} — delete it`),
      );
    });
  }

  it("passes a complete report with nothing above the first iteration", () => {
    const { res } = verdictWith([]);
    assert.equal(res.reason, "ok");
    assert.equal(res.exitCode, 0);
  });

  it("allows a sentence the author wrote above the first iteration", () => {
    const { res } = verdictWith([
      "Reproduced on Linux only; see the log below.",
    ]);
    assert.equal(res.reason, "ok");
  });

  it("allows an author's own bracketed note, which is not a known filler", () => {
    const { res } = verdictWith(["[Reproduced on Linux only]"]);
    assert.equal(res.reason, "ok");
  });

  it("allows a known filler quoted inside a fenced block above the first iteration", () => {
    const { res } = verdictWith(["```", FILLERS.template, "```"]);
    assert.equal(res.reason, "ok");
  });

  it("does not flag a filler written inside an iteration", () => {
    withTempDir((dir) => {
      const bugFile = path.join(dir, "bug.386.inside.md");
      const it1 = makeIteration(1, {
        last: true,
        decision: "Closed",
        invBody: FILLERS.template,
      });
      fs.writeFileSync(bugFile, ["## Developer Fix Cycle", it1].join("\n"));
      const res = bugIterations(bugFile);
      // The text is real investigation content here, not the leftover line above Iteration 1.
      assert.equal(res.reason, "ok");
    });
  });

  for (const [name, file] of [
    [
      "the shipped template",
      "skills/create-bug-report/assets/bug-report-template.md",
    ],
    ["qa-story's inline template copy", "skills/qa-story/SKILL.md"],
  ]) {
    it(`${name} writes no filler between ## Developer Fix Cycle and ### Iteration 1`, () => {
      const lines = fs.readFileSync(path.resolve(file), "utf8").split("\n");
      const heading = lines.findIndex((l) =>
        /^## Developer Fix Cycle\s*$/.test(l),
      );
      assert.notEqual(
        heading,
        -1,
        `${file}: "## Developer Fix Cycle" not found`,
      );
      const first = lines.findIndex(
        (l, i) => i > heading && /^### Iteration 1\b/.test(l),
      );
      assert.notEqual(
        first,
        -1,
        `${file}: "### Iteration 1" not found below it`,
      );
      const between = lines
        .slice(heading + 1, first)
        .map((l) => l.trim())
        .filter(Boolean);
      assert.deepEqual(between, [], `${file}: text above Iteration 1`);
    });
  }
});
