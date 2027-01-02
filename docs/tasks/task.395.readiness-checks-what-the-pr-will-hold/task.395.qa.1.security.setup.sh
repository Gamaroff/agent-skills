#!/usr/bin/env bash
# Fixture for the QA probe of pr-readiness.sh (task 395, QA cycle 1). Builds "$1" only: an
# openPr: late run whose gate passed one commit, then a commit of every file the case wrote under
# docs/ or src/. A case's files under loose/ stay untracked; skills-config.yaml is in the reviewed
# commit, so a configured command is never itself the unreviewed file.
set -eu
cd "$1"
git() { command git -c user.name=qa -c user.email=qa@example.invalid -c commit.gpgsign=false -c init.defaultBranch=work "$@"; }
git init -q --bare .origin.git
git init -q
git remote add origin ./.origin.git
printf '.origin.git/\n' >.git/info/exclude
printf 'one\n' >file.txt
git add file.txt
[ ! -f skills-config.yaml ] || git add skills-config.yaml
git commit -qm reviewed
git push -q origin HEAD:refs/heads/develop
reviewed=$(git rev-parse HEAD)
mkdir -p docs/t .claude/state
printf "gate: PASS\nhead: '%s'\n" "$reviewed" >docs/t/task.9.gate.1.x.yml
printf '%s\n' '{"open_pr":"late","skill":"develop-task","task_or_story_id":"task.9","task_or_story_directory":"docs/t","branch":"work"}' \
  >.claude/state/develop-pipeline.lock
git add docs
[ ! -d src ] || git add src
git commit -qm 'after the gate'
