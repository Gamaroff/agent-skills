#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/commit-reviewed-doc.sh. Regenerate via `npm run bundle`.
# commit-reviewed-doc.sh --doc <document> --report <review report> [--json]
#
# Commits the reviewed work-item document together with its review report, so the report's
# `**reviewed_blob:**` stamp names a blob a commit reaches (task.352, obs #193). A loose object
# written by `record-reviewed-blob.js` is unreachable: a push does not carry it and gc prunes it,
# so in any other clone the criteria-drift base falls back to the commit that added the report,
# which holds the pre-review document. Committing the reviewed document with its report makes the
# stamp portable and the fallback exact.
#
# It commits ONLY while the document still hashes to the stamp. A document edited after the review
# would otherwise be committed under the reviewed name. It stages and commits exactly the two paths
# (`git commit -- <paths>`), so another file already in the index is never swept in, and it never
# passes --no-verify: a hook refusal is `commit-failed`, with git's output in `detail`.
#
# Every outcome exits 0, the stamp's own rule (a missing commit costs today's fallback, never a
# halt). Exit 2 is a usage error only.
#   reason: committed | already-committed | stale-stamp | no-stamp | no-report | no-doc |
#           git-failed | commit-failed | unverified
#
# Output: one line, or with --json one object {reason, doc, report, stamp, commit, detail, exitCode}.
# Run it from anywhere: every git call is anchored to the document's own repository.
set -u
# A set CDPATH makes `cd` print the directory it found and can resolve a relative path to another
# tree (T352-QA-6). Every cd below means "this path, here".
unset CDPATH

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
DOC=""
REPORT=""
JSON=0

usage() {
  echo "usage: commit-reviewed-doc.sh --doc <document> --report <review report> [--json]" >&2
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --doc)
      [ $# -ge 2 ] || usage
      DOC=$2
      shift 2
      ;;
    --report)
      [ $# -ge 2 ] || usage
      REPORT=$2
      shift 2
      ;;
    --json)
      JSON=1
      shift
      ;;
    *) usage ;;
  esac
done
[ -n "$DOC" ] && [ -n "$REPORT" ] || usage

STAMP=""
COMMIT=""

# emit <reason> [detail] — print the outcome and exit 0.
emit() {
  local reason=$1 detail=${2:-}
  if [ "$JSON" -eq 1 ]; then
    # The object is built by node, which this script already needs for the stamp and the id: no
    # second tool sits between the outcome and the caller (T352-QA-2, -4, -5). The fallback line
    # carries the reason alone, so the exit-0 contract holds even when node itself cannot run;
    # `reason` is always one of this script's own tokens and needs no escaping.
    # The values travel on stdin, NUL-separated, never as arguments: one argument over about 128 KB
    # cannot be exec-ed (E2BIG), and a verbose hook's output is exactly such a value (T352-QA-7).
    # The fallback marks itself `degraded`, so it cannot be taken for a full answer.
    printf '%s\0%s\0%s\0%s\0%s\0%s\0' "$reason" "$DOC" "$REPORT" "$STAMP" "$COMMIT" "$detail" \
      | command node -e '
        const chunks = [];
        process.stdin.on("data", (d) => chunks.push(d)).on("end", () => {
          const [reason, doc, report, stamp, commit, detail] =
            Buffer.concat(chunks).toString("utf8").split("\0");
          process.stdout.write(JSON.stringify({
            reason, doc, report,
            stamp: stamp || null, commit: commit || null, detail: detail || null,
            exitCode: 0,
          }) + "\n");
        });
      ' 2>/dev/null \
      || printf '{"reason":"%s","exitCode":0,"degraded":true}\n' "$reason"
  else
    echo "commit-reviewed-doc: $reason${detail:+ — $detail}"
  fi
  exit 0
}

[ -f "$DOC" ] || emit no-doc
[ -f "$REPORT" ] || emit no-report

