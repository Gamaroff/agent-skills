#!/usr/bin/env bash
# run.sh — run root npm scripts on the shared LAN server instead of this machine.
#
# Usage (via package.json):
#   npm run test:remote                          # ci:fast on the server
#   npm run test:remote -- --run eval:all        # any root script; --run repeats
#   TEST_LOCAL=1 npm run test:remote             # the same scripts, on this machine
#   npm run test:remote -- --reap 7              # remove stale per-branch directories (days)
#   npm run test:remote -- --unlock              # remove this branch's lock, only when it is stale
#   npm run test:remote -- --prune-images        # remove old agent-skills-test image tags
#   npm run test:remote -- --reclaim             # remove a dead run of this laptop: container and lock
#
# Options: --run SCRIPT   --host USER@HOST   --timeout-min N   --reap DAYS   --unlock
#          --reclaim   --prune-images   -h|--help
# Environment: TEST_REMOTE_HOST (default ci@192.168.1.249), TEST_REMOTE_TIMEOUT_MIN (default 30; 75 with --run ci),
#              TEST_REMOTE_LOCK_MARGIN_MIN (default 10), TEST_LOCAL=1 (run here; the only way to
#              run locally), TEST_REMOTE_MAX_LOAD (default: the host's core count),
#              TEST_REMOTE_LOAD_WAIT_MIN (default 10), TEST_REMOTE_HEARTBEAT_S (default 120, at
#              least 60).
#
# A run takes a lock on the server (~/<run dir>.lock) before it syncs, so two runs on one branch
# cannot overlap. While it runs, the laptop sends the server a line every 30 s; when the lines stop
# for TEST_REMOTE_HEARTBEAT_S the server stops the container itself. A lock whose run died is stale
# once its run's timeout plus the margin has passed; a run refuses and names --reclaim when the dead
# owner is this laptop, else --unlock, which removes only a stale lock.
#
# A host whose 1-minute load is at or above TEST_REMOTE_MAX_LOAD, or that does not answer a load or
# container read within 20 s, is waited for, one check a minute; after TEST_REMOTE_LOAD_WAIT_MIN the
# run ends with 75 and nothing synced. A red run prints the
# host's load at its start and at its end.
#
# Exit status is the run's own: 0 green, the failing script's code on red, 2 on a usage error,
# 1 when the server is unreachable (never a silent fall back to local), 75 when the host stayed
# busy, 124 on the timeout.
#
# The server is shared and also a gaming PC. The container runs at a low CPU weight, every path
# stays under the SSH user's home, and nothing is pruned globally.
#
# STATUS is captured on the line after the ssh call. Never put a trailing `echo`, an `|| true`,
# a pipe into tail or grep, or a `&&` chain in a case arm between the run and the final exit.
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
# shellcheck source=scripts/remote-test/server-lib.sh
source "$REPO_ROOT/scripts/remote-test/server-lib.sh"
# shellcheck source=scripts/lib/sync-worktree.sh
source "$REPO_ROOT/scripts/lib/sync-worktree.sh"

HOST="${TEST_REMOTE_HOST:-ci@192.168.1.249}"
# Empty until the scripts are known: the default depends on them (see below).
TIMEOUT_MIN="${TEST_REMOTE_TIMEOUT_MIN:-}"
SCRIPTS=()
REAP_DAYS=""
UNLOCK=0
PRUNE_IMAGES=0
RECLAIM=0
LOCK_MARGIN_MIN="${TEST_REMOTE_LOCK_MARGIN_MIN:-10}"
# Empty means the host's core count, which is known only once the host is asked.
MAX_LOAD="${TEST_REMOTE_MAX_LOAD:-}"
LOAD_WAIT_MIN="${TEST_REMOTE_LOAD_WAIT_MIN:-10}"
LOAD_POLL_S="${TEST_REMOTE_LOAD_POLL_S:-60}" # set by the tests, and by nothing else
LOAD_READ_S="${TEST_REMOTE_LOAD_READ_S:-20}" # the bound on each load and container read; likewise
HEARTBEAT_S="${TEST_REMOTE_HEARTBEAT_S:-120}"
HEARTBEAT_SEND_S="${TEST_REMOTE_HEARTBEAT_SEND_S:-30}" # set by the tests, and by nothing else

