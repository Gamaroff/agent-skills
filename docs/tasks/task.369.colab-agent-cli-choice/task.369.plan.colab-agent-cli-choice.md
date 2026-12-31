---
id: task.369.plan
title: "Implementation Plan: Let colab-workstation install a choice of agent CLIs"
type: plan
task-ref: task.369.colab-agent-cli-choice.md
---

# Implementation Plan: Let colab-workstation install a choice of agent CLIs

> Requirements and success criteria: [task.369.colab-agent-cli-choice.md](task.369.colab-agent-cli-choice.md)

## Overview

Turn `install_agy_cli` into a table-driven `install_agent_cli <name>`, make `bootstrap.sh` the one place agent names live (exposed by `--list-agents`), add `colab.agents` / `--agent` around it, and put the "which agents?" question in `SKILL.md`.

## Phase-by-Phase Implementation Guide

### Phase 1: Agent table in bootstrap.sh

**Files to modify:** `skills/colab-workstation/scripts/bootstrap.sh`

**The table.** bootstrap.sh is piped to `bash -s` and sources nothing, so the table must be inline. Use one `case` function, which reads well in bash 4 and is easy to grep:

```bash
AGENTS=(agy claude codex)   # the only list of agent names; --list-agents prints it

# agent_row NAME — sets AGENT_INSTALL, AGENT_BIN, AGENT_ALIAS, AGENT_SCHEMA; returns 1 if unknown.
agent_row() {
  case "$1" in
    agy)
      AGENT_INSTALL='curl -fsSL https://antigravity.google/cli/install.sh | bash'
      AGENT_BIN=agy
      AGENT_ALIAS='alias agyd="agy --dangerously-skip-permissions"'
      AGENT_SCHEMA=1 ;;
    claude)
      AGENT_INSTALL='curl -fsSL https://claude.ai/install.sh | bash'
      AGENT_BIN=claude
      AGENT_ALIAS=''   # Claude Code refuses --dangerously-skip-permissions as root (permission-modes docs)
      AGENT_SCHEMA=1 ;;
    codex)
      AGENT_INSTALL='npm install -g @openai/codex'
      AGENT_BIN=codex
      AGENT_ALIAS='alias codexd="codex --dangerously-bypass-approvals-and-sandbox"'
      AGENT_SCHEMA=1 ;;
    *) return 1 ;;
  esac
}
```

Keep `AGENTS` and `agent_row` adjacent; add a guard test (case 7) that every name in `AGENTS` has a row and `--list-agents` prints exactly `AGENTS`.

**`install_agent_cli NAME`** is today's `install_agy_cli` (`:280-325`) with `agy` replaced by `$name` / `$AGENT_BIN`:

- `astamp="$state_dir/bootstrap-$name-v$AGENT_SCHEMA.stamp"` — for agy this is today's `bootstrap-agy-v1.stamp`.
- `profile="$root/etc/profile.d/colab-workstation-$name.sh"`; contents: the PATH line, then `$AGENT_ALIAS` only when non-empty. agy's text must stay byte-identical: `printf '%s\n%s\n' "$path_line" "$alias_line"`.
- hook tag `# colab-workstation-$name`.
- install override: `local var="COLAB_$(printf '%s' "$name" | tr '[:lower:]' '[:upper:]')_INSTALL_CMD"; install_cmd="${!var:-$AGENT_INSTALL}"`.
- binary found when `command -v "$AGENT_BIN"` or `-x "$root/root/.local/bin/$AGENT_BIN"`; for codex also accept `npm prefix -g`'s `bin/` (resolved once; skip if npm absent).
- messages: `phase: $name`, `phase: $name skipped (stamp valid)`, `$name: ready (PATH${AGENT_ALIAS:+ + alias} configured)`. Keep agy's existing strings (`agy: ready (PATH + agyd alias configured)`) since the current test asserts them: special-case the ready line via the alias name (`${AGENT_ALIAS#alias }` up to `=`).

**Argument parsing** (`:98-133`): replace `install_agy=0` with `local agents=()`; cases:

```bash
--agent)
  agent_row "${2:-}" || { echo "✗ unknown agent '${2:-}' (known: ${AGENTS[*]})" >&2; exit 2; }
  agents+=("$2"); shift 2 ;;
--install-agy) agents+=(agy); shift ;;
--list-agents) printf '%s\n' "${AGENTS[@]}"; exit 0 ;;
```

`--list-agents` sits in the arg loop, which runs before `[ "$(id -u)" = 0 ] || die` (`:141`), so it works as non-root. De-duplicate `agents` before the loop at `:149`: `for a in "${uniq[@]}"; do agent_row "$a"; install_agent_cli "$a"; done`.

### Phase 2: Config and dev-up.sh

**`resolve-colab-config.sh`** (`:135-163`):

```bash
cfg_agents=$(read_nested_config_key_strict colab agents)
case "$cfg_agents" in
  # __MAP__ is the python tier's answer for any list; the awk tier returns a flow list
  # (`[claude, agy]`) as raw text, so match that too (checked 2026-12-14).
  __MAP__ | \[*) echo "✗ colab.agents must be a comma-separated string (agents: claude,agy), not a list" >&2; return 2 ;;
  __UNSUPPORTED__) echo "✗ skills-config.yaml uses YAML this reader cannot parse safely" >&2; return 2 ;;
esac
```

