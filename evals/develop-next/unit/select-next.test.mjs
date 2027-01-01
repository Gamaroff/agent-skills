/**
 * Layer-1 unit tests for the develop-next deterministic selector.
 *
 * Each fixture under fixtures/ encodes one selection rule from
 * skills/develop-next/references/roadmap-selection.md. "After" states are
 * derived by string-mutating the fixture (ticking a row) so every rule is
 * tested on both sides of its boundary.
 *
 * Run via: node --test evals/develop-next/unit/select-next.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync, mkdirSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const SCRIPT = path.join(
  REPO_ROOT,
  "skills",
  "develop-next",
  "scripts",
  "select-next.mjs",
);

const {
  parseRoadmap,
  epicRef,
  selectNext,
  selectBatch,
  parseTouches,
  parseRegistry,
  DOC_COLUMN_NAMES,
  resolveDocCell,
  parseFrontmatterStatus,
  storyBranchModel,
  registryFrontier,
  externalBlockOf,
  makeRegistryLoader,
  parseDepCell,
  TASK_ELIGIBLE_STATUSES,
  BUG_ELIGIBLE_STATUSES,
  TASK_LIFECYCLE_STATUSES,
  BUG_LIFECYCLE_STATUSES,
  normaliseWorktreeRoot,
  worktreeRootEscapes,
  DEFAULT_WORKTREE_ROOT,
} = await import(pathToFileURL(SCRIPT).href);

function fixture(name) {
  return readFileSync(path.join(__dirname, "fixtures", name), "utf-8");
}

function select(text) {
  return selectNext(parseRoadmap(text));
}

function tick(text, id) {
  const re = new RegExp(
    `- \\[ \\] \\*\\*${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\*\\*`,
  );
  assert.match(text, re, `fixture has no unticked row ${id}`);
  return text.replace(re, `- [x] **${id}**`);
}

// ── 01: first eligible row wins; shipped dep satisfies ───────────────────────

test("01: selects the first unticked row whose deps are shipped", () => {
  const r = select(fixture("01-first-item.md"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "5.1a");
  assert.equal(r.item.command, "/develop-task");
  assert.equal(r.item.commandArg, "docs/tasks/task.5.prod/task.5.prod.md");
  assert.equal(r.lint.errors.length, 0);
});

test("01: a CRLF roadmap parses as its LF twin — same rows, same line numbers, same selection", () => {
  const lf = fixture("01-first-item.md").replace(/\r\n/g, "\n");
  const crlf = lf.replace(/\n/g, "\r\n");
  const a = parseRoadmap(lf);
  const b = parseRoadmap(crlf);
  assert.ok(a.rows.length > 0, "the fixture has rows (non-vacuity)");
  assert.deepEqual(b.rows, a.rows);
  assert.deepEqual(b.phases, a.phases);
  const r = select(crlf);
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "5.1a");
  assert.equal(r.item.commandArg, "docs/tasks/task.5.prod/task.5.prod.md");
});

test("01: manual row at the phase frontier stops the run — even with an eligible later phase", () => {
  const r = select(tick(fixture("01-first-item.md"), "5.1a"));
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "human-gated");
  assert.equal(r.item.id, "5.7");
});

// ── 02: dep skipping, gate:/flag: never block ────────────────────────────────

test("02: unsatisfied dep skips the row; gate:/flag: do not block", () => {
  const r = select(fixture("02-deps-and-markers.md"));
  assert.equal(r.status, "selected");
  assert.equal(
    r.item.id,
    "8.3",
    "8.3 must be selected despite gate: and flag: markers",
  );
  assert.equal(r.skipped.length, 1);
  assert.equal(r.skipped[0].id, "8.2");
  assert.match(r.skipped[0].reason, /deps unsatisfied: 8\.9/);
});

test("02: skipped row becomes eligible once its dep is ticked", () => {
  const r = select(tick(fixture("02-deps-and-markers.md"), "8.9"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "8.2");
});

// ── 03: flow chains (→ blocks, ‖ listed order) ───────────────────────────────

test("03: → chain blocks later members even when their deps line is satisfied", () => {
  const r = select(fixture("03-flow-chain.md"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "17.2");
});

test("03: ‖ siblings are taken in listed order once the chain reaches them", () => {
  const r = select(tick(fixture("03-flow-chain.md"), "17.2"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "17.4", "17.4 is listed before 17.3-1");
});

// ── 04: ⛔ BLOCKED annotation ────────────────────────────────────────────────

test("04: ⛔ row is skipped until the named item is accepted", () => {
  const r = select(fixture("04-blocked-annotation.md"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "13.1-1");
  assert.equal(r.skipped[0].id, "13.4");
  assert.match(r.skipped[0].reason, /⛔ blocked until 13\.1-1/);
});

test("04: ⛔ row unblocks once the named item is ticked", () => {
  const r = select(tick(fixture("04-blocked-annotation.md"), "13.1-1"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "13.4");
});

// ── 05: phases are hard boundaries ───────────────────────────────────────────

test("05: same-phase deadlock stops the run instead of skipping to the next phase", () => {
  const r = select(fixture("05-phase-blocked.md"));
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "phase-blocked");
  assert.notEqual(r.item?.id, "2.1");
});

// ── 06: forward deps allow phase advance (the 11.5 case) ─────────────────────

test("06: earlier-phase rows blocked only by later-phase items do not gate execution", () => {
  const r = select(fixture("06-forward-deps.md"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "11.1");
  assert.match(r.rationale, /advanced past/);
});

// ── 07: excluded sections are never candidates ───────────────────────────────

test("07: Deferred/Housekeeping/Change Log rows are ignored entirely", () => {
  const r = select(fixture("07-excluded-sections.md"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "3.1");
  assert.equal(
    r.lint.errors.length,
    0,
    "id-less rows in excluded sections must not lint-error",
  );
});

test("07: roadmap completes when only excluded rows remain outstanding", () => {
  const r = select(tick(fixture("07-excluded-sections.md"), "3.1"));
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "roadmap-complete");
});

// ── 08: documents without PHASE headings get one implicit phase ──────────────

test("08: implicit single phase when no PHASE headings exist", () => {
  const r = select(fixture("08-no-phase-headings.md"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "1.2");
});

// ── 09: planning-gap rows stop the loop BEFORE authoring ─────────────────────

test("09: /create-* row stops the run (authoring is attended work)", () => {
  const r = select(fixture("09-planning-gap.md"));
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "planning-gap");
  assert.equal(r.item.id, "11.6");
});

// ── tolerant parsing (living-backlog semantics) ──────────────────────────────

test("tolerant: a dep not in the current backlog is assumed shipped/archived, not an error", () => {
  const text = fixture("01-first-item.md").replace(
    "deps: staging *(shipped)*",
    "deps: 99.9",
  );
  const r = select(text);
  assert.equal(
    r.status,
    "selected",
    "an archived-out dep must not block or halt",
  );
  assert.equal(r.item.id, "5.1a");
  assert.equal(r.lint.errors.length, 0);
  assert.match(r.lint.warnings.join("\n"), /99\.9 not in the current backlog/);
});

test("tolerant: a duplicate id that is a recap of a done item is a warning, not a halt", () => {
  // 8.9 already exists ticked-less; add a ticked recap of it → recap, not ambiguity.
  const text = fixture("02-deps-and-markers.md").replace(
    "- [ ] **8.9**",
    "- [x] **8.9** recap done\n- [ ] **8.9**",
  );
  const r = select(text);
  assert.notEqual(r.status, "halt");
  assert.match(r.lint.warnings.join("\n"), /duplicate id 8\.9/);
});

test("halt: two live, buildable rows sharing an id is a real ambiguity", () => {
  const text = fixture("08-no-phase-headings.md").replace(
    "- [x] **1.1**",
    "- [ ] **1.2** dup",
  );
  const r = select(text);
  assert.equal(r.status, "halt");
  assert.match(r.lint.errors.join("\n"), /duplicate outstanding id 1\.2/);
});

test("stop: an eligible row with no runnable command pauses for the operator (manual-checkpoint)", () => {
  const text = fixture("08-no-phase-headings.md").replace(
    "· /develop-task docs/tasks/task.2.next/task.2.next.md",
    "· run /review-prd first",
  );
  const r = select(text);
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "manual-checkpoint");
  assert.equal(r.item.id, "1.2");
});

test("tolerant: a checkbox row with no item id is skipped with a warning, never halts", () => {
  const text = fixture("08-no-phase-headings.md").replace(
    "- [ ] **1.2**",
    "- [ ] a stray annotation row\n- [ ] **1.2**",
  );
  const r = select(text);
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "1.2");
  assert.match(r.lint.warnings.join("\n"), /no item id, skipped/);
});

test("halt: a roadmap with no parseable rows at all", () => {
  const r = select("# Just a heading\n\nSome prose, no checkboxes.\n");
  assert.equal(r.status, "halt");
  assert.match(r.haltReason, /no parseable checkbox rows/);
});

// A roadmap whose every phase has been archived at close is COMPLETE, not
// malformed. Its only remaining rows sit under Deferred / Housekeeping / Change
// Log, all excluded by design — so it parses to zero candidates, exactly like a
// file that is not a roadmap. Conflating the two turned the roadmap's own
// housekeeping rule ("archive accepted rows at each phase close") into a HALT:
// after the final archive, /develop-next reported "is this a roadmap?" instead
// of "nothing left to do".

test("complete: an all-archived roadmap stops, it does not halt", () => {
  const r = select(
    [
      "# Roadmap",
      "",
      "## Deferred / human-gated",
      "",
      "- [ ] **T99-fixtures** needs a live board · manual",
      "",
      "## Housekeeping",
      "",
      "- [ ] Archive accepted rows at each phase close",
      "",
    ].join("\n"),
  );
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "roadmap-complete");
  assert.deepEqual(r.lint.errors, [], "an archived roadmap must lint clean");
});

test("complete: excluded rows are counted, so the not-a-roadmap guard still fires", () => {
  // The guard must keep catching a genuinely wrong path. The discriminator is
  // whether ANY checkbox row was seen, not whether any survived exclusion.
  const notARoadmap = select("# Notes\n\nProse only.\n");
  assert.equal(notARoadmap.status, "halt");

  const archived = parseRoadmap("# R\n\n## Housekeeping\n\n- [ ] a row\n");
  assert.equal(archived.rows.length, 0, "excluded rows are not candidates");
  assert.equal(archived.excludedRows, 1, "but they are counted");
});

// ── 10: real-world roadmap shape (synthetic, exercises every messy structure) ─

test("10: lints clean against a real-world-shaped roadmap", () => {
  const r = select(fixture("10-real-world.md"));
  assert.equal(
    r.lint.errors.length,
    0,
    `unexpected errors: ${r.lint.errors.join("; ")}`,
  );
});

test("10: ⏭️ SKIP rows are non-blocking — Phase 1 is stepped past, not stopped", () => {
  const r = select(fixture("10-real-world.md"));
  assert.equal(
    r.status,
    "selected",
    "must not stop at the manual+SKIP 5.7 row",
  );
  assert.equal(
    r.item.id,
    "12.1",
    "15/17 done, 12.1 is the first actionable item",
  );
});

test("10: the story path is resolved from the [story](…) link, command from backticks", () => {
  const r = select(fixture("10-real-world.md"));
  assert.equal(r.item.command, "/develop-story");
  assert.match(r.item.commandArg, /story\.12\.1\.events-and-recording\.md$/);
});

test("10: archived deps (8.1/8.2/7.3) do not block 12.1", () => {
  const r = select(fixture("10-real-world.md"));
  assert.equal(r.item.id, "12.1");
  assert.equal(r.skipped.length, 0);
});

test("10: -NFR suffix ids are distinct from their base id (7.11 ≠ 7.11-NFR2)", () => {
  const model = parseRoadmap(fixture("10-real-world.md"));
  assert.ok(model.byId.has("7.11"));
  assert.ok(model.byId.has("7.11-NFR2"));
  assert.equal(
    model.errors.length,
    0,
    "distinct suffixed ids must not read as duplicates",
  );
});

test("10: once 15/17/12/13 clear, the 🚧-gated Epic 1.25 row stops the run", () => {
  let text = fixture("10-real-world.md");
  for (const id of [
    "12.1",
    "12.2",
    "12.3",
    "12.4",
    "13.1-1",
    "13.2",
    "13.4",
    "7.11",
    "7.11-NFR2",
  ]) {
    text = tick(text, id);
  }
  const r = select(text);
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "human-gated");
  assert.equal(r.item.id, "25.1");
});

// ── CLI contract ─────────────────────────────────────────────────────────────

test("CLI: emits JSON and exit 0 on selection", () => {
  const out = execFileSync(
    process.execPath,
    [SCRIPT, "--roadmap", path.join(__dirname, "fixtures", "01-first-item.md")],
    { encoding: "utf-8" },
  );
  const r = JSON.parse(out);
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "5.1a");
});

test("CLI: --dry-run is accepted and answers exactly as the plain run does", () => {
  // SKILL.md, develop-batch and several task documents name `select-next.mjs --dry-run` as a
  // read-only selection preview. The script rejected it (`unknown argument --dry-run`, exit 1)
  // although a plain run already only selects, so the documented invocation could not be run.
  const roadmap = path.join(__dirname, "fixtures", "01-first-item.md");
  const plain = execFileSync(process.execPath, [SCRIPT, "--roadmap", roadmap], {
    encoding: "utf-8",
  });
  const dry = execFileSync(
    process.execPath,
    [SCRIPT, "--dry-run", "--roadmap", roadmap],
    { encoding: "utf-8" },
  );
  assert.equal(dry, plain);
  assert.equal(JSON.parse(dry).status, "selected");
});

test("CLI: runs when invoked through a symlinked path", () => {
  // Consumer projects symlink `.claude/skills` -> `.agents/skills`, so argv[1]
  // arrives symlinked while import.meta.url is already real. Comparing them
  // without realpath makes the direct-invocation guard false and main() never
  // runs: exit 0, no output. That reads as "no item selected" rather than as a
  // failure, so the loop silently does nothing. Both sides must be realpath'd.
  const dir = mkdtempSync(path.join(os.tmpdir(), "select-next-symlink-"));
  const link = path.join(dir, "select-next-link.mjs");
  symlinkSync(SCRIPT, link);

  const out = execFileSync(
    process.execPath,
    [link, "--roadmap", path.join(__dirname, "fixtures", "01-first-item.md")],
    { encoding: "utf-8" },
  );
  const r = JSON.parse(out); // throws if the guard silently no-opped
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "5.1a");
});

test("CLI: --lint exits 1 on a broken roadmap, 0 on a clean one", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "select-next-lint-"));
  const broken = path.join(dir, "broken.md");
  // Two live rows sharing an id — a genuine ambiguity error.
  writeFileSync(
    broken,
    "# R\n\n## PHASE 1\n\n- [ ] **1.1** a · /develop-task x/task.1.a.md\n- [ ] **1.1** b · /develop-task x/task.1.b.md\n",
  );
  assert.throws(
    () =>
      execFileSync(process.execPath, [SCRIPT, "--lint", "--roadmap", broken], {
        encoding: "utf-8",
      }),
    /Command failed|duplicate outstanding/s,
  );
  const clean = execFileSync(
    process.execPath,
    [
      SCRIPT,
      "--lint",
      "--roadmap",
      path.join(__dirname, "fixtures", "10-real-world.md"),
    ],
    { encoding: "utf-8" },
  );
  assert.equal(JSON.parse(clean).errors.length, 0);
});

test("CLI: a missing roadmap halts with missing:true (skill offers to scaffold)", () => {
  let out = "";
  try {
    out = execFileSync(
      process.execPath,
      [SCRIPT, "--roadmap", "/no/such/roadmap.md"],
      { encoding: "utf-8" },
    );
    assert.fail("expected non-zero exit");
  } catch (e) {
    out = e.stdout;
  }
  const r = JSON.parse(out.slice(out.indexOf("{")));
  assert.equal(r.status, "halt");
  assert.equal(r.missing, true);
  assert.match(r.haltReason, /no roadmap at/);
});

test("template: the scaffold asset is a valid, lint-clean starter roadmap", () => {
  const tmpl = readFileSync(
    path.join(
      REPO_ROOT,
      "skills",
      "develop-next",
      "assets",
      "project-completion-roadmap.template.md",
    ),
    "utf-8",
  );
  const model = parseRoadmap(tmpl);
  assert.equal(
    model.errors.length,
    0,
    `template must lint clean: ${model.errors.join("; ")}`,
  );
  const r = selectNext(model);
  // A scaffold parses and reaches its first item; it won't be "selected" until
  // the placeholder <path> is replaced with a real story/task link.
  assert.notEqual(r.status, "halt");
  assert.equal(r.item.id, "1.1.1");
});

test("template: the Change Log header is the one the change-log engine writes", async () => {
  const tmpl = readFileSync(
    path.join(
      REPO_ROOT,
      "skills",
      "develop-next",
      "assets",
      "project-completion-roadmap.template.md",
    ),
    "utf-8",
  );
  // The engine is the source of the canonical header, so read it from the block
  // it builds rather than restating the string here.
  const { createRequire } = await import("node:module");
  const { buildChangeLogBlock } = createRequire(import.meta.url)(
    path.join(REPO_ROOT, "shared", "resources", "change-log.js"),
  );
  const canonical = buildChangeLogBlock([])
    .split("\n")
    .find((l) => l.startsWith("| Date"));
  const section = tmpl.slice(tmpl.indexOf("## Change Log"));
  const header = section.split("\n").find((l) => l.startsWith("|"));
  const cells = (l) =>
    l
      .split("|")
      .map((c) => c.trim())
      .filter(Boolean);
  assert.deepEqual(cells(header), cells(canonical));
});

// ── 11: `T`-prefixed standalone-task ids ─────────────────────────────────────

test("11: a T-row parses as an item id, not an id-less annotation", () => {
  const m = parseRoadmap(fixture("11-task-ids.md"));
  assert.ok(m.byId.has("T22"), "T22 must resolve for dependency lookups");
  assert.ok(m.byId.has("T26"));
  assert.equal(
    m.warnings.filter((w) => /no item id/.test(w)).length,
    0,
    `T-rows must not be reported as id-less; got ${JSON.stringify(m.warnings)}`,
  );
});

test("11: an unticked T-dep BLOCKS its dependent", () => {
  // The bug this fixture exists for: `deps: T22` was dropped (the id grammar was
  // digit-anchored), so 28.2 looked eligible on 28.1 alone and would be dispatched
  // before the runtime migration it is explicitly sequenced after.
  const r = select(fixture("11-task-ids.md"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "T22", "T22 must be built before its dependent");
  assert.equal(r.item.command, "/develop-task");
  assert.equal(
    r.item.commandArg,
    "docs/tasks/task.22.runtime-migration/task.22.runtime-migration.md",
  );
  assert.ok(
    r.skipped.some(
      (s) => s.id === "28.2" && /deps unsatisfied: T22/.test(s.reason),
    ),
    `28.2 must be skipped for the unsatisfied T22 dep; got ${JSON.stringify(r.skipped)}`,
  );
});

test("11: ticking the T-dep unblocks its dependent", () => {
  const r = select(tick(fixture("11-task-ids.md"), "T22"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "28.2");
});

test("11: a T-row is excluded from its host epic's section rows", () => {
  // T-rows sit in their *consumer* epic's section for readability but are not
  // stories of it — counting them would strand the epic forever.
  const m = parseRoadmap(fixture("11-task-ids.md"));
  assert.deepEqual(
    m.epicSections["1.28"].rowIds,
    ["28.1", "28.2"],
    "T22 must be excluded from Epic 1.28",
  );
  assert.deepEqual(
    m.epicSections["1.20"].rowIds,
    ["20.8"],
    "T26 must be excluded from Epic 1.20",
  );
});

test("11: a SKIP'd T-row is stepped past, never selected", () => {
  const text = tick(tick(fixture("11-task-ids.md"), "T22"), "28.2");
  const r = select(text);
  assert.equal(r.status, "selected");
  assert.equal(
    r.item.id,
    "20.8",
    "T26 is ⏭️ SKIP — the loop must step past it to 20.8",
  );
});

test("11: depending on a SKIP'd row warns — the dep is silently satisfied", () => {
  // idDone() counts an all-SKIP id as done, so `deps: T26` resolves satisfied while
  // T26 is deferred. Intended (a SKIP block must not stall the loop) but a footgun:
  // 20.8 can build with its prerequisite unbuilt. Say so.
  const m = parseRoadmap(fixture("11-task-ids.md"));
  const w = m.warnings.filter((x) => /is ⏭️ SKIP/.test(x));
  assert.equal(
    w.length,
    1,
    `expected one SKIP-dep warning; got ${JSON.stringify(m.warnings)}`,
  );
  assert.match(w[0], /20\.8 dep T26/);
});

test("11: `deps: —` is recognised as no-deps, not an unparseable dep", () => {
  // `\b` cannot follow a dash, so the old `…|-)\b` never matched an em-dash and every
  // `deps: —` row emitted a spurious "has no item id — ignored".
  const m = parseRoadmap(fixture("11-task-ids.md"));
  assert.deepEqual(m.byId.get("T22").deps, []);
  assert.equal(m.warnings.filter((w) => /has no item id/.test(w)).length, 0);
});

test("11: `T` requires a following digit — 'Task 22' is not the id T22", () => {
  const m = parseRoadmap(
    [
      "# Roadmap",
      "",
      "## PHASE 1",
      "",
      "- [ ] **9.9** X · deps: Task 22 · /develop-story docs/prd/p/s/story.9.9.x/story.9.9.x.md",
      "",
    ].join("\n"),
  );
  assert.deepEqual(
    m.byId.get("9.9").deps.map((d) => d.id),
    ["22"],
    "'Task 22' must still read as 22",
  );
});

// ── 12: `touches:` parsing + `--batch` parallel worktree packing ─────────────

test("12: parseTouches reads severity marks; +own and - are dropped", () => {
  assert.deepEqual(
    parseTouches("x · touches: schema~, leaderboard!, +own · y"),
    [
      { tag: "schema", hard: false },
      { tag: "leaderboard", hard: true },
    ],
  );
  assert.deepEqual(parseTouches("x · touches: routes · y"), [
    { tag: "routes", hard: false },
    // unmarked defaults to soft
  ]);
  assert.deepEqual(parseTouches("no touches field here"), []);
});

test("12: touches: does not disturb the deps: capture beside it", () => {
  const m = parseRoadmap(
    [
      "# PHASE 1",
      "## Epic 1.9",
      "- [ ] **9.1** A · deps: — · touches: schema~ · /develop-story docs/p/s/story.9.1.a/story.9.1.a.md",
      "- [ ] **9.2** B · deps: 9.1 · touches: leaderboard! · /develop-story docs/p/s/story.9.2.b/story.9.2.b.md",
      "",
    ].join("\n"),
  );
  assert.deepEqual(m.byId.get("9.1").deps, [], "9.1 has no deps");
  assert.deepEqual(
    m.byId.get("9.2").deps.map((d) => d.id),
    ["9.1"],
    "9.2 dep still parses with touches: present",
  );
  assert.deepEqual(m.byId.get("9.1").touches, [{ tag: "schema", hard: false }]);
});

const BATCH_ROADMAP = [
  "# PHASE 1 — MVP",
  "## Epic 1.8",
  "- [ ] **8.1** Ready A · deps: — · touches: schema~, +own · /develop-story docs/p/s/story.8.1.a/story.8.1.a.md",
  "- [ ] **8.2** Ready B (soft-shares schema) · deps: — · touches: schema~ · /develop-story docs/p/s/story.8.2.b/story.8.2.b.md",
  "- [ ] **8.3** Ready C (hard leaderboard) · deps: — · touches: leaderboard! · /develop-story docs/p/s/story.8.3.c/story.8.3.c.md",
  "- [ ] **8.4** Ready D (hard leaderboard) · deps: — · touches: leaderboard! · /develop-story docs/p/s/story.8.4.d/story.8.4.d.md",
  // deps: 8.1 — an in-backlog, still-unticked row → genuinely blocked (an absent
  // dep id would be treated as archived/shipped and 8.5 would count as ready).
  "- [ ] **8.5** Blocked E · deps: 8.1 · touches: +own · /develop-story docs/p/s/story.8.5.e/story.8.5.e.md",
  "",
].join("\n");

test("12: --batch packs soft-overlapping ready rows, excludes hard conflicts", () => {
  const b = selectBatch(parseRoadmap(BATCH_ROADMAP));
  assert.equal(b.status, "batch");
  const ids = b.batch.map((r) => r.id);
  assert.deepEqual(
    ids,
    ["8.1", "8.2", "8.3"],
    "8.1+8.2 soft-share schema (ok); 8.3 first leaderboard wins",
  );
  assert.equal(b.excluded.length, 1);
  assert.equal(b.excluded[0].id, "8.4");
  assert.match(
    b.excluded[0].reason,
    /hard-conflict on 'leaderboard' with 8\.3/,
  );
  // 8.5 is dep-blocked, so it never reaches the batch (not an exclusion).
  assert.ok(!ids.includes("8.5") && !b.excluded.some((e) => e.id === "8.5"));
  // the accepted soft overlap is surfaced for the operator
  assert.ok(
    b.softOverlaps.some(
      (o) =>
        o.tag === "schema" &&
        o.between.includes("8.1") &&
        o.between.includes("8.2"),
    ),
  );
});

test("12: --batch emits a worktree command per batched row, based off develop", () => {
  const b = selectBatch(parseRoadmap(BATCH_ROADMAP));
  assert.equal(b.worktrees.length, b.batch.length);
  const w = b.worktrees.find((x) => x.id === "8.1");
  assert.equal(w.base, "develop");
  assert.match(w.shell, /^git worktree add .* -b story\/8-1 develop$/);
  assert.match(
    w.run,
    /^\/develop-story docs\/p\/s\/story\.8\.1\.a\/story\.8\.1\.a\.md$/,
  );
});

test("12: --batch advances past a fully-blocked phase, recording it", () => {
  const m = parseRoadmap(
    [
      "# PHASE 1 — blocked",
      "## Epic 1.7",
      // ⛔ with no parseable blocker id (a legal/ops gate) → never ready, but actionable.
      "- [ ] **7.1** Gated · deps: — · **⛔ legal-gate** — blocked on counsel · touches: +own · /develop-story docs/p/s/story.7.1.g/story.7.1.g.md",
      "# PHASE 2 — ready",
      "## Epic 1.8",
      "- [ ] **8.1** Ready · deps: — · touches: +own · /develop-story docs/p/s/story.8.1.a/story.8.1.a.md",
      "",
    ].join("\n"),
  );
  const b = selectBatch(m);
  assert.match(b.phase, /PHASE 2/);
  assert.deepEqual(
    b.batch.map((r) => r.id),
    ["8.1"],
  );
  assert.equal(b.skippedPhases.length, 1);
  assert.match(b.skippedPhases[0].phase, /PHASE 1/);
});

test("12: selectNext is unchanged by the presence of touches: (parity)", () => {
  const r = selectNext(parseRoadmap(BATCH_ROADMAP));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "8.1", "single-item selection ignores touches:");
});

// ── 13: un-annotated (+own-default) rows — warn + optional requireTouches ─────
//
// A row with NO `touches:` field defaults to `+own` and never hard-conflicts, so
// the planner can co-schedule several of them while silently assuming they are
// write-disjoint. These fixtures cover the warn signal, the parse-distinction
// guard (`touches: +own` is deliberate, not a forgotten field), and the
// requireTouches downgrade that defers all but one un-annotated row.

const UNANNOTATED_ROADMAP = [
  "# PHASE 1 — MVP",
  "## Epic 1.9",
  // 9.1 and 9.2 have no touches: field at all → un-annotated (+own default).
  "- [ ] **9.1** Ready A · deps: — · /develop-story docs/p/s/story.9.1.a/story.9.1.a.md",
  "- [ ] **9.2** Ready B · deps: — · /develop-story docs/p/s/story.9.2.b/story.9.2.b.md",
  // 9.3 explicitly declares +own → annotated, must NOT be flagged.
  "- [ ] **9.3** Ready C · deps: — · touches: +own · /develop-story docs/p/s/story.9.3.c/story.9.3.c.md",
  "",
].join("\n");

test("13: touchesAnnotated distinguishes a missing field from an explicit +own", () => {
  const m = parseRoadmap(UNANNOTATED_ROADMAP);
  assert.equal(
    m.byId.get("9.1").touchesAnnotated,
    false,
    "no field → un-annotated",
  );
  assert.equal(
    m.byId.get("9.3").touchesAnnotated,
    true,
    "+own is a deliberate annotation",
  );
  // both still parse to an empty touches[] — the flag is the only signal
  assert.deepEqual(m.byId.get("9.1").touches, []);
  assert.deepEqual(m.byId.get("9.3").touches, []);
});

test("13: --batch warns when ≥2 un-annotated rows are co-scheduled", () => {
  const b = selectBatch(parseRoadmap(UNANNOTATED_ROADMAP));
  assert.equal(b.status, "batch");
  // all three are ready and none hard-conflict, so all are batched
  assert.deepEqual(
    b.batch.map((r) => r.id),
    ["9.1", "9.2", "9.3"],
  );
  // only the two field-less rows are reported un-annotated; +own 9.3 is excluded
  assert.deepEqual(
    b.unannotated.map((u) => u.id),
    ["9.1", "9.2"],
  );
  const warn = b.lint.warnings.filter((w) =>
    /un-annotated .* co-scheduled/.test(w),
  );
  assert.equal(
    warn.length,
    1,
    `expected one co-schedule warning; got ${JSON.stringify(b.lint.warnings)}`,
  );
  assert.match(warn[0], /9\.1, 9\.2/);
});

test("13: a single un-annotated row does not warn", () => {
  const m = parseRoadmap(
    [
      "# PHASE 1",
      "## Epic 1.9",
      "- [ ] **9.1** Ready A · deps: — · /develop-story docs/p/s/story.9.1.a/story.9.1.a.md",
      "- [ ] **9.3** Ready C · deps: — · touches: +own · /develop-story docs/p/s/story.9.3.c/story.9.3.c.md",
      "",
    ].join("\n"),
  );
  const b = selectBatch(m);
  assert.deepEqual(
    b.unannotated.map((u) => u.id),
    ["9.1"],
  );
  assert.equal(
    b.lint.warnings.filter((w) => /un-annotated .* co-scheduled/.test(w))
      .length,
    0,
    "one un-annotated row is not a co-scheduling risk",
  );
});

test("13: requireTouches keeps one un-annotated row, defers the rest", () => {
  const b = selectBatch(parseRoadmap(UNANNOTATED_ROADMAP), {
    requireTouches: true,
  });
  // 9.1 (first un-annotated) + 9.3 (annotated) batched; 9.2 deferred
  assert.deepEqual(
    b.batch.map((r) => r.id),
    ["9.1", "9.3"],
  );
  const dropped = b.excluded.find((e) => e.id === "9.2");
  assert.ok(dropped, "9.2 must be deferred");
  assert.match(dropped.reason, /unannotated-touches \(requireTouches\)/);
  // the downgrade resolves the risk → no residual co-schedule warning
  assert.equal(
    b.lint.warnings.filter((w) => /un-annotated .* co-scheduled/.test(w))
      .length,
    0,
    "deferring the extra row clears the warning",
  );
});

test("13: CLI --batch --require-touches defers un-annotated rows", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "roadmap-"));
  const file = path.join(dir, "roadmap.md");
  writeFileSync(file, UNANNOTATED_ROADMAP);
  const out = execFileSync(
    process.execPath,
    [SCRIPT, "--batch", "--require-touches", "--roadmap", file],
    { encoding: "utf-8" },
  );
  const r = JSON.parse(out);
  assert.equal(r.status, "batch");
  assert.deepEqual(
    r.batch.map((b) => b.id),
    ["9.1", "9.3"],
  );
  assert.ok(
    r.excluded.some((e) => e.id === "9.2" && /requireTouches/.test(e.reason)),
  );
});

// ── 13b: worktrees live inside the repository ────────────────────────────────
//
// The batch used to emit `../tc-wt-<slug>` — a sibling of the checkout, with a
// prefix left over from the project the selector was extracted from — while
// develop-batch's stale check looked for `../wt-*`, so the two never matched.
// Worktrees now live under a repo-relative root (developBatch.worktreeRoot).

test("13b: --batch worktrees default to .worktrees/batch-<slug>, inside the repo", () => {
  const b = selectBatch(parseRoadmap(BATCH_ROADMAP));
  assert.equal(DEFAULT_WORKTREE_ROOT, ".worktrees");
  const w = b.worktrees.find((x) => x.id === "8.1");
  assert.equal(w.dir, ".worktrees/batch-8-1");
  assert.equal(
    w.shell,
    "git worktree add .worktrees/batch-8-1 -b story/8-1 develop",
  );
  for (const x of b.worktrees) {
    assert.ok(
      !x.dir.startsWith(".."),
      `${x.id} worktree escapes the repo: ${x.dir}`,
    );
  }
});

test("13b: selectBatch honours opts.worktreeRoot", () => {
  const b = selectBatch(parseRoadmap(BATCH_ROADMAP), {
    worktreeRoot: "tmp/wt",
  });
  assert.ok(b.worktrees.length > 0, "fixture batches at least one row");
  for (const x of b.worktrees) assert.match(x.dir, /^tmp\/wt\/batch-/);
});

test("13b: normaliseWorktreeRoot accepts repo-relative roots and refuses escapes", () => {
  assert.equal(normaliseWorktreeRoot(".worktrees"), ".worktrees");
  assert.equal(normaliseWorktreeRoot(".worktrees/"), ".worktrees");
  assert.equal(normaliseWorktreeRoot("./build//wt"), "build/wt");
  for (const bad of [
    "../wt",
    "a/../../b",
    "/abs/wt",
    "C:\\wt",
    "",
    ".",
    "  ",
    undefined,
    "wt\u0000x",
    "wt\nx",
    "wt\tx",
  ]) {
    assert.equal(
      normaliseWorktreeRoot(bad),
      null,
      `${JSON.stringify(bad)} must be refused`,
    );
  }
});

test("13b: CLI --worktree-root sets the root; an escaping root exits 1", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "roadmap-"));
  const file = path.join(dir, "roadmap.md");
  writeFileSync(file, BATCH_ROADMAP);
  const out = execFileSync(
    process.execPath,
    [SCRIPT, "--batch", "--worktree-root", "wt-root/", "--roadmap", file],
    { encoding: "utf-8" },
  );
  const r = JSON.parse(out);
  assert.ok(r.worktrees.length > 0);
  for (const x of r.worktrees) assert.match(x.dir, /^wt-root\/batch-/);
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        [SCRIPT, "--batch", "--worktree-root", "../outside", "--roadmap", file],
        { encoding: "utf-8", stdio: "pipe" },
      ),
    (e) => e.status === 1 && /inside the repository/.test(String(e.stderr)),
  );
});

// TASK-208-BUG-1: the lexical check cannot see a symlink. Both directions:
// a link that leaves the repo is refused; a real or linked root that stays
// inside is accepted.
test("13b: worktreeRootEscapes follows symlinks out of the repo, and only out", () => {
  const base = mkdtempSync(path.join(os.tmpdir(), "wt-escape-"));
  const repo = path.join(base, "repo");
  const outside = path.join(base, "outside");
  mkdirSync(repo);
  mkdirSync(outside);
  mkdirSync(path.join(repo, "real-wt"));
  mkdirSync(path.join(repo, ".worktrees"));
  symlinkSync(outside, path.join(repo, ".wt"));
  symlinkSync(outside, path.join(repo, "build"));
  symlinkSync(path.join(repo, "real-wt"), path.join(repo, "inside-link"));
  symlinkSync(path.join(base, "gone"), path.join(repo, "dangling"));
  symlinkSync(repo, path.join(repo, "self"));
  const escapes = (r) => worktreeRootEscapes(r, repo);
  // Leaves the repository → refused.
  assert.equal(escapes(".wt"), true, "a root that is a link out");
  assert.equal(
    escapes("build/wt"),
    true,
    "a missing root under a parent link out",
  );
  assert.equal(escapes("dangling"), true, "a dangling link cannot be resolved");
  assert.equal(
    escapes("self"),
    true,
    "a root that resolves to the repo itself",
  );
  // Stays inside → accepted.
  assert.equal(escapes(".worktrees"), false, "an existing real directory");
  assert.equal(escapes("not-yet/created"), false, "a root not created yet");
  assert.equal(
    escapes("inside-link"),
    false,
    "a link to a directory inside the repo",
  );
  assert.equal(
    escapes("..foo"),
    false,
    "a name that only starts with two dots",
  );
});

test("13b: CLI --batch refuses a root that is a symlink out of the repo", () => {
  const base = mkdtempSync(path.join(os.tmpdir(), "wt-escape-cli-"));
  const repo = path.join(base, "repo");
  mkdirSync(repo);
  mkdirSync(path.join(base, "outside"));
  writeFileSync(path.join(repo, "roadmap.md"), BATCH_ROADMAP);
  symlinkSync(path.join(base, "outside"), path.join(repo, ".worktrees"));
  // The default root, not a flag: `.worktrees` itself can be the link.
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        [SCRIPT, "--batch", "--roadmap", "roadmap.md"],
        {
          cwd: repo,
          encoding: "utf-8",
          stdio: "pipe",
        },
      ),
    (e) =>
      e.status === 1 &&
      /resolves outside the repository/.test(String(e.stderr)),
  );
  // Without --batch no worktree is emitted, so the root is not checked.
  execFileSync(process.execPath, [SCRIPT, "--roadmap", "roadmap.md"], {
    cwd: repo,
    encoding: "utf-8",
    stdio: "pipe",
  });
});

test("13b: --check-root prints the normalised root, or refuses with exit 1", () => {
  const base = mkdtempSync(path.join(os.tmpdir(), "wt-check-root-"));
  const repo = path.join(base, "repo");
  mkdirSync(repo);
  mkdirSync(path.join(base, "outside"));
  symlinkSync(path.join(base, "outside"), path.join(repo, ".wt"));
  const run = (root) => {
    try {
      const out = execFileSync(
        process.execPath,
        [SCRIPT, "--check-root", root],
        {
          cwd: repo,
          encoding: "utf-8",
          stdio: "pipe",
        },
      );
      return { code: 0, out };
    } catch (e) {
      return { code: e.status, out: String(e.stdout), err: String(e.stderr) };
    }
  };
  assert.deepEqual(run("./.worktrees/"), { code: 0, out: ".worktrees\n" });
  assert.deepEqual(run("build//wt"), { code: 0, out: "build/wt\n" });
  for (const bad of ["../outside", "/abs", "wt\nx", ".wt", ""]) {
    const r = run(bad);
    assert.equal(r.code, 1, `${JSON.stringify(bad)} must be refused`);
    assert.equal(r.out, "", "a refused root prints nothing on stdout");
    assert.match(r.err, /refused/);
  }
});

// ── 14: /develop-bug rows are first-class runnable work ──────────────────────
//
// Before this, the selector reached `/develop-story` and `/develop-task` rows
// only, so bug work was unreachable by the autonomous loop — and a row naming
// `/develop-bug` was *worse* than no row at all: it returned a hard
// manual-checkpoint stop instead of the clean "no actionable rows".

const BUG_ROADMAP = [
  "# PHASE 1 — MVP",
  "## Epic 1.4",
  "- [ ] **4.1** Login times out · deps: — · touches: auth! · /develop-bug docs/bugs/bug.7.login-timeout/bug.7.login-timeout.md",
  "",
].join("\n");

test("14: a /develop-bug row with a valid .md arg is selected, not stopped on", () => {
  const r = selectNext(parseRoadmap(BUG_ROADMAP));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "4.1");
  assert.equal(r.item.command, "/develop-bug");
  assert.equal(
    r.item.commandArg,
    "docs/bugs/bug.7.login-timeout/bug.7.login-timeout.md",
  );
});

test("14: a general bug resolves via a [bug](…) link, not just an inline arg", () => {
  // General bugs are `bug.{N}.{name}.md` — they carry no `story.`/`task.`
  // prefix, so the link fallback used to return null and the row stopped with
  // "no resolvable path" despite being correctly authored.
  const r = selectNext(
    parseRoadmap(
      [
        "# PHASE 1",
        "## Epic 1.4",
        "- [ ] **4.1** Login times out — [bug](docs/bugs/bug.7.login-timeout/bug.7.login-timeout.md) · deps: — · `/develop-bug`",
        "",
      ].join("\n"),
    ),
  );
  assert.equal(r.status, "selected");
  assert.equal(r.item.command, "/develop-bug");
  assert.equal(
    r.item.commandArg,
    "docs/bugs/bug.7.login-timeout/bug.7.login-timeout.md",
  );
});

test("14: story and task bug reports resolve via their link too", () => {
  for (const href of [
    "docs/prd/e2/story.2.3.x/story.2.3.bug.1.login-timeout.md",
    "docs/tasks/task.44.migrate/task.44.bug.1.migration-failure.md",
  ]) {
    const r = selectNext(
      parseRoadmap(
        `# PHASE 1\n\n## Epic 1.4\n\n- [ ] **4.1** Bug — [bug](${href}) · deps: — · \`/develop-bug\`\n`,
      ),
    );
    assert.equal(r.status, "selected", href);
    assert.equal(r.item.commandArg, href);
  }
});

test("14: kind resolves to bug — a bug row is never labelled a story", () => {
  const b = selectBatch(parseRoadmap(BUG_ROADMAP));
  assert.equal(b.status, "batch");
  const w = b.worktrees.find((x) => x.id === "4.1");
  assert.ok(w, "the bug row must produce a worktree plan");
  assert.match(
    w.shell,
    /^git worktree add .* -b bug\/4-1 develop$/,
    "two-way ternary would silently emit story/4-1",
  );
  assert.equal(w.base, "develop");
  assert.match(
    w.run,
    /^\/develop-bug docs\/bugs\/bug\.7\.login-timeout\/bug\.7\.login-timeout\.md$/,
  );
});

test("14: a /develop-bug row participates in --batch and touches: disjointness", () => {
  const b = selectBatch(
    parseRoadmap(
      [
        "# PHASE 1 — MVP",
        "## Epic 1.8",
        "- [ ] **8.1** Story A · deps: — · touches: schema~ · /develop-story docs/p/s/story.8.1.a/story.8.1.a.md",
        "- [ ] **8.2** Bug B (soft-shares schema) · deps: — · touches: schema~ · /develop-bug docs/bugs/bug.7.x/bug.7.x.md",
        "- [ ] **8.3** Bug C (hard auth) · deps: — · touches: auth! · /develop-bug docs/bugs/bug.8.y/bug.8.y.md",
        "- [ ] **8.4** Task D (hard auth) · deps: — · touches: auth! · /develop-task docs/tasks/task.9.z/task.9.z.md",
        "",
      ].join("\n"),
    ),
  );
  assert.deepEqual(
    b.batch.map((r) => r.id),
    ["8.1", "8.2", "8.3"],
    "a bug row packs like any other; 8.3 takes the hard 'auth' tag",
  );
  const dropped = b.excluded.find((e) => e.id === "8.4");
  assert.ok(dropped, "8.4 hard-conflicts with the bug row on 'auth'");
  assert.match(dropped.reason, /hard-conflict on 'auth' with 8\.3/);
  assert.ok(
    b.softOverlaps.some(
      (o) =>
        o.tag === "schema" &&
        o.between.includes("8.1") &&
        o.between.includes("8.2"),
    ),
    "a story/bug soft overlap is surfaced like any other",
  );
});

test("14: a bug row is dep-blocked and ⛔-blocked like any other row", () => {
  const text = [
    "# PHASE 1",
    "## Epic 1.4",
    "- [ ] **4.1** Prereq story · deps: — · /develop-story docs/p/s/story.4.1.a/story.4.1.a.md",
    "- [ ] **4.2** Bug · deps: 4.1 · /develop-bug docs/bugs/bug.7.x/bug.7.x.md",
    "",
  ].join("\n");
  const before = selectNext(parseRoadmap(text));
  assert.equal(before.item.id, "4.1", "the bug waits behind its dep");
  const after = selectNext(parseRoadmap(tick(text, "4.1")));
  assert.equal(after.status, "selected");
  assert.equal(after.item.id, "4.2");
  assert.equal(after.item.command, "/develop-bug");
});

test("14: regression — widening the alternation is not 'accept anything'", () => {
  // `/develop-epic` is not a runnable command. It must still be a
  // manual-checkpoint stop, and the stop detail must stay truthful now that
  // three commands are legal.
  const r = selectNext(
    parseRoadmap(
      "# PHASE 1\n\n## Epic 1.4\n\n- [ ] **4.1** Do the epic · deps: — · /develop-epic docs/p/e/epic.4.x.md\n",
    ),
  );
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "manual-checkpoint");
  assert.equal(r.item.id, "4.1");
  assert.equal(
    r.item.command,
    null,
    "/develop-epic must not parse as runnable",
  );
  assert.match(
    r.detail,
    /\/develop-bug/,
    "stop detail must name every legal command",
  );
});

test("14: a /develop-bug row with no resolvable path is a manual-checkpoint stop", () => {
  const r = selectNext(
    parseRoadmap(
      "# PHASE 1\n\n## Epic 1.4\n\n- [ ] **4.1** Fix the thing · deps: — · `/develop-bug`\n",
    ),
  );
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "manual-checkpoint");
  assert.equal(r.item.command, "/develop-bug");
  assert.match(r.detail, /no resolvable story\/task\/bug path/);
});

test("14: non-regression — a roadmap with zero bug rows selects exactly as before", () => {
  const r = selectNext(parseRoadmap(BATCH_ROADMAP));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "8.1");
  assert.equal(r.item.command, "/develop-story");
  const b = selectBatch(parseRoadmap(BATCH_ROADMAP));
  assert.deepEqual(
    b.batch.map((x) => x.id),
    ["8.1", "8.2", "8.3"],
  );
  assert.deepEqual(
    b.worktrees.map((w) => w.branch),
    ["story/8-1", "story/8-2", "story/8-3"],
  );
});

// ── general-bug rows: the `B` id form ────────────────────────────────────────
//
// A bug row has always been expressible with a story-shaped id borrowed from its
// surrounding epic (see BUG_ROADMAP above, which uses `4.1`). What did NOT exist
// was a STANDALONE form — and a general bug has no parent epic to borrow from, so
// in a maintenance phase there was nothing correct to write. `**B2**` fell outside
// the id grammar, so the row was rejected as "checkbox row has no item id",
// SILENTLY SKIPPED, and the row below it selected instead. Found by filing a real
// bug into a maintenance phase and watching the loop step straight over it.

const STANDALONE_BUG_ROADMAP = `# Roadmap

## PHASE 1 — maintenance

- [ ] **B2** the suite fails for environmental reasons · deps: none · /develop-bug docs/bugs/bug.2.flake/bug.2.flake.md
- [ ] **T65** something else entirely · deps: none · /develop-task docs/tasks/task.65.x/task.65.x.md
`;

test("B: a general-bug row is a first-class candidate, not an id-less skip", () => {
  const r = select(STANDALONE_BUG_ROADMAP);
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "B2");
  assert.equal(r.item.command, "/develop-bug");
  assert.equal(
    r.item.commandArg,
    "docs/bugs/bug.2.flake/bug.2.flake.md",
    "the bug document path must survive parsing intact",
  );
  assert.deepEqual(r.lint.warnings, [], "a valid bug row must not warn");
  assert.deepEqual(r.lint.errors, []);
});

test("B: ticking the bug row advances to the next item rather than stalling", () => {
  const r = select(tick(STANDALONE_BUG_ROADMAP, "B2"));
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "T65");
});

test("B: a bug id satisfies deps like any other id", () => {
  const text = `# Roadmap

## PHASE 1 — maintenance

- [x] **B2** already fixed · /develop-bug docs/bugs/bug.2.flake/bug.2.flake.md
- [ ] **T65** depends on the fix · deps: B2 · /develop-task docs/tasks/task.65.x/task.65.x.md
`;
  const r = select(text);
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "T65", "a ticked B-dep must count as satisfied");
});

test("B: an outstanding bug dep blocks its dependent", () => {
  const text = `# Roadmap

## PHASE 1 — maintenance

- [ ] **B2** not fixed yet · /develop-bug docs/bugs/bug.2.flake/bug.2.flake.md
- [ ] **T65** depends on the fix · deps: B2 · /develop-task docs/tasks/task.65.x/task.65.x.md
`;
  const r = select(text);
  // B2 itself is eligible and comes first, so it is what gets selected — the point
  // of the assertion is that `deps: B2` parsed as an id at all. Before the `B`
  // form existed it was dropped silently, which would have let T65 run first.
  assert.equal(r.item.id, "B2");
});

// ── the inline-path matcher must not swallow markdown-link syntax ────────────
//
// Both forms are documented. Without excluding `[` from the inline alternative it
// won the race on a link-form row and captured the SYNTAX — `/develop-bug
// [bug](x/y.md)` yielded the literal `[bug](x/y.md`, an unbalanced, undispatchable
// string. Worse than not matching, because the caller would dispatch it.

test("a link-form row resolves to the href, never to the link syntax", () => {
  const text = `# Roadmap

## PHASE 1 — maintenance

- [ ] **B2** link form · /develop-bug [bug](docs/bugs/bug.2.flake/bug.2.flake.md)
`;
  const r = select(text);
  assert.equal(r.status, "selected");
  assert.equal(r.item.commandArg, "docs/bugs/bug.2.flake/bug.2.flake.md");
  assert.ok(
    !r.item.commandArg.includes("["),
    "the captured path must never contain link syntax",
  );
});

test("the inline form still wins when there is no link", () => {
  const text = `# Roadmap

## PHASE 1 — maintenance

- [ ] **T65** inline form · /develop-task docs/tasks/task.65.x/task.65.x.md
`;
  const r = select(text);
  assert.equal(r.item.commandArg, "docs/tasks/task.65.x/task.65.x.md");
});

test("B: a bug row inside an epic section is excluded from that epic's completion set", () => {
  // `isStandaloneId` governs this. Both `T` and `B` rows are conventionally written
  // inside a consumer epic's section for readability, but neither is a story OF that
  // epic — an epic is complete once its own stories are accepted, regardless of a
  // cross-cutting task or bug parked in the same section.
  //
  // Asserted against the PARSED MODEL rather than through selectNext: routed through
  // selection, the bug row is simply picked first (it is earlier in document order),
  // so the epic-membership branch is never reached and the assertion proves nothing.
  // A first attempt at this test did exactly that and survived the mutation.
  const model = parseRoadmap(`# Roadmap

## PHASE 1 — build

## Epic 1.4

- [x] **4.1** the only actual story · /develop-story docs/stories/story.4.1.x/story.4.1.x.md
- [ ] **T65** a cross-cutting task · /develop-task docs/tasks/task.65.x/task.65.x.md
- [ ] **B2** a cross-cutting bug · /develop-bug docs/bugs/bug.2.flake/bug.2.flake.md
`);

  const rowIds = model.epicSections["1.4"].rowIds;
  assert.deepEqual(
    rowIds,
    ["4.1"],
    "an epic's completion set is its stories — not the standalone T/B rows filed beside them",
  );
  assert.ok(
    !rowIds.includes("B2"),
    "a general bug must never hold its host epic open",
  );
  assert.ok(!rowIds.includes("T65"), "nor must a standalone task");
});

// ── 15: registry fallback frontier (task.65) ─────────────────────────────────
//
// The roadmap is one hand-maintained index of work that already has two other
// indexes. A bug filed into `docs/bugs/bug-registry.md` or a task filed into
// `docs/tasks/task-registry.md` used to be invisible to selection, so the loop
// reported `roadmap-complete` — indistinguishable from "nothing to do" — while
// real work sat registered and unreferenced. That happened: bug.2 was filed,
// registered Major/High, and the selector reported roadmap-complete the same day.
//
// The fallback is deliberately reachable from EXACTLY ONE place: the terminal
// `roadmap-complete` return. The four other stops (`human-gated`,
// `planning-gap`, `manual-checkpoint`, `phase-blocked`) are deliberate operator
// decisions, and scanning past one of them would be the worst failure available
// here — the loop would look like it was working. The §SC9 block below is the
// guard against that, and it asserts the strong form: not merely "no registry
// item was selected", but "the registry loader was never CALLED".

const REG_BUG_PATH = "docs/bugs/bug-registry.md";
const REG_TASK_PATH = "docs/tasks/task-registry.md";

/** A loader that records every call, so a test can assert it was never invoked. */
function countingLoader(result) {
  const calls = { n: 0 };
  const load = () => {
    calls.n++;
    return result;
  };
  return { load, calls };
}

