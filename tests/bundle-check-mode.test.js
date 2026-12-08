"use strict";
/**
 * Bundler `--check` — the per-file freshness assertion regenerate-and-diff cannot make.
 *
 * `validate.yml` asserts freshness by running the bundler and diffing the tree.
 * That is effective for everything the bundler WRITES, and structurally blind to
 * everything it does not — which is not a hypothetical set. On the first run of
 * this check against the real repo it found a live instance:
 * `skills/create-skill/references/skill-dependencies.json` was 44 bytes behind
 * its source, the bundler refused to write it ("not bundler output, left alone"),
 * and regenerate-and-diff had therefore been green over a stale copy.
 *
 * Five classes are invisible to regenerate-and-diff, and each has a test below:
 *
 *   ORPHANED    the source was deleted; the copy keeps a banner naming a file
 *               that no longer exists, and nothing ever writes it again
 *   SYMLINK     `writable_copy` refuses to write through a link, so the copy is
 *               never diffed — and a consumer copying the directory gets a
 *               dangling link
 *   AMBIGUOUS   an authored file sharing a name with a shared resource; the
 *               bundler correctly leaves it alone and therefore never reports it
 *   MISDECLARED the banner names a path other than the one the file occupies
 *   UNREACHED   a copy with a live source that no discovery rule in the skill
 *               reaches; the bundler REFRESHES it every run (it is in the
 *               writer's population) and so keeps it byte-fresh and invisible —
 *               the freshness check is the mechanism that hides it (task 122)
 *
 * WHAT THESE TESTS ARE CAREFUL ABOUT
 * ----------------------------------
 * Task 86's `--check` attempt ran five QA cycles and ~45 findings, several of
 * which were tests that passed for the wrong reason. The four specific traps it
 * recorded are avoided here deliberately:
 *
 *   1. **A fixture that produces a second problem class** keeps a bucket
 *      non-empty and makes the assertion pass for the wrong reason. Every test
 *      below asserts on the FULL problem set for its fixture — `classesFound`
 *      is compared with deepEqual, not with `includes` — so a stray second class
 *      fails the test instead of propping it up.
 *   2. **Asserting on whole stdout** breaks because the summary block lists the
 *      class names it counted. Every assertion here parses the per-problem lines
 *      (`  CLASS  references/path — detail`) and ignores the summary, so
 *      "class X was NOT reported" is actually assertable.
 *   3. **Testing the reconciliation path only.** The gate has two inbound paths —
 *      a file discovery reaches (named by the skill's own text) and a file only
 *      disk reconciliation reaches. Both are exercised.
 *   4. **A byte-bounded banner search** misses a banner that sits after YAML
 *      frontmatter — measured at char 499 in a real file. The long-frontmatter
 *      test below pins the line-based window.
 *
 * Run: node --test tests/bundle-check-mode.test.js
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const test = require("node:test");
const assert = require("node:assert/strict");

const REPO_ROOT = path.resolve(__dirname, "..");
const BUNDLER = path.join(
  REPO_ROOT,
  "skills",
  "create-skill",
  "scripts",
  "bundle_skill.py",
);

const SKILL_MD_HEAD = `---
name: fixture-skill
description: Fixture skill used by the bundler --check regression test.
---

# Fixture Skill
`;

const BANNER = (name) =>
  `<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/${name}. ` +
  `Regenerate via \`npm run bundle\`. -->\n`;

/**
 * A disposable repo with one skill plus a shared/resources tree.
 *
 * A real temp repo, and the real bundler run as a subprocess: the assertions are
 * about observed behaviour rather than a re-implementation of the classifier.
 */
function makeFixture({ skillFiles = {}, sharedFiles = {}, refsFiles = {} }, t) {
  if (!t || typeof t.after !== "function") {
    throw new Error("makeFixture requires the test context `t` for cleanup");
  }
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bundle-check-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  fs.mkdirSync(path.join(root, "skills"), { recursive: true });
  fs.mkdirSync(path.join(root, "shared", "resources"), { recursive: true });
  fs.writeFileSync(path.join(root, "package.json"), '{"name":"fixture"}\n');

  const skillDir = path.join(root, "skills", "fixture-skill");
  fs.mkdirSync(skillDir, { recursive: true });

  const writeAll = (base, files) => {
    for (const [rel, content] of Object.entries(files)) {
      const dest = path.join(base, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, content);
    }
  };
  writeAll(skillDir, skillFiles);
  writeAll(path.join(root, "shared", "resources"), sharedFiles);
  writeAll(path.join(skillDir, "references"), refsFiles);

  const runRaw = (argv) => {
    try {
      return {
        status: 0,
        stdout: execFileSync("python3", [BUNDLER, ...argv], {
          encoding: "utf-8",
        }),
      };
    } catch (e) {
      if (e.status == null) throw e;
      return { status: e.status, stdout: (e.stdout || "") + (e.stderr || "") };
    }
  };

  /**
   * Run `--check` and parse the PER-PROBLEM lines only.
   *
   * The summary block deliberately names every class it counted, so a test that
   * greps whole stdout for a class name matches the explainer and passes for the
   * wrong reason. Parsing structured lines is what makes a negative assertion
   * ("AMBIGUOUS was not reported") mean anything.
   */
  const checkDir = (dir, argv = []) => {
    const res = runRaw(["--check", dir, ...argv]);
    const problems = [];
    for (const line of res.stdout.split("\n")) {
      const m = line.match(
        /^ {2}([A-Z]+(?: [A-Z]+)*) {2,}references\/(\S+) — (.*)$/,
      );
      if (m) problems.push({ klass: m[1], rel: m[2], detail: m[3] });
    }
    return {
      status: res.status,
      stdout: res.stdout,
      problems,
      classesFound: [...new Set(problems.map((p) => p.klass))].sort(),
      relsFound: problems.map((p) => p.rel).sort(),
    };
  };
  const check = (argv = []) => checkDir(skillDir, argv);

  /**
   * A second skill beside `fixture-skill`, for rules whose whole point is that
   * they are scoped to the skill being bundled (INVOKE_REF_RE). Returns the
   * same check/bundle surface bound to that directory.
   */
  const addSkill = (name, files) => {
    const dir = path.join(root, "skills", name);
    fs.mkdirSync(dir, { recursive: true });
    writeAll(dir, files);
    return {
      dir,
      check: () => checkDir(dir),
      bundle: () =>
        execFileSync("python3", [BUNDLER, dir], { encoding: "utf-8" }),
      refExists: (n) => fs.existsSync(path.join(dir, "references", n)),
    };
  };

  /**
   * The fixture as a git repository. Evidence 3 (a headerless copy equal to an
   * EARLIER version of its source) is read from git history, so a test of it
   * needs commits; every other test runs without one, which is itself the
   * "git cannot answer" case.
   */
  const git = (...args) =>
    execFileSync("git", ["-C", root, ...args], {
      maxBuffer: 256 * 1024 * 1024,
      encoding: "utf-8",
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "fixture",
        GIT_AUTHOR_EMAIL: "fixture@example.invalid",
        GIT_COMMITTER_NAME: "fixture",
        GIT_COMMITTER_EMAIL: "fixture@example.invalid",
      },
    });

  return {
    root,
    skillDir,
    check,
    addSkill,
    git,
    commitAll: (msg) => {
      if (!fs.existsSync(path.join(root, ".git"))) git("init", "-q");
      git("add", "-A");
      git("commit", "-q", "--no-gpg-sign", "-m", msg);
    },
    bundle: () =>
      execFileSync("python3", [BUNDLER, skillDir], { encoding: "utf-8" }),
    bundleRaw: () => runRaw([skillDir]),
    /**
     * Bundle a skill holding a copy the write gate must refuse. The refusal is
     * a failed run (observation #199): a copy left alone is one --check fails,
     * so the bundler must not print ✅ over it and exit 0.
     */
    bundleProtected: () => {
      const res = runRaw([skillDir]);
      assert.equal(
        res.status,
        1,
        `a left-alone copy must fail the run:\n${res.stdout}`,
      );
      return res.stdout;
    },
    refPath: (name) => path.join(skillDir, "references", name),
    readRef: (name) =>
      fs.readFileSync(path.join(skillDir, "references", name), "utf-8"),
    refExists: (name) => fs.existsSync(path.join(skillDir, "references", name)),
    writeShared: (name, content) =>
      fs.writeFileSync(path.join(root, "shared", "resources", name), content),
    rmShared: (name) =>
      fs.rmSync(path.join(root, "shared", "resources", name), { force: true }),
    chmodShared: (name, mode) =>
      fs.chmodSync(path.join(root, "shared", "resources", name), mode),
    chmodRef: (name, mode) =>
      fs.chmodSync(path.join(skillDir, "references", name), mode),
    refMode: (name) =>
      fs.statSync(path.join(skillDir, "references", name)).mode & 0o777,
    symlinkRef: (name, target) => {
      const dest = path.join(skillDir, "references", name);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.symlinkSync(target, dest);
    },
  };
}

