"use strict";
/**
 * Offline guard for scripts/remote-test/run.sh (task.295).
 *
 * `ssh` and `rsync` are stubs first on PATH, so nothing touches the network. Behaviour is asserted
 * from the stubs' call log and the runner's exit status, never from the runner's source text.
 *
 *   1. A --run name that is not a plain script name exits 2 before any ssh.
 *   2. An unreachable server exits non-zero, names TEST_LOCAL=1, and never runs locally.
 *   3. TEST_LOCAL=1 never calls ssh, and exits with the local script's status.
 *   4. The runner's exit status equals the remote run's, for 0, 1 and 124.
 *   5. A stale file in a synced tree is not skipped by the sync (the rsync call carries --delete
 *      and an exclude list, never --files-from).
 *
 * Run: node --test tests/test-remote-runner.test.js
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("node:assert/strict");
const test = require("node:test");
const { spawn, spawnSync } = require("child_process");
const { pathToFileURL } = require("node:url");

// The spawn timeout is the shared budget, never a literal chosen against an idle machine
// (tests/test-harness-concurrency.test.js fails on a hardcoded `timeout:` figure).
let budget;
let loadSensitive;
test.before(async () => {
  const spawnBudgetModule = await import(
    pathToFileURL(
      path.join(__dirname, "..", "shared", "resources", "spawn-budget.mjs"),
    ).href
  );
  loadSensitive = spawnBudgetModule.loadSensitive;
  budget = spawnBudgetModule.spawnBudget("TEST_REMOTE_RUNNER");
});

const REPO_ROOT = path.resolve(__dirname, "..");
const RUNNER = path.join(REPO_ROOT, "scripts", "remote-test", "run.sh");

/** A stub dir on PATH: ssh and rsync log their argv; ssh's status is steered by environment. */
function makeStubs(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const log = path.join(dir, "calls.log");
  fs.writeFileSync(log, "");
  // ssh: probe fails when STUB_PROBE_FAIL=1; the container run returns STUB_RUN_STATUS.
  fs.writeFileSync(
    path.join(dir, "ssh"),
    `#!/usr/bin/env bash
printf 'ssh %s\\n' "$*" >>"${log}"
case "$*" in
  *"bash -s -- take "*) cat >/dev/null; printf '%s' "\${STUB_LOCK_OUT:-}"; exit "\${STUB_LOCK_STATUS:-0}" ;;
  *"bash -s -- release "*) cat >/dev/null; exit "\${STUB_RELEASE_STATUS:-0}" ;;
  *"bash -s -- unlock "*) cat >/dev/null; printf '%s' "\${STUB_UNLOCK_OUT:-}"; exit "\${STUB_UNLOCK_STATUS:-0}" ;;
  *"bash -s -- prune "*) cat >/dev/null; exit "\${STUB_PRUNE_STATUS:-0}" ;;
  *"bash -s -- describe "*) cat >/dev/null; printf '%s' "\${STUB_DESCRIBE_OUT:-}"; exit "\${STUB_DESCRIBE_STATUS:-30}" ;;
  *"bash -s -- reclaim "*) cat >/dev/null; exit "\${STUB_RECLAIM_STATUS:-0}" ;;
  *"bash -s"*) cat >"${dir}/reap.sh"; exit 0 ;;
  *"docker ps -a"*)
    [ "\${STUB_CHECK_FAIL:-}" = "1" ] && exit 255
    # STUB_CHECK_LATE: the check answers, 15 s from now. One process, so the bound's kill ends it.
    [ "\${STUB_CHECK_LATE:-}" != 1 ] || exec "${process.execPath}" -e 'setTimeout(() => {}, 15000)'
    # STUB_CHECK_SEQ: "ok" or "late" per check, the last one repeating.
    if [ -n "\${STUB_CHECK_SEQ:-}" ]; then
      n=$(cat "${dir}/check.n" 2>/dev/null || echo 0); echo $((n + 1)) >"${dir}/check.n"
      read -r -a checks <<<"$STUB_CHECK_SEQ"
      [ "\${checks[$n]:-\${checks[\${#checks[@]} - 1]}}" != late ] || exec "${process.execPath}" -e 'setTimeout(() => {}, 15000)'
    fi
    [ -n "\${STUB_CONTAINER:-}" ] && echo "\${STUB_CONTAINER}"
    # STUB_CONTAINER_LATE: nothing at the first ask, this id from the second.
    if [ -n "\${STUB_CONTAINER_LATE:-}" ]; then
      [ -e "${dir}/asked" ] && echo "\${STUB_CONTAINER_LATE}"; : >"${dir}/asked"
    fi
    exit 0 ;;
  *"touch "*"docker image inspect"*) [ "\${STUB_TOUCH_FAIL:-}" = "1" ] && exit 1; exit 0 ;;
  *"docker version"*) [ "\${STUB_PROBE_FAIL:-}" = "1" ] && exit 255; exit 0 ;;
  *"/proc/loadavg"*)
    [ "\${STUB_LOAD_FAIL:-}" = "1" ] && exit 255
    # STUB_LOAD_SEQ: one value per call, the last one repeating. Otherwise STUB_LOAD.
    load="\${STUB_LOAD:-0.10}"
    if [ -n "\${STUB_LOAD_SEQ:-}" ]; then
      n=$(cat "${dir}/load.n" 2>/dev/null || echo 0); echo $((n + 1)) >"${dir}/load.n"
      read -r -a seq <<<"$STUB_LOAD_SEQ"; load="\${seq[$n]:-\${seq[\${#seq[@]} - 1]}}"
    fi
    # "late": this read answers, 15 s from now. One process, so that the bound's kill ends it.
    [ "$load" != late ] || exec "${process.execPath}" -e 'setTimeout(() => console.log("9.90 8"), 15000)'
    # "hung-list": the load line arrives, then the container list takes 15 s.
    if [ "$load" = hung-list ]; then
      echo "9.50 8"; exec "${process.execPath}" -e 'setTimeout(() => console.log("  late-container Up"), 15000)'
    fi
    printf '%s %s\\n  other-container Up 2 hours\\n' "$load" "\${STUB_NPROC:-8}"; exit 0 ;;
  *remote-run.sh*)
    # STUB_SIGINT=1 sends Ctrl-C to the runner (this stub's grandparent: runner -> timeout -> ssh).
    if [ "\${STUB_SIGINT:-}" = "1" ]; then kill -INT "$(ps -o ppid= -p "$PPID" | tr -d ' ')"; sleep 1; fi
    exit "\${STUB_RUN_STATUS:-0}" ;;
esac
exit 0
`,
  );
  fs.writeFileSync(
    path.join(dir, "rsync"),
    `#!/usr/bin/env bash\nprintf 'rsync %s\\n' "$*" >>"${log}"\nexit 0\n`,
  );
  // npm stub for TEST_LOCAL=1: logs the call, exits with STUB_NPM_STATUS.
  fs.writeFileSync(
    path.join(dir, "npm"),
    `#!/usr/bin/env bash\nprintf 'npm %s\\n' "$*" >>"${log}"\nexit "\${STUB_NPM_STATUS:-0}"\n`,
  );
  for (const f of ["ssh", "rsync", "npm"])
    fs.chmodSync(path.join(dir, f), 0o755);
  return { dir, log };
}

/**
 * The environment a runner spawn starts from: this process's, without TEST_LOCAL and without any
 * TEST_REMOTE_ setting. The runner reads TEST_LOCAL to skip ssh, so a TEST_LOCAL=1 npm run
 * test:remote leaked it into every spawn below and failed the tests that expect the ssh path
 * (14 of 19). The caller's TEST_REMOTE_ settings (a higher TEST_REMOTE_MAX_LOAD, after an exit 75)
 * likewise replace the defaults under test. A test that wants one passes it in `env`.
 */
function baseEnv() {
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => name !== "TEST_LOCAL" && !name.startsWith("TEST_REMOTE_"),
    ),
  );
}

function run(t, args, env = {}) {
  const stubs = makeStubs(t);
  const res = spawnSync("bash", [RUNNER, ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    env: { ...baseEnv(), PATH: `${stubs.dir}:${process.env.PATH}`, ...env },
  });
  const calls = fs.readFileSync(stubs.log, "utf8").split("\n").filter(Boolean);
  return { ...res, calls, stubDir: stubs.dir };
}

/** A throwaway git repo holding a copy of the runner, so branch names can be varied. */
function makeRepo(t) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-repo-"));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  for (const dir of ["remote-test", "lib"])
    fs.cpSync(
      path.join(REPO_ROOT, "scripts", dir),
      path.join(repo, "scripts", dir),
      { recursive: true },
    );
  const git = (...a) =>
    spawnSync(
      "git",
      [
        "-c",
        "user.email=t@t",
        "-c",
        "user.name=t",
        "-c",
        "commit.gpgsign=false",
        ...a,
      ],
      { maxBuffer: 256 * 1024 * 1024, cwd: repo, encoding: "utf8" },
    );
  git("init", "-q", "-b", "main");
  git("add", "-A");
  git("commit", "-q", "-m", "init");
  return { repo, git };
}

/** The container name (= run directory) the run call used, from the stubbed ssh log. */
function runName(t, repo, env = {}) {
  const stubs = makeStubs(t);
  const res = spawnSync(
    "bash",
    [path.join(repo, "scripts/remote-test/run.sh")],
    {
      cwd: repo,
      encoding: "utf8",
      env: { ...baseEnv(), PATH: `${stubs.dir}:${process.env.PATH}`, ...env },
    },
  );
  const calls = fs.readFileSync(stubs.log, "utf8").split("\n").filter(Boolean);
  const runCall = calls.find((c) => c.includes("remote-run.sh"));
  const m = runCall && runCall.match(/remote-run\.sh (\S+)/);
  assert.ok(m, `no named run call; status ${res.status}: ${res.stderr}`);
  return m[1];
}

test("a --run name with shell metacharacters exits 2 before any ssh", (t) => {
  for (const bad of ["x;y", "", "a b", "$(id)", "-x", "a`b`"]) {
    const r = run(t, ["--run", bad]);
    assert.equal(
      r.status,
      2,
      `--run '${bad}' must exit 2, got ${r.status}: ${r.stderr}`,
    );
    assert.deepEqual(r.calls, [], `--run '${bad}' must not reach ssh or rsync`);
  }
});

test("an unknown argument and a bad host exit 2 before any ssh", (t) => {
  for (const args of [
    ["--nope"],
    ["--host", "-oProxyCommand=x"],
    ["--host", "a;b"],
    ["--timeout-min", "x"],
  ]) {
    const r = run(t, args);
    assert.equal(r.status, 2, `${args.join(" ")} must exit 2, got ${r.status}`);
    assert.deepEqual(r.calls, []);
  }
});

test("--host and --timeout-min with no value exit 2 instead of hanging", (t) => {
  for (const args of [
    ["--host"],
    ["--timeout-min"],
    ["--run", "x", "--host"],
  ]) {
    const stubs = makeStubs(t);
    // A hang ends in SIGTERM at the budget: status null, signal set, so it cannot pass as a refusal.
    const r = spawnSync("bash", [RUNNER, ...args], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      timeout: budget.timeoutMs,
      env: { ...baseEnv(), PATH: `${stubs.dir}:${process.env.PATH}` },
    });
    assert.equal(
      r.status,
      2,
      `${args.join(" ")} must exit 2, got ${r.status} (signal ${r.signal})`,
    );
    assert.deepEqual(
      fs.readFileSync(stubs.log, "utf8").split("\n").filter(Boolean),
      [],
    );
  }
});

