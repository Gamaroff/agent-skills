"use strict";
/**
 * Offline guard for skills/colab-workstation/scripts/ (task.363, task.367): run.sh, colab-lib.sh and bootstrap.sh.
 *
 * `colab`, `ssh`, `rsync` and every privileged binary are stubs first on PATH, so nothing touches the
 * network, a Colab account or this machine's system directories. Behaviour is asserted from the
 * stubs' call log, the runner's exit status and what the generated scripts do when run, never from
 * source text.
 *
 * The `colab` stub keeps a session store per --config file, as the CLI does, so "which session exists
 * now" is state a test can read back rather than a canned answer.
 *
 * Run: node --test tests/test-colab-runner.test.js
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("node:assert/strict");
const test = require("node:test");
const { once } = require("node:events");
const { spawn, spawnSync } = require("child_process");
const { pathToFileURL } = require("node:url");

// The spawn timeout is the shared budget (tests/test-harness-concurrency.test.js fails on a literal).
let budget;
test.before(async () => {
  const { spawnBudget } = await import(
    pathToFileURL(
      path.join(__dirname, "..", "shared", "resources", "spawn-budget.mjs"),
    ).href
  );
  budget = spawnBudget("TEST_COLAB_RUNNER");
});

const REPO_ROOT = path.resolve(__dirname, "..");
// The runner names its lock directory and run directory after the checkout's basename, so a test
// that spelled `agent-skills` failed in any checkout named otherwise (CI parity runs in /work). The
// slug comes from the runner's own sanitiser, not a copy of it.
const PROJECT_SLUG = (() => {
  const r = spawnSync(
    "bash",
    [
      "-c",
      'source "$1" >/dev/null 2>&1; _colab_sanitize_slug "$(basename -- "$2")"',
      "slug",
      path.join(
        REPO_ROOT,
        "skills",
        "colab-workstation",
        "scripts",
        "resolve-colab-config.sh",
      ),
      fs.realpathSync(REPO_ROOT),
    ],
    { encoding: "utf8" },
  );
  const slug = r.stdout.trim();
  if (r.status !== 0 || !slug) {
    throw new Error(`could not derive the project slug: ${r.stderr}`);
  }
  return slug;
})();
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RUNNER = path.join(
  REPO_ROOT,
  "skills",
  "colab-workstation",
  "scripts",
  "run.sh",
);
const BOOTSTRAP = path.join(
  REPO_ROOT,
  "skills",
  "colab-workstation",
  "scripts",
  "bootstrap.sh",
);
const ED25519 = "ssh-ed25519 AAAAC3Nza test@test\n";

function tmp(t, prefix = "colab-runner-") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function script(file, body) {
  fs.writeFileSync(file, `#!/usr/bin/env bash\n${body}`, { mode: 0o755 });
}

/** A call is logged as tool, then each argument, separated by 0x1f: a space inside one survives. */
const LOG_FN = (log) =>
  `log() { local IFS=$'\\x1f'; printf '%s\\n' "$*" >>"${log}"; }\n`;

/** Logs whether the VM's lock is taken at this moment: lock-held or lock-free, then the caller. */
const LOCK_FN = (lock) =>
  `lockstate() { flock -n -E 75 "${lock}" true 2>/dev/null; if [ $? -eq 75 ]; then log lock-held "$1"; else log lock-free "$1"; fi; }\n`;

/**
 * publish DB FILE — writes the CLI's own store, the JSON file that the runner reads an endpoint from. DB
 * is the stubs' record of the running VMs, one "NAME ENDPOINT" a line, and ? is a VM that has no name.
 */
const PUBLISH_FN = `publish() {
  mkdir -p "$(dirname "$2")"
  { echo '{'; grep -v '^? ' "$1" | sed 's/^\\(.*\\) \\([^ ]*\\)$/"\\1": {"name": "\\1", "token": "s3cret", "endpoint": "\\2"}/' | paste -sd, -; echo '}'; } >"$2"
}\n`;

/**
 * bin/ holds the stubs, home/ a HOME with an ed25519 key, store/ the colab stub's sessions, vm/ the
 * directory of the VM's lock. The ssh stub runs the runner's lock command for real, on that directory.
 * The runner is the stubs' grandparent (runner -> timeout -> stub), which is how they signal it.
 */
