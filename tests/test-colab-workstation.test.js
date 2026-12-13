"use strict";
/**
 * Offline guard for the Colab workstation (task.364, task.367): skills/colab-workstation/scripts/ssh-config.sh, dev-up.sh,
 * dev-down.sh, audit-unsaved.sh, as-colabrunner.sh and bootstrap.sh --workstation.
 *
 * `colab` and `ssh` are stubs first on PATH, so nothing touches the network or a Colab account. The
 * ssh stub keeps a ControlPath file for the master and runs a client's remote command on this machine,
 * so the teardown audit runs for real against real git repositories. Where the point is what OpenSSH
 * itself does with the managed block (`ssh -G`, the ProxyCommand), the real `ssh` runs it.
 *
 * Behaviour is asserted from exit codes, the stubs' call logs and the files the scripts leave, never
 * from source text.
 *
 * Run: node --test tests/test-colab-workstation.test.js
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const assert = require("node:assert/strict");
const test = require("node:test");
const { spawnSync } = require("child_process");
const { pathToFileURL } = require("node:url");

let budget;
test.before(async () => {
  const { spawnBudget } = await import(
    pathToFileURL(
      path.join(__dirname, "..", "shared", "resources", "spawn-budget.mjs"),
    ).href
  );
  budget = spawnBudget("TEST_COLAB_WORKSTATION");
});

const REPO_ROOT = path.resolve(__dirname, "..");
const COLAB_DIR = path.join(
  REPO_ROOT,
  "skills",
  "colab-workstation",
  "scripts",
);
const SSH_CONFIG = path.join(COLAB_DIR, "ssh-config.sh");
const DEV_UP = path.join(COLAB_DIR, "dev-up.sh");
const DEV_DOWN = path.join(COLAB_DIR, "dev-down.sh");
const AS_RUNNER = path.join(COLAB_DIR, "as-colabrunner.sh");
const BOOTSTRAP = path.join(COLAB_DIR, "bootstrap.sh");
const ED25519 = "ssh-ed25519 AAAAC3Nza test@test\n";
const RSA = "ssh-rsa AAAAB3Nza test@test\n";
const TOKEN = "test-placeholder-token";
// Git must not read this machine's own config (hooks, signing, a default branch name).
const GIT_ENV = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};

function tmp(t, prefix = "colab-ws-") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function script(file, body) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `#!/usr/bin/env bash\n${body}`, { mode: 0o755 });
}

/** A call is logged as tool, then each argument, separated by 0x1f: a space inside one survives. */
const LOG_FN = (log) =>
  `log() { local IFS=$'\\x1f'; printf '%s\\n' "$*" >>"${log}"; }\n`;

function readCalls(log) {
  return fs
    .readFileSync(log, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => l.split("\x1f"));
}

function git(cwd, ...args) {
  const r = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...GIT_ENV },
    maxBuffer: 256 * 1024 * 1024,
  });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

