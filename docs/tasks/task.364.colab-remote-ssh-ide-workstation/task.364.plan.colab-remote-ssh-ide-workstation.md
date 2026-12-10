---
id: task.364.plan
title: "Implementation Plan: Remote IDE and agent workstation over colab ssh"
type: plan
task-ref: task.364.colab-remote-ssh-ide-workstation.md
---

# Implementation Plan: Remote IDE and agent workstation over colab ssh

> Requirements and success criteria: [task.364.colab-remote-ssh-ide-workstation.md](task.364.colab-remote-ssh-ide-workstation.md)

## Overview

Layer a managed OpenSSH `Host colab-dev` configuration (`ssh-config.sh`), a full-clone interactive workstation provisioner (`dev-up.sh`) with opt-in, stdin-only GitHub auth and opportunistic `/content/drive` caching, an in-VM test helper (`as-colabrunner.sh`), and a teardown guard that refuses on unsaved work or on any doubt (`dev-down.sh`) on top of `task.363`'s `scripts/colab/{bootstrap.sh,colab-lib.sh}`.

Snippets marked **Measured** were run locally on 2026-12-10 (review 1) with a script in place of `colab` and `sshd -i` in place of the VM. Nothing here has touched a live Colab VM yet.

## Phase-by-Phase Implementation Guide

### Phase 0: Prerequisite Check & Live Multiplexing Probe

1. Confirm `scripts/colab/bootstrap.sh`, `scripts/colab/colab-lib.sh` and `scripts/lib/sync-worktree.sh` exist; HALT naming `task.363` if any is missing. Then read the merged code: where it differs from the `task.363` documents, the code wins.
2. The owner runs this probe and the agent records the transcript for the QA report. The first call opens the master alone: `ControlMaster auto` does not serialise a cold start.
   ```bash
   colab new -s probe-364
   CTL="$HOME/.ssh/cm-agent-skills-probe364"
   OPTS=(-o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o "ControlPath=$CTL")
   ssh "${OPTS[@]}" -f -N -M -o ControlPersist=2m \
     -o "ProxyCommand=colab ssh --proxy-mode -s probe-364" root@colab-runtime
   for i in 1 2 3 4 5 6; do
     ssh "${OPTS[@]}" -o ControlMaster=no -o ProxyCommand=false root@colab-runtime "echo slot-$i" </dev/null &
   done; wait
   colab stop -s probe-364
   ssh -O exit -o "ControlPath=$CTL" root@colab-runtime 2>/dev/null || true
   ```

   **Measured:** six parallel calls with no master open six proxies (`ControlSocket … already exists, disabling multiplexing`), one over the limit. With the master already open, the same six use one.

---

### Phase 1: Fenced OpenSSH Config Classifier & Writer (`scripts/colab/ssh-config.sh`)

**Files to create:**
- `scripts/colab/ssh-config.sh`

**Exact block (always the first thing in the file):**

```sshconfig
# BEGIN agent-skills colab-dev
Host colab-dev
    HostName colab-runtime
    User root
    ProxyCommand sh -c '"/home/user/.local/bin/colab" status -s agent-skills >/dev/null 2>&1 || { echo "colab-dev: session agent-skills is not running; start it with npm run colab:up" >&2; exit 1; }; exec "/home/user/.local/bin/colab" ssh --proxy-mode -s agent-skills -i "/home/user/.ssh/id_ed25519"'
    IdentityFile "/home/user/.ssh/id_ed25519"
    IdentitiesOnly yes
    ForwardAgent no
    StrictHostKeyChecking no
    UserKnownHostsFile /dev/null
    LogLevel ERROR
    ControlMaster auto
    ControlPath ~/.ssh/cm-agent-skills-<hash8>
    ControlPersist 10m
    ServerAliveInterval 30
    ServerAliveCountMax 3
Match all
# END agent-skills colab-dev
```