function makeWorld(t) {
  const root = tmp(t);
  const bin = path.join(root, "bin");
  const home = path.join(root, "home");
  const store = path.join(root, "store");
  for (const d of [bin, path.join(home, ".ssh"), store])
    fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(home, ".ssh", "id_ed25519"), "key\n");
  fs.writeFileSync(path.join(home, ".ssh", "id_ed25519.pub"), ED25519);
  const log = path.join(root, "calls.log");
  fs.writeFileSync(log, "");
  const vmDir = path.join(root, "vm-lock");
  fs.mkdirSync(vmDir);
  const lock = path.join(vmDir, "run.lock");

  script(
    path.join(bin, "colab"),
    `${LOG_FN(log)}${LOCK_FN(lock)}${PUBLISH_FN}log colab "$@"
db="${store}/default"; file="$HOME/.config/colab-cli/sessions.json"
if [ "$1" = --config ]; then db="${store}/$(basename "$2")"; file="$2"; shift 2; fi
[ "$db" != "${store}/sessions.json" ] || db="${store}/default" # the CLI's own default file
touch "$db"
# The CLI writes its store only when it has a session to add, update or remove, so an empty file stays
# empty. A test that seeds the record has no file yet.
[ -e "$file" ] || [ ! -s "$db" ] || publish "$db" "$file"
before=$(cat "$db")
trap '[ "$(cat "$db")" = "$before" ] || publish "$db" "$file"' EXIT
cmd="$1"; shift
name=""
while [ $# -gt 0 ]; do case "$1" in -s) name="$2"; shift 2 ;; *) shift ;; esac; done
case "$cmd" in
  whoami) echo "someone@example.com"; exit "\${STUB_WHOAMI_STATUS:-0}" ;;
  sessions)
    n=$(($(cat "$db.reads" 2>/dev/null || echo 0) + 1)); echo "$n" >"$db.reads"
    [ "$n" != "\${STUB_LIST_FAIL_AT:-}" ] || { echo "[colab] backend error" >&2; exit 1; }
    # STUB_LIST_DOWN_FROM=N: no list can be read from the Nth on.
    [ "$n" -lt "\${STUB_LIST_DOWN_FROM:-999}" ] || { echo "[colab] backend error" >&2; exit 1; }
    # STUB_LIST_EMPTY_AT=N: the server's Nth list misses every VM, and the CLI removes a name it misses.
    if [ "$n" = "\${STUB_LIST_EMPTY_AT:-}" ]; then
      sed 's/^.* \\([^ ]*\\)$/? \\1/' "$db" >"$db.next"; mv "$db.next" "$db"
      echo "[colab] No active sessions found on server."; exit 0
    fi
    # STUB_EXPIRE_AT=N: the store is empty from the Nth read on.
    if [ -n "\${STUB_EXPIRE_AT:-}" ] && [ "$n" -ge "$STUB_EXPIRE_AT" ]; then : >"$db"; fi
    [ -s "$db" ] || { echo "[colab] No active sessions found on server."; exit 0; }
    # The CLI allows spaces in a name, so the endpoint is the last word of a line.
    while read -r l; do echo "[\${l% *}] \${l##* } | Hardware: CPU | Shape: STANDARD | Variant: DEFAULT"; done <"$db" ;;
  new)
    if [ -n "\${STUB_SIGNAL_NEW:-}" ]; then kill -"$STUB_SIGNAL_NEW" "$(ps -o ppid= -p "$PPID" | tr -d ' ')"; sleep 0.3; fi
    # STUB_NEW_RIVAL: someone else makes a VM under the same name while this create runs.
    [ -z "\${STUB_NEW_RIVAL:-}" ] || echo "$name ep-rival" >>"$db"
    if [ "\${STUB_NEW_STATUS:-0}" -ne 0 ]; then echo "? ep-orphan" >>"$db"; exit "$STUB_NEW_STATUS"; fi
    sleep "\${STUB_NEW_SECONDS:-0}"
    # A name has one VM in the CLI's store, the last one made.
    sed "s/^$name \\([^ ]*\\)$/? \\1/" "$db" >"$db.next"; mv "$db.next" "$db"
    # STUB_NEW_AS: the name the new VM has by the time the runner looks.
    echo "\${STUB_NEW_AS:-$name} ep-new-$$" >>"$db"; echo "\${STUB_NEW_SAYS:-[colab] Session READY.}" ;;
  stop)
    lockstate stop
    # A Ctrl-C reaches the runner and the subshell that waits for this stop.
    p=$PPID
    while [ -n "\${STUB_SIGNAL_STOP:-}" ]; do
      p=$(ps -o ppid= -p "$p" | tr -d ' ')
      case "$(ps -o args= -p "$p")" in *colab-workstation/scripts/run.sh*) kill -"$STUB_SIGNAL_STOP" "$p"; log signalled-in-stop ;; *) sleep 0.3; break ;; esac
    done
    # The CLI's traceback when it cannot reach Colab quotes its own source, "not found" included.
    [ "\${STUB_STOP_STATUS:-0}" -eq 0 ] || { echo "431 │ typer.echo(f\\"[colab] Session '{name}' not found.\\", err=True)" >&2; echo "ConnectionError" >&2; exit "$STUB_STOP_STATUS"; }
    # A session's name or its endpoint, as the CLI takes either. An endpoint is looked up in the server's
    # list, which misses the VM for the first STUB_STOP_MISSES stops.
    n=$(($(cat "$db.stops" 2>/dev/null || echo 0) + 1)); echo "$n" >"$db.stops"
    if ! grep -q "^$name " "$db" && [ "$n" -le "\${STUB_STOP_MISSES:-0}" ]; then echo "[colab] Session '$name' not found." >&2; exit 1; fi
    grep -qE "^$name | $name\$" "$db" || { echo "[colab] Session '$name' not found." >&2; exit 1; }
    grep -vE "^$name | $name\$" "$db" >"$db.next"; mv "$db.next" "$db" ;;
esac
exit 0
`,
  );

  script(
    path.join(bin, "ssh"),
    `# The real client ends on INT, TERM and HUP even when they were ignored at its start. Bash cannot take an
# ignored signal back, so perl does.
[ -n "\${SSH_SIGNALS:-}" ] || SSH_SIGNALS=1 exec perl -e '$SIG{$_} = "DEFAULT" for qw(INT TERM HUP); exec @ARGV' "$0" "$@"
${LOG_FN(log)}${LOCK_FN(lock)}${PUBLISH_FN}log ssh "$@"
sock=""; master=0; proxy=""; persist=0
for a in "$@"; do case "$a" in ControlPath=*) sock="\${a#ControlPath=}" ;; ProxyCommand=*) proxy="\${a#ProxyCommand=}" ;; ControlPersist=*) persist=1 ;; -M) master=1 ;; esac; done
# cli_says — the CLI's stderr under the ProxyCommand. OpenSSH 10.6p2 gives a ProxyCommand /dev/null for it
# when ControlPersist is set, and its own stderr otherwise; a redirection in the command wins.
cli_says() {
  case "$proxy" in
    *"2>>"*) eval "printf '%s\\n' \\"\\$1\\" >>\${proxy##*2>>}" ;;
    *) [ "$persist" = 1 ] || echo "$1" >&2 ;;
  esac
}
if [ "$master" = 1 ]; then
  trap 'publish "${store}/default" "$HOME/.config/colab-cli/sessions.json"' EXIT
  # In place of a NAME below, @ is the one name in the store: a plain run's name is not known beforehand.
  named=$(grep -v '^? ' "${store}/default" | head -1 | cut -d' ' -f1)
  [ "\${STUB_LOST:-}" != @ ] || STUB_LOST=$named
  [ "\${STUB_RECREATE:-}" != @ ] || STUB_RECREATE=$named
  # STUB_LOST=NAME: the VM runs on, but nothing has its name any more.
  if [ -n "\${STUB_LOST:-}" ]; then
    sed "s/^$STUB_LOST /? /" "${store}/default" >"${store}/lost"; mv "${store}/lost" "${store}/default"
  fi
  # The CLI's --proxy-mode creates a session that does not exist: STUB_RECREATE=NAME imitates it. The VM
  # that had the name has ended, unless STUB_LOST took the name from it.
  if [ -n "\${STUB_RECREATE:-}" ]; then
    cli_says "[colab] Creating runtime '$STUB_RECREATE'..."
    grep -v "^$STUB_RECREATE " "${store}/default" >"${store}/lost"; mv "${store}/lost" "${store}/default"
    # STUB_RECREATE_CUT: the connection ended after the server made the VM and before it had a name.
    if [ -n "\${STUB_RECREATE_CUT:-}" ]; then
      echo "? ep-recreated" >>"${store}/default"
    else
      echo "$STUB_RECREATE ep-recreated" >>"${store}/default"; cli_says "[colab] Session READY."
    fi
  fi
  # STUB_REPLACED=NAME: someone else made a VM under the name meanwhile, so the CLI creates nothing.
  [ -z "\${STUB_REPLACED:-}" ] || echo "$STUB_REPLACED ep-of-another-run" >"${store}/default"
  # STUB_TAKEN=NAME: the same, but the VM that had the name runs on without one.
  if [ -n "\${STUB_TAKEN:-}" ]; then
    sed "s/^$STUB_TAKEN /? /" "${store}/default" >"${store}/taken"
    echo "$STUB_TAKEN ep-of-another-run" >>"${store}/taken"; mv "${store}/taken" "${store}/default"
  fi
  [ -z "\${STUB_SIGNAL_CONNECT:-}" ] || kill -"$STUB_SIGNAL_CONNECT" "$(ps -o ppid= -p "$PPID" | tr -d ' ')"
  [ "\${STUB_MASTER_STATUS:-0}" -eq 0 ] || { echo "kex_exchange_identification" >&2; exit "$STUB_MASTER_STATUS"; }
  : >"$sock"; exit 0
fi
case "$*" in
  *"-O exit"*) rm -f "$sock"; exit 0 ;;
  *"pkill -TERM"*) exit 0 ;;
  *"run.lock"*)
    [ -z "\${STUB_LOCK_SILENT:-}" ] || exit 0
    cmd="\${*: -1}"
    exec bash -c "$(printf '%s' "$cmd" | sed -E "s|/var/lib/colab-workstation-[A-Za-z0-9._-]+|${vmDir}|g")" ;;
  *"bash -s"*)
    cat >"${root}/stdin.$$"
    if grep -q '^BOOTSTRAP_SCHEMA_VERSION=' "${root}/stdin.$$"; then
      log bootstrap; lockstate bootstrap
      # STUB_GROUP_SIGNAL: a Ctrl-C in the terminal, which reaches every process of the run.
      if [ -n "\${STUB_GROUP_SIGNAL:-}" ]; then kill -"$STUB_GROUP_SIGNAL" -- "-$(ps -o pgid= -p $$ | tr -d ' ')"; sleep 5; fi
      exit "\${STUB_BOOTSTRAP_STATUS:-0}"
    fi
    mv "${root}/stdin.$$" "${root}/suite.sh"; log suite; lockstate suite
    # STUB_SUITE_REPLACED=NAME: the VM expired under the suite, and another run made one of that name.
    [ -z "\${STUB_SUITE_REPLACED:-}" ] || echo "$STUB_SUITE_REPLACED ep-of-another-run" >"${store}/default"
    # STUB_SUITE_LOST: the VMs lose their names under the suite, and run on.
    if [ -n "\${STUB_SUITE_LOST:-}" ]; then sed 's/^[^ ]* /? /' "${store}/default" >"${store}/lost"; mv "${store}/lost" "${store}/default"; fi
    # STUB_SUITE_UNTIL=FILE: the suite runs until FILE exists.
    while [ -n "\${STUB_SUITE_UNTIL:-}" ] && [ ! -e "$STUB_SUITE_UNTIL" ]; do sleep 0.1; done
    if [ -n "\${STUB_SIGNAL_SUITE:-}" ]; then
      trap 'log suite-terminated; exit 143' TERM
      kill -"$STUB_SIGNAL_SUITE" "$(ps -o ppid= -p "$PPID" | tr -d ' ')"
      sleep 5 >/dev/null 2>&1 8>&- &
      wait $!
      log suite-ran-to-the-end
    fi
    exit "\${STUB_RUN_STATUS:-0}" ;;
esac
exit 0
`,
  );
  script(
    path.join(bin, "rsync"),
    `${LOG_FN(log)}${LOCK_FN(lock)}log rsync "$@"
lockstate rsync
if [ -n "\${STUB_SIGNAL_SYNC:-}" ]; then
  trap 'exit 143' TERM
  kill -"$STUB_SIGNAL_SYNC" "$(ps -o ppid= -p "$PPID" | tr -d ' ')"
  sleep 5 >/dev/null 2>&1 8>&- &
  wait $!
  log rsync-ran-to-the-end
fi
exit 0
`,
  );
  // The runner waits a second before it asks the CLI again. No stub needs that time.
  script(
    path.join(bin, "sleep"),
    `[ "$*" = 1 ] || PATH="\${PATH#*:}" exec sleep "$@"\n`,
  );
  // Only the lock command asks these two: is there a colabrunner on the VM, and is its suite running?
  script(path.join(bin, "id"), `[ -n "\${STUB_BUSY_STATUS:-}" ]\n`);
  script(path.join(bin, "pgrep"), `exit "\${STUB_BUSY_STATUS:-1}"\n`);
  script(
    path.join(bin, "npm"),
    `${LOG_FN(log)}log npm "$@"\nexit "\${STUB_NPM_STATUS:-0}"\n`,
  );

  const read = () =>
    fs
      .readFileSync(log, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => l.split("\x1f"));
  return { root, bin, home, store, log, lock, read };
}

/** This process's environment without the variables the runner reads. */
function baseEnv(world) {
  const { TEST_LOCAL: _local, INIT_CWD: _cwd, ...rest } = process.env;
  return {
    ...rest,
    HOME: world.home,
    PATH: `${world.bin}:${process.env.PATH}`,
  };
}

/** Run the runner in `world`; `calls` holds only what this run logged. */
function runIn(world, args, env = {}, runner = RUNNER) {
  fs.writeFileSync(world.log, "");
  const res = spawnSync("bash", [runner, ...args], {
    cwd: path.resolve(path.dirname(runner), "..", ".."),
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: { ...baseEnv(world), ...env },
  });
  return { ...res, calls: world.read(), world };
}

const run = (t, args, env) => runIn(makeWorld(t), args, env);

const seed = (world, name, store = "default") =>
  fs.writeFileSync(path.join(world.store, store), `${name} ep-1\n`);
const colabCalls = (r, sub) =>
  r.calls.filter((c) => c[0] === "colab" && c.includes(sub));
