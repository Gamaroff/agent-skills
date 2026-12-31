---
name: develop-bug-step-7-close-bug
description: Step 7 (finalise & close bug) for the develop-bug pipeline. Runs /finalise for DoD checks, then executes the bug-close routine — writes the Resolution Summary, sets bug status closed, adds the final Status History row, and updates parent linkage per mode (story parent Bug Reports, task parent Bug Reports, or the general bug-registry). This is the closing artifact no other skill writes.
---

# Develop Bug Pipeline — Step 7: Finalise & Close Bug

Loaded by `/develop-bug` during Step 7. Two parts: (A) the DoD finalise pass (via `/finalise`), then (B) the bug-close routine that writes `## Resolution Summary` and flips the bug to `closed`. **Part B is the gap this pipeline exists to fill** — `qa-fix` stops at `ready-for-qa` and never closes the bug.

Runs in full in **both lite and standard modes**.

---

## Before Part A — the close under `openPr: late`

A lock with `open_pr: late` leaves the close until **after the PR merges**, so no commit is pushed to the open PR for it and CI runs once (task.394).

```bash
# Which close this run takes (task.394). INPUT, substituted into THIS block: {finalise-in-pr} — yes
# when the invocation carries the directive "Finalise in the PR" (/develop-next), else no.
FINALISE_IN_PR="{finalise-in-pr}"
MODE=$(jq -r '.open_pr // "early"' .claude/state/develop-pipeline.lock 2>/dev/null)
STATE=""
if [ "$MODE" = "late" ] && [ "$FINALISE_IN_PR" != "yes" ]; then
  PR_URL=$(jq -r '.pr_url // ""' .claude/state/develop-pipeline.lock)
  # pr-read.sh reads GitHub and Bitbucket; the number is the URL's last segment on both.
  [ -n "$PR_URL" ] && source .agents/skills/develop-bug/references/pr-read.sh \
    && pr_read --pr "${PR_URL##*/}" && STATE=$PR_READ_STATE
fi
# Only OPEN and MERGED are acted on; every other answer halts and says what it saw.
if [ "$MODE" != "late" ] || [ "$FINALISE_IN_PR" = "yes" ]; then ACTION=finalise
elif [ "$STATE" = "MERGED" ]; then ACTION=finalise-post-merge
elif [ "$STATE" = "OPEN" ]; then ACTION=halt-ready-to-merge
elif [ -n "$STATE" ]; then ACTION=halt-pr-closed
else ACTION=halt-pr-unread
fi
if [ -f .claude/state/develop-pipeline.lock ]; then
  # A halt here must push nothing while the PR may be open: push-held.sh reads this (task.394).
  TMP=$(mktemp .claude/state/develop-pipeline.lock.XXXXXX) \
    && jq --arg a "$ACTION" 'if $a | startswith("halt-") then .push_hold = $a else del(.push_hold) end' \
      .claude/state/develop-pipeline.lock > "$TMP" \
    && mv "$TMP" .claude/state/develop-pipeline.lock \
    || { rm -f "$TMP"; echo "HALT: the lock was not updated for the close"; exit 1; }
fi
echo "BUG_CLOSE=$ACTION mode=${MODE:-early} pr_state=${STATE:-unread}"
```

On any `halt-*` answer, **commit nothing**: a push to an open PR starts CI again. The implementation
report stays uncommitted in the working tree and goes on the documentation branch with the closing
record. Run the usual terminal HALT block with step 7 and the answer's name less `halt-` as the halt
reason: its `push-held.sh` reads the block's `push_hold` and keeps everything local. The snapshot
survives the merge because the run still owes the close.

On `finalise-post-merge`, leave the merged bugfix branch first. `/finalise` creates its documentation
branch only from the base branch:

