/**
 * Behavioural tests for the compliance route of `finalise-deferral-match.js` (task 351, phase 2).
 *
 * A reproduced security probe case can be deferred by the owner through `deferrals.json`. A
 * failing compliance check had no such route: an owner-approved deferral of an unbuilt control
 * (the GDPR "Right to delete" check, say) left the DoD on gaps, with nothing to record the decision.
 * The route reuses the one record and the one configured approver. What it adds is a mechanical
 * case id for a check, `<area>.<check>` in lower case with hyphens, so the agent never types one.
 *
 * Every matching case is held beside an unmatched control (an unlisted check, a wrong approver, no
 * approver), because a matcher that only ever accepts cannot be told from one that accepts
 * everything. The two negative controls the probe route is tested with are the ones that matter.
 *
 * Fixture names are placeholders ("Pat Owner", "task.901"): the banned-name guard scans shipped
 * files, and these are shipped.
 *
 * Run via: CI=true node --test shared/resources/tests/finalise-deferral-match-compliance.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  rmSync,
  mkdirSync,
  symlinkSync,
  existsSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ROOT,
  SHELLS,
  readDoc,
  blockBy,
  bind,
  run as runShell,
} from "./lib/executed-prose.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI = join(__dirname, "..", "finalise-deferral-match.js");
const require_ = (await import("node:module")).createRequire(import.meta.url);
const eng = require_(CLI);

const OWNER = "Pat Owner";
const CHECK_ID = "gdpr.right-to-delete";

const entry = (over = {}) => ({
  case: CHECK_ID,
  deferred_to: "task.901",
  approved_by: OWNER,
  approved_on: "2026-10-28",
  ...over,
});

function withRecord(entries, fn) {
  const dir = mkdtempSync(join(tmpdir(), "fin-defer-comp-"));
  const file = join(dir, "deferrals.json");
  writeFileSync(file, JSON.stringify({ deferrals: entries }));
  try {
    return fn(file);
  } finally {
    rmSync(dir, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    });
  }
}

function run(args) {
  const r = spawnSync("node", [CLI, ...args, "--json"], { encoding: "utf8" });
  let json = null;
  try {
    json = JSON.parse(r.stdout);
  } catch {
    /* exit 2 prints usage on stderr */
  }
  return { status: r.status, json, stderr: r.stderr };
}

const byCheck = (file, area, check, approvers = [OWNER]) =>
  run([
    "--area",
    area,
    "--check",
    check,
    "--record",
    file,
    ...approvers.flatMap((a) => ["--approver", a]),
  ]);

test("complianceCheckId: one deterministic id per check, whatever the case, spacing or punctuation", () => {
  assert.equal(
    eng.complianceCheckId("GDPR", "Right to delete"),
    "gdpr.right-to-delete",
  );
  assert.equal(
    eng.complianceCheckId("gdpr", "  RIGHT   to  DELETE "),
    "gdpr.right-to-delete",
  );
  assert.equal(
    eng.complianceCheckId("PCI-DSS", "Card data storage!"),
    "pci-dss.card-data-storage",
  );
  assert.equal(
    eng.complianceCheckId("WCAG", "Contraste de couleur é"),
    "wcag.contraste-de-couleur-e",
  );
  assert.equal(
    eng.complianceCheckId("HIPAA", "Audit controls (§164.312)"),
    "hipaa.audit-controls-164-312",
  );
});

test("complianceCheckId: refuses a name that leaves nothing to identify the check", () => {
  assert.equal(eng.complianceCheckId("GDPR", "!!!"), null);
  assert.equal(eng.complianceCheckId("", "Right to delete"), null);
  assert.equal(eng.complianceCheckId("GDPR", "   "), null);
  assert.equal(eng.complianceCheckId(undefined, "Right to delete"), null);
});

test("a compliance check the owner deferred to a named task is matched", () => {
  withRecord([entry()], (file) => {
    const r = byCheck(file, "GDPR", "Right to delete");
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.reason, "matched");
    assert.equal(r.json.case, CHECK_ID);
    assert.equal(r.json.task, "task.901");
    assert.equal(r.json.owner, OWNER);
  });
});

test("the same check, spelled with other case and spacing, is the same check", () => {
  withRecord([entry()], (file) => {
    const r = byCheck(file, "gdpr", "RIGHT  to delete");
    assert.equal(r.json.reason, "matched");
  });
});

test("control: a check the record does not name is no-match", () => {
  withRecord([entry()], (file) => {
    const r = byCheck(file, "GDPR", "Consent mechanism");
    assert.equal(r.status, 1);
    assert.equal(r.json.reason, "no-match");
  });
});

test("control: a record approved by someone who is not the owner is unapproved", () => {
  withRecord([entry()], (file) => {
    const r = byCheck(file, "GDPR", "Right to delete", ["Someone Else"]);
    assert.equal(r.status, 1);
    assert.equal(r.json.reason, "unapproved");
  });
});

test("control: with no approver configured nothing is deferred", () => {
  withRecord([entry()], (file) => {
    const r = byCheck(file, "GDPR", "Right to delete", []);
    assert.equal(r.status, 1);
    assert.equal(r.json.reason, "no-approver-configured");
  });
});