const sshCalls = (r) => r.calls.filter((c) => c[0] === "ssh");
const masterCalls = (r) => sshCalls(r).filter((c) => c.includes("-M"));
const has = (r, tool) => r.calls.some((c) => c[0] === tool);
const option = (call, name) => {
  const hit = call.find((a) => a.startsWith(`${name}=`));
  return hit && hit.slice(name.length + 1);
};
const sessionOf = (call) => call[call.indexOf("-s") + 1];
/** The running VMs of the default store, as [name, endpoint] pairs. */
const vmsIn = (world) =>
  fs
    .readFileSync(path.join(world.store, "default"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split(/ (?=\S+$)/));
/** The VM behind a name in the default store, or undefined. */
const endpointOf = (world, name) => vmsIn(world).find(([n]) => n === name)?.[1];
/** What the one stop command in a run's output would stop. */
const printedStop = (r) => {
  const hits = [...r.stderr.matchAll(/colab stop -s (\S+)/g)];
  assert.equal(hits.length, 1, r.stderr);
  return hits[0][1];
};
/** The order of the steps that matter, from the call log. */
const steps = (r) =>
  r.calls.flatMap((c) => {
    if (c[0] === "colab")
      return c.includes("new") ? ["new"] : c.includes("stop") ? ["stop"] : [];
    if (c[0] === "ssh") return c.includes("-M") ? ["connect"] : [];
    return ["bootstrap", "suite"].includes(c[0]) ? [c[0]] : [];
  });

/** The argv a shell makes of the master's ProxyCommand, after ssh's own %% expansion. */
function proxyArgv(call) {
  const cmd = option(call, "ProxyCommand")
    .replaceAll("%%", "%")
    .replace(/ 2>>\S+$/, ""); // the run's own log, which is gone by now
  const r = spawnSync("bash", ["-c", `printf '%s\\n' ${cmd}`], {
    encoding: "utf8",
  });
  return r.stdout.split("\n").filter(Boolean);
}

// --- arguments ----------------------------------------------------------------------------------

test("bad arguments exit 2 before any colab, ssh or rsync call", (t) => {
  for (const args of [
    ["--run", "x;y"],
    ["--run", ""],
    ["--run", "a b"],
    ["--run", "$(id)"],
    ["--run", "-bad"],
    ["--run"],
    ["--session", "../bad"],
    ["--session", "-x"],
    ["--session"],
    ["--keep", "--stop"],
    ["--timeout-min", "0"],
    ["--timeout-min", "00"],
    ["--timeout-min", "abc"],
    ["--timeout-min", "10000"],
    ["--timeout-min"],
    ["--gpu", "T4;x"],
    ["--gpu"],
    ["--colab-config"],
    ["--identity"],
    ["--nope"],
  ]) {
    const r = run(t, args);
    assert.equal(
      r.status,
      2,
      `${args.join(" ")}: got ${r.status}: ${r.stderr}`,
    );
    assert.deepEqual(r.calls, [], `${args.join(" ")} must call nothing`);
  }
});

test("--help prints the whole header and calls nothing", (t) => {
  const r = run(t, ["--help"]);
  assert.equal(r.status, 0);
  for (const o of ["--keep", "--stop", "--colab-config", "--high-mem"])
    assert.ok(r.stdout.includes(o), `--help must name ${o}`);
  assert.deepEqual(r.calls, []);
});

test("the limit defaults to 30m, or 75m with ci; a leading zero is decimal and a flag wins", (t) => {
  const limitOf = (...args) => {
    const r = run(t, args);
    assert.equal(r.status, 0, r.stderr);
    const suite = fs.readFileSync(path.join(r.world.root, "suite.sh"), "utf8");
    return suite.match(/timeout -k 30s (\d+)m /)[1];
  };
  assert.equal(limitOf(), "30");
  assert.equal(limitOf("--run", "ci"), "75");
  assert.equal(limitOf("--run", "lint", "--run", "ci"), "75");
  assert.equal(limitOf("--run", "ci", "--timeout-min", "20"), "20");
  assert.equal(limitOf("--timeout-min", "08"), "8");
});

// --- preflight ----------------------------------------------------------------------------------

test("only an RSA key, no key, or an RSA --identity exits 2 naming ssh-keygen, before any VM", (t) => {
  const world = makeWorld(t);
  const ssh = path.join(world.home, ".ssh");
  for (const f of fs.readdirSync(ssh)) fs.rmSync(path.join(ssh, f));
  const none = runIn(world, []);
  fs.writeFileSync(path.join(ssh, "id_rsa"), "key\n");
  fs.writeFileSync(path.join(ssh, "id_rsa.pub"), "ssh-rsa AAAA x\n");
  const rsaOnly = runIn(world, []);
  const rsaNamed = runIn(world, ["--identity", path.join(ssh, "id_rsa")]);
  for (const r of [none, rsaOnly, rsaNamed]) {
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /ssh-keygen -t ed25519/);
    assert.deepEqual(r.calls, []);
  }
});

test("a missing colab CLI exits 2, names it, and never runs locally", (t) => {
  const world = makeWorld(t);
  fs.rmSync(path.join(world.bin, "colab"));
  // Only system directories after the stubs: a developer's own colab lives elsewhere on PATH.
  const r = runIn(world, [], { PATH: `${world.bin}:/usr/bin:/bin` });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /'colab' is not installed/);
  assert.deepEqual(r.calls, []);
});

