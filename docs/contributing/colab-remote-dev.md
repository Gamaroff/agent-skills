# Working on a Colab VM over SSH

> **Audience:** contributors and agents who want to edit, build, test and run coding agents on a Google Colab VM, and keep the laptop for the IDE window only.

`npm run colab:up` starts a Colab CPU VM (or uses the one already running), installs the CI toolchain plus `tmux` and the GitHub CLI, clones this repository with its full history into `/content/agent-skills`, and runs `npm install` there. Your IDE then connects to it over Remote-SSH, or you `ssh colab-dev` and work in `tmux`. `npm run colab:down` stops the VM, but only when no git work would be lost.

This is not [`npm run test:colab`](./testing-colab.md), which tests your laptop's tree on a throwaway VM. Here the VM's checkout is the one you work in. For an end-to-end developer walkthrough including agent CLIs (`--agent NAME` or `colab.agents`: `agy`, `claude`, `codex`) and reusable GitHub push token setup, see the [Colab Development Runbook](../runbooks/colab-development.md).

## Set up once

1. Do steps 1–3 of [Running the tests on Google Colab](./testing-colab.md#set-up-once): the `colab` CLI, signing in, an ed25519 or ecdsa key.
2. Write the ssh host block:

   ```bash
   npm run colab:ssh-config -- --print     # see it first
   npm run colab:ssh-config -- --apply     # write it to ~/.ssh/config
   ```

   It adds one fenced block, `Host colab-dev` (`# BEGIN colab-workstation colab-dev`), at the **top** of `~/.ssh/config` and changes nothing else. `--remove` takes it out again and gives back the file you had. `--check` says whether it is there and current.

   > **Upgrading from before `task.367`:** Older installs wrote `# BEGIN agent-skills colab-dev` / `# END agent-skills colab-dev`. `npm run colab:ssh-config -- --apply` replaces that block (`--check` calls it `legacy-fence`); nothing needs deleting by hand.

Windows is not supported: Windows OpenSSH has no `ControlMaster`.

## Start, work, stop

```bash
npm run colab:up                         # session "agent-skills", a CPU VM
ssh colab-dev                            # a shell on the VM, as root
cd /content/agent-skills && tmux new -A -s work
npm run colab:down                       # when you are done
```

| `colab:up` option             | Meaning                                                                                                   |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| `--session NAME`, `-s`        | The Colab session (default `agent-skills`). Give `colab:ssh-config` and `colab:down` the same name.     |
| `--host ALIAS`                | The ssh host name (default `colab-dev`).                                                                  |
| `--branch REF`                | The branch to check out. Default: your current branch when origin has it, else `develop`.               |
| `--repo-url URL`              | The repository to clone. Default: your `origin`, converted to https. A URL with credentials is refused. |
| `--gpu TYPE`, `--high-mem`    | For a VM this run creates: `T4`, `L4`, `G4`, `H100` or `A100`, and a high-memory VM.                     |
| `--gh-auth`, `--gh-token-stdin` | Let the VM push to GitHub (see below).                                                                 |
| `--apply-ssh-config`          | Run `colab:ssh-config --apply` with the same options first.                                               |
| `--agent NAME`                | Install an agent CLI on the VM (repeatable; `none` installs none). Names: `bootstrap.sh --list-agents`. Replaces `colab.agents` for this run. |
| `--colab-config PATH`         | The colab CLI's session file. Give the same path to `colab:ssh-config` and `colab:down`.                  |
| `--identity KEY`, `-i`        | The SSH key, when it is not `~/.ssh/id_ed25519` or `~/.ssh/id_ecdsa`.                                     |

Running `colab:up` again on a running VM is quick: the toolchain is already there, and an existing checkout only gets `git fetch --all --tags`. Its branch is not changed unless you pass `--branch`, and nothing is pulled, pruned or reset.

`colab:up` never stops the VM, even when a step fails. It then says that the VM may be running and how to stop it.

## Connect an IDE

VS Code, Cursor and Antigravity all have a **Remote - SSH** extension. With the block applied, connect to host `colab-dev` and open the folder `/content/agent-skills`.

The IDE opens several channels (its server, a file watcher, terminals, git). Colab allows about five SSH connections per VM and answers `HTTP 429` past that. The block sets `ControlMaster auto` with one socket per session, so all of them share one connection. `colab:up` opens that connection, and the IDE joins it.

The block's `ProxyCommand` asks `colab status` before it connects. If the session is not running (after `colab:down`, or when Colab stopped an idle VM), the connection fails, so an IDE left open cannot start a new, billed VM by reconnecting. It fails with a bare "Connection closed": with `ControlPersist` set, OpenSSH discards the proxy's message. `ssh -v colab-dev true` shows it. Run `npm run colab:up` to start the VM again.

## Run the tests on the VM

The VM is used as root, and root ignores the file modes some tests check. Run the suites as the unprivileged user instead:

```bash
bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh              # ci:fast
bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh test eval:all
```

It copies the checkout, uncommitted edits included and ignored files left out, to `/content/agent-skills-check`, and runs the scripts there as `colabrunner`. The checkout keeps its owner. It takes the VM's test lock, so it never overlaps a `test:colab` run on the same VM.

## GitHub on the VM

Without a flag, the VM can clone and fetch a public repository but cannot push. A set `GH_TOKEN` is **not** sent by itself; `colab:up` says so.

```bash
GH_TOKEN=test-placeholder-token npm run colab:up -- --gh-auth    # sends $GH_TOKEN
npm run colab:up -- --gh-token-stdin < token-file                # or reads it from stdin
```

The token goes over the SSH connection's stdin to `gh auth login --with-token`, then `gh auth setup-git` makes the GitHub CLI git's credential helper. It never appears in a command line, a remote URL or `.git/config`. The VM has no system keyring, so `gh` keeps the token in plain text in `/root/.config/gh/hosts.yml` until the VM stops. Use a fine-grained token for this repository only, with a short expiry, and revoke it when you no longer need it.

Your SSH keys never go to the VM, and `ForwardAgent no` is set for `colab-dev` (the block comes first in `~/.ssh/config`, so a `Host *` with `ForwardAgent yes` does not override it).

## Google Drive (optional)

A VM's disk is deleted when it stops. With Google Drive mounted on the VM, two things survive:

```bash
colab new -s agent-skills           # the VM must exist before Drive can be mounted on it
colab drivemount -s agent-skills    # interactive: it asks for consent in a browser
npm run colab:up                    # uses the running session, and finds Drive
```

Running `colab:up` first and mounting Drive afterwards works too: run `colab:up` again after the mount.

- Downloaded toolchain archives are cached in `MyDrive/.colab-workstation/cache`, and archives the VM downloaded before Drive was mounted are copied there. Each is checked against its pinned SHA-256 before use. A VM whose Drive is mounted before `colab:up` installs from the cache without downloading.
- `OBS_WORKSPACE` points at `MyDrive/.colab-workstation/agent-skills/observations`, in login shells and in IDE terminals, so the observation log outlives the VM.

`colab:up` never mounts Drive itself: the consent is a browser step only you can take. Without Drive it says so and carries on.

## Stopping: `colab:down`

```bash
npm run colab:down              # checks, then stops
npm run colab:down -- --force   # stops without checking: unsaved work is lost
```

Before it stops the VM, `colab:down` checks `/content/agent-skills` **and every linked worktree** for:

1. modified or staged files,
2. untracked files that are not ignored,
3. commits that are on no remote branch, from any branch or any worktree's `HEAD`, a detached one included,
4. stashes.

| Exit | Meaning                                                                                         |
| ---- | ----------------------------------------------------------------------------------------------- |
| 0    | Stopped, or the session was not running.                                                        |
| 3    | Unsaved work found and listed. The VM is still running.                                         |
| 1    | The check or the stop could not finish (no connection, git could not read the repository). The VM is still running: an error is never read as "clean". |
| 2    | A usage error.                                                                                  |

**What it does not check:** ignored files (`.env`, `.claude/state/`), anything outside `/content/agent-skills`, and commits reachable only from a tag. It also cannot help when Colab stops an idle VM by itself, or when a session reaches its time limit. Push work in progress to a branch often.

After the stop it closes this session's connection and removes its socket.

## When something goes wrong

| Symptom                                                    | Cause and fix                                                                                                    |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `ssh colab-dev` says "Connection closed"                   | The session is not running. `npm run colab:up`. `ssh -v colab-dev true` shows the reason.                        |
| It hangs, or fails after the laptop slept                  | A dead connection holds the socket. `colab:up` clears it. By hand: `ssh -O exit colab-dev`, then delete the file `ssh -G colab-dev` prints as `controlpath`. Never delete `/tmp/cm-colab-*`: those belong to running `test:colab` jobs. |
| `HTTP 429`                                                 | Too many connections on Colab's side, often a dead one. `colab ssh -s agent-skills --force` closes them all before connecting. |
| `colab:ssh-config` says `unmanaged-host-conflict`          | Your config has its own `Host colab-dev` outside any fence. Delete that stanza and re-run `--apply`, or pass `--host` with another alias to every command. (A legacy `# BEGIN agent-skills colab-dev` block is not this: `--apply` replaces it.) |
| `colab:ssh-config` says `malformed-markers`                | A `# BEGIN colab-workstation …` or `# END colab-workstation …` line has lost its pair, or an old `# BEGIN agent-skills …` / `# END agent-skills …` pair is unpaired, repeated, or sits beside the current block. Delete the broken lines by hand, then `--apply`. |
| `colab:down` exits 3 and you do want to throw the work away | `npm run colab:down -- --force`.                                                                                |
