---
id: task.364.plan
title: "Implementation Plan: Remote IDE and agent workstation over colab ssh"
type: plan
task-ref: task.364.colab-remote-ssh-ide-workstation.md
---

# Implementation Plan: Remote IDE and agent workstation over colab ssh

> Requirements and success criteria: [task.364.colab-remote-ssh-ide-workstation.md](task.364.colab-remote-ssh-ide-workstation.md)

## Overview

Layer a managed OpenSSH `Host colab-dev` configuration (`ssh-config.sh`), a full-clone interactive workstation provisioner (`dev-up.sh`) with stdin-scoped `GH_TOKEN` auth and opportunistic `/content/drive` caching, and a 4-vector data-loss teardown guard (`dev-down.sh`) on top of `task.363`'s `scripts/colab/{bootstrap.sh,colab-lib.sh}`.

## Phase-by-Phase Implementation Guide

### Phase 0: Prerequisite Check & Live Multiplexing Probe

1. Confirm `scripts/colab/bootstrap.sh` and `scripts/colab/colab-lib.sh` exist (`[ -f scripts/colab/bootstrap.sh ] && [ -f scripts/colab/colab-lib.sh ]`); HALT if `task.363` has not merged.
2. Verify 6-way multiplexed SSH concurrency on a live Colab session and save transcript for the QA report:
   ```bash
   colab new -s probe-364
   # Verify 6 concurrent ssh calls over one ControlMaster socket hit 0 HTTP 429 errors
   seq 1 6 | xargs -P6 -I{} ssh -o "ProxyCommand=colab ssh --proxy-mode -s probe-364" \
     -o ControlMaster=auto -o ControlPath=/tmp/cm-probe364-%C -o ControlPersist=2m \
     -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null root@colab-runtime 'echo slot-{}'
   ssh -O exit -o ControlPath=/tmp/cm-probe364-%C root@colab-runtime 2>/dev/null || true
   colab stop -s probe-364
   ```

---

### Phase 1: Fenced OpenSSH Config Classifier & Writer (`scripts/colab/ssh-config.sh`)

**Files to create:**
- `scripts/colab/ssh-config.sh`

**Exact block format & shared classifier/writer mechanics:**

```sshconfig
# BEGIN agent-skills colab-dev
Host colab-dev
    HostName colab-runtime
    User root
    ProxyCommand "/home/user/.local/bin/colab" ssh --proxy-mode -s agent-skills -i "/home/user/.ssh/id_ed25519"
    IdentityFile "/home/user/.ssh/id_ed25519"
    IdentitiesOnly yes
    ForwardAgent no
    StrictHostKeyChecking no
    UserKnownHostsFile /dev/null
    LogLevel ERROR
    ControlMaster auto
    ControlPath /tmp/cm-colab-%C
    ControlPersist 10m
    ServerAliveInterval 30
    ServerAliveCountMax 3
# END agent-skills colab-dev
```

- **Markers:** `# BEGIN agent-skills <host-alias>` and `# END agent-skills <host-alias>` (parameterized by `--host`, validated `^[A-Za-z0-9._-]+$` and `!= -*`).
- **Single parser (`inspect_ssh_config_file`):**
  1. For `--print`, `--check`, and `--apply`, validate SSH key first via `colab-lib.sh` (`ed25519`/`ecdsa`; returns `invalid-identity` exit `2` if missing or `ssh-rsa`). Note: `--remove` skips identity validation so a user can always remove a block even after deleting keys.
  2. Count `BEGIN` and `END` markers and verify `count(BEGIN) == count(END) <= 1` and `line(BEGIN) < line(END)`. Any violation returns `malformed-markers` (exit `2`).
  3. Strip the fenced range (if any) and scan remaining active `Host` declarations (`awk 'tolower($1)=="host" { for (i=2;i<=NF;i++) print $i }'`). If `<host-alias>` appears outside the fence, return `unmanaged-host-conflict` (exit `2`).
  4. If no fence exists → `absent` (exit `1` on `--check`). If fence content equals `render_stanza` byte-for-byte → `configured` (exit `0`). Otherwise → `outdated` (exit `1` on `--check`).
- **Atomic `0600` write (`--apply` / `--remove`):**
  ```bash
  cfg_dir=$(dirname "$CONFIG_FILE")
  mkdir -p -m 0700 "$cfg_dir"
  tmp=$(umask 077 && mktemp "$cfg_dir/.ssh-config.XXXXXX") || exit 1
  chmod 0600 "$tmp"
  # write updated contents to "$tmp", ensuring single trailing newline
  mv -f "$tmp" "$CONFIG_FILE"
  ```

---

