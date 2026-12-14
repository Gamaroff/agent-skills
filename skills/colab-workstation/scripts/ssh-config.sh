#!/usr/bin/env bash
# ssh-config.sh — manage the `Host <alias>` block that lets an IDE's Remote-SSH, a terminal and git
# reach the Colab workstation started by dev-up.sh.
#
# Usage:
#   bash .agents/skills/colab-workstation/scripts/ssh-config.sh --print
#   bash .agents/skills/colab-workstation/scripts/ssh-config.sh --check
#   bash .agents/skills/colab-workstation/scripts/ssh-config.sh --apply
#   bash .agents/skills/colab-workstation/scripts/ssh-config.sh --remove
#
# Options: --host ALIAS         the ssh host name (default from skills-config.yaml or colab-<repo>)
#          -s, --session NAME   the Colab session (default from skills-config.yaml or <repo>)
#          -i, --identity KEY   an ed25519 or ecdsa SSH key (default ~/.ssh/id_ed25519, id_ecdsa)
#          --colab-config PATH  the colab CLI's session file, as given to dev-up.sh
#          --config-file PATH   the ssh config to manage (default ~/.ssh/config)
#          -h, --help
#
# States (--check prints one and exits with its code; --apply and --remove act on it):
#   configured               0  the block sits ahead of unmanaged stanzas and matches these options
#   absent                   1  no block            → --apply writes one
#   outdated                 1  a block that differs, or sits below unmanaged stanzas → --apply rewrites it
#   legacy-fence             1  a block in the pre-task.367 `# BEGIN agent-skills <alias>` fence → --apply replaces it
#   malformed-markers        2  BEGIN/END lines that do not pair → repair them by hand; nothing is written
#   unmanaged-host-conflict  2  your own `Host <alias>` outside the block → pick another --host, or delete it
#   invalid-identity         2  no usable key → ssh-keygen -t ed25519, or --identity PATH (--remove needs none)
#
# Multiple consumer repositories can coexist in one ~/.ssh/config: each repo uses its own
# `# BEGIN colab-workstation <alias>` / `# END colab-workstation <alias>` fence and ends with
# `Match all`. Your own lines are kept byte for byte, so --remove after --apply gives back the
# file you had. A symlinked config is written through, and the link kept.
#
# Exit status: as the states above; --apply and --remove exit 0 when the file is as asked, 2 when they
# refuse (and nothing is written), 1 when the write itself failed.
set -uo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=skills/colab-workstation/scripts/resolve-colab-config.sh
source "$SCRIPT_DIR/resolve-colab-config.sh" || exit $?

MODE=""
HOST_ALIAS="$COLAB_HOST_ALIAS"
SESSION="$COLAB_SESSION"
IDENTITY=""
CONFIG=""
CONFIG_FILE="$HOME/.ssh/config"

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: ssh-config.sh (--print | --check | --apply | --remove) [--host ALIAS] [--session NAME] [--identity KEY] [--colab-config PATH] [--config-file PATH]" >&2
  exit 2
}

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

BEGIN_LINE="# BEGIN colab-workstation $HOST_ALIAS"
END_LINE="# END colab-workstation $HOST_ALIAS"
# The fence an unreleased build wrote before task.367. Recognised so --apply and --remove can replace it.
LEGACY_BEGIN_LINE="# BEGIN agent-skills $HOST_ALIAS"
LEGACY_END_LINE="# END agent-skills $HOST_ALIAS"

say() { printf '%s%s\n' "$1" "${2:+: $2}"; }

# --- the block --------------------------------------------------------------------------------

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
  proxy="sh -c '$cli status -s $SESSION >/dev/null 2>&1 || { echo \"$HOST_ALIAS: session $SESSION is not running; start it with dev-up.sh\" >&2; exit 1; }; exec $cli ssh --proxy-mode -s $SESSION -i \"$COLAB_KEY\"'"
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

