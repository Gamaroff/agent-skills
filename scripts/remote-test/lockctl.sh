#!/usr/bin/env bash
# lockctl.sh — runs ON the test server. run.sh sends it over ssh stdin (`bash -s -- <op> ...`); it is
# never installed there. One file, so the staleness rule exists once and is testable here with a
# fake `docker` on PATH.
#
#   take    RUN_DIR TOKEN TIMEOUT_MIN OWNER_DESC [MARGIN_MIN]   make the run directory and take its lock
#   release RUN_DIR TOKEN                          remove the lock, only if the owner file holds TOKEN
#   unlock  RUN_DIR MARGIN_MIN                     remove the lock, only if it is stale
#   describe RUN_DIR MARGIN_MIN                    print the owner file, the age and the state
#   reclaim RUN_DIR SEEN_TOKEN                     remove the run's container, then its lock, only while
#                                                  the owner file still holds SEEN_TOKEN
#   prune  CURRENT_IMAGE                          remove old agent-skills-test image tags by explicit name
#
# The lock is the file ~/RUN_DIR.lock/owner, and a run holds it when its `ln` made that file. The
# directory alone is not the lock: `mkdir` is not exclusive everywhere. The server's own mkdir (uutils
# coreutils) can succeed for two callers at once, which let two runs hold one lock (bug 27).
# The owner file holds start (the SERVER's clock, so a skewed laptop cannot make a live lock look
# stale), the owner's own timeout_min, token and owner. It is written before it is linked, so it is
# never seen half-written.
# Stale = no container of the run's name AND now > start + (timeout_min + MARGIN_MIN) minutes. An
# owner file that cannot be read is never stale: guessing would risk removing a live run's lock. An
# empty lock directory is held by nobody.
#
# Exit codes — take: 0 taken, 10 held or cannot be read (owner and state on stdout), 11 owner file not
# written (nothing taken), 12 could not create. release: 0 released or already gone, 20 held by another
# owner or its owner cannot be read (left alone), 21 could not remove. unlock: 0 removed, 21 could not remove, 30 no lock
# (or released), 32 not removed (it may be live, or it changed while being checked), 33 not removed (no
# container, and an owner file that cannot be read or is not valid: it never goes stale). describe: 0
# printed, 30 no lock. reclaim: 0 container and lock removed, 21 the container or the lock could not be
# removed (the lock is kept while the container may be there), 30 no lock, 50 the owner changed
# (nothing further removed). prune: 0 done, 40 refused (a lock is held or cannot be read), 41 docker
# failed (nothing removed), 42 a tag could not be removed, 43 the locks could not be listed (nothing
# removed). Every op: 2 bad arguments.
#
# reclaim does not judge the owner: run.sh does, because only the laptop can tell whether the owner's
# process is alive. The token it passes is what ties that judgement to the lock being removed.
set -uo pipefail

op=${1:-}

now() { date +%s; }
lock_dir() { printf '%s/%s.lock' "$HOME" "$1"; }

# owner_field FILE KEY: the first value of KEY in the owner file, empty when absent or unreadable.
owner_field() { sed -n "s/^$2=//p" "$1" 2>/dev/null | head -n 1; }

# owner_valid FILE: true when lock_state can work out an age and a limit from the owner file.
owner_valid() {
  [[ "$(owner_field "$1" start)" =~ ^[0-9]{1,12}$ ]] && [[ "$(owner_field "$1" timeout_min)" =~ ^[0-9]{1,9}$ ]]
}

