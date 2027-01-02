#!/usr/bin/env bash
# Fixture for the QA probe of step4-hold.js (task 395, QA cycle 5). Builds "$1" only: a repository with
# the work item docs/t committed. A case's files steer it:
#   held/…            moved into a hold directory that the hold record names
#   set/held-link     names a path that is held as a link to another directory of the repository
#   set/commit        names a file to commit
#   set/hold-record   written as the hold record instead, word for word
#   set/git-fails     makes every `git status` in the repository fail
set -eu
cd "$1"
git() { command git -c user.name=qa -c user.email=qa@example.invalid -c commit.gpgsign=false -c init.defaultBranch=work "$@"; }
git init -q
printf '.claude/\n.fixture*\n' >.git/info/exclude
mkdir -p docs/t .claude/state
printf 'one\n' >docs/t/plan.md
git add docs/t/plan.md
[ ! -f set/commit ] || git add "$(cat set/commit)"
git commit -qm base
if [ -f set/held-link ]; then
  mkdir -p held .git/elsewhere
  ln -s "$PWD/.git/elsewhere" "held/$(cat set/held-link)"
fi
if [ -d held ]; then
  mv held .git/pipeline-hold-qa
  printf '%s\n' "$PWD/.git/pipeline-hold-qa" >.claude/state/step4-hold-dir.txt
fi
[ ! -f set/hold-record ] || cp set/hold-record .claude/state/step4-hold-dir.txt
[ ! -f set/git-fails ] || git config status.showUntrackedFiles bogus
rm -rf set