usage_error() {
  echo "✗ $1" >&2
  echo "  usage: test:remote [--run SCRIPT]... [--host USER@HOST] [--timeout-min N] [--reap DAYS | --unlock | --reclaim | --prune-images]" >&2
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --run)
      # The name is spliced into a remote shell command, so only a plain script name passes.
      [[ "${2:-}" =~ ^[A-Za-z0-9:._-]+$ ]] || usage_error "--run needs an npm script name, got '${2:-}'"
      [[ "$2" != -* ]] || usage_error "--run name must not start with '-', got '$2'"
      SCRIPTS+=("$2")
      shift 2
      ;;
    --host)
      # An option with no value would make `shift 2` fail and the loop spin forever.
      [ $# -ge 2 ] || usage_error "--host needs a USER@HOST value"
      HOST="$2"
      shift 2
      ;;
    --timeout-min)
      [ $# -ge 2 ] || usage_error "--timeout-min needs a number of minutes"
      TIMEOUT_MIN="$2"
      shift 2
      ;;
    --reap)
      REAP_DAYS="${2:-}"
      [[ "$REAP_DAYS" =~ ^[0-9]+$ ]] || usage_error "--reap needs a whole number of days, got '$REAP_DAYS'"
      shift 2
      ;;
    --unlock)
      UNLOCK=1
      shift
      ;;
    --prune-images)
      PRUNE_IMAGES=1
      shift
      ;;
    --reclaim)
      RECLAIM=1
      shift
      ;;
    -h | --help)
      # The header is every comment line after the shebang, up to the first line that is not one.
      awk 'NR > 1 { if ($0 !~ /^#/) exit; print }' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *)
      usage_error "unknown argument '$1'"
      ;;
  esac
done

[[ "$HOST" =~ ^[A-Za-z0-9._@:-]+$ && "$HOST" != -* ]] || usage_error "host '$HOST' is not a plain USER@HOST"
# The default limit fits the longest script asked for (obs #214). `ci` is the merge gate (ci:fast
# plus eval:all, validate:all and the lint lanes); on the server it takes 40-60 minutes, and a 30
# minute default killed it twice mid-suite with no test failed. --timeout-min and
# TEST_REMOTE_TIMEOUT_MIN still win.
if [ -z "$TIMEOUT_MIN" ]; then
  TIMEOUT_MIN=30
  # The length guard keeps an empty array from tripping `set -u` on bash 3.2.
  if [ "${#SCRIPTS[@]}" -gt 0 ]; then
    for s in "${SCRIPTS[@]}"; do
      [ "$s" = ci ] && TIMEOUT_MIN=75
    done
  fi
