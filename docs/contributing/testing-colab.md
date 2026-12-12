# Running the tests on Google Colab

> **Audience:** contributors and agents who want the suite off their laptop when the LAN server is not available.

`npm run test:colab` starts a Google Colab CPU VM, installs the toolchain of `.github/workflows/test.yml` on it, sends your working tree there, runs root npm scripts as a non-root user, and exits with their status. It then stops the VM. The laptop only runs `colab`, `ssh` and `rsync`, and a short `node` call that reads the CLI's session file.

Use [the LAN server](./testing-remote.md) first when it is up: it costs nothing and keeps its dependencies between runs. Use this route when you are off the LAN, when the server is busy or asleep, or when you want several suites running at once.

## Set up once

1. Install the `colab` CLI (`uv tool install google-colab-cli`), `rsync` and OpenSSH. `timeout` comes with GNU coreutils.
2. Sign in: run `colab whoami` in a terminal and follow the prompt.
3. Have an ed25519 or ecdsa SSH key. Colab refuses RSA keys. To make one: `ssh-keygen -t ed25519`. A key with a passphrase must be loaded in `ssh-agent`, because the route never prompts.

## Usage

```bash
npm run test:colab                                   # ci:fast on a throwaway VM
npm run test:colab -- --run eval:all                 # any root script; --run repeats
npm run test:colab -- --run format:check --run test
npm run test:colab -- --keep                         # keep this branch's VM for the next run
npm run test:colab -- --keep --run eval:all          # the next run: setup is skipped
TEST_LOCAL=1 npm run test:colab                      # the same scripts, on this machine
```

| Option / variable     | Meaning                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| `--run SCRIPT`        | A root npm script (`[A-Za-z0-9:._-]+`). Default `ci:fast`. Anything else exits 2.                         |
| `--session NAME`, `-s` | Use the session NAME when it is running, and leave it running. Create it when it does not exist.         |
| `--keep`              | Leave the VM running when the run ends. Does not combine with `--stop`.                                   |
| `--stop`              | Stop the VM when the run ends, even one the run attached to.                                              |
| `--timeout-min N`     | Limit for the scripts. Default 30, or 75 when `--run ci` is among them. Exit status 124.                  |
| `--colab-config PATH` | The CLI's session file. Give each parallel run its own.                                                   |
| `--identity KEY`, `-i` | The SSH key. Default `~/.ssh/id_ed25519`, then `~/.ssh/id_ecdsa`.                                        |
| `--gpu TYPE`          | `T4`, `L4`, `G4`, `H100` or `A100`, for a VM this run creates. The suites need no GPU.                    |
| `--high-mem`          | A high-memory VM, for a VM this run creates.                                                              |
| `TEST_LOCAL=1`        | Run on this machine. The only way to run locally: a failure to reach Colab never falls back by itself.    |

| Exit status | Meaning                                                                                        |
| ----------- | ---------------------------------------------------------------------------------------------- |
| 0           | Every script passed.                                                                           |
| 1           | A script failed with 1, or Colab could not be used. The message says which.                    |
| 2           | A bad option, a missing tool, or no usable SSH key. Nothing was started.                       |
| 124         | The limit was reached. This is not a test verdict.                                             |
| 129, 130    | The run was interrupted.                                                                       |
| 255         | The connection dropped while the scripts ran.                                                  |
| Other       | The failing script's own status.                                                               |

A plain `ci:fast` run took 26 minutes on 2026-12-11, about two and a half of them setup. With `--keep`, a repeat `eval:all` took 34 seconds.

## What leaves your machine

The whole tree goes to a Google VM, so check this list before the first run:

- Tracked files, with your uncommitted edits.
- Untracked files that git does not ignore.
- **All of `.git`**: every local branch and commit, including ones you never pushed.

Gitignored paths, `.env` and `.secrets/` are not sent, and when git cannot list the ignored paths the run stops before it sends anything. For a git repository inside this one, the files of an untracked clone, a worktree or a submodule are not sent, and neither is any nested `.git`. Three things are sent: a submodule's history (it is in this repository's `.git`), a bare repository, and, in a folder where this repository tracks files, a file that only the nested repository ignores. Nothing is read back but the output. The VM's disk is discarded when it stops.

## Which VM a run uses, and who stops it

| Run                           | Session name                                | Stopped at the end                 |
| ----------------------------- | ------------------------------------------- | ---------------------------------- |
| plain                         | new each time (`colab-as-<branch>-<hash>-<pid>`) | yes, on success, failure, the limit and Ctrl-C |
| `--keep`                      | the same for the branch (`colab-as-<branch>-<hash>`) | no; the run prints the stop command |
| `--session NAME`, running     | `NAME`                                      | only with `--stop`                 |
| `--session NAME`, not running | `NAME`, created                             | yes, unless `--keep`               |

**A running VM uses compute units**, about 0.1 an hour for a CPU VM, until it is stopped or Colab ends it for being idle. `colab sessions` lists what is running.

