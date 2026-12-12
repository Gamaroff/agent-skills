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
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1066: https://github.com/Gamaroff/agent-skills/pull/1066 | —                    | 2026-12-11T22:38Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.364.qa.{N}.*.md`; `task.364.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 5 gates (CONCERNS ×4 → PASS 100); 5c APPROVE (`task.364.pr-review.1`) | —                    | 2026-12-12T05:55Z |
| 7. finalise                | ✅ Done | `task.364.dod.{N}.*.md`; task `status: accepted`                       | ACCEPTED (`task.364.dod.1.*.md`); CI 2 SUCCESS @ `c0e85da5f`; #1057 closed | —                    | 2026-12-12T06:21Z |
| 8. commit-changes          | ✅ Done | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-12-12T06:22Z |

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
- Commit `26104cd8e` (one feature commit, scope staging), pushed. PR #1066 → develop: https://github.com/Gamaroff/agent-skills/pull/1066. Body written from the diff in session (the summariser subagent was not dispatched: the author had just written and verified every file). Leak check: clean.
- Tracker: in-review comment `posted` on #1057. GitHub board: in-review → `stage-disabled` (the workflow record does not move the column at this moment). Post-PR state check (inline `gh pr view`): OPEN, MERGEABLE, 0 errors. Lock `pr_url` set.

### Step 5 — QA, live evidence

- Asked the owner before QA (AskUserQuestion): "I'll run both now (Recommended)". The owner runs the Phase 0 probe (`probe-364.sh`) and the acceptance run (`acceptance-364.sh`: temp ssh config, cold and warm `colab:up`, 6 channels, `as-colabrunner ci:fast`, optional `--gh-auth` push, `colab:down` refusal then stop, no VM on reconnect). QA waits for the transcripts; the agent runs no `colab` command.
- **Changed by the owner, 2026-12-12:** asked why the agent could not run them, the owner said "Go ahead": the agent runs both, without the `--gh-auth` push check (no token handled by the agent).
- **Phase 0 probe, live (2026-12-12T03:05:56Z → 03:06:08Z):** `colab new -s probe-364` READY; master `exit 0`; 6 parallel `ssh` over the master all answered (`slot-1`…`slot-6`); proxy log lines mentioning 429: **0**; `-O check` → `Master running`; session stopped by the trap ("Session terminated"). Probe script rc 0.
- **Acceptance run, live (session `acc-364`, 2026-12-12T03:06:14Z → 03:37:50Z), script rc 0:**
  0. `ssh-config --apply` into a temp file: `applied`; second apply `already-configured` (rc 0 both).
  1. Cold `colab:up`: session created, bootstrap + workstation (gh 2.106.1 already on the image ≥ 2.40, so the pinned 2.67.0 was not fetched; tmux 3.4), full clone, branch checked out, `.agents/skills` symlink created, `npm install`. rc 0, **80 s**.
  2. Six parallel `ssh -F <temp> colab-dev` over dev-up's master: all six answered, no 429. HEAD `26104cd8e` on the feature branch; `tmux`, `gh` present.
  3. Warm `colab:up`: both stamps valid, `git fetch --all --tags` only, branch unchanged. rc 0, **8 s**.
  4. `as-colabrunner.sh ci:fast` on the VM: 9874 tests, 9872 pass, **0 fail**, tmp-leak ratchet ok, rc 0 (1787 s); colabrunner uid 1001; checkout owner still root.
  5. Push from the VM: **not run** (no token handled by the agent).
  6. Untracked file → `colab:down` **rc 3**, lists the file, "was NOT stopped"; `colab status` rc 0 (running).
  7. File removed → `colab:down` rc 0, "nothing unsaved", session stopped.
  8. `ssh -F <temp> colab-dev true` → **rc 255**; `colab sessions` lists no acc-364 (no VM created). Safety-net stop: "not found".