test("an unreachable server fails loudly, names TEST_LOCAL=1 and does not run locally", (t) => {
  const r = run(t, [], { STUB_PROBE_FAIL: "1" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /TEST_LOCAL=1/);
  assert.match(r.stderr, /unreachable/);
  assert.equal(
    r.calls.filter((c) => c.startsWith("npm ")).length,
    0,
    "an unreachable server must never fall back to a local npm run",
  );
  assert.equal(
    r.calls.filter((c) => c.startsWith("rsync")).length,
    0,
    "no sync after a failed probe",
  );
});

test("no TEST_REMOTE_ setting of the caller's reaches a runner spawn", (t) => {
  const names = [
    "TEST_REMOTE_MAX_LOAD",
    "TEST_REMOTE_LOAD_WAIT_MIN",
    "TEST_REMOTE_HEARTBEAT_S",
    "TEST_REMOTE_HOST",
  ];
  const prior = names.map((n) => [n, process.env[n]]);
  t.after(() => {
    for (const [n, v] of prior) {
      if (v === undefined) delete process.env[n];
      else process.env[n] = v;
    }
  });
  for (const n of names) process.env[n] = "1";
  assert.deepEqual(
    Object.keys(baseEnv()).filter((n) => n.startsWith("TEST_REMOTE_")),
    [],
  );
});

test("a TEST_LOCAL set in the caller's environment does not reach the runner", (t) => {
  // npm run test:remote with TEST_LOCAL=1 put it in this process's env; a spawn that copied
  // process.env then ran the local path and skipped ssh. Set it here so a plain run proves it.
  const had = Object.prototype.hasOwnProperty.call(process.env, "TEST_LOCAL");
  const prior = process.env.TEST_LOCAL;
  process.env.TEST_LOCAL = "1";
  t.after(() => {
    if (had) process.env.TEST_LOCAL = prior;
    else delete process.env.TEST_LOCAL;
  });
  const r = run(t, ["--run", "a"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(
    r.calls.filter((c) => c.startsWith("npm ")).length,
    0,
    "TEST_LOCAL leaked from the caller: the runner took the local path",
  );
  assert.ok(
    r.calls.some((c) => c.startsWith("ssh")),
    "the runner must take the ssh path",
  );
});

test("TEST_LOCAL=1 never calls ssh, runs each script, and stops at the first failure", (t) => {
  const ok = run(t, ["--run", "a", "--run", "b"], { TEST_LOCAL: "1" });
  assert.equal(ok.status, 0);
  assert.deepEqual(
    ok.calls.filter((c) => c.startsWith("npm ")),
    ["npm run a", "npm run b"],
  );
  assert.equal(ok.calls.filter((c) => c.startsWith("ssh")).length, 0);

  const red = run(t, ["--run", "a", "--run", "b"], {
    TEST_LOCAL: "1",
    STUB_NPM_STATUS: "3",
  });
  assert.equal(
    red.status,
    3,
    "local run exits with the failing script's status",
  );
  assert.deepEqual(
    red.calls.filter((c) => c.startsWith("npm ")),
    ["npm run a"],
    "the second script must not run after the first fails",
  );
});

test("the runner's exit status equals the remote run's status", (t) => {
  for (const status of [0, 1, 124]) {
    const r = run(t, ["--run", "ci:fast"], { STUB_RUN_STATUS: String(status) });
    assert.equal(
      r.status,
      status,
      `remote status ${status} must be the runner's status, got ${r.status}`,
    );
    assert.ok(
      r.calls.some((c) => c.includes("remote-run.sh") && c.includes("ci:fast")),
      "the container run must have been attempted with the requested script",
    );
  }
});

test("the default target is ci:fast", (t) => {
  const r = run(t, []);
  assert.equal(r.status, 0);
  const runCall = r.calls.find((c) => c.includes("remote-run.sh"));
  assert.ok(runCall, "a container run call is expected");
  assert.match(runCall, /remote-run\.sh agent-skills-test-\S+ .* ci:fast$/);
});

test("the default limit fits the scripts: 30m for ci:fast, 75m when ci is asked for (obs #214)", (t) => {
  const limitOf = (args, env) => {
    const r = run(t, args, env);
    assert.equal(r.status, 0, r.stderr);
    const runCall = r.calls.find((c) => c.includes("remote-run.sh"));
    assert.ok(runCall, "a container run call is expected");
    return runCall.match(/remote-run\.sh \S+ \S+ (\d+) /)[1];
  };
  assert.equal(limitOf([]), "30");
  assert.equal(limitOf(["--run", "eval:all"]), "30");
  assert.equal(limitOf(["--run", "ci"]), "75");
  assert.equal(limitOf(["--run", "lint", "--run", "ci"]), "75");
  // An explicit limit, by flag or environment, always wins over the per-script default.
  assert.equal(limitOf(["--run", "ci", "--timeout-min", "20"]), "20");
  assert.equal(
    limitOf(["--run", "ci"], { TEST_REMOTE_TIMEOUT_MIN: "45" }),
    "45",
  );
});

// What remote-run.sh then does with these (docker's flags, the limit inside the container) is held
// below, where the script runs for real against a fake docker.
test("the run call hands remote-run.sh the name, the image, the limit and the heartbeat", (t) => {
  const r = run(t, ["--timeout-min", "20"]);
  const runCall = r.calls.find((c) => c.includes("remote-run.sh"));
  assert.match(runCall, /-o ServerAliveInterval=15 -o ServerAliveCountMax=4 /);
  assert.match(
    runCall,
    /bash scripts\/remote-test\/remote-run\.sh agent-skills-test-\S+ agent-skills-test:[0-9a-f]{12} 20 120 ci:fast$/,
  );
});

test("a run that hits the limit kills the named container; an ordinary failure does not", (t) => {
  const timedOut = run(t, [], { STUB_RUN_STATUS: "124" });
  assert.equal(timedOut.status, 124);
  const name = timedOut.calls
    .find((c) => c.includes("remote-run.sh"))
    .match(/remote-run\.sh (\S+)/)[1];
  assert.ok(
    timedOut.calls.some((c) => c.includes(`docker kill ${name}`)),
    `a timed-out run must docker kill ${name}; calls: ${timedOut.calls.join(" | ")}`,
  );
  const failed = run(t, [], { STUB_RUN_STATUS: "1" });
  assert.equal(failed.status, 1);
  assert.ok(
    !failed.calls.some((c) => c.includes("docker kill")),
    "an ordinary failure must not kill anything",
  );
});

test("branch names that differ get different run directories, and detached HEADs key on the commit", (t) => {
  const { repo, git } = makeRepo(t);
  const names = new Map();
  for (const b of ["feature/foo", "feature-foo", "Feature/Foo"]) {
    git("checkout", "-q", "-B", b);
    names.set(b, runName(t, repo));
  }
  assert.equal(new Set(names.values()).size, 3, `collision: ${[...names]}`);
  // The same branch twice must keep one directory, or nothing is ever reused.
  git("checkout", "-q", "-B", "feature/foo");
  assert.equal(runName(t, repo), names.get("feature/foo"));
  git("checkout", "-q", "--detach");
  const first = runName(t, repo);
  assert.match(first, /^agent-skills-test-detached-/);
  git("commit", "-q", "--allow-empty", "-m", "second");
  assert.notEqual(
    runName(t, repo),
    first,
    "two detached commits must not share a directory",
  );
});

test("--timeout-min accepts a leading zero and refuses an absurd length", (t) => {
  const ok = run(t, ["--timeout-min", "08"]);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(
    ok.calls.find((c) => c.includes("remote-run.sh")),
    /remote-run\.sh \S+ \S+ 8 /,
  );
  const long = run(t, ["--timeout-min", "99999999999999999999"]);
  assert.equal(long.status, 2);
  assert.deepEqual(long.calls, []);
});

test("--reap removes a stale directory but skips one with a running container", (t) => {
  const r = run(t, ["--reap", "3"]);
  assert.equal(r.status, 0, r.stderr);
  const script = path.join(r.stubDir, "reap.sh");
  assert.ok(fs.existsSync(script), "the reap script is sent to ssh on stdin");
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-home-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const old = new Date(Date.now() - 40 * 86400 * 1000);
  for (const d of ["agent-skills-test-stale", "agent-skills-test-busy"]) {
    fs.mkdirSync(path.join(home, d));
    fs.utimesSync(path.join(home, d), old, old);
  }
  fs.mkdirSync(path.join(home, "agent-skills-test-fresh"));
  fs.mkdirSync(path.join(home, "unrelated-old"));
  fs.utimesSync(path.join(home, "unrelated-old"), old, old);
  fs.writeFileSync(
    path.join(r.stubDir, "docker"),
    "#!/usr/bin/env bash\necho agent-skills-test-busy\n",
    { mode: 0o755 },
  );
  const res = spawnSync("bash", [script, "3"], {
    encoding: "utf8",
    env: {
      ...process.env,
      HOME: home,
      PATH: `${r.stubDir}:${process.env.PATH}`,
    },
  });
  assert.equal(res.status, 0, res.stderr);
  const left = fs.readdirSync(home).sort();
  assert.deepEqual(left, [
    "agent-skills-test-busy",
    "agent-skills-test-fresh",
    "unrelated-old",
  ]);
});

test("the exclude list drops a root-level ignored directory and keeps a tracked fixture of the same name deeper down", (t) => {
  // An unanchored `.claude/state/` in rsync's exclude list matches at ANY depth, so it also dropped
  // the git-tracked eval fixture evals/**/replay/.claude/state/ from the synced tree, and the
  // 01-create-branch replay went red on the server only. Behaviour is asserted with the real rsync
  // (a list-only dry run) against the exclude file the runner wrote, not from the file's text.
  const { repo, git } = makeRepo(t);
  const write = (rel, body) => {
    const p = path.join(repo, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, body);
  };
  write(".gitignore", ".claude/state/\n");
  write("evals/x/replay/.claude/state/lock", "fixture\n");
  git("add", "-A");
  git("add", "-f", "evals/x/replay/.claude/state/lock");
  git("commit", "-q", "-m", "fixture");
  write(".claude/state/scratch", "ignored\n");

  const stubs = makeStubs(t);
  const kept = path.join(stubs.dir, "exclude-copy");
  // The runner deletes its exclude file on exit; the stub keeps a copy of it.
  fs.writeFileSync(
    path.join(stubs.dir, "rsync"),
    `#!/usr/bin/env bash
printf 'rsync %s\\n' "$*" >>"${stubs.log}"
for a in "$@"; do case "$a" in --exclude-from=*) cp "\${a#--exclude-from=}" "${kept}" ;; esac; done
exit 0
`,
    { mode: 0o755 },
  );
  spawnSync("bash", [path.join(repo, "scripts/remote-test/run.sh")], {
    cwd: repo,
    encoding: "utf8",
    env: { ...baseEnv(), PATH: `${stubs.dir}:${process.env.PATH}` },
  });
  assert.ok(fs.existsSync(kept), "the runner must hand rsync an exclude file");

  const real = spawnSync(
    "rsync",
    [
      "-an",
      "--list-only",
      `--exclude-from=${kept}`,
      `${repo}/`,
      "/nonexistent/",
    ],
    { encoding: "utf8" },
  );
  assert.equal(real.status, 0, real.stderr);
  assert.match(
    real.stdout,
    /evals\/x\/replay\/\.claude\/state\/lock/,
    "the tracked fixture must travel",
  );
  assert.doesNotMatch(
    real.stdout,
    / \.claude\/state\/scratch/,
    "the root-level ignored directory must not travel",
  );
});

test("a failed git ls-files stops the run before any rsync, names the cause, and releases the lock (task.365)", (t) => {
  // An empty exclude list is a valid answer; a failed command is not. Without the stop, the sync would
  // run with no excludes and copy every ignored file to the shared server. The check lives in
  // scripts/lib/sync-worktree.sh (task.363) and the runner ends on it; this holds the runner's side:
  // the exit status, that rsync never ran, and that the lock taken before the sync is given back.
  // The control is the test above: the same repo and stubs, without the failing git, sync and hand
  // rsync an exclude file.
  const { repo } = makeRepo(t);
  const stubs = makeStubs(t);
  const realGit = spawnSync("bash", ["-c", "command -v git"], {
    encoding: "utf8",
  }).stdout.trim();
  assert.ok(realGit, "the real git must be found to pass other calls through");
  fs.writeFileSync(
    path.join(stubs.dir, "git"),
    `#!/usr/bin/env bash
printf 'git %s\\n' "$*" >>"${stubs.log}"
case "$*" in *ls-files*) echo "fatal: stubbed ls-files failure" >&2; exit 128 ;; esac
exec "${realGit}" "$@"
`,
    { mode: 0o755 },
  );
  const r = spawnSync("bash", [path.join(repo, "scripts/remote-test/run.sh")], {
    cwd: repo,
    encoding: "utf8",
    env: { ...baseEnv(), PATH: `${stubs.dir}:${process.env.PATH}` },
  });
  const calls = fs.readFileSync(stubs.log, "utf8").split("\n").filter(Boolean);
  assert.ok(
    calls.some((c) => c.startsWith("git ") && c.includes("ls-files")),
    `the stub must have been reached, or this test proves nothing; calls: ${calls.join(" | ")}`,
  );
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /could not list the gitignored files/);
  assert.deepEqual(
    calls.filter((c) => c.startsWith("rsync")),
    [],
    "no rsync may run when the exclude list is not known",
  );
  const takeAt = calls.findIndex((c) => c.includes("bash -s -- take "));
  const releaseAt = calls.findIndex((c) => c.includes("bash -s -- release "));
  assert.ok(takeAt >= 0, "the lock is taken before the sync");
  assert.ok(
    releaseAt > takeAt,
    `the lock taken before the sync must be released on this path; calls: ${calls.join(" | ")}`,
  );
  assert.ok(
    !calls.some((c) => c.includes("remote-run.sh")),
    "no container may be started",
  );
});

test("a container already holding the run's name stops the run before any sync", (t) => {
  const r = run(t, [], { STUB_CONTAINER: "abc123" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /already exists/);
  assert.match(r.stderr, /docker rm -f agent-skills-test-/);
  assert.ok(
    !r.calls.some((c) => c.startsWith("rsync")),
    `no rsync may run while the name is taken; calls: ${r.calls.join(" | ")}`,
  );
  assert.ok(
    !r.calls.some((c) => c.includes("remote-run.sh")),
    "no container may be started",
  );
});

test("the container-name guard filters on the exact run name, and a failed check stops the run before any sync", (t) => {
  const ok = run(t, []);
  const check = ok.calls.find((c) => c.includes("docker ps -a"));
  const name = ok.calls
    .find((c) => c.includes("remote-run.sh"))
    .match(/remote-run\.sh (\S+)/)[1];
  assert.ok(
    check.includes(`--filter name=^/${name}$`),
    `the filter must be anchored on the run name; got: ${check}`,
  );
  const failed = run(t, [], { STUB_CHECK_FAIL: "1" });
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /could not check/);
  assert.ok(!failed.calls.some((c) => c.startsWith("rsync")));
});

// The stub fails the whole ssh call, so this holds that a failing image step stops the run; it cannot
// tell `touch && { inspect || build; }` from `touch && inspect || build` (a shell parse detail).
test("a failing touch or image step stops the run before the container starts", (t) => {
  const r = run(t, [], { STUB_TOUCH_FAIL: "1" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /could not build the test image/);
  assert.ok(!r.calls.some((c) => c.includes("remote-run.sh")));
});

test("a dropped ssh session (255) kills the named container; docker's own failure (125) does not", (t) => {
  const dropped = run(t, [], { STUB_RUN_STATUS: "255" });
  assert.equal(dropped.status, 255);
  assert.ok(
    dropped.calls.some((c) => c.includes("docker kill agent-skills-test-")),
  );
  const nameTaken = run(t, [], { STUB_RUN_STATUS: "125" });
  assert.equal(nameTaken.status, 125);
  assert.ok(
    !nameTaken.calls.some((c) => c.includes("docker kill")),
    "status 125 means another run owns the name; killing it would stop that run",
  );
});

test("the run directory is touched after the sync and before the image build", (t) => {
  const r = run(t, []);
  const rsyncAt = r.calls.findIndex((c) => c.startsWith("rsync"));
  const touchAt = r.calls.findIndex(
    (c) => c.includes("touch ") && c.includes("docker image inspect"),
  );
  assert.ok(rsyncAt >= 0 && touchAt > rsyncAt, `calls: ${r.calls.join(" | ")}`);
});

test("--reap deletes nothing when docker ps fails", (t) => {
  const r = run(t, ["--reap", "3"]);
  const script = path.join(r.stubDir, "reap.sh");
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-home-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const old = new Date(Date.now() - 40 * 86400 * 1000);
  fs.mkdirSync(path.join(home, "agent-skills-test-live"));
  fs.utimesSync(path.join(home, "agent-skills-test-live"), old, old);
  fs.writeFileSync(
    path.join(r.stubDir, "docker"),
    "#!/usr/bin/env bash\nexit 1\n",
    { mode: 0o755 },
  );
  const res = spawnSync("bash", [script, "3"], {
    encoding: "utf8",
    env: {
      ...process.env,
      HOME: home,
      PATH: `${r.stubDir}:${process.env.PATH}`,
    },
  });
  assert.notEqual(res.status, 0, "a failing docker ps must fail the reap");
  assert.deepEqual(fs.readdirSync(home), ["agent-skills-test-live"]);
});

test("the sync deletes stale files and never uses --files-from", (t) => {
  const r = run(t, []);
  const sync = r.calls.find(
    (c) => c.startsWith("rsync") && c.includes("--exclude-from"),
  );
  assert.ok(sync, "the tree sync call is expected");
  assert.match(sync, /--delete/);
  assert.doesNotMatch(sync, /--files-from/);
  assert.doesNotMatch(
    sync,
    /--delete-excluded/,
    "--delete-excluded would wipe the remote node_modules",
  );
  assert.match(sync, /--exclude=node_modules\//);
});

/**
 * A linked worktree beside its main checkout, the main checkout one commit ahead, so the common
 * git directory's HEAD and the worktree's HEAD name different commits. Both are removed with the
 * test, and the worktree's administrative entry goes with the repository that owns it.
 */
function makeLinkedWorktree(t) {
  const { repo, git } = makeRepo(t);
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-wt-"));
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  const wt = path.join(parent, "wt");
  const first = git("rev-parse", "HEAD").stdout.trim();
  git("commit", "-q", "--allow-empty", "-m", "main moves on");
  const added = git("worktree", "add", "-q", "--detach", wt, first);
  assert.equal(added.status, 0, added.stderr);
  assert.ok(
    fs.statSync(path.join(wt, ".git")).isFile(),
    "fixture: .git is a file",
  );
  return { repo, wt, first, second: git("rev-parse", "HEAD").stdout.trim() };
}

/**
 * ssh stays a stub; rsync is the real one with a "remote" directory standing in for the server's
 * home, so what the runner syncs can be read back from disk instead of inferred from argv.
 */
function makeRealRsyncStubs(t) {
  const stubs = makeStubs(t);
  const remote = path.join(stubs.dir, "remote-home");
  fs.mkdirSync(remote);
  const realRsync = spawnSync("sh", ["-c", "command -v rsync"], {
    encoding: "utf8",
  }).stdout.trim();
  assert.ok(realRsync, "the real rsync is needed to read the sync back");
  fs.writeFileSync(
    path.join(stubs.dir, "rsync"),
    `#!/usr/bin/env bash
printf 'rsync %s\\n' "$*" >>"${stubs.log}"
args=("$@")
last=$((\${#args[@]} - 1))
dest="\${args[$last]}"
local="${remote}/\${dest#*:}"
mkdir -p "$local"
args[$last]="$local"
exec "${realRsync}" "\${args[@]}"
`,
    { mode: 0o755 },
  );
  return { ...stubs, remote };
}

test("from a linked worktree the server gets the common git dir with this worktree's HEAD and index", (t) => {
  const { wt, first, second } = makeLinkedWorktree(t);
  assert.notEqual(first, second, "fixture: the two HEADs must differ");
  const stubs = makeRealRsyncStubs(t);
  const res = spawnSync("bash", [path.join(wt, "scripts/remote-test/run.sh")], {
    cwd: wt,
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: { ...baseEnv(), PATH: `${stubs.dir}:${process.env.PATH}` },
  });
  assert.equal(
    res.status,
    0,
    `status ${res.status}: ${res.stderr}${res.stdout}`,
  );
  assert.doesNotMatch(
    res.stdout,
    /is not a directory/,
    "the old warning-then-fail path must not run",
  );
  const runDirs = fs
    .readdirSync(stubs.remote)
    .filter((d) => d.startsWith("agent-skills-test-"));
  assert.equal(runDirs.length, 1, `one run directory expected: ${runDirs}`);
  const gitDir = path.join(stubs.remote, runDirs[0], ".git");
  assert.ok(
    fs.statSync(gitDir).isDirectory(),
    ".git on the server is a directory",
  );
  assert.ok(
    fs.existsSync(path.join(gitDir, "objects")),
    "the common directory's objects travel",
  );
  assert.equal(
    fs.readFileSync(path.join(gitDir, "HEAD"), "utf8").trim(),
    first,
    "the server's HEAD is the worktree's, not the main checkout's",
  );
  assert.ok(
    fs.existsSync(path.join(gitDir, "index")),
    "the worktree's index travels",
  );
  assert.ok(
    !fs.existsSync(path.join(gitDir, "worktrees")),
    "other worktrees' administrative state must not travel",
  );
  // The synced directory is a working repository at the worktree's commit, as the container sees it.
  const head = spawnSync(
    "git",
    ["-C", path.join(stubs.remote, runDirs[0]), "rev-parse", "HEAD"],
    {
      maxBuffer: 256 * 1024 * 1024,
      encoding: "utf8",
    },
  );
  assert.equal(head.stdout.trim(), first, head.stderr);
});

test("a normal checkout still syncs its own .git directory, exactly as before", (t) => {
  const { repo } = makeRepo(t);
  const stubs = makeStubs(t);
  const res = spawnSync(
    "bash",
    [path.join(repo, "scripts/remote-test/run.sh")],
    {
      cwd: repo,
      encoding: "utf8",
      timeout: budget.timeoutMs,
      env: { ...baseEnv(), PATH: `${stubs.dir}:${process.env.PATH}` },
    },
  );
  assert.equal(res.status, 0, res.stderr);
  const calls = fs.readFileSync(stubs.log, "utf8").split("\n").filter(Boolean);
  const gitSyncs = calls.filter((c) => /\/\.git\/ \S+:\S+\/\.git\/$/.test(c));
  assert.equal(
    gitSyncs.length,
    1,
    `one .git sync expected: ${calls.join(" | ")}`,
  );
  assert.match(gitSyncs[0], /^rsync -a --delete \S+\/\.git\/ /);
  assert.doesNotMatch(res.stdout, /linked worktree/);
});

// --- task.296: the per-run lock, --unlock and --prune-images ------------------------------------

const LOCKCTL = path.join(REPO_ROOT, "scripts", "remote-test", "lockctl.sh");
const sshCalls = (r, op) =>
  r.calls.filter((c) => c.startsWith("ssh") && c.includes(`bash -s -- ${op} `));
const HELD_OUT = (state) =>
  `start=1\ntimeout_min=30\ntoken=other\nowner=otherhost pid 99\nage_s=600\nstate=${state}\n`;

test("a held lock stops the run before any sync, names the owner, and never releases the holder's lock", (t) => {
  // No container is present (STUB_CONTAINER unset), so the container-name layer cannot be what stops
  // this run: the lock alone does.
  const r = run(t, [], {
    STUB_LOCK_STATUS: "10",
    STUB_LOCK_OUT: HELD_OUT("live"),
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /another run holds the lock ~\/agent-skills-test-/);
  assert.match(r.stderr, /otherhost pid 99/);
  assert.match(r.stderr, /10m/);
  // A live lock says wait; only a stale one says "Clear it with". (The pattern this replaced matched
  // neither message, so it could not fail: T296-QA-1.)
  assert.match(r.stderr, /Wait for it to finish/);
  assert.doesNotMatch(r.stderr, /Clear it with/);
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")), "no sync may run");
  assert.ok(!r.calls.some((c) => c.includes("remote-run.sh")), "no container");
  assert.equal(
    sshCalls(r, "release").length,
    0,
    "a refused run must not release the lock it does not own",
  );
});

test("a lock whose state cannot be read is refused, and is not said to be held or to expire (bug 27)", (t) => {
  const r = run(t, [], {
    STUB_LOCK_STATUS: "10",
    STUB_LOCK_OUT: "owner=(no readable owner file)\nstate=unknown\n",
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /could not tell whether a run holds the lock/);
  assert.match(r.stderr, /--unlock/);
  assert.doesNotMatch(r.stderr, /Wait for it to finish|becomes stale/);
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")), "no sync may run");
  assert.equal(sshCalls(r, "release").length, 0);
});

test("a stale lock is refused by a run, which names --unlock and does not clear it itself", (t) => {
  const r = run(t, [], {
    STUB_LOCK_STATUS: "10",
    STUB_LOCK_OUT: HELD_OUT("stale"),
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Clear it with: npm run test:remote -- --unlock/);
  assert.equal(sshCalls(r, "unlock").length, 0);
  assert.equal(sshCalls(r, "release").length, 0);
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")));
});

test("a failed take is not read as held, and an owner-write or create failure says so", (t) => {
  const dropped = run(t, [], { STUB_LOCK_STATUS: "255" });
  assert.equal(dropped.status, 1);
  assert.match(dropped.stderr, /could not take the lock/);
  assert.doesNotMatch(dropped.stderr, /another run holds/);
  const noOwner = run(t, [], { STUB_LOCK_STATUS: "11" });
  assert.equal(noOwner.status, 1);
  assert.match(noOwner.stderr, /could not write its owner file/);
  const noDir = run(t, [], { STUB_LOCK_STATUS: "12" });
  assert.equal(noDir.status, 1);
  assert.match(noDir.stderr, /could not create ~\/agent-skills-test-/);
  for (const r of [dropped, noOwner, noDir]) {
    assert.ok(!r.calls.some((c) => c.startsWith("rsync")));
    assert.equal(sshCalls(r, "release").length, 0, "no lock was taken");
  }
});

test("a free lock is taken before the sync and released after the run, adding one ssh call to a run", (t) => {
  const r = run(t, []);
  assert.equal(r.status, 0, r.stderr);
  const takeAt = r.calls.findIndex((c) => c.includes("bash -s -- take "));
  const rsyncAt = r.calls.findIndex((c) => c.startsWith("rsync"));
  const runAt = r.calls.findIndex((c) => c.includes("remote-run.sh"));
  const releaseAt = r.calls.findIndex((c) => c.includes("bash -s -- release "));
  assert.ok(
    takeAt >= 0 && takeAt < rsyncAt && rsyncAt < runAt && runAt < releaseAt,
    `take, sync, run, release in order; calls: ${r.calls.join(" | ")}`,
  );
  const tokenOf = (c) => c.match(/-- (?:take|release) \S+ (\S+)/)[1];
  assert.equal(
    tokenOf(r.calls[releaseAt]),
    tokenOf(r.calls[takeAt]),
    "the release carries the token the take wrote",
  );
  // task.295's route made 6 ssh calls (probe, container check, load, mkdir, image, run). The take
  // replaces the mkdir, so the lock adds one call, the release. The eighth is the second container
  // check, made once the lock is held.
  assert.equal(
    r.calls.filter((c) => c.startsWith("ssh")).length,
    8,
    r.calls.join(" | "),
  );
  assert.ok(
    !r.calls.some((c) => c.startsWith("ssh") && /mkdir -p/.test(c)),
    "the take creates the run directory; there is no separate mkdir call",
  );
});

test("the take carries the run's own timeout, and every argument is one word", (t) => {
  const r = run(t, ["--timeout-min", "8"]);
  // ssh joins its arguments with spaces and the server's shell splits them again, so an argument
  // with a space in it (the owner description) arrives as several and shifts the ones after it.
  // The anchored pattern is exactly: take RUN_DIR TOKEN TIMEOUT OWNER MARGIN, six words and nothing else.
  assert.match(
    r.calls.find((c) => c.includes("bash -s -- take ")),
    /-- take agent-skills-test-\S+ \S+ 8 \S+ 10$/,
  );
  // The margin is the configured one, not a default the server picks (T296-QA-3).
  const m = run(t, ["--timeout-min", "8"], {
    TEST_REMOTE_LOCK_MARGIN_MIN: "3",
  });
  assert.match(
    m.calls.find((c) => c.includes("bash -s -- take ")),
    /-- take agent-skills-test-\S+ \S+ 8 \S+ 3$/,
  );
});

test("the lock is released on a failing run, on a timeout and on Ctrl-C, and the exit status is the run's", (t) => {
  for (const status of ["1", "124"]) {
    const r = run(t, [], { STUB_RUN_STATUS: status });
    assert.equal(r.status, Number(status));
    assert.equal(sshCalls(r, "release").length, 1, `status ${status}`);
  }
  const sig = run(t, [], { STUB_SIGINT: "1" });
  assert.equal(sig.status, 130, sig.stderr);
  assert.equal(sshCalls(sig, "release").length, 1, "released on Ctrl-C");
  assert.ok(
    sig.calls.some((c) => c.includes("docker kill agent-skills-test-")),
    "the merged trap still kills the named container",
  );
});

test("the exclude file is still removed on the Ctrl-C path (the traps were merged, not replaced)", (t) => {
  const stubs = makeStubs(t);
  const kept = path.join(stubs.dir, "exclude-path");
  fs.writeFileSync(
    path.join(stubs.dir, "rsync"),
    `#!/usr/bin/env bash
printf 'rsync %s\\n' "$*" >>"${stubs.log}"
for a in "$@"; do case "$a" in --exclude-from=*) printf '%s' "\${a#--exclude-from=}" >"${kept}" ;; esac; done
exit 0
`,
    { mode: 0o755 },
  );
  const res = spawnSync("bash", [RUNNER], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: {
      ...baseEnv(),
      PATH: `${stubs.dir}:${process.env.PATH}`,
      STUB_SIGINT: "1",
    },
  });
  assert.equal(res.status, 130, res.stderr);
  const excludes = fs.readFileSync(kept, "utf8");
  assert.ok(excludes.length > 0);
  assert.ok(!fs.existsSync(excludes), "the exclude file must be gone");
});

test("a failed release warns, names the lock and --unlock, and leaves the run's exit status alone", (t) => {
  const green = run(t, [], { STUB_RELEASE_STATUS: "1" });
  assert.equal(green.status, 0, "a leaked lock must not turn a green run red");
  assert.match(
    green.stderr,
    /could not release the lock ~\/agent-skills-test-/,
  );
  assert.match(green.stderr, /goes stale .*--unlock/);
  const notOurs = run(t, [], { STUB_RELEASE_STATUS: "20" });
  assert.equal(notOurs.status, 0);
  assert.match(notOurs.stderr, /--unlock/);
  assert.doesNotMatch(
    notOurs.stderr,
    /goes stale/,
    "a lock whose owner cannot be read never does (bug 27)",
  );
  const red = run(t, [], { STUB_RELEASE_STATUS: "1", STUB_RUN_STATUS: "3" });
  assert.equal(red.status, 3);
  assert.match(red.stderr, /could not release the lock/);
});

test("a container left behind stops the run before it takes any lock", (t) => {
  const r = run(t, [], { STUB_CONTAINER: "abc123" });
  assert.equal(r.status, 1);
  assert.equal(sshCalls(r, "take").length, 0);
  assert.equal(sshCalls(r, "release").length, 0);
});

test("--help prints the whole header, including the new options", (t) => {
  const r = run(t, ["--help"]);
  assert.equal(r.status, 0);
  assert.deepEqual(r.calls, []);
  for (const needle of [
    "--unlock",
    "--prune-images",
    "--reap DAYS",
    "TEST_REMOTE_LOCK_MARGIN_MIN",
  ]) {
    assert.ok(r.stdout.includes(needle), `--help must name ${needle}`);
  }
  assert.match(r.stdout, /STATUS is captured on the line after the ssh call/);
  assert.doesNotMatch(r.stdout, /set -uo pipefail/);
});

test("--unlock and --prune-images stand alone, and --reap with --run is as it was", (t) => {
  for (const args of [
    ["--unlock", "--prune-images"],
    ["--unlock", "--reap", "3"],
    ["--prune-images", "--reap", "3"],
    ["--unlock", "--run", "ci:fast"],
    ["--prune-images", "--run", "ci:fast"],
  ]) {
    const r = run(t, args);
    assert.equal(r.status, 2, args.join(" "));
    assert.deepEqual(r.calls, [], `no ssh for ${args.join(" ")}`);
  }
  const reap = run(t, ["--reap", "3", "--run", "ci:fast"]);
  assert.equal(reap.status, 0, reap.stderr);
  assert.ok(reap.calls.some((c) => c.includes("bash -s")));
  const bad = run(t, [], { TEST_REMOTE_LOCK_MARGIN_MIN: "abc" });
  assert.equal(bad.status, 2);
  assert.deepEqual(bad.calls, []);
});

test("--unlock sends one unlock with the margin, passes lockctl's status through, and never syncs", (t) => {
  const r = run(t, ["--unlock"], { TEST_REMOTE_LOCK_MARGIN_MIN: "3" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(
    sshCalls(r, "unlock")[0],
    /unlock agent-skills-test-\S+ 3$/,
    "the margin reaches the server",
  );
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")));
  assert.equal(sshCalls(r, "take").length, 0);
  const live = run(t, ["--unlock"], { STUB_UNLOCK_STATUS: "32" });
  assert.equal(live.status, 32);
  assert.match(live.stderr, /not removed/);
  assert.doesNotMatch(
    live.stderr,
    /rm -rf|by hand/,
    "a lock that may be live comes with no command that removes it",
  );
  const none = run(t, ["--unlock"], { STUB_UNLOCK_STATUS: "30" });
  assert.equal(none.status, 30);
});

test("--unlock prints a by-hand command only for a lock it cannot judge, and the command works (bug 27)", (t) => {
  const r = run(t, ["--unlock"], { STUB_UNLOCK_STATUS: "33" });
  assert.equal(r.status, 33);
  assert.match(r.stderr, /cannot be read or is not valid/);
  assert.match(r.stderr, /syncing or building has no container/);
  const [, byHand] = r.stderr.match(/by hand: ssh \S+ "([^"]+)"/) ?? [];
  assert.ok(byHand, r.stderr);
  // It must work on the lock it is for: one whose directory cannot be opened.
  if (process.getuid?.() === 0) return t.skip("root can open any directory");
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-home-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const lock = path.join(home, byHand.match(/agent-skills-test-\S+\.lock/)[0]);
  fs.mkdirSync(lock);
  fs.writeFileSync(path.join(lock, "owner"), "");
  fs.chmodSync(lock, 0o000);
  const done = spawnSync("bash", ["-c", byHand], {
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: { ...process.env, HOME: home },
  });
  if (fs.existsSync(lock)) fs.chmodSync(lock, 0o755);
  assert.equal(done.status, 0, done.stderr);
  assert.ok(!fs.existsSync(lock));
});

test("--prune-images sends the current Dockerfile's tag, passes the status through, and never syncs or locks", (t) => {
  const r = run(t, ["--prune-images"]);
  assert.equal(r.status, 0, r.stderr);
  const dockerfile = fs.readFileSync(
    path.join(REPO_ROOT, "scripts", "remote-test", "Dockerfile"),
  );
  const tag = require("crypto")
    .createHash("sha256")
    .update(dockerfile)
    .digest("hex")
    .slice(0, 12);
  assert.ok(
    sshCalls(r, "prune")[0].endsWith(`prune agent-skills-test:${tag}`),
    sshCalls(r, "prune")[0],
  );
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")));
  assert.equal(sshCalls(r, "take").length, 0);
  const refused = run(t, ["--prune-images"], { STUB_PRUNE_STATUS: "40" });
  assert.equal(refused.status, 40);
});

test("--reap never removes a *.lock directory", (t) => {
  const r = run(t, ["--reap", "3"]);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-home-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const old = new Date(Date.now() - 40 * 86400 * 1000);
  for (const d of ["agent-skills-test-stale", "agent-skills-test-stale.lock"]) {
    fs.mkdirSync(path.join(home, d));
    fs.utimesSync(path.join(home, d), old, old);
  }
  // What a killed lock take leaves behind: removed once old, kept while a take may be using it.
  const oldTake = path.join(home, ".agent-skills-test-x.take.aaaaaa");
  fs.writeFileSync(oldTake, "");
  fs.utimesSync(oldTake, old, old);
  fs.writeFileSync(path.join(home, ".agent-skills-test-x.take.bbbbbb"), "");
  fs.writeFileSync(
    path.join(r.stubDir, "docker"),
    "#!/usr/bin/env bash\nexit 0\n",
    { mode: 0o755 },
  );
  const res = spawnSync("bash", [path.join(r.stubDir, "reap.sh"), "3"], {
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: {
      ...process.env,
      HOME: home,
      PATH: `${r.stubDir}:${process.env.PATH}`,
    },
  });
  assert.equal(res.status, 0, res.stderr);
  assert.deepEqual(fs.readdirSync(home).sort(), [
    ".agent-skills-test-x.take.bbbbbb",
    "agent-skills-test-stale.lock",
  ]);
});

test("--reap fails when a directory could not be removed, and still tries the rest (bug 27)", (t) => {
  const r = run(t, ["--reap", "3"]);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-home-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const old = new Date(Date.now() - 40 * 86400 * 1000);
  for (const d of ["agent-skills-test-a", "agent-skills-test-b"]) {
    fs.mkdirSync(path.join(home, d));
    fs.utimesSync(path.join(home, d), old, old);
  }
  const stub = (name, body) =>
    fs.writeFileSync(
      path.join(r.stubDir, name),
      `#!/usr/bin/env bash\n${body}\n`,
      { mode: 0o755 },
    );
  stub("docker", "exit 0");
  // The first directory the script meets cannot be removed; every later one can.
  const once = path.join(home, "..", `${path.basename(home)}.once`);
  t.after(() => fs.rmSync(once, { force: true }));
  stub(
    "rm",
    `[ -e '${once}' ] || { : >'${once}'; exit 1; }\nPATH='${process.env.PATH}' exec rm "$@"`,
  );
  const res = spawnSync("bash", [path.join(r.stubDir, "reap.sh"), "3"], {
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: {
      ...process.env,
      HOME: home,
      PATH: `${r.stubDir}:${process.env.PATH}`,
    },
  });
  assert.notEqual(res.status, 0, "a failed removal fails the reap");
  assert.equal(fs.readdirSync(home).length, 1, "the other one is removed");
});

test("--reap fails when the search for directories fails, which is not the same as finding none (bug 27)", (t) => {
  const r = run(t, ["--reap", "3"]);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "remote-runner-home-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const reap = () =>
    spawnSync("bash", [path.join(r.stubDir, "reap.sh"), "3"], {
      encoding: "utf8",
      timeout: budget.timeoutMs,
      env: {
        ...process.env,
        HOME: home,
        PATH: `${r.stubDir}:${process.env.PATH}`,
      },
    });
  const stub = (name, body) =>
    fs.writeFileSync(
      path.join(r.stubDir, name),
      `#!/usr/bin/env bash\n${body}\n`,
      { mode: 0o755 },
    );
  stub("docker", "exit 0");
  assert.equal(reap().status, 0, "nothing to reap is a success");
  stub(
    "find",
    `case " $* " in *" -type d "*) exit 1 ;; esac\nPATH='${process.env.PATH}' exec find "$@"`,
  );
  assert.notEqual(reap().status, 0);
});

// --- lockctl.sh itself, run for real against a temp HOME and a fake docker ----------------------

const RD = "agent-skills-test-feature-x-abcd1234";

function makeCtl(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "remote-lockctl-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const home = path.join(dir, "home");
  const bin = path.join(dir, "bin");
  fs.mkdirSync(home);
  fs.mkdirSync(bin);
  const dlog = path.join(dir, "docker.log");
  fs.writeFileSync(dlog, "");
  fs.writeFileSync(
    path.join(bin, "docker"),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >>"$FAKE_DOCKER_LOG"
case "$1" in
  ps)
    [ "\${FAKE_PS_FAIL:-}" = "1" ] && exit 1
    if [ "$2" = "-a" ]; then printf '%s' "\${FAKE_CONTAINER:-}"; else printf '%s\\n' "\${FAKE_RUNNING_IMAGES:-}"; fi
    exit 0 ;;
  images) [ "\${FAKE_IMAGES_FAIL:-}" = "1" ] && exit 1; printf '%s\\n' "\${FAKE_IMAGES:-}"; exit 0 ;;
  rmi) [ "\${FAKE_RMI_FAIL:-}" = "$2" ] && exit 1; exit 0 ;;
esac
exit 0
`,
    { mode: 0o755 },
  );
  const ctl = (args, env = {}) =>
    spawnSync("bash", [LOCKCTL, ...args], {
      encoding: "utf8",
      timeout: budget.timeoutMs,
      env: {
        ...baseEnv(),
        HOME: home,
        PATH: `${bin}:${process.env.PATH}`,
        FAKE_DOCKER_LOG: dlog,
        ...env,
      },
    });
  const lockDir = path.join(home, `${RD}.lock`);
  const dockerCalls = () =>
    fs.readFileSync(dlog, "utf8").split("\n").filter(Boolean);
  const writeOwner = (fields) => {
    fs.mkdirSync(lockDir, { recursive: true });
    fs.writeFileSync(
      path.join(lockDir, "owner"),
      Object.entries(fields)
        .map(([k, v]) => `${k}=${v}\n`)
        .join(""),
    );
  };
  // stub(NAME, BODY): a command lockctl finds before the real one. The body sees $LOCK_DIR and the
  // real PATH, so it can end in `exec NAME "$@"` and reach the host's own command.
  const stub = (name, body) =>
    fs.writeFileSync(
      path.join(bin, name),
      `#!/usr/bin/env bash\nexport PATH='${process.env.PATH}' LOCK_DIR='${lockDir}'\n${body}\n`,
      { mode: 0o755 },
    );
  return { home, bin, ctl, lockDir, dockerCalls, writeOwner, stub };
}

const nowS = () => Math.floor(Date.now() / 1000);

test("lockctl take writes the owner (server clock, own timeout, token) and a second take is held", (t) => {
  const c = makeCtl(t);
  const before = nowS();
  const first = c.ctl(["take", RD, "tok-1", "30", "laptop pid 7"]);
  assert.equal(first.status, 0, first.stderr);
  assert.ok(fs.existsSync(path.join(c.home, RD)), "the run directory exists");
  const owner = fs.readFileSync(path.join(c.lockDir, "owner"), "utf8");
  assert.match(owner, /^timeout_min=30$/m);
  assert.match(owner, /^token=tok-1$/m);
  assert.match(owner, /^owner=laptop pid 7$/m);
  const start = Number(owner.match(/^start=(\d+)$/m)[1]);
  assert.ok(
    start >= before && start <= nowS() + 1,
    "start is the server's now",
  );
  const second = c.ctl(["take", RD, "tok-2", "30", "other pid 8"]);
  assert.equal(second.status, 10);
  assert.match(second.stdout, /^owner=laptop pid 7$/m);
  assert.match(second.stdout, /^age_s=\d+$/m);
  assert.match(second.stdout, /^state=live$/m);
  assert.match(
    fs.readFileSync(path.join(c.lockDir, "owner"), "utf8"),
    /token=tok-1/,
    "the holder's owner file is untouched",
  );
});

test("lockctl take is atomic: of eight simultaneous takes exactly one wins", (t) => {
  const c = makeCtl(t);
  const out = path.join(c.home, "..", "statuses");
  const script = `for i in 1 2 3 4 5 6 7 8; do (bash "${LOCKCTL}" take ${RD} tok$i 30 d$i >/dev/null 2>&1; echo $? >>"${out}") & done; wait`;
  const res = spawnSync("bash", ["-c", script], {
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: { ...baseEnv(), HOME: c.home, PATH: process.env.PATH },
  });
  assert.equal(res.status, 0, res.stderr);
  const statuses = fs.readFileSync(out, "utf8").trim().split("\n").sort();
  assert.deepEqual(statuses, ["0", "10", "10", "10", "10", "10", "10", "10"]);
});

// uutils coreutils' mkdir can succeed for two simultaneous callers, GNU's cannot, so the race above
// passes on a GNU host whatever lockctl does (bug 27). This stand-in is the fault made certain: a
// mkdir that always succeeds on a directory that exists.
const BAD_MKDIR = 'exec mkdir -p "$@"';

test("lockctl take does not lean on mkdir being exclusive: with a mkdir that succeeds twice, one take still wins (bug 27)", (t) => {
  const c = makeCtl(t);
  c.stub("mkdir", BAD_MKDIR);
  assert.equal(c.ctl(["take", RD, "tok-1", "30", "first"]).status, 0);
  const second = c.ctl(["take", RD, "tok-2", "30", "second"]);
  assert.equal(second.status, 10, "the second take is held");
  assert.match(second.stdout, /^owner=first$/m);
  assert.match(
    fs.readFileSync(path.join(c.lockDir, "owner"), "utf8"),
    /^token=tok-1$/m,
    "the holder's token is not overwritten",
  );
  // And the same under a real race.
  const r = makeCtl(t);
  r.stub("mkdir", BAD_MKDIR);
  const out = path.join(r.home, "..", "statuses");
  const script = `for i in 1 2 3 4 5 6 7 8; do (bash "${LOCKCTL}" take ${RD} tok$i 30 d$i >/dev/null 2>&1; echo "$?" >>"${out}") & done; wait`;
  const res = spawnSync("bash", ["-c", script], {
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: { ...baseEnv(), HOME: r.home, PATH: `${r.bin}:${process.env.PATH}` },
  });
  assert.equal(res.status, 0, res.stderr);
  assert.deepEqual(fs.readFileSync(out, "utf8").trim().split("\n").sort(), [
    "0",
    "10",
    "10",
    "10",
    "10",
    "10",
    "10",
    "10",
  ]);
});

test("lockctl take leaves no temporary file behind, whether it wins or loses (bug 27)", (t) => {
  const c = makeCtl(t);
  assert.equal(c.ctl(["take", RD, "tok-1", "30", "d"]).status, 0);
  assert.equal(c.ctl(["take", RD, "tok-2", "30", "d"]).status, 10);
  assert.deepEqual(fs.readdirSync(c.home).sort(), [RD, `${RD}.lock`]);
  assert.deepEqual(fs.readdirSync(c.lockDir), ["owner"]);
});

test("a lock directory with no owner file is held by nobody: the next take gets it, and unlock clears it (bug 27)", (t) => {
  const c = makeCtl(t);
  fs.mkdirSync(c.lockDir);
  const unlock = c.ctl(["unlock", RD, "10"]);
  assert.equal(unlock.status, 30, unlock.stdout);
  assert.ok(!fs.existsSync(c.lockDir), "the empty directory is cleared");
  fs.mkdirSync(c.lockDir);
  assert.equal(c.ctl(["take", RD, "tok", "30", "d"]).status, 0);
  assert.match(
    fs.readFileSync(path.join(c.lockDir, "owner"), "utf8"),
    /^token=tok$/m,
  );
});

test("lockctl release finds nothing to release in a lock directory with no owner file (bug 27)", (t) => {
  const c = makeCtl(t);
  fs.mkdirSync(c.lockDir);
  const r = c.ctl(["release", RD, "tok"]);
  assert.equal(r.status, 0, r.stdout);
  assert.ok(!fs.existsSync(c.lockDir), "the empty directory is cleared");
});

test("lockctl take is held when the owner is there but is not a file, and links nothing into it (bug 27)", (t) => {
  const c = makeCtl(t);
  const owner = path.join(c.lockDir, "owner");
  fs.mkdirSync(owner, { recursive: true });
  const r = c.ctl(["take", RD, "tok", "30", "d"]);
  assert.equal(r.status, 10);
  assert.match(r.stdout, /^state=unknown$/m);
  assert.deepEqual(fs.readdirSync(owner), []);
});

test("lockctl release and unlock never remove a lock taken while they clean up (bug 27)", (t) => {
  // The rival's take lands after the owner file is gone and before the directory is. The first rmdir
  // of each op is its empty-directory check, made while the owner file is still there.
  const rival = `[ -e "$LOCK_DIR/owner" ] || printf 'start=1\\ntoken=rival\\n' >"$LOCK_DIR/owner"; exec rmdir "$@"`;
  const heldByRival = (c) =>
    assert.match(
      fs.readFileSync(path.join(c.lockDir, "owner"), "utf8"),
      /^token=rival$/m,
    );
  const rel = makeCtl(t);
  assert.equal(rel.ctl(["take", RD, "tok", "30", "d"]).status, 0);
  rel.stub("rmdir", rival);
  assert.equal(rel.ctl(["release", RD, "tok"]).status, 0);
  heldByRival(rel);

  const un = makeCtl(t);
  un.writeOwner({ start: 1, timeout_min: 1, token: "dead", owner: "o" });
  un.stub("rmdir", rival);
  assert.equal(un.ctl(["unlock", RD, "0"]).status, 0);
  heldByRival(un);
});

test("lockctl unlock leaves the lock when it changed hands while it was being judged (bug 27, CR-1)", (t) => {
  const c = makeCtl(t);
  c.writeOwner({ start: 1, timeout_min: 1, token: "dead", owner: "o" });
  // The expired owner releases and a new run takes the lock during unlock's docker call.
  c.stub(
    "docker",
    `printf 'start=%s\\ntimeout_min=30\\ntoken=new\\n' "$(date +%s)" >"$LOCK_DIR/owner"`,
  );
  const r = c.ctl(["unlock", RD, "0"]);
  assert.equal(r.status, 32, r.stdout);
  assert.match(r.stdout, /the lock changed while it was being checked/);
  assert.match(
    fs.readFileSync(path.join(c.lockDir, "owner"), "utf8"),
    /^token=new$/m,
  );
});

test("a lock directory with no visible owner that is not empty is never called free (bug 27)", (t) => {
  // Stands in for a directory that cannot be searched: there too the owner file is not seen, and the
  // directory cannot be removed as an empty one.
  const c = makeCtl(t);
  fs.mkdirSync(c.lockDir);
  fs.writeFileSync(path.join(c.lockDir, "other"), "");
  const unlock = c.ctl(["unlock", RD, "0"]);
  assert.equal(unlock.status, 33, unlock.stdout);
  assert.match(unlock.stdout, /^state=unknown$/m);
  assert.match(unlock.stdout, /^owner=\(no readable owner file\)$/m);
  const release = c.ctl(["release", RD, "tok"]);
  assert.equal(release.status, 20);
  assert.match(release.stdout, /or its owner cannot be read/);
  const prune = c.ctl(["prune", "agent-skills-test:cccccccccccc"]);
  assert.equal(prune.status, 40);
  assert.match(prune.stdout, /or a lock cannot be read/);
  assert.deepEqual(fs.readdirSync(c.lockDir), ["other"]);
});

test("lockctl take calls a lock directory it cannot search unknown, not impossible to create (bug 27)", (t) => {
  if (process.getuid?.() === 0) return t.skip("root can search any directory");
  const c = makeCtl(t);
  c.writeOwner({ start: 1, timeout_min: 1, token: "other", owner: "o" });
  fs.chmodSync(c.lockDir, 0o000);
  let r;
  try {
    r = c.ctl(["take", RD, "tok", "30", "me"]);
  } finally {
    fs.chmodSync(c.lockDir, 0o755);
  }
  assert.equal(r.status, 10, r.stdout);
  assert.match(r.stdout, /^state=unknown$/m);
  assert.match(
    fs.readFileSync(path.join(c.lockDir, "owner"), "utf8"),
    /token=other/,
  );
});

test("lockctl unlock finds nothing to unlock when the owner releases while it is being judged (bug 27)", (t) => {
  // Before the owner's data is read (sed), and after it (docker).
  for (const during of ["sed", "docker"]) {
    const c = makeCtl(t);
    c.writeOwner({ start: 1, timeout_min: 1, token: "dead", owner: "o" });
    c.stub(during, `rm -f "$LOCK_DIR/owner"`);
    const r = c.ctl(["unlock", RD, "0"]);
    assert.equal(r.status, 30, `${during}: ${r.stdout}`);
    assert.match(r.stdout, /released/);
    assert.ok(!fs.existsSync(c.lockDir), "the empty directory is cleared");
  }
});

test("lockctl take tries again when a release removes the directory under it (bug 27)", (t) => {
  const c = makeCtl(t);
  const once = path.join(c.home, "..", "once");
  c.stub(
    "ln",
    `if [ ! -e '${once}' ]; then : >'${once}'; rmdir "$LOCK_DIR"; fi; exec ln "$@"`,
  );
  const r = c.ctl(["take", RD, "tok", "30", "d"]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(fs.existsSync(once), "the stand-in ran");
  assert.ok(fs.existsSync(path.join(c.lockDir, "owner")));
});

test("lockctl take tries again before it calls a lock directory unsearchable (bug 27)", (t) => {
  // The directory cannot be searched on the first try only. Deciding inside the tries would also turn
  // a directory that a release is just removing into "unknown".
  if (process.getuid?.() === 0) return t.skip("root can search any directory");
  const c = makeCtl(t);
  const once = path.join(c.home, "..", "once");
  c.stub(
    "ln",
    `if [ ! -e '${once}' ]; then : >'${once}'; chmod 000 "$LOCK_DIR"; exit 1; fi; chmod 755 "$LOCK_DIR"; exec ln "$@"`,
  );
  const r = c.ctl(["take", RD, "tok", "30", "d"]);
  assert.ok(fs.existsSync(once), "the stand-in ran");
  fs.chmodSync(c.lockDir, 0o755);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(fs.existsSync(path.join(c.lockDir, "owner")));
});

test("lockctl take says which step failed, and takes nothing: 11 for the owner file, 12 for the lock (bug 27)", (t) => {
  const noTmp = makeCtl(t);
  noTmp.stub("mktemp", "exit 1");
  assert.equal(noTmp.ctl(["take", RD, "tok", "30", "d"]).status, 11);
  assert.ok(!fs.existsSync(noTmp.lockDir));
  const blocked = makeCtl(t);
  fs.writeFileSync(blocked.lockDir, "a file where the lock directory goes");
  assert.equal(blocked.ctl(["take", RD, "tok", "30", "d"]).status, 12);
});

test("lockctl refuses a run directory name it did not make, and writes nothing", (t) => {
  const c = makeCtl(t);
  for (const bad of [
    "../evil",
    "agent-skills-test-",
    "agent-skills-test-x/../y",
    "x",
  ]) {
    const r = c.ctl(["take", bad, "tok", "30", "d"]);
    assert.equal(r.status, 2, bad);
  }
  assert.deepEqual(fs.readdirSync(c.home), []);
});

test("lockctl release removes the lock only for the owner's token", (t) => {
  const c = makeCtl(t);
  assert.equal(c.ctl(["take", RD, "tok-1", "30", "d"]).status, 0);
  const wrong = c.ctl(["release", RD, "someone-else"]);
  assert.equal(wrong.status, 20);
  assert.ok(
    fs.existsSync(c.lockDir),
    "another owner's release leaves the lock",
  );
  assert.equal(c.ctl(["release", RD, "tok-1"]).status, 0);
  assert.ok(!fs.existsSync(c.lockDir));
  assert.equal(
    c.ctl(["release", RD, "tok-1"]).status,
    0,
    "already gone is fine",
  );
});

test("lockctl unlock removes only a stale lock: it judges by the owner's own timeout, the server clock and the container", (t) => {
  const c = makeCtl(t);
  const minutesAgo = (m) => nowS() - m * 60;
  // Owner's timeout 60m, started 50m ago, margin 5: 55m window not yet passed -> live.
  c.writeOwner({
    start: minutesAgo(50),
    timeout_min: 60,
    token: "t",
    owner: "o",
  });
  const live = c.ctl(["unlock", RD, "5"]);
  assert.equal(live.status, 32, live.stdout);
  assert.match(live.stdout, /state=live/);
  assert.ok(fs.existsSync(c.lockDir), "a live lock is not removed");
  // Same start, owner's timeout 30m: 35m window passed -> stale, removed, owner printed.
  c.writeOwner({
    start: minutesAgo(50),
    timeout_min: 30,
    token: "t",
    owner: "crashed pid 4",
  });
  const stale = c.ctl(["unlock", RD, "5"]);
  assert.equal(stale.status, 0, stale.stdout + stale.stderr);
  assert.match(stale.stdout, /owner=crashed pid 4/);
  assert.match(stale.stdout, /removed the stale lock/);
  assert.ok(!fs.existsSync(c.lockDir));
  assert.equal(c.ctl(["unlock", RD, "5"]).status, 30, "nothing to unlock");
});

test("lockctl unlock counts the margin: a lock inside timeout plus margin is live, one past it is stale (T296-QA-2)", (t) => {
  const c = makeCtl(t);
  const minutesAgo = (m) => nowS() - m * 60;
  const owner = (m) =>
    c.writeOwner({
      start: minutesAgo(m),
      timeout_min: 30,
      token: "t",
      owner: "o",
    });
  // Window is 30 + 5 = 35 minutes. Without the margin 34 minutes would already be stale.
  owner(34);
  const inside = c.ctl(["unlock", RD, "5"]);
  assert.equal(inside.status, 32, inside.stdout);
  assert.match(inside.stdout, /state=live/);
  assert.ok(fs.existsSync(c.lockDir));
  // The same age with a smaller margin is stale: the margin is what moved the answer.
  const noMargin = c.ctl(["unlock", RD, "0"]);
  assert.equal(noMargin.status, 0, noMargin.stdout);
  assert.ok(!fs.existsSync(c.lockDir));
  // One minute past the window is stale.
  owner(36);
  const past = c.ctl(["unlock", RD, "5"]);
  assert.equal(past.status, 0, past.stdout);
  assert.match(past.stdout, /state=stale/);
});

test("lockctl take on a held lock judges staleness by the margin it is given, as unlock does (T296-QA-3)", (t) => {
  const c = makeCtl(t);
  // Timeout 30, started 36 minutes ago: live at the default margin of 10 (40m window), stale at 0.
  c.writeOwner({
    start: nowS() - 36 * 60,
    timeout_min: 30,
    token: "t",
    owner: "o",
  });
  const dflt = c.ctl(["take", RD, "tok", "30", "me"]);
  assert.equal(dflt.status, 10, dflt.stdout);
  assert.match(dflt.stdout, /state=live/);
  const zero = c.ctl(["take", RD, "tok", "30", "me", "0"]);
  assert.equal(zero.status, 10, zero.stdout);
  assert.match(zero.stdout, /state=stale/);
  // The same margin, the same answer from unlock.
  assert.equal(c.ctl(["unlock", RD, "0"]).status, 0);
  assert.ok(!fs.existsSync(c.lockDir));
  // A margin that is not a whole number is refused before anything is written.
  const bad = c.ctl(["take", RD, "tok", "30", "me", "1;x"]);
  assert.equal(bad.status, 2, bad.stdout + bad.stderr);
  assert.ok(!fs.existsSync(c.lockDir));
});

test("lockctl refuses a number the staleness arithmetic would misread, and takes nothing (T296-QA-5)", (t) => {
  const c = makeCtl(t);
  // 22 digits wrap the staleness sum, and five digits are past the cap run.sh applies. Both used to pass.
  for (const bad of ["9999999999999999999999", "12345"]) {
    const take = c.ctl(["take", RD, "tok", "30", "me", bad]);
    assert.equal(take.status, 2, `take margin ${bad}: ${take.stdout}`);
    assert.ok(!fs.existsSync(c.lockDir), `no lock for margin ${bad}`);
    const tmo = c.ctl(["take", RD, "tok", bad, "me"]);
    assert.equal(tmo.status, 2, `take timeout ${bad}: ${tmo.stdout}`);
    assert.ok(!fs.existsSync(c.lockDir), `no lock for timeout ${bad}`);
  }
  c.writeOwner({
    start: nowS() - 90 * 60,
    timeout_min: 30,
    token: "t",
    owner: "o",
  });
  for (const bad of ["9999999999999999999999", "12345"]) {
    const un = c.ctl(["unlock", RD, bad]);
    assert.equal(un.status, 2, `unlock margin ${bad}: ${un.stdout}`);
    assert.ok(fs.existsSync(c.lockDir), "a refused unlock removes nothing");
  }
  // A leading zero is decimal, never octal. 08 used to stop the sum with "value too great for base",
  // print no state and still exit 10. Timeout 30, 36 minutes old: a margin of 08 gives a 38 minute
  // window (live), 05 gives 35 (stale), so the zero is read as a number and not as a mistake.
  c.writeOwner({
    start: nowS() - 36 * 60,
    timeout_min: 30,
    token: "t",
    owner: "o",
  });
  const eight = c.ctl(["take", RD, "tok", "30", "me", "08"]);
  assert.equal(eight.status, 10, eight.stdout + eight.stderr);
  assert.match(eight.stdout, /state=live/);
  assert.doesNotMatch(eight.stderr, /too great for base/);
  const five = c.ctl(["take", RD, "tok", "30", "me", "05"]);
  assert.match(five.stdout, /state=stale/);
  // The same holds for a zero-padded timeout in the owner file.
  c.writeOwner({
    start: nowS() - 36 * 60,
    timeout_min: "030",
    token: "t",
    owner: "o",
  });
  const padded = c.ctl(["take", RD, "tok", "30", "me", "5"]);
  assert.match(padded.stdout, /state=stale/);
  assert.doesNotMatch(padded.stderr, /too great for base/);
  // And for a zero-padded start, which the age line reads too: it prints an age and no arithmetic error.
  c.writeOwner({
    start: "0" + (nowS() - 36 * 60),
    timeout_min: 30,
    token: "t",
    owner: "o",
  });
  const aged = c.ctl(["take", RD, "tok", "30", "me", "5"]);
  assert.match(aged.stdout, /^age_s=\d+$/m);
  assert.doesNotMatch(aged.stderr, /too great for base|syntax error/);
});

test("lockctl unlock answers 33 only for an owner file it cannot judge and a run with no container (bug 27)", (t) => {
  const c = makeCtl(t);
  for (const owner of ["", "start=abc\ntimeout_min=5\n", "start=1\n"]) {
    fs.mkdirSync(c.lockDir, { recursive: true });
    fs.writeFileSync(path.join(c.lockDir, "owner"), owner);
    const r = c.ctl(["unlock", RD, "0"]);
    assert.equal(r.status, 33, r.stdout);
    assert.match(r.stdout, /cannot be read or is not valid/);
    // Anything that may be a live run is 32, for which run.sh prints no command that removes a lock.
    const running = c.ctl(["unlock", RD, "0"], { FAKE_CONTAINER: "abc123" });
    assert.equal(running.status, 32, running.stdout);
    const blind = c.ctl(["unlock", RD, "0"], { FAKE_PS_FAIL: "1" });
    assert.equal(blind.status, 32, blind.stdout);
    assert.ok(fs.existsSync(path.join(c.lockDir, "owner")));
  }
});

test("lockctl unlock answers 32 for a good owner file when docker fails and then recovers (bug 27)", (t) => {
  const c = makeCtl(t);
  c.writeOwner({ start: 1, timeout_min: 1, token: "t", owner: "o" });
  const once = path.join(c.home, "..", "once");
  c.stub("docker", `[ -e '${once}' ] || { : >'${once}'; exit 1; }`);
  const r = c.ctl(["unlock", RD, "0"]);
  assert.ok(fs.existsSync(once), "the stand-in ran");
  assert.equal(r.status, 32, r.stdout);
});

test("lockctl never calls a lock stale while a container of the run's name exists, or when the owner or docker is unreadable", (t) => {
  const c = makeCtl(t);
  const old = {
    start: nowS() - 600 * 60,
    timeout_min: 1,
    token: "t",
    owner: "o",
  };
  c.writeOwner(old);
  const running = c.ctl(["unlock", RD, "0"], { FAKE_CONTAINER: "abc123" });
  assert.equal(running.status, 32);
  assert.ok(fs.existsSync(c.lockDir), "a container means a run is using it");
  const blind = c.ctl(["unlock", RD, "0"], { FAKE_PS_FAIL: "1" });
  assert.equal(blind.status, 32, "a failed docker call is not 'no container'");
  assert.ok(fs.existsSync(c.lockDir));
  fs.rmSync(path.join(c.lockDir, "owner"));
  fs.mkdirSync(path.join(c.lockDir, "owner"));
  const unreadable = c.ctl(["unlock", RD, "0"]);
  assert.equal(
    unreadable.status,
    33,
    "an owner that cannot be read is never stale",
  );
  assert.match(unreadable.stdout, /state=unknown/);
  fs.rmdirSync(path.join(c.lockDir, "owner"));
  fs.writeFileSync(path.join(c.lockDir, "owner"), "start=abc\ntimeout_min=\n");
  assert.equal(
    c.ctl(["unlock", RD, "0"]).status,
    33,
    "garbled fields are never stale",
  );
  assert.ok(fs.existsSync(c.lockDir));
});

const IMAGES = [
  "agent-skills-test:aaaaaaaaaaaa",
  "agent-skills-test:bbbbbbbbbbbb",
  "agent-skills-test:cccccccccccc",
  "agent-skills-test:<none>",
].join("\n");

test("lockctl prune removes only old agent-skills-test tags, by explicit name, never forcing or pruning globally", (t) => {
  const c = makeCtl(t);
  const r = c.ctl(["prune", "agent-skills-test:cccccccccccc"], {
    FAKE_IMAGES: IMAGES,
    FAKE_RUNNING_IMAGES: "agent-skills-test:bbbbbbbbbbbb",
  });
  assert.equal(r.status, 0, r.stderr);
  const calls = c.dockerCalls();
  assert.deepEqual(
    calls.filter((x) => x.startsWith("rmi")),
    ["rmi agent-skills-test:aaaaaaaaaaaa"],
    "only the old, unused tag is removed",
  );
  assert.ok(
    calls.every((x) => !/prune|\s-f\b|--force/.test(x)),
    calls.join(" | "),
  );
  assert.match(r.stdout, /kept \(current\): agent-skills-test:cccccccccccc/);
  assert.match(r.stdout, /kept \(in use\): agent-skills-test:bbbbbbbbbbbb/);
  assert.match(r.stdout, /skipped \(untagged\)/);
});

test("lockctl prune removes nothing when the search for locks fails, which is not the same as finding none (bug 27)", (t) => {
  const c = makeCtl(t);
  c.stub("find", "exit 1");
  const r = c.ctl(["prune", "agent-skills-test:cccccccccccc"], {
    FAKE_IMAGES: IMAGES,
  });
  assert.equal(r.status, 43, r.stdout);
  assert.match(r.stderr, /could not list the locks/);
  assert.deepEqual(
    c.dockerCalls().filter((x) => x.startsWith("rmi")),
    [],
  );
});

test("lockctl prune removes nothing while any run holds a lock, or when docker cannot be read", (t) => {
  const c = makeCtl(t);
  const env = { FAKE_IMAGES: IMAGES };
  const other = path.join(c.home, "agent-skills-test-other-1234abcd.lock");
  fs.mkdirSync(other);
  assert.equal(
    c.ctl(["prune", "agent-skills-test:cccccccccccc"]).status,
    0,
    "a lock directory with no owner file is held by nobody, so it blocks nothing (bug 27)",
  );
  fs.writeFileSync(path.join(other, "owner"), "start=1\n");
  const locked = c.ctl(["prune", "agent-skills-test:cccccccccccc"], env);
  assert.equal(locked.status, 40);
  assert.match(locked.stdout, /agent-skills-test-other-1234abcd\.lock/);
  fs.rmSync(path.join(c.home, "agent-skills-test-other-1234abcd.lock"), {
    recursive: true,
  });
  const noPs = c.ctl(["prune", "agent-skills-test:cccccccccccc"], {
    ...env,
    FAKE_PS_FAIL: "1",
  });
  assert.equal(noPs.status, 41);
  const noImages = c.ctl(["prune", "agent-skills-test:cccccccccccc"], {
    ...env,
    FAKE_IMAGES_FAIL: "1",
  });
  assert.equal(noImages.status, 41);
  assert.deepEqual(
    c.dockerCalls().filter((x) => x.startsWith("rmi")),
    [],
    "a refused prune removes nothing",
  );
  const fail = c.ctl(["prune", "agent-skills-test:cccccccccccc"], {
    ...env,
    FAKE_RMI_FAIL: "agent-skills-test:aaaaaaaaaaaa",
  });
  assert.equal(
    fail.status,
    42,
    "a tag that could not be removed is reported, not swallowed",
  );
  assert.match(fail.stderr, /could not remove: agent-skills-test:aaaaaaaaaaaa/);
});

// --- task.384: the host's load ------------------------------------------------------------------

const loadCalls = (r) => r.calls.filter((c) => c.includes("/proc/loadavg"));
const NO_WAIT = { TEST_REMOTE_LOAD_POLL_S: "0" };

test("a load below the threshold runs at once and shows the load and the containers", (t) => {
  const r = run(t, [], { STUB_LOAD: "7.99", STUB_NPROC: "8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(
    r.stdout,
    /server load before the run: 7\.99 on 8 cores \(threshold 8\)/,
  );
  assert.match(r.stdout, /other-container Up 2 hours/);
  assert.doesNotMatch(r.stdout, /checking again/);
  assert.equal(loadCalls(r).length, 1);
});

test("a load at the threshold that stays is exit 75 before any lock take or sync", (t) => {
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_LOAD: "8.00",
    TEST_REMOTE_LOAD_WAIT_MIN: "0",
  });
  assert.equal(r.status, 75, r.stderr);
  assert.match(
    r.stderr,
    /^✗ host-busy: load 8\.00 on 8 cores, at or above 8 for 0m; nothing was synced\./m,
  );
  assert.equal(sshCalls(r, "take").length, 0, "no lock take");
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")), "no sync");
});

test("TEST_REMOTE_MAX_LOAD replaces the core count as the threshold", (t) => {
  const env = {
    ...NO_WAIT,
    STUB_LOAD: "3.00",
    TEST_REMOTE_LOAD_WAIT_MIN: "0",
  };
  assert.equal(run(t, [], { ...env, TEST_REMOTE_MAX_LOAD: "2.5" }).status, 75);
  assert.equal(run(t, [], { ...env, TEST_REMOTE_MAX_LOAD: "3.5" }).status, 0);
});

test("a busy host that clears is waited for, then the run goes on", (t) => {
  const r = run(t, [], { ...NO_WAIT, STUB_LOAD_SEQ: "9 9 1" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.match(/checking again/g).length, 2);
  assert.equal(loadCalls(r).length, 3);
});

test("a busy host is re-checked once per waited minute, then given up on", (t) => {
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_LOAD: "9",
    TEST_REMOTE_LOAD_WAIT_MIN: "2",
  });
  assert.equal(r.status, 75, r.stderr);
  assert.equal(loadCalls(r).length, 3);
  assert.match(r.stderr, /for 2m/);
});

test("a load that cannot be read is said and does not block the run", (t) => {
  for (const env of [{ STUB_LOAD_FAIL: "1" }, { STUB_LOAD: "abc" }]) {
    const r = run(t, [], env);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /could not read the host's load; running anyway/);
  }
});

test("a host that stops answering after a busy reading is still waited for", (t) => {
  const clears = run(t, [], { ...NO_WAIT, STUB_LOAD_SEQ: "9 x 1" });
  assert.equal(clears.status, 0, clears.stderr);
  assert.equal(loadCalls(clears).length, 3);
  assert.doesNotMatch(clears.stdout, /running anyway/);
  const stays = run(t, [], {
    ...NO_WAIT,
    STUB_LOAD_SEQ: "9 x",
    TEST_REMOTE_LOAD_WAIT_MIN: "1",
  });
  assert.equal(stays.status, 75, stays.stderr);
  assert.match(stays.stderr, /stopped answering after 9 on 8 cores/);
  assert.ok(!stays.calls.some((c) => c.startsWith("rsync")));
});

test("a red run prints the load at its start and end; a green run prints neither", (t) => {
  const red = run(t, [], { STUB_RUN_STATUS: "1", STUB_LOAD_SEQ: "1.5 6.5" });
  assert.equal(red.status, 1);
  assert.match(red.stderr, /host load at start: 1\.5 on 8 cores/);
  assert.match(red.stderr, /host load at end: 6\.5 on 8 cores/);
  const gone = run(t, [], { STUB_RUN_STATUS: "255", STUB_LOAD_SEQ: "1.5 x" });
  assert.match(gone.stderr, /host load at end: unreadable/);
  const green = run(t, []);
  assert.doesNotMatch(green.stdout + green.stderr, /host load at/);
});

test("the container is stopped before the end load is read, which asks docker nothing", (t) => {
  const r = run(t, [], { STUB_RUN_STATUS: "255" });
  const runAt = r.calls.findIndex((c) => c.includes("remote-run.sh"));
  const after = r.calls.slice(runAt + 1);
  const killAt = after.findIndex((c) => c.includes("docker kill"));
  const loadAt = after.findIndex((c) => c.includes("/proc/loadavg"));
  assert.ok(killAt >= 0 && killAt < loadAt, r.calls.join(" | "));
  assert.doesNotMatch(after[loadAt], /docker/);
});

test("ssh's connect limit is past the read bound, so a slow handshake ends as no answer", (t) => {
  // A shorter one ends first with 255, which the wait reads as "cannot be read" and runs on.
  for (const [env, bound] of [
    [{}, 20],
    [{ TEST_REMOTE_LOAD_READ_S: "45" }, 45],
  ]) {
    const r = run(t, [], env);
    assert.equal(r.status, 0, r.stderr);
    const bounded = r.calls.filter(
      (c) => c.includes("/proc/loadavg") || c.includes("docker ps -a"),
    );
    assert.ok(bounded.length >= 3, r.calls.join(" | "));
    for (const call of bounded) {
      const limit = /ConnectTimeout=(\d+)/.exec(call);
      assert.ok(limit && Number(limit[1]) > bound, `${bound}s: ${call}`);
    }
  }
});

const checkCalls = (r) => r.calls.filter((c) => c.includes("docker ps -a"));

test("a container check that never answers inside the bound is exit 75 before any lock take or sync", (t) => {
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_CHECK_LATE: "1",
    TEST_REMOTE_LOAD_WAIT_MIN: "1",
    TEST_REMOTE_LOAD_READ_S: "2",
  });
  assert.equal(r.status, 75, r.stderr);
  assert.match(
    r.stderr,
    /^✗ host-busy: the host did not answer the container check .* for 1m; nothing was synced\./m,
  );
  assert.equal(checkCalls(r).length, 2, "asked again after the wait");
  assert.equal(sshCalls(r, "take").length, 0, "no lock take");
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")), r.calls.join(" | "));
});

test("a slow container check that then answers is waited for, then the run goes on", (t) => {
  // 5 s, not 2: the answering calls must not lose to a loaded machine.
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_CHECK_SEQ: "late ok",
    TEST_REMOTE_LOAD_READ_S: "5",
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.match(/checking again/g).length, 1);
  assert.ok(r.calls.some((c) => c.startsWith("rsync")));
});

