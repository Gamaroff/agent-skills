#!/usr/bin/env bash
# colab-lib.sh — sourced by colab-workstation scripts. The Colab CLI, SSH key and OpenSSH rules,
# once. No `set -e` and no top-level `exit`: a sourced file that exits takes its caller down with it.
#
# These functions return results in COLAB_* globals, because bash cannot return an array.
# shellcheck disable=SC2034  # the COLAB_* arrays and defaults are read by scripts that source this file

COLAB_HOST=root@colab-runtime
COLAB_RUNNER=colabrunner
COLAB_RUNNER_HOME=/home/colabrunner
COLAB_PROJECT_SLUG="${COLAB_PROJECT_SLUG:-colab-repo}"
COLAB_VM_LOCK="${COLAB_VM_LOCK:-/var/lib/colab-workstation-${COLAB_PROJECT_SLUG}/run.lock}"
# What the lock command exits with when another run is using the VM.
COLAB_BUSY_STATUS=75
# Process tag used by colab_suite_script and matched by colab_lock_command / pkill.
COLAB_SUITE_TAG="colab-workstation-suite"

# The CLI with its global options. `--config` selects the session store, so two runs given different
# files cannot touch each other's sessions. A caller appends to this before any other call.
COLAB_CLI=(colab)

# base10 VALUE — prints VALUE as a decimal number, or fails. At most four digits, and forced to base
# 10: "08" is invalid octal to bash arithmetic, and a longer string can wrap.
base10() {
  [[ "$1" =~ ^[0-9]{1,4}$ ]] || return 1
  printf '%s\n' "$((10#$1))"
}

# colab_resolve_key [PATH]
#
# Sets COLAB_KEY to the SSH key to use: PATH, else ~/.ssh/id_ed25519, else ~/.ssh/id_ecdsa. Returns 1
# with the reason on stderr when there is none, or when it is of a type Colab's gateway refuses (RSA).
# The private key is preferred, as in the CLI's own `_ssh_base_args`; a .pub alone works with an agent.
colab_resolve_key() {
  local identity="${1:-}" base type="" fix="Create a key with: ssh-keygen -t ed25519"
  COLAB_KEY=""
  if [ -z "$identity" ]; then
    for base in "$HOME/.ssh/id_ed25519" "$HOME/.ssh/id_ecdsa"; do
      if [ -f "$base" ] || [ -f "$base.pub" ]; then identity="$base"; break; fi
    done
    if [ -z "$identity" ]; then
      echo "✗ no ed25519 or ecdsa SSH key in ~/.ssh (Colab refuses RSA keys). $fix, or pass --identity PATH." >&2
      return 1
    fi
  fi
  base="${identity%.pub}"
  if [ -f "$base" ]; then
    COLAB_KEY="$base"
  elif [ -f "$base.pub" ]; then
    COLAB_KEY="$base.pub"
  else
    echo "✗ SSH key '$identity' not found. $fix, or pass --identity PATH." >&2
    return 1
  fi
  if [ -f "$base.pub" ]; then
    read -r type _ <"$base.pub" || true
  else
    type=$(ssh-keygen -y -P '' -f "$base" 2>/dev/null </dev/null | cut -d' ' -f1)
  fi
  case "$type" in
    ssh-ed25519 | ecdsa-sha2-nistp*) return 0 ;;
  esac
  echo "✗ SSH key '$identity' is '${type:-unreadable}'; Colab accepts only ed25519 and ecdsa keys. $fix." >&2
  return 1
}

# colab_auth_ok — true when the CLI can mint an access token. Not `colab sessions`: with an empty
# local store that swallows a credential failure and exits 0. stdin is closed and the call is bounded
# so the CLI's paste-a-code login cannot hang an agent. The output holds the account's email address,
# so it is never shown.
colab_auth_ok() { timeout 30 "${COLAB_CLI[@]}" whoami </dev/null >/dev/null 2>&1; }

# colab_sessions — prints the endpoint of every running VM of the account. Returns non-zero only when the
# list could not be read. The `| Hardware:` field tells a session line from the CLI's own "[colab] …"
# messages. It also changes the CLI's store: a name whose VM the server does not list is removed.
colab_sessions() {
  local list
  list=$(timeout 60 "${COLAB_CLI[@]}" sessions </dev/null) || return 1
  printf '%s\n' "$list" | sed -n 's/^\[.*\] \([^ ]*\) | Hardware: .*$/\1/p'
}

