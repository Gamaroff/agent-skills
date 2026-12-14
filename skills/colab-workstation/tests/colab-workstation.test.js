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
      { name: "non-boolean installAgy", yaml: "colab:\n  installAgy: maybe\n" },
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

    // Valid run passes --workstation --slug repo-alpha --install-agy and wires installCommand + bootstrapHook.
    const ok = runBash([path.join(SKILL_SCRIPTS, "dev-up.sh"), "-i", key], {
      cwd: repo,
      env,
    });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    const logText = fs.readFileSync(sshLog, "utf8");
    assert.match(logText, /--workstation --slug repo-alpha --install-agy/);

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