test("a container check that stops answering after the lock is taken ends 75 and gives the lock back", (t) => {
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_CHECK_SEQ: "ok late",
    TEST_REMOTE_LOAD_WAIT_MIN: "0",
    TEST_REMOTE_LOAD_READ_S: "5",
  });
  assert.equal(r.status, 75, r.stderr);
  assert.equal(sshCalls(r, "take").length, 1);
  assert.equal(sshCalls(r, "release").length, 1, "the lock is given back");
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")), r.calls.join(" | "));
});

test("a wait spent holding the lock is at most three, whatever the wait setting", (t) => {
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_CHECK_SEQ: "ok late",
    TEST_REMOTE_LOAD_WAIT_MIN: "999",
    TEST_REMOTE_LOAD_READ_S: "3",
  });
  assert.equal(r.status, 75, r.stderr);
  assert.equal(r.stdout.match(/checking again/g).length, 3);
  assert.equal(sshCalls(r, "release").length, 1, "the lock is given back");
});

test("the container check and the load read share one wait budget", (t) => {
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_CHECK_SEQ: "late ok",
    STUB_LOAD: "9.00",
    TEST_REMOTE_LOAD_WAIT_MIN: "1",
    TEST_REMOTE_LOAD_READ_S: "5",
  });
  assert.equal(r.status, 75, r.stderr);
  assert.match(r.stderr, /host-busy: load 9\.00 on 8 cores, at or above 8/);
  assert.equal(r.stdout.match(/checking again/g).length, 1);
  assert.equal(sshCalls(r, "take").length, 0, "no lock take");
});

