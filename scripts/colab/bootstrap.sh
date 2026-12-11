#!/usr/bin/env bash
# bootstrap.sh — runs as root ON a Colab VM and gives it the toolchain of .github/workflows/test.yml.
#
# Usage (from stdin, before any tree is on the VM):
#   ssh … root@colab-runtime bash -s -- [--cache-dir PATH] < scripts/colab/bootstrap.sh
# or directly on the VM:
#   bash scripts/colab/bootstrap.sh [--cache-dir PATH]
#
# Installs what is missing or too old: Node >= 22, git >= 2.47, jq >= 1.7, ShellCheck 0.11.0, gawk,
# mawk, zsh, rsync and PyYAML. Creates the unprivileged user `colabrunner`, because `colab ssh` logs
# in as root and root ignores the file modes the permission tests rely on. Every tool is checked as
# that user: one that only root can reach would pass here and fail in the suite.
#
# A stamp file makes a repeat run on a kept VM exit 0 at once. Bump BOOTSTRAP_SCHEMA_VERSION when a
# tool or a pin below changes: a script that arrives on stdin has no file to hash.
#
# Rules that keep it safe on stdin. The work is in main(), called on the last line, so bash has read
# the whole script before anything runs. Every child gets </dev/null: an apt-get that read stdin
# would swallow the rest. Nothing is sourced and BASH_SOURCE is not used (it is unset here).
#
# COLAB_BOOTSTRAP_ROOT prefixes every path written (tests only; empty on a VM).

BOOTSTRAP_SCHEMA_VERSION=1
RUNNER=colabrunner
TOOLS=(node npm git jq gawk mawk zsh rsync shellcheck python3 flock pgrep)

NODE_URL=https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz
NODE_SHA=69b09dba5c8dcb05c4e4273a4340db1005abeafe3927efda2bc5b249e80437ec
JQ_URL=https://github.com/jqlang/jq/releases/download/jq-1.7.1/jq-linux-amd64
JQ_SHA=5942c9b0934e510ee61eb3e30273f1b3fe2590df93933a93d7c58b81d19c8ff5
SHELLCHECK_URL=https://github.com/koalaman/shellcheck/releases/download/v0.11.0/shellcheck-v0.11.0.linux.x86_64.tar.xz
SHELLCHECK_SHA=8c3be12b05d5c177a04c29e3c78ce89ac86f1595681cab149b65b97c4e227198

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

# fetch URL SHA256 — leaves the verified file in the cache directory and its path in FETCHED.
FETCHED=""
fetch() {
  local url="$1" sum="$2" out="$CACHE_DIR/${1##*/}"
  [ "$(uname -m)" = x86_64 ] || die "the pinned binaries are x86_64 and this VM is $(uname -m)"
  mkdir -p "$CACHE_DIR" || die "could not create the cache directory $CACHE_DIR"
  if ! printf '%s  %s\n' "$sum" "$out" | sha256sum -c --status 2>/dev/null; then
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
  local stamp="$state_dir/bootstrap-v$BOOTSTRAP_SCHEMA_VERSION.stamp" tool summary work
  CACHE_DIR="$root/var/cache/agent-skills-colab"
  RUNNER_HOME="$root/home/$RUNNER"

  while [ $# -gt 0 ]; do
    case "$1" in
      --cache-dir)
        [ -n "${2:-}" ] || { echo "✗ --cache-dir needs a path" >&2; exit 2; }
        CACHE_DIR="$2"
        shift 2
        ;;
      -h | --help)
        echo "usage: bootstrap.sh [--cache-dir PATH]   (as root, on a Colab VM)"
        exit 0
        ;;
      *)
        echo "✗ unknown argument '$1' (usage: bootstrap.sh [--cache-dir PATH])" >&2
        exit 2
        ;;
    esac
  done

  [ "$(id -u)" = 0 ] || die "must run as root on the Colab VM"

  if [ -f "$stamp" ] && id -u "$RUNNER" >/dev/null 2>&1 && tools_ok; then
    echo "phase: bootstrap skipped (stamp valid)"
    exit 0
  fi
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
    fetch "$JQ_URL" "$JQ_SHA"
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
  exit 0
}

main "$@"