```bash
# Onto the merged base before the close (task.394). An uncommitted report carries across.
PR_URL=$(jq -r '.pr_url // ""' .claude/state/develop-pipeline.lock)
BASE=""
[ -n "$PR_URL" ] && source .agents/skills/develop-bug/references/pr-read.sh \
  && pr_read --pr "${PR_URL##*/}" && BASE=$PR_READ_BASE
[ -n "$BASE" ] || { echo "HALT: the merged PR's base could not be read"; exit 1; }
# The report is tracked, edited, and may hold commits that were never pushed: a plain checkout refuses.
# Its working copy is the newest text, so set it aside, move, and put it back.
REPORT="{implementation-report-path}"
KEEP=$(mktemp) && cp "$REPORT" "$KEEP" || { echo "HALT: the implementation report could not be set aside"; exit 1; }
if git ls-files --error-unmatch "$REPORT" >/dev/null 2>&1; then git checkout -q HEAD -- "$REPORT"; else rm -f "$REPORT"; fi
git fetch -q origin "$BASE" && git checkout -q "$BASE" && git merge -q --ff-only "origin/$BASE"
MOVED=$?
mkdir -p "$(dirname "$REPORT")" && cp "$KEEP" "$REPORT" && rm -f "$KEEP" \
  || { echo "HALT: the implementation report is at $KEEP; copy it back to $REPORT"; exit 1; }
[ "$MOVED" -eq 0 ] || { echo "HALT: could not move onto $BASE with this tree; nothing was changed by finalise"; exit 1; }
```

| Answer | Do |
| --- | --- |
| `finalise` | go on to Part A: finalise and close here, in the code PR |
| `halt-ready-to-merge` | **HALT with the PR ready to merge**, before anything is written: leave the lock at step 7, commit nothing, run the terminal HALT block (reason `ready-to-merge`, step 7), and say `Bug fix verified. PR {url} is ready to merge once its CI is green. After it merges, run /develop-bug {bug-file} again to close the bug.` |
| `halt-pr-closed` | HALT: `PR {url} is closed without a merge, so the fix is not in. Reopen and merge it, then run /develop-bug {bug-file} again.` |
| `halt-pr-unread` | HALT: `The state of PR {url} could not be read; nothing was decided. Fix access to the forge, then run /develop-bug {bug-file} again.` |
| `finalise-post-merge` | the fix is in: move onto the base (below), then go on to Part A. `/finalise --bug` takes its **post-merge route**: it commits to `docs/{bug-prefix}-dod`, pushes it and halts with `post-merge-docs-pr`. That halt is a step here, not the end: on that branch run `/create-pr --base {base}`, then `/finalise --bug` again, which finishes its PR comment, CI reading and tracker close. Then run Part B, and commit the bug file, the registry row and the implementation report on the same branch |

## Part A — Finalise (DoD)

### Push what the verify loop held

`/finalise` takes CI reading 1 on the PR head while recording `HEAD`, so a commit still local would be
accepted on a reading of another commit. Give the call a tool timeout of 600000 ms: the push
waits up to 500 s for the project's own pre-push hook, and the default tool timeout ends the call before
it answers:

```bash
bash .agents/skills/develop-bug/references/push-held.sh --site finalise-entry
```

`commit-staged`: a commit is held and something is staged that it may link to. Commit the staged set and
nothing else through `/commit-changes` (`docs({bug-prefix}): records, ahead of finalise`), then run the
block again. `not pushed` (exit 1): HALT with the line; `HEAD` is not known to
be the PR head (where origin is ahead, pull first; where a push was stopped, ask origin again). No line at all: the call
was cut off; run it again with that timeout, and HALT when it is cut off again. Any other line: go on.

### DO NOT inline this step

Invoke the `/finalise` skill via the Skill tool **in bug mode** against the **bug file**:

```
Skill(finalise, args="--bug {bug-file-path}")
```