test("a host that is slow to answer the end load read cannot hold a red run", (t) => {
  // 5 s, not 2: the first read answers at once and must not lose to a loaded machine.
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_RUN_STATUS: "1",
    STUB_LOAD_SEQ: "1.5 late",
    TEST_REMOTE_LOAD_READ_S: "5",
  });
  assert.equal(r.status, 1, r.stderr);
  // An unbounded read would wait for the late answer and print its figure.
  assert.match(r.stderr, /host load at end: unreadable/);
});

test("a container list that hangs does not hold the wait, and the load line read is kept", (t) => {
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_LOAD_SEQ: "hung-list",
    TEST_REMOTE_LOAD_WAIT_MIN: "0",
    TEST_REMOTE_LOAD_READ_S: "5",
  });
  assert.equal(r.status, 75, r.stderr);
  assert.match(r.stderr, /host-busy: load 9\.50 on 8 cores, at or above 8/);
  // An unbounded read would wait for the rest of the list and print it.
  assert.doesNotMatch(r.stdout, /late-container/);
});

test("a host that does not answer the first load read inside the bound is waited for", (t) => {
  const clears = run(t, [], {
    ...NO_WAIT,
    STUB_LOAD_SEQ: "late 1",
    TEST_REMOTE_LOAD_READ_S: "5",
  });
  assert.equal(clears.status, 0, clears.stderr);
  assert.match(clears.stdout, /host-busy: the host does not answer/);
  assert.doesNotMatch(clears.stdout, /running anyway/);
  assert.equal(loadCalls(clears).length, 2);
  const stays = run(t, [], {
    ...NO_WAIT,
    STUB_LOAD_SEQ: "late",
    TEST_REMOTE_LOAD_WAIT_MIN: "0",
    TEST_REMOTE_LOAD_READ_S: "5",
  });
  assert.equal(stays.status, 75, stays.stderr);
  assert.ok(!stays.calls.some((c) => c.startsWith("rsync")));
});