test("a failing `colab whoami` exits 1 before any VM, though `colab sessions` exits 0", (t) => {
  const r = run(t, [], { STUB_WHOAMI_STATUS: "1" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not signed in/);
  assert.match(r.stderr, /TEST_LOCAL=1/);
  assert.equal(colabCalls(r, "new").length, 0);
  assert.ok(!has(r, "ssh") && !has(r, "npm"));
  assert.doesNotMatch(
    r.stdout + r.stderr,
    /someone@example\.com/,
    "the account's address is never printed",
  );
});

test("TEST_LOCAL=1 runs each script here, stops at the first failure, and never calls colab or ssh", (t) => {
  const args = ["--run", "a", "--run", "b"];
  const ok = run(t, args, { TEST_LOCAL: "1" });
  assert.equal(ok.status, 0);
  assert.deepEqual(ok.calls, [
    ["npm", "run", "a"],
    ["npm", "run", "b"],
  ]);
  const red = run(t, args, { TEST_LOCAL: "1", STUB_NPM_STATUS: "3" });
  assert.equal(red.status, 3);
  assert.deepEqual(red.calls, [["npm", "run", "a"]]);
});

// --- lifecycle ----------------------------------------------------------------------------------

test("a plain run creates a VM, runs the suite, stops the VM and exits with the suite's status", (t) => {
  // 75 is also what the VM's lock answers when it is taken: from a script it is only a status.
  for (const status of [0, 1, 3, 75, 124, 255]) {
    const r = run(t, [], { STUB_RUN_STATUS: String(status) });
    assert.equal(r.status, status, `suite status ${status}: ${r.stderr}`);
    assert.deepEqual(
      steps(r),
      ["new", "connect", "bootstrap", "suite", "stop"],
      `suite status ${status}`,
    );
    assert.match(sessionOf(colabCalls(r, "stop")[0]), /^ep-new-/);
    assert.equal(
      fs.readFileSync(path.join(r.world.store, "default"), "utf8"),
      "",
      "no session is left",
    );
    const socket = option(masterCalls(r)[0], "ControlPath");
    assert.ok(!fs.existsSync(socket), "the connection is closed");
  }
});

test("the tree is synced after the bootstrap and before the suite", (t) => {
  const r = run(t, []);
  const order = r.calls
    .map((c) => c[0])
    .filter((c) => ["bootstrap", "rsync", "suite"].includes(c));
  assert.equal(order[0], "bootstrap");
  assert.equal(order.at(-1), "suite");
  assert.ok(order.filter((c) => c === "rsync").length >= 2, "tree and .git");
});

test("--keep leaves the VM running and says how to stop it; the next --keep run finds it", (t) => {
  const world = makeWorld(t);
  const first = runIn(world, ["--keep"]);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(colabCalls(first, "stop").length, 0);
  const name = sessionOf(colabCalls(first, "new")[0]);
  assert.equal(printedStop(first), endpointOf(world, name), first.stderr);

  const second = runIn(world, ["--keep"], { STUB_RUN_STATUS: "1" });
  assert.equal(second.status, 1);
  assert.equal(colabCalls(second, "new").length, 0, "attached, not created");
  assert.equal(colabCalls(second, "stop").length, 0);
  assert.equal(proxyArgv(masterCalls(second)[0]).includes(name), true);
});

test("a run that ends early and leaves its VM running says how to stop it", (t) => {
  for (const env of [
    { STUB_BOOTSTRAP_STATUS: "1" },
    { STUB_MASTER_STATUS: "255" },
    { STUB_SIGNAL_SUITE: "TERM" },
  ]) {
    const world = makeWorld(t);
    const r = runIn(world, ["--keep"], env);
    const why = `${JSON.stringify(env)}: ${r.stderr}`;
    assert.notEqual(r.status, 0, why);
    assert.equal(colabCalls(r, "stop").length, 0, why);
    const name = sessionOf(colabCalls(r, "new")[0]);
    assert.equal(printedStop(r), endpointOf(world, name), why);
  }
  const plain = run(t, []);
  assert.doesNotMatch(plain.stderr, /still running/, "a stopped VM is not");
});

test("an existing session is not created, and is stopped only with --stop", (t) => {
  for (const status of ["0", "1"]) {
    const world = makeWorld(t);
    seed(world, "mine");
    const left = runIn(world, ["--session", "mine"], {
      STUB_RUN_STATUS: status,
    });
    assert.equal(left.status, Number(status), left.stderr);
    assert.deepEqual(steps(left), ["connect", "bootstrap", "suite"]);

    const stopped = runIn(world, ["--session", "mine", "--stop"], {
      STUB_RUN_STATUS: status,
    });
    assert.equal(stopped.status, Number(status));
    assert.deepEqual(steps(stopped), ["connect", "bootstrap", "suite", "stop"]);
  }
});

test("a session name must match exactly: another one that contains it is not used", (t) => {
  const world = makeWorld(t);
  // 1 and 01 are one number, and a name can hold a space.
  for (const [other, name] of [
    ["mine-2", "mine"],
    ["mine 2", "mine"],
    ["2 mine", "mine"],
    ["01", "1"],
    ["1e1", "10"],
  ]) {
    seed(world, other);
    const r = runIn(world, ["--session", name]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(colabCalls(r, "new").length, 1, `${other} is not ${name}`);
    assert.deepEqual(vmsIn(world), [[other, "ep-1"]], "it is untouched");
  }
});

test("two plain runs use different sessions, two --keep runs the same one, and --rm is for the plain run only", (t) => {
  const go = (args) => {
    const r = run(t, args);
    assert.equal(r.status, 0, r.stderr);
    return {
      name: sessionOf(colabCalls(r, "new")[0]),
      rm: proxyArgv(masterCalls(r)[0]).includes("--rm"),
    };
  };
  const [a, b] = [go([]), go([])];
  const [k, l] = [go(["--keep"]), go(["--keep"])];
  assert.notEqual(a.name, b.name);
  assert.equal(k.name, l.name);
  assert.deepEqual([a.rm, b.rm, k.rm, l.rm], [true, true, false, false]);

  const world = makeWorld(t);
  seed(world, "mine");
  const attached = runIn(world, ["--session", "mine", "--stop"]);
  assert.ok(!proxyArgv(masterCalls(attached)[0]).includes("--rm"));
});

test("a run that made a named VM and is then refused it leaves it to the run that has it", async (t) => {
  const world = makeWorld(t);
  const holder = spawn("flock", [world.lock, "sh", "-c", "echo held; cat"], {
    stdio: ["pipe", "pipe", "inherit"],
  });
  await once(holder.stdout, "data");
  const refused = runIn(world, ["--session", "mine"]);
  holder.stdin.end();
  await once(holder, "close");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /another run is using/);
  assert.deepEqual(steps(refused), ["new", "connect"], "no stop");
  // The CLI stops a --rm session by name when its connection closes, which the stub cannot show.
  assert.ok(!proxyArgv(masterCalls(refused)[0]).includes("--rm"));

  const alone = run(t, ["--session", "mine"]);
  assert.equal(alone.status, 0, alone.stderr);
  assert.equal(steps(alone).at(-1), "stop", "without --rm it is still stopped");
});

test("a TERM or Ctrl-C while `colab new` is running still stops the VM it made", (t) => {
  for (const sig of ["TERM", "INT"])
    for (const args of [[], ["--keep"]]) {
      const r = run(t, args, { STUB_SIGNAL_NEW: sig });
      assert.equal(r.status, 130, `${sig}: ${r.stderr}`);
      assert.deepEqual(steps(r), ["new", "stop"], `${sig} ${args}`);
      assert.equal(vmsIn(r.world).length, 0, `${sig} ${args}: ${r.stderr}`);
      assert.doesNotMatch(r.stderr, /not created cleanly/);
    }
});

test("a failed create exits 1, and lists sessions so one with no name can be found", (t) => {
  const r = run(t, [], { STUB_NEW_STATUS: "1" });
  assert.equal(r.status, 1);
  assert.ok(!has(r, "ssh"));
  assert.equal(colabCalls(r, "stop").length, 1);
  assert.match(r.stderr, /\[\?\] ep-orphan/);
});

test("a signal during the suite ends it at once: a plain VM is stopped, a kept one has its suite killed", (t) => {
  const killed = (r) => sshCalls(r).filter((c) => /pkill -TERM/.test(c.at(-1)));
  const plain = run(t, [], { STUB_SIGNAL_SUITE: "TERM" });
  assert.equal(plain.status, 130, plain.stderr);
  assert.equal(colabCalls(plain, "stop").length, 1);
  assert.ok(!has(plain, "suite-ran-to-the-end"), "no waiting for the suite");

  const kept = run(t, ["--keep"], { STUB_SIGNAL_SUITE: "TERM" });
  assert.equal(kept.status, 130);
  assert.equal(colabCalls(kept, "stop").length, 0);
  assert.equal(killed(kept).length, 1);
  assert.ok(!has(kept, "suite-ran-to-the-end"));
});

test("a signal during the sync ends it at once and stops the VM", (t) => {
  const r = run(t, [], { STUB_SIGNAL_SYNC: "TERM" });
  assert.equal(r.status, 130, r.stderr);
  assert.deepEqual(steps(r), ["new", "connect", "bootstrap", "stop"]);
  assert.equal(r.calls.filter((c) => c[0] === "rsync").length, 1);
  assert.ok(!has(r, "rsync-ran-to-the-end"), "no waiting for the copy");
});

test("on a kept VM the limit kills the suite, and a dropped connection says it may still run", (t) => {
  const pkills = (r) =>
    sshCalls(r).filter((c) => /pkill -TERM/.test(c.at(-1))).length;
  const limit = run(t, ["--keep"], { STUB_RUN_STATUS: "124" });
  assert.equal(limit.status, 124);
  assert.equal(pkills(limit), 1);
  const dropped = run(t, ["--keep"], { STUB_RUN_STATUS: "255" });
  assert.equal(dropped.status, 255);
  assert.equal(pkills(dropped), 0);
  assert.match(dropped.stderr, /may keep running/);
  const red = run(t, ["--keep"], { STUB_RUN_STATUS: "1" });
  assert.equal(pkills(red), 0, "an ordinary failure has nothing to kill");
});

test("a failed `colab stop` is reported with the command to run, and keeps the run's status", (t) => {
  for (const status of ["0", "1"]) {
    const r = run(t, [], { STUB_STOP_STATUS: "1", STUB_RUN_STATUS: status });
    assert.equal(r.status, Number(status));
    assert.equal(printedStop(r), vmsIn(r.world)[0][1], r.stderr);
    assert.doesNotMatch(r.stderr, /already stopped/);
  }
  // Under a name that other runs can use, the command names the VM itself.
  const world = makeWorld(t);
  seed(world, "mine");
  const args = ["--session", "mine", "--stop"];
  const shared = runIn(world, args, { STUB_STOP_STATUS: "1" });
  assert.match(shared.stderr, /colab stop -s ep-1\b/);
});

test("a failed bootstrap or connection exits 1 without a suite, and still stops the VM", (t) => {
  for (const env of [
    { STUB_BOOTSTRAP_STATUS: "1" },
    { STUB_MASTER_STATUS: "255" },
  ]) {
    const r = run(t, [], env);
    assert.equal(r.status, 1, r.stderr);
    assert.ok(!has(r, "suite") && !has(r, "rsync"));
    assert.equal(colabCalls(r, "stop").length, 1);
  }
});

// --- overlap and expiry ---------------------------------------------------------------------------

test("a run holds the VM from before the bootstrap until after the stop, then frees it", (t) => {
  const world = makeWorld(t);
  seed(world, "mine");
  const r = runIn(world, ["--session", "mine", "--stop"]);
  assert.equal(r.status, 0, r.stderr);
  const held = r.calls.filter((c) => c[0] === "lock-held").map((c) => c[1]);
  assert.deepEqual([...new Set(held)], ["bootstrap", "rsync", "suite", "stop"]);
  assert.ok(!has(r, "lock-free"));
  const after = spawnSync("flock", ["-w", "10", world.lock, "true"]);
  assert.equal(after.status, 0, "the lock is free once the run has ended");
});

test("a VM another run holds, or whose suite outlived its run, is refused before anything is sent; --stop leaves it alone", async (t) => {
  for (const extra of [[], ["--stop"]])
    for (const by of ["lock", "suite"]) {
      const world = makeWorld(t);
      seed(world, "mine");
      let holder;
      if (by === "lock") {
        holder = spawn("flock", [world.lock, "sh", "-c", "echo held; cat"], {
          stdio: ["pipe", "pipe", "inherit"],
        });
        await once(holder.stdout, "data");
      }
      const r = runIn(
        world,
        ["--session", "mine", ...extra],
        by === "suite" ? { STUB_BUSY_STATUS: "0" } : {},
      );
      if (holder) {
        holder.stdin.end();
        await once(holder, "close");
      }
      const why = `${by} ${extra}: ${r.stderr}`;
      assert.equal(r.status, 1, why);
      assert.match(r.stderr, /another run is using/, why);
      assert.doesNotMatch(
        r.stderr,
        /colab stop/,
        "a stop command here would end the other run",
      );
      assert.deepEqual(steps(r), ["connect"], why);
      assert.ok(!has(r, "rsync"), why);
    }
});

test("a lock that gives no clear answer is not read as held, and --stop does not stop that VM", (t) => {
  for (const env of [{ STUB_BUSY_STATUS: "255" }, { STUB_LOCK_SILENT: "1" }]) {
    const world = makeWorld(t);
    seed(world, "mine");
    const r = runIn(world, ["--session", "mine", "--stop"], env);
    const why = `${JSON.stringify(env)}: ${r.stderr}`;
    assert.equal(r.status, 1, why);
    assert.match(r.stderr, /could not lock/, why);
    assert.deepEqual(steps(r), ["connect"], why);
    assert.ok(!has(r, "rsync"), why);
  }
});

test("a run that never got an existing VM's lock prints no command to stop it", (t) => {
  for (const env of [
    { STUB_MASTER_STATUS: "255" },
    { STUB_BUSY_STATUS: "255" },
  ]) {
    const world = makeWorld(t);
    seed(world, "mine");
    const r = runIn(world, ["--session", "mine"], env);
    const why = `${JSON.stringify(env)}: ${r.stderr}`;
    assert.equal(r.status, 1, why);
    assert.doesNotMatch(r.stderr, /colab stop|still running/, why);
  }
  const world = makeWorld(t);
  seed(world, "mine");
  const ran = runIn(world, ["--session", "mine"]);
  assert.equal(printedStop(ran), "ep-1", "a run that had it does");
});

test("the stop command a run prints names the VM it used, whoever has the session name by then", (t) => {
  const world = makeWorld(t);
  seed(world, "mine");
  const r = runIn(world, ["--session", "mine"], {
    STUB_SUITE_REPLACED: "mine",
    STUB_RUN_STATUS: "255",
  });
  assert.equal(r.status, 255, r.stderr);
  assert.equal(printedStop(r), "ep-1", r.stderr);
});

test("a run keeps its claim on the VM it made when another VM takes the name while it connects", (t) => {
  for (const keep of [false, true]) {
    const world = makeWorld(t);
    const args = ["--session", "mine", ...(keep ? ["--keep"] : [])];
    const r = runIn(world, args, { STUB_TAKEN: "mine" });
    const why = `keep=${keep}: ${r.stderr}`;
    assert.equal(r.status, 1, why);
    assert.deepEqual(steps(r), ["new", "connect", ...(keep ? [] : ["stop"])]);
    const left = fs.readFileSync(path.join(world.store, "default"), "utf8");
    assert.match(left, /^mine ep-of-another-run$/m, `${why}: not its VM`);
    const own = endpointOf(world, "?");
    if (keep) {
      assert.match(own, /^ep-new-/, why);
      assert.match(r.stderr, /still running/, why);
      assert.ok(r.stderr.includes(`colab stop -s ${own} `), why);
    } else {
      assert.equal(own, undefined, `${why}: its own VM is stopped`);
      assert.doesNotMatch(r.stderr, /still running/, why);
    }
  }
});

test("a run that could not tell which VM it made does not stop another by the name", (t) => {
  // Connecting to a name that is gone would make one more VM, so the run ends there and lists what is
  // running.
  const r = run(t, ["--session", "mine"], { STUB_NEW_AS: "?" });
  assert.equal(r.status, 1, r.stderr);
  assert.deepEqual(steps(r), ["new"], r.stderr);
  assert.match(r.stderr, /could not find the new Colab session mine/);
  assert.match(r.stderr, /\[\?\] ep-new-/);
  // A plain run's name is its own, so it may try that; it finds nothing, and the VM is still listed.
  const plain = run(t, [], { STUB_NEW_AS: "?" });
  assert.equal(plain.status, 1, plain.stderr);
  assert.deepEqual(steps(plain), ["new", "stop"], plain.stderr);
  assert.match(plain.stderr, /\[\?\] ep-new-/);
});

test("no list is read between a create and its claim, so a wrong one cannot lose the new VM", (t) => {
  // A list that misses the new VM makes the CLI remove its name, and reading it again finds nothing.
  for (const env of [
    { STUB_LIST_FAIL_AT: "2" },
    { STUB_LIST_EMPTY_AT: "2" },
    { STUB_LIST_DOWN_FROM: "2" },
  ])
    for (const [args, status] of [
      [[], 0],
      [["--session", "mine"], 1], // it asks after connecting whether the name is still its own
    ]) {
      const r = run(t, args, env);
      const why = `${args} ${JSON.stringify(env)}: ${r.stderr}`;
      assert.equal(r.status, status, why);
      assert.equal(colabCalls(r, "new").length, 1, why);
      assert.deepEqual(vmsIn(r.world), [], why);
      assert.doesNotMatch(r.stderr, /not created cleanly/, why);
    }
});

/** Runs a script that has sourced colab-lib.sh. */
const lib = (body, args = []) =>
  spawnSync(
    "bash",
    [
      "-c",
      `. "$0" || exit 9; ${body}`,
      path.join(
        REPO_ROOT,
        "skills",
        "colab-workstation",
        "scripts",
        "colab-lib.sh",
      ),
      ...args,
    ],
    { encoding: "utf8", timeout: budget.timeoutMs },
  );

test("a stored endpoint is read by the exact name, a store that is being written is read again, and no token is shown", (t) => {
  const file = path.join(tmp(t), "sessions.json");
  const read = (name) => lib('colab_stored_endpoint "$1" "$2"', [file, name]);
  const none = read("1");
  assert.deepEqual([none.status, none.stdout], [0, ""], "no store yet");
  const store = JSON.stringify({
    "01": { token: "s3cret", endpoint: "ep-1" },
    "my vm": { token: "s3cret", endpoint: "ep-2" },
  });
  fs.writeFileSync(file, store);
  assert.equal(read("01").stdout, "ep-1\n");
  for (const name of ["1", "my", "toString"]) {
    const r = read(name);
    assert.deepEqual([r.status, r.stdout], [0, ""], name);
  }
  // The CLI empties the file and then writes it. It reads a file that stays empty as no sessions.
  for (const [partial, status] of [
    ["", 0],
    ["\n", 0],
    ['{"01": {"token": "s3cret", "end', 1],
  ]) {
    fs.writeFileSync(file, partial);
    const cut = read("01");
    assert.deepEqual([cut.status, cut.stdout], [status, ""], partial);
    assert.doesNotMatch(cut.stderr, /s3cret/);
    fs.writeFileSync(file, partial);
    const healed = lib(
      '{ sleep 0.5; printf %s "$3" >"$1"; } & colab_stored_endpoint "$1" "$2"',
      [file, "01", store],
    );
    assert.deepEqual([healed.status, healed.stdout], [0, "ep-1\n"]);
  }
});

test("the real ssh client puts what the CLI says under the connection into the proxy log", (t) => {
  // Not a stub: with ControlPersist, ssh gives the ProxyCommand /dev/null for its stderr, so a runner that
  // looks in ssh's own output finds nothing. The fake CLI ends at once and no host is contacted.
  const dir = tmp(t);
  const cli = path.join(dir, "fake colab 100%");
  const log = path.join(dir, "proxy log 50%h");
  script(cli, 'echo "[colab] Creating runtime $5" >&2; exit 1\n');
  const r = lib(
    'COLAB_CLI=("$1"); colab_master_args "$2/s" mine "$2/key" "$3"; exec ssh -F none "${COLAB_MASTER[@]}" "$COLAB_HOST" </dev/null',
    [cli, dir, log],
  );
  assert.equal(r.status, 255, r.stderr);
  assert.doesNotMatch(r.stderr, /Creating runtime/);
  assert.match(fs.readFileSync(log, "utf8"), /^\[colab\] Creating runtime/);
});

test("signals during the cleanup, and a reader that is gone, do not keep it from stopping the VM", async (t) => {
  for (const [first, status] of [
    ["", 0], // the suite ends by itself, and the first signal comes during the stop
    ["TERM", 130],
    ["INT", 130],
    ["HUP", 129],
  ])
    for (const second of ["TERM", "INT", "HUP"]) {
      const env = { STUB_SIGNAL_SUITE: first, STUB_SIGNAL_STOP: second };
      const r = run(t, [], env);
      const why = `${first} then ${second}: ${r.stderr}`;
      assert.equal(r.status, status, why);
      assert.equal(vmsIn(r.world).length, 0, why);
      assert.ok(has(r, "signalled-in-stop"), why);
      assert.match(r.stderr, /stopped Colab session/, why);
      const socket = option(masterCalls(r)[0], "ControlPath");
      assert.ok(!fs.existsSync(socket), `${why}: the connection is closed`);
    }

  // `2>&1 | tee log` and a Ctrl-C: the messages go to a closed pipe. Two VMs, so one message is not last.
  const world = makeWorld(t);
  const child = spawn("bash", [RUNNER, "--session", "mine"], {
    cwd: REPO_ROOT,
    stdio: ["ignore", "ignore", "pipe"],
    env: {
      ...baseEnv(world),
      STUB_LOST: "mine",
      STUB_RECREATE: "mine",
      STUB_SIGNAL_CONNECT: "TERM",
    },
  });
  child.stderr.destroy();
  const [status] = await once(child, "close");
  assert.equal(status, 130);
  assert.deepEqual(vmsIn(world), [], "both VMs are stopped");
});

test("a second Ctrl-C, which reaches every process of the run, does not make it lose the VM it made", async (t) => {
  // The first signal comes during the create. The second goes to the whole process group, while the
  // cleanup looks for the new VM: in the log (grep), in the CLI's store (node), and at the stop (timeout).
  const pass = {
    grep: "Session READY",
    node: "sessions.json",
    timeout: "stop",
  };
  for (const [tool, argument] of Object.entries(pass))
    for (const signal of ["INT", "TERM", "HUP"]) {
      const world = makeWorld(t);
      const real = spawnSync("bash", ["-c", `type -P ${tool}`], {
        encoding: "utf8",
      }).stdout.trim();
      const hit = path.join(world.root, "hit");
      script(
        path.join(world.bin, tool),
        `case "$*" in *"${argument}"*)
  if [ -s "${world.store}/default" ] && [ ! -e "${hit}" ]; then
    : >"${hit}"; kill -${signal} -- "-$(ps -o pgid= -p $$ | tr -d ' ')"; sleep 0.2
  fi ;;
esac
exec "${real}" "$@"
`,
      );
      // detached: a process group of its own, or the signal would reach this test.
      const child = spawn("bash", [RUNNER, "--session", "mine"], {
        cwd: REPO_ROOT,
        detached: true,
        stdio: ["ignore", "ignore", "pipe"],
        env: { ...baseEnv(world), STUB_SIGNAL_NEW: "TERM" },
      });
      let stderr = "";
      child.stderr.on("data", (d) => (stderr += d));
      const [status] = await once(child, "close");
      const why = `${signal} at ${tool}: ${stderr}`;
      assert.ok(fs.existsSync(hit), why);
      assert.equal(status, 130, why);
      assert.deepEqual(vmsIn(world), [], why);
      assert.match(stderr, /stopped Colab session mine/, why);
    }
});

test("a Ctrl-C does not free the VM before the run has stopped it", async (t) => {
  // Before the suite only the lock keeps a second run out. The signal goes to the whole process group, and
  // the ssh that holds the lock must outlive it.
  for (const [signal, status] of [
    ["INT", 130],
    ["TERM", 130],
    ["HUP", 129],
  ]) {
    const world = makeWorld(t);
    const child = spawn("bash", [RUNNER, "--session", "mine"], {
      cwd: REPO_ROOT,
      detached: true, // a process group of its own, or the signal would reach this test
      stdio: ["ignore", "ignore", "pipe"],
      env: { ...baseEnv(world), STUB_GROUP_SIGNAL: signal },
    });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d));
    const [code] = await once(child, "close");
    const why = `${signal}: ${stderr}`;
    assert.equal(code, status, why);
    const lock = world.read().filter((c) => /^lock-(held|free)$/.test(c[0]));
    assert.deepEqual(
      lock,
      [
        ["lock-held", "bootstrap"],
        ["lock-held", "stop"],
      ],
      why,
    );
    assert.deepEqual(vmsIn(world), [], why);
    // And it is free once the run is over.
    const free = spawnSync("flock", ["-w", "10", world.lock, "true"]);
    assert.equal(free.status, 0, why);
  }
});