/** A HOME with an ed25519 key, or the key given. */
function makeHome(root, pub = ED25519) {
  const home = path.join(root, "home");
  fs.mkdirSync(path.join(home, ".ssh"), { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(home, ".ssh", "id_ed25519"), "key\n");
  fs.writeFileSync(path.join(home, ".ssh", "id_ed25519.pub"), pub);
  return home;
}

/**
 * The colab stub. `sessions` holds one running session name a line, per --config file. `status` and
 * `stop` answer as the CLI does (session.py): exit 1 with "Session 'NAME' not found." for a name it
 * does not know. STUB_STATUS_BROKEN makes `status` fail as a network error does.
 */
function colabStub(bin, root, log) {
  script(
    path.join(bin, "colab"),
    `${LOG_FN(log)}log colab "$@"
db="${root}/sessions"
if [ "$1" = --config ]; then db="${root}/sessions-$(basename "$2")"; shift 2; fi
touch "$db"
cmd="$1"; shift
name=""
while [ $# -gt 0 ]; do case "$1" in -s) name="$2"; shift 2 ;; *) shift ;; esac; done
case "$cmd" in
  whoami) echo "someone@example.com" ;;
  status)
    [ -z "\${STUB_STATUS_BROKEN:-}" ] || { echo "Traceback: Session '{session}' not found." >&2; exit 1; }
    grep -qxF -- "$name" "$db" && { echo "[$name] endpoint-1 | Hardware: CPU"; exit 0; }
    echo "[colab] Session '$name' not found." >&2; exit 1 ;;
  new) echo "$name" >>"$db"; echo "[colab] Session READY." ;;
  stop)
    grep -qxF -- "$name" "$db" || { echo "[colab] Session '$name' not found." >&2; exit 1; }
    grep -vxF -- "$name" "$db" >"$db.next"; mv "$db.next" "$db"; echo "[colab] Session terminated." ;;
  ssh) exit "\${STUB_PROXY_STATUS:-1}" ;;
esac
`,
  );
}

/**
 * The ssh stub. A master (-M) creates the ControlPath file; `-O exit` removes it; a client with no
 * ControlPath file fails with 255, as the real one does with ProxyCommand=false. A client's remote
 * command runs here, with REMOTE_BIN first on PATH. The workstation bootstrap is recorded, not run.
 */
function sshStub(bin, root, log, remoteBin) {
  script(
    path.join(bin, "ssh"),
    `${LOG_FN(log)}log ssh "$@"
cp="" master=0 op="" host=""
while [ $# -gt 0 ]; do
  case "$1" in
    -o) case "$2" in ControlPath=*) cp="\${2#ControlPath=}" ;; esac; shift 2 ;;
    -O) op="$2"; shift 2 ;;
    -i | -F) shift 2 ;;
    -M) master=1; shift ;;
    -f | -N) shift ;;
    *) host="$1"; shift; break ;;
  esac
done
if [ "$op" = exit ]; then rm -f "$cp"; exit 0; fi
if [ "$master" = 1 ]; then
  [ "\${STUB_MASTER_STATUS:-0}" = 0 ] || exit "$STUB_MASTER_STATUS"
  : >"$cp"; exit 0
fi
[ -n "$cp" ] && [ -e "$cp" ] || exit 255
cmd="$*"
case "$cmd" in
  *"--workstation"*) cat >"${root}/bootstrap.stdin"; echo "bootstrap" >>"${root}/remote.log"; exit "\${STUB_BOOTSTRAP_STATUS:-0}" ;;
  "bash -s -- "*) [ -z "\${STUB_AUDIT_STATUS:-}" ] || { cat >/dev/null; exit "$STUB_AUDIT_STATUS"; } ;;
esac
PATH="${remoteBin}:$PATH" exec bash -c "$cmd"
`,
  );
}

function run(file, args, { cwd, env, input } = {}) {
  return spawnSync("bash", [file, ...args], {
    cwd,
    input,
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env,
  });
}

// --- ssh-config.sh ---------------------------------------------------------------------------------

function writeAgentSkillsConfig(
  dir,
  { remoteDir = "/content/agent-skills" } = {},
) {
  const file = path.join(dir, "skills-config.yaml");
  fs.writeFileSync(
    file,
    [
      "colab:",
      "  session: agent-skills",
      "  host: colab-dev",
      `  remoteDir: ${remoteDir}`,
      "  installAgy: false",
      "  defaultRunScript: ci:fast",
      "",
    ].join("\n"),
  );
  return file;
}

/** HOME with a key, a colab stub at a path holding a space, and a config file to manage. */
function makeSshWorld(t, pub = ED25519) {
  const root = tmp(t, "colab-ws-cfg-");
  const home = makeHome(root, pub);
  const bin = path.join(root, "the bin");
  const log = path.join(root, "calls.log");
  fs.writeFileSync(log, "");
  colabStub(bin, root, log);
  const cfg = path.join(home, ".ssh", "config");
  const skillsConfig = writeAgentSkillsConfig(root);
  const env = {
    PATH: `${bin}:/usr/bin:/bin`,
    HOME: home,
    TMPDIR: root,
    INIT_CWD: root,
    SKILLS_CONFIG_FILE: skillsConfig,
  };
  const cfgRun = (...args) =>
    run(SSH_CONFIG, [...args, "--config-file", cfg], { env, cwd: root });
  return { root, home, bin, log, cfg, skillsConfig, env, cfgRun };
}

const USER_TEXT =
  "Host *\n    ForwardAgent yes\n    ControlPath /tmp/user-%C\nHost other\n    User bob\n";

function blockOf(w, ...args) {
  const r = run(SSH_CONFIG, ["--print", ...args], { env: w.env });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

test("ssh-config: each of the six states reads the same to --check and to --apply", (t) => {
  const cases = [
    { name: "absent (no file)", setup: () => {}, check: 1, apply: 0 },
    {
      name: "absent (no block)",
      setup: (w) => fs.writeFileSync(w.cfg, USER_TEXT),
      check: 1,
      apply: 0,
    },
    {
      name: "configured",
      setup: (w) => fs.writeFileSync(w.cfg, blockOf(w) + USER_TEXT),
      check: 0,
      apply: 0,
      applyOut: /^already-configured/,
    },
    {
      name: "outdated (another session)",
      setup: (w) =>
        fs.writeFileSync(w.cfg, blockOf(w, "--session", "old") + USER_TEXT),
      check: 1,
      apply: 0,
    },
    {
      name: "outdated (not first)",
      setup: (w) => fs.writeFileSync(w.cfg, USER_TEXT + blockOf(w)),
      check: 1,
      apply: 0,
    },
    {
      name: "malformed (BEGIN alone)",
      setup: (w) =>
        fs.writeFileSync(
          w.cfg,
          `# BEGIN colab-workstation colab-dev\n${USER_TEXT}`,
        ),
      check: 2,
      apply: 2,
      out: /malformed-markers/,
    },
    {
      name: "malformed (END before BEGIN)",
      setup: (w) =>
        fs.writeFileSync(
          w.cfg,
          `# END colab-workstation colab-dev\n${USER_TEXT}# BEGIN colab-workstation colab-dev\n`,
        ),
      check: 2,
      apply: 2,
      out: /malformed-markers/,
    },
    {
      name: "malformed (two blocks)",
      setup: (w) => fs.writeFileSync(w.cfg, blockOf(w) + blockOf(w)),
      check: 2,
      apply: 2,
      out: /malformed-markers/,
    },
    {
      name: "unmanaged host conflict",
      setup: (w) =>
        fs.writeFileSync(w.cfg, `${USER_TEXT}host=colab-dev\n    User me\n`),
      check: 2,
      apply: 2,
      out: /unmanaged-host-conflict/,
    },
  ];
  for (const c of cases) {
    const w = makeSshWorld(t);
    c.setup(w);
    const before = fs.existsSync(w.cfg) ? fs.readFileSync(w.cfg) : null;
    const check = w.cfgRun("--check");
    assert.equal(check.status, c.check, `${c.name}: --check ${check.stdout}`);
    if (c.out) assert.match(check.stdout, c.out, c.name);
    const apply = w.cfgRun("--apply");
    assert.equal(apply.status, c.apply, `${c.name}: --apply ${apply.stderr}`);
    if (c.applyOut) assert.match(apply.stdout, c.applyOut, c.name);
    if (c.apply === 2) {
      assert.match(apply.stdout, /^refused: /, c.name);
      assert.deepEqual(fs.readFileSync(w.cfg), before, `${c.name}: untouched`);
    } else {
      const again = w.cfgRun("--check");
      assert.equal(again.status, 0, `${c.name}: configured after --apply`);
    }
  }
});

test("ssh-config: no usable key is invalid-identity, and --remove still works without one", (t) => {
  for (const pub of [null, RSA]) {
    const w = makeSshWorld(t);
    fs.writeFileSync(w.cfg, blockOf(w) + USER_TEXT);
    if (pub === null) {
      fs.rmSync(path.join(w.home, ".ssh", "id_ed25519"));
      fs.rmSync(path.join(w.home, ".ssh", "id_ed25519.pub"));
    } else {
      fs.writeFileSync(path.join(w.home, ".ssh", "id_ed25519.pub"), pub);
    }
    const before = fs.readFileSync(w.cfg);
    for (const mode of ["--check", "--apply", "--print"]) {
      const r = w.cfgRun(mode);
      assert.equal(r.status, 2, `${mode} with ${pub ? "rsa" : "no key"}`);
      assert.match(r.stdout, /invalid-identity/);
    }
    assert.deepEqual(fs.readFileSync(w.cfg), before);
    const rm = w.cfgRun("--remove");
    assert.equal(rm.status, 0, rm.stderr);
    assert.equal(fs.readFileSync(w.cfg, "utf8"), USER_TEXT);
  }
});

test("ssh-config: --apply is idempotent, writes 0600, and --remove gives back the original bytes", (t) => {
  const fixtures = {
    empty: "",
    "several hosts": USER_TEXT,
    "no final line end": "Host other\n    User bob",
  };
  for (const [name, text] of Object.entries(fixtures)) {
    const w = makeSshWorld(t);
    fs.writeFileSync(w.cfg, text, { mode: 0o644 });
    assert.equal(w.cfgRun("--apply").status, 0, name);
    const once = fs.readFileSync(w.cfg);
    assert.equal(fs.statSync(w.cfg).mode & 0o777, 0o600, name);
    assert.ok(
      once.toString().startsWith("# BEGIN colab-workstation colab-dev\n"),
    );
    const second = w.cfgRun("--apply");
    assert.equal(second.status, 0);
    assert.match(second.stdout, /^already-configured/);
    assert.deepEqual(fs.readFileSync(w.cfg), once, `${name}: zero diff`);
    assert.equal(w.cfgRun("--check").status, 0);
    assert.equal(w.cfgRun("--remove").status, 0);
    assert.equal(fs.readFileSync(w.cfg, "utf8"), text, `${name}: round trip`);
    assert.match(w.cfgRun("--remove").stdout, /^already-absent/);
  }
  // An outdated block is replaced in place of being added to.
  const w = makeSshWorld(t);
  fs.writeFileSync(w.cfg, USER_TEXT + blockOf(w, "--session", "old"));
  assert.equal(w.cfgRun("--apply").status, 0);
  assert.equal(fs.readFileSync(w.cfg, "utf8"), blockOf(w) + USER_TEXT);
});

test("ssh-config: a symlinked config is written through, and stays a link", (t) => {
  const w = makeSshWorld(t);
  const real = path.join(w.root, "dotfiles", "ssh_config");
  fs.mkdirSync(path.dirname(real));
  fs.writeFileSync(real, USER_TEXT);
  fs.symlinkSync(real, w.cfg);
  assert.equal(w.cfgRun("--apply").status, 0);
  assert.ok(fs.lstatSync(w.cfg).isSymbolicLink());
  assert.ok(fs.readFileSync(real, "utf8").startsWith("# BEGIN"));
  assert.equal(w.cfgRun("--remove").status, 0);
  assert.ok(fs.lstatSync(w.cfg).isSymbolicLink());
  assert.equal(fs.readFileSync(real, "utf8"), USER_TEXT);
});

test("ssh-config: an unmanaged stanza is left alone by --remove, and an unsafe path is refused", (t) => {
  const w = makeSshWorld(t);
  const text = `${USER_TEXT}Host colab-dev\n    User me\n`;
  fs.writeFileSync(w.cfg, text);
  const rm = w.cfgRun("--remove");
  assert.equal(rm.status, 0);
  assert.equal(fs.readFileSync(w.cfg, "utf8"), text);

  const w2 = makeSshWorld(t);
  const odd = path.join(w2.root, "100%key");
  fs.writeFileSync(odd, "key\n");
  fs.writeFileSync(`${odd}.pub`, ED25519);
  const r = w2.cfgRun("--apply", "--identity", odd);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /cannot go in an ssh config line/);
  assert.ok(!fs.existsSync(w2.cfg));
});

/** What the real ssh would use for HOST with this config file. */
function effective(w, host) {
  const r = spawnSync("ssh", ["-G", "-F", w.cfg, host], {
    encoding: "utf8",
    timeout: budget.timeoutMs,
    env: w.env,
    input: "",
  });
  assert.equal(r.status, 0, r.stderr);
  return Object.fromEntries(
    r.stdout
      .split("\n")
      .filter(Boolean)
      .map((l) => [l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1)]),
  );
}