test("a container that appears while the run waits stops it before any sync, and gives the lock back", (t) => {
  const r = run(t, [], {
    ...NO_WAIT,
    STUB_LOAD_SEQ: "9 1",
    STUB_CONTAINER_LATE: "abc123",
  });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /appeared/);
  assert.match(r.stderr, /docker rm -f agent-skills-test-/);
  assert.ok(!r.calls.some((c) => c.startsWith("rsync")), r.calls.join(" | "));
  assert.ok(!r.calls.some((c) => c.includes("remote-run.sh")));
  assert.ok(r.calls.some((c) => c.includes("bash -s -- release ")));
});

test("a bad load or heartbeat setting is exit 2 before any ssh", (t) => {
  for (const env of [
    { TEST_REMOTE_MAX_LOAD: "abc" },
    { TEST_REMOTE_LOAD_WAIT_MIN: "-1" },
    { TEST_REMOTE_HEARTBEAT_S: "59" },
    { TEST_REMOTE_HEARTBEAT_S: "soon" },
  ]) {
    const r = run(t, [], env);
    assert.equal(r.status, 2, `${JSON.stringify(env)}: ${r.stderr}`);
    assert.deepEqual(r.calls, []);
  }
  const least = run(t, [], { TEST_REMOTE_HEARTBEAT_S: "60" });
  assert.equal(least.status, 0, least.stderr);
});

