"use strict";

const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "../../..");
const SKILL_SCRIPTS = path.join(REPO_ROOT, "skills/colab-workstation/scripts");
const MAX_BUF = 256 * 1024 * 1024;

function mkTmpDir(t, prefix = "colab-ws-test-") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.INIT_CWD;
  return env;
}

function runBash(args, opts = {}) {
  return spawnSync("bash", args, {
    encoding: "utf8",
    ...opts,
    env: cleanEnv(opts.env),
    maxBuffer: MAX_BUF,
  });
}

function runGit(args, opts = {}) {
  return spawnSync("git", args, {
    encoding: "utf8",
    ...opts,
    env: cleanEnv(opts.env),
    maxBuffer: MAX_BUF,
  });
}

function initGitRepo(
  dir,
  { origin = "https://github.com/example/repo.git", branch = "main" } = {},
) {
  fs.mkdirSync(dir, { recursive: true });
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Test User",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test User",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
  let r = runGit(["init", "-b", branch], { cwd: dir, env });
  assert.equal(r.status, 0, r.stderr);
  r = runGit(["config", "user.name", "Test User"], { cwd: dir, env });
  assert.equal(r.status, 0, r.stderr);
  r = runGit(["config", "user.email", "test@example.com"], {
    cwd: dir,
    env,
  });
  assert.equal(r.status, 0, r.stderr);
  if (origin) {
    r = runGit(["remote", "add", "origin", origin], { cwd: dir, env });
    assert.equal(r.status, 0, r.stderr);
  }
  fs.writeFileSync(path.join(dir, "README.md"), "# test\n");
  r = runGit(["add", "README.md"], { cwd: dir, env });
  assert.equal(r.status, 0, r.stderr);
  r = runGit(["commit", "-m", "init"], { cwd: dir, env });
  assert.equal(r.status, 0, r.stderr);
}

function writeExecutable(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, { mode: 0o755 });
}

function makeFakeEd25519Key(dir) {
  const key = path.join(dir, "id_ed25519");
  fs.writeFileSync(key, "FAKE-PRIVATE-KEY\n", { mode: 0o600 });
  fs.writeFileSync(
    `${key}.pub`,
    "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey test@example\n",
    {
      mode: 0o644,
    },
  );
  return key;
}

function parseKeyVal(stdout) {
  const out = {};
  for (const line of stdout.split("\n")) {
    const idx = line.indexOf("=");
    if (idx > 0) out[line.slice(0, idx)] = line.slice(idx + 1);
  }
  return out;
}

describe("resolve-colab-config.sh", () => {
  test("derives defaults from git repository name when skills-config.yaml is absent", (t) => {
    const base = mkTmpDir(t);
    const repo = path.join(base, "Repo Alpha_1");
    initGitRepo(repo);

    const res = runBash(
      [path.join(SKILL_SCRIPTS, "resolve-colab-config.sh"), "--print"],
      {
        cwd: repo,
        env: { ...process.env, HOME: base, SKILLS_CONFIG_FILE: "" },
      },
    );
    assert.equal(res.status, 0, res.stderr);
    const cfg = parseKeyVal(res.stdout);
    assert.equal(cfg.COLAB_PROJECT_SLUG, "repo-alpha_1");
    assert.equal(cfg.COLAB_SESSION, "repo-alpha_1");
    assert.equal(cfg.COLAB_HOST_ALIAS, "colab-repo-alpha_1");
    assert.equal(cfg.COLAB_WORKSTATION_DIR, "/content/repo-alpha_1");
    assert.equal(cfg.COLAB_CHECK_DIR, "/content/repo-alpha_1-check");
    assert.equal(
      cfg.COLAB_VM_LOCK,
      "/var/lib/colab-workstation-repo-alpha_1/run.lock",
    );
    assert.equal(cfg.COLAB_INSTALL_CMD, "auto");
    assert.equal(cfg.COLAB_BOOTSTRAP_HOOK, "");
    assert.equal(cfg.COLAB_INSTALL_AGY, "false");
    assert.equal(cfg.COLAB_DEFAULT_RUN_SCRIPT, "ci:fast");
  });

  for (const tier of ["python", "awk"]) {
    test(`reads all colab: keys identically under AGENT_SKILLS_CONFIG_TIER=${tier}`, (t) => {
      const base = mkTmpDir(t);
      const repo = path.join(base, "repo-alpha");
      initGitRepo(repo);
      fs.mkdirSync(path.join(repo, "scripts"), { recursive: true });
      fs.writeFileSync(
        path.join(repo, "scripts/colab-setup.sh"),
        "#!/usr/bin/env bash\necho ok\n",
      );
      fs.writeFileSync(
        path.join(repo, "skills-config.yaml"),
        [
          "colab:",
          "  session: custom-session",
          "  host: colab-custom",
          "  remoteDir: /content/custom-dir",
          "  installCommand: pnpm install --frozen-lockfile",
          "  bootstrapHook: scripts/colab-setup.sh",
          "  installAgy: true",
          "  defaultRunScript: test:unit",
          "",
        ].join("\n"),
      );

      const res = runBash(
        [path.join(SKILL_SCRIPTS, "resolve-colab-config.sh"), "--print"],
        {
          cwd: repo,
          env: {
            ...process.env,
            HOME: base,
            SKILLS_CONFIG_FILE: "",
            AGENT_SKILLS_CONFIG_TIER: tier,
          },
        },
      );
      assert.equal(res.status, 0, res.stderr);
      const cfg = parseKeyVal(res.stdout);
      assert.equal(cfg.COLAB_PROJECT_SLUG, "repo-alpha");
      assert.equal(cfg.COLAB_SESSION, "custom-session");
      assert.equal(cfg.COLAB_HOST_ALIAS, "colab-custom");
      assert.equal(cfg.COLAB_WORKSTATION_DIR, "/content/custom-dir");
      assert.equal(cfg.COLAB_INSTALL_CMD, "pnpm install --frozen-lockfile");
      assert.equal(cfg.COLAB_BOOTSTRAP_HOOK, "scripts/colab-setup.sh");
      assert.equal(cfg.COLAB_INSTALL_AGY, "true");
      assert.equal(cfg.COLAB_DEFAULT_RUN_SCRIPT, "test:unit");
    });
  }

  test("refuses hostile or invalid config values with exit 2", (t) => {
    const cases = [
      { name: "leading-dash session", yaml: "colab:\n  session: -bad\n" },
      { name: "shell-metachar host", yaml: "colab:\n  host: bad;id\n" },
      { name: "root remoteDir", yaml: "colab:\n  remoteDir: /\n" },
      {
        name: "relative remoteDir",
        yaml: "colab:\n  remoteDir: content/foo\n",
      },
      {
        name: "traversal remoteDir",
        yaml: "colab:\n  remoteDir: /content/../etc\n",
      },
      { name: "percent remoteDir", yaml: "colab:\n  remoteDir: /content/%h\n" },
      {
        name: "dollar remoteDir",
        yaml: "colab:\n  remoteDir: /content/$HOME\n",
      },
      {
        name: "traversal bootstrapHook",
        yaml: "colab:\n  bootstrapHook: ../escape.sh\n",
      },
      {
        name: "nested traversal bootstrapHook",
        yaml: "colab:\n  bootstrapHook: scripts/../../escape.sh\n",
      },
      {
        name: "absolute bootstrapHook",
        yaml: "colab:\n  bootstrapHook: /etc/passwd\n",
      },
      {
        name: "metachar bootstrapHook",
        yaml: "colab:\n  bootstrapHook: scripts/a$b.sh\n",
      },
      // A non-boolean installAgy is an agent setting: recorded, not exited on (REFUSED_AGENT_SHAPES).
      {
        name: "invalid defaultRunScript",
        yaml: "colab:\n  defaultRunScript: test;whoami\n",
      },
    ];

    for (const c of cases) {
      const base = mkTmpDir(t);
      const repo = path.join(base, "repo-alpha");
      initGitRepo(repo);
      fs.writeFileSync(path.join(repo, "skills-config.yaml"), c.yaml);

      const res = runBash(
        [path.join(SKILL_SCRIPTS, "resolve-colab-config.sh"), "--print"],
        {
          cwd: repo,
          env: { ...process.env, HOME: base, SKILLS_CONFIG_FILE: "" },
        },
      );
      assert.equal(
        res.status,
        2,
        `${c.name}: expected exit 2, got ${res.status}: ${res.stderr}`,
      );
    }
  });

  test("refuses a symlink bootstrapHook pointing outside the repository root", (t) => {
    const base = mkTmpDir(t);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo);
    const outside = path.join(base, "outside.sh");
    fs.writeFileSync(outside, "#!/usr/bin/env bash\necho pwned\n");
    fs.mkdirSync(path.join(repo, "scripts"), { recursive: true });
    fs.symlinkSync(outside, path.join(repo, "scripts/hook.sh"));
    fs.writeFileSync(
      path.join(repo, "skills-config.yaml"),
      "colab:\n  bootstrapHook: scripts/hook.sh\n",
    );

    const res = runBash(
      [path.join(SKILL_SCRIPTS, "resolve-colab-config.sh"), "--print"],
      {
        cwd: repo,
        env: { ...process.env, HOME: base, SKILLS_CONFIG_FILE: "" },
      },
    );
    assert.equal(
      res.status,
      2,
      `expected exit 2, got ${res.status}: ${res.stderr}`,
    );
    assert.match(
      res.stderr,
      /escapes repository root|resolves outside repository root/,
    );
  });
});