test("a command of the cleanup that hangs and ignores TERM is ended, so the run ends", (t) => {
  // The cleanup ignores signals. GNU timeout gives its command the default TERM back, and the uutils one
  // (Ubuntu 26.04) does not, so there only -k ends the command. This stand-in acts like uutils with either
  // one installed, and shortens the limits. It picks the cleanup's calls: only they inherit an ignored TERM.
  const real = spawnSync("bash", ["-c", "type -P timeout"], {
    encoding: "utf8",
  }).stdout.trim();
  for (const [hangs, args, env] of [
    [" stop -s ", [], {}],
    [" sessions", [], { STUB_NEW_AS: "?" }],
    ["pkill -TERM", ["--keep"], { STUB_SIGNAL_SUITE: "TERM" }],
    ["-O exit", [], {}],
  ]) {
    const world = makeWorld(t);
    script(
      path.join(world.bin, "timeout"),
      `${LOG_FN(world.log)}case "$(trap -p TERM):$*" in
  "trap -- '' "*"${hangs}"*)
    kill=(); [ "$1" != -k ] || kill=(-k 0.2)
    "${real}" "\${kill[@]}" 0.2 bash -c 'trap "" TERM; exec sleep 3'
    rc=$?; log hung "$rc"; exit "$rc" ;;
esac
exec "${real}" "$@"
`,
    );
    const r = runIn(world, args, env);
    const why = `${hangs}: ${r.stderr}`;
    assert.equal(r.signal, null, why);
    const ends = r.calls.filter((c) => c[0] === "hung").map((c) => c[1]);
    assert.ok(ends.length > 0, why);
    assert.deepEqual([...new Set(ends)], ["137"], `${why}\nended by -k`);
    if (hangs === " stop -s ")
      assert.equal(printedStop(r), vmsIn(world)[0][1], why);
  }
});

test("a first signal that lands just as the run ends does not skip the cleanup", (t) => {
  // In that moment the EXIT trap has begun and the cleanup has not disarmed the signals yet. A function
  // named `trap` puts the signal there: it stands before the builtin, and the runner imports it.
  for (const [signal, status] of [
    ["INT", 130],
    ["TERM", 130],
    ["HUP", 129],
  ])
    for (const [args, left] of [
      [[], 0],
      [["--session", "mine"], 0],
      [["--keep"], 1],
    ]) {
      const r = run(t, args, {
        "BASH_FUNC_trap%%": `() { if [ "\${FUNCNAME[1]:-}" = cleanup ] && [ -z "\${LANDED:-}" ]; then LANDED=1; echo landed >&2; kill -${signal} $$; fi; builtin trap "$@"; }`,
      });
      const why = `${signal} ${args}: ${r.stderr}`;
      assert.match(r.stderr, /^landed$/m, why);
      assert.ok(has(r, "suite"), why);
      assert.equal(r.status, status, why);
      assert.equal(vmsIn(r.world).length, left, why);
      assert.equal(colabCalls(r, "stop").length, left ? 0 : 1, why);
      if (left) assert.equal(printedStop(r), vmsIn(r.world)[0][1], why);
    }
});