/** A fixture whose skill text NAMES the reference — the discovery-reached path. */
const namingSkill = (name) =>
  `${SKILL_MD_HEAD}\nSee [the contract](shared/resources/${name}).\n`;

/** A fixture whose skill text names nothing — the disk-reconciliation path. */
const silentSkill = () => `${SKILL_MD_HEAD}\nNo shared references here.\n`;

/**
 * Snapshot every path under a root with its bytes and mode.
 *
 * mtime is deliberately NOT part of the snapshot: it has one-second granularity
 * on some filesystems, so a mutation-then-restore inside the same second would
 * compare equal and the read-only assertion would pass vacuously. Bytes plus
 * mode plus the path set is what actually answers "did anything change?".
 */
function snapshotTree(root) {
  const out = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        out.set(full, `symlink:${fs.readlinkSync(full)}`);
      } else if (entry.isDirectory()) {
        out.set(full, "dir");
        walk(full);
      } else {
        const st = fs.statSync(full);
        out.set(
          full,
          `${(st.mode & 0o777).toString(8)}:${fs.readFileSync(full).toString("base64")}`,
        );
      }
    }
  };
  walk(root);
  return out;
}

// ---------------------------------------------------------------------------
// The four classes regenerate-and-diff cannot see.
// ---------------------------------------------------------------------------

test("ORPHANED: a bundled copy whose source was deleted is reported", (t) => {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fx.bundle();
  assert.equal(fx.check().problems.length, 0, "clean after a bundle run");

  // The source goes away. The copy keeps its banner and nothing ever writes it
  // again — `source_backed_on_disk` requires the source to exist, so the copy
  // leaves the bundler's population entirely.
  fx.rmShared("contract.md");

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["ORPHANED"]);
  assert.deepEqual(res.relsFound, ["contract.md"]);
  assert.equal(res.status, 1, "a problem exits non-zero");
  assert.match(res.problems[0].detail, /no longer exists/);
});

test("ORPHANED is invisible to regenerate-and-diff — the premise this check exists for", (t) => {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fx.bundle();
  fx.rmShared("contract.md");

  // This is what `validate.yml` does today: bundle, then diff. Snapshot the tree
  // around a full bundle run — if nothing changes, `git diff` sees nothing, and
  // the orphan is green forever.
  const before = snapshotTree(fx.skillDir);
  fx.bundle();
  const after = snapshotTree(fx.skillDir);
  assert.deepEqual(
    [...after.entries()],
    [...before.entries()],
    "a bundle run does not touch an orphan, so regenerate-and-diff cannot see it",
  );

  // …and the check does.
  assert.deepEqual(fx.check().classesFound, ["ORPHANED"]);
});

test("SYMLINK: a symlinked reference is reported, not silently accepted", (t) => {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fx.symlinkRef(
    "contract.md",
    path.join(fx.root, "shared", "resources", "contract.md"),
  );

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["SYMLINK"]);
  assert.deepEqual(res.relsFound, ["contract.md"]);

  // The link must NOT be reported MISSING. That is the whole point of testing the
  // symlink branch before `exists()`: MISSING is bucketed regenerable, and
  // `writable_copy` refuses a symlink, so the regenerate remedy could never
  // clear it — CI would go permanently red under an instruction that does nothing.
  assert.equal(
    res.problems.filter((p) => p.klass === "MISSING").length,
    0,
    "a symlink is not MISSING",
  );
});

test("AMBIGUOUS: an authored file sharing a name with a shared resource is reported, never rewritten", (t) => {
  const authored = "# Authored\n\nHand-written, not bundler output.\n";
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nShared body.\n" },
      refsFiles: { "contract.md": authored },
    },
    t,
  );

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["AMBIGUOUS"]);
  assert.deepEqual(res.relsFound, ["contract.md"]);

  // The success criterion is two-part: reported AND never rewritten.
  fx.bundleProtected();
  assert.equal(
    fx.readRef("contract.md"),
    authored,
    "bundler left the authored file alone",
  );
  assert.deepEqual(
    fx.check().classesFound,
    ["AMBIGUOUS"],
    "and a bundle run does not clear it — which is why its remedy is not `npm run bundle`",
  );
});

test("MISDECLARED: a banner naming another path is distinguished from AMBIGUOUS", (t) => {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: {
        "contract.md": "# Contract\n\nBody.\n",
        "other.md": "# Other\n\nBody.\n",
      },
      // The file sits at contract.md but its banner claims other.md — the shape a
      // moved or renamed bundled file has.
      refsFiles: {
        "contract.md": `${BANNER("other.md")}# Contract\n\nBody.\n`,
      },
    },
    t,
  );

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["MISDECLARED"]);
  assert.match(
    res.problems[0].detail,
    /banner declares shared\/resources\/other\.md/,
  );
});

// ---------------------------------------------------------------------------
// The three classes a bundle run DOES clear.
// ---------------------------------------------------------------------------

test("STALE: a bundled copy behind its source is reported", (t) => {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nORIGINAL.\n" },
    },
    t,
  );
  fx.bundle();
  fx.writeShared("contract.md", "# Contract\n\nUPDATED.\n");

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["STALE"]);
  assert.deepEqual(res.relsFound, ["contract.md"]);
});

test("MISSING: a discovered reference with no bundled copy is reported", (t) => {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  const res = fx.check();
  assert.deepEqual(res.classesFound, ["MISSING"]);
  assert.deepEqual(res.relsFound, ["contract.md"]);
});

// task.280 (obs #112): a skill's OWN reference doc that runs a sibling script. The bundler read only
// files outside references/, so the script was never vendored (task.238's fast-gate-outcome.sh).
const OWN_DOC_INVOKES = (script) =>
  `# Own reference\n\nRun it:\n\n\`bash .agents/skills/fixture-skill/references/${script}\`\n`;

// task.280 QA CR-1: a sentence-final dot is punctuation, not part of the script name.
for (const [label, tail] of [
  ["sentence-final dot (the defect)", "."],
  ["followed by a space (the control)", " and stop."],
]) {
  test(`an invocation with a ${label} still vendors the shared script (task.280)`, (t) => {
    const fx = makeFixture(
      {
        skillFiles: {
          "SKILL.md": "---\nname: fixture-skill\ndescription: x\n---\n\n# F\n",
        },
        sharedFiles: { "helper.sh": "#!/bin/sh\necho ok\n" },
        refsFiles: {
          "own-notes.md": `# Own\n\nThen run .agents/skills/fixture-skill/references/helper.sh${tail}\n`,
        },
      },
      t,
    );
    assert.deepEqual(fx.check().relsFound, ["helper.sh"]);
    fx.bundle();
    assert.deepEqual(fx.check().classesFound, [], "vendored, no UNVENDORED");
  });
}

