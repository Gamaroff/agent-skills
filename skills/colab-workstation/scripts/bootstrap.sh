#!/usr/bin/env bash
# bootstrap.sh — runs as root ON a Colab VM and gives it the shared base toolchain.
#
# Usage (from stdin, before any tree is on the VM):
#   ssh … root@colab-runtime bash -s -- [--cache-dir PATH] [--workstation] [--slug SLUG] [--install-agy] < bootstrap.sh
# or directly on the VM:
#   bash bootstrap.sh [--cache-dir PATH] [--workstation] [--slug SLUG] [--install-agy]
#
# Installs what is missing or too old: Node >= 22, git >= 2.47, jq >= 1.7, ShellCheck 0.11.0, gawk,
# mawk, zsh, rsync and PyYAML. Creates the unprivileged user `colabrunner`.
#
# --workstation also installs tmux and the GitHub CLI, and, when Google Drive is mounted at
# /content/drive, points OBS_WORKSPACE at a per-slug folder on it so the observation log outlives
# the VM.
#
# --install-agy (opt-in) installs the Antigravity CLI (`agy`), adds /root/.local/bin to PATH, and
# writes `alias agyd="agy --dangerously-skip-permissions"` idempotently to /root/.bashrc and
# /etc/profile.d/colab-workstation-agy.sh, with its own stamp so enabling it on a warm VM works.
#
# Rules that keep it safe on stdin. The work is in main(), called on the last line, so bash has read
# the whole script before anything runs. Every child gets </dev/null: an apt-get that read stdin
# would swallow the rest. Nothing is sourced and BASH_SOURCE is not used (it is unset here).
#
# COLAB_BOOTSTRAP_ROOT prefixes every path written (tests only; empty on a VM).
# COLAB_AGY_INSTALL_CMD overrides the default agy installer command (tests only).

BOOTSTRAP_SCHEMA_VERSION=1
WORKSTATION_SCHEMA_VERSION=1
AGY_SCHEMA_VERSION=1
RUNNER=colabrunner
TOOLS=(node npm git jq gawk mawk zsh rsync shellcheck python3 flock pgrep)

NODE_URL=https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz
NODE_SHA=69b09dba5c8dcb05c4e4273a4340db1005abeafe3927efda2bc5b249e80437ec
JQ_URL=https://github.com/jqlang/jq/releases/download/jq-1.7.1/jq-linux-amd64
JQ_SHA=5942c9b0934e510ee61eb3e30273f1b3fe2590df93933a93d7c58b81d19c8ff5
JQ_NAME=jq-1.7.1-linux-amd64
SHELLCHECK_URL=https://github.com/koalaman/shellcheck/releases/download/v0.11.0/shellcheck-v0.11.0.linux.x86_64.tar.xz
SHELLCHECK_SHA=8c3be12b05d5c177a04c29e3c78ce89ac86f1595681cab149b65b97c4e227198
GH_URL=https://github.com/cli/cli/releases/download/v2.67.0/gh_2.67.0_linux_amd64.tar.gz
GH_SHA=d77623479bec017ef8eebadfefc785bafd4658343b3eb6d3f3e26fd5e11368d5

die() {
  echo "✗ bootstrap: $1" >&2
  exit 1
}

as_runner() {
  runuser -u "$RUNNER" -- env HOME="$RUNNER_HOME" LANG=C.UTF-8 LC_ALL=C.UTF-8 "$@" </dev/null
}

at_least() {
  [[ "$3" =~ ([0-9]{1,4})\.([0-9]{1,4}) ]] || return 1
  local major=$((10#${BASH_REMATCH[1]})) minor=$((10#${BASH_REMATCH[2]}))
  [ "$major" -gt "$1" ] || { [ "$major" -eq "$1" ] && [ "$minor" -ge "$2" ]; }
}

node_ok() { at_least 22 0 "$(as_runner node --version 2>/dev/null)" && as_runner npm --version >/dev/null 2>&1; }
git_ok() { at_least 2 47 "$(as_runner git --version 2>/dev/null)"; }
jq_ok() { at_least 1 7 "$(as_runner jq --version 2>/dev/null)"; }
yaml_ok() { as_runner python3 -c 'import yaml' >/dev/null 2>&1; }
shellcheck_ok() { [[ "$(as_runner shellcheck --version 2>/dev/null)" == *"version: 0.11.0"* ]]; }
tools_ok() {
  as_runner bash -c 'for t in "$@"; do command -v "$t" >/dev/null 2>&1 || exit 1; done' _ "${TOOLS[@]}"
}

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

apt_install() {
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends "$@" </dev/null >/dev/null \
    || die "apt-get install $* failed"
}

apt_update() { apt-get update -qq </dev/null || die "apt-get update failed"; }

main() {
  set -uo pipefail
  umask 022
  local root="${COLAB_BOOTSTRAP_ROOT:-}"
  local prefix="$root/usr/local" state_dir="$root/var/lib/colab-workstation"
  local stamp="$state_dir/bootstrap-v$BOOTSTRAP_SCHEMA_VERSION.stamp"
  local workstation=0 install_agy=0 slug="default"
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
      --slug)
        [[ "${2:-}" =~ ^[A-Za-z0-9._-]+$ && "$2" != [-.]* ]] || {
          echo "✗ --slug needs a plain name, got '${2:-}'" >&2
          exit 2
        }
        slug="$2"
        shift 2
        ;;
      --workstation)
        workstation=1
        shift
        ;;
      --install-agy)
        install_agy=1
        shift
        ;;
      -h | --help)
        echo "usage: bootstrap.sh [--cache-dir PATH] [--slug SLUG] [--workstation] [--install-agy]   (as root, on a Colab VM)"
        exit 0
        ;;
      *)
        echo "✗ unknown argument '$1' (usage: bootstrap.sh [--cache-dir PATH] [--slug SLUG] [--workstation] [--install-agy])" >&2
        exit 2
        ;;
    esac
  done
  if [ -z "$CACHE_DIR" ]; then
    CACHE_DIR="$root/var/cache/colab-workstation"
    [ ! -d "$drive" ] || CACHE_DIR="$drive/.colab-workstation/cache"
  fi

  [ "$(id -u)" = 0 ] || die "must run as root on the Colab VM"

  if [ -f "$stamp" ] && id -u "$RUNNER" >/dev/null 2>&1 && tools_ok; then
    echo "phase: bootstrap skipped (stamp valid)"
  else
    install_base
  fi
  [ "$workstation" = 0 ] || install_workstation
  [ "$install_agy" = 0 ] || install_agy_cli
  exit 0
}

