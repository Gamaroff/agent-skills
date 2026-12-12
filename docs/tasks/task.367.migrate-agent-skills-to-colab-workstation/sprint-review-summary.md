# Sprint Review Summary: Task 367

**Task**: Migrate `agent-skills` from `scripts/colab` to `colab-workstation` skill
**Status**: Accepted (2026-12-12)
**PR**: [#1071](https://github.com/Gamaroff/agent-skills/pull/1071)
**Issue**: [#1068](https://github.com/Gamaroff/agent-skills/issues/1068)

## What Was Delivered

- Configured `colab:` in `skills-config.yaml` (`session: agent-skills`, `host: colab-dev`, `remoteDir: /content/agent-skills`, `installAgy: true`, `defaultRunScript: ci:fast`) so `agent-skills` dogfoods `skills/colab-workstation/`.
- Routed `npm run test:colab`, `colab:ssh-config`, `colab:up`, and `colab:down` in `package.json` directly to `skills/colab-workstation/scripts/`.
- Deleted all 8 duplicated scripts in `scripts/colab/` (-2,161 lines) while preserving `scripts/lib/sync-worktree.sh` for `scripts/remote-test/run.sh`.
- Retargeted `tests/test-colab-runner.test.js` (62/62) and `tests/test-colab-workstation.test.js` (41/41) to `skills/colab-workstation/scripts/` with zero dropped assertions (116/116 Colab tests + 69/69 LAN runner tests green).
- Updated contributor docs, runbooks, architecture docs, `AGENTS.md`, and `CHANGELOG.md` (including the one-time `~/.ssh/config` fence upgrade note).