// task.280 QA cycle 2 CR-2: an ellipsis after the references/ path is prose, not a script name. A
// bundle run cannot clear an UNVENDORED finding, so reporting one for it would be unfixable.
for (const [label, tail, expected] of [
  ["an ellipsis (the defect)", "...", []],
  ["a real script name (the control)", "helper.sh", []],
]) {
  test(`an invocation naming ${label} leaves --check clean once bundled (task.280)`, (t) => {
    const fx = makeFixture(
      {
        skillFiles: {
          "SKILL.md": "---\nname: fixture-skill\ndescription: x\n---\n\n# F\n",
        },
        sharedFiles: { "helper.sh": "#!/bin/sh\necho ok\n" },
        refsFiles: {
          "own-notes.md": `# Own\n\nSee .agents/skills/fixture-skill/references/${tail} in the bundle\n`,
        },
      },
      t,
    );
    fx.bundle();
    assert.deepEqual(fx.check().classesFound, expected);
  });
}

test("a skill-owned reference doc that invokes a shared script gets it vendored, and --check reports it MISSING before the bundle", (t) => {
  const fx = makeFixture(
    {
      skillFiles: {
        "SKILL.md": "---\nname: fixture-skill\ndescription: x\n---\n\n# F\n",
      },
      sharedFiles: { "fast-gate-outcome.sh": "#!/bin/sh\necho ok\n" },
      refsFiles: { "own-notes.md": OWN_DOC_INVOKES("fast-gate-outcome.sh") },
    },
    t,
  );
  const before = fx.check();
  assert.deepEqual(before.classesFound, ["MISSING"]);
  assert.deepEqual(before.relsFound, ["fast-gate-outcome.sh"]);
  fx.bundle();
  assert.deepEqual(
    fx.check().classesFound,
    [],
    "the bundle vendored it and the check is clean",
  );
  assert.ok(
    fs.existsSync(path.join(fx.skillDir, "references", "fast-gate-outcome.sh")),
    "the script is in references/",
  );
});

test("UNVENDORED: an invocation in a skill-owned reference doc of a script that exists nowhere fails the check, and a bundle run does not clear it", (t) => {
  const fx = makeFixture(
    {
      skillFiles: {
        "SKILL.md": "---\nname: fixture-skill\ndescription: x\n---\n\n# F\n",
      },
      refsFiles: { "own-notes.md": OWN_DOC_INVOKES("no-such-script.sh") },
    },
    t,
  );
  const res = fx.check();
  assert.deepEqual(res.classesFound, ["UNVENDORED"]);
  assert.deepEqual(res.relsFound, ["no-such-script.sh"]);
  fx.bundleRaw();
  assert.deepEqual(fx.check().classesFound, ["UNVENDORED"]);
});

test("controls: a fragment citation, a cite comment, another skill's name and a generated copy vendor nothing and report nothing", (t) => {
  const fx = makeFixture(
    {
      skillFiles: {
        "SKILL.md": "---\nname: fixture-skill\ndescription: x\n---\n\n# F\n",
      },
      sharedFiles: {
        "helper.sh": "#!/bin/sh\necho ok\n",
        "generated.md":
          "Run .agents/skills/fixture-skill/references/helper.sh\n",
      },
      refsFiles: {
        "fragment.md":
          "See .agents/skills/fixture-skill/references/helper.sh#usage for the usage.\n",
        "cited.md":
          "<!-- cite: .agents/skills/fixture-skill/references/helper.sh -->\n",
        "other.md":
          "Run .agents/skills/some-other-skill/references/helper.sh\n",
        "generated.md":
          "<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/generated.md. -->\n\n" +
          "Run .agents/skills/fixture-skill/references/helper.sh\n",
      },
    },
    t,
  );
  // The generated copy is a source-backed copy nothing reaches: UNREACHED is its own, unrelated finding.
  // The controls are that nothing else is reported and helper.sh is not vendored.
  fx.bundleRaw(); // refreshes the generated copy, so STALE does not muddy the class set
  assert.deepEqual(fx.check().classesFound, ["UNREACHED"]);
  assert.equal(
    fs.existsSync(path.join(fx.skillDir, "references", "helper.sh")),
    false,
    "none of the four controls vendors helper.sh",
  );
});

test("WRONG MODE: drift is detected in BOTH directions, keyed on the source's mode", (t) => {
  // Executable source, non-executable copy.
  const fxA = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("tool.sh") },
      sharedFiles: { "tool.sh": "#!/bin/sh\necho hi\n" },
    },
    t,
  );
  fxA.chmodShared("tool.sh", 0o755);
  fxA.bundle();
  assert.equal(fxA.check().problems.length, 0);
  fxA.chmodRef("tool.sh", 0o644);
  const resA = fxA.check();
  assert.deepEqual(resA.classesFound, ["WRONG MODE"]);
  assert.match(resA.problems[0].detail, /0644 on disk, source is 0755/);

  // …and the reverse. A suffix-keyed check would miss this one entirely: `.sh`
  // "looks executable", so a 0755 copy of a 0644 source reads as correct.
  const fxB = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("tool.sh") },
      sharedFiles: { "tool.sh": "#!/bin/sh\necho hi\n" },
    },
    t,
  );
  fxB.chmodShared("tool.sh", 0o644);
  fxB.bundle();
  fxB.chmodRef("tool.sh", 0o755);
  const resB = fxB.check();
  assert.deepEqual(resB.classesFound, ["WRONG MODE"]);
  assert.match(resB.problems[0].detail, /0755 on disk, source is 0644/);
});

// ---------------------------------------------------------------------------
// Remedy correctness, verified by measurement rather than asserted.
// ---------------------------------------------------------------------------

test("every class called regenerable is cleared by a bundle run — check → bundle → check", (t) => {
  // One fixture per class rather than one shared fixture: a fixture carrying
  // three problems at once cannot show that each individual remedy works, and a
  // second class lingering in the bucket would keep the "still dirty" assertion
  // true for the wrong reason.
  const cases = {
    STALE: (fx) => {
      fx.bundle();
      fx.writeShared("contract.md", "# Contract\n\nUPDATED.\n");
    },
    MISSING: () => {},
    "WRONG MODE": (fx) => {
      fx.bundle();
      fx.chmodRef("contract.md", 0o600);
    },
  };

  for (const [klass, dirty] of Object.entries(cases)) {
    const fx = makeFixture(
      {
        skillFiles: { "SKILL.md": namingSkill("contract.md") },
        sharedFiles: { "contract.md": "# Contract\n\nORIGINAL.\n" },
      },
      t,
    );
    dirty(fx);

    assert.deepEqual(
      fx.check().classesFound,
      [klass],
      `${klass}: fixture is dirty`,
    );
    fx.bundle();
    assert.deepEqual(
      fx.check().classesFound,
      [],
      `${klass}: \`npm run bundle\` must actually clear the class its remedy names`,
    );
  }
});