- **Why the block goes first and ends in `Match all`:** OpenSSH uses the first value it finds for each option. **Measured** with `ssh -G`: appended below a `Host *` that sets `ForwardAgent yes` and a `ControlPath`, the managed `ForwardAgent no` and `ControlPath` are both ignored. Placed first without `Match all`, the user's own top-level options fall into `Host colab-dev` and stop applying to other hosts. Placed first with `Match all`, both work.
- **Why `ProxyCommand` checks `colab status` first:** `colab ssh --proxy-mode -s NAME` creates a new VM when `NAME` is missing (`_select_proxy_session` in `colab_cli/commands/ssh.py`). An IDE left open after `colab:down`, or after Colab reclaims the VM, reconnects by itself and would start an empty, billed VM. `colab status -s NAME` syncs with the server and exits `1` when the session is gone. **Measured:** bare command, session gone: one VM created. Guarded: `255`, none created. Guarded and live: the remote exit status comes back.
- **Why `sh -c '…'`:** `ssh` runs `exec <ProxyCommand>`, so a bare `a && b` replaces the shell at `a` and never reaches `b`. **Measured:** the bare form fails on a live session.
- **`ControlPath`:** `<hash8>` is the first 8 hex digits of `sha256sum` over the session name, a newline, and the absolute `--colab-config` path (empty when not given). Never `%C`: it hashes host, port and user, which are the same for every Colab session. **Measured:** two hosts for two sessions got one identical `%C` path. It sits in `~/.ssh` (mode `0700`), away from the per-run `/tmp/cm-colab-*` sockets of `test:colab`.
- **`--colab-config PATH`:** when given, both `colab` calls in the block become `"…/colab" --config "PATH" …`. Without it the proxy would look in the default session store and find nothing.
- **Quoting:** refuse (exit `2`) a `colab`, key or config path that contains `'`, `"`, `\`, `$`, a backtick, `%` or a newline. Spaces are fine (**Measured**).
- **Markers:** `# BEGIN agent-skills <host-alias>` and `# END agent-skills <host-alias>` (parameterized by `--host`, validated `^[A-Za-z0-9._-]+$` and `!= -*`; `--session` has the same rule).
- **Single parser (`inspect_ssh_config_file`):**
  1. For `--print`, `--check`, and `--apply`, validate the SSH key first via `colab-lib.sh` (`ed25519`/`ecdsa`; returns `invalid-identity` exit `2` if missing or `ssh-rsa`). `--remove` skips this, so a user can always remove a block even after deleting keys.
  2. Count `BEGIN` and `END` markers and verify `count(BEGIN) == count(END) <= 1` and `line(BEGIN) < line(END)`. Any violation returns `malformed-markers` (exit `2`).
  3. Strip the fenced range (if any) and scan the remaining `Host` lines (`awk 'tolower($1)=="host" { for (i=2;i<=NF;i++) print $i }'`). If `<host-alias>` appears outside the fence, return `unmanaged-host-conflict` (exit `2`). `--remove` does not refuse on this state: it removes the fenced block if there is one and leaves the user's stanza alone.
  4. If no fence exists → `absent` (exit `1` on `--check`). If the fence is the first thing in the file and equals `render_stanza` byte-for-byte → `configured` (exit `0`). Otherwise, including a fence that is not first → `outdated` (exit `1` on `--check`); `--apply` strips it and writes the new block at the top.
- **Atomic `0600` write (`--apply` / `--remove`):**
  ```bash
  # A dotfiles manager may have made the config a symlink: write its target, keep the link.
  [ -L "$CONFIG_FILE" ] && CONFIG_FILE=$(readlink -f "$CONFIG_FILE")
  cfg_dir=$(dirname "$CONFIG_FILE")
  mkdir -p -m 0700 "$cfg_dir"
  tmp=$(umask 077 && mktemp "$cfg_dir/.ssh-config.XXXXXX") || exit 1
  # write the block, then the user's own bytes unchanged, to "$tmp"
  mv -f "$tmp" "$CONFIG_FILE"
  ```
  Do not "fix" a missing trailing newline in the user's text. The block is above it, so `--remove` gives back the original bytes (**Measured**; with an appended block it does not).

---

### Phase 2: Workstation Extensions & Google Drive Hook (`scripts/colab/bootstrap.sh`)

**Files to modify:**
- `scripts/colab/bootstrap.sh`

**Files to create:**
- `scripts/colab/as-colabrunner.sh`

**Exact additions:**
1. Parse `--workstation`. `--cache-dir <path>` already exists from `task.363`. Keep its no-arg behaviour unchanged, and keep its stdin rules: `dev-up.sh` sends the script as `bash -s -- --workstation`, everything stays inside `main()`, every child that could read stdin gets `</dev/null`, nothing uses `BASH_SOURCE` and nothing is sourced.
2. **Stamps:** the base stamp (`bootstrap-v1.stamp`) covers the base tools only. Its "skipped" path must not `exit` before the extras when `--workstation` is set, or a VM that `test:colab --keep` prepared never gets `gh` or `tmux`. The extras have their own stamp, `/var/lib/agent-skills-colab/bootstrap-workstation-v1.stamp`.
3. **Tarball cache helper (`fetch_cached_or_download URL FILENAME SHA256`):**
   - `CACHE_DIR` is the `--cache-dir` value, else `/content/drive/MyDrive/.agent-skills-colab/cache` when `/content/drive/MyDrive` exists.
   - `FILENAME` always contains the version. `jq`'s release file is plain `jq-linux-amd64`, so store it as `jq-1.7.1-linux-amd64`; otherwise a version bump would install the old file.
   - On a cache hit, check the pinned SHA-256 first, then unpack with zero `curl` calls (`echo "cache-hit: $FILENAME"`). On a mismatch, delete the file and download: these archives are unpacked as root, and a Drive copy can be cut short.
   - On a cache miss: download to a temp file, check the SHA-256, copy into the cache under a temporary name, rename, and unpack.
