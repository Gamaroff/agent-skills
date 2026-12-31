---
id: task.375.plan
title: "Implementation Plan: qa-fix keeps the contract it was given"
type: plan
task-ref: task.375.qa-fix-keeps-the-contract-it-was-given.md
---

# Implementation Plan: qa-fix keeps the contract it was given

> Requirements and success criteria: [task.375.qa-fix-keeps-the-contract-it-was-given.md](task.375.qa-fix-keeps-the-contract-it-was-given.md)

## Overview

There are five qa-fix rules: two are mechanical (a script and a drift block, each with a behavioural test) and three are prose (each with a replay and a control recorded in the QA report). Edit `shared/resources/` and `skills/qa-fix/SKILL.md` with the file-edit tool, one hunk per call. Then run `npm run bundle:skill skills/qa-fix`. Line numbers below are from `develop` at `7a6a97d2b`. Each is paired with a string to find, because a sibling task (T3, T9) may move them first.

## Phase-by-Phase Implementation Guide

### Phase 1: `run-with-untracked-visible.sh` (obs #184)

**New file** `shared/resources/run-with-untracked-visible.sh`:

```bash
#!/usr/bin/env bash
# run-with-untracked-visible.sh <dir> -- <command> [args…]
# Stage every untracked file under <dir> for the command's duration, then return each to untracked.
# Why: index-reading checks (doc-links' corpus test) read an untracked QA artifact as a dead link
# (obs #184, task 320 cycle 5). Why reset: the QA loop's step 0 reads `git diff --stat HEAD` to see
# whether qa-fix changed anything, and a file left staged there makes its no-change HALT unreachable
# (develop-pipeline-step-5-6-qa-loop.md, "After step 0, never before it"). Why `git add`, not `-N`:
# an intent-to-add blob is empty, and doc-links reads headings with `git show :<path>`.
# exit: the command's status; 2 = usage or a <dir> outside the repository.
set -u
[ $# -ge 3 ] && [ "$2" = "--" ] || { echo "usage: run-with-untracked-visible.sh <dir> -- <command…>" >&2; exit 2; }
DIR=$1; shift 2
[ -d "$DIR" ] || { echo "not a directory: $DIR" >&2; exit 2; }
git -C "$DIR" rev-parse --show-toplevel >/dev/null 2>&1 || { echo "not in a repository: $DIR" >&2; exit 2; }
LIST=$(mktemp) || exit 2
restore() { [ -s "$LIST" ] && xargs -0 git --literal-pathspecs reset -q -- < "$LIST"; rm -f "$LIST"; }
trap restore EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
git ls-files --others --exclude-standard -z -- "$DIR" > "$LIST" || exit 2
[ -s "$LIST" ] && { xargs -0 git --literal-pathspecs add -- < "$LIST" || exit 2; }
"$@"
```

Before relying on it, check these points:
- The `INT` and `TERM` traps call `exit`, which runs the `EXIT` trap, so `restore` runs once. Check this under zsh too (`SHELLS`). If zsh differs, the test catches it.
- `xargs -0 git reset -q --` on an empty list would reset the whole index. The `-s` guard prevents that. Keep it, and add a test: no untracked files and a pre-staged file elsewhere, then confirm that file is still staged.
- Keep the `"$@"` status. Do not append an `echo` after it (CLAUDE.md: a trailing command changes the exit code).

**`skills/qa-fix/SKILL.md` Step 4.** Add the following after the guard's closing fence and before the "```bash # For your project:" block (find `# For your project:`):

> **Run the gate with this cycle's QA artifacts visible (obs #184).** QA has just written this cycle's gate, QA report and any bug reports or probe files into the work item's directory, and they are untracked. The doc-links corpus check reads the index, so a link from the work item or the QA report to one of them reads as dead. Run the gate through the wrapper. It stages every untracked file in the directory for the run, then returns each one to untracked. This is so the QA loop's step 0 still sees only your changes:
>
> ```bash
> bash .agents/skills/qa-fix/references/run-with-untracked-visible.sh "$(dirname "$STORY_FILE")" -- bash -c "<gate command>"
> ```
>
> `bash -c` keeps a compound gate (`a && b`) whole inside the wrapper. `$STORY_FILE` is an input, re-bound in this block.

