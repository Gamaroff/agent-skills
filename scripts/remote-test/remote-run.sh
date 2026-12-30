#!/usr/bin/env bash
# remote-run.sh — runs ON the test server, from the synced tree; run.sh starts it over ssh.
#
# Usage: remote-run.sh RUN_DIR IMAGE TIMEOUT_MIN HEARTBEAT_S SCRIPT...
#
# Starts the run's container and stops it when the client stops sending lines: on end of input, or
# after HEARTBEAT_S seconds with none. A laptop whose ssh session dropped must not leave a container
# running and the branch's lock held until a person finds it. run.sh sends a line every 30 s.
#
# Exit status: docker run's own; 2 on bad arguments.
set -uo pipefail

bad() {
  echo "remote-run.sh: $1" >&2
  exit 2
}

[ $# -ge 5 ] || bad "usage: remote-run.sh RUN_DIR IMAGE TIMEOUT_MIN HEARTBEAT_S SCRIPT..."
run_dir=$1 image=$2 tmo=$3 hb=$4
shift 4
[[ "$run_dir" =~ ^agent-skills-test-[a-z0-9-]+$ ]] || bad "bad run directory name '$run_dir'"
[[ "$image" =~ ^agent-skills-test:[A-Za-z0-9._-]+$ ]] || bad "bad image '$image'"
[[ "$tmo" =~ ^[0-9]{1,4}$ ]] || bad "bad timeout '$tmo'"
[[ "$hb" =~ ^[1-9][0-9]{0,4}$ ]] || bad "bad heartbeat '$hb'"
for s in "$@"; do
  [[ "$s" =~ ^[A-Za-z0-9:._-]+$ && "$s" != -* ]] || bad "bad script name '$s'"
done

# The container's name is the branch's, so the next run takes it again. docker writes this run's
# container id here, outside the synced tree, and nothing stops a container that is not that one.
cid_dir=$(mktemp -d) || bad "cannot make a directory for the container id"
cidfile=$cid_dir/cid

# The bound is enforced here: `timeout` runs the scripts in the container and kills their process
# group, and `--init` reaps what they leave behind. `</dev/null`: the container must not read the
# client's lines.
docker run --rm --init --name "$run_dir" --cidfile "$cidfile" --user "$(id -u):$(id -g)" --cpu-shares 128 \
  -v "$PWD:/work" -w /work -e HOME=/home/node -e CI=true -e GIT_CONFIG_COUNT=1 \
  -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0='*' \
  "$image" timeout -k 30s "${tmo}m" bash scripts/remote-test/container.sh "$@" </dev/null &
run_pid=$!

# own_there: 0 when this run's container exists, or docker cannot say. No id yet: nothing of ours.
own_there() {
  local cid ids
  cid=$(cat "$cidfile" 2>/dev/null)
  [ -n "$cid" ] || return 1
  ids=$(docker ps -a -q --filter "id=$cid" 2>/dev/null) || return 0
  [ -n "$ids" ]
}

# stop_own: kill this run's container, only when docker shows that it exists. While it does, the
# name is its own.
stop_own() {
  local cid
  cid=$(cat "$cidfile" 2>/dev/null)
  [ -n "$cid" ] || return 1
  [ -n "$(docker ps -a -q --filter "id=$cid" 2>/dev/null)" ] || return 1
  docker kill "$run_dir" >/dev/null 2>&1
}

# stop_own_retried TRIES: the one way this run's container is stopped, by the watcher and at the end
# of the run. Retried: a client that vanishes during start-up can do so before the container exists,
# and a loaded docker can fail a kill or a listing. TRIES, a second apart, is the bound, so that a
# dead daemon does not keep this for ever. 0 when a kill landed; 1 when there is nothing of this
# run's left to stop, or the tries ran out.
stop_own_retried() {
  for _ in $(seq "$1"); do
    stop_own && return 0
    kill -0 "$run_pid" 2>/dev/null || own_there || return 1
    sleep 1
  done
  return 1
}

# note TEXT: to a file in the run directory, which outlives the client, then to the client.
note() {
  echo "$(date '+%F %T') $1" >>watchdog.log 2>/dev/null
  echo "watchdog: $1" >&2
}

# The watcher reads fd 3, a copy of this script's input. A background subshell's own stdin is
# /dev/null here (no job control), so reading it would end at once and stop every run.
exec 3<&0
(
  while IFS= read -r -t "$hb" -u 3 _; do :; done
  # The `docker run` client can be gone with its container still running, so both are asked.
  kill -0 "$run_pid" 2>/dev/null || own_there || exit 0
  # From here on the watcher must finish: the run ending under the kill would otherwise end it too.
  trap '' TERM
  # Kill first, report after: a silenced client stops draining, and a write to a full pipe blocks.
  if stop_own_retried 600; then
    note "the client sent nothing (end of input, or ${hb}s of silence); stopped $run_dir"
  elif own_there; then
    note "the client sent nothing, and $run_dir could not be stopped"
  fi
) &
watch_pid=$!

wait "$run_pid"
status=$?
kill "$watch_pid" 2>/dev/null
# The client can end and leave its container running (a closed output, a docker error). The name is the
# branch's, and the next run needs it. Fewer tries than the watcher's: a client may still be waiting
# for this exit status.
if stop_own_retried 30; then
  note "docker run ended and left $run_dir running; stopped it"
elif own_there; then
  note "docker run ended, and $run_dir could not be confirmed stopped"
fi
# The watcher may still be retrying a kill, and it needs the id. One still reading has ended above.
wait "$watch_pid" 2>/dev/null
rm -rf "$cid_dir"
exit "$status"
