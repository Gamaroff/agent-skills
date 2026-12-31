# Task Review Report: Task 363 - Headless Colab CLI test and agent offload route

**Reviewed:** 2026-12-10
**reviewed_blob:** 2294d4f1cccec6cf85c7f1f3f130dd67e51981d3
**Review Depth:** Standard, second pass. Covers what review 1 did not: the plan's own commands, the `colab` CLI source, and the sibling runner's guards
**Task Status:** Ready for Development
**Overall Assessment:** NEEDS IMPROVEMENT before the fixes below; GOOD after them

> **Implementation Status**: ✅ All 8 important and 6 optional recommendations applied to the task and plan — 2026-12-10

---

## Executive Summary

Review 1 checked that what the plan names exists. This pass ran the plan's local mechanics and read the `colab` CLI source. Two of the plan's snippets fail as written, and three paths could leave a paid VM running with no owner. All are document fixes and are applied.

**Critical Issues:** 0
**Important Issues:** 8
**Optional Improvements:** 6

**User Clarifications:** 4 questions asked and answered
**Implementation Readiness:** 6/10 before the fixes, 9/10 after
**Recommendation:** READY TO IMPLEMENT (after fixes, applied)

---

## User Decisions

| Question | Decision |
| --- | --- |
| Output | Report, and apply the fixes |
| Two runs on one branch | Unique session name for throwaway runs; a busy check on existing sessions |
| Runner killed outright | Cleanup trap, plus `--rm` on throwaway sessions |
| Session expired before connecting | Refuse with exit 1, and stop any VM the CLI created |

---

## Findings: Important

- **I-1. The suite command never enters the synced tree.** The plan ran `container.sh` by absolute path with no `cd`; the script reads `package-lock.json` from the current directory. Run from another directory: `sha256sum: package-lock.json: No such file or directory`, then `✗ npm ci failed (exit 1)`. **Fix:** `cd` first, and a test that checks the directory `npm` runs in.
- **I-2. `bootstrap.sh` is not safe over `bash -s`.** A child that reads stdin swallows the rest of the script: `printf 'echo one\ncat >/dev/null\necho two\n' | bash -s` prints only `one`. `BASH_SOURCE` is also unset, so the script cannot hash itself for the `bootstrap-<hash>.stamp` the task named; the documents had three different stamp names. **Fix:** `main()` wrapper, `</dev/null` on children, and one name, `bootstrap-v1.stamp`.
- **I-3. A signal during `colab new` leaks the VM.** The plan set the ownership flag after the call. With `sleep` in place of `colab new`, a `TERM` reached the trap with `CREATED=0`. **Fix:** own the session before the call.
- **I-4. `--identity` never reaches `ssh`.** `colab ssh --proxy-mode -i` only sends the public key in a header. `ssh -G` lists only the default key names. The CLI's own `_ssh_base_args` adds `-i`. **Fix:** pass `-i` and `IdentitiesOnly=yes` on the master.
- **I-5. The auth preflight could pass without credentials.** `sync_sessions` (`colab_cli/common.py:144-148`) catches the auth exit when the local store is empty, so `colab sessions` prints "No active sessions" and exits 0. **Fix:** `colab whoami`, with no stdin and a time limit.
- **I-6. Any reconnect can create a VM.** `_select_proxy_session` (`colab_cli/commands/ssh.py:609-634`) creates a missing session. The plan put that `ProxyCommand` on every `ssh` and `rsync` call, and an attached session is never stopped. **Fix:** one master carries the `ProxyCommand`; all other calls use `ProxyCommand=false`.
- **I-7. Overlapping runs, and the sibling's guards (check 23).** The task claims parity with `test:remote` but did not list its guards. Missing: the per-branch lock, and stopping the remote suite on Ctrl-C or a dropped connection. Two runs on one branch shared a session: the second's `rsync --delete` changed files under the first's suite, and the first's teardown stopped the second's VM. **Fix:** the guard table in the task, unique names, the busy check and `flock`.
- **I-8. The rollback used `colab stop --all`.** It walks the local store only (`commands/session.py:410-418`), so it misses sessions that lost their name or used another `--colab-config`, and it stops unrelated ones, such as a `task.364` workstation with unpushed work. **Fix:** stop by name or endpoint.

## Findings: Optional

- **O-1.** The time limits were measured on the LAN server. Phase 0 now records `nproc`, memory and the `.git` transfer time (172 MB per throwaway run).
- **O-2.** The sync sends local branches that were never pushed to a Google VM. The contributor doc now has to say so.
- **O-3.** "All three awk tiers (gawk, mawk)" named two. `tracker-access.test.sh:1529` loops over two.
- **O-4.** `jq` was `>= 1.7.1` in two places and `>= 1.7` elsewhere. Now `>= 1.7`, installing `1.7.1`.
- **O-5.** `colab sessions` lists the whole account, so "reports 0 active sessions" can fail for an unrelated session. Reworded.
- **O-6.** `docs/architecture/concepts/tech-stack.md` does not mention the route (pre-pass B). Added to Phase 5.

---

## Checks Run

- **Pre-pass B (architecture):** `drift`, 2 low findings (O-6). Axes checked: What this repo produces, File naming, Status lifecycle, Plan files, Registries, Validation before commit, Do not. Axes source: `architecture`.
- **Pre-pass C (codebase):** `not-implemented`, no findings.
- **Check 31 (the plan's own commands):** the suite command, the stdin bootstrap, the trap and the ssh design were run locally (I-1 to I-4). The replacement design was run against `sshd -i`, with a script in place of `colab`: exit status `7` came back as `7`, `rsync` worked over the socket, a command outlived `ControlPersist`, the idle master ended its proxy, and a later client got `255` and started no new proxy. `flock -n` refused while held and succeeded after release.
- **Unrun, no safe form:** `colab new`, `colab ssh` and `colab stop`. They use a Google login and spend compute units. The claims about them above come from reading the installed CLI's source, not from running it. Phase 0, run by the owner, is the first live check.
- **Downloads:** the Node 22.14.0, `jq` 1.7.1 and ShellCheck 0.11.0 URLs all answer 200.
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

**Score:** 9/10. **Confidence:** Medium until Phase 0 runs: nothing here has touched a live Colab VM.

---

## Next Steps

1. The owner runs Phase 0; it can change the time limits and the bootstrap sources.
2. `/develop-task` for task 363.
3. Review task 364 before building it. It still names `ControlPath /tmp/cm-colab-%C`, which review 1 removed here.

---

## Review Metadata

- **Reviewer:** review-task (agent)
- **Task File:** docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md
- **Previous review:** `task.363.review.1.colab-headless-test-and-agent-offload.md`
