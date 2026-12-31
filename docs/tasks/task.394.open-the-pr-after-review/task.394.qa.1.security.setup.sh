#!/usr/bin/env bash
# Fixture for the QA probe of pr-readiness.sh --base (task 394, QA cycle 1). Builds "$1" only:
# a work tree with a bare origin that has every legitimate branch of the git-ref-name corpus.
set -eu
cd "$1"
git() { command git -c user.name=qa -c user.email=qa@example.invalid -c commit.gpgsign=false -c init.defaultBranch=work "$@"; }
git init -q --bare .origin.git
git init -q
git remote add origin ./.origin.git
printf '.origin.git/\n' >.git/info/exclude
printf 'one\n' >file.txt
git add file.txt
git commit -qm init
for b in develop feature/task.344.x epic/1.2.x hotfix/v0.73.1 bugfix/task.67.bug.3; do
  git push -q origin "HEAD:refs/heads/$b"
done