# colab_stored_endpoint STORE NAME — prints the endpoint the CLI has stored for NAME, or nothing when it
# has no such session. It asks no server and changes nothing. Returns non-zero when the file could not be
# read: the CLI rewrites it in place, so another call can find it empty or cut off, and it is read again.
# A file that stays empty holds no session, as the CLI itself reads it; one that stays cut off is an error.
# The file also holds access tokens, and node quotes the text it cannot parse, so its errors are dropped.
colab_stored_endpoint() {
  local try rc
  for try in 1 2 3; do
    [ "$try" = 1 ] || sleep 1
    node -e '
      const [file, name] = process.argv.slice(1);
      const fs = require("fs");
      if (!fs.existsSync(file)) process.exit(0);
      const text = fs.readFileSync(file, "utf8");
      if (text.trim() === "") process.exit(3);
      const sessions = JSON.parse(text);
      if (Object.hasOwn(sessions, name)) console.log(sessions[name].endpoint);
    ' -- "$1" "$2" 2>/dev/null && return 0
    rc=$?
  done
  [ "$rc" -eq 3 ]
}

# colab_ssh_args SOCKET — sets COLAB_SSH (a client's options) and COLAB_RSYNC_RSH (the same for rsync).
#
# A client only ever uses the master behind SOCKET: with `ProxyCommand=false` it fails with 255 when
# the master is gone, instead of connecting by itself. That matters because
# `colab ssh --proxy-mode -s NAME` creates a new VM when NAME does not exist. SOCKET must be one path
# per session and hold no space (rsync splits its -e value): `%C` hashes only host, port and user, so
# two sessions behind the one placeholder host would share it.
colab_ssh_args() {
  COLAB_COMMON=(-o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null
    -o LogLevel=ERROR -o "ControlPath=$1")
  COLAB_SSH=("${COLAB_COMMON[@]}" -o ControlMaster=no -o ProxyCommand=false)
  COLAB_RSYNC_RSH="ssh ${COLAB_SSH[*]}"
}

# colab_master_args SOCKET SESSION KEY LOG [--rm] — sets COLAB_MASTER, the options of the one connection
# that carries the ProxyCommand. KEY goes to ssh as well: the CLI's own -i only fills a header, so
# without it ssh would never offer a key that has a name of its own. LOG gets what the CLI says: with
# ControlPersist, ssh gives the ProxyCommand /dev/null for its stderr. `--rm` makes the CLI stop the VM
# when this connection closes; it is for a throwaway session only.
colab_master_args() {
  local socket="$1" session="$2" key="$3" log="$4" proxy
  shift 4
  proxy="$(printf '%q ' "${COLAB_CLI[@]}" ssh --proxy-mode -s "$session" -i "$key" "$@")2>>$(printf '%q' "$log")"
  colab_ssh_args "$socket"
  # ssh expands % sequences in a ProxyCommand, so a literal one is doubled. LogLevel comes first because
  # ssh keeps the first value: at ERROR it does not say that the far end closed the connection.
  COLAB_MASTER=(-o LogLevel=INFO "${COLAB_COMMON[@]}" -f -N -M -o ControlPersist=5m -o ServerAliveInterval=30
    -o IdentitiesOnly=yes -i "$key" -o "ProxyCommand=${proxy//%/%%}")
}

# --- the workstation: ssh-config.sh, dev-up.sh, dev-down.sh -----------------------------------------

# Where dev-up.sh clones the repository on the VM.
COLAB_WORKSTATION_DIR="${COLAB_WORKSTATION_DIR:-/content/${COLAB_PROJECT_SLUG}}"

# colab_valid_name VALUE — true for a slug, session name or ssh host alias: letters, digits, `.`, `_`
# and `-`, not starting with `-` or `.`. Written unquoted into the managed ssh block.
colab_valid_name() { [[ "$1" =~ ^[A-Za-z0-9._-]+$ && "$1" != [-.]* ]]; }