Do NOT write a DoD file directly or set any accepted/closed status without running `/finalise --bug` first. Bug mode is the same DoD run as a fix-evidence check: it dispatches the fix-evidence agent (expected behaviour implemented; regression test asserts it and runs per PR; recorded red without the fix; guard scope; bundled copies) in the AC agent's slot, keeps the security / compliance / docs agents, both CI readings, the canonical PR comment and the tracker `done` comment + close, and **skips** — by a list stated once in `finalise`'s SKILL.md § "What bug mode runs and skips" — the AC agent, the Change Log row (forbidden on a bug), `status: accepted`, the body DoD section and the sprint review. It writes `{bug-prefix}.dod.{N}.*.md` from `assets/bug-dod-template.md` (the shape bug.13 and bug.14 converged on) and one `## Status History` row (`DoD verified — …`, via `status-history.js`) into the bug file, commits and pushes both at its publish boundary.

**The flag is not optional.** `/finalise <bug-file>` without `--bug` HALTs at finalise's first block with nothing written, and names the `--bug` re-run (task 360). A story/task run that got past finalise's preflight would write a Change Log row and `status: accepted` into the bug — exactly what every run before task.125 had to avoid by hand-writing the DoD instead (obs #69).

After finalise returns, read its output:
- DoD satisfied → continue to Part B.
- DoD gaps found → do **not** advance the lock (it stays at 7, where `/finalise` held it — task 222); log each gap in the Issues Log, commit the report via `/commit-changes` (`docs({bug-prefix}): implementation report — finalise gaps identified`), and **HALT** (the terminal HALT block's `push-held.sh --site halt` sends it out, held commits included):

  ```
  ⚠️ Finalise identified Definition of Done gaps.
  Address the gaps in {report path}, then resume:
  - If a CODE change closed the gaps (re-enter the verify loop at Step 5):
      bash .agents/skills/develop-bug/references/reenter-verify-after-finalise.sh {bug-directory} {report path}
  - If the fix was document-only (resume at Step 7 and re-run /finalise --bug):
      bash .agents/skills/develop-bug/references/advance-pipeline-lock.sh --restore --allow-dod-gaps {bug-directory}
  Then re-run /develop-bug.
  ```

There is no inline fallback. A `/finalise` that does not recognise `--bug` is an install older than task.125 — update the skill; do not hand-write the DoD, which is the drift this mode exists to end.

---

## Part B — Close the Bug

### B1. Write the Resolution Summary (bug file)

Fill the `## Resolution Summary` section (currently the "[Will be completed when bug is closed]" stub) in the **bug file**:

```markdown
## Resolution Summary

**Final Status**: Closed — Fixed
**Total Iterations**: {number of Developer Fix Cycle iterations}
**Time to Resolution**: {created date → today, e.g. "3 days"}
**Final Fix Details**: {1–3 sentences — the root cause and what the fix changed, behaviour-level}
**Lessons Learned**: {what would prevent this class of bug — a missing test, a guard, a pattern; or "none"}
```

### B2. Flip status to closed

- Frontmatter: `status: closed`
- Body header: `**Status:** ✅ Closed`
- Add the final Status History row: `| {date} | Closed | develop-bug | Fix verified and accepted |`

### B3. Update parent linkage (per mode)

Branch on the bug **mode** resolved in Phase 0a:

#### Story bug
In the **parent story file**'s `## Bug Reports` section, move this bug from *Open Bugs* / *In QA Verification* to **Closed Bugs**:
```markdown
### Closed Bugs

- [Bug {prd}.{epic}.{story}.{n}: {desc}](./{bug-file-stem}.md) - ✅ Closed - Priority: {priority} (Fixed {date})
```
If this was the parent story's **only** open bug and the story status is `Reopened`, restore it to its prior status (`Ready for Review`/`In Progress` as recorded before the bug was filed). If other open bugs remain, leave the story `Reopened`.

#### Task bug
In the **parent task file**'s Bug Reports list, mark this bug ✅ Closed:
```markdown
- [{bug-file-stem}.md](./{bug-file-stem}.md) - ✅ Closed - Priority: {priority} - Fixed {date}
```
Tasks do not use the `Reopened` status — no parent-status change needed.

#### General bug
After writing the bug file's `status: closed`, set its row in `docs/bugs/bug-registry.md` with the one writer, and act on its `reason` per the Step 3 callout:

```bash
node .agents/skills/develop-bug/references/registry-tick.js --bug-status --file "{bug-file}" --json
```

It writes `closed`, or `✅ Closed` when the registry's other rows use the labels, into the Status cell only. Then refresh the registry's **Last Updated** by hand — the CLI does not write it. Do **not** change the registry's Next Available Bug Number (numbers are never reused). The registry edit is committed atomically with the bug file in Step 8, which carries it as `{extra-scope-paths}` — Step 8 stages only the paths it is told, so this file must be named there, not swept in (task.147). This is the **last** of the row's mirrored writes, not the first: Step 3 wrote `🔧 In Progress` and `🔍 Ready for QA`, and Step 5–6 wrote `⚠️ Reopened` on every failed cycle (Step 3 callout). If the row still reads `🆕 New` here, an earlier step skipped its mirror — note it in the Issues Log; the close still corrects it.

### B4. Tracker close (only if linked)

`/finalise --bug` is the **one writer** for the tracker close: its Step 7.8 (`tracker-done`) posted the completion comment, closed / transitioned the issue and signalled the board `done` stage before Part B began. This step **verifies** rather than repeats. If the bug has `github_issue`/`jira_key` (`TRACKER_ISSUE` non-empty), read the state back — `gh issue view $TRACKER_ISSUE --json state -q .state` → `CLOSED`, or the Jira status → the ladder's `done` target — and record it in the Decisions Log. Only when the read-back shows the close did **not** land (finalise reported it, or the state is still open) repeat that one step, following the GitHub close / Jira Done-transition mechanics in [`references/develop-pipeline-step-7-finalise.md`](develop-pipeline-step-7-finalise.md) (Tracker Issue Update), substituting bug terminology.

Step 2b ensures the issue via `ensure-bug-{jira,github}-issue`, so a bug normally **has** one — an empty `TRACKER_ISSUE` here means that create failed or was deferred, not that bugs go untracked. Skip the close when it is empty, and say so in the report rather than silently: a deferred create leaves the card uncreated *and* unclosed, and the handover checklist is what carries both actions.

Then re-sync the bug document so the card's `Source Documents` links point at the durable integration branch rather than the feature branch that is about to be deleted:

```bash
# TRACKER=jira
node .agents/skills/sync-jira-bug/scripts/sync-jira-bug.js \
  --file "$BUG_FILE" --doc-branch "$BASE_BRANCH" --no-transition
```

**`--no-transition` is mandatory here.** The close above has already decided the card's status; without the flag the sync resolves the bug's `status: closed` through its own status map and can walk the card back out of the terminal status it was just put into, stranding its resolution. That is bug.11, and the same flag is the fix on the story and task paths.

---

## Step 7 Completion Checklist (verify before marking ✅)

- [ ] `/finalise --bug` was loaded since the last compaction and the last gaps result, and the DoD is satisfied: `command node .agents/skills/develop-bug/references/skill-resolution.js loaded --name finalise` exits 0. On `not-recorded`, load it with the Skill tool, run `check`, and compare what was done with its text ([`skill-resolution.md#the-record`](skill-resolution.md#the-record))
- [ ] `{bug-prefix}.dod.{N}.*.md` present, committed and on the remote (finalise's publish boundary)
- [ ] Bug `## Status History` carries the `DoD verified — …` row from finalise
- [ ] Bug `## Resolution Summary` fully written (no stub text remains)
- [ ] Bug frontmatter `status: closed` AND body `**Status:** ✅ Closed`
- [ ] Final Status History row added
- [ ] Parent linkage updated per mode (story Bug Reports moved to Closed / task marked Closed / registry row `closed`)
- [ ] Tracker issue confirmed closed by read-back IF `TRACKER_ISSUE` set (closed by `/finalise --bug`; repeated here only on a gap; else N/A — logged)
- [ ] Decisions Log records: Resolution Summary written, parent/registry updated, tracker close (or N/A)

Update Pipeline Progress: ✅ finalise-close. Record the DoD summary path in the report's Completion section. Proceed to Step 8.
