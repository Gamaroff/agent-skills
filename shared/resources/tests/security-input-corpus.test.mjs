// security-input-corpus.test.mjs — the adversarial input corpus
//
// Each block below holds a property that makes the corpus usable as an oracle
// rather than as a list. The four that carry weight:
//
//   A — both directions.  A sink with no `legitimate` case is a corpus an
//                         implementation that refuses everything passes
//                         perfectly. This is the assertion that makes the
//                         accept direction a guarantee rather than an
//                         instruction a model may skip.
//   B — floors.           A sink cannot be added as an empty stub, and the two
//                         replayed corpora (task.67.bug.3's 14 and bug.6's 13)
//                         cannot be quietly trimmed. Every sink in SINKS must
//                         declare a floor here, so adding a sink without
//                         declaring one fails rather than passing vacuously.
//   C — unknown throws.   corpusFor("shel") returning [] would produce a probe
//                         that executes zero candidates and reports no
//                         findings — indistinguishable from a boundary that
//                         held.
//   D — doc parity.       The prose peer renders every case. Without this the
//                         document becomes the third stale copy the corpus
//                         exists to prevent (task.74 found exactly that).

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  SINKS,
  DIRECTIONS,
  CASE_FIELDS,
  OPTIONAL_CASE_FIELDS,
  MATERIALISED_SINKS,
  corpusFor,
  allCases,
  renderCorpusTables,
  renderRow,
} from "../security-input-corpus.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const DOC = "security-input-corpus.md";
const docPath = join(here, "..", DOC);
let _doc;
const doc = () => (_doc ??= readFileSync(docPath, "utf-8"));

/**
 * Per-sink minimum case counts. These are floors, not exact counts — adding a
 * case is always allowed. Shrinking below the floor is what fails.
 *
 * shell-exec's floors are the measured corpora and are deliberately tight: 27
 * hostile is 14 (task.67.bug.3) + 13 (bug.6), and 4 legitimate is bug.6's 2
 * over-refusals plus 2 baselines. Each of those inputs cost a defect to learn.
 */
const FLOORS = Object.freeze({
  "url-authority": { hostile: 8, legitimate: 3 },
  "sql-orm": { hostile: 6, legitimate: 3 },
  "shell-exec": { hostile: 27, legitimate: 4 },
  path: { hostile: 7, legitimate: 3 },
  // task.329: the names isDocsPath refuses, each caught by a broken copy, and
  // the literal names a filesystem-minded check would wrongly refuse.
  "git-name": { hostile: 17, legitimate: 9 },
  // task.354: the names a ref guard must refuse for what git does with them
  // (including two that git's own rules accept), and the names the pipelines create.
  "git-ref-name": { hostile: 17, legitimate: 5 },
  "template-render": { hostile: 5, legitimate: 3 },
  // task.128: the names that defeated qa-cycle.sh, plus the shapes a shell
  // re-reads (substitution, separators, options, globs) and the limits the
  // script states (nine digits, zero). Four legitimate is the floor the task
  // set; five ship.
  filename: { hostile: 8, legitimate: 4 },
  // task.131: one hostile case per report-lint problem code (plus the CRLF
  // variant of a fenced-only section that found the fencedRanges defect), and
  // the report shapes a correct validator must still accept.
  "markdown-structure": { hostile: 9, legitimate: 6 },
  // task 351: the three prototype-reaching key names, and the key shapes real
  // payloads carry, the empty key included.
  "payload-key": { hostile: 3, legitimate: 6 },
});

const byDirection = (sink, direction) =>
  corpusFor(sink).filter((c) => c.direction === direction);

// ---------------------------------------------------------------------------
// Shape
// ---------------------------------------------------------------------------

test("every case satisfies the frozen shape", () => {
  for (const c of allCases()) {
    // Required keys exactly; optional keys only from OPTIONAL_CASE_FIELDS. A
    // materialised sink's cases carry `expected`; nothing else may, and no
    // case may carry a key the engine has no reader for.
    const keys = Object.keys(c);
    const required = keys.filter((k) => !OPTIONAL_CASE_FIELDS.includes(k));
    assert.deepEqual(
      required.sort(),
      [...CASE_FIELDS].sort(),
      `case ${c.id}: keys do not match CASE_FIELDS — an engine reading a ` +
        `field that is sometimes absent cannot compute a verdict from it`,
    );
    assert.ok(
      Object.isFrozen(c),
      `case ${c.id} is not frozen — a probe could mutate the corpus it is ` +
        `testing against and every later probe would see the mutation`,
    );
  }
});