// --- task.384: the lines the server's watchdog reads --------------------------------------------

test("the run's ssh session is fed a line every send interval", (t) => {
  const stubs = makeStubs(t);
  const ssh = path.join(stubs.dir, "ssh");
  // The container run reads two lines from the session's input, as remote-run.sh would.
  fs.writeFileSync(
    ssh,
    fs
      .readFileSync(ssh, "utf8")
      .replace(
        "  *remote-run.sh*)",
        `  *remote-run.sh*)\n    n=0; while [ $n -lt 2 ] && IFS= read -r -t 20 _; do n=$((n + 1)); done; echo "beats $n" >>"${stubs.log}"`,
      ),
  );
  const r = spawnSync("bash", [RUNNER], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    env: {
      ...baseEnv(),
      PATH: `${stubs.dir}:${process.env.PATH}`,
      TEST_REMOTE_HEARTBEAT_SEND_S: "1",
    },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(stubs.log, "utf8"), /^beats 2$/m);
});

test("the heartbeat writer does not hold a finished run open until its next line", (t) => {
  const started = Date.now();
  const r = run(t, []); // the default interval, 30 s
  assert.equal(r.status, 0, r.stderr);
  assert.ok(
    Date.now() - started < 25_000,
    loadSensitive(
      `the run took ${Date.now() - started} ms: it waited for the writer`,
    ),
  );
});

