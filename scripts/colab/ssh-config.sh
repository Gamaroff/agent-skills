#!/usr/bin/env bash
# ssh-config.sh — manage the `Host colab-dev` block that lets an IDE's Remote-SSH, a terminal and git
# reach the Colab workstation that `npm run colab:up` starts.
#
# Usage (via package.json):
#   npm run colab:ssh-config -- --print      # the block, on stdout; changes nothing
#   npm run colab:ssh-config -- --check      # the config's state; changes nothing
#   npm run colab:ssh-config -- --apply      # write the block (first in the file)
#   npm run colab:ssh-config -- --remove     # take the block out again
#
# Options: --host ALIAS         the ssh host name (default colab-dev)
#          -s, --session NAME   the Colab session (default agent-skills)
#          -i, --identity KEY   an ed25519 or ecdsa SSH key (default ~/.ssh/id_ed25519, id_ecdsa)
#          --colab-config PATH  the colab CLI's session file, as given to colab:up
#          --config-file PATH   the ssh config to manage (default ~/.ssh/config)
#          -h, --help
#
# States (--check prints one and exits with its code; --apply and --remove act on it):
#   configured               0  the block is first in the file and matches these options
#   absent                   1  no block            → --apply writes one
#   outdated                 1  a block that differs, or is not first → --apply rewrites it
#   malformed-markers        2  BEGIN/END lines that do not pair → repair them by hand; nothing is written
#   unmanaged-host-conflict  2  your own `Host <alias>` outside the block → pick another --host, or delete it
#   invalid-identity         2  no usable key → ssh-keygen -t ed25519, or --identity PATH (--remove needs none)
#
# The block goes FIRST and ends with `Match all`. OpenSSH keeps the first value it reads for each option,
# so below a `Host *` with `ForwardAgent yes` the block's `ForwardAgent no` would not apply; `Match all`
# hands every later line back to all hosts. Its ProxyCommand asks `colab status` first, because
# `colab ssh --proxy-mode -s NAME` creates a new, billed VM when NAME has gone: an IDE that reconnects
# after `colab:down` fails instead. Your own lines are kept byte for byte, so --remove after --apply
# gives back the file you had. A symlinked config is written through, and the link kept.
#
# Exit status: as the states above; --apply and --remove exit 0 when the file is as asked, 2 when they
# refuse (and nothing is written), 1 when the write itself failed.
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
# shellcheck source=scripts/colab/colab-lib.sh
source "$REPO_ROOT/scripts/colab/colab-lib.sh"

MODE=""
HOST_ALIAS=colab-dev
SESSION=agent-skills
IDENTITY=""
CONFIG=""
CONFIG_FILE="$HOME/.ssh/config"

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: colab:ssh-config (--print | --check | --apply | --remove) [--host ALIAS] [--session NAME] [--identity KEY] [--colab-config PATH] [--config-file PATH]" >&2
  exit 2
}