test("control: a record with no task is unapproved, never matched", () => {
  withRecord([entry({ deferred_to: "" })], (file) => {
    const r = byCheck(file, "GDPR", "Right to delete");
    assert.equal(r.status, 1);
    assert.notEqual(r.json.reason, "matched");
  });
});

test("a probe case and a compliance check share one record without confusing each other", () => {
  withRecord(
    [entry(), entry({ case: "filename.plain", deferred_to: "task.902" })],
    (file) => {
      const check = byCheck(file, "GDPR", "Right to delete");
      assert.equal(check.json.reason, "matched");
      assert.equal(check.json.task, "task.901");
      const probe = run([
        "--case",
        "filename.plain",
        "--record",
        file,
        "--approver",
        OWNER,
      ]);
      assert.equal(probe.json.reason, "matched");
      assert.equal(probe.json.task, "task.902");
    },
  );
});

test("usage: --case with --area/--check is refused (exit 2)", () => {
  withRecord([entry()], (file) => {
    const r = run([
      "--case",
      CHECK_ID,
      "--area",
      "GDPR",
      "--check",
      "Right to delete",
      "--record",
      file,
      "--approver",
      OWNER,
    ]);
    assert.equal(r.status, 2);
    // An unknown flag also exits 2, so the reason is what proves the flag is understood.
    assert.doesNotMatch(r.stderr, /unknown argument/);
    assert.match(r.stderr, /cannot be combined/);
  });
});

test("usage: --area without --check (and the reverse) is refused (exit 2)", () => {
  withRecord([entry()], (file) => {
    const a = run(["--area", "GDPR", "--record", file, "--approver", OWNER]);
    assert.equal(a.status, 2);
    assert.doesNotMatch(a.stderr, /unknown argument/);
    assert.match(a.stderr, /together/);
    const c = run([
      "--check",
      "Right to delete",
      "--record",
      file,
      "--approver",
      OWNER,
    ]);
    assert.equal(c.status, 2);
    assert.doesNotMatch(c.stderr, /unknown argument/);
    assert.match(c.stderr, /together/);
  });
});

test("usage: a check name that slugs to nothing is refused (exit 2), never matched", () => {
  withRecord([entry({ case: "gdpr.x" })], (file) => {
    const r = byCheck(file, "GDPR", "!!!");
    assert.equal(r.status, 2);
    assert.doesNotMatch(r.stderr, /unknown argument/);
    assert.match(r.stderr, /nothing to identify/);
  });
});

test("the check names a real run produced map to the ids an owner would write, and a respelling does not", () => {
  // From a consumer's DoD run: area "GDPR", checks "Right to delete" and "Data minimisation" (the
  // prompt's own list says "minimization"). Same control, two ids: why the prompt carries a Name rule.
  assert.equal(
    eng.complianceCheckId("GDPR", "Right to delete"),
    "gdpr.right-to-delete",
  );
  assert.notEqual(
    eng.complianceCheckId("GDPR", "Data minimisation"),
    eng.complianceCheckId("GDPR", "Data minimization"),
  );
});

test("prose wiring: the agent is told to copy the names, and Step 3b.2 writes the field Step 3c reads", () => {
  // The engine cannot see this: it is the order a /finalise run follows the steps in. Step 3c reads
  // `overall` into COMP_OVERALL, so a deferral that only rebinds COMP_OVERALL is overwritten there.
  const skill = readDoc("skills/finalise/SKILL.md");
  const from = skill.indexOf("#### Step 3b.2");
  const to = skill.indexOf("#### Step 3c:");
  assert.ok(from > 0 && to > from, "Step 3b.2 sits before Step 3c");
  const step = skill.slice(from, to);
  assert.match(step, /compliance_result\.overall/);
  assert.doesNotMatch(step, /Recompute `COMP_OVERALL`/);
  assert.match(
    readDoc("skills/finalise/references/finalise-dod-compliance-prompt.md"),
    /\*\*Name rule\*\*/,
  );
});

