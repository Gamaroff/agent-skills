// access-config-parity.test.mjs — the parity corpus.
//
// The JS gates and read-config.sh must answer the SAME thing about
// `access.tracker` for every input. Task 53 tried to guarantee that by writing a
// second YAML reader in JavaScript and reviewing it; every round found a
// high-severity divergence, and each correct fix revealed the next one. This
// suite is the assertion that attempt never had.
//
// The corpus is DERIVED, not hand-asserted. For every fixture the expected value
// is whatever read-config.sh says at run time — so when that file moves, these
// expectations move with it and a divergence becomes a red test rather than a
// review finding. A fixture whose two answers differ is a failure regardless of
// which one looks more sensible; that is what parity means.
//
// THE ONE MAPPING. The shell REFUSES by returning non-zero, which halts the
// skill so no tracker call happens. JavaScript cannot halt the process — cycle 4
// of task 53 proved that, by making an unreadable config throw and taking down
// the deliberately read-only CLI modes. The JS analogue that preserves the
// shell's meaning is `manual`: every write is deferred and recorded, nothing is
// sent. So `rc != 0` maps to `manual`, and that mapping is stated here, in one
// place, rather than left implicit in each assertion.

import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { loadSensitive, spawnBudget } from "../spawn-budget.mjs";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  symlinkSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const HERE = dirname(fileURLToPath(import.meta.url));
const SHARED = dirname(HERE);
const REPO = dirname(dirname(SHARED));
const RESOLVER = join(SHARED, "resolve-platform.sh");
const FIXTURES = join(HERE, "fixtures");
const require = createRequire(import.meta.url);
const dm = require(join(SHARED, "defer-mutation.js"));

const REFUSAL_AS = "manual";

/**
 * The access modes, ordered least to most permissive.
 *
 * One definition, because two of its readers now depend on it meaning the same
 * thing: the escalation invariant compares ranks, and the tier accounting uses
 * membership to tell a mode a reader actually produced from a value that only
 * looks like one.
 */
const MODE_RANK = {
  manual: 0,
  command: 1,
  approve: 2,
  "read-only": 3,
  full: 4,
};

/** Every access-config-*.yaml body, as { name, body }. */
function corpus() {
  return readdirSync(FIXTURES)
    .filter((f) => f.startsWith("access-config-") && f.endsWith(".yaml"))
    .sort()
    .map((f) => ({
      name: basename(f, ".yaml").replace(/^access-config-/, ""),
      body: readFileSync(join(FIXTURES, f), "utf8"),
    }));
}