test("ssh-config: the managed values win over the user's Host *, and other hosts keep theirs", (t) => {
  const w = makeSshWorld(t);
  fs.writeFileSync(w.cfg, USER_TEXT);
  assert.equal(w.cfgRun("--apply").status, 0);
  const dev = effective(w, "colab-dev");
  assert.equal(dev.forwardagent, "no");
  assert.equal(dev.user, "root");
  assert.equal(dev.hostname, "colab-runtime");
  assert.match(dev.controlpath, /\/\.ssh\/cm-[a-z0-9-]+-[0-9a-f]{8}$/);
  assert.ok(dev.controlpath.startsWith(w.home));
  const other = effective(w, "other");
  assert.equal(other.forwardagent, "yes");
  assert.equal(other.user, "bob");
  assert.match(other.controlpath, /^\/tmp\/user-/);
});

test("ssh-config: two sessions, or two session stores, never share a socket", (t) => {
  const w = makeSshWorld(t);
  const paths = new Set();
  for (const args of [
    [],
    ["--session", "two", "--host", "colab-two"],
    ["--colab-config", "a.json", "--host", "colab-a"],
    ["--colab-config", "b.json", "--host", "colab-b"],
  ]) {
    const block = blockOf(w, ...args);
    fs.writeFileSync(w.cfg, block);
    const host = args.includes("--host")
      ? args[args.indexOf("--host") + 1]
      : "colab-dev";
    paths.add(effective(w, host).controlpath);
  }
  assert.equal(paths.size, 4);
});

// True where the realpath the scripts will find folds `..` without the path existing (GNU -m).
function realpathFolds(env) {
  const r = spawnSync("realpath", ["-m", "--", "/a/../b"], {
    encoding: "utf8",
    env,
  });
  return r.status === 0 && r.stdout.trim() === "/b";
}

test("ssh-config: one session store spelled several ways is one socket", (t) => {
  const w = makeSshWorld(t);
  // colab_store_path keeps the path as typed where realpath has no -m (macOS); the next test
  // holds that fallback on every host. Canonical spellings are asserted only where -m works.
  if (!realpathFolds(w.env)) {
    t.skip("realpath on this host has no -m: stores are hashed as typed");
    return;
  }
  // Relative spellings resolve against INIT_CWD, which the world sets to w.root.
  const dir = w.root;
  fs.mkdirSync(path.join(dir, "cfg"));
  fs.writeFileSync(path.join(dir, "cfg", "s.json"), "{}");
  fs.symlinkSync(path.join(dir, "cfg"), path.join(dir, "link"));
  const socketOf = (...args) =>
    blockOf(w, ...args).match(/ControlPath "([^"]+)"/)[1];
  // Concatenated, never path.join: each spelling must reach the script as typed.
  const spellings = [
    `${dir}/cfg/s.json`,
    `${dir}/cfg/./s.json`,
    `${dir}/cfg/../cfg/s.json`,
    `${dir}/link/s.json`,
    `${dir}/./cfg//s.json`,
    "cfg/s.json",
    "./link/../cfg/s.json",
  ];
  const one = new Set(spellings.map((p) => socketOf("--colab-config", p)));
  assert.equal(one.size, 1, [...one].join(" "));
  // A different file is still a different store.
  assert.notEqual(socketOf("--colab-config", `${dir}/cfg/t.json`), [...one][0]);
  // No --colab-config is the CLI's default store, and naming that store is the same store.
  const fallback = socketOf();
  assert.equal(
    socketOf(
      "--colab-config",
      `${w.home}/.config/colab-cli/../colab-cli/sessions.json`,
    ),
    fallback,
  );
  assert.notEqual(fallback, [...one][0]);
});

test("ssh-config: where realpath has no -m, a store is hashed as typed and the block still prints", (t) => {
  const w = makeSshWorld(t);
  script(
    path.join(w.bin, "realpath"),
    'for a in "$@"; do [ "$a" = -m ] && { echo "realpath: illegal option -- m" >&2; exit 1; }; done\nexec /usr/bin/realpath "$@"\n',
  );
  assert.ok(!realpathFolds(w.env), "the stub refuses -m");
  const socketOf = (...args) =>
    blockOf(w, ...args).match(/ControlPath "([^"]+)"/)[1];
  const typed = `${w.root}/cfg/s.json`;
  assert.equal(
    socketOf("--colab-config", typed),
    socketOf("--colab-config", typed),
  );
  assert.notEqual(
    socketOf("--colab-config", typed),
    socketOf("--colab-config", `${w.root}/cfg/./s.json`),
  );
  assert.notEqual(socketOf(), socketOf("--colab-config", typed));
});

test("ssh-config: connecting never makes a VM when the session is gone", (t) => {
  const w = makeSshWorld(t);
  assert.equal(w.cfgRun("--apply").status, 0);
  const connect = () => {
    fs.writeFileSync(w.log, "");
    return spawnSync(
      "ssh",
      [
        "-F",
        w.cfg,
        "-o",
        "BatchMode=yes",
        "-o",
        "ControlMaster=no",
        "-o",
        "ConnectTimeout=5",
        "colab-dev",
        "true",
      ],
      { encoding: "utf8", timeout: budget.timeoutMs, env: w.env, input: "" },
    );
  };
  const proxied = () =>
    readCalls(w.log).some((c) => c[1] === "ssh" && c.includes("--proxy-mode"));

  // No session: the status check stops it before `colab ssh --proxy-mode`, which would create one.
  // (The check's message is not asserted: with ControlPersist set, ssh sends the ProxyCommand's
  // stderr to /dev/null; `ssh -v` shows it.)
  const gone = connect();
  assert.notEqual(gone.status, 0);
  assert.ok(
    readCalls(w.log).some((c) => c[1] === "status"),
    "status was asked",
  );
  assert.ok(!proxied(), "the proxy was never started");

  // Control case: with the session running the proxy runs (and the stub then refuses the connection).
  fs.writeFileSync(path.join(w.root, "sessions"), "agent-skills\n");
  connect();
  assert.ok(proxied(), "the proxy ran for a running session");
  assert.ok(
    readCalls(w.log).some(
      (c) =>
        c[1] === "ssh" && c.includes(path.join(w.home, ".ssh", "id_ed25519")),
    ),
    "the key was passed to the proxy",
  );
});

