---
id: task.363.plan
title: "Implementation Plan: Headless Colab CLI test and agent offload route (test:colab)"
type: plan
task-ref: task.363.colab-headless-test-and-agent-offload.md
---

# Implementation Plan: Headless Colab CLI test and agent offload route (test:colab)

> Requirements and success criteria: [task.363.colab-headless-test-and-agent-offload.md](task.363.colab-headless-test-and-agent-offload.md)

## Overview

Build `npm run test:colab` as a sibling to `scripts/remote-test/` by extracting the proven git-aware worktree rsync helper once into `scripts/lib/sync-worktree.sh`, adding an idempotent non-root CI-parity bootstrapper (`scripts/colab/bootstrap.sh`), and driving execution over a single OpenSSH `ControlMaster` socket bridged through `colab ssh --proxy-mode`.

## Phase-by-Phase Implementation Guide

### Phase 0: Live Colab VM Probe & Baseline Measurement

Run one short-lived probe session before coding binary URLs or apt lines:

```bash
colab new -s probe-363
colab ssh -s probe-363 -- 'uname -m; cat /etc/os-release | head -n 4; id; for t in node npm git jq zsh gawk mawk shellcheck rsync runuser python3; do printf "%-12s " "$t:"; command -v "$t" && "$t" --version 2>&1 | head -n 1 || echo MISSING; done; python3 -c "import yaml; print(\"pyyaml:\", yaml.__version__)" 2>&1'
colab stop -s probe-363
```

Record the output verbatim for the QA report ("Acceptance runs") and verify `uname -m` (`x86_64`) and `runuser -u` availability.

**Results (run by the owner on 2026-12-10, CPU session; copy into the QA report):**

```text
x86_64
PRETTY_NAME="Ubuntu 24.04.5 LTS"
uid=0(root) gid=0(root) groups=0(root)
nproc: 2
Mem: 12Gi total, 11Gi available; Swap: 0B
node:        v22.23.5
npm:         11.21.3
git:         git version 2.43.0
jq:          jq-1.7
zsh:         MISSING
gawk:        MISSING
mawk:        mawk 1.3.4 20240123
shellcheck:  MISSING
rsync:       rsync  version 3.2.8  protocol version 31
runuser:     runuser from util-linux 2.39.3
python3:     Python 3.13.18
pyyaml:      6.0.4
runuser -u nobody -- id: uid=65534(nobody) gid=65534(nogroup)
add-apt-repository -y ppa:git-core/ppa: added; git candidate 1:2.56.1-0ppa1~ubuntu24.04.1
.git upload (173 MB, tar over colab ssh): real 0m51.110s
```

What they change:

- **To install:** `git` (from the PPA), `zsh`, `gawk`, `shellcheck`. Node, `jq`, `mawk`, `rsync` and PyYAML already meet the requirement; leave them alone.
- **PyYAML:** `python3` is 3.13, not Ubuntu 24.04's own 3.12, so `apt-get install python3-yaml` would install it for the wrong interpreter. If the import fails, use `python3 -m pip install pyyaml`, as CI does.
- **Two CPUs:** set `TEST_CONCURRENCY` to `nproc`, at most 4. The suite's default of 4 workers on 2 CPUs risks false timeouts.
- **Time limits:** keep 30 and 75 minutes. The same suite took 7 min 11 s on CI on 2026-12-10. Twice that for fewer CPUs, plus the upload and the installs, is an estimate of about 20 minutes. The first live run confirms or corrects it.
- **`apt-get update`** prints a warning about an unrelated R repository. Judge it by exit status, not by output.
- **Not checked:** whether `node` and PyYAML are reachable for a non-root user. The probe ran as root, so `bootstrap.sh` has to assert it.

---

### Phase 1: Extract Shared Worktree Sync Helper (`scripts/lib/sync-worktree.sh`)

**Files to create/modify:**
- `scripts/lib/sync-worktree.sh` — sourced helper (no `set -e`, no top-level `exit`, matching `scripts/remote-test/server-lib.sh:2-4` convention).
- `scripts/remote-test/run.sh` — replace lines `303-364` with a call to `sync_worktree_to_remote`.

**Exact signature and mechanics (`scripts/lib/sync-worktree.sh`):**