4. **`--workstation` extras:**
   - Install `tmux` (`apt-get install -y --no-install-recommends tmux </dev/null`).
   - Install `gh` CLI (pinned `gh_2.67.0_linux_amd64.tar.gz` via the helper → `/usr/local/bin/gh`; the URL answered 200 on 2026-12-10).
   - When `/content/drive/MyDrive` exists, `mkdir -p /content/drive/MyDrive/.agent-skills-colab/observations` and write `export OBS_WORKSPACE=/content/drive/MyDrive/.agent-skills-colab/observations` to `/etc/profile.d/agent-skills-colab.sh`. `OBS_WORKSPACE` is the variable `resolve-observation-workspace.sh` reads. Only login shells read `/etc/profile.d`, so add one marked line at the top of `/root/.bashrc` that sources the file; IDE terminals are not login shells.
5. **`scripts/colab/as-colabrunner.sh [npm-script …]`** (run on the VM, from the checkout; default `ci:fast`). It tests a copy, because the checkout belongs to root: git refuses a repository owned by another user (`detected dubious ownership`), and the suites write inside the repository.
   1. Validate each script name like `test:colab --run` does, else exit `2`. Exit `2` when not running as root or when `colabrunner` is missing.
   2. `sync_worktree_to_remote "$(git rev-parse --show-toplevel)" /content/agent-skills-check` (`scripts/lib/sync-worktree.sh` from `task.363`; an `rsync` destination can be a local path). Uncommitted edits are included; ignored paths such as the `.agents/skills` link are not, as in CI.
   3. `chown -R colabrunner:colabrunner /content/agent-skills-check`, `cd` into it, then run `scripts/remote-test/container.sh` under `flock` and `runuser` with the same environment as `scripts/colab/run.sh`. Put that command in one function in `colab-lib.sh` and call it from both. The shared lock also stops it from overlapping with a `test:colab --session` run on the same VM.

---

### Phase 3: Workstation Provisioner (`scripts/colab/dev-up.sh`)

**Files to create:**
- `scripts/colab/dev-up.sh`

**Execution sequence:**
1. Validate flags (`--session`, `--host`, `--repo-url`, `--branch`, `--gpu`, `--high-mem`, `--gh-auth`, `--gh-token-stdin`, `--apply-ssh-config`, `--colab-config`, `--identity`). `--gh-auth` with `--gh-token-stdin` exits `2`; so does `--gh-auth` with an empty `GH_TOKEN`.
2. Check auth with `colab whoami` and resolve the SSH key, both through `colab-lib.sh` as `test:colab` does. `colab sessions` is not an auth check.
3. If `--apply-ssh-config` is passed, run `bash "$REPO_ROOT/scripts/colab/ssh-config.sh" --apply …` with the same `--host`, `--session`, `--identity` and `--colab-config`.
4. Look for the session with `colab status -s`. If it is absent, run `colab new -s "$SESSION" …` with a local `timeout`. A workstation is meant to stay up, so `dev-up.sh` never stops it. If any later step fails, or a signal arrives from `colab new` onwards, print that the VM may be running and the exact `colab stop -s <session>` command, and exit non-zero.
5. Clear a dead master: if the socket exists, run a 5-second `true` over it with `ControlMaster=no` and `ProxyCommand=false`, so the probe can never create a VM. If it fails, `ssh -O exit`, then remove that one socket file. Never remove sockets by glob.
6. Open the master once, with `task.363`'s master and client argument builders and this task's `ControlPath` (the builders take the socket path as an argument; add that if the merged code fixed it). Every later call is a client with `ProxyCommand=false`. The socket path is the one in the managed block, so an IDE joins this connection. This works whether or not `~/.ssh/config` was changed.
7. Run `bootstrap.sh --workstation` over stdin: `ssh … bash -s -- --workstation <scripts/colab/bootstrap.sh`.
8. Only with `--gh-auth` or `--gh-token-stdin`:
   ```bash
   printf '%s\n' "$TOKEN" | ssh "${CLIENT_OPTS[@]}" root@colab-runtime \
     'gh auth login --hostname github.com --git-protocol https --with-token && gh auth setup-git'
   ```
   Never put `$TOKEN` in the remote command string. If `GH_TOKEN` is set but neither flag was given, print one line saying the token was not sent and that the VM cannot push.