describe("ssh-config.sh multi-repo coexistence", () => {
  test("two repos coexist cleanly in one ~/.ssh/config and selective --remove preserves the other", (t) => {
    const base = mkTmpDir(t);
    const binDir = path.join(base, "bin");
    writeExecutable(
      path.join(binDir, "colab"),
      "#!/usr/bin/env bash\nexit 0\n",
    );
    const key = makeFakeEd25519Key(base);
    const sshCfg = path.join(base, "ssh_config");
    const userStanza = "Host *\n    ForwardAgent yes\n";
    fs.writeFileSync(sshCfg, userStanza);

    const repoA = path.join(base, "repo-alpha");
    const repoB = path.join(base, "repo-beta");
    initGitRepo(repoA);
    initGitRepo(repoB);

    const env = {
      ...process.env,
      HOME: base,
      PATH: `${binDir}:${process.env.PATH}`,
      SKILLS_CONFIG_FILE: "",
    };

    const applyA = runBash(
      [
        path.join(SKILL_SCRIPTS, "ssh-config.sh"),
        "--apply",
        "-i",
        key,
        "--config-file",
        sshCfg,
      ],
      { cwd: repoA, env },
    );
    assert.equal(applyA.status, 0, applyA.stderr);

    const applyB = runBash(
      [
        path.join(SKILL_SCRIPTS, "ssh-config.sh"),
        "--apply",
        "-i",
        key,
        "--config-file",
        sshCfg,
      ],
      { cwd: repoB, env },
    );
    assert.equal(applyB.status, 0, applyB.stderr);

    const combined = fs.readFileSync(sshCfg, "utf8");
    assert.match(combined, /# BEGIN colab-workstation colab-repo-alpha/);
    assert.match(combined, /# END colab-workstation colab-repo-alpha/);
    assert.match(combined, /# BEGIN colab-workstation colab-repo-beta/);
    assert.match(combined, /# END colab-workstation colab-repo-beta/);
    assert.ok(
      combined.endsWith(userStanza),
      "user stanza must remain byte-for-byte at the end",
    );

    const sockets = [...combined.matchAll(/ControlPath "([^"]+)"/g)].map(
      (m) => m[1],
    );
    assert.equal(sockets.length, 2);
    assert.notEqual(
      sockets[0],
      sockets[1],
      "each repo must get a distinct ControlPath socket",
    );

    // Both repos report `configured` on --check.
    const checkA = runBash(
      [
        path.join(SKILL_SCRIPTS, "ssh-config.sh"),
        "--check",
        "-i",
        key,
        "--config-file",
        sshCfg,
      ],
      { cwd: repoA, env },
    );
    assert.equal(checkA.status, 0, checkA.stdout + checkA.stderr);
    assert.match(checkA.stdout, /^configured:/);

    const checkB = runBash(
      [
        path.join(SKILL_SCRIPTS, "ssh-config.sh"),
        "--check",
        "-i",
        key,
        "--config-file",
        sshCfg,
      ],
      { cwd: repoB, env },
    );
    assert.equal(checkB.status, 0, checkB.stdout + checkB.stderr);
    assert.match(checkB.stdout, /^configured:/);

    // Removing repo-alpha preserves repo-beta and user stanza intact.
    const rmA = runBash(
      [
        path.join(SKILL_SCRIPTS, "ssh-config.sh"),
        "--remove",
        "--config-file",
        sshCfg,
      ],
      { cwd: repoA, env },
    );
    assert.equal(rmA.status, 0, rmA.stderr);

    const afterRmA = fs.readFileSync(sshCfg, "utf8");
    assert.doesNotMatch(afterRmA, /colab-repo-alpha/);
    assert.match(afterRmA, /# BEGIN colab-workstation colab-repo-beta/);
    assert.ok(afterRmA.endsWith(userStanza));

    // Removing repo-beta restores the original user stanza byte-for-byte.
    const rmB = runBash(
      [
        path.join(SKILL_SCRIPTS, "ssh-config.sh"),
        "--remove",
        "--config-file",
        sshCfg,
      ],
      { cwd: repoB, env },
    );
    assert.equal(rmB.status, 0, rmB.stderr);
    assert.equal(fs.readFileSync(sshCfg, "utf8"), userStanza);
  });

  test("CLI flags override skills-config.yaml which overrides git-slug defaults", (t) => {
    const base = mkTmpDir(t);
    const binDir = path.join(base, "bin");
    writeExecutable(
      path.join(binDir, "colab"),
      "#!/usr/bin/env bash\nexit 0\n",
    );
    const key = makeFakeEd25519Key(base);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo);
    fs.writeFileSync(
      path.join(repo, "skills-config.yaml"),
      "colab:\n  session: cfg-sess\n  host: colab-cfg\n",
    );

    const env = {
      ...process.env,
      HOME: base,
      PATH: `${binDir}:${process.env.PATH}`,
      SKILLS_CONFIG_FILE: "",
    };
    const fromCfg = runBash(
      [path.join(SKILL_SCRIPTS, "ssh-config.sh"), "--print", "-i", key],
      { cwd: repo, env },
    );
    assert.equal(fromCfg.status, 0, fromCfg.stderr);
    assert.match(fromCfg.stdout, /Host colab-cfg/);
    assert.match(fromCfg.stdout, /status -s cfg-sess/);

    const fromCli = runBash(
      [
        path.join(SKILL_SCRIPTS, "ssh-config.sh"),
        "--print",
        "-i",
        key,
        "--host",
        "colab-cli",
        "--session",
        "cli-sess",
      ],
      { cwd: repo, env },
    );
    assert.equal(fromCli.status, 0, fromCli.stderr);
    assert.match(fromCli.stdout, /Host colab-cli/);
    assert.match(fromCli.stdout, /status -s cli-sess/);
  });
});

describe("ssh-config.sh legacy fence migration", () => {
  const ALIAS = "colab-dev";
  const LEGACY_BEGIN = `# BEGIN agent-skills ${ALIAS}`;
  const LEGACY_END = `# END agent-skills ${ALIAS}`;
  const BEFORE = "# my own notes\nHost home\n    User me\n\n";
  const AFTER = "\nHost *\n    ForwardAgent yes\n";

  // A sandbox: a fake colab CLI, a key, a git repo to run in, and a runner for ssh-config.sh
  // against a config file the test owns. `block` is the real current block (from --print), and
  // `legacy(alias)` is that block with its two fence lines rewritten to the pre-task.367 fence.
  function sandbox(t) {
    const base = mkTmpDir(t);
    const bin = path.join(base, "bin");
    writeExecutable(path.join(bin, "colab"), "#!/usr/bin/env bash\nexit 0\n");
    const key = makeFakeEd25519Key(base);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo);
    const cfg = path.join(base, "ssh_config");
    const env = {
      ...process.env,
      HOME: base,
      PATH: `${bin}:${process.env.PATH}`,
      SKILLS_CONFIG_FILE: "",
    };
    const run = (mode, alias = ALIAS) =>
      runBash(
        [
          path.join(SKILL_SCRIPTS, "ssh-config.sh"),
          mode,
          "--host",
          alias,
          "-s",
          "s1",
          "-i",
          key,
          "--config-file",
          cfg,
        ],
        { cwd: repo, env },
      );
    const printed = run("--print");
    assert.equal(printed.status, 0, printed.stderr);
    const block = printed.stdout;
    const legacy = (alias = ALIAS) =>
      block
        .replaceAll(
          `# BEGIN colab-workstation ${ALIAS}`,
          `# BEGIN agent-skills ${alias}`,
        )
        .replaceAll(
          `# END colab-workstation ${ALIAS}`,
          `# END agent-skills ${alias}`,
        )
        // The block's own `Host` line carries the alias too: a block for another alias must not
        // declare `Host ${ALIAS}`, or it would be a real conflict for this one.
        .replaceAll(`\nHost ${ALIAS}\n`, `\nHost ${alias}\n`);
    return { base, bin, key, repo, cfg, env, run, block, legacy };
  }

  test("--check reports legacy-fence, --apply replaces it and keeps every other line, and a second --apply is a no-op", (t) => {
    const s = sandbox(t);
    fs.writeFileSync(s.cfg, BEFORE + s.legacy() + AFTER);

    const check = s.run("--check");
    assert.equal(check.status, 1, check.stdout + check.stderr);
    assert.match(check.stdout, /^legacy-fence:/);

    const apply = s.run("--apply");
    assert.equal(apply.status, 0, apply.stdout + apply.stderr);
    assert.equal(
      fs.readFileSync(s.cfg, "utf8"),
      s.block + BEFORE + AFTER,
      "the legacy block is gone, the new block leads, every other line is unchanged",
    );

    assert.equal(s.run("--check").status, 0);
    const before = fs.readFileSync(s.cfg, "utf8");
    const again = s.run("--apply");
    assert.equal(again.status, 0, again.stderr);
    assert.match(again.stdout, /^already-configured:/);
    assert.equal(fs.readFileSync(s.cfg, "utf8"), before);
  });

  test("a legacy fence for another alias is left alone", (t) => {
    const s = sandbox(t);
    const other = s.legacy("other-host");
    fs.writeFileSync(s.cfg, BEFORE + other + AFTER);

    const check = s.run("--check");
    assert.equal(check.status, 1, check.stdout);
    assert.match(check.stdout, /^absent:/);

    assert.equal(s.run("--apply").status, 0);
    const text = fs.readFileSync(s.cfg, "utf8");
    assert.ok(
      text.includes(other),
      "the other alias's legacy block survives byte for byte",
    );
    assert.ok(
      text.startsWith(s.block),
      "the new block is written for this alias",
    );
  });

  test("a legacy fence that does not pair, or sits beside the current fence, is refused and nothing is written", (t) => {
    const s = sandbox(t);
    const cases = {
      "legacy BEGIN without END":
        BEFORE + `${LEGACY_BEGIN}\nHost ${ALIAS}\n` + AFTER,
      "legacy END before BEGIN":
        BEFORE + `${LEGACY_END}\n${LEGACY_BEGIN}\n` + AFTER,
      "two legacy pairs": BEFORE + s.legacy() + s.legacy() + AFTER,
      "legacy beside the current fence": BEFORE + s.legacy() + s.block + AFTER,
    };
    for (const [name, content] of Object.entries(cases)) {
      fs.writeFileSync(s.cfg, content);
      for (const mode of ["--check", "--apply", "--remove"]) {
        const res = s.run(mode);
        assert.equal(
          res.status,
          2,
          `${name} ${mode}: ${res.stdout}${res.stderr}`,
        );
        assert.match(res.stdout, /malformed-markers/, `${name} ${mode}`);
        assert.equal(
          fs.readFileSync(s.cfg, "utf8"),
          content,
          `${name} ${mode} wrote the file`,
        );
      }
    }
  });

  test("an unmanaged Host for the alias still refuses, with or without a legacy fence beside it", (t) => {
    const s = sandbox(t);
    // Control case: no fence at all, only the user's own stanza.
    const own = `Host ${ALIAS}\n    User me\n`;
    fs.writeFileSync(s.cfg, own);
    for (const mode of ["--check", "--apply"]) {
      const res = s.run(mode);
      assert.equal(res.status, 2, res.stdout + res.stderr);
      assert.match(res.stdout, /unmanaged-host-conflict/);
    }
    assert.equal(fs.readFileSync(s.cfg, "utf8"), own);

    // A legacy fence plus the user's own stanza is the same refusal, and nothing is written.
    const both = BEFORE + s.legacy() + own + AFTER;
    fs.writeFileSync(s.cfg, both);
    for (const mode of ["--check", "--apply"]) {
      const res = s.run(mode);
      assert.equal(res.status, 2, res.stdout + res.stderr);
      assert.match(res.stdout, /unmanaged-host-conflict/);
    }
    assert.equal(fs.readFileSync(s.cfg, "utf8"), both);
  });

  test("--remove removes a legacy fence and gives back the rest of the file", (t) => {
    const s = sandbox(t);
    fs.writeFileSync(s.cfg, BEFORE + s.legacy() + AFTER);

    const rm = s.run("--remove");
    assert.equal(rm.status, 0, rm.stdout + rm.stderr);
    assert.match(rm.stdout, /^removed:/);
    assert.equal(fs.readFileSync(s.cfg, "utf8"), BEFORE + AFTER);

    const again = s.run("--remove");
    assert.equal(again.status, 0);
    assert.match(again.stdout, /^already-absent:/);
  });

  test("dev-up.sh points a legacy fence at --apply instead of 'not set up'", (t) => {
    const s = sandbox(t);
    // dev-up.sh reads the default config, $HOME/.ssh/config, and defaults the alias to colab-<repo>.
    const alias = "colab-repo-alpha";
    const sshDir = path.join(s.base, ".ssh");
    fs.mkdirSync(sshDir, { recursive: true });
    fs.writeFileSync(
      path.join(sshDir, "config"),
      `# BEGIN agent-skills ${alias}\nHost ${alias}\n    HostName colab-runtime\nMatch all\n# END agent-skills ${alias}\n`,
    );
    writeExecutable(
      path.join(s.bin, "colab"),
      `#!/usr/bin/env bash
case "$1" in
  whoami) echo "user@example.com"; exit 0 ;;
  status) echo "running"; exit 0 ;;
  *) exit 0 ;;
esac
`,
    );
    writeExecutable(
      path.join(s.bin, "ssh"),
      `#!/usr/bin/env bash
for arg in "$@"; do
  case "$arg" in
    ControlPath=*) touch "\${arg#ControlPath=}" ;;
  esac
done
cat >/dev/null
exit 0
`,
    );

    const up = runBash([path.join(SKILL_SCRIPTS, "dev-up.sh"), "-i", s.key], {
      cwd: s.repo,
      env: s.env,
    });
    assert.equal(up.status, 0, up.stdout + up.stderr);
    assert.match(up.stdout, /connect:\s+first run: .*ssh-config\.sh --apply/);
    assert.doesNotMatch(up.stdout, /not set up/);
  });
});

describe("bootstrap.sh opt-in agy + agyd provisioning", () => {
  function setupBootstrapStubs(t) {
    const base = mkTmpDir(t);
    const root = path.join(base, "root");
    const bin = path.join(base, "bin");
    const callsLog = path.join(base, "calls.log");
    fs.mkdirSync(path.join(root, "home/colabrunner"), { recursive: true });
    fs.mkdirSync(path.join(root, "root/.local/bin"), { recursive: true });

    // Stub id, runuser, tmux, gh, node, npm, git, jq, shellcheck, python3, curl, and other tools.
    writeExecutable(
      path.join(bin, "id"),
      `#!/usr/bin/env bash
if [ "$1" = "-u" ] && [ -z "\${2:-}" ]; then echo 0; exit 0; fi
if [ "$1" = "-u" ] && [ "$2" = "colabrunner" ]; then echo 1001; exit 0; fi
if [ "$1" = "-g" ] && [ "$2" = "colabrunner" ]; then echo 1001; exit 0; fi
exec /usr/bin/id "$@"
`,
    );
    writeExecutable(
      path.join(bin, "runuser"),
      `#!/usr/bin/env bash
# runuser -u colabrunner -- env ... CMD...
while [ $# -gt 0 ] && [ "$1" != "--" ]; do shift; done
shift
if [ "$1" = "env" ]; then
  shift
  while [[ "$1" == *=* ]]; do export "$1"; shift; done
fi
if [ "$1" = "id" ] && [ "$2" = "-u" ]; then echo 1001; exit 0; fi
exec "$@"
`,
    );
    writeExecutable(
      path.join(bin, "node"),
      "#!/usr/bin/env bash\necho v22.14.0\n",
    );
    writeExecutable(
      path.join(bin, "npm"),
      "#!/usr/bin/env bash\necho 10.9.2\n",
    );
    writeExecutable(
      path.join(bin, "git"),
      "#!/usr/bin/env bash\necho 'git version 2.47.1'\n",
    );
    writeExecutable(
      path.join(bin, "jq"),
      "#!/usr/bin/env bash\necho jq-1.7.1\n",
    );
    writeExecutable(
      path.join(bin, "shellcheck"),
      "#!/usr/bin/env bash\necho 'version: 0.11.0'\n",
    );
    writeExecutable(
      path.join(bin, "python3"),
      '#!/usr/bin/env bash\nif [ "$1" = "--version" ]; then echo \'Python 3.12.0\'; fi\nexit 0\n',
    );
    writeExecutable(
      path.join(bin, "tmux"),
      "#!/usr/bin/env bash\necho 'tmux 3.4'\n",
    );
    writeExecutable(
      path.join(bin, "gh"),
      "#!/usr/bin/env bash\necho 'gh version 2.67.0'\n",
    );
    writeExecutable(
      path.join(bin, "curl"),
      `#!/usr/bin/env bash\necho "curl $*" >> ${JSON.stringify(callsLog)}\nexit 0\n`,
    );
    for (const tool of ["gawk", "mawk", "zsh", "rsync", "flock", "pgrep"]) {
      writeExecutable(path.join(bin, tool), "#!/usr/bin/env bash\nexit 0\n");
    }

    return { base, root, bin, callsLog };
  }

  test("leaves agy uninstalled by default, installs idempotently with --install-agy, and skips on warm stamp", (t) => {
    const { root, bin, callsLog } = setupBootstrapStubs(t);
    const agyBin = path.join(root, "root/.local/bin/agy");
    const agyInstallCmd = `echo "agy-install" >> ${JSON.stringify(callsLog)} && printf '#!/usr/bin/env bash\\necho agy\\n' > ${JSON.stringify(agyBin)} && chmod +x ${JSON.stringify(agyBin)}`;
    const env = {
      ...process.env,
      PATH: `${bin}:/usr/bin:/bin`,
      COLAB_BOOTSTRAP_ROOT: root,
      COLAB_AGY_INSTALL_CMD: agyInstallCmd,
    };

    // Pre-existing .bashrc without trailing newline must not concatenate onto its last line.
    fs.mkdirSync(path.join(root, "root"), { recursive: true });
    fs.writeFileSync(path.join(root, "root/.bashrc"), "# existing-no-newline");

    // 1. Without --install-agy: base + workstation installed, agy NOT installed.
    const r1 = runBash(
      [
        path.join(SKILL_SCRIPTS, "bootstrap.sh"),
        "--workstation",
        "--slug",
        "repo-alpha",
      ],
      { env },
    );
    assert.equal(r1.status, 0, r1.stdout + r1.stderr);
    assert.ok(
      fs.existsSync(
        path.join(root, "var/lib/colab-workstation/bootstrap-v1.stamp"),
      ),
    );
    assert.ok(
      fs.existsSync(
        path.join(
          root,
          "var/lib/colab-workstation/bootstrap-workstation-v1.stamp",
        ),
      ),
    );
    assert.ok(
      !fs.existsSync(
        path.join(root, "var/lib/colab-workstation/bootstrap-agy-v1.stamp"),
      ),
    );
    assert.ok(!fs.existsSync(agyBin));
    assert.ok(!fs.existsSync(callsLog));

    // 2. Enabling --install-agy on the warm VM skips base+workstation and installs agy once.
    const r2 = runBash(
      [
        path.join(SKILL_SCRIPTS, "bootstrap.sh"),
        "--workstation",
        "--slug",
        "repo-alpha",
        "--install-agy",
      ],
      { env },
    );
    assert.equal(r2.status, 0, r2.stdout + r2.stderr);
    assert.match(r2.stdout, /phase: bootstrap skipped \(stamp valid\)/);
    assert.match(r2.stdout, /phase: workstation skipped \(stamp valid\)/);
    assert.match(r2.stdout, /agy: ready/);
    assert.ok(fs.existsSync(agyBin));
    assert.ok(
      fs.existsSync(
        path.join(root, "var/lib/colab-workstation/bootstrap-agy-v1.stamp"),
      ),
    );

    const agyProfile = fs.readFileSync(
      path.join(root, "etc/profile.d/colab-workstation-agy.sh"),
      "utf8",
    );
    assert.match(agyProfile, /export PATH="\/root\/\.local\/bin:\$PATH"/);
    assert.match(agyProfile, /alias agyd="agy --dangerously-skip-permissions"/);

    const bashrc = fs.readFileSync(path.join(root, "root/.bashrc"), "utf8");
    assert.match(bashrc, /^# existing-no-newline$/m);
    assert.match(bashrc, /^export PATH="\/root\/\.local\/bin:\$PATH"$/m);
    assert.match(bashrc, /^alias agyd="agy --dangerously-skip-permissions"$/m);
    assert.equal(
      fs.readFileSync(callsLog, "utf8").trim().split("\n").length,
      1,
    );

    // 3. Re-running with all three stamps valid makes 0 installer / curl calls and adds no duplicate lines.
    const r3 = runBash(
      [
        path.join(SKILL_SCRIPTS, "bootstrap.sh"),
        "--workstation",
        "--slug",
        "repo-alpha",
        "--install-agy",
      ],
      { env },
    );
    assert.equal(r3.status, 0, r3.stdout + r3.stderr);
    assert.match(r3.stdout, /phase: bootstrap skipped \(stamp valid\)/);
    assert.match(r3.stdout, /phase: workstation skipped \(stamp valid\)/);
    assert.match(r3.stdout, /phase: agy skipped \(stamp valid\)/);
    assert.equal(
      fs.readFileSync(callsLog, "utf8").trim().split("\n").length,
      1,
    );
    assert.equal(
      fs.readFileSync(path.join(root, "root/.bashrc"), "utf8"),
      bashrc,
    );
  });

  // What the agy-only installer (before task.369) wrote, captured as literals so the agy row is held
  // to the old output rather than to the new code.
  const PATH_LINE = 'export PATH="/root/.local/bin:$PATH"';
  const AGYD_LINE = 'alias agyd="agy --dangerously-skip-permissions"';
  const OLD_AGY_PROFILE = `${PATH_LINE}\n${AGYD_LINE}\n`;
  const hookFor = (name) =>
    `[ -f /etc/profile.d/colab-workstation-${name}.sh ] && . /etc/profile.d/colab-workstation-${name}.sh # colab-workstation-${name}`;
  const OLD_AGY_BASHRC = `${hookFor("agy")}\n${PATH_LINE}\n${AGYD_LINE}\n`;
  const stateFile = (root, name) =>
    path.join(root, "var/lib/colab-workstation", name);
  const profileOf = (root, name) =>
    path.join(root, `etc/profile.d/colab-workstation-${name}.sh`);

  // The host's /usr/bin and /bin as symlinks, minus every agent binary: a developer machine with a
  // real `claude` or `codex` on /usr/bin would otherwise make bootstrap.sh skip the stub installer.
  function hostBinWithoutAgents(s) {
    const dir = path.join(s.base, "hostbin");
    if (fs.existsSync(dir)) return dir;
    fs.mkdirSync(dir);
    const hidden = new Set(["agy", "claude", "codex"]);
    const linked = new Set();
    for (const src of ["/usr/bin", "/bin"]) {
      if (!fs.existsSync(src)) continue;
      for (const f of fs.readdirSync(src)) {
        if (hidden.has(f) || linked.has(f)) continue;
        linked.add(f);
        fs.symlinkSync(path.join(src, f), path.join(dir, f));
      }
    }
    return dir;
  }

  // A stub installer for NAME: logs "NAME-install" and drops an executable into /root/.local/bin.
  function agentEnv(s, names) {
    const env = {
      ...process.env,
      PATH: `${s.bin}:${hostBinWithoutAgents(s)}`,
      COLAB_BOOTSTRAP_ROOT: s.root,
    };
    for (const name of names) {
      const target = path.join(s.root, `root/.local/bin/${name}`);
      env[`COLAB_${name.toUpperCase()}_INSTALL_CMD`] =
        `echo "${name}-install" >> ${JSON.stringify(s.callsLog)} && printf '#!/usr/bin/env bash\\n' > ${JSON.stringify(target)} && chmod +x ${JSON.stringify(target)}`;
    }
    return env;
  }
  const installs = (s) =>
    fs.existsSync(s.callsLog)
      ? fs.readFileSync(s.callsLog, "utf8").trim().split("\n")
      : [];
  const bootstrap = (args, env) =>
    runBash([path.join(SKILL_SCRIPTS, "bootstrap.sh"), ...args], { env });

  test("case 1: --agent claude installs from the table with no auto-approve alias", (t) => {
    const s = setupBootstrapStubs(t);
    const r = bootstrap(["--agent", "claude"], agentEnv(s, ["claude"]));
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(installs(s), ["claude-install"]);
    assert.equal(
      fs.readFileSync(profileOf(s.root, "claude"), "utf8"),
      `${PATH_LINE}\n`,
    );
    const bashrc = fs.readFileSync(path.join(s.root, "root/.bashrc"), "utf8");
    assert.equal(bashrc, `${hookFor("claude")}\n${PATH_LINE}\n`);
    assert.doesNotMatch(bashrc, /^alias /m);
    assert.ok(fs.existsSync(stateFile(s.root, "bootstrap-claude-v1.stamp")));
    assert.match(r.stdout, /^claude: ready \(PATH configured\)$/m);
  });

  test("case 2: --agent codex writes the codexd alias", (t) => {
    const s = setupBootstrapStubs(t);
    const r = bootstrap(["--agent", "codex"], agentEnv(s, ["codex"]));
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(installs(s), ["codex-install"]);
    assert.equal(
      fs.readFileSync(profileOf(s.root, "codex"), "utf8"),
      `${PATH_LINE}\nalias codexd="codex --dangerously-bypass-approvals-and-sandbox"\n`,
    );
    assert.ok(fs.existsSync(stateFile(s.root, "bootstrap-codex-v1.stamp")));
    assert.match(
      r.stdout,
      /^codex: ready \(PATH \+ codexd alias configured\)$/m,
    );
  });

  test("case 3: --install-agy and --agent agy both write agy's files byte for byte as before", (t) => {
    for (const flags of [["--install-agy"], ["--agent", "agy"]]) {
      const s = setupBootstrapStubs(t);
      const r = bootstrap(flags, agentEnv(s, ["agy"]));
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(
        fs.readFileSync(profileOf(s.root, "agy"), "utf8"),
        OLD_AGY_PROFILE,
        flags.join(" "),
      );
      assert.equal(
        fs.readFileSync(path.join(s.root, "root/.bashrc"), "utf8"),
        OLD_AGY_BASHRC,
        flags.join(" "),
      );
      const stamp = fs
        .readFileSync(stateFile(s.root, "bootstrap-agy-v1.stamp"), "utf8")
        .split("\n");
      assert.equal(stamp[1], "agy + agyd");
      assert.match(r.stdout, /^agy: ready \(PATH \+ agyd alias configured\)$/m);
    }
  });

  test("case 4: a VM stamped by the agy-only installer is not reinstalled", (t) => {
    const s = setupBootstrapStubs(t);
    fs.mkdirSync(stateFile(s.root, ""), { recursive: true });
    fs.writeFileSync(
      stateFile(s.root, "bootstrap-agy-v1.stamp"),
      "2026-12-01T00:00:00Z\nagy + agyd\n",
    );
    fs.mkdirSync(path.dirname(profileOf(s.root, "agy")), { recursive: true });
    fs.writeFileSync(profileOf(s.root, "agy"), OLD_AGY_PROFILE);
    writeExecutable(
      path.join(s.root, "root/.local/bin/agy"),
      "#!/usr/bin/env bash\n",
    );
    const r = bootstrap(["--agent", "agy"], agentEnv(s, ["agy"]));
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /phase: agy skipped \(stamp valid\)/);
    assert.deepEqual(installs(s), []);
  });

  test("case 5: enabling one more agent on a warm VM installs only that agent", (t) => {
    const s = setupBootstrapStubs(t);
    const env = agentEnv(s, ["agy", "codex"]);
    const first = bootstrap(["--agent", "agy"], env);
    assert.equal(first.status, 0, first.stdout + first.stderr);
    const second = bootstrap(
      ["--agent", "agy", "--agent", "codex", "--agent", "codex"],
      env,
    );
    assert.equal(second.status, 0, second.stdout + second.stderr);
    assert.match(second.stdout, /phase: bootstrap skipped \(stamp valid\)/);
    assert.match(second.stdout, /phase: agy skipped \(stamp valid\)/);
    assert.deepEqual(installs(s), ["agy-install", "codex-install"]);
  });

  test("case 6 (VM side): bootstrap.sh refuses an unknown agent with exit 2 and installs nothing", (t) => {
    const s = setupBootstrapStubs(t);
    const r = bootstrap(
      ["--workstation", "--agent", "claude", "--agent", "nosuch"],
      agentEnv(s, ["claude"]),
    );
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(
      r.stderr,
      /unknown agent 'nosuch' \(known: agy claude codex\)/,
    );
    assert.ok(!fs.existsSync(stateFile(s.root, "")), "nothing installed");
    assert.deepEqual(installs(s), []);
  });

  test("case 7: --list-agents prints the table without root, and every listed name has a row", (t) => {
    // No stubs: the real id, so a non-root run is a non-root run.
    const list = runBash([
      path.join(SKILL_SCRIPTS, "bootstrap.sh"),
      "--list-agents",
    ]);
    assert.equal(list.status, 0, list.stderr);
    const names = list.stdout.trim().split("\n");
    assert.deepEqual(names, ["agy", "claude", "codex"]);
    // `--agent NAME --help` parses NAME (exit 2 if it has no row) and then prints usage (exit 0).
    for (const name of names) {
      const r = runBash([
        path.join(SKILL_SCRIPTS, "bootstrap.sh"),
        "--agent",
        name,
        "--help",
      ]);
      assert.equal(r.status, 0, `${name}: ${r.stderr}`);
    }
  });
});

describe("dev-up.sh installCommand, bootstrapHook, and --install-agy wiring", () => {
  test("wires colab.installAgy, installCommand, and bootstrapHook into ssh calls and refuses escaping hooks", (t) => {
    const base = mkTmpDir(t);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo, { origin: "https://github.com/example/repo-alpha.git" });
    fs.mkdirSync(path.join(repo, "scripts"), { recursive: true });
    fs.writeFileSync(
      path.join(repo, "scripts/setup.sh"),
      "#!/usr/bin/env bash\necho setup\n",
    );
    fs.writeFileSync(
      path.join(repo, "skills-config.yaml"),
      [
        "colab:",
        "  installAgy: true",
        "  installCommand: yarn install",
        "  bootstrapHook: scripts/setup.sh",
        "",
      ].join("\n"),
    );

    const bin = path.join(base, "bin");
    const sshLog = path.join(base, "ssh.log");
    const stdinDir = path.join(base, "stdin");
    fs.mkdirSync(stdinDir, { recursive: true });
    const key = makeFakeEd25519Key(base);

    writeExecutable(
      path.join(bin, "colab"),
      `#!/usr/bin/env bash
case "$1" in
  whoami) echo "user@example.com"; exit 0 ;;
  status) echo "running"; exit 0 ;;
  *) exit 0 ;;
esac
`,
    );
    writeExecutable(
      path.join(bin, "ssh"),
      `#!/usr/bin/env bash
n=$(ls -1 ${JSON.stringify(stdinDir)} | wc -l)
printf 'CALL %s: %s\\n' "$n" "$*" >> ${JSON.stringify(sshLog)}
# Create socket when -M is passed
for arg in "$@"; do
  case "$arg" in
    ControlPath=*) touch "\${arg#ControlPath=}" ;;
  esac
done
cat > ${JSON.stringify(stdinDir)}/stdin-$n.txt
exit 0
`,
    );

    const env = {
      ...process.env,
      HOME: base,
      PATH: `${bin}:${process.env.PATH}`,
      SKILLS_CONFIG_FILE: "",
    };

    // Escape hook via CLI is refused with exit 2 before any ssh call.
    const bad = runBash(
      [
        path.join(SKILL_SCRIPTS, "dev-up.sh"),
        "-i",
        key,
        "--bootstrap-hook",
        "../escape.sh",
      ],
      { cwd: repo, env },
    );
    assert.equal(bad.status, 2, bad.stderr);
    assert.ok(
      !fs.existsSync(sshLog),
      "must not call ssh when bootstrapHook is invalid",
    );

    // Valid run: the legacy colab.installAgy: true becomes --agent agy on the bootstrap argv (case 10),
    // and installCommand + bootstrapHook are wired.
    const ok = runBash([path.join(SKILL_SCRIPTS, "dev-up.sh"), "-i", key], {
      cwd: repo,
      env,
    });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    const logText = fs.readFileSync(sshLog, "utf8");
    assert.match(logText, /--workstation --slug repo-alpha --agent agy\n/);
    assert.doesNotMatch(ok.stdout, /no agent CLI configured/);

    const stdinFiles = fs
      .readdirSync(stdinDir)
      .map((f) => fs.readFileSync(path.join(stdinDir, f), "utf8"));
    const cloneScript = stdinFiles.find((s) =>
      s.includes("git clone --no-single-branch"),
    );
    assert.ok(cloneScript, "clone_script should be sent over ssh stdin");
    assert.match(cloneScript, /install_cmd=yarn\\ install/);
    assert.match(cloneScript, /hook=scripts\/setup\.sh/);
    assert.match(cloneScript, /dir=\/content\/repo-alpha/);
  });
});

describe("dev-down.sh and audit-unsaved.sh fail-closed guard", () => {
  test("audit-unsaved.sh detects all 4 unsaved states and fails closed with exit 4 on corrupt repo", (t) => {
    const base = mkTmpDir(t);
    const bare = path.join(base, "origin.git");
    const repo = path.join(base, "repo-alpha");
    const env = {
      ...process.env,
      GIT_AUTHOR_NAME: "Test User",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test User",
      GIT_COMMITTER_EMAIL: "test@example.com",
    };

    assert.equal(runGit(["init", "--bare", bare], { env }).status, 0);
    initGitRepo(repo, { origin: bare, branch: "main" });
    assert.equal(
      runGit(["push", "-u", "origin", "main"], { cwd: repo, env }).status,
      0,
    );

    const audit = () =>
      runBash([path.join(SKILL_SCRIPTS, "audit-unsaved.sh"), repo], {
        env,
      });

    // 0: clean
    assert.equal(audit().status, 0);

    // 1: modified tracked file -> 3
    fs.writeFileSync(path.join(repo, "README.md"), "# dirty\n");
    assert.equal(audit().status, 3);
    assert.equal(
      runGit(["checkout", "--", "README.md"], { cwd: repo, env }).status,
      0,
    );
    assert.equal(audit().status, 0);

    // 2: untracked file -> 3
    fs.writeFileSync(path.join(repo, "untracked.txt"), "hi\n");
    assert.equal(audit().status, 3);
    fs.rmSync(path.join(repo, "untracked.txt"));
    assert.equal(audit().status, 0);

    // 3: unpushed commit -> 3
    fs.writeFileSync(path.join(repo, "README.md"), "# ahead\n");
    assert.equal(
      runGit(["commit", "-am", "local"], { cwd: repo, env }).status,
      0,
    );
    assert.equal(audit().status, 3);
    assert.equal(runGit(["push"], { cwd: repo, env }).status, 0);
    assert.equal(audit().status, 0);

    // 4: stash -> 3
    fs.writeFileSync(path.join(repo, "README.md"), "# stashed\n");
    assert.equal(
      runGit(["stash", "push", "-m", "wip"], { cwd: repo, env }).status,
      0,
    );
    assert.equal(audit().status, 3);
    assert.equal(runGit(["stash", "drop"], { cwd: repo, env }).status, 0);
    assert.equal(audit().status, 0);

    // 5: missing .git inside non-empty dir -> exit 4 (fail closed)
    fs.rmSync(path.join(repo, ".git"), { recursive: true, force: true });
    assert.equal(audit().status, 4);
  });

  test("dev-down.sh leaves VM running when audit exits 3 and stops when clean or --force", (t) => {
    const base = mkTmpDir(t);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo);
    const bin = path.join(base, "bin");
    const stopLog = path.join(base, "stop.log");
    const key = makeFakeEd25519Key(base);

    writeExecutable(
      path.join(bin, "colab"),
      `#!/usr/bin/env bash
case "$1" in
  status) echo "running"; exit 0 ;;
  stop) echo "stop $*" >> ${JSON.stringify(stopLog)}; exit 0 ;;
  *) exit 0 ;;
esac
`,
    );
    writeExecutable(
      path.join(bin, "ssh"),
      `#!/usr/bin/env bash
for arg in "$@"; do
  case "$arg" in
    ControlPath=*) touch "\${arg#ControlPath=}" ;;
  esac
done
if [[ "$*" == *"bash -s -- /content/repo-alpha"* ]]; then
  exit "\${STUB_AUDIT_RC:-0}"
fi
exit 0
`,
    );

    const envBase = {
      ...process.env,
      HOME: base,
      PATH: `${bin}:${process.env.PATH}`,
      SKILLS_CONFIG_FILE: "",
    };

    // Unsaved work (exit 3) -> VM NOT stopped.
    const dirty = runBash(
      [path.join(SKILL_SCRIPTS, "dev-down.sh"), "-i", key],
      {
        cwd: repo,
        env: { ...envBase, STUB_AUDIT_RC: "3" },
      },
    );
    assert.equal(dirty.status, 3, dirty.stderr);
    assert.ok(!fs.existsSync(stopLog), "must not stop VM when audit exits 3");

    // Clean (exit 0) -> VM stopped.
    const clean = runBash(
      [path.join(SKILL_SCRIPTS, "dev-down.sh"), "-i", key],
      {
        cwd: repo,
        env: { ...envBase, STUB_AUDIT_RC: "0" },
      },
    );
    assert.equal(clean.status, 0, clean.stderr);
    assert.match(fs.readFileSync(stopLog, "utf8"), /stop stop -s repo-alpha/);

    // Remote dir with spaces is shell-escaped via printf %q so ssh cannot word-split it.
    const sshArgLog = path.join(base, "ssh-args.log");
    writeExecutable(
      path.join(bin, "ssh"),
      `#!/usr/bin/env bash
printf '%s\\n' "$*" >> ${JSON.stringify(sshArgLog)}
for arg in "$@"; do
  case "$arg" in
    ControlPath=*) touch "\${arg#ControlPath=}" ;;
  esac
done
exit 0
`,
    );
    const spaced = runBash(
      [
        path.join(SKILL_SCRIPTS, "dev-down.sh"),
        "-i",
        key,
        "--remote-dir",
        "/content/my repo/",
      ],
      { cwd: repo, env: envBase },
    );
    assert.equal(spaced.status, 0, spaced.stderr);
    assert.match(
      fs.readFileSync(sshArgLog, "utf8"),
      /bash -s -- \/content\/my\\ repo/,
    );
  });
});