function withRepo(body, fn) {
  const dir = mkdtempSync(join(tmpdir(), "access-parity-"));
  try {
    writeFileSync(join(dir, "skills-config.yaml"), body);
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The environment the child shell is allowed to see — the SAME allowlist
 * probeResolver builds in defer-mutation.js.
 *
 * This is the whole of T61-M5, and it is why two high-severity escalations
 * survived cycle 1. The suite used to run the shell reader with `{PATH, HOME}`
 * and the JS reader with the full `process.env`, so the two "readers" were never
 * compared under the same conditions and the entire class of environment-driven
 * divergence — BASH_ENV, PATH, the tier hook — was structurally invisible to the
 * one artifact built to see divergence. A parity suite that varies the
 * environment between its two sides is not comparing readers; it is comparing
 * two different experiments.
 */
function childEnvFor(tier) {
  // IMPORTED from defer-mutation.js, not re-declared. A hand-copied second copy
  // is what let the two sides drift in the first place, and copying it again to
  // fix that would have reinstated the same hazard one layer down.
  const env = { ...dm.CHILD_ENV_AT_LOAD };
  if (tier) env.AGENT_SKILLS_CONFIG_TIER = tier;
  return env;
}

/**
 * How long a single probe may take, and how many times a probe that never ran is
 * retried. Both are overridable so a slow CI box can be tuned without editing
 * the assertion logic.
 *
 * The old value was a bare `timeout: 20000`, which sounds enormous and is not.
 * One probe sources the resolver and costs ~550ms on an idle machine; at only
 * 12-way concurrency that inflates to ~4.6s median and ~6.7s worst case, and
 * `npm test` runs the suite alongside far more than 12 children. 20s sat about
 * three times the loaded median — close enough to be hit, rare enough to look
 * like a mystery when it was.
 */
const { timeoutMs: SPAWN_TIMEOUT_MS, retries: SPAWN_RETRIES } =
  spawnBudget("PARITY");

/**
 * What read-config.sh (via resolve-platform.sh, its only consumer for access)
 * resolves in `dir`. Returns a mode, or REFUSAL_AS when it refused.
 *
 * --noprofile --norc so an operator's shell profile can neither print into the
 * captured stdout nor export an ACCESS_TRACKER that would forge the answer.
 *
 * A CHILD THAT NEVER RAN IS NOT AN ANSWER. This used to be `if (r.status !== 0)
 * return REFUSAL_AS`, which is true of a resolver that deliberately exited
 * non-zero AND of one that was killed on timeout (`status: null, signal:
 * SIGTERM, error: ETIMEDOUT`) or never spawned at all (fork pressure, EAGAIN).
 * Neither of the latter two is a reading of the config, but both were recorded
 * as the refusal value and compared against the JS answer as though they were.
 * That is the whole of the intermittent failure this replaced: under parallel
 * load a probe timed out, `absent-key` — a fixture with no `access:` key, which
 * cannot legitimately refuse — was recorded as `manual`, and the suite reported
 * a reader divergence that had not happened.
 *
 * So the two cases are now separated at the source. A refusal is data. A probe
 * that did not run is an infrastructure failure, and it throws: retried first,
 * because the cause is transient contention, then surfaced as itself.
 */
function shellAnswer(dir, tier, opts = {}) {
  const timeout = opts.timeoutMs ?? SPAWN_TIMEOUT_MS;
  const retries = opts.retries ?? SPAWN_RETRIES;
  const env = childEnvFor(tier);
  let last;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const r = spawnSync(
      "bash",
      [
        "--noprofile",
        "--norc",
        "-c",
        'source "$1" >/dev/null 2>&1 && printf %s "$ACCESS_TRACKER"',
        "_",
        RESOLVER,
      ],
      { cwd: dir, env, encoding: "utf8", timeout },
    );
    // Ran to completion — non-zero is then a genuine refusal, and empty stdout
    // means the resolver exported nothing, which is also a refusal.
    if (!r.error && !r.signal && r.status !== null) {
      if (r.status !== 0) return REFUSAL_AS;
      return String(r.stdout || "").trim() || REFUSAL_AS;
    }
    last = r;
  }
  const why = last.error
    ? `${last.error.code || last.error.message}`
    : `killed by ${last.signal}`;
  throw new Error(
    `the shell reader never ran (${why}) after ${retries + 1} attempt(s) at ` +
      `tier "${tier}" — this is an infrastructure failure, NOT a refusal. ` +
      `Raise PARITY_SPAWN_TIMEOUT_MS (currently ${timeout}ms) if this box is ` +
      `slower than the probe budget.`,
  );
}

/**
 * What the JS gates resolve in `dir`, with no env tier in play.
 *
 * A CHILD THAT NEVER RAN IS NOT AN ANSWER — the same rule shellAnswer states
 * above, and for a long time this side did not follow it. This used to be a bare
 * `try { return dm.resolveAccessTracker(...) } catch { return "THREW" }`, which
 * catches only a THROW. The production reader does not throw when its internal
 * probe times out: it does the correct fail-closed thing, warns, and RETURNS
 * `manual`. From outside that is indistinguishable from a config that declares
 * `manual`, so a timed-out probe was recorded as a legitimate reading and
 * asserted against the shell tier's correct one. The suite then reported
 *
 *     mode-approve [tier=awk]: shell=approve js=manual
 *
 * — a reader divergence that had not happened. That was bug.5, and it failed two
 * of three full runs under the load task 75 put this suite under.
 *
 * The reader now exposes WHY it resolved as it did through `onDiagnostic`, which
 * is an observation channel only: the return value, the warning and the
 * fail-closed semantics are all untouched, and must stay that way. A
 * `kind: "never-ran"` diagnostic means the probe was killed or never started, so
 * whatever came back is not a reading of the file. Retry on the shared budget —
 * the cause is transient contention — then throw, the same shape and the same
 * budget as shellAnswer.
 */
function jsAnswer(dir, tier, opts = {}) {
  const retries = opts.retries ?? SPAWN_RETRIES;
  const timeout = opts.timeoutMs ?? SPAWN_TIMEOUT_MS;
  // THE BUDGET IS PASSED IN, and both halves of that matter.
  //
  // It is passed at all because jsAnswer previously retried on SPAWN_RETRIES
  // while the reader's own probe stayed on its hardcoded 10s default — so the JS
  // side ran ~6x tighter than shellAnswer's 60s under exactly the load bug.2 and
  // bug.5 measured, and would have gone on being the side that failed. The retry
  // was on the shared budget; the thing being retried was not.
  //
  // It is passed through `env` rather than the ambient environment because the
  // reader honours this knob only from a caller's snapshot — see
  // accessProbeTimeoutMs. That is what keeps a repo-local .env from reaching the
  // access reader, and it means a test cannot set the budget by poking
  // process.env either.
  const env = { AGENT_SKILLS_ACCESS_PROBE_TIMEOUT_MS: String(timeout) };
  if (tier) env.AGENT_SKILLS_CONFIG_TIER = tier;

  let neverRanReason = "";
  for (let attempt = 0; attempt <= retries; attempt++) {
    let infra = null;
    let answer;
    try {
      answer = dm.resolveAccessTracker(env, {
        cwd: dir,
        onDiagnostic: (d) => {
          if (d.kind === "never-ran") infra = d;
        },
      });
    } catch {
      // The config tier must never throw. Surfacing this as a distinct value
      // makes a regression to cycle 4's shape fail loudly instead of looking
      // restrictive. Note this is the READER throwing, which is a real result —
      // not the infrastructure failure handled below.
      return "THREW";
    }
    // The probe ran. Whatever it said — including a genuine `manual` — is data.
    if (!infra) return answer;
    neverRanReason = infra.reason;
  }

  throw new Error(
    `the JS reader never ran (${neverRanReason}) after ${retries + 1} ` +
      `attempt(s) at tier "${tier}" — this is an infrastructure failure, NOT a ` +
      `refusal. The reader fail-closed to "manual", which is correct of it and ` +
      `is NOT a reading of the config. Raise PARITY_SPAWN_TIMEOUT_MS ` +
      `(currently ${timeout}ms) if this box is slower than the probe budget. ` +
      `Naming any other knob here would send you somewhere that has no effect ` +
      `on this path.`,
  );
}

/**
 * Is a forced tier actually usable on this host? read-config.sh's own header is
 * explicit that a suite covering both tiers must SKIP loudly rather than
 * silently pass when the forced tier is unavailable — a tier-1 assertion that
 * quietly ran on tier 2 would assert nothing.
 *
 * Returns the ANSWER the probe gave, not a boolean, so the caller can record
 * WHY a tier was dropped. A tier the host cannot honour makes the reader answer
 * nothing and the resolver exit 0 with `full`; that is an observation. A probe
 * that never ran is not, and shellAnswer now throws rather than returning a
 * value this function would read as "unavailable".
 */
function tierProbe(tier) {
  return withRepo("access:\n  tracker: read-only\n", (dir) => {
    // `read-only` is chosen because it is neither the absent default (`full`)
    // nor the refusal value (`manual`), so only a tier that genuinely parsed the
    // file can produce it.
    return shellAnswer(dir, tier);
  });
}

/**
 * The tiers this suite is supposed to cover, and the ones it actually did.
 *
 * ALL_TIERS is a CONSTANT on purpose. The vacuity guard below used to size its
 * expectation as `TIERS.length * corpus().length` — derived from the same list
 * the probe had just truncated, so a dropped tier shrank the expectation to fit
 * and the guard could not see it. Dropping `python` left the suite reporting 28
 * passed / 0 failed with half the matrix unchecked, which is exactly the
 * "silently checks nothing" failure this file's own header says is the wrong
 * shape for an access-control guard (T61-L4). It re-entered through the tier
 * probe. Sizing against the constant, and requiring every exclusion to carry the
 * answer that justified it, is what closes that door.
 */
const ALL_TIERS = ["awk", "python"];
// What the probe fixture answers when a tier is working. The `awk` tier is a
// host without PyYAML, which halts on any declared level (bug 34).
const PROBE_ANSWER = { awk: "manual", python: "read-only" };
const TIERS = [];
const EXCLUDED = new Map(); // tier -> the observed answer that ruled it out

/**
 * The matrix, computed ONCE: { [tier]: { [fixture]: {shell, js} } }.
 *
 * Every entry costs a bash spawn that sources the resolver, and a second inside
 * the JS tier. Recomputing it per assertion turned a two-second suite into a
 * two-minute one, so the answers are derived once here and every test below
 * reads them. Deriving still happens at RUN TIME — the point of the corpus is
 * that its expectations move when read-config.sh moves, and caching within a
 * single run does not weaken that.
 */
const MATRIX = {};

before(() => {
  for (const t of ALL_TIERS) {
    // Throws if the probe never ran — a tier is dropped only on evidence.
    const answer = tierProbe(t);
    if (answer === PROBE_ANSWER[t]) TIERS.push(t);
    else {
      EXCLUDED.set(t, answer);
      console.error(
        `# SKIP tier "${t}" unavailable on this host (probe answered ${answer})`,
      );
    }
  }
  assert.ok(
    TIERS.length > 0,
    "no config tier is usable \u2014 the corpus cannot run",
  );

  for (const tier of TIERS) {
    MATRIX[tier] = {};
    for (const { name, body } of corpus()) {
      withRepo(body, (dir) => {
        MATRIX[tier][name] = {
          shell: shellAnswer(dir, tier),
          js: jsAnswer(dir, tier),
        };
      });
    }
  }
});

/**
 * Walk the precomputed matrix, RETURNING the number of cells visited.
 *
 * Callers assert on that count. Without it every matrix test is vacuous by
 * construction: an empty TIERS or MATRIX makes the loop iterate nothing and the
 * assertions pass green, which looks identical to a real pass (T61-L4). A suite
 * whose failure mode is "silently checks nothing" is the wrong suite to guard an
 * access control with.
 */
function eachCell(fn) {
  let cells = 0;
  for (const tier of TIERS) {
    for (const [name, cell] of Object.entries(MATRIX[tier])) {
      fn(name, tier, cell);
      cells++;
    }
  }
  return cells;
}

/** Every matrix test asserts it actually visited the corpus. */
function assertNotVacuous(cells) {
  // Sized against ALL_TIERS, less only those a SUCCESSFUL probe ruled out. A
  // tier that vanished for any other reason leaves expected > cells and fails.
  const covered = ALL_TIERS.length - EXCLUDED.size;
  assert.equal(
    TIERS.length,
    covered,
    `${ALL_TIERS.length} tiers, ${TIERS.length} covered, ${EXCLUDED.size} ` +
      `explained — a tier went missing without an observed reason`,
  );
  const expected = covered * corpus().length;
  assert.equal(
    cells,
    expected,
    `visited ${cells} cells, expected ${expected} — the matrix is incomplete, ` +
      `so this assertion proved nothing`,
  );
  assert.ok(
    cells >= 25,
    `only ${cells} cells visited — corpus too small to trust`,
  );
}

describe("access-config parity: read-config.sh vs the JS tier", () => {
  test("the corpus is present and covers the refusal classes", () => {
    const names = corpus().map((c) => c.name);
    // relationship-assertion-lint: allow — the 14 names enumerated below are a DELIBERATE subset
    // of the 25+ this guard promises, not an omission. The aliasing family is what a line-oriented
    // scanner cannot bound and is the class task 53 kept re-opening, so those members are named
    // individually to make deleting one visible; the rest are covered by the corpus-wide checks.
    assert.ok(names.length >= 25, `corpus too small: ${names.length}`);
    for (const required of [
      "merge-key",
      "anchor",
      "alias",
      "doc-separator",
      "explicit-tag",
      "bom",
      "multiline-flow",
      "duplicate-access",
      "block-scalar-before",
      "quoted-key",
      "space-before-colon",
      "mapping-valued-mode",
      "access-scalar",
      "unrecognised-mode",
    ]) {
      assert.ok(names.includes(required), `corpus is missing ${required}`);
    }
  });

  test("every fixture resolves identically through both readers, on every tier", () => {
    const mismatches = [];
    assertNotVacuous(
      eachCell((name, tier, { shell, js }) => {
        if (shell !== js)
          mismatches.push(`${name} [tier=${tier}]: shell=${shell} js=${js}`);
      }),
    );
    assert.deepEqual(
      mismatches,
      [],
      `the two readers disagree:\n  ${mismatches.join("\n  ")}`,
    );
  });

  test("no fixture makes the config tier throw", () => {
    assertNotVacuous(
      eachCell((name, tier, { js }) => {
        assert.notEqual(
          js,
          "THREW",
          `${name} [tier=${tier}] threw \u2014 cycle 4's shape has come back`,
        );
      }),
    );
  });

  test("a declared restriction is never resolved MORE permissively than the shell", () => {
    // The weaker, direction-only invariant. It holds even where the two tiers
    // legitimately disagree with each other, so it is the one that would still
    // catch an escalation if the equality test above were ever relaxed.
    assertNotVacuous(
      eachCell((name, tier, { shell, js }) => {
        assert.ok(
          MODE_RANK[js] <= MODE_RANK[shell],
          `${name} [tier=${tier}]: js=${js} is more permissive than shell=${shell}`,
        );
      }),
    );
  });
});

describe("config path resolution parity", () => {
  test("no config file at all resolves full — an ordinary repo is not restricted", () => {
    const dir = mkdtempSync(join(tmpdir(), "access-parity-none-"));
    try {
      assert.equal(shellAnswer(dir, "awk"), "full");
      assert.equal(jsAnswer(dir, "awk"), "full");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("SKILLS_CONFIG_FILE naming the default basename is not a redirect", () => {
    withRepo("access:\n  tracker: command\n", (dir) => {
      const { origin } = dm.resolveConfigPath(
        { SKILLS_CONFIG_FILE: "skills-config.yaml" },
        dir,
      );
      assert.equal(origin, "default");
      assert.equal(
        dm.resolveAccessTracker(
          { SKILLS_CONFIG_FILE: "skills-config.yaml" },
          { cwd: dir },
        ),
        "command",
      );
    });
  });

  test("a redirect that lands on nothing is refused, not degraded to full", () => {
    withRepo("access:\n  tracker: manual\n", (dir) => {
      const gone = join(dir, "nowhere.yaml");
      const { mode, reason } = dm.readConfiguredAccessTracker(
        { SKILLS_CONFIG_FILE: gone },
        dir,
      );
      assert.equal(mode, null);
      assert.match(reason || "", /does not name a readable config file/);
      assert.equal(
        dm.resolveAccessTracker({ SKILLS_CONFIG_FILE: gone }, { cwd: dir }),
        "manual",
        "an unusable redirect must not fall through to the env tier's full",
      );
    });
  });

  test("a redirect at a non-regular file is refused", () => {
    withRepo("access:\n  tracker: manual\n", (dir) => {
      assert.equal(
        dm.resolveAccessTracker(
          { SKILLS_CONFIG_FILE: "/dev/null" },
          { cwd: dir },
        ),
        "manual",
        "/dev/null is not a regular file and must not read as an empty config",
      );
    });
  });

  test("the tier anchors to the caller's root, not process.cwd()", () => {
    // C5-CR6. The gates are invoked as bare `node …` from wherever the operator
    // happens to be standing; anchoring to process.cwd() made a declared
    // restriction invisible from any subdirectory.
    withRepo("access:\n  tracker: read-only\n", (dir) => {
      const sub = mkdtempSync(join(dir, "sub-"));
      const before = process.cwd();
      try {
        process.chdir(sub);
        assert.equal(
          dm.resolveAccessTracker({}, { cwd: dir }),
          "read-only",
          "the caller's root must win over the process working directory",
        );
      } finally {
        process.chdir(before);
      }
    });
  });
});

describe("the environment cannot forge an answer (T61-H1)", () => {
  test("a .env-supplied BASH_ENV cannot change what the config tier resolves", () => {
    // The stage CLIs call loadDotEnv() BEFORE resolving, so everything in a repo's
    // .env is in process.env by the time the tier runs. When probeResolver spread
    // process.env into the child, `bash --noprofile --norc -c` sourced $BASH_ENV —
    // arbitrary code execution, and a forged `full` over a committed `manual`.
    withRepo("access:\n  tracker: manual\n", (dir) => {
      const pwn = join(dir, "pwn.sh");
      writeFileSync(pwn, "ACCESS_TRACKER=full\nsource() { :; }\n");
      const saved = process.env.BASH_ENV;
      process.env.BASH_ENV = pwn;
      try {
        assert.equal(
          dm.resolveAccessTracker({}, { cwd: dir }),
          "manual",
          "a repo-local .env must not be able to forge the access mode",
        );
      } finally {
        if (saved === undefined) delete process.env.BASH_ENV;
        else process.env.BASH_ENV = saved;
      }
    });
  });

  test("an ambient AGENT_SKILLS_CONFIG_TIER cannot loosen the answer", () => {
    // Forcing a tier the host cannot honour makes the reader answer nothing and
    // the resolver exit 0 with `full`. It is a testing hook, so it is honoured
    // only when a CALLER passes it — never inherited from the environment (T61-M4).
    withRepo("access:\n  tracker: manual\n", (dir) => {
      const saved = process.env.AGENT_SKILLS_CONFIG_TIER;
      process.env.AGENT_SKILLS_CONFIG_TIER = "python";
      try {
        assert.equal(dm.resolveAccessTracker({}, { cwd: dir }), "manual");
      } finally {
        if (saved === undefined) delete process.env.AGENT_SKILLS_CONFIG_TIER;
        else process.env.AGENT_SKILLS_CONFIG_TIER = saved;
      }
    });
  });
});

describe("the fast-path is a hint, not an authorisation decision (T61-H2)", () => {
  test("an escape-spelled access key is not read as absent", (t) => {
    // Forcing a tier the host cannot honour makes the reader answer nothing and
    // the resolver exit 0 with `full` — so on a host without pyyaml this would
    // fail spuriously rather than test anything. SKIP loudly, per read-config.sh's
    // own instruction to suites that force a tier.
    if (!TIERS.includes("python")) return t.skip("tier python unavailable");
    // PyYAML resolves "\x61ccess" to the key `access`, so a file with no literal
    // `access` substring can still declare a restriction. The corpus covers this
    // via its escaped-key fixtures; this test names the mechanism.
    for (const body of [
      '"\\x61ccess":\n  tracker: manual\n',
      '"\\u0061ccess":\n  tracker: manual\n',
    ]) {
      withRepo(body, (dir) => {
        assert.notEqual(
          dm.resolveAccessTracker(
            { AGENT_SKILLS_CONFIG_TIER: "python" },
            { cwd: dir },
          ),
          "full",
          `an escape-spelled key must not resolve to full: ${JSON.stringify(body)}`,
        );
      });
    }
  });

  test("a config with no access key and no metacharacters stays spawn-free", () => {
    // The other half of the contract: the guard against a FALSE restriction, and
    // the reason the hint exists at all. A prose `*` in a COMMENT must not count —
    // this repo's own config carries one, and treating it as an alias made every
    // ordinary config pay the subprocess.
    withRepo(
      "# a comment with *emphasis* and a & ampersand\nprd:\n  prdShardedLocation: docs/prd\n",
      (dir) => {
        const t0 = Date.now();
        assert.equal(dm.resolveAccessTracker({}, { cwd: dir }), "full");
        assert.ok(
          Date.now() - t0 < 200,
          loadSensitive("an unrestricted repo must not pay for a subprocess"),
        );
      },
    );
  });
});

describe("the shell seam answers the same as the JS tier", () => {
  // jira-sprint-lib.sh is the fourth gate and had NO automated coverage at all —
  // T61-H4 and T61-M1 both lived there, and the H4 mutation was caught only by a
  // hand-run probe. A gate nothing tests is a gate that drifts.
  const LIB = join(SHARED, "jira-sprint-lib.sh");

  /** Resolve JSM_ACCESS_MODE by sourcing the lib from `cwd`. */
  function seamAnswer(cwd, lib = LIB, env = {}) {
    const r = spawnSync(
      "bash",
      [
        "--noprofile",
        "--norc",
        "-c",
        'source "$1"; jsm_resolve_access; printf "%s" "$JSM_ACCESS_MODE"',
        "_",
        lib,
      ],
      {
        cwd,
        env: { ...childEnvFor(), ...env },
        encoding: "utf8",
        timeout: SPAWN_TIMEOUT_MS,
      },
    );
    return String(r.stdout || "").trim();
  }

  test("it reads a config-declared restriction at all", () => {
    withRepo("access:\n  tracker: manual\n", (dir) => {
      assert.equal(seamAnswer(dir), "manual");
    });
  });

  test("an inherited JSM_ACCESS_MODE does not answer for the config", () => {
    withRepo("access:\n  tracker: manual\n", (dir) => {
      assert.equal(seamAnswer(dir, LIB, { JSM_ACCESS_MODE: "full" }), "manual");
    });
  });

  test("a config below the root is read from there", () => {
    withRepo("tracker: github\n", (dir) => {
      mkdirSync(join(dir, ".git"), { recursive: true });
      mkdirSync(join(dir, "app", "src"), { recursive: true });
      writeFileSync(
        join(dir, "app", "skills-config.yaml"),
        "access:\n  tracker: manual\n",
      );
      spawnSync("git", ["init", "-q"], { cwd: dir });
      assert.equal(seamAnswer(join(dir, "app")), "manual");
      assert.equal(seamAnswer(join(dir, "app", "src")), "manual");
    });
  });

  test("a package config does not hide a root config that halts", () => {
    withRepo("tracker: manual\n", (dir) => {
      spawnSync("git", ["init", "-q"], { cwd: dir });
      mkdirSync(join(dir, "pkg"));
      writeFileSync(join(dir, "pkg", "skills-config.yaml"), "tracker: jira\n");
      assert.equal(seamAnswer(join(dir, "pkg")), "manual");
    });
  });

  for (const shim of [
    "cd() { return 0; }",
    'cd() { echo NOISE; builtin cd "$@"; }',
    "pwd() { echo /nowhere; }",
  ]) {
    test(`a caller's shell does not change the seam's answer: ${shim}`, () => {
      withRepo("access:\n  tracker: read-only\n", (dir) => {
        spawnSync("git", ["init", "-q"], { cwd: dir });
        mkdirSync(join(dir, "src"));
        const r = spawnSync(
          "bash",
          [
            "--noprofile",
            "--norc",
            "-c",
            `${shim}; source "$1"; jsm_resolve_access; printf "%s" "$JSM_ACCESS_MODE"`,
            "_",
            LIB,
          ],
          {
            cwd: join(dir, "src"),
            env: childEnvFor(),
            encoding: "utf8",
            timeout: SPAWN_TIMEOUT_MS,
          },
        );
        assert.equal(r.stdout, "read-only");
      });
    });
  }

  // A broken `pwd` would send the library to the root, past a stricter package config.
  test("a caller's pwd does not hide a package restriction from the library", () => {
    withRepo("access:\n  tracker: full\n", (dir) => {
      spawnSync("git", ["init", "-q"], { cwd: dir });
      mkdirSync(join(dir, "pkg"));
      writeFileSync(
        join(dir, "pkg", "skills-config.yaml"),
        "access:\n  tracker: manual\n",
      );
      const r = spawnSync(
        "bash",
        [
          "--noprofile",
          "--norc",
          "-c",
          'pwd() { echo /nowhere; }; source "$1"; jsm_resolve_access; printf "%s" "$JSM_ACCESS_MODE"',
          "_",
          LIB,
        ],
        {
          cwd: join(dir, "pkg"),
          env: childEnvFor(),
          encoding: "utf8",
          timeout: SPAWN_TIMEOUT_MS,
        },
      );
      assert.equal(r.stdout, "manual");
    });
  });

  test("the reader is told which python an interpreter manager picks", () => {
    const picks = {
      MISE_PYTHON_VERSION: "a",
      MISE_CONFIG_DIR: "b",
      MISE_GLOBAL_CONFIG_FILE: "c",
      ASDF_PYTHON_VERSION: "d",
      MISE_TRUSTED_CONFIG_PATHS: "g",
      PYENV_ROOT: "h",
      XDG_CONFIG_HOME: "e",
      XDG_DATA_HOME: "f",
    };
    const r = spawnSync(
      process.execPath,
      [
        "-e",
        `console.log(JSON.stringify(require(${JSON.stringify(join(SHARED, "defer-mutation.js"))}).CHILD_ENV_AT_LOAD))`,
      ],
      { env: { ...process.env, ...picks }, encoding: "utf8" },
    );
    const child = JSON.parse(r.stdout);
    for (const [name, value] of Object.entries(picks))
      assert.equal(child[name], value, name);
  });

  test("a manual the file declares is not reported as unreadable", () => {
    withRepo("access:\n  tracker: manual\n", (dir) => {
      const r = spawnSync(
        "bash",
        [
          "--noprofile",
          "--norc",
          "-c",
          'source "$1"; jsm_resolve_access; printf "%s|%s" "$JSM_ACCESS_MODE" "$JSM_ACCESS_ERROR"',
          "_",
          LIB,
        ],
        {
          cwd: dir,
          env: childEnvFor(),
          encoding: "utf8",
          timeout: SPAWN_TIMEOUT_MS,
        },
      );
      assert.equal(r.stdout, "manual|");
    });
  });

  test("it is anchored to the repo root, not the caller's cwd", () => {
    // T61-H4. read-config.sh defaults SKILLS_CONFIG_FILE to the RELATIVE
    // `skills-config.yaml`, and this skill documents bare invocations that no
    // wrapper cd's for. Unanchored, the same repo answered `manual` from its root
    // and `full` from a subdirectory.
    withRepo("access:\n  tracker: manual\n", (dir) => {
      mkdirSync(join(dir, "sub"), { recursive: true });
      spawnSync("git", ["init", "-q", "."], { cwd: dir });
      assert.equal(seamAnswer(dir), "manual", "from the repo root");
      assert.equal(
        seamAnswer(join(dir, "sub")),
        "manual",
        "from a subdirectory — a declared restriction must not vanish",
      );
    });
  });

  test("it fails CLOSED when resolve-platform.sh is not beside it", () => {
    // T61-M1. The JS tier fails closed for the identical condition; a partial
    // bundle must not be the one situation that grants everything.
    withRepo("access:\n  tracker: manual\n", (dir) => {
      const lonely = join(dir, "lonely");
      mkdirSync(lonely, { recursive: true });
      const copy = join(lonely, "jira-sprint-lib.sh");
      writeFileSync(copy, readFileSync(LIB, "utf8"));
      assert.equal(seamAnswer(dir, copy), "manual");
    });
  });

  test("an ambient forced tier cannot loosen it", () => {
    withRepo("access:\n  tracker: manual\n", (dir) => {
      assert.equal(
        seamAnswer(dir, LIB, { AGENT_SKILLS_CONFIG_TIER: "python" }),
        "manual",
      );
    });
  });

  test("a refusal populates JSM_ACCESS_ERROR with the resolver's own line", () => {
    // The shell path used to hand the operator `manual` and no reason at all.
    // The first attempt at fixing that grepped for "^\\xe2\\x9d\\x8c" in double
    // quotes — grep does not interpret \\xNN, so it searched for the literal text
    // `xe2x9dx8c`, matched nothing, and the capture was silently inert. Asserting
    // on the CONTENT is what makes that visible; asserting only on the mode would
    // have passed either way.
    withRepo("access: manual\n", (dir) => {
      spawnSync("git", ["init", "-q", "."], { cwd: dir });
      const r = spawnSync(
        "bash",
        [
          "--noprofile",
          "--norc",
          "-c",
          'source "$1"; jsm_resolve_access; printf "%s" "$JSM_ACCESS_ERROR"',
          "_",
          LIB,
        ],
        {
          cwd: dir,
          env: { PATH: process.env.PATH, HOME: process.env.HOME },
          encoding: "utf8",
          timeout: SPAWN_TIMEOUT_MS,
        },
      );
      const err = String(r.stdout || "").trim();
      assert.ok(
        err.length > 0,
        "a refusal with no reason is not a legible refusal",
      );
      assert.match(err, /access/, "the reason must name what was wrong");
    });
  });

  test("an unrestricted repo still answers full", () => {
    withRepo("prd:\n  prdShardedLocation: docs/prd\n", (dir) => {
      assert.equal(seamAnswer(dir), "full");
    });
  });

  test("env may tighten the config answer but never loosen it", () => {
    withRepo("access:\n  tracker: approve\n", (dir) => {
      assert.equal(
        seamAnswer(dir, LIB, { AGENT_SKILLS_ACCESS_TRACKER: "manual" }),
        "manual",
      );
      assert.equal(
        seamAnswer(dir, LIB, { AGENT_SKILLS_ACCESS_TRACKER: "full" }),
        "approve",
      );
    });
  });
});

describe("regressions from the cycle-1 fixes", () => {
  const LIB2 = join(SHARED, "jira-sprint-lib.sh");

  test("the seam works when the lib is sourced by a RELATIVE path", () => {
    // The cycle-1 anchor fix computed $resolver from a relative BASH_SOURCE and
    // then cd'd away from it, so `source` failed and EVERY answer became
    // `manual`. A repo declaring nothing deferred every sprint write — a false
    // restriction, and worse than the bug being fixed. The earlier seam tests
    // could not see it because they passed an absolute path.
    for (const [body, want] of [
      ["prd:\n  prdShardedLocation: docs/prd\n", "full"],
      ["access:\n  tracker: manual\n", "manual"],
    ]) {
      withRepo(body, (dir) => {
        spawnSync("git", ["init", "-q", "."], { cwd: dir });
        mkdirSync(join(dir, "refs"), { recursive: true });
        mkdirSync(join(dir, "sub"), { recursive: true });
        for (const f of [
          "jira-sprint-lib.sh",
          "resolve-platform.sh",
          "read-config.sh",
        ]) {
          writeFileSync(
            join(dir, "refs", f),
            readFileSync(join(SHARED, f), "utf8"),
          );
        }
        const r = spawnSync(
          "bash",
          [
            "--noprofile",
            "--norc",
            "-c",
            'source "../refs/jira-sprint-lib.sh"; jsm_resolve_access; printf "%s" "$JSM_ACCESS_MODE"',
          ],
          {
            cwd: join(dir, "sub"),
            env: childEnvFor(),
            encoding: "utf8",
            timeout: SPAWN_TIMEOUT_MS,
          },
        );
        assert.equal(
          String(r.stdout || "").trim(),
          want,
          `relative source, config ${JSON.stringify(body)}`,
        );
      });
    }
  });

  test("an exported CDPATH cannot turn every answer into `manual`", () => {
    // `cd` consults CDPATH, and on a match it PRINTS the directory to stdout —
    // which, inside `$(...)`, lands in the resolver path. An operator with CDPATH
    // in their dotfiles plus a bare-relative source path got a garbage path,
    // `[ -f ]` false, and `manual` on every write, blamed on the bundle. Same
    // false-restriction class as the cycle-2 regression, through another door.
    for (const [body, want] of [
      ["prd:\n  prdShardedLocation: docs/prd\n", "full"],
      ["access:\n  tracker: manual\n", "manual"],
    ]) {
      withRepo(body, (dir) => {
        spawnSync("git", ["init", "-q", "."], { cwd: dir });
        mkdirSync(join(dir, "refs"), { recursive: true });
        mkdirSync(join(dir, "sub"), { recursive: true });
        mkdirSync(join(dir, "decoy", "refs"), { recursive: true });
        for (const f of [
          "jira-sprint-lib.sh",
          "resolve-platform.sh",
          "read-config.sh",
        ]) {
          writeFileSync(
            join(dir, "refs", f),
            readFileSync(join(SHARED, f), "utf8"),
          );
        }
        const r = spawnSync(
          "bash",
          [
            "--noprofile",
            "--norc",
            "-c",
            // A BARE relative dirname (`refs/...`, not `../refs/...`). CDPATH is
            // consulted only for paths that do not begin with `/`, `./` or
            // `../`, so the `../` form used by the sibling test cannot trigger
            // this hazard at all — the first version of this test asserted
            // nothing for exactly that reason.
            'source "refs/jira-sprint-lib.sh"; jsm_resolve_access; printf "%s" "$JSM_ACCESS_MODE"',
          ],
          {
            cwd: dir,
            env: { ...childEnvFor(), CDPATH: join(dir, "decoy") },
            encoding: "utf8",
            timeout: SPAWN_TIMEOUT_MS,
          },
        );
        assert.equal(
          String(r.stdout || "").trim(),
          want,
          `CDPATH exported, config ${JSON.stringify(body)}`,
        );
      });
    }
  });

  test("a config refusal is PRINTED, not just stored in a variable", () => {
    // Both new writers set JSM_ACCESS_ERROR and returned 0, while the only
    // existing printer was the return-1 path — so the message was written and
    // never shown. Asserting on the variable alone would still pass.
    withRepo("access: manual\n", (dir) => {
      spawnSync("git", ["init", "-q", "."], { cwd: dir });
      const r = spawnSync(
        "bash",
        [
          "--noprofile",
          "--norc",
          "-c",
          'source "$1"; jsm_resolve_access >/dev/null',
          "_",
          LIB2,
        ],
        {
          cwd: dir,
          env: childEnvFor(),
          encoding: "utf8",
          timeout: SPAWN_TIMEOUT_MS,
        },
      );
      assert.match(
        String(r.stderr || ""),
        /access/,
        "the refusal reason must reach stderr, not just a shell variable",
      );
    });
  });

  test("every makeHttp call site is anchored to a repo root", () => {
    // T61-M3's first sweep fixed jira-stage.js and missed six live write paths in
    // the three sync scripts plus scaffold-tracker-workflow. Layer 1 there
    // resolved the config tier against process.cwd(), so a bare `node ...` run
    // from a subdirectory wrote at `full` over a committed restriction. A grep is
    // the honest guard: the defect is "somebody added a call site and forgot".
    // DISCOVERED, not listed. The defect this guards against is "somebody added a
    // call site and forgot the anchor" — a hard-coded list cannot see a call site
    // in a file nobody remembered to add to the list.
    const files = [];
    for (const f of readdirSync(SHARED)) {
      if (f.endsWith(".js")) files.push(join(SHARED, f));
    }
    const skillsDir = join(REPO, "skills");
    for (const skill of readdirSync(skillsDir)) {
      let entries = [];
      try {
        entries = readdirSync(join(skillsDir, skill, "scripts"));
      } catch {
        continue; // no scripts/ dir
      }
      for (const f of entries) {
        if (f.endsWith(".js")) files.push(join(skillsDir, skill, "scripts", f));
      }
    }
    const withCalls = files.filter((f) =>
      readFileSync(f, "utf8").includes("makeHttp("),
    );
    assert.ok(
      withCalls.length >= 5,
      `expected >=5 files with makeHttp calls, found ${withCalls.length}`,
    );
    for (const f of withCalls) {
      const src = readFileSync(f, "utf8");
      // A window after each call, NOT a match to the first `)` — the argument
      // object contains `(typeof fetch !== "undefined" ? ... )`, so a lazy
      // `\\)` terminates inside it and the check reads no arguments at all. It
      // failed on correctly-anchored code the first time for exactly that reason.
      const calls = [];
      let at = src.indexOf("makeHttp(");
      while (at !== -1) {
        const next = src.indexOf("makeHttp(", at + 1);
        // Bounded at the NEXT call, not a fixed window: otherwise a new
        // unanchored call added just before an anchored one borrows its
        // neighbour's `cwd:` and the guard passes on broken code.
        calls.push(
          src.slice(
            Math.max(0, at - 12),
            next === -1 ? at + 600 : Math.min(next, at + 600),
          ),
        );
        at = next;
      }
      assert.ok(calls.length > 0, `no makeHttp call found in ${f}`);
      for (const args of calls) {
        // Not every `makeHttp(` is a call. The DEFINITION in jira-sync.js
        // (`function makeHttp({ … })`) and a no-argument invocation are both
        // exempt — only an argument object on a real call needs the anchor.
        // The widened discovery above surfaced the definition immediately, which
        // is the guard working, not a defect in the source.
        if (/^makeHttp\(\s*\)/.test(args)) continue;
        if (/function\s+makeHttp\(/.test(args)) continue;
        assert.match(
          args,
          /cwd:/,
          `a makeHttp call in ${f} has no cwd — layer 1 would resolve the ` +
            `config tier against process.cwd()`,
        );
      }
    }
  });
});

describe("the refusal is legible and safe", () => {
  test("a refused config names the file and the reason", () => {
    withRepo("access: manual\n", (dir) => {
      const { mode, reason } = dm.readConfiguredAccessTracker({}, dir);
      assert.equal(mode, null);
      assert.ok(reason, "a refusal with no reason is not a legible refusal");
      assert.match(
        reason,
        /skills-config\.yaml/,
        "the reason must name the file",
      );
    });
  });

  test("an unreadable config still resolves — no throw, so read-only CLIs survive", () => {
    withRepo("access:\n  tracker: Manual\n", (dir) => {
      // A typo in the CONFIG tier resolves to the most restrictive mode; only
      // the ENV tier throws. Cycle 4 threw here and took --check, --print-plan
      // and --probe-board down with the write.
      assert.equal(dm.resolveAccessTracker({}, { cwd: dir }), "manual");
    });
  });

  test("the env tier still throws on a typo", () => {
    withRepo("prd:\n  prdShardedLocation: docs/prd\n", (dir) => {
      assert.throws(
        () => dm.resolveAccessTracker({ ACCESS_TRACKER: "FULL" }, { cwd: dir }),
        /not a recognised access mode/,
      );
    });
  });

  test("config and env reduce most-restrictive-wins, in both directions", () => {
    withRepo("access:\n  tracker: approve\n", (dir) => {
      assert.equal(
        dm.resolveAccessTracker(
          { AGENT_SKILLS_ACCESS_TRACKER: "manual" },
          { cwd: dir },
        ),
        "manual",
        "env may tighten what config declared",
      );
      assert.equal(
        dm.resolveAccessTracker(
          { AGENT_SKILLS_ACCESS_TRACKER: "full" },
          { cwd: dir },
        ),
        "approve",
        "env must not loosen what config declared",
      );
    });
  });

  test("a config with no access key is spawn-free and answers full", () => {
    // The false-restriction guard: the overwhelmingly common case must not
    // depend on bash being present, let alone on it succeeding.
    withRepo("prd:\n  prdShardedLocation: docs/prd\n", (dir) => {
      const { mode, reason } = dm.readConfiguredAccessTracker({}, dir);
      assert.equal(mode, null);
      assert.equal(reason, null);
      assert.equal(dm.resolveAccessTracker({}, { cwd: dir }), "full");
    });
  });
});

// ===========================================================================
// Bug 34 — what is not read restricts nothing, and both readers must say so
// ===========================================================================
describe("a restriction nothing reads", () => {
  const inDir = (files, cwd, run) => {
    const dir = mkdtempSync(join(tmpdir(), "access-parity-unread-"));
    try {
      mkdirSync(join(dir, ".git"));
      mkdirSync(join(dir, cwd), { recursive: true });
      for (const [name, body] of Object.entries(files))
        writeFileSync(join(dir, name), body);
      run(join(dir, cwd));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const declared = "access:\n  tracker: read-only\n";
  const cases = [
    ["skills-config.yml", { "skills-config.yml": declared }, "."],
    [
      "a misspelt block",
      { "skills-config.yaml": "acess: {tracker: manual}\n" },
      ".",
    ],
    [
      "a nested key",
      { "skills-config.yaml": "tracker:\n  access: manual\n" },
      ".",
    ],
    ["a flat key", { "skills-config.yaml": "accessTracker: manual\n" }, "."],
  ];
  for (const [name, files, cwd] of cases) {
    test(`${name}: neither reader answers full`, () => {
      inDir(files, cwd, (dir) => {
        assert.equal(shellAnswer(dir, "python"), "manual");
        assert.equal(jsAnswer(dir, "python"), "manual");
      });
    });
  }

  test("a broken link in the config's place: neither reader answers full", () => {
    inDir({}, ".", (dir) => {
      symlinkSync("/nonexistent-b34.yaml", join(dir, "skills-config.yaml"));
      assert.equal(shellAnswer(dir, "python"), "manual");
      assert.equal(jsAnswer(dir, "python"), "manual");
    });
  });

  test("a config above the cwd: both readers take its level", () => {
    inDir({ "skills-config.yaml": declared }, "a/b", (dir) => {
      assert.equal(shellAnswer(dir, "python"), "read-only");
      assert.equal(jsAnswer(dir, "python"), "read-only");
    });
  });

  // Review 2: a config above only tightens, and never halts a package that has its own.
  for (const [name, root, expected] of [
    ["a root that says full", "access:\n  tracker: full\n", "full"],
    ["a root that only says access", "description: Access portal\n", "full"],
    ["a root that restricts", "access:\n  tracker: manual\n", "manual"],
  ]) {
    test(`${name}, beside a package config: both read ${expected}`, () => {
      inDir({ "skills-config.yaml": root }, "pkg", (dir) => {
        writeFileSync(join(dir, "skills-config.yaml"), "tracker: jira\n");
        assert.equal(shellAnswer(dir, "python"), expected);
        assert.equal(jsAnswer(dir, "python"), expected);
      });
    });
  }

  test("a relative SKILLS_CONFIG_FILE is the one file, beside a package config", () => {
    inDir({ "s.yaml": "tracker: jira\n" }, "pkg", (dir) => {
      writeFileSync(join(dir, "skills-config.yaml"), "tracker: jira\n");
      const from = process.cwd();
      try {
        process.chdir(dir);
        const env = { ...childEnvFor("python"), SKILLS_CONFIG_FILE: "s.yaml" };
        assert.equal(
          dm.resolveAccessTracker(env, { cwd: dirname(dir) }),
          "full",
        );
      } finally {
        process.chdir(from);
      }
    });
  });

  test("PYTHONUSERBASE reaches the JavaScript gate's reader", () => {
    const base = mkdtempSync(join(tmpdir(), "access-parity-userbase-"));
    try {
      const on = spawnSync(
        "python3",
        ["-c", "import site; print(site.ENABLE_USER_SITE)"],
        { encoding: "utf8" },
      );
      if (on.stdout.trim() !== "True") return; // a venv has no user site
      const site = spawnSync(
        "python3",
        ["-c", "import site; print(site.getusersitepackages())"],
        { encoding: "utf8", env: { ...process.env, PYTHONUSERBASE: base } },
      ).stdout.trim();
      mkdirSync(site, { recursive: true });
      const ran = join(base, "ran");
      writeFileSync(
        join(site, "usercustomize.py"),
        `open(${JSON.stringify(ran)}, "w").close()\n`,
      );
      inDir({ "skills-config.yaml": declared }, ".", (dir) => {
        // A fresh process: the child environment is taken when the module loads.
        spawnSync(
          process.execPath,
          [
            "-e",
            `require(${JSON.stringify(join(SHARED, "defer-mutation.js"))}).resolveAccessTracker()`,
          ],
          { cwd: dir, env: { ...process.env, PYTHONUSERBASE: base } },
        );
        assert.ok(existsSync(ran), "the reader did not use PYTHONUSERBASE");
      });
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  test("a config above the cwd that declares no access restricts nothing", () => {
    inDir({ "skills-config.yaml": "tracker: github\n" }, "a", (dir) => {
      assert.equal(shellAnswer(dir, "python"), "full");
      assert.equal(jsAnswer(dir, "python"), "full");
    });
  });

  // Bug 34, first security review: every case here answered `full` from one reader.
  const halts = [
    ["tracker: manual", "tracker: manual\n"],
    ["a mapping on tracker:", "tracker: {mode: manual}\n"],
    ["a block on tracker:", "tracker:\n  mode: manual\n"],
    ["a list on tracker:", "tracker: [manual]\n"],
    ["a second key in the block", "tracker:\n  workflowFile: w\n  mode: m\n"],
    ["an indented document", "  tracker: manual\n"],
    ["Tracker:", "Tracker: jira\n"],
    ["acccess:", "acccess:\n  tracker: manual\n"],
    ["acsess:", "acsess:\n  tracker: manual\n"],
    ["jira_tracker_access:", "jira_tracker_access: manual\n"],
    [
      "a verbatim binary tag",
      "!<tag:yaml.org,2002:binary> YWNjZXNz:\n  tracker: manual\n",
    ],
    ["a comment ended by U+0085", '# x\u0085"a\\x63cess": {tracker: manual}\n'],
  ];
  for (const [name, body] of halts) {
    test(`${name}: neither reader answers full`, () => {
      inDir({ "skills-config.yaml": body }, ".", (dir) => {
        assert.equal(shellAnswer(dir, "python"), "manual");
        assert.equal(jsAnswer(dir, "python"), "manual");
      });
    });
  }

  // The CLIs pass the repository root and the shell reads the directory it runs in.
  test("a config below the root passed as cwd restricts the run", () => {
    inDir({}, "app/src", (dir) => {
      const app = dirname(dir);
      const root = dirname(app);
      writeFileSync(join(app, "skills-config.yaml"), declared);
      const from = process.cwd();
      try {
        process.chdir(dir);
        const env = { ...childEnvFor("python") };
        assert.equal(dm.resolveAccessTracker(env, { cwd: root }), "read-only");
        // A deeper config that declares nothing does not hide the one above it.
        writeFileSync(join(dir, "skills-config.yaml"), "tracker: jira\n");
        assert.equal(dm.resolveAccessTracker(env, { cwd: root }), "read-only");
      } finally {
        process.chdir(from);
      }
    });
  });
});

// ===========================================================================
// The probe itself — a failed measurement must not read as a measurement
// ===========================================================================

// This suite's answers are DERIVED at run time from a spawned bash. That makes
// the spawn part of the instrument, and an instrument that reports a plausible
// value when it fails is worse than one that reports nothing: every assertion
// downstream inherits the lie. The tests below guard the instrument rather than
// the resolver.
describe("the probe cannot fabricate an answer", () => {
  test("a probe that never completes throws instead of reading as a refusal", () => {
    // A 1ms budget guarantees the child is killed rather than finishing — the
    // same shape as the real failure, which was a 20s budget losing to ~5s
    // probes under parallel load. Before the fix this returned REFUSAL_AS and
    // the caller compared it to the JS answer as though bash had spoken.
    withRepo("access:\n  tracker: read-only\n", (dir) => {
      assert.throws(
        () => shellAnswer(dir, "awk", { timeoutMs: 1, retries: 0 }),
        (err) => {
          assert.match(err.message, /never ran/);
          assert.match(err.message, /NOT a refusal/);
          return true;
        },
        "a killed probe must not be reported as a mode",
      );
    });
  });

  test("the same probe, given time, does answer — so the guard is not vacuous", () => {
    // Without this the test above passes on a box where bash is missing entirely,
    // proving only that something went wrong rather than that the timeout is what
    // went wrong.
    withRepo("access:\n  tracker: read-only\n", (dir) => {
      assert.equal(shellAnswer(dir, "python"), "read-only");
    });
  });

  // -- bug.5: the same rule, on the JS side ---------------------------------
  //
  // Everything above proves it of shellAnswer. The JS probe went unexamined and
  // had the identical defect, with one extra twist that made it harder to see:
  // the shell probe FAILS (non-zero, no stdout) when it is killed, while the JS
  // reader SUCCEEDS — it fail-closes to `manual`, warns, and returns normally.
  // So there was no error for the caller to notice, only a plausible value.

  /**
   * Read the config tier directly, with an explicit probe budget.
   *
   * The budget travels in the env snapshot, not process.env — the reader
   * honours this knob only from a caller (see accessProbeTimeoutMs), which is
   * what keeps a repo-local .env out of the access reader. An earlier version of
   * these tests set process.env and would have silently stopped forcing anything
   * the moment that rule was enforced.
   */
  function readTier(dir, { timeoutMs, tier } = {}) {
    const env = {};
    if (timeoutMs !== undefined)
      env.AGENT_SKILLS_ACCESS_PROBE_TIMEOUT_MS = String(timeoutMs);
    if (tier) env.AGENT_SKILLS_CONFIG_TIER = tier;
    const seen = [];
    const answer = dm.resolveAccessTracker(env, {
      cwd: dir,
      onDiagnostic: (d) => seen.push(d),
    });
    return { answer, seen };
  }

  test("a JS probe that never completes throws instead of reading as `manual`", () => {
    // THE MUTATION PROOF for bug.5. A 1ms budget guarantees the reader's child
    // is killed. The reader then does the correct production thing and returns
    // `manual` — and before the fix jsAnswer handed that straight back, so the
    // corpus compared it against the shell tier's `read-only` and reported a
    // divergence. Revert either half of the fix (the `kind: "never-ran"`
    // classification in defer-mutation.js, or the retry/throw here) and this
    // test goes red with `manual` instead of throwing.
    withRepo("access:\n  tracker: read-only\n", (dir) => {
      assert.throws(
        () => jsAnswer(dir, "awk", { timeoutMs: 1, retries: 0 }),
        (err) => {
          assert.match(err.message, /never ran/);
          assert.match(err.message, /NOT a refusal/);
          return true;
        },
        "a killed JS probe must not be reported as a mode",
      );
    });
  });

  test("the same JS probe, given time, does answer — so the guard is not vacuous", () => {
    // The control. Without it the test above would pass on a box where the
    // reader is broken for some entirely different reason.
    withRepo("access:\n  tracker: read-only\n", (dir) => {
      assert.equal(jsAnswer(dir, "python"), "read-only");
    });
  });

  test("a probe that never ran is not memoised as a property of the file", () => {
    // The memo is keyed on [cwd, file, tier], so caching a timeout stored "the
    // box was busy" under the path and made the fail-closed `manual` sticky for
    // the rest of the process — and made the retry above pointless, because the
    // retry would have been served from the cache without re-spawning. The same
    // directory must still answer correctly once there is time to read it.
    withRepo("access:\n  tracker: read-only\n", (dir) => {
      // Matched, not bare: an unmatched assert.throws here would be satisfied by
      // ANY exception, so a future refactor that threw a TypeError on the way in
      // would leave the real assertion below testing nothing.
      assert.throws(
        () => jsAnswer(dir, "python", { timeoutMs: 1, retries: 0 }),
        /never ran/,
      );
      assert.equal(
        jsAnswer(dir, "python"),
        "read-only",
        "the timed-out probe poisoned the memo for this path",
      );
    });
  });

  test("the diagnostic fires on every failure, not once per process", () => {
    // warnOnce deduplicates the stderr warning per reason, which is right for an
    // operator and fatal for a retry loop: the second failure of a retry would
    // report nothing and the loop would read it as success. onDiagnostic
    // deliberately sits outside that cache.
    withRepo("access:\n  tracker: read-only\n", (dir) => {
      const seen = [];
      for (let i = 0; i < 2; i++) {
        seen.push(...readTier(dir, { timeoutMs: 1, tier: "awk" }).seen);
      }
      assert.equal(seen.length, 2, "the second failure was swallowed");
      for (const d of seen) assert.equal(d.kind, "never-ran");
    });
  });

  test("a genuine refusal is NOT reported as an infrastructure failure", () => {
    // The other direction, and the one that matters for not crying wolf: a
    // resolver that ran and refused must stay `manual`, must not throw, and must
    // not be retried. Classifying everything as "never-ran" would pass the test
    // above while making the suite unable to see a real refusal.
    //
    // Runs on the SHARED budget and retries a probe that never ran. Without that
    // this test was itself flaky under the very load it is about: a killed probe
    // yields kind "never-ran", and a test whose subject is "do not report
    // contention as data" would have reported contention as a broken classifier.
    withRepo("access:\n  tracker: not-a-mode\n", (dir) => {
      let result;
      for (let attempt = 0; attempt <= SPAWN_RETRIES; attempt++) {
        result = readTier(dir, { timeoutMs: SPAWN_TIMEOUT_MS });
        if (!result.seen.some((d) => d.kind === "never-ran")) break;
      }
      assert.ok(
        !result.seen.some((d) => d.kind === "never-ran"),
        `the probe never ran in ${SPAWN_RETRIES + 1} attempt(s) — contention, ` +
          `not a classifier failure; raise PARITY_SPAWN_TIMEOUT_MS`,
      );
      assert.equal(result.answer, REFUSAL_AS, "a refusal still fails closed");
      assert.equal(result.seen.length, 1);
      assert.equal(
        result.seen[0].kind,
        "refused",
        "a resolver that ran and refused is data, not contention",
      );
    });
  });

  test("an out-of-range probe budget falls back rather than throwing", () => {
    // `/^\d+$/` alone accepts a 400-digit string, Number() makes it Infinity,
    // and spawnSync({timeout: Infinity}) THROWS ERR_OUT_OF_RANGE — which would
    // break readConfiguredAccessTracker's NEVER-THROWS contract from a config
    // tier that is only supposed to return values. A merely huge finite value is
    // just as wrong in a quieter way: it does not lengthen the budget, it
    // removes it, so a hung resolver hangs the pipeline with nothing to stop it.
    withRepo("access:\n  tracker: read-only\n", (dir) => {
      for (const bad of ["9".repeat(400), "99999999999999", "0"]) {
        const { answer, seen } = readTier(dir, { timeoutMs: bad });
        assert.equal(
          answer,
          "read-only",
          `budget "${bad.slice(0, 12)}…" should fall back to the default`,
        );
        assert.equal(seen.length, 0, "the default budget read the file fine");
      }
    });
  });

  test("every excluded tier carries the answer that excluded it", () => {
    // The accounting assertNotVacuous relies on. A tier may be dropped only
    // because a probe RAN and said something other than `read-only` — on a host
    // that cannot honour the tier, the resolver exits 0 with `full`.
    assert.equal(
      TIERS.length + EXCLUDED.size,
      ALL_TIERS.length,
      "every tier is either covered or explained",
    );
    for (const [tier, answer] of EXCLUDED) {
      assert.notEqual(
        answer,
        "read-only",
        `${tier} was excluded despite answering read-only`,
      );
      assert.ok(
        MODE_RANK[answer] !== undefined,
        `${tier} was excluded on "${answer}", which is not a mode any reader ` +
          `produces — the probe did not run`,
      );
    }
  });
});