# `--` throughout: a relative path that starts with a dash is an option to dirname and basename
# otherwise, and `cd ""` then succeeds without moving (T352-QA-3).
DOC_DIR=$(cd "$(dirname -- "$DOC")" && pwd -P) || emit git-failed "cannot enter the document's directory"
REPORT_DIR=$(cd "$(dirname -- "$REPORT")" && pwd -P) || emit git-failed "cannot enter the report's directory"
DOC_BASE=$(basename -- "$DOC")
REPORT_BASE=$(basename -- "$REPORT")

TOP=$(git -C "$DOC_DIR" rev-parse --show-toplevel 2>/dev/null) || emit git-failed "the document is not inside a git repository"
REPORT_TOP=$(git -C "$REPORT_DIR" rev-parse --show-toplevel 2>/dev/null) || emit git-failed "the report is not inside a git repository"
[ "$TOP" = "$REPORT_TOP" ] || emit git-failed "the document and the report are in different repositories"

# Root-relative paths from git's own prefix, not by stripping $TOP: an untracked report has no
# ls-files entry, and a symlinked temp root breaks a string strip.
REL_DOC="$(git -C "$DOC_DIR" rev-parse --show-prefix)$DOC_BASE"
REL_REPORT="$(git -C "$REPORT_DIR" rev-parse --show-prefix)$REPORT_BASE"

# The stamp, read by the reader record-reviewed-blob.js writes through: writer and committer cannot
# disagree about the line. An ambiguous stamp reads as none.
STAMP=$(command node -e '
  const { reportReviewedBlob } = require(process.argv[1]);
  const r = reportReviewedBlob(require("fs").readFileSync(process.argv[2], "utf8"));
  process.stdout.write(r.blob && !r.ambiguous ? r.blob : "");
' "$HERE/review-report-freshness.js" "$REPORT") || {
  STAMP=""
  emit no-stamp "the stamp reader failed"
}
[ -n "$STAMP" ] || emit no-stamp "the report carries no single reviewed_blob line"

NOW=$(git -C "$DOC_DIR" hash-object -- "$DOC_BASE") || emit git-failed "git hash-object failed"
[ "$NOW" = "$STAMP" ] || emit stale-stamp "the document hashes to $NOW, the report reviewed $STAMP"

# A resume: HEAD already holds the stamped document and the report, and neither is edited since.
# `git diff` cannot see an untracked report, so the report's presence in HEAD is read directly.
if git -C "$TOP" diff --quiet HEAD -- "$REL_DOC" "$REL_REPORT" 2>/dev/null \
  && [ "$(git -C "$TOP" rev-parse "HEAD:$REL_DOC" 2>/dev/null)" = "$STAMP" ] \
  && git -C "$TOP" cat-file -e "HEAD:$REL_REPORT" 2>/dev/null; then
  COMMIT=$(git -C "$TOP" rev-parse HEAD 2>/dev/null)
  emit already-committed
fi

# The work item's id, from its file name by doc-id.js (never a hand-written pattern).
ID=$(command node "$HERE/doc-id.js" parse "$DOC_BASE" --json 2>/dev/null | command node -e '
  let s = "";
  process.stdin.on("data", (d) => (s += d)).on("end", () => {
    try {
      const j = JSON.parse(s);
      process.stdout.write(j && typeof j.id === "string" ? j.id : "");
    } catch {}
  });
' 2>/dev/null)
[ -n "$ID" ] || ID="work-item"

git -C "$TOP" add -- "$REL_DOC" "$REL_REPORT" 2>/dev/null || emit git-failed "git add failed"
if ! OUT=$(git -C "$TOP" commit -q -m "docs($ID): review — reviewed document and report" -- "$REL_DOC" "$REL_REPORT" 2>&1); then
  emit commit-failed "$OUT"
fi
COMMIT=$(git -C "$TOP" rev-parse HEAD 2>/dev/null)

if [ "$(git -C "$TOP" rev-parse "HEAD:$REL_DOC" 2>/dev/null)" = "$STAMP" ]; then
  emit committed
fi
emit unverified "HEAD:$REL_DOC is not the stamped blob"