install_base() {
  local tool summary work
  echo "phase: bootstrap"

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

  if ! yaml_ok; then
    python3 -m pip install -q pyyaml </dev/null || die "pip install pyyaml failed"
  fi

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

install_workstation() {
  local wstamp="$state_dir/bootstrap-workstation-v$WORKSTATION_SCHEMA_VERSION.stamp" work
  local obs="$drive/.colab-workstation/$slug/observations"
  local profile="$root/etc/profile.d/colab-workstation-${slug}.sh"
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

  if [ ! -d "$drive" ]; then
    echo "  Google Drive is not mounted: the observation log stays in /content and goes with the VM (mount it with 'colab drivemount' before dev-up.sh to keep it)"
    return 0
  fi
  local local_cache="$root/var/cache/colab-workstation" file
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
  hook="[ -f /etc/profile.d/colab-workstation-${slug}.sh ] && . /etc/profile.d/colab-workstation-${slug}.sh # colab-workstation-${slug}"
  if ! grep -qxF -- "$hook" "$bashrc" 2>/dev/null; then
    mkdir -p "${bashrc%/*}" && tmp=$(mktemp "$bashrc.XXXXXX") || die "could not update $bashrc"
    { printf '%s\n' "$hook"; [ ! -f "$bashrc" ] || cat "$bashrc"; } >"$tmp" && mv -f "$tmp" "$bashrc" \
      || { rm -f "$tmp"; die "could not update $bashrc"; }
  fi
  echo "  observation log on Google Drive: OBS_WORKSPACE=${obs#"$root"}"
}

install_agy_cli() {
  local astamp="$state_dir/bootstrap-agy-v$AGY_SCHEMA_VERSION.stamp"
  local agy_profile="$root/etc/profile.d/colab-workstation-agy.sh"
  local bashrc="$root/root/.bashrc"
  local install_cmd="${COLAB_AGY_INSTALL_CMD:-curl -fsSL https://antigravity.google/cli/install.sh | bash}"
  local path_line='export PATH="/root/.local/bin:$PATH"'
  local alias_line='alias agyd="agy --dangerously-skip-permissions"'
  local hook='[ -f /etc/profile.d/colab-workstation-agy.sh ] && . /etc/profile.d/colab-workstation-agy.sh # colab-workstation-agy'
  local tmp line

  if [ -f "$astamp" ] && [ -f "$agy_profile" ] && { command -v agy >/dev/null 2>&1 || [ -x "$root/root/.local/bin/agy" ]; }; then
    echo "phase: agy skipped (stamp valid)"
    return 0
  fi

  echo "phase: agy"
  if ! command -v agy >/dev/null 2>&1 && [ ! -x "$root/root/.local/bin/agy" ]; then
    echo "  installing Antigravity CLI (agy)"
    bash -c "$install_cmd" </dev/null || die "agy installer failed"
  fi
  if ! command -v agy >/dev/null 2>&1 && [ ! -x "$root/root/.local/bin/agy" ]; then
    die "agy is not on PATH or at $root/root/.local/bin/agy after install"
  fi

  mkdir -p "${agy_profile%/*}" || die "could not create ${agy_profile%/*}"
  printf '%s\n%s\n' "$path_line" "$alias_line" >"$agy_profile" || die "could not write $agy_profile"

  mkdir -p "${bashrc%/*}" || die "could not create ${bashrc%/*}"
  if ! grep -qxF -- "$hook" "$bashrc" 2>/dev/null; then
    tmp=$(mktemp "$bashrc.XXXXXX") || die "could not update $bashrc"
    { printf '%s\n' "$hook"; [ ! -f "$bashrc" ] || cat "$bashrc"; } >"$tmp" && mv -f "$tmp" "$bashrc" \
      || { rm -f "$tmp"; die "could not update $bashrc"; }
  fi
  for line in "$path_line" "$alias_line"; do
    if ! grep -qxF -- "$line" "$bashrc" 2>/dev/null; then
      if [ -s "$bashrc" ] && [ -n "$(tail -c 1 "$bashrc")" ]; then
        printf '\n' >>"$bashrc" || die "could not update $bashrc"
      fi
      printf '%s\n' "$line" >>"$bashrc" || die "could not update $bashrc"
    fi
  done

  mkdir -p "$state_dir" && printf '%s\n%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "agy + agyd" >"$astamp" \
    || die "could not write $astamp"
  echo "agy: ready (PATH + agyd alias configured)"
}

main "$@"
