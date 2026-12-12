---
id: task.364
title: "Remote IDE and agent workstation over colab ssh"
type: task
description: "Add turnkey OpenSSH ProxyCommand configuration, full-clone Colab workstation provisioning, optional Google Drive cache/observation persistence, and an unpushed-work teardown guard so contributors can run Remote-SSH IDEs and terminal agents directly inside a Google Colab VM."
tags: [infrastructure, developer-tooling, colab, remote-ssh, workstation]
category: infrastructure
risk_level: medium
status: accepted
priority: Medium
created: 2026-12-10
updated: 2026-12-12
completed_date: 2026-12-12
pr_number: 1066
assignee:
estimated_effort_hours: 16
github_issue: 1057
---

# Technical Task: Remote IDE and agent workstation over colab ssh

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.364.review.1.colab-remote-ssh-ide-workstation.md` implemented 2026-12-10
**GitHub Issue**: [#1057](https://github.com/Gamaroff/agent-skills/issues/1057)

---

## 1. Overview

Build a turnkey Remote-SSH development workstation lifecycle (`scripts/colab/{ssh-config.sh,dev-up.sh,dev-down.sh}`) on top of `task.363`'s shared `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh`. Contributors can attach VS Code, Cursor, or Antigravity IDE via **Remote - SSH** (or connect via `ssh colab-dev` + `tmux` to run terminal coding agents directly inside `/content/agent-skills`), backed by opt-in GitHub authentication sent over stdin, optional Google Drive (`/content/drive`) binary caching and `{observation-workspace}` persistence, and a fail-closed `dev-down.sh` guard that blocks `colab stop` whenever uncommitted, untracked, stashed, or unpushed work would be lost, or whenever it cannot tell.

**Scope**: `scripts/colab/ssh-config.sh` (marker-fenced OpenSSH config manager), `scripts/colab/dev-up.sh` (workstation provisioner), `scripts/colab/as-colabrunner.sh` (runs the tests on the VM as a non-root user, in a copy), `scripts/colab/dev-down.sh` (data-loss-guarded teardown), optional `/content/drive` cache and observation-workspace wiring in `scripts/colab/bootstrap.sh`, `package.json` convenience scripts (`colab:ssh-config`, `colab:up`, `colab:down`), hermetic offline guard tests in `tests/test-colab-workstation.test.js`, and contributor documentation in `docs/contributing/colab-remote-dev.md`.

**Key deliverables**:

1. `scripts/colab/ssh-config.sh` (`--print`, `--check`, `--apply`, `--remove`) — manages a marker-fenced `Host colab-dev` block in `~/.ssh/config` (or `--config-file PATH`) using a `ProxyCommand` that connects only to a session that is running (it never creates one), `ControlMaster auto` with one socket per session (`ControlPath ~/.ssh/cm-agent-skills-<hash>`), and validated `ed25519`/`ecdsa` keys while preserving `0600` file permissions.
2. `scripts/colab/dev-up.sh` + `bootstrap.sh` Drive hook — provisions/attaches the Colab session, hydrates toolchain binaries from `/content/drive` when mounted (falling back cleanly to network install), clones `agent-skills` with full git history and tags into `/content/agent-skills`, runs `npm install` (activating `.githooks` and `.agents/skills` links), configures `gh` + Git HTTPS credentials over stdin when asked to (`--gh-auth` or `--gh-token-stdin`) without putting the token in `.git/config` or process argv, and points `OBS_WORKSPACE` at `/content/drive` when available.
3. `scripts/colab/dev-down.sh` — inspects `/content/agent-skills` and its linked worktrees over SSH for four kinds of unsaved work (modified/staged tracked files, untracked non-ignored files, commits that are not on `origin`, and git stashes), refusing `colab stop` with exit `3` and an itemized report, or with exit `1` when the check could not finish, unless `--force` is passed.

**Expected outcome**: A developer on a lightweight or travel laptop can move IDE LSP, file watching, bundling, test execution, and AI agent sessions onto a Google Colab VM over standard OpenSSH without hitting Colab's SSH connection limit (`HTTP 429`; at most 5, fewer on some plans) or losing unpushed work when shutting down a session.

---

## 2. Motivation

### Current Problems

1. **Hybrid test-only offloading still leaves IDE LSP, bundling, and agent orchestration on the laptop.** On low-power or travel laptops, running TypeScript language servers, `python3 skills/create-skill/scripts/bundle_skill.py --all` across 129 skills (`package.json:68`), and multi-subagent coding sessions still consumes local RAM, CPU, and battery even when `npm test` is offloaded via `task.363`.
2. **Naive Remote-SSH connections to Colab hit immediate WebSocket and key failures.** `colab_cli/commands/ssh.py` enforces `_MAX_SSH_SESSIONS = 5` and rejects `ssh-rsa` keys. Connecting VS Code / Cursor / Antigravity IDE Remote-SSH without OpenSSH `ControlMaster` multiplexing quickly opens 5+ parallel SSH channels (extension host, file watcher, terminal, Git polling, port forwarder) and fails with `HTTP 429`.
3. **Ephemeral Colab VMs wipe `/content` on `colab stop` or idle timeout.** Living inside a remote Colab checkout introduces a severe data-loss hazard: running `colab stop` while a local branch has unpushed commits, stashes, or uncommitted edits permanently destroys that work, and machine-local state like the Observation Log (`shared/resources/resolve-observation-workspace.sh`) resets on every VM recycle unless anchored to persistent storage.
4. **Unsafe Git credential forwarding risks master SSH keys or plaintext `.git/config` tokens.** Forwarding a developer's full local `ssh-agent` exposes every host key to a cloud container, while embedding `https://<token>@github.com/...` in `.git/config` leaks credentials into remote disk files and diagnostics.

### Benefits of the Managed Remote-SSH Workstation

1. **Near-zero local resource footprint:** The laptop runs only the thin IDE UI and an OpenSSH `ControlMaster` client while LSP, builds, `npm run ci`, and terminal AI agents execute inside the Colab VM.
2. **No `HTTP 429` from the IDE:** Once `dev-up.sh` has opened the master connection, all IDE, terminal, and Git SSH channels share one socket and use one Colab connection, whatever the number of windows or terminals.
3. **Fail-closed teardown protection:** `npm run colab:down` (`scripts/colab/dev-down.sh`) refuses to stop the VM while it holds unpushed commits, stashes, or dirty files, or when it cannot check.
4. **Faster warm boot (measured in Phase 4) & durable observations when Google Drive is mounted:** Optional `/content/drive` integration caches downloaded toolchain tarballs and persists `{observation-workspace}` across VM lifecycles while degrading gracefully when Drive is unmounted.

---

## 3. Technical Background

### Current Architecture

Verified in the current repository and `task.363` prerequisite spec:

