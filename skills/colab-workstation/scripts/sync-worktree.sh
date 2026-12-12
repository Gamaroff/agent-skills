#!/usr/bin/env bash
# sync-worktree.sh — sourced by colab-workstation/scripts/run.sh and as-colabrunner.sh. Sends this
# checkout to a remote directory as git sees it. No `set -e` and no top-level `exit`: a sourced file
# that exits takes its caller down with it.

# worktree_run_key REPO_ROOT
#
# Prints "<slug>-<hash>" for the checked-out branch: a readable slug plus a hash of the full
# identity, so "feature/foo" and "feature-foo", or two long names with one 50-character prefix, never
# share a key. A detached HEAD prints the literal "HEAD" with exit 0, so it is keyed on the commit.
worktree_run_key() {
  local repo_root="$1" branch slug hash
  branch=$(git -C "$repo_root" rev-parse --abbrev-ref HEAD 2>/dev/null || echo detached)
  if [ "$branch" = "HEAD" ] || [ "$branch" = "detached" ]; then
    branch="detached-$(git -C "$repo_root" rev-parse --short=12 HEAD 2>/dev/null || echo unknown)"
  fi
  slug=$(printf '%s' "$branch" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+//; s/-+$//' | cut -c1-40)
  hash=$(printf '%s' "$branch" | sha256sum | cut -c1-8)
  printf '%s-%s\n' "${slug:-run}" "$hash"
}

# nested_repositories REPO_ROOT — the repositories inside this one that git treats as one entry, NUL-
# separated, with a trailing slash. An untracked clone is listed as `name/`, the only untracked entry
# that ends in a slash, and a submodule with mode 160000. A bare repository, and one in a folder that
# holds tracked files, are ordinary folders to git and are not listed. Returns non-zero when git could
# not list them.
nested_repositories() (
  set -o pipefail
  git -C "$1" ls-files -z --others --exclude-standard | while IFS= read -r -d '' name; do
    case "$name" in */) printf '%s\0' "$name" || exit 1 ;; esac
  done || exit 1
  git -C "$1" ls-files -z --stage | while IFS= read -r -d '' name; do
    case "$name" in 160000\ *) printf '%s/\0' "${name#*$'\t'}" || exit 1 ;; esac
  done
)

# unsent_path_patterns REPO_ROOT
#
# Prints an rsync pattern for every path that must not be sent, one per line: the gitignored ones, and
# nested repositories whole, because git does not look inside one and so cannot say what it ignores.
# Returns non-zero when git could not list them: an empty list then means "could not look", and a sync
# would send every ignored file.
unsent_path_patterns() (
  set -o pipefail
  bs='\'
  {
    git -C "$1" ls-files -z --others --ignored --exclude-standard --directory && nested_repositories "$1"
  } | while IFS= read -r -d '' name; do
    case "$name" in
      *[*?[$'\n\r']*)
        name=${name//"$bs"/"$bs$bs"}
        name=${name//"*"/"$bs*"}
        name=${name//"?"/"$bs?"}
        name=${name//"["/"${bs}["}
        name=${name//[$'\n\r']/"?"}
        ;;
    esac
    printf '/%s\n' "$name" || exit 1
  done
)

# The exclude file of a sync in progress. A signal ends the caller before the function can remove the
# file, so the caller's own cleanup removes whatever this names.
SYNC_EXCLUDES=""

# sync_worktree_to_remote REPO_ROOT DEST [RSYNC_RSH] [WRAPPER...]
#   REPO_ROOT  the checkout, normal or a linked worktree
#   DEST       an rsync destination, e.g. "root@colab-runtime:/content/repo-test-foo"
#   RSYNC_RSH  passed to `rsync -e`; empty means rsync's own default, plain ssh
#   WRAPPER    a command or function that runs each rsync, e.g. `bounded 15m`; none means directly
#
# Returns 0 when the tree and its git history were sent, 1 (with the reason on stderr) otherwise.
sync_worktree_to_remote() {
  local repo_root="$1" dest="$2" rsh="${3:-}"
  local git_dir common_rel git_common
  shift "$(($# < 3 ? $# : 3))"
  local -a copy=("$@" rsync -a)
  [ -z "$rsh" ] || copy+=(-e "$rsh")

  SYNC_EXCLUDES=$(mktemp) || return 1
  unsent_path_patterns "$repo_root" >"$SYNC_EXCLUDES" || {
    rm -f "$SYNC_EXCLUDES"
    echo "✗ could not list the gitignored files, so nothing was sent" >&2
    return 1
  }

  "${copy[@]}" --delete --exclude-from="$SYNC_EXCLUDES" \
    --exclude=.git --exclude=/.env --exclude=/.secrets/ --exclude=node_modules/ \
    "$repo_root/" "$dest/" || {
    rm -f "$SYNC_EXCLUDES"
    echo "✗ rsync of the working tree failed" >&2
    return 1
  }
  rm -f "$SYNC_EXCLUDES"
  SYNC_EXCLUDES=""

  if [ -d "$repo_root/.git" ]; then
    "${copy[@]}" --delete "$repo_root/.git/" "$dest/.git/" || {
      echo "✗ rsync of .git failed" >&2
      return 1
    }
  elif [ -f "$repo_root/.git" ]; then
    git_dir=$(git -C "$repo_root" rev-parse --absolute-git-dir 2>/dev/null) || git_dir=""
    common_rel=$(git -C "$repo_root" rev-parse --git-common-dir 2>/dev/null) || common_rel=""
    git_common=""
    if [ -n "$common_rel" ]; then
      case "$common_rel" in
        /*) git_common=$(cd "$common_rel" 2>/dev/null && pwd -P) ;;
        *) git_common=$(cd "$repo_root/$common_rel" 2>/dev/null && pwd -P) ;;
      esac
    fi
    if [ -z "$git_dir" ] || [ ! -f "$git_dir/HEAD" ] || [ -z "$git_common" ] || [ ! -d "$git_common/objects" ]; then
      echo "✗ $repo_root/.git is a file (a linked worktree) but its git directories could not be resolved; not syncing" >&2
      return 1
    fi
    "${copy[@]}" --delete --exclude=/worktrees/ --exclude=/HEAD --exclude=/index \
      "$git_common/" "$dest/.git/" || {
      echo "✗ rsync of the common git directory failed" >&2
      return 1
    }
    local -a wt_files=("$git_dir/HEAD")
    [ -f "$git_dir/index" ] && wt_files+=("$git_dir/index")
    "${copy[@]}" "${wt_files[@]}" "$dest/.git/" || {
      echo "✗ rsync of the worktree's HEAD and index failed" >&2
      return 1
    }
    echo "▶ linked worktree: synced the common git directory with this worktree's HEAD and index"
  else
    echo "⚠ $repo_root has no .git: history is not synced, so history-backed tests may fail or skip remotely."
  fi
}
