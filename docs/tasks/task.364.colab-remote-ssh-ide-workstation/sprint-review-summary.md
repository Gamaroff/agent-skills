# Sprint Review Summary - Remote IDE and agent workstation over colab ssh

**Story/Task ID:** task.364
**Completed Date:** 2026-12-12
**Completed By:** develop-task pipeline (Lorien Gamaroff, owner)
**Pull Request:** [#1066](https://github.com/Gamaroff/agent-skills/pull/1066)

---

## Summary

A Google Colab VM can now be used as a workstation. `npm run colab:up` provisions it with a full clone of the repository. You reach it from an IDE over Remote-SSH, or with `ssh colab-dev` and `tmux`. `npm run colab:down` refuses to stop a VM that holds unsaved work.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] `scripts/colab/ssh-config.sh` writes, checks and removes a fenced `Host colab-dev` block in `~/.ssh/config`. It is idempotent, sets mode `0600`, and refuses a block it does not own or whose markers are malformed.
- [x] `npm run colab:up` installs the CI tools, `gh` and `tmux`. It clones with full history and tags into `/content/agent-skills` and runs `npm install`.
- [x] Six concurrent ssh channels share one master connection with no HTTP 429 (live).
- [x] Connecting never creates a VM: with the session gone, `ssh colab-dev` fails.
- [x] `npm run colab:down` fails closed. It exits 3 on modified, staged, untracked, unpushed or stashed work in the checkout or any linked worktree. It exits 1 when the check cannot finish.
- [x] Tests run as the non-root `colabrunner` user in a copy (`scripts/colab/as-colabrunner.sh`).
- [x] A GitHub token is sent only with `--gh-auth` / `--gh-token-stdin`, on stdin, never in argv or `.git/config`.
- [x] There is an optional Google Drive cache for toolchain archives. When Drive is not mounted, the run prints one notice and continues.
- [x] A warm re-run does one `git fetch` pass and makes no re-downloads.

### Key Features Implemented

- **Fenced SSH config writer**: a classifier and writer with a six-state refusal contract.
- **Workstation provisioner**: `dev-up.sh`, plus `bootstrap.sh --workstation`.
- **Teardown guard**: `dev-down.sh`, plus `audit-unsaved.sh`.
- **Non-root test runner**: `as-colabrunner.sh`.

---

## Technical Details

### Files Modified/Created

- `scripts/colab/ssh-config.sh`, `dev-up.sh`, `dev-down.sh`, `audit-unsaved.sh`, `as-colabrunner.sh`: new
- `scripts/colab/bootstrap.sh`, `colab-lib.sh`, `run.sh`: `--workstation` mode, one store definition, name and path guards
- `tests/test-colab-workstation.test.js`: offline tests for the scripts
- `package.json`: `colab:up`, `colab:down` and `colab:ssh-config` scripts
- `docs/contributing/colab-remote-dev.md`, `AGENTS.md`, `docs/architecture/concepts/tech-stack.md`, `CHANGELOG.md`

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** none

---

## Testing & Quality Assurance

- **QA:** 5 gates (CONCERNS ×4, then PASS 100/100). The PR review returned APPROVE.
- **Tests:** the offline suites run on every PR, and `ci:fast` passed with 0 failures. Live acceptance runs are recorded in `task.364.qa.1.colab-remote-ssh-ide-workstation.md`.
- **Mutation proofs:** six teardown-audit mutations each turned their own test red.

---

## Security & Compliance

- **Security:** PASS. 168 probes over 5 controls, 0 reproduced, 0 escaped (`task.364.dod.1.security.run.json`).
- **Compliance:** not applicable (developer tooling).

---

## Demo Notes

1. Run `npm run colab:up`, then `npm run colab:ssh-config -- --apply`.
2. Run `ssh colab-dev`, or open the remote folder `/content/agent-skills` over Remote-SSH to host `colab-dev`.
3. Leave an uncommitted edit, then run `npm run colab:down`. It exits 3 and the VM keeps running.

## Known Limitations / Future Work

- T364-QA-10 (low): when ssh-config prints nothing on stdout, the connect line can show shell startup noise in place of the reason.
- Cycle 1 CR-2/CR-3: there are two liveness probes and two `absolute_path` copies.
- The live `--gh-auth` push and the Drive observation-log check were moved to a follow-up task, approved by the owner on 2026-12-12.