test("a runner killed with no cleanup stops sending, so the session's input ends", async (t) => {
  const stubs = makeStubs(t);
  const ssh = path.join(stubs.dir, "ssh");
  fs.writeFileSync(
    ssh,
    fs
      .readFileSync(ssh, "utf8")
      .replace(
        "  *remote-run.sh*)",
        `  *remote-run.sh*)\n    echo started >>"${stubs.log}"\n    while :; do IFS= read -r -t 20 _ || { rc=$?; break; }; done; [ "$rc" -gt 128 ] || echo input-ended >>"${stubs.log}"`,
      ),
  );
  const child = spawn("bash", [RUNNER], {
    cwd: REPO_ROOT,
    stdio: "ignore",
    detached: true, // its own group, so what it leaves behind can be swept
    env: {
      ...baseEnv(),
      PATH: `${stubs.dir}:${process.env.PATH}`,
      TEST_REMOTE_HEARTBEAT_SEND_S: "1",
    },
  });
  t.after(() => {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      /* the group is already empty */
    }
  });
  const logged = async (word) => {
    const until = Date.now() + 15_000;
    while (Date.now() < until) {
      if (fs.readFileSync(stubs.log, "utf8").split("\n").includes(word))
        return true;
      await new Promise((r) => setTimeout(r, 100));
    }
    return false;
  };
  assert.ok(await logged("started"), "the run call was reached");
  child.kill("SIGKILL");
  assert.ok(await logged("input-ended"), "the writer outlived its runner");
});

// --- task.384: --reclaim and the refusals that name it ------------------------------------------

const thisHost = () =>
  spawnSync("bash", ["-c", "hostname -s | tr -c 'A-Za-z0-9._-' '-'"], {
    encoding: "utf8",
  }).stdout;
const deadPid = () => spawnSync("true").pid;
const nowSec = () => Math.floor(Date.now() / 1000);
const described = ({
  host = thisHost(),
  pid = deadPid(),
  epoch = nowSec(),
  token,
  state = "live",
} = {}) =>
  `start=${epoch}\ntimeout_min=30\ntoken=${token ?? `${host}-${pid}-${epoch}`}\nowner=${host}/pid-${pid}\nage_s=5\nstate=${state}\n`;
const reclaimWith = (t, out, env = {}) =>
  run(t, ["--reclaim"], {
    STUB_DESCRIBE_STATUS: "0",
    STUB_DESCRIBE_OUT: out,
    ...env,
  });

test("--reclaim removes a dead run of this machine, passing the token it judged", (t) => {
  const host = thisHost();
  const pid = deadPid();
  const out = described({ host, pid, epoch: 1700000000 });
  const r = reclaimWith(t, out);
  assert.equal(r.status, 0, r.stderr);
  const [call, ...rest] = sshCalls(r, "reclaim");
  assert.equal(rest.length, 0);
  assert.ok(call.endsWith(`${host}-${pid}-1700000000`), call);
});

test("--reclaim takes a live pid that started after the lock as a reused one", (t) => {
  const r = reclaimWith(t, described({ pid: process.pid, epoch: 1000 }));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(sshCalls(r, "reclaim").length, 1);
});

test("--reclaim refuses, removing nothing, what it cannot show to be dead", (t) => {
  for (const [out, why] of [
    [described({ host: "other-laptop-" }), /another machine/],
    [described({ pid: process.pid, epoch: nowSec() }), /still running here/],
    ["owner=(no readable owner file)\nstate=unknown\n", /cannot be read/],
    [described({ token: "x;reboot" }), /token cannot be read/],
  ]) {
    const r = reclaimWith(t, out);
    assert.equal(r.status, 32, `${out}: ${r.stderr}`);
    assert.match(r.stderr, why);
    assert.match(r.stderr, /Nothing was removed/);
    assert.equal(sshCalls(r, "reclaim").length, 0);
  }
});

test("--reclaim with no lock is 30, passes lockctl's refusal through, and stands alone", (t) => {
  const none = run(t, ["--reclaim"]);
  assert.equal(none.status, 30, none.stderr);
  assert.equal(sshCalls(none, "reclaim").length, 0);
  const changed = reclaimWith(t, described(), { STUB_RECLAIM_STATUS: "50" });
  assert.equal(changed.status, 50);
  for (const args of [
    ["--reclaim", "--unlock"],
    ["--reclaim", "--run", "lint"],
    ["--reclaim", "--reap", "7"],
  ]) {
    const r = run(t, args);
    assert.equal(r.status, 2, `${args.join(" ")}: ${r.stderr}`);
    assert.deepEqual(r.calls, []);
  }
});

const BOTH_BY_HAND =
  /ssh \S+ "docker rm -f (agent-skills-test-\S+); chmod u\+rwx ~\/\1\.lock; rm -rf ~\/\1\.lock"/;