/** Minimal in-memory registry pair + a doc-status map, for pure-function tests. */
function registryOpts({ bugs = "", tasks = "", docs = {} } = {}) {
  const reads = [];
  return {
    reads,
    opts: {
      registries: {
        bugRegistry: { path: REG_BUG_PATH, text: bugs },
        taskRegistry: { path: REG_TASK_PATH, text: tasks },
        readStatus(p) {
          reads.push(p);
          return Object.prototype.hasOwnProperty.call(docs, p) ? docs[p] : null;
        },
      },
    },
  };
}

function bugRegistry(rows) {
  return [
    "# Bug Registry",
    "",
    "## Registry",
    "",
    "| #   | Title | Status | Severity | Priority | Created | Area |",
    "| --- | ----- | ------ | -------- | -------- | ------- | ---- |",
    ...rows,
    "",
  ].join("\n");
}

function taskRegistry(rows) {
  return [
    "# Task Registry",
    "",
    "## Registry",
    "",
    "| #   | Title | Status | Category | Priority | Created | Issue | Deps |",
    "| --- | ----- | ------ | -------- | -------- | -------- | ----- | ---- |",
    ...rows,
    "",
  ].join("\n");
}

const bugRow = (n, name, status, sev = "Major", pri = "High") =>
  `| ${n} | [Bug ${n}](bug.${n}.${name}/bug.${n}.${name}.md) | ${status} | ${sev} | ${pri} | 2026-08-29 | area |`;

