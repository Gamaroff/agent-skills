#!/usr/bin/env bash
# dev-up.sh — start (or attach to) a Colab VM and make it a workstation for this repository: an IDE's
# Remote-SSH, a terminal and coding agents in tmux all work in /content/agent-skills on the VM.
#
# Usage (via package.json):
#   npm run colab:up                                  # session agent-skills, a CPU VM
#   npm run colab:up -- --apply-ssh-config            # also write the `Host colab-dev` block
#   GH_TOKEN=… npm run colab:up -- --gh-auth          # let the VM push to GitHub
#   npm run colab:up -- --gh-token-stdin <token-file  # the same, the token read from stdin
#
# Options: -s, --session NAME   the Colab session (default agent-skills)
#          --host ALIAS         the ssh host alias (default colab-dev)
#          --repo-url URL       the repository to clone (default: origin, as https)
#          --branch REF         the branch to check out (default: this checkout's branch when origin
#                               has it, else develop); on an existing clone, switch to it
#          --gpu TYPE           T4, L4, G4, H100 or A100, for a VM this run creates
#          --high-mem           a high-memory VM, for a VM this run creates
#          -i, --identity KEY   an ed25519 or ecdsa SSH key (default ~/.ssh/id_ed25519, id_ecdsa)
#          --colab-config PATH  the colab CLI's session file
#          --gh-auth            send $GH_TOKEN to the VM's GitHub CLI
#          --gh-token-stdin     send the token on this script's stdin instead
#          --apply-ssh-config   run colab:ssh-config --apply with these options
#          -h, --help
#
# It never stops the VM: a workstation is meant to stay up. Stop it with `npm run colab:down`, which
# refuses while the VM holds work that is not pushed. If a step fails after a VM was made, this says so
# and prints the stop command.
#
# One connection: the master this opens is on the socket the managed ssh block names, so an IDE, a
# terminal and git all join it and Colab's limit of SSH connections (HTTP 429) is never reached. Every
# other call here is a client that cannot reach `colab` (ProxyCommand=false).
#
# The GitHub token is sent only with --gh-auth or --gh-token-stdin, and only on the ssh connection's
# stdin to `gh auth login --with-token`: never in a command line, a URL or .git/config. The VM has no
# credential store, so gh keeps it in /root/.config/gh/hosts.yml until the VM stops. Use a token for
# this repository only, with a short expiry.
#
# Exit status: 0 ready; 2 a usage error, a missing tool or SSH key, or a repository URL with
# credentials; 1 Colab or the VM failed; 130 on Ctrl-C.
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
# shellcheck source=scripts/colab/colab-lib.sh
source "$REPO_ROOT/scripts/colab/colab-lib.sh"

SESSION=agent-skills
HOST_ALIAS=colab-dev
REPO_URL=""
BRANCH=""
CREATE_ARGS=()
IDENTITY=""
CONFIG=""
GH_MODE=""
APPLY_SSH=0

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: colab:up [--session NAME] [--host ALIAS] [--repo-url URL] [--branch REF] [--gpu TYPE] [--high-mem] [--identity KEY] [--colab-config PATH] [--gh-auth | --gh-token-stdin] [--apply-ssh-config]" >&2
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
    --apply-ssh-config) APPLY_SSH=1; shift ;;
    -h | --help)
      awk 'NR > 1 { if ($0 !~ /^#/) exit; print }' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *) usage_error "unknown argument '$1'" ;;
  esac
done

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
# The checkout the command was typed in: its origin and its branch.
LOCAL_REPO=$(git -C "${INIT_CWD:-$PWD}" rev-parse --show-toplevel 2>/dev/null) || LOCAL_REPO="$REPO_ROOT"
if [ -z "$REPO_URL" ]; then
  REPO_URL=$(git -C "$LOCAL_REPO" remote get-url origin 2>/dev/null) \
    || usage_error "this checkout has no origin; pass --repo-url https://github.com/OWNER/REPO.git"
fi
# HTTPS on the VM: it has no SSH key for GitHub, and the GitHub CLI is git's credential helper there.
case "$REPO_URL" in
  git@*:*)
    rest="${REPO_URL#git@}"
    HTTPS_URL="https://${rest%%:*}/${rest#*:}"
    ;;
  ssh://git@*) HTTPS_URL="https://${REPO_URL#ssh://git@}" ;;
  https://*) HTTPS_URL="$REPO_URL" ;;
  *) usage_error "cannot make an https URL of '$REPO_URL'; pass --repo-url https://…" ;;