test("why and correct are non-empty prose on every case", () => {
  for (const c of allCases()) {
    for (const field of ["why", "correct"]) {
      assert.equal(
        typeof c[field],
        "string",
        `case ${c.id}: ${field} is not a string`,
      );
      assert.ok(
        c[field].trim().length > 0,
        `case ${c.id}: ${field} is empty — ${field === "correct" ? "without it the case is a list entry, not an oracle" : "a case nobody can explain is a case nobody will keep accurate"}`,
      );
    }
  }
});

test("input is a string on every case, and may legitimately be empty", () => {
  for (const c of allCases()) {
    assert.equal(
      typeof c.input,
      "string",
      `case ${c.id}: input is not a string`,
    );
  }
  // The empty string is itself a hostile input at two sinks, so emptiness is
  // asserted for `why`/`correct` above and deliberately NOT for `input`.
  const empties = allCases().filter((c) => c.input === "");
  assert.ok(
    empties.length >= 1,
    "the empty string has stopped being a case anywhere — it is one of the " +
      "unparseable-input axis's most reliable candidates",
  );
});

test("direction is one of DIRECTIONS on every case", () => {
  for (const c of allCases()) {
    assert.ok(
      DIRECTIONS.includes(c.direction),
      `case ${c.id}: direction "${c.direction}" is not one of ${DIRECTIONS.join(", ")}`,
    );
  }
});

test("sink is stamped correctly and ids are namespaced by it", () => {
  for (const sink of SINKS) {
    for (const c of corpusFor(sink)) {
      assert.equal(c.sink, sink, `case ${c.id}: sink field disagrees`);
      assert.ok(
        c.id.startsWith(`${sink}.`),
        `case ${c.id}: id is not namespaced by its sink, so a hostile case ` +
          `could be run against the wrong parser without anything noticing`,
      );
    }
  }
});

