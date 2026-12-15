---
id: task.384.plan
title: "Implementation Plan: test:remote survives dropped connections and host load"
type: plan
task-ref: task.384.test-remote-dropped-connections-and-host-load.md
---

# Implementation Plan: test:remote survives dropped connections and host load

> Requirements and success criteria: [task.384.test-remote-dropped-connections-and-host-load.md](task.384.test-remote-dropped-connections-and-host-load.md)

## Overview

Three runner changes (load gate, server-side watchdog, reclaim), two test fixes and one `/finalise` block. Each phase is its own commit so a partial rollback is one `git revert`. Measure before building where the task says so: Phase 2 step 1 and Phase 4 step 2.

## Phase-by-Phase Implementation Guide

### Phase 1: Host load threshold and load evidence

**Files to modify:**
- `scripts/remote-test/run.sh` — replace the print at `:231`–`232`
  *(`ssh -o BatchMode=yes "$HOST" 'uptime; docker ps --format …'`)*.

**Exact changes:**

```bash
# one call: "<load1> <nproc>" on the first line, then the containers for the reader
host_load() {
  ssh -o BatchMode=yes -o ConnectTimeout=10 "$HOST" \
    'read -r l1 _ < /proc/loadavg && printf "%s %s\n" "$l1" "$(nproc)"; docker ps --format "  {{.Names}} {{.Status}}"'
}
```

- Compare as decimals without `bc`: `awk -v l="$L" -v t="$T" 'BEGIN{exit !(l>=t)}'`. Both `gawk` and `mawk` are in the container and on the laptop; this runs on the laptop.
- `TEST_REMOTE_MAX_LOAD` validated as `^[0-9]+(\.[0-9]+)?$`, `TEST_REMOTE_LOAD_WAIT_MIN` as `^[0-9]{1,3}$`; a bad value is `usage_error` (exit 2), like `--timeout-min`.
- Loop: sample; below → go on; at/above → print `⏳ host load {L} on {N} cores (threshold {T}); re-checking in 60s, up to {W}m`, `sleep 60`, re-sample. A sample that fails (`host_load` non-zero, or a first line that is not two numbers) prints `⚠ could not read the host's load; running anyway` and goes on.
- Give up: `echo "✗ host-busy: …" >&2; exit 75`. This is before `LOCK_OUT=$(… take …)` (`:279`), so no trap is armed and no lock exists.
- Keep `LOAD_START` for the end report. After `STATUS=$?` (`:340`): if `STATUS` ≠ 0, print `host load at start: $LOAD_START` and `host load at end: $(host_load | head -n1 || echo unreadable)`. Put it before the 124/137/255 kill so the reading is taken while the container may still run.
- The sleep must not be a foreground `sleep` in tests: make the interval `TEST_REMOTE_LOAD_POLL_S` (default 60), set to 0 by the tests.

**Stub:** the runner's stub `ssh` (`tests/test-remote-runner.test.js:42` *(`makeStubs`)*) gets a case for `/proc/loadavg` that prints `${STUB_LOAD:-0.10} ${STUB_NPROC:-8}`; a `STUB_LOAD_SEQ` file (one value per call, consumed in order) covers wait-then-clear.

### Phase 2: Server-side watchdog

**Step 1 — measure first.** On .249, from the laptop:

```bash
npm run test:remote -- --run ci:fast &      # note the RUN_DIR it prints
sleep 60; pkill -STOP -f 'ssh .*agent-skills-test-'   # client goes silent, TCP stays open
ssh ci@192.168.1.249 'docker ps --format "{{.Names}} {{.Status}}"'   # every 60 s for 10 min
pkill -CONT -f 'ssh .*agent-skills-test-'
```

Record what the server side does (container still running? for how long?) in the QA report. Expected from § 3: it keeps running. Use a scratch branch so the lock is yours.

**Files:**
- `scripts/remote-test/remote-run.sh` (new) — runs on the server, from the synced tree.

