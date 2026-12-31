---
id: task.369
title: "Let colab-workstation install a choice of agent CLIs"
type: task
description: "Replace the agy-only --install-agy / colab.installAgy with a table of agent CLIs (agy, claude, codex) chosen by --agent or colab.agents, and have the skill ask which to install when none is configured."
tags: [colab, colab-workstation, agent-cli, claude, codex, agy]
category: infrastructure
status: accepted
priority: Medium
created: 2026-12-14
updated: 2026-12-14
completed_date: 2026-12-14
assignee: unassigned
estimated_effort_hours: 8
risk_level: Medium
github_issue: 1074
pr_number: 1075
---

# Technical Task: Let colab-workstation install a choice of agent CLIs

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.369.review.1.colab-agent-cli-choice.md` implemented 2026-12-14
**GitHub Issue**: [#1074](https://github.com/Gamaroff/agent-skills/issues/1074)

---

## 1. Overview

`skills/colab-workstation` can install one agent CLI on a Colab VM: the Antigravity CLI (`agy`), through `--install-agy` or `colab.installAgy: true`. Claude Code and the Codex CLI have to be installed by hand after every `colab:up`, because the VM's disk is wiped when it stops.

This task replaces the single agy path with a small **agent table** in `bootstrap.sh` (rows `agy`, `claude`, `codex`), chosen by a repeatable `--agent <name>` flag or a `colab.agents` config key. When neither is set, the skill (not the scripts) asks the user which CLIs to install.

**Key deliverables**

1. An agent table in `bootstrap.sh` with an install command, binary, optional auto-approve alias and stamp per row; `agy` keeps today's files and alias exactly.
2. `--agent <name>` on `dev-up.sh` and `bootstrap.sh`, `colab.agents` in `skills-config.yaml`, and `--install-agy` / `colab.installAgy` kept as working aliases.
3. A `SKILL.md` step that asks which CLIs to install (multi-select) when `colab.agents` is unset, then passes `--agent` flags.

**Expected outcome**: `npm run colab:up -- --agent claude --agent agy` leaves a VM where `claude` and `agy` are on root's `PATH`, and a later run on the warm VM skips both.

---

## 2. Motivation

### Current Problems

1. **One agent only.** `install_agy_cli` (`skills/colab-workstation/scripts/bootstrap.sh:280`, `install_agy_cli() {`) is the only agent installer. Claude Code was absent on the VM started 2026-12-14 (`ssh colab-dev 'command -v claude agy'` returned only `/usr/local/bin/agy`).
2. **Manual reinstall on every VM.** The VM's disk is deleted on stop, so a hand-installed CLI is gone at the next `colab:up`.
3. **The choice is invisible.** A consumer repository with no `colab:` block gets no agent and no prompt; nothing tells the user that agents can be provisioned at all.
4. **Adding an agent means copying a 45-line function.** Each new CLI would duplicate the PATH, profile, bashrc-hook and stamp logic in `install_agy_cli`.

### Benefits

1. Claude Code and Codex are provisioned the same way agy is: idempotent, stamped, and safe to enable on a warm VM.
2. A new agent is one table row, not a new function.
3. A first-time user is asked once, and can save the answer in `colab.agents`.
4. Existing configs with `installAgy: true` keep working with no edit. This repository drops its own (`skills-config.yaml:85`) so its owner is asked.

---

## 3. Technical Background

### Current Architecture

Every name below was found with `git grep -n` on `develop` at `9dbb65220`.

- **Config.** `resolve-colab-config.sh:141` reads `cfg_install_agy=$(read_nested_config_key colab installAgy)`; `:152-163` normalise it to `COLAB_INSTALL_AGY=true|false` and exit 2 on any other value.
- **dev-up.sh.** `:42` `INSTALL_AGY="$COLAB_INSTALL_AGY"`; `:132-133` the `--install-agy` / `--no-install-agy` cases; `:291` `[ "$INSTALL_AGY" != "true" ] || BOOTSTRAP_ARGS+=(--install-agy)`. The bootstrap script is piped over ssh: `bash -s -- "${BOOTSTRAP_ARGS[@]}" <"$SCRIPT_DIR/bootstrap.sh"`.
- **bootstrap.sh.** `:29` `AGY_SCHEMA_VERSION=1`; `:98` `local workstation=0 install_agy=0`; `:122` the `--install-agy)` case; `:149` `[ "$install_agy" = 0 ] || install_agy_cli`; `:280-325` `install_agy_cli` writes `/etc/profile.d/colab-workstation-agy.sh` (PATH line + `alias agyd=…`), a bashrc hook line tagged `# colab-workstation-agy`, and the stamp `var/lib/colab-workstation/bootstrap-agy-v1.stamp`. `:284` the installer defaults to `curl -fsSL https://antigravity.google/cli/install.sh | bash`, overridable by `COLAB_AGY_INSTALL_CMD` (tests only).
- **Tests.** `skills/colab-workstation/tests/colab-workstation.test.js:669` `describe("bootstrap.sh opt-in agy + agyd provisioning"` (stubs, warm-stamp skip) and `:856` `describe("dev-up.sh installCommand, bootstrapHook, and --install-agy wiring"`. Temp dirs go through `mkTmpDir(t)` (`:15-16`, removed in `t.after`).

