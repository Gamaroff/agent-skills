#!/usr/bin/env bash
# dev-up.sh — start (or attach to) a Colab VM and make it a workstation for this repository: an IDE's
# Remote-SSH, a terminal and coding agents in tmux all work in COLAB_WORKSTATION_DIR on the VM.
#
# Usage:
#   bash .agents/skills/colab-workstation/scripts/dev-up.sh
#   bash .agents/skills/colab-workstation/scripts/dev-up.sh --apply-ssh-config
#   bash .agents/skills/colab-workstation/scripts/dev-up.sh --agent claude --agent agy
#   GH_TOKEN=… bash .agents/skills/colab-workstation/scripts/dev-up.sh --gh-auth
#   bash .agents/skills/colab-workstation/scripts/dev-up.sh --gh-token-stdin <token-file
#
# Options: -s, --session NAME      the Colab session (default from skills-config.yaml or <repo>)
#          --host ALIAS            the ssh host alias (default from skills-config.yaml or colab-<repo>)
#          --remote-dir PATH       remote clone directory on the VM (default /content/<repo>)
#          --repo-url URL          the repository to clone (default: origin, as https)
#          --branch REF            the branch to check out (default: this checkout's branch when origin
#                                  has it, else origin's default branch)
#          --gpu TYPE              T4, L4, G4, H100 or A100, for a VM this run creates
#          --high-mem              a high-memory VM, for a VM this run creates
#          -i, --identity KEY      an ed25519 or ecdsa SSH key (default ~/.ssh/id_ed25519, id_ecdsa)
#          --colab-config PATH     the colab CLI's session file
#          --gh-auth               send $GH_TOKEN to the VM's GitHub CLI
#          --gh-token-stdin        send the token on this script's stdin instead
#          --agent NAME            install the agent CLI NAME on the VM (repeatable; the first one
#                                  replaces colab.agents; `--agent none` installs none). Names:
#                                  bash bootstrap.sh --list-agents
#          --install-agy           add agy to the agents installed (same as --agent agy)
#          --no-install-agy        remove agy from the agents installed, even when configured
#          --install-cmd CMD       override colab.installCommand (or `auto` / `none`)
#          --bootstrap-hook PATH   override colab.bootstrapHook (repo-relative script path)
#          --apply-ssh-config      run ssh-config.sh --apply with these options
#          -h, --help
#
# Exit status: 0 ready; 2 a usage error, invalid config, missing tool or SSH key, or a repository
# URL with credentials; 1 Colab or the VM failed; 130 on Ctrl-C.
set -uo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=skills/colab-workstation/scripts/resolve-colab-config.sh
source "$SCRIPT_DIR/resolve-colab-config.sh" || exit $?

SESSION="$COLAB_SESSION"
HOST_ALIAS="$COLAB_HOST_ALIAS"
REMOTE_DIR="$COLAB_WORKSTATION_DIR"
AGENTS_LIST=()
read -r -a AGENTS_LIST <<<"$COLAB_AGENTS"
CLI_AGENTS=()
CLI_AGENT_SET=0
AGY_FLAG=""
INSTALL_CMD="$COLAB_INSTALL_CMD"
BOOTSTRAP_HOOK="$COLAB_BOOTSTRAP_HOOK"
REPO_URL=""
BRANCH=""
CREATE_ARGS=()
IDENTITY=""
CONFIG=""
GH_MODE=""
APPLY_SSH=0

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: dev-up.sh [--session NAME] [--host ALIAS] [--remote-dir PATH] [--repo-url URL] [--branch REF] [--gpu TYPE] [--high-mem] [--identity KEY] [--colab-config PATH] [--gh-auth | --gh-token-stdin] [--agent NAME]... [--install-agy | --no-install-agy] [--install-cmd CMD] [--bootstrap-hook PATH] [--apply-ssh-config]" >&2
  exit 2
}