const taskRow = (n, name, status, pri = "Medium", deps = "—") =>
  `| ${n} | [Task ${n}](task.${n}.${name}/task.${n}.${name}.md) | ${status} | infrastructure | ${pri} | 2026-08-29 | — | ${deps} |`;

// ── SC9: the four deliberate stops are never scanned past ────────────────────
//
// One test per stop reason. Each asserts BOTH halves: the stop is returned, and
// the registry loader was never called — the registries are not merely ignored,
// they are not read. Written before the fallback existed (per the task's review),
// and mutation-proved afterwards by widening the fallback to fire on any stop.

const SC9_CASES = [
  {
    reason: "human-gated",
    roadmap: [
      "# PHASE 1 — MVP",
      "- [ ] **9.1** Needs an operator · manual · deps: —",
      "- [ ] **9.2** Ready · deps: — · /develop-task docs/tasks/task.9.b/task.9.b.md",
      "",
    ].join("\n"),
  },
  {
    reason: "planning-gap",
    roadmap: [
      "# PHASE 1 — MVP",
      "- [ ] **9.1** Author it · deps: — · /create-story",
      "",
    ].join("\n"),
  },
  {
    reason: "manual-checkpoint",
    roadmap: [
      "# PHASE 1 — MVP",
      "- [ ] **9.1** Run /review-prd by hand · deps: —",
      "",
    ].join("\n"),
  },
  {
    reason: "phase-blocked",
    roadmap: [
      "# PHASE 1 — MVP",
      "- [ ] **9.1** Blocked · ⛔ BLOCKED until 9.9 accepted · deps: —",
      "- [ ] **9.9** Also blocked · ⛔ BLOCKED until 9.1 accepted · deps: —",
      "",
    ].join("\n"),
  },
];

for (const c of SC9_CASES) {
  test(`15/SC9: ${c.reason} stops the loop — the registries are never read`, () => {
    const { load, calls } = countingLoader({
      bugRegistry: {
        path: REG_BUG_PATH,
        text: bugRegistry([bugRow(1, "outstanding", "new")]),
      },
      taskRegistry: { path: REG_TASK_PATH, text: taskRegistry([]) },
      readStatus: () => "new",
    });
    const r = selectNext(parseRoadmap(c.roadmap), { loadRegistries: load });
    assert.equal(r.status, "stop");
    assert.equal(
      r.stopReason,
      c.reason,
      "the deliberate stop must be returned",
    );
    assert.equal(
      calls.n,
      0,
      `registries were read despite a ${c.reason} stop — the fallback scanned past a deliberate halt`,
    );
    assert.equal(r.item?.source ?? null, r.item ? "roadmap" : null);
  });
}

// ── SC1: an actionable roadmap makes the registries unreachable ──────────────

test("15/SC1: a roadmap selection is byte-identical to today's, modulo `source`", () => {
  const roadmap = fixture("01-first-item.md");
  const before = selectNext(parseRoadmap(roadmap));
  const { load, calls } = countingLoader({
    bugRegistry: {
      path: REG_BUG_PATH,
      text: bugRegistry([
        bugRow(1, "outstanding", "new", "Blocker", "Critical"),
      ]),
    },
    taskRegistry: { path: REG_TASK_PATH, text: taskRegistry([]) },
    readStatus: () => "new",
  });
  const after = selectNext(parseRoadmap(roadmap), { loadRegistries: load });

  assert.equal(
    calls.n,
    0,
    "an actionable roadmap must not read the registries",
  );
  assert.equal(after.item.source, "roadmap");
  // The ONLY difference in the whole verdict is the added `source` field.
  const strip = (r) => {
    const { source, ...rest } = r.item;
    return { ...r, item: rest };
  };
  assert.deepEqual(strip(after), strip(before));
});

test("15/SC1: `source` is present on a roadmap selection even with no loader", () => {
  const r = select(fixture("01-first-item.md"));
  assert.equal(
    r.item.source,
    "roadmap",
    "uniform shape — never an absent field",
  );
});

// ── SC2/SC3: the fallback selects when the roadmap is genuinely silent ───────

const EMPTY_ROADMAP = [
  "# PHASE 1 — MVP",
  "- [x] **9.1** Done · deps: —",
  "",
].join("\n");

function fallback({ bugs = [], tasks = [], docs = {} } = {}) {
  const { opts, reads } = registryOpts({
    bugs: bugRegistry(bugs),
    tasks: taskRegistry(tasks),
    docs,
  });
  const r = selectNext(parseRoadmap(EMPTY_ROADMAP), {
    loadRegistries: () => opts.registries,
  });
  return { r, reads };
}

test("15/SC2: an outstanding bug is selected once the roadmap is exhausted", () => {
  const { r } = fallback({
    bugs: [bugRow(7, "leak", "new")],
    docs: { "docs/bugs/bug.7.leak/bug.7.leak.md": "new" },
  });
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "B7");
  assert.equal(r.item.command, "/develop-bug");
  assert.equal(r.item.commandArg, "docs/bugs/bug.7.leak/bug.7.leak.md");
  assert.equal(r.item.source, "bug-registry");
});

test("15/SC3: an outstanding task is selected once the roadmap is exhausted", () => {
  const { r } = fallback({
    tasks: [taskRow(9, "refactor", "ready-for-development")],
    docs: {
      "docs/tasks/task.9.refactor/task.9.refactor.md": "ready-for-development",
    },
  });
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "T9");
  assert.equal(r.item.command, "/develop-task");
  assert.equal(
    r.item.commandArg,
    "docs/tasks/task.9.refactor/task.9.refactor.md",
  );
  assert.equal(r.item.source, "task-registry");
});

test("15: a `reopened` bug is eligible; an `in-progress` bug is not", () => {
  const open = fallback({
    bugs: [bugRow(7, "leak", "reopened")],
    docs: { "docs/bugs/bug.7.leak/bug.7.leak.md": "reopened" },
  });
  assert.equal(open.r.item.id, "B7");

  const mid = fallback({
    bugs: [bugRow(7, "leak", "in-progress")],
    docs: { "docs/bugs/bug.7.leak/bug.7.leak.md": "in-progress" },
  });
  assert.equal(mid.r.status, "stop");
  assert.equal(mid.r.stopReason, "roadmap-complete");
});

// ── SC4: bugs outrank tasks; ordering inside each kind is total ──────────────

test("15/SC4: a bug outranks a task, whatever their priorities say", () => {
  const { r } = fallback({
    bugs: [bugRow(9, "small", "new", "Trivial", "Low")],
    tasks: [taskRow(1, "urgent", "ready-for-development", "High")],
    docs: {
      "docs/bugs/bug.9.small/bug.9.small.md": "new",
      "docs/tasks/task.1.urgent/task.1.urgent.md": "ready-for-development",
    },
  });
  assert.equal(r.item.id, "B9", "known-broken outranks intended work");
});

test("15/SC4: bugs order by severity, then priority, then number", () => {
  const rows = [
    bugRow(1, "a", "new", "Minor", "High"),
    bugRow(2, "b", "new", "Blocker", "Low"),
    bugRow(3, "c", "new", "Major", "Low"),
    bugRow(4, "d", "new", "Major", "Critical"),
  ];
  const docs = Object.fromEntries(
    ["a", "b", "c", "d"].map((n, i) => [
      `docs/bugs/bug.${i + 1}.${n}/bug.${i + 1}.${n}.md`,
      "new",
    ]),
  );
  const forward = fallback({ bugs: rows, docs });
  assert.equal(forward.r.item.id, "B2", "Blocker first, despite Low priority");

  // Deterministic under input reordering — the order is a property of the rows,
  // not of the file.
  const reversed = fallback({ bugs: [...rows].reverse(), docs });
  assert.equal(reversed.r.item.id, "B2");
});

test("15/SC4: equal severity and priority tie-break on the lower number", () => {
  const { r } = fallback({
    bugs: [
      bugRow(8, "later", "new", "Major", "High"),
      bugRow(3, "earlier", "new", "Major", "High"),
    ],
    docs: {
      "docs/bugs/bug.8.later/bug.8.later.md": "new",
      "docs/bugs/bug.3.earlier/bug.3.earlier.md": "new",
    },
  });
  assert.equal(r.item.id, "B3");
});

test("15/SC4: tasks order by priority, then number", () => {
  const { r } = fallback({
    tasks: [
      taskRow(2, "low", "ready-for-development", "Low"),
      taskRow(9, "high", "ready-for-development", "High"),
      taskRow(4, "high2", "ready-for-development", "High"),
    ],
    docs: {
      "docs/tasks/task.2.low/task.2.low.md": "ready-for-development",
      "docs/tasks/task.9.high/task.9.high.md": "ready-for-development",
      "docs/tasks/task.4.high2/task.4.high2.md": "ready-for-development",
    },
  });
  assert.equal(r.item.id, "T4", "High before Low; 4 before 9");
});