# _preceded_only_by_managed_blocks — true when every line before FENCE_BEGIN is either blank,
# a comment, or inside another `# BEGIN colab-workstation ...` / `# END colab-workstation ...` block.
_preceded_only_by_managed_blocks() {
  [ "$FENCE_BEGIN" -eq 1 ] && return 0
  head -n "$((FENCE_BEGIN - 1))" "$CONFIG_FILE" | awk '
    /^# BEGIN colab-workstation / { in_block = 1; next }
    /^# END colab-workstation /   { in_block = 0; next }
    in_block                      { next }
    /^[ \t]*(#.*)?$/              { next }
    { bad = 1; exit 1 }
    END { exit (bad || in_block) ? 1 : 0 }
  '
}

inspect_ssh_config_file() {
  local begins ends begin_count end_count slice_text legacy_begins legacy_ends legacy_begin_count legacy_end_count
  STATE=absent
  FENCE_BEGIN=0
  FENCE_END=0
  LEGACY_BEGIN=0
  LEGACY_END=0
  [ -e "$CONFIG_FILE" ] || return 0
  [ -f "$CONFIG_FILE" ] && [ -r "$CONFIG_FILE" ] || {
    echo "✗ $CONFIG_FILE is not a readable file" >&2
    return 1
  }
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
  legacy_begins=$(grep -n -x -F -- "$LEGACY_BEGIN_LINE" "$CONFIG_FILE" | cut -d: -f1)
  legacy_ends=$(grep -n -x -F -- "$LEGACY_END_LINE" "$CONFIG_FILE" | cut -d: -f1)
  legacy_begin_count=$(printf '%s' "$legacy_begins" | grep -c .)
  legacy_end_count=$(printf '%s' "$legacy_ends" | grep -c .)
  if [ "$legacy_begin_count" -ne "$legacy_end_count" ] || [ "$legacy_begin_count" -gt 1 ]; then
    STATE=malformed-markers
    return 0
  fi
  if [ "$legacy_begin_count" -eq 1 ]; then
    # A legacy pair beside a current fence for the same alias is ambiguous: refuse, write nothing.
    if [ "$FENCE_BEGIN" -ne 0 ] || [ "$legacy_begins" -ge "$legacy_ends" ]; then
      STATE=malformed-markers
      return 0
    fi
    LEGACY_BEGIN=$legacy_begins
    LEGACY_END=$legacy_ends
  fi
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
  if [ "$LEGACY_BEGIN" -ne 0 ]; then
    STATE=legacy-fence
    return 0
  fi
  [ "$FENCE_BEGIN" -ne 0 ] || return 0
  STATE=outdated
  if [ -n "${BLOCK:-}" ] && _preceded_only_by_managed_blocks; then
    slice_text=$(sed -n "${FENCE_BEGIN},${FENCE_END}p" "$CONFIG_FILE")
    [ "$slice_text" != "${BLOCK%$'\n'}" ] || STATE=configured
  fi
  return 0
}

# strip_fence — the file without the managed block: the current fence, else the legacy one (the two
# never both set: inspect_ssh_config_file refuses that as malformed-markers).
strip_fence() {
  local first="$FENCE_BEGIN" last="$FENCE_END"
  if [ "$first" -eq 0 ]; then
    first=$LEGACY_BEGIN
    last=$LEGACY_END
  fi
  if [ "$first" -eq 0 ]; then
    cat "$CONFIG_FILE"
    return
  fi
  [ "$first" -le 1 ] || head -n "$((first - 1))" "$CONFIG_FILE"
  tail -n "+$((last + 1))" "$CONFIG_FILE"
}

# --- the writer -------------------------------------------------------------------------------

write_config() {
  local with_block="$1" target="$CONFIG_FILE" dir tmp
  if [ -L "$target" ]; then
    target=$(readlink -f -- "$target") || {
      echo "✗ could not resolve the symlink $CONFIG_FILE" >&2
      return 1
    }
  fi
  dir=$(dirname -- "$target")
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
  check:outdated) say outdated "the $HOST_ALIAS block differs from these options, or sits below unmanaged stanzas; --apply rewrites it"; exit 1 ;;
  check:legacy-fence) say legacy-fence "the $HOST_ALIAS block in $CONFIG_FILE uses the older '$LEGACY_BEGIN_LINE' fence; --apply replaces it with the colab-workstation fence"; exit 1 ;;
  *:malformed-markers)
    [ "$MODE" = check ] || printf 'refused: '
    say malformed-markers "the '$BEGIN_LINE' and '$END_LINE' lines (or the older '$LEGACY_BEGIN_LINE' and '$LEGACY_END_LINE' lines) in $CONFIG_FILE do not pair up, or both fences are present; repair or delete them by hand, then run --apply"
    exit 2
    ;;
  check:unmanaged-host-conflict | apply:unmanaged-host-conflict)
    [ "$MODE" = check ] || printf 'refused: '
    say unmanaged-host-conflict "$CONFIG_FILE has its own 'Host $HOST_ALIAS'; pass --host with another alias (e.g. --host colab-${COLAB_PROJECT_SLUG}-alt), or delete that stanza"
    exit 2
    ;;
  apply:configured) say already-configured "$CONFIG_FILE"; exit 0 ;;
  apply:absent | apply:outdated | apply:legacy-fence)
    write_config 1 || exit 1
    say applied "$CONFIG_FILE ($HOST_ALIAS → session $SESSION)"
    exit 0
    ;;
  remove:*)
    if [ "$FENCE_BEGIN" -eq 0 ] && [ "$LEGACY_BEGIN" -eq 0 ]; then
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