test("no class called non-regenerable is cleared by a bundle run", (t) => {
  // The other half of remedy correctness, and the more important half: printing
  // "run npm run bundle" for a class the bundler cannot clear leaves CI red
  // under an instruction that does nothing.
  const authored = "# Authored\n\nNot bundler output.\n";
  const cases = {
    ORPHANED: (fx) => {
      fx.bundle();
      fx.rmShared("contract.md");
    },
    AMBIGUOUS: (fx) => {
      fs.writeFileSync(fx.refPath("contract.md"), authored);
    },
    SYMLINK: (fx) => {
      fx.symlinkRef(
        "contract.md",
        path.join(fx.root, "shared", "resources", "contract.md"),
      );
    },
    UNREADABLE: (fx) => {
      fx.bundle();
      const target = fx.refPath("contract.md");
      fs.chmodSync(target, 0o000);
      t.after(() => {
        try {
          fs.chmodSync(target, 0o644);
        } catch {
          /* already removed by fixture cleanup */
        }
      });
    },
    // Bundle first while the skill still names the source, then drop the
    // citation: the copy is now a fresh, correctly-bannered bundler product
    // that nothing reaches — the shape the 15 live instances had.
    UNREACHED: (fx) => {
      fx.bundle();
      fs.writeFileSync(path.join(fx.skillDir, "SKILL.md"), silentSkill());
    },
  };

  for (const [klass, dirty] of Object.entries(cases)) {
    const fx = makeFixture(
      {
        skillFiles: { "SKILL.md": namingSkill("contract.md") },
        sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
      },
      t,
    );
    fs.mkdirSync(path.join(fx.skillDir, "references"), { recursive: true });
    dirty(fx);

    assert.deepEqual(
      fx.check().classesFound,
      [klass],
      `${klass}: fixture is dirty`,
    );
    // Exit status is not the question here (a left-alone copy fails the run,
    // observation #199); whether the run CLEARED the class is.
    fx.bundleRaw();
    assert.deepEqual(
      fx.check().classesFound,
      [klass],
      `${klass}: a bundle run must NOT clear it — so its remedy must not say to run one`,
    );
  }
});

test("the printed remedy for a non-regenerable class does not tell the reader to re-bundle", (t) => {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fx.bundle();
  fx.rmShared("contract.md");

  const { stdout } = fx.check();
  const summaryLine = stdout
    .split("\n")
    .find((l) => l.trim().startsWith("ORPHANED x"));
  assert.ok(summaryLine, "the summary names the class it counted");
  assert.doesNotMatch(
    summaryLine,
    /npm run bundle/,
    "the orphan remedy must not be the one that provably cannot clear it",
  );
});

// ---------------------------------------------------------------------------
// Read-only.
// ---------------------------------------------------------------------------

test("--check mutates nothing — not content, not mode, not the path set", (t) => {
  const fx = makeFixture(
    {
      // Deliberately dirty in several ways at once. Read-only is a property of
      // the code path, not of the fixture, so the fixture should exercise as many
      // branches as possible — including the write-adjacent ones.
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: {
        "contract.md": "# Contract\n\nUPDATED.\n",
        "extra.md": "# Extra\n\nBody.\n",
      },
      refsFiles: {
        "contract.md": `${BANNER("contract.md")}# Contract\n\nORIGINAL.\n`,
        "authored.md": "# Authored\n\nMine.\n",
      },
    },
    t,
  );

  const beforeSkill = snapshotTree(fx.skillDir);
  const beforeShared = snapshotTree(path.join(fx.root, "shared", "resources"));

  const res = fx.check();
  assert.ok(
    res.problems.length > 0,
    "the fixture is genuinely dirty — else this proves nothing",
  );

  assert.deepEqual(
    [...snapshotTree(fx.skillDir).entries()],
    [...beforeSkill.entries()],
    "--check wrote to the skill tree",
  );
  assert.deepEqual(
    [...snapshotTree(path.join(fx.root, "shared", "resources")).entries()],
    [...beforeShared.entries()],
    "--check wrote to shared/resources",
  );
});

test("--check does not create a references/ directory that did not exist", (t) => {
  // `bundle_skill` calls `refs_dir.mkdir()`. A check that shared that line would
  // leave an empty directory behind on every skill it inspected — a mutation
  // that no content snapshot of an existing tree would catch.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  assert.equal(fs.existsSync(path.join(fx.skillDir, "references")), false);
  fx.check();
  assert.equal(
    fs.existsSync(path.join(fx.skillDir, "references")),
    false,
    "--check created references/",
  );
});

// ---------------------------------------------------------------------------
// Both inbound paths, and the banner window.
// ---------------------------------------------------------------------------

test("a copy reached only by disk reconciliation is checked too", (t) => {
  // Trap 3: the gate has two inbound paths. A test that only ever names the
  // reference in SKILL.md exercises discovery and never reconciliation.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": silentSkill() },
      sharedFiles: { "contract.md": "# Contract\n\nUPDATED.\n" },
      refsFiles: {
        "contract.md": `${BANNER("contract.md")}# Contract\n\nORIGINAL.\n`,
      },
    },
    t,
  );
  const res = fx.check();
  // A copy can be both unreached and stale, and the two facts are independent:
  // STALE says the bytes are behind, UNREACHED says nothing depends on them.
  // Collapsing to one class would hide whichever was dropped.
  assert.deepEqual(
    res.classesFound,
    ["STALE", "UNREACHED"],
    "nothing names it, disk finds it — and reports that nothing names it",
  );
  assert.deepEqual(res.relsFound, ["contract.md", "contract.md"]);
});

// ---------------------------------------------------------------------------
// UNREACHED — the population that was refreshed and never reported (task 122).
// ---------------------------------------------------------------------------

test("UNREACHED: a fresh source-backed copy that no rule reaches is reported, and only that", (t) => {
  // Built with the bundler, not by hand: a hand-written copy without a banner
  // would be AMBIGUOUS, and the test would pass on the wrong class.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("lonely.md") },
      sharedFiles: { "lonely.md": "# Lonely\n\nBody.\n" },
    },
    t,
  );
  fx.bundle();
  assert.deepEqual(fx.check().classesFound, [], "cited ⇒ clean");

  fs.writeFileSync(path.join(fx.skillDir, "SKILL.md"), silentSkill());
  const res = fx.check();
  assert.deepEqual(res.classesFound, ["UNREACHED"]);
  assert.deepEqual(res.relsFound, ["lonely.md"]);
  assert.match(res.problems[0].detail, /no discovery rule reaches/);
  assert.equal(res.status, 1, "an unreached copy is a red check");

  // The remedy is a decision, never a regenerate.
  const summaryLine = res.stdout
    .split("\n")
    .find((l) => l.trim().startsWith("UNREACHED x"));
  assert.ok(summaryLine, "the summary names the class it counted");
  assert.doesNotMatch(summaryLine, /npm run bundle/);
  assert.match(summaryLine, /delete the copy/);

  // Restoring the citation clears it — the other remedy.
  fs.writeFileSync(
    path.join(fx.skillDir, "SKILL.md"),
    namingSkill("lonely.md"),
  );
  assert.deepEqual(fx.check().classesFound, [], "cited again ⇒ clean again");
});

test("UNREACHED: a copy with NO source is skill-native and is never reported as unreached", (t) => {
  // `source_backed_on_disk` requires a source. A file that merely lives in
  // references/ with no shared twin is the skill's own and must not be flagged —
  // the class is about copies the bundler refreshes, not about references/ in
  // general.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": silentSkill() },
      refsFiles: { "mine.md": "# Mine\n\nSkill-native.\n" },
    },
    t,
  );
  const res = fx.check();
  assert.deepEqual(res.classesFound, []);
  assert.equal(res.status, 0);
});