test("the container refusal names --reclaim only for a dead run of this machine", (t) => {
  const env = { STUB_CONTAINER: "abc123", STUB_DESCRIBE_STATUS: "0" };
  const dead = run(t, [], { ...env, STUB_DESCRIBE_OUT: described() });
  assert.equal(dead.status, 1);
  assert.match(dead.stderr, /npm run test:remote -- --reclaim/);
  for (const r of [
    run(t, [], {
      ...env,
      STUB_DESCRIBE_OUT: described({ host: "other-laptop-" }),
    }),
    run(t, [], { STUB_CONTAINER: "abc123" }), // a container with no lock
  ]) {
    assert.equal(r.status, 1);
    assert.doesNotMatch(r.stderr, /--reclaim/);
    assert.match(r.stderr, BOTH_BY_HAND);
  }
});

test("the lock refusal names --reclaim only for a dead run of this machine", (t) => {
  const held = (out) =>
    run(t, [], { STUB_LOCK_STATUS: "10", STUB_LOCK_OUT: out });
  const dead = held(described());
  assert.equal(dead.status, 1);
  assert.match(dead.stderr, /Clear it with: npm run test:remote -- --reclaim/);
  const theirs = held(described({ host: "other-laptop-" }));
  assert.equal(theirs.status, 1);
  assert.doesNotMatch(theirs.stderr, /--reclaim/);
  assert.match(theirs.stderr, BOTH_BY_HAND);
});

test("lockctl describe prints the owner and state, and is 30 with no lock", (t) => {
  const c = makeCtl(t);
  assert.equal(c.ctl(["describe", RD, "10"]).status, 30);
  c.writeOwner({ start: nowS(), timeout_min: 30, token: "tok-1", owner: "h" });
  const r = c.ctl(["describe", RD, "10"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^token=tok-1$/m);
  assert.match(r.stdout, /^state=live$/m);
});

const OWNER = {
  start: 1700000000,
  timeout_min: 30,
  token: "tok-1",
  owner: "h",
};

test("lockctl reclaim removes the container and then the lock of the judged owner", (t) => {
  const c = makeCtl(t);
  assert.equal(c.ctl(["reclaim", RD, "tok-1"]).status, 30, "no lock");
  c.writeOwner(OWNER);
  const r = c.ctl(["reclaim", RD, "tok-1"]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(c.dockerCalls().includes(`rm -f ${RD}`));
  assert.ok(!fs.existsSync(c.lockDir), "the lock is gone");
});

test("lockctl reclaim leaves a lock whose owner is not the one judged", (t) => {
  const c = makeCtl(t);
  c.writeOwner(OWNER);
  const r = c.ctl(["reclaim", RD, "tok-old"]);
  assert.equal(r.status, 50, r.stdout);
  assert.ok(
    !c.dockerCalls().some((x) => x.startsWith("rm ")),
    "nothing removed",
  );
  assert.ok(fs.existsSync(path.join(c.lockDir, "owner")));
});

test("lockctl reclaim leaves the lock when it changes hands during the container removal", (t) => {
  const c = makeCtl(t);
  c.writeOwner(OWNER);
  c.stub(
    "docker",
    `[ "$1" = rm ] && printf 'start=1\\ntimeout_min=30\\ntoken=tok-new\\nowner=h\\n' >"$LOCK_DIR/owner"; exit 0`,
  );
  const r = c.ctl(["reclaim", RD, "tok-1"]);
  assert.equal(r.status, 50, r.stdout);
  assert.match(
    fs.readFileSync(path.join(c.lockDir, "owner"), "utf8"),
    /token=tok-new/,
  );
});

test("lockctl reclaim keeps the lock when the container is still there or docker cannot say", (t) => {
  for (const env of [{ FAKE_CONTAINER: "abc123" }, { FAKE_PS_FAIL: "1" }]) {
    const c = makeCtl(t);
    c.writeOwner(OWNER);
    const r = c.ctl(["reclaim", RD, "tok-1"], env);
    assert.equal(r.status, 21, `${JSON.stringify(env)}: ${r.stdout}`);
    assert.ok(fs.existsSync(path.join(c.lockDir, "owner")), "the lock is kept");
    assert.doesNotMatch(r.stdout, /^reclaimed/m);
  }
});

// --- task.384: remote-run.sh, run for real against a fake docker --------------------------------

const REMOTE_RUN = path.join(
  REPO_ROOT,
  "scripts",
  "remote-test",
  "remote-run.sh",
);
const IMG = "agent-skills-test:0123456789ab";

/** A fake docker whose `run` lasts until `kill`, or ends on its own with FAKE_RUN_STATUS. */
function makeRemoteRun(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "remote-run-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const log = path.join(dir, "docker.log");
  fs.writeFileSync(log, "");
  fs.writeFileSync(
    path.join(dir, "docker"),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >>"${log}"
case "$1" in
  ps) [ -e "${dir}/killed" ] || [ -e "${dir}/gone" ] || echo abc123 ;;
  run)
    while [ $# -gt 0 ]; do [ "$1" = --cidfile ] && printf ownid >"$2"; shift; done
    [ -z "\${FAKE_FLOOD:-}" ] || head -c 1000000 /dev/zero >&2 &
    if [ -n "\${FAKE_RUN_STATUS:-}" ]; then sleep "\${FAKE_RUN_S:-0}"; : >"${dir}/gone"; exit "$FAKE_RUN_STATUS"; fi
    for _ in $(seq 200); do [ -e "${dir}/killed" ] && exit 137; sleep 0.1; done
    exit 99 ;;
  kill)
    if [ -n "\${FAKE_KILL_FAILS_ONCE:-}" ] && [ ! -e "${dir}/failed" ]; then : >"${dir}/failed"; exit 1; fi
    : >"${dir}/killed"; exit 0 ;;
esac
`,
    { mode: 0o755 },
  );
  const start = (
    hb,
    env = {},
    args = [RD, IMG, "20", String(hb), "ci:fast"],
  ) => {
    const child = spawn("bash", [REMOTE_RUN, ...args], {
      cwd: dir,
      stdio: ["pipe", "ignore", "pipe"],
      env: { ...baseEnv(), PATH: `${dir}:${process.env.PATH}`, ...env },
    });
    child.stdin.on("error", () => {});
    const done = new Promise((resolve) => child.on("close", resolve));
    const exited = new Promise((resolve) => child.on("exit", resolve));
    t.after(() => child.kill("SIGKILL"));
    return { child, done, exited };
  };
  const calls = () => fs.readFileSync(log, "utf8").split("\n").filter(Boolean);
  const killed = () => calls().filter((c) => c === `kill ${RD}`);
  return { dir, start, calls, killed };
}

test("remote-run.sh starts the named container with the limit inside it", async (t) => {
  const f = makeRemoteRun(t);
  const { child, done } = f.start(30, { FAKE_RUN_STATUS: "0" });
  child.stderr.resume();
  assert.equal(await done, 0);
  const [runCall] = f.calls();
  assert.match(
    runCall,
    new RegExp(
      `^run --rm --init --name ${RD} --cidfile \\S+/cid --user \\d+:\\d+ --cpu-shares 128 `,
    ),
  );
  assert.match(
    runCall,
    /agent-skills-test:0123456789ab timeout -k 30s 20m bash scripts\/remote-test\/container\.sh ci:fast$/,
  );
});

test("remote-run.sh stops the container when its input ends", async (t) => {
  const f = makeRemoteRun(t);
  const { child, done } = f.start(30);
  child.stderr.resume();
  child.stdin.end();
  assert.equal(await done, 137);
  assert.equal(f.killed().length, 1);
});

test("remote-run.sh stops the container when the lines stop but the input stays open", async (t) => {
  const f = makeRemoteRun(t);
  const { child, done } = f.start(1);
  child.stderr.resume();
  child.stdin.write("\n");
  assert.equal(await done, 137);
  assert.equal(f.killed().length, 1);
});

test("remote-run.sh leaves a run whose lines keep arriving, and exits with its status", async (t) => {
  const f = makeRemoteRun(t);
  const { child, done } = f.start(2, {
    FAKE_RUN_STATUS: "7",
    FAKE_RUN_S: "3",
  });
  child.stderr.resume();
  const beat = setInterval(() => child.stdin.write("\n"), 200);
  t.after(() => clearInterval(beat));
  assert.equal(await done, 7);
  clearInterval(beat);
  assert.deepEqual(f.killed(), []);
});

test("remote-run.sh kills before it reports: a stderr nobody reads cannot stop the kill", async (t) => {
  const f = makeRemoteRun(t);
  // stderr is not read until the kill is seen, so it fills, as it does when the client is silent.
  const { child, done } = f.start(30, { FAKE_FLOOD: "1" });
  child.stdin.end();
  const until = Date.now() + 15_000;
  while (f.killed().length === 0 && Date.now() < until)
    await new Promise((r) => setTimeout(r, 50));
  assert.equal(f.killed().length, 1, "docker kill was not reached");
  child.stderr.resume();
  await done;
});

test("remote-run.sh tries the kill again while the run is still going", async (t) => {
  const f = makeRemoteRun(t);
  const { child, done } = f.start(30, { FAKE_KILL_FAILS_ONCE: "1" });
  child.stderr.resume();
  child.stdin.end();
  assert.equal(await done, 137);
  assert.equal(f.killed().length, 2);
});

// A fake whose container outlives its `docker run` client: `alive` is the container.
function makeOrphan(t) {
  const f = makeRemoteRun(t);
  fs.writeFileSync(
    path.join(f.dir, "docker"),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >>"${f.dir}/docker.log"
case "$1" in
  run)
    while [ $# -gt 0 ]; do [ "$1" = --cidfile ] && printf ownid >"$2"; shift; done
    : >"${f.dir}/alive"; exit "\${FAKE_RUN_STATUS:-1}" ;;
  ps) [ ! -e "${f.dir}/alive" ] || echo abc123 ;;
  kill)
    [ -e "${f.dir}/alive" ] || exit 1
    for i in $(seq "\${FAKE_KILL_FAILS:-0}"); do mkdir "${f.dir}/failed$i" 2>/dev/null && exit 1; done
    rm -f "${f.dir}/alive" ;;
esac
`,
  );
  return f;
}

test("remote-run.sh stops a container its docker run left behind, and records it", async (t) => {
  // The input stays open, so the watcher is still reading when the run ends: the end-of-run stop is
  // the only one there is, and with a failed kill only its retry gets the container.
  for (const env of [{}, { FAKE_KILL_FAILS: "2" }]) {
    const f = makeOrphan(t);
    const { child, done } = f.start(30, env);
    child.stderr.resume();
    assert.equal(await done, 1);
    const until = Date.now() + 15_000;
    while (fs.existsSync(path.join(f.dir, "alive")) && Date.now() < until)
      await new Promise((r) => setTimeout(r, 50));
    assert.ok(
      !fs.existsSync(path.join(f.dir, "alive")),
      `the container is still there: ${JSON.stringify(env)}`,
    );
    assert.match(
      fs.readFileSync(path.join(f.dir, "watchdog.log"), "utf8"),
      /stopped/,
    );
  }
});

test("remote-run.sh stops a container that docker creates after the client is gone", async (t) => {
  const f = makeRemoteRun(t);
  fs.writeFileSync(
    path.join(f.dir, "docker"),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >>"${f.dir}/docker.log"
case "$1" in
  run)
    while [ $# -gt 0 ]; do [ "$1" = --cidfile ] && cid=$2; shift; done
    sleep 2; printf ownid >"$cid"
    for _ in $(seq 200); do [ -e "${f.dir}/killed" ] && exit 137; sleep 0.1; done
    exit 99 ;;
  ps) [ -e "${f.dir}/killed" ] || echo abc123 ;;
  kill) : >"${f.dir}/killed" ;;
esac
`,
  );
  const { child, done } = f.start(30);
  child.stderr.resume();
  child.stdin.end();
  assert.equal(await done, 137);
  assert.equal(f.killed().length, 1);
});

// This run's container is gone, its client lingers, and the next run has taken the name.
test("remote-run.sh leaves the next run's container, which has the same name", async (t) => {
  const f = makeRemoteRun(t);
  fs.writeFileSync(
    path.join(f.dir, "docker"),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >>"${f.dir}/docker.log"
case "$1" in
  run)
    while [ $# -gt 0 ]; do [ "$1" = --cidfile ] && printf ownid >"$2"; shift; done
    sleep 3; exit 137 ;;
  ps) case "$*" in *id=ownid*) ;; *) echo next-run ;; esac ;;
  kill) exit 0 ;;
esac
`,
  );
  const { child, done } = f.start(30);
  child.stderr.resume();
  child.stdin.end();
  assert.equal(await done, 137);
  assert.deepEqual(f.killed(), []);
  assert.ok(
    f.calls().some((c) => c.includes("id=ownid")),
    "the watcher asked about its own container",
  );
});

test("remote-run.sh records a container left behind that it cannot stop, and ends", async (t) => {
  const f = makeOrphan(t);
  // The pauses between tries are skipped here: the bound under test is the number of tries.
  fs.writeFileSync(path.join(f.dir, "sleep"), "#!/usr/bin/env bash\n", {
    mode: 0o755,
  });
  const { child, done } = f.start(30, { FAKE_KILL_FAILS: "100" });
  child.stderr.resume();
  assert.equal(await done, 1);
  assert.match(
    fs.readFileSync(path.join(f.dir, "watchdog.log"), "utf8"),
    /could not be confirmed stopped/,
  );
  assert.equal(f.killed().length, 30);
});

test("remote-run.sh refuses bad arguments with 2, before docker", async (t) => {
  const f = makeRemoteRun(t);
  for (const args of [
    [],
    ["other", IMG, "20", "60", "ci:fast"],
    [RD, "ubuntu:latest", "20", "60", "ci:fast"],
    [RD, IMG, "x", "60", "ci:fast"],
    [RD, IMG, "20", "0", "ci:fast"],
    [RD, IMG, "20", "60", "a;b"],
  ]) {
    const { child, done } = f.start(0, {}, args);
    child.stderr.resume();
    assert.equal(await done, 2, args.join(" "));
  }
  assert.deepEqual(f.calls(), []);
});