esac
# A user or a token in the URL would be written to the VM's .git/config.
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
  [ -n "$BRANCH" ] && [ "$BRANCH" != HEAD ] || BRANCH=develop
fi
UNPUSHED=$(git -C "$LOCAL_REPO" rev-list --count "refs/heads/$BRANCH" --not --remotes -- 2>/dev/null) || UNPUSHED=0
GIT_NAME=$(git -C "$LOCAL_REPO" config user.name 2>/dev/null) || GIT_NAME=""
GIT_EMAIL=$(git -C "$LOCAL_REPO" config user.email 2>/dev/null) || GIT_EMAIL=""

# --- preflight ----------------------------------------------------------------------------------
colab_resolve_key "$IDENTITY" || exit 2
for tool in colab ssh git timeout; do
  command -v "$tool" >/dev/null 2>&1 || usage_error "'$tool' is not installed; colab:up needs colab, ssh, git and timeout"
done
[ -z "$CONFIG" ] || COLAB_CLI+=(--config "$CONFIG")
colab_auth_ok || {
  echo "✗ the colab CLI is not signed in, or Google could not be reached. Run 'colab whoami' in a terminal to sign in." >&2
  exit 1
}
if [ "$APPLY_SSH" = 1 ]; then
  SSH_CONFIG_ARGS=(--apply --host "$HOST_ALIAS" --session "$SESSION" --identity "$COLAB_KEY")
  [ -z "$CONFIG" ] || SSH_CONFIG_ARGS+=(--colab-config "$CONFIG")
  bash "$REPO_ROOT/scripts/colab/ssh-config.sh" "${SSH_CONFIG_ARGS[@]}" || exit $?
fi

SOCKET=$(colab_workstation_socket "$SESSION" "$CONFIG")
colab_ssh_args "$SOCKET"
STOP_CMD="$(printf '%q ' "${COLAB_CLI[@]}" stop -s "$SESSION")"

