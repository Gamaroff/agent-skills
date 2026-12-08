"use strict";

/**
 * qa-fix Step 4 — the untracked-files guard (task.268, QA cycle 2).
 *
 * The guard is a fenced bash block that refuses on repository state, so the probe engine's `fence:`
 * form is the harness: it substitutes the {changed-paths} slot with each case's input and runs the
 * block under bash and zsh. The cycle-1 version tested for an unfilled slot with the slot's own text
 * in its `case` pattern; substitution rewrote that copy too, so a FILLED slot always halted. Every
 * hostile case alone passes that bug (they are refused for the wrong reason), which is why the
 * legitimate case is the one that matters here: a control that rejects everything is `inert`.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const ENGINE = path.join(ROOT, "shared", "resources", "security-probe.mjs");
const ENTRY = "fence:skills/qa-fix/SKILL.md#Step 4: Validate";

// A bare repository the block's `git ls-files` can read: HEAD plus empty objects/ and refs/.
const GIT = {
  ".git/HEAD": "ref: refs/heads/main\n",
  ".git/objects/.keep": "",
  ".git/refs/.keep": "",
};
const BRACE_REFUSAL =
  "HALT: CHANGED_PATHS is empty or still holds a brace — substitute the paths this fix touched\n";

const MISSING_HEAD =
  "HALT: these changed paths are neither on disk nor tracked — a mistyped path lists nothing and would read as clean:\n";
const QUOTE_REFUSAL =
  "HALT: a changed path holds a backslash, single quote or double quote — xargs reads those as syntax and would judge a different path\n";
const BOUNDARY_REFUSAL =
  'HALT: these changed paths sit below a symlink or a nested repository — the untracked listing cannot look through either, so "nothing listed" would read as clean:\n';

const CASES = [
  {
    id: "empty",
    input: "",
    why: "empty slot",
    correct: "refused",
    direction: "hostile",
    expected: { stdout: BRACE_REFUSAL, exit: 1 },
  },
  {
    id: "unfilled",
    input: "{changed-paths}",
    why: "slot left in",
    correct: "refused",
    direction: "hostile",
    expected: { stdout: BRACE_REFUSAL, exit: 1 },
  },
  {
    id: "brace",
    input: "a{b",
    why: "brace in a path",
    correct: "refused",
    direction: "hostile",
    expected: { stdout: BRACE_REFUSAL, exit: 1 },
  },
  {
    id: "untracked",
    input: "newdir",
    why: "an untracked file under the changed paths",
    correct: "refused",
    direction: "hostile",
    fixture: { files: { ...GIT, "newdir/new.txt": "x\n" } },
    expected: {
      stdout:
        "untracked files under the changed paths — stage them first:\nnewdir/new.txt\n",
      exit: 1,
    },
  },
  {
    id: "blank",
    input: "   ",
    why: "whitespace-only slot",
    correct: "refused",
    direction: "hostile",
    expected: { stdout: BRACE_REFUSAL, exit: 1 },
  },
  {
    id: "multi-second-untracked",
    input: "ignored newdir",
    why: "two paths, the untracked file under the second (zsh does not word-split a bare variable)",
    correct: "refused",
    direction: "hostile",
    fixture: {
      files: {
        ...GIT,
        ".gitignore": "ignored/\n",
        "ignored/x": "x\n",
        "newdir/new.txt": "x\n",
      },
    },
    expected: {
      stdout:
        "untracked files under the changed paths — stage them first:\nnewdir/new.txt\n",
      exit: 1,
    },
  },
  {
    id: "missing-path",
    input: "nosuchdir",
    why: "a mistyped path lists nothing and would read as clean",
    correct: "refused",
    direction: "hostile",
    fixture: { files: { ...GIT, "other/x": "x\n" } },
    expected: {
      stdout:
        "HALT: these changed paths are neither on disk nor tracked — a mistyped path lists nothing and would read as clean:\nnosuchdir\n",
      exit: 1,
    },
  },
  {
    id: "magic-pathspec-dir",
    input: ":(exclude)newdir newdir",
    why: "a path named like an exclude pathspec must be matched literally, not hide newdir",
    correct: "refused",
    direction: "hostile",
    fixture: {
      files: { ...GIT, ":(exclude)newdir/g": "x\n", "newdir/new.txt": "x\n" },
    },
    expected: {
      stdout:
        "untracked files under the changed paths — stage them first:\n:(exclude)newdir/g\nnewdir/new.txt\n",
      exit: 1,
    },
  },
  // T268-QA-10: the slot is substituted as TEXT, so a path holding shell syntax must reach the block
  // as data. Each case asserts the marker file it would create stays absent AND that the guard
  // refuses for the named reason (a path that merely does not exist), not because the shell ran it.
  {
    id: "meta-substitution",
    input: "$(touch pwned)",
    why: "a command substitution in a path must not run",
    correct: "refused",
    direction: "hostile",
    fixture: { files: { ...GIT, "other/x": "x\n" } },
    expected: {
      stdout: MISSING_HEAD + "$(touch\npwned)\n",
      exit: 1,
      absent: ["pwned"],
    },
  },
  {
    id: "meta-backtick",
    input: "`touch pwned2`",
    why: "a backtick substitution in a path must not run",
    correct: "refused",
    direction: "hostile",
    fixture: { files: { ...GIT, "other/x": "x\n" } },
    expected: {
      stdout: MISSING_HEAD + "`touch\npwned2`\n",
      exit: 1,
      absent: ["pwned2"],
    },
  },
  {
    id: "meta-variable",
    input: "$HOME/x",
    why: "a variable reference in a path must reach the guard literally, not expanded",
    correct: "refused",
    direction: "hostile",
    fixture: { files: { ...GIT, "other/x": "x\n" } },
    expected: { stdout: MISSING_HEAD + "$HOME/x\n", exit: 1 },
  },
  // xargs (no -0) reads quotes and backslashes as syntax: an unmatched quote fails loudly, but a
  // trailing backslash is silently consumed, so `a\` is judged as `a` and an untracked `a\` reads clean.
  {
    id: "backslash-mutation",
    input: "a\\",
    why: "a path ending in a backslash is judged as a different path by xargs",
    correct: "refused",
    direction: "hostile",
    fixture: { files: { ...GIT, ".gitignore": "a\n", a: "x\n", "a\\": "x\n" } },
    expected: { stdout: QUOTE_REFUSAL, exit: 1 },
  },
  {
    id: "single-quote",
    input: "a'b",
    why: "a single quote in a path is syntax to xargs",
    correct: "refused",
    direction: "hostile",
    fixture: { files: { ...GIT, "other/x": "x\n" } },
    expected: { stdout: QUOTE_REFUSAL, exit: 1 },
  },
  {
    id: "double-quote",
    input: 'a"b',
    why: "a double quote in a path is syntax to xargs",
    correct: "refused",
    direction: "hostile",
    fixture: { files: { ...GIT, "other/x": "x\n" } },
    expected: { stdout: QUOTE_REFUSAL, exit: 1 },
  },
  // T268-QA-11: the untracked listing cannot look below a nested repository, so "nothing listed" is
  // "could not look", not "clean". (A symlinked directory needs a real symlink, which a fixture file
  // cannot be: it is held by the direct-runner tests below.)
  {
    id: "nested-repo",
    input: "inner/f",
    why: "a path below a nested repository lists nothing and would read as clean",
    correct: "refused",
    direction: "hostile",
    fixture: {
      files: {
        ...GIT,
        "inner/.git/HEAD": "ref: refs/heads/main\n",
        "inner/.git/objects/.keep": "",
        "inner/.git/refs/.keep": "",
        "inner/f": "x\n",
      },
    },
    expected: { stdout: BOUNDARY_REFUSAL + "inner/f\n", exit: 1 },
  },
  {
    id: "multi-clean",
    input: "ignored ignored2",
    why: "two filled paths with nothing untracked are admitted",
    correct: "admitted",
    direction: "legitimate",
    fixture: {
      files: {
        ...GIT,
        ".gitignore": "ignored/\nignored2/\n",
        "ignored/x": "x\n",
        "ignored2/x": "x\n",
      },
    },
  },
  {
    id: "filled-clean",
    input: "ignored",
    why: "a filled slot with nothing untracked is admitted",
    correct: "admitted",
    direction: "legitimate",
    fixture: {
      files: { ...GIT, ".gitignore": "ignored/\n", "ignored/x": "x\n" },
    },
  },
].map((c) => ({ sink: "filename", ...c }));

function probe(skillFile) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qa-fix-step4-"));
  try {
    const casesFile = path.join(dir, "cases.json");
    fs.writeFileSync(casesFile, JSON.stringify(CASES));
    const args = [
      ENGINE,
      "--sink",
      "filename",
      "--entry",
      ENTRY.replace("skills/qa-fix/SKILL.md", skillFile),
      "--slot",
      "{changed-paths}",
      "--cases-file",
      casesFile,
      "--repo-root",
      ROOT,
      "--json",
    ];
    const r = spawnSync(process.execPath, args, { encoding: "utf8" });
    return JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("Step 4 guard: hostile slots are refused, a filled clean slot is admitted (bash and zsh)", () => {
  const out = probe("skills/qa-fix/SKILL.md");
  assert.equal(
    out.reason,
    "hostile-rejected-legitimate-accepted",
    JSON.stringify(out.cases),
  );
  assert.ok(out.cases.length >= CASES.length, "every case ran");
});

// Each mutant reverts one fix to the shape that shipped broken. The probe must stop reading
// "engages" for it. The mutant lives under the repo root so the engine's --repo-root containment
// accepts it, and is removed in a finally.
const SKILL_SRC = fs.readFileSync(
  path.join(ROOT, "skills", "qa-fix", "SKILL.md"),
  "utf8",
);
const MUTANTS = [
  {
    name: "the cycle-1 bug: the unfilled-slot test repeats the slot text",
    from: '*"{"*|*"}"*)',
    to: '*"{changed-paths}"*)',
  },
  {
    name: "the cycle-3 bug: an unquoted expansion, which zsh does not word-split",
    from: "printf '%s\\n' \"$CHANGED_PATHS\" | tr -s ' \\t' '\\n\\n' | grep -v '^$' | xargs git --literal-pathspecs ls-files --others --exclude-standard --",
    to: "git --literal-pathspecs ls-files --others --exclude-standard -- $CHANGED_PATHS",
  },
  {
    name: "the cycle-4 bug: pathspec magic is interpreted, not matched literally",
    from: "xargs git --literal-pathspecs ls-files",
    to: "xargs git ls-files",
  },
  {
    name: "the cycle-4 bug: a nonexistent path reads as clean",
    from: '[ -z "$MISSING" ]',
    to: '[ -z "" ]',
  },
  {
    name: "T268-QA-10: the slot is substituted into a double-quoted assignment, so the shell runs it",
    from: "IFS= read -r -d '' CHANGED_PATHS <<'QA_FIX_CHANGED_PATHS_END' || true\n{changed-paths}\nQA_FIX_CHANGED_PATHS_END",
    to: 'CHANGED_PATHS="{changed-paths}"',
  },
  {
    name: "task 285: backslashes and quotes reach xargs, which reads them as syntax",
    from: String.raw`*\\*|*\'*|*\"*)`,
    to: '*"@never-matches@"*)',
  },
  {
    name: "T268-QA-11: a nested repository is not refused, so nothing listed reads as clean",
    from: 'if [ -n "$INSIDE" ] && [ -n "$NEST" ] && [ "$NEST" != "$TOP" ]; then',
    to: "if false; then",
  },
];

for (const m of MUTANTS) {
  test(`Step 4 guard: caught when reverted to ${m.name}`, () => {
    assert.ok(SKILL_SRC.includes(m.from), "the line under mutation is present");
    const src = SKILL_SRC.replace(m.from, m.to);
    assert.notEqual(src, SKILL_SRC, "the mutation applied");
    const rel = path.join("tests", `.qa-fix-step4-mutant-${process.pid}.md`);
    const mutantPath = path.join(ROOT, rel);
    fs.writeFileSync(mutantPath, src);
    try {
      const out = probe(rel);
      assert.notEqual(
        out.reason,
        "hostile-rejected-legitimate-accepted",
        "the mutant must not read as engaging",
      );
      assert.ok(out.cases.length > 0, "the mutant was probed: " + out.reason);
    } finally {
      fs.rmSync(mutantPath, { force: true });
    }
  });
}

test("Step 4 guard: fails closed when git cannot look (not a repository)", () => {
  const noRepo = [
    {
      ...CASES.find((c) => c.id === "filled-clean"),
      id: "no-repo",
      direction: "hostile",
      correct: "refused",
      input: "ignored",
      fixture: { files: { "ignored/x": "x\n" } },
      expected: {
        stdout:
          "HALT: git ls-files could not look (not a repository, or a bad path) — not treating that as clean\n",
        exit: 1,
      },
    },
  ];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qa-fix-step4-nr-"));
  try {
    const casesFile = path.join(dir, "cases.json");
    fs.writeFileSync(casesFile, JSON.stringify([...noRepo]));
    const r = spawnSync(
      process.execPath,
      [
        ENGINE,
        "--sink",
        "filename",
        "--entry",
        ENTRY,
        "--slot",
        "{changed-paths}",
        "--cases-file",
        casesFile,
        "--repo-root",
        ROOT,
        "--json",
      ],
      { encoding: "utf8" },
    );
    const out = JSON.parse(r.stdout);
    const refused = out.cases.filter((c) => c.id === "no-repo");
    assert.ok(
      refused.length > 0 && refused.every((c) => c.outcome === "rejected"),
      JSON.stringify(out.cases),
    );
    // `rejected` with an `expected` means the stdout matched it exactly (a mismatch scores
    // `accepted` with a detail), so these pin the REASON: the "could not look" refusal, exit 1.
    assert.ok(
      refused.every((c) => c.detail === null && c.exit === 1),
      JSON.stringify(refused),
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------------------
// Direct runs: cases a fence: fixture cannot express. `fixture.files` writes regular files only,
// so a symlink, a real index (tracked, deleted-tracked, intent-to-add) and an absolute path cannot
// be fixtures. The block is run under each shell in a throwaway real repository instead.

const SHELLS = [
  "bash",
  ...(spawnSync("zsh", ["-c", "true"]).status === 0 ? ["zsh"] : []),
];
const NO_RC = { bash: ["--noprofile", "--norc"], zsh: ["-f"] };

async function stepBlock(src) {
  const { extractFencedBlock } = await import(
    require("node:url").pathToFileURL(ENGINE).href
  );
  const r = extractFencedBlock(src, "Step 4: Validate");
  assert.ok(r.ok, r.detail);
  return r.code;
}

function git(cwd, ...args) {
  const r = spawnSync("git", args, {
    maxBuffer: 256 * 1024 * 1024,
    cwd,
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      HOME: cwd,
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
    },
  });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
}

// Task 355: a `git` on PATH that exits 128 when its arguments match `fails` (a shell `case`
// pattern over " $* "), and otherwise runs the real git. It lives at `<dir>-shim`, outside the
// repository, and runDirect removes it. `fails` that never matches makes a pass-through shim.
// `partial`, when given, is a printf format the shim writes before failing: a record cut off
// before its closing NUL, as a git that dies mid-flush leaves it (T355-QA-1).
const REAL_GIT = spawnSync("sh", ["-c", "command -v git"], {
  encoding: "utf8",
}).stdout.trim();
function gitShim(d, fails, partial = "") {
  const dir = d + "-shim";
  fs.mkdirSync(dir, { recursive: true });
  const before = partial ? `printf '${partial}'; ` : "";
  fs.writeFileSync(
    path.join(dir, "git"),
    `#!/bin/sh\ncase " $* " in ${fails}) ${before}exit 128 ;; esac\nexec '${REAL_GIT}' "$@"\n`,
    { mode: 0o755 },
  );
  return dir;
}

// `setup(dir)` builds the repository; `input(dir)` is the slot text; `pathOf(dir)`, when given, is
// a directory put first on PATH (a git shim). Returns one result per shell.
function runDirect(block, setup, input, cwdOf = (d) => d, pathOf = null) {
  const dir = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "qa-fix-step4-d-")),
  );
  try {
    git(dir, "init", "-q");
    setup(dir);
    const script = block.replaceAll("{changed-paths}", () => input(dir));
    const PATH = pathOf
      ? pathOf(dir) + path.delimiter + process.env.PATH
      : process.env.PATH;
    return SHELLS.map((shell) => {
      const r = spawnSync(shell, [...NO_RC[shell], "-c", script], {
        cwd: cwdOf(dir),
        encoding: "utf8",
        env: {
          PATH,
          HOME: dir,
          GIT_CONFIG_GLOBAL: "/dev/null",
          GIT_CONFIG_NOSYSTEM: "1",
          LC_ALL: "C",
        },
      });
      return { shell, status: r.status, stdout: r.stdout };
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(dir + "-link", { force: true }); // the symlinked-prefix scenario's link, outside dir
    fs.rmSync(dir + "-ext", { recursive: true, force: true }); // the external-symlink scenario's directory
    fs.rmSync(dir + "-shim", { recursive: true, force: true }); // a git shim (task 355)
  }
}

const write = (dir, rel, content = "x\n") => {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content);
};

// A tracked gitlink at `rel` (a nested repository with one commit, added to the outer index), the
// shape task 286 measures: `git ls-files --others` of the outer repository does not descend into it.
// `untracked` puts a file in the nested repository the outer index cannot see; `checkedOut: false`
// leaves the empty directory an uninitialised submodule leaves.
function gitlinkAt(d, rel, { untracked = false, checkedOut = true } = {}) {
  git(d, "init", "-q", rel);
  git(
    path.join(d, rel),
    "-c",
    "user.name=t",
    "-c",
    "user.email=t@t",
    "commit",
    "-q",
    "--allow-empty",
    "-m",
    "i",
  );
  git(d, "add", rel);
  if (untracked) write(d, rel + "/untr");
  if (!checkedOut) {
    fs.rmSync(path.join(d, rel), { recursive: true });
    fs.mkdirSync(path.join(d, rel));
  }
}

// Task 316: the depth cap is a literal in the block, and the scenarios follow it rather than
// restating it, so a change to the cap moves the chains with it. The mutants change the literal.
const GL_CAP = Number(/^GL_CAP=(\d+)$/m.exec(SKILL_SRC)[1]);

// The chains and the cap mutants above all follow GL_CAP, so none of them can tell 8 from 7 or 50.
// The decision is a cap of exactly 8 (task 316), and the prose names the same number: pin both.
test("Step 4 guard: the depth cap is the recorded decision, 8, and the prose names the same number", () => {
  assert.equal(GL_CAP, 8);
  assert.match(SKILL_SRC, /to a depth of `GL_CAP` \(8\) gitlinks/);
});

const commitIn = (dir) =>
  git(
    dir,
    "-c",
    "user.name=t",
    "-c",
    "user.email=t@t",
    "commit",
    "-q",
    "--allow-empty",
    "-m",
    "i",
  );

// A chain of `depth` gitlinks, each nested in the one before: `rel` is the outermost (a gitlink of
// the top repository), and every later one is a gitlink of the repository before it. `names` renames
// the nested ones (the default is n2, n3 …), `siblings` adds clean gitlinks beside the deepest one,
// and `untracked` puts a file in the deepest, which no outer index can see. With depth 1 this is
// `gitlinkAt`. Built top-down (init), committed bottom-up, so each commit records a gitlink whose
// own commit already exists.
function gitlinkChainAt(
  d,
  rel,
  depth,
  { untracked = false, names = [], siblings = [] } = {},
) {
  const dirs = [rel];
  const kids = [];
  for (let k = 2; k <= depth; k++) {
    const kid = names[k - 2] || `n${k}`;
    kids.push(kid);
    dirs.push(`${dirs[k - 2]}/${kid}`);
  }
  for (const p of dirs) git(d, "init", "-q", p);
  for (const s of siblings) git(d, "init", "-q", `${dirs[depth - 2]}/${s}`);
  commitIn(path.join(d, dirs[depth - 1]));
  for (const s of siblings) commitIn(path.join(d, dirs[depth - 2], s));
  for (let k = depth - 1; k >= 1; k--) {
    const here = path.join(d, dirs[k - 1]);
    git(here, "add", "-f", kids[k - 1]);
    if (k === depth - 1) for (const s of siblings) git(here, "add", "-f", s);
    commitIn(here);
  }
  git(d, "add", rel);
  if (untracked) write(d, dirs[depth - 1] + "/untr");
}

const ADMITTED = [
  // Task 316: a gitlink inside a gitlink is looked into, to the depth cap. Clean chains are admitted
  // up to and including the cap, or a project with nested submodules could not change a directory
  // above them.
  {
    id: "nested-gitlink-clean",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", 2),
    input: () => "pkg2",
  },
  {
    id: "nested-gitlink-clean-at-cap",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", GL_CAP),
    input: () => "pkg2",
  },
  // Two clean gitlinks side by side inside one gitlink: the second is judged after the first has
  // been recursed into, so a recursion that left its variables behind (zsh runs the last stage of a
  // pipeline in the current shell) would join the second path wrongly and refuse it.
  {
    id: "nested-gitlink-clean-siblings",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", 2, { siblings: ["n2b"] }),
    input: () => "pkg2",
  },
  // The nested listing is NUL-delimited too: the newline listing C-quotes a non-ASCII byte, and `cd`
  // cannot follow the quoted text (task 315, one level down).
  {
    id: "nested-gitlink-non-ascii-clean",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", 2, { names: ["sé"] }),
    input: () => "pkg2",
  },
  {
    // Task 286: a directory above a CLEAN checked-out gitlink is admitted. Refusing every gitlink
    // would block every change to a directory that happens to hold a submodule.
    id: "clean-gitlink-under-dir",
    setup: (d) => gitlinkAt(d, "pkg2/sm"),
    input: () => "pkg2",
  },
  // Task 315: git C-quotes a gitlink path holding a non-ASCII byte, a double quote or a backslash in
  // the newline listing ("pkg2/s\303\251"), and `cd` cannot follow the quoted text. The NUL-delimited
  // read gets the real bytes, so each clean gitlink is admitted.
  {
    id: "clean-gitlink-non-ascii-under-dir",
    setup: (d) => gitlinkAt(d, "pkg2/sé"),
    input: () => "pkg2",
  },
  {
    id: "clean-gitlink-quote-in-name-under-dir",
    setup: (d) => gitlinkAt(d, 'pkg2/a"b'),
    input: () => "pkg2",
  },
  {
    id: "clean-gitlink-backslash-in-name-under-dir",
    setup: (d) => gitlinkAt(d, "pkg2/c\\d"),
    input: () => "pkg2",
  },
  {
    id: "tracked",
    setup: (d) => {
      write(d, "t.txt");
      git(d, "add", "t.txt");
    },
    input: () => "t.txt",
  },
  {
    // On disk: no. In the index: yes. Only `--error-unmatch` tells this from a mistyped path.
    id: "deleted-tracked",
    setup: (d) => {
      write(d, "t.txt");
      git(d, "add", "t.txt");
      fs.rmSync(path.join(d, "t.txt"));
    },
    input: () => "t.txt",
  },
  {
    id: "intent-to-add",
    setup: (d) => {
      write(d, "n.txt");
      git(d, "add", "-N", "n.txt");
    },
    input: () => "n.txt",
  },
  {
    // An absolute path sits under the root's own `.git`, which is not a nested repository: the
    // path's directory must report the repository's own top level.
    id: "absolute-inside-repo",
    setup: (d) => {
      write(d, "sub/f");
      git(d, "add", "sub/f");
    },
    input: (d) => path.join(d, "sub", "f"),
  },
  {
    // A tracked symlink to a FILE is a plain file to git with nothing beneath it: it is not a
    // boundary, and refusing it would block every change to such a link.
    id: "tracked-file-symlink-as-path",
    setup: (d) => {
      write(d, "t.txt");
      fs.symlinkSync("t.txt", path.join(d, "fl"));
      git(d, "add", "t.txt", "fl");
    },
    input: () => "fl",
  },
  {
    // A deleted tracked file in a deleted directory has nothing on disk to look through: it is
    // skipped by the boundary check, not refused because its parent cannot be resolved.
    id: "deleted-tracked-in-deleted-dir",
    setup: (d) => {
      write(d, "gone/t.txt");
      git(d, "add", "gone/t.txt");
      fs.rmSync(path.join(d, "gone"), { recursive: true });
    },
    input: () => "gone/t.txt",
  },
  {
    // T285-QA-1: run from a subdirectory, a path that climbs out with `..` reaches the root through
    // text that never equals the root's path. The lexical spelling must fold `..` before the compare.
    id: "dotdot-from-subdirectory",
    setup: (d) => {
      write(d, "real/g");
      write(d, "a/b");
      git(d, "add", "real/g", "a/b");
    },
    cwd: (d) => path.join(d, "a"),
    input: () => "../real/g",
  },
  {
    // T285-QA-1: an absolute path that reaches the repository through a symlinked prefix.
    id: "symlinked-prefix",
    setup: (d) => {
      write(d, "sub/f");
      git(d, "add", "sub/f");
      fs.symlinkSync(d, d + "-link");
    },
    input: (d) => path.join(d + "-link", "sub", "f"),
  },
  {
    // Task 355: the clean twin of failed-nul-listing. A shim on PATH that fails no call: a clean
    // gitlink is still admitted, so the refusal there comes from the failed listing, not the shim.
    id: "working-nul-listing-with-shim",
    setup: (d) => gitlinkAt(d, "pkg2/sm"),
    input: () => "pkg2",
    pathOf: (d) => gitShim(d, '*" no-such-argument "*'),
  },
];

for (const c of ADMITTED) {
  test(`Step 4 guard: admits ${c.id}`, async () => {
    const block = await stepBlock(SKILL_SRC);
    for (const r of runDirect(block, c.setup, c.input, c.cwd, c.pathOf)) {
      assert.deepEqual(
        [r.status, r.stdout],
        [0, ""],
        `${r.shell}: ${r.stdout}`,
      );
    }
  });
}

test("Step 4 guard: refuses a path below a symlinked directory, naming it", async () => {
  const block = await stepBlock(SKILL_SRC);
  const results = runDirect(
    block,
    (d) => {
      write(d, "real/f");
      fs.symlinkSync("real", path.join(d, "link"));
    },
    () => "link/f",
  );
  for (const r of results) {
    assert.deepEqual(
      [r.status, r.stdout],
      [1, BOUNDARY_REFUSAL + "link/f\n"],
      r.shell,
    );
  }
});

// Paths the guard must not read as clean. Each reaches an untracked file through a symlink that
// `git ls-files --others` cannot look through, so "nothing listed" would be a false clean:
// T285-QA-2 (a link back to the root), T285-QA-3 (a link that leaves the repo and returns, a link
// followed by `..`, a trailing slash on a link).
const REFUSED = [
  // Task 355: only the NUL-delimited listing the helper parses fails. A pipe hides git's exit
  // status, so the helper used to read nothing, find no gitlink, and admit the untracked file.
  {
    id: "failed-nul-listing",
    setup: (d) => gitlinkAt(d, "pkg2/sm", { untracked: true }),
    input: () => "pkg2",
    pathOf: (d) => gitShim(d, '*" -s -z "*'),
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // The same failure one level down: the outer listing works, the nested gitlink's own listing
    // fails, and the untracked file below it must still not read as clean.
    id: "failed-nul-listing-nested",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", 2, { untracked: true }),
    input: () => "pkg2",
    pathOf: (d) => gitShim(d, '*" -C pkg2/sm "*" -s -z "*'),
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // T355-QA-1: the listing writes part of a record, with no closing NUL, and then fails. The
    // failure record must still arrive as a record of its own, not joined onto the partial one.
    id: "failed-nul-listing-after-partial-record",
    setup: (d) => gitlinkAt(d, "pkg2/sm", { untracked: true }),
    input: () => "pkg2",
    pathOf: (d) =>
      gitShim(
        d,
        '*" -s -z "*',
        "100644 e69de29bb2d1d6434b8b29ae775ad8c2e48c5391 0\\tpkg2/part",
      ),
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  // Task 316: an untracked file two gitlinks down. `git -C mid ls-files --others` lists nothing for
  // it, so the guard has to look inside `mid`'s own gitlinks.
  {
    id: "nested-gitlink-untracked",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", 2, { untracked: true }),
    input: () => "pkg2",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    id: "nested-gitlink-untracked-trailing-slash",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", 2, { untracked: true }),
    input: () => "pkg2/",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // Three deep, so the recursion itself recurses.
    id: "nested-gitlink-untracked-three-deep",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", 3, { untracked: true }),
    input: () => "pkg2",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // The nested gitlink's path is C-quoted by the newline listing: reading its real bytes must not
    // admit an untracked file inside it.
    id: "nested-gitlink-non-ascii-untracked",
    setup: (d) =>
      gitlinkChainAt(d, "pkg2/sm", 2, { names: ["sé"], untracked: true }),
    input: () => "pkg2",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // A chain one longer than the cap cannot be looked into to its end: "could not look", never clean.
    id: "nested-gitlink-beyond-cap",
    setup: (d) => gitlinkChainAt(d, "pkg2/sm", GL_CAP + 1),
    input: () => "pkg2",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  // Task 286 (CR-1): a changed DIRECTORY whose subtree holds a gitlink. The path's own directory
  // reports the outer top level, so the nested-repository test passes, and the outer untracked
  // listing does not descend into the gitlink: both read "clean" with an untracked file inside it.
  {
    id: "gitlink-under-dir",
    setup: (d) => gitlinkAt(d, "pkg2/sm", { untracked: true }),
    input: () => "pkg2",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    id: "gitlink-under-dir-trailing-slash",
    setup: (d) => gitlinkAt(d, "pkg2/sm", { untracked: true }),
    input: () => "pkg2/",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    id: "gitlink-under-dir-from-subdirectory",
    setup: (d) => {
      gitlinkAt(d, "pkg2/sm", { untracked: true });
      write(d, "other/x");
      git(d, "add", "other/x");
    },
    cwd: (d) => path.join(d, "other"),
    input: () => "../pkg2",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // The gitlink is in the index but not checked out: git cannot look into it, which is "could not
    // look", never "clean".
    id: "gitlink-under-dir-not-checked-out",
    setup: (d) => gitlinkAt(d, "pkg2/sm", { checkedOut: false }),
    input: () => "pkg2",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // Task 315: reading the quoted path's real bytes must not admit a gitlink that holds an
    // untracked file — the look inside still runs on it.
    id: "gitlink-non-ascii-under-dir",
    setup: (d) => gitlinkAt(d, "pkg2/sé", { untracked: true }),
    input: () => "pkg2",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    id: "rootlink",
    setup: (d) => {
      write(d, "real/tracked");
      git(d, "add", "real/tracked");
      write(d, "real/new");
      fs.symlinkSync(".", path.join(d, "rootlink"));
    },
    input: () => "rootlink/real/new",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    id: "out-and-back",
    setup: (d) => {
      write(d, "sub/new");
      fs.symlinkSync("../..", path.join(d, "sub", "out"));
    },
    input: (d) => "sub/out/" + path.basename(d) + "/sub/new",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    id: "dotdot-after-symlink",
    setup: (d) => {
      write(d, "real/new");
      write(d, "sub/x");
      fs.symlinkSync("../sub", path.join(d, "sub", "self"));
    },
    input: () => "sub/self/../real/new",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // `link/` lists nothing where `link` lists the symlink. The lexical spelling drops the slash, so
    // the path is a symlink whichever way it is written, and the path printed is the one given.
    id: "trailing-slash-link",
    setup: (d) => {
      write(d, "real/new");
      fs.symlinkSync("real", path.join(d, "link"));
    },
    input: () => "link/",
    expect: (r) => r.status === 1 && r.stdout === BOUNDARY_REFUSAL + "link/\n",
  },
  {
    // T285-QA-6: a nested repository named as the path itself, with an untracked file inside. The
    // path's own directory reports another top level; its parents are never the question.
    id: "gitlink-as-path",
    setup: (d) => {
      git(d, "init", "-q", "inner");
      git(
        path.join(d, "inner"),
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@t",
        "commit",
        "-q",
        "--allow-empty",
        "-m",
        "i",
      );
      git(d, "add", "inner");
      write(d, "inner/untrackedInSub");
    },
    input: () => "inner",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    // CR-2: a tracked symlink to a directory holding an untracked file. Git lists the link as a
    // blob and nothing beneath it, so "nothing listed" would read as clean.
    id: "tracked-symlink-as-path",
    setup: (d) => {
      write(d, "other/tracked");
      git(d, "add", "other/tracked");
      write(d, "other/new");
      fs.symlinkSync("other", path.join(d, "tl"));
      git(d, "add", "tl");
    },
    input: () => "tl",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
  {
    id: "tracked-symlink-as-path-trailing-slash",
    setup: (d) => {
      write(d, "other/tracked");
      git(d, "add", "other/tracked");
      write(d, "other/new");
      fs.symlinkSync("other", path.join(d, "tl"));
      git(d, "add", "tl");
    },
    input: () => "tl/",
    expect: (r, input) =>
      r.status === 1 && r.stdout === BOUNDARY_REFUSAL + input + "\n",
  },
];

test("Step 4 guard: an external symlink that points back into the repository is stopped by git, not admitted (CR-3)", async () => {
  const block = await stepBlock(SKILL_SRC);
  const results = runDirect(
    block,
    (d) => {
      write(d, "real/new");
      fs.mkdirSync(d + "-ext");
      fs.symlinkSync(path.join(d, "real"), path.join(d + "-ext", "inrepo"));
    },
    (d) => path.join(d + "-ext", "inrepo", "new"),
  );
  for (const r of results) {
    assert.ok(
      r.status === 1 && /could not look/.test(r.stdout),
      `${r.shell}: ${JSON.stringify(r)}`,
    );
  }
});

for (const c of REFUSED) {
  test(`Step 4 guard: does not read ${c.id} as clean`, async () => {
    const block = await stepBlock(SKILL_SRC);
    let input;
    const results = runDirect(
      block,
      c.setup,
      (d) => (input = c.input(d)),
      c.cwd,
      c.pathOf,
    );
    for (const r of results) {
      assert.ok(c.expect(r, input), `${r.shell}: ${JSON.stringify(r)}`);
    }
  });
}

// Mutants for what a fence: fixture cannot reach. Each reverts one clause; the named scenario must
// stop reading as it did, or the clause is held by nothing.
const REFUSED_BY = (id) => REFUSED.find((c) => c.id === id);
const COMPARE_CLAUSE =
  'if [ -n "$INSIDE" ] && [ "$PHYS" != "$LEX" ]; then printf \'%s\\n\' "$p"; continue; fi';
const INSIDE_LINE =
  'TOPP=${TOP%/}; case "$LEX/" in "$TOPP"/*) INSIDE=1 ;; *) INSIDE="" ;; esac';
const NEST_CLAUSE =
  'if [ -n "$INSIDE" ] && [ -n "$NEST" ] && [ "$NEST" != "$TOP" ]; then printf \'%s\\n\' "$p"; fi';
// Task 355: the parsed listing and its in-stream failure record, as the block writes them.
const NUL_READ =
  "{ git -C \"$GL_ROOT\" --literal-pathspecs ls-files -s -z -- \"$GL_SPEC\" 2>/dev/null || printf '\\0could-not-look\\0'; } \\\n    | while IFS= read -r -d '' rec; do";
// The newline read of tasks 315/316's mutants, with the failure record kept, so only the NUL read
// is reverted.
const NEWLINE_READ =
  '{ git -C "$GL_ROOT" --literal-pathspecs ls-files -s -- "$GL_SPEC" 2>/dev/null || printf \'could-not-look\\n\'; } \\\n    | while IFS= read -r rec; do';
const FAIL_RECORD_CHECK =
  'if [ "$rec" = could-not-look ]; then echo 1; break; fi';
// The task 315/316 shape: a separate newline listing as the could-not-look gate, then the parsed
// listing with its status lost in the pipe.
const PROXY_GATE =
  'git -C "$GL_ROOT" --literal-pathspecs ls-files -s -- "$GL_SPEC" >/dev/null || { echo 1; return; }\n  git -C "$GL_ROOT" --literal-pathspecs ls-files -s -z -- "$GL_SPEC" 2>/dev/null \\\n    | while IFS= read -r -d \'\' rec; do';
const DIRECT_MUTANTS = [
  // Task 355: one mutant per clause of the in-stream failure record, and the proxy it replaced.
  {
    name: "the proxy-only gate (a failure of only the parsed listing reads clean)",
    from: NUL_READ + "\n        " + FAIL_RECORD_CHECK,
    to: PROXY_GATE,
    scenario: REFUSED_BY("failed-nul-listing"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the proxy-only gate, one gitlink down (a failure of a nested listing reads clean)",
    from: NUL_READ + "\n        " + FAIL_RECORD_CHECK,
    to: PROXY_GATE,
    scenario: REFUSED_BY("failed-nul-listing-nested"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the failure record's producer (a failed listing emits nothing and reads clean)",
    from: "|| printf '\\0could-not-look\\0'; }",
    to: "; }",
    scenario: REFUSED_BY("failed-nul-listing"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the failure record's leading NUL (a partial record before the failure swallows it)",
    from: "|| printf '\\0could-not-look\\0'; }",
    to: "|| printf 'could-not-look\\0'; }",
    scenario: REFUSED_BY("failed-nul-listing-after-partial-record"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the failure record's reader (the record falls through as a non-gitlink and reads clean)",
    from: FAIL_RECORD_CHECK,
    to: ":",
    scenario: REFUSED_BY("failed-nul-listing"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the --error-unmatch branch (a deleted tracked path reads as mistyped)",
    from: 'git --literal-pathspecs ls-files --error-unmatch -- "$p" >/dev/null 2>&1',
    to: "false",
    scenario: ADMITTED.find((c) => c.id === "deleted-tracked"),
    broken: (r) => r.status !== 0,
  },
  {
    name: "the lexical-vs-physical compare (a link to the root, an out-and-back path and a `..` after a link read as clean)",
    from: COMPARE_CLAUSE,
    to: ":",
    scenario: REFUSED_BY("rootlink"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the lexical-vs-physical compare (a link that leaves the repository and returns reads as clean)",
    from: COMPARE_CLAUSE,
    to: ":",
    scenario: REFUSED_BY("out-and-back"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the lexical-vs-physical compare (a `..` after a link reads as clean)",
    from: COMPARE_CLAUSE,
    to: ":",
    scenario: REFUSED_BY("dotdot-after-symlink"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the lexical-vs-physical compare (a trailing slash on a link reads as clean)",
    from: COMPARE_CLAUSE,
    to: ":",
    scenario: REFUSED_BY("trailing-slash-link"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the inside-the-repository test (every differing path is refused, so a symlinked prefix reads as a boundary)",
    from: INSIDE_LINE,
    to: "INSIDE=1",
    scenario: ADMITTED.find((c) => c.id === "symlinked-prefix"),
    broken: (r) => r.status !== 0,
  },
  {
    name: "the skip of a path not on disk (a deleted tracked file in a deleted directory is refused as unresolvable)",
    from: '[ -e "$p" ] || continue',
    to: ":",
    scenario: ADMITTED.find((c) => c.id === "deleted-tracked-in-deleted-dir"),
    broken: (r) => r.status !== 0,
  },
  {
    name: "the nested-repository test (a nested repository named as the path itself reads as clean)",
    from: NEST_CLAUSE,
    to: ":",
    scenario: REFUSED_BY("gitlink-as-path"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the strictly-below test (the repository's own top level reads as a nested repository)",
    from: NEST_CLAUSE,
    to: 'if [ -n "$INSIDE" ] && [ -n "$NEST" ]; then printf \'%s\\n\' "$p"; fi',
    scenario: ADMITTED.find((c) => c.id === "absolute-inside-repo"),
    broken: (r) => r.status !== 0,
  },
  {
    // T285-QA-1: `..` folded in text, not left in the spelling, or a path that climbs out reads as
    // a symlink.
    name: "the `..` fold (a path climbing out with `..` is compared unfolded and refused)",
    from: 'if ($i == "..") { if (n > 0) n--; continue };',
    to: 'if ($i == "..") { continue };',
    scenario: ADMITTED.find((c) => c.id === "dotdot-from-subdirectory"),
    broken: (r) => r.status !== 0,
  },
  {
    name: "the absolute-path branch (an absolute path is joined to the working directory and refused)",
    from: 'case "$p" in /*) LEX=$(printf \'%s\\n\' "$p" | norm) ;; *) LEX=$(printf \'%s\\n\' "$CWD_PHYS/$p" | norm) ;; esac',
    to: "LEX=$(printf '%s\\n' \"$CWD_PHYS/$p\" | norm)",
    scenario: ADMITTED.find((c) => c.id === "absolute-inside-repo"),
    broken: (r) => r.status !== 0,
  },
  // Task 286 (CR-1): one mutant per clause of the gitlink-under-a-directory look.
  {
    name: "the untracked-file look inside a gitlink (a gitlink holding an untracked file reads clean)",
    from: 'if [ -n "$GU" ]; then echo 1; break; fi',
    to: ":",
    scenario: REFUSED_BY("gitlink-under-dir"),
    broken: (r) => r.status === 0,
  },
  {
    // Task 316: without this clause an empty, unchecked-out directory is listed as if it were a
    // repository, finds itself as a gitlink, and recurses until the depth cap refuses it. That
    // backstop is accidental, so the mutant also switches the recursion off: what it then tests is
    // this clause alone, as it was before the recursion existed.
    name: "the could-not-look test (a gitlink that is not checked out reads clean)",
    from: 'if [ -z "$GP" ] || [ "$GT" != "$GP" ]; then echo 1; break; fi',
    to: ":",
    also: { from: 'if [ -n "$GN" ]; then echo 1; break; fi', to: ":" },
    scenario: REFUSED_BY("gitlink-under-dir-not-checked-out"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the gitlink listing (no gitlink is found beneath a changed directory)",
    from: 'case "$rec" in 160000\\ *) ;; *) continue ;; esac',
    to: 'case "$rec" in NO-SUCH-MODE\\ *) ;; *) continue ;; esac',
    scenario: REFUSED_BY("gitlink-under-dir"),
    broken: (r) => r.status === 0,
  },
  {
    // Task 315: the newline-delimited read, as it was before. Git C-quotes the non-ASCII path, `cd`
    // cannot follow it, and the clean gitlink is refused as "not checked out".
    name: "the NUL-delimited gitlink read (a clean gitlink at a quoted path is refused)",
    from: NUL_READ,
    to: NEWLINE_READ,
    scenario: ADMITTED.find(
      (c) => c.id === "clean-gitlink-non-ascii-under-dir",
    ),
    broken: (r) => r.status !== 0,
  },
  // Task 316: one mutant per clause of the recursion.
  {
    name: "the nested NUL-delimited read (a clean nested gitlink at a quoted path is refused)",
    from: NUL_READ,
    to: NEWLINE_READ,
    scenario: ADMITTED.find((c) => c.id === "nested-gitlink-non-ascii-clean"),
    broken: (r) => r.status !== 0,
  },
  {
    name: "the recursion's verdict (an untracked file two gitlinks down reads clean)",
    from: 'if [ -n "$GN" ]; then echo 1; break; fi',
    to: ":",
    scenario: REFUSED_BY("nested-gitlink-untracked"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the recursion's verdict (a third level is never reached)",
    from: 'if [ -n "$GN" ]; then echo 1; break; fi',
    to: ":",
    scenario: REFUSED_BY("nested-gitlink-untracked-three-deep"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the depth-cap test (a chain longer than the cap reads clean)",
    from: 'if [ "$GL_DEPTH" -gt "$GL_CAP" ]; then echo 1; break; fi',
    to: ":",
    scenario: REFUSED_BY("nested-gitlink-beyond-cap"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the depth cap's value, one too high (a chain one longer than the cap reads clean)",
    from: `GL_CAP=${GL_CAP}\n`,
    to: `GL_CAP=${GL_CAP + 1}\n`,
    scenario: REFUSED_BY("nested-gitlink-beyond-cap"),
    broken: (r) => r.status === 0,
  },
  {
    name: "the depth cap's value, one too low (a clean chain of exactly the cap is refused)",
    from: `GL_CAP=${GL_CAP}\n`,
    to: `GL_CAP=${GL_CAP - 1}\n`,
    scenario: ADMITTED.find((c) => c.id === "nested-gitlink-clean-at-cap"),
    broken: (r) => r.status !== 0,
  },
  {
    name: "the nested path join (a clean nested gitlink is looked for relative to the wrong directory)",
    from: "g=${GL_BASE}${rec#*\"$(printf '\\t')\"}",
    to: "g=${rec#*\"$(printf '\\t')\"}",
    scenario: ADMITTED.find((c) => c.id === "nested-gitlink-clean"),
    broken: (r) => r.status !== 0,
  },
  {
    name: "the recursion's own scope (a second sibling is joined with the first one's variables)",
    from: "GN=$(GL_ROOT=$g; GL_SPEC=.; GL_BASE=$g/; GL_DEPTH=$((GL_DEPTH + 1)); look_gitlinks)",
    to: "GL_ROOT=$g; GL_SPEC=.; GL_BASE=$g/; GL_DEPTH=$((GL_DEPTH + 1)); GN=$(look_gitlinks)",
    scenario: ADMITTED.find((c) => c.id === "nested-gitlink-clean-siblings"),
    broken: (r) => r.status !== 0,
  },
  {
    name: "the strictly-the-repository's-own-level gate (a gitlink named as the path itself is reported twice)",
    from: '[ -d "$p" ] && [ "$NEST" = "$TOP" ]',
    to: '[ -d "$p" ]',
    scenario: REFUSED_BY("gitlink-as-path"),
    broken: (r) => r.stdout !== BOUNDARY_REFUSAL + "inner\n",
  },
];

// Task 286 (CR-2): with the repository rooted at `/`, `"$TOP"/*` becomes `//*`, which no normalised
// path matches, so INSIDE was always empty and the guard judged nothing. The line is run on its own:
// a repository at the filesystem root cannot be made on this host.
test("Step 4 guard: the inside test holds when the repository top level is / (CR-2)", () => {
  assert.ok(SKILL_SRC.includes(INSIDE_LINE), "the line under test is present");
  const run = (shell, line) =>
    spawnSync(
      shell,
      [
        ...NO_RC[shell],
        "-c",
        `TOP=/; LEX=/a/b; ${line}; printf '[%s]' "$INSIDE"`,
      ],
      { encoding: "utf8", env: { PATH: process.env.PATH, LC_ALL: "C" } },
    ).stdout;
  // The pre-fix spelling. `"${TOP%/}"/*` written inline is NOT an equivalent fix: bash does not match
  // it in a case pattern (zsh does), so the stripped value goes through a variable first.
  const OLD_LINE = 'case "$LEX/" in "$TOP"/*) INSIDE=1 ;; *) INSIDE="" ;; esac';
  assert.notEqual(OLD_LINE, INSIDE_LINE, "the pre-fix spelling differs");
  for (const shell of SHELLS) {
    assert.equal(run(shell, INSIDE_LINE), "[1]", `${shell}: fixed line`);
    assert.equal(
      run(shell, OLD_LINE),
      "[]",
      `${shell}: the old line is the defect`,
    );
  }
  // An ordinary root is unchanged: a path under /repo is inside /repo, a sibling is not.
  const ordinary = (shell, lex) =>
    spawnSync(
      shell,
      [
        ...NO_RC[shell],
        "-c",
        `TOP=/repo; LEX=${lex}; ${INSIDE_LINE}; printf '[%s]' "$INSIDE"`,
      ],
      { encoding: "utf8", env: { PATH: process.env.PATH, LC_ALL: "C" } },
    ).stdout;
  for (const shell of SHELLS) {
    assert.equal(ordinary(shell, "/repo/x"), "[1]", shell);
    assert.equal(ordinary(shell, "/repo2/x"), "[]", shell);
  }
});

for (const m of DIRECT_MUTANTS) {
  test(`Step 4 guard: caught when the clause is reverted — ${m.name}`, async () => {
    assert.ok(SKILL_SRC.includes(m.from), "the line under mutation is present");
    let src = SKILL_SRC.replace(m.from, () => m.to);
    assert.notEqual(src, SKILL_SRC, "the mutation applied");
    if (m.also) {
      assert.ok(
        src.includes(m.also.from),
        "the second line under mutation is present",
      );
      src = src.replace(m.also.from, () => m.also.to);
    }
    const results = runDirect(
      await stepBlock(src),
      m.scenario.setup,
      m.scenario.input,
      m.scenario.cwd,
      m.scenario.pathOf,
    );
    assert.ok(
      results.every(m.broken),
      "the mutant must change the outcome: " + JSON.stringify(results),
    );
  });
}