- **Workspace initialization & symlink hooks (`package.json:71`, `scripts/link-skills.sh`):**
  - `package.json:71` *(`"prepare": "git config core.hooksPath .githooks && bash scripts/link-skills.sh"`)* runs on `npm install` (when `CI` is unset), configuring `.githooks/pre-commit` and creating `.agents/skills -> ../skills` and `.claude/skills -> ../.agents/skills` (`docs/contributing/traps.md:37-59`). An interactive Remote-SSH workstation needs `npm install` (not `CI=true npm ci`) so `.agents/skills` and `.githooks` are active for interactive skill development.
- **Observation workspace resolution (`shared/resources/resolve-observation-workspace.sh`, `AGENTS.md` § Observation Log):**
  - The observation resolver refuses ephemeral anchors (`/tmp`, `/var/tmp`, `/private/tmp`, `.claude/worktrees/`). Inside Colab, `/content` is non-`/tmp` (accepted by `ephemeralReason()`), and `/content/drive/MyDrive/...` (when mounted via `colab drivemount`) provides cross-session durability.
- **GitHub CLI credential helper note (`.agents/handoff.md:100-102`):**
  - `gh auth login --with-token` paired with `gh auth setup-git` configures Git HTTPS pushes through `gh auth git-credential` without embedding tokens into `.git/config` remote URLs.
- **Shared primitives from `task.363` (`scripts/colab/bootstrap.sh`, `scripts/colab/colab-lib.sh`):**
  - `task.363` delivers `scripts/colab/bootstrap.sh` (installing `Node >= 22`, `jq >= 1.7`, `git >= 2.47`, `gawk`, `mawk`, `zsh`, `shellcheck v0.11.0`, `python3-yaml`, and user `colabrunner`, accepting `--cache-dir PATH`), `scripts/colab/colab-lib.sh` (SSH key validation, `colab whoami` auth check, session helpers, and the master and client `ssh` argument builders) and `scripts/lib/sync-worktree.sh`.
  - Rules from `task.363` review 2 that this task must keep: `bootstrap.sh` runs from stdin (`bash -s -- …`), so it stays inside `main()`, gives its children `</dev/null` and sources nothing; one master connection carries the `colab` `ProxyCommand` and every other call uses `ProxyCommand=false`; sessions are stopped by name, never with `colab stop --all`.

### Classifier vs Writer State & Refusal Contract (`scripts/colab/ssh-config.sh`)