fi
# At most four digits, and base 10: a leading zero ("08") is invalid octal to bash arithmetic.
[[ "$TIMEOUT_MIN" =~ ^[0-9]{1,4}$ && "$((10#$TIMEOUT_MIN))" -gt 0 ]] || usage_error "timeout '$TIMEOUT_MIN' must be a positive whole number of minutes (1 to 9999)"
TIMEOUT_MIN=$((10#$TIMEOUT_MIN))
[[ "$LOCK_MARGIN_MIN" =~ ^[0-9]{1,4}$ ]] || usage_error "TEST_REMOTE_LOCK_MARGIN_MIN '$LOCK_MARGIN_MIN' must be a whole number of minutes (0 to 9999)"
LOCK_MARGIN_MIN=$((10#$LOCK_MARGIN_MIN))
[[ -z "$MAX_LOAD" || "$MAX_LOAD" =~ ^[0-9]{1,4}(\.[0-9]{1,2})?$ ]] || usage_error "TEST_REMOTE_MAX_LOAD '$MAX_LOAD' must be a load figure, such as 8 or 6.5"
[[ "$LOAD_WAIT_MIN" =~ ^[0-9]{1,3}$ ]] || usage_error "TEST_REMOTE_LOAD_WAIT_MIN '$LOAD_WAIT_MIN' must be a whole number of minutes (0 to 999)"
LOAD_WAIT_MIN=$((10#$LOAD_WAIT_MIN))
# Twice the send interval at least: at or below it, the server would stop a healthy run.
[[ "$HEARTBEAT_SEND_S" =~ ^[1-9][0-9]?$ ]] || usage_error "TEST_REMOTE_HEARTBEAT_SEND_S '$HEARTBEAT_SEND_S' must be 1 to 99 seconds"
[[ "$HEARTBEAT_S" =~ ^[0-9]{1,5}$ && "$((10#$HEARTBEAT_S))" -ge $((2 * HEARTBEAT_SEND_S)) ]] || usage_error "TEST_REMOTE_HEARTBEAT_S '$HEARTBEAT_S' must be a whole number of seconds, at least $((2 * HEARTBEAT_SEND_S))"
HEARTBEAT_S=$((10#$HEARTBEAT_S))

# --unlock, --reclaim and --prune-images each stand alone: with each other, with --reap and with
# --run. (--reap with --run is as it always was: the reap runs and the scripts are ignored.)
MODES=0
[ "$UNLOCK" = 1 ] && MODES=$((MODES + 1))
[ "$PRUNE_IMAGES" = 1 ] && MODES=$((MODES + 1))
[ "$RECLAIM" = 1 ] && MODES=$((MODES + 1))
if [ "$MODES" -gt 0 ]; then
  [ "$MODES" -eq 1 ] || usage_error "--unlock, --reclaim and --prune-images cannot be combined"
  [ -z "$REAP_DAYS" ] || usage_error "--unlock, --reclaim and --prune-images cannot be combined with --reap"
  [ "${#SCRIPTS[@]}" -eq 0 ] || usage_error "--unlock, --reclaim and --prune-images cannot be combined with --run"
fi

[ "${#SCRIPTS[@]}" -gt 0 ] || SCRIPTS=("ci:fast")

# The current image tag names the Dockerfile's content, so a changed Dockerfile builds a new tag.
IMAGE="agent-skills-test:$(sha256sum "$REPO_ROOT/scripts/remote-test/Dockerfile" | cut -c1-12)"
LOCKCTL="$REPO_ROOT/scripts/remote-test/lockctl.sh"

# --- local escape ---------------------------------------------------------------------------
if [ "${TEST_LOCAL:-}" = "1" ]; then
  echo "▶ TEST_LOCAL=1: running on this machine: ${SCRIPTS[*]}"
  cd "$REPO_ROOT" || exit 1
  for s in "${SCRIPTS[@]}"; do
    npm run "$s"
    STATUS=$?
    if [ "$STATUS" -ne 0 ]; then
      echo "✗ npm run $s failed (exit $STATUS)" >&2
      exit "$STATUS"
    fi
  done
  exit 0
fi

# --- reachability: loud, never a silent fall back ---------------------------------------------
if ! server_ready "$HOST" rsync; then
  {
    echo "✗ test server $HOST is unreachable, or lacks rsync or a working docker."
    echo "  Not running locally. Set TEST_LOCAL=1 to run on this machine, or TEST_REMOTE_HOST to use another server."
  } >&2
  exit 1
fi

# --- reap -------------------------------------------------------------------------------------
if [ -n "$REAP_DAYS" ]; then
  echo "▶ removing agent-skills-test-* directories under $HOST:~ untouched for $REAP_DAYS day(s)"
  # A directory with a running container of the same name is skipped. A run touches its directory
  # at start, because `rsync -a` copies the local repo root's mtime onto it. A `*.lock` directory is
  # never reaped: it is a run's live record, and only --unlock removes a stale one.
  ssh -o BatchMode=yes "$HOST" bash -s -- "$REAP_DAYS" <<'REAP_SCRIPT'
set -o pipefail # a failed search for directories must not read as "none found"
days=$1
running=$(docker ps --format '{{.Names}}') || { echo "docker ps failed: not reaping, a live run could not be told from a stale directory" >&2; exit 1; }
find "$HOME" -maxdepth 1 -type d -name 'agent-skills-test-*' ! -name '*.lock' -mtime +"$days" -print | {
  failed=0
  while IFS= read -r d; do
    case $'\n'"$running"$'\n' in
      *$'\n'"${d##*/}"$'\n'*) echo "skipped (a container is running): $d"; continue ;;
    esac
    echo "$d"
    rm -rf -- "$d" || failed=1
  done
  exit "$failed"
}
status=$?
# The temporary file of a lock take that was killed before it could clean up.
find "$HOME" -maxdepth 1 -type f -name '.agent-skills-test-*.take.*' -mtime +"$days" -print -delete || status=1
exit "$status"
REAP_SCRIPT
  STATUS=$?
  exit "$STATUS"
fi

# --- per-branch directory ---------------------------------------------------------------------
# Keyed on the branch, or on the commit when detached (worktree_run_key in sync-worktree.sh).
RUN_DIR="agent-skills-test-$(worktree_run_key "$REPO_ROOT")"

# --- --unlock and --prune-images: one lockctl call on the server, then done --------------------
# lockctl.sh travels on ssh stdin (`bash -s -- <op> ...`). Its exit codes are listed in its header.
if [ "$UNLOCK" = 1 ]; then
  echo "▶ $HOST:~/$RUN_DIR.lock  --unlock (a margin of ${LOCK_MARGIN_MIN}m after the owner's own timeout)"
  ssh -o BatchMode=yes "$HOST" bash -s -- unlock "$RUN_DIR" "$LOCK_MARGIN_MIN" <"$LOCKCTL"
  STATUS=$?
  case "$STATUS" in
    0) ;;
    30) echo "  nothing to unlock for this branch." >&2 ;;
    32) echo "✗ the lock was not removed: it may belong to a live run. Wait for it, then try again." >&2 ;;
    33) echo "✗ the lock was not removed: its owner file cannot be read or is not valid, so it never goes stale. A run that is still syncing or building has no container to see, so first make sure nobody is testing this branch. Then remove it by hand: ssh $HOST \"chmod u+rwx ~/$RUN_DIR.lock && rm -rf ~/$RUN_DIR.lock\"" >&2 ;;
    *) echo "✗ --unlock failed (status $STATUS)" >&2 ;;
  esac
  exit "$STATUS"
fi
if [ "$PRUNE_IMAGES" = 1 ]; then
  echo "▶ $HOST: removing agent-skills-test image tags other than $IMAGE and those a running container uses"
  ssh -o BatchMode=yes "$HOST" bash -s -- prune "$IMAGE" <"$LOCKCTL"
  STATUS=$?
  exit "$STATUS"
fi

# --- is the lock's owner a dead run of this machine? ------------------------------------------
# The owner string and the token carry this name. `tr` turns the trailing newline into "-", so a
# bare `hostname -s` never compares equal to either.
this_host() { hostname -s 2>/dev/null | tr -c 'A-Za-z0-9._-' '-'; }

# etime_seconds "[[dd-]hh:]mm:ss": the seconds `ps -o etime=` means.
etime_seconds() {
  local t=${1//[[:space:]]/} days=0 total=0 part
  [[ "$t" =~ ^([0-9]+-)?([0-9]+:){1,2}[0-9]+$ ]] || return 1
  if [[ "$t" == *-* ]]; then
    days=${t%%-*}
    t=${t#*-}
  fi
  local IFS=:
  for part in $t; do total=$((total * 60 + 10#$part)); done
  echo $((10#$days * 86400 + total))
}

# reclaimable DESCRIBE_OUTPUT: 0 when the owner is this machine and its process is gone. Sets
# RECLAIM_TOKEN on success and RECLAIM_WHY on refusal. Anything that cannot be told is a refusal.
RECLAIM_TOKEN="" # gitleaks:allow — an empty variable; the rule reads the next line as its value
RECLAIM_WHY=""
reclaimable() {
  local who token host pid elapsed secs started
  who=$(printf '%s\n' "$1" | sed -n 's/^owner=//p' | head -n 1)
  token=$(printf '%s\n' "$1" | sed -n 's/^token=//p' | head -n 1)
  # The token is spliced into a remote command, so only the shape this script writes passes.
  if ! [[ "$who" =~ ^([A-Za-z0-9._-]+)/pid-([0-9]{1,9})$ ]]; then
    RECLAIM_WHY="the lock's owner cannot be read"
    return 1
  fi
  host=${BASH_REMATCH[1]}
  pid=${BASH_REMATCH[2]}
  if ! [[ "$token" =~ ^[A-Za-z0-9._-]+-([0-9]{1,12})$ ]]; then
    RECLAIM_WHY="the lock's token cannot be read"
    return 1
  fi
  started=${BASH_REMATCH[1]}
  if [ "$host" != "$(this_host)" ]; then
    RECLAIM_WHY="the lock belongs to another machine (owner $who)"
    return 1
  fi
  # `ps`, not `kill -0`: a process of another user refuses the signal and would look dead.
  [ -n "$(ps -o etime= -p $$ 2>/dev/null)" ] || { RECLAIM_WHY="ps cannot say whether its owner is running"; return 1; }
  elapsed=$(ps -o etime= -p "$pid" 2>/dev/null)
  if [ -n "$elapsed" ]; then
    secs=$(etime_seconds "$elapsed") || { RECLAIM_WHY="ps cannot say when its owner $who started"; return 1; }
    # A process that started after the lock was taken is another one under a reused pid.
    if [ $(($(date +%s) - secs)) -le $((10#$started + 2)) ]; then
      RECLAIM_WHY="its owner is still running here (pid $pid)"
      return 1
    fi
  fi
  RECLAIM_TOKEN=$token
  return 0
}

lock_describe() { ssh -o BatchMode=yes -o ConnectTimeout=10 "$HOST" bash -s -- describe "$RUN_DIR" "$LOCK_MARGIN_MIN" <"$LOCKCTL"; }

# manual_clear: the one line that removes both, for a run this laptop cannot show to be dead.
manual_clear() { echo "ssh $HOST \"docker rm -f $RUN_DIR; chmod u+rwx ~/$RUN_DIR.lock; rm -rf ~/$RUN_DIR.lock\""; }

if [ "$RECLAIM" = 1 ]; then
  echo "▶ $HOST:~/$RUN_DIR  --reclaim (the container and the lock of a dead run of this machine)"
  OUT=$(lock_describe)
  STATUS=$?
  case "$STATUS" in
    0) ;;
    30)
      echo "  nothing to reclaim: no run holds the lock. A container left without one: ssh $HOST docker rm -f $RUN_DIR" >&2
      exit 30
      ;;
    *)
      echo "✗ --reclaim could not read the lock (status $STATUS); nothing was removed" >&2
      exit "$STATUS"
      ;;
  esac
  if ! reclaimable "$OUT"; then
    echo "✗ not reclaimed: $RECLAIM_WHY. Nothing was removed." >&2
    exit 32
  fi
  ssh -o BatchMode=yes "$HOST" bash -s -- reclaim "$RUN_DIR" "$RECLAIM_TOKEN" <"$LOCKCTL"
  STATUS=$?
  [ "$STATUS" -eq 0 ] || echo "✗ --reclaim failed (status $STATUS)" >&2
  exit "$STATUS"
fi

echo "▶ $HOST:~/$RUN_DIR  scripts: ${SCRIPTS[*]}  (timeout ${TIMEOUT_MIN}m)"

# Two layers keep two runs off one branch. The lock (taken below, before the sync) is the one that
# covers the whole window; this container-name check is the second layer. The container is named
# after the run directory, so a container of that name means a run is executing in it, or one was
# left behind by a crash, and the sync is refused: `rsync --delete` would rewrite the tree under it.
# Every load and container read goes through here and is bounded: a loaded docker daemon can hang
# `docker ps`, and that must not hold a run past its wait. What had arrived when the bound ended the
# call is kept; a status of 124 or 137 says the bound ended it. ssh's own connect limit is set past
# the bound: the shorter one would end a slow handshake as 255, which reads as "cannot be read".
load_ssh() {
  timeout --foreground -k 5 "$LOAD_READ_S" ssh -o BatchMode=yes -o ConnectTimeout="$((LOAD_READ_S + 10))" "$HOST" "$1"
}
# named_containers: the ids of the containers named after the run directory; fails when docker could
# not be asked, or gave no answer inside the bound.
named_containers() { load_ssh "docker ps -a -q --filter name=^/${RUN_DIR}\$"; }
check_failed() {
  echo "✗ could not check $HOST for a running or stale container named $RUN_DIR" >&2
  exit 1
}
# busy_wait REASON ADVICE: one more wait for a busy host, or exit 75 once LOAD_WAIT_MIN waits are
# spent. The container checks and the load reads share the one budget, counted in WAITS.
WAITS=0
busy_wait() {
  if [ "$WAITS" -ge "$LOAD_WAIT_MIN" ]; then
    echo "✗ host-busy: $1 for ${LOAD_WAIT_MIN}m; nothing was synced. $2" >&2
    exit 75
  fi
  echo "⏳ host-busy: $1; checking again in ${LOAD_POLL_S}s, for up to ${LOAD_WAIT_MIN}m"
  WAITS=$((WAITS + 1))
  sleep "$LOAD_POLL_S"
}
# check_containers: sets EXISTING. A check the bound ended (124 or 137) is a busy host, waited for;
# any other failure ends the run. It returns only with an answer: nothing is synced without one.
check_containers() {
  local status
  while :; do
    EXISTING=$(named_containers)
    status=$?
    case "$status" in
      0) return 0 ;;
      124 | 137) busy_wait "the host did not answer the container check (each read is given ${LOAD_READ_S}s)" "Wait, then run again." ;;
      *) check_failed ;;
    esac
  done
}
check_containers
if [ -n "$EXISTING" ]; then
  # Judged from the lock: only its owner says whether the run that started the container is dead.
  HINT="Wait for it. If you know that run is dead, remove its container and lock with: $(manual_clear)"
  if OUT=$(lock_describe) && reclaimable "$OUT"; then
    HINT="Its run is dead (this machine, its process is gone). Clear the container and lock with: npm run test:remote -- --reclaim"
  fi
  {
    echo "✗ a container named $RUN_DIR already exists on $HOST: another run is using ~/$RUN_DIR, or one was left behind."
    echo "  $HINT"
  } >&2
  exit 1
fi

# --- the host's load: waited for before anything is taken or synced ----------------------------
# One call: "<1-minute load> <cores>" on the first line, then the running containers for the reader.
LOAD_LINE='read -r l1 _ </proc/loadavg && printf "%s %s\n" "$l1" "$(nproc)"'
host_load() { load_ssh "$LOAD_LINE; docker ps --format \"  {{.Names}} {{.Status}}\""; }

# read_load SAMPLE: sets LOAD and CORES from the sample's first line; 1 when it is not two numbers.
read_load() {
  LOAD=""
  CORES=""
  read -r LOAD CORES <<<"${1%%$'\n'*}"
  [[ "$LOAD" =~ ^[0-9]+(\.[0-9]+)?$ && "$CORES" =~ ^[1-9][0-9]*$ ]]
}

LOAD_START=unreadable
while :; do
  SAMPLE=$(host_load)
  SAMPLE_STATUS=$?
  if read_load "$SAMPLE"; then
    LOAD_START="$LOAD on $CORES cores"
    THRESHOLD=${MAX_LOAD:-$CORES}
    echo "▶ server load before the run: $LOAD_START (threshold $THRESHOLD)"
    [[ "$SAMPLE" != *$'\n'* ]] || printf '%s\n' "${SAMPLE#*$'\n'}"
    awk -v l="$LOAD" -v t="$THRESHOLD" 'BEGIN { exit !(l >= t) }' || break
    BUSY="load $LOAD on $CORES cores, at or above $THRESHOLD"
  elif [ "$WAITS" -eq 0 ] && [ "$SAMPLE_STATUS" != 124 ] && [ "$SAMPLE_STATUS" != 137 ]; then
    echo "⚠ could not read the host's load; running anyway"
    break
  elif [ "$LOAD_START" != unreadable ]; then
    # After a busy reading, a host that does not answer is more likely busier than free.
    BUSY="the host stopped answering after $LOAD_START (threshold $THRESHOLD)"
  else
    # No answer inside the bound is a loaded host, not one whose load cannot be read.
    BUSY="the host does not answer (each read is given ${LOAD_READ_S}s)"
  fi
  busy_wait "$BUSY" "Wait, or set TEST_REMOTE_MAX_LOAD."
done

# --- the lock: taken before the sync, released by one cleanup on every exit path ----------------
# The take also creates the run directory. It returns its own verdict by exit status, in this one
# call: 0 taken, 10 held or cannot be read (owner and state on stdout), 11 the owner file could not be written, 12 the
# directory or its lock could not be created; anything else (255: ssh failed) is "could not take the lock",
# which is neither "held" nor "free".
LOCK_TOKEN="$(hostname -s 2>/dev/null | tr -c 'A-Za-z0-9._-' '-')-$$-$(date +%s)"
LOCK_HELD=0
RUN_STARTED=0
SIGNALLED=0

release_lock() {
  [ "$LOCK_HELD" = 1 ] || return 0
  LOCK_HELD=0
  local out rc
  out=$(ssh -o BatchMode=yes -o ConnectTimeout=10 "$HOST" bash -s -- release "$RUN_DIR" "$LOCK_TOKEN" <"$LOCKCTL" 2>&1)
  rc=$?
  if [ "$rc" -ne 0 ]; then
    # Reported, never swallowed, but the run's exit status is left alone: a green run is not turned
    # red by a leaked lock, which goes stale and is cleared by --unlock.
    {
      echo "⚠ could not release the lock ~/$RUN_DIR.lock on $HOST (status $rc)${out:+: $out}"
      if [ "$rc" = 20 ]; then
        echo "  Another run has it now, or its owner file cannot be read. See which with: npm run test:remote -- --unlock"
      else
        echo "  It goes stale after the run's timeout plus ${LOCK_MARGIN_MIN}m; clear it with: npm run test:remote -- --unlock"
      fi
    } >&2
  fi
  return 0
}

kill_remote_container() {
  ssh -o BatchMode=yes -o ConnectTimeout=10 "$HOST" "docker kill $RUN_DIR" >/dev/null 2>&1 || true
}

# One cleanup, installed once: a second `trap` on the same signal replaces the first. It runs after a
# normal exit, a failure and Ctrl-C or a TERM (the signal handler below turns those into `exit 130`).
HEARTBEAT_PID=""
stop_heartbeat() {
  [ -z "$HEARTBEAT_PID" ] || kill "$HEARTBEAT_PID" 2>/dev/null
  HEARTBEAT_PID=""
}

cleanup() {
  stop_heartbeat
  [ -z "$SYNC_EXCLUDES" ] || rm -f "$SYNC_EXCLUDES"
  if [ "$SIGNALLED" = 1 ] && [ "$RUN_STARTED" = 1 ]; then kill_remote_container; fi
  release_lock
}

# Every argument is one word: ssh joins its arguments with spaces and the server's shell splits them
# again, so a space in the owner description would shift the arguments after it.
LOCK_OUT=$(ssh -o BatchMode=yes "$HOST" bash -s -- take "$RUN_DIR" "$LOCK_TOKEN" "$TIMEOUT_MIN" "$(hostname -s 2>/dev/null | tr -c 'A-Za-z0-9._-' '-')/pid-$$" "$LOCK_MARGIN_MIN" <"$LOCKCTL")
LOCK_STATUS=$?
case "$LOCK_STATUS" in
  0) ;;
  10)
    # Parsed here, never printed raw: the owner file is the other run's data.
    LOCK_AGE=$(printf '%s\n' "$LOCK_OUT" | sed -n 's/^age_s=//p' | head -n 1)
    LOCK_STATE=$(printf '%s\n' "$LOCK_OUT" | sed -n 's/^state=//p' | head -n 1)
    LOCK_WHO=$(printf '%s\n' "$LOCK_OUT" | sed -n 's/^owner=//p' | head -n 1)
    LOCK_AGE_TXT=unknown
    [[ "$LOCK_AGE" =~ ^[0-9]+$ ]] && LOCK_AGE_TXT="$((LOCK_AGE / 60))m"
    if [ "$LOCK_STATE" = unknown ]; then
      {
        echo "✗ could not tell whether a run holds the lock ~/$RUN_DIR.lock on $HOST: owner ${LOCK_WHO:-unknown}, age $LOCK_AGE_TXT."
        echo "  Its owner file or docker could not be read, or the file is not valid. Try again; if this stays, see what can be read with: npm run test:remote -- --unlock"
      } >&2
      exit 1
    fi
    {
      echo "✗ another run holds the lock ~/$RUN_DIR.lock on $HOST: owner ${LOCK_WHO:-unknown}, age $LOCK_AGE_TXT."
      if reclaimable "$LOCK_OUT"; then
        echo "  Its run is dead (this machine, its process is gone). Clear it with: npm run test:remote -- --reclaim"
      elif [ "$LOCK_STATE" = stale ]; then
        echo "  Its run is gone (no container, past its timeout plus ${LOCK_MARGIN_MIN}m). Clear it with: npm run test:remote -- --unlock"
      else
        echo "  Wait for it to finish. A lock whose run died becomes stale after that run's timeout plus ${LOCK_MARGIN_MIN}m; then --unlock clears it."
        echo "  If you know that run is dead now, remove its container and lock with: $(manual_clear)"
      fi
    } >&2
    exit 1
    ;;
  11) echo "✗ did not take the lock on $HOST: could not write its owner file. Retry." >&2; exit 1 ;;
  12) echo "✗ could not create ~/$RUN_DIR or its lock on $HOST" >&2; exit 1 ;;
  *) echo "✗ could not take the lock on $HOST (status $LOCK_STATUS); not a held lock, the server did not answer as expected" >&2; exit 1 ;;
