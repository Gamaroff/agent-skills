# Sprint Review Summary - Let colab-workstation install a choice of agent CLIs

**Task:** task.369
**Status:** ✅ Accepted
**Accepted:** 2026-12-14
**PR:** [#1075](https://github.com/Gamaroff/agent-skills/pull/1075)
**Issue:** [#1074](https://github.com/Gamaroff/agent-skills/issues/1074)

---

## Summary

`colab-workstation` used to install one agent CLI, agy, behind `--install-agy` / `colab.installAgy`. It now installs any of three from a table: agy, claude and codex. You choose them with `dev-up.sh --agent NAME` (repeatable) or `colab.agents` in `skills-config.yaml`. When nothing is configured, the skill asks which to install. The old agy keys still work as aliases.

## What Was Delivered

### Acceptance Criteria Met

All 15 success criteria are met (DoD `task.369.dod.1.colab-agent-cli-choice.md`).

### Key Features Implemented

- An agent table in `bootstrap.sh`: install command, profile, bashrc hook and stamp per agent, plus `--list-agents`
- claude has no auto-approve alias, because Claude Code refuses its skip-permissions flag as root. codex gets `codexd`, and agy is unchanged.
- `colab.agents` takes `none` or a comma-separated string. YAML lists, unknown names, `none` with a name, and both keys set all exit 2 before any ssh call.
- A warm VM whose stamps are valid reinstalls nothing. A VM stamped by the old agy-only code is not reinstalled.
- The SKILL.md Start / Attach step asks one multi-select question, built from `--list-agents`, when nothing is configured.

## Technical Details

### Files Modified/Created

- `skills/colab-workstation/scripts/bootstrap.sh`, `dev-up.sh`, `resolve-colab-config.sh`
- `skills/colab-workstation/SKILL.md`, `skills/colab-workstation/tests/colab-workstation.test.js`
- `tests/test-colab-runner.test.js` (no longer assumes the checkout's directory name)
- Docs: `CHANGELOG.md`, `docs/reference/configuration.md`, `docs/runbooks/colab-development.md`, `docs/runbooks/README.md`, `docs/contributing/colab-remote-dev.md`, `docs/architecture/concepts/tech-stack.md`; `skills-config.yaml` (`installAgy` removed)

### Architecture/Design Decisions

- Names are validated once, on the local side (dev-up.sh), against `bootstrap.sh --list-agents`. `bootstrap.sh` keeps its own check as a second layer.
- An invalid `colab.agents` value is recorded by the resolver, not fatal there, so `dev-down.sh` and `--print` still work.

### Dependencies

None added to the repository. The CLIs are installed on the VM at run time.

## Testing & Quality Assurance

### Test Coverage

The colab-workstation suite covers cases 1–12. All 9 mutations in § 8 turned a test red. `CI=true npm run test:remote` passed: 9931 tests, 0 failed.

### Code Review

There were 6 QA gates, one of them an owner-granted extra cycle. The final gate is PASS 95/100. The PR review (pr-review.2) is APPROVE.

## Security & Compliance

### Security Review

The finalise probe ran 136 cases with 0 sandbox escapes, and three controls engage. 8 low over-blocks come from running a shell-command corpus against a closed name allow-list. The owner deferred them to task.370.

### Compliance Review

Not applicable: this is internal developer tooling.

## Documentation

### Updated Documentation

The configuration reference (`colab.agents`, `colab.installAgy`), the colab development runbook (claude runs with permission prompts as root, and CLIs sign in again on every VM), the remote-dev guide, tech-stack, and the CHANGELOG.

### Documentation Links

- `docs/reference/configuration.md`
- `docs/runbooks/colab-development.md`

## Demo Notes

### How to Verify

1. `bash skills/colab-workstation/scripts/bootstrap.sh --list-agents` lists agy, claude and codex.
2. `npm run colab:up -- --agent claude --agent codex` installs both. Note that this spends Colab compute units.
3. `dev-up.sh --agent nosuch` exits 2 before any ssh call.

### Screenshots/Visuals

None. This is a CLI change.

## Impact & Value

### User Impact

Developers can use claude or codex on a Colab workstation, not only agy.

### Technical Impact

The single-purpose agy install becomes a table, so adding an agent is one row plus its tests.

## Known Limitations & Future Work

### Current Limitations

- The installers are not version-pinned.
- The CLIs sign in interactively on each new VM. No credentials are provisioned.
- Not yet verified on a live VM.

### Suggested Follow-Up Stories

- task.370: the shell-exec probe corpus against closed name allow-lists (the deferred probes)
- T369-QA5-CR-1, T369-QA4-CR-1, T369-QA4-CR-2 (gate 6 future items)
- A live-VM check of `--agent claude --agent codex`