```bash
#!/usr/bin/env bash
# remote-run.sh RUN_DIR IMAGE TIMEOUT_MIN HEARTBEAT_S SCRIPT...
# Runs ON the server. Starts the run's container and stops it when the laptop's ssh session stops
# sending heartbeats (EOF, or none for HEARTBEAT_S): a dropped client must not leave an orphan.
set -uo pipefail
run_dir=$1 image=$2 tmo=$3 hb=$4; shift 4
[[ "$run_dir" =~ ^agent-skills-test-[a-z0-9-]+$ ]] || exit 2
[[ "$image" =~ ^agent-skills-test:[A-Za-z0-9._-]+$ ]] || exit 2
[[ "$tmo" =~ ^[0-9]{1,4}$ && "$hb" =~ ^[0-9]{1,5}$ ]] || exit 2
docker run --rm --init --name "$run_dir" --user "$(id -u):$(id -g)" --cpu-shares 128 \
  -v "$PWD:/work" -w /work -e HOME=/home/node -e CI=true -e GIT_CONFIG_COUNT=1 \
  -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0='*' \
  "$image" timeout -k 30s "${tmo}m" bash scripts/remote-test/container.sh "$@" </dev/null &
run_pid=$!
(
  while IFS= read -r -t "$hb" _; do :; done
  kill -0 "$run_pid" 2>/dev/null || exit 0
  echo "watchdog: no heartbeat for ${hb}s; stopping $run_dir" >&2
  docker kill "$run_dir" >/dev/null 2>&1
) &
watch_pid=$!
wait "$run_pid"; status=$?
kill "$watch_pid" 2>/dev/null
exit "$status"
```

Points to keep:
- `docker run … </dev/null`: the container must not eat the heartbeat stream.
- `read -t` returns non-zero on both EOF and timeout, so one loop covers both.
- The arguments are exactly today's `REMOTE_CMD` (`run.sh:336`); diff them when moving.
- Validate the script names the same way `run.sh` already does before splicing (`--run` validation, `run.sh` usage row "`[A-Za-z0-9:._-]`").

- `scripts/remote-test/run.sh` — replace `:336`–`339`:

```bash
REMOTE_CMD="cd \"\$HOME/$RUN_DIR\" && touch . && bash scripts/remote-test/remote-run.sh $RUN_DIR $IMAGE $TIMEOUT_MIN $HEARTBEAT_S ${SCRIPTS[*]}"
RUN_STARTED=1
{ while sleep 30; do echo; done; } | timeout --foreground -k 1m "$((TIMEOUT_MIN + 1))m" \
  ssh -o BatchMode=yes -o ServerAliveInterval=15 -o ServerAliveCountMax=4 "$HOST" "$REMOTE_CMD"
STATUS=${PIPESTATUS[1]}
```

The heartbeat subshell must die with the pipeline: when ssh exits the writer gets SIGPIPE on its next `echo` (≤ 30 s). If that 30 s tail is visible in tests, run the writer as a background job writing to a fifo and kill it after `wait`. `STATUS` must come from the `timeout`/ssh element, not the writer — the existing 255 test (`tests/test-remote-runner.test.js:570`) guards this.

