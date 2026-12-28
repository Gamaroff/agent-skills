#!/usr/bin/env bash
# QA cycle 2 probe fixture for task.375 (security-probe.mjs --fixture-setup).
# Builds, inside "$1" only, a repository whose HEAD holds base.md as w.md (when the case has one)
# and whose working tree holds head.md as w.md (when the case has one).
set -eu
cd "$1"
git init -q
if [ -f base.md ]; then
  cp base.md w.md
  git add w.md
fi
git -c user.name=probe -c user.email=probe@example.invalid -c commit.gpgsign=false commit -q --allow-empty -m base
if [ -f head.md ]; then
  cp head.md w.md
fi