The guard block must stay the **first** ```bash block under `### Step 4: Validate`, because `tests/qa-fix-step4-guard.test.js:23` selects it that way.

### Phase 2: Step 2b criteria check (obs #195)

Insert `#### Step 2b: Check each finding against the success criteria` after Step 2a's last paragraph (find `**Guidance**:` at `:577`, and insert before it). Content:

1. For each finding, read its suggested action against `## Success Criteria` (task) or `## Acceptance Criteria` (story).
2. It is a **criterion conflict** when the action (a) changes or bans wording that a criterion quotes or names, or (b) removes or changes behaviour that a criterion describes. A shared topic is not enough.
3. A conflict is not fixed. Leave the finding `open`, and write `Criterion conflict: {finding id} vs criterion {n} — {one sentence}` in the fix summary. The convergence check escalates it, as with obs #139's unmet bound (`:1023`).
4. After Step 3, list the criteria whose subject the diff touches (by the files and behaviour they name). Re-read each one. If the fix made one false or stale (task.335: "exactly one" became "at most one"), revert the hunk or record it as a criterion conflict. Never reword the criterion.

Cite task.328 CR3-1 versus criterion 4, and task.335 #11/#12.

### Phase 3: Approved option (obs #208)

Step 2a, "Only Proceed After Clarity" (`:558`): replace the bullet "Update fix plan based on user decisions" with:

> - Copy the chosen option's text into the fix plan as an `Approved option:` block, **word for word**. Do not paraphrase or narrow it. An approval covers the option as worded (obs #208, task.322: "always take names from the head's own tree" was built as a rule keyed on `failureType`).
> - Before Step 4, split the approved text into its clauses and mark each `built` or `not built — {why}` against the diff. Report every `not built` in the fix summary. Do not ship it silently.

The same applies when the invocation carries an approved option from a Loop Escalation.

**QA loop § Invoke qa-fix** (`develop-pipeline-step-5-6-qa-loop.md:966`): after the first paragraph, add:

> **On a re-entry after a Loop Escalation the user resolved by choosing a recommended step**, pass that step's text in the `/qa-fix` invocation as `Approved option: {text, verbatim}`. qa-fix builds what the text says, and checks its diff against it (qa-fix Step 2a, obs #208).

Check this against T9's changes to the escalation flow, if T9 has merged.

### Phase 4: Narrowing edit list (obs #216)

New paragraph in Step 2a or Step 2b, cited from Step 2.6's **Scope the claim** (`:662`) and **Narrow the contract** (`:663`) rows:

> **An approved narrowing is applied everywhere the promise is stated.** Pick the old promise's key phrase and run `git grep -n -F "<phrase>" -- "<work item>" CHANGELOG.md <runbook named by the work item>`. Update every hit in this cycle, and list each `path:line` under `Narrowed claim:` in the fix summary. The section a reviewer reads first, Overview's **Expected outcome**, is the one most often missed (task.324 PC-1). A success criterion's text changes only with `approved by <name>` on it (obs #139). Without an approval, a narrowing is not yours to make: leave the finding open.

Step 5 authorised list (`:1003`): add the bullet `- ✅ Overview's Expected outcome and § Scope — only to carry a narrowing the user approved (Step 2a), with each edit listed under Narrowed claim:`.

### Phase 5: Evidence shape and Step 5a (obs #252)

Add to Step 5, beside the obs #139 paragraph (`:1023`):

> **A criterion you tick gets its evidence on an indented continuation line, never on the criterion's own line.** `criteria-drift.js` reads a same-line addition as `reworded`, which is an unapproved amendment. On task.369, two parentheticals used the last gate of the budget (obs #252). The 5c carry holds the same rule (obs #147).
>
> ```markdown
> - [x] 9. The runner exits 2 on a missing config.
>   Evidence: `tests/x.test.js` "missing config exits 2"; QA report 4.
> ```

