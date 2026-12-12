#!/usr/bin/env bash
# bootstrap.sh — runs as root ON a Colab VM and gives it the toolchain of .github/workflows/test.yml.
#
# Usage (from stdin, before any tree is on the VM):
#   ssh … root@colab-runtime bash -s -- [--cache-dir PATH] < scripts/colab/bootstrap.sh
# or directly on the VM:
#   bash scripts/colab/bootstrap.sh [--cache-dir PATH] [--workstation]
#
# Installs what is missing or too old: Node >= 22, git >= 2.47, jq >= 1.7, ShellCheck 0.11.0, gawk,
# mawk, zsh, rsync and PyYAML. Creates the unprivileged user `colabrunner`, because `colab ssh` logs
# in as root and root ignores the file modes the permission tests rely on. Every tool is checked as
# that user: one that only root can reach would pass here and fail in the suite.
#
# --workstation (task 364, for scripts/colab/dev-up.sh) also installs tmux and the GitHub CLI, and,
# when Google Drive is mounted at /content/drive, points OBS_WORKSPACE at a folder on it so the
# observation log outlives the VM.
#
# Downloads are kept in the cache directory under a name that holds their version, and checked against
# the pinned SHA-256 before use, so a second VM installs from the cache without a download. The cache is
# --cache-dir, else /content/drive/MyDrive/.agent-skills-colab/cache when Drive is mounted, else
# /var/cache/agent-skills-colab.
#
# A stamp file makes a repeat run on a kept VM skip the install. The workstation extras have a stamp of
# their own: a VM that `test:colab --keep` prepared has a valid base stamp and no tmux. Bump
# BOOTSTRAP_SCHEMA_VERSION (or WORKSTATION_SCHEMA_VERSION) when a tool or a pin below changes: a script
# that arrives on stdin has no file to hash.
#
# Rules that keep it safe on stdin. The work is in main(), called on the last line, so bash has read
# the whole script before anything runs. Every child gets </dev/null: an apt-get that read stdin
# would swallow the rest. Nothing is sourced and BASH_SOURCE is not used (it is unset here).
#
# COLAB_BOOTSTRAP_ROOT prefixes every path written (tests only; empty on a VM).

BOOTSTRAP_SCHEMA_VERSION=1
WORKSTATION_SCHEMA_VERSION=1
RUNNER=colabrunner
TOOLS=(node npm git jq gawk mawk zsh rsync shellcheck python3 flock pgrep)

NODE_URL=https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz
NODE_SHA=69b09dba5c8dcb05c4e4273a4340db1005abeafe3927efda2bc5b249e80437ec
JQ_URL=https://github.com/jqlang/jq/releases/download/jq-1.7.1/jq-linux-amd64
JQ_SHA=5942c9b0934e510ee61eb3e30273f1b3fe2590df93933a93d7c58b81d19c8ff5
# The release file is plain jq-linux-amd64: cached under a name with the version, or a bump would
# install the old file.
JQ_NAME=jq-1.7.1-linux-amd64
SHELLCHECK_URL=https://github.com/koalaman/shellcheck/releases/download/v0.11.0/shellcheck-v0.11.0.linux.x86_64.tar.xz
SHELLCHECK_SHA=8c3be12b05d5c177a04c29e3c78ce89ac86f1595681cab149b65b97c4e227198
# From gh_2.67.0_checksums.txt of the release (checked against the downloaded file on 2026-12-11).
GH_URL=https://github.com/cli/cli/releases/download/v2.67.0/gh_2.67.0_linux_amd64.tar.gz
GH_SHA=d77623479bec017ef8eebadfefc785bafd4658343b3eb6d3f3e26fd5e11368d5

die() {
  echo "✗ bootstrap: $1" >&2
  exit 1
}

# as_runner CMD... — the same user, home and PATH the suite gets.
as_runner() {
  runuser -u "$RUNNER" -- env HOME="$RUNNER_HOME" LANG=C.UTF-8 LC_ALL=C.UTF-8 "$@" </dev/null
}