# colab_config_safe VALUE — true when VALUE can stand inside double quotes in an ssh config line and in
# the block's `sh -c '…'` ProxyCommand: no quote, backslash, `$`, backtick, `%` (ssh expands % tokens
# in ProxyCommand and ControlPath) or line end. Spaces are fine.
colab_config_safe() {
  [ -n "$1" ] || return 1
  case "$1" in
    *[\'\"\\\$\`%]* | *$'\n'* | *$'\r'*) return 1 ;;
  esac
}

# COLAB_DEFAULT_STORE — the session store the Colab CLI uses when no --colab-config is given.
COLAB_DEFAULT_STORE="$HOME/.config/colab-cli/sessions.json"

# colab_store_path [CONFIG] — prints the session store CONFIG names, for use as an identity (a socket or
# lock key): the file itself, the way realpath -m names it, or COLAB_DEFAULT_STORE when CONFIG is empty.
# Two spellings of one file (`./`, `..`, a symlink), or no --colab-config and the default named outright,
# are one store. A realpath without -m (macOS) leaves the path as typed. Read the store through the path
# the CLI is given, not this one: a symlinked store may be replaced by rename.
colab_store_path() {
  local store="${1:-$COLAB_DEFAULT_STORE}"
  realpath -m -- "$store" 2>/dev/null || printf '%s\n' "$store"
}

# colab_workstation_socket SESSION [CONFIG] — prints the ControlPath of the workstation for SESSION: the
# master that dev-up.sh opens, the one an IDE joins through the managed ssh block, and the one
# dev-down.sh closes. One path per session and session store: the hash covers the slug, session name,
# and colab_store_path of CONFIG. Truncates slug prefix to 16 chars to stay well under the 104-byte
# Unix domain socket path limit.
colab_workstation_socket() {
  local slug="${COLAB_PROJECT_SLUG:-colab-repo}" prefix hash
  prefix="${slug:0:16}"
  hash=$(printf '%s\n%s\n%s' "$slug" "$1" "$(colab_store_path "${2:-}")" | sha256sum | cut -c1-8)
  printf '%s/.ssh/cm-%s-%s\n' "$HOME" "$prefix" "$hash"
}

# colab_session_state SESSION — sets COLAB_STATE to `running`, `absent` or `unknown`. `colab status -s`
# syncs with the server and exits 1 with "Session 'NAME' not found." when there is no such VM. Any other
# failure (no network, a sign-in problem) is `unknown`, never `absent`: a caller that read it as absent
# would create a second VM, or report a running one as gone. The whole message is matched, with the
# name in it: a traceback quotes the source line, whose name is `{session}`.
colab_session_state() {
  local out rc
  out=$(timeout -k 10s 60 "${COLAB_CLI[@]}" status -s "$1" </dev/null 2>&1)
  rc=$?
  if [ "$rc" -eq 0 ]; then
    COLAB_STATE=running
  elif [ "$rc" -eq 1 ] && [[ "$out" == *"Session '$1' not found."* ]]; then
    COLAB_STATE=absent
  else
    COLAB_STATE=unknown
  fi
}

# colab_lock_command — prints the command that takes the VM for one run. It prints "locked" once this
# run has the VM, then holds it until its stdin closes; it exits COLAB_BUSY_STATUS when another run has
# it, or when a suite is still running there after its own run lost the connection.
colab_lock_command() {
  local hold="if id -u $COLAB_RUNNER >/dev/null 2>&1; then pgrep -u $COLAB_RUNNER -f $COLAB_SUITE_TAG >/dev/null; case \$? in 0) exit $COLAB_BUSY_STATUS ;; 1) ;; *) exit 1 ;; esac; fi; echo locked; exec cat >/dev/null"
  printf 'mkdir -p %s && exec flock -n -o -E %s %s bash -c %q\n' \
    "$(printf '%q' "${COLAB_VM_LOCK%/*}")" "$COLAB_BUSY_STATUS" "$(printf '%q' "$COLAB_VM_LOCK")" "$hold"
}

# colab_suite_script DIR TIMEOUT_MIN SCRIPT... — prints the script that runs npm scripts in DIR on the
# VM, as root's stdin. It drops to colabrunner, so permission tests see a non-root user. Works in any
# consumer repo: delegates to scripts/remote-test/container.sh when present, otherwise runs a lock-hash
# checked npm ci (or npm install) followed by each requested npm script.
colab_suite_script() {
  local dir="$1" minutes="$2"
  shift 2
  cat <<SUITE
main() {
  chown -R $COLAB_RUNNER:$COLAB_RUNNER $(printf '%q' "$dir") || return 1
  cd $(printf '%q' "$dir") || return 1
  jobs=\$(nproc)
  [ "\$jobs" -le 4 ] || jobs=4
  runuser -u $COLAB_RUNNER -- env HOME=$COLAB_RUNNER_HOME CI=true TEST_CONCURRENCY="\$jobs" \\
    LANG=C.UTF-8 LC_ALL=C.UTF-8 \\
    GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0='*' \\
    timeout -k 30s ${minutes}m bash -c '
      # $COLAB_SUITE_TAG
      set -uo pipefail
      mkdir -p "\$HOME"
      if [ -f scripts/remote-test/container.sh ]; then
        exec bash scripts/remote-test/container.sh "\$@"
      fi
      if [ -f package-lock.json ]; then
        HASH=\$(sha256sum package-lock.json | cut -d" " -f1)
        if [ ! -d node_modules ] || [ "\$(cat node_modules/.lock-hash 2>/dev/null)" != "\$HASH" ]; then
          echo "phase: npm ci"
          npm ci --no-audit --no-fund || exit \$?
          printf "%s\n" "\$HASH" >node_modules/.lock-hash
        else
          echo "phase: npm ci skipped (package-lock.json unchanged)"
        fi
      elif [ -f package.json ] && [ ! -d node_modules ]; then
        echo "phase: npm install"
        npm install --no-audit --no-fund || exit \$?
      fi
      for script in "\$@"; do
        echo "phase: npm run \$script"
        npm run "\$script" || exit \$?
      done
    ' _$(printf ' %q' "$@") </dev/null
}
main
exit
SUITE
}