// ── SC5: frontmatter decides, the registry row only nominates ────────────────
//
// The two demonstrably drift — three rows of THIS repo's task registry read
// `draft` while their documents read `accepted`. That is the current state of
// the file, not a hypothetical used to justify a guard. Asserted in BOTH
// directions, because a check that only catches stale-open rows would let a
// stale-closed row hide real work, which is the original bug pointed the other
// way.

test("15/SC5: registry stale-OPEN + terminal document → not selected", () => {
  const { r } = fallback({
    tasks: [taskRow(62, "shipped", "draft")], // the real drift shape
    docs: { "docs/tasks/task.62.shipped/task.62.shipped.md": "accepted" },
  });
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "roadmap-complete");
  const row = r.registryFrontier.passedOver.find((p) => p.n === 62);
  assert.match(row.reason, /document status accepted/);
});

test("15/SC5: registry stale-CLOSED + open document → selected anyway", () => {
  const { r } = fallback({
    tasks: [taskRow(70, "live", "accepted")],
    docs: {
      "docs/tasks/task.70.live/task.70.live.md": "ready-for-development",
    },
  });
  assert.equal(r.status, "selected");
  assert.equal(r.item.id, "T70");
  assert.equal(r.item.registryStatus, "accepted");
  assert.equal(r.item.documentStatus, "ready-for-development");
  assert.match(r.rationale, /frontmatter is authoritative/);
});

test("15/SC5: the eligibility floor admits every status develop-task accepts", () => {
  // The three excluded values are exactly the three `develop-task` Phase 0c
  // HALTs on. `draft` and `planned` moved to the selectable sweep in task.71:
  // both are accepted by the dispatcher, and `planned` is what `/create-task`
  // emits, so excluding it made every freshly filed task invisible to
  // `/develop-next`. The review gate did not disappear with them — it moved to
  // `develop-task` Step 2, which HALTs on NEEDS REVISION / REQUIRES REWORK.
  //
  // This sweep is the BEHAVIOURAL half of the rule; the "eligibility floor vs
  // dispatcher" block below is the STRUCTURAL half, parsing the dispatcher's own
  // table. Both are needed: this one would still pass if the dispatcher changed
  // its mind, and that one would still pass if the floor were never consulted.
  for (const status of ["ready-for-review", "accepted", "cancelled"]) {
    const { r } = fallback({
      tasks: [taskRow(5, "spec", status)],
      docs: { "docs/tasks/task.5.spec/task.5.spec.md": status },
    });
    assert.equal(r.status, "stop", `${status} must not be selectable`);
  }
  for (const status of [
    "draft",
    "planned",
    "ready-for-development",
    "in-progress",
  ]) {
    const { r } = fallback({
      tasks: [taskRow(5, "spec", status)],
      docs: { "docs/tasks/task.5.spec/task.5.spec.md": status },
    });
    assert.equal(r.status, "selected", `${status} must be selectable`);
  }
});

// The repo's own task registry holds ZERO `draft` and ZERO `planned` rows — 66
// `accepted` and 5 `ready-for-development` — because every task filed so far was
// promoted by hand. So no real corpus exercises the widened floor, and the
// fixture below has to be synthetic. The obvious alternative check ("--lint
// reports tasks 67-70 as eligible") would be VACUOUS: all four are already
// `ready-for-development`, already eligible, and pass identically before and
// after the change.

