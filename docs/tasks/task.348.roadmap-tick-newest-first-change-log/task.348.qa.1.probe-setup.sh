#!/usr/bin/env bash
# QA cycle 1 probe fixture for task.348 (security-probe.mjs --fixture-setup).
# Builds, inside "$1" only: a repository marker, a one-row roadmap with no Change Log, and a
# history file holding three Change Log tables (anchors change-log, change-log-1) plus a
# non-Change-Log heading. The selector and doc-id.js arrive by --fixture-copy.
set -eu
d="$1"
mkdir -p "$d/.git" "$d/docs/development"
printf '%s\n' \
  '# Roadmap' '' '## PHASE 1 — test' '' \
  '- [ ] **T1** First thing · deps: none · /develop-task docs/tasks/task.1.x/task.1.x.md' '' \
  > "$d/docs/development/roadmap.md"
printf '%s\n' \
  '# History' '' \
  '## Change Log' '' \
  '| Date | Version | Change | Author |' '| --- | --- | --- | --- |' \
  '| 2026-01-06 | 3.1 | live b | Claude |' '| 2026-01-05 | 3.0 | live a | Claude |' '' \
  '## Change Log (continued) — v2.0–v2.x' '' \
  '| Date | Version | Change | Author |' '| --- | --- | --- | --- |' \
  '| 2026-01-04 | 2.1 | cont b | Claude |' '' \
  '## Change Log' '' \
  '| Date | Version | Change | Author |' '| --- | --- | --- | --- |' \
  '| 2026-01-02 | 1.1 | arch b | Claude |' '| 2026-01-01 | 1.0 | arch a | Claude |' '' \
  > "$d/docs/development/roadmap-history.md"