# at_least MAJOR MINOR TEXT — true when the first "x.y" in TEXT is at least MAJOR.MINOR. The digits
# are capped and read as base 10: "08" is invalid octal to bash arithmetic.
at_least() {
  [[ "$3" =~ ([0-9]{1,4})\.([0-9]{1,4}) ]] || return 1
  local major=$((10#${BASH_REMATCH[1]})) minor=$((10#${BASH_REMATCH[2]}))
  [ "$major" -gt "$1" ] || { [ "$major" -eq "$1" ] && [ "$minor" -ge "$2" ]; }
}

node_ok() { at_least 22 0 "$(as_runner node --version 2>/dev/null)" && as_runner npm --version >/dev/null 2>&1; }
git_ok() { at_least 2 47 "$(as_runner git --version 2>/dev/null)"; }
jq_ok() { at_least 1 7 "$(as_runner jq --version 2>/dev/null)"; }
yaml_ok() { as_runner python3 -c 'import yaml' >/dev/null 2>&1; }
# Captured, not piped into `grep -q`: under pipefail an early-exiting grep makes a match look like a miss.
shellcheck_ok() { [[ "$(as_runner shellcheck --version 2>/dev/null)" == *"version: 0.11.0"* ]]; }
tools_ok() {
  as_runner bash -c 'for t in "$@"; do command -v "$t" >/dev/null 2>&1 || exit 1; done' _ "${TOOLS[@]}"
}

# fetch URL SHA256 [NAME] — leaves the verified file in the cache directory, as NAME (default: the
# URL's last part), and its path in FETCHED. A cached file is used only when its checksum holds: these
# are unpacked as root, and a copy on Drive can be cut short. A bad one is downloaded again.
FETCHED=""
fetch() {
  local url="$1" sum="$2" out="$CACHE_DIR/${3:-${1##*/}}"
  [ "$(uname -m)" = x86_64 ] || die "the pinned binaries are x86_64 and this VM is $(uname -m)"
  mkdir -p "$CACHE_DIR" || die "could not create the cache directory $CACHE_DIR"
  if printf '%s  %s\n' "$sum" "$out" | sha256sum -c --status 2>/dev/null; then
    echo "  cache-hit: ${out##*/}"
  else
    echo "  downloading $url"
    curl -fsSL --retry 3 --connect-timeout 20 --max-time 300 -o "$out.part" "$url" </dev/null \
      || die "could not download $url"
    printf '%s  %s\n' "$sum" "$out.part" | sha256sum -c --status \
      || { rm -f "$out.part"; die "checksum mismatch for $url"; }
    mv -f "$out.part" "$out" || die "could not write $out"
  fi
  FETCHED="$out"
}

# apt_install PACKAGE... — judged by exit status: Colab's `apt-get update` also prints a warning about
# an unrelated R repository.
apt_install() {
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends "$@" </dev/null >/dev/null \
    || die "apt-get install $* failed"
}

apt_update() { apt-get update -qq </dev/null || die "apt-get update failed"; }

main() {
  set -uo pipefail
  umask 022
  local root="${COLAB_BOOTSTRAP_ROOT:-}"
  local prefix="$root/usr/local" state_dir="$root/var/lib/agent-skills-colab"
  local stamp="$state_dir/bootstrap-v$BOOTSTRAP_SCHEMA_VERSION.stamp" workstation=0
  # Google Drive, when the owner mounted it (`colab drivemount`); never mounted from here.
  local drive="$root/content/drive/MyDrive"
  CACHE_DIR=""
  RUNNER_HOME="$root/home/$RUNNER"

  while [ $# -gt 0 ]; do
    case "$1" in
      --cache-dir)
        [ -n "${2:-}" ] || { echo "✗ --cache-dir needs a path" >&2; exit 2; }
        CACHE_DIR="$2"
        shift 2
        ;;
      --workstation)
        workstation=1
        shift
        ;;
      -h | --help)
        echo "usage: bootstrap.sh [--cache-dir PATH] [--workstation]   (as root, on a Colab VM)"
        exit 0
        ;;
      *)
        echo "✗ unknown argument '$1' (usage: bootstrap.sh [--cache-dir PATH] [--workstation])" >&2
        exit 2
        ;;
    esac
  done
  if [ -z "$CACHE_DIR" ]; then
    CACHE_DIR="$root/var/cache/agent-skills-colab"
    [ ! -d "$drive" ] || CACHE_DIR="$drive/.agent-skills-colab/cache"
  fi

  [ "$(id -u)" = 0 ] || die "must run as root on the Colab VM"

  # A valid base stamp skips the base install only: the workstation extras are checked on their own.
  if [ -f "$stamp" ] && id -u "$RUNNER" >/dev/null 2>&1 && tools_ok; then
    echo "phase: bootstrap skipped (stamp valid)"
  else
    install_base
  fi
  [ "$workstation" = 0 ] || install_workstation
  exit 0
}