test("UNREACHED: a symlinked unreached member keeps its SYMLINK class as well", (t) => {
  // Membership is "our concern"; a symlink no rule reaches is both unreached and
  // a symlink, and the existing class must not be displaced by the new one.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": silentSkill() },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fx.symlinkRef(
    "contract.md",
    path.join(fx.root, "shared", "resources", "contract.md"),
  );
  const res = fx.check();
  assert.deepEqual(res.classesFound, ["SYMLINK", "UNREACHED"]);
});

// ---------------------------------------------------------------------------
// Containment — a symlink at the LEAF is a finding; a symlink at an
// INTERMEDIATE directory is an escape (task 122, BUG-1).
// ---------------------------------------------------------------------------

/**
 * `references/sub` is a symlink to a directory OUTSIDE the fixture root, and a
 * shared source lives at `shared/resources/sub/s.md`, so any path that reaches
 * `references/sub/s.md` writes through the link. Returns the outside dir so the
 * test can assert nothing landed there.
 */
function symlinkedIntermediate(fx) {
  const outside = fs.mkdtempSync(
    path.join(os.tmpdir(), "bundle-check-outside-"),
  );
  fs.mkdirSync(path.join(fx.root, "shared", "resources", "sub"), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(fx.root, "shared", "resources", "sub", "s.md"),
    "# s\n",
  );
  fs.mkdirSync(path.join(fx.skillDir, "references"), { recursive: true });
  fs.symlinkSync(outside, path.join(fx.skillDir, "references", "sub"));
  return outside;
}

test("a cited name under a symlinked intermediate directory is refused, and nothing is written outside the tree", (t) => {
  // The regression task 122's first `_within` introduced: resolving only
  // lexically accepted `sub/s.md` although `references/sub` points out of the
  // tree, and the leaf-only symlink check in the write gate let the bundler
  // create `<outside>/s.md`. `develop` refused the name; so must this.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("sub/s.md") },
      sharedFiles: {},
    },
    t,
  );
  const outside = symlinkedIntermediate(fx);
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));

  const stdout = fx.bundle();
  assert.match(stdout, /refusing out-of-tree reference: sub\/s\.md/);
  assert.deepEqual(
    fs.readdirSync(outside),
    [],
    "the bundler must never write through a symlinked directory",
  );
});

test("a reconciled copy under a symlinked intermediate directory is refused by the write gate", (t) => {
  // The other inbound path: nothing cites the name, but `references/sub/s.md`
  // already exists (through the link) and mirrors a shared file. Whether disk
  // reconciliation even REACHES it depends on the Python version — `rglob`
  // followed symlinked directories before 3.13 and does not after — so this
  // test asserts the outcome on either, and probes the write gate directly
  // rather than trusting the walk to consult it.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": silentSkill() },
      sharedFiles: {},
    },
    t,
  );
  const outside = symlinkedIntermediate(fx);
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  // A stale bundler-product copy behind the link: exactly what a refresh would rewrite.
  fs.writeFileSync(
    path.join(outside, "s.md"),
    `${BANNER("sub/s.md")}# s OLD\n`,
  );
  const before = fs.readFileSync(path.join(outside, "s.md"), "utf-8");

  const stdout = fx.bundle();
  assert.doesNotMatch(stdout, /reconciled references\/sub\/s\.md/);
  assert.equal(
    fs.readFileSync(path.join(outside, "s.md"), "utf-8"),
    before,
    "the copy behind the link must be left exactly as it was",
  );

  // The gate itself, asked directly: this is what protects the walk that does
  // reach the copy.
  const verdict = execFileSync(
    "python3",
    [
      "-c",
      [
        "import sys; sys.path.insert(0, sys.argv[1])",
        "from pathlib import Path",
        "import bundle_skill as b",
        "dst = Path(sys.argv[2]) / 'references' / 'sub' / 's.md'",
        "src = Path(sys.argv[3])",
        "print(b.writable_copy(dst, src, 'sub/s.md'), b._skip_reason(dst, 'sub/s.md'))",
      ].join("\n"),
      path.dirname(BUNDLER),
      fx.skillDir,
      path.join(fx.root, "shared", "resources", "sub", "s.md"),
    ],
    { encoding: "utf-8" },
  ).trim();
  assert.equal(verdict, "False under a symlinked directory");
});

test("an IN-TREE symlinked intermediate directory reports SYMLINK, never MISSING — the check matches the writer", (t) => {
  // `references/sub -> real` stays inside the tree, so the parent-resolving
  // `_within` accepts `sub/s.md` into `needed`; the writer then refuses it
  // (`under a symlinked directory`). Cycle 2 of task 122 found the check with
  // no matching branch: it reported the name MISSING under the regenerate
  // remedy that a bundle run provably cannot honour. The check's population
  // and remedies must match the writer's, and this is the case where they
  // parted.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("sub/s.md") },
      sharedFiles: { "sub/s.md": "# s\n" },
    },
    t,
  );
  fs.mkdirSync(path.join(fx.skillDir, "references", "real"), {
    recursive: true,
  });
  fs.symlinkSync("real", path.join(fx.skillDir, "references", "sub"));

  const stdout = fx.bundleProtected();
  assert.match(
    stdout,
    /SKIPPED references\/sub\/s\.md — under a symlinked directory/,
  );
  assert.equal(
    fs.existsSync(path.join(fx.skillDir, "references", "real", "s.md")),
    false,
    "the writer must not write through the in-tree link either",
  );

  const res = fx.check();
  assert.deepEqual(
    res.classesFound,
    ["SYMLINK"],
    "the check agrees with the writer",
  );
  assert.equal(
    res.problems.filter((p) => p.klass === "MISSING").length,
    0,
    "never MISSING — that remedy cannot clear it",
  );
  const entry = res.problems.find((p) => p.rel === "sub/s.md");
  assert.ok(entry, "the copy itself is reported, not only the link");
  assert.match(
    entry.detail,
    /under symlinked directory references\/sub -> real/,
  );
});

test("a `..` leaf is refused even though its parent resolves inside the tree", (t) => {
  // Only INVOKE_REF_RE can deliver a bare `..` leaf: the shared-ref collector
  // strips trailing punctuation, so `shared/resources/sub/..` arrives as
  // `sub/` (a directory — see the next test). `references/..` names the skill
  // directory itself: the parent (`references/`) resolves inside, so
  // parent-resolution alone would accept it, and `needed` would then map `..`
  // onto the shared directory's PARENT. The leaf check is what refuses it.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("step.md") },
      sharedFiles: {
        "step.md":
          "# Step\n\nRun `bash .agents/skills/fixture-skill/references/..`.\n",
      },
    },
    t,
  );
  const stdout = fx.bundle();
  assert.match(stdout, /refusing out-of-tree reference: \.\./);
  assert.deepEqual(
    fs.readdirSync(path.join(fx.skillDir, "references")).sort(),
    ["step.md"],
    "only the cited doc was bundled; the `..` name produced nothing",
  );
});

test("a citation of a shared DIRECTORY is skipped, not bundled and not a crash", (t) => {
  // `shared/resources/sub/..` at the end of a sentence collects as `sub/`
  // (trailing punctuation stripped), which is a directory. `discover_needed`
  // used to admit it on `exists()` and `expected_bytes` then died with
  // IsADirectoryError — a whole `--all` run lost to one sentence.
  const fx = makeFixture(
    {
      skillFiles: {
        "SKILL.md": `${SKILL_MD_HEAD}\nSee shared/resources/sub/.. for the set.\n`,
      },
      sharedFiles: { "sub/s.md": "# s\n" },
    },
    t,
  );
  const stdout = fx.bundle();
  assert.match(stdout, /shared\/resources\/sub\/ not found/);
  assert.equal(
    fx.refExists("sub"),
    false,
    "nothing was created for the directory name",
  );
});