describe("run.sh headless offload parameterization", () => {
  test("TEST_LOCAL=1 runs colab.defaultRunScript locally without calling colab", (t) => {
    const base = mkTmpDir(t);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo);
    fs.writeFileSync(
      path.join(repo, "package.json"),
      JSON.stringify({
        name: "repo-alpha",
        scripts: { "check:custom": "echo CUSTOM_OK" },
      }),
    );
    fs.writeFileSync(
      path.join(repo, "skills-config.yaml"),
      "colab:\n  defaultRunScript: check:custom\n",
    );

    const res = runBash([path.join(SKILL_SCRIPTS, "run.sh")], {
      cwd: repo,
      env: {
        ...process.env,
        HOME: base,
        TEST_LOCAL: "1",
        SKILLS_CONFIG_FILE: "",
      },
    });
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.match(res.stdout, /CUSTOM_OK/);
  });

  test("parameterizes RUN_DIR, session name, and bootstrap --slug for any repo slug", (t) => {
    const base = mkTmpDir(t);
    const repo = path.join(base, "repo-beta");
    initGitRepo(repo);
    const bin = path.join(base, "bin");
    const store = path.join(base, "sessions.json");
    const log = path.join(base, "calls.log");
    const key = makeFakeEd25519Key(base);

    writeExecutable(
      path.join(bin, "colab"),
      `#!/usr/bin/env bash
echo "colab $*" >> ${JSON.stringify(log)}
# Strip leading --config PATH if present
if [ "$1" = "--config" ]; then shift 2; fi
case "$1" in
  whoami) echo "user@example.com"; exit 0 ;;
  sessions) echo ""; exit 0 ;;
  new)
    sess=""
    shift
    while [ $# -gt 0 ]; do
      if [ "$1" = "-s" ]; then sess="$2"; shift 2; else shift; fi
    done
    printf '{"%s":{"endpoint":"ep-123"}}\\n' "$sess" > ${JSON.stringify(store)}
    echo "Session READY."
    exit 0
    ;;
  stop) exit 0 ;;
  *) exit 0 ;;
esac
`,
    );
    writeExecutable(
      path.join(bin, "ssh"),
      `#!/usr/bin/env bash
echo "ssh $*" >> ${JSON.stringify(log)}
if [[ "$*" == *"locked"* ]] && [[ "$*" == *"flock"* ]]; then
  echo locked
  cat >/dev/null
  exit 0
fi
exit 0
`,
    );
    writeExecutable(
      path.join(bin, "rsync"),
      `#!/usr/bin/env bash
echo "rsync $*" >> ${JSON.stringify(log)}
exit 0
`,
    );

    const res = runBash(
      [
        path.join(SKILL_SCRIPTS, "run.sh"),
        "-i",
        key,
        "--colab-config",
        store,
        "--run",
        "test",
      ],
      {
        cwd: repo,
        env: {
          ...process.env,
          HOME: base,
          PATH: `${bin}:${process.env.PATH}`,
          SKILLS_CONFIG_FILE: "",
        },
      },
    );
    assert.equal(res.status, 0, res.stdout + res.stderr);
    const calls = fs.readFileSync(log, "utf8");
    assert.match(calls, /--slug repo-beta/);
    assert.match(calls, /root@colab-runtime:\/content\/repo-beta-test-/);
    assert.match(calls, /colab-repo-beta-/);
  });
});

