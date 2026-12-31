/**
 * Behavioural tests for `finding-anchors.js` (task.194).
 *
 * The pure checker is driven with an injected `readFile`; the CLI is spawned against
 * real files and a throwaway git repository. The motivating incident is PR #594, where
 * the code reviewer reported `scripts/smoke/slugify.js:77` for an 11-line file — that
 * shape is out-of-range and easy. The case it does NOT show is the dangerous one: on a
 * long file a patch line number lands on a real line, and only the quoted `line_text`
 * can tell the line is wrong. The long-file control below is that case.
 *
 * Run via: node --test shared/resources/tests/finding-anchors.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
  mkdirSync,
  symlinkSync,
} from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { boundedExecFileSync } from "../bounded-spawn.js";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.join(__dirname, "..", "finding-anchors.js");
const {
  checkAnchors,
  anchorOf,
  fieldOf,
  makeReader,
  findingsOf,
  lensesOf,
  run,
  MALFORMED,
} = createRequire(import.meta.url)(ENGINE);

// The PR #594 fixture file: 11 lines, the real line of the defect is 8.
const SLUGIFY =
  [
    "'use strict';",
    "",
    "// Turn a title into a URL slug.",
    "function slugify(title) {",
    "  return String(title)",
    "    .toLowerCase()",
    "    .trim()",
    "    .replace(/[^a-z0-9]+/g, '-');",
    "}",
    "",
    "module.exports = { slugify };",
  ].join("\n") + "\n";

// A 120-line file whose every line is distinct, so a wrong line is in range.
const LONG =
  Array.from(
    { length: 120 },
    (_, i) => `const value${i + 1} = compute(${i + 1});`,
  ).join("\n") + "\n";

const files = { "scripts/smoke/slugify.js": SLUGIFY, "src/long.js": LONG };
const reader = () => {
  const calls = [];
  const readFile = (p) => {
    calls.push(p);
    return Object.prototype.hasOwnProperty.call(files, p) ? files[p] : null;
  };
  return { readFile, calls };
};
const verdictOf = (finding) => checkAnchors([finding], reader())[0].verdict;

test("PR #594 shape: a patch line number past the end of an 11-line file is out-of-range", () => {
  const [r] = checkAnchors(
    [{ id: "CR-1", file_line: "scripts/smoke/slugify.js:77" }],
    reader(),
  );
  assert.equal(r.verdict, "out-of-range");
  assert.equal(r.lineCount, 11);
});

test("long-file control: an in-range wrong line is caught by line_text, the right line is ok", () => {
  const quoted = "const value8 = compute(8);";
  assert.equal(
    verdictOf({ file_line: "src/long.js:77", line_text: quoted }),
    "text-mismatch",
  );
  assert.equal(
    verdictOf({ file_line: "src/long.js:8", line_text: quoted }),
    "ok",
  );
});

test("text-mismatch reports what was expected and what the line says", () => {
  const [r] = checkAnchors(
    [
      {
        id: "CR-2",
        file_line: "src/long.js:77",
        line_text: "const value8 = compute(8);",
      },
    ],
    reader(),
  );
  assert.equal(r.expected, "const value8 = compute(8);");
  assert.equal(r.actual, "const value77 = compute(77);");
});

test("no line_text: the range is checked and the verdict says the text was not", () => {
  assert.equal(
    verdictOf({ file_line: "scripts/smoke/slugify.js:8" }),
    "unchecked-text",
  );
  assert.equal(
    verdictOf({ file_line: "scripts/smoke/slugify.js:8", line_text: "   " }),
    "unchecked-text",
  );
});

test("no-such-file for a path that does not exist", () => {
  assert.equal(verdictOf({ file_line: "src/missing.js:3" }), "no-such-file");
});

test("line 0 and a negative line are out-of-range; the last line is in range", () => {
  assert.equal(
    verdictOf({ file_line: "scripts/smoke/slugify.js:0" }),
    "out-of-range",
  );
  assert.equal(
    verdictOf({ file_line: "scripts/smoke/slugify.js:-2" }),
    "out-of-range",
  );
  assert.equal(
    verdictOf({
      file_line: "scripts/smoke/slugify.js:11",
      line_text: "module.exports = { slugify };",
    }),
    "ok",
  );
  assert.equal(
    verdictOf({ file_line: "scripts/smoke/slugify.js:12" }),
    "out-of-range",
  );
});

test("no-line: an AC id, a bare path and a compound conformance ref", () => {
  assert.equal(verdictOf({ ref: "AC-3" }), "no-line");
  assert.equal(verdictOf({ ref: "docs/tasks/task.9/task.9.md" }), "no-line");
  // What the conformance lens actually emitted on PR #594. A lazy `^(.+?):` parsed this as a
  // path called "AC-3 / scripts/smoke/slugify.js" and reported no-such-file (task.194 review 1).
  assert.equal(
    verdictOf({ ref: "AC-3 / scripts/smoke/slugify.js:8" }),
    "no-line",
  );
  assert.equal(
    anchorOf({ ref: "AC-3 / scripts/smoke/slugify.js:8" }).path,
    null,
  );
});

// task.195 SC-1. The lens is the KEY the finding carries. A conformance `ref` may name a criterion;
// a code `file_line` that does not parse is the reviewer breaking its one-line contract, and must
// not read as clean.
test("unparseable: a code file_line that is a bare path, a range or empty is malformed", () => {
  for (const file_line of ["src/x.ts", "src/long.js:42-58", "", null]) {
    assert.equal(
      verdictOf({ file_line }),
      "unparseable",
      JSON.stringify(file_line),
    );
  }
  assert.ok(MALFORMED.has("unparseable"));
});

test("unparseable vs no-line is decided by the key, in a bare array and a wrapped doc alike", () => {
  const pair = [
    { id: "code", file_line: "src/long.js:42-58" },
    { id: "conf", ref: "AC-3" },
  ];
  const bare = checkAnchors(pair, reader()).map((r) => r.verdict);
  assert.deepEqual(bare, ["unparseable", "no-line"]);
  const wrapped = findingsOf({
    code_review: { findings: [pair[0]] },
    pr_conformance: { findings: [pair[1]] },
  });
  assert.deepEqual(
    checkAnchors(wrapped, reader()).map((r) => r.verdict),
    ["unparseable", "no-line"],
  );
  // A compound conformance ref stays clean; the same text as a file_line does not.
  assert.equal(verdictOf({ ref: "AC-3 / x.js:8" }), "no-line");
  assert.equal(verdictOf({ file_line: "AC-3 / x.js:8" }), "unparseable");
});

// task.195 QA cycle 1 (TASK-195-QA1-1): a code finding that has LOST its file_line key read as a
// clean conformance no-line, because the lens was decided by the key alone. Under a wrapper the
// wrapper decides; only a bare array, which has none, falls back to the key.
test("under a wrapper the wrapper decides the lens: a code finding with no file_line is unparseable", () => {
  const doc = {
    code_review: { findings: [{ id: "CR-9", finding: "no location at all" }] },
    pr_conformance: { findings: [{ id: "PC-1", ref: "AC-3" }] },
  };
  const findings = findingsOf(doc);
  assert.deepEqual(lensesOf(doc), ["code", "conformance"]);
  assert.deepEqual(
    checkAnchors(findings, { ...reader(), lenses: lensesOf(doc) }).map(
      (r) => r.verdict,
    ),
    ["unparseable", "no-line"],
  );
  // Control: the same keyless finding in a bare array has no wrapper — the key decides, as before.
  assert.equal(lensesOf([{ id: "x" }]), null);
  assert.equal(verdictOf({ id: "CR-9" }), "no-line");
});

// task.195 QA cycle 3 (TASK-195-QA3-1). A non-string anchor was stringified before matching, so
// ["x.js:8"] read as x.js:8 and verified, and the inline selector later failed on the non-string.
test("a non-string anchor is never matched: code reads unparseable, conformance no-line", () => {
  const anchor = "scripts/smoke/slugify.js:8";
  for (const raw of [[anchor], { file: anchor }, 8, true]) {
    assert.equal(
      verdictOf({ file_line: raw }),
      "unparseable",
      JSON.stringify(raw),
    );
    assert.equal(verdictOf({ ref: raw }), "no-line", JSON.stringify(raw));
  }
  // A non-string line_text is checked further in "line_text: only absent is unchecked …" below.
  // Controls: the same anchor and quote as strings still verify.
  assert.equal(verdictOf({ file_line: anchor }), "unchecked-text");
  assert.equal(
    verdictOf({
      file_line: anchor,
      line_text: ".replace(/[^a-z0-9]+/g, '-');",
    }),
    "ok",
  );
});

// task.195 QA cycle 4 (TASK-195-QA4-1). The QA3-1 fix read a non-string line_text as absent, so
// a wrong quote became the clean unchecked-text. One field reader decides absent / string / invalid
// for every field; across the input class, only absent is unchecked, and invalid is a mismatch.
test("line_text: only absent is unchecked; every other non-string is a text-mismatch", () => {
  const anchor = "scripts/smoke/slugify.js:8";
  const real = ".replace(/[^a-z0-9]+/g, '-');";
  // Should merge: every absent spelling reads the same, unchecked.
  for (const q of [undefined, null, "", "   ", "\t\n"]) {
    assert.equal(
      verdictOf({ file_line: anchor, line_text: q }),
      "unchecked-text",
      JSON.stringify(q),
    );
  }
  // Should not merge with absent: an invalid quote, including one that holds the right text, an
  // empty array and a falsy scalar, is a mismatch on both lenses.
  for (const q of [
    [real],
    ["return y;"],
    [],
    {},
    { text: real },
    0,
    8,
    false,
    true,
  ]) {
    assert.equal(
      verdictOf({ file_line: anchor, line_text: q }),
      "text-mismatch",
      JSON.stringify(q),
    );
    assert.equal(
      verdictOf({ ref: anchor, line_text: q }),
      "text-mismatch",
      `ref ${JSON.stringify(q)}`,
    );
  }
  // The mismatch reports the quote as given, not a stringified one.
  const [r] = checkAnchors([{ file_line: anchor, line_text: [real] }], {
    readFile: () => SLUGIFY,
  });
  assert.deepEqual(r.expected, [real]);
  // Controls: the string quote matches; a wrong string quote is still a mismatch.
  assert.equal(verdictOf({ file_line: anchor, line_text: real }), "ok");
  assert.equal(
    verdictOf({ file_line: anchor, line_text: "return y;" }),
    "text-mismatch",
  );
});

test("fieldOf: the one reader of every finding field", () => {
  for (const v of [undefined, null, "", "  "])
    assert.equal(fieldOf(v).kind, "absent");
  assert.deepEqual(fieldOf("a.js:1"), { kind: "string", value: "a.js:1" });
  for (const v of [[], ["a.js:1"], {}, 0, 1, false, true]) {
    assert.equal(fieldOf(v).kind, "invalid", JSON.stringify(v));
  }
});

test("a conformance ref of the path:line form is checked like a file_line", () => {
  assert.equal(
    verdictOf({
      ref: "scripts/smoke/slugify.js:8",
      line_text: ".replace(/[^a-z0-9]+/g, '-');",
    }),
    "ok",
  );
  assert.equal(
    verdictOf({ ref: "scripts/smoke/slugify.js:77" }),
    "out-of-range",
  );
});

test("whitespace: indentation and internal spacing differ, both sides are collapsed", () => {
  assert.equal(
    verdictOf({
      file_line: "scripts/smoke/slugify.js:5",
      line_text: "return String(title)",
    }),
    "ok",
  );
  assert.equal(
    verdictOf({
      file_line: "scripts/smoke/slugify.js:5",
      line_text: "\treturn   String(title)  ",
    }),
    "ok",
  );
});

test("a line_text that is a substring of the line matches", () => {
  assert.equal(
    verdictOf({
      file_line: "scripts/smoke/slugify.js:8",
      line_text: "/[^a-z0-9]+/g",
    }),
    "ok",
  );
});

test("CRLF line endings do not turn a match into a mismatch", () => {
  const crlf = { "w.js": "one\r\ntwo\r\n" };
  const [r] = checkAnchors([{ file_line: "w.js:2", line_text: "two" }], {
    readFile: (p) => crlf[p] ?? null,
  });
  assert.equal(r.verdict, "ok");
});

test("SC-7: each distinct path is read once per run", () => {
  const { readFile, calls } = reader();
  checkAnchors(
    [
      { file_line: "src/long.js:1" },
      { file_line: "src/long.js:2" },
      { file_line: "scripts/smoke/slugify.js:3" },
      { ref: "AC-1" },
    ],
    { readFile },
  );
  assert.deepEqual(calls.sort(), ["scripts/smoke/slugify.js", "src/long.js"]);
});

// ---------------------------------------------------------------- CLI

function cli(args, cwd, env) {
  const r = spawnSync(process.execPath, [ENGINE, ...args], {
    cwd,
    encoding: "utf8",
    env: env ? { ...process.env, ...env } : process.env,
  });
  return {
    code: r.status,
    out: r.stdout,
    err: r.stderr,
    json: () => JSON.parse(r.stdout),
  };
}

function scratch() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "finding-anchors-"));
  mkdirSync(path.join(dir, "scripts", "smoke"), { recursive: true });
  writeFileSync(path.join(dir, "scripts", "smoke", "slugify.js"), SLUGIFY);
  return dir;
}

test("CLI exits 0 with reason ok when every anchor is clean", () => {
  const dir = scratch();
  try {
    const f = path.join(dir, "findings.json");
    writeFileSync(
      f,
      JSON.stringify({
        code_review: {
          findings: [
            {
              id: "CR-1",
              file_line: "scripts/smoke/slugify.js:8",
              line_text: ".replace(/[^a-z0-9]+/g, '-');",
            },
          ],
        },
        pr_conformance: { findings: [{ id: "PC-1", ref: "AC-3" }] },
      }),
    );
    const r = cli(["--findings-file", f, "--root", dir, "--json"], dir);
    assert.equal(r.code, 0, r.err);
    const out = r.json();
    assert.equal(out.reason, "ok");
    assert.deepEqual(
      out.results.map((x) => [x.id, x.verdict]),
      [
        ["CR-1", "ok"],
        ["PC-1", "no-line"],
      ],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI exits 1 with reason malformed-anchors on the PR #594 shape, one verdict per finding", () => {
  const dir = scratch();
  try {
    const f = path.join(dir, "findings.json");
    writeFileSync(
      f,
      JSON.stringify([
        { id: "CR-1", file_line: "scripts/smoke/slugify.js:77" },
        { id: "CR-2", file_line: "scripts/smoke/slugify.js:8" },
      ]),
    );
    const r = cli(["--findings-file", f, "--root", dir, "--json"], dir);
    assert.equal(r.code, 1);
    const out = r.json();
    assert.equal(out.reason, "malformed-anchors");
    assert.deepEqual(
      out.results.map((x) => x.verdict),
      ["out-of-range", "unchecked-text"],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI exits 2 with reason usage when --findings-file is missing", () => {
  const r = cli(["--json"], os.tmpdir());
  assert.equal(r.code, 2);
  assert.equal(r.json().reason, "usage");
  const bare = cli([], os.tmpdir());
  assert.equal(bare.code, 2);
  assert.match(bare.err, /--findings-file is required/);
});

test("CLI exits 2 on a findings file with no findings array", () => {
  const dir = scratch();
  try {
    const f = path.join(dir, "findings.json");
    writeFileSync(f, JSON.stringify({ something: [] }));
    const r = cli(["--findings-file", f, "--json"], dir);
    assert.equal(r.code, 2);
    assert.equal(r.json().reason, "usage");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// task.195 DoD 1: one lens's findings that is not an array, beside a valid other lens, used to be
// skipped — its findings vanished and the run read `ok`. Every lens present must hold an array.
test("every lens present must hold a findings array; a lens that did not run may be absent or null", () => {
  const conformance = { findings: [{ id: "PC-1", ref: "AC-3" }] };
  assert.equal(
    findingsOf({
      code_review: { findings: "oops" },
      pr_conformance: conformance,
    }),
    null,
  );
  assert.equal(
    findingsOf({ code_review: { findings: [] }, pr_conformance: {} }),
    null,
  );
  assert.equal(
    findingsOf({ code_review: "x", pr_conformance: conformance }),
    null,
  );
  // Controls: an absent or null lens is a lens that did not run.
  assert.deepEqual(
    findingsOf({ pr_conformance: conformance }),
    conformance.findings,
  );
  assert.deepEqual(
    findingsOf({ code_review: null, pr_conformance: conformance }),
    conformance.findings,
  );
  const dir = scratch();
  try {
    const f = path.join(dir, "findings.json");
    writeFileSync(
      f,
      JSON.stringify({
        code_review: { findings: "oops" },
        pr_conformance: conformance,
      }),
    );
    const r = cli(["--findings-file", f, "--json"], dir);
    assert.equal(r.code, 2);
    assert.equal(r.json().reason, "usage");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI refuses a path that climbs out of --root as no-such-file", () => {
  const dir = scratch();
  try {
    const f = path.join(dir, "findings.json");
    writeFileSync(f, JSON.stringify([{ file_line: "../outside.js:1" }]));
    writeFileSync(path.join(path.dirname(dir), "outside.js"), "x\n");
    const r = cli(["--findings-file", f, "--root", dir, "--json"], dir);
    assert.equal(r.json().results[0].verdict, "no-such-file");
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(path.join(path.dirname(dir), "outside.js"), { force: true });
  }
});

test("--annotate writes the input back with anchor_check on every finding", () => {
  const dir = scratch();
  try {
    const f = path.join(dir, "findings.json");
    writeFileSync(
      f,
      JSON.stringify({
        code_review: {
          reviewed: "1 file",
          findings: [{ id: "CR-1", file_line: "scripts/smoke/slugify.js:77" }],
          truncated_count: 0,
        },
        pr_conformance: { findings: [{ id: "PC-1", ref: "AC-3" }] },
      }),
    );
    const r = cli(
      ["--findings-file", f, "--root", dir, "--annotate", f, "--json"],
      dir,
    );
    assert.equal(r.code, 1);
    const doc = JSON.parse(readFileSync(f, "utf8"));
    assert.equal(
      doc.code_review.reviewed,
      "1 file",
      "the rest of the document is kept",
    );
    assert.equal(doc.code_review.findings[0].anchor_check, "out-of-range");
    assert.equal(doc.pr_conformance.findings[0].anchor_check, "no-line");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--rev reads the committed file through git, not the working tree", () => {
  const dir = scratch();
  try {
    const git = (...a) =>
      execFileSync("git", a, {
        cwd: dir,
        maxBuffer: 256 * 1024 * 1024,
        stdio: "ignore",
      });
    git("init", "-q");
    git("-c", "user.email=t@t", "-c", "user.name=t", "add", ".");
    git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "-m", "c");
    // The working tree now disagrees with HEAD: line 8 is gone.
    writeFileSync(path.join(dir, "scripts", "smoke", "slugify.js"), "x\n");
    const f = path.join(os.tmpdir(), `fa-${process.pid}-${Date.now()}.json`);
    writeFileSync(
      f,
      JSON.stringify([
        {
          id: "CR-1",
          file_line: "scripts/smoke/slugify.js:8",
          line_text: "-');",
        },
      ]),
    );
    try {
      const atHead = cli(
        ["--findings-file", f, "--root", dir, "--rev", "HEAD", "--json"],
        dir,
      );
      assert.equal(atHead.code, 0, atHead.err);
      assert.equal(atHead.json().results[0].verdict, "ok");
      const onDisk = cli(["--findings-file", f, "--root", dir, "--json"], dir);
      assert.equal(onDisk.json().results[0].verdict, "out-of-range");
      const noRev = cli(
        ["--findings-file", f, "--root", dir, "--rev", "no-such-rev", "--json"],
        dir,
      );
      // An unresolvable rev is "could not look": exit 2, reason bad-rev, no verdicts —
      // never no-such-file on every finding (task.194 QA cycle 1, CR-1).
      assert.equal(noRev.code, 2);
      assert.equal(noRev.json().reason, "bad-rev");
      assert.equal(noRev.json().results, undefined);
      const annotated = cli(
        [
          "--findings-file",
          f,
          "--root",
          dir,
          "--rev",
          "no-such-rev",
          "--annotate",
          f,
          "--json",
        ],
        dir,
      );
      assert.equal(annotated.code, 2);
      assert.equal(
        JSON.parse(readFileSync(f, "utf8"))[0].anchor_check,
        undefined,
        "a bad rev must not annotate findings with verdicts it could not reach",
      );
    } finally {
      rmSync(f, { force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// task.194 QA cycle 1, SEC-1: the working-tree reader judged containment on the lexical path and
// then followed a symlink, so `uploads/link-to-etc/passwd` read /etc/passwd. Both directions:
// a link that escapes is refused; a link that stays inside the root still reads.
test("the working-tree reader refuses a symlink that escapes --root and keeps one that stays inside", () => {
  const base = mkdtempSync(path.join(os.tmpdir(), "finding-anchors-link-"));
  try {
    const root = path.join(base, "root");
    const outside = path.join(base, "outside");
    mkdirSync(path.join(root, "src"), { recursive: true });
    mkdirSync(outside);
    writeFileSync(path.join(outside, "secret.txt"), "TOP SECRET\n");
    writeFileSync(path.join(root, "src", "real.js"), "const a = 1;\n");
    symlinkSync(outside, path.join(root, "escape"));
    symlinkSync(path.join(root, "src"), path.join(root, "inside"));
    const read = makeReader({ root });
    assert.equal(
      read("escape/secret.txt"),
      null,
      "a link out of the root must not be read",
    );
    assert.equal(
      read("inside/real.js"),
      "const a = 1;\n",
      "a link within the root still reads",
    );
    assert.equal(read("src/real.js"), "const a = 1;\n");
    const [r] = checkAnchors(
      [{ file_line: "escape/secret.txt:1", line_text: "nope" }],
      { readFile: read },
    );
    assert.equal(r.verdict, "no-such-file");
    assert.equal(
      r.actual,
      undefined,
      "nothing from outside the root reaches the output",
    );
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

// task.194 QA cycle 2. Three defects of one shape — the two read routes did not agree on what a
// path means, and "could not look" still blamed the reviewer for --root (CR2-1, CR2-2, CR2-4).
function gitRepo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "finding-anchors-tree-"));
  mkdirSync(path.join(dir, "pkg", "sub"), { recursive: true });
  writeFileSync(path.join(dir, "pkg", "sub", "a.js"), "first\nsecond\n");
  writeFileSync(path.join(dir, "top.js"), "top\n");
  const git = (...a) =>
    execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...a], {
      cwd: dir,
      maxBuffer: 256 * 1024 * 1024,
      stdio: "ignore",
    });
  git("init", "-q");
  git("add", ".");
  git("commit", "-q", "-m", "c");
  return dir;
}

test("both routes resolve an anchor against --root, including a --root below the top level", () => {
  const dir = gitRepo();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(
      f,
      JSON.stringify([
        { id: "in", file_line: "sub/a.js:2", line_text: "second" },
        { id: "top-relative", file_line: "pkg/sub/a.js:2" },
      ]),
    );
    const root = path.join(dir, "pkg");
    for (const extra of [[], ["--rev", "HEAD"]]) {
      const r = cli(
        ["--findings-file", f, "--root", root, ...extra, "--json"],
        dir,
      );
      const v = Object.fromEntries(
        r.json().results.map((x) => [x.id, x.verdict]),
      );
      const route = extra.length ? "--rev" : "working tree";
      assert.equal(v.in, "ok", `${route}: a path relative to --root reads`);
      assert.equal(
        v["top-relative"],
        "no-such-file",
        `${route}: a top-level path is not under --root`,
      );
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a directory anchor is no-such-file on both routes, never a listing read as text", () => {
  const dir = gitRepo();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(
      f,
      JSON.stringify([
        { id: "d", file_line: "pkg:1" },
        { id: "d2", file_line: "pkg/sub:1", line_text: "a.js" },
      ]),
    );
    for (const extra of [[], ["--rev", "HEAD"]]) {
      const r = cli(
        ["--findings-file", f, "--root", dir, ...extra, "--json"],
        dir,
      );
      assert.deepEqual(
        r.json().results.map((x) => x.verdict),
        ["no-such-file", "no-such-file"],
      );
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a --root that is not a directory exits 2 bad-root and annotates nothing, before --rev is read", () => {
  const dir = gitRepo();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(f, JSON.stringify([{ id: "x", file_line: "top.js:1" }]));
    for (const root of [path.join(dir, "missing"), path.join(dir, "top.js")]) {
      for (const extra of [[], ["--rev", "HEAD"], ["--rev", "no-such-rev"]]) {
        const r = cli(
          [
            "--findings-file",
            f,
            "--root",
            root,
            ...extra,
            "--annotate",
            f,
            "--json",
          ],
          dir,
        );
        assert.equal(r.code, 2, `${root} ${extra.join(" ")}`);
        assert.equal(r.json().reason, "bad-root");
        assert.equal(r.json().results, undefined);
      }
    }
    assert.equal(
      JSON.parse(readFileSync(f, "utf8"))[0].anchor_check,
      undefined,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("unparseable exits 1 malformed-anchors through the CLI and annotates the finding", () => {
  const dir = gitRepo();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(
      f,
      JSON.stringify({
        code_review: { findings: [{ id: "CR-1", file_line: "top.js" }] },
      }),
    );
    const r = cli(
      ["--findings-file", f, "--root", dir, "--annotate", f, "--json"],
      dir,
    );
    assert.equal(r.code, 1);
    assert.equal(r.json().reason, "malformed-anchors");
    assert.equal(
      JSON.parse(readFileSync(f, "utf8")).code_review.findings[0].anchor_check,
      "unparseable",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: a wrapped code finding with no file_line exits 1 and is annotated unparseable", () => {
  const dir = gitRepo();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(
      f,
      JSON.stringify({
        code_review: { findings: [{ id: "CR-1", finding: "x" }] },
        pr_conformance: { findings: [{ id: "PC-1", ref: "AC-3" }] },
      }),
    );
    const r = cli(
      ["--findings-file", f, "--root", dir, "--annotate", f, "--json"],
      dir,
    );
    assert.equal(r.code, 1);
    assert.equal(r.json().reason, "malformed-anchors");
    const out = JSON.parse(readFileSync(f, "utf8"));
    assert.equal(out.code_review.findings[0].anchor_check, "unparseable");
    assert.equal(out.pr_conformance.findings[0].anchor_check, "no-line");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: an array file_line exits 1 malformed-anchors and is annotated unparseable", () => {
  const dir = gitRepo();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(
      f,
      JSON.stringify({
        code_review: { findings: [{ id: "CR-1", file_line: ["top.js:1"] }] },
      }),
    );
    const r = cli(
      [
        "--findings-file",
        f,
        "--root",
        dir,
        "--rev",
        "HEAD",
        "--annotate",
        f,
        "--json",
      ],
      dir,
    );
    assert.equal(r.code, 1);
    assert.equal(r.json().reason, "malformed-anchors");
    assert.equal(
      JSON.parse(readFileSync(f, "utf8")).code_review.findings[0].anchor_check,
      "unparseable",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: an array line_text exits 1 malformed-anchors and is annotated text-mismatch", () => {
  const dir = gitRepo();
  try {
    const f = path.join(dir, "f.json");
    const bad = { id: "CR-1", file_line: "top.js:1", line_text: ["return y;"] };
    writeFileSync(f, JSON.stringify({ code_review: { findings: [bad] } }));
    const r = cli(
      [
        "--findings-file",
        f,
        "--root",
        dir,
        "--rev",
        "HEAD",
        "--annotate",
        f,
        "--json",
      ],
      dir,
    );
    assert.equal(r.code, 1);
    assert.equal(r.json().reason, "malformed-anchors");
    assert.equal(
      JSON.parse(readFileSync(f, "utf8")).code_review.findings[0].anchor_check,
      "text-mismatch",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// task.195 SC-2. A --root that exists on disk but not in the --rev tree read every finding as
// no-such-file — the reviewer blamed for the caller's root.
test("--rev with a --root absent from that commit exits 2 bad-root; an in-tree sub-root still reads", () => {
  const dir = gitRepo();
  try {
    mkdirSync(path.join(dir, "newdir"));
    writeFileSync(path.join(dir, "newdir", "n.js"), "n\n");
    const f = path.join(dir, "f.json");
    writeFileSync(f, JSON.stringify([{ id: "x", file_line: "n.js:1" }]));
    const bad = cli(
      [
        "--findings-file",
        f,
        "--root",
        path.join(dir, "newdir"),
        "--rev",
        "HEAD",
        "--annotate",
        f,
        "--json",
      ],
      dir,
    );
    assert.equal(bad.code, 2);
    assert.equal(bad.json().reason, "bad-root");
    assert.match(bad.json().message, /is not in HEAD/);
    assert.equal(bad.json().results, undefined);
    assert.equal(
      JSON.parse(readFileSync(f, "utf8"))[0].anchor_check,
      undefined,
    );

    // Control: the same check from a root that IS in HEAD reads normally.
    writeFileSync(
      f,
      JSON.stringify([
        { id: "y", file_line: "sub/a.js:1", line_text: "first" },
      ]),
    );
    const ok = cli(
      [
        "--findings-file",
        f,
        "--root",
        path.join(dir, "pkg"),
        "--rev",
        "HEAD",
        "--json",
      ],
      dir,
    );
    assert.equal(ok.code, 0, ok.out + ok.err);
    assert.equal(ok.json().results[0].verdict, "ok");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// task.195 SC-3. `/review-code --staged` diffs the index; the anchors must be checked against it.
test("--index reads the staged content relative to --root, not the working tree", () => {
  const dir = gitRepo();
  try {
    const file = path.join(dir, "pkg", "sub", "a.js");
    writeFileSync(file, "staged\n");
    execFileSync("git", ["add", "pkg/sub/a.js"], { cwd: dir, stdio: "ignore" });
    writeFileSync(file, "worktree\n");
    const f = path.join(dir, "f.json");
    writeFileSync(
      f,
      JSON.stringify([
        { id: "staged", file_line: "sub/a.js:1", line_text: "staged" },
        { id: "worktree", file_line: "sub/a.js:1", line_text: "worktree" },
      ]),
    );
    const r = cli(
      [
        "--findings-file",
        f,
        "--root",
        path.join(dir, "pkg"),
        "--index",
        "--json",
      ],
      dir,
    );
    const v = Object.fromEntries(
      r.json().results.map((x) => [x.id, x.verdict]),
    );
    assert.deepEqual(v, { staged: "ok", worktree: "text-mismatch" });
    assert.equal(r.json().index, true);
    // Control: without --index the working tree is read and the verdicts swap.
    const w = cli(
      ["--findings-file", f, "--root", path.join(dir, "pkg"), "--json"],
      dir,
    );
    const vw = Object.fromEntries(
      w.json().results.map((x) => [x.id, x.verdict]),
    );
    assert.deepEqual(vw, { staged: "text-mismatch", worktree: "ok" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--index with --rev exits 2 usage; --index outside a git work tree exits 2 bad-root", () => {
  const dir = gitRepo();
  const plain = mkdtempSync(path.join(os.tmpdir(), "finding-anchors-plain-"));
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(f, JSON.stringify([{ id: "x", file_line: "top.js:1" }]));
    const both = cli(
      [
        "--findings-file",
        f,
        "--root",
        dir,
        "--index",
        "--rev",
        "HEAD",
        "--json",
      ],
      dir,
    );
    assert.equal(both.code, 2);
    assert.equal(both.json().reason, "usage");
    // GIT_CEILING_DIRECTORIES: when TMPDIR sits inside a git checkout, git would otherwise find
    // that checkout above `plain` and the call would not be "outside a work tree" (task.217).
    const outside = cli(
      ["--findings-file", f, "--root", plain, "--index", "--json"],
      plain,
      { GIT_CEILING_DIRECTORIES: path.dirname(plain) },
    );
    assert.equal(outside.code, 2);
    assert.equal(outside.json().reason, "bad-root");
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(plain, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- task.217

/** `run` in-process with a counting `exec`, capturing what it writes. */
function runCounted(args) {
  const calls = [];
  const exec = (...a) => {
    calls.push(a);
    return boundedExecFileSync(...a);
  };
  const out = [];
  const write = process.stdout.write;
  const errWrite = process.stderr.write;
  process.stdout.write = (c) => (out.push(String(c)), true);
  process.stderr.write = (c) => (out.push(String(c)), true);
  const saved = process.exitCode;
  let code;
  try {
    run(args, { exec });
    code = process.exitCode;
  } finally {
    process.stdout.write = write;
    process.stderr.write = errWrite;
    process.exitCode = saved;
  }
  return { code, calls, json: () => JSON.parse(out.join("")) };
}