esac
# Armed only now: a run refused above never reaches this line, so it can never release another
# run's lock.
LOCK_HELD=1
trap cleanup EXIT
trap 'SIGNALLED=1; exit 130' INT TERM

# Asked again now that the lock is held: the load wait can be long, and a container can be left
# behind during it (a dead session's, whose lock is gone). The sync below would rewrite its tree.
# A wait here is spent holding the lock, so it is capped at three more: a lock held for a long
# TEST_REMOTE_LOAD_WAIT_MIN would read as stale to --unlock. The trap above gives it back on exit 75.
[ "$LOAD_WAIT_MIN" -le $((WAITS + 3)) ] || LOAD_WAIT_MIN=$((WAITS + 3))
check_containers
if [ -n "$EXISTING" ]; then
  {
    echo "✗ a container named $RUN_DIR appeared on $HOST since this run first looked, so nothing was synced."
    echo "  No run holds its lock. Once you know nobody is testing this branch: ssh $HOST docker rm -f $RUN_DIR"
  } >&2
  exit 1
fi

# --- sync: the tree as git sees it ------------------------------------------------------------
# The rules (what is excluded, and how a linked worktree's .git travels) live in the shared helper.
sync_worktree_to_remote "$REPO_ROOT" "$HOST:$RUN_DIR" || exit 1