Then: both `cfg_agents` and `cfg_install_agy` non-empty → exit 2 naming both. Normalise: `none` → `COLAB_AGENTS=""`, source `config`; else split on `,`, trim spaces, join with spaces. **Do not validate names here** (review 1, owner decision): `dev-down.sh`, `run.sh`, `ssh-config.sh` and `as-colabrunner.sh` source this file too, and a typo must not stop `colab:down`. `dev-up.sh` validates. `installAgy: true` → `COLAB_AGENTS=agy`, source `legacy`; `false` → empty, source `legacy`. Neither → empty, source `unset`. Keep `COLAB_INSTALL_AGY` derived (`true` iff agy is in the list) for any external reader. Add both new vars to the header export list and to `--print`.

**`dev-up.sh`**: `:42` becomes `AGENTS_LIST=($COLAB_AGENTS)` (word-split is safe: names are validated `[a-z]+`); add `CLI_AGENTS=()`, `CLI_AGENT_SET=0`. Cases: `--agent) [ -n "${2:-}" ] || usage_error …; CLI_AGENTS+=("$2"); CLI_AGENT_SET=1; shift 2`. After parsing: if `CLI_AGENT_SET=1`, `AGENTS_LIST=("${CLI_AGENTS[@]}")`; `none` in a list of more than one → `usage_error`; `none` alone → empty. Apply `INSTALL_AGY=true` (add agy) / `false` (remove agy) only when set by flag — track flags separately from the config-derived default so `--no-install-agy` removes agy from a config list. Validate the final list, whether it came from config or flags, against `bash "$SCRIPT_DIR/bootstrap.sh" --list-agents` (read once into an array) before any ssh call; this is the only name check outside `bootstrap.sh` itself. `:291` becomes `for a in "${AGENTS_LIST[@]}"; do BOOTSTRAP_ARGS+=(--agent "$a"); done`. When the final list is empty and the source is `unset` with no flag, print `▶ no agent CLI configured (pass --agent NAME or set colab.agents; known: …)`.

Usage text (`:55`): replace `[--install-agy | --no-install-agy]` with `[--agent NAME]... [--install-agy | --no-install-agy]`; header comment `:24-25` gains the `--agent` line.

### Phase 3: SKILL.md

Under **Start / Attach to Workstation**, add a numbered pre-step for the agent driving the skill:

1. `bash <skill>/scripts/resolve-colab-config.sh --print` and read `COLAB_AGENTS_SOURCE`.
2. If `unset` and the user did not name agents: `bash <skill>/scripts/bootstrap.sh --list-agents`, then ask one `AskUserQuestion` (multiSelect, header `Agent CLIs`), one option per name, plus "None". Do not type the names into SKILL.md.
3. Pass `--agent NAME` per choice (or `--agent none`); offer to save the choice as `colab.agents: a,b` in `skills-config.yaml` (an edit the user approves).
4. Tell the user: each CLI signs in on first use and again on every new VM; `claude` runs with permission prompts because Claude Code refuses auto-approve as root.

Replace the `installAgy` line in the config example (`:35`) with `agents: none  # none | comma-separated: agy,claude,codex (installAgy: true still works)`; update `:15` and `:51-52`.

### Phase 4: Tests

Extend `setupBootstrapStubs` (`colab-workstation.test.js:670`) — it already stubs `curl`, `node`, `npm`. Add per-agent install stubs the same way `agyInstallCmd` is built at `:748` (write an executable into `root/.local/bin/<name>`), passed via `COLAB_CLAUDE_INSTALL_CMD` / `COLAB_CODEX_INSTALL_CMD`. For the byte-identical agy case, capture today's profile text and bashrc lines as string literals in the test before changing `bootstrap.sh`, so the assertion is against the old output, not the new code. For config cases, follow the `resolve-colab-config` describe around `:129-217` (write a `skills-config.yaml`, source, read vars). For dev-up, the `:856` harness logs ssh argv; assert `--agent claude --agent agy`.

Use `mkTmpDir(t)` (`:15`) for every temp dir.

### Phase 5: Docs

Change prose that says "agy" as the only agent: `docs/runbooks/colab-development.md` (`:5`, `:36`, `:110-137`, `:206-211`), `docs/reference/configuration.md` (`:111`, `:1349`, add a `colab.agents` row), `docs/contributing/colab-remote-dev.md`, `docs/architecture/concepts/tech-stack.md` (only if it names agy). Run `git grep -n -i "installAgy\|install-agy\|agyd" -- ':!docs/tasks' ':!CHANGELOG.md'` before and after; every remaining hit must describe the legacy alias deliberately.

## Key Patterns and References

- Token-on-stdin rule from `--gh-auth` (`dev-up.sh:161`, `:300-305`) — not used here, since credentials are out of scope, but any later credential flag must follow it.
- Strict vs lenient config reader: `shared/resources/read-config.sh:725` vs `:799`.
- Stamp + warm-VM pattern: `bootstrap.sh:290-293`.

## Testing Approach

All unit tests run in the existing stub harness with no network and no root. Mutation-prove each case listed in the task's § 8 by reverting the behaviour in a scratch edit and confirming red, then restore. The live-VM check runs once, with the owner's OK, and its output goes into the QA report.