const NON_OBJECTS = [null, "x", 1, true, []];

test("task.217: a non-object finding on either lens exits 2 usage naming lens and index, reads no file, annotates nothing", () => {
  const dir = scratch();
  try {
    for (const lens of ["code_review", "pr_conformance"]) {
      for (const bad of NON_OBJECTS) {
        const f = path.join(dir, "f.json");
        const out = path.join(dir, "annotated.json");
        rmSync(out, { force: true });
        writeFileSync(f, JSON.stringify({ [lens]: { findings: [bad] } }));
        // --index makes checkTree call exec, so a refusal that ran after it would count a call.
        const r = runCounted([
          "--findings-file",
          f,
          "--root",
          dir,
          "--index",
          "--annotate",
          out,
          "--json",
        ]);
        const label = `${lens} ${JSON.stringify(bad)}`;
        assert.equal(r.code, 2, label);
        assert.equal(r.json().reason, "usage", label);
        assert.match(
          r.json().message,
          new RegExp(`^${lens}\\.findings\\[0\\] is not an object`),
          label,
        );
        assert.equal(r.calls.length, 0, `${label}: no exec before the refusal`);
        assert.throws(
          () => readFileSync(out),
          /ENOENT/,
          `${label}: nothing annotated`,
        );
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("task.217: a null finding through the CLI is usage, not a crash read as 'not runnable'", () => {
  const dir = scratch();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(f, JSON.stringify({ code_review: { findings: [null] } }));
    const r = cli(["--findings-file", f, "--root", dir, "--json"], dir);
    assert.equal(r.code, 2);
    assert.equal(r.json().reason, "usage");
    assert.equal(r.err, "", "no stack trace");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("task.217: a valid finding before the bad one does not mask it; the index is within the lens", () => {
  const dir = scratch();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(
      f,
      JSON.stringify({
        code_review: {
          findings: [{ id: "CR-1", file_line: "scripts/smoke/slugify.js:8" }],
        },
        pr_conformance: { findings: [{ id: "PC-1", ref: "AC-1" }, "x"] },
      }),
    );
    const r = cli(["--findings-file", f, "--root", dir, "--json"], dir);
    assert.equal(r.code, 2);
    assert.match(
      r.json().message,
      /^pr_conformance\.findings\[1\] is not an object/,
    );
    const bare = path.join(dir, "bare.json");
    writeFileSync(bare, JSON.stringify([{ id: "x", file_line: "a.js:1" }, 7]));
    const b = cli(["--findings-file", bare, "--root", dir, "--json"], dir);
    assert.equal(b.code, 2);
    assert.match(b.json().message, /^\[1\] is not an object/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("task.217: --annotate stamps a wrapped document with the total finding count; a bare array gets none", () => {
  const dir = scratch();
  try {
    const f = path.join(dir, "f.json");
    writeFileSync(
      f,
      JSON.stringify({
        code_review: {
          findings: [
            { id: "CR-1", file_line: "scripts/smoke/slugify.js:8" },
            { id: "CR-2", file_line: "scripts/smoke/slugify.js:77" },
          ],
        },
        pr_conformance: { findings: [{ id: "PC-1", ref: "AC-3" }] },
      }),
    );
    cli(["--findings-file", f, "--root", dir, "--annotate", f, "--json"], dir);
    assert.deepEqual(JSON.parse(readFileSync(f, "utf8")).anchor_checked, {
      by: "finding-anchors",
      findings: 3,
      tree: { kind: "worktree" },
      root: path.resolve(dir),
    });
    const bare = path.join(dir, "bare.json");
    writeFileSync(
      bare,
      JSON.stringify([{ id: "x", file_line: "scripts/smoke/slugify.js:8" }]),
    );
    const b = cli(
      ["--findings-file", bare, "--root", dir, "--annotate", bare, "--json"],
      dir,
    );
    assert.equal(b.code, 0);
    const doc = JSON.parse(readFileSync(bare, "utf8"));
    assert.ok(Array.isArray(doc), "a bare array stays a bare array");
    assert.equal(doc[0].anchor_check, "unchecked-text");
    assert.equal(doc.anchor_checked, undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------- --fix-list (task.217 QA cycle 2)
//
// `/review-code --fix` used to decide what to apply in shell, from a TARGET it re-bound and a
// `git diff --quiet` run from the cwd: an unfilled TARGET turned the tree comparison off (QA2-1), a
// run from a subdirectory made every path look clean (QA2-2), and jq's trim kept a U+FEFF the
// checker had stripped (QA2-3). The stamp now records what was checked and --fix-list reads it.

/** A repo where a.js is staged and then edited on top, b.js is staged only, c.js is untouched. */
function stagedRepo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "finding-anchors-fix-"));
  const git = (...a) =>
    execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...a], {
      cwd: dir,
      maxBuffer: 256 * 1024 * 1024,
      stdio: "ignore",
    });
  git("init", "-q");
  mkdirSync(path.join(dir, "sub"));
  for (const f of ["a.js", "b.js", "c.js"])
    writeFileSync(path.join(dir, f), "one\n");
  writeFileSync(path.join(dir, "sub", "keep"), "");
  git("add", ".");
  git("commit", "-q", "-m", "c");
  writeFileSync(path.join(dir, "a.js"), "staged\n");
  writeFileSync(path.join(dir, "b.js"), "staged\n");
  git("add", "a.js", "b.js");
  writeFileSync(path.join(dir, "a.js"), "worktree\n");
  return dir;
}

const FIX_FINDINGS = [
  { id: "CR-1", file_line: "a.js:1" },
  { id: "CR-2", file_line: "﻿b.js:1" }, // the checker trims U+FEFF; so must the fix list
  { id: "CR-3", file_line: "c.js:1" },
  { id: "CR-4", file_line: "c.js:9" }, // out-of-range
  { id: "CR-5", file_line: "AC-1" }, // a code finding that is not path:line — unparseable
  { id: "CR-6", file_line: "a.js:1" }, // a second finding on a file already compared
];

/** Annotate FIX_FINDINGS in `dir` with `extra` (none, --index, --rev HEAD) and return the file. */
function annotated(dir, extra) {
  const f = path.join(dir, "findings.json");
  writeFileSync(f, JSON.stringify({ code_review: { findings: FIX_FINDINGS } }));
  const r = cli(
    ["--findings-file", f, "--root", dir, ...extra, "--annotate", f, "--json"],
    dir,
  );
  assert.ok(r.code === 0 || r.code === 1, r.out + r.err);
  return f;
}

const lines = (r) => r.out.trim().split("\n");

test("task.217 QA2: --annotate records the tree it checked and the absolute root", () => {
  const dir = stagedRepo();
  try {
    const head = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: dir,
      encoding: "utf8",
    }).trim();
    for (const [extra, tree] of [
      [[], { kind: "worktree" }],
      [["--index"], { kind: "index" }],
      [["--rev", "HEAD"], { kind: "rev", rev: head }],
    ]) {
      const st = JSON.parse(
        readFileSync(annotated(dir, extra), "utf8"),
      ).anchor_checked;
      assert.deepEqual(st, {
        by: "finding-anchors",
        findings: 6,
        tree,
        root: path.resolve(dir),
      });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("task.217 QA2: --fix-list reads the tree from the stamp, and answers the same from a subdirectory", () => {
  const dir = stagedRepo();
  try {
    const head = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: dir,
      encoding: "utf8",
    })
      .trim()
      .slice(0, 12);
    const expect = {
      worktree: [
        "apply: CR-1 (a.js)",
        "apply: CR-2 (b.js)",
        "apply: CR-3 (c.js)",
        "skipped — unverified anchor: CR-4",
        "skipped — unverified anchor: CR-5",
        "apply: CR-6 (a.js)",
      ],
      index: [
        "skipped — working tree differs from the staged content that was reviewed: CR-1 (a.js)",
        "apply: CR-2 (b.js)",
        "apply: CR-3 (c.js)",
        "skipped — unverified anchor: CR-4",
        "skipped — unverified anchor: CR-5",
        "skipped — working tree differs from the staged content that was reviewed: CR-6 (a.js)",
      ],
      rev: [
        `skipped — working tree differs from commit ${head}, the content that was reviewed: CR-1 (a.js)`,
        `skipped — working tree differs from commit ${head}, the content that was reviewed: CR-2 (b.js)`,
        "apply: CR-3 (c.js)",
        "skipped — unverified anchor: CR-4",
        "skipped — unverified anchor: CR-5",
        `skipped — working tree differs from commit ${head}, the content that was reviewed: CR-6 (a.js)`,
      ],
    };
    for (const [kind, extra] of [
      ["worktree", []],
      ["index", ["--index"]],
      ["rev", ["--rev", "HEAD"]],
    ]) {
      const f = annotated(dir, extra);
      // From the root, from a subdirectory, and from outside the repository altogether.
      for (const cwd of [dir, path.join(dir, "sub"), os.tmpdir()]) {
        const r = cli(["--fix-list", "--findings-file", f], cwd);
        assert.equal(r.code, 0, `${kind} from ${cwd}: ${r.err}`);
        assert.deepEqual(lines(r), expect[kind], `${kind} from ${cwd}`);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("task.217 QA2: a file that cannot be read on either side is skipped, never applied", () => {
  const dir = stagedRepo();
  try {
    const f = annotated(dir, ["--index"]);
    rmSync(path.join(dir, "c.js")); // checked in the index, now gone from the working tree
    const r = cli(["--fix-list", "--findings-file", f], dir);
    assert.equal(r.code, 0, r.err);
    assert.equal(
      lines(r)[2],
      "skipped — could not compare the working tree with the staged content that was reviewed: CR-3 (c.js)",
    );
    assert.doesNotMatch(r.out, /^apply: CR-3/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("task.217 QA2: --fix-list refuses every file the checker did not annotate, and applies nothing", () => {
  const dir = stagedRepo();
  try {
    const good = JSON.parse(readFileSync(annotated(dir, ["--index"]), "utf8"));
    const st = good.anchor_checked;
    const { anchor_checked, ...unstamped } = good;
    const withStamp = (s) => ({ ...good, anchor_checked: { ...st, ...s } });
    const hostile = {
      "no stamp": unstamped,
      "stale count": withStamp({ findings: 5 }),
      "foreign stamp": withStamp({ by: "reviewer" }),
      "stamp from an older checker (no tree)": {
        ...good,
        anchor_checked: { by: st.by, findings: st.findings },
      },
      "unknown tree kind": withStamp({ tree: { kind: "staged" } }),
      "rev kind with no commit": withStamp({
        tree: { kind: "rev", rev: "HEAD" },
      }),
      "index kind with a relative root": withStamp({ root: "." }),
      "unknown verdict": {
        ...good,
        code_review: {
          findings: good.code_review.findings.map((f, i) =>
            i ? f : { ...f, anchor_check: "fine" },
          ),
        },
      },
      "missing verdict": {
        ...good,
        code_review: {
          findings: good.code_review.findings.map(
            ({ anchor_check, ...f }) => f,
          ),
        },
      },
      "no findings array": {
        code_review: {},
        anchor_checked: { ...st, findings: 0 },
      },
      "empty object": {},
      "top-level array": good.code_review.findings,
      "a null finding": {
        code_review: { findings: [null] },
        anchor_checked: { ...st, findings: 1 },
      },
    };
    const f = path.join(dir, "hostile.json");
    for (const [name, doc] of Object.entries(hostile)) {
      writeFileSync(f, JSON.stringify(doc));
      const r = cli(["--fix-list", "--findings-file", f], dir);
      assert.equal(r.code, 2, `${name}: ${r.out}${r.err}`);
      assert.equal(r.out, "", `${name}: a refusal prints no list`);
      assert.match(r.err, /nothing applied/, name);
      const j = cli(["--fix-list", "--findings-file", f, "--json"], dir);
      assert.equal(j.json().reason, "not-annotated", name);
    }
    writeFileSync(f, "not json");
    assert.equal(
      cli(["--fix-list", "--findings-file", f, "--json"], dir).json().reason,
      "usage",
    );
    // An index stamp whose root is no longer a work tree could not look: bad-root, not a list.
    const outside = mkdtempSync(
      path.join(os.tmpdir(), "finding-anchors-notrepo-"),
    );
    try {
      writeFileSync(f, JSON.stringify(withStamp({ root: outside })));
      const r = cli(["--fix-list", "--findings-file", f, "--json"], dir);
      assert.equal(r.code, 2);
      assert.equal(r.json().reason, "bad-root");
      assert.match(r.json().message, /nothing applied/);
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
    // Control: a stamped review with no findings is an empty list, not a refusal.
    writeFileSync(
      f,
      JSON.stringify({
        code_review: { findings: [] },
        anchor_checked: { ...st, findings: 0 },
      }),
    );
    const empty = cli(["--fix-list", "--findings-file", f], dir);
    assert.equal(empty.code, 0, empty.err);
    assert.equal(empty.out, "");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("task.217 QA2: --fix-list takes its tree from the stamp only — --root, --rev, --index and --annotate are usage", () => {
  const dir = stagedRepo();
  try {
    const f = annotated(dir, []);
    for (const extra of [
      ["--root", dir],
      ["--rev", "HEAD"],
      ["--index"],
      ["--annotate", f],
    ]) {
      const r = cli(
        ["--fix-list", "--findings-file", f, ...extra, "--json"],
        dir,
      );
      assert.equal(r.code, 2, extra.join(" "));
      assert.equal(r.json().reason, "usage", extra.join(" "));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("task.217 QA2: --fix-list --json carries the tree, the root and one result per finding", () => {
  const dir = stagedRepo();
  try {
    const r = cli(
      ["--fix-list", "--findings-file", annotated(dir, ["--index"]), "--json"],
      dir,
    );
    assert.equal(r.code, 0, r.err);
    const j = r.json();
    assert.equal(j.reason, "ok");
    assert.deepEqual(j.tree, { kind: "index" });
    assert.equal(j.root, path.resolve(dir));
    assert.deepEqual(
      j.results.map((x) => [x.id, x.action, x.path]),
      [
        ["CR-1", "skip", "a.js"],
        ["CR-2", "apply", "b.js"],
        ["CR-3", "apply", "c.js"],
        ["CR-4", "skip", null],
        ["CR-5", "skip", null],
        ["CR-6", "skip", "a.js"],
      ],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