// --- dev-down.sh -----------------------------------------------------------------------------------

/**
 * A workstation: an origin, its clone standing in for /content/agent-skills (pushed, clean, with an
 * ignored .worktrees/ and ignored.txt), a running session, and the stubs.
 */
function makeDownWorld(t, { cloned = true } = {}) {
  const root = tmp(t, "colab-ws-down-");
  const home = makeHome(root);
  const bin = path.join(root, "bin");
  const log = path.join(root, "calls.log");
  fs.writeFileSync(log, "");
  colabStub(bin, root, log);
  sshStub(bin, root, log, path.join(root, "remote-bin"));
  fs.writeFileSync(path.join(root, "sessions"), "agent-skills\n");
  const origin = path.join(root, "origin.git");
  const repo = path.join(root, "vm", "agent-skills");
  if (cloned) {
    git(root, "init", "-q", "--bare", "-b", "develop", origin);
    git(root, "clone", "-q", origin, repo);
    fs.writeFileSync(
      path.join(repo, ".gitignore"),
      ".worktrees/\nignored.txt\n",
    );
    fs.writeFileSync(path.join(repo, "a.txt"), "a\n");
    git(repo, "add", ".");
    git(repo, "commit", "-q", "-m", "first");
    git(repo, "push", "-q", "origin", "HEAD:develop");
  }
  const skillsConfig = writeAgentSkillsConfig(root, { remoteDir: repo });
  const env = {
    PATH: `${bin}:/usr/bin:/bin`,
    HOME: home,
    TMPDIR: root,
    SKILLS_CONFIG_FILE: skillsConfig,
    COLAB_WORKSTATION_DIR: repo,
    ...GIT_ENV,
  };
  const down = (args = [], extra = {}) => {
    fs.writeFileSync(log, "");
    const r = run(DEV_DOWN, args, { env: { ...env, ...extra }, cwd: root });
    return { ...r, calls: readCalls(log) };
  };
  return { root, home, repo, origin, log, down };
}

const stopped = (r) => r.calls.some((c) => c[0] === "colab" && c[1] === "stop");
const sshCalls = (r) => r.calls.filter((c) => c[0] === "ssh");

const UNSAVED = {
  "a modified file": (w) => fs.writeFileSync(path.join(w.repo, "a.txt"), "b\n"),
  "a staged-only change": (w) => {
    fs.writeFileSync(path.join(w.repo, "new.txt"), "n\n");
    git(w.repo, "add", "new.txt");
  },
  "an untracked file": (w) =>
    fs.writeFileSync(path.join(w.repo, "new.txt"), "n\n"),
  "a commit on a branch no remote has": (w) => {
    git(w.repo, "checkout", "-q", "-b", "wip");
    fs.writeFileSync(path.join(w.repo, "a.txt"), "b\n");
    git(w.repo, "commit", "-q", "-am", "wip");
  },
  "a stash": (w) => {
    fs.writeFileSync(path.join(w.repo, "a.txt"), "b\n");
    git(w.repo, "stash", "-q");
  },
  "a commit on a detached HEAD": (w) => {
    git(w.repo, "checkout", "-q", "--detach");
    fs.writeFileSync(path.join(w.repo, "a.txt"), "b\n");
    git(w.repo, "commit", "-q", "-am", "detached");
  },
  "an edit in a linked worktree under the ignored .worktrees/": (w) => {
    git(
      w.repo,
      "worktree",
      "add",
      "-q",
      "-b",
      "side",
      ".worktrees/side",
      "origin/develop",
    );
    git(w.repo, "push", "-q", "origin", "side");
    fs.writeFileSync(path.join(w.repo, ".worktrees", "side", "a.txt"), "c\n");
  },
};

for (const [name, make] of Object.entries(UNSAVED)) {
  test(`dev-down: ${name} refuses with exit 3 and the VM is not stopped`, (t) => {
    const w = makeDownWorld(t);
    make(w);
    const r = w.down();
    assert.equal(r.status, 3, r.stderr);
    assert.ok(!stopped(r), "colab stop was not called");
    assert.match(r.stderr, /was NOT stopped/);
    assert.match(r.stderr, /--force/);
  });
}

test("dev-down: a repository git cannot read exits 1, and the VM is not stopped", (t) => {
  const w = makeDownWorld(t);
  fs.writeFileSync(path.join(w.repo, ".git", "HEAD"), "garbage\n");
  const r = w.down();
  assert.equal(r.status, 1, r.stderr);
  assert.ok(!stopped(r));
  assert.match(r.stderr, /could not finish/);
});

test("dev-down: a connection that fails during the check exits 1, and the VM is not stopped", (t) => {
  const w = makeDownWorld(t);
  const r = w.down([], { STUB_AUDIT_STATUS: "255" });
  assert.equal(r.status, 1);
  assert.ok(!stopped(r));
  // A fresh world: the first left its connection open, as a real refusal does.
  const noMaster = makeDownWorld(t).down([], { STUB_MASTER_STATUS: "255" });
  assert.equal(noMaster.status, 1);
  assert.ok(!stopped(noMaster));
});

test("dev-down: nothing to lose stops the VM and closes the connection", (t) => {
  const cases = {
    clean: () => {},
    "only an ignored file": (w) =>
      fs.writeFileSync(path.join(w.repo, "ignored.txt"), "x\n"),
    "a branch that is pushed": (w) => {
      git(w.repo, "checkout", "-q", "-b", "pushed");
      fs.writeFileSync(path.join(w.repo, "a.txt"), "b\n");
      git(w.repo, "commit", "-q", "-am", "p");
      git(w.repo, "push", "-q", "origin", "pushed");
    },
  };
  for (const [name, make] of Object.entries(cases)) {
    const w = makeDownWorld(t);
    make(w);
    const r = w.down();
    assert.equal(r.status, 0, `${name}: ${r.stderr}`);
    assert.ok(stopped(r), `${name}: stopped`);
    assert.ok(
      sshCalls(r).some((c) => c.includes("-O") && c.includes("exit")),
      `${name}: the master was closed`,
    );
    assert.equal(
      fs
        .readdirSync(path.join(w.home, ".ssh"))
        .filter((f) => f.startsWith("cm-")).length,
      0,
      `${name}: no socket left`,
    );
  }
});

test("dev-down: a VM with nothing cloned is stopped", (t) => {
  const w = makeDownWorld(t, { cloned: false });
  const r = w.down();
  assert.equal(r.status, 0, r.stderr);
  assert.ok(stopped(r));
});