test("ids are unique across the whole corpus", () => {
  const ids = allCases().map((c) => c.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(
    dupes,
    [],
    `duplicate case ids: ${dupes.join(", ")} — a probe report keyed on id ` +
      `would silently merge two different cases into one row`,
  );
});

// ---------------------------------------------------------------------------
// A — both directions
// ---------------------------------------------------------------------------

test("every sink carries at least one legitimate case", () => {
  for (const sink of SINKS) {
    const legit = byDirection(sink, "legitimate");
    assert.ok(
      legit.length >= 1,
      `sink "${sink}" has no legitimate case — an implementation that ` +
        `refuses every input would pass this sink's corpus perfectly, and ` +
        `over-refusal is a defect in the same control`,
    );
  }
});

test("every sink carries at least one hostile case", () => {
  for (const sink of SINKS) {
    assert.ok(
      byDirection(sink, "hostile").length >= 1,
      `sink "${sink}" has no hostile case — it is a stub`,
    );
  }
});

// ---------------------------------------------------------------------------
// B — floors
// ---------------------------------------------------------------------------

test("every sink declares a floor, so a new sink cannot pass vacuously", () => {
  assert.deepEqual(
    [...SINKS].sort(),
    Object.keys(FLOORS).sort(),
    "SINKS and FLOORS disagree — a sink with no declared floor could be " +
      "added as an empty stub and every count assertion below would skip it",
  );
});

test("per-sink case counts meet their floors", () => {
  for (const sink of SINKS) {
    for (const direction of DIRECTIONS) {
      const actual = byDirection(sink, direction).length;
      const floor = FLOORS[sink][direction];
      assert.ok(
        actual >= floor,
        `sink "${sink}" has ${actual} ${direction} cases, below its floor of ` +
          `${floor}. Cases are only ever added here; a drop means one was ` +
          `deleted rather than superseded.`,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// Materialised sinks — a case written to disk needs a pass condition and a fixture
// ---------------------------------------------------------------------------

// task.329 kept `path` as it was: git-name sits beside it, it does not narrow it.
// The ids and directions are pinned, so a case moved between the two sinks is red.
test("the path corpus is unchanged by the git-name sink (task.329)", () => {
  assert.deepEqual(
    corpusFor("path").map((c) => `${c.id}:${c.direction}`),
    [
      "path.dot-dot-relative:hostile",
      "path.dot-dot-deep:hostile",
      "path.absolute:hostile",
      "path.encoded-traversal:hostile",
      "path.symlink-escape:hostile",
      "path.null-byte:hostile",
      "path.prefix-not-boundary:hostile",
      "path.empty:hostile",
      "path.nested-relative:legitimate",
      "path.dots-in-name:legitimate",
      "path.leading-dot:legitimate",
    ],
  );
});

// task.354 kept `git-name` as it was: git-ref-name sits beside it, it does not narrow it.
// The ids and directions are pinned, so a case moved between the two sinks is red.
test("the git-name corpus is unchanged by the git-ref-name sink (task.354)", () => {
  assert.deepEqual(
    corpusFor("git-name").map((c) => `${c.id}:${c.direction}`),
    [
      "git-name.dot-git-root:hostile",
      "git-name.dot-git-bare:hostile",
      "git-name.dot-git-nested:hostile",
      "git-name.dot-git-case:hostile",
      "git-name.dot-git-stream:hostile",
      "git-name.dot-git-stream-name:hostile",
      "git-name.dot-dot-segment:hostile",
      "git-name.leading-slash:hostile",
      "git-name.dot-slash:hostile",
      "git-name.empty-segment:hostile",
      "git-name.trailing-slash:hostile",
      "git-name.control-char:hostile",
      "git-name.c1-control:hostile",
      "git-name.tab:hostile",
      "git-name.nul:hostile",
      "git-name.config-root:hostile",
      "git-name.config-nested:hostile",
      "git-name.encoded-slash-literal:legitimate",
      "git-name.encoded-traversal-literal:legitimate",
      "git-name.symlink-shaped-name:legitimate",
      "git-name.space-and-parens:legitimate",
      "git-name.plus-signs:legitimate",
      "git-name.colon-name:legitimate",
      "git-name.non-ascii:legitimate",
      "git-name.dotfile:legitimate",
      "git-name.dots-in-name:legitimate",
    ],
  );
});

test("every materialised sink's cases carry `expected`, and no other sink's do", () => {
  for (const sink of SINKS) {
    const materialised = Object.hasOwn(MATERIALISED_SINKS, sink);
    for (const c of corpusFor(sink)) {
      if (materialised) {
        assert.ok(
          c.expected && typeof c.expected === "object",
          `case ${c.id}: a materialised sink's case has no \`expected\` — ` +
            `the shell entry form would have nothing to compare a run against ` +
            `and would decline it, which reads as a probe that ran nothing`,
        );
        assert.ok(
          Object.isFrozen(c.expected),
          `case ${c.id}: expected is not frozen`,
        );
        assert.equal(
          typeof c.expected.stdout,
          "string",
          `case ${c.id}: expected.stdout`,
        );
        assert.equal(
          typeof c.expected.exit,
          "number",
          `case ${c.id}: expected.exit`,
        );
        assert.equal(
          c.expected.stderr,
          "",
          `case ${c.id}: expected.stderr must be "" — a leaked error with the ` +
            `right value on stdout is the pre-fix qa-cycle.sh on most orderings`,
        );
      } else {
        assert.ok(
          !("expected" in c),
          `case ${c.id}: \`expected\` on a non-materialised sink has no reader`,
        );
      }
    }
  }
});

test("a materialised sink's controls bracket every hostile name under LC_ALL=C", () => {
  // The reproduction is by stdout only when the hostile name is processed
  // after the low control and before the high one; byte order is what
  // LC_ALL=C pins, so byte order is what this asserts.
  const byteCompare = (a, b) =>
    Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
  for (const [sink, fixture] of Object.entries(MATERIALISED_SINKS)) {
    assert.ok(fixture.controls.length >= 2, `${sink}: fewer than two controls`);
    const sorted = [...fixture.controls].sort(byteCompare);
    const [low, high] = [sorted[0], sorted[sorted.length - 1]];
    for (const c of byDirection(sink, "hostile")) {
      assert.ok(
        byteCompare(low, c.input) < 0 && byteCompare(c.input, high) < 0,
        `${c.id}: "${c.input}" is not bracketed by the controls ` +
          `(${low} … ${high}) in byte order — the pre-fix reproduction would ` +
          `depend on which side of the highest gate the name lands`,
      );
      assert.equal(
        c.expected.stdout,
        `${fixture.highValue}\n`,
        `${c.id}: a handled hostile name must leave the high control's value`,
      );
    }
    for (const c of byDirection(sink, "legitimate")) {
      assert.ok(
        Number(c.expected.stdout) > Number(fixture.highValue),
        `${c.id}: a legitimate name must carry a number above the high control, ` +
          `or a stub that only ever prints the control passes it`,
      );
    }
  }
});

test("a materialised name never carries a path separator or NUL", () => {
  // The engine appends the name to the fixture directory raw (join() would
  // normalise a traversal into a write outside it), so a separator is a
  // decline at run time. Assert it here so a case cannot be added that is
  // declined on every run and silently lowers the count.
  for (const sink of Object.keys(MATERIALISED_SINKS)) {
    for (const c of corpusFor(sink)) {
      assert.ok(
        !c.input.includes("/") && !c.input.includes("\0"),
        `${c.id}: name carries "/" or NUL and cannot be materialised`,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// Purity — the corpus supplies inputs, it does not run them
// ---------------------------------------------------------------------------

test("the module's top level contains no call that could do anything", () => {
  const src = readFileSync(
    join(here, "..", "security-input-corpus.mjs"),
    "utf-8",
  );
  // Strip string, template and comment content first: the corpus legitimately
  // CONTAINS `${process.env.SECRET}` and `<script>` as case inputs, and a naive
  // grep would read a hostile input as a hostile module.
  const code = src
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
    .replace(/`(?:[^`\\]|\\.)*`/g, "``")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  const imports = code.match(
    /^\s*import\s|[^.\w]require\s*\(|^\s*export\s+\*/gm,
  );
  assert.equal(
    imports,
    null,
    "security-input-corpus.mjs has acquired an import — the corpus is inputs " +
      "only, and a dependency is the first step to one that runs them: " +
      `${imports?.join(", ")}`,
  );

  // CALL SHAPES, not a list of module names.
  //
  // The first version of this check grepped for `child_process`, `node:fs`,
  // `eval(` and friends. Measured against a hostile body, all of
  //   const fs = await import(p.join(""));  fs.writeFileSync(…);
  //   Object.getPrototypeOf(async function(){}).constructor("…")();
  //   fetch("…");
  // survived the stripping with zero hits: a dynamic import needs no literal
  // module name, `.constructor()` reaches Function without naming it, and
  // `fetch` was simply not on the list. A name list can only forbid the
  // spellings someone thought of; a shape list forbids the mechanism.
  const FORBIDDEN_SHAPES = [
    [/\bimport\s*\(/, "a dynamic import()"],
    [/\brequire\s*\(/, "require()"],
    [/\bfetch\s*\(/, "fetch()"],
    [/\.constructor\s*\(/, "a .constructor() call (reaches Function)"],
    [/\bFunction\s*\(/, "the Function constructor"],
    [/\beval\s*\(/, "eval()"],
    [/\bprocess\s*\./, "the process object"],
    [/\bglobalThis\b/, "globalThis"],
    [/\b(?:exec|execSync|spawn|spawnSync)\s*\(/, "process spawning"],
    [
      /\b(?:readFile|writeFile|appendFile|unlink|mkdir)\w*\s*\(/,
      "filesystem IO",
    ],
    [/\bsetTimeout\s*\(|\bsetInterval\s*\(/, "a timer"],
  ];
  for (const [shape, description] of FORBIDDEN_SHAPES) {
    const m = code.match(shape);
    assert.equal(
      m,
      null,
      `security-input-corpus.mjs contains ${description} (${m?.[0]}). ` +
        `Importing this module must be safe in any context — including a ` +
        `security review of the module itself.`,
    );
  }
});

test("importing the module has no observable side effect", async () => {
  const before = {
    exit: process.listenerCount("exit"),
    cwd: process.cwd(),
    argv: process.argv.length,
  };
  await import("../security-input-corpus.mjs?purity-probe");
  assert.equal(
    process.listenerCount("exit"),
    before.exit,
    "import added an exit listener",
  );
  assert.equal(
    process.cwd(),
    before.cwd,
    "import changed the working directory",
  );
  assert.equal(process.argv.length, before.argv, "import mutated argv");
});

// ---------------------------------------------------------------------------
// C — unknown sink throws
// ---------------------------------------------------------------------------

test("corpusFor throws on an unknown sink rather than returning []", () => {
  for (const bad of ["shel", "SHELL-EXEC", "url", "", "toString"]) {
    assert.throws(
      () => corpusFor(bad),
      /Unknown sink/,
      `corpusFor(${JSON.stringify(bad)}) did not throw. Returning an empty ` +
        `array would produce a probe that executes zero candidates and finds ` +
        `nothing — indistinguishable from a boundary that held.`,
    );
  }
});

test("corpusFor returns a frozen array for every known sink", () => {
  for (const sink of SINKS) {
    const cases = corpusFor(sink);
    assert.ok(Array.isArray(cases), `corpusFor("${sink}") is not an array`);
    assert.ok(
      Object.isFrozen(cases),
      `corpusFor("${sink}") is not frozen — a caller could push into the ` +
        `shared corpus and change what every later probe runs`,
    );
  }
});

test("allCases is memoised and at least as large as the declared floors", () => {
  // Asserting the length against SINKS.flatMap(corpusFor) would restate
  // allCases()'s own body and could never fail. FLOORS is an independent source
  // of truth, so it can.
  const floor = Object.values(FLOORS).reduce(
    (n, f) => n + f.hostile + f.legitimate,
    0,
  );
  assert.ok(
    allCases().length >= floor,
    `allCases() returned ${allCases().length} cases, below the ${floor} the ` +
      `FLOORS table declares`,
  );
  assert.equal(
    allCases(),
    allCases(),
    "allCases() is not memoised — it re-freezes a fresh array per call, so the " +
      "freeze protects nothing shared",
  );
});

// ---------------------------------------------------------------------------
// D — the prose peer IS the renderer's output
// ---------------------------------------------------------------------------
// One assertion replaces three. Comparing against renderCorpusTables() catches
// every drift the old row-by-row checks caught AND three they could not: a case
// rendered under the wrong sink heading, a hostile case rendered under
// "Legitimate", and a stale hand-written count sentence. There is also no second
// renderer in this file to fall out of step with the one that generated the doc.

/**
 * A STRUCTURAL check on the renderer, not a comparison against it.
 *
 * The parity test below compares the document with `renderCorpusTables()`. That
 * cannot see a bug in the renderer itself: both sides are equally wrong and
 * compare equal. Two rows shipped as malformed tables that way — `why`/`correct`
 * are prose about shell and path syntax, so they quote `|` (`>|`, `||`)
 * routinely, and only the input column was being escaped.
 *
 * Every row must have exactly four unescaped pipes and live on one line.
 */
test("every rendered row is a well-formed four-column table row", () => {
  for (const c of allCases()) {
    const row = renderRow(c);
    const pipes = (row.match(/(?<!\\)\|/g) || []).length;
    assert.equal(
      pipes,
      4,
      `case ${c.id} renders with ${pipes} unescaped pipes, not 4 — the row ` +
        `breaks the table. An unescaped "|" in why/correct ends the cell.`,
    );
    assert.ok(
      !/[\n\r]/.test(row),
      `case ${c.id} renders with a newline in its row, which splits the table`,
    );
  }
});

test("the prose peer contains the generated tables verbatim", () => {
  const tables = renderCorpusTables();
  assert.ok(
    doc().includes(tables),
    `${DOC} is not in step with renderCorpusTables(). The case tables are ` +
      `GENERATED — regenerate them rather than editing by hand:\n\n` +
      `  cd shared/resources && node -e 'import("./security-input-corpus.mjs")` +
      `.then((m) => process.stdout.write(m.renderCorpusTables()))'\n\n` +
      `A case that exists in only one of the two is how this became a third ` +
      `stale copy in task.74.`,
  );
});

test("every case appears in the document, under its own sink and direction", () => {
  // Belt and braces on the block match above: if the block assertion fails, this
  // names WHICH case moved, which the includes() check cannot.
  const text = doc();
  for (const sink of SINKS) {
    const sinkStart = text.indexOf(`### \`${sink}\``);
    assert.ok(sinkStart >= 0, `${DOC}: no section for sink "${sink}"`);
    const nextSink = SINKS.map((s2) => text.indexOf(`### \`${s2}\``))
      .filter((i) => i > sinkStart)
      .sort((a, b) => a - b)[0];
    const section = text.slice(
      sinkStart,
      nextSink === undefined ? undefined : nextSink,
    );

    for (const direction of DIRECTIONS) {
      const heading =
        direction === "hostile"
          ? "#### Hostile — must not be accepted"
          : "#### Legitimate — must still be accepted";
      const start = section.indexOf(heading);
      assert.ok(start >= 0, `${DOC}: sink "${sink}" has no ${direction} table`);
      const otherHeading =
        direction === "hostile"
          ? "#### Legitimate — must still be accepted"
          : "#### Hostile — must not be accepted";
      const otherAt = section.indexOf(otherHeading, start);
      const slice = section.slice(start, otherAt > start ? otherAt : undefined);

      for (const c of corpusFor(sink).filter(
        (x) => x.direction === direction,
      )) {
        assert.ok(
          slice.includes(renderRow(c)),
          `${DOC}: case ${c.id} is not in the "${sink}" ${direction} table`,
        );
      }
    }
  }
});

test("the prose peer states the method ordering and both directions", () => {
  const text = doc();
  for (const needle of [
    "What a sink is",
    "The method ordering",
    "Both directions, always",
  ]) {
    assert.ok(
      text.includes(needle),
      `${DOC}: the "${needle}" section is gone — it is what makes the case ` +
        `tables interpretable`,
    );
  }
  assert.ok(
    /Grep\b[^\n]*\bpresen/i.test(text),
    `${DOC}: the ranking no longer says what grep establishes. Presence is ` +
      `the thing that misleads, and saying so is the point of the ordering.`,
  );
});

// ---------------------------------------------------------------------------
// The prompts that LIST the sinks name every one of them (task.131 QA cycle 2)
// ---------------------------------------------------------------------------
// Two prompts tell a reader which sinks exist and how to choose one. Each is a
// second enumeration of SINKS, and an enumeration that drifts sends a reader to
// `unverifiable` for a control a sink already fits: /review-security still said
// "five sinks" and "called with exactly one argument" after markdown-structure
// and --args-json landed (TASK-131-BUG-5). Derived from SINKS, so adding a sink
// turns this red until both prompts name it.
test("every sink is named in each prompt's sink enumeration", () => {
  // The ENUMERATION, not the whole file: a sink named anywhere else (a
  // shell-form comment, an example) says nothing about the list a reader
  // chooses from. develop's finalise prompt named `filename` in a comment
  // while its Sinks: list omitted it, and a whole-file check passed on that
  // drift (task.131 QA cycle 3, TASK-131-BUG-6). Each extract is bounded by
  // two anchors, and a floor on the extract keeps a moved anchor from reading
  // as a clean empty list. The review prompt's extract ends at "Pick by", the
  // end of its list sentence: running on to "No sink fits" took in the sink
  // table and the routing sentence, which also name every sink, so dropping
  // one from the list itself passed (task.329 DoD, mutation M12).
  const ENUMERATIONS = [
    ["finalise-dod-security-prompt.md", "Sinks: ", "— pick by"],
    ["security-review-prompt.md", "`SINKS` (", "Pick by"],
  ];
  for (const [prompt, from, to] of ENUMERATIONS) {
    const text = readFileSync(join(here, "..", prompt), "utf-8");
    const a = text.indexOf(from);
    const b = a === -1 ? -1 : text.indexOf(to, a);
    assert.ok(a !== -1 && b > a, `${prompt}: enumeration anchors not found`);
    const extract = text.slice(a, b);
    const named = SINKS.filter((sink) => extract.includes(`\`${sink}\``));
    assert.ok(
      named.length >= 5,
      `${prompt}: the extracted enumeration names only ${named.length} sink(s) — the anchors probably moved`,
    );
    const missing = SINKS.filter((sink) => !named.includes(sink));
    assert.deepEqual(
      missing,
      [],
      `${prompt}'s sink enumeration does not name: ${missing.join(", ")}`,
    );
  }
});