describe("agent CLI choice: colab.agents, --agent and the SKILL.md question (task.369)", () => {
  // The agent settings the resolver records as invalid (COLAB_AGENTS_ERROR), on both reader tiers.
  // Lines are written under `colab:` with a two-space indent.
  const REFUSED_AGENT_SHAPES = [
    { lines: ["agents: [claude]"], err: /comma-separated string/ },
    { lines: ["agents: [claude, agy]"], err: /comma-separated string/ },
    {
      lines: ["agents:", "  - claude", "  - agy"],
      err: /comma-separated string/,
    },
    // Dashes at the key's own indent: valid YAML that the awk tier read as unset (T369-CR-2).
    { lines: ["agents:", "- claude", "- agy"], err: /comma-separated string/ },
    {
      lines: ["agents:", "# a comment", "- claude"],
      err: /comma-separated string/,
    },
    // colab.agents is an allow-list: `none`, or names separated by commas. Space-separated names
    // would split into two names downstream; the rest are other shapes outside the list.
    { lines: ["agents: claude codex"], err: /names separated by commas/ },
    { lines: ["agents: claude,"], err: /names separated by commas/ },
    { lines: ["agents: claude;rm"], err: /names separated by commas/ },
    { lines: ["agents: claude", "installAgy: true"], err: /both set/ },
    // colab.installAgy is true or false; anything else is a bad agent setting too (T369-QA2-CR-1).
    { lines: ["installAgy: maybe"], err: /installAgy must be true or false/ },
    // A list or map installAgy read as absent through the lenient reader, so with agents: set the
    // both-keys refusal was skipped, and the flow form read differently per tier (T369-QA3-CR-1).
    { lines: ["installAgy: [true]"], err: /installAgy must be true or false/ },
    {
      lines: ["installAgy:", "  - true"],
      err: /installAgy must be true or false/,
    },
    {
      lines: ["installAgy:", "- true"],
      err: /installAgy must be true or false/,
    },
    {
      lines: ["installAgy:", "  a: b"],
      err: /installAgy must be true or false/,
    },
    {
      lines: ["agents: claude", "installAgy:", "  - true"],
      err: /installAgy must be true or false/,
    },
  ];

  function writeConfig(repo, lines) {
    if (lines) {
      fs.writeFileSync(
        path.join(repo, "skills-config.yaml"),
        ["colab:", ...lines.map((l) => `  ${l}`), ""].join("\n"),
      );
    }
  }

  function resolvePrint(t, lines, tier) {
    const base = mkTmpDir(t);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo);
    writeConfig(repo, lines);
    const env = { ...process.env, HOME: base, SKILLS_CONFIG_FILE: "" };
    if (tier) env.AGENT_SKILLS_CONFIG_TIER = tier;
    return runBash(
      [path.join(SKILL_SCRIPTS, "resolve-colab-config.sh"), "--print"],
      { cwd: repo, env },
    );
  }

  test("case 8: colab.agents string forms, the legacy key, and the refused shapes", (t) => {
    const ok = [
      {
        lines: ["agents: claude,agy"],
        agents: "claude agy",
        source: "config",
        agy: "true",
      },
      {
        lines: ["agents: claude, agy"],
        agents: "claude agy",
        source: "config",
        agy: "true",
      },
      {
        lines: ["agents: codex"],
        agents: "codex",
        source: "config",
        agy: "false",
      },
      { lines: ["agents: none"], agents: "", source: "config", agy: "false" },
      { lines: null, agents: "", source: "unset", agy: "false" },
      { lines: ["session: s1"], agents: "", source: "unset", agy: "false" },
      // The same-indent list check must leave an empty agents: followed by another key alone,
      // and a list under a different key.
      {
        lines: ["agents:", "session: s1"],
        agents: "",
        source: "unset",
        agy: "false",
      },
      {
        lines: ["extra:", "- x", "agents: claude"],
        agents: "claude",
        source: "config",
        agy: "false",
      },
      // An agents: key inside a nested map is not colab.agents.
      {
        lines: ["extra:", "  agents:", "  - x"],
        agents: "",
        source: "unset",
        agy: "false",
      },
      {
        lines: ["installAgy: true"],
        agents: "agy",
        source: "legacy",
        agy: "true",
      },
      {
        lines: ["installAgy: false"],
        agents: "",
        source: "legacy",
        agy: "false",
      },
    ];
    for (const c of ok) {
      for (const tier of ["python", "awk"]) {
        const res = resolvePrint(t, c.lines, tier);
        const label = `${JSON.stringify(c.lines)} on ${tier}`;
        assert.equal(res.status, 0, `${label}: ${res.stderr}`);
        const cfg = parseKeyVal(res.stdout);
        assert.equal(cfg.COLAB_AGENTS, c.agents, label);
        assert.equal(cfg.COLAB_AGENTS_SOURCE, c.source, label);
        assert.equal(cfg.COLAB_INSTALL_AGY, c.agy, label);
      }
    }

    // A bad agent setting is recorded, never exited on: every colab script sources the resolver,
    // and dev-down.sh must still stop the VM (T369-CR-1). dev-up.sh refuses it (case 11).
    const refused = REFUSED_AGENT_SHAPES;
    for (const c of refused) {
      for (const tier of ["python", "awk"]) {
        const res = resolvePrint(t, c.lines, tier);
        const label = `${JSON.stringify(c.lines)} on ${tier}`;
        assert.equal(res.status, 0, `${label}: ${res.stderr}`);
        const cfg = parseKeyVal(res.stdout);
        assert.equal(cfg.COLAB_AGENTS_SOURCE, "invalid", label);
        assert.equal(cfg.COLAB_AGENTS, "", label);
        assert.equal(cfg.COLAB_INSTALL_AGY, "false", label);
        assert.match(cfg.COLAB_AGENTS_ERROR, c.err, label);
      }
    }
    // Every accepted shape leaves the error empty.
    for (const c of ok) {
      const cfg = parseKeyVal(resolvePrint(t, c.lines, "awk").stdout);
      assert.equal(cfg.COLAB_AGENTS_ERROR, "", JSON.stringify(c.lines));
    }
  });

  // YAML the awk tier cannot read (an anchor, a merge key) is a bad agent setting only where an
  // agent key could be in play (T369-QA2-CR-2). The tiers may differ only one way: where python
  // reads a value, awk refuses; awk never reads "unset" where python reads an agent.
  test("case 8b: YAML the awk tier cannot read refuses only where an agent key can be", (t) => {
    function resolveRaw(yaml, tier) {
      const base = mkTmpDir(t);
      const repo = path.join(base, "repo-alpha");
      initGitRepo(repo);
      fs.writeFileSync(path.join(repo, "skills-config.yaml"), yaml);
      const env = { ...process.env, HOME: base, SKILLS_CONFIG_FILE: "" };
      env.AGENT_SKILLS_CONFIG_TIER = tier;
      const res = runBash(
        [path.join(SKILL_SCRIPTS, "resolve-colab-config.sh"), "--print"],
        { cwd: repo, env },
      );
      assert.equal(
        res.status,
        0,
        `${JSON.stringify(yaml)} on ${tier}: ${res.stderr}`,
      );
      return parseKeyVal(res.stdout);
    }
    const anchor = "base: &b\n  x: 1\n";
    const cases = [
      // An anchor elsewhere, no agent key: unset on both tiers.
      {
        yaml: `${anchor}colab:\n  session: s1\n`,
        python: ["unset", ""],
        awk: ["unset", ""],
      },
      {
        yaml: `${anchor}other:\n  agents: x\n`,
        python: ["unset", ""],
        awk: ["unset", ""],
      },
      // An agent key beside the anchor: python reads it, awk refuses.
      {
        yaml: `${anchor}colab:\n  agents: claude\n`,
        python: ["config", "claude"],
        awk: ["invalid", ""],
      },
      {
        yaml: `${anchor}colab:\n  installAgy: true\n`,
        python: ["legacy", "agy"],
        awk: ["invalid", ""],
      },
      // Shapes that could bring colab.agents in: an anchored colab:, a merge key in colab: or at the top.
      {
        yaml: "colab: &x\n  agents: claude\n",
        python: ["config", "claude"],
        awk: ["invalid", ""],
      },
      {
        yaml: "base: &b\n  agents: claude\ncolab:\n  <<: *b\n",
        python: ["config", "claude"],
        awk: ["invalid", ""],
      },
      {
        yaml: "base: &b\n  agents: claude\n<<: *b\n",
        python: ["unset", ""],
        awk: ["invalid", ""],
      },
    ];
    for (const c of cases) {
      for (const tier of ["python", "awk"]) {
        const label = `${JSON.stringify(c.yaml)} on ${tier}`;
        const cfg = resolveRaw(c.yaml, tier);
        assert.equal(cfg.COLAB_AGENTS_SOURCE, c[tier][0], label);
        assert.equal(cfg.COLAB_AGENTS, c[tier][1], label);
        if (c[tier][0] === "invalid")
          assert.match(cfg.COLAB_AGENTS_ERROR, /cannot parse safely/, label);
        else assert.equal(cfg.COLAB_AGENTS_ERROR, "", label);
      }
    }
  });

  // The dev-up.sh harness of the installCommand test above: a colab stub, and an ssh stub that logs
  // every call's argv and keeps its stdin.
  function devUpHarness(t, lines, { scriptsDir = SKILL_SCRIPTS } = {}) {
    const base = mkTmpDir(t);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo, { origin: "https://github.com/example/repo-alpha.git" });
    writeConfig(repo, lines);
    const bin = path.join(base, "bin");
    const sshLog = path.join(base, "ssh.log");
    const stdinDir = path.join(base, "stdin");
    fs.mkdirSync(stdinDir, { recursive: true });
    const key = makeFakeEd25519Key(base);
    writeExecutable(
      path.join(bin, "colab"),
      `#!/usr/bin/env bash
case "$1" in
  whoami) echo "user@example.com"; exit 0 ;;
  status) echo "running"; exit 0 ;;
  *) exit 0 ;;
esac
`,
    );
    writeExecutable(
      path.join(bin, "ssh"),
      `#!/usr/bin/env bash
n=$(ls -1 ${JSON.stringify(stdinDir)} | wc -l)
printf 'CALL %s: %s\\n' "$n" "$*" >> ${JSON.stringify(sshLog)}
for arg in "$@"; do
  case "$arg" in
    ControlPath=*) touch "\${arg#ControlPath=}" ;;
  esac
done
cat > ${JSON.stringify(stdinDir)}/stdin-$n.txt
exit 0
`,
    );
    const env = {
      ...process.env,
      HOME: base,
      PATH: `${bin}:${process.env.PATH}`,
      SKILLS_CONFIG_FILE: "",
    };
    return {
      run(args) {
        fs.rmSync(sshLog, { force: true });
        for (const f of fs.readdirSync(stdinDir))
          fs.rmSync(path.join(stdinDir, f));
        return runBash(
          [path.join(scriptsDir, "dev-up.sh"), "-i", key, ...args],
          {
            cwd: repo,
            env,
          },
        );
      },
      sshCalled: () => fs.existsSync(sshLog),
      // The bootstrap call's argv after `--workstation`.
      bootstrapArgs() {
        const line = fs
          .readFileSync(sshLog, "utf8")
          .split("\n")
          .find((l) => l.includes("bash -s -- --workstation"));
        assert.ok(line, "the bootstrap ssh call was made");
        return line.slice(line.indexOf("--workstation"));
      },
    };
  }

  test("case 9: dev-up.sh precedence — --agent replaces config, none, --no-install-agy, and the unset hint", (t) => {
    const cfg = devUpHarness(t, ["agents: claude,agy"]);

    let r = cfg.run([]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(
      cfg.bootstrapArgs(),
      "--workstation --slug repo-alpha --agent claude --agent agy",
    );

    r = cfg.run(["--agent", "codex"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(
      cfg.bootstrapArgs(),
      "--workstation --slug repo-alpha --agent codex",
    );

    r = cfg.run(["--no-install-agy"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(
      cfg.bootstrapArgs(),
      "--workstation --slug repo-alpha --agent claude",
    );

    r = cfg.run(["--agent", "codex", "--install-agy"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(
      cfg.bootstrapArgs(),
      "--workstation --slug repo-alpha --agent codex --agent agy",
    );

    r = cfg.run(["--agent", "none"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(cfg.bootstrapArgs(), "--workstation --slug repo-alpha");
    assert.doesNotMatch(r.stdout, /no agent CLI configured/);

    r = cfg.run(["--agent", "none", "--agent", "claude"]);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /'none' in --agent cannot be combined/);
    assert.ok(!cfg.sshCalled(), "no ssh call after a refused --agent none");

    // Unset form: no config, no flag → no --agent on the bootstrap argv, and the one-line hint.
    const unset = devUpHarness(t, null);
    r = unset.run([]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(unset.bootstrapArgs(), "--workstation --slug repo-alpha");
    assert.match(
      r.stdout,
      /no agent CLI configured: none will be installed \(pass --agent NAME, or set colab\.agents.*known: agy claude codex\)/,
    );
  });

  test("case 6 (local side): dev-up.sh refuses an unknown agent from a flag or from colab.agents before any ssh call", (t) => {
    const flag = devUpHarness(t, null);
    let r = flag.run(["--agent", "nosuch"]);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(
      r.stderr,
      /unknown agent 'nosuch' in --agent \(known: agy claude codex\)/,
    );
    assert.ok(!flag.sshCalled(), "no ssh call");

    // Exact equality per name: two known names in one value are not a known name (T369-CR-3).
    for (const v of ["claude codex", "claude\tcodex", "agy claude"]) {
      const h = devUpHarness(t, null);
      r = h.run(["--agent", v]);
      assert.equal(r.status, 2, `${JSON.stringify(v)}: ${r.stdout}${r.stderr}`);
      assert.match(r.stderr, /unknown agent/, JSON.stringify(v));
      assert.ok(!h.sshCalled(), `${JSON.stringify(v)}: no ssh call`);
    }

    const cfg = devUpHarness(t, ["agents: claude,nosuch"]);
    r = cfg.run([]);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /unknown agent 'nosuch' in colab\.agents/);
    assert.ok(!cfg.sshCalled(), "no ssh call");
  });

  test("case 7 (dev-up half): a row added to bootstrap.sh's table alone is accepted by dev-up.sh", (t) => {
    const copy = mkTmpDir(t);
    const skillCopy = path.join(copy, "colab-workstation");
    fs.cpSync(path.dirname(SKILL_SCRIPTS), skillCopy, { recursive: true });
    const bootstrapCopy = path.join(skillCopy, "scripts/bootstrap.sh");
    const src = fs.readFileSync(bootstrapCopy, "utf8");
    assert.ok(
      src.includes("AGENTS=(agy claude codex)"),
      "the table line is where the test expects it",
    );
    assert.ok(
      src.includes("    *) return 1 ;;"),
      "the agent_row default arm is where the test expects it",
    );
    fs.writeFileSync(
      bootstrapCopy,
      src
        .replace("AGENTS=(agy claude codex)", "AGENTS=(agy claude codex zed)")
        .replace(
          "    *) return 1 ;;",
          "    zed) AGENT_LABEL=zed; AGENT_INSTALL=true; AGENT_BIN=zed; AGENT_ALIAS=''; AGENT_SCHEMA=1 ;;\n    *) return 1 ;;",
        ),
    );
    const h = devUpHarness(t, null, {
      scriptsDir: path.join(skillCopy, "scripts"),
    });
    const r = h.run(["--agent", "zed"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(
      h.bootstrapArgs(),
      "--workstation --slug repo-alpha --agent zed",
    );
  });

  test("case 11: a bad agent setting stops dev-up.sh only, never dev-down.sh or --print", (t) => {
    const bad = [{ lines: ["agents: nosuch"] }, ...REFUSED_AGENT_SHAPES];
    for (const c of bad) checkBadAgentSetting(t, c.lines);
  });

  function checkBadAgentSetting(t, lines) {
    const label = JSON.stringify(lines);
    const base = mkTmpDir(t);
    const repo = path.join(base, "repo-alpha");
    initGitRepo(repo);
    writeConfig(repo, lines);
    const bin = path.join(base, "bin");
    const stopLog = path.join(base, "stop.log");
    const key = makeFakeEd25519Key(base);
    writeExecutable(
      path.join(bin, "colab"),
      `#!/usr/bin/env bash
case "$1" in
  status) echo "running"; exit 0 ;;
  stop) echo "stop $*" >> ${JSON.stringify(stopLog)}; exit 0 ;;
  *) exit 0 ;;
esac
`,
    );
    writeExecutable(
      path.join(bin, "ssh"),
      `#!/usr/bin/env bash
for arg in "$@"; do
  case "$arg" in
    ControlPath=*) touch "\${arg#ControlPath=}" ;;
  esac
done
exit 0
`,
    );
    const env = {
      ...process.env,
      HOME: base,
      PATH: `${bin}:${process.env.PATH}`,
      SKILLS_CONFIG_FILE: "",
    };

    const print = runBash(
      [path.join(SKILL_SCRIPTS, "resolve-colab-config.sh"), "--print"],
      { cwd: repo, env },
    );
    assert.equal(print.status, 0, `${label}: ${print.stderr}`);

    const down = runBash([path.join(SKILL_SCRIPTS, "dev-down.sh"), "-i", key], {
      cwd: repo,
      env,
    });
    assert.equal(down.status, 0, `${label}: ${down.stdout}${down.stderr}`);
    assert.match(
      fs.readFileSync(stopLog, "utf8"),
      /stop stop -s repo-alpha/,
      label,
    );

    const h = devUpHarness(t, lines);
    const up = h.run([]);
    assert.equal(up.status, 2, `${label}: ${up.stdout}${up.stderr}`);
    assert.ok(
      !h.sshCalled(),
      `${label}: dev-up.sh refuses before any ssh call`,
    );
  }

  test("case 12: SKILL.md's Start / Attach step reads the names from --list-agents and types none in", () => {
    const skill = fs.readFileSync(
      path.join(path.dirname(SKILL_SCRIPTS), "SKILL.md"),
      "utf8",
    );
    const start = skill.indexOf("### Start / Attach to Workstation");
    assert.ok(start >= 0, "the Start / Attach section exists");
    const next = skill.indexOf("\n### ", start + 1);
    const step = skill.slice(start, next < 0 ? undefined : next);
    assert.match(step, /bootstrap\.sh --list-agents/);
    assert.match(step, /COLAB_AGENTS_SOURCE/);
    assert.match(step, /multi-select/);

    const list = runBash([
      path.join(SKILL_SCRIPTS, "bootstrap.sh"),
      "--list-agents",
    ]);
    assert.equal(list.status, 0, list.stderr);
    const names = list.stdout.trim().split("\n");
    assert.ok(names.length >= 2, "the table lists at least two agents");
    for (const line of step.split("\n")) {
      const hits = names.filter((n) => new RegExp(`\\b${n}\\b`).test(line));
      assert.ok(
        hits.length < 2,
        `a line lists agent names (${hits.join(", ")}): ${line}`,
      );
    }
  });
});
