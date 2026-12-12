---
id: task.367.plan
title: "Implementation Plan: Migrate agent-skills from scripts/colab to colab-workstation skill"
type: plan
task-ref: task.367.migrate-agent-skills-to-colab-workstation.md
---

# Implementation Plan: Migrate agent-skills from scripts/colab to colab-workstation skill

> Requirements and success criteria: [task.367.migrate-agent-skills-to-colab-workstation.md](task.367.migrate-agent-skills-to-colab-workstation.md)

## Overview

Switch `agent-skills` from its repo-local `scripts/colab/` scripts to `skills/colab-workstation/scripts/` (delivered in `task.366`), configure `colab:` in `skills-config.yaml`, retarget the existing Colab regression tests, remove `scripts/colab/`, and update live docs.

## Phase-by-Phase Implementation Guide

### Phase 0: Prerequisite Check

- Verify `[ -f skills/colab-workstation/SKILL.md ]` and all scripts exist under `skills/colab-workstation/scripts/`. HALT if `task.366` is not yet merged.

### Phase 1: Configure `skills-config.yaml` & Wire `package.json`

**Files to modify:**
- `skills-config.yaml` — append `colab:` block:
  ```yaml
  colab:
    session: agent-skills
    host: colab-dev
    remoteDir: /content/agent-skills
    installAgy: true
    defaultRunScript: ci:fast
  ```
- `package.json` — update lines 29–32:
  ```json
  "test:colab": "bash skills/colab-workstation/scripts/run.sh",
  "colab:ssh-config": "bash skills/colab-workstation/scripts/ssh-config.sh",
  "colab:up": "bash skills/colab-workstation/scripts/dev-up.sh",
  "colab:down": "bash skills/colab-workstation/scripts/dev-down.sh",
  ```

### Phase 2: Migrate Tests & Remove `scripts/colab/`

**Files to modify/delete:**
- `tests/test-colab-runner.test.js` — point script path constants from `scripts/colab/` to `skills/colab-workstation/scripts/`; update parameterized path literals (`/var/lib/agent-skills-colab` → `/var/lib/colab-workstation-agent-skills`, `~/.cache/agent-skills-colab` → `~/.cache/colab-workstation-agent-skills`).
- `tests/test-colab-workstation.test.js` — point script path constants from `scripts/colab/` to `skills/colab-workstation/scripts/`; update expected fence markers (`# BEGIN agent-skills colab-dev` / `# END agent-skills colab-dev` → `# BEGIN colab-workstation colab-dev` / `# END colab-workstation colab-dev`), Drive/profile.d paths (`agent-skills-colab.sh`, `.agent-skills-colab`), and account for `colab.installAgy: true` in `skills-config.yaml` (isolating `SKILLS_CONFIG_FILE` in tests that assert the `installAgy: false` default).
- `git rm -r scripts/colab/` — remove all 8 duplicated scripts. Do NOT delete `scripts/lib/sync-worktree.sh`.

### Phase 3: Update Docs, Runbook & Final Verification

**Files to modify:**
- Run `git grep -n 'scripts/colab/' -- ':!docs/tasks/' ':!CHANGELOG.md'` and update every hit in:
  - `scripts/lib/sync-worktree.sh` (line 2 header comment — sourced by `scripts/remote-test/run.sh` only)
  - `docs/contributing/colab-remote-dev.md`
  - `docs/contributing/testing-colab.md`
  - `docs/runbooks/colab-development.md`
  - `docs/architecture/concepts/tech-stack.md`
  - `AGENTS.md` (if referenced)
- Add a `[Unreleased]` entry in `CHANGELOG.md` citing `(task 367)` and noting the one-time `~/.ssh/config` fence upgrade (`# BEGIN agent-skills colab-dev` → `# BEGIN colab-workstation colab-dev`).

## Key Patterns and References

- `skills-config.yaml` — consumer config dogfooded by `agent-skills`
- `scripts/remote-test/run.sh` — continues using `scripts/lib/sync-worktree.sh`
- `shared/resources/doc-links.js` — verify all modified Markdown links and anchors

## Testing Approach

1. Run `CI=true node --test tests/test-colab-runner.test.js tests/test-colab-workstation.test.js skills/colab-workstation/tests/colab-workstation.test.js` and verify test counts did not drop.
2. Run `git grep -n 'scripts/colab/' -- ':!docs/tasks/' ':!CHANGELOG.md'` and confirm 0 hits.
3. Run `npm run lint:shell`, `npm run lint:secrets`, `npm run format:check`, `npm run bundle:check`, `npm run check:generated`, `npm run validate:all`, `npm test`, and `npm run eval:all`.
