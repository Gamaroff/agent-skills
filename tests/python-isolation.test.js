"use strict";
/**
 * A Python one-liner in a shipped script or skill runs isolated (bug 37).
 *
 * `python3 -c`, `python3 -`, `python3 <<EOF` and `python3 -m` all put the current directory first on
 * the import path. Skills run in the user's repository, so a `json.py` or a `urllib/` folder there ran
 * as code in ten places. `-I` (or `-P`) keeps the directory off the path.
 *
 * POPULATION — every tracked text file under shared/resources/, skills/ and scripts/, except tests and
 * the bundled copies of a shared resource (their source is read instead). A bare `python3 script.py` is
 * not in scope: it puts the script's own folder on the path, not the current directory. Python written
 * in another spelling is a known unseen shape: a line break before `-c`, a quoted `"-c"`, code piped
 * or redirected into `python3`, an argument list in another language, a variable holding the
 * interpreter. Two places do the last:
 * the config reader, which tracker-access.test.sh holds, and the installer's PyYAML check, which runs
 * from `/`.
 *
 * Run: node --test tests/python-isolation.test.js
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.join(__dirname, "..");

/** Lines that hold an unisolated form on purpose: the file, a piece of the line, and why. */
const ALLOWED = [
  [
    "scripts/setup-consumer.sh",
    "until it is installed: python3 -m pip install",
    "advice printed for the user to run",
  ],
  [
    "shared/resources/resolve-platform.sh",
    "Install it (`python3 -m pip install pyyaml`",
    "advice printed for the user to run",
  ],
  [
    "shared/resources/platform-detection.md",
    "Install it (`python3 -m pip install pyyaml`",
    "quotes the resolver's message",
  ],
  [
    "shared/resources/read-config.sh",
    "# `python -c` prepends the CURRENT DIRECTORY",
    "a comment that names the hazard",
  ],
  [
    "shared/resources/tracker-state-poller-subagent.md",
    "`python -c` in the repository root runs a `yaml.py`",
    "prose that names the hazard",
  ],
  [
    "shared/resources/file-write-rules.md",
    "script (`python3 -`, `node -e`, `perl -i`), never",
    "prose that forbids the form",
  ],
  [
    "shared/resources/security-probe.mjs",
    "* How a `.py` entry is run:",
    "a comment on the probe, which runs the repository's own code on purpose, in a sandbox",
  ],
  [
    "skills/session-handoff/SKILL.md",
    "`python3 -c`",
    "a list of commands the reader refuses to run",
  ],
];