test("dev-down: --force stops a VM that holds unsaved work, and says it skipped the check", (t) => {
  const w = makeDownWorld(t);
  UNSAVED["an untracked file"](w);
  const r = w.down(["--force"]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(stopped(r));
  assert.match(r.stdout, /--force: the check for unsaved work was skipped/);
});

test("dev-down: a session that is not running opens no connection; an unanswered status stops nothing", (t) => {
  const w = makeDownWorld(t);
  fs.writeFileSync(path.join(w.root, "sessions"), "");
  const r = w.down();
  assert.equal(r.status, 0);
  assert.match(r.stdout, /not running/);
  assert.deepEqual(sshCalls(r), []);

  const w2 = makeDownWorld(t);
  const broken = w2.down([], { STUB_STATUS_BROKEN: "1" });
  assert.equal(broken.status, 1);
  assert.ok(!stopped(broken));
  assert.deepEqual(sshCalls(broken), []);
});

// --- dev-up.sh -------------------------------------------------------------------------------------

/**
 * A laptop checkout on branch feature/x with an SSH origin, the stubs, and a VM whose git, gh and npm
 * are stubs: git clone makes a .git/config holding the URL it was given.
 */
function makeUpWorld(t) {
  const root = tmp(t, "colab-ws-up-");
  const home = makeHome(root);
  const bin = path.join(root, "bin");
  const remoteBin = path.join(root, "remote-bin");
  const log = path.join(root, "calls.log");
  const remoteLog = path.join(root, "remote.log");
  fs.writeFileSync(log, "");
  fs.writeFileSync(remoteLog, "");
  colabStub(bin, root, log);
  sshStub(bin, root, log, remoteBin);
  script(
    path.join(remoteBin, "gh"),
    `printf '%s ' gh "$@" >>"${remoteLog}"; echo >>"${remoteLog}"\ncase "$*" in *--with-token*) cat >"${root}/gh.stdin" ;; esac\n`,
  );
  script(
    path.join(remoteBin, "npm"),
    `echo "npm $* CI=\${CI-unset}" >>"${remoteLog}"\n`,
  );
  script(
    path.join(remoteBin, "git"),
    `echo "git $*" >>"${remoteLog}"
[ "$1" = -C ] && { dir="$2"; shift 2; }
case "$1" in
  clone) mkdir -p "$4/.git"; : >"$4/package.json"; printf '[remote "origin"]\\n\\turl = %s\\n' "$3" >"$4/.git/config" ;;
  rev-parse) [ "$2" = --abbrev-ref ] && echo checked-out; [ "$2" = --verify ] && [[ "$4" == *missing* ]] && exit 1; exit 0 ;;
esac
exit 0
`,
  );
  const repo = path.join(root, "laptop");
  fs.mkdirSync(repo);
  git(repo, "init", "-q", "-b", "feature/x");
  git(repo, "remote", "add", "origin", "git@github.com:Owner/Repo.git");
  git(repo, "config", "user.name", "Dev Person");
  git(repo, "config", "user.email", "dev@example.com");
  git(repo, "commit", "-q", "--allow-empty", "-m", "x");
  const vmDir = path.join(root, "vm", "agent-skills");
  const skillsConfig = writeAgentSkillsConfig(root, { remoteDir: vmDir });
  const env = {
    PATH: `${bin}:/usr/bin:/bin`,
    HOME: home,
    TMPDIR: root,
    INIT_CWD: repo,
    SKILLS_CONFIG_FILE: skillsConfig,
    COLAB_WORKSTATION_DIR: vmDir,
    ...GIT_ENV,
  };
  const up = (args = [], extra = {}, input = "") => {
    fs.writeFileSync(log, "");
    fs.writeFileSync(remoteLog, "");
    const r = run(DEV_UP, args, {
      env: { ...env, ...extra },
      cwd: repo,
      input,
    });
    return {
      ...r,
      calls: readCalls(log),
      remote: fs.readFileSync(remoteLog, "utf8"),
      raw: fs.readFileSync(log, "utf8"),
    };
  };
  return { root, home, repo, vmDir, skillsConfig, up };
}

test("dev-up: --gh-auth sends the token on stdin only, never in a command line or .git/config", (t) => {
  const w = makeUpWorld(t);
  const r = w.up(["--gh-auth"], { GH_TOKEN: TOKEN });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(
    fs.readFileSync(path.join(w.root, "gh.stdin"), "utf8"),
    `${TOKEN}\n`,
    "the VM's gh read the token from stdin",
  );
  assert.match(r.remote, /gh auth login .*--with-token/);
  assert.match(r.remote, /gh auth setup-git/);
  assert.ok(!r.raw.includes(TOKEN), "no recorded argv holds the token");
  assert.ok(!r.remote.includes(TOKEN), "no VM command line holds it");
  assert.ok(
    !fs
      .readFileSync(path.join(w.vmDir, ".git", "config"), "utf8")
      .includes(TOKEN),
  );
  assert.match(r.stdout, /push: +yes/);

  const s = w.up(["--gh-token-stdin"], {}, `${TOKEN}\n`);
  assert.equal(s.status, 0, s.stderr);
  assert.ok(!s.raw.includes(TOKEN));
  assert.match(s.remote, /--with-token/);
});

test("dev-up: the printed ssh-config command, run as printed, configures this run's session", (t) => {
  const w = makeUpWorld(t);
  const store = path.join(w.root, "my store.json");
  fs.writeFileSync(store, "{}");
  const args = [
    "--session",
    "other",
    "--host",
    "colab-other",
    "--colab-config",
    store,
  ];
  const r = w.up(args);
  assert.equal(r.status, 0, r.stderr);
  const hint = r.stdout.match(
    /first run: bash \S+ssh-config\.sh (--apply .*?) {3}\(then/,
  );
  assert.ok(hint, r.stdout);
  // The world's colab stub and nothing else of its bin: the block needs a colab path, and the
  // check needs the real ssh, which the world's stub ssh would shadow. CI has no real colab.
  const colabOnly = path.join(w.root, "colab-only");
  fs.mkdirSync(colabOnly);
  fs.symlinkSync(
    path.join(w.root, "bin", "colab"),
    path.join(colabOnly, "colab"),
  );
  const env = { PATH: `${colabOnly}:${process.env.PATH}`, HOME: w.home };
  // Run the printed words through a shell, as a person pasting them would.
  const applied = spawnSync(
    "bash",
    ["-c", `bash "$0" ${hint[1]}`, SSH_CONFIG],
    { encoding: "utf8", env },
  );
  assert.equal(applied.status, 0, applied.stderr);
  // The block it wrote is the one this run's options check for (the real ssh, not the world's stub).
  const check = spawnSync(
    "bash",
    [
      SSH_CONFIG,
      "--check",
      ...args,
      "--identity",
      path.join(w.home, ".ssh", "id_ed25519"),
    ],
    { encoding: "utf8", env },
  );
  assert.equal(check.status, 0, check.stdout + check.stderr);
  assert.match(check.stdout, /^configured/);
});

test("dev-up: a state --apply would refuse gets ssh-config's own reason, not the --apply hint", (t) => {
  const w = makeUpWorld(t);
  fs.mkdirSync(path.join(w.home, ".ssh"), { recursive: true });
  fs.writeFileSync(
    path.join(w.home, ".ssh", "config"),
    "Host colab-dev\n  HostName example.invalid\n",
  );
  const r = w.up();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /connect: +not set up: unmanaged-host-conflict: /);
  assert.doesNotMatch(r.stdout, /--apply/);
  // Control: with no block at all, the hint is the --apply command.
  fs.rmSync(path.join(w.home, ".ssh", "config"));
  const absent = w.up();
  assert.equal(absent.status, 0, absent.stderr);
  assert.match(
    absent.stdout,
    /connect: +first run: bash \S+ssh-config\.sh --apply /,
  );
});

test("dev-up: a stderr line ahead of ssh-config's state word does not decide the connect line", (t) => {
  const w = makeUpWorld(t);
  // BASH_ENV runs in every non-interactive bash, ssh-config's included: a line on stderr before
  // anything else, as a shell startup warning would be.
  const noise = path.join(w.root, "noise.sh");
  fs.writeFileSync(noise, "echo 'bash: warning: injected startup noise' >&2\n");
  const absent = w.up([], { BASH_ENV: noise });
  assert.equal(absent.status, 0, absent.stderr);
  assert.match(
    absent.stdout,
    /connect: +first run: bash \S+ssh-config\.sh --apply /,
  );
  // A refusal still names its state from stdout, not the noise.
  fs.mkdirSync(path.join(w.home, ".ssh"), { recursive: true });
  fs.writeFileSync(
    path.join(w.home, ".ssh", "config"),
    "Host colab-dev\n  HostName example.invalid\n",
  );
  const refused = w.up([], { BASH_ENV: noise });
  assert.match(
    refused.stdout,
    /connect: +not set up: unmanaged-host-conflict: /,
  );
  assert.doesNotMatch(refused.stdout, /injected startup noise/);
  // With nothing on stdout (a config file it cannot read), the reason comes from stderr.
  fs.rmSync(path.join(w.home, ".ssh", "config"));
  fs.mkdirSync(path.join(w.home, ".ssh", "config"));
  const unreadable = w.up();
  assert.match(
    unreadable.stdout,
    /connect: +not set up: ✗ .*\.ssh\/config is not a readable file/,
  );
});

test("dev-up: without a flag a set GH_TOKEN is not sent, and the run says so", (t) => {
  const w = makeUpWorld(t);
  const r = w.up([], { GH_TOKEN: TOKEN });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!fs.existsSync(path.join(w.root, "gh.stdin")));
  assert.doesNotMatch(r.remote, /gh auth/);
  assert.match(r.stdout, /GH_TOKEN is set but was not sent/);
  assert.match(r.stdout, /push: +no/);
});

