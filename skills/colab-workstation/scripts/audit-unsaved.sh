#!/usr/bin/env bash
# audit-unsaved.sh — runs ON the Colab workstation VM (sent by dev-down.sh as `bash -s -- REPO`) and
# says whether stopping the VM would lose git work in REPO or in any of its linked worktrees.
#
# Exit status: 0 nothing to lose (or nothing cloned), 3 unsaved work found (listed on stderr), 4 could
# not tell. dev-down.sh reads 4, and any status it does not know, as "do not stop".
#
# Four kinds of unsaved work, in the main checkout and every linked worktree:
#   1. modified or staged tracked files
#   2. untracked files that are not ignored
#   3. commits on no remote branch: from any local branch, or any worktree's HEAD, detached included
#   4. stashes
# Not checked: ignored files (.env, .claude/state/), files outside REPO, and commits reachable only
# from a local tag (a fetched tag whose branch is gone looks the same, and every stop would refuse).
#
# Every git error is "could not tell", never "clean". Stdin rules as for bootstrap.sh: the work is in
# main(), every child gets </dev/null, nothing is sourced.

main() {
  local repo="${1%/}" found=0 wt out line
  local -a heads=() trees=()
  while [[ "$repo" == */ ]]; do repo="${repo%/}"; done
  [ -n "$repo" ] || return 4
  [ -e "$repo" ] || return 0
  [ -n "$(ls -A "$repo" 2>/dev/null)" ] || return 0
  # Never read a repository above REPO: a REPO with its .git gone must fail here, not audit /content.
  export GIT_CEILING_DIRECTORIES="${repo%/*}"
  out=$(git -C "$repo" worktree list --porcelain </dev/null) || return 4
  while IFS= read -r line; do
    case "$line" in
      "worktree "*) trees+=("${line#worktree }") ;;
      "HEAD "*) heads+=("${line#HEAD }") ;;
    esac
  done <<<"$out"
  [ "${#trees[@]}" -gt 0 ] && [ "${#heads[@]}" -gt 0 ] || return 4
  report() {
    [ -n "$2" ] || return 0
    found=1
    printf '%s:\n%s\n' "$1" "$2" >&2
  }
  for wt in "${trees[@]}"; do
    [ -d "$wt" ] || continue
    out=$(git -C "$wt" status --porcelain --untracked-files=no </dev/null) || return 4
    report "modified or staged in $wt" "$out"
    out=$(git -C "$wt" ls-files --others --exclude-standard </dev/null) || return 4
    report "untracked in $wt" "$out"
  done
  out=$(git -C "$repo" log --oneline --branches "${heads[@]}" --not --remotes -- </dev/null) || return 4
  report "commits not on any remote branch" "$out"
  out=$(git -C "$repo" stash list </dev/null) || return 4
  report "stashes" "$out"
  [ "$found" -eq 0 ] || return 3
  return 0
}

main "${1:?usage: audit-unsaved.sh REPO}"
exit $?