New `#### Step 5a: Criterion evidence shape`:

```bash
DRIFT_JS=.agents/skills/qa-fix/references/criteria-drift.js
OUT=$(command node "$DRIFT_JS" --doc "$STORY_FILE" --base HEAD --json); rc=$?
case $rc in
  0) BAD=$(printf '%s' "$OUT" | command node -e '
       const r = JSON.parse(require("fs").readFileSync(0, "utf8"));
       for (const c of r.changed) if (c.kind !== "appended" && !c.approved) console.log(`${c.id} ${c.kind}`);')
     [ -z "$BAD" ] || { printf 'criterion evidence shape: move the text to a continuation line, or get it approved:\n%s\n' "$BAD"; exit 1; }
     echo "criterion evidence shape: ok" ;;
  1) # no-criteria covers two cases: a document that never had a section (a bug report), and one
     # whose section this fix removed or renamed. Only HEAD tells them apart.
     if git show "HEAD:$STORY_FILE" 2>/dev/null | grep -qE '^##[[:space:]]+([0-9]+\.[[:space:]]+)?(Success|Acceptance) Criteria'; then
       echo "criterion evidence shape: the criteria section at HEAD is gone from $STORY_FILE"; exit 1
     fi
     echo "criterion evidence shape: no criteria section" ;;
  *) echo "HALT: criteria-drift.js could not judge $STORY_FILE (rc $rc)"; exit 1 ;;
esac
```

The test runs this block through `blockBy` with an anchor of `DRIFT_JS=.agents/skills/qa-fix/references/criteria-drift.js`, with `.agents/skills/qa-fix/references` resolved to `shared/resources` in the fixture, in the same way as the 5c test (`acceptance-commit-carries-5c.test.mjs`). If the `node -e` parse of a non-JSON `OUT` fails, the result must not read as clean: `BAD` is then empty only if node printed nothing. Make the parse failure exit non-zero and check `$?`. Do not trust the empty string.

Then run `npm run bundle` (all skills, because the QA loop document is bundled into the develop skills too) and `npm run bundle:check`, and commit the generated copies. Expect `criteria-drift.js`, `criteria-section.js` and `run-with-untracked-visible.sh`. `doc-id.js` is already present.

### Phase 6: Records

`CHANGELOG.md` `[Unreleased]` → `### Changed`: one entry naming the five rules and the script, citing the obs ids and task 375.

## Key Patterns and References

- `shared/resources/tests/lib/executed-prose.mjs`: `fixtureRepo`, `blockBy`, `bind`, `run`, `cleanup`, `SHELLS`. This is the harness `qa-loop-stage-before-gate.test.mjs` uses.
- The 5c drift block (`develop-pipeline-step-5-6-qa-loop.md:1885`–`:1930`) is the model for treating a drift exit other than 0 or 1 as a HALT.
- `criteria-drift.js` result shape: `{ reason, changed: [{ id, kind, before, after, approved, approver }] }` (`criteria-drift.js:165`).

## Testing Approach

- `shared/resources/tests/run-with-untracked-visible.test.mjs`: the cases in the task's Testing Strategy. For the fragment-link case, call `checkDocument` from `doc-links.js` inside the command (a `command node -e` that prints `broken.length`).
- `tests/qa-fix-criteria-evidence.test.js`: commit a task document with `## 9. Success Criteria`, edit it in each shape, and run the block.
- `tests/qa-fix-contract.test.js`: presence checks for Step 2b, `Approved option:`, `Narrowed claim:` and the Step 5 evidence rule. Each states in a comment that it is a text check and points to the replay in the QA report.
- Mutation-prove each row of the task's mutation table. Edit one line, watch the named test go red, and edit it back.
- Temp directories: `cleanup()` in `finally` (obs #137).