# --- image: built on the server on first use, tagged by a hash of the Dockerfile --------------
ssh -o BatchMode=yes "$HOST" "touch \"\$HOME/$RUN_DIR\" && { docker image inspect $IMAGE >/dev/null 2>&1 || docker build -q -t $IMAGE \"\$HOME/$RUN_DIR/scripts/remote-test\" >/dev/null; }" || {
  echo "✗ could not build the test image $IMAGE on $HOST" >&2
  exit 1
}

# --- run --------------------------------------------------------------------------------------
# Only validated script names, the sanitised directory slug, a hex tag and two checked numbers are
# spliced below.
#
# The server side is remote-run.sh, from the tree just synced. It starts the container, named after
# the run directory, with the time limit inside it, and stops it when this session's lines stop. The
# name backs the guard above: a second run on the same directory is refused before its sync when the
# container exists, and fails here on the name otherwise. The local `timeout` below is a backstop one
# minute later: it only stops the ssh client, so on expiry, a dropped session (255) or Ctrl-C the
# named container is also killed from here.
REMOTE_CMD="cd \"\$HOME/$RUN_DIR\" && touch . && bash scripts/remote-test/remote-run.sh $RUN_DIR $IMAGE $TIMEOUT_MIN $HEARTBEAT_S ${SCRIPTS[*]}"