# install_base — the CI toolchain and the user. Called from main, whose locals it reads: bash's scope is
# dynamic. Exits through die on any failure, and writes the stamp only when every check holds.
install_base() {
  local tool summary work
  echo "phase: bootstrap"

  # The user first: every check below runs as it.
  if ! id -u "$RUNNER" >/dev/null 2>&1; then
    useradd -m -d "$RUNNER_HOME" -s /bin/bash "$RUNNER" </dev/null || die "could not create the user $RUNNER"
  fi

  local -a packages=()
  for tool in gawk mawk zsh rsync curl; do
    command -v "$tool" >/dev/null 2>&1 || packages+=("$tool")
  done
  command -v xz >/dev/null 2>&1 || packages+=(xz-utils)
  command -v pgrep >/dev/null 2>&1 || packages+=(procps)
  if [ "${#packages[@]}" -gt 0 ]; then
    echo "  installing ${packages[*]}"
    apt_update
    apt_install ca-certificates "${packages[@]}"
  fi

  if ! git_ok; then
    echo "  installing git from ppa:git-core/ppa (the image's is older than 2.47)"
    if ! command -v add-apt-repository >/dev/null 2>&1; then
      apt_update
      apt_install software-properties-common
    fi
    add-apt-repository -y ppa:git-core/ppa </dev/null >/dev/null || die "could not add ppa:git-core/ppa"
    apt_update
    apt_install git
  fi

  if ! node_ok; then
    fetch "$NODE_URL" "$NODE_SHA"
    mkdir -p "$prefix" && tar -xJf "$FETCHED" --no-same-owner --strip-components=1 -C "$prefix" </dev/null \
      || die "could not unpack Node into $prefix"
  fi

  if ! jq_ok; then
    fetch "$JQ_URL" "$JQ_SHA" "$JQ_NAME"
    install -D -m 0755 "$FETCHED" "$prefix/bin/jq" || die "could not install jq"
  fi

  if ! shellcheck_ok; then
    fetch "$SHELLCHECK_URL" "$SHELLCHECK_SHA"
    work=$(mktemp -d) || die "mktemp failed"
    tar -xJf "$FETCHED" --no-same-owner -C "$work" </dev/null \
      && install -D -m 0755 "$work/shellcheck-v0.11.0/shellcheck" "$prefix/bin/shellcheck" \
      || { rm -rf "$work"; die "could not install ShellCheck"; }
    rm -rf "$work"
  fi

  # pip, not apt's python3-yaml: Colab's python3 is not Ubuntu's own, so apt would serve the wrong one.
  if ! yaml_ok; then
    python3 -m pip install -q pyyaml </dev/null || die "pip install pyyaml failed"
  fi

  # The stamp is written only after every one of these holds, as the user the suite runs as.
  [ "$(as_runner id -u)" != 0 ] || die "$RUNNER has uid 0"
  as_runner bash -c 'test -w "$HOME"' || die "$RUNNER cannot write its home $RUNNER_HOME"
  tools_ok || die "a tool is missing from $RUNNER's PATH (needs: ${TOOLS[*]})"
  node_ok || die "$RUNNER needs Node 22 or later with npm, got '$(as_runner node --version 2>&1)'"
  git_ok || die "$RUNNER needs git 2.47 or later, got '$(as_runner git --version 2>&1)'"
  jq_ok || die "$RUNNER needs jq 1.7 or later, got '$(as_runner jq --version 2>&1)'"
  shellcheck_ok || die "$RUNNER needs ShellCheck 0.11.0"
  yaml_ok || die "$RUNNER cannot import yaml in python3"

  summary="node $(as_runner node --version), npm $(as_runner npm --version), $(as_runner git --version), $(as_runner jq --version), shellcheck 0.11.0, $(as_runner python3 --version), user $RUNNER uid=$(id -u "$RUNNER") gid=$(id -g "$RUNNER")"
  mkdir -p "$state_dir" && printf '%s\n%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$summary" >"$stamp" \
    || die "could not write $stamp"
  echo "bootstrap: ready ($summary)"
}

gh_ok() { at_least 2 40 "$(gh --version 2>/dev/null)"; }

