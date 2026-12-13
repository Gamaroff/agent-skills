# Colab Development Runbook

> **Audience:** contributors and developers running this repository's workstation, tests, or terminal agents (`agy`) on a Google Colab VM.

A step-by-step walkthrough for setting up, connecting to, developing on, and safely tearing down a Google Colab workstation VM — including GitHub push authentication, Antigravity CLI (`agy` / `agyd`), Remote-SSH IDEs, and headless test offload.

---

## When to Use This Runbook

Pick the right remote route for your session:

| Route | Command | Use it when… |
| --- | --- | --- |
| **Colab workstation** | `npm run colab:up` / `colab:down` | You want to edit, run `agy` / `claude` in `tmux`, or open a Remote-SSH IDE directly on a Colab VM. |
| **Headless Colab test offload** | `npm run test:colab` | You are editing locally and want to run `ci:fast` / `eval:all` on a throwaway Colab VM that stops automatically. |
| **LAN server** | `npm run test:remote` | You are on the LAN and the shared server is up (free and warm; prefer it over `test:colab` when available). |

---

## Prerequisites

1. **Linux or macOS laptop** — Windows OpenSSH does not support `ControlMaster`, which Colab requires to avoid `HTTP 429`.
2. **Tools installed locally:** `colab` CLI (`uv tool install google-colab-cli`), `ssh`, `rsync`, and GNU `timeout`.
3. **Signed in to Google Colab:** run `colab whoami` once and complete the browser login.
4. **An ed25519 or ecdsa SSH key:** Colab rejects RSA keys. Generate one with `ssh-keygen -t ed25519` if you do not have one; load passphrase-protected keys into `ssh-agent`.
5. **Optional — GitHub push access:** a short-lived fine-grained Personal Access Token (PAT) scoped to this repository (`Contents: Read and write`, plus `Pull requests` and `Issues: Read and write` if using `gh` or `/develop-task`).

---

## Workstation Lifecycle

```mermaid
flowchart LR
    A["One-time SSH setup<br/>colab:ssh-config --apply"] --> B["Provision or refresh VM<br/>colab:up"]
    B --> C["Bootstrap + agy/agyd<br/>(automated via installAgy: true)"]
    C --> D["Connect & work<br/>ssh colab-dev + tmux / IDE"]
    D --> E["Run tests as colabrunner<br/>as-colabrunner.sh"]
    E --> F["Push branch to origin<br/>git push"]
    F --> G["Safe teardown<br/>colab:down"]
```

---

## Step-by-Step Walkthrough

### Phase 1: One-Time SSH Configuration (Laptop)

Add the managed `Host colab-dev` block at the top of `~/.ssh/config`. Placing it first guarantees `ForwardAgent no` and a dedicated per-session `ControlPath` socket even if you have a `Host *` stanza below.

```bash
npm run colab:ssh-config -- --print   # preview the block
npm run colab:ssh-config -- --apply   # write it to ~/.ssh/config
npm run colab:ssh-config -- --check   # verify it reads "configured"
```

- Re-running `--apply` is idempotent.
- Run `npm run colab:ssh-config -- --remove` to restore your original `~/.ssh/config`.
- **Upgrading from before `task.367`:** If your `~/.ssh/config` has an older `# BEGIN agent-skills colab-dev` … `# END agent-skills colab-dev` block, delete those lines once before running `--apply` (the skill now uses `# BEGIN colab-workstation colab-dev`).

### Phase 2: Optional GitHub Push Token File (Laptop)

By default, a Colab VM can clone and fetch public repositories, **not** push. To avoid pasting a token every time you refresh a VM, store a short-lived fine-grained PAT in a gitignored, owner-only file:

```bash
install -m 600 /dev/null .env.colab-gh-token
```

Paste **only the raw token** on line 1 of `.env.colab-gh-token` (no `GH_TOKEN=` prefix, no quotes, no comments). `.gitignore` matches `.env.*`, so git, `test:colab`, and `test:remote` never track or upload this file.

> **Note:** On the VM, `gh` stores the token in `/root/.config/gh/hosts.yml` until the VM stops. Use a short expiry scoped to one repo, and revoke it when no longer needed.

### Phase 3: Start and Provision the VM (Laptop)

Start a CPU VM (or attach to an already-running one), bootstrap Node, git, jq, ShellCheck, `tmux`, and `gh`, clone the repository with full history into `/content/agent-skills`, and run `npm install`:

```bash
# Without GitHub push:
npm run colab:up

# With GitHub push from your token file:
npm run colab:up -- --gh-token-stdin < .env.colab-gh-token

# Or via environment variable (keeps token out of shell history):
read -rs GH_TOKEN && export GH_TOKEN
npm run colab:up -- --gh-auth
unset GH_TOKEN
```

Common flags:

| Flag | Purpose |
| --- | --- |
| `--session NAME`, `-s` | Colab session name (default `agent-skills`). Pass the same name to `colab:ssh-config` and `colab:down`. |
| `--branch REF` | Branch to check out (defaults to your local branch if `origin` has it, else `develop`). |
| `--gpu TYPE`, `--high-mem` | Hardware for a newly created VM (`T4`, `L4`, `G4`, `H100`, `A100`). |
| `--apply-ssh-config` | Apply the matching `colab:ssh-config` block before connecting. |

- **Cold start:** ~80–90 seconds.
- **Warm re-run** (VM already running): ~8–11 seconds — skips toolchain install, refreshes `gh` auth if passed, and runs `git fetch --all --tags` without disturbing your branch or uncommitted edits.

**Optional — Google Drive persistence:** A VM's disk is deleted when it stops. To cache toolchain archives and persist `OBS_WORKSPACE` across VMs, mount Drive before running `colab:up`:

```bash
colab new -s agent-skills
colab drivemount -s agent-skills    # interactive browser consent
npm run colab:up -- --gh-token-stdin < .env.colab-gh-token
```

### Phase 4: Antigravity CLI (`agy`) and `agyd` Alias (Automated)

Because `skills-config.yaml` sets `colab.installAgy: true`, `npm run colab:up` installs `agy`, adds `/root/.local/bin` to `PATH`, and configures the `agyd` (`agy --dangerously-skip-permissions`) shortcut in `/etc/profile.d/colab-workstation-agy.sh` automatically on every fresh VM (and skips on warm re-runs via its stamp file).

If you ever need to install or repair `agy` / `agyd` manually on a VM without `installAgy: true`:

```bash
ssh colab-dev '
  curl -fsSL https://antigravity.google/cli/install.sh | bash
  grep -qxF '\''export PATH="/root/.local/bin:$PATH"'\'' /root/.bashrc || echo '\''export PATH="/root/.local/bin:$PATH"'\'' >> /root/.bashrc
  grep -qxF '\''alias agyd="agy --dangerously-skip-permissions"'\'' /root/.bashrc || echo '\''alias agyd="agy --dangerously-skip-permissions"'\'' >> /root/.bashrc
  printf "%s\n%s\n" '\''export PATH="/root/.local/bin:$PATH"'\'' '\''alias agyd="agy --dangerously-skip-permissions"'\'' > /etc/profile.d/agy-path.sh
'
```

### Phase 5: Connect and Develop

**Terminal + `tmux` + `agyd`:**

```bash
ssh colab-dev
cd /content/agent-skills && tmux new -A -s work
agyd
```

*(One-liner from your laptop: `ssh -t colab-dev 'cd /content/agent-skills && tmux new -A -s work'`.)*

- On first launch of `agy` / `agyd` on a new VM, follow the sign-in prompt and trust `/content/agent-skills`.
- `npm install` runs `scripts/link-skills.sh`, so all repo skills are already linked under `.agents/skills`.
- Working inside `tmux` keeps your agent session alive if your laptop sleeps or drops Wi-Fi.

**Remote-SSH IDE (Antigravity / VS Code / Cursor):**

1. Open **Remote - SSH** and connect to host `colab-dev`.
2. Open folder `/content/agent-skills`.
3. All IDE channels share `colab:up`'s single `ControlMaster` socket so Colab does not return `HTTP 429`.

### Phase 6: Run Tests

**On the workstation VM:** The SSH session runs as `root`, which ignores file-mode permission checks that some tests require. Always run suites through `as-colabrunner.sh`:

```bash
bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh              # runs ci:fast
bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh test eval:all
```

It copies the checkout (including uncommitted edits, excluding gitignored files) to `/content/agent-skills-check`, executes the scripts as `colabrunner`, and holds the VM's test lock.

**Headless throwaway offload (from your laptop, without a workstation VM):**

```bash
npm run test:colab                                # ci:fast on a throwaway VM, stops when done
npm run test:colab -- --run eval:all              # run any root npm script
npm run test:colab -- --keep                      # keep the VM warm for repeat runs
```

