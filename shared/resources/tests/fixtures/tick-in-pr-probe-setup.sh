#!/usr/bin/env bash
# Fixture setup for the security probe of tick-in-pr.js (task.335 QA cycle 1, T335-QA-1).
#
# security-probe.mjs runs it as `bash <this> <case-dir>` before each case, and runs the CLI with
# the case directory as its cwd. It builds "$1" and nothing else:
#   - a git repository on `develop`, with an `origin` that is a bare repository inside "$1", so
#     `tick-in-pr.js needs-rebase --base develop` can fetch and answer `fresh` for a path inside it;
#   - `docs/roadmap.md`, a tracked file a legitimate --file can name;
#   - `uploads/link-to-etc`, a symlink to /etc, so the corpus's symlink-escape case names a path
#     that resolves outside the repository.
# The sandbox HOME has no git identity, so every git call states one.
set -eu
d=$1
g() { git -c user.name=probe -c user.email=probe@example.invalid -c init.defaultBranch=develop "$@"; }
g init -q --bare "$d/.probe-origin.git"
g -C "$d" init -q
printf '.probe-origin.git/\n' >> "$d/.git/info/exclude"
mkdir -p "$d/docs" "$d/uploads"
ln -s /etc "$d/uploads/link-to-etc"
printf '# Roadmap\n' > "$d/docs/roadmap.md"
g -C "$d" add -A
g -C "$d" commit -q -m base
g -C "$d" remote add origin "$d/.probe-origin.git"
g -C "$d" push -q origin HEAD:develop