9. Clone or update `/content/agent-skills`:
   - Convert a local SSH origin (`git@github.com:Owner/Repo.git`) to `https://github.com/Owner/Repo.git`. Refuse (exit `2`) a repository URL that carries credentials (`https://user:token@…`), because it would be written to `.git/config`.
   - **First clone:** `git clone --no-single-branch "$HTTPS_REPO_URL" /content/agent-skills`, then check out `--branch` (if omitted: the current local branch if it exists on `origin`, else `develop`). If the local branch has commits that are not on `origin`, say that the VM does not have them.
   - **Existing checkout:** `git fetch --all --tags` only. Do not switch branch unless `--branch` was given, and then let `git checkout` refuse if it would overwrite edits. No `--prune`, no `pull`, no `reset`.
   - Forward local `git config user.name` and `user.email` on stdin, not in the command string.
   - Run `cd /content/agent-skills && command npm install --no-audit --no-fund </dev/null` (with `CI` **unset** so `prepare` links `.agents/skills` and sets `core.hooksPath .githooks`).
10. Print the connection summary: Remote-SSH host (or how to add it), `/content/agent-skills`, Drive status, whether GitHub push works, `bash scripts/colab/as-colabrunner.sh` for tests, and a reminder to run `npm run colab:down` when finished.

---

### Phase 4: Teardown Guard (`scripts/colab/dev-down.sh`) & Offline Tests

**Files to create:**
- `scripts/colab/dev-down.sh`
- `tests/test-colab-workstation.test.js`

**Audit script (sent over SSH stdin: `bash -s -- /content/agent-skills`).** **Measured** against 20 real repositories; each gave the expected exit code.

```bash
# Exit 0: nothing to lose. 3: unsaved work found. 4: could not tell.
main() {
  local repo="$1" found=0 wt out line heads=() trees=()
  [ -e "$repo" ] || return 0
  [ -n "$(ls -A "$repo")" ] || return 0
  out=$(git -C "$repo" worktree list --porcelain) || return 4
  while IFS= read -r line; do
    case "$line" in
      "worktree "*) trees+=("${line#worktree }") ;;
      "HEAD "*) heads+=("${line#HEAD }") ;;
    esac
  done <<<"$out"
  [ "${#trees[@]}" -gt 0 ] && [ "${#heads[@]}" -gt 0 ] || return 4
  report() { [ -z "$2" ] || { found=1; printf '%s:\n%s\n' "$1" "$2" >&2; }; }
  for wt in "${trees[@]}"; do
    [ -d "$wt" ] || continue
    out=$(git -C "$wt" status --porcelain --untracked-files=no) || return 4
    report "modified in $wt" "$out"
    out=$(git -C "$wt" ls-files --others --exclude-standard) || return 4
    report "untracked in $wt" "$out"
  done
  out=$(git -C "$repo" log --oneline --branches "${heads[@]}" --not --remotes --) || return 4
  report "commits not on origin" "$out"
  out=$(git -C "$repo" stash list) || return 4
  report "stashes" "$out"
  [ "$found" -eq 0 ] || return 3
}
main "$@"; exit $?
```

- **Why not the first draft's version:** it looked only at the main checkout and its branches, and it ignored git errors. **Measured**, it exited `0` ("clean") on a commit made on a detached `HEAD`, on edits and new files in a linked worktree under the ignored `.worktrees/`, on a damaged `.git`, and on a repository git refused to read.
- **Steps in `dev-down.sh`:**
  1. `colab status -s "$SESSION"`. If the session is absent, say so, close and remove this session's local socket, and exit `0`. Never open an `ssh` connection that could create one.
  2. Unless `--force` is set, run the audit. `0` → continue. `3` → print the report and how to save the work, exit `3`. Anything else (`4`, `255`, a timeout) → say that the audit could not finish and the VM was left running, exit `1`. Only `--force` skips this.
  3. `colab "${COLAB_GLOBAL_ARGS[@]}" stop -s "$SESSION"`. "Not found" counts as stopped. On any other failure exit `1` and name the command to run.
  4. `ssh -O exit` on this session's socket, ignoring errors, then remove that one file.