# install_workstation — tmux, the GitHub CLI, and the observation log on Drive. Root's tools: the
# workstation is used as root, and only the suite runs as colabrunner.
install_workstation() {
  local wstamp="$state_dir/bootstrap-workstation-v$WORKSTATION_SCHEMA_VERSION.stamp" work
  local obs="$drive/.agent-skills-colab/observations" profile="$root/etc/profile.d/agent-skills-colab.sh"
  local bashrc="$root/root/.bashrc" hook tmp
  if [ -f "$wstamp" ] && command -v tmux >/dev/null 2>&1 && gh_ok; then
    echo "phase: workstation skipped (stamp valid)"
  else
    echo "phase: workstation"
    if ! command -v tmux >/dev/null 2>&1; then
      echo "  installing tmux"
      apt_update
      apt_install tmux
    fi
    if ! gh_ok; then
      fetch "$GH_URL" "$GH_SHA"
      work=$(mktemp -d) || die "mktemp failed"
      tar -xzf "$FETCHED" --no-same-owner -C "$work" </dev/null \
        && install -D -m 0755 "$work/gh_2.67.0_linux_amd64/bin/gh" "$prefix/bin/gh" \
        || { rm -rf "$work"; die "could not install the GitHub CLI"; }
      rm -rf "$work"
    fi
    command -v tmux >/dev/null 2>&1 || die "tmux is not on PATH after the install"
    gh_ok || die "the GitHub CLI is not on PATH after the install, got '$(gh --version 2>&1 | head -n 1)'"
    mkdir -p "$state_dir" && printf '%s\n%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(gh --version | head -n 1), $(tmux -V)" >"$wstamp" \
      || die "could not write $wstamp"
    echo "workstation: ready ($(gh --version | head -n 1), $(tmux -V))"
  fi

  # Every run, stamp or not: Drive may have been mounted since the last one.
  if [ ! -d "$drive" ]; then
    echo "  Google Drive is not mounted: the observation log stays in /content and goes with the VM (mount it with 'colab drivemount' before colab:up to keep it)"
    return 0
  fi
  # Drive is mounted after the first colab:up, whose downloads went to the VM's own cache: copy them
  # over, so the next VM installs from Drive. Each was checked when it was downloaded, and is checked
  # again before use. A partial copy keeps its .part name.
  local local_cache="$root/var/cache/agent-skills-colab" file
  if [ "$CACHE_DIR" != "$local_cache" ] && [ -d "$local_cache" ]; then
    mkdir -p "$CACHE_DIR" || die "could not create the cache directory $CACHE_DIR"
    for file in "$local_cache"/*; do
      case "$file" in *.part) continue ;; esac
      [ -f "$file" ] && [ ! -e "$CACHE_DIR/${file##*/}" ] || continue
      cp "$file" "$CACHE_DIR/${file##*/}.part" && mv -f "$CACHE_DIR/${file##*/}.part" "$CACHE_DIR/${file##*/}" \
        && echo "  cached on Drive: ${file##*/}" \
        || { rm -f "$CACHE_DIR/${file##*/}.part"; echo "  could not copy ${file##*/} to the Drive cache; carrying on"; }
    done
  fi
  mkdir -p "$obs" "${profile%/*}" || die "could not create $obs"
  printf 'export OBS_WORKSPACE=%q\n' "${obs#"$root"}" >"$profile" || die "could not write $profile"
  # IDE terminals are not login shells and never read /etc/profile.d, so root's .bashrc reads the file.
  # At the top: Ubuntu's .bashrc returns early for a shell that is not interactive.
  hook="[ -f /etc/profile.d/agent-skills-colab.sh ] && . /etc/profile.d/agent-skills-colab.sh # agent-skills-colab"
  if ! grep -qxF -- "$hook" "$bashrc" 2>/dev/null; then
    mkdir -p "${bashrc%/*}" && tmp=$(mktemp "$bashrc.XXXXXX") || die "could not update $bashrc"
    { printf '%s\n' "$hook"; [ ! -f "$bashrc" ] || cat "$bashrc"; } >"$tmp" && mv -f "$tmp" "$bashrc" \
      || { rm -f "$tmp"; die "could not update $bashrc"; }
  fi
  echo "  observation log on Google Drive: OBS_WORKSPACE=${obs#"$root"}"
}

main "$@"
