---
name: colab-workstation
description: Provision, connect to, run tests on, and safely tear down a Google Colab VM workstation or headless test offload for any repository via skills-config.yaml. Use when spinning up a Colab Remote-SSH workstation, configuring ~/.ssh/config for Colab, running headless tests on Colab, installing coding-agent CLIs (Antigravity, Claude Code, Codex) on a Colab VM, or safely stopping a Colab VM with unsaved-work auditing.
---

# Colab Workstation

Self-contained Google Colab workstation and headless test-offload engine for any repository. All session names, SSH host aliases, ControlPath sockets, remote clone directories, and lock paths derive automatically from the repository slug and can be overridden via an optional `colab:` block in `skills-config.yaml` (parsed through `references/read-config.sh`).

## When to Use

- Spinning up a Colab VM as a Remote-SSH workstation for an IDE, terminal, or `tmux` agent session
- Writing or checking a multi-repo-safe fenced `Host colab-<repo>` block in `~/.ssh/config`
- Running tests on a Colab VM as non-root `colabrunner` (`as-colabrunner.sh`) or via headless offload (`run.sh`)
- Installing coding-agent CLIs (the table in `scripts/bootstrap.sh`; `bootstrap.sh --list-agents` names them) on a fresh or warm Colab VM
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
  agents: none                  # unset by default: none | a comma-separated string of agent names
  defaultRunScript: ci:fast     # default: ci:fast (used by run.sh and as-colabrunner.sh)
```

`agents` is a **string**, not a YAML list: `agents: claude,agy`. The names are the ones `bash scripts/bootstrap.sh --list-agents` prints. The older `installAgy: true` still works and means `agents: agy`. `dev-up.sh` refuses, with exit 2 and before it touches the VM, an unknown name, a YAML list, names not separated by commas, and both keys set. No other script refuses them, so a bad agent setting never stops `dev-down.sh`.

Every identifier (`session`, `host`) is validated against `^[A-Za-z0-9._-]+$` (not starting with `-` or `.`). `remoteDir` must be an absolute path without `..` or SSH/shell metacharacters. `bootstrapHook` must be a repository-relative path that stays inside the repository root after `realpath` resolution. Any violation exits `2` before touching `~/.ssh/config` or the VM.

## Commands

All scripts live under `.agents/skills/colab-workstation/scripts/` in a consumer repository (or `skills/colab-workstation/scripts/` inside `agent-skills`).

### Start / Attach to Workstation

**Before running `dev-up.sh`, settle which agent CLIs to install.** The scripts never ask; you do.

1. Run `bash .agents/skills/colab-workstation/scripts/resolve-colab-config.sh --print` and read `COLAB_AGENTS_SOURCE`.
2. When it is `unset` and the user has not named the agents they want, run `bash .agents/skills/colab-workstation/scripts/bootstrap.sh --list-agents` and ask **one** multi-select question (header `Agent CLIs`): one option per name it printed, plus `None`. Build the options from that output each time; do not keep a list of names here.
3. Pass one `--agent NAME` per choice, or `--agent none`. Offer to save the answer as `colab.agents: name1,name2` (or `none`) in `skills-config.yaml`, so the question is not asked again; that edit needs the user's yes.
4. Tell the user two things: each CLI signs in on first use, and again on every new VM (the disk is wiped when the VM stops); and `claude` runs with its normal permission prompts, because Claude Code refuses `--dangerously-skip-permissions` as root and the workstation connects as root, so there is no auto-approve alias for it.

When `COLAB_AGENTS_SOURCE` is `config` or `legacy`, or the user already named agents, skip the question. When it is `invalid`, show the user `COLAB_AGENTS_ERROR` and fix `skills-config.yaml` with their yes before running `dev-up.sh`, which refuses it. A person running `dev-up.sh` directly with nothing configured gets no question: no agent is installed, and one line says how to choose.

```bash
# Start or attach to the VM, bootstrap toolchain, clone/fetch repo, and install dependencies
bash .agents/skills/colab-workstation/scripts/dev-up.sh --apply-ssh-config

# Install agent CLIs for this run (repeatable; replaces colab.agents; --agent none installs none)
bash .agents/skills/colab-workstation/scripts/dev-up.sh --agent NAME --agent NAME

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
| Exit 2: `unknown agent` (`dev-up.sh`) | A name in `--agent` or `colab.agents` that is not in the agent table | Use a name from `bootstrap.sh --list-agents` |
| Exit 2: `colab.agents must be a comma-separated string` (`dev-up.sh`) | `colab.agents` written as a YAML list | Write `agents: claude,agy` (or `agents: none`) |
| Exit 2: `colab.agents takes none or agent names separated by commas` (`dev-up.sh`) | `agents: claude codex`, a trailing comma, or a character other than a letter, digit, `.`, `_` or `-` | Write `agents: claude,codex` |
| Exit 2: `colab.agents and colab.installAgy are both set` (`dev-up.sh`) | Both keys in `skills-config.yaml` | Keep `agents` (add `agy` to it); remove `installAgy` |
| Exit 2: `colab.installAgy must be true or false` (`dev-up.sh`) | `installAgy: maybe`, or a YAML list or map (`installAgy: [true]`) | Write `agents: agy`, or remove `installAgy` |
| Exit 2: `…cannot parse safely, so colab.agents and colab.installAgy cannot be read` (`dev-up.sh`) | No Python YAML module, and an anchor or merge key (`&x`, `<<:`) in the file beside an agent key | Install PyYAML, or write the file without anchors |
| Exit 3 from `dev-down.sh` | Unsaved work in checkout or linked worktree | SSH into the VM, commit and push, or pass `--force` to discard |
| Exit 75 from `run.sh` / `as-colabrunner.sh` | Another suite holds the VM lock | Wait for the running suite or omit `--session`/`--keep` for a separate VM |