# npm runs this from the repository root; INIT_CWD is where the user typed the command.
absolute_path() {
  case "$1" in
    /*) printf '%s\n' "$1" ;;
    *) printf '%s/%s\n' "${INIT_CWD:-$PWD}" "$1" ;;
  esac
}

set_mode() {
  [ -z "$MODE" ] || usage_error "give one of --print, --check, --apply and --remove"
  MODE="$1"
}

while [ $# -gt 0 ]; do
  case "$1" in
    --print) set_mode print; shift ;;
    --check) set_mode check; shift ;;
    --apply) set_mode apply; shift ;;
    --remove) set_mode remove; shift ;;
    --host)
      colab_valid_name "${2:-}" || usage_error "--host needs a plain alias, got '${2:-}'"
      HOST_ALIAS="$2"
      shift 2
      ;;
    -s | --session)
      colab_valid_name "${2:-}" || usage_error "--session needs a plain name, got '${2:-}'"
      SESSION="$2"
      shift 2
      ;;
    -i | --identity)
      [ -n "${2:-}" ] || usage_error "--identity needs a key path"
      IDENTITY=$(absolute_path "$2")
      shift 2
      ;;
    --colab-config)
      [ -n "${2:-}" ] || usage_error "--colab-config needs a path"
      CONFIG=$(absolute_path "$2")
      shift 2
      ;;
    --config-file)
      [ -n "${2:-}" ] || usage_error "--config-file needs a path"
      CONFIG_FILE=$(absolute_path "$2")
      shift 2
      ;;
    -h | --help)
      awk 'NR > 1 { if ($0 !~ /^#/) exit; print }' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *) usage_error "unknown argument '$1'" ;;
  esac
done
[ -n "$MODE" ] || usage_error "give one of --print, --check, --apply and --remove"

BEGIN_LINE="# BEGIN agent-skills $HOST_ALIAS"
END_LINE="# END agent-skills $HOST_ALIAS"

# say STATE [DETAIL] — the one line every mode prints about the file.
say() { printf '%s%s\n' "$1" "${2:+: $2}"; }

# --- the block --------------------------------------------------------------------------------

# resolve_block — sets BLOCK to the managed text, or prints why it cannot and returns 1 (invalid-identity
# or an unsafe path, both exit 2). The colab CLI goes in by absolute path: an IDE does not start from
# your shell, and may not have ~/.local/bin on its PATH.
resolve_block() {
  local colab_bin socket cli proxy value
  colab_resolve_key "$IDENTITY" 2>/dev/null || {
    colab_resolve_key "$IDENTITY" 2>&1 | sed 's/^/  /' >&2
    say invalid-identity
    return 1
  }
  colab_bin=$(command -v colab 2>/dev/null) || colab_bin=""
  case "$colab_bin" in
    /*) ;;
    *)
      echo "✗ the colab CLI is not installed (or not on PATH as a file); the block needs its path" >&2
      return 1
      ;;
  esac
  socket=$(colab_workstation_socket "$SESSION" "$CONFIG")
  for value in "$colab_bin" "$COLAB_KEY" "$socket" ${CONFIG:+"$CONFIG"}; do
    colab_config_safe "$value" || {
      echo "✗ '$value' holds a quote, backslash, \$, backtick, % or line end, which cannot go in an ssh config line" >&2
      return 1
    }
  done
  cli="\"$colab_bin\""
  [ -z "$CONFIG" ] || cli="$cli --config \"$CONFIG\""
  proxy="sh -c '$cli status -s $SESSION >/dev/null 2>&1 || { echo \"$HOST_ALIAS: session $SESSION is not running; start it with npm run colab:up\" >&2; exit 1; }; exec $cli ssh --proxy-mode -s $SESSION -i \"$COLAB_KEY\"'"
  BLOCK="$BEGIN_LINE
Host $HOST_ALIAS
    HostName colab-runtime
    User root
    ProxyCommand $proxy
    IdentityFile \"$COLAB_KEY\"
    IdentitiesOnly yes
    ForwardAgent no
    StrictHostKeyChecking no
    UserKnownHostsFile /dev/null
    LogLevel ERROR
    ControlMaster auto
    ControlPath \"$socket\"
    ControlPersist 10m
    ServerAliveInterval 30
    ServerAliveCountMax 3
Match all
$END_LINE
"
}

# --- the one reader ---------------------------------------------------------------------------

# inspect_ssh_config_file — the single parser that --check, --apply and --remove all act on. Sets
# STATE to absent, configured, outdated, malformed-markers or unmanaged-host-conflict, and FENCE_BEGIN /
# FENCE_END to the block's line numbers (0 when there is none). `configured` needs BLOCK, so --remove,
# which has none, never reads `configured`: it only needs to know whether there is a block.
inspect_ssh_config_file() {
  local begins ends begin_count end_count head_text
  STATE=absent
  FENCE_BEGIN=0
  FENCE_END=0
  [ -e "$CONFIG_FILE" ] || return 0
  [ -f "$CONFIG_FILE" ] && [ -r "$CONFIG_FILE" ] || {
    echo "✗ $CONFIG_FILE is not a readable file" >&2
    return 1
  }
  # Exact whole lines: grep -x -F. A line end of \r (a file edited on Windows) is not a marker.
  begins=$(grep -n -x -F -- "$BEGIN_LINE" "$CONFIG_FILE" | cut -d: -f1)
  ends=$(grep -n -x -F -- "$END_LINE" "$CONFIG_FILE" | cut -d: -f1)
  begin_count=$(printf '%s' "$begins" | grep -c .)
  end_count=$(printf '%s' "$ends" | grep -c .)
  if [ "$begin_count" -ne "$end_count" ] || [ "$begin_count" -gt 1 ]; then
    STATE=malformed-markers
    return 0
  fi
  if [ "$begin_count" -eq 1 ]; then
    if [ "$begins" -ge "$ends" ]; then
      STATE=malformed-markers
      return 0
    fi
    FENCE_BEGIN=$begins
    FENCE_END=$ends
  fi
  # A `Host` line outside the block naming this alias is the user's own stanza. `Host` is matched
  # without case, as ssh does, and in its `Host=alias` form too.
  if strip_fence | awk -v alias="$HOST_ALIAS" '
      { line = $0; sub(/^[ \t]+/, "", line) }
      tolower(substr(line, 1, 4)) == "host" && substr(line, 5, 1) ~ /[ \t=]/ {
        rest = substr(line, 6); gsub(/[=\t]/, " ", rest); n = split(rest, names, / +/)
        for (i = 1; i <= n; i++) if (names[i] == alias) found = 1
      }
      END { exit found ? 0 : 1 }'; then
    STATE=unmanaged-host-conflict
    return 0
  fi
  [ "$FENCE_BEGIN" -ne 0 ] || return 0
  STATE=outdated
  if [ "$FENCE_BEGIN" -eq 1 ] && [ -n "${BLOCK:-}" ]; then
    # $(…) drops the trailing newline of both sides, so the comparison is of the lines.
    head_text=$(head -n "$FENCE_END" "$CONFIG_FILE")
    [ "$head_text" != "${BLOCK%$'\n'}" ] || STATE=configured
  fi
  return 0
}

# strip_fence — the file without the block's lines, every other byte as it was (a missing last line end
# included: head and tail copy bytes, awk and read would not).
strip_fence() {
  if [ "$FENCE_BEGIN" -eq 0 ]; then
    cat "$CONFIG_FILE"
    return
  fi
  [ "$FENCE_BEGIN" -le 1 ] || head -n "$((FENCE_BEGIN - 1))" "$CONFIG_FILE"
  tail -n "+$((FENCE_END + 1))" "$CONFIG_FILE"
}

# --- the writer -------------------------------------------------------------------------------

# write_config WITH_BLOCK — replaces the file in one rename: the block (when WITH_BLOCK is 1), then the
# user's own bytes. The new file is created 0600 in the same directory, so the rename is atomic and ssh
# never sees a file that others can write (it refuses the whole config then).
write_config() {
  local with_block="$1" target="$CONFIG_FILE" dir tmp
  # A dotfiles manager may have made the config a symlink: write its target, keep the link.
  if [ -L "$target" ]; then
    target=$(readlink -f -- "$target") || {
      echo "✗ could not resolve the symlink $CONFIG_FILE" >&2
      return 1
    }
  fi
  dir=$(dirname -- "$target")
  # A new ~/.ssh is 0700, as ssh wants it; an existing one is left as it is.
  [ -d "$dir" ] || { mkdir -p -- "$dir" && chmod 0700 -- "$dir"; } || return 1
  tmp=$(umask 077 && mktemp "$dir/.ssh-config.XXXXXX") || return 1
  {
    [ "$with_block" = 0 ] || printf '%s' "$BLOCK"
    if [ -e "$CONFIG_FILE" ]; then strip_fence; fi
  } >"$tmp" && chmod 0600 "$tmp" && mv -f -- "$tmp" "$target" || {
    rm -f -- "$tmp"
    echo "✗ could not write $target" >&2
    return 1
  }
}

# --- modes ------------------------------------------------------------------------------------

BLOCK=""
if [ "$MODE" != remove ]; then
  resolve_block || exit 2
fi
if [ "$MODE" = print ]; then
  printf '%s' "$BLOCK"
  exit 0
fi

inspect_ssh_config_file || exit 1

case "$MODE:$STATE" in
  check:configured) say configured "$CONFIG_FILE"; exit 0 ;;
  check:absent) say absent "no $HOST_ALIAS block in $CONFIG_FILE; --apply writes one"; exit 1 ;;
  check:outdated) say outdated "the $HOST_ALIAS block differs from these options, or is not first; --apply rewrites it"; exit 1 ;;
  *:malformed-markers)
    [ "$MODE" = check ] || printf 'refused: '
    say malformed-markers "the '$BEGIN_LINE' and '$END_LINE' lines in $CONFIG_FILE do not pair up; repair or delete them by hand, then run --apply"
    exit 2
    ;;
  check:unmanaged-host-conflict | apply:unmanaged-host-conflict)
    [ "$MODE" = check ] || printf 'refused: '
    say unmanaged-host-conflict "$CONFIG_FILE has its own 'Host $HOST_ALIAS'; pass --host with another alias (e.g. --host colab-agent-skills), or delete that stanza"
    exit 2
    ;;
  apply:configured) say already-configured "$CONFIG_FILE"; exit 0 ;;
  apply:absent | apply:outdated)
    write_config 1 || exit 1
    say applied "$CONFIG_FILE ($HOST_ALIAS → session $SESSION)"
    exit 0
    ;;
  remove:*)
    if [ "$FENCE_BEGIN" -eq 0 ]; then
      say already-absent "$CONFIG_FILE"
      exit 0
    fi
    write_config 0 || exit 1
    say removed "$CONFIG_FILE"
    exit 0
    ;;
esac
echo "✗ internal: no action for $MODE on $STATE" >&2
exit 1