test("15/SC5: a draft row and a planned row are both eligible; priority decides", () => {
  const rows = [
    taskRow(80, "speculative", "draft", "Medium"),
    taskRow(81, "fresh", "planned", "High"),
  ];
  const docs = {
    "docs/tasks/task.80.speculative/task.80.speculative.md": "draft",
    "docs/tasks/task.81.fresh/task.81.fresh.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  // High beats Medium even though 81 > 80 — so this proves ELIGIBILITY, not the
  // ascending-number tie-break that would select T80 for free.
  assert.equal(f.selected.id, "T81");
  assert.equal(f.candidates, 2);

  // The decisive assertion: T80 is passed over for being OUTRANKED, not for
  // being outside the floor. Before task.71 both rows read
  // "outside the task eligibility floor" and nothing was selected at all.
  assert.equal(f.passedOver.length, 1);
  assert.equal(f.passedOver[0].n, 80);
  assert.doesNotMatch(
    f.passedOver[0].reason,
    /eligibility floor/,
    `a draft row must no longer be excluded by the floor — got: ${f.passedOver[0].reason}`,
  );
});

test("15/SC5: the widened floor does not disturb roadmap precedence", () => {
  // The registries are a FALLBACK, consulted only at `roadmap-complete`. Widening
  // the floor makes more rows eligible; it must not make them reachable sooner.
  const roadmap = fixture("01-first-item.md");
  const { load, calls } = countingLoader({
    bugRegistry: { path: REG_BUG_PATH, text: bugRegistry([]) },
    taskRegistry: {
      path: REG_TASK_PATH,
      text: taskRegistry([
        taskRow(80, "speculative", "draft", "Critical"),
        taskRow(81, "fresh", "planned", "Critical"),
      ]),
    },
    readStatus: () => "draft",
  });
  const r = selectNext(parseRoadmap(roadmap), { loadRegistries: load });

  assert.equal(r.item.source, "roadmap");
  assert.equal(
    calls.n,
    0,
    "an actionable roadmap must not read the registries, however wide the floor",
  );
});

test("15/SC5: a document that does not exist is never a candidate", () => {
  const { r } = fallback({
    tasks: [taskRow(5, "ghost", "ready-for-development")],
    docs: {}, // readStatus returns null
  });
  assert.equal(r.status, "stop");
  assert.match(
    r.registryFrontier.passedOver.find((p) => p.n === 5).reason,
    /document missing or unreadable/,
  );
});

// ── SC6: an item may be out of the frontier, never invisible ─────────────────

test("15/SC6: every passed-over row is listed with a reason — none is unlisted", () => {
  // Row 1 was `draft` until task.71 widened the floor to admit it. Its role in
  // this fixture is "a row outside the floor, which must still be LISTED with a
  // reason" — so it becomes `ready-for-review`, and rows 1/2/4 now spell out
  // exactly the three statuses the floor still excludes.
  const rows = [
    taskRow(1, "a", "ready-for-review"),
    taskRow(2, "b", "accepted"),
    taskRow(3, "c", "ready-for-development"),
    taskRow(4, "d", "cancelled"),
  ];
  const docs = {
    "docs/tasks/task.1.a/task.1.a.md": "ready-for-review",
    "docs/tasks/task.2.b/task.2.b.md": "accepted",
    "docs/tasks/task.3.c/task.3.c.md": "ready-for-development",
    "docs/tasks/task.4.d/task.4.d.md": "cancelled",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  assert.equal(f.selected.id, "T3");
  assert.equal(f.candidates, 4);
  assert.equal(
    f.passedOver.length,
    3,
    "every non-selected row appears exactly once",
  );
  for (const p of f.passedOver) {
    assert.ok(p.reason && p.reason.length > 0, `row ${p.n} has no reason`);
  }
  assert.deepEqual(f.passedOver.map((p) => p.n).sort(), [1, 2, 4]);
});

test("15/SC6: selection short-circuits, lint evaluates everything", () => {
  const rows = [
    taskRow(1, "a", "ready-for-development"),
    taskRow(2, "b", "ready-for-development"),
  ];
  const docs = {
    "docs/tasks/task.1.a/task.1.a.md": "ready-for-development",
    "docs/tasks/task.2.b/task.2.b.md": "ready-for-development",
  };
  const { opts, reads } = registryOpts({ tasks: taskRegistry(rows), docs });

  const sel = registryFrontier(opts.registries);
  assert.equal(sel.selected.id, "T1");
  assert.equal(
    reads.length,
    1,
    "selection stops reading at the first eligible row",
  );
  assert.match(sel.passedOver[0].reason, /not evaluated — T1 ranked higher/);

  reads.length = 0;
  const lint = registryFrontier(opts.registries, { evaluateAll: true });
  assert.equal(reads.length, 2, "lint reads every candidate document");
  assert.match(lint.passedOver[0].reason, /eligible, but T1 ranked higher/);
  assert.equal(lint.passedOver[0].eligible, true);
});

test("obs 174: a row whose notes cell records a merged PR is not re-selected, whatever the document says", () => {
  // T1 mirrors T290: merged under a waiver, document left in-progress, row annotated.
  const rows = [
    taskRow(1, "a", "planned", "High", "· PR #867 merged"),
    taskRow(2, "b", "ready-for-development"),
  ];
  const docs = {
    "docs/tasks/task.1.a/task.1.a.md": "in-progress",
    "docs/tasks/task.2.b/task.2.b.md": "ready-for-development",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });

  const sel = registryFrontier(opts.registries);
  assert.equal(
    sel.selected.id,
    "T2",
    "the merged row is skipped, the next one wins",
  );
  const skipped = sel.passedOver.find((p) => p.n === 1);
  assert.equal(skipped.eligible, false);
  assert.match(skipped.reason, /PR #867 merged/);
});

test("task.335: a row whose notes cell reads `PR #N accepted` (an in-PR tick that reached the base with its merge) is passed over, and the reason quotes that phrase", () => {
  const rows = [
    taskRow(1, "a", "planned", "High", "· PR #867 accepted"),
    taskRow(2, "b", "ready-for-development"),
  ];
  const docs = {
    "docs/tasks/task.1.a/task.1.a.md": "in-progress",
    "docs/tasks/task.2.b/task.2.b.md": "ready-for-development",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const sel = registryFrontier(opts.registries);
  assert.equal(sel.selected.id, "T2");
  const skipped = sel.passedOver.find((p) => p.n === 1);
  assert.equal(skipped.eligible, false);
  assert.match(skipped.reason, /PR #867 accepted/);
});

test("task.335: mergedPrNote reads both wordings and returns the phrase as written; parseDepCell reads neither as a dependency", async () => {
  const { mergedPrNote, parseDepCell: dep } = await import(
    pathToFileURL(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "..",
        "..",
        "..",
        "skills/develop-next/scripts/select-next.mjs",
      ),
    ).href
  );
  assert.equal(mergedPrNote("| 1 | x | · PR #12 merged |"), "PR #12 merged");
  assert.equal(
    mergedPrNote("| 1 | x | · PR #12 accepted |"),
    "PR #12 accepted",
  );
  assert.equal(mergedPrNote("| 1 | x | PR #12 opened |"), null);
  assert.equal(mergedPrNote("| 1 | x | PR #12 acceptedly |"), null);
  for (const w of ["merged", "accepted"])
    assert.deepEqual(dep(`task.66 · PR #289 ${w}`, "task"), [
      { kind: "task", n: 66 },
    ]);
});

test("task.346: mergedPrNotes reads every note in row order; mergedPrNote is its first; the global pattern keeps no state between calls", async () => {
  const { mergedPrNote, mergedPrNotes } = await import(
    pathToFileURL(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "..",
        "..",
        "..",
        "skills/develop-next/scripts/select-next.mjs",
      ),
    ).href
  );
  const two = "| 1 | x | PR #10 merged · PR #20 accepted |";
  assert.deepEqual(mergedPrNotes(two), ["PR #10 merged", "PR #20 accepted"]);
  // A second call on the same string answers the same: no `lastIndex` carried between calls.
  assert.deepEqual(mergedPrNotes(two), ["PR #10 merged", "PR #20 accepted"]);
  assert.deepEqual(mergedPrNotes("| 1 | x | PR #12 opened |"), []);
  assert.deepEqual(mergedPrNotes("| 1 | x | PR #12 acceptedly |"), []);
  assert.deepEqual(mergedPrNotes(null), []);
  assert.equal(mergedPrNote(two), "PR #10 merged");
  assert.equal(mergedPrNote("| 1 | x | PR #12 opened |"), null);
});

test("obs 174: a row with no merge note and an in-progress document is still selected", () => {
  // The negative half: the check must not widen into skipping all in-progress work.
  const rows = [taskRow(1, "a", "planned", "High", "task 5")];
  const docs = { "docs/tasks/task.1.a/task.1.a.md": "in-progress" };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  assert.equal(registryFrontier(opts.registries).selected.id, "T1");
});

// ── SC7: absent, empty and malformed registries degrade, never halt ──────────

test("15/SC7: an absent or empty registry yields no rows and never throws", () => {
  for (const text of ["", null, undefined, "   \n\n"]) {
    const p = parseRegistry(text, "task", REG_TASK_PATH);
    assert.deepEqual(p.rows, []);
    assert.deepEqual(p.malformed, []);
  }
  const { r } = fallback({});
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "roadmap-complete");
});

test("15/SC7: a header-only registry and one with no table are both empty", () => {
  assert.deepEqual(
    parseRegistry(taskRegistry([]), "task", REG_TASK_PATH).rows,
    [],
  );
  assert.deepEqual(
    parseRegistry(
      "# Task Registry\n\nProse only, no table.\n",
      "task",
      REG_TASK_PATH,
    ).rows,
    [],
  );
});

test("15/SC7: one malformed row does not suppress the well-formed rows around it", () => {
  const p = parseRegistry(
    taskRegistry([
      taskRow(1, "good", "ready-for-development"),
      "| 2 | No link at all | ready-for-development | infra | High | 2026-08-29 | — | — |",
      taskRow(3, "alsogood", "ready-for-development"),
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((x) => x.n),
    [1, 3],
  );
  assert.equal(p.malformed.length, 1);
  assert.equal(p.malformed[0].n, 2);
  assert.match(p.malformed[0].reason, /no \[title\]\(story\|task\|bug/);
});

test("15/SC7: a malformed row is passed over with a reason, never silently dropped", () => {
  const { opts } = registryOpts({
    tasks: taskRegistry([
      "| 2 | No link | ready-for-development | infra | High | 2026-08-29 | — | — |",
    ]),
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });
  assert.equal(f.selected, null);
  assert.equal(f.passedOver.length, 1);
  assert.match(f.passedOver[0].reason, /malformed row/);
});

test("15/SC7: a registry whose rows are all terminal selects nothing", () => {
  const { r } = fallback({
    bugs: [bugRow(1, "a", "closed"), bugRow(2, "b", "closed")],
    docs: {
      "docs/bugs/bug.1.a/bug.1.a.md": "closed",
      "docs/bugs/bug.2.b/bug.2.b.md": "closed",
    },
  });
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "roadmap-complete");
});

test("15/SC7: a pipe table inside a fenced block is an example, not the registry", () => {
  const text = [
    "# Task Registry",
    "",
    "```markdown",
    taskRow(99, "sample", "ready-for-development"),
    "```",
    "",
    "## Registry",
    "",
    "| #   | Title | Status | Category | Priority | Created | Issue | Deps |",
    "| --- | ----- | ------ | -------- | -------- | ------- | ----- | ---- |",
    taskRow(1, "real", "ready-for-development"),
    "",
  ].join("\n");
  const p = parseRegistry(text, "task", REG_TASK_PATH);
  assert.deepEqual(
    p.rows.map((x) => x.n),
    [1],
    "the fenced sample row must not enter the frontier",
  );
});

test("15/SC7: an unrecognised severity or priority sorts last, it does not throw", () => {
  const { r } = fallback({
    bugs: [
      bugRow(1, "typo", "new", "Sever", "Urgnt"),
      bugRow(2, "sane", "new", "Minor", "Low"),
    ],
    docs: {
      "docs/bugs/bug.1.typo/bug.1.typo.md": "new",
      "docs/bugs/bug.2.sane/bug.2.sane.md": "new",
    },
  });
  assert.equal(r.item.id, "B2", "the parseable row outranks the typo'd one");
});

// ── SC8: roadmap-complete now means genuinely exhausted ──────────────────────

test("15/SC8: roadmap-complete is returned only when the registries are empty too", () => {
  const { r } = fallback({});
  assert.equal(r.stopReason, "roadmap-complete");
  assert.match(r.detail, /no outstanding registry item/);
  assert.equal(r.registryFrontier.passedOver.length, 0);
});

test("15/SC8: with no loader supplied, behaviour is exactly today's", () => {
  const r = selectNext(parseRoadmap(EMPTY_ROADMAP));
  assert.equal(r.stopReason, "roadmap-complete");
  assert.equal(r.detail, "no actionable candidate rows in any phase");
  assert.equal(r.registryFrontier, undefined);
});

// ── SC10: --batch never sees a registry item ────────────────────────────────

test("15/SC10: --batch is unchanged — registry items carry no touches: data", () => {
  const before = selectBatch(parseRoadmap(BATCH_ROADMAP));
  const after = selectBatch(parseRoadmap(BATCH_ROADMAP), {});
  assert.deepEqual(after, before);
  // selectBatch takes no registry loader at all: there is no way to inject one,
  // so a registry row cannot reach a batch even by mistake.
  const withLoader = selectBatch(parseRoadmap(EMPTY_ROADMAP), {
    loadRegistries: () => {
      throw new Error("selectBatch must never consult the registries");
    },
  });
  assert.deepEqual(withLoader.batch, []);
  const empty = selectBatch(parseRoadmap(EMPTY_ROADMAP));
  assert.deepEqual(empty.batch, [], "an exhausted roadmap batches nothing");
  // The operator sees this detail as the reason for a STOP. On a registry-only
  // frontier — the normal state while no phase is open — "no ready rows" alone
  // reads as "nothing to do", while /develop-next would select. Name the route.
  assert.match(
    empty.detail,
    /single-select only/,
    "the empty-batch detail must say the registry fallback is single-select",
  );
  assert.match(
    empty.detail,
    /develop-next(?![-\w])/,
    "…and name /develop-next as the route",
  );
});

// ── frontmatter reading ─────────────────────────────────────────────────────

test("15: parseFrontmatterStatus reads one scalar and tolerates the rest", () => {
  assert.equal(parseFrontmatterStatus("---\nstatus: new\n---\n# Bug"), "new");
  assert.equal(
    parseFrontmatterStatus("---\nstatus: 'Accepted'\n---\n"),
    "accepted",
  );
  assert.equal(
    parseFrontmatterStatus(
      "---\nstatus: new # bug lifecycle: new → closed\n---\n",
    ),
    "new",
    "a trailing comment is not part of the value",
  );
  assert.equal(parseFrontmatterStatus("---\nid: task.5\n---\n"), null);
  assert.equal(parseFrontmatterStatus("# No frontmatter\n"), null);
  assert.equal(parseFrontmatterStatus(""), null);
  assert.equal(parseFrontmatterStatus(null), null);
});

test("15: registry hrefs resolve relative to the registry file, not the CWD", () => {
  const p = parseRegistry(
    bugRegistry([bugRow(4, "x", "new")]),
    "bug",
    "docs/bugs/bug-registry.md",
  );
  assert.equal(p.rows[0].path, "docs/bugs/bug.4.x/bug.4.x.md");
});

// ── 16: QA cycle-1 fixes (task.65 gate 1) ────────────────────────────────────

// ── H1: eligibility floor vs dispatcher — `===` for tasks, `⊆` for bugs ───────
//
// The frontier names a command, so a status that command refuses produces a
// selection nothing can act on. `develop-task` Phase 0c HALTs on
// `Ready for Review`, and `/develop-next` leaves its run-state file in place
// across a pipeline HALT — so an unattended loop would stop at such an item and
// resume at the same one next invocation. It could not self-recover.
//
// The relation was `⊆` on both axes until task.71. It is now `===` on the TASK
// axis: a strict subset is a gap the selector cannot explain, because it refuses
// work the dispatcher would accept, and the one status that mattered — `planned`,
// what `/create-task` actually emits — sat in that gap, making every freshly
// filed task invisible to `/develop-next`. Equality also catches OVER-widening,
// which `⊆` never could: adding `accepted` to the floor now fails here.
//
// The BUG axis deliberately keeps `⊆`. See the bug test below for the measured
// gap and why closing it is a different change.
//
// This test parses the DISPATCHERS' OWN status tables rather than restating
// them, so it re-checks itself if either pipeline changes what it accepts. Both
// sources are git-tracked: `.agents/skills/` is a gitignored symlink, and a test
// reading through it would pass locally and fail in CI, which is the most
// expensive shape a defect can take.

const STEP0_TASK = path.join(
  REPO_ROOT,
  "shared",
  "resources",
  "develop-pipeline-step-0-resolve-and-prepare.md",
);
const STEP0_BUG = path.join(
  REPO_ROOT,
  "skills",
  "develop-bug",
  "references",
  "develop-bug-step-0-resolve-bug.md",
);

/** `Ready for Development` → `ready-for-development`; `accepted` → `accepted`. */
const kebab = (v) => v.trim().toLowerCase().replace(/\s+/g, "-");

/**
 * Statuses a dispatcher's status table says it PROCEEDS on.
 *
 * A table row is `| \`Status\` | Action |`. A row whose action mentions HALT is a
 * refusal; anything else proceeds. A status cell may name several values
 * (`` `Ready for Review` / `accepted` ``), so split on the slash.
 */
function proceedStatuses(markdown, sectionHeading) {
  let body = markdown;
  if (sectionHeading) {
    const start = markdown.indexOf(sectionHeading);
    assert.ok(start > -1, `section ${sectionHeading} not found`);
    const after = markdown.slice(start + sectionHeading.length);
    const nextHeading = after.search(/\n#{1,4}\s/);
    body = nextHeading === -1 ? after : after.slice(0, nextHeading);
  }
  const proceed = new Set();
  let sawRow = false;
  for (const line of body.split("\n")) {
    const m = line.match(/^\|\s*(`[^|]*`(?:\s*\/\s*`[^|]*`)*)\s*\|(.*)\|\s*$/);
    if (!m) continue;
    sawRow = true;
    const action = m[2];
    if (/HALT/i.test(action)) continue;
    for (const v of m[1].split("/")) {
      const name = v.replace(/`/g, "").trim();
      if (name) proceed.add(kebab(name));
    }
  }
  assert.ok(sawRow, "no status-table rows parsed — the table shape changed");
  return proceed;
}

test("16/H1: the task eligibility floor EQUALS what develop-task proceeds on", () => {
  const md = readFileSync(STEP0_TASK, "utf-8");
  // The develop-task variant of the "Autonomous status handling" table.
  const idx = md.indexOf("**Autonomous status handling:**");
  assert.ok(idx > -1, "autonomous status handling section not found");
  const proceed = proceedStatuses(md.slice(idx), "#### develop-task");

  // Both guards below predate task.71 and are what stops an empty or mangled
  // parse from satisfying the comparison VACUOUSLY. `proceedStatuses` already
  // asserts `sawRow`; these two pin the CONTENT. Converting ⊆ to === made them
  // more load-bearing, not less: two empty sets are equal, so without an anchor
  // a table-shape change would turn this test green by parsing nothing at all.
  assert.ok(
    proceed.has("ready-for-development") && proceed.has("in-progress"),
    `parsed proceed-set looks wrong: ${[...proceed].join(", ")}`,
  );
  assert.ok(
    !proceed.has("ready-for-review"),
    "develop-task is documented as HALTing on Ready for Review — if that changed, revisit the floor",
  );

  // Two-way equality. ⊆ could only catch UNDER-widening (a floor status the
  // dispatcher refuses); it was blind to OVER-restriction (a status the
  // dispatcher accepts that the floor withholds), which is precisely how
  // `planned` — what `/create-task` emits — stayed outside the frontier.
  const onlyInFloor = [...TASK_ELIGIBLE_STATUSES].filter(
    (v) => !proceed.has(v),
  );
  const onlyInDispatcher = [...proceed].filter(
    (v) => !TASK_ELIGIBLE_STATUSES.has(v),
  );

  assert.deepStrictEqual(
    { onlyInFloor, onlyInDispatcher },
    { onlyInFloor: [], onlyInDispatcher: [] },
    `the task eligibility floor and develop-task's accepted set have diverged.\n` +
      `  only in floor:      ${onlyInFloor.join(", ") || "(none)"}\n` +
      `      → the frontier would nominate work the dispatcher refuses; an\n` +
      `        unattended loop would HALT on it and resume at the same item.\n` +
      `  only in dispatcher: ${onlyInDispatcher.join(", ") || "(none)"}\n` +
      `      → the selector refuses work develop-task would accept; that work is\n` +
      `        invisible to /develop-next until a human promotes it by hand.\n` +
      `  If a divergence is deliberate, say so here and in select-next.mjs — it\n` +
      `  must not drift in silently.`,
  );
});

// The bug axis keeps a divergence the task axis was made to close, and the
// reason is SEMANTIC before it is about risk.
//
// `develop-task` says of its pre-work statuses:
//   Draft → "Proceed — Step 2 (/review-task) will validate and update the
//            status autonomously."
// That is a claim that unstarted work is waiting. Nominating it is right, which
// is why task.71 made the task floor EQUAL that set.
//
// `develop-bug` says of the two statuses in this gap:
//   in-progress  → "Proceed — a prior run may have started; resume-aware."
//   ready-for-qa → "Proceed directly toward verification IF A FIX ALREADY
//                   EXISTS; else re-verify the fix record."
// Those are resume affordances — written so a re-invoked pipeline does not HALT
// on its own half-finished work. They are not a claim that work is available to
// pick up. Selecting on them would hand an unattended loop a bug a human may be
// actively holding, or one whose fix is written and only awaiting verification.
//
// So the equality rule is not a universal law the bug axis has failed to obey.
// It is the right rule for a dispatcher whose pre-work statuses mean "not
// started", and the wrong one for a dispatcher whose extra statuses mean
// "already in flight".
//
//   develop-bug proceeds on : new, reopened, in-progress, ready-for-qa
//   BUG_ELIGIBLE_STATUSES   : new, reopened
//   gap                     : in-progress, ready-for-qa   ← asserted exactly
//
// The gap may still be closed deliberately. This assertion failing is how that
// decision gets recorded, not a reason to avoid making it.
test("16/H1: the bug-axis gap is exactly {in-progress, ready-for-qa}", () => {
  const proceed = proceedStatuses(readFileSync(STEP0_BUG, "utf-8"), null);

  // Anti-vacuity guard — PREDATES the exact assertion below and is not made
  // redundant by it. The discriminating case is a parse that DROPS `new` or
  // `reopened`: `proceed` becomes {reopened, in-progress, ready-for-qa}, so the
  // gap is still exactly {in-progress, ready-for-qa} and `deepStrictEqual`
  // PASSES — the dispatcher has silently lost a status and only this guard
  // notices. (Verified: delete the `new` row from develop-bug's table and
  // remove these four lines, and this test goes green.) A parse that RENAMES a
  // row instead is caught by both, so it does not prove the guard is needed.
  assert.ok(
    proceed.has("new") && proceed.has("reopened"),
    `parsed proceed-set looks wrong: ${[...proceed].join(", ")}`,
  );

  // The gap is asserted EXACTLY, not as a subset. `⊆` held for every possible
  // widening of the dispatcher, so it was silent about the one change it existed
  // to notice. Both directions now fail:
  //   gap grew   → develop-bug gained a status the floor ignores
  //   gap shrank → someone changed the floor; that is a policy decision, not a
  //                passing side effect
  const gap = [...proceed].filter((v) => !BUG_ELIGIBLE_STATUSES.has(v)).sort();

  assert.deepStrictEqual(
    gap,
    ["in-progress", "ready-for-qa"],
    `the bug-axis gap is no longer exactly {in-progress, ready-for-qa}.\n` +
      `  parsed dispatcher set: ${[...proceed].sort().join(", ")}\n` +
      `  eligibility floor:     ${[...BUG_ELIGIBLE_STATUSES].sort().join(", ")}\n` +
      `  gap now:               ${gap.join(", ") || "(empty)"}\n` +
      `  If develop-bug gained a status, decide whether the floor should follow —\n` +
      `  and read the comment above before assuming it should.\n` +
      `  If the floor changed, say why here; closing this gap is deliberate work.`,
  );
});

test("16/H1: a ready-for-review task is not selected", () => {
  const { r } = fallback({
    tasks: [taskRow(9, "awaiting-qa", "ready-for-review")],
    docs: {
      "docs/tasks/task.9.awaiting-qa/task.9.awaiting-qa.md": "ready-for-review",
    },
  });
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "roadmap-complete");
  assert.match(
    r.registryFrontier.passedOver.find((p) => p.n === 9).reason,
    /document status ready-for-review — outside the task eligibility floor/,
  );
});

// ── M2: a typo'd id is a malformed row, not an invisible one ────────────────

test("16/M2: a non-numeric id row is reported, not silently skipped", () => {
  const p = parseRegistry(
    taskRegistry([
      taskRow(1, "good", "ready-for-development"),
      // The prefixed form the roadmap uses — an easy thing to carry across by
      // hand. Previously indistinguishable from the header row, so it vanished.
      "| T65 | [Task 65](task.65.x/task.65.x.md) | ready-for-development | infra | High | x | — | — |",
      taskRow(3, "alsogood", "ready-for-development"),
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((x) => x.n),
    [1, 3],
    "the well-formed rows around it still parse",
  );
  assert.equal(
    p.malformed.length,
    1,
    "the typo'd row is REPORTED, not skipped",
  );
  assert.match(p.malformed[0].reason, /id cell "T65" is not a number/);
  assert.equal(p.malformed[0].line, 8);
});

test("16/M2: the header row itself is still not reported as malformed", () => {
  const p = parseRegistry(
    taskRegistry([taskRow(1, "good", "ready-for-development")]),
    "task",
    REG_TASK_PATH,
  );
  assert.equal(p.malformed.length, 0, "a header is a header, not a bad row");
  assert.equal(p.rows.length, 1);
});

test("16/M2: a typo'd row reaches --lint rather than disappearing", () => {
  const { opts } = registryOpts({
    tasks: taskRegistry([
      "| T65 | [Task 65](task.65.x/task.65.x.md) | ready-for-development | infra | High | x | — | — |",
    ]),
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });
  assert.equal(f.selected, null);
  assert.equal(
    f.passedOver.length,
    1,
    "no row may be both ineligible and unlisted (SC6)",
  );
  assert.match(f.passedOver[0].reason, /not a number/);
});

// ── M3: columns are read by NAME when a header exists ───────────────────────

test("16/M3: a consumer registry with reordered columns reads correctly", () => {
  // Priority and Category swapped relative to this repo's own layout.
  const swapped = [
    "| #   | Title | Status | Priority | Category | Created |",
    "| --- | ----- | ------ | -------- | -------- | ------- |",
    "| 7 | [T](task.7.a/task.7.a.md) | ready-for-development | High | infra | 2026-01-01 |",
  ].join("\n");
  const p = parseRegistry(swapped, "task", REG_TASK_PATH);
  assert.equal(p.rows.length, 1);
  assert.equal(
    p.rows[0].priority,
    "High",
    "priority must come from the Priority column, not from position 4",
  );
  assert.equal(p.rows[0].registryStatus, "ready-for-development");
});

test("16/M3: reordered columns actually change the ORDER, not just the field", () => {
  const reg = [
    "| #   | Title | Status | Priority | Category | Created |",
    "| --- | ----- | ------ | -------- | -------- | ------- |",
    "| 1 | [Low](task.1.low/task.1.low.md) | ready-for-development | Low | infra | x |",
    "| 2 | [High](task.2.high/task.2.high.md) | ready-for-development | High | infra | x |",
  ].join("\n");
  const { opts } = registryOpts({
    tasks: reg,
    docs: {
      "docs/tasks/task.1.low/task.1.low.md": "ready-for-development",
      "docs/tasks/task.2.high/task.2.high.md": "ready-for-development",
    },
  });
  const f = registryFrontier(opts.registries);
  assert.equal(
    f.selected.id,
    "T2",
    "the High-priority row must win; reading position 4 would have made both 'infra' and tie on number",
  );
});

test("16/M3: bug severity is read by name too", () => {
  const reg = [
    "| #   | Title | Status | Priority | Severity | Created |",
    "| --- | ----- | ------ | -------- | -------- | ------- |",
    "| 1 | [A](bug.1.a/bug.1.a.md) | new | Low | Minor | x |",
    "| 2 | [B](bug.2.b/bug.2.b.md) | new | Low | Blocker | x |",
  ].join("\n");
  const { opts } = registryOpts({
    bugs: reg,
    docs: {
      "docs/bugs/bug.1.a/bug.1.a.md": "new",
      "docs/bugs/bug.2.b/bug.2.b.md": "new",
    },
  });
  const f = registryFrontier(opts.registries);
  assert.equal(f.selected.id, "B2", "Blocker outranks Minor at equal priority");
});

test("16/M3: a headerless table still parses at the documented positions", () => {
  // No separator row, so no header is ever promoted — the fallback must hold.
  const headerless =
    "| 4 | [T](task.4.a/task.4.a.md) | ready-for-development | infra | High | x | — | — |";
  const p = parseRegistry(headerless, "task", REG_TASK_PATH);
  assert.equal(p.rows.length, 1);
  assert.equal(p.rows[0].priority, "High");
  assert.equal(p.rows[0].registryStatus, "ready-for-development");
});

test("16/M3: a header missing a known column warns rather than reading blind", () => {
  const noPriority = [
    "| #   | Title | Status | Category | Created |",
    "| --- | ----- | ------ | -------- | ------- |",
    "| 4 | [T](task.4.a/task.4.a.md) | ready-for-development | infra | 2026-01-01 |",
  ].join("\n");
  const p = parseRegistry(noPriority, "task", REG_TASK_PATH);
  assert.equal(p.rows.length, 1);
  assert.equal(p.warnings.length, 1);
  assert.match(p.warnings[0], /names no priority column/);
});

// ── bug 38 (#681): a header the parser cannot fully map ──────────────────────

const shaped = (header, ...rows) =>
  [header, header.replace(/[^|]+/g, "---"), ...rows].join("\n");
const L1 = "[T](task.1.a/task.1.a.md)";

test("bug 38: a title column headed Task keeps the rest of the header's names", () => {
  const p = parseRegistry(
    shaped(
      "| ID | Task | Category | Priority | Status | Depends on |",
      `| 1 | ${L1} | other | Low | Planned | task.9 |`,
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.malformed, []);
  assert.equal(p.warnings.length, 1);
  const [r] = p.rows;
  assert.equal(r.registryStatus, "planned");
  assert.equal(r.statusByName, true);
  assert.equal(r.priority, "Low");
  assert.deepEqual(r.deps, [{ kind: "task", n: 9 }]);
});

test("bug 38: in `| Task | Title |` the Task column is the number", () => {
  const p = parseRegistry(
    shaped(
      "| Task | Title | Category | Priority | Status |",
      `| 1 | ${L1} | other | Low | Planned |`,
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.equal(p.rows.length, 1);
  assert.equal(p.rows[0].registryStatus, "planned");
  assert.equal(p.rows[0].priority, "Low");
  assert.match(p.warnings.join("\n"), /names no id column/);
});

test("bug 38: an unknown title header keeps the names it does know, and warns once", () => {
  const p = parseRegistry(
    shaped(
      "| ID | Titel | Category | Priority | Status |",
      `| 1 | ${L1} | other | Low | Planned |`,
      `| 2 | [T](task.2.a/task.2.a.md) | other | High | Draft |`,
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => [r.n, r.registryStatus, r.priority]),
    [
      [1, "planned", "Low"],
      [2, "draft", "High"],
    ],
  );
  assert.equal(p.warnings.length, 1, p.warnings.join("\n"));
  assert.match(p.warnings[0], /names no title column/);
});

test("bug 38: a status read by position says so, and a claimed position is not read twice", () => {
  const p = parseRegistry(
    shaped(
      "| Nr | Titel | Stand | Area | Document | Created |",
      `| 1 | ${L1} | planned | x | — | 2026-01-01 |`,
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.equal(p.rows[0].statusByName, false);
  assert.equal(p.rows[0].registryStatus, "planned");
  assert.equal(p.rows[0].priority, null, "position 4 is the Document column");
});

test("bug 38: a numbered table that is not a registry stays silent", () => {
  const p = parseRegistry(
    shaped("| Step | What | Status |", "| one | do it | open |"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p, { rows: [], malformed: [], warnings: [] });
});

test("bug 38: a row that links another item is malformed when the header is partly guessed", () => {
  const p = parseRegistry(
    shaped(
      "| Order | Nr | Title | Status | Document |",
      "| 1 | 42 | Forty-two | planned | `docs/tasks/task.42.x/task.42.x.md` |",
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.rows, []);
  assert.match(p.malformed[0].reason, /links task\.42, not task\.1/);
});

test("bug 38: a related-item column after an unknown title is not the title", () => {
  const p = parseRegistry(
    shaped(
      "| # | Description | Status | Category | Priority | Bug |",
      `| 1 | ${L1} | planned | other | Low | [B](../bugs/bug.4.x/bug.4.x.md) |`,
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.path),
    ["docs/tasks/task.1.a/task.1.a.md"],
  );
});

test("bug 38: a row is reported, not skipped, when a named column holds the id's position", () => {
  const p = parseRegistry(
    shaped(
      "| Priority | Nr | Title | Status | Document |",
      "| 1 | 42 | Forty-two | planned | `docs/tasks/task.42.x/task.42.x.md` |",
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.rows, []);
  assert.equal(p.malformed.length, 1);
});

test("bug 38: dependencies under an unknown name are still read at their position", () => {
  // Dropped, they let a blocked task be selected.
  for (const title of ["Task", "Item", "**Title**"]) {
    const p = parseRegistry(
      shaped(
        `| # | ${title} | Status | Category | Priority | Created | Issue | Dependencies |`,
        `| 1 | ${L1} | planned | x | High | 2026-01-01 | — | task.6 |`,
      ),
      "task",
      REG_TASK_PATH,
    );
    assert.deepEqual(p.rows[0].deps, [{ kind: "task", n: 6 }], title);
  }
});

test("bug 38: a Story or Bug column before an unknown title is not read as the title", () => {
  for (const [header, row] of [
    [
      "| # | Status | Story | Summary | Priority |",
      `| 1 | planned | [S](../stories/story.1.2.3.foo.md) | ${L1} | High |`,
    ],
    [
      "| ID | Priority | Story | Summary | Status |",
      `| 1 | High | [S](../stories/story.1.2.3.foo.md) | ${L1} | planned |`,
    ],
    [
      "| ID | Status | Bug | Summary | Priority |",
      `| 1 | planned | [B](../bugs/bug.4.x/bug.4.x.md) | ${L1} | High |`,
    ],
  ]) {
    const p = parseRegistry(shaped(header, row), "task", REG_TASK_PATH);
    assert.deepEqual(p.rows, [], header);
    assert.equal(p.malformed.length, 1, header);
  }
});

test("bug 38: a bug filed under a task is a row's own document", () => {
  const p = parseRegistry(
    shaped(
      "| # | Summary | Status | Severity | Priority |",
      "| 3 | [Z](../tasks/task.7.y/task.7.bug.1.z.md) | new | Major | High |",
    ),
    "bug",
    "docs/bugs/bug-registry.md",
  );
  assert.deepEqual(p.malformed, []);
  assert.equal(p.rows.length, 1);
});

test("bug 38: a table that follows another with no line between is read by its own header", () => {
  // Row 1 links task.2. Its own header names the id and the title, so that is not judged.
  const p = parseRegistry(
    [
      shaped("| ID | Titel | Category | Priority | Status |"),
      shaped(
        "| ID | Title | Status | Category | Priority |",
        "| 1 | [T](task.2.a/task.2.a.md) | planned | other | Low |",
      ),
    ].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.warnings, []);
  assert.equal(p.rows[0].registryStatus, "planned");
});

test("bug 38: an id or title named out of its place does not take over the table", () => {
  // The later column holds a tracker key or an owner. Trusted, it dropped every row in silence.
  for (const [header, last] of [
    [
      "| Task | Summary | Status | Category | Priority | Created | ID |",
      "P-31",
    ],
    ["| Task | Summary | Status | Category | Priority | Created | # |", "31"],
    [
      "| Task ID | Summary | Status | Category | Priority | Created | Name |",
      "me",
    ],
  ]) {
    const p = parseRegistry(
      shaped(
        header,
        `| 1 | ${L1} | planned | infra | High | 2026-01-01 | ${last} |`,
      ),
      "task",
      REG_TASK_PATH,
    );
    assert.deepEqual(p.malformed, [], header);
    assert.deepEqual(
      p.rows.map((r) => [r.n, r.registryStatus, r.priority]),
      [[1, "planned", "High"]],
      header,
    );
  }
});

test("bug 38: a header with no known name is read by position, without a warning", () => {
  const p = parseRegistry(
    shaped(
      "| **#** | **Title** | **Status** | **Category** | **Priority** |",
      `| 1 | ${L1} | planned | other | Low |`,
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.warnings, []);
  assert.equal(p.rows[0].registryStatus, "planned");
  assert.equal(p.rows[0].statusByName, false);
});

test("bug 38: a side table headed Item, with no Status, stays silent", () => {
  const p = parseRegistry(
    shaped("| # | Item | Meaning |", "| a | b | c |", "| x | y | z |"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p, { rows: [], malformed: [], warnings: [] });
});

test("bug 38: a header's names end with its table", () => {
  const p = parseRegistry(
    [
      shaped(
        "| ID | Titel | Category | Priority | Status |",
        `| 1 | ${L1} | other | Low | Planned |`,
      ),
      "",
      "| 2 | [T](task.2.a/task.2.a.md) | draft | other | High |",
    ].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => [r.n, r.registryStatus, r.priority, r.statusByName]),
    [
      [1, "planned", "Low", true],
      [2, "draft", "High", false],
    ],
  );
});

test("bug 38: an escaped pipe stays inside its cell", () => {
  const p = parseRegistry(
    shaped(
      "| # | Title | Status | Category | Priority |",
      `| 1 | [allow env \\| grep](task.1.a/task.1.a.md) | planned | other | Low |`,
      `| 2 | ${L1} a \\| b | planned | other | High |`,
      `| 3 | ${L1} | planned | other | High \\|`,
    ),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.malformed, []);
  assert.deepEqual(
    p.rows.map((r) => [r.n, r.registryStatus, r.priority]),
    [
      [1, "planned", "Low"],
      [2, "planned", "High"],
      [3, "planned", "High \\|"],
    ],
  );
});

// ── L4: the work-item href test is shared with the roadmap parser ───────────

test("16/L4: a preceding non-work-item link never wins over the work-item one", () => {
  // The realistic shape: a title that cites something before naming the item.
  const p = parseRegistry(
    taskRegistry([
      "| 1 | [design notes](../../.agents/plans/x.md) — [T](task.1.a/task.1.a.md) | ready-for-development | infra | High | x | — | — |",
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.equal(p.rows.length, 1);
  assert.equal(
    p.rows[0].path,
    "docs/tasks/task.1.a/task.1.a.md",
    "the first .md href is not the work item — the first WORK-ITEM href is",
  );
});

test("16/L4: a genuinely nested link degrades to malformed, not to a wrong path", () => {
  // Nested links are not valid markdown, and `MD_LINK_RE` cannot span the inner
  // `]`, so only the INNER href is visible. The honest outcome is to report the
  // row rather than resolve it to `notes.md` and dispatch something wrong — and
  // that is exactly what the work-item filter now buys: before it, this row
  // resolved to `docs/tasks/notes.md` and was silently rejected downstream as
  // "document missing", which named the wrong cause.
  const p = parseRegistry(
    taskRegistry([
      "| 1 | [See [notes](notes.md) here](task.1.a/task.1.a.md) | ready-for-development | infra | High | x | — | — |",
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.equal(p.rows.length, 0);
  assert.equal(p.malformed.length, 1);
  assert.match(p.malformed[0].reason, /no \[title\]\(story\|task\|bug/);
});

test("16/L4: a title whose only link is not a work item is malformed", () => {
  const p = parseRegistry(
    taskRegistry([
      "| 1 | [Design](../../.agents/plans/design.md) | ready-for-development | infra | High | x | — | — |",
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.equal(p.rows.length, 0);
  assert.equal(p.malformed.length, 1);
  assert.match(p.malformed[0].reason, /no \[title\]\(story\|task\|bug/);
});

// ── 17: column state is scoped to ONE table (task.65 gate 2, N1) ─────────────
//
// The M2 fix (§16) introduced this: `cols` was assigned when a header was
// promoted and never cleared, so once ANY header had been seen every later
// table row in the document was parsed as registry data. A `## Notes` key/value
// table produced spurious "malformed row" entries, and a second registry
// section's own header was reported as `id cell "#" is not a number`.
//
// It could not select anything wrong — malformed rows never become candidates —
// but it polluted the `--lint` report the SC6 visibility guarantee rests on.
// That is the invisible-row defect M2 fixed, pointed the other way: M2 made real
// rows visible, and in doing so made NON-rows falsely visible.
//
// These tests exist because the suite was green 113/113 both with and without
// the remedy, which is why the fix cycle that introduced it did not notice.

const REG_HEAD = [
  "| #   | Title | Status | Category | Priority | Created | Issue | Deps |",
  "| --- | ----- | ------ | -------- | -------- | ------- | ----- | ---- |",
];
const regRow = (n) =>
  `| ${n} | [T](task.${n}.a/task.${n}.a.md) | ready-for-development | infra | High | x | — | — |`;

test("17/N1: a key/value table AFTER the registry contributes nothing", () => {
  const p = parseRegistry(
    [
      ...REG_HEAD,
      regRow(1),
      "",
      "## Notes",
      "",
      "| Key | Meaning |",
      "| --- | ------- |",
      "| foo | bar |",
      "",
    ].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.n),
    [1],
  );
  assert.equal(
    p.malformed.length,
    0,
    "a documentation table is not a registry row — it must not reach --lint",
  );
});

test("17/N1: a term/definition table after the registry contributes nothing", () => {
  const p = parseRegistry(
    [
      ...REG_HEAD,
      regRow(1),
      "",
      "## Notes",
      "",
      "| Term | Definition |",
      "| ---- | ---------- |",
      "| SC | success criterion |",
      "",
    ].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.n),
    [1],
  );
  assert.equal(p.malformed.length, 0);
});

test("17/N1: a second registry section parses, header and all", () => {
  const p = parseRegistry(
    [
      ...REG_HEAD,
      regRow(1),
      "",
      "## Archived",
      "",
      ...REG_HEAD,
      regRow(2),
      "",
    ].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.n),
    [1, 2],
    "both sections' rows parse",
  );
  assert.equal(
    p.malformed.length,
    0,
    'the second section\'s header is a header, not `id cell "#" is not a number`',
  );
});

test("17/N1: a stray table's rows never reach --lint as passed-over rows", () => {
  const { opts } = registryOpts({
    tasks: [
      ...REG_HEAD,
      regRow(1),
      "",
      "## Notes",
      "",
      "| Key | Meaning |",
      "| --- | ------- |",
      "| foo | bar |",
      "",
    ].join("\n"),
    docs: { "docs/tasks/task.1.a/task.1.a.md": "accepted" },
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });
  assert.equal(f.candidates, 1, "only the real row is a candidate");
  assert.equal(
    f.passedOver.length,
    1,
    "exactly the one real row is reported — no documentation-table noise",
  );
  assert.match(f.passedOver[0].reason, /document status accepted/);
});

// The scenarios that already worked must keep working — the reset must not
// throw away a mapping that is still in force.

test("17/N1: a legend table BEFORE the registry does not disturb it", () => {
  const p = parseRegistry(
    [
      "| Key | Meaning |",
      "| --- | ------- |",
      "| foo | bar |",
      "",
      "## Registry",
      "",
      ...REG_HEAD,
      regRow(1),
      "",
    ].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.n),
    [1],
  );
  assert.equal(p.malformed.length, 0);
});

test("17/N1: a fenced block mid-table does not end the table, and the column mapping survives it", () => {
  // A fence resets the header CANDIDATE but not the resolved mapping — the rows
  // after it are still the same table.
  //
  // The columns here are deliberately SWAPPED relative to the documented
  // positions (Priority at 3, Category at 4). Without that this test cannot tell
  // the two apart: if the mapping were dropped at the fence, the parser would
  // fall back to documented positions and, on a conventionally ordered table,
  // produce exactly the same answer. Proved by mutation — an over-eager
  // `cols = null` on the fence toggle reddens this test only in this form, and
  // passed against the conventionally ordered version it replaced.
  const head = [
    "| #   | Title | Status | Priority | Category | Created |",
    "| --- | ----- | ------ | -------- | -------- | ------- |",
  ];
  const row = (n) =>
    `| ${n} | [T](task.${n}.a/task.${n}.a.md) | ready-for-development | High | infra | x |`;
  const p = parseRegistry(
    [...head, row(1), "```", "| 99 | fake |", "```", row(2), ""].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.n),
    [1, 2],
    "the fenced sample is skipped; the real rows either side both parse",
  );
  assert.equal(p.malformed.length, 0);
  assert.equal(
    p.rows[1].priority,
    "High",
    "the row AFTER the fence still reads Priority by name, not by position",
  );
});

test("17/N1: a separator with no header above it still falls back to positions", () => {
  const p = parseRegistry(
    [REG_HEAD[1], regRow(1), ""].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.n),
    [1],
  );
  assert.equal(p.rows[0].priority, "High");
});

test("17/N1: the real registries parse clean — no spurious malformed rows", () => {
  // The strongest form of this test: the actual files, not fixtures. Both carry
  // a `## Notes` section today, so a regression here reappears in this repo's
  // own `--lint` output rather than only in a consumer's.
  for (const [kind, rel] of [
    ["bug", "docs/bugs/bug-registry.md"],
    ["task", "docs/tasks/task-registry.md"],
  ]) {
    const text = readFileSync(path.join(REPO_ROOT, rel), "utf-8");
    const p = parseRegistry(text, kind, rel);
    assert.ok(p.rows.length > 0, `${rel} parsed no rows`);
    assert.deepEqual(
      p.malformed,
      [],
      `${rel} produced malformed rows: ${JSON.stringify(p.malformed)}`,
    );
    assert.deepEqual(p.warnings, [], `${rel} produced header warnings`);
  }
});

// ── Registry `Depends on` is honoured ────────────────────────────────────────
//
// `compareCandidates` orders tasks by priority then ascending number and
// consults nothing about dependencies. Before this, a dependent row ranked above
// its own prerequisite was nominated with that prerequisite unbuilt — and the
// ascending-number tie-break hid it whenever the dependency happened to carry
// the lower number, which is the common case. Every fixture below therefore
// inverts the numbering or the priority, so a passing test cannot be explained
// by the tie-break alone.

test("deps: a dependent row is not selected while its dependency is unaccepted", () => {
  const rows = [
    taskRow(83, "base", "planned", "Medium"),
    taskRow(84, "dependent", "planned", "High", "task.83"),
  ];
  const docs = {
    "docs/tasks/task.83.base/task.83.base.md": "planned",
    "docs/tasks/task.84.dependent/task.84.dependent.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  // T84 is High and would outrank Medium T83 on priority alone. It must lose to
  // its own dependency instead — this is the whole defect.
  assert.equal(f.selected.id, "T83");

  const blocked = f.passedOver.find((p) => p.n === 84);
  assert.ok(blocked, "T84 must be recorded, never silently dropped");
  assert.equal(blocked.eligible, false);
  assert.match(
    blocked.reason,
    /blocked on unaccepted dependency: task\.83 \(planned\)/,
  );
});

test("deps: an accepted dependency does not block", () => {
  const rows = [
    taskRow(83, "base", "accepted", "Medium"),
    taskRow(84, "dependent", "planned", "High", "task.83"),
  ];
  const docs = {
    "docs/tasks/task.83.base/task.83.base.md": "accepted",
    "docs/tasks/task.84.dependent/task.84.dependent.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  assert.equal(f.selected.id, "T84");
  assert.equal(f.warnings.length, 0);
});

test("deps: a blocked row reports the dependency, not that it was outranked", () => {
  // T84 is blocked AND lower-ranked than the eventual winner. The reason must
  // name the nearer cause, or the operator is told to wait for the wrong thing.
  const rows = [
    taskRow(83, "base", "planned", "Medium"),
    taskRow(84, "dependent", "planned", "Low", "task.83"),
  ];
  const docs = {
    "docs/tasks/task.83.base/task.83.base.md": "planned",
    "docs/tasks/task.84.dependent/task.84.dependent.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  const blocked = f.passedOver.find((p) => p.n === 84);
  assert.match(blocked.reason, /blocked on unaccepted dependency/);
  assert.doesNotMatch(blocked.reason, /ranked higher/);
});

test("deps: multiple dependencies are all reported, and any one blocks", () => {
  const rows = [
    taskRow(79, "a", "accepted", "Medium"),
    taskRow(80, "b", "planned", "Medium"),
    taskRow(81, "c", "planned", "High", "task.79, task.80"),
  ];
  const docs = {
    "docs/tasks/task.79.a/task.79.a.md": "accepted",
    "docs/tasks/task.80.b/task.80.b.md": "planned",
    "docs/tasks/task.81.c/task.81.c.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  assert.equal(f.selected.id, "T80");
  const blocked = f.passedOver.find((p) => p.n === 81);
  // Only the unaccepted one is named — an accepted dep is not noise.
  assert.match(blocked.reason, /task\.80 \(planned\)/);
  assert.doesNotMatch(blocked.reason, /task\.79/);
});

// The three satisfied-with-a-warning cases. Each asserts BOTH halves: the row is
// selectable, and the condition is warned about. A silent pass here would be the
// invisibility failure this mechanism exists to remove.

test("deps: an unresolvable dependency is satisfied, with a warning", () => {
  const rows = [taskRow(84, "dependent", "planned", "High", "task.999")];
  const docs = {
    "docs/tasks/task.84.dependent/task.84.dependent.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  assert.equal(
    f.selected.id,
    "T84",
    "an unresolvable dep must not hide the row",
  );
  assert.match(
    f.warnings.join("\n"),
    /task\.999, which is not a row in either registry/,
  );
});

test("deps: a cancelled dependency is satisfied, with a warning", () => {
  const rows = [
    taskRow(83, "base", "cancelled", "Medium"),
    taskRow(84, "dependent", "planned", "High", "task.83"),
  ];
  const docs = {
    "docs/tasks/task.83.base/task.83.base.md": "cancelled",
    "docs/tasks/task.84.dependent/task.84.dependent.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  assert.equal(f.selected.id, "T84");
  assert.match(f.warnings.join("\n"), /task\.83, which is cancelled/);
});

test("deps: a superseded dependency is satisfied, with a warning", () => {
  const rows = [
    taskRow(83, "base", "superseded", "Medium"),
    taskRow(84, "dependent", "planned", "High", "task.83"),
  ];
  const docs = {
    "docs/tasks/task.83.base/task.83.base.md": "superseded",
    "docs/tasks/task.84.dependent/task.84.dependent.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  assert.equal(
    f.selected.id,
    "T84",
    "a superseded dep is replaced work, not pending work: it must not hold the row forever",
  );
  assert.match(f.warnings.join("\n"), /task\.83, which is superseded/);
});

test("deps: a dependency whose document is unreadable is satisfied, with a warning", () => {
  const rows = [
    taskRow(83, "base", "planned", "Medium"),
    taskRow(84, "dependent", "planned", "High", "task.83"),
  ];
  // task.83's document is absent from `docs`, so readStatus returns null.
  const docs = {
    "docs/tasks/task.84.dependent/task.84.dependent.md": "planned",
  };
  const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  assert.equal(f.selected.id, "T84");
  assert.match(
    f.warnings.join("\n"),
    /whose document is missing or unreadable/,
  );
});

test("deps: a task may depend on a bug, resolved across registries", () => {
  const { opts } = registryOpts({
    bugs: bugRegistry([bugRow(4, "leak", "new", "Major", "High")]),
    tasks: taskRegistry([taskRow(84, "dependent", "planned", "High", "bug.4")]),
    docs: {
      "docs/bugs/bug.4.leak/bug.4.leak.md": "new",
      "docs/tasks/task.84.dependent/task.84.dependent.md": "planned",
    },
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  // The bug outranks the task anyway; the point is that T84 is recorded as
  // dependency-blocked rather than merely outranked.
  const blocked = f.passedOver.find((p) => p.n === 84 && p.kind === "task");
  assert.match(
    blocked.reason,
    /blocked on unaccepted dependency: bug\.4 \(new\)/,
  );
});

test("deps: an empty cell places no constraint", () => {
  for (const cell of ["—", "-", "", "none", "N/A", "TBD"]) {
    const rows = [taskRow(84, "free", "planned", "High", cell)];
    const docs = { "docs/tasks/task.84.free/task.84.free.md": "planned" };
    const { opts } = registryOpts({ tasks: taskRegistry(rows), docs });
    const f = registryFrontier(opts.registries, { evaluateAll: true });
    assert.equal(
      f.selected?.id,
      "T84",
      `cell ${JSON.stringify(cell)} must not block`,
    );
    assert.equal(
      f.warnings.length,
      0,
      `cell ${JSON.stringify(cell)} must not warn`,
    );
  }
});

test("parseDepCell: accepts the spellings a hand-maintained table carries", () => {
  assert.deepEqual(parseDepCell("task.83", "task"), [{ kind: "task", n: 83 }]);
  assert.deepEqual(parseDepCell("T83", "task"), [{ kind: "task", n: 83 }]);
  assert.deepEqual(parseDepCell("bug.4", "task"), [{ kind: "bug", n: 4 }]);
  assert.deepEqual(parseDepCell("B4", "task"), [{ kind: "bug", n: 4 }]);
  // `#83` and a bare number are NOT dependency spellings: the cell is also the
  // notes cell, and `PR #289 merged` / `obs #83` parsed as phantom tasks (obs #74).
  assert.deepEqual(parseDepCell("#83", "task"), []);
  assert.deepEqual(parseDepCell("83", "task"), []);
  assert.deepEqual(parseDepCell("4", "bug"), []);
  assert.deepEqual(parseDepCell("PR #294 merged", "task"), []);
  assert.deepEqual(
    parseDepCell("Observation review 2026-09-17: obs #83, #114", "task"),
    [],
  );
  // Dependencies come first; a ` · ` (what --annotate writes) or ` — ` starts the
  // note, which is never parsed even when it names a task.
  assert.deepEqual(parseDepCell("task.66 · PR #289 merged", "task"), [
    { kind: "task", n: 66 },
  ]);
  assert.deepEqual(parseDepCell("task.77 — PR #363 merged", "task"), [
    { kind: "task", n: 77 },
  ]);
  assert.deepEqual(parseDepCell("task.66 · split from task.99", "task"), [
    { kind: "task", n: 66 },
  ]);
  // Deduped, order preserved.
  assert.deepEqual(parseDepCell("task.79, task.80, task.79", "task"), [
    { kind: "task", n: 79 },
    { kind: "task", n: 80 },
  ]);
  // Stories are not registry rows.
  assert.deepEqual(parseDepCell("story.2.3", "task"), []);
});

test("deps: the column is found by header name, not only by position", () => {
  // A consumer registry with the column in a different place and a synonym
  // heading still resolves — mapHeader wins over DEFAULT_COLUMNS.
  const text = [
    "| # | Title | Status | Depends on | Priority |",
    "| - | ----- | ------ | ---------- | -------- |",
    "| 84 | [Task 84](task.84.d/task.84.d.md) | planned | task.83 | High |",
    "| 83 | [Task 83](task.83.b/task.83.b.md) | planned | — | Medium |",
  ].join("\n");
  const { opts } = registryOpts({
    tasks: text,
    docs: {
      "docs/tasks/task.83.b/task.83.b.md": "planned",
      "docs/tasks/task.84.d/task.84.d.md": "planned",
    },
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });
  assert.equal(f.selected.id, "T83");
  assert.match(
    f.passedOver.find((p) => p.n === 84).reason,
    /blocked on unaccepted dependency/,
  );
});

test("deps: a headerless registry falls back to the documented column position", () => {
  // No recognisable header row → DEFAULT_COLUMNS supplies the positions, so the
  // documented `| # | Title | Status | Category | Priority | Created | Issue |
  // Deps |` shape must locate Deps at index 7. Without that entry the column is
  // invisible and every row reads as dependency-free.
  const text = [
    "| 83 | [Task 83](task.83.b/task.83.b.md) | planned | infra | Medium | 2026-09-02 | — | — |",
    "| 84 | [Task 84](task.84.d/task.84.d.md) | planned | infra | High | 2026-09-02 | — | task.83 |",
  ].join("\n");
  const { opts } = registryOpts({
    tasks: text,
    docs: {
      "docs/tasks/task.83.b/task.83.b.md": "planned",
      "docs/tasks/task.84.d/task.84.d.md": "planned",
    },
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });
  assert.equal(f.selected.id, "T83");
  assert.match(
    f.passedOver.find((p) => p.n === 84).reason,
    /blocked on unaccepted dependency: task\.83 \(planned\)/,
  );
});

// ── B8: a status outside the LIFECYCLE is distinguishable from a terminal one ─
//
// bug.8. `registryFrontier` knew exactly one status vocabulary — the eligibility
// FLOOR — so its single `!ELIGIBLE_FOR[kind].has(docStatus)` branch gave
// `closed` (a valid terminal status: nothing to do) and `open` (not a status at
// all: a filing typo) the same sentence. On the live corpus that put a real typo
// among 8 closed bugs and ~90 accepted tasks wearing identical prose.
//
// The floor is NOT widened — `{new, reopened}` stays, and §16/H1 above pins why
// the floor and the lifecycle are deliberately different sets. What is added is
// a SECOND vocabulary: membership of the lifecycle, which separates "outside the
// floor" from "not a status".

test("B8: an off-lifecycle bug status gets its own reason, not the terminal one", () => {
  const { opts } = registryOpts({
    bugs: bugRegistry([bugRow(7, "typo", "open")]),
    docs: { "docs/bugs/bug.7.typo/bug.7.typo.md": "open" },
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });

  assert.equal(
    f.selected,
    null,
    "an unrecognised status is still not selected",
  );

  const row = f.passedOver.find((p) => p.n === 7);
  assert.match(
    row.reason,
    /not a member of the bug lifecycle/i,
    `an unrecognised status must not reuse the eligibility-floor sentence.\n  got: ${row.reason}`,
  );
  assert.match(
    row.reason,
    /new, in-progress, ready-for-qa, closed, reopened/,
    "the reason must name the lifecycle so the typo is fixable from the message alone",
  );
  assert.equal(row.offLifecycle, true);
});

test("B8: an off-lifecycle status raises a warning; a terminal one does not", () => {
  const off = registryOpts({
    bugs: bugRegistry([bugRow(7, "typo", "open")]),
    docs: { "docs/bugs/bug.7.typo/bug.7.typo.md": "open" },
  });
  const offWarnings = registryFrontier(off.opts.registries, {
    evaluateAll: true,
  }).warnings;
  assert.equal(
    offWarnings.filter((w) => /not a member of the bug lifecycle/i.test(w))
      .length,
    1,
    `expected exactly one lifecycle warning, got: ${JSON.stringify(offWarnings)}`,
  );
  assert.match(offWarnings[0], /docs\/bugs\/bug\.7\.typo\/bug\.7\.typo\.md/);

  // Anti-vacuity: the warning must fire on the typo and NOT on every rejection.
  // Without this half, `warnings.push` on the shared branch would pass above.
  const terminal = registryOpts({
    bugs: bugRegistry([bugRow(7, "done", "closed")]),
    docs: { "docs/bugs/bug.7.done/bug.7.done.md": "closed" },
  });
  const termFrontier = registryFrontier(terminal.opts.registries, {
    evaluateAll: true,
  });
  assert.deepEqual(
    termFrontier.warnings.filter((w) => /lifecycle/i.test(w)),
    [],
    "a correctly-closed bug is not a filing error and must stay quiet",
  );
  assert.match(
    termFrontier.passedOver.find((p) => p.n === 7).reason,
    /outside the bug eligibility floor/,
    "terminal rows keep the floor sentence — this change adds a case, it does not rewrite the old one",
  );
  assert.equal(
    termFrontier.passedOver.find((p) => p.n === 7).offLifecycle,
    false,
  );
});

test("B8: the task axis gets the same treatment", () => {
  const { opts } = registryOpts({
    tasks: taskRegistry([taskRow(9, "typo", "open")]),
    docs: { "docs/tasks/task.9.typo/task.9.typo.md": "open" },
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });
  const row = f.passedOver.find((p) => p.n === 9);
  assert.match(row.reason, /not a member of the task lifecycle/i);
  assert.match(
    row.reason,
    /draft, planned, ready-for-development, in-progress, ready-for-review, accepted, cancelled, superseded/,
  );
  assert.equal(f.warnings.filter((w) => /lifecycle/i.test(w)).length, 1);
});

test("B8: a superseded task is terminal, not a filing error", () => {
  // `superseded` is a lifecycle status: replaced by newer work, named in
  // `superseded_by:`. It used to be read as off-lifecycle, so every replaced
  // task raised "can never be selected; almost certainly a filing error".
  const { opts } = registryOpts({
    tasks: taskRegistry([taskRow(24, "replaced", "superseded")]),
    docs: { "docs/tasks/task.24.replaced/task.24.replaced.md": "superseded" },
  });
  const f = registryFrontier(opts.registries, { evaluateAll: true });
  const row = f.passedOver.find((p) => p.n === 24);
  assert.equal(row.offLifecycle, false);
  assert.doesNotMatch(row.reason, /not a member of the task lifecycle/i);
  assert.deepEqual(
    f.warnings.filter((w) => /lifecycle/i.test(w)),
    [],
  );
});

test("B8: the code task lifecycle matches document-status-lifecycle.md", () => {
  // The task half of the parity test below: TASK_LIFECYCLE_STATUSES names this
  // file as its source of truth, and nothing compared the two until a status
  // the doc canon used (`superseded`) was found missing from the code.
  const doc = readFileSync(
    path.join(REPO_ROOT, "shared", "resources", "document-status-lifecycle.md"),
    "utf-8",
  );
  const section = doc
    .split("## Status Reference Table")[1]
    ?.split(/\n#{2,3} /)[0];
  assert.ok(
    section,
    "document-status-lifecycle.md has no Status Reference Table",
  );
  const parsed = section
    .split("\n")
    .map((l) => l.match(/^\|\s*`([a-z-]+)`\s*\|/))
    .filter(Boolean)
    .map((m) => m[1]);
  assert.deepEqual(
    parsed.sort(),
    [...TASK_LIFECYCLE_STATUSES].sort(),
    `the documented task lifecycle and TASK_LIFECYCLE_STATUSES disagree.\n` +
      `  doc:  ${parsed.sort().join(", ")}\n` +
      `  code: ${[...TASK_LIFECYCLE_STATUSES].sort().join(", ")}`,
  );
});

test("B8: selectNext surfaces frontier warnings on the stop path", () => {
  // The warning existed nowhere an operator would see it: `--lint` returned
  // `frontier.warnings`, but the normal selection path returned
  // `registryFrontier: { passedOver }` and dropped them. `/develop-next` runs the
  // normal path, so the loop that reports `roadmap-complete` was exactly the
  // caller that could not see why.
  const { r } = fallback({
    bugs: [bugRow(7, "typo", "open")],
    docs: { "docs/bugs/bug.7.typo/bug.7.typo.md": "open" },
  });
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "roadmap-complete");
  assert.ok(
    Array.isArray(r.registryFrontier.warnings),
    "warnings must be present on the normal path, not only under --lint",
  );
  assert.equal(
    r.registryFrontier.warnings.filter((w) =>
      /not a member of the bug lifecycle/i.test(w),
    ).length,
    1,
  );
  assert.match(
    r.detail,
    /1 row\(s\) carry a status outside their lifecycle/,
    "the one-line stop detail must say it — passedOver[] is not read by a human scanning a loop log",
  );
});

test("B8: a clean stop says nothing about lifecycles", () => {
  // Anti-vacuity for the `detail` assertion above.
  const { r } = fallback({
    bugs: [bugRow(7, "done", "closed")],
    docs: { "docs/bugs/bug.7.done/bug.7.done.md": "closed" },
  });
  assert.equal(r.stopReason, "roadmap-complete");
  assert.doesNotMatch(r.detail, /lifecycle/);
  assert.deepEqual(r.registryFrontier.warnings, []);
});

test("B8: the lifecycles are supersets of the floors, and are exported", () => {
  // The floor must remain a subset of the lifecycle — a status can be
  // ineligible-but-valid, never eligible-but-invalid. If this fails, one of the
  // two sets was edited without the other.
  for (const [name, floor, lifecycle] of [
    ["bug", BUG_ELIGIBLE_STATUSES, BUG_LIFECYCLE_STATUSES],
    ["task", TASK_ELIGIBLE_STATUSES, TASK_LIFECYCLE_STATUSES],
  ]) {
    const stray = [...floor].filter((s) => !lifecycle.has(s));
    assert.deepEqual(
      stray,
      [],
      `${name}: the eligibility floor admits ${stray.join(", ")}, which the lifecycle does not define`,
    );
  }
});

test("B8: the code lifecycles match docs/standards/bug-documents.md", () => {
  // The lifecycle now exists in code AND in prose. Two copies drift, so the
  // prose is parsed and compared rather than trusted — the same technique
  // §16/H1 uses on develop-bug's proceed table.
  const doc = readFileSync(
    path.join(REPO_ROOT, "docs", "standards", "bug-documents.md"),
    "utf-8",
  );
  const row = doc.split("\n").find((l) => /^\|\s*`status`\s*\|/.test(l));
  assert.ok(row, "bug-documents.md no longer has a `status` frontmatter row");
  const parsed = [...row.matchAll(/`([a-z-]+)`/g)]
    .map((m) => m[1])
    .filter((v) => v !== "status");
  assert.deepEqual(
    parsed.sort(),
    [...BUG_LIFECYCLE_STATUSES].sort(),
    `the documented bug lifecycle and BUG_LIFECYCLE_STATUSES disagree.\n` +
      `  doc:  ${parsed.sort().join(", ")}\n` +
      `  code: ${[...BUG_LIFECYCLE_STATUSES].sort().join(", ")}`,
  );
});

// ── bug.18: an epic-integration story never enters a parallel batch ──────────
//
// Phase 0d recommends the epic's integration branch for a story whose epic declares
// `branch_model: epic-integration`. A batch worktree is cut from, and rebased onto,
// the base branch, so such a story would land on the base branch early and the
// rebase would replay the epic's earlier commits. The batch excludes it with a
// logged reason and leaves it to `/develop-next` or an interactive run.

const EPIC_BATCH_ROADMAP = [
  "# PHASE 1 — MVP",
  "## Epic 1.8",
  "- [ ] **8.1** Ordinary story · deps: — · touches: +own · /develop-story docs/p/e8/story.8.1.a/story.8.1.a.md",
  "- [ ] **8.2** Integration story · deps: — · touches: +own · /develop-story docs/p/e9/story.9.1.b/story.9.1.b.md",
  "- [ ] **T5** A task · deps: — · touches: +own · /develop-task docs/tasks/task.5.x/task.5.x.md",
  "",
].join("\n");

test("bug.18: --batch excludes a story whose epic declares epic-integration, with a reason", () => {
  const asked = [];
  const b = selectBatch(parseRoadmap(EPIC_BATCH_ROADMAP), {
    branchModelOf: (row) => {
      asked.push(row.id);
      return {
        resolved: true,
        model: row.id === "8.2" ? "epic-integration" : null,
      };
    },
  });
  assert.deepEqual(
    b.batch.map((r) => r.id),
    ["8.1", "T5"],
  );
  assert.equal(b.excluded.length, 1);
  assert.equal(b.excluded[0].id, "8.2");
  assert.match(b.excluded[0].reason, /^epic-integration:/);
  assert.match(b.excluded[0].reason, /\/develop-next/);
  assert.ok(
    !b.worktrees.some((w) => w.id === "8.2"),
    "no worktree is planned for the excluded story",
  );
  assert.deepEqual(asked, ["8.1", "8.2"], "only /develop-story rows are asked");
  assert.match(b.detail, /1 held back/);
});

test("bug.18: a develop-direct or undeclared epic keeps the story in the batch, silently", () => {
  for (const model of [null, "develop-direct"]) {
    const b = selectBatch(parseRoadmap(EPIC_BATCH_ROADMAP), {
      branchModelOf: () => ({ resolved: true, model }),
    });
    assert.deepEqual(
      b.batch.map((r) => r.id),
      ["8.1", "8.2", "T5"],
      `branch model ${JSON.stringify(model)} must not exclude`,
    );
    assert.deepEqual(b.lint.warnings, [], "a resolved epic is not a warning");
  }
});

test("bug.18: an unresolved epic keeps the story in the batch but names it in lint.warnings", () => {
  const b = selectBatch(parseRoadmap(EPIC_BATCH_ROADMAP), {
    branchModelOf: (row) =>
      row.id === "8.2"
        ? { resolved: false, reason: "epic document not found" }
        : { resolved: true, model: null },
  });
  assert.deepEqual(
    b.batch.map((r) => r.id),
    ["8.1", "8.2", "T5"],
  );
  assert.equal(b.lint.warnings.length, 1);
  assert.match(
    b.lint.warnings[0],
    /^8\.2: could not resolve its epic \(epic document not found\).*\/develop-next/,
  );
});

test("bug.18: with no branchModelOf, selectBatch behaves as before (pure default)", () => {
  const b = selectBatch(parseRoadmap(EPIC_BATCH_ROADMAP));
  assert.deepEqual(
    b.batch.map((r) => r.id),
    ["8.1", "8.2", "T5"],
  );
});

test("bug.18: storyBranchModel reads the epic from epic_source, then the enclosing epic directory", () => {
  const files = {
    "/r/docs/p/epics/epic.9.int/epic.9.int.md":
      "---\ntype: epic\nbranch_model: epic-integration # opt-in\n---\n",
    "/r/docs/p/epics/epic.9.int/stories/story.9.1.b/story.9.1.b.md":
      "---\ntype: story\nepic: epic.9.int\n---\n",
    "/r/docs/p/epics/epic.8.dd/epic.8.dd.md": "---\ntype: epic\n---\n",
    "/r/docs/p/epics/epic.8.dd/stories/story.8.1.a/story.8.1.a.md":
      "---\ntype: story\nepic: epic.8.dd\n---\n",
    "/r/elsewhere/story.9.2.c.md":
      "---\ntype: story\nepic: epic.9.int\nepic_source: '../docs/p/epics/epic.9.int/epic.9.int.md'\n---\n",
    "/r/elsewhere/story.9.3.d.md": "---\ntype: story\nepic: epic.9.int\n---\n",
  };
  const read = (p) => (p in files ? files[p] : null);
  assert.deepEqual(
    storyBranchModel(
      "/r/docs/p/epics/epic.9.int/stories/story.9.1.b/story.9.1.b.md",
      read,
    ),
    { resolved: true, model: "epic-integration" },
    "enclosing epic directory named by `epic:`",
  );
  assert.deepEqual(
    storyBranchModel("/r/elsewhere/story.9.2.c.md", read),
    { resolved: true, model: "epic-integration" },
    "epic_source, relative to the story file",
  );
  assert.deepEqual(
    storyBranchModel(
      "/r/docs/p/epics/epic.8.dd/stories/story.8.1.a/story.8.1.a.md",
      read,
    ),
    { resolved: true, model: null },
    "an epic that declares nothing",
  );
  assert.deepEqual(
    storyBranchModel("/r/elsewhere/story.9.3.d.md", read),
    { resolved: false, reason: "epic document not found" },
    "an epic that cannot be found is unresolved, never guessed",
  );
  assert.deepEqual(storyBranchModel("/r/missing.md", read), {
    resolved: false,
    reason: "story unreadable",
  });
});

test("bug.18 CLI: --batch excludes an epic-integration story found on disk", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "select-next-epic-int-"));
  const put = (rel, body) => {
    const p = path.join(root, rel);
    mkdirSync(path.dirname(p), { recursive: true });
    writeFileSync(p, body);
  };
  put(
    "docs/p/epics/epic.9.int/epic.9.int.md",
    "---\ntype: epic\nbranch_model: epic-integration\n---\n",
  );
  put(
    "docs/p/epics/epic.9.int/stories/story.9.1.b/story.9.1.b.md",
    "---\ntype: story\nepic: epic.9.int\n---\n",
  );
  put("docs/p/epics/epic.8.dd/epic.8.dd.md", "---\ntype: epic\n---\n");
  put(
    "docs/p/epics/epic.8.dd/stories/story.8.1.a/story.8.1.a.md",
    "---\ntype: story\nepic: epic.8.dd\n---\n",
  );
  put(
    "roadmap.md",
    [
      "# PHASE 1 — MVP",
      "- [ ] **8.1** Ordinary · deps: — · touches: +own · /develop-story docs/p/epics/epic.8.dd/stories/story.8.1.a/story.8.1.a.md",
      "- [ ] **9.1** Integration · deps: — · touches: +own · /develop-story docs/p/epics/epic.9.int/stories/story.9.1.b/story.9.1.b.md",
      "",
    ].join("\n"),
  );
  const out = execFileSync(
    process.execPath,
    [SCRIPT, "--batch", "--roadmap", "roadmap.md"],
    { encoding: "utf-8", cwd: root },
  );
  const r = JSON.parse(out);
  assert.deepEqual(
    r.batch.map((x) => x.id),
    ["8.1"],
  );
  assert.equal(r.excluded[0].id, "9.1");
  assert.match(r.excluded[0].reason, /^epic-integration:/);
});

// ── bug.19: a plain-title registry with a document-path column parses ────────

// The consumer shape from GitHub #643: plain-text title, the path in a column
// of its own, and columns the parser does not know (`Icon`, `Tracker`).
function docColumnRegistry(rows) {
  return [
    "| # | Title | Category | Priority | Icon | Status | Tracker | Document |",
    "|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}
const docColumnRow = (n, status, docCell) =>
  `| ${n} | Plain title ${n} | infrastructure | High | ⚠️ | ${status} | X-${n} | ${docCell} |`;

test("bug.19: a code-span path in a Document column is read from the repo root", () => {
  const p = parseRegistry(
    docColumnRegistry([
      docColumnRow(7, "ready-for-review", "`docs/tasks/task.7.x/task.7.x.md`"),
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.malformed, []);
  assert.equal(p.rows.length, 1);
  assert.equal(p.rows[0].n, 7);
  assert.equal(p.rows[0].title, "Plain title 7");
  assert.equal(p.rows[0].path, "docs/tasks/task.7.x/task.7.x.md");
  assert.equal(p.rows[0].registryStatus, "ready-for-review");
  assert.equal(p.rows[0].priority, "High");
});

test("a `Task Number` header names the id column, so a File-column registry parses", () => {
  // A consumer registry headed `| Task Number | … | File |`. Without the alias the
  // header failed `mapHeader`, the positional defaults applied, and every row was
  // malformed for want of a title link, so `registry-tick.js` answered `no-row`
  // for a row that was there.
  const p = parseRegistry(
    [
      "| Task Number | Title | Category | Priority |      | Status   | Jira  | File |",
      "| ----------- | ----- | -------- | -------- | ---- | -------- | ----- | ---- |",
      "| 12          | Plain title 12 | documentation | Medium | ✅ | accepted | X-12 | `docs/tasks/task.12.x/task.12.x.md` |",
      "",
    ].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.malformed, []);
  assert.deepEqual(p.warnings, []);
  assert.equal(p.rows.length, 1);
  assert.equal(p.rows[0].n, 12);
  assert.equal(p.rows[0].path, "docs/tasks/task.12.x/task.12.x.md");
  assert.equal(p.rows[0].registryStatus, "accepted");
  assert.equal(p.rows[0].priority, "Medium");
});

test("bug.19: a link or a ./-relative path in the Document column resolves against the registry", () => {
  const p = parseRegistry(
    docColumnRegistry([
      docColumnRow(8, "planned", "[doc](task.8.x/task.8.x.md)"),
      docColumnRow(9, "planned", "`./task.9.x/task.9.x.md`"),
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.path),
    ["docs/tasks/task.8.x/task.8.x.md", "docs/tasks/task.9.x/task.9.x.md"],
  );
});

test("bug.19: the title's link wins over the Document column", () => {
  const p = parseRegistry(
    [
      "| # | Title | Status | Priority | Document |",
      "|---|---|---|---|---|",
      "| 4 | [T4](task.4.link/task.4.link.md) | planned | High | `docs/tasks/task.4.other/task.4.other.md` |",
      "",
    ].join("\n"),
    "task",
    REG_TASK_PATH,
  );
  assert.equal(p.rows[0].path, "docs/tasks/task.4.link/task.4.link.md");
});

test("bug.19: a Document cell that names no work item is still a malformed row, and says which column it read", () => {
  const p = parseRegistry(
    docColumnRegistry([
      docColumnRow(5, "planned", "`docs/notes/readme.md`"),
      docColumnRow(6, "planned", "—"),
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.rows, []);
  assert.deepEqual(
    p.malformed.map((m) => m.n),
    [5, 6],
  );
  for (const m of p.malformed) {
    assert.match(m.reason, /no work-item path in the document column/);
  }
});

test("bug.19: a registry with no document column keeps the original malformed reason", () => {
  const p = parseRegistry(
    taskRegistry([
      "| 2 | No link at all | ready-for-development | infra | High | 2026-08-29 | — | — |",
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.equal(
    p.malformed[0].reason,
    "malformed row — no [title](story|task|bug.….md) link",
  );
});

test("bug.19: the registry frontier selects a row from a Document-column registry", () => {
  const { opts } = registryOpts({
    tasks: docColumnRegistry([
      docColumnRow(
        7,
        "ready-for-development",
        "`docs/tasks/task.7.x/task.7.x.md`",
      ),
    ]),
    docs: { "docs/tasks/task.7.x/task.7.x.md": "ready-for-development" },
  });
  const sel = registryFrontier(opts.registries);
  assert.equal(sel.selected?.id, "T7");
});

test("bug.19: DOC_COLUMN_NAMES lists the header names the parser maps to the document column", () => {
  assert.deepEqual([...DOC_COLUMN_NAMES].sort(), [
    "doc",
    "document",
    "file",
    "path",
  ]);
  assert.ok(Object.isFrozen(DOC_COLUMN_NAMES));
});

// ── bug.19 DoD run 1: the document column names a file inside the repo ──────

// Each refusal is a path the selector would otherwise open. A title link cannot
// name an absolute path (it is joined under the registry directory); the
// document column must be no laxer than that.
const DOC_CELL_REFUSED = [
  ["absolute", "`/etc/task.1.x.md`", /absolute path/],
  ["absolute link", "[d](/etc/task.1.x.md)", /absolute path/],
  [
    "drive letter",
    "`C:/repo/docs/tasks/task.1.x/task.1.x.md`",
    /absolute path/,
  ],
  ["backslash", "`docs\\tasks\\task.1.x\\task.1.x.md`", /backslash/],
  ["NUL", "`docs/tasks/task.1.x/task.1.x.md\u0000.png`", /control character/],
  [
    "root escape, ../-relative",
    "`../../../etc/task.1.x.md`",
    /outside the repository/,
  ],
  [
    "root escape, inner ..",
    "`docs/../../etc/task.1.x.md`",
    /outside the repository/,
  ],
  [
    "root escape, link",
    "[d](../../../etc/task.1.x.md)",
    /outside the repository/,
  ],
  ["not a work item", "`docs/notes/readme.md`", /no work-item path/],
  ["empty", "", /no work-item path/],
];

test("bug.19: resolveDocCell refuses a path outside the repo, an absolute path and an ambiguous one", () => {
  for (const [label, cell, reason] of DOC_CELL_REFUSED) {
    const v = resolveDocCell(cell, REG_TASK_PATH);
    assert.equal(
      v.ok,
      false,
      `${label}: ${JSON.stringify(cell)} must be refused`,
    );
    assert.match(v.reason, reason, label);
  }
});

test("bug.19: resolveDocCell resolves the legitimate spellings to a repo-root-relative path", () => {
  for (const [cell, want] of [
    ["`docs/tasks/task.7.x/task.7.x.md`", "docs/tasks/task.7.x/task.7.x.md"],
    ["docs/tasks/task.7.x/task.7.x.md", "docs/tasks/task.7.x/task.7.x.md"],
    ["`./task.9.x/task.9.x.md`", "docs/tasks/task.9.x/task.9.x.md"],
    ["`../bugs/bug.3.x/bug.3.x.md`", "docs/bugs/bug.3.x/bug.3.x.md"],
    ["[doc](task.8.x/task.8.x.md)", "docs/tasks/task.8.x/task.8.x.md"],
    [
      "`docs/tasks/archive..2026/task.6.x.md`",
      "docs/tasks/archive..2026/task.6.x.md",
    ],
  ]) {
    assert.deepEqual(
      resolveDocCell(cell, REG_TASK_PATH),
      { ok: true, path: want },
      cell,
    );
  }
});

test("bug.19: a refused document cell is a malformed row that names the refusal", () => {
  const p = parseRegistry(
    docColumnRegistry([docColumnRow(11, "planned", "`/etc/task.11.x.md`")]),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(p.rows, []);
  assert.match(
    p.malformed[0].reason,
    /^malformed row — document column refused: absolute path/,
  );
});

// ── bug.19 PR review (#652): containment does not depend on how the registry
//    path is spelled, and the title link meets the same rule ─────────────────

test("bug.19 CR-2: an absolute registry path cannot switch containment off", () => {
  const abs = path.join(process.cwd(), REG_TASK_PATH);
  for (const cell of [
    "`../../../etc/task.1.x.md`",
    "[d](../../../etc/task.1.x.md)",
  ]) {
    const v = resolveDocCell(cell, abs);
    assert.equal(
      v.ok,
      false,
      `${cell} must be refused with an absolute registry path`,
    );
    assert.match(v.reason, /outside the repository/);
  }
  // …and a legitimate cell still resolves, to the same repo-relative path.
  assert.deepEqual(resolveDocCell("`./task.9.x/task.9.x.md`", abs), {
    ok: true,
    path: "docs/tasks/task.9.x/task.9.x.md",
  });
});

test("bug.19 CR-1: a title link that resolves outside the repository is a malformed row", () => {
  const p = parseRegistry(
    taskRegistry([
      "| 12 | [T12](../../../../etc/task.12.x.md) | planned | infra | High | 2026-10-14 | — | — |",
      taskRow(13, "inside", "planned"),
    ]),
    "task",
    REG_TASK_PATH,
  );
  assert.deepEqual(
    p.rows.map((r) => r.n),
    [13],
  );
  assert.equal(p.malformed[0].n, 12);
  assert.match(
    p.malformed[0].reason,
    /^malformed row — title link .* resolves outside the repository$/,
  );
});

// --- task.202: the PRD registry kind ---------------------------------------
// The row measured in task.202 §2, which parsed into `malformed` before the
// `prd` kind existed. Its href is accepted ONLY for kind "prd": the roadmap
// reader shares isWorkItemHref, and a roadmap line linking a PRD is a reference.
const PRD_REGISTRY = [
  "| PRD # | Title | Folder | Status | Created |",
  "|---|---|---|---|---|",
  "| 1 | [Onboarding](onboarding/prd.1.onboarding/prd.1.onboarding.md) | onboarding | accepted | 2026-10-13 |",
  "",
].join("\n");

test("task.202: a prd registry row parses into rows, not malformed", () => {
  const r = parseRegistry(PRD_REGISTRY, "prd", "docs/prd/prd-registry.md");
  assert.deepEqual(r.malformed, []);
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].kind, "prd");
  assert.equal(r.rows[0].n, 1);
  assert.equal(r.rows[0].registryStatus, "accepted");
  assert.equal(
    r.rows[0].path,
    "docs/prd/onboarding/prd.1.onboarding/prd.1.onboarding.md",
  );
});

test("task.202: a prd registry with no header still reads its documented columns", () => {
  const headless = PRD_REGISTRY.split("\n").slice(2).join("\n");
  const r = parseRegistry(headless, "prd", "docs/prd/prd-registry.md");
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].registryStatus, "accepted");
});

test("task.202: the prd href is scoped to kind prd — a task registry still refuses it", () => {
  const r = parseRegistry(PRD_REGISTRY, "task", "docs/tasks/task-registry.md");
  assert.equal(r.rows.length, 0);
  assert.match(r.malformed[0].reason, /story\|task\|bug/);
  const p = parseRegistry(
    "| 1 | [X](task.1.x/task.1.x.md) | x | draft | 2026-10-13 |\n",
    "prd",
    "docs/prd/prd-registry.md",
  );
  assert.equal(p.rows.length, 0, "a prd registry does not accept a task link");
  assert.match(p.malformed[0].reason, /\[title\]\(prd\./);
});

test("task.202: a roadmap line linking a PRD is still not a work item", () => {
  const r = selectNext(
    parseRoadmap(
      [
        "# PHASE 1",
        "## Epic 1.4",
        "- [ ] **4.1** Home PRD — [prd](docs/prd/web/prd.1.home/prd.1.home.md) · deps: — · `/develop-story`",
        "",
      ].join("\n"),
    ),
  );
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "manual-checkpoint");
  assert.equal(r.item.commandArg, null, "the PRD link is not a work-item path");
});

// ---------- task 206: hierarchical epic ids ----------

test('Epic P.E: a heading keys its section on "P.E", deps: Epic P.E blocks until the epic\'s stories are done, and task 12 / epic 1.2 / story 1.2.1 coexist (task 206)', () => {
  const md = `# Roadmap

## PHASE 1 — build

## Epic 2.2 — another PRD's second epic, listed first

- [ ] **2.2.1** other · deps: Epic 1.2 · /develop-story docs/s/story.2.2.1.x/story.2.2.1.x.md
- [ ] **T12** a task · deps: 2.2.1 · /develop-task docs/tasks/task.12.x/task.12.x.md

## Epic 1.2 — payments

- [ ] **1.2.1** charge a card · /develop-story docs/s/story.1.2.1.x/story.1.2.1.x.md
`;
  const m = parseRoadmap(md);
  assert.deepEqual(m.errors, []);
  assert.deepEqual(Object.keys(m.epicSections).sort(), ["1.2", "2.2"]);
  assert.deepEqual(m.epicSections["1.2"].rowIds, ["1.2.1"]);
  assert.deepEqual(
    m.epicSections["2.2"].rowIds,
    ["2.2.1"],
    "E alone does not merge PRD 1's and PRD 2's epic 2",
  );
  const row = m.byId.get("2.2.1");
  assert.deepEqual(
    row.deps.map((d) => d.id),
    ["1.2"],
  );
  const r = selectNext(m);
  assert.equal(r.status, "selected");
  assert.equal(
    r.item.id,
    "1.2.1",
    "2.2.1 waits on Epic 1.2 and T12 on 2.2.1, so 1.2.1 is first",
  );
  assert.ok(
    r.skipped.some((s) => s.id === "2.2.1"),
    "2.2.1 is skipped for its outstanding epic dep",
  );
});

test("a legacy `## Epic 8` heading and a legacy `deps: Epic 8` are model ERRORS naming the migration — never an epic silently keyed on E (task 206)", () => {
  const heading = parseRoadmap(`# Roadmap

## PHASE 1

## Epic 8 — legacy

- [ ] **8.1** x · /develop-story docs/s/story.8.1.x/story.8.1.x.md
`);
  assert.equal(heading.errors.length, 1);
  assert.match(
    heading.errors[0],
    /line 5: "Epic 8" predates hierarchical numbering/,
  );
  assert.match(heading.errors[0], /migrate-doc-numbering/);
  assert.equal(selectNext(heading).status, "halt");

  const dep = parseRoadmap(`# Roadmap

## PHASE 1

## Epic 1.9

- [ ] **1.9.1** x · deps: Epic 8 · /develop-story docs/s/story.1.9.1.x/story.1.9.1.x.md
`);
  assert.equal(dep.errors.length, 1);
  assert.match(
    dep.errors[0],
    /1\.9\.1 deps: "Epic 8" predates hierarchical numbering/,
  );

  // An archived legacy heading (inside a Deferred section) is history, not an error.
  const archived = parseRoadmap(`# Roadmap

## PHASE 1

## Epic 1.1

- [ ] **1.1.1** x · /develop-story docs/s/story.1.1.1.x/story.1.1.1.x.md

## Deferred

### Epic 3 — parked

- [ ] **3.1** parked
`);
  assert.deepEqual(archived.errors, []);
});

test("epicRef reads doc-id's epic grammar: P.E, no leading zero, not a story id", () => {
  assert.deepEqual(epicRef("## Epic 1.12 — x"), { id: "1.12" });
  assert.equal(epicRef("no epic here"), null);
  assert.match(epicRef("Epic 01.2").error, /not an epic id P\.E/);
  assert.match(epicRef("Epic 1.2.3").error, /not an epic id P\.E/);
  assert.match(epicRef("Epic 7").error, /predates hierarchical numbering/);
});

// ── task.235: an external precondition holds a registry row ─────────────────
//
// A blocker in another repository is written as free text the selector never
// reads, so the fallback selected T174 while it was blocked on tinker-city
// task.127. `blocked_on_external:` gives that condition a form the fallback
// reads. The fixtures deliberately use another repository name and phrasing
// than T174's, a bug row as well as a task row, and correct rows the field must
// leave alone — a test keyed on the motivating wording would pass on
// recognition.

// Build a document whose frontmatter carries `status:` and, when given,
// `blocked_on_external:` (the raw value, spelled exactly as an author would).
function docWith(status, external) {
  const lines = ["---", "type: task", `status: ${status}`];
  if (external !== undefined) lines.push(`blocked_on_external: ${external}`);
  lines.push("---", "", "# Doc", "");
  return lines.join("\n");
}

// The real loader over an in-memory tree, with every readFile counted per path.
function memoryLoader({ bugs = [], tasks = [], files = {} } = {}) {
  const tree = {
    [REG_BUG_PATH]: bugRegistry(bugs),
    [REG_TASK_PATH]: taskRegistry(tasks),
    ...files,
  };
  const reads = {};
  const readFile = (p) => {
    reads[p] = (reads[p] || 0) + 1;
    return Object.prototype.hasOwnProperty.call(tree, p) ? tree[p] : "";
  };
  const load = () =>
    makeRegistryLoader(
      { bugRegistry: REG_BUG_PATH, taskRegistry: REG_TASK_PATH },
      readFile,
    );
  return { load, reads };
}

const T235_HOLD = "billing-service task.9 deployed to staging";

test("235: a held task is not selected; the next eligible row is", () => {
  const { load } = memoryLoader({
    tasks: [
      taskRow(40, "held", "planned", "High"),
      taskRow(41, "free", "planned", "Medium"),
    ],
    files: {
      "docs/tasks/task.40.held/task.40.held.md": docWith(
        "planned",
        `"${T235_HOLD}"`,
      ),
      "docs/tasks/task.41.free/task.41.free.md": docWith("planned"),
    },
  });
  const f = registryFrontier(load(), { evaluateAll: true });

  assert.equal(f.selected.id, "T41", "the held row must not be selected");
  const held = f.passedOver.find((p) => p.n === 40);
  assert.ok(held, "the held row must be recorded, never silently dropped");
  assert.equal(held.eligible, false);
  assert.equal(held.externalBlock, T235_HOLD);
  assert.match(held.reason, /^blocked on an external precondition: /);
  assert.ok(held.reason.includes(T235_HOLD), "the reason names the condition");
  assert.ok(
    held.reason.includes("docs/tasks/task.40.held/task.40.held.md"),
    "the reason names the document to clear",
  );
});

test("235: placeholders and YAML nulls never hold a row", () => {
  const spellings = [
    "—",
    "-",
    "none",
    "N/A",
    "tbd",
    '""',
    '"none"',
    "null",
    "~",
    "NULL",
    "false",
    "False",
    "no",
    "NO",
    "",
  ];
  for (const v of spellings) {
    assert.equal(
      externalBlockOf(docWith("planned", v)),
      null,
      `blocked_on_external: ${v} must read as not blocked`,
    );
    const { load } = memoryLoader({
      tasks: [taskRow(42, "placeholder", "planned")],
      files: {
        "docs/tasks/task.42.placeholder/task.42.placeholder.md": docWith(
          "planned",
          v,
        ),
      },
    });
    const f = registryFrontier(load());
    assert.equal(
      f.selected?.id,
      "T42",
      `a row whose field reads ${JSON.stringify(v)} must still be selected`,
    );
  }
  // Absent field, and a real condition with a trailing comment, for contrast.
  assert.equal(externalBlockOf(docWith("planned")), null);
  assert.equal(
    externalBlockOf(docWith("planned", "infra-repo PR 12 merged # chase ops")),
    "infra-repo PR 12 merged",
  );
});

test("235: an accepted or cancelled document reports its status, not the hold", () => {
  for (const status of ["accepted", "cancelled"]) {
    const { load } = memoryLoader({
      tasks: [taskRow(43, "done", status)],
      files: {
        "docs/tasks/task.43.done/task.43.done.md": docWith(status, T235_HOLD),
      },
    });
    const f = registryFrontier(load(), { evaluateAll: true });
    const row = f.passedOver.find((p) => p.n === 43);
    assert.match(row.reason, /outside the task eligibility floor/);
    assert.equal(
      row.externalBlock,
      undefined,
      `a ${status} document must report the floor, the nearer cause`,
    );
  }
});

test("235: a held row with an unaccepted dependency reports the hold", () => {
  const { load } = memoryLoader({
    tasks: [
      taskRow(44, "base", "planned", "Low"),
      taskRow(45, "both", "planned", "High", "task.44"),
    ],
    files: {
      "docs/tasks/task.44.base/task.44.base.md": docWith("planned"),
      "docs/tasks/task.45.both/task.45.both.md": docWith("planned", T235_HOLD),
    },
  });
  const f = registryFrontier(load(), { evaluateAll: true });
  const row = f.passedOver.find((p) => p.n === 45);
  assert.equal(row.externalBlock, T235_HOLD);
  assert.match(row.reason, /^blocked on an external precondition/);
  assert.doesNotMatch(row.reason, /unaccepted dependency/);
});

test("235: a bug row carrying the field is held like a task row", () => {
  const { load } = memoryLoader({
    bugs: [bugRow(46, "leak", "new")],
    tasks: [taskRow(47, "free", "planned")],
    files: {
      "docs/bugs/bug.46.leak/bug.46.leak.md": docWith(
        "new",
        "vendor-sdk 3.2 released",
      ),
      "docs/tasks/task.47.free/task.47.free.md": docWith("planned"),
    },
  });
  const f = registryFrontier(load(), { evaluateAll: true });
  // A bug outranks a task, so only the hold explains T47 winning.
  assert.equal(f.selected.id, "T47");
  const bug = f.passedOver.find((p) => p.kind === "bug" && p.n === 46);
  assert.equal(bug.externalBlock, "vendor-sdk 3.2 released");
});

test("235: every row held → roadmap-complete, and the detail names each one", () => {
  const { load } = memoryLoader({
    bugs: [bugRow(48, "crash", "new")],
    tasks: [taskRow(49, "held", "planned")],
    files: {
      "docs/bugs/bug.48.crash/bug.48.crash.md": docWith(
        "new",
        "mobile-app v4 shipped",
      ),
      "docs/tasks/task.49.held/task.49.held.md": docWith("planned", T235_HOLD),
    },
  });
  const r = selectNext(parseRoadmap(EMPTY_ROADMAP), { loadRegistries: load });
  assert.equal(r.status, "stop");
  assert.equal(r.stopReason, "roadmap-complete");
  assert.match(r.detail, /2 row\(s\) held on an external precondition/);
  assert.ok(
    r.detail.includes(
      "docs/bugs/bug.48.crash/bug.48.crash.md (mobile-app v4 shipped)",
    ),
    r.detail,
  );
  assert.ok(
    r.detail.includes(`docs/tasks/task.49.held/task.49.held.md (${T235_HOLD})`),
    r.detail,
  );
});

test("235: the selected rationale names a held row ranked above the selection", () => {
  const { load } = memoryLoader({
    tasks: [
      taskRow(50, "held", "planned", "High"),
      taskRow(51, "cancelled", "planned", "High"),
      taskRow(52, "free", "planned", "Low"),
    ],
    files: {
      "docs/tasks/task.50.held/task.50.held.md": docWith("planned", T235_HOLD),
      "docs/tasks/task.51.cancelled/task.51.cancelled.md": docWith("cancelled"),
      "docs/tasks/task.52.free/task.52.free.md": docWith("planned"),
    },
  });
  const r = selectNext(parseRoadmap(EMPTY_ROADMAP), { loadRegistries: load });
  assert.equal(r.item.id, "T52");
  assert.match(r.rationale, /1 registry row\(s\) rejected on document status/);
  assert.match(r.rationale, /1 held on an external precondition: T50 \(/);
  assert.ok(r.rationale.includes(T235_HOLD), r.rationale);
});

test("235: the loader reads each document once for status, the field and a dependency lookup", () => {
  const doc = "docs/tasks/task.53.dep/task.53.dep.md";
  const { load, reads } = memoryLoader({
    tasks: [
      taskRow(53, "dep", "planned", "Low"),
      taskRow(54, "dependent", "planned", "High", "task.53"),
    ],
    files: {
      [doc]: docWith("planned"),
      "docs/tasks/task.54.dependent/task.54.dependent.md": docWith("planned"),
    },
  });
  const loader = load();
  // T54 ranks first: its status, its field, then task.53 as a dependency —
  // then T53's own status and field. Five reader calls, two documents.
  registryFrontier(loader, { evaluateAll: true });
  assert.equal(reads[doc], 1, `${doc} was read ${reads[doc]} times`);
  assert.equal(reads["docs/tasks/task.54.dependent/task.54.dependent.md"], 1);
  assert.equal(reads[REG_TASK_PATH], 1, "the registry itself is read once");
});

test("235: a loader without readExternalBlock selects exactly as before", () => {
  const { opts } = registryOpts({
    tasks: taskRegistry([taskRow(55, "x", "planned")]),
    docs: { "docs/tasks/task.55.x/task.55.x.md": "planned" },
  });
  assert.equal(typeof opts.registries.readExternalBlock, "undefined");
  const f = registryFrontier(opts.registries);
  assert.equal(f.selected.id, "T55");
  assert.ok(f.passedOver.every((p) => p.externalBlock === undefined));
});

test("235 CR-1: a ` #` inside a quoted value is text; outside quotes it starts a comment", () => {
  const fm = (v) => `---\nstatus: planned\nblocked_on_external: ${v}\n---\n`;
  // Same condition: quoted, with and without a trailing comment, in either quote style.
  assert.equal(
    externalBlockOf(fm('"billing-service PR #982 merged"')),
    "billing-service PR #982 merged",
  );
  assert.equal(
    externalBlockOf(fm("'billing-service PR #982 merged'")),
    "billing-service PR #982 merged",
  );
  assert.equal(
    externalBlockOf(fm('"billing-service PR #982 merged"  # see the task')),
    "billing-service PR #982 merged",
  );
  // Different condition: a plain scalar's ` #` is a YAML comment, as before.
  assert.equal(
    externalBlockOf(fm("billing-service PR #982 merged")),
    "billing-service PR",
  );
  assert.equal(
    externalBlockOf(fm("billing v2 live  # owner: ops")),
    "billing v2 live",
  );
  // A quoted placeholder followed by a comment still reads as unset.
  assert.equal(externalBlockOf(fm('"none"  # nothing yet')), null);
  // An escaped quote does not end the value (CR2-1): `\"` inside double quotes,
  // `''` inside single quotes, each read back as one quote character.
  assert.equal(
    externalBlockOf(fm('"billing \\"v2\\" live"')),
    'billing "v2" live',
  );
  assert.equal(
    externalBlockOf(fm('"billing \\"v2\\" live"  # see ops')),
    'billing "v2" live',
  );
  assert.equal(
    externalBlockOf(fm("'billing-service''s PR merged'")),
    "billing-service's PR merged",
  );
  // `\\` is one backslash in double quotes; in single quotes a backslash is literal.
  assert.equal(
    externalBlockOf(fm('"share \\\\ops merged"')),
    "share \\ops merged",
  );
  assert.equal(externalBlockOf(fm("'C:\\ops merged'")), "C:\\ops merged");
  // Status shares the reader: a quoted status keeps reading the same.
  assert.equal(
    parseFrontmatterStatus("---\nstatus: 'accepted'  # done\n---\n"),
    "accepted",
  );
});