- `--force` prints that it skipped the audit.
- **Not covered, and said in the docs:** ignored files (such as `.env` and `.claude/state/`), files outside `/content/agent-skills`, commits reachable only from a local tag, and the case where Colab itself reclaims the VM.

**Offline Test Suite (`tests/test-colab-workstation.test.js`):**
- Uses real temporary git repos to run the audit block and `ssh-config.sh` directly, plus stubbed `colab` and `ssh` executables for transport/lifecycle assertions. Every temp directory is removed in `t.after`. Use `spawnBudget` for spawn timeouts, as `tests/test-remote-runner.test.js` does.
  1. `ssh-config.sh`: all 6 classifier states, `--apply` / `--check` / `--remove` round trip (including a config with no trailing newline and a symlinked config), and `0600` mode.
  2. `ssh-config.sh`, effective values: run the real `ssh -G -F <file> colab-dev` on a config whose `Host *` sets `ForwardAgent yes` and a `ControlPath`; assert `forwardagent no` and the managed socket. Run it for another host and assert that the user's values are unchanged.
  3. `ssh-config.sh`, two aliases for two sessions give different `controlpath` values, and so do two `--colab-config` paths.
  4. The managed `ProxyCommand` run by the real `ssh -F` with a stub `colab`: `status` failing → `ssh` fails and the stub never sees `ssh --proxy-mode`; `status` passing → it does. Use a path with a space.
  5. `dev-up.sh`: with `--gh-auth`, `GH_TOKEN=test-placeholder-token` arrives on `ssh` stdin and never in argv; without a flag it is not sent at all; `git@github.com:Owner/Repo.git` normalizes to `https://github.com/Owner/Repo.git`; a URL with credentials exits `2`.
  6. `dev-up.sh`: only the master `ssh` call has a `ProxyCommand` that names `colab`; an existing checkout gets no `checkout`, `--prune` or `reset`; a failure after `colab new` prints the stop command.
  7. `bootstrap.sh`: with the base stamp valid, `--workstation` still installs the extras. With pre-seeded archives and a `curl` stub that fails if called, the cache-hit path makes no network calls; an archive with the wrong checksum is downloaded again.
  8. `as-colabrunner.sh`: the stubbed suite command runs in `/content/agent-skills-check` (path overridden for the test) and the source checkout keeps its owner.
  9. `dev-down.sh`, one case each, `colab stop` NOT called:
     - Exit `3`: modified; staged only; untracked; unpushed commit on a branch; stash; commit on a detached `HEAD`; modified file in a linked worktree under ignored `.worktrees/`.
     - Exit `1`: damaged `.git`; `ssh` exits `255`.
  10. `dev-down.sh`, `colab stop` called and exit `0`: clean; only an ignored file present; pushed branch; never cloned; unsaved work with `--force`.
  11. `dev-down.sh` with the session absent: exit `0`, and no `ssh` call.

---

### Phase 5: Package Scripts, Docs & Final Checks

1. Add `"colab:ssh-config"`, `"colab:up"`, and `"colab:down"` to `package.json`.
2. Author `docs/contributing/colab-remote-dev.md` and link from `docs/contributing/README.md` and `AGENTS.md`. Extend the Colab entry `task.363` adds to `docs/architecture/concepts/tech-stack.md` with `gh` and `tmux`.
3. Add `[Unreleased]` entry citing `(task 364)` in `CHANGELOG.md`.
4. Run `command npm run lint:shell`, `command npm run lint:secrets`, `command npm run format:check`, `command npm test`, and `command npm run eval:all`.

## Key Patterns and References

- Follow `create-task` § 3.5 obs #29 (self-rewriting writer idempotence), obs #134 (single-parser classifier/writer parity), and obs #154 (independent per-layer test + mutation proof for each of `dev-down.sh`'s checks).
- Follow `docs/contributing/traps.md`: `command` prefix on `node`/`npm`/`npx`, zsh-safe array flags, base-10 arithmetic, backticked `user@host` literals, and zero `ghp_`-shaped sample tokens (`lint:secrets`).

## Testing Approach

- **Offline hermetic suite (`tests/test-colab-workstation.test.js`)**: runs in every CI and local `npm test` pass with zero network calls.
- **Fault-injection mutations**: the six listed in the task's Code Quality criteria, each turning its own test red; record all six in the QA report.
- **Live Remote-SSH acceptance verification**: the owner runs it against a CPU Colab session, and the agent records the output in `task.364.qa.1.colab-remote-ssh-ide-workstation.md` ("Acceptance runs").