### Phase 2: Workstation Extensions & Google Drive Hook (`scripts/colab/bootstrap.sh`)

**Files to modify:**
- `scripts/colab/bootstrap.sh`

**Exact additions:**
1. Parse `--workstation` and `--cache-dir <path>` flags while preserving 100% backward compatibility with `task.363`'s no-arg invocation (separate stamp `/var/lib/agent-skills-colab/bootstrap-workstation-v1.stamp` when `--workstation` is active).
2. **Tarball cache helper (`fetch_cached_or_download URL FILENAME`):**
   - If `$CACHE_DIR` is set and writable (or `/content/drive/MyDrive` exists, setting default `CACHE_DIR="/content/drive/MyDrive/.agent-skills-colab/cache"`), check `[ -s "$CACHE_DIR/$FILENAME" ]`.
   - On cache hit: unpack directly from `$CACHE_DIR/$FILENAME` with zero `curl` calls (`echo "cache-hit: $FILENAME"`).
   - On cache miss: download to a temp file, atomically copy into `$CACHE_DIR/$FILENAME` (when writable), and unpack.
3. **`--workstation` extras:**
   - Install `tmux` (`apt-get install -y --no-install-recommends tmux`).
   - Install `gh` CLI (`>= 2.50`, pinned `gh_2.67.0_linux_amd64.tar.gz` via `fetch_cached_or_download` → `/usr/local/bin/gh`).
   - Install `/usr/local/bin/as-colabrunner` (`chmod 0755`):
     ```bash
     #!/usr/bin/env bash
     exec runuser -u colabrunner -- env HOME=/home/colabrunner LANG=C.UTF-8 LC_ALL=C.UTF-8 "$@"
     ```
   - When `/content/drive/MyDrive` exists, `mkdir -p /content/drive/MyDrive/.agent-skills-colab/observations` and record its path in `/etc/profile.d/agent-skills-colab.sh` so shells and agents inside the VM have a non-ephemeral anchor available.

---

### Phase 3: Workstation Provisioner (`scripts/colab/dev-up.sh`)

**Files to create:**
- `scripts/colab/dev-up.sh`

**Execution sequence:**
1. Validate flags (`--session`, `--host`, `--repo-url`, `--branch`, `--gpu`, `--high-mem`, `--gh-token-stdin`, `--apply-ssh-config`, `--colab-config`, `--identity`).
2. If `--apply-ssh-config` is passed, run `bash "$REPO_ROOT/scripts/colab/ssh-config.sh" --apply ...`.
3. Clear any dead local `ControlMaster` socket first: run a 5-second `ssh ... true` probe if a socket exists; if it exits non-zero, `ssh -O exit` and remove the stale socket before connecting.
4. Ensure Colab session `<session>` exists (`colab new -s "$SESSION" ...` if absent).
5. Run `bootstrap.sh --workstation` on the remote VM.
6. If `GH_TOKEN` is non-empty (or read from stdin via `--gh-token-stdin`):
   ```bash
   printf '%s\n' "$TOKEN" | ssh "${SSH_OPTS[@]}" root@colab-runtime \
     'gh auth login --hostname github.com --git-protocol https --with-token && gh auth setup-git'
   ```
   (Never pass `$TOKEN` in the remote command string!)
7. Clone or update `/content/agent-skills`:
   - Convert local SSH origin (`git@github.com:Owner/Repo.git`) to `https://github.com/Owner/Repo.git` by default so remote HTTPS `gh` credential helper works without SSH private keys on the VM.
   - If `/content/agent-skills/.git` is absent: `git clone --no-single-branch "$HTTPS_REPO_URL" /content/agent-skills`.
   - Else: `git -C /content/agent-skills fetch --all --tags --prune`.
   - Check out requested `--branch` (if omitted, current local branch if it exists on `origin`, else `develop`).
   - Forward local `git config user.name` and `git config user.email` (passed safely via env/stdin or single-token base64, never unescaped shell expansion).
   - Run `cd /content/agent-skills && command npm install --no-audit --no-fund` (with `CI` **unset** so `prepare` links `.agents/skills` and sets `core.hooksPath .githooks`).
8. Print connection summary (`Remote-SSH host`, `/content/agent-skills`, Drive persistence status, `as-colabrunner npm test`, and reminder to run `npm run colab:down` when finished).

---

### Phase 4: Fail-Closed Teardown Guard (`scripts/colab/dev-down.sh`) & Offline Tests

**Files to create:**
- `scripts/colab/dev-down.sh`
- `tests/test-colab-workstation.test.js`

**4-Way Audit Script in `scripts/colab/dev-down.sh` (sent over SSH stdin to `bash -s`):**

