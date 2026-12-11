---
id: task.363
title: "Headless Colab CLI test and agent offload route (test:colab)"
type: task
description: "Add npm run test:colab and a shared Colab VM toolchain bootstrapper so contributors and AI agents can offload root npm test, CI, and eval suites to ephemeral Google Colab CPU runtimes over multiplexed colab ssh without Docker or LAN server availability."
tags: [infrastructure, testing, developer-tooling, colab, remote-test]
category: infrastructure
risk_level: medium
status: accepted
priority: Medium
created: 2026-12-10
updated: 2026-12-11
completed_date: 2026-12-11
pr_number: 1061
assignee:
estimated_effort_hours: 16
github_issue: 1056
---

# Technical Task: Headless Colab CLI test and agent offload route (test:colab)

**Status:** Accepted
**Start Date**: 2026-12-10
**Review**: ✅ All review recommendations from `task.363.review.1.colab-headless-test-and-agent-offload.md` and `task.363.review.2.colab-headless-test-and-agent-offload.md` implemented 2026-12-10
**GitHub Issue**: [#1056](https://github.com/Gamaroff/agent-skills/issues/1056)

---

## 1. Overview

Add an `npm run test:colab` headless execution route (`scripts/colab/run.sh`) backed by a shared CI-parity VM bootstrapper (`scripts/colab/bootstrap.sh`) and a shared git-worktree `rsync` helper (`scripts/lib/sync-worktree.sh`). Contributors and local AI coding agents keep their repository, editor, and credentials on their local machine while offloading heavy root npm scripts (`ci:fast`, `ci`, `eval:all`, and sharded runs) to on-demand Google Colab CPU runtimes over multiplexed `colab ssh --proxy-mode`, with explicit `--stop` ephemeral teardown or `--keep` session reuse.

**Scope**: `scripts/colab/{bootstrap.sh,colab-lib.sh,run.sh}`, extraction of the shared working-tree + linked-worktree `.git` sync helper (`scripts/lib/sync-worktree.sh`, consumed by both `scripts/remote-test/run.sh` and `scripts/colab/run.sh`), one `test:colab` entry in `package.json`, hermetic offline guard tests in `tests/test-colab-runner.test.js`, contributor documentation in `docs/contributing/testing-colab.md`, and agent guidance in `AGENTS.md`.

**Key deliverables**:

1. `scripts/colab/bootstrap.sh` — idempotent Colab Ubuntu VM bootstrapper establishing CI parity with `.github/workflows/test.yml` (`Node >= 22`, `jq >= 1.7`, `git >= 2.47`, `gawk`, `mawk`, `zsh`, `shellcheck v0.11.0`, PyYAML, `LANG=C.UTF-8`) and an unprivileged `colabrunner` execution user (`uid != 0`), reusable by `task.364`.
2. `npm run test:colab` (`scripts/colab/run.sh`) — validates arguments, verifies `colab` CLI authentication and non-RSA SSH keys, syncs the working tree + `.git` history to `/content/agent-skills-test-<slug>-<hash>` over a multiplexed OpenSSH `ControlMaster` + `ProxyCommand`, caches `npm ci` via `node_modules/.lock-hash`, runs root npm scripts as `colabrunner`, propagates the exact exit status, and tears down ephemeral sessions when `--stop` (the default for auto-created runs unless `--keep` is set) applies.
3. Hermetic offline guard suite (`tests/test-colab-runner.test.js`) with stubbed `colab`, `ssh`, and `rsync` binaries proving argument validation, `id_rsa`-only refusal, `TEST_LOCAL=1` escape, `--colab-config` parallel isolation, exit-code propagation, and `--stop` cleanup on failure/timeout.

**Expected outcome**: Developers and AI agents can execute the full `agent-skills` test and eval suites off-laptop from anywhere (off-LAN or when `ci@192.168.1.249` is busy/offline) with full `zsh`/`awk`/non-root CI parity and zero orphaned Colab compute-unit burn.

---

## 2. Motivation

### Current Problems

1. **Local test runs overload laptop hardware.** Running `npm run ci:fast` (20 sequential Bash suites + 5,192+ Node tests at `package.json:25-27`) pegs laptop CPU cores to thermal limits, as documented in `docs/tasks/task.295.test-remote-lan-server-route/task.295.test-remote-lan-server-route.md:51` (load 5.25–9.6, 93–97 °C).
2. **`npm run test:remote` requires LAN reachability and a shared gaming PC.** `scripts/remote-test/run.sh:36` defaults to `ci@192.168.1.249` and runs containers at `--cpu-shares 128` (`scripts/remote-test/run.sh:381`), where full `npm run ci` takes 40–60 minutes (`scripts/remote-test/run.sh:97-98`). When off-LAN or when `.249` is asleep, `test:remote` exits 1 (`scripts/remote-test/run.sh:148-154`), forcing `TEST_LOCAL=1` back onto the laptop.
3. **Colab VMs lack Docker and ship non-parity defaults.** `scripts/remote-test/run.sh` cannot simply target a Colab SSH host via `TEST_REMOTE_HOST`: `scripts/remote-test/server-lib.sh:19` (`docker version`) and `scripts/remote-test/lockctl.sh:42` (`docker ps`) require a Docker daemon, which Colab's unprivileged runtime container does not provide, and `colab ssh` connects as `root@colab-runtime` (`uid=0`), which silently bypasses `chmod 0444`/`0555` permission-denial assertions across the suite.
4. **Parallel agent runs and live eval sweeps contend locally.** `evals/shared/README.md:67-68` forces `repeat.mjs` to run live scenarios sequentially because concurrent runs collide on local `~/.claude` state, and parallel `/develop-batch` verification shares one machine's CPU and `/tmp` inodes (`docs/contributing/traps.md:111-120`).

### Benefits of Headless Colab Offloading

1. **Off-LAN cloud offload at minimal compute-unit cost:** CPU Colab runtimes consume ~0.07–0.10 compute units/hr while completely freeing the local laptop CPU and battery.
2. **True CI parity without Docker:** `scripts/colab/bootstrap.sh` enforces the exact binary versions and non-root execution user (`colabrunner`) required by `.github/workflows/test.yml` and `scripts/remote-test/Dockerfile`, eliminating silent `zsh`/awk skips and `uid=0` false failures.
3. **Parallel session sharding via `--colab-config`:** Passing isolated state files (`colab --config <path>`) lets agents run independent branches or live `repeat.mjs` eval trials concurrently across separate throwaway VMs with zero `~/.claude` or filesystem contention.
4. **Clean-checkout verification by construction:** Because gitignored paths (such as the `.agents/skills` symlink; `docs/contributing/traps.md:37-50`) are excluded from the sync, remote runs automatically enforce clean-checkout discipline without local clone churn.

---

## 3. Technical Background

### Current Architecture

Verified in the current tree (`git grep -n` / file inspection):

- **Root test & CI scripts (`package.json:24-28`):**
  - `package.json:24` *(`"ci": "npm run ci:fast && npm run eval:all && ..."`)* chains seven sequential verification lanes.
  - `package.json:26` *(`"test": "node scripts/test-tmpdir.mjs -- npm run test:suite"`)* wraps the suite in a per-run `TMPDIR` with `tests/tmp-leak-ratchet.json`.
  - `package.json:28` *(`"test:remote": "bash scripts/remote-test/run.sh"`)* implements the existing LAN server route.
- **Existing LAN runner (`scripts/remote-test/`):**
  - `scripts/remote-test/run.sh:55` validates `--run` names against `^[A-Za-z0-9:._-]+$`.
  - `scripts/remote-test/run.sh:305-320` builds anchored rsync excludes (`sed 's#^#/#'`) from `git ls-files -z --others --ignored --exclude-standard --directory` so tracked fixtures like `evals/**/replay/.claude/state/` are preserved while `.env`, `.secrets/`, and `node_modules/` are excluded.
  - `scripts/remote-test/run.sh:322-366` syncs `.git` separately, resolving linked worktrees (where `.git` is a file) by syncing `--git-common-dir` minus `/worktrees/`, `/HEAD`, and `/index`, then overlaying the worktree's own `HEAD` and `index`.
  - `scripts/remote-test/container.sh:13-25` hashes `package-lock.json` into `node_modules/.lock-hash` to skip `npm ci` when dependencies are unchanged.
  - `scripts/remote-test/server-lib.sh:12-21` (`server_ready`) and `scripts/remote-test/lockctl.sh:42,116-131` hard-depend on `docker version` / `docker ps` / `docker images`.
- **CI toolchain & shell lint gates:**
  - `.github/workflows/test.yml:18-47` requires `fetch-depth: 0` (for `evals/shared/tests/snippet-classifier-fail-open-replay.test.mjs`), Node 22, `pyyaml`, `gawk`, `mawk`, and `zsh`.
  - `scripts/remote-test/Dockerfile:5-22` pins `node:22-trixie` (`git 2.47`, `jq 1.7.1`, `shellcheck`, `LANG=C.UTF-8`, `LC_ALL=C.UTF-8`, writable `/home/node` outside `/tmp`) because `jq 1.6` exits 0 on `jq -e` over empty input (breaking `advance-pipeline-lock.test.sh`) and `git 2.39` fails bare gitlink commits in `ci-tree-equivalence.test.mjs`.
  - `.github/workflows/shellcheck.yml:62-97` and `scripts/lint-shell.sh` automatically lint every tracked `*.sh` outside `skills/*/references/` at `--severity=warning` (asserting `< 200` total source shell files).
  - `scripts/test-clean-checkout.sh:19-23` documents that `observation-log.js`'s `ephemeralReason()` refuses workspaces under `/tmp`, `/private/tmp`, `/var/tmp`, or `.claude/worktrees/`.

### CI Environment Parity Comparison

Per `create-task` § 3.5 (obs #163), every environment difference between `.github/workflows/test.yml`, `scripts/remote-test/Dockerfile`, and a Google Colab VM with `scripts/colab/bootstrap.sh` is accounted for below (Phase 0 re-measures the raw unbootstrapped Colab image via `id`, `uname -a`, `lsb_release -ds`, and `--version` probes and records the output in the QA report):

| Dimension | `.github/workflows/test.yml` (how read: workflow YAML) | `scripts/remote-test/Dockerfile` (how read: `Dockerfile:9-22`, `run.sh:381`) | Colab VM + `scripts/colab/bootstrap.sh` (how read: `id`, `locale`, `<tool> --version`) | Parity handling in `bootstrap.sh` / `run.sh` |
| --- | --- | --- | --- | --- |
| **Execution user** | `runner` (non-root, `uid != 0`) | `--user "$(id -u):$(id -g)"` (`HOME=/home/node`, non-root) | `colab ssh` connects as `root` (`uid=0`) | **Bridged:** `bootstrap.sh` creates unprivileged user `colabrunner` (`HOME=/home/colabrunner`); `run.sh` chowns the per-branch `/content/agent-skills-test-*` tree to `colabrunner` and executes via `runuser -u colabrunner --` so `chmod 0444/0555` DAC tests behave identically to CI. |
| **Workspace root** | `/home/runner/work/...` (outside `/tmp`) | `/work` mounted from `~ci/agent-skills-test-*` (outside `/tmp`) | `/content/agent-skills-test-<slug>-<hash>` (outside `/tmp`) | **Matched:** `/content` is outside `/tmp`, `/var/tmp`, and `/private/tmp`, satisfying `ephemeralReason()`. |
| **Node.js** | `actions/setup-node@v7` (`node-version: '22'`) | `node:22-trixie` (`v22.x`) | Stock Colab Node may be absent or `< 22` | **Bridged:** `bootstrap.sh` checks `node -v`; if `< 22`, installs official `node-v22.x-linux-x64.tar.xz` into `/usr/local`. |
| **Git & `jq`** | `ubuntu-latest` (`git >= 2.47`, `jq >= 1.7`) | `trixie` (`git 2.47`, `jq 1.7.1`) | Ubuntu 24.04 with `git 2.43.0` (too old) and `jq 1.7` (measured 2026-12-10) | **Bridged:** `bootstrap.sh` asserts `jq >= 1.7` (installing pinned `jq-1.7.1` static binary if older) and `git >= 2.47` (installing from `ppa:git-core/ppa` if older). |
| **Shells & `awk`** | `bash`, plus `apt-get install gawk mawk zsh` | `bash`, `gawk`, `mawk`, `zsh` | `bash` present; `zsh`/`mawk`/`gawk` may be missing | **Bridged:** `bootstrap.sh` installs `gawk mawk zsh rsync` via `apt-get` and verifies `command -v` for each. |
| **Python & YAML** | `pip install pyyaml` | `python3-yaml` | `python3` 3.13.18 (not Ubuntu's own 3.12) with `PyYAML` 6.0.4 (measured 2026-12-10, as root) | **Bridged:** `bootstrap.sh` verifies `python3 -c 'import yaml'` as `colabrunner` and runs `python3 -m pip install pyyaml` if absent; apt's `python3-yaml` would serve the wrong interpreter. |
| **CPUs and test workers** | Default of 4 workers | Default of 4 workers | 2 CPUs, 12 GiB (measured 2026-12-10) | **Bridged:** `TEST_CONCURRENCY` is set to `nproc`, at most 4. |
| **ShellCheck** | `shellcheck v0.11.0` (`shellcheck.yml:30-35`) | `shellcheck` (`Dockerfile:12`) | Missing by default | **Bridged:** `bootstrap.sh` installs pinned `shellcheck-v0.11.0.linux.x86_64.tar.xz` to `/usr/local/bin/shellcheck`. |
| **Locale & `CI` env** | UTF-8 default, `CI=true` | `LANG=C.UTF-8 LC_ALL=C.UTF-8`, `CI=true` | May default to `POSIX` / `en_US.UTF-8` | **Bridged:** `run.sh` exports `LANG=C.UTF-8 LC_ALL=C.UTF-8 CI=true` and `safe.directory='*'`. |

### Target Architecture

Why `scripts/colab/` sits beside `scripts/remote-test/` rather than adding a mode flag to `scripts/remote-test/run.sh`: `scripts/remote-test/` owns a persistent multi-tenant Docker lifecycle (`--prune-images`, `docker ps` lock staleness in `lockctl.sh`, `--cpu-shares 128` gaming-PC throttling), whereas Colab owns an on-demand single-tenant VM lifecycle (`colab new`, `colab ssh --proxy-mode`, `colab stop`, `--colab-config` state isolation, and host-level `bootstrap.sh` shared with `task.364`). To avoid duplicating the subtle working-tree and linked-worktree `.git` rsync rules (`scripts/remote-test/run.sh:305-366`), those 55 lines are extracted once into `scripts/lib/sync-worktree.sh` (`sync_worktree_to_remote`) and sourced by both runners.

<!--
mermaid-architect:
  purpose: Show end-to-end control, multiplexing, privilege drop, and teardown flow for npm run test:colab
  type: flowchart
  actors: [Developer_or_Agent, Unprivileged_Runner]
  systems: [Local_Colab_Runner, OpenSSH_ControlMaster, Colab_CLI_Proxy, Colab_VM_Runtime]
  depends_on: [scripts/remote-test/run.sh, .github/workflows/test.yml]
  assumptions:
    - One OpenSSH master carries the ProxyCommand; rsync, bootstrap, and test execution share its WebSocket and never reconnect by themselves.
    - All npm ci and test commands drop from root to colabrunner inside /content/agent-skills-test-<slug>-<hash>.
-->
```mermaid
%%{init: {'theme':'neutral'}}%%
flowchart TD
  subgraph Local["Local Workstation (Developer or AI Agent)"]
    Caller["npm run test:colab<br/>(scripts/colab/run.sh)"]
    Escape{"TEST_LOCAL=1?"}
    LocalExec["Run npm scripts locally"]
    Preflight["Validate --run args, SSH ed25519/ecdsa key,<br/>and colab auth / session state"]
    SyncHelper["scripts/lib/sync-worktree.sh<br/>(anchored gitignore + worktree .git)"]
    Mux["OpenSSH ControlMaster<br/>(per-run socket /tmp/cm-colab-PID-SESSIONHASH -> ProxyCommand colab ssh --proxy-mode)"]
    Teardown{"--stop or auto-created<br/>without --keep?"}
    StopVM["colab stop -s ENDPOINT, then close ControlMaster"]
  end

  subgraph Remote["Google Colab CPU VM (/content)"]
    Bootstrap["scripts/colab/bootstrap.sh<br/>(Node 22, jq>=1.7, git>=2.47, zsh, gawk, mawk,<br/>shellcheck v0.11.0, user colabrunner, bootstrap-v1.stamp)"]
    WorkDir[("/content/agent-skills-test-slug-hash<br/>node_modules/.lock-hash")]
    DropPriv["runuser -u colabrunner --<br/>CI=true LANG=C.UTF-8 timeout Nm container-less runner"]
  end

  Caller --> Escape
  Escape -- "Yes" --> LocalExec
  Escape -- "No" --> Preflight
  Preflight -- "Invalid arg / id_rsa only / unauthenticated" --> FailFast["Exit 2 or 1 loudly<br/>(never silent local fallback)"]
  Preflight -- "Ready (auto-create, or attach to an idle session)" --> Mux
  Mux --> Bootstrap
  Bootstrap --> SyncHelper
  SyncHelper -- "rsync -a --delete over Mux" --> WorkDir
  WorkDir --> DropPriv
  DropPriv --> Teardown
  Teardown -- "Yes (on exit, failure, timeout, INT/TERM)" --> StopVM
  Teardown -- "No (--keep)" --> ExitCode["Propagate exact remote exit code"]
  StopVM --> ExitCode
```

Architectural assumptions: OpenSSH `ControlMaster` multiplexes bootstrap, `rsync`, and test execution over a single `colab ssh --proxy-mode` WebSocket connection so concurrent session checks never trigger Colab's 5-connection `HTTP 429` ceiling. Suite execution always drops privileges from `root` to `colabrunner` under `/content/agent-skills-test-<slug>-<hash>` to match CI's non-root filesystem semantics and non-`/tmp` path rules.

### Important Clarifications

- **No `~/.ssh/config` mutation required:** `scripts/colab/run.sh` passes its connection options directly to `ssh` and `rsync -e`: `-o ControlPath=<per-run socket>` (`/tmp/cm-colab-$$-<session hash>`, never `%C`: `%C` hashes host, port and user only, so two sessions through the same placeholder host share one socket), `-o StrictHostKeyChecking=no`, and `-o UserKnownHostsFile=/dev/null`, plus the `ProxyCommand` rule below. Persistent `~/.ssh/config` management for IDEs belongs exclusively to `task.364`.
- **SSH key compatibility:** Colab's SSH gateway rejects `ssh-rsa` keys (`_KEY_TYPES = ["id_ed25519.pub", "id_ecdsa.pub"]` in `colab_cli/commands/ssh.py`). `colab-lib.sh` checks for an `ed25519` or `ecdsa` key (or `--identity PATH`) upfront and exits 2 with an actionable `ssh-keygen -t ed25519` message if neither exists.
- **One connection carries the `ProxyCommand` (review 2):** `run.sh` opens the master once (`ssh -f -N -M -o ControlPersist=5m -o "ProxyCommand=colab … ssh --proxy-mode -s <name>"`). Every later `ssh` and `rsync -e` call uses the same `ControlPath` with `-o ControlMaster=no -o ProxyCommand=false`. A dead master then fails the call with `255`. Without this, each call could reconnect by itself, and `colab ssh --proxy-mode -s NAME` **creates a new VM when `NAME` is missing** (`_select_proxy_session` in `colab_cli/commands/ssh.py`).
- **The key goes to `ssh` as well as to `colab`:** `colab ssh --proxy-mode -i KEY` only sends the public key in a header. The outer `ssh` needs `-i KEY -o IdentitiesOnly=yes` too, or a key outside the default names is never offered. `-o BatchMode=yes` makes a locked key fail instead of prompting.
- **Session lifecycle defaults (`--stop` vs `--keep`):**
  - **Plain run:** a throwaway session with a **unique name** (`colab-as-<slug>-<hash>-<pid>`), so two runs on one branch never share a VM. It is stopped in the cleanup trap by its endpoint (`colab stop -s <endpoint>`; by name only when the CLI has not stored an endpoint), so a run behaves like `colab run`. Its master also passes `--rm`, which stops the VM when the connection closes: the backstop for a runner that was killed outright (bounded by the run's timeout plus `ControlPersist=5m`).
  - **`--keep`:** a **stable name** (`colab-as-<slug>-<hash>`), created or attached to, and left running for fast repeat runs (reusing `/usr/local` tools and `node_modules/.lock-hash`). The run prints the `colab stop -s <endpoint>` command at the end. Never passes `--rm`.
  - **`--session NAME`:** attaches when `NAME` is running and leaves it running unless `--stop` is passed; creates it as a run-owned session when it is absent.
  - **VM lock:** a run takes `flock -n` on the VM's `/var/lib/agent-skills-colab/run.lock` before the bootstrap and holds it until it ends, so a second run on that session exits `1` before it changes anything. The kernel releases the lock when the run's connection closes, so there is no stale lock to clear. A suite whose run lost its connection also counts as busy. `--stop` applies only once the run holds the lock.
  - **Name lock:** runs that share a session name find or create the session one at a time, under a local `flock` held until the run has the VM.
  - **Expired session:** when an attached or kept session is gone at connect time, the run exits `1` and says so. If the CLI created a VM under that name anyway, the run treats it as its own and stops it.

### Sibling Guards and Their Disposition

`test:colab` follows `test:remote`. These are the guards read off `scripts/remote-test/run.sh`, and what happens to each here:

| Guard in `run.sh` | Here |
| --- | --- |
| `--run`, host and timeout validation, base-10 numbers (`:53-111`) | Reimplemented, with a test each (`--host` becomes `--session`) |
| `TEST_LOCAL=1` is the only local route (`:133-154`) | Reimplemented, with a test |
| Per-branch lock and `--unlock` (`:230-301`, `lockctl.sh`) | Different: unique session names, plus the two `flock` locks above. No `--unlock`, because `flock` cannot go stale |
| Remote run killed on the limit, a dropped connection or Ctrl-C (`:258-267`, `:389-392`) | Owned session: the VM is stopped. Kept or attached session: the suite is sent `TERM` while the master is alive; after a dropped connection the remote `timeout` bounds it, and the run says so |
| One cleanup trap; exit status never masked (`:262-301`, `:385`) | Reimplemented, with a test |
| Tree and `.git` sync rules (`:303-364`) | Shared helper, `scripts/lib/sync-worktree.sh` |
| `--reap`, `--prune-images`, `docker` checks | Not needed: the VM is discarded, and there is no Docker |

---

## 4. Scope

### In Scope

- ✅ `scripts/lib/sync-worktree.sh`: shared working-tree + linked-worktree `.git` rsync helper extracted from `scripts/remote-test/run.sh:305-366`, keeping `tests/test-remote-runner.test.js` green.
- ✅ `scripts/colab/bootstrap.sh`: idempotent CI-parity toolchain & `colabrunner` user installer with a versioned stamp file (`/var/lib/agent-skills-colab/bootstrap-v1.stamp`, named by `BOOTSTRAP_SCHEMA_VERSION`) so repeat runs on a `--keep` VM skip `apt-get` and binary downloads in `< 1s`.
- ✅ `scripts/colab/colab-lib.sh` & `scripts/colab/run.sh`: CLI parser (`--run`, `--session`, `--colab-config`, `--identity`, `--gpu`, `--high-mem`, `--keep`, `--stop`, `--timeout-min`, `TEST_LOCAL=1`), multiplexed SSH/rsync transport, lockfile-hashed `npm ci`, non-root execution, and signal-safe teardown.
- ✅ `package.json`: `"test:colab": "bash scripts/colab/run.sh"`.
- ✅ `tests/test-colab-runner.test.js`: hermetic offline unit/contract tests using stubbed `colab`, `ssh`, and `rsync` executables.
- ✅ `docs/contributing/testing-colab.md`, `docs/contributing/README.md`, `AGENTS.md`, and `CHANGELOG.md`.

### Out of Scope

- ❌ Persistent `~/.ssh/config` host setup, VS Code / Cursor / Antigravity IDE Remote-SSH attach, in-VM Git push credentials, and Google Drive `/content/drive` caching — all delivered in `task.364`.
- ❌ Browser notebook integrations via `colab-mcp` (`agent-skills` tests are Node/Bash CLI suites, not `.ipynb` cells).
- ❌ Modifying `.github/workflows/test.yml` or moving GitHub Actions CI onto Colab.
- ❌ Silent auto-fallback to local execution when Colab auth or network fails (`TEST_LOCAL=1` remains the sole explicit local escape).

---

## 5. Breaking Changes

No flag, argument or exit code of `scripts/remote-test/run.sh` changes, and the assertions of `tests/test-remote-runner.test.js` are the same. The shared helper does change what `npm run test:remote` sends (QA cycles 2 to 4):

- It stops before the sync when git cannot list the ignored files. Before, it sent the tree with its ignored files in it, except `.env`, `.secrets/` and `node_modules/`, which were always left out.
- It no longer sends the files of a git repository inside this one (an untracked clone, a worktree, a submodule), or any nested `.git`.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.363.plan.colab-headless-test-and-agent-offload.md](task.363.plan.colab-headless-test-and-agent-offload.md)

### Phase 0: Live Colab VM Probe & Baseline Measurement

**Risk Level**: Low

**Files**:
- `docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.plan.colab-headless-test-and-agent-offload.md` (notes/measurements carried into QA report)

**Changes**:
- [x] Provision a temporary CPU Colab session (`colab new -s probe-363`), inspect base OS (`lsb_release -ds`, `uname -m`, `id`, `node -v`, `git --version`, `jq --version`, `python3 -c 'import yaml'`, `zsh --version`, `gawk --version`, `mawk -W version`, `shellcheck --version`), and tear down (`colab stop -s probe-363`).
- [x] Record `nproc`, memory, and the time to send the repository's `.git` (172 MB on 2026-12-10, `du -sh --exclude=worktrees "$(git rev-parse --git-common-dir)"`; a throwaway run sends all of it every time). Use them to confirm or change the 30 and 75 minute default limits, which were measured on the LAN server.
- [x] Confirm `ppa:git-core/ppa` availability (or static/apt git `>= 2.47` source) and `runuser -u` behaviour on the live Colab Ubuntu base image; record exact commands and versions for the QA report's "Acceptance runs" section.

**Who runs it**: the owner runs every live Colab command in this phase (it needs their Google login and spends compute units). The agent pauses, asks for the transcript, and records it in the QA report's "Acceptance runs" section.

**Dependencies**: Authenticated `colab` CLI (`colab whoami`).

---

### Phase 1: Extract Shared Worktree Sync Helper (`scripts/lib/sync-worktree.sh`)

**Risk Level**: Medium

**Files**:
- `scripts/lib/sync-worktree.sh`
- `scripts/remote-test/run.sh`

**Changes**:
- [x] Extract the anchored gitignore exclude list generator and normal-checkout / linked-worktree `.git` sync logic from `scripts/remote-test/run.sh:305-366` into `scripts/lib/sync-worktree.sh` (`sync_worktree_to_remote REPO_ROOT DEST_SPEC [RSYNC_RSH]`), accepting an optional custom `RSYNC_RSH` (`-e`) transport string while defaulting to plain OpenSSH for `remote-test`.
- [x] Source `scripts/lib/sync-worktree.sh` in `scripts/remote-test/run.sh` and verify `command node --test tests/test-remote-runner.test.js` passes with zero regressions.

**Dependencies**: None.

---

### Phase 2: Idempotent CI-Parity Colab VM Bootstrapper (`scripts/colab/bootstrap.sh`)

**Risk Level**: High

**Files**:
- `scripts/colab/bootstrap.sh`

**Changes**:
- [x] Implement `scripts/colab/bootstrap.sh` (executed as `root` on the Colab VM over SSH stdin, before the tree is synced) with strict version checks and the stamp file `/var/lib/agent-skills-colab/bootstrap-v1.stamp` (`BOOTSTRAP_SCHEMA_VERSION`, bumped by hand: a script run by `bash -s` has no file to hash) so repeat invocations on a `--keep` VM exit 0 in `< 1s`.
- [x] Make the script safe to run from stdin: the whole body in `main() { …; }; main "$@"`, every child that could read stdin given `</dev/null` (an `apt-get` that reads stdin would otherwise swallow the rest of the script), no use of `BASH_SOURCE` and no sourced sibling. Pass arguments as `bash -s -- --cache-dir PATH`.
- [x] Install/upgrade missing or out-of-spec tools to match `.github/workflows/test.yml` and `scripts/remote-test/Dockerfile`: Node.js `>= 22` (tarball to `/usr/local`), `jq >= 1.7` (installs `1.7.1`), `git >= 2.47` (`ppa:git-core/ppa`), `gawk`, `mawk`, `zsh`, `rsync`, PyYAML (`pip`), and pinned `shellcheck v0.11.0`. Check each one as `colabrunner`, not as root.
- [x] Create unprivileged user `colabrunner` (`id -u colabrunner` or `useradd -m -s /bin/bash colabrunner`) with writable `/home/colabrunner` outside `/tmp`, and emit a structured `bootstrap: ready` summary printing verified tool versions and `colabrunner` UID/GID.

**Dependencies**: Phase 0 measurements.

---

### Phase 3: Headless Runner, Multiplexed Transport & Lifecycle (`scripts/colab/colab-lib.sh`, `scripts/colab/run.sh`)

**Risk Level**: High

**Files**:
- `scripts/colab/colab-lib.sh`
- `scripts/colab/run.sh`

**Changes**:
- [x] Implement `scripts/colab/colab-lib.sh` providing: base-10 integer validators (`^[0-9]{1,4}$` with `$((10#$v))`), SSH public-key resolution (`ed25519`/`ecdsa` required, clear exit-2 refusal if only `id_rsa` or no key exists), `colab` binary + auth check (`timeout 30 colab whoami </dev/null >/dev/null`, exit `1` on failure; **not** `colab sessions`, which reports "No active sessions" and exits 0 when credentials fail and the local store is empty), session existence probe (the exact `[NAME]` field of `colab [--config PATH] sessions`), and two OpenSSH argument builders: the **master** (`ProxyCommand`, `-i KEY`, `IdentitiesOnly=yes`, `--rm` for a throwaway session) and the **client** (`ControlMaster=no`, `ProxyCommand=false`), both with the per-run `ControlPath=/tmp/cm-colab-$$-<session hash>`, never `%C`.
- [x] Implement `scripts/colab/run.sh` supporting `--run <script>` (repeatable, validated `^[A-Za-z0-9:._-]+$`, default `ci:fast`), `--session/-s <name>`, `--colab-config <path>`, `--identity/-i <key>`, `--gpu <type>`, `--high-mem`, `--keep`, `--stop`, `--timeout-min <N>` (default 30; 75 when `ci` is requested), and `TEST_LOCAL=1`.
- [x] Wire single `EXIT` + `INT`/`TERM` cleanup trap that stops the Colab runtime when owned by this run (auto-created without `--keep`, or explicit `--stop`), then closes the `ControlMaster` socket (`ssh -O exit`), without masking the test run's exit status, and preserves pre-existing sessions by default. Mark the session as owned **before** calling `colab new`, not after it returns: bash runs the trap only once `colab new` has ended, and a flag set on the next line is never reached. Cleanup treats "not found" from `colab stop` as already stopped.
- [x] Take the VM lock before the bootstrap and hold it until the run ends (see Session lifecycle defaults).
- [x] Bound `colab new`, the bootstrap and the syncs with a local `timeout` as well, so a hang before the suite cannot hold the VM open.
- [x] Sync working tree + `.git` to `/content/agent-skills-test-<slug>-<hash>` via `sync_worktree_to_remote`, adjust ownership to `colabrunner`, **`cd` into that directory** (`container.sh` reads `package-lock.json` relative to the current directory), run lockfile-hashed `npm ci --no-audit --no-fund` + requested scripts under `runuser -u colabrunner --` with `CI=true LANG=C.UTF-8 LC_ALL=C.UTF-8` and inner + outer `timeout`, and exit with the remote command's exact status.

**Dependencies**: Phase 1 and Phase 2.

---

### Phase 4: Offline Guard Tests, Mutation Proofs & Live Acceptance Runs

**Risk Level**: Medium

**Files**:
- `tests/test-colab-runner.test.js`

**Changes**:
- [x] Author `tests/test-colab-runner.test.js` with temporary `HOME` and stubbed `colab`, `ssh`, and `rsync` binaries on `PATH` (cleaned up via `t.after` to satisfy `tests/tmp-leak-ratchet.json`), covering: `--run 'x;y'` exit-2 rejection before any subprocess call, missing `colab` / missing `ed25519`-`ecdsa` key exit-2 refusals, `TEST_LOCAL=1` local execution without `colab`/`ssh`, `--colab-config` forwarding to `ProxyCommand` and `colab stop`, auto-created session `--stop` teardown on both exit 0 and exit 1, pre-existing session preservation unless `--stop` is passed, and linked-worktree `.git` sync parity.
- [x] Run mutation checks (remove `--run` regex guard, drop `exit "$STATUS"`, invert pre-existing session `--stop` guard) to verify each turns a named test in `tests/test-colab-runner.test.js` red, then restore.
- [x] The owner executes the live Colab acceptance runs and the agent records their transcripts (clean `ci:fast` pass, intentional red failure propagation, zero `zsh`/awk skip warnings, `id -u` non-root check, and 2-session parallel `--colab-config` run) and record full command transcripts for the QA report.

**Dependencies**: Phase 3.

---

### Phase 5: Package Script, Contributor Docs & Agent Guidance

**Risk Level**: Low

**Files**:
- `package.json`
- `docs/contributing/testing-colab.md`
- `docs/contributing/README.md`
- `docs/architecture/concepts/tech-stack.md`
- `AGENTS.md`
- `CHANGELOG.md`

**Changes**:
- [x] Add `"test:colab": "bash scripts/colab/run.sh"` to `package.json` *before* referencing `npm run test:colab` in documentation (`tests/executable-instructions.test.js` invariant).
- [x] Write `docs/contributing/testing-colab.md` (options table, `--keep` vs ephemeral lifecycle, parallel `--colab-config` sharding for agents/evals, compute-unit safety, what leaves the machine: the whole `.git`, including local branches that were never pushed, and untracked files git does not ignore; troubleshooting `HTTP 429` / auth / SSH keys) and link it from `docs/contributing/README.md` and `AGENTS.md`.
- [x] Add the Colab route (`colab` CLI, OpenSSH multiplexing, `rsync`) to "Infrastructure and CI" in `docs/architecture/concepts/tech-stack.md`.
- [x] Add `[Unreleased]` entry citing `(task 363)` in `CHANGELOG.md` and run `command npm run lint:shell`, `command npm run format:check`, `command npm test`, and `command npm run eval:all`.

**Dependencies**: Phase 4.

---

## 7. Files Summary

### Files to Create / Modify (Core Implementation)

1. ✅ `scripts/lib/sync-worktree.sh` — New shared git-aware working-tree and linked-worktree `.git` rsync helper extracted from `scripts/remote-test/run.sh`.
2. ✅ `scripts/remote-test/run.sh` — Source `scripts/lib/sync-worktree.sh` in place of the inline rsync block. The flags are unchanged; what it sends is not (section 5).
3. ✅ `scripts/colab/bootstrap.sh` — New idempotent Colab VM CI-parity toolchain and `colabrunner` user bootstrapper (shared with `task.364`).
4. ✅ `scripts/colab/colab-lib.sh` — New shared shell library for `colab` auth/session inspection, SSH key validation, base-10 validation, and multiplexed `ProxyCommand` options.
5. ✅ `scripts/colab/run.sh` — New headless Colab test/script runner implementing `npm run test:colab`.

### Files to Create / Modify (Tests)

6. ✅ `tests/test-colab-runner.test.js` — New hermetic offline guard test suite (auto-discovered by `'tests/*.test.js'` in `package.json:27`).

### Files to Modify (Dependencies & Scripts)

7. ✅ `package.json` — Add `"test:colab": "bash scripts/colab/run.sh"` script entry (no new npm dependencies).

### Files to Create / Modify (Documentation)

8. ✅ `docs/contributing/testing-colab.md` — New contributor and agent runbook for headless Colab test/eval execution.
9. ✅ `docs/contributing/README.md` — Link `testing-colab.md` under Contents.
10. ✅ `AGENTS.md` — Document `npm run test:colab` alongside `npm run test:remote` for off-LAN / cloud agent verification.
11. ✅ `docs/architecture/concepts/tech-stack.md` — List the Colab route under "Infrastructure and CI".
12. ✅ `CHANGELOG.md` — Record `task 363` under `[Unreleased]`.
13. ✅ `docs/contributing/testing-remote.md` — State the two changes to what `npm run test:remote` sends (section 5).

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit & Offline Contract Tests

**Scope**: All CLI parsing, validation, SSH key checks, session ownership teardown rules, `ProxyCommand` construction, `--colab-config` isolation, and worktree `.git` sync paths without network or live Colab credentials.

**Actions**:
- [x] Stub `colab`, `ssh`, and `rsync` in a per-test temp directory (`t.after` cleanup) recording every argv invocation and simulating exit codes `0`, `1`, `124`, and `255`.
- [x] Assert `--run 'x;y'`, `--run '-bad'`, `--timeout-min 0`, and `--timeout-min 08` / over-long digits are handled safely (invalid names/bounds exit `2` before invoking `colab` or `ssh`; leading-zero `08` parsed as decimal `8`, never octal error).
- [x] Assert missing `id_ed25519`/`id_ecdsa` (when only `id_rsa` exists) exits `2` naming `ssh-keygen -t ed25519`.
- [x] Assert auto-created session runs `colab stop -s <endpoint>` on both green (`0`) and red (`1`/`124`) runs, while `--keep` and pre-existing sessions skip `colab stop` unless `--stop` is passed.

**Command**: `CI=true command node --test tests/test-colab-runner.test.js tests/test-remote-runner.test.js`

**Target**: every `run.sh` argument and lifecycle guard named in the Actions above is held by a named test, and three fault-injection mutations (see Success Criteria, Code Quality) each turn one red. No coverage percentage is claimed; nothing measures one.
- [x] Assert two runs with different `--session` values record different `ControlPath=` values in the stubbed `ssh` argv, and a `--colab-config` path containing a space reaches the master's `ProxyCommand` intact.
- [x] Assert exactly one recorded `ssh` call carries a `colab` `ProxyCommand`, and every other `ssh` and `rsync -e` call carries `ProxyCommand=false`.
- [x] Assert `--identity KEY` appears as `-i KEY` on the master `ssh` call, not only inside its `ProxyCommand`.
- [x] Assert a `TERM` sent while the stubbed `colab new` is still running leads to a `colab stop` of the VM it made.
- [x] Assert a failing `colab whoami` exits `1` before `colab new`, with a `colab sessions` stub that exits `0`.
- [x] Assert two plain runs on one branch use different session names, two `--keep` runs use the same one, and `--rm` appears only for the plain run.
- [x] Assert a busy existing session exits `1` with no `rsync` call, and an attached session that is gone at connect time exits `1` and is stopped if the CLI recreated it.
- [x] Run the recorded remote suite command against a scratch tree with a stubbed `npm` and `runuser`, and assert `npm` runs with that tree as its current directory.
- [x] Run `bootstrap.sh` through `bash -s` with a stubbed `apt-get` that reads all of stdin, and assert the steps after it still run.

---

### Integration Tests (Live Colab Runtime)

**Scope**: End-to-end execution against a real Google Colab CPU runtime (recorded in the QA report's "Acceptance runs" section because GitHub Actions CI does not hold personal Colab OAuth credentials).

**Actions**:
- [x] Run `npm run test:colab` on a clean checkout and confirm exit `0`, zero local `node --test` processes on the laptop, and zero `zsh` or `awk`-variant skip warnings in output.
- [x] Run `npm run test:colab` against a deliberate failing assertion and confirm non-zero exit propagation AND automatic VM teardown (`colab sessions` no longer lists the run's session; it lists every session on the account, so an unrelated one may remain).
- [x] Run two concurrent invocations with distinct `--colab-config` files (`--run validate:all` and `--run eval:all`) and confirm zero state-file collision and clean teardown of both VMs.

---

### Performance Tests

**Scope**: Verify laptop load offload and `--keep` warm-run speedup.

**Metrics to Measure**:
- Laptop `uptime` load average before/after `npm run test:colab` (recorded observation in QA report, not a brittle wall-clock gate).
- Warm `--keep` `bootstrap.sh` stamp-hit overhead (`< 2s` remote bootstrap phase when stamp matches).

---

### Consumer & Regression Tests

**Scope**: Ensure `npm run test:remote` and repository-wide shell/secret/doc linters remain green.

**Commands**:
- `command npm run lint:shell`
- `command npm run lint:secrets`
- `command npm run ci:fast && command npm run eval:all`

---

## 9. Success Criteria

### Functional

- [x] `npm run test:colab` provisions an ephemeral CPU Colab session, bootstraps the CI-parity toolchain, runs `ci:fast` as non-root `colabrunner` (`uid != 0`) inside `/content/agent-skills-test-<slug>-<hash>`, stops the VM on completion, and exits `0`. Evidence recorded in the QA report ("Acceptance runs").
- [x] **Red runs stay red and still clean up:** With a deliberately broken test assertion, `npm run test:colab` exits non-zero with the test failure visible and releases the auto-created Colab session (`colab sessions` shows the session stopped). Evidence recorded in the QA report ("Acceptance runs").
- [x] **Full shell and awk variant parity:** Remote test output contains no `zsh` missing skip notice and runs both `awk` variants (`gawk`, `mawk`) plus strict `PyYAML` frontmatter validation. Evidence recorded in the QA report ("Acceptance runs").
- [x] **Argument & key guards:** `npm run test:colab -- --run 'x;y'` exits `2` before calling `colab` or `ssh`; an environment with only `id_rsa` (no `ed25519`/`ecdsa` and no `-i`) exits `2` with instructions; `TEST_LOCAL=1` runs locally without invoking `colab` or `ssh` (all held by `tests/test-colab-runner.test.js`).
- [x] **Parallel agent isolation:** Two concurrent `scripts/colab/run.sh` invocations given distinct `--colab-config` paths and `--session` names execute and tear down independently without clobbering session state (held by `tests/test-colab-runner.test.js` and recorded live in the QA report).
- [x] **Overlapping runs are safe:** two plain runs on one branch use different sessions, and a run on an existing session where a suite is running exits `1` before any sync (held by `tests/test-colab-runner.test.js`).
- [x] **No VM is left without an owner:** a signal during `colab new` still stops the session, only one `ssh` call can reach `colab`, and a session that expired is refused rather than silently recreated (held by `tests/test-colab-runner.test.js`).
- [x] **Existing LAN runner regression-free:** `tests/test-remote-runner.test.js` passes with every assertion unchanged after `scripts/lib/sync-worktree.sh` extraction. (Its fixture repository now also copies `scripts/lib`, because the runner sources a file from there. Wording approved by Lorien Gamaroff, 2026-12-11.)

### Performance

- [x] On a `--keep` session where `bootstrap-v1.stamp` and `node_modules/.lock-hash` already match, re-running `npm run test:colab -- --keep --run eval:all` skips both `apt-get`/binary downloads and `npm ci` (verified by printed `phase: bootstrap skipped` and `phase: npm ci skipped` markers recorded in the QA report).
- [x] Laptop `uptime` and process list during a live `npm run test:colab` run show only local `ssh`/`rsync`/`colab` transport processes and no local `node --test` workers (recorded in the QA report).

### Code Quality

- [x] `command npm run lint:shell` passes at `--severity=warning` over all new `scripts/colab/*.sh` and `scripts/lib/sync-worktree.sh` files, keeping total linted source shell files below the 200-file ceiling in `.github/workflows/shellcheck.yml`.
- [x] `command npm run format:check`, `command npm test`, `command npm run eval:all`, and `command npm run lint:secrets` all exit `0`.
- [x] All temp directories created in `tests/test-colab-runner.test.js` clean up deterministically with zero new entries required in `tests/tmp-leak-ratchet.json`.
- [x] Three fault-injection mutations (`--run` regex removal, lost exit status before teardown, and unconditional `colab stop` on pre-existing sessions) are each proven to turn a named test in `tests/test-colab-runner.test.js` red and documented in the QA report.

### Migration

- [x] `CHANGELOG.md` updated under `[Unreleased]` citing `(task 363)`.
- [x] `docs/contributing/testing-colab.md` authored and linked from `docs/contributing/README.md` and `AGENTS.md` (with every host-at-address literal backticked so `docs-link-check.yml` passes).
- [x] `scripts/colab/bootstrap.sh` exposes a clean standalone CLI interface (`bash scripts/colab/bootstrap.sh [--cache-dir PATH]`) ready for `task.364` to invoke directly without refactoring.

---

## 10. Risk Assessment

### High Risk Areas

**1. Orphaned Colab VMs Burning Compute Units After Crashes or Interrupts**
- **Risk**: If a test hangs, `ssh` drops (`exit 255`), or the user hits `Ctrl-C` and `colab stop` does not fire, an idle Colab VM continues burning compute units until Colab's backend idle reaper reclaims it.
- **Probability**: Medium
- **Impact**: Critical
- **Mitigation**: Mark the session as owned and install the single `EXIT` + `INT`/`TERM` trap **before** `colab new` is called; pass `--rm` on a throwaway session's master, so a runner killed outright still releases the VM once the connection closes; enforce both remote (`timeout -k 30s`) and local (`timeout --foreground -k 1m`) bounds on every step; and print active session status on abnormal exits.
- **Rollback**: Run `colab sessions`, then `colab stop -s <name>` for each leaked session (`colab stop -s <endpoint>` for one listed as `[?]`). Do not use `colab stop --all`: it walks only the local store, so it misses exactly the sessions that lost their local name or used another `--colab-config`, and it stops unrelated sessions such as a `task.364` workstation.

**2. Root (`uid=0`) Execution Breaking Permission-Denial Tests**
- **Risk**: `colab ssh` logs in as `root`. Running `npm test` as `uid=0` bypasses POSIX `0444`/`0555` write-refusal checks in suites like `lockctl`, `observation-log`, and `security-probe`, causing false failures on Colab that pass in CI.
- **Probability**: High (100% without privilege drop)
- **Impact**: Major
- **Mitigation**: `bootstrap.sh` creates `colabrunner` (`uid != 0`) and `run.sh` executes `npm ci` and `npm run` exclusively via `runuser -u colabrunner --`, verified by a live `id -u` assertion in Phase 0/4.
- **Rollback**: If `runuser` is unavailable on a future Colab base image, fall back to `su -s /bin/bash colabrunner -c ...` in `run.sh`.

### Medium Risk Areas

**1. Hitting Colab's 5-Session Concurrent SSH WebSocket Limit (`HTTP 429`)**
- **Risk**: Separate `ssh` calls for reachability, `bootstrap.sh`, two `rsync` passes (tree + `.git`), and test execution in rapid succession can hit `_MAX_SSH_SESSIONS = 5` if sockets linger.
- **Probability**: Medium
- **Impact**: Major
- **Mitigation**: One master per run (`ControlPath=/tmp/cm-colab-$$-<session hash>`, `ControlPersist=5m`) carries every `ssh` and `rsync` call over a single WebSocket; the other calls use `ProxyCommand=false` and cannot open a second one. `cleanup()` closes the master via `ssh -O exit`.
- **Rollback**: Pass `--force` to `colab ssh` recovery command documented in `testing-colab.md` to clear wedged server-side sshd sessions.

**2. Upstream Colab Ubuntu Base Image Package Drift**
- **Risk**: Google Colab periodically updates its base Ubuntu container, changing preinstalled `node`, `git`, or `jq` versions or apt repository responsiveness.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: `bootstrap.sh` checks actual binary versions (`node >= 22`, `jq >= 1.7`, `git >= 2.47`, `shellcheck == 0.11.0`) rather than assuming distribution defaults, and downloads pinned static tarballs for Node, `jq`, and `shellcheck`.
- **Rollback**: Pin fallback tarball URLs in `bootstrap.sh` environment overrides.

### Low Risk Areas

**1. OAuth Token Expiry During Long `npm run ci` Runs**
- **Risk**: `colab whoami` access tokens expire after ~60 minutes, though `colab` CLI auto-refreshes from the OS keyring refresh token when `colab stop` runs at teardown.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: Verify `colab whoami` succeeds during preflight (it always refreshes the token, and fails when it cannot; `colab sessions` can exit 0 without credentials) and log explicit cleanup instructions if `colab stop` fails at teardown.
- **Rollback**: Run `colab stop -s <session>` manually after re-authenticating.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- Extraction of `scripts/lib/sync-worktree.sh` regresses `npm run test:remote` on `ci@192.168.1.249`.
- `scripts/colab/run.sh` fails to release auto-created Colab VMs on error exits.

**Steps**:
1. List sessions with `colab sessions`, stop each leaked one with `colab stop -s <name or endpoint>` (not `--all`; see High Risk 1), and verify none of the runner's sessions remain.
2. Revert the merge commit on `develop` (`git revert -m 1 <merge-sha>`), restoring `scripts/remote-test/run.sh`, `package.json`, `AGENTS.md`, and `docs/contributing/README.md`.
3. Run `CI=true command node --test tests/test-remote-runner.test.js` and `command npm run lint:shell`.

**Verification**: `npm run ci:fast` and `tests/test-remote-runner.test.js` exit `0`, and `colab sessions` lists none of the runner's sessions.

---

### Partial Rollback (1-2 hours)

**When to Use**: `npm run test:colab` works, but `scripts/lib/sync-worktree.sh` exhibits an edge-case difference on `scripts/remote-test/run.sh`.

**Steps**:
1. Restore the inline rsync block in `scripts/remote-test/run.sh` from `git show origin/develop:scripts/remote-test/run.sh` while keeping `scripts/lib/sync-worktree.sh` used only by `scripts/colab/run.sh`.
2. Re-run `tests/test-remote-runner.test.js` and `tests/test-colab-runner.test.js`.

---

### Forward Fix (< 4 hours)

**When to Use**: A binary download URL or `apt` flag in `scripts/colab/bootstrap.sh` needs adjustment for a Colab image change, or a troubleshooting note is missing.

**Approach**: Patch `scripts/colab/bootstrap.sh`, bump `BOOTSTRAP_SCHEMA_VERSION` so `--keep` VMs invalidate stale stamp files automatically, and re-verify on a live CPU Colab session.

---

### Rollback Triggers

**Critical (Immediate Rollback)**:
- Leaked running Colab VMs after `npm run test:colab` exits without `--keep`.
- Any regression in `npm run test:remote` or CI workflows (`test.yml`, `shellcheck.yml`, `docs-link-check.yml`).

**Non-Critical (Forward Fix)**:
- Slow cold-start bootstrap (`> 45s`) tunable via mirror selection or tarball caching (extended in `task.364`).

---

## Implementation Summary

**Completion Date**: 2026-12-11

**What was built**: `npm run test:colab` creates a Colab CPU VM, installs the CI toolchain, sends the working tree and `.git`, runs root npm scripts as `colabrunner`, returns their exit status and stops the VM. The tree sync is now one helper, `scripts/lib/sync-worktree.sh`, used by this route and `test:remote`.

**Approach**:

- One OpenSSH master carries the `ProxyCommand`. Every other `ssh` and `rsync` call can only use its socket, so none of them can create a VM.
- The run marks the VM as its own before it calls `colab new`, so a signal during the create still stops it.
- A run stops its VM by endpoint, not by session name as first built, because another VM can take the name (changed in QA cycle 4).
- Any run that leaves a VM running says so and prints the stop command, also when it fails early.
- A "not found" answer from `colab stop` is not read as "already stopped", as Phase 3 first planned. The CLI also gives it when its list misses a running VM, so the run asks again and then prints the stop command (changed in QA cycle 7).
- The suite script reaches the VM over stdin, so no command line needs remote quoting.

**Testing Results**:

- `tests/test-colab-runner.test.js`: 62 tests, offline. `tests/test-remote-runner.test.js`: green, assertions unchanged.
- Four mutations of `run.sh` each turned a named test red: the three in Success Criteria, and one for the "still running" notice.
- `ci:fast` and `eval:all`: exit 0 on the LAN server and on Colab.
- Live Colab runs: green, deliberate red (uid 1001), two in parallel, and cold then warm `--keep`. Details: the implementation report, "Acceptance Runs".
- What the live runs cover: the four acceptance runs used the first version. Two more pairs of runs, on `be573dc61`, showed that a second run on a session in use sends and stops nothing. Colab closed the second connection before it reached the lock, so the lock itself was not shown. One plain run used the final scripts (commit `fefa1e4e9`, `--run validate:all`): exit 0, and the VM was stopped by its endpoint. The other paths that cycles 2 to 8 changed in `run.sh`, `colab-lib.sh` and `sync-worktree.sh`, such as a lost session, a replacement VM, the lock and an interrupt, were tested without Colab only.
- Warm bootstrap: the skip took 16 to 23 ms in five runs, against a target of 2 s. That is the script alone, in a container on the LAN server, not on a Colab VM. On Colab only the whole warm run was timed: 34 s.

**Deferred Work**:

- The default limit of 30 minutes is kept. `ci:fast` used about 23 of them on the 2-CPU VM, so raise it if the suite grows.
- Drive caching and IDE attach: `task.364`.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-11
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.363.qa.11.colab-headless-test-and-agent-offload.md](./task.363.qa.11.colab-headless-test-and-agent-offload.md)
- **Gate File**: [task.363.gate.11.colab-headless-test-and-agent-offload.yml](./task.363.gate.11.colab-headless-test-and-agent-offload.yml)

### Test Coverage Summary
- **Tests Executed**: `ci:fast` on the LAN server, 9804 tests, 9801 pass, 0 fail, 3 skipped
- **Phases Verified**: 6/6
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No finding from this cycle is open. A plain run on live Colab with the final scripts exited 0 and stopped its VM by endpoint (implementation report, "Acceptance Runs", run 5). The wording findings of gate 10 and PR review 2 are fixed. No script or test changed since gate 9.

## Deferred Work

- **T363-C9-1** (LOW) — carried to gate 9 `recommendations.future` (route 2b, cycle 9): a signal sent by process id, not to the run's process group, can still free the VM lock before the VM is stopped
- **T363-C9-2** (LOW) — carried to gate 9 `recommendations.future` (route 2b, cycle 9): a Ctrl-\ during the stop prints a false warning that the VM could not be stopped

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.363.qa.11.colab-headless-test-and-agent-offload.md`
**Gate File**: `task.363.gate.11.colab-headless-test-and-agent-offload.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Success Criteria:** all 17 met
✅ **Tests:** CI green on the reviewed commit, with `tests/test-colab-runner.test.js` run on every pull request
✅ **PR Review:** PR #1061, review 3 reads APPROVE
✅ **Documentation:** guide, contributing index, agent rules, LAN guide, tech stack page and changelog
✅ **Security Review:** checklist clean; 142 probe runs, 0 reproduced
⚠️ **Compliance Review:** not applicable

**Limits of the live evidence:** see "What the live runs cover" in the Implementation Summary.

**Task marked as ACCEPTED on:** 2026-12-11

**Detailed Verification Log:** see `task.363.dod.1.colab-headless-test-and-agent-offload.md`.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-10 | 1.0     | Initial draft | create-task |
| 2026-12-10 | 1.1     | Review 1 (8/10): per-run ControlPath replaces `%C` (collides across sessions), parallel-isolation test named, coverage claim dropped, user-run live acceptance stated, sync anchors corrected | review-task |
| 2026-12-10 |         | Status → ready-for-development | review-task |
| 2026-12-10 | 1.2     | Review 2 (6/10 before fixes): suite command runs from the synced tree, bootstrap made safe over stdin, VM owned before `colab new`, key passed to `ssh`, auth checked with `colab whoami`, one `ProxyCommand` per run, unique session names with a busy check, sibling guards listed, `colab stop --all` dropped from rollback | review-task |
| 2026-12-10 | 1.3     | Phase 0 probe run by the owner: Colab is Ubuntu 24.04 with 2 CPUs; PyYAML comes from pip instead of apt, test workers follow the CPU count, tools are checked as `colabrunner`; 30 and 75 minute limits kept | manual |
| 2026-12-11 |         | Implemented — 13 files, 35 tests | develop |
| 2026-12-11 |         | QA gate CONCERNS (80/100) — 5 medium, 2 low findings | qa-task |
| 2026-12-11 |         | QA findings fixed, 1 iteration; criterion 8 wording approved by the owner | qa-fix |
| 2026-12-11 |         | QA gate CONCERNS (80/100) — 3 medium, 2 low findings | qa-task |
| 2026-12-11 |         | QA findings fixed, 2 iterations | qa-fix |
| 2026-12-11 |         | QA gate CONCERNS (90/100) — 1 medium, 1 low finding | qa-task |
| 2026-12-11 |         | QA findings fixed, 3 iterations | qa-fix |
| 2026-12-11 |         | QA gate CONCERNS (80/100) — 2 medium, 1 low finding | qa-task |
| 2026-12-11 |         | QA findings fixed, 4 iterations | qa-fix |
| 2026-12-11 |  | QA gate CONCERNS (90/100) — 1 medium, 1 low finding | qa-task |
| 2026-12-11 |  | QA findings fixed, 5 iterations | qa-fix |
| 2026-12-11 |  | QA gate CONCERNS (90/100) — 1 medium, 2 low findings | qa-task |
| 2026-12-11 |  | QA findings fixed, 6 iterations | qa-fix |
| 2026-12-11 |  | QA gate CONCERNS (90/100) — 3 medium findings | qa-task |
| 2026-12-11 |  | QA findings fixed, 7 iterations | qa-fix |
| 2026-12-11 |  | QA gate CONCERNS (80/100) — 2 medium findings | qa-task |
| 2026-12-11 |  | QA findings fixed, 8 iterations | qa-fix |
| 2026-12-11 |  | QA gate PASS (100/100) — 2 low findings | qa-task |
| 2026-12-11 |  | PR review findings fixed, 9 iterations | qa-fix |
| 2026-12-11 |  | QA gate PASS (100/100) — 4 low findings | qa-task |
| 2026-12-11 |  | PR review 2 and gate 10 findings fixed, stop by endpoint shown on live Colab, 10 iterations | qa-fix |
| 2026-12-11 |  | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-11 | 1.4 | DoD passed — accepted (PR #1061) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 0: Live Colab VM Probe & Baseline Measurement
- [x] Probe live Colab CPU runtime versions and `runuser` support
- [x] Record baseline measurements for QA report (in the plan, Phase 0; copy them into the QA report)

### Phase 1: Extract Shared Worktree Sync Helper
- [x] Create `scripts/lib/sync-worktree.sh`
- [x] Wire `scripts/remote-test/run.sh` to shared helper and verify `tests/test-remote-runner.test.js`

### Phase 2: Idempotent CI-Parity Colab VM Bootstrapper
- [x] Implement `scripts/colab/bootstrap.sh` with version checks, `colabrunner` user, and stamp file

### Phase 3: Headless Runner, Multiplexed Transport & Lifecycle
- [x] Implement `scripts/colab/colab-lib.sh`
- [x] Implement `scripts/colab/run.sh` with `ControlMaster`, non-root execution, and teardown traps

### Phase 4: Offline Guard Tests, Mutation Proofs & Live Acceptance Runs
- [x] Implement `tests/test-colab-runner.test.js`
- [x] Verify 3 fault-injection mutations and run live Colab acceptance checks

### Phase 5: Package Script, Contributor Docs & Agent Guidance
- [x] Add `test:colab` to `package.json`
- [x] Write `docs/contributing/testing-colab.md` and update `docs/contributing/README.md`, `AGENTS.md`, and `CHANGELOG.md`

---

## References

- **Sibling Remote Runner**: `scripts/remote-test/run.sh`, `docs/tasks/task.295.test-remote-lan-server-route/task.295.test-remote-lan-server-route.md`
- **CI Toolchain Definitions**: `.github/workflows/test.yml`, `.github/workflows/shellcheck.yml`, `scripts/remote-test/Dockerfile`
- **Repository Traps**: `docs/contributing/traps.md` (`command` prefix, `.agents/skills` symlink, base-10 bash arithmetic, `ssh` remote argument splitting, backticked `user@host` literals)
- **Dependent Follow-up Task**: `task.364` (`docs/tasks/task.364.colab-remote-ssh-ide-workstation/task.364.colab-remote-ssh-ide-workstation.md`) — reuses `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh`

---

## Notes

### Important Reminders

- Always prefix `node`, `npm`, and `npx` invocations in scripts and tests with `command` (or resolve via `command -v` before passing to `timeout`), per `docs/contributing/traps.md`.
- Every `user@host` string in Markdown docs must remain inside backticks so `docs-link-check.yml` does not treat it as a broken `mailto:` link.
- Never place the remote checkout under `/tmp` or `/var/tmp`; `/content/agent-skills-test-<slug>-<hash>` is required so `observation-log.js` `ephemeralReason()` does not reject workspace tests.

### Future Improvements

- Optional Google Drive binary tarball cache (`/content/drive`) hook in `bootstrap.sh` is wired in `task.364` Phase 2 so persistent Remote-SSH workstations cold-boot in ~4 seconds.
- Optional OpenAI-compatible / `vLLM` driver under `evals/shared/drivers/` using `--gpu L4` or `--gpu A100` to benchmark skills against open-weight coding models.

---

**Status:** Accepted

**Next Steps**:
1. Merge [PR #1061](https://github.com/Gamaroff/agent-skills/pull/1061), on the owner's decision
2. `task.364` can then build on `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh`
