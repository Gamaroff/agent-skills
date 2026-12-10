---
id: task.364
title: "Remote IDE and agent workstation over colab ssh"
type: task
description: "Add turnkey OpenSSH ProxyCommand configuration, full-clone Colab workstation provisioning, optional Google Drive cache/observation persistence, and an unpushed-work teardown guard so contributors can run Remote-SSH IDEs and terminal agents directly inside a Google Colab VM."
tags: [infrastructure, developer-tooling, colab, remote-ssh, workstation]
category: infrastructure
risk_level: medium
status: planned
priority: Medium
created: 2026-12-10
updated: 2026-12-10
assignee:
estimated_effort_hours: 16
github_issue: 1057
---

# Technical Task: Remote IDE and agent workstation over colab ssh

**Status:** Planned
**GitHub Issue**: [#1057](https://github.com/Gamaroff/agent-skills/issues/1057)

---

## 1. Overview

Build a turnkey Remote-SSH development workstation lifecycle (`scripts/colab/{ssh-config.sh,dev-up.sh,dev-down.sh}`) on top of `task.363`'s shared `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh`. Contributors can attach VS Code, Cursor, or Antigravity IDE via **Remote - SSH** (or connect via `ssh colab-dev` + `tmux` to run terminal coding agents directly inside `/content/agent-skills`), backed by stdin-scoped `GH_TOKEN` Git authentication, optional Google Drive (`/content/drive`) binary caching and `{observation-workspace}` persistence, and a fail-closed `dev-down.sh` guard that blocks `colab stop` whenever uncommitted, untracked, stashed, or unpushed work would be lost.

**Scope**: `scripts/colab/ssh-config.sh` (marker-fenced OpenSSH config manager), `scripts/colab/dev-up.sh` (workstation provisioner), `scripts/colab/dev-down.sh` (data-loss-guarded teardown), optional `/content/drive` cache and observation-workspace wiring in `scripts/colab/bootstrap.sh`, `package.json` convenience scripts (`colab:ssh-config`, `colab:up`, `colab:down`), hermetic offline guard tests in `tests/test-colab-workstation.test.js`, and contributor documentation in `docs/contributing/colab-remote-dev.md`.

**Key deliverables**:

1. `scripts/colab/ssh-config.sh` (`--print`, `--check`, `--apply`, `--remove`) — manages a marker-fenced `Host colab-dev` block in `~/.ssh/config` (or `--config-file PATH`) using `ProxyCommand colab ssh --proxy-mode -s <session>`, `ControlMaster auto` (`ControlPath /tmp/cm-colab-%C`), and validated `ed25519`/`ecdsa` keys while preserving `0600` file permissions.
2. `scripts/colab/dev-up.sh` + `bootstrap.sh` Drive hook — provisions/attaches the Colab session, hydrates toolchain binaries from `/content/drive` when mounted (falling back cleanly to network install), clones `agent-skills` with full git history and tags into `/content/agent-skills`, runs `npm install` (activating `.githooks` and `.agents/skills` links), configures `gh` + Git HTTPS credentials via stdin from a scoped `GH_TOKEN` without writing tokens into `.git/config` or process argv, and links `{observation-workspace}` to `/content/drive` when available.
3. `scripts/colab/dev-down.sh` — inspects `/content/agent-skills` over SSH for four distinct data-loss states (modified/staged tracked files, untracked non-ignored files, unpushed commits on any local branch, and git stashes), refusing `colab stop` with exit `3` and an itemized report unless `--force` is passed.

**Expected outcome**: A developer on a lightweight or travel laptop can move 100% of IDE LSP, file watching, bundling, test execution, and AI agent sessions onto a Google Colab VM over standard OpenSSH without hitting Colab's 5-WebSocket `HTTP 429` ceiling or losing unpushed work when shutting down a session.

---

## 2. Motivation

### Current Problems

1. **Hybrid test-only offloading still leaves IDE LSP, bundling, and agent orchestration on the laptop.** On low-power or travel laptops, running TypeScript language servers, `python3 skills/create-skill/scripts/bundle_skill.py --all` across 129 skills (`package.json:68`), and multi-subagent coding sessions still consumes local RAM, CPU, and battery even when `npm test` is offloaded via `task.363`.
2. **Naive Remote-SSH connections to Colab hit immediate WebSocket and key failures.** `colab_cli/commands/ssh.py` enforces `_MAX_SSH_SESSIONS = 5` and rejects `ssh-rsa` keys. Connecting VS Code / Cursor / Antigravity IDE Remote-SSH without OpenSSH `ControlMaster` multiplexing quickly opens 5+ parallel SSH channels (extension host, file watcher, terminal, Git polling, port forwarder) and fails with `HTTP 429`.
3. **Ephemeral Colab VMs wipe `/content` on `colab stop` or idle timeout.** Living inside a remote Colab checkout introduces a severe data-loss hazard: running `colab stop` while a local branch has unpushed commits, stashes, or uncommitted edits permanently destroys that work, and machine-local state like the Observation Log (`shared/resources/resolve-observation-workspace.sh`) resets on every VM recycle unless anchored to persistent storage.
4. **Unsafe Git credential forwarding risks master SSH keys or plaintext `.git/config` tokens.** Forwarding a developer's full local `ssh-agent` exposes every host key to a cloud container, while embedding `https://<token>@github.com/...` in `.git/config` leaks credentials into remote disk files and diagnostics.

### Benefits of the Managed Remote-SSH Workstation

1. **Near-zero local resource footprint:** The laptop runs only the thin IDE UI and an OpenSSH `ControlMaster` client while LSP, builds, `npm run ci`, and terminal AI agents execute inside the Colab VM.
2. **Zero-429 IDE reliability:** Multiplexing all IDE, terminal, and Git SSH channels onto one `/tmp/cm-colab-%C` socket keeps Colab WebSocket usage at `1` of `5` regardless of IDE window/terminal count.
3. **Fail-closed teardown protection:** `npm run colab:down` (`scripts/colab/dev-down.sh`) makes accidental destruction of unpushed commits, stashes, or dirty files impossible during normal shutdown.
4. **Fast ~4-second warm boot & durable observations when Google Drive is mounted:** Optional `/content/drive` integration caches downloaded toolchain tarballs and persists `{observation-workspace}` across VM lifecycles while degrading gracefully when Drive is unmounted.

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
  - `task.363` delivers `scripts/colab/bootstrap.sh` (installing `Node >= 22`, `jq >= 1.7.1`, `git >= 2.47`, `gawk`, `mawk`, `zsh`, `shellcheck v0.11.0`, `python3-yaml`, and user `colabrunner`, accepting `--cache-dir PATH`) and `scripts/colab/colab-lib.sh` (SSH key validation, base-10 checks, and `colab` session helpers).

### Classifier vs Writer State & Refusal Contract (`scripts/colab/ssh-config.sh`)

Per `create-task` § 3.5 (obs #134), `ssh-config.sh --check` (read-only classifier) and `ssh-config.sh --apply` / `--remove` (writers) share **one** parser function (`inspect_ssh_config_file`) reading the target config file, marker lines (`# BEGIN agent-skills colab-dev` / `# END agent-skills colab-dev`), and host stanzas. Every refusal returned by `--apply` or `--remove` corresponds 1-to-1 with a classifier state and a non-looping recovery:

| Input shape (read by `inspect_ssh_config_file`) | `--check` state & exit code | `--apply` behaviour / refusal | `--remove` behaviour / refusal | Recovery path (leads to `configured` or `absent`) |
| --- | --- | --- | --- | --- |
| File missing or contains neither markers nor unmanaged `Host colab-dev` | `absent` (exit `1`) | Appends fenced block; creates file `0600` if missing → reaches `configured` (exit `0`) | Idempotent no-op (`already-absent`, exit `0`) | `--apply` transitions `absent` → `configured`. |
| Balanced markers matching requested `--host`, `--session`, `--identity`, and `colab` path | `configured` (exit `0`) | Idempotent no-op (`already-configured`, exit `0`, zero byte diff) | Removes fenced block cleanly → reaches `absent` (exit `0`) | Terminal clean state. |
| Balanced markers present, but inner parameters differ (e.g. new `--session` or `--identity`) | `outdated` (exit `1`) | Replaces fenced block atomically in place → reaches `configured` (exit `0`) | Removes fenced block cleanly → reaches `absent` (exit `0`) | `--apply` transitions `outdated` → `configured`. |
| Unbalanced markers (e.g. `# BEGIN` without `# END`, or reversed/duplicated markers) | `malformed-markers` (exit `2`) | Refuses write (`refused: malformed-markers`, exit `2`); touches nothing | Refuses write (`refused: malformed-markers`, exit `2`); touches nothing | Delete/repair the broken `# BEGIN`/`# END` marker lines manually in `--config-file` (or pass `--host <alt-alias>` after removing orphan marker), moving file to `absent`, then run `--apply`. |
| Unmanaged `Host <alias>` stanza exists *outside* markers for the same alias | `unmanaged-host-conflict` (exit `2`) | Refuses write (`refused: unmanaged-host-conflict`, exit `2`) rather than shadowing user's stanza | Refuses (`refused: unmanaged-host-conflict`, exit `2`) | Either pass `--host colab-agent-skills` (choosing a non-conflicting alias) or remove the manual `Host colab-dev` stanza, then run `--apply`. |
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
    - OpenSSH ControlMaster shares a single ProxyCommand WebSocket across VS Code/Cursor/Antigravity Remote-SSH and terminal sessions.
    - dev-down.sh inspects all four local git loss vectors inside /content/agent-skills before permitting colab stop.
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
    Audit{"4-Way Dirty Audit:<br/>1. modified/staged<br/>2. untracked<br/>3. unpushed commits<br/>4. git stashes"}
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
  Audit -- "Clean (or --force)" --> StopRuntime
```

Architectural assumptions: All Remote-SSH IDE channels and terminal sessions multiplex through one local `ControlMaster` socket configured by `ssh-config.sh`, avoiding Colab's 5-WebSocket `HTTP 429` cap. `dev-down.sh` acts as a fail-closed gate in front of `colab stop`, refusing teardown whenever any uncommitted, untracked, stashed, or unpushed git state exists in `/content/agent-skills` unless `--force` is explicitly supplied.

### Important Clarifications

- **Interactive user vs `npm test` user inside the workstation:** OpenSSH / Remote-SSH connects to Colab as `root` (the only user Colab's sshd authenticates via `X-Colab-Ssh-Pubkey`), which is convenient for interactive editing, `apt` installs, and IDE server setup under `/root/.vscode-server`. When running `npm test` inside `/content/agent-skills`, contributors or in-VM agents can either invoke `runuser -u colabrunner -- npm test` (via a provided helper wrapper `/usr/local/bin/as-colabrunner` installed by `bootstrap.sh`) or `npm run test:colab -- --session colab-dev` so `0444`/`0555` permission tests run non-root.
- **Scoped `GH_TOKEN` security:** `dev-up.sh` reads `GH_TOKEN` from the caller's environment or `--gh-token-stdin` and pipes it over SSH stdin directly into `gh auth login --with-token && gh auth setup-git`. The token never appears in command-line arguments (`ps`), shell history, or `.git/config` URLs, and private SSH keys (`~/.ssh/id_ed25519`) are never copied to the Colab VM.
- **Optional Google Drive persistence (`/content/drive`):** Because `colab drivemount` requires an interactive browser OAuth consent (`colab-operator` skill constraint), `dev-up.sh` never blocks on or auto-runs `colab drivemount`. Instead, it checks `mountpoint -q /content/drive` (or `[ -d /content/drive/MyDrive ]`): if mounted, it uses `/content/drive/MyDrive/.agent-skills-colab/{cache,observations}` automatically; if unmounted, it logs a one-line informational note and proceeds with local `/var/cache` and `/content` paths.

---

## 4. Scope

### In Scope

- ✅ `scripts/colab/ssh-config.sh`: `--print`, `--check`, `--apply`, `--remove`, `--host <alias>` (default `colab-dev`), `--session <name>` (default `agent-skills`), `--identity <path>`, and `--config-file <path>` (default `~/.ssh/config`) with `0600` atomic writes.
- ✅ `scripts/colab/bootstrap.sh` extension: install `gh` CLI and `tmux` (when `--workstation` flag is passed), install `/usr/local/bin/as-colabrunner`, populate/read `--cache-dir` tarballs when `/content/drive` is mounted, and wire persistent observation directory when requested.
- ✅ `scripts/colab/dev-up.sh`: provision/attach Colab session, run `bootstrap.sh --workstation`, clone repo (`--no-single-branch` + tags) into `/content/agent-skills` (or `git fetch` if already present), check out requested `--branch` (default current local branch or `develop`), run `npm install`, configure Git `user.name`/`user.email` from local git config and `gh auth` via stdin when `GH_TOKEN` is supplied, and print IDE Remote-SSH connection instructions.
- ✅ `scripts/colab/dev-down.sh`: 4-way git data-loss audit over `/content/agent-skills` (`--force` override), `ControlMaster` socket shutdown (`ssh -O exit`), and `colab stop -s <session>`.
- ✅ `package.json` scripts: `colab:ssh-config`, `colab:up`, `colab:down`.
- ✅ `tests/test-colab-workstation.test.js`: hermetic offline unit/property tests covering all classifier/writer states, self-rewrite idempotence, secret-free argv/config, and all 4 independent `dev-down.sh` refusal guards.
- ✅ `docs/contributing/colab-remote-dev.md`, `docs/contributing/README.md`, `AGENTS.md`, and `CHANGELOG.md`.

### Out of Scope

- ❌ Automating interactive `colab drivemount` OAuth browser consent from an agent (documented as an optional human step before `npm run colab:up`).
- ❌ Copying private SSH keys or forwarding the local `ssh-agent` master socket onto the Colab VM.
- ❌ Background two-way file sync daemons (`mutagen` / `unison`); Git branches + `dev-down.sh` unpushed-work guards are the single persistence contract.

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
- [ ] **Prerequisite gate:** Verify `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh` from `task.363` are present in the working tree; HALT with a clear message naming `task.363` if absent.
- [ ] On a live CPU Colab session, verify OpenSSH `ControlMaster` multiplexing across 6 concurrent `ssh -O check` / parallel subshell commands (`seq 1 6 | xargs -P6 ...`) confirms zero `HTTP 429` responses, and record output for the QA report.

**Dependencies**: `task.363` merged.

---

### Phase 1: Fenced OpenSSH Config Classifier & Writer (`scripts/colab/ssh-config.sh`)

**Risk Level**: Medium

**Files**:
- `scripts/colab/ssh-config.sh`

**Changes**:
- [ ] Implement `inspect_ssh_config_file` shared parser returning the six canonical states (`absent`, `configured`, `outdated`, `malformed-markers`, `unmanaged-host-conflict`, `invalid-identity`) and wire `--check`, `--print`, `--apply`, and `--remove` to that single reader.
- [ ] Write `--apply` and `--remove` using atomic same-directory temp file creation (`umask 077`, `chmod 0600`, `mv -f`) preserving `~/.ssh` `0700` and `~/.ssh/config` `0600` permissions and leaving all non-fenced lines byte-identical.

**Dependencies**: Phase 0.

---

### Phase 2: Workstation Extensions & Optional Google Drive Persistence (`scripts/colab/bootstrap.sh`)

**Risk Level**: Medium

**Files**:
- `scripts/colab/bootstrap.sh`

**Changes**:
- [ ] Extend `scripts/colab/bootstrap.sh` with `--workstation`: install `tmux` and official `gh` CLI (`apt` or pinned static tarball `gh_*_linux_amd64.tar.gz`) plus `/usr/local/bin/as-colabrunner` wrapper (`exec runuser -u colabrunner -- env HOME=/home/colabrunner LANG=C.UTF-8 LC_ALL=C.UTF-8 "$@"`).
- [ ] When `/content/drive/MyDrive` is mounted (or `--cache-dir` is writable), read/populate downloaded `node`, `jq`, `shellcheck`, and `gh` archives in the cache directory so subsequent VM bootstraps install from local Drive cache without external downloads, and create `/content/drive/MyDrive/.agent-skills-colab/observations` for durable observation storage.

**Dependencies**: Phase 0.

---

### Phase 3: Workstation Provisioner (`scripts/colab/dev-up.sh`)

**Risk Level**: High

**Files**:
- `scripts/colab/dev-up.sh`

**Changes**:
- [ ] Implement `scripts/colab/dev-up.sh` accepting `--session <name>` (default `agent-skills`), `--host <alias>` (default `colab-dev`), `--repo-url <https-url>` (default derived from local `origin` converted to `https://github.com/<owner>/<repo>.git`), `--branch <ref>`, `--gpu <type>`, `--high-mem`, `--gh-token-stdin`, and `--apply-ssh-config`.
- [ ] Provision or attach the Colab session, invoke `bootstrap.sh --workstation`, clone full-history repo (`git clone --no-single-branch`) into `/content/agent-skills` (or `git fetch --all --tags` when `/content/agent-skills/.git` already exists), check out `--branch`, propagate local `git config user.name` and `user.email`, and run `command npm install` so `.githooks` and `.agents/skills` symlinks are ready.
- [ ] When `GH_TOKEN` is set in env or `--gh-token-stdin` is passed, pipe the token via SSH stdin (`printf '%s\n' "$TOKEN" | ssh ... 'gh auth login --with-token && gh auth setup-git'`) without exposing the token in argv or `.git/config`, and print ready-to-use Remote-SSH + `as-colabrunner` instructions.

**Dependencies**: Phase 1 and Phase 2.

---

### Phase 4: Fail-Closed Teardown Guard (`scripts/colab/dev-down.sh`) & Offline Tests

**Risk Level**: High

**Files**:
- `scripts/colab/dev-down.sh`
- `tests/test-colab-workstation.test.js`

**Changes**:
- [ ] Implement `scripts/colab/dev-down.sh` (`--session <name>`, `--host <alias>`, `--force`): when the session is active and `/content/agent-skills/.git` exists, run a remote audit script checking four independent loss vectors: (1) unstaged/staged changes (`git diff --name-only` + `git diff --cached --name-only`), (2) untracked non-ignored files (`git ls-files --others --exclude-standard`), (3) unpushed commits on any local branch (`git for-each-ref --format='%(refname:short)' refs/heads/` checked via `git log --oneline <branch> --not --remotes`), and (4) stashes (`git stash list`).
- [ ] If any of the 4 vectors is non-empty and `--force` is not set, print the itemized dirty/unpushed report to `stderr` and exit `3` without calling `colab stop`; when clean (or `--force`) or when `/content/agent-skills` was never cloned, close the `ControlMaster` socket (`ssh -O exit`) and run `colab stop -s <session>`.
- [ ] Author `tests/test-colab-workstation.test.js` testing all 6 `ssh-config.sh` states + self-rewrite idempotence, `0600` file permissions, `dev-up.sh` stdin-only token forwarding (asserting token never appears in recorded stub argv or remote `.git/config`), and 4 isolated `dev-down.sh` tests (each triggering exactly 1 of the 4 dirty vectors while the other 3 are clean, plus clean exit `0` and `--force` override), verified with mutation checks.

**Dependencies**: Phase 3.

---

### Phase 5: Package Scripts, Workstation Runbook & Final Verification

**Risk Level**: Low

**Files**:
- `package.json`
- `docs/contributing/colab-remote-dev.md`
- `docs/contributing/README.md`
- `AGENTS.md`
- `CHANGELOG.md`

**Changes**:
- [ ] Add `"colab:ssh-config": "bash scripts/colab/ssh-config.sh"`, `"colab:up": "bash scripts/colab/dev-up.sh"`, and `"colab:down": "bash scripts/colab/dev-down.sh"` to `package.json` before documenting them.
- [ ] Write `docs/contributing/colab-remote-dev.md` covering VS Code / Cursor / Antigravity IDE Remote-SSH setup, running terminal agents in `tmux`, using `as-colabrunner` for permission-sensitive tests, optional `colab drivemount` persistence, and `colab:down` safety rules; link from `docs/contributing/README.md` and `AGENTS.md`.
- [ ] Add `[Unreleased]` entry citing `(task 364)` in `CHANGELOG.md` and verify `lint:shell`, `lint:secrets`, `format:check`, `npm test`, and `eval:all`.

**Dependencies**: Phase 4.

---

## 7. Files Summary

### Files to Create / Modify (Core Implementation)

1. ✅ `scripts/colab/ssh-config.sh` — New marker-fenced OpenSSH `Host colab-dev` classifier and atomic writer.
2. ✅ `scripts/colab/bootstrap.sh` — Extend `task.363`'s bootstrapper with `--workstation` (`gh`, `tmux`, `as-colabrunner`) and `/content/drive` tarball cache + observation directory wiring.
3. ✅ `scripts/colab/dev-up.sh` — New Remote-SSH workstation provisioner (full clone, `npm install`, stdin-piped `gh auth`, Drive detection).
4. ✅ `scripts/colab/dev-down.sh` — New fail-closed 4-way git dirty/unpushed guard + `ControlMaster` close + `colab stop`.

### Files to Create / Modify (Tests)

5. ✅ `tests/test-colab-workstation.test.js` — New hermetic offline test suite (auto-discovered by `'tests/*.test.js'` in `package.json:27`).

### Files to Modify (Dependencies & Scripts)

6. ✅ `package.json` — Add `colab:ssh-config`, `colab:up`, and `colab:down` scripts (no new npm dependencies).

### Files to Create / Modify (Documentation)

7. ✅ `docs/contributing/colab-remote-dev.md` — New Remote-SSH IDE and remote terminal agent workstation guide.
8. ✅ `docs/contributing/README.md` — Link `colab-remote-dev.md` under Contents.
9. ✅ `AGENTS.md` — Reference `colab:up` / `colab:down` workstation lifecycle alongside `test:colab`.
10. ✅ `CHANGELOG.md` — Record `task 364` under `[Unreleased]`.

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit & Property Tests (Offline)

**Scope**: All `ssh-config.sh` classifier/writer states, self-rewriting idempotence, `dev-up.sh` secret hygiene, and each independent `dev-down.sh` data-loss defence layer.

**Actions**:
- [ ] **Self-rewrite & round-trip property (`obs #29`):** Run `ssh-config.sh --apply` across empty, existing multi-host, `outdated` fenced block, and trailing-newline-missing configs; assert a second `--apply` and `--check` exit `0` with zero diff, `--remove` restores prior content byte-for-byte, and permissions are `0600`.
- [ ] **Classifier/writer parity (`obs #134`):** Test one fixture per row of the 6-state table (`absent`, `configured`, `outdated`, `malformed-markers`, `unmanaged-host-conflict`, `invalid-identity`) and verify `--check` and `--apply` agree on every input.
- [ ] **Independent defence-layer tests (`obs #154`):** Create four real temporary git repositories in a stubbed remote `/content/agent-skills` directory—(a) only 1 modified tracked file, (b) only 1 untracked non-ignored file, (c) clean tree with 1 unpushed commit on a branch, (d) clean tree with 1 `git stash` entry—and prove `dev-down.sh` exits `3` without calling `colab stop` on each one individually, while exiting `0` and calling `colab stop` when all four are clean or when `--force` is passed.
- [ ] **Secret hygiene:** Pass `GH_TOKEN=test-placeholder-token` to `dev-up.sh` against stubbed `ssh`; assert the token string never appears in any recorded subprocess argv or remote `.git/config` file.

**Command**: `CI=true command node --test tests/test-colab-workstation.test.js`

**Target**: 100% coverage of classifier/writer states and all 4 `dev-down.sh` dirty-audit vectors, backed by 4 fault-injection mutations (removing each of the 4 dirty checks one at a time and confirming its dedicated test turns red).

---

### Integration Tests (Live Colab Runtime)

**Scope**: Real Colab VM provisioning, multiplexed SSH connections, full clone + `npm install`, dirty-tree refusal, and clean teardown (recorded in the QA report's "Acceptance runs" section).

**Actions**:
- [ ] Run `ssh-config.sh --config-file <temp-ssh-config> --apply` and `dev-up.sh`, verify `/content/agent-skills/.agents/skills` symlink, `gh --version`, `tmux -V`, and 6 parallel `ssh -F <temp-ssh-config> colab-dev true` calls complete with zero `HTTP 429` errors.
- [ ] Create an untracked file in `/content/agent-skills`, confirm `dev-down.sh` exits `3` and leaves the session alive, remove the file, re-run `dev-down.sh`, and confirm exit `0` and `colab sessions` empty.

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

- [ ] **Self-rewriting SSH config idempotence:** Every config file `scripts/colab/ssh-config.sh --apply` or `--remove` produces is accepted as clean by its next `--check` / `--apply` invocation with zero byte diff and `0600` mode, and all 6 states in the Classifier/Writer table behave as specified (held by `tests/test-colab-workstation.test.js`).
- [ ] **Multiplexed workstation provisioning:** `npm run colab:up` provisions a Colab VM, installs CI-parity tools + `gh` + `tmux` + `as-colabrunner`, clones `agent-skills` with full git history and tags into `/content/agent-skills`, and runs `npm install` so `.agents/skills` and `.githooks` exist. Evidence recorded in the QA report ("Acceptance runs").
- [ ] **6-channel multiplexing without `HTTP 429`:** Six concurrent `ssh` commands through the generated `Host colab-dev` config succeed over the shared `ControlMaster` socket with zero `HTTP 429` errors. Evidence recorded in the QA report ("Acceptance runs").
- [ ] **Four-vector fail-closed teardown guard:** `npm run colab:down` exits `3` and does **not** stop the Colab VM when `/content/agent-skills` has any of: (1) modified/staged tracked files, (2) untracked non-ignored files, (3) unpushed local branch commits, or (4) git stashes; exits `0` and stops the VM when clean or with `--force` (each vector held independently by `tests/test-colab-workstation.test.js`, plus live verification in QA report).
- [ ] **Secret-free credential wiring:** `GH_TOKEN` forwarded by `dev-up.sh` never appears in process `argv` or `.git/config` (held by `tests/test-colab-workstation.test.js`).
- [ ] **Optional Google Drive cache & graceful degradation:** When `--cache-dir` / `/content/drive` is present, `bootstrap.sh --workstation` caches and reuses binary archives without network fetches; when unmounted, `dev-up.sh` logs one informational notice and succeeds without error (held by offline test + QA report).

### Performance

- [ ] Re-running `npm run colab:up` against an already-bootstrapped active session completes in a single `git fetch` pass without re-downloading toolchain binaries or re-cloning `.git` (verified by phase output recorded in the QA report).
- [ ] Warm tarball installation from `--cache-dir` performs zero external `curl` requests for cached `node`, `jq`, `shellcheck`, and `gh` archives (verified in `tests/test-colab-workstation.test.js` / QA report).

### Code Quality

- [ ] `command npm run lint:shell` passes at `--severity=warning` on `ssh-config.sh`, `dev-up.sh`, `dev-down.sh`, and updated `bootstrap.sh`.
- [ ] `command npm run lint:secrets`, `command npm run format:check`, `command npm test`, and `command npm run eval:all` all exit `0`.
- [ ] Four fault-injection mutations (commenting out each of the 4 dirty-check vectors in `dev-down.sh` one by one) each turn their dedicated test in `tests/test-colab-workstation.test.js` red, recorded in the QA report.
- [ ] Zero leaked temporary files or sockets after `tests/test-colab-workstation.test.js` (`tests/tmp-leak-ratchet.json` unchanged).

### Migration

- [ ] `CHANGELOG.md` updated under `[Unreleased]` citing `(task 364)`.
- [ ] `docs/contributing/colab-remote-dev.md` authored and linked from `docs/contributing/README.md` and `AGENTS.md` (all `user@host` literals backticked for `docs-link-check.yml`).
- [ ] `task.363`'s `npm run test:colab` suite (`tests/test-colab-runner.test.js`) remains 100% green alongside the `--workstation` additions to `bootstrap.sh`.

---

## 10. Risk Assessment

### High Risk Areas

**1. Unpushed Work Lost When Colab Backend Reclaims an Idle/Expired VM**
- **Risk**: `dev-down.sh` prevents *user-initiated* `colab stop` data loss, but Google Colab's backend still terminates VMs that sit completely idle or hit the 12–24h max session ceiling.
- **Probability**: Medium
- **Impact**: Critical
- **Mitigation**: Document prominent WIP-branch push habits in `dev-up.sh` startup banner and `colab-remote-dev.md`; wire `gh auth setup-git` during `dev-up.sh` so `git push` works immediately without friction; store durable observation logs on `/content/drive` when mounted.
- **Rollback**: Recover pushed WIP branches from `origin` on the next `npm run colab:up -- --branch <wip-branch>`.

**2. Credential Exposure Inside Remote Colab Container**
- **Risk**: Embedding a GitHub PAT in `.git/config` remote URLs or forwarding a developer's full local `ssh-agent` exposes broad credentials if logs or workspace archives are exported.
- **Probability**: Low (with stdin `gh auth` design)
- **Impact**: Critical
- **Mitigation**: Pipe fine-grained `GH_TOKEN` exclusively via SSH stdin to `gh auth login --with-token && gh auth setup-git`, set `ForwardAgent no` explicitly in the generated `Host colab-dev` SSH stanza, and enforce argv/`.git/config` absence in `tests/test-colab-workstation.test.js`.
- **Rollback**: Revoke the scoped fine-grained GitHub PAT in GitHub Settings → Personal Access Tokens.

### Medium Risk Areas

**1. Corruption or Permission Loosening of User's `~/.ssh/config`**
- **Risk**: Writing `~/.ssh/config` with default umask (`0644`) causes OpenSSH to reject the entire config file with `Bad owner or permissions on ~/.ssh/config`.
- **Probability**: Low
- **Impact**: Major
- **Mitigation**: `ssh-config.sh` creates temp files under `umask 077`, explicitly sets `chmod 0600` before atomic `mv`, refuses malformed markers, and leaves unmanaged stanzas untouched.
- **Rollback**: Run `npm run colab:ssh-config -- --remove` to strip the fenced block cleanly.

**2. Stale `ControlMaster` Socket After Backend VM Recycle**
- **Risk**: If a Colab VM times out and a new VM is created under the same session name, a lingering local `ControlMaster` mux process can hold a dead WebSocket or cause an `HTTP 429` ghost session.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: `dev-up.sh` probes `ssh -O check`; if the mux socket fails a 5-second `true` probe, it runs `ssh -O exit` and `rm -f` on the stale socket (and documents `colab ssh -s <session> --force` recovery).
- **Rollback**: `rm -f /tmp/cm-colab-*` and reconnect.

### Low Risk Areas

**1. Google Drive Not Mounted in Headless Sessions**
- **Risk**: Because `colab drivemount` requires human interactive consent, automated `dev-up.sh` runs will often find `/content/drive` absent.
- **Probability**: High
- **Impact**: Minor
- **Mitigation**: Drive caching/persistence is strictly opportunistic (`[ -d /content/drive/MyDrive ]`), falling back seamlessly to direct HTTPS downloads (~20s) and `/content` workspace paths.
- **Rollback**: None required; non-Drive path is the default baseline.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- `ssh-config.sh --apply` produces an invalid OpenSSH config stanza or wrong file permissions.
- `dev-down.sh` fails to detect dirty or unpushed git state during testing.

**Steps**:
1. Run `bash scripts/colab/ssh-config.sh --remove` (if applied locally) and `colab stop --all` after verifying any remote commits are pushed.
2. Revert the merge commit on `develop` (`git revert -m 1 <merge-sha>`).
3. Run `command npm run ci:fast` and verify `tests/test-colab-runner.test.js` passes.

**Verification**: `~/.ssh/config` contains no `agent-skills colab-dev` markers (`chmod 600` intact), `colab sessions` is empty, and `npm run ci:fast` exits `0`.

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
- Any bypass in `dev-down.sh`'s 4-way data-loss audit when `--force` is omitted.
- Token leakage in process arguments, logs, or `.git/config`, or `> 0600` permissions on `~/.ssh/config`.

**Non-Critical (Forward Fix)**:
- IDE extension recommendations or `tmux` ergonomics tuning in `bootstrap.sh --workstation`.

---

<!-- change-log-start -->
## Change Log

| Date       | Version | Description   | Author      |
| ---------- | ------- | ------------- | ----------- |
| 2026-12-10 | 1.0     | Initial draft | create-task |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 0: Prerequisite Check & Live Remote-SSH Channel Verification
- [ ] Verify `task.363` (`scripts/colab/bootstrap.sh`, `colab-lib.sh`) is present
- [ ] Verify 6-channel `ControlMaster` multiplexing on live Colab VM

### Phase 1: Fenced OpenSSH Config Classifier & Writer
- [ ] Implement `scripts/colab/ssh-config.sh` (`--print`, `--check`, `--apply`, `--remove`) with `0600` atomic writes

### Phase 2: Workstation Extensions & Optional Google Drive Persistence
- [ ] Extend `scripts/colab/bootstrap.sh` with `--workstation` (`gh`, `tmux`, `as-colabrunner`) and Drive cache hook

### Phase 3: Workstation Provisioner
- [ ] Implement `scripts/colab/dev-up.sh` (full clone, `npm install`, stdin `gh auth`, stale mux recovery)

### Phase 4: Fail-Closed Teardown Guard & Offline Tests
- [ ] Implement `scripts/colab/dev-down.sh` 4-way dirty/unpushed audit
- [ ] Implement `tests/test-colab-workstation.test.js` and run 4 fault-injection mutation checks

### Phase 5: Package Scripts, Workstation Runbook & Final Verification
- [ ] Add `colab:ssh-config`, `colab:up`, `colab:down` to `package.json`
- [ ] Write `docs/contributing/colab-remote-dev.md` and update `docs/contributing/README.md`, `AGENTS.md`, and `CHANGELOG.md`

---

## References

- **Prerequisite Task**: `task.363` (`docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md`) — delivers `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh`
- **Workspace Symlink & Hook Setup**: `package.json:71` (`prepare`), `scripts/link-skills.sh`, `docs/contributing/traps.md`
- **Observation Workspace Contract**: `shared/resources/observation-log-contract.md`, `shared/resources/resolve-observation-workspace.sh`

---

## Notes

### Important Reminders

- `ForwardAgent no` must always be emitted inside the managed `Host colab-dev` stanza so a user's global `ForwardAgent yes` in `~/.ssh/config` cannot expose local private keys inside the Colab VM.
- Never use realistic `ghp_...` token strings in tests or documentation; use `test-placeholder-token` so `npm run lint:secrets` (`scripts/lint-secrets.sh`) remains clean.
- Keep `ControlPath /tmp/cm-colab-%C` short (`%C` is a fixed-length OpenSSH SHA-1 hash) so UNIX domain socket paths never exceed the 104/108-byte `sun_path` kernel limit.

### Future Improvements

- Optional background warning banner in remote shell `PROMPT_COMMAND` reminding the developer when `/content/agent-skills` has commits unpushed for more than 30 minutes.

---

**Status:** Planned

**Next Steps**:
1. Land `task.363` first (prerequisite for `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh`)
2. Review task readiness via `/review-task docs/tasks/task.364.colab-remote-ssh-ide-workstation/task.364.colab-remote-ssh-ide-workstation.md`
3. Implement via `/develop-task`
4. QA artifacts will be created co-located in this directory:
   - QA Report: `task.364.qa.1.colab-remote-ssh-ide-workstation.md`
   - Bug Reports (if needed): `task.364.bug.1.<name>.md`
   - Quality Gate: `task.364.gate.1.colab-remote-ssh-ide-workstation.yml`