Per `create-task` § 3.5 (obs #134), `ssh-config.sh --check` (read-only classifier) and `ssh-config.sh --apply` / `--remove` (writers) share **one** parser function (`inspect_ssh_config_file`) reading the target config file, marker lines (`# BEGIN agent-skills colab-dev` / `# END agent-skills colab-dev`), and host stanzas. Every refusal returned by `--apply` or `--remove` corresponds 1-to-1 with a classifier state and a non-looping recovery:

| Input shape (read by `inspect_ssh_config_file`) | `--check` state & exit code | `--apply` behaviour / refusal | `--remove` behaviour / refusal | Recovery path (leads to `configured` or `absent`) |
| --- | --- | --- | --- | --- |
| File missing or contains neither markers nor unmanaged `Host colab-dev` | `absent` (exit `1`) | Writes the fenced block at the top of the file; creates file `0600` if missing → reaches `configured` (exit `0`) | Idempotent no-op (`already-absent`, exit `0`) | `--apply` transitions `absent` → `configured`. |
| Balanced markers at the top of the file, matching requested `--host`, `--session`, `--identity`, `--colab-config`, and `colab` path | `configured` (exit `0`) | Idempotent no-op (`already-configured`, exit `0`, zero byte diff) | Removes fenced block cleanly → reaches `absent` (exit `0`) | Terminal clean state. |
| Balanced markers present, but inner parameters differ (e.g. new `--session` or `--identity`), or the block is not first in the file | `outdated` (exit `1`) | Removes the old block and writes the new one at the top, in one atomic write → reaches `configured` (exit `0`) | Removes fenced block cleanly → reaches `absent` (exit `0`) | `--apply` transitions `outdated` → `configured`. |
| Unbalanced markers (e.g. `# BEGIN` without `# END`, or reversed/duplicated markers) | `malformed-markers` (exit `2`) | Refuses write (`refused: malformed-markers`, exit `2`); touches nothing | Refuses write (`refused: malformed-markers`, exit `2`); touches nothing | Delete/repair the broken `# BEGIN`/`# END` marker lines manually in `--config-file` (or pass `--host <alt-alias>` after removing orphan marker), moving file to `absent`, then run `--apply`. |
| Unmanaged `Host <alias>` stanza exists *outside* markers for the same alias | `unmanaged-host-conflict` (exit `2`) | Refuses write (`refused: unmanaged-host-conflict`, exit `2`) rather than shadowing user's stanza | Removes the fenced block if there is one, leaves the user's stanza alone (exit `0`) | Either pass `--host colab-agent-skills` (choosing a non-conflicting alias) or remove the manual `Host colab-dev` stanza, then run `--apply`. |
| No `ed25519`/`ecdsa` key found (or explicit `--identity` missing / `ssh-rsa`) | `invalid-identity` (exit `2`) | Refuses write (`refused: invalid-identity`, exit `2`) | Succeeds (`--remove` needs no SSH key; transitions to `absent`, exit `0`) | Generate `ssh-keygen -t ed25519` (or pass `-i <ed25519-key>`), moving state to `absent`/`outdated`, then run `--apply`. |

### Target Architecture

<!--
mermaid-architect:
  purpose: Illustrate Remote-SSH workstation setup (ssh-config + dev-up), optional Drive persistence, and fail-closed dev-down teardown
  type: flowchart
  actors: [Developer]
  systems: [Local_SSH_Config, OpenSSH_Mux_Tunnel, Colab_Workstation_VM, Google_Drive_Optional, GitHub_Remote]
  depends_on: [scripts/colab/bootstrap.sh, scripts/colab/colab-lib.sh]
  assumptions:
    - dev-up.sh opens one OpenSSH master; VS Code/Cursor/Antigravity Remote-SSH and terminal sessions join it.
    - dev-down.sh checks all four kinds of unsaved work in /content/agent-skills and its linked worktrees, and treats any error as a refusal.
-->
```mermaid
%%{init: {'theme':'neutral'}}%%
flowchart TD
  subgraph Laptop["Local Thin-Client Laptop"]
    SSHConfig["scripts/colab/ssh-config.sh --apply<br/>(Fenced Host colab-dev + ControlMaster)"]
    DevUp["npm run colab:up<br/>(scripts/colab/dev-up.sh)"]
    IDE["VS Code / Cursor / Antigravity IDE<br/>Remote-SSH -> colab-dev:/content/agent-skills"]
    DevDown["npm run colab:down<br/>(scripts/colab/dev-down.sh)"]
  end

  subgraph ColabVM["Google Colab VM (/content)"]
    Boot["scripts/colab/bootstrap.sh<br/>(CI-parity toolchain + gh CLI + tmux)"]
    Checkout[("/content/agent-skills<br/>full git history + .agents/skills + .githooks")]
    Audit{"4-Way Dirty Audit:<br/>1. modified/staged<br/>2. untracked<br/>3. commits not on origin<br/>4. git stashes<br/>(main checkout and linked worktrees)"}
    StopRuntime["Close ControlMaster + colab stop"]
  end

  subgraph External["External Services"]
    Drive[("/content/drive (optional)<br/>binary cache + observation log")]
    GitHub["GitHub (origin)<br/>via gh auth setup-git (stdin token)"]
  end

  SSHConfig --> DevUp
  DevUp --> Boot
  Drive -. "hydrate/save tarballs & observations<br/>when mounted" .-> Boot
  Boot --> Checkout
  GitHub <-- "full clone & WIP branch push" --> Checkout
  IDE <-- "Single multiplexed WebSocket" --> Checkout
  DevDown --> Audit
  Audit -- "Any dirty/unpushed & no --force" --> RefuseStop["Exit 3: refuse colab stop<br/>& list unsaved items"]
  Audit -- "Check failed & no --force" --> RefuseUnknown["Exit 1: VM left running"]
  Audit -- "Clean (or --force)" --> StopRuntime
```

Architectural assumptions: `dev-up.sh` opens one master connection, and all Remote-SSH IDE channels and terminal sessions join it through the socket named in the managed block, staying under Colab's SSH connection limit. `dev-down.sh` acts as a fail-closed gate in front of `colab stop`, refusing teardown whenever uncommitted, untracked, stashed, or unpushed git state exists in `/content/agent-skills` or a linked worktree, and whenever the check itself fails, unless `--force` is explicitly supplied.

### Important Clarifications

- **Interactive user vs `npm test` user inside the workstation:** OpenSSH / Remote-SSH connects to Colab as `root` (the only user Colab's sshd authenticates via `X-Colab-Ssh-Pubkey`), which is convenient for interactive editing, `apt` installs, and IDE server setup under `/root/.vscode-server`. To run the tests, contributors or in-VM agents use `bash scripts/colab/as-colabrunner.sh [npm-script …]` (default `ci:fast`). It copies the checkout, uncommitted edits included, to `/content/agent-skills-check`, gives the copy to `colabrunner`, and runs the scripts there, so the `0444`/`0555` permission tests behave as in CI. Running them as `colabrunner` in `/content/agent-skills` itself does not work: root owns it, so git refuses the repository (`detected dubious ownership`) and the suites cannot write (review 1). `npm run test:colab` is not a substitute: it tests the laptop's tree, not the VM's.
- **The connection never creates a VM:** `colab ssh --proxy-mode -s NAME` starts a new VM when `NAME` is missing. An IDE that is still open after `colab:down`, or after Colab reclaims the VM, reconnects by itself and would start an empty, billed VM. The managed `ProxyCommand` therefore asks `colab status -s NAME` first and fails when the session is gone. Only `dev-up.sh` creates a session.
- **One socket per session:** the socket name holds a hash of the session name and the `--colab-config` path. `%C` must not be used: it hashes host, port and user, which are the same for every Colab session, so two workstations would share one connection and a command meant for one would reach the other.
- **The managed block goes first in `~/.ssh/config` and ends with `Match all`:** OpenSSH keeps the first value it finds. Below a `Host *` with `ForwardAgent yes`, the managed `ForwardAgent no` has no effect. `Match all` at the end keeps the user's own top-level options working for every other host.
- **GitHub token:** `dev-up.sh` sends a token only with `--gh-auth` (reads `GH_TOKEN`) or `--gh-token-stdin`. A `GH_TOKEN` that happens to be set is never sent by itself; `dev-up.sh` then says the VM can clone but not push. The token goes over SSH stdin into `gh auth login --with-token && gh auth setup-git`, so it never appears in command-line arguments (`ps`), shell history, or `.git/config` URLs. The VM has no system credential store, so `gh` **does** keep it there in a plain text file (`/root/.config/gh/hosts.yml`) until the VM is stopped; use a token limited to this repository. `gh` documents `--with-token` for classic tokens and warns that fine-grained ones can behave unexpectedly, so the live run checks a push with a fine-grained token. Private SSH keys (`~/.ssh/id_ed25519`) are never copied to the Colab VM.
- **Optional Google Drive persistence (`/content/drive`):** Because `colab drivemount` requires an interactive browser OAuth consent (`colab-operator` skill constraint), `dev-up.sh` never blocks on or auto-runs `colab drivemount`. Instead, it checks `mountpoint -q /content/drive` (or `[ -d /content/drive/MyDrive ]`): if mounted, it uses `/content/drive/MyDrive/.agent-skills-colab/{cache,observations}` automatically; if unmounted, it logs a one-line informational note and proceeds with local `/var/cache` and `/content` paths.

---

## 4. Scope

### In Scope

- ✅ `scripts/colab/ssh-config.sh`: `--print`, `--check`, `--apply`, `--remove`, `--host <alias>` (default `colab-dev`), `--session <name>` (default `agent-skills`), `--identity <path>`, `--colab-config <path>`, and `--config-file <path>` (default `~/.ssh/config`) with `0600` atomic writes.
- ✅ `scripts/colab/bootstrap.sh` extension: install `gh` CLI and `tmux` (when `--workstation` flag is passed), populate/read checksum-verified `--cache-dir` archives, and set `OBS_WORKSPACE` to a Drive directory when `/content/drive` is mounted.
- ✅ `scripts/colab/as-colabrunner.sh`: run npm scripts on the VM as `colabrunner`, in a synced copy of the checkout.
- ✅ `scripts/colab/dev-up.sh`: provision/attach Colab session, run `bootstrap.sh --workstation`, clone repo (`--no-single-branch` + tags) into `/content/agent-skills` (or `git fetch` if already present, without switching branch unless `--branch` is given), check out the first clone's branch (`--branch`, else the current local branch if it is on `origin`, else `develop`), run `npm install`, configure Git `user.name`/`user.email` from local git config and, only with `--gh-auth` or `--gh-token-stdin`, `gh auth` via stdin, and print IDE Remote-SSH connection instructions.
- ✅ `scripts/colab/dev-down.sh`: git data-loss audit over `/content/agent-skills` and its linked worktrees (`--force` override), `colab stop -s <session>`, and shutdown of that session's `ControlMaster` socket (`ssh -O exit`).
- ✅ `package.json` scripts: `colab:ssh-config`, `colab:up`, `colab:down`.
- ✅ `tests/test-colab-workstation.test.js`: hermetic offline unit/property tests covering all classifier/writer states, the effective values `ssh -G` reports, self-rewrite idempotence, secret-free argv/config, and every `dev-down.sh` refusal.
- ✅ `docs/contributing/colab-remote-dev.md`, `docs/contributing/README.md`, `AGENTS.md`, and `CHANGELOG.md`.

### Out of Scope

- ❌ Automating interactive `colab drivemount` OAuth browser consent from an agent (documented as an optional human step before `npm run colab:up`).
- ❌ Copying private SSH keys or forwarding the local `ssh-agent` master socket onto the Colab VM.
- ❌ Background two-way file sync daemons (`mutagen` / `unison`); Git branches + `dev-down.sh` unpushed-work guards are the single persistence contract.
- ❌ Auditing ignored files (such as `.env` and `.claude/state/`), files outside `/content/agent-skills`, or commits reachable only from a local tag (a fetched tag whose branch is gone looks the same, and would make every teardown refuse). The contributor guide lists these.
- ❌ Windows laptops: Windows OpenSSH has no `ControlMaster`.

---

## 5. Breaking Changes

None — all scripts, `package.json` commands, and documentation are additive. `~/.ssh/config` is never modified unless the user explicitly runs `npm run colab:ssh-config -- --apply` (and `--remove` cleanly reverses it).

---

## 6. Implementation Plan

> Detailed implementation guide: [task.364.plan.colab-remote-ssh-ide-workstation.md](task.364.plan.colab-remote-ssh-ide-workstation.md)

### Phase 0: Prerequisite Check & Live Remote-SSH Channel Verification

**Risk Level**: Low

**Files**:
- `scripts/colab/bootstrap.sh` (verify `task.363` prerequisite exists; HALT if `task.363` has not merged)

**Changes**:
- [x] **Prerequisite gate:** Verify `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh` from `task.363` are present in the working tree; HALT with a clear message naming `task.363` if absent.
- [x] On a live CPU Colab session, open the master connection first, then run 6 `ssh` commands in parallel over it; confirm zero `HTTP 429` responses, and record output for the QA report. Six parallel commands with no master open make six connections, so the order matters.

**Who runs it**: the owner runs every live Colab command in this task (it needs their Google login and spends compute units). The agent pauses, asks for the transcript, and records it in the QA report's "Acceptance runs" section.

**Dependencies**: `task.363` merged.

---

### Phase 1: Fenced OpenSSH Config Classifier & Writer (`scripts/colab/ssh-config.sh`)

**Risk Level**: Medium

**Files**:
- `scripts/colab/ssh-config.sh`

**Changes**:
- [x] Implement `inspect_ssh_config_file` shared parser returning the six canonical states (`absent`, `configured`, `outdated`, `malformed-markers`, `unmanaged-host-conflict`, `invalid-identity`) and wire `--check`, `--print`, `--apply`, and `--remove` to that single reader.
- [x] Write `--apply` and `--remove` using atomic same-directory temp file creation (`umask 077`, `mv -f`) preserving `~/.ssh` `0700` and `~/.ssh/config` `0600` permissions and leaving all non-fenced lines byte-identical. When the config is a symlink, write its target and keep the link.
- [x] Write the block at the top of the file, ending with `Match all`; give it a `ControlPath` per session and a `ProxyCommand` that checks `colab status` before connecting. Exact text and quoting rules: the plan, Phase 1.

**Dependencies**: Phase 0.

---

### Phase 2: Workstation Extensions & Optional Google Drive Persistence (`scripts/colab/bootstrap.sh`)

**Risk Level**: Medium

**Files**:
- `scripts/colab/bootstrap.sh`
- `scripts/colab/as-colabrunner.sh`

**Changes**:
- [x] Extend `scripts/colab/bootstrap.sh` with `--workstation`: install `tmux` and the `gh` CLI (pinned tarball `gh_2.67.0_linux_amd64.tar.gz`). The extras have their own stamp, and a valid base stamp must not skip them: a VM prepared by `test:colab --keep` has the base tools only.
- [x] When `/content/drive/MyDrive` is mounted (or `--cache-dir` is writable), read/populate downloaded `node`, `jq`, `shellcheck`, and `gh` archives in the cache directory, named with their version and checked against a pinned SHA-256 before unpacking, so subsequent VM bootstraps install from the cache without external downloads.
- [x] When Drive is mounted, create `/content/drive/MyDrive/.agent-skills-colab/observations` and export it as `OBS_WORKSPACE` for login shells and IDE terminals.
- [x] Add `scripts/colab/as-colabrunner.sh`: sync the checkout to `/content/agent-skills-check` with `sync_worktree_to_remote`, give the copy to `colabrunner`, and run the npm scripts there with the same command and lock as `scripts/colab/run.sh`.

**Dependencies**: Phase 0.

---

### Phase 3: Workstation Provisioner (`scripts/colab/dev-up.sh`)

**Risk Level**: High

**Files**:
- `scripts/colab/dev-up.sh`

**Changes**:
- [x] Implement `scripts/colab/dev-up.sh` accepting `--session <name>` (default `agent-skills`), `--host <alias>` (default `colab-dev`), `--repo-url <https-url>` (default derived from local `origin` converted to `https://github.com/<owner>/<repo>.git`), `--branch <ref>`, `--gpu <type>`, `--high-mem`, `--identity <path>`, `--colab-config <path>`, `--gh-auth`, `--gh-token-stdin`, and `--apply-ssh-config`.
- [x] Check `colab whoami` and the SSH key, then provision or attach the Colab session and open one master connection on the managed socket; every later call is a client that cannot reach `colab`. This works with or without `--apply-ssh-config`.
- [x] Invoke `bootstrap.sh --workstation`, clone full-history repo (`git clone --no-single-branch`) into `/content/agent-skills`, propagate local `git config user.name` and `user.email`, and run `command npm install` so `.githooks` and `.agents/skills` symlinks are ready. On an existing checkout run `git fetch --all --tags` only; switch branch only when `--branch` is given, and never prune, pull or reset.
- [x] With `--gh-auth` or `--gh-token-stdin`, pipe the token via SSH stdin (`printf '%s\n' "$TOKEN" | ssh ... 'gh auth login --with-token && gh auth setup-git'`) without exposing the token in argv or `.git/config`. Without either flag send nothing, and say so when `GH_TOKEN` is set. Refuse a `--repo-url` that contains credentials.
- [x] Never stop the VM from `dev-up.sh`. When a step fails or a signal arrives after `colab new` has started, say that the VM may be running and print the `colab stop -s <session>` command. On success print Remote-SSH and `as-colabrunner.sh` instructions.

**Dependencies**: Phase 1 and Phase 2.

---

### Phase 4: Fail-Closed Teardown Guard (`scripts/colab/dev-down.sh`) & Offline Tests

**Risk Level**: High

**Files**:
- `scripts/colab/dev-down.sh`
- `tests/test-colab-workstation.test.js`

**Changes**:
- [x] Implement `scripts/colab/dev-down.sh` (`--session <name>`, `--host <alias>`, `--colab-config <path>`, `--identity <path>`, `--force`). First ask `colab status -s`; when the session is gone, say so and exit `0` without opening `ssh`. Otherwise run the remote audit script (exact text: the plan, Phase 4) over the main checkout **and every linked worktree**, checking four kinds of unsaved work: (1) modified or staged files, (2) untracked non-ignored files, (3) commits not on `origin`, from any branch or any worktree's `HEAD`, detached included, and (4) stashes.
- [x] If unsaved work is found and `--force` is not set, print the itemized report to `stderr` and exit `3` without calling `colab stop`. If any git command or the connection fails, exit `1` and leave the VM running: an error is never read as "clean". When clean, when the repository was never cloned, or with `--force`, run `colab stop -s <session>` and then close that session's `ControlMaster` socket (`ssh -O exit`).
- [x] Author `tests/test-colab-workstation.test.js` with the cases listed in the plan (Phase 4), each temp directory removed in `t.after`, and verify it with the six mutations in Success Criteria.

**Dependencies**: Phase 3.

---

### Phase 5: Package Scripts, Workstation Runbook & Final Verification

**Risk Level**: Low

**Files**:
- `package.json`
- `docs/contributing/colab-remote-dev.md`
- `docs/contributing/README.md`
- `docs/architecture/concepts/tech-stack.md`
- `AGENTS.md`
- `CHANGELOG.md`

**Changes**:
- [x] Add `"colab:ssh-config": "bash scripts/colab/ssh-config.sh"`, `"colab:up": "bash scripts/colab/dev-up.sh"`, and `"colab:down": "bash scripts/colab/dev-down.sh"` to `package.json` before documenting them.
- [x] Write `docs/contributing/colab-remote-dev.md` covering VS Code / Cursor / Antigravity IDE Remote-SSH setup, running terminal agents in `tmux`, using `as-colabrunner.sh` for tests, optional `colab drivemount` persistence, where the GitHub token is stored on the VM, and `colab:down` safety rules including what it does not check; link from `docs/contributing/README.md` and `AGENTS.md`.
- [x] Add `gh` and `tmux` to the Colab entry that `task.363` puts in `docs/architecture/concepts/tech-stack.md`.
- [x] Add `[Unreleased]` entry citing `(task 364)` in `CHANGELOG.md` and verify `lint:shell`, `lint:secrets`, `format:check`, `npm test`, and `eval:all`.

**Dependencies**: Phase 4.

---

## 7. Files Summary

### Files to Create / Modify (Core Implementation)

1. ✅ `scripts/colab/ssh-config.sh` — New marker-fenced OpenSSH `Host colab-dev` classifier and atomic writer.
2. ✅ `scripts/colab/bootstrap.sh` — Extend `task.363`'s bootstrapper with `--workstation` (`gh`, `tmux`) and `/content/drive` tarball cache + observation directory wiring.
3. ✅ `scripts/colab/as-colabrunner.sh` — New in-VM test runner: syncs the checkout to a `colabrunner`-owned copy and runs npm scripts there.
4. ✅ `scripts/colab/colab-lib.sh` and `scripts/colab/run.sh` — Move the suite command (`flock` + `runuser` + `container.sh`) into one shared function; take the socket path as an argument if `task.363` fixed it.
5. ✅ `scripts/colab/dev-up.sh` — New Remote-SSH workstation provisioner (full clone, `npm install`, opt-in stdin-piped `gh auth`, Drive detection).
6. ✅ `scripts/colab/dev-down.sh` — New fail-closed git unsaved-work guard + `colab stop` + `ControlMaster` close.

### Files to Create / Modify (Tests)

7. ✅ `tests/test-colab-workstation.test.js` — New hermetic offline test suite (auto-discovered by `'tests/*.test.js'` in `package.json:27`).

### Files to Modify (Dependencies & Scripts)

8. ✅ `package.json` — Add `colab:ssh-config`, `colab:up`, and `colab:down` scripts (no new npm dependencies).

### Files to Create / Modify (Documentation)

9. ✅ `docs/contributing/colab-remote-dev.md` — New Remote-SSH IDE and remote terminal agent workstation guide.
10. ✅ `docs/contributing/README.md` — Link `colab-remote-dev.md` under Contents.
11. ✅ `AGENTS.md` — Reference `colab:up` / `colab:down` workstation lifecycle alongside `test:colab`.
12. ✅ `docs/architecture/concepts/tech-stack.md` — Add `gh` and `tmux` to the Colab entry.
13. ✅ `CHANGELOG.md` — Record `task 364` under `[Unreleased]`.

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit & Property Tests (Offline)

**Scope**: All `ssh-config.sh` classifier/writer states, self-rewriting idempotence, `dev-up.sh` secret hygiene, and each independent `dev-down.sh` data-loss defence layer.

**Actions**:
- [x] **Self-rewrite & round-trip property (`obs #29`):** Run `ssh-config.sh --apply` across empty, existing multi-host, `outdated` fenced block, and trailing-newline-missing configs; assert a second `--apply` and `--check` exit `0` with zero diff, `--remove` restores prior content byte-for-byte, and permissions are `0600`.
- [x] **Classifier/writer parity (`obs #134`):** Test one fixture per row of the 6-state table (`absent`, `configured`, `outdated`, `malformed-markers`, `unmanaged-host-conflict`, `invalid-identity`) and verify `--check` and `--apply` agree on every input.
- [x] **Effective config, not text:** Run the real `ssh -G` on a generated config whose `Host *` sets `ForwardAgent yes` and a `ControlPath`. Assert the managed values win for `colab-dev`, the user's values still apply to another host, and two sessions get different socket paths.
- [x] **No VM created by a connection:** Run the real `ssh` with the managed `ProxyCommand` and a stub `colab` whose `status` fails; assert `ssh` fails and the stub is never asked for `ssh --proxy-mode`. Control case: with `status` passing, it is.
- [x] **Independent defence-layer tests (`obs #154`):** Use one real temporary git repository per case in place of the remote `/content/agent-skills`, each with exactly one kind of unsaved work: modified, staged only, untracked, unpushed branch commit, stash, detached-`HEAD` commit, and an edit in a linked worktree. Prove `dev-down.sh` exits `3` without calling `colab stop` on each. Damaged `.git` and a failed connection exit `1`, also without `colab stop`. Control cases (clean, only an ignored file, pushed branch, never cloned, `--force`) exit `0` and call it.
- [x] **Secret hygiene:** Run `dev-up.sh --gh-auth` with `GH_TOKEN=test-placeholder-token` against stubbed `ssh`; assert the token reaches stdin and never appears in any recorded subprocess argv or remote `.git/config` file. Without the flag, assert it is not sent at all.

**Command**: `CI=true command node --test tests/test-colab-workstation.test.js`

**Target**: every classifier/writer state and every `dev-down.sh` case named above is held by a named test, backed by the six fault-injection mutations in Success Criteria. No coverage percentage is claimed; nothing measures one.

---

### Integration Tests (Live Colab Runtime)

**Scope**: Real Colab VM provisioning, multiplexed SSH connections, full clone + `npm install`, dirty-tree refusal, and clean teardown (recorded in the QA report's "Acceptance runs" section).

**Actions**:
- [x] Run `ssh-config.sh --config-file <temp-ssh-config> --apply` and `dev-up.sh`, verify `/content/agent-skills/.agents/skills` symlink, `gh --version`, `tmux -V`, and 6 parallel `ssh -F <temp-ssh-config> colab-dev true` calls (over the master `dev-up.sh` left open) complete with zero `HTTP 429` errors.
- [x] Run `bash scripts/colab/as-colabrunner.sh ci:fast` on the VM and confirm exit `0`, `uid != 0`, and that an uncommitted edit in the checkout is present in the tested copy.
- **Moved to a follow-up task (T364-QA-3, approved by Lorien Gamaroff, 2026-12-12):** With `--gh-auth` and a fine-grained token, push a throwaway branch from the VM and delete it. It needs the owner's token, which the agent does not handle; the offline secret-hygiene test holds the token path.
- [x] Create an untracked file in `/content/agent-skills`, confirm `dev-down.sh` exits `3` and leaves the session alive, remove the file, re-run `dev-down.sh`, and confirm exit `0` and that `colab sessions` no longer lists this session (it lists the whole account, so others may remain).
- [x] After that, run `ssh -F <temp-ssh-config> colab-dev true` and confirm it fails and `colab sessions` shows no new VM.
- **Moved to a follow-up task (T364-QA-3, approved by Lorien Gamaroff, 2026-12-12):** With Drive mounted by the owner, write two observations through `observation-log.js` with `OBS_WORKSPACE` on Drive and archive one. The log relies on exclusive create and rename, which have not been checked on a Drive mount. If they fail, drop the observation part and say so in the guide.

---

### Performance Tests

**Scope**: Verify Drive/local tarball cache hit speedup during `bootstrap.sh --workstation --cache-dir`.

**Metrics to Measure**:
- Compare cold `bootstrap.sh --workstation` (populating `--cache-dir`) vs warm `bootstrap.sh --workstation --cache-dir` on a fresh directory without stamp file (confirming cached tarballs install with zero `curl` network fetches; logged in QA report).

---

### Consumer & Regression Tests

**Scope**: Confirm `task.363`'s `tests/test-colab-runner.test.js`, `lint:shell`, `lint:secrets`, and `ci:fast` stay green after `bootstrap.sh` extensions.

**Commands**:
- `command npm run lint:shell && command npm run lint:secrets`
- `command npm run ci:fast && command npm run eval:all`

---

## 9. Success Criteria

### Functional

- [x] **Self-rewriting SSH config idempotence:** Every config file `scripts/colab/ssh-config.sh --apply` or `--remove` produces is accepted as clean by its next `--check` / `--apply` invocation with zero byte diff and `0600` mode, and all 6 states in the Classifier/Writer table behave as specified (held by `tests/test-colab-workstation.test.js`).
- [x] **Multiplexed workstation provisioning:** `npm run colab:up` provisions a Colab VM, installs CI-parity tools + `gh` + `tmux`, clones `agent-skills` with full git history and tags into `/content/agent-skills`, and runs `npm install` so `.agents/skills` and `.githooks` exist. Evidence recorded in the QA report ("Acceptance runs").
- [x] **6-channel multiplexing without `HTTP 429`:** After `dev-up.sh` has opened the master connection, six concurrent `ssh` commands through the generated `Host colab-dev` config succeed over the shared socket with zero `HTTP 429` errors. Evidence recorded in the QA report ("Acceptance runs").
- [x] **Managed values take effect:** `ssh -G` on a config that already has `Host *` with `ForwardAgent yes` reports `forwardagent no` for `colab-dev` and leaves other hosts unchanged; two sessions never share a socket (held by `tests/test-colab-workstation.test.js`).
- [x] **Connecting never creates a VM:** with the session gone, `ssh colab-dev` fails and `colab ssh --proxy-mode` is never run (held by `tests/test-colab-workstation.test.js` and recorded live in the QA report).
- [x] **Fail-closed teardown guard:** `npm run colab:down` does **not** stop the Colab VM when `/content/agent-skills` or a linked worktree has (1) modified/staged tracked files, (2) untracked non-ignored files, (3) commits not on `origin`, detached `HEAD` included, or (4) git stashes (exit `3`), or when the check cannot finish (exit `1`). It exits `0` and stops the VM when clean or with `--force` (each case held independently by `tests/test-colab-workstation.test.js`, plus live verification in QA report).
- [x] **Tests run as non-root on the VM:** `bash scripts/colab/as-colabrunner.sh ci:fast` exits `0` as `colabrunner` in a copy that includes uncommitted edits, and the checkout's ownership does not change. Evidence recorded in the QA report ("Acceptance runs").
- [x] **Opt-in, secret-free credential wiring:** `dev-up.sh` sends a token only with `--gh-auth` or `--gh-token-stdin`, and it never appears in process `argv` or `.git/config` (held by `tests/test-colab-workstation.test.js`).
- [x] **Optional Google Drive cache & graceful degradation:** When `--cache-dir` / `/content/drive` is present, `bootstrap.sh --workstation` caches and reuses binary archives without network fetches; when unmounted, `dev-up.sh` logs one informational notice and succeeds without error (held by offline test + QA report).

### Performance

- [x] Re-running `npm run colab:up` against an already-bootstrapped active session completes in a single `git fetch` pass without re-downloading toolchain binaries or re-cloning `.git` (verified by phase output recorded in the QA report).
- [x] Warm tarball installation from `--cache-dir` performs zero external `curl` requests for cached `node`, `jq`, `shellcheck`, and `gh` archives (verified in `tests/test-colab-workstation.test.js` / QA report).

### Code Quality

- [x] `command npm run lint:shell` passes at `--severity=warning` on `ssh-config.sh`, `dev-up.sh`, `dev-down.sh`, and updated `bootstrap.sh`.
- [x] `command npm run lint:secrets`, `command npm run format:check`, `command npm test`, and `command npm run eval:all` all exit `0`.
- [x] Six fault-injection mutations in `dev-down.sh`, one at a time, each turn their own test in `tests/test-colab-workstation.test.js` red, recorded in the QA report: remove each of the four checks; check only the main checkout; treat a git error as clean.
- [x] Zero leaked temporary files or sockets after `tests/test-colab-workstation.test.js` (`tests/tmp-leak-ratchet.json` unchanged).

### Migration

- [x] `CHANGELOG.md` updated under `[Unreleased]` citing `(task 364)`.
- [x] `docs/contributing/colab-remote-dev.md` authored and linked from `docs/contributing/README.md` and `AGENTS.md` (all `user@host` literals backticked for `docs-link-check.yml`).
- [x] `task.363`'s `npm run test:colab` suite (`tests/test-colab-runner.test.js`) remains 100% green alongside the `--workstation` additions to `bootstrap.sh`.

---

## 10. Risk Assessment

### High Risk Areas

**1. Unpushed Work Lost When Colab Backend Reclaims an Idle/Expired VM**
- **Risk**: `dev-down.sh` prevents *user-initiated* `colab stop` data loss, but Google Colab's backend still terminates VMs that sit completely idle or hit the 12–24h max session ceiling.
- **Probability**: Medium
- **Impact**: Critical
- **Mitigation**: Document prominent WIP-branch push habits in `dev-up.sh` startup banner and `colab-remote-dev.md`; offer `--gh-auth` in `dev-up.sh` so `git push` works immediately, and say clearly when it is off; store durable observation logs on `/content/drive` when mounted.
- **Rollback**: Recover pushed WIP branches from `origin` on the next `npm run colab:up -- --branch <wip-branch>`.

**2. Credential Exposure Inside Remote Colab Container**
- **Risk**: Embedding a GitHub PAT in `.git/config` remote URLs or forwarding a developer's full local `ssh-agent` exposes broad credentials if logs or workspace archives are exported.
- **Probability**: Low (with stdin `gh auth` design)
- **Impact**: Critical
- **Mitigation**: Send a token only when asked, and only via SSH stdin to `gh auth login --with-token && gh auth setup-git`; put the managed block, with `ForwardAgent no`, first in the config so no earlier `Host *` overrides it; enforce both, and argv/`.git/config` absence, in `tests/test-colab-workstation.test.js`.
- **What remains**: while the VM runs, the token is in plain text in `/root/.config/gh/hosts.yml`, readable by anything running there as root. Use a token limited to this repository, with a short expiry.
- **Rollback**: Revoke the scoped fine-grained GitHub PAT in GitHub Settings → Personal Access Tokens.

### Medium Risk Areas

**1. Corruption or Permission Loosening of User's `~/.ssh/config`**
- **Risk**: A bad write to `~/.ssh/config` breaks `ssh` for every host. OpenSSH rejects the whole file when others can write to it (`Bad owner or permissions on ~/.ssh/config`), and a misplaced block can change the options of unrelated hosts.
- **Probability**: Low
- **Impact**: Major
- **Mitigation**: `ssh-config.sh` creates temp files under `umask 077` (mode `0600`) before an atomic `mv`, ends its block with `Match all`, writes through a symlinked config instead of replacing it, refuses malformed markers, and leaves unmanaged stanzas untouched.
- **Rollback**: Run `npm run colab:ssh-config -- --remove` to strip the fenced block cleanly.

**2. Stale `ControlMaster` Socket After Backend VM Recycle**
- **Risk**: If a Colab VM times out and a new VM is created under the same session name, a lingering local `ControlMaster` mux process can hold a dead WebSocket or cause an `HTTP 429` ghost session.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: if the socket exists but fails a 5-second `true` probe, `dev-up.sh` runs `ssh -O exit` and removes that one socket. The probe uses `ProxyCommand=false`, so it cannot create a VM. The guide documents `colab ssh -s <session> --force` for a connection stuck on the server.
- **Rollback**: `ssh -O exit colab-dev`, then remove the socket that `ssh -G colab-dev` prints as `controlpath`. Do not delete `/tmp/cm-colab-*`: those sockets belong to running `test:colab` jobs.

### Low Risk Areas

**1. Google Drive Not Mounted in Headless Sessions**
- **Risk**: Because `colab drivemount` requires human interactive consent, automated `dev-up.sh` runs will often find `/content/drive` absent.
- **Probability**: High
- **Impact**: Minor
- **Mitigation**: Drive caching/persistence is strictly opportunistic (`[ -d /content/drive/MyDrive ]`), falling back to direct HTTPS downloads and `/content` workspace paths.
- **Rollback**: None required; non-Drive path is the default baseline.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- `ssh-config.sh --apply` produces an invalid OpenSSH config stanza or wrong file permissions.
- `dev-down.sh` fails to detect dirty or unpushed git state during testing.

**Steps**:
1. Check that the VM's work is pushed, stop it with `colab stop -s <session>`, then run `bash scripts/colab/ssh-config.sh --remove` (if applied locally). Do not use `colab stop --all`: it stops unrelated sessions and misses any made with another `--colab-config`.
2. Revert the merge commit on `develop` (`git revert -m 1 <merge-sha>`).
3. Run `command npm run ci:fast` and verify `tests/test-colab-runner.test.js` passes.

**Verification**: `~/.ssh/config` contains no `agent-skills colab-dev` markers (`chmod 600` intact), `colab sessions` no longer lists the workstation session, and `npm run ci:fast` exits `0`.

---

### Partial Rollback (1-2 hours)

**When to Use**: `ssh-config.sh`, `dev-up.sh`, and `dev-down.sh` work cleanly, but the `/content/drive` tarball cache arm in `bootstrap.sh` encounters edge cases on certain Drive mounts.

**Steps**:
1. Disable automatic `/content/drive` detection in `dev-up.sh` (requiring explicit `--cache-dir`) while keeping all Remote-SSH, `gh auth`, and `dev-down.sh` guards active.
2. Re-run `tests/test-colab-workstation.test.js` and `tests/test-colab-runner.test.js`.

---

### Forward Fix (< 4 hours)

**When to Use**: Adding IDE-specific workspace settings recommendations (e.g. `remote.SSH.useLocalServer`) or supporting additional Git hosts in `dev-up.sh`.

**Approach**: Update `docs/contributing/colab-remote-dev.md` or `ssh-config.sh` template block and add a matching fixture case in `tests/test-colab-workstation.test.js`.

---

### Rollback Triggers

**Critical (Immediate Rollback)**:
- Any case where `dev-down.sh` stops a VM that holds unsaved work, or that it could not check, when `--force` is omitted.
- A VM started by an `ssh` or IDE reconnect.
- Token leakage in process arguments, logs, or `.git/config`, or `> 0600` permissions on `~/.ssh/config`.

**Non-Critical (Forward Fix)**:
- IDE extension recommendations or `tmux` ergonomics tuning in `bootstrap.sh --workstation`.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-12
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.364.qa.5.colab-remote-ssh-ide-workstation.md](./task.364.qa.5.colab-remote-ssh-ide-workstation.md)
- **Gate File**: [task.364.gate.5.colab-remote-ssh-ide-workstation.yml](./task.364.gate.5.colab-remote-ssh-ide-workstation.yml)

### Test Coverage Summary
- **Tests Executed**: 103 targeted; `ci:fast` 9880 with 0 failures; 62 security probes; a scoped re-review of 4 code files
- **Phases Verified**: 6/6
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
- T364-QA-9 is fixed: the `colab:up` connect branch reads ssh-config's state from stdout only.
- T364-QA-10 (low, open): when stdout is empty, the reason shown can be shell startup noise. Recorded for follow-up.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.364.qa.5.colab-remote-ssh-ide-workstation.md`
**Gate File**: `task.364.gate.5.colab-remote-ssh-ide-workstation.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review**: `task.364.pr-review.1.colab-remote-ssh-ide-workstation.md` — APPROVE

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 18/18 met (#12 and #13 graded from CI reading 1: SUCCESS @ `351b94bea759`)
✅ **Tests:** offline suites in `tests/test-colab-workstation.test.js` and `tests/test-colab-runner.test.js` run per PR; live acceptance runs recorded in `task.364.qa.1…md`
✅ **PR:** #1066, 47 files, CI green across 5 checks
✅ **Documentation:** `docs/contributing/colab-remote-dev.md`, `AGENTS.md`, `docs/architecture/concepts/tech-stack.md`, `CHANGELOG.md`
✅ **Security Review:** PASS — 168 probes over 5 controls, 0 reproduced, 0 escaped
⚠️ **Compliance Review:** NOT_APPLICABLE (developer tooling)

**Follow-ups (non-blocking):** T364-QA-10 (low), cycle 1 CR-2/CR-3, and the live `--gh-auth` push and Drive checks (moved to a follow-up with owner approval, 2026-12-12).

**Task marked as ACCEPTED on:** 2026-12-12

**Detailed Verification Log:** See `task.364.dod.1.colab-remote-ssh-ide-workstation.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-10 | 1.0     | Initial draft | create-task |
| 2026-12-10 | 1.1     | Review 1 (4/10 before fixes, 9/10 after): teardown audit covers detached and worktree commits and refuses on any error, managed ssh block goes first so `ForwardAgent no` applies, one socket per session replaces `%C`, connecting no longer creates a VM, GitHub token is opt-in, tests run in a non-root copy, task 363 review 2 rules carried over | review-task |
| 2026-12-10 |         | Status → ready-for-development | review-task |
| 2026-12-12 |         | Implemented — 15 files, 35 tests | develop |
| 2026-12-12 |         | QA gate CONCERNS (90/100) — 3 findings | qa-task |
| 2026-12-12 |         | QA findings fixed — socket path canonicalised, four-archive cache test, live push and Drive checks moved to a follow-up (owner approved), 1 iteration | qa-fix |
| 2026-12-12 |         | QA gate CONCERNS (90/100) — 3 findings | qa-task |
| 2026-12-12 |         | QA findings fixed — one store definition for socket and lock, connect hint carries the run options, spelling test un-normalised, 1 iteration | qa-fix |
| 2026-12-12 |         | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-12 |         | QA findings fixed — connect hint only for states --apply repairs, spelling test records which realpath it ran against, run.sh store from colab_store_path, 1 iteration | qa-fix |
| 2026-12-12 |         | QA gate CONCERNS (90/100) — 1 finding | qa-task |
| 2026-12-12 |         | QA findings fixed — connect state read from stdout only, store read as the CLI is given it with one named default, 1 iteration | qa-fix |
| 2026-12-12 |         | QA gate PASS (100/100) — 1 low finding open | qa-task |
| 2026-12-12 | 1.2 | DoD passed — accepted (PR #1066) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 0: Prerequisite Check & Live Remote-SSH Channel Verification
- [x] Verify `task.363` (`scripts/colab/bootstrap.sh`, `colab-lib.sh`) is present
- [x] Verify 6-channel `ControlMaster` multiplexing on live Colab VM

### Phase 1: Fenced OpenSSH Config Classifier & Writer
- [x] Implement `scripts/colab/ssh-config.sh` (`--print`, `--check`, `--apply`, `--remove`) with `0600` atomic writes

### Phase 2: Workstation Extensions & Optional Google Drive Persistence
- [x] Extend `scripts/colab/bootstrap.sh` with `--workstation` (`gh`, `tmux`) and Drive cache hook
- [x] Implement `scripts/colab/as-colabrunner.sh`

### Phase 3: Workstation Provisioner
- [x] Implement `scripts/colab/dev-up.sh` (full clone, `npm install`, opt-in stdin `gh auth`, stale mux recovery)

### Phase 4: Fail-Closed Teardown Guard & Offline Tests
- [x] Implement `scripts/colab/dev-down.sh` unsaved-work audit
- [x] Implement `tests/test-colab-workstation.test.js` and run 6 fault-injection mutation checks

### Phase 5: Package Scripts, Workstation Runbook & Final Verification
- [x] Add `colab:ssh-config`, `colab:up`, `colab:down` to `package.json`
- [x] Write `docs/contributing/colab-remote-dev.md` and update `docs/contributing/README.md`, `AGENTS.md`, and `CHANGELOG.md`

---

## References

- **Prerequisite Task**: `task.363` (`docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md`) — delivers `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh`
- **Workspace Symlink & Hook Setup**: `package.json:71` (`prepare`), `scripts/link-skills.sh`, `docs/contributing/traps.md`
- **Observation Workspace Contract**: `shared/resources/observation-log-contract.md`, `shared/resources/resolve-observation-workspace.sh`

---

## Notes

### Important Reminders

- `ForwardAgent no` must be emitted inside the managed `Host colab-dev` stanza **and** that stanza must come first in the file. OpenSSH keeps the first value it finds, so a block placed below the user's `Host *` with `ForwardAgent yes` would still expose the local agent to the Colab VM.
- Never use realistic `ghp_...` token strings in tests or documentation; use `test-placeholder-token` so `npm run lint:secrets` (`scripts/lint-secrets.sh`) remains clean.
- Keep the socket path short (`~/.ssh/cm-agent-skills-` plus 8 hex digits) so UNIX domain socket paths never exceed the 104/108-byte `sun_path` kernel limit; `ssh` adds about 17 characters while it creates the socket.

### Future Improvements

- Optional background warning banner in remote shell `PROMPT_COMMAND` reminding the developer when `/content/agent-skills` has commits unpushed for more than 30 minutes.

---

**Status:** Accepted

**Next Steps**:
1. Land `task.363` first (prerequisite for `scripts/colab/bootstrap.sh`, `scripts/colab/colab-lib.sh` and `scripts/lib/sync-worktree.sh`); Phase 0 halts without it
2. Implement via `/develop-task`
3. QA artifacts will be created co-located in this directory:
   - QA Report: `task.364.qa.1.colab-remote-ssh-ide-workstation.md`
   - Bug Reports (if needed): `task.364.bug.1.<name>.md`
   - Quality Gate: `task.364.gate.1.colab-remote-ssh-ide-workstation.yml`