**Existing mechanisms this task extends, not duplicates.** `install_agy_cli` already does the idempotent install / profile / bashrc-hook / stamp job. The new code **replaces** it with one generic `install_agent_cli <name>` driven by the table; agy becomes a row. No second installer sits beside it.

### Facts the design rests on

- **The config reader cannot return a YAML list.** `read_nested_config_key` returns `""` for a list or map (`shared/resources/read-config.sh:725`, the `__NONE__ | __MAP__) echo ""` arm), so `agents: [claude, agy]` would read as *unset*. `read_nested_config_key_strict` (`:799`) returns `__MAP__` for the same input **on the python tier only**. Run on 2026-12-14 against four scratch configs, with `AGENT_SKILLS_CONFIG_TIER=awk` forcing tier 2: a block list (`agents:` then `- claude`) gives `__MAP__` on both tiers, but the flow list `agents: [claude, agy]` gives the raw text `[claude, agy]` on the awk tier. The resolver must therefore refuse both `__MAP__` and a value starting with `[`. So `colab.agents` is a **comma-separated string** (`agents: claude,agy` or `agents: none`), read with the strict reader, and a list is refused with exit 2 and a message naming the string form.
- **Claude Code refuses auto-approve as root.** Documented at <https://code.claude.com/docs/en/permission-modes>: `--dangerously-skip-permissions cannot be used with root/sudo privileges for security reasons`. The workstation connects as root. **Decision (owner, 2026-12-14): the claude row has no auto-approve alias.** `claude` runs with its normal permission prompts, and the docs say why. A non-root autonomous mode is out of scope.
- **Install commands** (checked 2026-12-14):
  - claude: `curl -fsSL https://claude.ai/install.sh | bash` puts the launcher at `~/.local/bin/claude` (<https://code.claude.com/docs/en/setup>), so `/root/.local/bin/claude` as root.
  - codex: `npm install -g @openai/codex`, binary `codex`, auto-approve flag `--dangerously-bypass-approvals-and-sandbox` (<https://github.com/openai/codex>; no root refusal is documented). Node 22 is on the VM (`/tools/node/bin/npm` there on 2026-12-14).
- **Sign-in cannot be provisioned.** Each CLI signs in on first run (claude prints a URL and takes a pasted code). The VM forgets it on stop. This task documents it, and does not send credentials.

### Target Architecture

- **One agent table in `bootstrap.sh`**, the only place agent names are defined. A row has: name, default install command, binary name, auto-approve alias line (may be empty), schema version. A new `--list-agents` option prints the names and exits **before** the root check, so local scripts can validate a name without restating the list.
- **`install_agent_cli <name>`** replaces `install_agy_cli`. Files per agent: `/etc/profile.d/colab-workstation-<name>.sh`, bashrc hook tagged `# colab-workstation-<name>`, stamp `bootstrap-<name>-v<N>.stamp`. For agy these are today's exact paths, so a warm VM stamped by the old code is still skipped. Test override: `COLAB_<NAME>_INSTALL_CMD` (upper-cased), so `COLAB_AGY_INSTALL_CMD` keeps working.
- **bootstrap.sh flags.** `--agent <name>` is repeatable; `--install-agy` means `--agent agy`. An unknown name exits 2 before anything is installed.
- **Config.** `colab.agents` is a string: `none` or a comma-separated list of table names. It is exported as `COLAB_AGENTS` (space-separated, empty for none), plus `COLAB_AGENTS_SOURCE=config|legacy|unset`. `installAgy: true` alone maps to `agents=agy` with source `legacy`. Setting both `agents` and `installAgy` makes `dev-up.sh` exit 2 and names both keys. **The resolver records a bad shape and does not exit**: it reads both keys by allow-list (`none` or names separated by commas; `installAgy` true or false), sets `COLAB_AGENTS_SOURCE=invalid` and `COLAB_AGENTS_ERROR` for anything else, and does not validate names against the table; `dev-up.sh` alone refuses (QA fix cycles 1 and 2). It is also sourced by `dev-down.sh`, `run.sh`, `ssh-config.sh` and `as-colabrunner.sh` (`git grep -n 'resolve-colab-config'`), and a typo in `colab.agents` must never stop `colab:down` from stopping the VM (review 1, owner decision 2026-12-14).
- **dev-up.sh flags.** `--agent <name>` is repeatable; the first one on the command line replaces the config value. `--agent none` installs nothing, and combining it with a name exits 2. `--install-agy` adds agy and `--no-install-agy` removes it, as today. **dev-up.sh is the one place names are validated**, config and flags alike, against `bootstrap.sh --list-agents`, before any ssh call.
- **The question lives in `SKILL.md`.** The scripts stay non-interactive (they run over ssh and from `run.sh`). Before `dev-up.sh`, the skill runs `resolve-colab-config.sh --print`. When `COLAB_AGENTS_SOURCE=unset` and the user named no agent, it asks one multi-select question whose options come from `bootstrap.sh --list-agents`, then passes `--agent` flags and offers to save the answer as `colab.agents`. When unset and not asked (a direct script run), the default is none, as today.

```mermaid
---
title: Which agent CLIs dev-up.sh installs
---
flowchart TD
  A[dev-up.sh starts] --> B{--agent on the command line?}
  B -- yes --> C[use the CLI list]
  B -- no --> D{colab.agents set?}
  D -- yes --> E[use colab.agents]
  D -- no --> F{installAgy: true?}
  F -- yes --> G[agy]
  F -- no --> H[none]
  C & E & G & H --> I{--install-agy / --no-install-agy?}
  I --> J[add or remove agy]
  J --> K{every name in bootstrap.sh --list-agents?}
  K -- no --> X[exit 2, nothing sent to the VM]
  K -- yes --> L[bootstrap.sh --agent ... on the VM]
```

### Important Clarifications

- The `SKILL.md` question is for an **agent** driving the skill. A human running `npm run colab:up` directly gets no prompt; they get one line saying no agent CLI is configured and how to choose one.
- `as-colabrunner.sh` and `run.sh` (headless tests) install no agents and are unchanged.

---

## 4. Scope

### In Scope

✅ The agent table, `install_agent_cli`, `--agent`, `--list-agents` in `bootstrap.sh`
✅ `colab.agents` parsing and validation in `resolve-colab-config.sh`, and its `--print` output
✅ `--agent` handling in `dev-up.sh` and its usage text
✅ The `SKILL.md` question and the docs that describe agent provisioning
✅ Tests for all of the above

### Out of Scope

❌ **Auto-approve Claude as a non-root user** (`clauded` running as `colabrunner`): needs a second login and a checkout that user can write. A follow-up task if wanted.
❌ **Sending credentials** (`ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `OPENAI_API_KEY`) to the VM. Sign-in stays interactive.
❌ **Removing `--install-agy` / `installAgy`.** They stay as aliases; removal is a later, announced change.
❌ **Pinning agent versions.** Each installer fetches its latest release, as agy's does today.

---

## 5. Breaking Changes

None. The API stays stable:

- `--install-agy`, `--no-install-agy` and `colab.installAgy` behave as today.
- agy's profile file, alias, bashrc hook and stamp keep their paths and contents, so a warm VM is not reinstalled.
- Default with nothing configured is still "install no agent".

The one new refusal: a config that sets **both** `colab.agents` and `colab.installAgy` makes `dev-up.sh` exit 2. No such config exists today, because `agents` is new.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.369.plan.colab-agent-cli-choice.md](task.369.plan.colab-agent-cli-choice.md)

### Phase 1: Agent table in bootstrap.sh

**Risk**: Medium. **Files**: `skills/colab-workstation/scripts/bootstrap.sh`. **Depends on**: nothing.

- [x] Add the agent table (agy, claude, codex) as the only definition of agent names
- [x] Replace `install_agy_cli` with `install_agent_cli <name>`, keeping agy's exact file paths, alias and stamp name
- [x] Add repeatable `--agent <name>`; map `--install-agy` to `--agent agy`; exit 2 on an unknown name before any install
- [x] Add `--list-agents`, which prints one name per line and exits 0 before the root check
- [x] Update the header comment and usage text

### Phase 2: Config and dev-up.sh

**Risk**: Medium. **Files**: `resolve-colab-config.sh`, `dev-up.sh`. **Depends on**: Phase 1 (`--list-agents`).

- [x] Read `colab.agents` with `read_nested_config_key_strict`; refuse `__MAP__` and any value starting with `[` (a YAML list, on either reader tier) with exit 2 naming the string form
- [x] Split and trim the names (no name validation in the resolver); export `COLAB_AGENTS` and `COLAB_AGENTS_SOURCE`; keep `COLAB_INSTALL_AGY` for compatibility
- [x] Exit 2 when both `agents` and `installAgy` are set
- [x] Add `--agent` to `dev-up.sh` with the precedence in § 3; validate the final list (config and flags) against `bootstrap.sh --list-agents` before any ssh call; pass one `--agent` per name to `bootstrap.sh`
- [x] Print one line when no agent is configured, naming `--agent` and `colab.agents`

### Phase 3: SKILL.md question

**Risk**: Low. **Files**: `skills/colab-workstation/SKILL.md`. **Depends on**: Phase 2.

- [x] Add the pre-`dev-up.sh` step: `--print`, then the multi-select question when the source is `unset` and the user named no agent
- [x] Options come from `bootstrap.sh --list-agents`, never a list typed into `SKILL.md`
- [x] Offer to save the answer as `colab.agents`; state that each CLI signs in on first run and that claude runs with permission prompts as root

### Phase 4: Tests

**Risk**: Low. **Files**: `skills/colab-workstation/tests/colab-workstation.test.js`; `tests/test-colab-workstation.test.js` (its `:195` fixture writes `installAgy: false`, which must keep working as source `legacy`; no edit expected). **Depends on**: Phases 1-3.

- [x] Cases in § 8, each mutation-proven

### Phase 5: Docs, bundle, catalog

**Risk**: Low. **Depends on**: Phases 1-3.

- [x] Remove `installAgy: true` from this repository's `skills-config.yaml`; confirm `resolve-colab-config.sh --print` then reports `COLAB_AGENTS_SOURCE=unset`
- [x] Update the runbook's "Because `skills-config.yaml` sets `colab.installAgy: true`" passage (`docs/runbooks/colab-development.md:112`) to match
- [x] Update the docs in § 7 and add an Unreleased `CHANGELOG.md` entry
- [x] `npm run bundle`, `npm run generate-catalog`, `npm run bundle:check`

---

## 7. Files Summary

### Core Implementation

1. ✅ `skills/colab-workstation/scripts/bootstrap.sh`: agent table, `install_agent_cli`, `--agent`, `--list-agents`
2. ✅ `skills/colab-workstation/scripts/resolve-colab-config.sh`: `colab.agents`, `COLAB_AGENTS`, `COLAB_AGENTS_SOURCE`
3. ✅ `skills/colab-workstation/scripts/dev-up.sh`: `--agent`, precedence, the unconfigured hint
4. ✅ `skills/colab-workstation/SKILL.md`: the question, the config key, the agent notes

### Tests

5. ✅ `skills/colab-workstation/tests/colab-workstation.test.js`
6. ☑️ `tests/test-colab-workstation.test.js`: no edit expected; its `installAgy: false` fixture (`:195`) must still pass. Found by `git grep -nE 'installAgy|install-agy|agyd' -- '*.test.*' 'tests/**' 'evals/**'`

### Documentation

7. ✅ `docs/reference/configuration.md`: the `colab:` example (`:111`) and key table (`:1349`)
8. ✅ `docs/runbooks/colab-development.md`: Phase 4 (`:110-137`), the flow diagram (`:36`), the consumer example (`:206-211`)
9. ✅ `docs/runbooks/README.md`: the Colab Development index row (`:42`) names agy
10. ✅ `docs/contributing/colab-remote-dev.md`: how to pick agents
11. ✅ `docs/architecture/concepts/tech-stack.md`: the Colab line, if it names agy only
12. ✅ `CHANGELOG.md`: Unreleased entry
13. ✅ Generated: `docs/reference/skill-catalog.md` and any `references/` copies the bundler refreshes

Doc population: `git grep -nil 'installAgy\|install-agy\|agyd' -- ':!docs/tasks'` (2026-12-14). Re-run it before and after Phase 5, as the plan's Phase 5 says.

14. ✅ `skills-config.yaml`: **remove `installAgy: true` (`:85`)** so this repository's `colab:` block reads as `unset` and the skill asks which CLIs to install (owner decision, 2026-12-14). The legacy alias stays covered by the fixture configs in cases 8 and 10, not by this repository's own config.

---

## 8. Testing Strategy

### Unit Tests (`node --test`, existing stub harness)

Run: `command node --test skills/colab-workstation/tests/colab-workstation.test.js`; full suite via `npm run test:remote`.

1. **Table drives install.** `--agent claude` with `COLAB_CLAUDE_INSTALL_CMD` stubbed: the stub runs once, writes `colab-workstation-claude.sh` with the PATH line and **no alias line**, the bashrc hook and `bootstrap-claude-v1.stamp`.
2. **codex alias.** `--agent codex`: profile holds `alias codexd="codex --dangerously-bypass-approvals-and-sandbox"`.
3. **agy unchanged.** `--install-agy` and `--agent agy` both produce byte-identical files to today's (same profile text, alias, hook, stamp name).
4. **Warm VM from the old code.** A root pre-seeded with today's `bootstrap-agy-v1.stamp` and agy profile: `--agent agy` prints `phase: agy skipped (stamp valid)` and does not call the installer.
5. **Warm enable.** Base stamped, `--agent codex` added later: only codex installs.
6. **Unknown agent** (bootstrap and dev-up): exit 2, nothing installed, no ssh call logged. dev-up covers both an unknown `--agent` flag and an unknown name in `colab.agents`.
7. **`--list-agents`** prints exactly the table names, runs as non-root, and the dev-up validation uses it: copy the scripts directory to a temp dir, add a row to that copy's `bootstrap.sh` table only, and `dev-up.sh --agent <new>` is accepted with no other edit.
8. **Config forms.** `agents: claude,agy` and `agents: claude, agy` → `COLAB_AGENTS="claude agy"`, source `config`; `agents: none` → empty, source `config`; absent → source `unset`; `installAgy: true` alone → `agy`, source `legacy`; `agents: [claude]` and a block list → exit 2 naming the string form, **on both reader tiers** (run each once with `AGENT_SKILLS_CONFIG_TIER=awk`); both keys → exit 2.
9. **dev-up precedence.** `--agent` replaces config; `--agent none` plus a name → exit 2; `--no-install-agy` removes agy from a config list; the ssh log shows one `--agent` per name. **Unset form**: no config and no flag → the bootstrap argv in the ssh log carries no `--agent`, and the "no agent CLI configured" line is printed.
10. **Legacy wiring.** The plan changes the bootstrap argv from `--install-agy` to `--agent agy`, so the `:940` assertion (`--workstation --slug repo-alpha --install-agy`) is updated to the new spelling; config `installAgy: true` must still produce it.
11. **A bad agent name does not block other scripts.** With `agents: nosuch` in config, `dev-down.sh` (stubbed `colab`) and `resolve-colab-config.sh --print` exit 0, while `dev-up.sh` exits 2 before ssh. Mutation: move name validation into the resolver → this case goes red.
12. **`SKILL.md` step.** The Start / Attach step cites `bootstrap.sh --list-agents` and `COLAB_AGENTS_SOURCE`, and no line in that step lists two or more of the table's names (read from `--list-agents`, not typed into the test). Mutation: add an option line naming `claude` and `codex` → red.

**Second-layer defence.** Unknown names are refused twice: in `dev-up.sh` (local) and in `bootstrap.sh` (VM). Case 6 runs `bootstrap.sh` directly with an unknown name, so the VM-side refusal is tested without the local one in front of it. Mutation list: removing the bootstrap check turns only the direct-bootstrap half of case 6 red.

**Mutations to run** (each must turn a test red): drop the alias for codex; write an alias for claude; rename agy's stamp; skip the strict reader (a list reads as unset); accept `none` with a name; drop `--no-install-agy` removal; validate names in the resolver (case 11); type agent names into the `SKILL.md` step (case 12).

### Integration Tests

On a live VM (owner's compute units; ask first): `npm run colab:up -- --agent claude --agent codex`, then `ssh colab-dev 'command -v claude codex agy'` and a second `colab:up` that prints `skipped (stamp valid)` for each. Record the output in the QA report.

### Performance Tests

None needed. Each installer is one network download; no timing criterion is set.

### Consumer Tests

A consumer with no `colab:` block, and one with `installAgy: true`, both behave as today (cases 8 and 10).

---

## 9. Success Criteria

### Functional

- [x] `--agent claude`, `--agent codex` and `--agent agy` each install their CLI and write the per-agent profile, hook and stamp (cases 1-3)
- [x] claude's profile has no auto-approve alias; codex's has `codexd`; agy's is unchanged (cases 1-3)
- [x] A VM stamped by the current code is not reinstalled (case 4)
- [x] Unknown names, YAML lists, `none` with a name, and both config keys set each exit 2 before any ssh call (cases 6, 8, 9)
- [x] An unknown name in `colab.agents` does not stop `dev-down.sh` or `resolve-colab-config.sh --print` (case 11)
- [x] `skills/colab-workstation/SKILL.md`'s Start / Attach step says to run `resolve-colab-config.sh --print`, to ask one multi-select question only when `COLAB_AGENTS_SOURCE=unset` and the user named no agent, and to take the options from `bootstrap.sh --list-agents` (documentation criterion; case 12 holds that no agent names are typed in as options)

### Performance

- [x] No new network call when nothing is configured: the bootstrap argv carries no `--agent`, so no installer runs (case 9 unset form)
- [x] A warm VM with every chosen agent stamped runs no installer (cases 4-5)

### Code Quality

- [x] `npm run test:remote` passes (CI parity), and `CI=true` for the colab test file
  Evidence: QA-fix cycle 4, 2026-12-14 — `CI=true npm run test:remote` exit 0, 9931 tests, 0 failed, 3 skipped; `tests/test-colab-runner.test.js` 62/62 under `CI=true` in a checkout named `agent-skills` and one named `work`.
- [x] `shellcheck` clean on the three changed scripts
- [x] `python skills/create-skill/scripts/quick_validate.py skills/colab-workstation` passes
- [x] `npm run bundle:check` passes; every mutation in § 8 turned a test red, recorded in the QA report
  Evidence: QA report 2, criterion 12 (12 of 12 mutations `covered`); QA report 5 re-ran `npm run bundle:check` at aa7fcba — 130 skills, 0 problems.

### Migration

- [x] `CHANGELOG.md` Unreleased entry names `--agent`, `colab.agents`, and that `installAgy` still works
- [x] `docs/reference/configuration.md` documents `colab.agents` (string form, `none`, conflict with `installAgy`)
- [x] The runbook says claude runs with permission prompts as root and why, and that every CLI signs in again on a new VM

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **agy regression on warm VMs.** Probability: Low. Impact: Medium (a reinstall, or a missing `agyd`). Mitigation: cases 3-4 compare bytes and paths against today's output. Rollback: revert the bootstrap commit.
2. **Installer drift.** The claude or codex installer URL or package changes. Probability: Medium over months. Impact: Medium (`colab:up` dies at the agent phase). Mitigation: the install fails loudly via `die`, naming the agent; one table row to fix.
3. **Two enumerations of agent names.** Probability: Medium if `SKILL.md` or docs list names by hand. Impact: Low (a stale option). Mitigation: names live only in the table; case 7 proves dev-up reads them from `--list-agents`, case 12 that `SKILL.md` does not type them in.
4. **A config typo blocks `colab:down`.** The resolver is shared by every colab script, so name validation there would stop a VM from being stopped. Probability: Low once validation lives in `dev-up.sh` only. Impact: High (the VM keeps spending compute units). Mitigation: resolver checks shape only; case 11.

### Low Risk Areas

1. **Users expect `clauded`.** Mitigation: the runbook and `SKILL.md` say why it is absent.
2. **Sign-in surprise.** Each new VM asks each CLI to sign in again. Mitigation: documented in the runbook and the question's text.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: `colab:up` fails for a config that worked before; agy is reinstalled or `agyd` missing on a warm VM.
- **Steps**: `git revert` the merge commit on `develop`; run `npm run bundle`; push.
- **Validation**: the revert restores `installAgy: true` in this repository's config, and `npm run colab:up` installs agy as before.

### Partial Rollback (1-2 hours)

- **When**: one agent row is broken (installer moved) but the table works.
- **Steps**: remove that row; the other agents stay.

### Forward Fix

- **When**: a doc gap or a wrong message.
- **Approach**: fix forward in a follow-up commit.

### Rollback Triggers

- **Critical**: any existing `installAgy` config fails or reinstalls agy.
- **Non-critical**: a new agent's installer fails (fix the row forward).

---

## Implementation Summary

**Completed**: 2026-12-14 (develop-task run 1, inline from the plan).

**Approach.** `bootstrap.sh` gained the agent table (`AGENTS` plus `agent_row`) and one `install_agent_cli NAME` in place of `install_agy_cli`; agy's profile, hook, alias, stamp name and stamp text are byte-identical to before. `resolve-colab-config.sh` reads `colab.agents` with the strict reader, records (since QA fix cycle 1, below) both list shapes on both tiers and both keys together as an invalid setting, and exports `COLAB_AGENTS` / `COLAB_AGENTS_SOURCE` without checking names. `dev-up.sh` applies `--agent` (replaces config), `none`, then `--install-agy` / `--no-install-agy`, de-duplicates, checks every name against `bootstrap.sh --list-agents` before any ssh call, and prints one hint line when nothing is configured. `SKILL.md`'s Start / Attach step carries the question.

**Deviations from the plan.**

- No `npm prefix -g` fallback for finding `codex`: the binary must be on `PATH` (or in `/root/.local/bin`), else the install dies naming it. A binary only in npm's global bin and not on `PATH` would not be usable from the shell either, so the loud failure is the right outcome.
- dev-up checks names right after argument parsing, before the token, preflight and any ssh call, not only "before ssh".
- The bootstrap tests run with a `PATH` of the host's `/usr/bin` and `/bin` as symlinks minus `agy`, `claude` and `codex`: on a machine with those CLIs installed the stub installers were otherwise skipped (found on this laptop, where `/usr/bin/claude` and `/usr/bin/codex` exist).

**Testing results.** `npm run test:remote` (`ci:fast` in the CI-parity container): formatting and every test pass except two in `tests/test-colab-runner.test.js` that already fail on `develop` whenever the checkout directory is not named `agent-skills` (the container's is `/work`); reproduced on `origin/develop` from a directory named `work`, so they are not caused by this change. `skills/colab-workstation/tests/colab-workstation.test.js` 32/32 and `tests/test-colab-workstation.test.js` pass (73 together), also under `CI=true`. Ten mutations each turned their case red and were restored: codex alias dropped (case 2), claude alias added (1), agy stamp renamed (3, 4), lenient reader (8), awk flow-list arm dropped (8, awk only), names validated in the resolver (11), `none` with a name accepted (9), `--no-install-agy` removal dropped (9), names typed into SKILL.md (12), names hard-coded in dev-up (7, dev-up half); removing bootstrap's own check turned only the VM-side half of case 6 red. `shellcheck -S warning` clean on the three scripts; `quick_validate.py` and `bundle:check` pass.

**QA fix cycle 1 (gate 1, three findings).** The design said the resolver exits 2 on a bad agent shape; QA found that stops `dev-down.sh`, which sources it (T369-CR-1). The resolver now records every bad agent setting (a list, names separated by spaces, both keys) as `COLAB_AGENTS_SOURCE=invalid` with `COLAB_AGENTS_ERROR`, and `dev-up.sh` alone refuses it with exit 2 before any ssh call, which is how names were already handled. A block list whose dashes sit at the key's own indent is now detected on both tiers (T369-CR-2), and `dev-up.sh` compares names by exact equality, so `--agent "claude codex"` is refused (T369-CR-3). Case 8 and case 11 now run over one shared list of seven bad shapes; case 6 adds three space-joined values. The same-indent check reads only a direct child of `colab:`, so an `agents:` inside a nested map is left alone (case 8). Five mutations each turned their case red and were restored: dev-up ignoring the recorded error (11), the resolver exiting on both keys (8, 11), the same-indent check disabled (8, awk only), the direct-child limit dropped (8), the substring name check restored (6). Decision: `dev-up.sh` refuses a bad agent setting even when `--agent` would replace it, so a broken config is fixed rather than masked. Superseded wording left for QA to re-map: § 3's "The resolver checks only the shape … exits 2" describes the design before this cycle; criterion "Unknown names, YAML lists … each exit 2 before any ssh call" still holds, but its list and both-keys evidence is now case 11, not case 8.

**QA fix cycle 2 (gate 2, three findings; narrowing residue, move: consolidate).** Every MEDIUM on gates 1 and 2 named the resolver's agent-key reading, so cycle 2 replaced the deny cases with one allow-list instead of adding a fourth. `colab.agents` is `none` or names of `[A-Za-z0-9._-]` separated by commas, and `colab.installAgy` is true or false; anything else, a non-boolean `installAgy` included, is recorded as `invalid`, never exited on (T369-QA2-CR-1). One scan of the `colab:` block, `_colab_child_state`, replaces the block-list helper and reports `absent | empty | list | value | unscannable`. The awk tier's file-wide `__UNSUPPORTED__` now refuses only when an agent key is present, or when an anchored `colab:` or a merge key could bring one in (T369-QA2-CR-2). Where the tiers differ, awk refuses and python reads (case 8b). § 3 now says `dev-up.sh`, not the resolver, exits 2 (T369-QA2-DOC-1). Mutation-proved: `installAgy` exiting again (cases 8 and 11 red), the file-wide refusal restored (8b), the `unscannable` verdict dropped (8b), and the name allow-list off (8). Cycle 1's strict-reader and block-list mutations still go red.

**QA fix cycle 3 (gate 3, two findings; repeat subject, move: consolidate).** Cycle 2 read `colab.agents` strictly but left `colab.installAgy` on the lenient reader. That reader returns nothing for a list or a map, so a list `installAgy` read as absent, and with `agents:` also set the both-keys refusal was skipped (T369-QA3-CR-1). One reader, `_colab_agent_key`, now serves both keys: it uses the strict reader, maps a list or map to `__LIST__`, and asks `_colab_child_state` about an empty value. A list or map `installAgy` is recorded as "must be true or false, not a YAML list or map", the same on both tiers. Case 8 and case 11 gained five shapes: flow list, block list (indented and same-indent), map, and `agents:` plus a list. Mutation-proved: reading `installAgy` with the lenient reader again turned cases 8 and 11 red. Criterion 4's evidence list is back to its reviewed text (T369-QA3-DRIFT-1). The list and both-keys parts of that criterion are also held by case 11, which runs dev-up.sh over the same refused shapes.

**Deferred work.** The live-VM integration check (§ 8) spends the owner's Colab compute units and was not run; it needs the owner's go-ahead, then `npm run colab:up -- --agent claude --agent codex` and a warm re-run, recorded in the QA report.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-14
**Quality Score**: 95/100
**Gate Decision**: PASS

### QA Report

- **Full Report**: [task.369.qa.6.colab-agent-cli-choice.md](./task.369.qa.6.colab-agent-cli-choice.md)
- **Gate File**: [task.369.gate.6.colab-agent-cli-choice.yml](./task.369.gate.6.colab-agent-cli-choice.yml)

### Test Coverage Summary

- **Tests Executed**: 9931
- **Phases Verified**: 5/5
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings

No open findings. Criteria 9 and 12 are back to their reviewed wording, with each evidence note on a continuation line (criteria-drift: appended, relaxes nothing). No shipped code changed since gate 5. The probe re-run passed 84 of 84 with nothing escaped. Four advisory future items are carried, including the live-VM check.

## Deferred Work

- **T369-QA4-CR-1** (LOW): carried to gate 4 `recommendations.future` (route 2b, cycle 4). A flow map in an agent key is refused on both reader tiers, but with different error text.
- **T369-QA4-CR-2** (LOW): carried to gate 4 `recommendations.future` (route 2b, cycle 4). A duplicated `colab.agents` key with dashes at the key indent is read on the awk tier, while python exits 2.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.369.qa.6.colab-agent-cli-choice.md`
**Gate File**: `task.369.gate.6.colab-agent-cli-choice.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 95/100

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 15/15 met. The behaviour criteria are held by colab-workstation tests that run on every PR.
✅ **PR Review:** PR #1075; `task.369.pr-review.2.colab-agent-cli-choice.md` APPROVE; CI SUCCESS on 6 checks
✅ **Documentation:** CHANGELOG, SKILL.md, configuration reference, runbooks and tech-stack updated
✅ **Security Review:** 136 probes, 0 escaped. Three controls engage. 8 low corpus over-blocks are owner-deferred to task.370 (`deferrals.json`).
⚠️ **Compliance Review:** not applicable (internal developer tooling)

**Task marked as ACCEPTED on:** 2026-12-14

**Detailed Verification Log:** See `task.369.dod.1.colab-agent-cli-choice.md` for the verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-14 | 1.0     | Initial draft | create-task |
| 2026-12-14 | 1.1     | Refuse a flow list on the awk reader tier too; drop this repo's `installAgy` so the skill asks | create-task |
| 2026-12-14 | 1.2     | Review passed (9/10): name validation moves to dev-up only; SKILL.md criterion becomes a documented step held by a test; perf criterion re-pointed; test and doc populations completed | review-task |
| 2026-12-14 |         | Status → ready-for-development | review-task |
| 2026-12-14 |         | Implemented — 12 files, 13 new tests | develop |
| 2026-12-14 |         | QA gate CONCERNS (80/100) — 3 findings | qa-task |
| 2026-12-14 |         | QA findings fixed — 3 of 3 (gate 1), 1 iteration | qa-fix |
| 2026-12-14 |         | QA gate CONCERNS (80/100) — 3 findings | qa-task |
| 2026-12-14 |         | QA findings fixed — 3 of 3 (gate 2), 1 iteration; agent keys read by one allow-list | qa-fix |
| 2026-12-14 |         | QA gate CONCERNS (80/100) — 2 findings | qa-task |
| 2026-12-14 |         | QA findings fixed — 2 of 2 (gate 3), 1 iteration; both agent keys read by one reader | qa-fix |
| 2026-12-14 |         | QA gate PASS (100/100) — 2 low findings | qa-task |
| 2026-12-14 |         | PR review findings fixed — 3 of 3 (pr-review 1), 1 iteration; test:remote green after the colab-runner tests stopped assuming the checkout name | qa-fix |
| 2026-12-14 |         | QA gate CONCERNS (80/100) — 2 medium findings (criteria 9 and 12 reworded without approval) | qa-task |
| 2026-12-14 |         | QA findings fixed — 2 of 2 (gate 5), 1 iteration; criteria 9 and 12 back to their reviewed wording, evidence on continuation lines | qa-fix |
| 2026-12-14 |         | QA gate PASS (95/100) — no open findings; criteria 9 and 12 read as appended evidence (gate 6, granted cycle) | qa-task |
| 2026-12-14 | 1.3 | DoD passed — accepted (PR #1075) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Agent table in bootstrap.sh

- [x] Complete

### Phase 2: Config and dev-up.sh

- [x] Complete

### Phase 3: SKILL.md question

- [x] Complete

### Phase 4: Tests

- [x] Complete

### Phase 5: Docs, bundle, catalog

- [x] Complete

---

## References

- Task 366: [the colab-workstation skill](../task.366.colab-workstation-skill/task.366.colab-workstation-skill.md)
- Task 367: [migrating this repository onto it](../task.367.migrate-agent-skills-to-colab-workstation/task.367.migrate-agent-skills-to-colab-workstation.md)
- Claude Code: [setup](https://code.claude.com/docs/en/setup), [permission modes (root refusal)](https://code.claude.com/docs/en/permission-modes), [authentication](https://code.claude.com/docs/en/authentication)
- Codex CLI: [README](https://github.com/openai/codex)

---

## Notes

- QA report: `task.369.qa.{N}.colab-agent-cli-choice.md`; bugs: `task.369.bug.{N}.{name}.md`; gate: `task.369.gate.{N}.colab-agent-cli-choice.yml`, all in this directory.
- The live-VM check spends the owner's Colab compute units; ask before running it.