absolute_path() {
  case "$1" in
    /*) printf '%s\n' "$1" ;;
    *) printf '%s/%s\n' "${INIT_CWD:-$PWD}" "$1" ;;
  esac
}

set_gh_mode() {
  [ -z "$GH_MODE" ] || usage_error "--gh-auth and --gh-token-stdin cannot be combined"
  GH_MODE="$1"
}

while [ $# -gt 0 ]; do
  case "$1" in
    -s | --session)
      colab_valid_name "${2:-}" || usage_error "--session needs a plain name, got '${2:-}'"
      SESSION="$2"
      shift 2
      ;;
    --host)
      colab_valid_name "${2:-}" || usage_error "--host needs a plain alias, got '${2:-}'"
      HOST_ALIAS="$2"
      shift 2
      ;;
    --remote-dir)
      _rdir="${2:-}"
      while [[ "$_rdir" == */ && "$_rdir" != "/" ]]; do _rdir="${_rdir%/}"; done
      case "$_rdir" in
        /) usage_error "--remote-dir must not be '/'" ;;
        /*) ;;
        *) usage_error "--remote-dir must be an absolute path, got '${2:-}'" ;;
      esac
      case "/$_rdir/" in
        */../*) usage_error "--remote-dir must not contain '..' segments, got '${2:-}'" ;;
      esac
      colab_config_safe "$_rdir" || usage_error "--remote-dir holds unsafe characters: '${2:-}'"
      REMOTE_DIR="$_rdir"
      shift 2
      ;;
    --repo-url)
      [ -n "${2:-}" ] || usage_error "--repo-url needs a URL"
      REPO_URL="$2"
      shift 2
      ;;
    --branch)
      git check-ref-format --branch "${2:-}" >/dev/null 2>&1 || usage_error "--branch needs a branch name, got '${2:-}'"
      BRANCH="$2"
      shift 2
      ;;
    --gpu)
      case "${2:-}" in
        T4 | L4 | G4 | H100 | A100) ;;
        *) usage_error "--gpu must be T4, L4, G4, H100 or A100, got '${2:-}'" ;;
      esac
      CREATE_ARGS+=(--gpu "$2")
      shift 2
      ;;
    --high-mem)
      CREATE_ARGS+=(--high-mem)
      shift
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
    --gh-auth) set_gh_mode env; shift ;;
    --gh-token-stdin) set_gh_mode stdin; shift ;;
    --agent)
      [ -n "${2:-}" ] || usage_error "--agent needs an agent name (or none)"
      CLI_AGENTS+=("$2")
      CLI_AGENT_SET=1
      shift 2
      ;;
    --install-agy) AGY_FLAG="add"; shift ;;
    --no-install-agy) AGY_FLAG="remove"; shift ;;
    --install-cmd)
      [ -n "${2:-}" ] || usage_error "--install-cmd needs a command (or auto/none)"
      case "$2" in *$'\n'* | *$'\r'*) usage_error "--install-cmd must be a single line" ;; esac
      INSTALL_CMD="$2"
      shift 2
      ;;
    --bootstrap-hook)
      [ -n "${2:-}" ] || usage_error "--bootstrap-hook needs a repo-relative script path"
      _colab_validate_hook "$COLAB_REPO_ROOT" "$2" || exit 2
      BOOTSTRAP_HOOK="$2"
      shift 2
      ;;
    --apply-ssh-config) APPLY_SSH=1; shift ;;
    -h | --help)
      awk 'NR > 1 { if ($0 !~ /^#/) exit; print }' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *) usage_error "unknown argument '$1'" ;;
  esac
done

COLAB_WORKSTATION_DIR="$REMOTE_DIR"

# --- the agent CLIs: --agent replaces colab.agents, then --install-agy / --no-install-agy -----------
# The resolver records a bad agent setting instead of exiting, so dev-down.sh still works with it;
# starting a workstation is where it is refused.
[ -z "${COLAB_AGENTS_ERROR:-}" ] || usage_error "$COLAB_AGENTS_ERROR"
AGENTS_FROM="colab.agents"
[ "$COLAB_AGENTS_SOURCE" != "legacy" ] || AGENTS_FROM="colab.installAgy"
if [ "$CLI_AGENT_SET" = 1 ]; then
  AGENTS_LIST=("${CLI_AGENTS[@]}")
  AGENTS_FROM="--agent"
fi
_wanted=()
for _a in ${AGENTS_LIST[@]+"${AGENTS_LIST[@]}"}; do
  if [ "$_a" = "none" ]; then
    [ "${#AGENTS_LIST[@]}" -eq 1 ] || usage_error "'none' in $AGENTS_FROM cannot be combined with an agent name"
    continue
  fi
  case " ${_wanted[*]-} " in *" $_a "*) ;; *) _wanted+=("$_a") ;; esac
done
case "$AGY_FLAG" in
  add) case " ${_wanted[*]-} " in *" agy "*) ;; *) _wanted+=(agy) ;; esac ;;
  remove)
    _kept=()
    for _a in ${_wanted[@]+"${_wanted[@]}"}; do [ "$_a" = agy ] || _kept+=("$_a"); done
    _wanted=(${_kept[@]+"${_kept[@]}"})
    ;;
esac
AGENTS_LIST=(${_wanted[@]+"${_wanted[@]}"})
# Names are checked here, and only here, against the table in bootstrap.sh: the resolver does not
# check them, so a typo cannot stop dev-down.sh, and the table is the one list of names.
KNOWN_AGENTS=$(bash "$SCRIPT_DIR/bootstrap.sh" --list-agents </dev/null) && [ -n "$KNOWN_AGENTS" ] \
  || usage_error "could not read the agent names from $SCRIPT_DIR/bootstrap.sh --list-agents"
KNOWN_AGENTS=$(printf '%s' "$KNOWN_AGENTS" | tr '\n' ' ')
KNOWN_AGENTS="${KNOWN_AGENTS% }"
read -r -a _known <<<"$KNOWN_AGENTS"
for _a in ${AGENTS_LIST[@]+"${AGENTS_LIST[@]}"}; do
  # Exact equality per name: a substring test against the joined list let "claude codex" through.
  _ok=0
  for _k in "${_known[@]}"; do [ "$_a" != "$_k" ] || _ok=1; done
  [ "$_ok" = 1 ] || usage_error "unknown agent '$_a' in $AGENTS_FROM (known: $KNOWN_AGENTS)"
done
if [ "${#AGENTS_LIST[@]}" -eq 0 ] && [ "$COLAB_AGENTS_SOURCE" = "unset" ] && [ "$CLI_AGENT_SET" = 0 ] && [ -z "$AGY_FLAG" ]; then
  echo "▶ no agent CLI configured: none will be installed (pass --agent NAME, or set colab.agents in skills-config.yaml; known: $KNOWN_AGENTS)"
fi

# --- the token: read now, never put in a command line ------------------------------------------------
TOKEN=""
case "$GH_MODE" in
  env)
    [ -n "${GH_TOKEN:-}" ] || usage_error "--gh-auth sends \$GH_TOKEN, which is empty"
    TOKEN="$GH_TOKEN"
    ;;
  stdin)
    IFS= read -r TOKEN || [ -n "$TOKEN" ] || usage_error "--gh-token-stdin read no token from stdin"
    [ -n "$TOKEN" ] || usage_error "--gh-token-stdin read an empty token"
    ;;
esac

# --- the repository ---------------------------------------------------------------------------
LOCAL_REPO="$COLAB_REPO_ROOT"
if [ -z "$REPO_URL" ]; then
  REPO_URL=$(git -C "$LOCAL_REPO" remote get-url origin 2>/dev/null) \
    || usage_error "this checkout has no origin; pass --repo-url https://github.com/OWNER/REPO.git"
fi
case "$REPO_URL" in
  git@*:*)
    rest="${REPO_URL#git@}"
    HTTPS_URL="https://${rest%%:*}/${rest#*:}"
    ;;
  ssh://git@*) HTTPS_URL="https://${REPO_URL#ssh://git@}" ;;
  https://*) HTTPS_URL="$REPO_URL" ;;
  *) usage_error "cannot make an https URL of '$REPO_URL'; pass --repo-url https://…" ;;
esac
HOST_PART="${HTTPS_URL#https://}"
HOST_PART="${HOST_PART%%/*}"
case "$HOST_PART" in
  *@*) usage_error "the repository URL holds credentials; give it without them (--gh-auth sends a token safely)" ;;
esac
case "$HTTPS_URL" in *.git) ;; *) HTTPS_URL="$HTTPS_URL.git" ;; esac

EXPLICIT=0
if [ -n "$BRANCH" ]; then
  EXPLICIT=1
else
  BRANCH=$(git -C "$LOCAL_REPO" rev-parse --abbrev-ref HEAD 2>/dev/null) || BRANCH=""
  [ -n "$BRANCH" ] && [ "$BRANCH" != HEAD ] || BRANCH=""
fi
UNPUSHED=0
if [ -n "$BRANCH" ]; then
  UNPUSHED=$(git -C "$LOCAL_REPO" rev-list --count "refs/heads/$BRANCH" --not --remotes -- 2>/dev/null) || UNPUSHED=0
fi
GIT_NAME=$(git -C "$LOCAL_REPO" config user.name 2>/dev/null) || GIT_NAME=""
GIT_EMAIL=$(git -C "$LOCAL_REPO" config user.email 2>/dev/null) || GIT_EMAIL=""

# --- preflight ----------------------------------------------------------------------------------
colab_resolve_key "$IDENTITY" || exit 2
for tool in colab ssh git timeout; do
  command -v "$tool" >/dev/null 2>&1 || usage_error "'$tool' is not installed; dev-up.sh needs colab, ssh, git and timeout"
done
[ -z "$CONFIG" ] || COLAB_CLI+=(--config "$CONFIG")
colab_auth_ok || {
  echo "✗ the colab CLI is not signed in, or Google could not be reached. Run 'colab whoami' in a terminal to sign in." >&2
  exit 1
}
if [ "$APPLY_SSH" = 1 ]; then
  SSH_CONFIG_ARGS=(--apply --host "$HOST_ALIAS" --session "$SESSION" --identity "$COLAB_KEY")
  [ -z "$CONFIG" ] || SSH_CONFIG_ARGS+=(--colab-config "$CONFIG")
  bash "$SCRIPT_DIR/ssh-config.sh" "${SSH_CONFIG_ARGS[@]}" || exit $?
fi

SOCKET=$(colab_workstation_socket "$SESSION" "$CONFIG")
colab_ssh_args "$SOCKET"
STOP_CMD="$(printf '%q ' "${COLAB_CLI[@]}" stop -s "$SESSION")"

# --- cleanup: says what is left running, never stops it -------------------------------------------
MADE=0
WORK_DIR=""
finish() {
  local rc=$?
  trap '' INT TERM HUP
  [ -z "$WORK_DIR" ] || rm -rf "$WORK_DIR"
  if [ "$rc" -ne 0 ] && [ "$MADE" = 1 ]; then
    {
      echo "⚠ dev-up.sh did not finish, and Colab session $SESSION may be running and using compute units."
      echo "  Run dev-up.sh again to finish it, or stop it with: dev-down.sh   (or: $STOP_CMD)"
    } >&2
  fi
  exit "$rc"
}
trap finish EXIT
trap 'exit 130' INT TERM
trap 'exit 129' HUP
WORK_DIR=$(mktemp -d) || exit 1

# --- the VM -----------------------------------------------------------------------------------
colab_session_state "$SESSION"
case "$COLAB_STATE" in
  running)
    echo "▶ using the running Colab session $SESSION"
    [ "${#CREATE_ARGS[@]}" -eq 0 ] || echo "⚠ --gpu and --high-mem apply only to a VM this run creates; ignored" >&2
    ;;
  absent)
    echo "▶ creating Colab session $SESSION"
    MADE=1
    timeout -k 30s 10m "${COLAB_CLI[@]}" new -s "$SESSION" ${CREATE_ARGS[@]+"${CREATE_ARGS[@]}"} </dev/null || {
      echo "✗ could not create Colab session $SESSION" >&2
      exit 1
    }
    ;;
  *)
    echo "✗ could not ask Colab about session $SESSION (signed out, or no network)" >&2
    exit 1
    ;;
esac

# --- one connection -------------------------------------------------------------------------------
if [ -e "$SOCKET" ] && ! timeout -k 5s 5 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" true </dev/null >/dev/null 2>&1; then
  echo "▶ clearing a dead connection on $SOCKET"
  timeout -k 5s 15 ssh "${COLAB_SSH[@]}" -O exit "$COLAB_HOST" </dev/null >/dev/null 2>&1
  rm -f -- "$SOCKET"
fi
if [ ! -e "$SOCKET" ]; then
  echo "▶ connecting to $SESSION"
  mkdir -p "$HOME/.ssh" && chmod 0700 "$HOME/.ssh" || exit 1
  colab_master_args "$SOCKET" "$SESSION" "$COLAB_KEY" "$WORK_DIR/proxy.log"
  timeout -k 10s 3m ssh -o ControlPersist=10m "${COLAB_MASTER[@]}" "$COLAB_HOST" </dev/null >"$WORK_DIR/connection.log" 2>&1 || {
    echo "✗ could not connect to Colab session $SESSION:" >&2
    cat "$WORK_DIR/connection.log" >&2
    grep -s '^\[colab\]' "$WORK_DIR/proxy.log" | tail -n 5 >&2
    exit 1
  }
  if grep -qs "Creating runtime" "$WORK_DIR/proxy.log"; then
    MADE=1
    echo "⚠ session $SESSION had ended; the connection made a new VM under that name" >&2
  fi
fi

# --- toolchain ------------------------------------------------------------------------------------
BOOTSTRAP_ARGS=(--workstation --slug "$COLAB_PROJECT_SLUG")
for _a in ${AGENTS_LIST[@]+"${AGENTS_LIST[@]}"}; do BOOTSTRAP_ARGS+=(--agent "$_a"); done
timeout -k 30s 20m ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s -- "${BOOTSTRAP_ARGS[@]}" \
  <"$SCRIPT_DIR/bootstrap.sh" || {
  echo "✗ could not set up the toolchain on Colab session $SESSION" >&2
  exit 1
}

# --- GitHub ---------------------------------------------------------------------------------------
PUSH="no — run dev-up.sh again with --gh-auth to push from the VM"
if [ -n "$TOKEN" ]; then
  echo "▶ signing the VM's GitHub CLI in (the token goes on stdin)"
  printf '%s\n' "$TOKEN" | timeout -k 10s 120 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" \
    'gh auth login --hostname github.com --git-protocol https --with-token && gh auth setup-git' || {
    echo "✗ gh auth login failed on the VM; nothing about the token was written here" >&2
    exit 1
  }
  PUSH="yes (token in /root/.config/gh/hosts.yml on the VM until it stops)"
elif [ -n "${GH_TOKEN:-}" ]; then
  echo "▶ GH_TOKEN is set but was not sent (pass --gh-auth to send it): the VM can clone but not push"
fi
TOKEN=""

# --- the clone, install & optional per-repo bootstrap hook ---------------------------------------
clone_script() {
  cat <<CLONE
main() {
  set -uo pipefail
  local dir=$(printf '%q' "$COLAB_WORKSTATION_DIR") url=$(printf '%q' "$HTTPS_URL")
  local branch=$(printf '%q' "$BRANCH") explicit=$EXPLICIT
  local name=$(printf '%q' "$GIT_NAME") email=$(printf '%q' "$GIT_EMAIL")
  local install_cmd=$(printf '%q' "$INSTALL_CMD")
  local hook=$(printf '%q' "$BOOTSTRAP_HOOK")
  local default_branch real_dir real_hook
  if [ -e "\$dir/.git" ]; then
    echo "▶ updating \$dir (git fetch --all --tags)"
    git -C "\$dir" fetch --all --tags </dev/null || return 1
    if [ "\$explicit" = 1 ]; then
      git -C "\$dir" checkout "\$branch" </dev/null || return 1
    fi
  else
    if [ -e "\$dir" ] && [ -n "\$(ls -A "\$dir")" ]; then
      echo "✗ \$dir exists and is not a git checkout; move it away first" >&2
      return 1
    fi
    echo "▶ cloning \$url into \$dir (full history and tags)"
    git clone --no-single-branch "\$url" "\$dir" </dev/null || return 1
    if [ "\$explicit" = 0 ]; then
      if [ -z "\$branch" ] || ! git -C "\$dir" rev-parse --verify --quiet "refs/remotes/origin/\$branch" >/dev/null; then
        default_branch=\$(git -C "\$dir" symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null) || default_branch=""
        default_branch="\${default_branch#origin/}"
        [ -n "\$default_branch" ] || default_branch=\$(git -C "\$dir" rev-parse --abbrev-ref HEAD 2>/dev/null) || default_branch="main"
        [ -z "\$branch" ] || echo "▶ origin has no branch \$branch; checking out \$default_branch"
        branch="\$default_branch"
      fi
    fi
    git -C "\$dir" checkout "\$branch" </dev/null || return 1
  fi
  [ -z "\$name" ] || git -C "\$dir" config user.name "\$name" </dev/null || return 1
  [ -z "\$email" ] || git -C "\$dir" config user.email "\$email" </dev/null || return 1
  if [ "\$install_cmd" = "none" ] || [ -z "\$install_cmd" ]; then
    echo "▶ install step skipped (installCommand=\$install_cmd)"
  elif [ "\$install_cmd" = "auto" ]; then
    if [ -f "\$dir/package.json" ]; then
      cd "\$dir" && env -u CI npm install --no-audit --no-fund </dev/null || return 1
    else
      echo "▶ no package.json in \$dir; skipping default npm install"
    fi
  else
    echo "▶ running configured installCommand"
    cd "\$dir" && env -u CI bash -c "\$install_cmd" </dev/null || return 1
  fi
  if [ -n "\$hook" ]; then
    real_dir=\$(realpath -m -- "\$dir" 2>/dev/null) || real_dir="\$dir"
    if [ ! -f "\$dir/\$hook" ]; then
      echo "✗ bootstrapHook '\$hook' not found inside \$dir" >&2
      return 1
    fi
    real_hook=\$(realpath -- "\$dir/\$hook" 2>/dev/null) || {
      echo "✗ bootstrapHook '\$hook' could not be resolved inside \$dir" >&2
      return 1
    }
    case "\$real_hook" in
      "\$real_dir"/*) ;;
      *)
        echo "✗ bootstrapHook '\$hook' resolves outside \$real_dir" >&2
        return 1
        ;;
    esac
    echo "▶ running bootstrapHook \$hook"
    cd "\$dir" && bash "\$real_hook" </dev/null || return 1
  fi
  echo "▶ checked out: \$(git -C "\$dir" rev-parse --abbrev-ref HEAD)"
}
main
exit
CLONE
}
timeout -k 30s 20m ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s < <(clone_script) || {
  echo "✗ could not clone or update $COLAB_WORKSTATION_DIR on Colab session $SESSION" >&2
  exit 1
}
if [ "$EXPLICIT" = 0 ] && [ -n "$BRANCH" ] && [ "${UNPUSHED:-0}" != 0 ]; then
  echo "⚠ $BRANCH has $UNPUSHED commit(s) here that are on no remote branch; the VM does not have them. Push first, then run dev-up.sh --branch $BRANCH." >&2
fi

# --- done ------------------------------------------------------------------------------------------
BLOCK_ARGS=(--host "$HOST_ALIAS" --session "$SESSION" --identity "$COLAB_KEY" ${CONFIG:+--colab-config "$CONFIG"})
CHECK_OUT=$(bash "$SCRIPT_DIR/ssh-config.sh" --check "${BLOCK_ARGS[@]}" 2>"$WORK_DIR/check.err")
CHECK_STATE=${CHECK_OUT%%$'\n'*}
case "$CHECK_STATE" in
  configured:*) CONNECT="ssh $HOST_ALIAS   (IDE: Remote-SSH to host $HOST_ALIAS, folder $COLAB_WORKSTATION_DIR)" ;;
  absent:* | outdated:* | legacy-fence:*) CONNECT="first run: bash $SCRIPT_DIR/ssh-config.sh --apply$(printf ' %q' "${BLOCK_ARGS[@]}")   (then ssh $HOST_ALIAS, or Remote-SSH to $HOST_ALIAS)" ;;
  ?*) CONNECT="not set up: $CHECK_STATE" ;;
  *) CONNECT="not set up: $(sed -n '/[^[:space:]]/{s/^[[:space:]]*//;p;q;}' "$WORK_DIR/check.err")" ;;
esac
cat <<DONE

✔ Colab workstation ready: session $SESSION, $COLAB_WORKSTATION_DIR
  connect:  $CONNECT
  agents:   ssh $HOST_ALIAS, then tmux new -A -s work
  tests:    bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh [$COLAB_DEFAULT_RUN_SCRIPT]   (on the VM: non-root, in a copy)
  push:     $PUSH
  The VM's disk is deleted when it stops, and Colab stops idle VMs on its own: push often.
  When done: bash .agents/skills/colab-workstation/scripts/dev-down.sh   (refuses while work is unpushed)
DONE
exit 0