test("dev-up: the origin becomes an https URL, and a URL with credentials is refused", (t) => {
  const w = makeUpWorld(t);
  const r = w.up();
  assert.equal(r.status, 0, r.stderr);
  assert.match(
    r.remote,
    /git clone --no-single-branch https:\/\/github\.com\/Owner\/Repo\.git /,
  );
  assert.match(r.remote, /git -C \S+ config user\.name Dev Person/);
  assert.match(r.remote, /npm install --no-audit --no-fund CI=unset/);

  const bad = w.up(["--repo-url", "https://someone:secret@github.com/O/R.git"]);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /holds credentials/);
  assert.deepEqual(bad.calls, [], "nothing ran");

  const ssh = makeUpWorld(t).up(["--repo-url", "ssh://git@github.com/O/R"]);
  assert.equal(ssh.status, 0, ssh.stderr);
  assert.match(
    ssh.remote,
    /git clone --no-single-branch https:\/\/github\.com\/O\/R\.git /,
  );
});

test("dev-up: only the master connection can reach colab; every other ssh call cannot", (t) => {
  const w = makeUpWorld(t);
  const r = w.up();
  assert.equal(r.status, 0, r.stderr);
  const ssh = sshCalls(r).filter((c) => !c.includes("-G"));
  const proxies = ssh.map(
    (c) => c.find((a) => a.startsWith("ProxyCommand=")) || "",
  );
  const viaColab = proxies.filter((p) => /colab.* ssh --proxy-mode/.test(p));
  assert.equal(viaColab.length, 1, "one master");
  assert.ok(ssh[proxies.indexOf(viaColab[0])].includes("-M"));
  for (const [i, p] of proxies.entries())
    if (p !== viaColab[0])
      assert.equal(p, "ProxyCommand=false", ssh[i].join(" "));
  // The master is on the socket the managed block names.
  const block = spawnSync("bash", [SSH_CONFIG, "--print"], {
    encoding: "utf8",
    cwd: w.repo,
    env: {
      PATH: `${path.join(w.root, "bin")}:/usr/bin:/bin`,
      HOME: w.home,
      SKILLS_CONFIG_FILE: w.skillsConfig,
    },
  }).stdout;
  const socket = ssh[proxies.indexOf(viaColab[0])]
    .find((a) => a.startsWith("ControlPath="))
    .slice("ControlPath=".length);
  assert.ok(block.includes(`ControlPath "${socket}"`));
});

test("dev-up: an existing checkout is fetched only: no checkout, pull, prune or reset", (t) => {
  const w = makeUpWorld(t);
  fs.mkdirSync(path.join(w.vmDir, ".git"), { recursive: true });
  const r = w.up();
  assert.equal(r.status, 0, r.stderr);
  const gits = r.remote.split("\n").filter((l) => l.startsWith("git "));
  assert.ok(gits.some((l) => /fetch --all --tags/.test(l)));
  for (const l of gits) {
    assert.doesNotMatch(l, / (checkout|pull|reset|clone)\b|--prune/, l);
  }
  // With --branch it switches, and still never resets.
  const b = w.up(["--branch", "develop"]);
  assert.equal(b.status, 0, b.stderr);
  assert.match(b.remote, /git -C \S+ checkout develop/);
  assert.doesNotMatch(b.remote, /reset|pull|--prune/);
});

test("dev-up: a first clone checks out this branch when origin has it, else develop", (t) => {
  const w = makeUpWorld(t);
  const r = w.up();
  assert.match(r.remote, /git -C \S+ checkout feature\/x/);
  const w2 = makeUpWorld(t);
  git(w2.repo, "checkout", "-q", "-b", "missing-branch");
  const m = w2.up();
  assert.equal(m.status, 0, m.stderr);
  assert.match(
    m.stdout,
    /origin has no branch missing-branch; checking out checked-out/,
  );
  assert.match(m.remote, /git -C \S+ checkout checked-out/);
  assert.match(m.stderr, /commit\(s\) here that are on no remote branch/);
});

test("dev-up: a failure after the VM is made names the stop command, and nothing stops it", (t) => {
  const w = makeUpWorld(t);
  const r = w.up([], { STUB_BOOTSTRAP_STATUS: "1" });
  assert.equal(r.status, 1);
  assert.ok(r.calls.some((c) => c[0] === "colab" && c[1] === "new"));
  assert.ok(!stopped(r));
  assert.match(r.stderr, /may be running/);
  assert.match(r.stderr, /colab stop -s agent-skills/);

  // A VM it only attached to is not reported as made here.
  const again = w.up([], { STUB_BOOTSTRAP_STATUS: "1" });
  assert.equal(again.status, 1);
  assert.ok(!again.calls.some((c) => c[0] === "colab" && c[1] === "new"));
  assert.doesNotMatch(again.stderr, /may be running/);
});

test("dev-up: usage errors exit 2 before anything runs", (t) => {
  const w = makeUpWorld(t);
  for (const [args, env] of [
    [["--gh-auth", "--gh-token-stdin"], { GH_TOKEN: TOKEN }],
    [["--gh-auth"], {}],
    [["--session", "-x"], {}],
    [["--gpu", "Z9"], {}],
  ]) {
    const r = w.up(args, env);
    assert.equal(r.status, 2, args.join(" "));
    assert.deepEqual(r.calls, []);
  }
});

// --- bootstrap.sh --workstation --------------------------------------------------------------------

/** The system tools bootstrap.sh and the stubs use, and nothing else: this machine's own tmux, jq or
 * gh must not be found in /usr/bin. */
const SYSTEM_TOOLS = [
  "bash",
  "env",
  "sh",
  "mkdir",
  "sha256sum",
  "tar",
  "install",
  "mktemp",
  "rm",
  "date",
  "cat",
  "grep",
  "uname",
  "mv",
  "head",
  "chmod",
  "xz",
  "gzip",
  "dirname",
  "sed",
  "awk",
  "ls",
  "cp",
  "touch",
  "tr",
  "cut",
];

function systemBin(root) {
  const sys = path.join(root, "sys");
  fs.mkdirSync(sys);
  for (const tool of SYSTEM_TOOLS) {
    const where = spawnSync("bash", ["-c", 'command -v "$1"', "_", tool], {
      encoding: "utf8",
    }).stdout.trim();
    if (where.startsWith("/")) fs.symlinkSync(where, path.join(sys, tool));
  }
  return sys;
}

