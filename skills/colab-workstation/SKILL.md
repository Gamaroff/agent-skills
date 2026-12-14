---
name: colab-workstation
description: Provision, connect to, run tests on, and safely tear down a Google Colab VM workstation or headless test offload for any repository via skills-config.yaml. Use when spinning up a Colab Remote-SSH workstation, configuring ~/.ssh/config for Colab, running headless tests on Colab, opting into Antigravity CLI (agy/agyd) on a Colab VM, or safely stopping a Colab VM with unsaved-work auditing.
---

# Colab Workstation

Self-contained Google Colab workstation and headless test-offload engine for any repository. All session names, SSH host aliases, ControlPath sockets, remote clone directories, and lock paths derive automatically from the repository slug and can be overridden via an optional `colab:` block in `skills-config.yaml` (parsed through `references/read-config.sh`).

## When to Use

- Spinning up a Colab VM as a Remote-SSH workstation for an IDE, terminal, or `tmux` agent session
- Writing or checking a multi-repo-safe fenced `Host colab-<repo>` block in `~/.ssh/config`
- Running tests on a Colab VM as non-root `colabrunner` (`as-colabrunner.sh`) or via headless offload (`run.sh`)
- Opting into Antigravity CLI (`agy` + `agyd` alias) provisioning on a fresh or warm Colab VM
- Stopping a Colab VM through the fail-closed 4-way unsaved-work teardown guard (`dev-down.sh`)

## Prerequisites

- `colab` CLI installed and signed in (`colab whoami`)
- An `ed25519` or `ecdsa` SSH key in `~/.ssh/` (`ssh-keygen -t ed25519` — Colab refuses RSA keys)
- OpenSSH (`ssh`), `git`, `rsync`, `timeout`, and `node` on the local machine (Windows OpenSSH is unsupported because it lacks `ControlMaster`)

## Configuration (`skills-config.yaml`)

All keys under `colab:` are optional. Without a `colab:` block (or without `skills-config.yaml`), defaults derive from the repository root directory name (`<repo>`).

```yaml
colab:
  session: my-repo              # default: <repo>
  host: colab-my-repo           # default: colab-<repo>
  remoteDir: /content/my-repo   # default: /content/<repo>
  installCommand: auto          # default: auto (npm install if package.json exists) | none | "<cmd>"
  bootstrapHook: scripts/colab-setup.sh  # optional repo-relative script run after clone/install
  installAgy: false             # default: false (opt-in agy + agyd alias)
  defaultRunScript: ci:fast     # default: ci:fast (used by run.sh and as-colabrunner.sh)
```

Every identifier (`session`, `host`) is validated against `^[A-Za-z0-9._-]+$` (not starting with `-` or `.`). `remoteDir` must be an absolute path without `..` or SSH/shell metacharacters. `bootstrapHook` must be a repository-relative path that stays inside the repository root after `realpath` resolution. Any violation exits `2` before touching `~/.ssh/config` or the VM.

## Commands

All scripts live under `.agents/skills/colab-workstation/scripts/` in a consumer repository (or `skills/colab-workstation/scripts/` inside `agent-skills`).

### Start / Attach to Workstation

```bash
# Start or attach to the VM, bootstrap toolchain, clone/fetch repo, and install dependencies
bash .agents/skills/colab-workstation/scripts/dev-up.sh --apply-ssh-config

# Opt into Antigravity CLI (agy + agyd alias) for this run
bash .agents/skills/colab-workstation/scripts/dev-up.sh --install-agy

# Authenticate gh on the VM (token travels on stdin only, never argv)
GH_TOKEN=… bash .agents/skills/colab-workstation/scripts/dev-up.sh --gh-auth
```

### Manage `~/.ssh/config` (Multi-Repo Safe)

```bash
bash .agents/skills/colab-workstation/scripts/ssh-config.sh --print
bash .agents/skills/colab-workstation/scripts/ssh-config.sh --check
bash .agents/skills/colab-workstation/scripts/ssh-config.sh --apply
bash .agents/skills/colab-workstation/scripts/ssh-config.sh --remove
```

Each repository writes its own `# BEGIN colab-workstation <host>` / `# END colab-workstation <host>` block with a distinct `ControlPath` socket (`~/.ssh/cm-<slug16>-<hash8>`) and trailing `Match all`, so multiple consumer repositories coexist in one `~/.ssh/config` without colliding.

### Run Tests on the VM (Non-Root `colabrunner`)

On the VM (inside the cloned checkout):

```bash
bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh
bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh test lint
```

### Headless Test Offload from Laptop

```bash
# Sync current worktree to a throwaway Colab VM, run defaultRunScript, stop VM on exit
bash .agents/skills/colab-workstation/scripts/run.sh

# Run specific npm scripts and keep the VM warm for repeat runs
bash .agents/skills/colab-workstation/scripts/run.sh --run test --keep

# Local escape hatch (explicit only — never falls back silently)
TEST_LOCAL=1 bash .agents/skills/colab-workstation/scripts/run.sh
```

### Safely Stop the Workstation

```bash
# Audits main checkout + linked worktrees (modified/staged, untracked, unpushed commits, stashes)
# Exits 3 and leaves the VM running if any unsaved work is found
bash .agents/skills/colab-workstation/scripts/dev-down.sh

# Force stop without auditing
bash .agents/skills/colab-workstation/scripts/dev-down.sh --force
```

### Optional Consumer `package.json` Forwarding

```json
{
  "scripts": {
    "colab:up": "bash .agents/skills/colab-workstation/scripts/dev-up.sh",
    "colab:down": "bash .agents/skills/colab-workstation/scripts/dev-down.sh",
    "colab:ssh-config": "bash .agents/skills/colab-workstation/scripts/ssh-config.sh",
    "test:colab": "bash .agents/skills/colab-workstation/scripts/run.sh"
  }
}
```

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Exit 2: `no ed25519 or ecdsa SSH key` | Colab rejects RSA keys | Run `ssh-keygen -t ed25519` or pass `--identity PATH` |
| Exit 2: `unmanaged-host-conflict` | Existing `Host <alias>` outside managed markers | Set `colab.host` in `skills-config.yaml`, pass `--host`, or remove the manual stanza |
| Exit 1: `legacy-fence` (`ssh-config.sh --check`) | A block in the pre-task.367 `# BEGIN agent-skills <alias>` fence | Run `ssh-config.sh --apply`; it replaces the block with the `colab-workstation` fence and keeps every other line |
| Exit 2: `bootstrapHook escapes repository root` | `colab.bootstrapHook` uses `..`, absolute path, or external symlink | Point `colab.bootstrapHook` at a script inside the repository |
| Exit 3 from `dev-down.sh` | Unsaved work in checkout or linked worktree | SSH into the VM, commit and push, or pass `--force` to discard |
| Exit 75 from `run.sh` / `as-colabrunner.sh` | Another suite holds the VM lock | Wait for the running suite or omit `--session`/`--keep` for a separate VM |
