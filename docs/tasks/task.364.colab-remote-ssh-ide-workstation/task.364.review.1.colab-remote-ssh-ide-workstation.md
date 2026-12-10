# Task Review Report: Task 364 - Remote IDE and agent workstation over colab ssh

**Reviewed:** 2026-12-10
**reviewed_blob:** 6da2d6aee3deb04b965143d9a458bbb208092de3
**Review Depth:** Standard, with the plan's own snippets run locally and the `colab` CLI source read
**Task Status:** Planned at review, Ready for Development after the fixes
**Overall Assessment:** MAJOR ISSUES before the fixes below; GOOD after them

> **Implementation Status**: ✅ All 3 critical, 8 important and 7 optional recommendations applied to the task and plan — 2026-12-10

---

## Executive Summary

The scope and phases are sound, but three safety promises were false when run. The teardown guard reported "clean" for work it would have destroyed, `ForwardAgent no` could be switched off by the user's own config, and an open IDE could start a new billed VM by itself. The `%C` socket bug was present, and none of the rules from 363's second review had been carried over. All are document fixes and are applied.

**Critical Issues:** 3
**Important Issues:** 8
**Optional Improvements:** 7

**User Clarifications:** 4 questions asked and answered
**Implementation Readiness:** 4/10 before the fixes, 9/10 after
**Recommendation:** READY TO IMPLEMENT (after fixes, applied), once task 363 has merged

---

## User Decisions

| Question | Decision |
| --- | --- |
| Output | Report, apply the fixes, mark ready |
| Branch | Stay on the task 363 branch, which holds both documents |
| How tests run on the VM | In a separate copy owned by `colabrunner` |
| When the GitHub token is sent | Only with an explicit flag |

Two choices were made without asking. A connection to a missing session is refused, as the owner decided for 363. The teardown audit now includes detached commits and linked worktrees, because leaving them out loses work.

---

## Findings: Critical

- **C-1. The teardown guard fails open.** The plan's audit, run on real repositories, exited `0` ("clean", so `colab stop` follows) for: a commit on a detached `HEAD`; an edited file and a new file in a linked worktree under the ignored `.worktrees/`, which is where this repository puts them; a damaged `.git`; and a repository git refused to read. It discarded git's errors and did not say what a dropped connection means. **Fix:** a new audit that covers every worktree and its `HEAD`, and treats any error as a refusal (exit `1`). Run on 20 shapes, all correct.
- **C-2. `ForwardAgent no` had no effect when it mattered.** OpenSSH keeps the first value it finds, and the block was appended. With an earlier `Host *` / `ForwardAgent yes`, `ssh -G colab-dev` printed `forwardagent yes`. The managed `ControlPath` lost in the same way. The task's Notes claimed the opposite. **Fix:** the block goes first and ends with `Match all`. Without `Match all`, the user's top-level options stopped applying to other hosts (`serveraliveinterval` went from 77 to 0).
- **C-3. Connecting could start a billed VM.** `colab ssh --proxy-mode -s NAME` creates a missing session (`_select_proxy_session`, `colab_cli/commands/ssh.py`). An IDE left open after `colab:down` reconnects by itself. With a stand-in that behaves like the CLI, the plan's `ProxyCommand` created a session. **Fix:** check `colab status -s NAME` first, inside `sh -c '…'`. The plain `a && b` form fails, because `ssh` puts `exec` in front of it.

## Findings: Important