### Phase 7: Stop the VM Safely (Laptop)

Push your branch from the VM first, then stop the VM from your laptop:

```bash
npm run colab:down
```

`colab:down` audits `/content/agent-skills` and every linked worktree before stopping. It fails closed:

| Exit | Meaning |
| --- | --- |
| `0` | VM stopped (or was already stopped) and local control socket removed. |
| `3` | Unsaved work found (modified/staged files, untracked files, unpushed commits on any branch or detached `HEAD`, or stashes). The VM stays running. |
| `1` | Audit or stop failed (network/git error). The VM stays running. |
| `2` | Usage error. |

To discard unsaved work on the VM and stop unconditionally:

```bash
npm run colab:down -- --force
```

> **Rule:** Push work in progress often. `colab:down` does not inspect gitignored files (`.env`, `.claude/state/`) or files outside `/content/agent-skills`, and Colab terminates idle VMs on its own.

### Running Multiple Workstations or Another Repository

**Second parallel workstation for the same repository:** pass a distinct `--session` and `--host` (and optionally `--branch`) so the two VMs do not collide in `~/.ssh/config` or on `ControlPath` sockets:

```bash
npm run colab:up -- --session agent-skills-2 --host colab-dev-2 --branch feature/other --apply-ssh-config
ssh colab-dev-2

# Stop that specific VM when done:
npm run colab:down -- --session agent-skills-2 --host colab-dev-2
```

**Another consumer repository** (with `colab-workstation` installed in `.agents/skills/colab-workstation/`): session name (`<repo>`), SSH host (`colab-<repo>`), socket, and `/content/<repo>` derive automatically from the repository name — no config required:

```bash
bash .agents/skills/colab-workstation/scripts/dev-up.sh --apply-ssh-config --install-agy
ssh colab-<repo>
bash .agents/skills/colab-workstation/scripts/dev-down.sh
```

Persist per-repo defaults (`installAgy: true`, `installCommand`, `bootstrapHook`, `remoteDir`, etc.) under `colab:` in that repository's `skills-config.yaml` (see [configuration.md](../reference/configuration.md#colab-workstation-colab)).

---

## Recovery and Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `ssh colab-dev` prints `Connection closed` | The session is not running (stopped or idled out). Run `npm run colab:up`. Inspect with `ssh -v colab-dev true`. |
| SSH hangs after laptop sleep | Stale `ControlMaster` socket. Re-run `npm run colab:up`, or run `ssh -O exit colab-dev` and delete the socket path printed by `ssh -G colab-dev \| grep controlpath`. Never delete `/tmp/cm-colab-*`. |
| `HTTP 429` from Colab | Too many open/stale SSH connections. Run `colab ssh -s agent-skills --force` to close stale connections. |
| `colab:ssh-config` reports `unmanaged-host-conflict` | You already have a manual `Host colab-dev` stanza. Delete it or pass `--host <other-alias>` to all three `colab:*` commands. |
| `colab:down` exits `3` | Commit and push (or drop) the listed files/commits on the VM, then re-run `npm run colab:down`. |
| `colab:down` fails with `Connection closed by UNKNOWN port 65535` | Colab closed the new audit connection (often due to an already-open SSH/IDE session hitting the connection limit, or a socket mismatch after upgrading). Check for unsaved work over your existing connection first (`ssh colab-dev 'cd /content/agent-skills && git status -s && git log --oneline --branches --not --remotes && git stash list'`), push if needed, then force-stop with `npm run colab:down -- --force` (or `colab stop -s agent-skills`). |
| Unsure if any billed VM is still running | Run `colab sessions`. A CPU VM uses ~0.1 compute units/hour while active. |

---

## Verification

Run these checks from your laptop to confirm the workstation is ready:

```bash
npm run colab:ssh-config -- --check               # expects: configured
colab status -s agent-skills                      # expects: Status: IDLE or RUNNING
ssh colab-dev 'gh auth status && bash -ic "type agyd"'
```

---

## See Also

- [Working on a Colab VM](../contributing/colab-remote-dev.md) — full option reference and design notes (`task.364`)
- [Running tests on Google Colab](../contributing/testing-colab.md) — headless `test:colab` reference (`task.363`)
- [Running tests on the LAN server](../contributing/testing-remote.md) — `test:remote` guide
- [Unattended Overnight Runs](./unattended-overnight-runs.md) — long-running `loop-supervisor` sessions
