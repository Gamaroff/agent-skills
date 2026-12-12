# Implementation Report: Remote IDE and agent workstation over colab ssh

**Task**: `task.364.colab-remote-ssh-ide-workstation.md`
**Run Number**: 1
**Started**: 2026-12-11 21:24
**Status**: In Progress
**Report format**: 2

---

## Summary

First pipeline run: build the Colab Remote-SSH workstation (`ssh-config.sh`, `dev-up.sh`, `dev-down.sh`, `as-colabrunner.sh`, `bootstrap.sh --workstation`), its offline tests and contributor guide.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | medium                                                                     |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Board status        | In Progress ✅ (gh-stage `transitioned`; Priority already P2 Medium)       |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.364.*` exists in git                              | Branch created at `7f851bbce` | —                    | 2026-12-11T21:25Z |
| 2. review-task             | ⏭️ Skipped | `task.364.review.{N}.{name}.md` exists (or skip logged)                | Ready for Development + `task.364.review.1.*.md` (9/10, READY TO IMPLEMENT) | —                    | 2026-12-11T21:26Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline; 20/21 plan boxes (live probe open); ci:fast 9874/0 fail, eval:all green; 6 mutations red | `.summaries/step-3-iteration-audit-1.json` | 2026-12-11T22:36Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.364.qa.{N}.*.md`; `task.364.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.364.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-11

- Input `364` resolved as task.364 by `resolve-bare-task.sh` (`found`); a bare number is a task id first.
- Phase 0 ran inline (no Explore fan-out): resolver = `resolve-bare-task.sh`, tracker state read with `gh issue view 1057` (open, board `Todo`), lite-mode inputs derived from the document: risk_level `medium`, 6 phases (0–5), multi-module → `standard`.
- Feature branch base: develop — source: asked (Recommended; task.363 prerequisite merged there as #1061)
- PR target branch: develop — source: asked (Recommended)
- Mode: standard — source: detector. Skips: none. Refused: none.
- qa-planning gate: skipped (auto — no prompt)
- Branch: `feature/task.364.colab-remote-ssh-ide-workstation` from `develop` at `7f851bbce`, pushed. Implementation report stashed before branch creation, restored after.
- Tracker: work-started comment `posted` on #1057; GitHub board: work-started → transitioned (In Progress).
- Step 2 skipped: status Ready for Development and review report `task.364.review.1.colab-remote-ssh-ide-workstation.md` exists (skip table, develop-task row 3). Its one condition, task 363 merged, holds (#1061).
- Plan file found: docs/tasks/task.364.colab-remote-ssh-ide-workstation/task.364.plan.colab-remote-ssh-ide-workstation.md — included as implementation context for /develop
- Pre-develop surface map: 6 files identified in scripts/colab, scripts/lib, tests (inline fallback, no Explore dispatched — Explore agents hung three times in earlier sessions): `scripts/colab/bootstrap.sh` (stdin toolchain installer, stamp exits early), `scripts/colab/colab-lib.sh` (key, auth, `colab_ssh_args`/`colab_master_args` already take the socket, `colab_lock_command`, `colab_suite_script`), `scripts/colab/run.sh` (test:colab runner), `scripts/lib/sync-worktree.sh` (`sync_worktree_to_remote`), `tests/test-colab-runner.test.js` (stub conventions, `spawnBudget`), `package.json` (`test:colab`).
- Step 3 inline — /develop not invoked: the plan names every file and snippet, and task 363's merged code was read in full above.
- Live Colab runs (owner decision, asked 2026-12-11): the owner runs the Phase 0 probe now; the acceptance runs are recorded at QA. The agent never runs `colab` itself.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md

### Step 3 — develop (inline), 2026-12-11/12

- **Code wins over the plan (task 363's merged `colab-lib.sh`):** `colab_ssh_args` / `colab_master_args` already take the socket, and `colab_suite_script` / `colab_lock_command` already hold the suite command and the VM lock, so `run.sh` is unchanged and `as-colabrunner.sh` reuses them (it takes `flock` on `COLAB_VM_LOCK` directly, on the VM). New shared helpers in `colab-lib.sh`: `colab_workstation_socket` (one definition of the `cm-agent-skills-<hash8>` path for ssh-config, dev-up and dev-down), `colab_session_state` (running / absent / unknown — absent only on exit 1 with the exact "Session 'NAME' not found." line, read from `colab_cli/commands/session.py`), `colab_valid_name`, `colab_config_safe`.
- **The audit is its own file**, `scripts/colab/audit-unsaved.sh`, sent over stdin as the plan says, so it is shellcheck'd and runs for real against real git repositories in the tests. Added `GIT_CEILING_DIRECTORIES` so a checkout with its `.git` gone cannot be audited as a parent repository.
- **ControlPersist 10m on both sides:** dev-up passes `-o ControlPersist=10m` before `colab_master_args`' `5m` (ssh keeps the first value), matching the managed block.
- **ControlPath is absolute (`$HOME/...`), not `~/...`:** ssh expands `~` from the passwd entry, dev-up from `$HOME`; one absolute path means the IDE always joins dev-up's master.
- **Branch choice moved onto the VM:** "is the local branch on origin?" is answered from the fresh clone's `refs/remotes/origin/*`, so dev-up makes no network call from the laptop (the plan implied `ls-remote`).
- **Finding, ProxyCommand stderr:** with `ControlPersist` set, OpenSSH sends the ProxyCommand's stderr to /dev/null, so the "session is not running" message shows only under `ssh -v`. The guard itself holds (status asked, proxy never started — tested with the real ssh). Documented in the guide; the test asserts behaviour, not the message.
- **Finding, Drive cache never filled as planned:** Drive can only be mounted on an existing VM, so the first `colab:up` always downloads to the VM's own cache and later runs skip the download. Fix: `--workstation` copies verified local archives onto the Drive cache (`.part` files skipped); guide documents `colab new` + `colab drivemount` before `colab:up` for a cached install. Held by a test.
- **gh pin:** `GH_SHA` taken from the release's `gh_2.67.0_checksums.txt` and checked against the downloaded tarball (`d77623…68d5`, layout `gh_2.67.0_linux_amd64/bin/gh`), 2026-12-11.
- **Docs checked against the CLI:** `colab drivemount` needs an existing session (`-s`), and `colab ssh --force` exists ("Kill all existing SSH sessions… when a dead client causes HTTP 429") — from `colab … --help`.
- **Six fault-injection mutations in the audit, each made with Edit and reverted, each turning its own test red** (`--test-name-pattern dev-down`, 13 tests):
  1. no modified/staged check → red: modified file, staged-only change, linked-worktree edit (3 fail)
  2. no untracked check → red: untracked file (1)
  3. no unpushed-commit check → red: branch commit, detached-HEAD commit (2)
  4. no stash check → red: stash (1)
  5. main checkout only (`for wt in "$repo"`) → red: linked-worktree edit (1)
  6. a git error read as clean (`worktree list … || return 0`) → red: unreadable repository (1)
  After revert: 13/13 green.
- Offline suites: `tests/test-colab-workstation.test.js` 35/35 and `tests/test-colab-runner.test.js` 62/62 under `CI=true` (97 total). `lint:shell` (162 scripts) and `lint:secrets` clean with the new files intent-added; `format:check` clean.
- **Fast gate iter 1 (`npm run test:remote`): red, 1 real failure.** The triage subagent found it: the repo-wide guard `shared/resources/tests/git-output-bounded.test.mjs` flagged the new test's `git()` helper, which calls `spawnSync("git", …)` without `maxBuffer`. Fix: `maxBuffer: 256 MiB`. The guard was red on iter 1 and is green after the fix (47/47 locally, with the workstation suite).
- **`eval:all` (LAN server): green** on the second attempt. The first never ran a test: rsync exited 24 because a doc Edit's temp file vanished mid-sync (edits made while a sync is in flight). No edits during the re-run.
- CHANGELOG placement check (base develop): passed. Loop audit iter 1: `ready-for-review`, 20/21 — the open box is the Phase 0 live 6-channel probe, awaiting the owner. Develop-complete comment: `posted` (count 20).

### Step 4 — create-pr

- SCOPE_PATHS: `docs/tasks/task.364.colab-remote-ssh-ide-workstation`, `AGENTS.md`, `CHANGELOG.md`, `docs/architecture/concepts`, `docs/contributing`, `package.json`, `scripts/colab`, `tests`. Pre-flight guard: no out-of-scope untracked paths, nothing held. Report link check: ok.
- **Fast gate iter 2: green.** `ci:fast` on the LAN server: 9874 tests, 9871 pass, 0 fail; `tmp-leak: ratchet ok`; format:check clean.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.364.colab-remote-ssh-ide-workstation
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
