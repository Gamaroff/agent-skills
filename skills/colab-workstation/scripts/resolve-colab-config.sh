#!/usr/bin/env bash
# resolve-colab-config.sh — derive project slug from the git repository root and read optional
# `colab:` overrides from `skills-config.yaml` via bundled `references/read-config.sh`.
#
# Usage:
#   source skills/colab-workstation/scripts/resolve-colab-config.sh || exit $?
#   # or standalone:
#   bash skills/colab-workstation/scripts/resolve-colab-config.sh [--repo-root DIR] [--print]
#
# Exports:
#   COLAB_REPO_ROOT
#   COLAB_PROJECT_SLUG
#   COLAB_SESSION
#   COLAB_HOST_ALIAS
#   COLAB_WORKSTATION_DIR
#   COLAB_CHECK_DIR
#   COLAB_VM_LOCK
#   COLAB_LOCAL_CACHE_DIR
#   COLAB_INSTALL_CMD
#   COLAB_BOOTSTRAP_HOOK
#   COLAB_INSTALL_AGY          true when agy is among COLAB_AGENTS (kept for older readers)
#   COLAB_AGENTS               agent CLI names to install, space-separated; empty for none
#   COLAB_AGENTS_SOURCE        config (colab.agents), legacy (colab.installAgy), unset, or invalid
#   COLAB_AGENTS_ERROR         why the agent keys cannot be used; empty when they can
#   COLAB_DEFAULT_RUN_SCRIPT
#
# Exits / returns 2 on any invalid identifier, unsafe config value, malformed skills-config.yaml,
# or a bootstrapHook path that escapes COLAB_REPO_ROOT. A bad agent setting does NOT exit: it sets
# COLAB_AGENTS_ERROR and COLAB_AGENTS_SOURCE=invalid. The agent keys are read by an allow-list:
# colab.agents is `none` or agent names separated by commas, colab.installAgy is true or false, and
# every other shape is a bad setting (a YAML list, names not separated by commas, both keys set, a
# non-boolean installAgy, or YAML the awk tier cannot read where an agent key sits). Every colab script
# sources this file, and an agent-setting mistake must not stop dev-down.sh from stopping the VM.
# dev-up.sh refuses COLAB_AGENTS_ERROR, and checks the names against bootstrap.sh --list-agents.

_COLAB_RESOLVE_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
_COLAB_RESOLVE_SKILL_DIR="$(cd "$_COLAB_RESOLVE_SCRIPT_DIR/.." && pwd)"
_COLAB_CALLER_CHECK_DIR="${COLAB_CHECK_DIR:-}"
_COLAB_CALLER_VM_LOCK="${COLAB_VM_LOCK:-}"
_COLAB_CALLER_LOCAL_CACHE_DIR="${COLAB_LOCAL_CACHE_DIR:-}"

if ! declare -F colab_valid_name >/dev/null 2>&1; then
  # shellcheck source=skills/colab-workstation/scripts/colab-lib.sh
  source "$_COLAB_RESOLVE_SCRIPT_DIR/colab-lib.sh"
fi

# _colab_sanitize_slug RAW — lowercases, replaces non-[A-Za-z0-9._-] with '-', strips leading '-'
# and '.', and falls back to 'colab-repo' when empty.
_colab_sanitize_slug() {
  local s
  s=$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9._-]+/-/g; s/^[-.]+//; s/-+$//')
  printf '%s\n' "${s:-colab-repo}"
}