- **Follow-up, live (session `acc-364b`, 03:38:22Z → 03:40:03Z), rc 0:** uncommitted edits in the checkout (a marker line in tracked `README.md`, a new `acc:probe` root script in `package.json`); `as-colabrunner.sh acc:probe` ran in `/content/agent-skills-check` as `uid=1001 user=colabrunner`, found the marker (count 1) and the uncommitted script itself, rc 0; owner of the checkout and of `README.md` still root. Edits dropped; `colab:down` rc 0. No session left running (`colab sessions`: none).
- QA cycle 1: gate CONCERNS 90/100 (`task.364.gate.1.colab-remote-ssh-ide-workstation.yml`); probe records `task.364.qa.1.security*.run.json` (62 executed, 0 escaped); PR comment and tracker comment `posted`; changes-requested → `stage-disabled`.
- **T364-QA-3 owner decision (AskUserQuestion, 2026-12-12): "Move to follow-up (Recommended)".** The live `--gh-auth` push and the Drive observation-log run leave this task's Live verification list with the owner named as approver, and go to a follow-up task.
- **Not verified live:** the `--gh-auth` push (criterion 350/387 live half) and Google Drive (353/388/393) — Drive needs the owner's browser consent (`colab drivemount`). Both are held offline by tests.
- **Fast gate iter 2: green.** `ci:fast` on the LAN server: 9874 tests, 9871 pass, 0 fail; `tmp-leak: ratchet ok`; format:check clean.
- **Step 7 — finalise:** DoD summary: `docs/tasks/task.364.colab-remote-ssh-ide-workstation/task.364.dod.1.colab-remote-ssh-ide-workstation.md` — ACCEPTED. AC 18/18 (#12, #13 graded from CI reading 1); security PASS, 168 probes over 5 controls from the agent's plan, 0 reproduced, 0 escaped (`task.364.dod.1.security.run.json`); compliance NOT_APPLICABLE; docs PASS. Registry row ticked (`planned` → `accepted`, staged).
- CI reading 1: SUCCESS @ `351b94bea759` (5 checks); CI reading 2: SUCCESS @ `c0e85da5ff7d` (5 checks, 60 s) — acceptance commit `c0e85da5f` (`docs(task.364): accept — DoD, sprint review; registry ticked; 5c review carried`).
- Canonical summary posted to PR: https://github.com/Gamaroff/agent-skills/pull/1066#issuecomment-7646234000
- DoD body posted to PR — comment URL: https://github.com/Gamaroff/agent-skills/pull/1066#issuecomment-7646244898
- Issue close: #1057 tracker comment `posted` (stage `done`), closed, state confirmed `CLOSED`; Document link already on `develop` (unchanged).
- Board transition: `gh-stage.js --stage done` → `already` (card already in Done).
- Task completed — task.364 accepted 2026-12-12. Tracker debt: none (no deferred mutation; every tracker call posted or was already done).

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-12
**Gate Result**: CONCERNS
**Issues Found**: 3 — T364-QA-1 one `--colab-config` file spelled differently gives different ControlPath sockets (code-review CR-1, reproduced by QA); T364-QA-2 the zero-download cache criterion names four archives, the test covers jq only; T364-QA-3 the live `--gh-auth` push and Drive checks are unrun (owner)
**HIGH findings**: 0
**MEDIUM findings**: 3
**Traceability**: skipped (no traceability matrix for a task; criteria mapped in the QA report)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)
- fix_cycle: not supplied, so it was derived from the gate (cycle 1). The findings ingester and the pre-fix mapping subagents were not dispatched: the same session wrote the gate one step earlier, so the three findings were already in context. Independent ingestion did not run.
- **T364-QA-1 (fixed)**: `colab_workstation_socket` in `scripts/colab/colab-lib.sh` now hashes `realpath -m` of the config path. That is the one function all three callers use, so `colab:up`, `colab:ssh-config` and `colab:down` agree whatever spelling they get. New test `ssh-config: one session store spelled several ways is one socket` covers both directions: five spellings (`./`, `..`, `//`, a symlinked directory) give one socket, and a different file gives a different one. The existing test `two sessions, or two session stores, never share a socket` stays green. Mutation: with the canonicalising line disabled, the new test went red (1 fail); after the revert it is green.
- **T364-QA-2 (fixed)**: new test `bootstrap: cached node, jq, shellcheck and gh archives install with no download` builds real node `.tar.xz`, shellcheck `.tar.xz` and gh `.tar.gz` archives plus the jq binary in `--cache-dir`, with the pinned checksums rewritten. It runs `--workstation` and asserts four `cache-hit` lines, zero `curl` calls and four installed binaries. Mutations: corrupting the node, shellcheck and gh checksum argument, one at a time, each turned the test red; after each revert it is green.
- **T364-QA-3 (owner decision)**: the two live checks are moved to a follow-up task in the task's Live verification list, each line naming the approver (Lorien Gamaroff, 2026-12-12). The follow-up task is filed through `/create-task` after this pipeline.
- Criteria ticked on evidence: the credential-wiring criterion (offline secret-hygiene tests), the Drive cache/degradation criterion (offline Drive tests plus the live not-mounted notice) and the four-archive cache criterion (the new test).
- Validation: local workstation + runner suites 99/99 (`CI=true`), shellcheck and format clean; `npm run test:remote` 9876 tests, 9873 pass, 0 fail, tmp-leak ratchet ok. Commit `e1c2eaef5`; push-policy `qa-cycle` → push (code changed), pushed.
- Step 3.5: identity rule probed in both directions (above). Without `-m` (macOS) `realpath` fails and the path is used as typed, which is the old behaviour. CR-3 (the duplicated `absolute_path`) was left as it was: the hash is now canonical whatever the callers pass.