test("a symlink at the LEAF still passes containment — the cited copy reports SYMLINK, not UNREACHED", (t) => {
  // The case the task's `_within` change exists for, pinned beside the two
  // above so the three cannot be traded against each other: resolving the
  // whole candidate would refuse this name and report the copy UNREACHED.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fx.symlinkRef(
    "contract.md",
    path.join(fx.root, "shared", "resources", "contract.md"),
  );
  assert.deepEqual(fx.check().classesFound, ["SYMLINK"]);
});

// ---------------------------------------------------------------------------
// INVOKE_REF_RE — the one `references/X` spelling followed out of shared text,
// and only for the skill it names (task 122).
// ---------------------------------------------------------------------------

/**
 * Two skills that both cite the same shared step doc, which invokes a script by
 * its bundled path. `who` is the skill group in that path. Returns both skills
 * bundled, so `refExists("tool.sh")` reads as "was tool.sh discovered for me".
 */
function invocationFixture(who, t) {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("step.md") },
      sharedFiles: {
        "step.md": `# Step\n\nRun \`bash .agents/skills/${who}/references/tool.sh\`.\n`,
        "tool.sh": "#!/bin/sh\necho hi\n",
      },
    },
    t,
  );
  const other = fx.addSkill("other-skill", {
    "SKILL.md": namingSkill("step.md"),
  });
  fx.bundle();
  other.bundle();
  return { fx, other };
}

test("INVOKE_REF_RE: a literal skill name in the invocation path is followed for that skill only", (t) => {
  const { fx, other } = invocationFixture("fixture-skill", t);
  assert.equal(fx.refExists("tool.sh"), true, "named skill gets the script");
  assert.equal(other.refExists("tool.sh"), false, "the other skill does not");
  assert.deepEqual(fx.check().classesFound, [], "discovered ⇒ not UNREACHED");
  assert.deepEqual(other.check().classesFound, []);
});

test("INVOKE_REF_RE: a {a|b|c} alternation is followed for every skill it names", (t) => {
  const { fx, other } = invocationFixture("{fixture-skill|other-skill}", t);
  assert.equal(fx.refExists("tool.sh"), true);
  assert.equal(other.refExists("tool.sh"), true);
  assert.deepEqual(fx.check().classesFound, []);
  assert.deepEqual(other.check().classesFound, []);
});

test("INVOKE_REF_RE: a bare {placeholder} group is never followed — for any skill", (t) => {
  // Read as a wildcard, `{skill}` would vendor `change-log.js` into the 24
  // skills that bundle `document-change-log.md` (measured, review 1). There is
  // no branch for it: `{skill}` splits to `['skill']`, which names no skill.
  const { fx, other } = invocationFixture("{skill}", t);
  assert.equal(fx.refExists("tool.sh"), false);
  assert.equal(other.refExists("tool.sh"), false);
});

test("INVOKE_REF_RE: an alternation that omits the skill leaves its existing copy UNREACHED", (t) => {
  // The negative case the class exists for: `other-skill` carries a copy that a
  // step doc naming only `fixture-skill` does not reach. The rule must not
  // rescue it, and the check must say so.
  const { fx, other } = invocationFixture("{fixture-skill|third-skill}", t);
  assert.equal(fx.refExists("tool.sh"), true);
  assert.equal(other.refExists("tool.sh"), false);
  fs.writeFileSync(
    path.join(other.dir, "references", "tool.sh"),
    fs.readFileSync(fx.refPath("tool.sh")),
  );
  fs.chmodSync(
    path.join(other.dir, "references", "tool.sh"),
    fx.refMode("tool.sh"),
  );
  const res = other.check();
  assert.deepEqual(res.classesFound, ["UNREACHED"]);
  assert.deepEqual(res.relsFound, ["tool.sh"]);
});

test("INVOKE_REF_RE: the invocation is followed from shared .sh text too, and not from .js", (t) => {
  // The regex is applied to `.md` and `.sh` shared sources. A `.js` source is
  // scanned by the JS sibling rules only; an invocation string inside it is not
  // a dependency edge this rule claims to see.
  const fx = makeFixture(
    {
      skillFiles: {
        "SKILL.md": `${SKILL_MD_HEAD}\nSee shared/resources/wrap.sh and shared/resources/lib.js.\n`,
      },
      sharedFiles: {
        "wrap.sh":
          "#!/bin/sh\nbash .agents/skills/fixture-skill/references/tool.sh\n",
        "lib.js":
          "// bash .agents/skills/fixture-skill/references/helper.sh\nmodule.exports = {};\n",
        "tool.sh": "#!/bin/sh\necho hi\n",
        "helper.sh": "#!/bin/sh\necho no\n",
      },
    },
    t,
  );
  fx.bundle();
  assert.equal(fx.refExists("tool.sh"), true, "followed out of .sh");
  assert.equal(fx.refExists("helper.sh"), false, "not followed out of .js");
});

test("a banner after long YAML frontmatter is still found — the window is lines, not bytes", (t) => {
  // Trap 4: measured at char 499 in a real file, so a 512-byte slice cut the
  // marker in half and misclassified a correctly-bundled copy as hand-authored.
  const longDescription = "x".repeat(900);
  const body = `---\nname: contract\ndescription: "${longDescription}"\n---\n\n# Contract\n\nBody.\n`;
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": body },
    },
    t,
  );
  fx.bundle();

  // Sanity: the banner really is far into the file, or this test proves nothing.
  const bundled = fx.readRef("contract.md");
  assert.ok(
    bundled.indexOf("AUTO-GENERATED") > 512,
    `banner at ${bundled.indexOf("AUTO-GENERATED")} — fixture must push it past a byte window`,
  );

  assert.deepEqual(
    fx.check().classesFound,
    [],
    "a correctly-bundled copy with a late banner must not read as AMBIGUOUS",
  );
});

test("an ORPHANED file whose banner sits after long frontmatter is still found", (t) => {
  // The banner window matters in TWO places, and only one of them was covered.
  // `_looks_bundled` reads the banner through `declared_source`, and the
  // long-frontmatter test above pins that. The ORPHAN SCAN reads it through
  // `banner_declaration` — a separate function, because a non-matching banner is
  // "not provenance" to the write gate but a distinct FINDING here.
  //
  // Byte-bounding `banner_declaration` reded nothing when it was mutated: the
  // orphan fixtures were all short enough that any window found the banner, and
  // the long-frontmatter test routes through `_looks_bundled` instead. A mutation
  // that reds nothing is a statement about the tests, so this fixture exists to
  // put a LATE banner on the orphan path specifically.
  const longDescription = "x".repeat(900);
  const body = `---\nname: contract\ndescription: "${longDescription}"\n---\n\n# Contract\n\nBody.\n`;
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": body },
    },
    t,
  );
  fx.bundle();
  assert.ok(
    fx.readRef("contract.md").indexOf("AUTO-GENERATED") > 512,
    "fixture must push the banner past a byte window, or this proves nothing",
  );

  fx.rmShared("contract.md");
  assert.deepEqual(
    fx.check().classesFound,
    ["ORPHANED"],
    "the orphan scan must read the banner on a line window, not a byte window",
  );
});

test("a skill-native references/ file with no shared source and no banner is not a problem", (t) => {
  // The negative case that keeps the check usable: references/ legitimately holds
  // skill-owned files, and reporting those would make the check noise.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": silentSkill() },
      sharedFiles: {},
      refsFiles: { "skill-native.md": "# Native\n\nBelongs to this skill.\n" },
    },
    t,
  );
  const res = fx.check();
  assert.deepEqual(res.classesFound, []);
  assert.equal(res.status, 0);
});