```bash
#!/usr/bin/env bash
# sync-worktree.sh — sourced by remote-test/run.sh and colab/run.sh.
# No `set -e` and no top-level `exit`.
#
# sync_worktree_to_remote REPO_ROOT REMOTE_DEST [RSYNC_SSH_CMD]
#   REPO_ROOT:   local git working tree or linked worktree root
#   REMOTE_DEST: rsync destination spec, e.g. "ci@host:agent-skills-test-foo"
#                or "root@colab-runtime:/content/agent-skills-test-foo"
#   RSYNC_SSH_CMD (optional): passed to `rsync -e "$RSYNC_SSH_CMD"` when non-empty.
sync_worktree_to_remote() {
  local repo_root="$1" remote_dest="$2" rsh="${3:-}"
  local excludes rc=0
  local -a rsh_args=()
  [ -n "$rsh" ] && rsh_args=(-e "$rsh")

  excludes=$(mktemp) || return 1
  git -C "$repo_root" ls-files -z --others --ignored --exclude-standard --directory \
    | tr '\0' '\n' | sed 's#^#/#' >"$excludes"

  rsync -a --delete "${rsh_args[@]}" --exclude-from="$excludes" \
    --exclude=/.git --exclude=/.env --exclude=/.secrets/ --exclude=node_modules/ \
    "$repo_root/" "$remote_dest/" || { rm -f "$excludes"; echo "✗ rsync of the working tree failed" >&2; return 1; }
  rm -f "$excludes"

  if [ -d "$repo_root/.git" ]; then
    rsync -a --delete "${rsh_args[@]}" "$repo_root/.git/" "$remote_dest/.git/" \
      || { echo "✗ rsync of .git failed" >&2; return 1; }
  elif [ -f "$repo_root/.git" ]; then
    # Preserve exact linked-worktree common-dir + HEAD/index overlay from scripts/remote-test/run.sh:328-361
    ...
  fi
  return "$rc"
}
```

Note the zsh-safe array `rsh_args=()` pattern (`docs/contributing/traps.md:239-244`) — never `${rsh:+-e "$rsh"}`.

---

### Phase 2: Idempotent CI-Parity Colab VM Bootstrapper (`scripts/colab/bootstrap.sh`)

**Files to create:**
- `scripts/colab/bootstrap.sh`

**Key design details:**
0. The script arrives on stdin (`bash -s`), so a child that reads stdin swallows the lines bash has not read yet, and `BASH_SOURCE` is unset. Put the whole body in `main() { …; }` with `main "$@"` as the last line, give `apt-get`, `add-apt-repository` and similar children `</dev/null`, and source nothing. Arguments go after `--`: `bash -s -- --cache-dir PATH`.
1. Accept optional `--cache-dir <dir>` (unused until mounted or supplied by `task.364`, defaulting to `/var/cache/agent-skills-colab`) so `task.364` can point it at `/content/drive/MyDrive/.agent-skills-colab/cache` without breaking the interface.
2. Compute `STAMP_FILE="/var/lib/agent-skills-colab/bootstrap-v${BOOTSTRAP_SCHEMA_VERSION}.stamp"` (version `1`). When `$STAMP_FILE` exists AND `id -u colabrunner >/dev/null 2>&1` AND fast `command -v` checks pass (`node`, `jq`, `git`, `zsh`, `gawk`, `mawk`, `shellcheck`), print `phase: bootstrap skipped (stamp valid)` and exit `0`.
3. Version checks & remediation (when stamp is absent):
   - `apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates curl xz-utils gawk mawk zsh rsync`
   - **PyYAML:** `python3 -c 'import yaml'`, run as `colabrunner`; if it fails, `python3 -m pip install pyyaml </dev/null`. Not `python3-yaml` from apt (see the Phase 0 results).
   - **Git `>= 2.47`:** Parse `git --version` major/minor with base-10 `$((10#$maj))` / `$((10#$min))`. If `< 2.47`, add `ppa:git-core/ppa` (`add-apt-repository -y ppa:git-core/ppa && apt-get update -qq && apt-get install -y git`) and re-assert `>= 2.47`.
   - **Node `>= 22`:** Parse `node -v`. If missing or major `< 22`, fetch `https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz` (or cached tarball in `--cache-dir`) and extract `--strip-components=1 -C /usr/local`.
   - **`jq >= 1.7`:** Parse `jq --version`. If missing or `< 1.7`, install `jq-linux-amd64` `1.7.1` from GitHub release into `/usr/local/bin/jq` (`chmod 0755`).
   - **`shellcheck == 0.11.0`:** Mirror `.github/workflows/shellcheck.yml:30-35` (`https://github.com/koalaman/shellcheck/releases/download/v0.11.0/shellcheck-v0.11.0.linux.x86_64.tar.xz` → `/usr/local/bin/shellcheck`).
   - **Unprivileged user `colabrunner`:**
     ```bash
     if ! id -u colabrunner >/dev/null 2>&1; then
       useradd -m -d /home/colabrunner -s /bin/bash colabrunner
     fi
     mkdir -p /home/colabrunner /content
     chown colabrunner:colabrunner /home/colabrunner
     ```
