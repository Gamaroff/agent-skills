#!/usr/bin/env bash
# Fixture setup for probing owner-change-since-gate.sh: a repository in $1 in the shape an
# owner-decision halt leaves (gate and document in one commit), then the case's scenario.
# The scenario is named by the case's fixture file `scenario`; no file means nothing happened.
set -eu
cd "$1"
scenario=none
[ -f scenario ] && scenario=$(cat scenario)

g() { git -c user.name=probe -c user.email=probe@example.invalid -c core.hooksPath=/dev/null "$@"; }

g init -q
# The filename sink materialises each input as a file; `d` must be the work item's directory.
if [ -f d ]; then rm -f d; fi
mkdir -p d
echo "criterion" >d/task.9.x.md
g add d
g commit -qm base
echo "gate: CONCERNS" >d/task.9.gate.1.x.yml
echo "report" >d/task.9.implementation.1.x.md
echo "QA results" >>d/task.9.x.md
if [ "$scenario" != gate-uncommitted ]; then
  g add d
  g commit -qm halt
fi

case $scenario in
  uncommitted-edit) echo "approved" >>d/task.9.x.md ;;
  committed-edit)
    echo "approved" >>d/task.9.x.md
    g commit -qam owner
    ;;
  code-change)
    echo "x" >code.js
    g add code.js
    g commit -qm code
    ;;
  report-only) echo "resume line" >>d/task.9.implementation.1.x.md ;;
  untracked-only) echo "new" >d/notes.md ;;
  two-gates) echo "gate: PASS" >d/task.9.gate.1.y.yml ;;
esac