test("a directory sitting at a needed reference name is AMBIGUOUS, not MISSING", (t) => {
  // Residual 4 from task 86: the write gate refuses a directory forever, so
  // bucketing it regenerable would print a remedy that can never clear it.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fs.mkdirSync(path.join(fx.skillDir, "references", "contract.md"), {
    recursive: true,
  });

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["AMBIGUOUS"]);
  assert.match(res.problems[0].detail, /not a regular file/);
});

// ---------------------------------------------------------------------------
// Reporting accuracy (QA cycle 1 findings).
//
// Neither of these is about DETECTION — the check found both files before the
// fix too. They are about what it then tells the reader, which for a diagnostic
// tool is the whole product.
// ---------------------------------------------------------------------------

test("a stale headerless copy names the headerless case, not `rename the authored file`", (t) => {
  // A suffix that never receives a banner cannot supply evidence 1 by
  // construction, so evidence 2 is the only test available and it fails the
  // instant the copy drifts. EVERY stale .json therefore lands in AMBIGUOUS,
  // whose generic remedy leads with "rename the authored file" — the wrong
  // action. This is the exact shape of the live defect the check found in the
  // real tree on its first run.
  const fx = makeFixture(
    {
      skillFiles: {
        "SKILL.md": `${SKILL_MD_HEAD}\nSee [data](shared/resources/data.json).\n`,
      },
      sharedFiles: { "data.json": '{"a": 1}\n' },
    },
    t,
  );
  fx.bundle();
  fs.writeFileSync(
    path.join(fx.root, "shared", "resources", "data.json"),
    '{"a": 2}\n',
  );

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["AMBIGUOUS"]);
  assert.match(
    res.problems[0].detail,
    /`\.json` files carry no provenance banner/,
    "the detail must name the reason this suffix can never prove itself",
  );
  assert.match(
    res.problems[0].detail,
    // Anchored: the detail ENDS on this phrase, and an unbounded `re-bundle`
    // would also match a longer token beginning with it — so a rename that
    // appended a suffix would keep this test green while the message changed.
    /delete it and re-bundle$/,
    "and must point at the action that actually fixes the common case",
  );
});

// ---------------------------------------------------------------------------
// Observation #199: `npm run bundle` left a stale `.json` copy behind its
// source, printed a buried SKIPPED line under a green ✅, and exited 0 — only
// `bundle:check` failed, a CI round later. A `.json` cannot carry a banner
// (evidence 1), and evidence 2 (equal to the CURRENT rewritten source) fails
// the instant the source changes, so every edit to a `.json` source stranded
// every copy of it. Two fixes, each with a test that is red without it:
// evidence 3 (equal to an EARLIER committed version of the source) refreshes
// the common case, and a copy no evidence covers fails the run loudly.
// ---------------------------------------------------------------------------

const jsonFixture = (t, refsFiles = {}) =>
  makeFixture(
    {
      skillFiles: {
        "SKILL.md": `${SKILL_MD_HEAD}\nSee [data](shared/resources/data.json).\n`,
      },
      sharedFiles: { "data.json": '{"a": 1}\n' },
      refsFiles,
    },
    t,
  );

test("a .json copy equal to an earlier committed version of its source is refreshed by the next bundle", (t) => {
  const fx = jsonFixture(t);
  fx.bundle();
  fx.commitAll("v1 and its bundled copy");
  // Two source versions past the copy, the second uncommitted — the shape of a
  // pre-commit run: the copy matches neither HEAD's source nor the working
  // tree's, only an older commit's.
  fx.writeShared("data.json", '{"a": 2}\n');
  fx.commitAll("v2, copy not re-bundled");
  fx.writeShared("data.json", '{"a": 3}\n');

  const res = fx.bundleRaw();
  assert.equal(res.status, 0, res.stdout);
  assert.equal(fx.readRef("data.json"), '{"a": 3}\n', res.stdout);
  assert.doesNotMatch(res.stdout, /SKIPPED/);
  assert.deepEqual(fx.check().classesFound, []);
});

test("a .json copy that matches no version of its source fails the bundle loudly and is left untouched", (t) => {
  // Evidence 3 must not become a licence to overwrite: an authored file that
  // was never equal to any version of the source stays protected — and the
  // run now says so with ❌ and a non-zero exit, not a ✅ over a SKIPPED line.
  const authored = '{"mine": true}\n';
  const fx = jsonFixture(t, { "data.json": authored });
  fx.commitAll("source and an authored file sharing its name");

  const res = fx.bundleRaw();
  assert.equal(
    fx.readRef("data.json"),
    authored,
    "authored content must survive",
  );
  assert.notEqual(res.status, 0, res.stdout);
  assert.match(res.stdout, /^❌ fixture-skill: .*1 left alone/m);
  assert.doesNotMatch(res.stdout, /^✅/m);
  assert.match(
    res.stdout,
    /references\/data\.json .*delete it and re-bundle/,
    "the run names the remedy for the headerless case at bundle time",
  );
});

test("with no git history to consult, a stale .json copy still fails the bundle rather than passing it", (t) => {
  // Evidence 3 is unavailable outside a repository (and for a source never
  // committed). That is a gap in the evidence, not a clean result: the run
  // must fail, never print ✅ over a copy it left stale.
  const fx = jsonFixture(t);
  fx.bundle();
  fx.writeShared("data.json", '{"a": 2}\n');

  const res = fx.bundleRaw();
  assert.notEqual(res.status, 0, res.stdout);
  assert.doesNotMatch(res.stdout, /^✅/m);
  assert.equal(fx.readRef("data.json"), '{"a": 1}\n');
});

test("a .md AMBIGUOUS keeps the generic detail — the per-suffix branch is not a blanket rewrite", (t) => {
  // The negative half of the test above. A suffix that CAN carry a banner and
  // does not is genuinely ambiguous, and telling that reader to "delete and
  // re-bundle" would be advice to destroy their authored file.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nShared.\n" },
      refsFiles: { "contract.md": "# Authored\n\nMine.\n" },
    },
    t,
  );
  const res = fx.check();
  assert.deepEqual(res.classesFound, ["AMBIGUOUS"]);
  assert.match(res.problems[0].detail, /carries no provenance banner/);
  assert.doesNotMatch(
    res.problems[0].detail,
    /delete it and re-bundle$/,
    "never tell the owner of an authored file to delete it",
  );
});

test("an unreadable file is UNREADABLE, not AMBIGUOUS — the instrument is broken, not the file clean", (t) => {
  // `_looks_bundled` returns the same False for "read it and neither evidence
  // test passed" and "could not open it at all". Reporting the second as the
  // first asserts two facts about content nobody saw. This repository separates
  // exactly this pair elsewhere as `empty` vs `scan-broken`, for the same reason:
  // of the two readings, the reassuring one is the one that gets believed.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fx.bundle();
  const target = fx.refPath("contract.md");
  fs.chmodSync(target, 0o000);
  t.after(() => {
    try {
      fs.chmodSync(target, 0o644);
    } catch {
      /* already removed by fixture cleanup */
    }
  });

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["UNREADABLE"]);
  assert.match(res.problems[0].detail, /could not be read/);
  assert.doesNotMatch(
    res.problems[0].detail,
    /byte-identical/,
    "must not assert a comparison it could not perform",
  );
});