- **I-1. The `%C` socket bug.** Two hosts for two sessions got one identical `ControlPath`, so a command for one workstation could reach another, `colab:down` included. **Fix:** a hash of the session name and `--colab-config` path, in `~/.ssh`.
- **I-2. The six-connection test fails as written.** Six parallel calls with no master open opened six connections; Colab allows at most 5, and fewer on some plans. With the master open, they used one. **Fix:** `dev-up.sh` opens the master first, and the probe and the criterion say so.
- **I-3. Tests could not run in the workstation.** `as-colabrunner npm test` ran in a checkout owned by root: git refuses it (`detected dubious ownership`) and the suites cannot write. The suggested alternative, `npm run test:colab -- --session colab-dev`, used the ssh alias as a session name, which would create a second VM, and it tests the laptop's tree. **Fix:** `scripts/colab/as-colabrunner.sh` tests a copy.
- **I-4. The token was sent without asking, and its storage was not stated.** Any exported `GH_TOKEN` went to the VM, where `gh` keeps it in plain text. **Fix:** `--gh-auth` or `--gh-token-stdin`; the storage is documented. `gh auth login --help` advises against `--with-token` for fine-grained tokens, so the live run checks a push with one.
- **I-5. 363's bootstrap rules were missing.** The script arrives on stdin, and a valid base stamp exits early, so a VM prepared by `test:colab --keep` would never get `gh` or `tmux`. **Fix:** rules restated; separate stamp for the extras.
- **I-6. Cleanup reached other sessions.** The rollback used `colab stop --all`, which 363 dropped, and `rm -f /tmp/cm-colab-*`, which deletes the sockets of running `test:colab` jobs. **Fix:** stop by name, remove one socket.
- **I-7. `--colab-config` did not reach the ssh config.** `dev-up.sh` accepted it but the managed block did not, so the IDE would look in the wrong session store. **Fix:** the option is on all three scripts.
- **I-8. A second `colab:up` could disturb work in progress.** It re-checked out a default branch taken from the laptop and pruned remote refs. **Fix:** fetch only, unless `--branch` is given.

## Findings: Optional

- **O-1.** `--remove` could not restore a config with no trailing newline, despite the byte-for-byte claim. Writing the block first solves it.
- **O-2.** The task said OpenSSH rejects a `0644` config. It rejects one that others can **write** (`man ssh_config`). Reworded.
- **O-3.** An atomic `mv` would replace a symlinked config with a plain file. It now writes the target.
- **O-4.** Cached archives had no checksum, and `jq`'s file name has no version. Both added.
- **O-5.** Only login shells read `/etc/profile.d`, and no variable was named. Now `OBS_WORKSPACE`, also for IDE terminals.
- **O-6.** "100% coverage", "`colab sessions` empty" and "~4-second warm boot" were not measurable or not measured. Reworded.
- **O-7.** `tech-stack.md` does not list `gh` or `tmux` (pre-pass B). Added to Phase 5.

---

## Checks Run

- **Pre-pass B (architecture):** `drift`, 2 low findings (O-7; contributor scripts are outside the listed artefacts, as for 363, no change needed). Axes checked: What this repo produces, File naming, Status lifecycle, Cross-skill resources, Plan files, Registries, Validation before commit, Do not. Axes source: `architecture`.
- **Pre-pass C (codebase):** `not-implemented`, no findings. Task 363 is not implemented either, so `bootstrap.sh` and `colab-lib.sh` were reviewed from its documents.
- **Run locally (checks 11 and 31):** the audit, the ssh block, the parallel connections and the guarded `ProxyCommand`, against `sshd -i` with a script in place of `colab`. After the fixes, the audit and the ssh block were taken from the plan file and run again.
- **Unrun, no safe form:** every live `colab` command, `gh auth login` with a token, and the observation log on a Google Drive mount. All are in the owner's live run.
- **Enumerating tests (check 25):** `scripts/` is scanned by `tests/epic-numbering-retirement.test.js` and `tests/mutation-call-site-coverage.test.js`, which do not look inside `scripts/colab/`. `lint:shell` counts 152 source shell files against a limit of 200.
- **Estimate:** the rubric gives 16 h, the same as the document.
- **Links and card:** `doc-links.js` and the card preflight pass.

---

## Implementation Readiness (after fixes)

| Area | Score |
| --- | --- |
| Template compliance | 9/10 |
| Technical accuracy | 9/10 |
| Implementation clarity | 9/10 |
| Consistency | 9/10 |
| Risk management | 9/10 |

**Score:** 9/10. **Confidence:** Medium. Nothing here has touched a live Colab VM, and it builds on task 363 code that does not exist yet.

---

## Next Steps

1. Build and merge task 363.
2. Before building 364, compare its plan with the merged 363 code; Phase 0 requires it.
3. `/develop-task` for task 364.

---

## Review Metadata

- **Reviewer:** review-task (agent)
- **Task File:** docs/tasks/task.364.colab-remote-ssh-ide-workstation/task.364.colab-remote-ssh-ide-workstation.md
- **Architecture Docs Consulted:** `docs/architecture/concepts/tech-stack.md`, `docs/architecture/concepts/coding-standards.md`