/**
 * A VM for bootstrap.sh, as in test-colab-runner.test.js, with root/usr/local/bin first on PATH so an
 * installed binary is the one found, and only SYSTEM_TOOLS after the stubs. tmux is missing until
 * apt-get installs it.
 */
function makeVm(t) {
  const root = tmp(t, "colab-ws-boot-");
  const bin = path.join(root, "bin");
  const local = path.join(root, "usr", "local", "bin");
  const sys = systemBin(root);
  fs.mkdirSync(bin);
  const log = path.join(root, "log");
  fs.writeFileSync(log, "");
  const says = (name, out) =>
    script(path.join(bin, name), `[ "$1" = -m ] || echo "${out}"\n`);
  says("node", "v22.23.5");
  says("npm", "11.21.3");
  says("git", "git version 2.56.1");
  says("jq", "jq-1.7");
  says("shellcheck", "version: 0.11.0");
  says("python3", "Python 3.13.18");
  says("gh", "gh version 2.67.0 (2025-01-01)");
  for (const f of ["gawk", "mawk", "zsh", "rsync", "flock", "pgrep", "xz"])
    says(f, f);
  script(
    path.join(bin, "id"),
    `[ $# -eq 1 ] && { [ -n "\${AS_RUNNER:-}" ] && echo 1001 || echo 0; exit 0; }
[ -d "${root}/home/colabrunner" ] || exit 1
echo 1001
`,
  );
  script(path.join(bin, "useradd"), `mkdir -p "${root}/home/colabrunner"\n`);
  script(path.join(bin, "runuser"), `shift 3\nexport AS_RUNNER=1\nexec "$@"\n`);
  script(
    path.join(bin, "apt-get"),
    `${LOG_FN(log)}cat >/dev/null
log apt-get "$@"
case "$*" in *install*tmux*) printf '#!/usr/bin/env bash\\necho "tmux 3.4"\\n' >"${bin}/tmux"; chmod +x "${bin}/tmux" ;; esac
`,
  );
  script(
    path.join(bin, "curl"),
    `${LOG_FN(log)}log curl "$@"
while [ $# -gt 0 ]; do [ "$1" = -o ] && echo tampered >"$2"; shift; done
`,
  );
  const boot = (args = [], { env = {}, text } = {}) => {
    fs.writeFileSync(log, "");
    const res = spawnSync("bash", ["-s", "--", ...args], {
      cwd: root,
      input: text ?? fs.readFileSync(BOOTSTRAP),
      encoding: "utf8",
      timeout: budget.timeoutMs,
      env: {
        PATH: `${local}:${bin}:${sys}`,
        HOME: root,
        TMPDIR: root,
        COLAB_BOOTSTRAP_ROOT: root,
        ...env,
      },
    });
    return { ...res, calls: readCalls(log) };
  };
  return { root, bin, local, boot };
}

test("bootstrap: a valid base stamp does not skip the workstation extras", (t) => {
  const vm = makeVm(t);
  const base = vm.boot();
  assert.equal(base.status, 0, base.stderr);
  const ws = vm.boot(["--workstation"]);
  assert.equal(ws.status, 0, ws.stderr);
  assert.match(ws.stdout, /phase: bootstrap skipped/);
  assert.match(ws.stdout, /phase: workstation\n/);
  assert.ok(ws.calls.some((c) => c[0] === "apt-get" && c.includes("tmux")));
  assert.match(
    ws.stdout,
    /workstation: ready \(gh version 2\.67\.0.*tmux 3\.4\)/,
  );
  const again = vm.boot(["--workstation"]);
  assert.equal(again.status, 0);
  assert.match(again.stdout, /phase: workstation skipped/);
  assert.deepEqual(again.calls, []);
});

/** bootstrap.sh with jq's pin replaced by the checksum of a jq the test made, which says 1.7.1. */
function withFakeJq(vm) {
  const fake = "#!/usr/bin/env bash\necho jq-1.7.1\n";
  const sum = crypto.createHash("sha256").update(fake).digest("hex");
  const text = fs
    .readFileSync(BOOTSTRAP, "utf8")
    .replace(/^JQ_SHA=.*$/m, `JQ_SHA=${sum}`);
  fs.rmSync(path.join(vm.bin, "jq"));
  return { fake, text };
}

test("bootstrap: a cached archive with the right checksum installs with no download", (t) => {
  const vm = makeVm(t);
  script(path.join(vm.bin, "uname"), "echo x86_64\n");
  const { fake, text } = withFakeJq(vm);
  const cache = path.join(vm.root, "cache");
  fs.mkdirSync(cache);
  fs.writeFileSync(path.join(cache, "jq-1.7.1-linux-amd64"), fake);
  const r = vm.boot(["--cache-dir", cache], { text });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /cache-hit: jq-1\.7\.1-linux-amd64/);
  assert.deepEqual(
    r.calls.filter((c) => c[0] === "curl"),
    [],
    "no download",
  );

  // A cut-short copy is not used: it is downloaded again (and the stub's download is refused).
  const vm2 = makeVm(t);
  script(path.join(vm2.bin, "uname"), "echo x86_64\n");
  const two = withFakeJq(vm2);
  const cache2 = path.join(vm2.root, "cache");
  fs.mkdirSync(cache2);
  fs.writeFileSync(
    path.join(cache2, "jq-1.7.1-linux-amd64"),
    "#!/usr/bin/env ba",
  );
  const bad = vm2.boot(["--cache-dir", cache2], { text: two.text });
  assert.equal(bad.status, 1);
  assert.ok(
    bad.calls.some((c) => c[0] === "curl"),
    "downloaded again",
  );
  assert.match(bad.stderr, /checksum mismatch/);
});

/**
 * Builds a real archive of `files` ({relative path: script text}) under `top/`, writes it into `cache`
 * as `name`, and returns its sha256. tar runs here, on this machine, as bootstrap.sh's own tar would.
 */