### QA Cycle 2 — 2026-12-12
**Gate Result**: CONCERNS
**Issues Found**: 3 — T364-QA-4 the CLI default store, named or implicit, gets two sockets (CR-1, reproduced by QA: 27e40673 vs 728c41ad); T364-QA-5 the `colab:up` connect hint drops the run's options (CR-2); T364-QA-6 `path.join` hid three of the spelling test's five cases (CR-3, reproduced)
**HIGH findings**: 0
**MEDIUM findings**: 2 (plus 1 LOW)
**Traceability**: skipped (as cycle 1)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)
- fix_cycle: not supplied, so it was derived from the gate (cycle 2). The findings ingester and the mapping subagents were not dispatched, for the same reason as cycle 1, so independent ingestion did not run.
- Repeat-subject check (`repeat-subject.mjs`, previous fix `e1c2eaef5`): `colab-lib.sh` and the workstation test file. Narrowing residue: those two files (repeat subject). Move: consolidate. The store identity is now defined once, in `colab_store_path`, and the socket and the run lock both use it.
- **T364-QA-4 (fixed)**: new `colab_store_path` in `colab-lib.sh` maps an empty config to the CLI's default store, then applies `realpath -m`. `colab_workstation_socket` hashes it, and `run.sh` `lock_session_name` uses it in place of its own inline `realpath`. The test asserts that no `--colab-config` and a `..` spelling of the default store give one socket, and that this differs from another store. Mutation: dropping the default substitution turned it red.
- **T364-QA-5 (fixed)**: `dev-up.sh` builds `BLOCK_ARGS` once and uses it for both the `--check` call and the printed hint, each word `%q`-quoted. New test `dev-up: the printed ssh-config command, run as printed, configures this run's session` uses a non-default session, host and a store path containing a space. It runs the printed words through `bash -c`, and `--check` with the same options then reads `configured`. Mutation: the bare hint turned it red.
- **T364-QA-6 (fixed)**: the spellings are built by string concatenation, and two relative spellings (`cfg/s.json`, `./link/../cfg/s.json`) were added. They resolve against `INIT_CWD`. Mutation: with `realpath` removed, the test was red, with 6 distinct sockets across the 7 spellings, so every case now registers.
- Step 3.5: identity checked both ways. Same store: implicit default and explicit default, and the 7 spellings. Different store: `t.json`, and the default against `cfg/s.json`. The run lock's key is unchanged for every input: `STORE` already held the default, and the trimmed output is identical.
- Validation: workstation + runner suites 100/100 (`CI=true`), and `shellcheck -S warning` and Prettier are clean.
- LAN `ci:fast` on `07c3502f6`: 9877 tests, 1 fail. The new hint test ran ssh-config with the host's PATH, and the LAN image has no real `colab`. Fixed by giving the test a stub-only PATH directory. Calibrated: with `colab` hidden, the committed test fails and the fix passes. Amended into the unpushed commit, giving `4ea9fa30a`, which was pushed (push-policy `qa-cycle` → push).