test("a run whose lock command dies before it has opened its pipes ends, and stops its VM", (t) => {
  // A signal to the whole process group can kill it there. Here it cannot open one, which ends it at the
  // same point: the run must not wait for the other end of a pipe that nobody will open.
  const world = makeWorld(t);
  const find = spawnSync("bash", ["-c", "type -P mkfifo"], {
    encoding: "utf8",
  });
  script(
    path.join(world.bin, "mkfifo"),
    `"${find.stdout.trim()}" "$@" && chmod 200 "$1"\n`,
  );
  const r = runIn(world, ["--session", "mine"]);
  assert.equal(r.signal, null, "the run hangs");
  if (process.getuid() !== 0) assert.equal(r.status, 1, r.stderr); // root opens it all the same
  assert.deepEqual(vmsIn(world), [], r.stderr);
});

test("a create that exits 0 is believed whatever it prints, and its output is shown", (t) => {
  for (const args of [[], ["--session", "mine"]]) {
    const r = run(t, args, { STUB_NEW_SAYS: "all good" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^all good$/m);
    assert.equal(vmsIn(r.world).length, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /not created cleanly/);
  }
});

test("a run stops only VMs it made or holds, names every VM of its own that it leaves, and keeps its status", (t) => {
  // ep-new-* and ep-orphan come from this run's create, ep-recreated from its connection. ep-1 was there
  // before. ep-rival and ep-of-another-run are someone else's, and can have a shared name only.
  const OWN = /^ep-(new-\d+|orphan|recreated)$/;
  const N = "mine";
  const creates = [
    {},
    { STUB_NEW_RIVAL: "1" },
    { STUB_NEW_STATUS: "1" },
    { STUB_NEW_STATUS: "1", STUB_NEW_RIVAL: "1" },
    { STUB_NEW_STATUS: "124", STUB_NEW_RIVAL: "1" },
    { STUB_NEW_STATUS: "1", STUB_NEW_RIVAL: "1", STUB_SIGNAL_NEW: "TERM" },
    { STUB_NEW_RIVAL: "1", STUB_SIGNAL_NEW: "TERM" },
    { STUB_NEW_RIVAL: "1", STUB_LIST_FAIL_AT: "2" },
  ];
  const connections = [
    { STUB_TAKEN: N },
    { STUB_LOST: N },
    { STUB_REPLACED: N },
    { STUB_RECREATE: "@" },
    { STUB_RECREATE: "@", STUB_LOST: "@" },
    { STUB_RECREATE: "@", STUB_LOST: "@", STUB_RECREATE_CUT: "1" },
  ].flatMap((event) =>
    [
      {},
      { STUB_MASTER_STATUS: "255" },
      { STUB_SIGNAL_CONNECT: "TERM" },
      { STUB_LIST_FAIL_AT: "after" }, // the first list after the connection
      { STUB_LIST_EMPTY_AT: "after" },
    ].map((end) => ({ ...event, ...end })),
  );
  const nobodyElse = (env) =>
    !env.STUB_TAKEN && !env.STUB_REPLACED && !env.STUB_NEW_RIVAL;
  const seen = { stopped: 0, kept: 0, spared: 0 };
  const check = (how, extra, env) => {
    const world = makeWorld(t);
    if (how === "attached") seed(world, N);
    const name = how === "plain" ? [] : ["--session", N];
    const nth = how === "attached" ? "3" : "2";
    const stubs = Object.entries(env).map(([k, v]) => [
      k,
      v === "after" ? nth : v,
    ]);
    const r = runIn(world, [...name, ...extra], Object.fromEntries(stubs));
    const why = `${how} ${extra} ${JSON.stringify(env)}\n${r.stderr}`;
    // A run that shares its name ends when the name changes under the connection. The cleanup adds nothing.
    const signalled = env.STUB_SIGNAL_NEW || env.STUB_SIGNAL_CONNECT;
    const changed = connections.includes(env) && how !== "plain";
    const unread = creates.includes(env) && env.STUB_LIST_FAIL_AT;
    const failed =
      env.STUB_NEW_STATUS || env.STUB_MASTER_STATUS || changed || unread;
    assert.equal(r.status, signalled ? 130 : failed ? 1 : 0, why);
    const held = extra.includes("--stop") && has(r, "suite");
    for (const vm of colabCalls(r, "stop").map(sessionOf)) {
      const mine =
        OWN.test(vm) ||
        (held && vm === "ep-1") ||
        (how === "plain" && vm === sessionOf(colabCalls(r, "new")[0]));
      assert.ok(mine, `stops ${vm}: ${why}`);
      seen.stopped += 1;
    }
    for (const [, vm] of r.stderr.matchAll(/colab stop -s (\S+)/g))
      assert.notEqual(vm, N, `a printed command goes by name: ${why}`);
    for (const [, vm] of vmsIn(world)) {
      if (OWN.test(vm)) {
        // Only --keep leaves a VM whose making the CLI confirmed, and never the connection's.
        const unconfirmed =
          vm === "ep-orphan" ||
          (vm === "ep-recreated" && env.STUB_RECREATE_CUT);
        // A list that wrongly shows nothing cannot name one, so the message says to look again.
        const lookAgain =
          unconfirmed &&
          env.STUB_LIST_EMPTY_AT &&
          /Look again later with: colab sessions/.test(r.stderr);
        assert.ok(
          r.stderr.includes(vm) || lookAgain,
          `${vm} is left unnamed: ${why}`,
        );
        const kept = extra.includes("--keep") && vm.startsWith("ep-new-");
        assert.ok(unconfirmed || kept, `${vm} is not stopped: ${why}`);
        seen.kept += 1;
      } else if (vm !== "ep-1") seen.spared += 1;
    }
  };
  for (const extra of [[], ["--keep"]])
    for (const env of [...creates, ...connections]) check("made", extra, env);
  for (const extra of [[], ["--stop"]])
    for (const env of [{}, ...connections]) check("attached", extra, env);
  for (const env of [...creates, ...connections].filter(nobodyElse))
    check("plain", [], env);
  check("plain", [], { STUB_SUITE_LOST: "1" });
  check("made", [], { STUB_SUITE_LOST: "1" });
  for (const [what, n] of Object.entries(seen))
    assert.ok(n > 10, `the cases reach "${what}" (${n})`);
});

test("a kept VM that ended while the run connected is not reported as running", (t) => {
  // The third listing is the first one after the connection.
  const r = run(t, ["--session", "mine", "--keep"], { STUB_EXPIRE_AT: "2" });
  assert.equal(r.status, 1, r.stderr);
  assert.deepEqual(steps(r), ["new", "connect"]);
  assert.doesNotMatch(r.stderr, /still running/);
  // The list can be wrong, so the message names the VM all the same.
  assert.match(r.stderr, /does not list .* If it has not ended/);
  assert.match(printedStop(r), /^ep-new-/);
});

test("a VM that Colab's list misses is asked for again, and is never called stopped while it may run", (t) => {
  for (const [args, env, status] of [
    [[], {}, 0],
    [[], { STUB_SIGNAL_NEW: "TERM" }, 130],
    [["--session", "mine"], { STUB_RUN_STATUS: "3" }, 3],
  ]) {
    const late = run(t, args, { ...env, STUB_STOP_MISSES: "2" });
    assert.equal(late.status, status, late.stderr);
    assert.deepEqual(vmsIn(late.world), [], late.stderr);
    assert.match(late.stderr, /stopped Colab session/);
    assert.doesNotMatch(late.stderr, /does not list/);

    const never = run(t, args, { ...env, STUB_STOP_MISSES: "99" });
    assert.equal(never.status, status, never.stderr);
    assert.equal(printedStop(never), vmsIn(never.world)[0][1], never.stderr);
    assert.match(never.stderr, /does not list .* If it has not ended/);
    assert.doesNotMatch(never.stderr, /stopped Colab session/);
  }
});

test("a session file that is empty for good is a store with no sessions", (t) => {
  const world = makeWorld(t);
  const config = path.join(world.root, "empty.json");
  fs.writeFileSync(config, "");
  const r = runIn(world, ["--colab-config", config]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(steps(r), ["new", "connect", "bootstrap", "suite", "stop"]);
  const left = fs.readFileSync(path.join(world.store, "empty.json"), "utf8");
  assert.equal(left, "", "the VM is stopped");
});

test("two runs that start together on one new name make one VM, and the run that made it keeps it", async (t) => {
  const world = makeWorld(t);
  const finish = path.join(world.root, "finish");
  // One store file, spelled two ways.
  const start = (config) => {
    const args = ["--session", "mine", "--colab-config", config];
    const child = spawn("bash", [RUNNER, ...args], {
      cwd: REPO_ROOT,
      stdio: ["ignore", "ignore", "pipe"],
      timeout: budget.timeoutMs,
      env: {
        ...baseEnv(world),
        STUB_NEW_SECONDS: "1",
        STUB_SUITE_UNTIL: finish,
      },
    });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d));
    return once(child, "close").then(([status]) => ({ status, stderr }));
  };
  const runs = [
    start(`${world.root}/a.json`),
    start(`${world.root}/./home/../a.json`),
  ];
  // The winner's suite waits for `finish`, so the run that ends first is the one that was refused.
  const loser = await Promise.race(runs);
  fs.writeFileSync(finish, "");
  const all = await Promise.all(runs);
  assert.equal(loser.status, 1, loser.stderr);
  assert.match(loser.stderr, /another run is using/);
  assert.deepEqual(all.map((r) => r.status).sort(), [0, 1]);
  const r = { calls: world.read() };
  assert.equal(colabCalls(r, "new").length, 1);
  assert.deepEqual(steps(r).slice(-2), ["suite", "stop"]);
  assert.equal(colabCalls(r, "stop").length, 1);
});

test("a session name has one lock per store file, however the file is given, and one for each file", (t) => {
  const world = makeWorld(t);
  const { root, home } = world;
  fs.symlinkSync(root, path.join(root, "link"));
  const locksAfter = (config, env = {}) => {
    const given = config ? ["--colab-config", config] : [];
    const r = runIn(world, ["--session", "mine", ...given], env);
    assert.equal(r.status, 0, r.stderr);
    return fs.readdirSync(
      path.join(home, ".cache", `colab-workstation-${PROJECT_SLUG}`),
    ).length;
  };
  assert.equal(locksAfter(`${root}/a.json`), 1);
  assert.equal(locksAfter(`${root}/./home/../a.json`), 1);
  assert.equal(locksAfter(`${root}/link/a.json`), 1);
  assert.equal(
    locksAfter("a.json", { INIT_CWD: root, COLAB_REPO_ROOT: REPO_ROOT }),
    1,
  );
  assert.equal(locksAfter(`${root}/b.json`), 2);
  assert.equal(locksAfter(`${home}/a.json`), 3);
  assert.equal(locksAfter(), 4);
  assert.equal(locksAfter(`${home}/.config/colab-cli/sessions.json`), 4);
});