test("a non-UTF-8 file is NOT reported UNREADABLE — unopenable and non-text are different", (t) => {
  // The carve-out. A binary file opens fine as bytes; `_looks_bundled` has a
  // deliberate answer for it (historically reconciled), so it must fall through
  // to the byte comparison rather than being reported as a broken instrument.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("blob.md") },
      sharedFiles: {},
    },
    t,
  );
  const shared = path.join(fx.root, "shared", "resources", "blob.md");
  fs.writeFileSync(shared, Buffer.from([0xff, 0xfe, 0x00, 0x01]));
  fx.bundle();

  assert.deepEqual(
    fx.check().classesFound,
    [],
    "a correctly-bundled binary copy is clean, not UNREADABLE",
  );

  fs.writeFileSync(shared, Buffer.from([0xff, 0xfe, 0x00, 0x02]));
  assert.deepEqual(
    fx.check().classesFound,
    ["STALE"],
    "and when it drifts it is STALE — the byte comparison still runs",
  );
});

test("an orphan that is ALSO unreadable is reported — never a silent clean result", (t) => {
  // Found by the cycle-2 refute pass. The orphan scan skipped an unreadable file
  // via `if text is None: continue`, treating "could not open it" as "it makes no
  // provenance claim" — so this fixture reported `0 problems`. A clean result
  // produced by a failed read, in the one check whose entire purpose is to make
  // invisible staleness visible.
  //
  // Cycle 1 fixed this exact conflation in the main loop and did not carry it
  // twenty lines down into the orphan scan. The symptom of the incompleteness was
  // a green tick, which is why it survived a passing suite.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  fx.bundle();
  fx.rmShared("contract.md"); // now an orphan — and out of `expected`
  const target = fx.refPath("contract.md");
  fs.chmodSync(target, 0o000);
  t.after(() => {
    try {
      fs.chmodSync(target, 0o644);
    } catch {
      /* already removed by fixture cleanup */
    }
  });

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["UNREADABLE"]);
  assert.equal(res.status, 1, "must not exit 0 over a file it could not open");
  assert.doesNotMatch(
    res.stdout,
    /0 problems/,
    "a failed read must never be reported as a clean result",
  );
});

test("a non-UTF-8 orphan is still skipped in silence — residual 6, not a broken instrument", (t) => {
  // The other half. A banner genuinely cannot be read from binary content, so a
  // header-less orphan is a documented, bounded limitation rather than an
  // instrument failure. Reporting it UNREADABLE would be noise, and noise is how
  // a check stops being read.
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("blob.md") },
      sharedFiles: {},
    },
    t,
  );
  const shared = path.join(fx.root, "shared", "resources", "blob.md");
  fs.writeFileSync(shared, Buffer.from([0xff, 0xfe, 0x00, 0x01]));
  fx.bundle();
  fs.rmSync(shared);

  const res = fx.check();
  assert.deepEqual(
    res.classesFound,
    [],
    "binary orphan is a known limit, not a finding",
  );
  assert.equal(res.status, 0);
});

test("an unreadable subdirectory under references/ is reported, not silently unwalked", (t) => {
  // The third instance in this function of one conflation: a failed read
  // presented as a clean result. `Path.rglob` swallows a directory it cannot
  // enter and yields nothing for it, so an unreadable subtree simply would not be
  // walked — and the run reported "0 problems" over files it had never listed.
  //
  // The finding matters more than its likelihood: the check's whole product is
  // the claim "I looked and it is fine".
  const fx = makeFixture(
    { skillFiles: { "SKILL.md": silentSkill() }, sharedFiles: {} },
    t,
  );
  const sub = path.join(fx.skillDir, "references", "sub");
  fs.mkdirSync(sub, { recursive: true });
  fs.writeFileSync(path.join(sub, "x.md"), "# x\n");
  fs.chmodSync(sub, 0o000);
  t.after(() => {
    try {
      fs.chmodSync(sub, 0o755);
    } catch {
      /* already removed by fixture cleanup */
    }
  });

  const res = fx.check();

  // Restore the mode BEFORE asserting, not only in `t.after`. A mode-000
  // directory cannot be removed by the fixture's recursive teardown, so an
  // assertion failure here would leak a temp tree AND mask itself behind an
  // ENOTEMPTY from the cleanup hook. The hook stays as a belt-and-braces path
  // for a throw between chmod 000 and here.
  fs.chmodSync(sub, 0o755);

  assert.deepEqual(res.classesFound, ["UNREADABLE"]);
  assert.match(res.problems[0].detail, /could not be listed/);
  assert.match(
    res.problems[0].detail,
    /was not checked$/,
    "must say what the failure means for the result, not only that it happened",
  );
  assert.equal(res.status, 1);
});

test("a symlinked DIRECTORY under references/ is reported — os.walk does not yield it as an entry", (t) => {
  // Caught by a mutation that proved nothing: dropping the `_dirnames` collection
  // reded no test, which meant the branch was real but unguarded.
  //
  // It is real because the traversal changed. `Path.rglob` yielded directories as
  // entries, so a symlinked directory hit the `is_symlink()` check like any other
  // path. `os.walk` yields directory NAMES in `dirnames` and never as entries,
  // and does not descend a symlinked directory (followlinks=False), so without
  // this branch the fix for the unwalkable-subtree defect would have silently
  // lost a case rglob covered — trading one blind spot for another.
  const fx = makeFixture(
    { skillFiles: { "SKILL.md": silentSkill() }, sharedFiles: {} },
    t,
  );
  const elsewhere = path.join(fx.root, "elsewhere");
  fs.mkdirSync(elsewhere, { recursive: true });
  fs.writeFileSync(path.join(elsewhere, "y.md"), "# Y\n");
  fs.mkdirSync(path.join(fx.skillDir, "references"), { recursive: true });
  fs.symlinkSync(elsewhere, path.join(fx.skillDir, "references", "linked"));

  const res = fx.check();
  assert.deepEqual(res.classesFound, ["SYMLINK"]);
  assert.deepEqual(res.relsFound, ["linked"]);
});

test("a readable nested references/ subtree is still walked — the fix is not a blanket refusal", (t) => {
  // The negative half: replacing rglob with os.walk must not lose nested files.
  const fx = makeFixture(
    {
      skillFiles: {
        "SKILL.md": `${SKILL_MD_HEAD}\nSee [x](shared/resources/sub/x.md).\n`,
      },
      sharedFiles: { "sub/x.md": "# X\n\nUPDATED.\n" },
      refsFiles: { "sub/x.md": `${BANNER("sub/x.md")}# X\n\nORIGINAL.\n` },
    },
    t,
  );
  const res = fx.check();
  assert.deepEqual(res.classesFound, ["STALE"]);
  assert.deepEqual(res.relsFound, ["sub/x.md"], "nested paths still reached");
});

// ---------------------------------------------------------------------------
// CLI surface.
// ---------------------------------------------------------------------------

test("--check exits 0 on a clean skill and 1 when it finds a problem", (t) => {
  const fx = makeFixture(
    {
      skillFiles: { "SKILL.md": namingSkill("contract.md") },
      sharedFiles: { "contract.md": "# Contract\n\nBody.\n" },
    },
    t,
  );
  assert.equal(fx.check().status, 1, "MISSING copy → non-zero");
  fx.bundle();
  const clean = fx.check();
  assert.equal(clean.status, 0);
  assert.match(clean.stdout, /0 problems/);
});

test("the real repository is clean under --check", (t) => {
  // The check is only worth wiring into CI if the tree it guards passes it. This
  // also pins the fix to the live defect the check found on its first run:
  // skills/create-skill/references/skill-dependencies.json was stale behind its
  // source, and the bundler could not write it.
  let res;
  try {
    res = {
      status: 0,
      stdout: execFileSync("python3", [BUNDLER, "--check"], {
        encoding: "utf-8",
        cwd: REPO_ROOT,
      }),
    };
  } catch (e) {
    if (e.status == null) throw e;
    res = { status: e.status, stdout: (e.stdout || "") + (e.stderr || "") };
  }
  assert.equal(res.status, 0, `repo is not bundle-fresh:\n${res.stdout}`);
});