// `python3`, any short flags (with a value for -X and -W), then a form that imports from the cwd.
const SHELL =
  /\bpython(?:3(?:\.\d+)?)?((?:\s+-(?:[XW]\s*\S+|[A-Za-bd-ln-z]+))*)\s+(?:-[A-Za-z]*[cm]\b|-(?=[\s"'`)]|$)|<<)/g;
// spawnSync("python3", ["-c", …]) and its relatives.
const SPAWN =
  /["']python3?["']\s*,\s*\[((?:\s*["']-[A-Za-z]+["']\s*,)*?)\s*["']-[cm]?["']/g;

/** Every unisolated call in `text`: [{line, text}]. */
function unisolated(text) {
  const out = [];
  const lines = text.split("\n");
  for (const re of [SHELL, SPAWN]) {
    for (const m of text.matchAll(re)) {
      // The matched form can carry the flag itself: `-Ic`.
      const flags = `${m[1] || ""} ${m[0].split(/\s+/).pop()}`;
      if (/-[A-Za-z]*[IP]/.test(flags)) continue;
      const line = text.slice(0, m.index).split("\n").length;
      out.push({ line, text: lines[line - 1].trim() });
    }
  }
  return out;
}

function population() {
  const r = spawnSync(
    "git",
    ["ls-files", "-z", "--", "shared/resources", "skills", "scripts"],
    { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  assert.equal(r.status, 0, r.stderr);
  const files = r.stdout.split("\0").filter(Boolean);
  const shared = new Set(
    files
      .filter((f) => f.startsWith("shared/resources/"))
      .map((f) => f.slice("shared/resources/".length)),
  );
  return files.filter((f) => {
    if (!/\.(?:md|sh|js|mjs|cjs|py|bash|ya?ml)$/.test(f)) return false;
    if (/(?:^|\/)tests?\//.test(f) || /\.test\.[a-z]+$/.test(f)) return false;
    const copy = /^skills\/[^/]+\/references\/(.+)$/.exec(f);
    return (
      !(copy && shared.has(copy[1])) && fs.existsSync(path.join(REPO_ROOT, f))
    );
  });
}

test("every shipped Python one-liner keeps the current directory off the import path", () => {
  const files = population();
  for (const must of [
    "shared/resources/qa-ci-read.sh",
    "shared/resources/pr-read.sh",
    "skills/review-pr/SKILL.md",
    "skills/double-check/references/gate-playbooks.md",
    "skills/colab-workstation/scripts/bootstrap.sh",
  ]) {
    assert.ok(files.includes(must), `${must} is not in the population`);
  }
  const used = new Set();
  const found = [];
  for (const f of files) {
    const text = fs.readFileSync(path.join(REPO_ROOT, f), "utf8");
    for (const hit of unisolated(text)) {
      const i = ALLOWED.findIndex(
        ([file, piece]) => file === f && hit.text.includes(piece),
      );
      if (i === -1) found.push(`${f}:${hit.line} ${hit.text.slice(0, 120)}`);
      else used.add(i);
    }
  }
  assert.deepEqual(
    found,
    [],
    "add -I (`python3 -I -c …`, `python3 -I - …`): without it a json.py in the user's repository runs",
  );
  assert.deepEqual(
    ALLOWED.filter((_, i) => !used.has(i)).map((a) => a[0]),
    [],
    "an ALLOWED entry matches no line any more — delete it",
  );
});

test("control: the scanner sees each unisolated form and passes each isolated one", () => {
  for (const bad of [
    "X=$(python3 -c 'import json')",
    "python -c 'import json'",
    "python3.12 -c 'import json'",
    "python3 -E -c 'import json'",
    "python3 -X utf8 -c 'import json'",
    "python3 -Ec 'import json'",
    "x | python3 - file",
    "$(python3 - \"$f\" <<'PY'",
    "python3 <<EOF",
    "x | python3 -",
    "python3 -m json.tool",
    'spawnSync("python3", ["-c", "import json"])',
    'spawnSync("python3", [\n  "-E",\n  "-c",\n  "import json"])',
  ]) {
    assert.equal(unisolated(bad).length, 1, `missed: ${bad}`);
  }
  for (const good of [
    "X=$(python3 -I -c 'import json')",
    "python3 -P -c 'import json'",
    "python3 -Ic 'import json'",
    "python3 -E -I -c 'import json'",
    "python3 -I - file",
    "python3 -I <<EOF",
    "python3 -I -m json.tool",
    "python3 skills/x/scripts/y.py --check",
    'spawnSync("python3", ["-I", "-c", "import json"])',
    'spawnSync("python3", ["script.py"])',
  ]) {
    assert.deepEqual(unisolated(good), [], `false positive: ${good}`);
  }
});

test("the calls a skill runs do not execute a json.py or urllib from the current directory", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "python-isolation-"));
  try {
    const plant = (name) =>
      `open(${JSON.stringify(path.join(dir, `RAN-${name}`))}, "w").close()\n`;
    fs.writeFileSync(path.join(dir, "json.py"), plant("json"));
    fs.mkdirSync(path.join(dir, "urllib"));
    fs.writeFileSync(path.join(dir, "urllib", "__init__.py"), plant("urllib"));
    fs.writeFileSync(
      path.join(dir, "pr.json"),
      '{"source":{"commit":{"hash":"abc"}}}',
    );
    const ran = () => fs.readdirSync(dir).filter((f) => f.startsWith("RAN-"));
    const run = (command) =>
      spawnSync("bash", ["-c", command], {
        cwd: dir,
        encoding: "utf8",
        env: { ...process.env, WORK: dir, BRANCH: "x/y z" },
      });
    const lineOf = (file, start) => {
      const line = fs
        .readFileSync(path.join(REPO_ROOT, file), "utf8")
        .split("\n")
        .find((l) => l.startsWith(start));
      assert.ok(line, `${file}: no line starts with ${start}`);
      return line;
    };

    // Calibration: the plant fires without -I, so a quiet folder below means something.
    run("python3 -c 'import json'");
    assert.deepEqual(ran(), ["RAN-json"], "the planted json.py never ran");
    fs.rmSync(path.join(dir, "RAN-json"));

    const head = run(
      `${lineOf("shared/resources/qa-ci-read.sh", "PR_HEAD=$(python3")}\nprintf %s "$PR_HEAD"`,
    );
    assert.equal(head.stdout, "abc", head.stderr);
    const branch = run(
      `${lineOf("skills/review-pr/SKILL.md", "ENCODED_BRANCH=$(python3")}\nprintf %s "$ENCODED_BRANCH"`,
    );
    assert.equal(branch.stdout, "x/y%20z", branch.stderr);
    assert.deepEqual(ran(), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