### QA Cycle 3 — 2026-12-12
**Gate Result**: CONCERNS
**Issues Found**: 2 — T364-QA-7 the connect hint is offered on `--check` states that `--apply` refuses (CR-1, reproduced: a user `Host colab-dev` stanza gives check rc 2, apply rc 2; control: absent gives rc 1, then 0); T364-QA-8 the spelling test fails where `realpath` has no `-m` (CR-2, reproduced with a stub)
**HIGH findings**: 0
**MEDIUM findings**: 1 (plus 1 LOW)
**Traceability**: skipped (as cycle 1)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5). Convergence: MEDIUM 3 → 2 → 1 at HIGH 0, so the loop is converging.

#### qa-fix (5b)
- fix_cycle: derived from the gate (cycle 3). The ingester and mapping subagents were not dispatched, as in earlier cycles.
- Repeat-subject check (previous fix `4ea9fa30a`): `dev-up.sh` and the workstation tests. Narrowing residue: those files (repeat subject). Move: patch. The two findings are distinct defects in the deliverable: the hint's exit-code classification, and a host-dependent assertion. They are not one mechanism narrowed again.
- **T364-QA-7 (fixed)**: `dev-up.sh` captures `--check` output and branches on the state word ssh-config prints. `configured` gives the connect line. `absent` or `outdated` gives the `--apply` hint. Anything else prints `not set up:` and ssh-config's own first line. The exit code alone could not decide: exit 1 also means a config file it could not read. New test `dev-up: a state --apply would refuse gets ssh-config's own reason, not the --apply hint` uses a user `Host colab-dev` stanza, with the absent state as the control. Mutation: every state given the hint turned it red.
- **T364-QA-8 (fixed)**: `realpathFolds(env)` asks the `realpath` the scripts will find whether `-m` folds `..`. The canonical-spelling test skips, saying why, where it does not. New test `ssh-config: where realpath has no -m, a store is hashed as typed and the block still writes` holds the fallback on every host with a stub that refuses `-m`. Mutation: dropping the `|| printf` fallback turned it red. Calibration: forcing `realpathFolds` false makes the spelling test skip, not fail.
- CR-3 cleanup taken: `run.sh` now sets `STORE=$(colab_store_path "$CONFIG")`, so the default store path is written once, in `colab-lib.sh`, and the lock key reads `STORE` directly. Mutation: an inline default without `colab_store_path` failed one runner lock test.
- Validation: workstation + runner suites 102/102 with 0 skipped (`CI=true`, `colab` off PATH), shellcheck on all `scripts/colab/*.sh` clean, Prettier clean.
- LAN `ci:fast` at `64b6a62d2`: 9879 tests, 0 fail, tmp-leak ratchet ok. Pushed (push-policy `qa-cycle` → push).

### QA Cycle 4 — 2026-12-12
**Gate Result**: CONCERNS
**Issues Found**: 1. T364-QA-9: the connect branch matches the state word on stdout and stderr merged (CR-1, reproduced: a bash locale warning turns `configured` into "not set up"; control: the same environment with stdout only reads `configured`)
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (as cycle 1)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 4 of 5). Convergence: MEDIUM 3 → 2 → 1 → 1 at HIGH 0.

#### qa-fix (5b)
- fix_cycle: derived from the gate (cycle 4). The ingester and mapping subagents were not dispatched, as in earlier cycles.
- Narrowing residue: `dev-up.sh` connect classification (repeat subject, third cycle). Move: narrow the contract. The branch now reads only the channel ssh-config defines for its state, the first line of stdout where `say()` prints it, rather than any text the process emits. stderr is shown only when stdout is empty.
- **T364-QA-9 (fixed)**: `dev-up.sh` sends `--check` stderr to `$WORK_DIR/check.err` and branches on stdout's first line: `configured:`, `absent:` or `outdated:`, any other non-empty state (shown as is), or empty (the first non-blank stderr line). New test `dev-up: a stderr line ahead of ssh-config's state word does not decide the connect line` uses `BASH_ENV` to inject a stderr line into every bash. It checks that the absent state still gets the `--apply` hint, that a refusal names its stdout state without the noise, and that an unreadable `~/.ssh/config` shows ssh-config's stderr reason. Mutations: the merged `2>&1` capture, and an empty fallback, each turned it red.
- Advisory CR-2 taken: `colab-lib.sh` names the default once as `COLAB_DEFAULT_STORE`. `run.sh` reads the store as the CLI is given it (`${CONFIG:-$COLAB_DEFAULT_STORE}`), which restores the pre-cycle-3 read and message, and the lock key alone goes through `colab_store_path`. Mutation: a raw `STORE` lock key failed a runner lock test.
- Cleanup CR-3 taken: the fallback test is retitled "…the block still prints", which is what it asserts.
- Validation: workstation + runner suites 103/103 with 0 skipped (`CI=true`, `colab` off PATH). shellcheck and Prettier are clean.
- LAN `ci:fast` at `26d3606ac`: 9880 tests, 0 fail, tmp-leak ratchet ok. Pushed (push-policy `qa-cycle` → push).

### QA Cycle 5 — 2026-12-12
**Gate Result**: PASS (100/100)
**Issues Found**: 1 low. T364-QA-10: with stdout empty, the connect line's reason can be shell startup noise (CR-1, reproduced: `BASH_ENV` noise gives "bash: warning: injected"; the control gives "✗ …/.ssh/config is not a readable file")
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (as cycle 1)
**PR Review**: APPROVE — `task.364.pr-review.1.colab-remote-ssh-ide-workstation.md` (conformance lens only, `--effort medium --no-code`; 0 findings; anchors checked against `351b94bea`). PR comment posted. `ready-for-merge` signalled. The carry had no doc-only findings: the review report is staged for the acceptance commit.
**Loop exit**: PASS → 5c → APPROVE → Step 7
**Action**: Gate 5 is the last gate the budget allows, so no fix follows it. T364-QA-10 stays open in `top_issues` as a known low residual and is listed in `recommendations.future`. A fix here would be ungated. The deterministic rule (no high, no medium, every NFR PASS) gives PASS. The quality score follows `100 − 20 × FAILs − 10 × CONCERNS` over NFR statuses, as in gates 1–4. Commit `351b94bea` holds only gate records; the push was deferred under push-policy `qa-cycle`, and `qa-pre-5c` pushes it before `/review-pr`.

---

## Completion

**Finished**: 2026-12-12T06:22Z
**Final Status**: Completed
**Branch**: feature/task.364.colab-remote-ssh-ide-workstation
**PR**: https://github.com/Gamaroff/agent-skills/pull/1066
**QA Iterations**: 5 (gates CONCERNS ×4 → PASS 100; 4 fix cycles; 5c APPROVE)
**DoD Summary**: `docs/tasks/task.364.colab-remote-ssh-ide-workstation/task.364.dod.1.colab-remote-ssh-ide-workstation.md`
**Tracker debt**: none

**Completion Summary**: Implemented the Colab Remote-SSH workstation: a fenced `~/.ssh/config` writer (`ssh-config.sh`), the `colab:up` provisioner (`dev-up.sh`, `bootstrap.sh --workstation`), a fail-closed `colab:down` guard (`dev-down.sh`, `audit-unsaved.sh`), the non-root test runner `as-colabrunner.sh`, offline tests and the `colab-remote-dev.md` guide. Phase 0 and the acceptance runs were done live. QA took five gates; the fixes covered the socket and lock store definition, the four-archive cache test, the connect hint, and reading ssh-config's state from stdout only. The owner moved the live `--gh-auth` push and Drive checks to a follow-up task. T364-QA-10 (low) and cycle 1 CR-2/CR-3 go with them.