**Tests** (`tests/test-remote-runner.test.js`): run `remote-run.sh` with `bash` from a temp dir, a fake `docker` on PATH whose `run` sleeps until killed (or `exit $STUB_RUN_STATUS`) and whose `kill` appends to a calls file. Cases: stdin `/dev/null` → `kill` called; stdin a pipe that writes one line then stays open with `HEARTBEAT_S=1` → `kill` within 3 s; stdin a pipe fed every 0.2 s with `HEARTBEAT_S=1` while `run` exits 7 → no kill, status 7. Remove the temp dirs in `t.after` (obs #137).

### Phase 3: Reclaim

**`scripts/remote-test/lockctl.sh`** — add to the header's op list and exit codes, then:

```bash
  reclaim)
    run_dir=${2:-}; seen=${3:-}
    valid_run_dir "$run_dir" || exit 2
    [ -n "$seen" ] || exit 2
    d=$(lock_dir "$run_dir")
    held=$(owner_field "$d/owner" token)
    [ "$held" = "$seen" ] || { echo "not reclaimed: the lock's owner changed"; exit 50; }
    docker rm -f "$run_dir" >/dev/null 2>&1   # absent container is fine
    [ "$(owner_field "$d/owner" token)" = "$seen" ] || { echo "not reclaimed: the lock's owner changed"; exit 50; }
    drop_lock "$d" || exit 21
    echo "reclaimed: container and lock of $run_dir"; exit 0 ;;
```

Pick unused codes (50 refused, 21 reused for "could not remove" as `unlock` does).

**`scripts/remote-test/run.sh`:**
- Parse `--reclaim` beside `--unlock` (`:78`), and add it to the "stands alone" check (`:117`–`125`) and the usage line (`:49`).
- Read the owner with a read-only describe. `take` already prints `describe` on 10, but `--reclaim` must not take; add a `describe RUN_DIR MARGIN` op to `lockctl.sh` that exits 0 with the same lines (30 when no lock).
- Owner `owner=HOST/pid-PID` (`run.sh:279`), token `HOST-PID-EPOCH` (`run.sh:239`). Same host: `[ "$owner_host" = "$(hostname -s | tr -c 'A-Za-z0-9._-' '-')" ]` — use the same sanitising as `:239` so they compare equal. Dead pid: `! kill -0 "$pid" 2>/dev/null`, or alive and `ps -o lstart= -p "$pid"` later than the token's epoch.
- Refusal messages at `:226`–`227` and `:298`–`302`: compute "reclaimable" from the same describe output; print `Clear it with: npm run test:remote -- --reclaim` when true, else `Remove both by hand: ssh $HOST docker rm -f $RUN_DIR && npm run test:remote -- --unlock` plus the `chmod … rm -rf` form `:202` already prints for an unjudgeable owner. Note that the container check at `:220` runs before the lock read; reorder only the message, not the guard.

**Guide** (`docs/contributing/testing-remote.md`): option row after `--unlock` (`:25`), the "What the lock does not hold" paragraph (`:45`), two troubleshooting rows (`:67`–`74`).

### Phase 4: Load-sensitive tests

**SEC-1 / SEC-1b** (`shared/resources/tests/ci-tree-equivalence.test.mjs:3580`, `:3649`):

```js
const DEATH_DEADLINE_MS = Math.min(CLI_BUDGET.timeoutMs, 15_000);
const until = Date.now() + DEATH_DEADLINE_MS;
while (alive(pid) && Date.now() < until) await sleep(50);
```

Put the constant beside `CLI_BUDGET` (`:40`) and use it at both sites. The SEC-1 site defines its own `alive` and no `sleep`; reuse its inline `setTimeout` promise. Mutation for the record: in `shared/resources/ci-tree-equivalence.js`, skip the group kill on the external-signal path and confirm SEC-1b fails after the deadline.

**push-held** — step 1 is the reproduction, on .249 (never the laptop: it overheats):

```bash
# in the synced run dir, inside the test image or with node on PATH
( for i in $(seq 20); do yes >/dev/null & done; sleep 600; kill 0 ) &
for i in $(seq 20); do uptime; command node --test --test-name-pattern="push-held says what is the remote" shared/resources/tests/push-policy.test.mjs 2>&1 | grep -E "^not ok|expected|actual|# (pass|fail)"; done
```

Record each run's `uptime`, verdict and the failing assertion's expected/actual. Then:

- If actual is `halt: not pushed — the history could not be read (no answer in 5 s)` (or any `no answer in 5 s` line): in `shared/resources/push-held.sh` change `:48` to

  ```bash
  LOCAL_SECONDS=5 # for a question about this repository: …
  LOCAL_SECONDS=${PUSH_HELD_LOCAL_SECONDS:-$LOCAL_SECONDS} # set by the tests, and by nothing in a pipeline
  ```

  The literal stays, so `bound("LOCAL_SECONDS=")` at `push-policy.test.mjs:1872`–`1880` still reads 5. In `heldIn` (`:1432`) default `PUSH_HELD_LOCAL_SECONDS: "60"` into the env, and pass `"5"` explicitly in the two timeout cases (`:1591`–`1607`) so they still prove the 5 s answer.
- Otherwise fix the dependency the message names, and say in the implementation report why the hypothesis was wrong.
- Re-run the 20-run loop after the fix; record it.

### Phase 5: Cleared-red observation

Insert after the paragraph ending "never as plain `SUCCESS`" (`skills/finalise/SKILL.md:1758`–`1761`), before the decision table:

```bash
# Step 6, after a green second attempt only. INPUTS: {test-file} (the failing test file from the re-run
# line), {run-id}, {sha12}. Writes at most one observation; never blocks acceptance.
if source .agents/skills/finalise/references/resolve-observation-workspace.sh 2>/dev/null; then
  OBS=.agents/skills/finalise/references/observation-log.js
  if command node "$OBS" scan --status open --json | command node -e '
    const s = JSON.parse(require("fs").readFileSync(0, "utf8"));
    process.exit(s.reason === "ok" && s.entries.some((e) => (e.title || "").includes(process.argv[1])) ? 0 : 1);
  ' -- "{test-file}"; then
    echo "observation not logged: an open entry already names {test-file}"
  else
    BODY=$(mktemp) && trap 'rm -f "$BODY"' EXIT
    # body: Issue (the CI re-run line, run id, head), Improvement, Principle — written with printf, never a heredoc
    command node "$OBS" write --title "CI red cleared by one re-run: {test-file}" --skill finalise \
      --siblings-checked "none" --body-file "$BODY" --json
  fi
else
  echo "observation not logged: no observation workspace"
fi
```

- Write the body with `printf` lines; a heredoc in a step doc is a trap here (global shell rule).
- The DoD running summary records the outcome line (`observation logged: #N` or `observation not logged: …`).
- Placeholders follow the step's existing INPUTS convention; `{test-file}` is one path, so it is safe inside single quotes only if it is validated — reuse the `bad-failed-file` reduction the engine already did (the engine has refused anything that is not a file inside the repo before this block can run).
- Run `npm run bundle`; check the closure line for finalise and `git status` for new `references/` files, and commit them.

Test (`evals/shared/tests/finalise-cleared-red-observation.test.mjs`): extract the fence the way `evals/shared/tests/finalise-bug-mode.test.mjs` extracts finalise fences, substitute the placeholders, run with `OBSERVATION_WORKSPACE`-style env pointing at a temp workspace (read `resolve-observation-workspace.sh` for the exact variable), and assert: one entry written; a second run writes none and prints `already names`; with no workspace, none written and the reason printed. Remove temp dirs in `t.after`.

### Phase 6: Docs and changelog

- `docs/contributing/testing-remote.md` step 5 (`:46`): the watchdog sentence and `TEST_REMOTE_HEARTBEAT_S`. Host rule (`:61`): replace "If the host is loaded, wait" with the threshold, the wait and exit 75. Troubleshooting: `✗ host-busy:` row, container-exists row, dead-owner row.
- `CHANGELOG.md` `[Unreleased]` (`:5`): one entry; check it with `changelog-cites.sh task.384` if that helper is present.

## Key Patterns and References

- `lockctl.sh` header lists ops and exit codes; keep it the single list (`lockctl.sh:6`–`27`).
- `unlock`'s read-judge-reread pattern (`lockctl.sh:126`–`138`) is the model for `reclaim`.
- Test-only overrides follow `PUSH_HELD_SECONDS` (`push-held.sh:46`–`47`): the literal stays, the env var overrides, a comment says nothing in a pipeline sets it.
- Budgets come from `spawnBudget()` (`shared/resources/spawn-budget.mjs:90`), never a new constant source.
- The runner's existing 255 test (`tests/test-remote-runner.test.js:570`) must stay green through Phase 2.

## Testing Approach

- Stub-level: `command node --test tests/test-remote-runner.test.js`, `command node --test shared/resources/tests/ci-tree-equivalence.test.mjs`, `command node --test shared/resources/tests/push-policy.test.mjs`.
- Live, on .249 only: Phase 2 step 1 and its after-measurement, Phase 3's `kill -9` then `--reclaim`, Phase 4's 20-run loops. Each recorded in the QA report with `uptime`.
- Gate: `npm run test:remote` (`ci:fast`), then `npm run lint:shell`, `npm run bundle:check`, `npm run validate -- skills/finalise/`.
- Mutations: the five in the task's § 8, each recorded with the test it turned red.
