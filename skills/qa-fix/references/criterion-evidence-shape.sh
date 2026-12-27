#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/criterion-evidence-shape.sh. Regenerate via `npm run bundle`.
# criterion-evidence-shape.sh --base <ref> <work-item-file>
#
# qa-fix Step 5a (obs #252): criterion evidence goes on a continuation line. Judges the work item's
# criteria against <ref> with criteria-drift.js, which sits beside this script.
#
# Exit 0: only ticks, appended lines and approved changes; or no criteria section here or at <ref>
#         (a bug report).
# Exit 1: an unapproved reworded, added or removed criterion; a criteria section <ref> has and the
#         file has not; or the check could not judge (bad arguments, a crashed engine, a bad ref).
set -u

[ $# -eq 3 ] && [ "$1" = "--base" ] && [ -n "$2" ] && [ -n "$3" ] \
  || { echo "HALT: usage: criterion-evidence-shape.sh --base <ref> <work-item-file>"; exit 1; }
BASE=$2
STORY_FILE=$3
HERE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd) || exit 1
DRIFT_JS=$HERE/criteria-drift.js
SECTION_JS=$HERE/criteria-section.js
[ -f "$DRIFT_JS" ] || { echo "HALT: $DRIFT_JS not found"; exit 1; }

rc=0
OUT=$(command node "$DRIFT_JS" --doc "$STORY_FILE" --base "$BASE" --json) || rc=$?
case $rc in
  0) rc=0
     BAD=$(printf '%s' "$OUT" | command node -e '
       const r = JSON.parse(require("fs").readFileSync(0, "utf8"));
       if (!Array.isArray(r.changed)) throw new Error("no changed list");
       for (const c of r.changed) if (c.kind !== "appended" && !c.approved) console.log(c.id + " " + c.kind);
     ') || rc=$?
     [ "$rc" -eq 0 ] || { echo "HALT: the criteria-drift.js answer for $STORY_FILE could not be read (rc $rc)"; exit 1; }
     [ -z "$BAD" ] \
       || { echo "criterion evidence shape: put the text after the criterion's last indented line, or get it approved:"; printf '%s\n' "$BAD"; exit 1; }
     echo "criterion evidence shape: ok" ;;
  1) # Node also exits 1 when it crashes, so the arm is taken on the answer, never on the status.
     REASON=$(printf '%s' "$OUT" | command node -e '
       process.stdout.write(String(JSON.parse(require("fs").readFileSync(0, "utf8")).reason));
     ' 2>/dev/null) || REASON=""
     [ "$REASON" = no-criteria ] \
       || { echo "HALT: criteria-drift.js could not judge $STORY_FILE (rc 1 with no no-criteria answer)"; exit 1; }
     # no-criteria covers two cases: a document that never had a section (a bug report), and one
     # whose section this fix removed or renamed. Only <ref> tells them apart, read by the same
     # section reader the engine uses.
     DOC_DIR=$(dirname -- "$STORY_FILE")
     DOC_NAME=$(basename -- "$STORY_FILE")
     HAD=no
     if git -C "$DOC_DIR" cat-file -e "$BASE:./$DOC_NAME" 2>/dev/null; then
       HAD=$(git -C "$DOC_DIR" show "$BASE:./$DOC_NAME" | command node -e '
         const { criteriaSection } = require(require("path").resolve(process.argv[1]));
         process.stdout.write(criteriaSection(require("fs").readFileSync(0, "utf8")) === null ? "no" : "yes");
       ' "$SECTION_JS") \
         || { echo "HALT: the $BASE version of $STORY_FILE could not be read"; exit 1; }
     fi
     [ "$HAD" = no ] \
       || { echo "criterion evidence shape: the criteria section at $BASE is gone from $STORY_FILE"; exit 1; }
     echo "criterion evidence shape: no criteria section" ;;
  *) echo "HALT: criteria-drift.js could not judge $STORY_FILE (rc $rc)"; exit 1 ;;
esac