test("an attached session that is gone at connect time exits 1 without connecting", (t) => {
  const world = makeWorld(t);
  seed(world, "mine");
  const r = runIn(world, ["--session", "mine"], { STUB_EXPIRE_AT: "2" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /has ended/);
  assert.deepEqual(steps(r), []);
});

test("a VM the CLI made in place of an expired session is stopped, however the run ends after that", (t) => {
  for (const [env, status] of [
    [{}, 1],
    [{ STUB_MASTER_STATUS: "255" }, 1],
    [{ STUB_SIGNAL_CONNECT: "TERM" }, 130],
    [{ STUB_LIST_FAIL_AT: "3" }, 1], // the first listing after the connection
  ]) {
    const world = makeWorld(t);
    seed(world, "mine");
    const r = runIn(world, ["--session", "mine"], {
      STUB_RECREATE: "mine",
      ...env,
    });
    const why = `${JSON.stringify(env)}: ${r.stderr}`;
    assert.equal(r.status, status, why);
    assert.deepEqual(steps(r), ["connect", "stop"], why);
    assert.equal(
      fs.readFileSync(path.join(world.store, "default"), "utf8"),
      "",
      why,
    );
  }
});

test("a replacement VM that never got its name is listed with how to stop it, and only then", (t) => {
  const go = (env) => {
    const world = makeWorld(t);
    seed(world, "mine");
    return runIn(world, ["--session", "mine"], {
      STUB_RECREATE: "mine",
      ...env,
    });
  };
  const cut = go({ STUB_RECREATE_CUT: "1", STUB_MASTER_STATUS: "124" });
  assert.equal(cut.status, 1);
  assert.match(cut.stderr, /not created cleanly/);
  assert.match(cut.stderr, /\[\?\] ep-recreated/);
  assert.doesNotMatch(go({}).stderr, /not created cleanly/);
});

test("the same ends on an attached session that did not expire leave it running", (t) => {
  for (const env of [
    { STUB_SIGNAL_CONNECT: "TERM" },
    { STUB_LIST_FAIL_AT: "3" },
  ]) {
    const world = makeWorld(t);
    seed(world, "mine");
    const r = runIn(world, ["--session", "mine", "--stop"], env);
    assert.notEqual(r.status, 0);
    assert.deepEqual(steps(r), ["connect"], JSON.stringify(env));
  }
});

test("a VM another run made in place of an expired session is left running, and named", (t) => {
  const world = makeWorld(t);
  seed(world, "mine");
  const r = runIn(world, ["--session", "mine", "--stop"], {
    STUB_REPLACED: "mine",
  });
  assert.equal(r.status, 1);
  assert.deepEqual(steps(r), ["connect"]);
  assert.match(r.stderr, /Another run seems to have made the VM/);
});

test("a run stops the VM it used, not one another run made under that name since", (t) => {
  for (const attached of [true, false]) {
    const world = makeWorld(t);
    if (attached) seed(world, "mine");
    const args = ["--session", "mine", ...(attached ? ["--stop"] : [])];
    const r = runIn(world, args, {
      STUB_SUITE_REPLACED: "mine",
      STUB_RUN_STATUS: "255",
    });
    assert.equal(r.status, 255, r.stderr);
    assert.equal(
      fs.readFileSync(path.join(world.store, "default"), "utf8"),
      "mine ep-of-another-run\n",
      `attached=${attached}: ${r.stderr}`,
    );
  }
});

// --- connection ---------------------------------------------------------------------------------

test("exactly one ssh call can reach colab; every other ssh and rsync only uses its socket", (t) => {
  for (const args of [[], ["--keep"], ["--session", "mine"]]) {
    const world = makeWorld(t);
    seed(world, "mine");
    const r = runIn(world, args);
    assert.equal(r.status, 0, r.stderr);
    const proxies = sshCalls(r).filter((c) =>
      /colab/.test(option(c, "ProxyCommand")),
    );
    assert.equal(proxies.length, 1);
    assert.deepEqual(proxies, masterCalls(r));
    const socket = option(proxies[0], "ControlPath");
    assert.ok(socket.length < 100 && !/[\s%]/.test(socket), socket);
    const clients = sshCalls(r).filter((c) => !c.includes("-M"));
    assert.ok(clients.length >= 2);
    for (const c of clients) {
      assert.equal(option(c, "ProxyCommand"), "false");
      assert.equal(option(c, "ControlMaster"), "no");
      assert.equal(option(c, "ControlPath"), socket);
    }
    const syncs = r.calls.filter((c) => c[0] === "rsync");
    assert.ok(syncs.length >= 2);
    for (const c of syncs) {
      const rsh = c[c.indexOf("-e") + 1].split(" ");
      assert.equal(option(rsh, "ProxyCommand"), "false");
      assert.equal(option(rsh, "ControlPath"), socket);
    }
  }
});

test("--identity goes to ssh itself as well as to colab, as the private key", (t) => {
  const world = makeWorld(t);
  const key = path.join(world.root, "my key");
  fs.writeFileSync(key, "key\n");
  fs.writeFileSync(`${key}.pub`, ED25519);
  for (const given of [key, `${key}.pub`]) {
    const [master] = masterCalls(runIn(world, ["--identity", given]));
    assert.equal(master[master.indexOf("-i") + 1], key);
    assert.equal(option(master, "IdentitiesOnly"), "yes");
    const proxy = proxyArgv(master);
    assert.equal(proxy[proxy.indexOf("-i") + 1], key);
  }
});

test("--colab-config reaches every session call and the ProxyCommand intact, and isolates parallel runs", (t) => {
  const world = makeWorld(t);
  const configs = ["run a 100%.json", "run b.json"].map((f) =>
    path.join(world.root, f),
  );
  seed(world, "mine");
  const sockets = configs.map((config, i) => {
    const r = runIn(world, [
      "--colab-config",
      config,
      "--session",
      `s${i}`,
      "--run",
      "eval:all",
    ]);
    assert.equal(r.status, 0, r.stderr);
    for (const sub of ["sessions", "new", "stop"]) {
      const calls = colabCalls(r, sub);
      assert.ok(calls.length > 0, sub);
      for (const c of calls)
        assert.deepEqual(c.slice(1, 3), ["--config", config]);
    }
    const proxy = proxyArgv(masterCalls(r)[0]);
    assert.deepEqual(proxy.slice(0, 3), ["colab", "--config", config]);
    assert.equal(proxy[proxy.indexOf("-s") + 1], `s${i}`);
    return option(masterCalls(r)[0], "ControlPath");
  });
  assert.notEqual(sockets[0], sockets[1]);
  assert.equal(
    fs.readFileSync(path.join(world.store, "default"), "utf8"),
    "mine ep-1\n",
    "the default store is untouched",
  );
});

test("--gpu and --high-mem go to `colab new`, and are ignored with a warning on an existing session", (t) => {
  const args = ["--gpu", "T4", "--high-mem", "--session", "mine"];
  const created = run(t, args);
  const call = colabCalls(created, "new")[0];
  assert.deepEqual(call.slice(-3), ["--gpu", "T4", "--high-mem"]);
  const world = makeWorld(t);
  seed(world, "mine");
  const attached = runIn(world, args);
  assert.equal(attached.status, 0);
  assert.match(attached.stderr, /ignored/);
});

// --- what travels ---------------------------------------------------------------------------------

test("no gitignored file is sent, whatever its name, and nothing is sent when git cannot list them", (t) => {
  const repo = tmp(t, "colab-runner-ignored-");
  const write = (rel) => {
    fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true });
    fs.writeFileSync(path.join(repo, rel), "x\n");
  };
  const git = (...a) =>
    assert.equal(
      spawnSync("git", a, { cwd: repo, maxBuffer: 256 * 1024 * 1024 }).status,
      0,
      a.join(" "),
    );
  git("init", "-q");
  const ignored = [
    "plain.key",
    "prod[1].key",
    "star*.key",
    "what?.key",
    "back\\slash.key",
    "both\\[x].key",
    "two\nlines.key",
    "cr\rreturn.key",
    "trailing.key ",
    "#hash.key",
    "deep/er/[a]/k.key",
    "dir[x]/v",
  ];
  // `data[1]` read as a wildcard names this one, and not itself.
  const kept = ["data1", "backslash.txt", "deep/er/a/k.txt", "new file.txt"];
  fs.writeFileSync(
    path.join(repo, ".gitignore"),
    "*.key\n*.key\\ \ndir\\[x\\]/\n/data\\[1\\]\n",
  );
  for (const f of [...ignored, "data[1]", ...kept]) write(f);
  git("add", "data1", ".gitignore");
  // git does not look inside a nested repository, so what it ignores there cannot be listed.
  for (const nested of ["nested", "deep/new[1]\nrepo", "tracked repo"]) {
    git("init", "-q", nested);
    write(`${nested}/in/secret.key`);
    write(`${nested}/ordinary.txt`);
  }
  const id = "1".repeat(40);
  git("update-index", "--add", "--cacheinfo", `160000,${id},tracked repo`);
  // A folder that holds tracked files and a repository of its own: git does not list that one.
  write("mixed/tracked.txt");
  git("add", "mixed/tracked.txt");
  git("init", "-q", "mixed");
  kept.push("mixed/tracked.txt");

  const sync = () => {
    const dest = tmp(t, "colab-runner-dest-");
    const r = spawnSync(
      "bash",
      [
        "-c",
        'source "$1" && sync_worktree_to_remote "$2" "$3"',
        "_",
        path.join(REPO_ROOT, "scripts", "lib", "sync-worktree.sh"),
        repo,
        dest,
      ],
      { encoding: "utf8", timeout: budget.timeoutMs },
    );
    const sent = fs
      .readdirSync(dest, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => path.relative(dest, path.join(e.parentPath, e.name)))
      .filter((f) => !f.startsWith(`.git${path.sep}`));
    return { ...r, dest, sent: sent.sort() };
  };
  const ok = sync();
  assert.equal(ok.status, 0, ok.stderr);
  assert.deepEqual(ok.sent, [".gitignore", ...kept].sort());
  assert.ok(fs.existsSync(path.join(ok.dest, ".git", "HEAD")));

  fs.writeFileSync(path.join(repo, ".git", "index"), "garbage");
  const broken = sync();
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /could not list the gitignored files/);
  assert.deepEqual(broken.sent, []);
});