test("prose wiring: the Deferred line renders in the compliance append, not the security one (task 351, phase 2b)", () => {
  // Phase 2 shipped the loop inside Append 2, under the security section's spec-challenge
  // conditional: the wrong section, and rendered only when the security agent happened to return a
  // spec challenge. Step 3b.2 says the line renders in the compliance section, beside the checks.
  const skill = readDoc("skills/finalise/SKILL.md");
  const a2 = skill.indexOf("**Append 2 — Security section**");
  const a3 = skill.indexOf("**Append 3 — Compliance section**");
  const a4 = skill.indexOf("**Append 4 — Docs section**");
  assert.ok(a2 > 0 && a3 > a2 && a4 > a3, "the four appends sit in order");
  const security = skill.slice(a2, a3);
  const compliance = skill.slice(a3, a4);
  // The slice is the security append: it still holds its own spec-challenge loop, so an empty
  // match below means the loop left it, not that the slice missed it.
  assert.match(security, /for each c in security_result\.spec_challenges/);
  assert.doesNotMatch(security, /deferred_checks/);
  const loop = compliance.indexOf(
    "{for each entry in compliance_result.deferred_checks",
  );
  assert.ok(loop > 0, "Append 3 carries the Deferred loop");
  assert.match(
    compliance,
    /\*\*Deferred\*\*: \{entry\.area\}: \{entry\.check\}/,
  );
  // Not inside a conditional: every {if} opened before the loop is closed before it.
  const before = compliance.slice(0, loop);
  const opened = (before.match(/\{if /g) || []).length;
  const closed = (before.match(/\{endif\}/g) || []).length;
  assert.equal(
    opened,
    closed,
    "the Deferred loop is not nested in an {if} block",
  );
  // After the check list, before the agent summary.
  assert.ok(
    loop > compliance.indexOf("{for each check in compliance_result.checks"),
    "the loop follows the check list",
  );
  assert.ok(
    loop < compliance.indexOf("**Agent summary:**"),
    "the loop precedes the agent summary",
  );
});

// ── The SKILL.md Step 3b.2 block, executed. The engine tests above prove the matcher; these prove the
// prose a /finalise run follows reaches it, in both shells, with the values an agent actually hands it.
const BLOCK = blockBy(
  readDoc("skills/finalise/SKILL.md"),
  "OWNER_FLAGS",
  "Step 3b.2 block",
);
/** Substitute a value inside single quotes the way the block instructs: each ' becomes '\'' . */
const sq = (v) => v.replace(/'/g, "'\\''");
const step = (area, check, record = "deferrals.json") =>
  bind(BLOCK, {
    "{area}": sq(area),
    "{check}": sq(check),
    "{record-file}": record,
  });

function consumer(owners, deferredCase = CHECK_ID) {
  const dir = mkdtempSync(join(tmpdir(), "fin-comp-block-"));
  mkdirSync(join(dir, ".agents"));
  symlinkSync(join(ROOT, "skills"), join(dir, ".agents", "skills"));
  if (owners !== null) {
    writeFileSync(
      join(dir, "skills-config.yaml"),
      `finalise:\n  deferralApprover: ${owners}\n`,
    );
  }
  writeFileSync(
    join(dir, "deferrals.json"),
    JSON.stringify({ deferrals: [entry({ case: deferredCase })] }),
  );
  return dir;
}
const lastJson = (r) => JSON.parse(r.stdout.trim().split("\n").pop());
const done = (d) =>
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });

for (const shell of SHELLS) {
  test(`[${shell}] step 3b.2 block: a configured owner list reaches the matcher and the check is deferred`, () => {
    const dir = consumer("Pat Owner, Sam Two");
    try {
      const r = runShell(shell, step("GDPR", "Right to delete"), { cwd: dir });
      assert.equal(lastJson(r).reason, "matched", r.stderr);
      assert.equal(r.status, 0);
      assert.equal(lastJson(r).owner, OWNER);
    } finally {
      done(dir);
    }
  });

  test(`[${shell}] step 3b.2 control: no owner configured refuses (no-approver-configured, exit 1)`, () => {
    const dir = consumer(null);
    try {
      const r = runShell(shell, step("GDPR", "Right to delete"), { cwd: dir });
      assert.equal(lastJson(r).reason, "no-approver-configured");
      assert.equal(r.status, 1);
    } finally {
      done(dir);
    }
  });

  test(`[${shell}] step 3b.2 control: a wrong owner is unapproved, a missing record is a no-match, an unnamed check is a no-match`, () => {
    const wrong = consumer("Someone Else");
    try {
      const r = runShell(shell, step("GDPR", "Right to delete"), {
        cwd: wrong,
      });
      assert.equal(lastJson(r).reason, "unapproved");
      const noFile = runShell(
        shell,
        step("GDPR", "Right to delete", "absent.json"),
        {
          cwd: wrong,
        },
      );
      assert.equal(lastJson(noFile).reason, "no-match");
      assert.equal(noFile.status, 1);
    } finally {
      done(wrong);
    }
    const dir = consumer(OWNER);
    try {
      const other = runShell(shell, step("GDPR", "Consent mechanism"), {
        cwd: dir,
      });
      assert.equal(lastJson(other).reason, "no-match");
      assert.equal(other.status, 1);
    } finally {
      done(dir);
    }
  });

  test(`[${shell}] step 3b.2 block: a check name with a quote, a dollar and a backtick stays inert and is still deferred`, () => {
    // The id keeps the hostile text's words and drops its punctuation, so the record is written under
    // the id the engine derives. Matching proves the value arrived whole; the marker proves the shell
    // never ran it.
    const marker = join(tmpdir(), `fin-comp-pwned-${process.pid}-${shell}`);
    const hostile = `Right to delete's $(touch ${marker}) \`touch ${marker}\` "x"`;
    const dir = consumer(OWNER, eng.complianceCheckId("GDPR", hostile));
    try {
      const r = runShell(shell, step("GDPR", hostile), { cwd: dir });
      assert.equal(
        existsSync(marker),
        false,
        "the shell executed the check name",
      );
      assert.equal(r.status, 0, r.stderr);
      assert.equal(lastJson(r).reason, "matched");
    } finally {
      done(dir);
    }
  });
}