- Two plain runs never share a VM, so they can run at the same time on one branch.
- A run holds its VM from before the setup until it ends. Another run on that session is refused before it sends anything, and it never stops the VM, even with `--stop`.
- Runs that start together with one `--session` name or on one branch with `--keep` make one VM: the second waits until the first holds it, and is then refused. This needs `flock` on your machine. Linux has it; macOS does not, so start such runs one after the other there.
- A run stops only VMs that it made or holds, and it stops them by endpoint, because another VM may have taken the name. When it cannot tell which VM is its own, for example after a create that was cut off, it lists the running sessions and tells you how to stop one. With `--session` or `--keep` it then stops nothing itself.
- When Colab does not list a VM that the run wants to stop, the run asks three times, then says so and prints the stop command. Usually the VM has ended. `colab sessions` shows whether it has.
- One gap is left: a run reads the endpoint of its new VM from the CLI's session file as soon as the create ends. Do not run `colab new` with the same name at that moment.
- An idle session expires. A run that finds its session gone exits 1 and says so; run it again.
- If only the runner is killed (`kill -9`), its SSH connection stays behind, closes about five minutes after the suite ends, and stops the VM of a plain run as it goes. A VM made with `--session` or `--keep` stays up: stop it yourself.
- **After a power loss or a crash of your machine nothing is left to stop the VM.** It runs until Colab ends it for being idle. Check `colab sessions` and stop it yourself.

## Parallel runs

The CLI keeps its sessions in one file. Give each parallel run its own and they cannot touch each other:

```bash
npm run test:colab -- --colab-config /tmp/colab-a.json --session suite-a --run validate:all
npm run test:colab -- --colab-config /tmp/colab-b.json --session suite-b --run eval:all
```

To stop a session that belongs to another file, pass that file: `colab --config /tmp/colab-a.json stop -s suite-a`. In every other listing it shows as `[?]`. Colab limits how many VMs an account may run at once.

## What happens

1. The options, the SSH key and the sign-in are checked. Nothing is started if one is wrong.
2. The session is found or created. One SSH connection is opened to it, and everything after that goes through it.
3. `skills/colab-workstation/scripts/bootstrap.sh` installs what the VM lacks: Node 22 or later, git 2.47, jq 1.7, ShellCheck 0.11.0, gawk, mawk, zsh, rsync and PyYAML. It creates the user `colabrunner`, because `colab ssh` logs in as root and root ignores the file modes the permission tests rely on. On a kept VM a stamp file makes this step print `phase: bootstrap skipped`.
4. The tree and `.git` are sent to `/content/agent-skills-test-<branch>-<hash>`, with the rules described in [Running the tests on the LAN server](./testing-remote.md) (`skills/colab-workstation/scripts/sync-worktree.sh` mirrors `scripts/lib/sync-worktree.sh`). A linked worktree works.
5. `npm ci` runs when `package-lock.json` changed, then each script in order, as `colabrunner`, with `CI=true` and one test worker per CPU (at most four).

Like the LAN route, this is a clean-checkout run: the gitignored `.agents/skills` symlink is absent. A test that passes locally and fails there because of it is a real finding (see [traps](./traps.md)).

To change the toolchain, edit `skills/colab-workstation/scripts/bootstrap.sh` and raise `BOOTSTRAP_SCHEMA_VERSION`, or a kept VM will skip the new version.

## Troubleshooting

| Symptom                                       | Cause and fix                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `the colab CLI is not signed in`              | Run `colab whoami` in a terminal. If that works, Google could not be reached.                             |
| `no ed25519 or ecdsa SSH key`                 | `ssh-keygen -t ed25519`, or pass `--identity KEY`.                                                        |
| `could not connect`, with `Permission denied` | The key has a passphrase and is not in the agent: `ssh-add KEY`.                                          |
| `could not connect`, with `Connection closed` | Most likely another run is on that VM: Colab closed the second connection in both live checks of 2026-12-11. Wait, or use a VM of your own. |
| `could not connect`, with `HTTP 429`          | The VM has too many open SSH connections. On a kept VM, close them all with `colab ssh --force -s NAME`.  |
| `could not create a Colab session`            | The account has reached its VM limit or has no compute units left. Look at `colab sessions`.              |
| `another run is using`                        | Another run holds that session. Wait, or leave out `--session` and `--keep` to get a VM of your own.       |
| `could not list the gitignored files`         | Git failed in this checkout; its own message is on the line above. Repair it (`git status` shows the same error) and run again. |
| `could not stop Colab session`                | Run the command the message gives. It may still be using compute units.                                   |
| A session listed as `[?]`                     | It belongs to another `--colab-config` file, its creation was cut off, or another VM took its name. Stop it: `colab stop -s ENDPOINT`. |
| Exit 124                                      | Raise `--timeout-min`, or look for a hung test.                                                           |

Do not use `colab stop --all` to clean up. It misses the sessions that lost their name, and it stops ones you may want to keep.