test("from a linked worktree the VM gets a real .git with this worktree's HEAD and index", (t) => {
  const world = makeWorld(t);
  const repo = tmp(t, "colab-runner-repo-");
  fs.cpSync(
    path.join(REPO_ROOT, "skills", "colab-workstation"),
    path.join(repo, "skills", "colab-workstation"),
    { recursive: true },
  );
  const git = (cwd, ...a) => {
    const r = spawnSync(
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
      { maxBuffer: 256 * 1024 * 1024, cwd, encoding: "utf8" },
    );
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  git(repo, "init", "-q", "-b", "main");
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "init");
  const first = git(repo, "rev-parse", "HEAD");
  git(repo, "commit", "-q", "--allow-empty", "-m", "main moves on");
  const wt = path.join(tmp(t, "colab-runner-wt-"), "wt");
  git(repo, "worktree", "add", "-q", "--detach", wt, first);

  // rsync is the real one here, with a directory standing in for the VM.
  const vm = path.join(world.root, "vm");
  const real = spawnSync("sh", ["-c", "command -v rsync"], {
    encoding: "utf8",
  }).stdout.trim();
  assert.ok(real, "the real rsync is needed to read the sync back");
  script(
    path.join(world.bin, "rsync"),
    `args=("$@"); last=$((\${#args[@]} - 1))
dest="${vm}/\${args[$last]#*:}"; mkdir -p "$dest"; args[$last]="$dest"
exec "${real}" "\${args[@]}"
`,
  );
  const r = runIn(
    world,
    [],
    {},
    path.join(wt, "skills", "colab-workstation", "scripts", "run.sh"),
  );
  assert.equal(r.status, 0, r.stderr);
  const content = path.join(vm, "content");
  const [dir] = fs.readdirSync(content);
  assert.match(dir, /^wt-test-/);
  const tree = path.join(content, dir);
  assert.ok(
    fs.existsSync(
      path.join(tree, "skills", "colab-workstation", "scripts", "run.sh"),
    ),
  );
  assert.ok(fs.existsSync(path.join(tree, ".git", "index")));
  assert.ok(!fs.existsSync(path.join(tree, ".git", "worktrees")));
  assert.equal(git(tree, "rev-parse", "HEAD"), first);
});

test("the suite script runs npm in the synced tree as colabrunner, bounds its workers, and returns npm's status", (t) => {
  const r = run(t, ["--run", "a", "--run", "b"]);
  const recorded = fs.readFileSync(path.join(r.world.root, "suite.sh"), "utf8");
  const tree = tmp(t, "colab-runner-tree-");
  fs.mkdirSync(path.join(tree, "scripts", "remote-test"), { recursive: true });
  fs.copyFileSync(
    path.join(REPO_ROOT, "scripts", "remote-test", "container.sh"),
    path.join(tree, "scripts", "remote-test", "container.sh"),
  );
  fs.writeFileSync(path.join(tree, "package-lock.json"), "{}\n");
  const local = recorded.replaceAll(
    new RegExp(`/content/${escapeRegExp(PROJECT_SLUG)}-test-[a-z0-9-]+`, "g"),
    tree,
  );
  assert.notEqual(local, recorded, "the script names the run directory");

  const bin = tmp(t, "colab-runner-vm-");
  const log = path.join(bin, "log");
  script(path.join(bin, "chown"), `${LOG_FN(log)}log chown "$@"\n`);
  script(path.join(bin, "nproc"), 'echo "$STUB_NPROC"\n');
  // Drops to no other user, and keeps HOME inside the sandbox.
  script(
    path.join(bin, "runuser"),
    `${LOG_FN(log)}log runuser "\${@:1:3}"\nshift 3\nexec "\${@/#HOME=*/HOME=${bin}}"\n`,
  );
  // npm reads all of stdin: the rest of the script must not be there to swallow.
  script(
    path.join(bin, "npm"),
    `${LOG_FN(log)}log npm "$PWD" "$CI" "$TEST_CONCURRENCY" "$(cat | wc -c | tr -d ' ')" "$*"
[ "$1" = ci ] && mkdir -p node_modules
[ "$2" != b ] || exit "\${STUB_B:-0}"
`,
  );
  const go = (env) => {
    fs.writeFileSync(log, "");
    const res = spawnSync("bash", ["-s"], {
      cwd: bin,
      input: local,
      encoding: "utf8",
      timeout: budget.timeoutMs,
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, ...env },
    });
    return {
      ...res,
      calls: fs
        .readFileSync(log, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => l.split("\x1f")),
    };
  };
  const cwd = fs.realpathSync(tree);
  const first = go({ STUB_NPROC: "2" });
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(first.calls, [
    ["chown", "-R", "colabrunner:colabrunner", tree],
    ["runuser", "-u", "colabrunner", "--"],
    ["npm", cwd, "true", "2", "0", "ci --no-audit --no-fund"],
    ["npm", cwd, "true", "2", "0", "run a"],
    ["npm", cwd, "true", "2", "0", "run b"],
  ]);
  const warm = go({ STUB_NPROC: "16", STUB_B: "3" });
  assert.equal(warm.status, 3, "the failing script's status comes back");
  assert.match(warm.stdout, /phase: npm ci skipped/);
  assert.deepEqual(warm.calls.at(-1), ["npm", cwd, "true", "4", "0", "run b"]);
});

// --- bootstrap ------------------------------------------------------------------------------------

/**
 * A VM for bootstrap.sh: every tool is a stub, every path it writes is under `root`. git is too old
 * until apt-get installs it, and apt-get reads all of its stdin, as the real one can.
 */
function makeVm(t) {
  const root = tmp(t, "colab-bootstrap-");
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin);
  const log = path.join(root, "log");
  fs.writeFileSync(log, "");
  const says = (name, out) =>
    script(path.join(bin, name), `[ "$1" = -m ] || echo "${out}"\n`);
  says("node", "v22.23.5");
  says("npm", "11.21.3");
  says("git", "git version 2.43.0");
  says("jq", "jq-1.7");
  says("shellcheck", "version: 0.11.0");
  says("python3", "Python 3.13.18");
  for (const f of ["gawk", "mawk", "zsh", "rsync", "flock", "pgrep", "xz"])
    says(f, f);
  script(
    path.join(bin, "id"),
    `[ $# -eq 1 ] && { [ -n "\${AS_RUNNER:-}" ] && echo 1001 || echo 0; exit 0; }
[ -d "${root}/home/colabrunner" ] || exit 1
echo 1001
`,
  );
  script(
    path.join(bin, "useradd"),
    `${LOG_FN(log)}log useradd "$@"\nmkdir -p "${root}/home/colabrunner"\n`,
  );
  script(path.join(bin, "runuser"), `shift 3\nexport AS_RUNNER=1\nexec "$@"\n`);
  script(
    path.join(bin, "add-apt-repository"),
    `${LOG_FN(log)}cat >/dev/null\nlog add-apt-repository "$@"\n`,
  );
  script(
    path.join(bin, "apt-get"),
    `${LOG_FN(log)}cat >/dev/null
log apt-get "$@"
case "$*" in *install*git*) [ -n "\${STUB_APT_OLD:-}" ] || printf '#!/usr/bin/env bash\\necho "git version 2.56.1"\\n' >"${bin}/git" ;; esac
`,
  );
  script(
    path.join(bin, "curl"),
    `${LOG_FN(log)}log curl "$@"
while [ $# -gt 0 ]; do [ "$1" = -o ] && echo tampered >"$2"; shift; done
`,
  );
  const boot = (env = {}, args = []) => {
    fs.writeFileSync(log, "");
    const res = spawnSync("bash", ["-s", "--", ...args], {
      cwd: root,
      input: fs.readFileSync(BOOTSTRAP),
      encoding: "utf8",
      timeout: budget.timeoutMs,
      env: {
        PATH: `${bin}:/usr/bin:/bin`,
        HOME: root,
        COLAB_BOOTSTRAP_ROOT: root,
        ...env,
      },
    });
    const calls = fs.readFileSync(log, "utf8").split("\n").filter(Boolean);
    return { ...res, calls };
  };
  const stamp = path.join(root, "var/lib/colab-workstation/bootstrap-v1.stamp");
  return { root, bin, boot, stamp };
}

test("the bootstrap survives children that read stdin, stamps the VM, and skips a repeat run", (t) => {
  const vm = makeVm(t);
  const first = vm.boot();
  assert.equal(first.status, 0, first.stderr);
  assert.ok(
    first.calls.some((c) => c.startsWith("apt-get")),
    "fixture: an apt-get that reads stdin ran",
  );
  assert.match(
    first.stdout,
    /bootstrap: ready \(.*git version 2\.56\.1.*uid=1001/,
  );
  assert.ok(fs.existsSync(vm.stamp));

  const again = vm.boot();
  assert.equal(again.status, 0);
  assert.match(again.stdout, /phase: bootstrap skipped/);
  assert.deepEqual(again.calls, []);

  fs.rmSync(path.join(vm.root, "home"), { recursive: true });
  assert.match(
    vm.boot().stdout,
    /bootstrap: ready/,
    "a stamp without the user is not enough",
  );
});

test("a tool still too old after the install fails the bootstrap and leaves no stamp", (t) => {
  const vm = makeVm(t);
  const r = vm.boot({ STUB_APT_OLD: "1" });
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /needs git 2\.47 or later, got 'git version 2\.43\.0'/,
  );
  assert.ok(!fs.existsSync(vm.stamp));
});

test("a download whose checksum is wrong is refused, and nothing is installed or stamped", (t) => {
  const vm = makeVm(t);
  script(path.join(vm.bin, "jq"), "echo jq-1.6\n");
  script(path.join(vm.bin, "uname"), "echo x86_64\n");
  const cache = path.join(vm.root, "my cache");
  const r = vm.boot({}, ["--cache-dir", cache]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /checksum mismatch/);
  assert.deepEqual(fs.readdirSync(cache), []);
  assert.ok(!fs.existsSync(path.join(vm.root, "usr")));
  assert.ok(!fs.existsSync(vm.stamp));
});

test("the bootstrap refuses an unknown argument and a non-root user", (t) => {
  const vm = makeVm(t);
  assert.equal(vm.boot({}, ["--nope"]).status, 2);
  assert.equal(vm.boot({}, ["--cache-dir"]).status, 2);
  const r = vm.boot({ AS_RUNNER: "1" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /must run as root/);
  assert.deepEqual(r.calls, []);
});
