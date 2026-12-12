# QA Report — Task 366 (Cycle 1)

**Task:** `docs/tasks/task.366.colab-workstation-skill/task.366.colab-workstation-skill.md`
**PR:** #1069 (`https://github.com/Gamaroff/agent-skills/pull/1069`)
**PR Head:** `93151d5f3`
**Date:** 2026-12-12
**Gate Decision:** `FAIL` (1 HIGH, 2 LOW)

## Review Methodology

- Direct verification of all 5 implementation phases, 15 success criteria, and offline test/lint/bundle/eval gates.
- Independent read-only diff code review (Step 3b) across `develop..HEAD`.
- 5-run median performance measurement on PR head `93151d5f3`.

## Performance Measurement (PR Head `93151d5f3`)

Command: `uptime && time node --test skills/colab-workstation/tests/colab-workstation.test.js` (5 runs):

| Run | Host Load (`uptime`) | Real | User | Sys |
| --- | --- | --- | --- | --- |
| 1 | `3.38, 4.43, 4.21` | `17.207s` | `13.574s` | `3.733s` |
| 2 | `3.74, 4.45, 4.22` | `17.075s` | `13.393s` | `3.756s` |
| 3 | `3.79, 4.43, 4.22` | `16.853s` | `13.239s` | `3.687s` |
| 4 | `3.54, 4.34, 4.19` | `16.865s` | `13.310s` | `3.628s` |
| 5 | `3.44, 4.27, 4.17` | `16.892s` | `13.311s` | `3.677s` |

- **Median:** `16.892s` (threshold: `< 30s` — PASS)

## Traceability Summary

| Phase / Area | Deliverable | Tests / Verification | Status |
| --- | --- | --- | --- |
| Phase 1 | `SKILL.md`, `resolve-colab-config.sh` | `colab-workstation.test.js` (python/awk tiers, hostile inputs, symlink escape) | ✅ |
| Phase 2 | `colab-lib.sh`, `ssh-config.sh`, `dev-up.sh`, `dev-down.sh`, `audit-unsaved.sh`, `as-colabrunner.sh`, `run.sh`, `sync-worktree.sh` | `colab-workstation.test.js` (multi-repo SSH, `dev-up`, `dev-down`, `run.sh`) | ❌ (QA-1 HIGH in `dev-down.sh`) |
| Phase 3 | `bootstrap.sh` (`--install-agy`, warm stamps) | `colab-workstation.test.js` (off by default, idempotent install, warm skip) | ⚠️ (QA-3 LOW) |
| Phase 4 | `SKILL.md`, `configuration.md`, `commands.md`, `activation-phrases.md`, `CHANGELOG.md`, catalog/deps/bundle | `validate:all` (130/130), `bundle:check`, `check:generated`, `skill-doc-coverage` | ✅ |
| Phase 5 | `colab-workstation.test.js`, `package.json` | 13/13 pass, `lint:shell` clean, `lint:secrets` clean, `eval:all` pass, `scripts/colab/` untouched | ✅ |

## Findings

### QA-1 (HIGH) — Unescaped `$COLAB_WORKSTATION_DIR` in `dev-down.sh` SSH invocation

- **File:** `skills/colab-workstation/scripts/dev-down.sh:149`
- **Issue:** `ssh "${COLAB_SSH[@]}" "$COLAB_HOST" bash -s -- "$COLAB_WORKSTATION_DIR"` sends `$COLAB_WORKSTATION_DIR` unescaped to the remote login shell. Because `colab_config_safe` permits spaces and shell operators (`;`, `&`, `|`), a space causes fail-open unsaved-work data loss (`audit-unsaved.sh` checks a truncated non-existent path and exits 0), and `;`/`|` allows remote command injection as `root`.
- **Fix:** Pass `"bash -s -- $(printf '%q' "$COLAB_WORKSTATION_DIR")"` to `ssh` and add a regression test.

### QA-2 (LOW) — `remoteDir` accepts `/` and trailing slashes

- **File:** `skills/colab-workstation/scripts/resolve-colab-config.sh:180`, `dev-up.sh:83`, `dev-down.sh:57`, `audit-unsaved.sh:25`
- **Issue:** A trailing slash causes `GIT_CEILING_DIRECTORIES="${repo%/*}"` to compute the repo itself instead of its parent; `/` computes an empty ceiling.
- **Fix:** Strip trailing slashes and reject `/` in `remoteDir` validation, and normalize `local repo="${1%/}"` (returning 4 if empty) in `audit-unsaved.sh`.

### QA-3 (LOW) — Undeclared global `line` and missing trailing newline guard in `bootstrap.sh`

- **File:** `skills/colab-workstation/scripts/bootstrap.sh:288,313-317`
- **Issue:** `for line in ...` leaks global `line`, and `printf ... >>"$bashrc"` concatenates onto the last line if `/root/.bashrc` has no trailing newline.
- **Fix:** Declare `local tmp line` and ensure a trailing newline before appending to `$bashrc`.