# lock_state RUN_DIR MARGIN_MIN: prints live | stale | unknown.
lock_state() {
  local f start tmo c
  f="$(lock_dir "$1")/owner"
  start=$(owner_field "$f" start)
  tmo=$(owner_field "$f" timeout_min)
  # Bounded digit counts, so the sum below cannot wrap (a clock reading is 10 digits today); 10# so a
  # leading zero is decimal, never octal.
  [[ "$start" =~ ^[0-9]{1,12}$ ]] || { echo unknown; return; }
  [[ "$tmo" =~ ^[0-9]{1,9}$ ]] || { echo unknown; return; }
  # A failed docker call cannot tell a live run from a dead one, so it is not "stale".
  c=$(docker ps -a -q --filter "name=^/$1\$") || { echo unknown; return; }
  [ -n "$c" ] && { echo live; return; }
  if [ "$(now)" -gt $((10#$start + (10#$tmo + 10#$2) * 60)) ]; then echo stale; else echo live; fi
}

# describe RUN_DIR MARGIN_MIN: the owner file, the age and the state, one key=value per line.
describe() {
  local d start
  d=$(lock_dir "$1")
  if [ -r "$d/owner" ]; then cat "$d/owner"; else echo "owner=(no readable owner file)"; fi
  start=$(owner_field "$d/owner" start)
  [[ "$start" =~ ^[0-9]{1,12}$ ]] && echo "age_s=$(($(now) - 10#$start))"
  echo "state=$(lock_state "$1" "$2")"
}

# drop_lock DIR: free the lock. Removing the owner file is what frees it; the directory goes only if it
# is still empty. Never `rm -rf`: a run that takes the lock between the two steps would lose it.
drop_lock() {
  rm -f -- "$1/owner" || return 1
  rmdir "$1" 2>/dev/null
  return 0
}

# unheld DIR: true only when nobody holds the lock, which it proves by removing the empty directory (or
# finding none). "I see no owner file" is not proof: a directory that cannot be searched looks the same.
unheld() { rmdir "$1" 2>/dev/null || [ ! -d "$1" ]; }

valid_run_dir() { [[ "$1" =~ ^agent-skills-test-[a-z0-9-]+$ ]]; }

case "$op" in
  take)
    run_dir=${2:-}; token=${3:-}; tmo=${4:-}; desc=${5:-}; margin=${6:-10}
    valid_run_dir "$run_dir" || { echo "bad run directory name '$run_dir'" >&2; exit 2; }
    [[ "$tmo" =~ ^[0-9]{1,4}$ ]] || { echo "bad timeout '$tmo'" >&2; exit 2; }
    [[ "$margin" =~ ^[0-9]{1,4}$ ]] || { echo "bad margin '$margin'" >&2; exit 2; }
    mkdir -p "$HOME/$run_dir" || exit 12
    d=$(lock_dir "$run_dir")
    # Written in full before it is linked, and in $HOME because a link cannot cross filesystems.
    tmp=$(mktemp "$HOME/.$run_dir.take.XXXXXX") || exit 11
    trap 'rm -f -- "$tmp"' EXIT
    printf 'start=%s\ntimeout_min=%s\ntoken=%s\nowner=%s\n' "$(now)" "$tmo" "$token" "$desc" >"$tmp" || exit 11
    # More than one try only because a release can remove the empty directory between the two commands.
    for _ in 1 2 3 4 5; do
      mkdir -p "$d" 2>/dev/null
      # `ln` onto a directory links inside it and succeeds, so that case is refused first.
      [ ! -d "$d/owner" ] && ln "$tmp" "$d/owner" 2>/dev/null && exit 0
      [ -e "$d/owner" ] && { describe "$run_dir" "$margin"; exit 10; }
    done
    # A directory that cannot be searched hides its owner file, so it counts as held, state unknown.
    # Asked only after every try: one that a release is just removing looks the same for a moment.
    [ -d "$d" ] && [ ! -x "$d" ] && { describe "$run_dir" "$margin"; exit 10; }
    exit 12
    ;;
  release)
    run_dir=${2:-}; token=${3:-}
    valid_run_dir "$run_dir" || { echo "bad run directory name '$run_dir'" >&2; exit 2; }
    d=$(lock_dir "$run_dir")
    unheld "$d" && exit 0
    held=$(owner_field "$d/owner" token)
    if [ -z "$token" ] || [ "$held" != "$token" ]; then
      echo "the lock $d is held by another owner, or its owner cannot be read; left in place"
      exit 20
    fi
    drop_lock "$d" || exit 21
    exit 0
    ;;
  unlock)
    run_dir=${2:-}; margin=${3:-}
    valid_run_dir "$run_dir" || { echo "bad run directory name '$run_dir'" >&2; exit 2; }
    [[ "$margin" =~ ^[0-9]{1,4}$ ]] || { echo "bad margin '$margin'" >&2; exit 2; }
    d=$(lock_dir "$run_dir")
    unheld "$d" && { echo "no run holds the lock $d"; exit 30; }
    seen=$(cat "$d/owner" 2>/dev/null)
    state=$(lock_state "$run_dir" "$margin")
    describe "$run_dir" "$margin"
    # Judging takes docker calls, and in that time the owner can release and a new run take the lock.
    # Read before asking whether it was released, so a release after the read cannot look like a change.
    still=$(cat "$d/owner" 2>/dev/null)
    unheld "$d" && { echo "the lock was released while it was being checked"; exit 30; }
    if [ "$state" = stale ]; then
      # Removing is safe only for the owner that was judged.
      if [ "$still" != "$seen" ]; then
        echo "not removed: the lock changed while it was being checked"
        exit 32
      fi
      drop_lock "$d" || exit 21
      echo "removed the stale lock $d"
      exit 0
    fi
    # Told apart from "may be live", because only here can a person be the one to remove it.
    if [ "$state" = unknown ] && ! owner_valid "$d/owner" && c=$(docker ps -a -q --filter "name=^/$run_dir\$") && [ -z "$c" ]; then
      echo "not removed: the owner file cannot be read or is not valid, so the lock can never be called stale"
      exit 33
    fi
    echo "not removed: the lock is $state (a run in its sync or build phase has no container yet, so only an expired lock is removed)"
    exit 32
    ;;
  describe)
    run_dir=${2:-}; margin=${3:-}
    valid_run_dir "$run_dir" || { echo "bad run directory name '$run_dir'" >&2; exit 2; }
    [[ "$margin" =~ ^[0-9]{1,4}$ ]] || { echo "bad margin '$margin'" >&2; exit 2; }
    unheld "$(lock_dir "$run_dir")" && exit 30
    describe "$run_dir" "$margin"
    exit 0
    ;;
  reclaim)
    run_dir=${2:-}; seen=${3:-}
    valid_run_dir "$run_dir" || { echo "bad run directory name '$run_dir'" >&2; exit 2; }
    [ -n "$seen" ] || { echo "reclaim needs the token that was judged" >&2; exit 2; }
    d=$(lock_dir "$run_dir")
    unheld "$d" && { echo "no run holds the lock $d"; exit 30; }
    if [ "$(owner_field "$d/owner" token)" != "$seen" ]; then
      echo "not reclaimed: the lock's owner changed"
      exit 50
    fi
    docker rm -f "$run_dir" >/dev/null 2>&1 # no such container is fine
    # A failed removal (the daemon is down) must not read as reclaimed: the container has to be gone.
    left=$(docker ps -a -q --filter "name=^/$run_dir\$") || { echo "not reclaimed: docker could not be read"; exit 21; }
    [ -z "$left" ] || { echo "not reclaimed: the container $run_dir could not be removed"; exit 21; }
    # Removing took docker calls, and in that time the lock can have changed hands.
    if [ "$(owner_field "$d/owner" token)" != "$seen" ]; then
      echo "not reclaimed: the lock's owner changed"
      exit 50
    fi
    drop_lock "$d" || { echo "not reclaimed: the lock $d could not be removed"; exit 21; }
    echo "reclaimed: the container and the lock of $run_dir"
    exit 0
    ;;
  prune)
    current=${2:-}
    [[ "$current" =~ ^agent-skills-test:[A-Za-z0-9._-]+$ ]] || { echo "bad image '$current'" >&2; exit 2; }
    # An empty lock directory is held by nobody, so it does not count. One that cannot be read does.
    locks=$(find "$HOME" -maxdepth 1 -type d -name 'agent-skills-test-*.lock' ! -empty -print)
    listed=$?
    if [ -n "$locks" ]; then
      echo "not pruning: a run holds a lock, or a lock cannot be read, and a run that has built its image but not yet started its container is not visible to docker:"
      printf '%s\n' "$locks"
      exit 40
    fi
    [ "$listed" -eq 0 ] || { echo "could not list the locks: not pruning, a run may hold one" >&2; exit 43; }
    running=$(docker ps --format '{{.Image}}') || { echo "docker ps failed: not pruning, a tag in use could not be told from an old one" >&2; exit 41; }
    images=$(docker images --format '{{.Repository}}:{{.Tag}}' agent-skills-test) || { echo "docker images failed: not pruning" >&2; exit 41; }
    failed=0
    while IFS= read -r tag; do
      [ -n "$tag" ] || continue
      case "$tag" in
        agent-skills-test:'<none>') echo "skipped (untagged): $tag"; continue ;;
        agent-skills-test:*) ;;
        *) continue ;;
      esac
      if [ "$tag" = "$current" ]; then echo "kept (current): $tag"; continue; fi
      case $'\n'"$running"$'\n' in
        *$'\n'"$tag"$'\n'*) echo "kept (in use): $tag"; continue ;;
      esac
      if docker rmi "$tag" >/dev/null; then echo "removed: $tag"; else echo "could not remove: $tag" >&2; failed=1; fi
    done <<<"$images"
    [ "$failed" -eq 0 ] || exit 42
    exit 0
    ;;
  *)
    echo "usage: lockctl.sh take|release|unlock|describe|reclaim|prune ..." >&2
    exit 2
    ;;
esac