RUN_STARTED=1
# The lines come from a process substitution, not a pipeline: a shell waits for every part of a
# pipeline, and the writer would notice the end only at its next line, up to 30 s later.
exec 4< <(
  exec 2>/dev/null
  s=""
  trap '[ -z "$s" ] || kill "$s"; exit 0' TERM
  while :; do
    sleep "$HEARTBEAT_SEND_S" &
    s=$!
    wait "$s"
    # This script killed with no chance to clean up: stop sending, so that the server stops the run.
    kill -0 "$$" || exit 0
    echo || exit 0
  done
)
HEARTBEAT_PID=${!:-} # unset on bash 3.2, where the writer ends at its next line instead
timeout --foreground -k 1m "$((TIMEOUT_MIN + 1))m" ssh -o BatchMode=yes -o ServerAliveInterval=15 -o ServerAliveCountMax=4 "$HOST" "$REMOTE_CMD" <&4
STATUS=$?
stop_heartbeat
exec 4<&-
# 124 and 137 are the limit or a kill, 255 is a dropped ssh session; none of them says the remote
# container stopped. 125 (docker could not start it, e.g. the name is taken) is left alone: the
# container by that name belongs to another run.
if [ "$STATUS" -eq 124 ] || [ "$STATUS" -eq 137 ] || [ "$STATUS" -eq 255 ]; then
  echo "✗ the run ended with status $STATUS (its ${TIMEOUT_MIN}-minute limit, a kill, or a dropped ssh session); stopping container $RUN_DIR on $HOST" >&2
  kill_remote_container
fi
# A red verdict is read against the host it ran on. Read after the kill above, which a slow host must
# not delay (the 1-minute average still shows the run), bounded, and with no docker call, which a
# loaded daemon can hang. A host that does not answer reads as unreadable.
if [ "$STATUS" -ne 0 ]; then
  LOAD_END=unreadable
  ! read_load "$(load_ssh "$LOAD_LINE" 2>/dev/null)" ||
    LOAD_END="$LOAD on $CORES cores"
  echo "▶ host load at start: $LOAD_START" >&2
  echo "▶ host load at end: $LOAD_END" >&2
fi
exit "$STATUS"
