# Running the tests on the LAN server

> **Audience:** contributors and agents who run the suite from a laptop.

`npm run test:remote` syncs your working tree to the shared LAN server, runs root npm scripts there in a container that mirrors `.github/workflows/test.yml`, and exits with their status. The laptop only runs `ssh` and `rsync`.

## Usage

```bash
npm run test:remote                          # runs ci:fast on the server
npm run test:remote -- --run eval:all        # any root script; --run repeats
npm run test:remote -- --run format:check --run test
TEST_LOCAL=1 npm run test:remote             # the same scripts, on this machine
npm run test:remote -- --reap 7              # remove per-branch directories untouched for 7 days
npm run test:remote -- --unlock              # remove this branch's lock, only when it is stale
npm run test:remote -- --reclaim             # remove a dead run of this laptop: its container and lock
npm run test:remote -- --prune-images        # remove old agent-skills-test image tags
```

| Option / variable                                | Meaning                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| `--run SCRIPT`                                   | A root npm script (`[A-Za-z0-9:._-]+`). Anything else exits 2.      |
| `--host USER@HOST` / `TEST_REMOTE_HOST`          | The server. Default `ci@192.168.1.249`.                             |
| `--timeout-min N` / `TEST_REMOTE_TIMEOUT_MIN`    | Wall-clock ceiling for the run. Default 30, or 75 when `--run ci` is among the scripts (the merge gate takes 40-60 minutes on the server). Either option overrides the default. Exit status 124. |
| `--reap DAYS`                                    | Remove `~/agent-skills-test-*` directories untouched for DAYS days, skipping any with a running container, and the temporary files killed runs left behind, then exit. |
| `--unlock`                                       | Remove this branch's lock, only when it is stale (see step 4), then exit. Removes nothing and exits 32 on a lock that may be live, and 33 on one it can never judge. |
| `--reclaim`                                      | Remove this branch's container, then its lock, when the owner is a dead run of this laptop (see step 4), then exit. It needs no stale lock. Exit 30: no lock. 32: not shown to be dead, nothing removed. 21: the container or lock could not be removed. 50: the lock changed hands. |
| `--prune-images`                                 | Remove `agent-skills-test:*` tags other than the current Dockerfile's and those a running container uses, then exit. Refuses while any run holds a lock, when a lock cannot be read, or when the locks cannot be listed. |
| `TEST_REMOTE_LOCK_MARGIN_MIN`                    | Minutes added to a run's own timeout before its lock counts as stale. Default 10. |
| `TEST_REMOTE_MAX_LOAD`                           | The 1-minute load at or above which the run waits for the host. Default: the host's core count. |
| `TEST_REMOTE_LOAD_WAIT_MIN`                      | How long to wait for a busy host, one check a minute, before exit 75. Default 10; 0 does not wait. |
| `TEST_REMOTE_HEARTBEAT_S`                        | How long the server waits for the laptop's next line before it stops the container. Default 120, at least 60. |
| `TEST_LOCAL=1`                                   | Run on this machine. The only way to run locally.                   |

`--unlock`, `--reclaim`, `--prune-images`, `--reap` and `--run` do not combine, except that `--reap` with `--run` reaps and ignores the scripts, as it always has.

## When to use it

Use the route whenever the server is up. Run locally (`TEST_LOCAL=1`) only when it is down. If the server is unreachable the route exits non-zero, says so, and names `TEST_LOCAL=1`. It never falls back by itself, because a silent fall back would hide the load it exists to move.

## What happens

