---
id: task.352.plan
title: "Implementation Plan: Commit the reviewed document with its review report at the end of Step 2"
type: plan
task-ref: task.352.commit-reviewed-document-at-step-2.md
---

# Implementation Plan: Commit the reviewed document with its review report at the end of Step 2

> Requirements and success criteria: [task.352.commit-reviewed-document-at-step-2.md](task.352.commit-reviewed-document-at-step-2.md)

## Overview

A small bash engine commits the document and its newest review report together, but only while the
document still hashes to the report's stamp. Step 2 of both develop pipelines calls it on every path
that proceeds to Step 3. Nothing in `record-reviewed-blob.js` or `criteria-drift.js` changes: the
commit simply makes the stamp's blob reachable, so `resolveBase`'s first branch succeeds in any
clone.

## Phase-by-Phase Implementation Guide

### Phase 1: `shared/resources/commit-reviewed-doc.sh`

Shape it on the other shared engines: `set -u`, a `usage()` that exits 2, `--json` output built with
`node` (the engine already needs it for the stamp and the id; it runs no `jq`, so a missing or failing `jq` cannot silence
the answer), and every non-usage outcome exits 0.

```bash
# commit-reviewed-doc.sh --doc <document> --report <review report> [--json]
DIR=$(cd "$(dirname "$DOC")" && pwd -P)
TOP=$(git -C "$DIR" rev-parse --show-toplevel) || emit git-failed   # not in a repository: the name record-reviewed-blob.js uses
REL_DOC=$(git -C "$TOP" ls-files --full-name -- "$DOC")   # or realpath-relative; must work for an untracked doc
STAMP=$(command node -e '
  const { reportReviewedBlob } = require(process.argv[1]);
  const r = reportReviewedBlob(require("fs").readFileSync(process.argv[2], "utf8"));
  process.stdout.write(r.blob && !r.ambiguous ? r.blob : "");
' "$HERE/review-report-freshness.js" "$REPORT")
[ -n "$STAMP" ] || emit no-stamp
NOW=$(git -C "$DIR" hash-object -- "$(basename "$DOC")")
[ "$NOW" = "$STAMP" ] || emit stale-stamp
if git -C "$TOP" diff --quiet HEAD -- "$REL_DOC" "$REL_REPORT" 2>/dev/null \
   && [ "$(git -C "$TOP" rev-parse "HEAD:$REL_DOC" 2>/dev/null)" = "$STAMP" ] \
   && git -C "$TOP" cat-file -e "HEAD:$REL_REPORT" 2>/dev/null; then
  emit already-committed
fi
git -C "$TOP" add -- "$REL_DOC" "$REL_REPORT"
git -C "$TOP" commit -q -m "docs($ID): review — reviewed document and report" -- "$REL_DOC" "$REL_REPORT" \
  || emit commit-failed            # carry git's stderr in the JSON `detail`
[ "$(git -C "$TOP" rev-parse "HEAD:$REL_DOC")" = "$STAMP" ] && emit committed || emit unverified
```

Notes:

- `$HERE` is the engine's own directory, so the bundled copy finds its bundled
  `review-report-freshness.js`. Confirm the bundler reaches that file from the new engine: it is a
  script dependency, cited by its bare path in the engine (see `skills/create-skill/SKILL.md`,
  "Cite or depend"). Inside `shared/resources/` cite the sibling by bare filename, never by the
  `shared/resources/` literal.
- `$ID` comes from the document's filename through `doc-id.js` (`command node` one-liner). Never use
  a regex or an `awk -F.` split: `tests/doc-id-chokepoint.test.js` fails on one.
- `git commit -- <paths>` commits only those paths, even when the index holds other staged changes.
  The `git add` first is required because an untracked report does not match a commit pathspec.
- Never pass `--no-verify`. A hook refusal is `commit-failed`, with git's output in `detail`.
- Not in a repository: report `git-failed` (exit 0), the same name `record-reviewed-blob.js` uses.

### Phase 2: Step 2 section

In `shared/resources/develop-pipeline-step-2-review.md`, insert after § Handling Findings (both
variants) and before § Post Review Outcome to Tracker Issue:

````markdown
## Commit the Reviewed Document

Run this on every path that proceeds to Step 3 …

```bash
# INPUTS, substituted into THIS block: every {…}.
DOC="{task-file | story-file}"; REPORT="{the newest review report}"
ENGINE=".agents/skills/{develop-task|develop-story}/references/commit-reviewed-doc.sh"
case "$DOC$REPORT$ENGINE" in *'{'*) echo "HALT: substitute DOC, REPORT and the skill name in ENGINE into this block"; exit 1 ;; esac
bash "$ENGINE" --doc "$DOC" --report "$REPORT" --json
```
````

Then the reason → action table from the task document's § 3, and one paragraph on why the
implementation report is not staged (Step 4 owns its first commit,
`develop-pipeline-step-4-create-pr.md` § "The implementation report IS committed here").

The newest review report is the one the freshness engine already resolved earlier in Step 2. Reuse
that value; never pick it again with a glob.

### Phase 3: Fresh-clone regression

In `shared/resources/tests/criteria-drift.test.mjs`, next to the obs #193 test:

1. Create a bare remote, `repo()` as the working repository, commit the base doc, and point
   `origin/develop` at it.
2. Do the review: add a criterion, write the report, run `record-reviewed-blob.js`.
3. Run `commit-reviewed-doc.sh` and expect `committed`.
4. Do Step 3: tick the boxes. Do Step 4: commit the document.
5. `git push` to the bare remote, then `git clone` into a second temp directory (both removed with
   `t.after`) and set its `origin/develop`.
6. Run `criteria-drift.js --doc <clone doc> --base-from-review develop`. Expect base `reviewed-blob`,
   `changed: []`, reason `clean`.

Second test, in `commit-reviewed-doc.test.mjs`: read `develop-pipeline-step-2-review.md`, take the
fenced block that calls `commit-reviewed-doc.sh` with `extractBlocks` (`qa-execute-snippets.mjs`),
substitute `DOC` and `REPORT` and the skill name, run it in a temp repository with the engine on the
path the block names, and expect `committed`. Removing the call from the document turns it red.

Control: the same flow without step 3 must give base `review-commit` with an unapproved `added`
entry. That proves the test can see the failure it guards against.

## Key Patterns and References

- Engine output and exit-code contract: `shared/resources/tracker-comment-contract.md` (`--json`
  `reason`, exit 0 for outcomes and 2 for usage).
- Stamp reader: `review-report-freshness.js` `reportReviewedBlob`. It is the same reader
  `record-reviewed-blob.js` uses to read its own write back.
- Temp repositories in tests: the `repo()` helper in `criteria-drift.test.mjs`, with `t.after`
  cleanup.
- Shell engines are tested under bash and zsh. Copy the shell-matrix loop from an existing
  `shared/resources/tests/*.test.mjs` that runs a `.sh` engine.

## Testing Approach

- Engine cases: `node --test shared/resources/tests/commit-reviewed-doc.test.mjs`. There is one case
  per reason, plus the containment cases (an unrelated dirty file, a pre-staged file, the
  implementation report) and a foreign cwd.
- Regression: `node --test shared/resources/tests/criteria-drift.test.mjs`.
- Mutations (task document § 8): run each one, confirm its named test is red, and record the red run
  in the QA report.
- Gate: `npm run test:remote -- --run ci`.