# --- cleanup: says what is left running, never stops it -------------------------------------------
MADE=0 # a VM may have been made from here on
WORK_DIR=""
finish() {
  local rc=$?
  trap '' INT TERM HUP
  [ -z "$WORK_DIR" ] || rm -rf "$WORK_DIR"
  if [ "$rc" -ne 0 ] && [ "$MADE" = 1 ]; then
    {
      echo "⚠ colab:up did not finish, and Colab session $SESSION may be running and using compute units."
      echo "  Run colab:up again to finish it, or stop it with: npm run colab:down   (or: $STOP_CMD)"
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
    MADE=1 # before the call: a signal during it is handled only after it returns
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
# A socket whose master no longer answers (the VM was recycled, the laptop slept) blocks a new one. The
# probe has ProxyCommand=false, so it cannot make a VM. Only this session's socket is removed.
if [ -e "$SOCKET" ] && ! timeout -k 5s 5 ssh "${COLAB_SSH[@]}" "$COLAB_HOST" true </dev/null >/dev/null 2>&1; then
  echo "▶ clearing a dead connection on $SOCKET"
  timeout -k 5s 15 ssh "${COLAB_SSH[@]}" -O exit "$COLAB_HOST" </dev/null >/dev/null 2>&1
  rm -f -- "$SOCKET"
fi
if [ ! -e "$SOCKET" ]; then
  echo "▶ connecting to $SESSION"
  mkdir -p "$HOME/.ssh" && chmod 0700 "$HOME/.ssh" || exit 1
  colab_master_args "$SOCKET" "$SESSION" "$COLAB_KEY" "$WORK_DIR/proxy.log"
  # ControlPersist first: ssh keeps the first value, and the managed block says 10m.
  timeout -k 10s 3m ssh -o ControlPersist=10m "${COLAB_MASTER[@]}" "$COLAB_HOST" </dev/null >"$WORK_DIR/connection.log" 2>&1 || {
    echo "✗ could not connect to Colab session $SESSION:" >&2
    cat "$WORK_DIR/connection.log" >&2
    grep -s '^\[colab\]' "$WORK_DIR/proxy.log" | tail -n 5 >&2
    exit 1
  }
  # The CLI makes a new VM when the session went away between the check and the connection.
  if grep -qs "Creating runtime" "$WORK_DIR/proxy.log"; then
    MADE=1
    echo "⚠ session $SESSION had ended; the connection made a new VM under that name" >&2
  fi
fi

# --- toolchain ------------------------------------------------------------------------------------
timeout -k 30s 20m ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s -- --workstation \
  <"$REPO_ROOT/scripts/colab/bootstrap.sh" || {
  echo "✗ could not set up the toolchain on Colab session $SESSION" >&2
  exit 1
}

# --- GitHub ---------------------------------------------------------------------------------------
PUSH="no — run colab:up again with --gh-auth to push from the VM"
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

# --- the clone ------------------------------------------------------------------------------------
# The values go into the script text, which travels on stdin: none is in a command line.
clone_script() {
  cat <<CLONE
main() {
  set -uo pipefail
  local dir=$(printf '%q' "$COLAB_WORKSTATION_DIR") url=$(printf '%q' "$HTTPS_URL")
  local branch=$(printf '%q' "$BRANCH") explicit=$EXPLICIT
  local name=$(printf '%q' "$GIT_NAME") email=$(printf '%q' "$GIT_EMAIL")
  if [ -e "\$dir/.git" ]; then
    # Fetch only: never prune, pull or reset work that lives on the VM.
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
    if [ "\$explicit" = 0 ] && ! git -C "\$dir" rev-parse --verify --quiet "refs/remotes/origin/\$branch" >/dev/null; then
      echo "▶ origin has no branch \$branch; checking out develop"
      branch=develop
    fi
    git -C "\$dir" checkout "\$branch" </dev/null || return 1
  fi
  [ -z "\$name" ] || git -C "\$dir" config user.name "\$name" </dev/null || return 1
  [ -z "\$email" ] || git -C "\$dir" config user.email "\$email" </dev/null || return 1
  # CI unset, so \`prepare\` links .agents/skills and sets core.hooksPath to .githooks.
  cd "\$dir" && env -u CI npm install --no-audit --no-fund </dev/null || return 1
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
if [ "$EXPLICIT" = 0 ] && [ "${UNPUSHED:-0}" != 0 ]; then
  echo "⚠ $BRANCH has $UNPUSHED commit(s) here that are on no remote branch; the VM does not have them. Push first, then run colab:up --branch $BRANCH." >&2
fi

# --- done ------------------------------------------------------------------------------------------
# The hint carries the options the check used, so following it writes the block for this session's
# socket, not the default session's. It is offered only for the states --apply repairs (absent,
# outdated), named by the state word ssh-config prints: its exit 1 also means a config file it could
# not read, and exit 2 is a state --apply refuses. Any other answer is shown as ssh-config gave it.
# The state word is read from stdout's first line only, where ssh-config's say() prints it: stderr
# carries reasons and whatever the shell itself warns about, and must not decide the branch. It is
# shown only when stdout says nothing.
BLOCK_ARGS=(--host "$HOST_ALIAS" --session "$SESSION" --identity "$COLAB_KEY" ${CONFIG:+--colab-config "$CONFIG"})
CHECK_OUT=$(bash "$REPO_ROOT/scripts/colab/ssh-config.sh" --check "${BLOCK_ARGS[@]}" 2>"$WORK_DIR/check.err")
CHECK_STATE=${CHECK_OUT%%$'\n'*}
case "$CHECK_STATE" in
  configured:*) CONNECT="ssh $HOST_ALIAS   (IDE: Remote-SSH to host $HOST_ALIAS, folder $COLAB_WORKSTATION_DIR)" ;;
  absent:* | outdated:*) CONNECT="first run: npm run colab:ssh-config -- --apply$(printf ' %q' "${BLOCK_ARGS[@]}")   (then ssh $HOST_ALIAS, or Remote-SSH to $HOST_ALIAS)" ;;
  ?*) CONNECT="not set up: $CHECK_STATE" ;;
  *) CONNECT="not set up: $(sed -n '/[^[:space:]]/{s/^[[:space:]]*//;p;q;}' "$WORK_DIR/check.err")" ;;
esac
cat <<DONE

✔ Colab workstation ready: session $SESSION, $COLAB_WORKSTATION_DIR
  connect:  $CONNECT
  agents:   ssh $HOST_ALIAS, then tmux new -A -s work
  tests:    bash scripts/colab/as-colabrunner.sh [ci:fast]   (on the VM: non-root, in a copy)
  push:     $PUSH
  The VM's disk is deleted when it stops, and Colab stops idle VMs on its own: push often.
  When done: npm run colab:down   (refuses while work is unpushed)
DONE
exit 0