4. Run the post-install assertions (each tool's version, `npm --version`, `import yaml`) through `runuser -u colabrunner --`, with the same `PATH` the suite gets. A tool that only root can reach would pass as root and fail in the suite.
5. Write `$STAMP_FILE` with tool versions and timestamp only after every post-install assertion succeeds.

---

### Phase 3: Headless Runner, Multiplexed Transport & Lifecycle (`scripts/colab/colab-lib.sh`, `scripts/colab/run.sh`)

**Files to create:**
- `scripts/colab/colab-lib.sh`
- `scripts/colab/run.sh`

**Key implementation details:**

1. **CLI Options (`scripts/colab/run.sh`):**
   - `--run <script>` (repeatable; regex `^[A-Za-z0-9:._-]+$` and `!= -*`, else exit `2`; default `("ci:fast")`)
   - `--session | -s <name>` (regex `^[A-Za-z0-9._-]+$` and `!= -*`; default `colab-as-${SLUG}-${BRANCH_HASH}-$$` for a throwaway run, and the same without `-$$` with `--keep`, so plain runs never share a VM and kept runs find theirs)
   - `--colab-config <path>` (optional session-state JSON path passed as `colab --config <path> ...` for parallel agent isolation)
   - `--identity | -i <path>` (optional SSH key path; auto-detects `~/.ssh/id_ed25519` then `~/.ssh/id_ecdsa`; refuses `id_rsa`-only setups with exit `2`)
   - `--gpu <T4|L4|G4|H100|A100>` / `--high-mem` (optional; default CPU)
   - `--keep` / `--stop` (mutually exclusive -> exit `2` if combined)
   - `--timeout-min <N>` (validated `^[0-9]{1,4}$`, `$((10#$TIMEOUT_MIN)) > 0`; default `30`, or `75` if `ci` is in `SCRIPTS`)
   - `TEST_LOCAL=1` escape (identical contract to `scripts/remote-test/run.sh:133-145`)

2. **Session Existence & Ownership Rules:**
   - Auth first: `timeout 30 colab whoami </dev/null >/dev/null`, exit `1` on failure. `</dev/null` and the limit stop the CLI's paste-a-code login from hanging an agent. Its output holds the account email, so it is never printed. `colab sessions` is not an auth check: with an empty store it swallows the failure and exits `0`.
   - Before connecting, check whether `<session>` already exists: the exact `[<session>]` at the start of a line of `colab [--config PATH] sessions`. A session made under another `--config` shows as `[?]`.
   - If absent: set `SHOULD_STOP=1` and install the trap **first**, then run `colab "${COLAB_GLOBAL_ARGS[@]}" new -s "$SESSION" "${ACCEL_ARGS[@]}"`. With `--keep`, set `SHOULD_STOP=0` only after the create has succeeded, so an interrupted create is still stopped. Measured: a `TERM` during a foreground command followed by `CREATED=1` reached the trap with the flag still `0`.
   - If already active: set `SHOULD_STOP=0` unless `--stop` was explicitly passed (`SHOULD_STOP=1`).

3. **Multiplexed OpenSSH Transport (one master, many clients):**
   - Create a per-run socket path `CTL_SOCKET="/tmp/cm-colab-$$-$(printf '%s' "$SESSION" | sha256sum | cut -c1-8)"` (guaranteed `< 50` bytes, well within Linux's 108-byte `UNIX_PATH_MAX`).
   - Build `PROXY_CMD` using `printf '%q '` over `(colab "${COLAB_GLOBAL_ARGS[@]}" ssh --proxy-mode -s "$SESSION" -i "$KEY" "${RM_ARGS[@]}")`. `RM_ARGS=(--rm)` only for a throwaway session; never with `--keep` or an attached session.
   - `COMMON_OPTS`: `-o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o "ControlPath=$CTL_SOCKET"`.
   - **Master, opened once:** `ssh "${COMMON_OPTS[@]}" -f -N -M -o ControlPersist=5m -o ServerAliveInterval=30 -o IdentitiesOnly=yes -i "$KEY" -o "ProxyCommand=$PROXY_CMD" root@colab-runtime`. `-i` is needed here as well: the CLI's own `_ssh_base_args` adds it, because `--proxy-mode -i` only fills the public-key header.
   - **Clients (`SSH_OPTS`, and the same words in `RSYNC_RSH`):** `"${COMMON_OPTS[@]}" -o ControlMaster=no -o ProxyCommand=false`. A dead master gives `255`, and no client can make `colab` create a VM. No user path ends up in `RSYNC_RSH`, which rsync splits on spaces.
   - The two argument builders in `colab-lib.sh` take the socket path as an argument; `run.sh` passes `$CTL_SOCKET`. `task.364` calls the same builders with its own per-session path, so the library must not build the path itself.
   - Measured locally on 2026-12-10 against `sshd -i`, with a script in place of `colab`: client exit status `7` came back as `7`; `rsync` worked over the socket; a 5 s command outlived `ControlPersist=3`; the idle master then exited and ended its proxy; a later client got `255` and started no new proxy.
   - For an attached or kept session, read `colab sessions` again just before opening the master. If the name is gone, exit `1`. After opening it, read the endpoint again: if it changed, the CLI recreated the session, so set `SHOULD_STOP=1` and exit `1`.

4. **Remote Execution as `colabrunner`:**
   - Busy check (existing session only, before any sync): `pgrep -u colabrunner -f scripts/remote-test/container.sh` on the VM; a match exits `1`.
   - Bootstrap: `ssh "${SSH_OPTS[@]}" root@colab-runtime bash -s <"$REPO_ROOT/scripts/colab/bootstrap.sh"`
   - Sync: `mkdir -p "/content/$RUN_DIR"` on remote, then `sync_worktree_to_remote "$REPO_ROOT" "root@colab-runtime:/content/$RUN_DIR" "$RSYNC_RSH"`
   - Ownership & dependency install + suite execution:
     ```bash
     chown -R colabrunner:colabrunner "/content/$RUN_DIR"
     # container.sh reads package-lock.json from the current directory.
     cd "/content/$RUN_DIR" || exit 1
     JOBS=$(nproc); [ "$JOBS" -le 4 ] || JOBS=4
     # -E 75: another suite holds the lock. The kernel releases it when this one ends or dies.
     flock -n -E 75 /var/lib/agent-skills-colab/run.lock \
     runuser -u colabrunner -- env \
       HOME=/home/colabrunner \
       CI=true \
       TEST_CONCURRENCY="$JOBS" \
       LANG=C.UTF-8 \
       LC_ALL=C.UTF-8 \
       GIT_CONFIG_COUNT=1 \
       GIT_CONFIG_KEY_0=safe.directory \
       GIT_CONFIG_VALUE_0='*' \
       timeout -k 30s "${TIMEOUT_MIN}m" \
       bash scripts/remote-test/container.sh "${SCRIPTS[@]}"
     ```
     Put this block in one function in `colab-lib.sh`, for example `colab_suite_script DIR TIMEOUT_MIN SCRIPT…`, which prints the script for the VM to run; `run.sh` sends that text over `ssh`. `DIR` is an absolute path and every value is quoted with `printf '%q'`. `task.364`'s `as-colabrunner.sh` runs the same text on the VM itself, on another directory, so the lock, user and environment stay the same in both.
     `run.sh` reports `75` as "another suite is running on this session" and exits `1`.
     Notice how reusing `scripts/remote-test/container.sh` directly gives `test:colab` the exact same `node_modules/.lock-hash` caching and `phase: npm ci` / `phase: npm run <script>` output markers as `test:remote` with zero duplicated logic!

5. **Teardown Trap:**
   - Capture `STATUS=$?` immediately on the line after `timeout ... ssh ...` (`docs/contributing/traps.md` & `scripts/remote-test/run.sh:28`).
   - `cleanup()` never overwrites `STATUS`. In order:
     1. On a signal, when the session is not being stopped, send `TERM` to the suite through the master: `pkill -TERM -u colabrunner -f scripts/remote-test/container.sh`. It matches `timeout`, which passes the signal to its process group. After a dropped connection (`255`) this is impossible: say that the suite may run until its own limit.
     2. When `SHOULD_STOP=1`, run `colab "${COLAB_GLOBAL_ARGS[@]}" stop -s "$SESSION" >&2`. "Not found" counts as stopped. On any other failure warn and name the command: `colab stop -s $SESSION`.
     3. `ssh -O exit` on `$CTL_SOCKET` (ignoring errors), then remove it. This also fires `--rm`, which then finds nothing to stop.
   - Ctrl-C during `colab new` can kill it after the server has assigned a VM but before the name is stored. `colab sessions` then lists it as `[?]`, so print that list when a create was interrupted.

---

### Phase 4: Offline Guard Tests (`tests/test-colab-runner.test.js`)

Follow the exact structure of `tests/test-remote-runner.test.js`:
- Create a scratch temp root per test (`fs.mkdtempSync(path.join(os.tmpdir(), "colab-runner-"))`) and remove it in `t.after(...)`.
- Create executable stub `colab`, `ssh`, and `rsync` scripts logging calls as JSON lines to a test-owned log file.
- Test cases:
  1. `--help` prints header and exits `0`.
  2. Rejects unsafe `--run` values (`'x;y'`, `'-rf'`, `''`), unsafe `--session` (`'../bad'`), `--keep` + `--stop` together, and invalid `--timeout-min` (`0`, `abc`, `10000`) with exit `2` and zero `colab`/`ssh` calls.
  3. Leading-zero `--timeout-min 08` parses as decimal `8` without bash octal failure; `--run ci` defaults timeout to `75`.
  4. `HOME` with only `~/.ssh/id_rsa.pub` (no `id_ed25519` or `id_ecdsa`, no `-i`) exits `2` before `colab new`.
  5. `TEST_LOCAL=1` runs locally without calling `colab` or `ssh`.
  6. Fresh session: calls `colab new`, runs bootstrap + rsync + `container.sh` via `runuser -u colabrunner`, calls `colab stop` on exit `0` AND on simulated test failure exit `1`, returning `1`.
  7. Fresh session with `--keep`: calls `colab new`, does NOT call `colab stop`.
  8. Pre-existing session in `colab sessions`: skips `colab new`, skips `colab stop` by default, calls `colab stop` when `--stop` is passed.
  9. `--colab-config /path/state.json` forwards `--config /path/state.json` to `colab sessions`, `colab new`, `ProxyCommand`, and `colab stop`.
  10. Linked git worktree (`git worktree add`) syncs common git dir + worktree `HEAD` and `index`.
  11. The connection, ownership, overlap, auth, working-directory and stdin cases listed in the task's Testing Strategy (review 2). Use `spawnBudget` for spawn timeouts, as `tests/test-remote-runner.test.js` does: `tests/test-harness-concurrency.test.js` fails on a literal `timeout:`.

---

### Phase 5: Package Script, Contributor Docs & Agent Guidance

1. Add `"test:colab": "bash scripts/colab/run.sh"` to `package.json` right beneath `"test:remote"`.
2. Author `docs/contributing/testing-colab.md` mirroring the direct, practical tone of `docs/contributing/testing-remote.md` (with every `user@host` literal in backticks).
3. Update `docs/contributing/README.md`, `docs/architecture/concepts/tech-stack.md`, `AGENTS.md`, and `CHANGELOG.md`.
4. Run full local verification:
   - `command npm run lint:shell`
   - `command npm run lint:secrets`
   - `command npm run format:check`
   - `CI=true command node --test tests/test-colab-runner.test.js tests/test-remote-runner.test.js`
   - `command npm run eval:all`

## Key Patterns and References

- Reuse `scripts/remote-test/container.sh` directly for lockfile-hashed `npm ci` + sequential `npm run <script>` execution (`phase:` markers).
- Reuse `tests/test-remote-runner.test.js` stub harness conventions and `docs/contributing/traps.md` rules (`command` prefix, base-10 `$((10#$v))`, zsh-safe array flags, single-token `ssh` arguments, backticked `user@host` strings).

## Testing Approach

- **Offline deterministic tests (`tests/test-colab-runner.test.js`)**: run in every `npm test` and CI run with zero network or Colab credentials.
- **Fault-injection mutations**: three manual mutations executed during implementation/QA and recorded in the QA report.
- **Live Colab acceptance checks**: executed against the authenticated `colab` CLI account and logged verbatim in `task.363.qa.1.colab-headless-test-and-agent-offload.md` ("Acceptance runs").