# _colab_validate_hook REPO_ROOT HOOK — verifies HOOK is a repo-relative path that passes
# colab_config_safe and stays inside REPO_ROOT after realpath resolution.
_colab_validate_hook() {
  local repo_root="$1" hook="$2" real_root real_hook
  case "$hook" in
    /*)
      echo "✗ colab.bootstrapHook must be a repository-relative path, got '$hook'" >&2
      return 2
      ;;
  esac
  colab_config_safe "$hook" || {
    echo "✗ colab.bootstrapHook '$hook' holds characters unsafe for remote shell execution" >&2
    return 2
  }
  real_root=$(realpath -m -- "$repo_root" 2>/dev/null) || real_root="$repo_root"
  real_hook=$(realpath -m -- "$repo_root/$hook" 2>/dev/null) || {
    echo "✗ colab.bootstrapHook '$hook' could not be resolved" >&2
    return 2
  }
  case "$real_hook" in
    "$real_root"/*) ;;
    *)
      echo "✗ colab.bootstrapHook '$hook' escapes repository root '$real_root'" >&2
      return 2
      ;;
  esac
  # If the hook already exists on disk (e.g. a symlink), verify its real target stays inside the repo.
  if [ -e "$repo_root/$hook" ] || [ -L "$repo_root/$hook" ]; then
    real_hook=$(realpath -- "$repo_root/$hook" 2>/dev/null) || {
      echo "✗ colab.bootstrapHook '$hook' is a broken or unreadable link" >&2
      return 2
    }
    case "$real_hook" in
      "$real_root"/*) ;;
      *)
        echo "✗ colab.bootstrapHook '$hook' resolves outside repository root '$real_root'" >&2
        return 2
        ;;
    esac
  fi
  return 0
}

# _colab_child_state FILE KEY — how FILE's top-level colab: block holds the direct child KEY:
#   absent       no colab.KEY line
#   empty        `KEY:` with no value, and the next content line is not a list item
#   list         `KEY:` with no value, then a YAML list item (`- name`), at any indent
#   value        `KEY: something`
#   unscannable  a shape this scan cannot follow: a colab: line carrying more than the key (an
#                anchor, a flow map), or a merge key (`<<:`) at the top level or in the colab block,
#                which could bring KEY in from elsewhere
# The one scan of the colab: block that the agent keys use, on both reader tiers. The awk tier reads
# `KEY:` then dashes at the key's own indent (valid YAML) as an empty value, and it refuses a whole
# file that holds an anchor anywhere, so the resolver asks this scan where the key actually is.
_colab_child_state() {
  [ -f "$1" ] || { echo absent; return 0; }
  awk -v key="$2" '
    BEGIN { state = "absent" }
    /^[[:space:]]*(#|$)/ { next }
    want { state = ($0 ~ /^[[:space:]]*-([[:space:]]|$)/) ? "list" : "empty"; want = 0 }
    /^[^[:space:]]/ {
      in_colab = 0
      if ($0 ~ /^<<[[:space:]]*:/) bad = 1
      else if ($0 ~ /^colab[[:space:]]*:/) {
        if ($0 ~ /^colab:[[:space:]]*(#.*)?$/) { in_colab = 1; child = "" } else bad = 1
      }
      next
    }
    !in_colab { next }
    {
      match($0, /^[[:space:]]+/)
      ind = substr($0, 1, RLENGTH)
      if (child == "") child = ind
    }
    # Only a direct child of colab: is colab.KEY; a KEY: inside a nested map is not.
    ind != child { next }
    /^[[:space:]]+<<[[:space:]]*:/ { bad = 1; next }
    $0 ~ ("^[[:space:]]+" key "[[:space:]]*:") {
      if ($0 ~ ("^[[:space:]]+" key ":[[:space:]]*(#.*)?$")) want = 1
      else state = "value"
    }
    END { if (want) state = "empty"; print (bad ? "unscannable" : state) }
  ' "$1"
}

# _colab_agent_key FILE KEY — the one reader of both agent keys (colab.agents, colab.installAgy).
# Prints the scalar value, __LIST__ for a YAML list or map, __UNSUPPORTED__ when the awk tier refuses
# the file, or nothing when the key is absent or empty. The strict reader, because the lenient one
# reads a list or a map as "" (absent). A list comes back as __MAP__ on the python tier, but the awk
# tier returns a flow list (`[claude, agy]`) as raw text and a block list whose dashes sit at the
# key's own indent as "", so _colab_child_state is asked about an empty value.
_colab_agent_key() {
  local v
  v=$(read_nested_config_key_strict colab "$2")
  case "$v" in
    __MAP__ | \[*) echo __LIST__ ;;
    __UNSUPPORTED__) echo __UNSUPPORTED__ ;;
    "") [ "$(_colab_child_state "$1" "$2")" != list ] || echo __LIST__ ;;
    *) printf '%s\n' "$v" ;;
  esac
}

colab_resolve_config() {
  local explicit_root="${1:-}" start_dir cfg_file cfg_status
  local cfg_session="" cfg_host="" cfg_remote_dir="" cfg_install_cmd=""
  local cfg_bootstrap_hook="" cfg_install_agy="" cfg_default_run="" cfg_agents="" agent
  local agents_error=""
  local -a agent_list=()

  if [ -n "$explicit_root" ]; then
    COLAB_REPO_ROOT="$explicit_root"
  elif [ -n "${COLAB_REPO_ROOT:-}" ]; then
    : # keep caller-supplied COLAB_REPO_ROOT
  else
    start_dir="${INIT_CWD:-$PWD}"
    COLAB_REPO_ROOT=$(git -C "$start_dir" rev-parse --show-toplevel 2>/dev/null) || COLAB_REPO_ROOT="$start_dir"
  fi
  COLAB_REPO_ROOT=$(cd "$COLAB_REPO_ROOT" 2>/dev/null && pwd -P) || {
    echo "✗ repository root '$COLAB_REPO_ROOT' does not exist" >&2
    return 2
  }

  COLAB_PROJECT_SLUG=$(_colab_sanitize_slug "$(basename -- "$COLAB_REPO_ROOT")")
  colab_valid_name "$COLAB_PROJECT_SLUG" || {
    echo "✗ derived project slug '$COLAB_PROJECT_SLUG' is invalid" >&2
    return 2
  }

  # Read optional colab: block from skills-config.yaml via bundled read-config.sh.
  if [ -n "${SKILLS_CONFIG_FILE:-}" ]; then
    cfg_file="$SKILLS_CONFIG_FILE"
  else
    cfg_file="$COLAB_REPO_ROOT/skills-config.yaml"
  fi

  local read_cfg="$_COLAB_RESOLVE_SKILL_DIR/references/read-config.sh"
  if [ ! -f "$read_cfg" ]; then
    echo "✗ bundled read-config.sh not found at '$read_cfg'" >&2
    return 2
  fi

  SKILLS_CONFIG_FILE="$cfg_file"
  # shellcheck disable=SC1090
  source "$read_cfg"

  if [ -f "$cfg_file" ]; then
    cfg_status=$(config_file_status)
    if [ "$cfg_status" = "malformed" ]; then
      echo "✗ malformed skills-config.yaml at '$cfg_file'" >&2
      return 2
    fi
    cfg_session=$(read_nested_config_key colab session)
    cfg_host=$(read_nested_config_key colab host)
    cfg_remote_dir=$(read_nested_config_key colab remoteDir)
    cfg_install_cmd=$(read_nested_config_key colab installCommand)
    cfg_bootstrap_hook=$(read_nested_config_key colab bootstrapHook)
    cfg_default_run=$(read_nested_config_key colab defaultRunScript)
    cfg_agents=$(_colab_agent_key "$cfg_file" agents)
    cfg_install_agy=$(_colab_agent_key "$cfg_file" installAgy)
    if [ "$cfg_agents" = __UNSUPPORTED__ ] || [ "$cfg_install_agy" = __UNSUPPORTED__ ]; then
      # The awk tier refuses the whole file when it holds YAML outside its subset (an anchor
      # anywhere). That is a bad agent setting only when an agent key could be in play.
      cfg_agents="" cfg_install_agy=""
      if [ "$(_colab_child_state "$cfg_file" agents)" != absent ] \
        || [ "$(_colab_child_state "$cfg_file" installAgy)" != absent ]; then
        agents_error="skills-config.yaml uses YAML this reader cannot parse safely, so colab.agents and colab.installAgy cannot be read"
      fi
    fi
    if [ "$cfg_agents" = __LIST__ ]; then
      agents_error="colab.agents must be a comma-separated string (agents: claude,agy, or agents: none), not a YAML list"
    elif [ "$cfg_install_agy" = __LIST__ ]; then
      agents_error="colab.installAgy must be true or false, not a YAML list or map"
    fi
  fi

  COLAB_SESSION="${cfg_session:-$COLAB_PROJECT_SLUG}"
  COLAB_HOST_ALIAS="${cfg_host:-colab-$COLAB_PROJECT_SLUG}"
  COLAB_WORKSTATION_DIR="${cfg_remote_dir:-/content/$COLAB_PROJECT_SLUG}"
  COLAB_INSTALL_CMD="${cfg_install_cmd:-auto}"
  COLAB_BOOTSTRAP_HOOK="${cfg_bootstrap_hook:-}"
  COLAB_DEFAULT_RUN_SCRIPT="${cfg_default_run:-ci:fast}"

  # Which agent CLIs dev-up.sh installs: colab.agents, else the legacy colab.installAgy, else none.
  # Both keys are read by allow-list, and anything outside it is recorded, never exited on (see the
  # header). colab.installAgy is true or false (PyYAML prints True/False, awk prints true/false).
  COLAB_INSTALL_AGY="false"
  case "$(printf '%s' "$cfg_install_agy" | tr '[:upper:]' '[:lower:]')" in
    "" | false) ;;
    true) COLAB_INSTALL_AGY="true" ;;
    *) [ -n "$agents_error" ] || agents_error="colab.installAgy must be true or false, got '$cfg_install_agy'" ;;
  esac
  if [ -z "$agents_error" ] && [ -n "$cfg_agents" ] && [ -n "$cfg_install_agy" ]; then
    agents_error="colab.agents and colab.installAgy are both set; keep colab.agents (add agy to it) and remove colab.installAgy"
  fi
  # colab.agents is `none`, or names of letters, digits, `.`, `_` and `-` separated by commas.
  # COLAB_AGENTS is space-separated, so a name holding a space would become two names.
  local name_re='[A-Za-z0-9._-]+'
  if [ -z "$agents_error" ] && [ -n "$cfg_agents" ] && [ "$cfg_agents" != "none" ] \
    && ! [[ "$cfg_agents" =~ ^[[:space:]]*${name_re}([[:space:]]*,[[:space:]]*${name_re})*[[:space:]]*$ ]]; then
    agents_error="colab.agents takes none or agent names separated by commas (agents: claude,codex), got: $cfg_agents"
  fi
  COLAB_AGENTS=""
  if [ -n "$agents_error" ]; then
    COLAB_AGENTS_SOURCE="invalid"
  elif [ -n "$cfg_agents" ]; then
    COLAB_AGENTS_SOURCE="config"
    if [ "$cfg_agents" != "none" ]; then
      IFS=',' read -r -a agent_list <<<"$cfg_agents"
      for agent in ${agent_list[@]+"${agent_list[@]}"}; do
        agent="${agent#"${agent%%[![:space:]]*}"}"
        agent="${agent%"${agent##*[![:space:]]}"}"
        COLAB_AGENTS="${COLAB_AGENTS:+$COLAB_AGENTS }$agent"
      done
    fi
  elif [ -n "$cfg_install_agy" ]; then
    COLAB_AGENTS_SOURCE="legacy"
    [ "$COLAB_INSTALL_AGY" != "true" ] || COLAB_AGENTS="agy"
  else
    COLAB_AGENTS_SOURCE="unset"
  fi
  COLAB_AGENTS_ERROR="$agents_error"
  case " ${COLAB_AGENTS:-} " in
    *" agy "*) COLAB_INSTALL_AGY="true" ;;
    *) COLAB_INSTALL_AGY="false" ;;
  esac

  # Secondary derived paths (tests may pre-set COLAB_CHECK_DIR / COLAB_VM_LOCK before sourcing).
  COLAB_CHECK_DIR="${_COLAB_CALLER_CHECK_DIR:-/content/${COLAB_PROJECT_SLUG}-check}"
  COLAB_VM_LOCK="${_COLAB_CALLER_VM_LOCK:-/var/lib/colab-workstation-${COLAB_PROJECT_SLUG}/run.lock}"
  COLAB_LOCAL_CACHE_DIR="${_COLAB_CALLER_LOCAL_CACHE_DIR:-$HOME/.cache/colab-workstation-${COLAB_PROJECT_SLUG}}"

  # Validate all resolved identifiers and paths (fail closed, exit 2).
  colab_valid_name "$COLAB_SESSION" || {
    echo "✗ colab.session needs a plain name (letters, digits, ., _, -; not starting with - or .), got '$COLAB_SESSION'" >&2
    return 2
  }
  colab_valid_name "$COLAB_HOST_ALIAS" || {
    echo "✗ colab.host needs a plain alias (letters, digits, ., _, -; not starting with - or .), got '$COLAB_HOST_ALIAS'" >&2
    return 2
  }
  while [[ "$COLAB_WORKSTATION_DIR" == */ && "$COLAB_WORKSTATION_DIR" != "/" ]]; do
    COLAB_WORKSTATION_DIR="${COLAB_WORKSTATION_DIR%/}"
  done
  case "$COLAB_WORKSTATION_DIR" in
    /)
      echo "✗ colab.remoteDir must not be '/'" >&2
      return 2
      ;;
    /*) ;;
    *)
      echo "✗ colab.remoteDir must be an absolute path on the VM, got '$COLAB_WORKSTATION_DIR'" >&2
      return 2
      ;;
  esac
  case "/$COLAB_WORKSTATION_DIR/" in
    */../*)
      echo "✗ colab.remoteDir must not contain '..' segments, got '$COLAB_WORKSTATION_DIR'" >&2
      return 2
      ;;
  esac
  colab_config_safe "$COLAB_WORKSTATION_DIR" || {
    echo "✗ colab.remoteDir '$COLAB_WORKSTATION_DIR' holds characters unsafe for SSH/shell config" >&2
    return 2
  }
  colab_config_safe "$COLAB_CHECK_DIR" || {
    echo "✗ COLAB_CHECK_DIR '$COLAB_CHECK_DIR' holds characters unsafe for shell execution" >&2
    return 2
  }
  if [ -n "$COLAB_BOOTSTRAP_HOOK" ]; then
    _colab_validate_hook "$COLAB_REPO_ROOT" "$COLAB_BOOTSTRAP_HOOK" || return 2
  fi
  case "$COLAB_INSTALL_CMD" in
    *$'\n'* | *$'\r'*)
      echo "✗ colab.installCommand must be a single line" >&2
      return 2
      ;;
  esac
  if [[ ! "$COLAB_DEFAULT_RUN_SCRIPT" =~ ^[A-Za-z0-9:._-]+$ || "$COLAB_DEFAULT_RUN_SCRIPT" == -* ]]; then
    echo "✗ colab.defaultRunScript needs a plain npm script name, got '$COLAB_DEFAULT_RUN_SCRIPT'" >&2
    return 2
  fi

  export COLAB_REPO_ROOT COLAB_PROJECT_SLUG COLAB_SESSION COLAB_HOST_ALIAS \
    COLAB_WORKSTATION_DIR COLAB_CHECK_DIR COLAB_VM_LOCK COLAB_LOCAL_CACHE_DIR \
    COLAB_INSTALL_CMD COLAB_BOOTSTRAP_HOOK COLAB_INSTALL_AGY COLAB_AGENTS COLAB_AGENTS_SOURCE \
    COLAB_AGENTS_ERROR COLAB_DEFAULT_RUN_SCRIPT
  return 0
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  set -uo pipefail
  _arg_root=""
  _arg_print=0
  while [ $# -gt 0 ]; do
    case "$1" in
      --repo-root)
        [ -n "${2:-}" ] || { echo "✗ --repo-root needs a directory" >&2; exit 2; }
        _arg_root="$2"
        shift 2
        ;;
      --print)
        _arg_print=1
        shift
        ;;
      -h | --help)
        echo "usage: resolve-colab-config.sh [--repo-root DIR] [--print]"
        exit 0
        ;;
      *)
        echo "✗ unknown argument '$1'" >&2
        exit 2
        ;;
    esac
  done
  colab_resolve_config "$_arg_root" || exit $?
  if [ "$_arg_print" = 1 ]; then
    for _k in COLAB_REPO_ROOT COLAB_PROJECT_SLUG COLAB_SESSION COLAB_HOST_ALIAS \
      COLAB_WORKSTATION_DIR COLAB_CHECK_DIR COLAB_VM_LOCK COLAB_LOCAL_CACHE_DIR \
      COLAB_INSTALL_CMD COLAB_BOOTSTRAP_HOOK COLAB_INSTALL_AGY COLAB_AGENTS COLAB_AGENTS_SOURCE \
      COLAB_AGENTS_ERROR COLAB_DEFAULT_RUN_SCRIPT; do
      printf '%s=%s\n' "$_k" "${!_k}"
    done
  fi
  exit 0
else
  colab_resolve_config || return $?
fi