function cachedArchive(root, cache, name, top, files, flag) {
  const stage = fs.mkdtempSync(path.join(root, "stage-"));
  for (const [rel, text] of Object.entries(files)) {
    script(path.join(stage, top, rel), text);
  }
  const out = path.join(cache, name);
  const r = spawnSync("tar", [flag, "-cf", out, "-C", stage, top], {
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  return crypto.createHash("sha256").update(fs.readFileSync(out)).digest("hex");
}

test("bootstrap: cached node, jq, shellcheck and gh archives install with no download", (t) => {
  const vm = makeVm(t);
  script(path.join(vm.bin, "uname"), "echo x86_64\n");
  let { fake, text } = withFakeJq(vm);
  // Missing until installed from the cache; the system xz, not the stub, unpacks the .tar.xz files.
  for (const tool of ["node", "npm", "shellcheck", "gh", "xz"]) {
    fs.rmSync(path.join(vm.bin, tool));
  }
  const cache = path.join(vm.root, "cache");
  fs.mkdirSync(cache);
  fs.writeFileSync(path.join(cache, "jq-1.7.1-linux-amd64"), fake);
  const sums = {
    NODE_SHA: cachedArchive(
      vm.root,
      cache,
      "node-v22.14.0-linux-x64.tar.xz",
      "node-v22.14.0-linux-x64",
      {
        "bin/node": '[ "$1" = -m ] || echo v22.14.0\n',
        "bin/npm": '[ "$1" = -m ] || echo 10.9.2\n',
      },
      "-J",
    ),
    SHELLCHECK_SHA: cachedArchive(
      vm.root,
      cache,
      "shellcheck-v0.11.0.linux.x86_64.tar.xz",
      "shellcheck-v0.11.0",
      { shellcheck: "echo 'version: 0.11.0'\n" },
      "-J",
    ),
    GH_SHA: cachedArchive(
      vm.root,
      cache,
      "gh_2.67.0_linux_amd64.tar.gz",
      "gh_2.67.0_linux_amd64",
      { "bin/gh": "echo 'gh version 2.67.0 (2025-01-01)'\n" },
      "-z",
    ),
  };
  for (const [key, sum] of Object.entries(sums)) {
    text = text.replace(new RegExp(`^${key}=.*$`, "m"), `${key}=${sum}`);
  }
  const r = vm.boot(["--cache-dir", cache, "--workstation"], { text });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const name of [
    "node-v22.14.0-linux-x64.tar.xz",
    "jq-1.7.1-linux-amd64",
    "shellcheck-v0.11.0.linux.x86_64.tar.xz",
    "gh_2.67.0_linux_amd64.tar.gz",
  ]) {
    assert.ok(
      r.stdout.includes(`cache-hit: ${name}\n`),
      `${name} from the cache`,
    );
  }
  assert.deepEqual(
    r.calls.filter((c) => c[0] === "curl"),
    [],
    "no download",
  );
  for (const tool of ["node", "jq", "shellcheck", "gh"]) {
    assert.ok(fs.existsSync(path.join(vm.local, tool)), `${tool} installed`);
  }
});

test("bootstrap: with Drive mounted, the cache and the observation log live on Drive", (t) => {
  const vm = makeVm(t);
  script(path.join(vm.bin, "uname"), "echo x86_64\n");
  const { fake, text } = withFakeJq(vm);
  const drive = path.join(vm.root, "content", "drive", "MyDrive");
  const cache = path.join(drive, ".colab-workstation", "cache");
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(path.join(cache, "jq-1.7.1-linux-amd64"), fake);
  fs.mkdirSync(path.join(vm.root, "root"));
  fs.writeFileSync(path.join(vm.root, "root", ".bashrc"), "# theirs\n");
  const r = vm.boot(["--workstation"], { text });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /cache-hit: jq-1\.7\.1-linux-amd64/);
  assert.ok(
    fs.existsSync(
      path.join(drive, ".colab-workstation", "default", "observations"),
    ),
  );
  assert.equal(
    fs.readFileSync(
      path.join(vm.root, "etc", "profile.d", "colab-workstation-default.sh"),
      "utf8",
    ),
    "export OBS_WORKSPACE=/content/drive/MyDrive/.colab-workstation/default/observations\n",
  );
  const bashrc = () =>
    fs.readFileSync(path.join(vm.root, "root", ".bashrc"), "utf8");
  assert.match(
    bashrc(),
    /^\[ -f \/etc\/profile\.d\/colab-workstation-default\.sh \] && \. .*\n# theirs\n$/,
  );
  assert.equal(vm.boot(["--workstation"], { text }).status, 0);
  assert.equal(
    bashrc().match(/colab-workstation-default\.sh/g).length,
    2,
    "one line, not two",
  );
});

test("bootstrap: archives downloaded before Drive was mounted are copied to the Drive cache", (t) => {
  const vm = makeVm(t);
  const local = path.join(vm.root, "var", "cache", "colab-workstation");
  fs.mkdirSync(local, { recursive: true });
  fs.writeFileSync(path.join(local, "gh_2.67.0_linux_amd64.tar.gz"), "archive");
  fs.writeFileSync(path.join(local, "node.tar.xz.part"), "cut short");
  const drive = path.join(vm.root, "content", "drive", "MyDrive");
  fs.mkdirSync(drive, { recursive: true });
  const r = vm.boot(["--workstation"]);
  assert.equal(r.status, 0, r.stderr);
  const cache = path.join(drive, ".colab-workstation", "cache");
  assert.deepEqual(fs.readdirSync(cache), ["gh_2.67.0_linux_amd64.tar.gz"]);
  assert.equal(
    fs.readFileSync(path.join(cache, "gh_2.67.0_linux_amd64.tar.gz"), "utf8"),
    "archive",
  );
});

test("bootstrap: without Drive the workstation says the log stays on the VM", (t) => {
  const vm = makeVm(t);
  const r = vm.boot(["--workstation"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Google Drive is not mounted/);
  assert.ok(!fs.existsSync(path.join(vm.root, "etc", "profile.d")));
});

// --- as-colabrunner.sh -----------------------------------------------------------------------------

test("as-colabrunner: the scripts run as colabrunner in a copy that holds uncommitted edits", (t) => {
  const root = tmp(t, "colab-ws-runner-");
  const bin = path.join(root, "bin");
  const log = path.join(root, "calls.log");
  fs.writeFileSync(log, "");
  script(
    path.join(bin, "id"),
    `[ "$1" = -un ] && { echo someone; exit 0; }
[ $# -eq 1 ] && { echo "\${STUB_UID:-0}"; exit 0; }
echo 1001
`,
  );
  script(path.join(bin, "chown"), `${LOG_FN(log)}log chown "$@"\n`);
  script(path.join(bin, "pgrep"), "exit 1\n");
  script(
    path.join(bin, "runuser"),
    `${LOG_FN(log)}log runuser "$PWD" "$@"\n[ -f edited.txt ] && cat edited.txt >"${root}/seen"\nexit "\${STUB_SUITE_STATUS:-0}"\n`,
  );
  const repo = path.join(root, "agent-skills");
  fs.mkdirSync(repo);
  git(repo, "init", "-q", "-b", "develop");
  fs.writeFileSync(path.join(repo, "edited.txt"), "committed\n");
  fs.writeFileSync(path.join(repo, ".gitignore"), "secret.env\n");
  git(repo, "add", ".");
  git(repo, "commit", "-q", "-m", "x");
  fs.writeFileSync(path.join(repo, "edited.txt"), "uncommitted\n");
  fs.writeFileSync(path.join(repo, "secret.env"), "x\n");
  const check = path.join(root, "agent-skills-check");
  const env = {
    PATH: `${bin}:/usr/bin:/bin`,
    HOME: root,
    TMPDIR: root,
    COLAB_CHECK_DIR: check,
    COLAB_CHECK_LOCK: path.join(root, "lock", "run.lock"),
    ...GIT_ENV,
  };
  const r = run(AS_RUNNER, ["ci:fast"], { env, cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  const calls = readCalls(log);
  const suite = calls.find((c) => c[0] === "runuser");
  assert.equal(suite[1], check, "ran in the copy");
  assert.deepEqual(suite.slice(2, 5), ["-u", "colabrunner", "--"]);
  assert.ok(fs.readFileSync(log, "utf8").includes("ci:fast"));
  assert.equal(
    fs.readFileSync(path.join(root, "seen"), "utf8"),
    "uncommitted\n",
  );
  assert.ok(
    !fs.existsSync(path.join(check, "secret.env")),
    "ignored files stay out",
  );
  const chowns = calls.filter((c) => c[0] === "chown");
  assert.ok(chowns.length > 0);
  for (const c of chowns)
    assert.ok(c.includes(check) && !c.includes(repo), c.join(" "));

  assert.equal(
    run(AS_RUNNER, [], { env: { ...env, STUB_SUITE_STATUS: "7" }, cwd: repo })
      .status,
    7,
  );
  const notRoot = run(AS_RUNNER, [], {
    env: { ...env, STUB_UID: "1000" },
    cwd: repo,
  });
  assert.equal(notRoot.status, 2);
  assert.match(notRoot.stderr, /run as root/);
  assert.equal(run(AS_RUNNER, ["bad;name"], { env, cwd: repo }).status, 2);
});