1. A probe checks that the server answers and has `rsync` and a working `docker`.
2. The run takes a lock, `~/agent-skills-test-<branch-slug>-<hash>.lock`, then syncs the tree to `~/agent-skills-test-<branch-slug>-<hash>/` on the server (the hash is of the full branch name, or of the commit when detached, so two branches never share a directory): tracked files plus untracked files git does not ignore. Gitignored paths, `.env` and `.secrets/` are not sent (when git cannot list the ignored paths, nothing is), nor are the files of an untracked clone, a worktree or a submodule inside this one, or any nested `.git` (the limits are in [`testing-colab.md`](./testing-colab.md), which uses the same sync), and `node_modules/` is installed on the server.
3. `.git` is synced separately so history-backed tests run. In a linked worktree `.git` is a file, so the route syncs the repository's common git directory (the one that holds the objects and refs) instead, and lays this worktree's own `HEAD` and `index` over it: the common directory's own `HEAD` and `index` belong to the main checkout, and a copy of them would run the tests against the wrong commit. The other worktrees' state (`worktrees/`) is not sent. A linked worktree therefore runs the same way as a normal checkout, `npm ci`'s `prepare` hook included. Not handled: a bare main repository (its `core.bare = true` config travels with the common directory).
4. A container built from `scripts/remote-test/Dockerfile` (a `node:22-trixie` base with `python3-yaml`, `gawk`, `mawk`, `zsh`, `jq`, `git`, `rsync` and `shellcheck`) runs `npm ci` when `package-lock.json` changed, then each script in order. It runs as your UID at `--cpu-shares 128`, named after the run directory.

   **Two runs on one branch cannot overlap.** Two layers hold it. The lock is the file `owner` in the `.lock` directory on the server, made with `ln`, which only one run can win (`mkdir` is not safe here: the server's uutils `mkdir` can succeed for two callers at once, bug 27). It is taken before the sync and released when the run ends (on success, failure, the timeout and Ctrl-C), so it covers the whole sync and image build. The file records the owner's host, pid, start time (the server's clock) and the run's own timeout. A run that finds the lock held exits 1 before it syncs and names the owner and its age. The container name is the second layer: a run also refuses before it syncs when a container of that name exists (one left behind by a crash; the message names `--reclaim`, or gives the commands that remove the container and lock by hand). It asks once before it waits for a loaded host and again once it holds the lock, so a container that appears during the wait stops the run too.

   **What the lock does not hold.** A kill that skips the laptop's cleanup (SIGKILL, power loss, a dropped network at the wrong moment) leaves the lock behind. It is **stale** when no container of the run's name exists and the server's clock is past the owner's start plus the owner's own timeout plus 10 minutes (`TEST_REMOTE_LOCK_MARGIN_MIN`). A run never clears a stale lock itself: it refuses and names `--unlock`, which removes only a stale lock and prints the owner it removed. `--unlock` does not remove a lock it reads as live. One gap remains: if the lock changes hands in the few commands between its last check and the removal, the new owner's lock is removed (bug 27). A failed release only warns (a green run stays green). An empty `.lock` directory is held by nobody: the next run takes it, and `--unlock` removes it. One whose `owner` file cannot be read or is not valid is never called stale. If the run also has no container, `--unlock` exits 33 and prints the command that removes it by hand; make sure first that nobody is testing the branch, because a run that is still syncing or building has no container. The lock is per branch; it does not stop two different branches from loading the server together.

   **A dead run of your own laptop is cleared at once.** `--reclaim` removes the container, then the lock, without waiting for it to go stale. It does so only when it can show the owner is dead: the lock names this laptop, and no process has the owner's pid, or the one that has it started after the lock was taken. A lock from another machine, a live owner and anything it cannot read are refused. The two refusals above name `--reclaim` only when it would succeed.
5. `scripts/remote-test/remote-run.sh`, from the synced tree, starts the container. The limit is enforced inside it (`timeout`, with `--init`), so a hung test is killed on the server. The laptop sends the server a line every 30 s; when the lines end, or none arrives for `TEST_REMOTE_HEARTBEAT_S`, the server kills the container itself, so a dropped or frozen session does not leave a run behind. It records why in `watchdog.log` in the run directory (the next run's sync removes the file). On a saturated host docker can take minutes to finish that kill. The local `ssh` runs under a backstop one minute longer than the limit, and if it fires, or the ssh session drops, the laptop also kills the container. The route exits with the run's status, and on a red run prints the host's load at its start and at its end.

The remote run is a clean-checkout run: the gitignored `.agents/skills` symlink is absent there. A test that passes locally and fails remotely because of that symlink is a real finding, not a route bug (see [traps](./traps.md)).

## It syncs the tree as it is

Uncommitted edits travel to the server with everything else. If another session edits the same checkout, its half-finished work can fail bundle-freshness tests remotely. For a verdict on committed work, run the route from a clean clone of the branch.

Changing `scripts/remote-test/Dockerfile` builds a new image tag on the next run and leaves the old one. Remove them with `npm run test:remote -- --prune-images`: it keeps the tag the current Dockerfile names and any tag a running container uses, removes the rest by explicit tag (`docker rmi agent-skills-test:<tag>`, never `-f`), and never calls a global prune. It refuses, removing nothing, while any run holds a lock (a run that has built its image but not yet started its container is invisible to docker), when a lock cannot be read, when the locks cannot be listed, and when `docker ps` or `docker images` fails.

## Host rules

The server is shared with another repository's CI runner and is also a gaming PC. It is WSL2.

- Everything stays under the SSH user's home. Never write to the Windows C: drive: it once filled to 100% and WSL went read-only.
- The route prints the load and the running containers before each run. At or above `TEST_REMOTE_MAX_LOAD` it waits, then exits 75 with nothing synced. Each load read and container check is given 20 seconds, and a server that does not answer in time counts as busy: the two share one wait, and at most three of its checks are spent while the run holds the lock. A load it cannot read for any other reason does not block the run. The check for a container of this run's name is given the same 20 seconds, and one that does not answer stops the run.
- Do not prune Docker globally. Remove only what this route made (`agent-skills-test:*` images, `~/agent-skills-test-*` directories).
- Do not probe a closed loopback port on the server: it hangs for over two minutes.

## Troubleshooting

| Symptom                                    | Cause and fix                                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `test server … is unreachable`             | The host is down or `ssh` needs a key. Check `ssh -o BatchMode=yes ci@192.168.1.249 true`.             |
| Exit 2, `--run needs an npm script name`   | The name has a character outside `[A-Za-z0-9:._-]`, or starts with `-`.                                 |
| Exit 124                                   | The run hit the timeout. It is not a test verdict: raise `--timeout-min` and re-run, or look for a hung test. |
| `another run holds the lock …`             | A run on this branch is in progress: wait. If the message names `--reclaim`, its run died on this laptop: run it. If it says the lock is stale: `npm run test:remote -- --unlock`. |
| `a container named … already exists`       | Another run is using this branch's directory, or one was left behind. Run what the message names: `--reclaim`, or the `ssh` command it prints. |
| `--reclaim` exits 21                       | Docker could not remove the container, usually because the host is saturated. Nothing was lost: run `--reclaim` again. |
| Exit 75, `host-busy`                       | The server stayed loaded. It is not a test verdict: wait, or raise `TEST_REMOTE_MAX_LOAD`.             |
| `watchdog: the client sent nothing …`      | The server stopped the container because the laptop's lines stopped (sleep, a dropped network). Re-run. |
| `could not tell whether a run holds the lock …` | The lock's owner file or docker could not be read, or the file is not valid. Try again; if it stays, `npm run test:remote -- --unlock` shows what it can read, and how to remove the lock by hand when only that is left. |
| Root-owned files in the remote directory   | The container did not run as your UID. The route passes `--user`; do not run docker by hand without it. |