```bash
if [ -d /content/agent-skills/.git ]; then
  cd /content/agent-skills || exit 1
  MODIFIED=$( { git diff --name-only; git diff --cached --name-only; } | sort -u )
  UNTRACKED=$(git ls-files --others --exclude-standard)
  STASHES=$(git stash list)
  UNPUSHED=""
  while IFS= read -r br; do
    [ -n "$br" ] || continue
    ahead=$(git log --oneline "$br" --not --remotes 2>/dev/null)
    if [ -n "$ahead" ]; then
      UNPUSHED+="${br}:"$'\n'"${ahead}"$'\n'
    fi
  done < <(git for-each-ref --format='%(refname:short)' refs/heads/)

  if [ -n "$MODIFIED" ] || [ -n "$UNTRACKED" ] || [ -n "$STASHES" ] || [ -n "$UNPUSHED" ]; then
    # Print clear categorized report to stderr and exit 3
    exit 3
  fi
fi
exit 0
```

- When `--force` is **not** passed and the remote audit exits `3`: `dev-down.sh` prints actionable recovery instructions (`ssh colab-dev 'cd /content/agent-skills && git status'`, push/commit, or re-run with `--force` to discard) and exits `3` **without** invoking `colab stop`.
- When audit exits `0` (clean or `/content/agent-skills` absent) or `--force` is set: `dev-down.sh` closes any active `ControlMaster` socket (`ssh -O exit ... 2>/dev/null || true`) and invokes `colab "${COLAB_GLOBAL_ARGS[@]}" stop -s "$SESSION"`.

**Offline Test Suite (`tests/test-colab-workstation.test.js`):**
- Uses real temporary git repos on disk to execute the remote audit shell block and `ssh-config.sh` directly, plus stubbed `colab` and `ssh` executables for transport/lifecycle assertions:
  1. `ssh-config.sh`: all 6 classifier states + `--apply` / `--check` / `--remove` round-trip idempotence + `0600` file mode check + `ForwardAgent no` presence.
  2. `dev-up.sh`: token passed via `GH_TOKEN=test-placeholder-token` arrives on `ssh` stdin, never in `ssh` argv, and `git@github.com:Owner/Repo.git` normalizes to `https://github.com/Owner/Repo.git`.
  3. `dev-down.sh` 4 independent defence tests:
     - Case A (only modified tracked file) → exit `3`, `colab stop` NOT called.
     - Case B (only untracked non-ignored file; ignored file present) → exit `3`, `colab stop` NOT called; verify a repo with *only* a gitignored file exits `0` and DOES call `colab stop`!
     - Case C (clean tree, 1 local commit ahead of `origin/develop`) → exit `3`, `colab stop` NOT called.
     - Case D (clean tree, pushed branch, 1 `git stash` entry) → exit `3`, `colab stop` NOT called.
     - Case E (any dirty state + `--force`) → exits `0`, `colab stop` IS called.
  4. `bootstrap.sh --workstation --cache-dir`: with pre-seeded tarballs in `--cache-dir` and a stub `curl` that fails if called, verify cache-hit path performs zero network calls.

---

### Phase 5: Package Scripts, Docs & Final Checks

1. Add `"colab:ssh-config"`, `"colab:up"`, and `"colab:down"` to `package.json`.
2. Author `docs/contributing/colab-remote-dev.md` and link from `docs/contributing/README.md` and `AGENTS.md`.
3. Add `[Unreleased]` entry citing `(task 364)` in `CHANGELOG.md`.
4. Run `command npm run lint:shell`, `command npm run lint:secrets`, `command npm run format:check`, `command npm test`, and `command npm run eval:all`.

## Key Patterns and References

- Follow `create-task` § 3.5 obs #29 (self-rewriting writer idempotence), obs #134 (single-parser classifier/writer parity), and obs #154 (independent per-layer test + mutation proof for each of `dev-down.sh`'s 4 git loss checks).
- Follow `docs/contributing/traps.md`: `command` prefix on `node`/`npm`/`npx`, zsh-safe array flags, base-10 arithmetic, backticked `user@host` literals, and zero `ghp_`-shaped sample tokens (`lint:secrets`).

## Testing Approach

- **Offline hermetic suite (`tests/test-colab-workstation.test.js`)**: runs in every CI and local `npm test` pass with zero network calls.
- **Fault-injection mutations**: comment out each of `MODIFIED`, `UNTRACKED`, `UNPUSHED`, and `STASHES` in `dev-down.sh` one by one and confirm its dedicated test turns red; record all 4 in the QA report.
- **Live Remote-SSH acceptance verification**: run end-to-end against a CPU Colab session and record command outputs in `task.364.qa.1.colab-remote-ssh-ide-workstation.md` ("Acceptance runs").
