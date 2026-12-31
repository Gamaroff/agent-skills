---
name: develop-pipeline-step-5-6-qa-loop
description: Steps 5–6 (QA loop) shared by develop-story and develop-task. Covers QA cycle counter setup, gate file location, qa-story/qa-task invocation (with lite mode directive), PASS/CONCERNS/FAIL branching, **Step 5c (the PR conformance review, `/review-pr`) as the loop's exit gate and its APPROVE/CONCERNS/REQUEST CHANGES verdict routing**, no-code-change HALT, qa-fix invocation, the convergence check (HIGH-count stall guard) and third-strike replace-don't-patch rule, the route classifier's Diminishing-returns (2) and Cosmetic-residue (2b) routes, the gate-counted budget (a fix runs only when a gate will read it, so the loop always ends on a gate), the lock's `qa_phase` field (current_step stays 5 for the whole loop), at most one push per cycle (push-policy.sh decides it), escalation entry template, and the loop-limit / not-converging HALT messages. Story vs task variants called out where they differ (skill names, file patterns, gate sort field, commit message format, escalation text).
---
<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/develop-pipeline-step-5-6-qa-loop.md. Regenerate via `npm run bundle`. -->

# Develop Pipeline — Steps 5–6: QA Loop

## When This Document Applies

Loaded by `/develop-story` and `/develop-task` during Steps 5–6. Story/task variants are called out in labeled sub-sections where they differ.

---

## Loop Setup (shared)

This is the iterative heart of the pipeline. Maintain a **QA cycle counter** starting at 1. The loop limit is **`QA_MAX_CYCLES` gates**. Cycle N is gate N, plus the fix that answers it. **A fix runs only when a gate will read it within the budget**: 5b is entered only when `N < QA_MAX_CYCLES`. At `N == QA_MAX_CYCLES`, a gate or a review that would route to 5b goes to **Loop Escalation** instead, with its findings open. The loop always ends on a gate. The budget is the lock's `qa_max_cycles` field when present, else **5**. The field is written by a re-entry: a granted re-entry after a loop-limit halt (resume contract, **Re-entry after a QA loop escalation**; writer: `references/grant-qa-cycles.sh`), as `QA_CYCLE at resume + extra_cycles_granted`, or a QA re-entry after a finalise DoD-gaps halt fixed by code (resume contract, **Re-entry after a finalise DoD-gaps halt**; writer: `reenter-qa-after-finalise.sh`), as `max(existing, base + 2)`. Both are relative to the count reconstructed from disk, never to 5, so a grant of `k` delivers `k` cycles whatever gates already exist:

```bash
QA_MAX_CYCLES=$(jq -r '.qa_max_cycles // 5' .claude/state/develop-pipeline.lock 2>/dev/null || echo 5)
```

Every "of 5" and "/5" in the strings below reads `QA_MAX_CYCLES`; the literal is the default, not the rule.

**A gate in the accepting-route set does not exit the loop — it hands to 5c.** A gate that reaches
5c (any of §5c's four routes) means the work is ready to be *reviewed as a PR*, not that the loop is over. 5c
(`/review-pr`) is the loop's exit gate, and its verdict can send the run back to 5b.

There are **four routes by which the loop reaches Step 7**, and all go through 5c — they are
§5c's accepting-route set: a gate with no open finding (route 1; `PASS`, or an active `WAIVED`, or —
route 3 — a `CONCERNS` whose queue is empty or all closed); from cycle 3 onward the
**Diminishing-returns exit** (route 2), which ends a loop whose HIGH findings are gone and whose
residue is entirely test machinery; from cycle 2 onward the **Cosmetic-residue exit** (route 2b),
which ends a loop whose HIGH findings are gone and whose `PASS` gate carries nothing but open LOW
entries. (A fifth route, 2c, the gate-the-last-fix half-cycle, was removed in task.244: no budget
ends on a fix any more.) None of these is an exit *around* 5c: `APPROVE` or `CONCERNS` from 5c (a `CONCERNS` without an open
coverage finding) remains the only thing that opens Step 7.

There are **two ways it escalates** instead: the 5-cycle limit, and — from cycle 3 onward — the
**Convergence check**, which halts the moment the loop stops reducing HIGH findings. The convergence
check usually fires first; see its section below. Both land in the same **Loop Escalation** block.

**The loop's three guards answer three different questions and must not be confused.** One says the
loop *stopped* working; one says it *finished* working; one says what is left is not worth a cycle.
The budget is not a guard: it is the rule above, tested before 5b is entered. All three are predicates the engine evaluates
(`classifyLoopRoute()` in `qa-diminishing-returns.js` — the Convergence check is the one exception,
kept as the awk that predates the engine); none is evaluated by eye.

| Guard | Fires when | Outcome | Says |
| :-- | :-- | :-- | :-- |
| **Convergence check** (stall) | HIGH findings **remain and stop falling** for two cycles (cycle ≥ 3) | **Escalate** | the loop stopped working |
| **Diminishing-returns exit** (finished, route 2) | HIGH is 0 for two consecutive gates and the residue is **entirely test machinery** (cycle ≥ 3) | **Exit to 5c** | the loop finished working |
| **Cosmetic-residue exit** (cosmetic, route 2b) | HIGH is 0 for two consecutive gates and a **`PASS` gate's only open entries are LOW** (cycle ≥ 2) | **Exit to 5c** | what is left is not worth a fix cycle |

The stall and finished rows are the original pair and are still opposites: a run with HIGH
remaining can only stall; a run with HIGH gone can only finish. The cosmetic row is the finished
row's sibling for a residue that is not machinery but is also not work.

### Lock position for the loop (option B — decided in task.123 review 1, Q2)

The pipeline lock's `current_step` reads **`5` for the whole loop** — 5a, 5b and 5c alike — and a
separate **`qa_phase: 5a|5b|5c`** field names the sub-step. `advance-pipeline-lock.sh` is
monotonic by design (`6 → 5` is refused, and must stay refused: the Stop hook's whole contract is
that the lock never points behind the work), and the loop's `5b → 5a` re-entry is a backward move,
so a step number cannot express it. A label can. **`advance-pipeline-lock.sh 6` is never called
inside the loop**, and no step of this document instructs a hand `jq` on `current_step`: the lock
goes `4 → 5` at the Step 4 → 5 transition and `5 → 7` at the Step 5–6 → 7 transition, both through
the orchestrator's ordinary Step Transition Protocol. Option A — teaching the helper a backward
move — was rejected because it would have given the lock two meanings for one field.

Each sub-step writes `qa_phase` as its **first action**, through the bundled writer — a **script**,
not a shell function, because every orchestrator Bash call is a fresh shell and a function defined
in one fenced block does not exist in the next (task.123 QA cycle 1, CR-2). It is the sibling of
`advance-pipeline-lock.sh`, uses the same `mktemp` + `mv` write, validates its one argument
against `5a|5b|5c`, fails closed on a non-object lock, noops with no lock, and never touches
`current_step`. Source: `references/set-qa-phase.sh`; suite: `set-qa-phase.test.sh`.

```bash
bash .agents/skills/{develop-story|develop-task}/references/set-qa-phase.sh 5a   # or 5b, 5c
```

The Stop hook (`develop-pipeline-on-stop.sh`) reads `qa_phase` on a step-5 lock to name `/qa-task`
(or `/qa-story`), `/qa-fix` or `/review-pr`; an **absent** `qa_phase` names 5a, the loud re-entrant
default. The halt snapshot is a superset of the lock, so `qa_phase` — and `extra_cycles_granted` /
`qa_max_cycles` / `convergence_from_cycle` above — travel into `develop-pipeline.last-halt.json` without a second writer.

Separately, several **HALT** paths end the run without reaching escalation: the no-code-change HALT
and the mid-loop PR MERGED/CLOSED HALT (both in 5b), the twice-red fast-gate bail-out (5b step 0a),
and a 5c review failure (see 5c's verdict table). These are terminal handovers to a person, not loop
exits, and they are listed where they occur rather than here.

#### develop-story

Each cycle = one `/qa-story` + one `/qa-fix`. A clean gate from `qa-story` hands to **5c**, which is what exits the loop.

#### develop-task

Each cycle = one `/qa-task` + one `/qa-fix`. A clean gate from `qa-task` hands to **5c**, which is what exits the loop.

### Running without a PR (`openPr: late`)

Under `pipeline.openPr: late` the loop runs before the PR exists (task.394). Ask the lock once, on
entry, and again after a resume:

```bash
# openPr: late with no PR yet. The lock decides; Step 1 wrote open_pr.
NO_PR=$(jq -r 'if .open_pr == "late" and ((.pr_url // "") == "") then "yes" else "no" end' .claude/state/develop-pipeline.lock 2>/dev/null)
echo "NO_PR=${NO_PR:-no}"
```

`NO_PR=no` changes nothing below. With `NO_PR=yes`, these rules replace the text they name:

| Where the loop would | With `NO_PR=yes` |
| --- | --- |
| invoke `/qa-story`, `/qa-task` or `/qa-fix` | append `pr=none base={Q2_answer}` to the arguments |
| read a PR's base (`gh pr view … \|\| echo develop`) | use `{Q2_answer}`; never guess a base |
| re-assert `in-review`, or signal `ready-for-merge` | neither: both fire after the PR opens, in that order |
| comment on the PR | skip it (a comment on the tracker **issue** is posted as usual) |
| poll the PR's state after a fix | skip: there is no PR |
| push | run the push block as written: `push-policy.sh` answers `defer` |
| assert the trail on `origin/<branch>` (5c) | the block reads `HEAD` |
| invoke `/review-pr` (5c) | `/review-pr --effort {medium\|low} --range origin/{Q2_answer}...HEAD --work-item {work item file} --no-code`, with no `--comment` |
| read CI | nothing to read; the QA report says `CI: not read, no PR yet` |
| HALT | `push-held.sh --site halt` pushes the branch and opens no PR; name the branch in the HALT message |

When 5c clears, do **After the loop: open the PR** (below) before Step 7.

### Signal the `in-qa` stage (when `TRACKER=jira` and `TRACKER_ISSUE` is set)

Run **once**, before the first cycle. Do **not** repeat this per cycle — the same rule the GitHub re-assertion below follows, for the same reason. (Re-running is harmless: the stage resolves to `already` and makes no network call. The reason to run once is that a per-cycle move says nothing a reader of the board cannot already see.)

```bash
node .agents/skills/{develop-story|develop-task|develop-bug}/references/jira-stage.js \
  --issue {TRACKER_ISSUE} --stage in-qa --json
```

`in-qa` is **off by default**. A project turns it on in its workflow record (`jira.workflowRecord`), per issue type — most boards have no testing column, and a stage that moved cards into one uninvited would be worse than one that does nothing. Expect `reason: "stage-disabled"` until a project opts in; that is a success, not a warning.

Log in Decisions Log: "Jira {TRACKER_ISSUE} — in-qa: {landed status / disabled / skip reason}."

### Re-assert board status at QA start (when `TRACKER=github` and `TRACKER_ISSUE` is set)

Belt-and-suspenders: run **once**, before the first cycle, to re-assert the `in-review` moment on entering QA. Step 4 (create-pr) already performs this move; this re-assertion corrects the board if that move was skipped (e.g. transient API error). Skip silently if `TRACKER` is not `github` or `TRACKER_ISSUE` is empty, and with `NO_PR=yes`. Do **not** repeat this per cycle.

```bash
node .agents/skills/{develop-story|develop-task|develop-bug}/references/gh-stage.js \
  --issue {TRACKER_ISSUE} --stage in-review --json
```

Engine source: `references/gh-stage.js` (bundled into each skill as `references/gh-stage.js`).

Note the absence of `--allow-regress`, which is deliberate. **This re-assert is guarded.** A card someone has already advanced past review — to a showcase or merge column — will log `would-regress` and stay where it is. That is correct: the board is ahead of the pipeline, not behind it. Pass `--allow-regress` only for a deliberate reset.

A card already sitting on the review column returns `reason: "already"` and the CLI makes no mutation, so no hand-rolled "is it already there?" check is needed.

Log in Decisions Log: "GitHub board: QA-start re-assert → {landed / already / would-regress / no-option / skipped}."

---

## Finding the Latest Gate File

The latest gate is the one file `qa-cycle.sh` names: the highest-numbered cycle, zero-padding
normalised (`gate.02` is cycle 2), a dotfile never a candidate, the file named only when it is a
regular one (a directory named like a gate can raise the cycle, and then `--path` refuses it), and two
files claiming one cycle **refused** rather than picked. The helper is `qa-cycle.sh`, bundled beside this document
(the invocation path below is what the bundler follows); the QA skills ask the same helper, so the loop and the QA run cannot disagree about
which gate is current (task.158 — this section used to carry its own `find | awk | sort` grammar).

```bash
QA_CYCLE=$(bash .agents/skills/{develop-story|develop-task}/references/qa-cycle.sh "{story-or-task-directory}"); rc=$?
# rc 1 = the helper REFUSED (no numbered gate yet) → empty. Anything else is a broken invocation.
[ "$rc" -le 1 ] || { echo "⚠️  qa-cycle.sh not runnable (rc=$rc) — check the path" >&2; exit 1; }
LATEST_GATE=""
if [ -n "$QA_CYCLE" ]; then
  LATEST_GATE=$(bash .agents/skills/{develop-story|develop-task}/references/qa-cycle.sh "{story-or-task-directory}" --path gate); rc=$?
  # A cycle that no ONE regular file carries (two claim it) is a stop, never "no gate".
  [ "$rc" -eq 0 ] || { echo "⚠️  qa-cycle.sh --path gate refused cycle $QA_CYCLE (rc=$rc) — resolve the gate files named above" >&2; exit 1; }
fi
```

An empty `QA_CYCLE` (and so an empty `LATEST_GATE`) means no QA run has written a gate yet.

> The helper reads every `*.gate.*.yml` in the directory. The story form this replaced was keyed on
> the story's own stem (`story.{P}.{E}.{S}.gate.*`); no co-located bug writes a gate today, and a
> stem filter for the helper is a recorded follow-up (task.149 gate 8 CR-2).

**Note (tasks only)**: The legacy path `docs/qa/gates/tasks/` is deprecated. qa-task v2.0 co-locates gate files in the task directory alongside the task document.

Read the gate file to determine the gate result.

---

## Each Cycle

### 5a. Run QA Review

**Lock**: `bash .agents/skills/{develop-story|develop-task}/references/set-qa-phase.sh 5a` before anything else in this sub-step. `current_step` stays `5`.

> **When the work item's deliverable is runnable prose, the QA skill executes it.** A change set that
> adds or modifies a `SKILL.md` or a `shared/resources/*.md` prompt containing fenced ```bash blocks
> triggers an execution step inside the QA skill — `qa-task` **Step 4b**, `qa-story` **Phase 1.7** —
> which runs the documented snippets under both `bash` and `zsh` and reports disagreements.
>
> The rule lives in one place: `references/qa-runnable-prose-detection.md`. It is **not** restated
> here, and this orchestrator does nothing to trigger it — the QA skills own both the detection and the
> execution. This note exists so a reader of the pipeline knows the step is there, and knows where the
> rule is when a QA cycle reports a shell disagreement.


#### develop-story

**Pre-step: Dispatch traceability mapper (standard mode only)**

Before invoking `/qa-story`, dispatch the QA traceability mapper as an Explore subagent (see `references/qa-traceability-mapper-prompt.md` for the full execution protocol). Mark the wait beside the dispatch — `bash .agents/skills/develop-story/references/set-waiting-on.sh "step-5 traceability mapper"` — and `… --clear` once its reply is read (task.124):

```
Agent(subagent_type="Explore", prompt="Run the QA traceability mapper (references/qa-traceability-mapper-prompt.md).
Inputs:
  STORY_FILE={story-file}
  STORY_DIR={story-directory}

Follow the Execution Protocol exactly. Return the matrix between the markers; do not create or modify any file.")
```

`{story-file}` and `{story-directory}` are the story file path and story directory path resolved in Phase 0a.

After the subagent completes:

1. Save its reply **verbatim** to `.claude/state/mapper-reply.md` (Write tool — the reply is text in
   your context, not a shell variable), then run the block below with `{doc-directory}` =
   `{story-directory}`. The mapper is read-only: it **returns** the matrix and this step writes it
   (task.189, obs #191 — on every run that told it to write, it refused and returned the table inline).
2. Write the summary JSON artifact to `{story-directory}/.summaries/step-5-traceability-mapper.json` (schema: `references/subagent-summary-artifact.md`).
3. Update the Pipeline Progress `Subagent summary ref` column for Step 5–6 with the JSON path.

If the subagent fails, or the block above prints a `⚠️` line (no well-formed marked block in its reply): log warning in Issues Log and proceed without the matrix (qa-story falls back to internal mapping).

##### Write the matrix from the mapper's reply

```bash
# Step 5 — write the traceability matrix the mapper RETURNED (task.189, obs #191).
# INPUTS, substituted into THIS block: {doc-directory} — the story or task directory. The reply is
# read from .claude/state/mapper-reply.md, which the orchestrator wrote verbatim with its Write tool.
REPLY_FILE=.claude/state/mapper-reply.md
MATRIX="{doc-directory}/.summaries/qa-traceability-matrix.md"
START='^<!-- matrix-start -->[[:space:]]*$'
END='^<!-- matrix-end -->[[:space:]]*$'
# Exactly one of each marker, start before end — anything else is "no matrix", never a guess.
if [ -f "$REPLY_FILE" ] \
   && [ "$(grep -cE "$START" "$REPLY_FILE")" = 1 ] && [ "$(grep -cE "$END" "$REPLY_FILE")" = 1 ] \
   && [ "$(grep -nE "$START" "$REPLY_FILE" | cut -d: -f1)" -lt "$(grep -nE "$END" "$REPLY_FILE" | cut -d: -f1)" ]; then
  # Extracted beside the reply, not into the doc directory: the directory is created only once a
  # non-empty matrix exists, so a refused reply leaves nothing behind (task.189 QA-2).
  awk -v s="$START" -v e="$END" '$0 ~ e { f = 0 } f { print } $0 ~ s { f = 1 }' "$REPLY_FILE" > "$REPLY_FILE.matrix" \
    && [ -s "$REPLY_FILE.matrix" ] && mkdir -p "$(dirname "$MATRIX")" && mv "$REPLY_FILE.matrix" "$MATRIX" \
    && echo "matrix: written to $MATRIX" \
    || { rm -f "$REPLY_FILE.matrix"; echo "⚠️ mapper returned an empty matrix — proceeding without it"; }
else
  echo "⚠️ mapper returned no matrix — proceeding without it"
fi
rm -f "$REPLY_FILE"
```

The text between the markers is written byte for byte. A reply that carries the marked matrix is
**never discarded**: the warning fires only when the reply has no well-formed marked block.

Skip this pre-step when any of:

- `PIPELINE_MODE=lite` — the mapper adds overhead that lite mode trades away.
- Story has **no Acceptance Criteria section** (`grep -ciE '^##+ +acceptance criteria' {story-file}` returns 0). Nothing to map.
- Story has **≤ 2 ACs** (count `^- ` or `^[0-9]+\.` lines under the AC heading). The mapper's overhead exceeds its value at this size; qa-story's internal mapping is sufficient.

Log the bypass reason in the Decisions Log (`Traceability mapper skipped: {reason}`).

**Invoke `/qa-story`**

Invoke the `/qa-story` skill with the story file path. If the run's mode is `lite` or `fast`, or `--skip qa-depth` is in force (the lock's `answers.mode` / `answers.skips`, resolved in §0d), prefix the invocation with explicit context: "Use **direct tools only** for this review — skip parallel agents regardless of the adaptive strategy decision. This story is running in lite mode." When the lock carries a `waiver`, also prefix the waiver directive from the lite-mode contract (§"Directive Passed to the QA Skill").

**Code-review-and-fix loop (pipeline default).** Always pass the run-level override `code_review_blocking=true`. This makes the diff code review qa-story already runs (Phase 1.6) gate the build on high-confidence correctness bugs (and on any bug QA reproduces by execution, at any confidence: 5d), which then flow into this loop's qa-fix step (5b) and get fixed and re-reviewed each cycle. A story opts **out** with `code_review_blocking: false` in its frontmatter (escape hatch) — the override never overrides an explicit `false`. See the **Opt-in to blocking** resolution matrix in `references/code-review-prompt.md`.

**Hand the record criteria to QA** (task.374). An acceptance criterion that says where its record
lives ("recorded in the QA report") is otherwise graded at `/finalise`, which is three passes too
late to write the record. List those criteria now, with the engine `/finalise` Step 3a already runs,
and pass the listing to `/qa-story`:

```bash
STORY_FILE="{story-file}"
STORY_DIR="{story-directory}"
mkdir -p "$STORY_DIR/.summaries"
command node .agents/skills/develop-story/references/finalise-record-preflight.js check \
  --doc "$STORY_FILE" --json > "$STORY_DIR/.summaries/record-criteria.json" \
  || { echo "⚠️ record-criteria preflight failed — omit the record_criteria token from the dispatch"; rm -f "$STORY_DIR/.summaries/record-criteria.json"; }
```

At QA time a criterion that names the QA report reads `state: location-absent`: that is the normal
state, because `/qa-story` is what writes that report. It is not a finding. An empty `listed` is fine.
`/qa-story` writes each listed record by the rule in `references/qa-record-criteria.md`.

Pass args as space-separated `key=value` tokens. When the traceability matrix was generated:

```
Skill(qa-story, args="traceability_matrix={story-directory}/.summaries/qa-traceability-matrix.md code_review_blocking=true record_criteria={story-directory}/.summaries/record-criteria.json")
```

If the matrix was not generated (lite mode or mapper failure), omit only the `traceability_matrix` token — still pass `code_review_blocking=true` so the code-review-and-fix loop stays active:

```
Skill(qa-story, args="code_review_blocking=true record_criteria={story-directory}/.summaries/record-criteria.json")
```

Both forms carry `record_criteria` (drop only that token when the preflight above failed).

#### develop-task

**Pre-step: Dispatch traceability mapper (standard mode + Success Criteria table only)**

Conditions to dispatch the mapper for tasks (all must be true):

1. `PIPELINE_MODE = standard` (lite mode skips the mapper)
2. `HAS_SUCCESS_CRITERIA_TABLE = true` (set by Phase 0a Agent 3 — the lite-mode/always-load detector)

If both are true, dispatch the mapper as an Explore subagent — same prompt as develop-story, but pass the **task** file/directory as the values for `STORY_FILE`/`STORY_DIR` (the mapper accepts both doc types — see `qa-traceability-mapper-prompt.md` "Doc type" note). Mark the wait beside the dispatch — `bash .agents/skills/develop-task/references/set-waiting-on.sh "step-5 traceability mapper"` — and `… --clear` once its reply is read (task.124):

```
Agent(subagent_type="Explore", prompt="Run the QA traceability mapper (references/qa-traceability-mapper-prompt.md).
Inputs:
  STORY_FILE={task-file}
  STORY_DIR={task-directory}

Follow the Execution Protocol exactly. Return the matrix between the markers; do not create or modify any file.")
```

After the subagent completes:

1. Save its reply verbatim to `.claude/state/mapper-reply.md` and run the develop-story block
   **Write the matrix from the mapper's reply** above with `{doc-directory}` = `{task-directory}`.
2. Write the summary JSON artifact to `{task-directory}/.summaries/step-5-traceability-mapper.json` (schema: `references/subagent-summary-artifact.md`).
3. Update the Pipeline Progress `Subagent summary ref` column for Step 5–6 with the JSON path.

If the subagent fails, or that block prints a `⚠️` line (no well-formed marked block in its reply): log warning in Issues Log and proceed without the matrix (qa-task falls back to its internal mapping).

Skip this pre-step when `PIPELINE_MODE=lite` OR `HAS_SUCCESS_CRITERIA_TABLE=false`. Tasks with no Success Criteria table (e.g. pure infra cleanup) gain nothing from the mapper.

**Hand the record criteria to QA.**
A success criterion that says where its record lives ("recorded in the QA report") is otherwise
graded at `/finalise`, which is three passes too late to write the record. List those criteria now,
with the engine `/finalise` Step 3a already runs, and pass the listing to `/qa-task`:

```bash
TASK_FILE="{task-file}"
TASK_DIR="{task-directory}"
mkdir -p "$TASK_DIR/.summaries"
command node .agents/skills/develop-task/references/finalise-record-preflight.js check \
  --doc "$TASK_FILE" --json > "$TASK_DIR/.summaries/record-criteria.json" \
  || { echo "⚠️ record-criteria preflight failed — omit the record_criteria token from the dispatch"; rm -f "$TASK_DIR/.summaries/record-criteria.json"; }
```

At QA time a criterion that names the QA report reads `state: location-absent`: that is the normal
state, because `/qa-task` is what writes that report. It is not a finding. An empty `listed` is fine.
`/qa-task` writes each listed record by the rule in `references/qa-record-criteria.md`.

**Invoke `/qa-task`**

Invoke the `/qa-task` skill with the task file path. If the run's mode is `lite` or `fast`, or `--skip qa-depth` is in force (the lock's `answers.mode` / `answers.skips`, resolved in §0d), prefix the invocation with explicit context: "Use **direct tools only** for this review — skip parallel agents regardless of the adaptive strategy decision. This task is running in lite mode." When the lock carries a `waiver`, also prefix the waiver directive from the lite-mode contract (§"Directive Passed to the QA Skill").

**Code-review-and-fix loop (pipeline default).** Always pass the run-level override `code_review_blocking=true`. This makes the diff code review qa-task already runs (Step 3b) gate the build on high-confidence correctness bugs (and on any bug QA reproduces by execution, at any confidence: 5d), which then flow into this loop's qa-fix step (5b) and get fixed and re-reviewed each cycle. A task opts **out** with `code_review_blocking: false` in its frontmatter (escape hatch) — the override never overrides an explicit `false`. See the **Opt-in to blocking** resolution matrix in `references/code-review-prompt.md`.

Pass args as space-separated `key=value` tokens. When the traceability matrix was generated:

```
Skill(qa-task, args="traceability_matrix={task-directory}/.summaries/qa-traceability-matrix.md code_review_blocking=true record_criteria={task-directory}/.summaries/record-criteria.json")
```

If the matrix was not generated (lite mode, no Success Criteria table, or mapper failure), omit only the `traceability_matrix` token — still pass `code_review_blocking=true` so the code-review-and-fix loop stays active:

```
Skill(qa-task, args="code_review_blocking=true record_criteria={task-directory}/.summaries/record-criteria.json")
```

Both forms carry `record_criteria` (drop only that token when the preflight above failed), as the story variant's two `qa-story` dispatches above do.

### Change Log (shared — who writes what)

Two skills write rows across this loop, and **this step document writes none**. It states the
contract; the skills perform the writes. Canonical format:
[document-change-log.md](https://github.com/Gamaroff/agent-skills/blob/develop/shared/resources/document-change-log.md).

| Writer     | When                          | Row                                                     |
| ---------- | ----------------------------- | ------------------------------------------------------- |
| `qa-story` / `qa-task` | each QA cycle, alongside its QA Results section | `\| 2026-05-14 \|  \| QA gate CONCERNS (6/10) — 2 findings \| qa-story \|` |
| `qa-fix`   | each fix cycle, after that cycle's gate row | `\| 2026-05-14 \|  \| QA findings fixed — cycle 2, 3 findings \| qa-fix \|` |

Three rules make this loop's history readable rather than a churn log:

- **`Version` stays blank.** Only `/finalise` bumps it, at acceptance.
- **`qa-fix` writes once per fix cycle, not once per finding.** Append the row after the gate row
  it answers and never rewrite an earlier one: `qa-fix` cannot see the loop's exit, and a rewritten
  row reads as a dropped row to `change-log.js --check-append-only`. Put the cycle number in the
  Description. The per-cycle detail already lives in the QA Iteration History section
  of the implementation report, which is its proper home.
- **`qa-gate` writes nothing to the document — ever.** It owns the `.yml` and only the `.yml`.
  The verdict row is written by `qa-story` / `qa-task`, which already own document sections. See
  [`docs/reference/anti-patterns.md`](https://github.com/Gamaroff/agent-skills/blob/develop/docs/reference/anti-patterns.md).

A QA cycle that finds nothing still writes its verdict row: the verdict is the event being
recorded, not the findings.

### Recording a waived step (shared)

Runs after the QA skill writes its gate and **before** the outcome branching below reads it — and only
when the lock carries a `waiver` (a step was removed by `--skip`, task.201). **The QA skill writes the
gate; this step only checks it** — dev-side steps never modify a gate file. One exception, stated
here and nowhere else: `accept-qa-residual.sh` (task.251) records the **owner's** acceptance of a
loop-limit residual as the gate's `waiver:` — a human decision, not a dev-side verdict — and it never
waives a `FAIL` (Loop Escalation, option 2). The waiver directive the QA
skill was given (lite-mode contract, §"Directive Passed to the QA Skill") tells it to record `WAIVED`
for a review that would otherwise read `PASS` or `CONCERNS`. The engine's rule is a fixed point, so the
recorded gate is correct exactly when the engine, given it, returns it unchanged:

```bash
LOCK=.claude/state/develop-pipeline.lock
if [ "$(jq -r '.waiver.active // false' "$LOCK")" = "true" ]; then
  GATE_FILE="{the latest gate file, per Finding the Latest Gate File}"
  RECORDED=$(sed -nE 's/^gate:[[:space:]]*"?([A-Z]+)"?.*/\1/p' "$GATE_FILE" | head -1)
  EXPECTED=$(command node .agents/skills/{develop-story|develop-task}/references/pipeline-answers.js gate \
    --earned "$RECORDED" --skips "$(jq -r '.answers.skips | join(",")' "$LOCK")" \
    --waiver-reason "$(jq -r '.waiver.reason' "$LOCK")" \
    --approved-by "$(jq -r '.waiver.approved_by' "$LOCK")" --json | jq -r '.gate')
  if [ "$EXPECTED" != "$RECORDED" ]; then
    echo "WAIVER NOT RECORDED: gate reads $RECORDED, a skipped step requires $EXPECTED"
  elif [ "$RECORDED" = "WAIVED" ] && ! grep -qE '^[[:space:]]+approved_by:[[:space:]]*"?[^"[:space:]]' "$GATE_FILE"; then
    echo "WAIVER NOT RECORDED: gate reads WAIVED with no waiver.approved_by"
  else
    echo "waiver recorded: $RECORDED"
  fi
fi
```

- `waiver recorded` → continue to the outcome branching; the `WAIVED` arm routes it to 5c like any
  accepted waiver, and a `FAIL` takes the `FAIL` arm — **a waiver never masks a failure**.
- `WAIVER NOT RECORDED` → the QA skill wrote a verdict a skipped step cannot earn. Re-invoke it once,
  same cycle, with the waiver directive restated first. If the second gate still fails the check,
  **HALT**: a skipped step must never reach 5c reading `PASS`.

Log `Gate {N}: {RECORDED} — waiver {recorded / re-invoked / HALT}` in the Decisions Log.

### Outcome branching (shared)

After completion, find and read the latest gate file. **One definition governs every arm below:** an
entry in `top_issues[]` is **open** when its `status:` is absent or reads `open`; a gate has **no open
entry** when the list is empty **or** every entry reads `status: closed`. The arms are the
**accepting-route set** §5c enumerates, stated here as the router and there as the receiver; every
other document that needs the set points at §5c rather than restating the tokens. **The mechanical
record that a gate reached 5c** is the cycle's `### QA Cycle {N}` entry in QA Iteration History: 5a
writes `**Action**: Proceeding to 5c (PR conformance review)` on every accepting route and
`Running qa-fix (cycle {N} of {QA_MAX_CYCLES})` on the road to 5b, so a consumer that must decide "did gate N reach
5c?" reads that row rather than re-deriving the set from the gate. **The row is written when the
route is known, not when the entry is opened**: the entry is created as soon as the gate is read, but
arms 4–5 run the Convergence check and then the route classifier (the Diminishing-returns exit and
the Cosmetic-residue exit) first, and only their outcome decides between 5c and 5b. So the rule is a **post-guard write**: once the arm resolves — directly for
arms 1–3, after both guards for arms 4–5 — overwrite `**Action**` with the destination and `**PR
Review**` with `pending — 5c not yet run` (for 5c) or `not reached — gate did not exit the loop` (for
5b). The arm has a third resolution: when the Convergence check trips, the run leaves the loop
without reaching 5c, and the same write puts `**Action**: Escalating — loop not converging` and
`**PR Review**: not reached — gate did not exit the loop` on the row. The Diminishing-returns exit's
own `On exit` list repeats this as its first step so a run that takes route 2 cannot leave the row at
its 5b value, and the Cosmetic-residue exit's does the same for route 2b. The arm has a fourth
resolution, written by Loop Escalation's **Loop limit** trigger on **every** path it takes: it puts
`**Action**: Escalating — loop limit reached` on the entry of the **last cycle that ran** — cycle
`{N}`, which is `QA_MAX_CYCLES` — and **never touches the `**PR Review**` row** (on an entry whose gate never reached 5c
it already reads `not reached — gate did not exit the loop`, written when the entry was opened). On the loop-limit-via-review
path cycle `{N}`'s gate *did* reach 5c and its row holds a real `REQUEST CHANGES`; that verdict is
what the escalation template's "Step 5c returned REQUEST CHANGES on cycle(s) {list}" line and the
resume contract's escalation row read, and the Action write must not blank it (task.123 QA cycle 3,
CR-1). A loop-limit escalation therefore always leaves the same Action signal the Convergence trip
leaves, and a resume reads it from the last entry's Action row rather than from which route happened
to run (task.123 QA cycle 2, CR-4). The row's value set is exactly `{Proceeding to 5c
(PR conformance review), Running qa-fix (cycle {N} of {QA_MAX_CYCLES}), Escalating — loop not converging, Escalating — loop limit reached, Halting — owner decision required, Halting — design decision required}`.
An `**Action**` that begins `Halting —` is the **Owner-decision halt** (below): the run stopped for the
owner without escalating, and a resume re-enters at the phase the halt wrote.
An owner's acceptance of a loop-limit residual adds no value: `accept-qa-residual.sh` moves the entry
from `Escalating — loop limit reached` to `Proceeding to 5c (PR conformance review)`, and its
`**Loop exit**` row names the decision (Loop Escalation, option 2; task.251).

- `PASS` with **no open entry in `top_issues[]`** → **proceed to 5c** (the loop's exit gate), not straight to Step 7
- `WAIVED` with `waiver.active: true` and a documented reason/approver → **proceed to 5c** (finalise treats `WAIVED` as accept-eligible; re-running qa-fix would churn against an intentionally-waived gate)
- `CONCERNS` with **no open entry in `top_issues[]`** — the list is empty, or every entry reads
  `status: closed` → **proceed to 5c** (the loop's exit gate). This is §5c's **route 3**, and it is
  legitimate by construction: gate rule 4 makes any NFR-level `CONCERNS` a CONCERNS gate with an
  empty queue. 5b would have nothing to act on — its no-code-change HALT fires on a gate that says
  "fine, with reservations" (task.105, obs #51).
- `FAIL`, or `CONCERNS` with an **open entry in `top_issues[]`** (an entry whose `status:` is absent
  or reads `open`) → run the **Convergence check** (below); if it does not trip, run the
  **route classifier** (below that — the **Diminishing-returns exit**, then the **Cosmetic-residue
  exit**). Proceed to 5b only when none fires and the budget test below passes — the Convergence check
  escalates, the two exits hand to 5c. (The Cosmetic-residue exit is PASS-only, so on this arm only the Diminishing-returns exit
  can fire; the classifier is still asked once, as one call, so the arm cannot drift from the next.)
- **Any other gate — read by its queue.** With an open entry in `top_issues[]` — a `PASS` carrying open LOW entries
  (legal under gate rule 5, which lets LOW findings ride on a passing verdict), or a `WAIVED` whose
  `waiver.active` is not `true` and whose queue has an open entry → the same road as the `FAIL` arm:
  Convergence check, then the route classifier, then 5b. **This is the arm the Cosmetic-residue exit
  (route 2b) lives on**: a `PASS` whose open entries are all LOW, after two HIGH-0 gates, hands to 5c
  from here instead of spending a fix cycle on nits (task.110 ran cycles 12–13 for two; obs #100). The queue is what `/qa-fix` consumes,
  and an open LOW is still open work; a waiver that is not active has waived nothing, so its gate is
  read by its queue like any other — which also means a `WAIVED` whose `waiver.active` is not `true`
  **and** whose queue has no open entry → **proceed to 5c**, exactly as a `PASS` with no open entry
  does.
- A gate that matches **none** of the arms above is malformed, not a route — a `gate:` that reads
  none of the four tokens, or a `top_issues[]` that cannot be parsed well enough to say whether an
  entry is open. **HALT** and surface the file rather than routing it anywhere. (A `PASS` with an
  open HIGH entry is *not* this case: it is caught by the arm above and sent to 5b, where `/qa-fix`
  reads the entry — the gate writer's mistake becomes a fix cycle, not a halt.) The five arms are meant to be exhaustive over `{PASS, WAIVED, CONCERNS,
  FAIL} × {no open entry, open entry}`, and `evals/shared/tests/pr-review-loop-parity.test.mjs` pins
  that; a gate this arm catches is a bug in the gate writer.

**The budget test — the last resolution before 5b.** After the Convergence check and the route
classifier both resolve to 5b, if `N == QA_MAX_CYCLES` → **Loop Escalation**, *Loop limit* trigger,
with the gate's findings open and unfixed (Loop Setup states the rule). Overwrite the cycle's entry
with `**Action**: Escalating — loop limit reached` and `**PR Review**: not reached — gate did not
exit the loop`. Gate `N` and QA report `N` are committed with the escalation (Loop Escalation).

**Below the budget, one more question comes before 5b**: is the next move the owner's and not
`/qa-fix`'s? Run the **Owner-decision halt** (below) on every 5a entry that both arms above send to 5b.

> **5b is entered on an open finding, never on the verdict token.** The token says how worried QA
> is; the queue says whether there is anything to fix; and `/qa-fix` consumes the queue. A router
> that keys on the token sends a reservation to a fix loop, which then halts on "nothing to fix" —
> the same substitution `develop-next`'s merge gate made in the other direction (task.113). `FAIL`
> is the one token that always routes to 5b: gate rules 1 and 3 produce it only from a HIGH entry or
> a failing NFR, so a `FAIL` gate is a fix queue by definition — and a `FAIL` whose `top_issues[]` is
> empty names its failure in the QA report's NFR section, which the findings ingester also reads.

**On any gate that reaches 5c**, commit this cycle's gate `.yml` and QA report `.md` and push once
before invoking `/review-pr` — there is no `fix(...)` commit on this path to carry them, and 5c reads
the artifact trail off the branch. The block (`push-policy.sh --site qa-pre-5c`) is under **Where the gate and QA report get committed** in 5b.

**That commit is conditional on the QA skill's read-back** (Step 12b, `qa-read-back.js`, exit 0).
If you re-run the read-back here, run it in the same fenced block as the commit, with its output in a
file, so a HALT stops the commit rather than scrolling past it:

```bash
RB_LOG=".claude/state/qa-read-back-${QA_CYCLE}.log"
# openPr: late with no PR: the base is the run's own (Q2), never guessed.
if jq -e '.open_pr == "late" and ((.pr_url // "") == "")' .claude/state/develop-pipeline.lock >/dev/null 2>&1; then
  TARGET="{Q2_answer}"
else
  TARGET=$(cat .claude/state/qa-pr-none-base 2>/dev/null || gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo develop)
fi
command node .agents/skills/{qa-task|qa-story}/references/qa-read-back.js --doc "{work item file}" \
  --target "$TARGET" > "$RB_LOG" 2>&1 || { cat "$RB_LOG"; exit 1; }
git commit -m "{the path-1 message}"
```

Never pipe a gating check into `tail` or `head`: the exit status becomes `tail`'s, and a truncated
HALT cannot be diagnosed after the fact (obs #260 — task.177 committed over a read-back HALT whose
problem line `tail -1` had dropped).

> **A clean gate no longer exits the loop on its own.** It hands to **5c**, which runs
> `/review-pr` over the open PR (or, with `NO_PR=yes`, the local range) and is the only thing that can exit to Step 7. The
> `ready-for-merge` stage moved there with it: signalling merge-readiness the moment the gate
> read PASS advertised a card as mergeable while the run could still loop back into `/qa-fix`.

Log the result in the QA Iteration History section:

```
### QA Cycle {N} — {YYYY-MM-DD}
**Gate Result**: {PASS / CONCERNS / FAIL / WAIVED}
**Issues Found**: {count and brief descriptions, or "none"}
**HIGH findings**: {HIGH_N}
**MEDIUM findings**: {MEDIUM_N}
**Traceability**: {mapped / skipped ({reason})}
**PR Review**: {pending — 5c not yet run / APPROVE / CONCERNS / REQUEST CHANGES / review failed / not reached — gate did not exit the loop}
**Loop exit**: {n/a — this exit not taken / the `describeLoopRoute()` message verbatim / residual accepted by {approver} on {date} (accept-qa-residual)}
**Action**: {Proceeding to 5c (PR conformance review) / Running qa-fix (cycle N of {QA_MAX_CYCLES}) / Escalating — loop not converging / Escalating — loop limit reached / Halting — owner decision required / Halting — design decision required}
```

An entry back-filled on resume for a cycle the operator ran outside the loop carries `**Origin**:
run outside the loop (operator)` directly under the heading (resume contract, **Re-entry after a QA
loop escalation**); it does not appear on an ordinary cycle. Reports written before task.244 may
carry a `**Half-cycle**` row; readers accept it.

The `**HIGH findings**` line is not decoration: it is the persisted sequence the **Convergence
check** below compares across cycles, and the only place a resumed run can read the earlier counts
back from. Write it on every cycle, including one that found none (`0`). `**MEDIUM findings**` is
the engine's count (`countRaised()`, Convergence check step 2), written every cycle, `0` included.

`**Traceability**` records what the pre-step above did, and it is written on **every** cycle of a
report carrying `**Report format**: 2`, whatever the mode: `mapped` when the mapper's matrix was
written, otherwise `skipped (reason)` — `skipped (lite mode)`, `skipped (no Acceptance Criteria
section)`, `skipped (two or fewer ACs)`, `skipped (no Success Criteria table)`, `skipped (mapper
failed)`, or `skipped (run outside the loop)` for an entry a script or a resume back-fills. On cycle
2 and later the mapper is not re-run; write `mapped` only when this cycle's pre-step produced a matrix,
else `skipped (not re-run — cycle {N})`. `report-lint.js` reports `traceability-missing` and
`traceability-reason-missing` on a marked report (task.277, obs #124): on task.242 cycles 1 to 5 ran
without the mapper while both dispatch conditions held, and nothing in the report said so.

`**PR Review**` follows the same rule for the same reason, but note **who writes it and when**: 5a
writes the row when it writes the entry, and at that moment no 5c verdict exists. On any gate that
routes to 5c (any of §5c's four routes) 5a writes `pending — 5c not yet run`, and **5c overwrites it** with its verdict. A cycle whose gate never
reached 5c keeps `not reached — gate did not exit the loop`. It is never omitted. An omitted row is
indistinguishable from a review that was skipped, and on resume the two must not be confused.

`**Loop exit**` is the record of the **route classifier**'s exits — the Diminishing-returns exit
(route 2) and the Cosmetic-residue exit (route 2b) —
and it exists for one reader: whoever opens this history six months from now and has to tell a
clean early exit from a stall. On every cycle that took none of them it reads `n/a — this exit not
taken`, which is a claim rather than a gap. On the cycle that did, write `describeLoopRoute(r)`
**verbatim** (for route 2 that is the `describeDiminishingReturns()` text, unchanged) — the message
is a function precisely so that what lands here is assertable rather than composed afresh each time.

> **The default says "this exit not taken", not "loop continued".** Those are different claims, and
> the second is false on the cycle where a clean `PASS` gate hands to 5c and 5c returns APPROVE: the
> loop did not continue there, it exited by the ordinary route. A row whose whole purpose is letting a
> reader distinguish two exits must not itself assert something untrue about one of them.

**The QA skill posts the per-cycle gate comment, and the loop makes sure it did.** `qa-task` /
`qa-story` Step 13b post it under stage `qa-gate-{N}`, suffixed with the cycle they derive from the
gate filename. A skipped post is otherwise invisible (obs #200: cycle 2's comment was noticed in
cycle 3). So, **as soon as 5a has read gate `N`**, run the block below. It makes the same call under
the same stage, and the engine reads its own marker: `already` is the expected answer and posts
nothing. This is not task.121's race between two writers for one marker, because this call runs
after the QA skill has returned. `qa-cycle` stays in the engine for `develop-bug`'s verify loop, which
never runs `qa-task` / `qa-story`.

Substitute the work item's directory and the run's own tracker issue and PR into its first lines. With `NO_PR=yes`, substitute an empty PR number and URL.

```bash
DOC_DIR="{doc-directory}"
TRACKER_ISSUE="{tracker-issue}"           # empty when the run has none
PR_NUMBER="{pr-number}"
PR_URL="{pr-url}"
case "$DOC_DIR$TRACKER_ISSUE$PR_NUMBER$PR_URL" in
  *'{'*) echo "gate comment: could not look (inputs not substituted) — Decisions Log"; TRACKER_ISSUE="" ;;
esac
if [ -n "$TRACKER_ISSUE" ]; then
  # The cycle and the gate come from the one helper the QA skill uses, so the stage key matches.
  QA_CYCLE=$(bash .agents/skills/{develop-story|develop-task}/references/qa-cycle.sh "$DOC_DIR") || QA_CYCLE=""
  THIS_GATE=""
  if [ -n "$QA_CYCLE" ]; then
    THIS_GATE=$(bash .agents/skills/{develop-story|develop-task}/references/qa-cycle.sh "$DOC_DIR" --path gate) || THIS_GATE=""
  fi
  OPEN_COUNT=""
  if [ -n "$THIS_GATE" ]; then
    OPEN_COUNT=$(command node .agents/skills/{develop-story|develop-task}/references/gate-open-count.js "$THIS_GATE") || OPEN_COUNT=""
  fi
  if [ -z "$OPEN_COUNT" ]; then
    echo "gate comment: could not look (no readable gate) — Decisions Log"
  else
    GATE_TOKEN=$(sed -n 's/^gate:[[:space:]]*\([A-Z]*\).*/\1/p' "$THIS_GATE" | head -1)
    SCORE=$(sed -n 's/^quality_score:[[:space:]]*\([0-9]*\).*/\1/p' "$THIS_GATE" | head -1)
    BLOCKING_COUNT=$(grep -c '^ *severity: high' "$THIS_GATE" || true)
    mkdir -p .claude/state
    if [ -n "$PR_NUMBER" ]; then PR_LINE="PR #$PR_NUMBER: $PR_URL"; else PR_LINE="no PR yet"; fi
    printf 'QA %s (%s/100) — %s\n' "$GATE_TOKEN" "$SCORE" "$PR_LINE" \
      > .claude/state/qa-gate-ensure-body.md
    REASON=$(command node .agents/skills/{develop-story|develop-task}/references/tracker-comment.js \
      --issue "$TRACKER_ISSUE" --body-file .claude/state/qa-gate-ensure-body.md \
      --stage "qa-gate-${QA_CYCLE}" \
      --slot verdict="$GATE_TOKEN" --slot blocking_count="${BLOCKING_COUNT:-0}" \
      --slot open_count="$OPEN_COUNT" --json | jq -r '.reason // empty')
    case "$REASON" in
      already) echo "gate comment: qa-gate-$QA_CYCLE is on the issue" ;;
      posted) echo "gate comment: qa-gate-$QA_CYCLE was MISSING, posted by the loop — Issues Log" ;;
      *) echo "gate comment: ${REASON:-no answer} for qa-gate-$QA_CYCLE — Decisions Log" ;;
    esac
    rm -f .claude/state/qa-gate-ensure-body.md
  fi
fi
```

Log what the line says: `posted` in the Issues Log (`QA Cycle {N}: the qa-gate-{N} comment was
missing; posted by the loop`), any other answer but `already` in the Decisions Log. **This never
blocks a cycle.**

**Remaining Work Status block (required, per cycle).** Before re-invoking the QA skill for the next cycle, emit the block with the position line `Steps 5–6/8 — QA LOOP ⏳ in progress, cycle {N}/5`. On the cycle that exits the loop, the block is emitted as part of the Step 7 transition instead, in the form 5c specifies (`Steps 5–6/8 — QA LOOP ✅ complete ({N} cycles, {gate}, PR review {verdict})`). Format: [`references/develop-pipeline-remaining-work-banner.md`](develop-pipeline-remaining-work-banner.md).

A cycle that reaches 5c emits **two further blocks**, both instructed in 5c below: one immediately
before `/review-pr`, and one on the REQUEST CHANGES arm before re-entering 5b. Ownership of the
Steps 5–6 progress blocks is therefore: this paragraph owns the per-cycle one, **5c owns those
two**, and the Step 7 transition owns the exit one. The banner's **HALT** row is additional to all
of them and fires wherever these steps halt — 5c's `review failed` arm, 5b's step-0 no-change HALT,
and Loop Escalation included. Do not read the progress blocks as an exhaustive list of the blocks
Steps 5–6 emit.

### Convergence check (shared) — the QA loop's stall guard

Perform this check **after the cycle's gate file has been written and read (5a), before entering
5b**. A gate that hands to 5c (any arm of the accepting-route set above, §5c routes 1 and 3 — routes 2 and 2b are decided *after* it) skips it — the gate is accept-eligible, so there is
nothing for a stall guard to act on. (Note this is *not* because the HIGH count is zero: a `WAIVED`
gate carries its HIGH `top_issues[]` with `waiver.active: true`, so that cycle's
`**HIGH findings**` line is still a real, usually non-zero, count.)

> **A `REQUEST CHANGES` re-entry into 5b is deliberately not convergence-checked.** The guard measures
> whether the *gate's* HIGH count is still falling, and a review-driven cycle produces no gate reading
> to compare. The 5-cycle limit is what bounds that path — which is why 5c consumes cycles from the
> shared budget rather than running outside it. There is no separate cycle entry to write: because 5c
> defers the increment to 5b step 7, the review-driven fix rides **inside cycle N**, whose
> `### QA Cycle {N}` entry already carries the real `**HIGH findings**` count from that cycle's gate.
> Leave it as written — do not overwrite a real reading with `n/a`.

The Step 3 develop loop halts when it stops making progress (`develop-pipeline-resume-contract.md`
→ **Develop Loop — Stall Semantics and MAX_ITER Bound**). This is the same guard for the QA loop,
and it reads the same way on purpose: define progress, and halt when a cycle produces none. Without
it the QA loop always runs its full five cycles. One observed task produced HIGH counts of
`7, 7, 7, 7, 4` across five gates — four consecutive cycles that reduced nothing — and nothing in
the pipeline noticed.

1. **Count the HIGH findings the latest gate raised.** Count every entry in `top_issues[]` whose
   `severity` is `high`. Call it `HIGH_N`.

   ```bash
   HIGH_N=$(awk '
     /^top_issues:/         { ti=1; next }
     ti && /^[^[:space:]#]/ { ti=0 }
     !ti                    { next }
     { ind = match($0, /[^ ]/) - 1 }
     /^[[:space:]]*-[[:space:]]/ {
       if (!seen) { base = ind; seen = 1 }        # first entry sets the entry indent
       if (ind == base) { n += hi; hi = 0 }       # a dash at that indent starts a new entry
     }
     seen && (ind == base + 2 || ind == base) && /severity:[[:space:]]*["'"'"']?high/ { hi = 1 }
     END { n += hi; print n+0 }
   ' "$LATEST_GATE")
   ```

   **Count what the gate raised, not what is still open — do not exclude `status: closed`.** The
   QA skills update a gate *in place* after its cycle's fixes land, stamping `status: closed` and
   `fixed_date` on each resolved entry. Every mature gate therefore has most of its HIGH entries
   closed, and a counter that skips them reads `0` on all of them, compares `0 >= 0 >= 0`, and
   trips on cycle 3 of every run — or, read the other way, measures nothing at all. Verified
   against five real gates: the raised counts are `7, 7, 7, 7, 4` while the closed-excluded counts
   are `7, 0, 0, 0, 0`. `HIGH_N` is the review's verdict at the moment it was written, which is the
   only reading that makes the sequence comparable across cycles.

   **Both indent rules are load-bearing, and each closes a way the simpler versions were fooled.**
   Gate entries carry multi-line `finding: >-` block scalars, so (a) a wrapped line beginning with
   `- ` splits one entry into two unless entry boundaries are pinned to the *first* entry's indent,
   and (b) a `severity: high` written inside that prose is counted as a finding unless `severity:`
   is required at the entry's own key indent (`base + 2`, or `base` for the inline
   `- {severity: high}` form). Scoping to the `top_issues:` block additionally keeps a top-level or
   sibling key from inflating the count. The pattern deliberately carries **no `\b` word
   boundary** — that is a GNU extension, and the one-true-`awk` shipped on macOS silently matches
   nothing with it, which would report every gate as `HIGH_N=0` and disarm this guard without ever
   failing. Verified under both `bash` and `zsh` against the five real gate files of the observed
   task (`7, 7, 7, 7, 4`) and against a fixture carrying every decoy above.

2. **Keep the sequence across cycles.** Record `HIGH_N` in this cycle's QA Iteration History entry
   as `**HIGH findings**: {HIGH_N}` — that entry is what a resume reads the earlier counts back
   out of, and what the escalation entry tabulates. Record `MEDIUM_N` beside it as
   `**MEDIUM findings**: {MEDIUM_N}`, from the engine rather than a second awk:

   ```bash
   MEDIUM_N=$(command node -e '
     const { countRaised } = require("./.agents/skills/{develop-story|develop-task}/references/qa-diminishing-returns.js");
     const c = countRaised(require("fs").readFileSync(process.argv[1], "utf8"));
     console.log(c === null ? 0 : c.medium);
   ' "$LATEST_GATE")
   ```

   `countRaised` applies the awk's own rules — count what the gate *raised*, `status: closed`
   included, entry boundaries at the first entry's indent, `severity:` at the entry's key indent —
   and deliberately does not count HIGH: the HIGH count stays the awk's (engine property 2), so the
   two guards can never disagree about it.

3. **Take readings only from cycles `>= convergence_from_cycle`** — the lock field
   (`jq -r '.convergence_from_cycle // 1' .claude/state/develop-pipeline.lock`; absent → `1`, every
   reading counts). The `1` is for a lock **without the field**, never for a missing or unreadable
   lock. When the jq fails, **HALT** with its stderr and do not run the trip. A missing lock is put
   back by the resume contract's **Restore the lock (both resume paths)**, which says who restores
   it; that step does not repair a lock that is present but does not parse. Defaulting to `1` would
   reopen the window over the pre-grant readings and trip on the first post-grant gate.

   A grant restarts the three-reading rule, so "k more cycles" delivers k cycles unless the guard
   re-arms first. It re-arms once three post-grant readings exist. From the third granted cycle on,
   any three consecutive post-grant readings that meet the condition below (HIGH present and not
   falling) escalate again at the 5a of the cycle that gives the third of those readings, and the
   granted cycles after it do not run (task.239, obs #72; the table below has both shapes).
   **Within that window, from its third reading onward, if `HIGH_N > 0` AND `HIGH_{N-2} > 0` AND `HIGH_N >= HIGH_{N-1}` AND
   `HIGH_{N-1} >= HIGH_{N-2}` — i.e. HIGH findings were present at all three readings and the
   count has failed to strictly decrease across two consecutive cycles — the loop is not
   converging. Stop and escalate.** Do not run 5b. Go to **Loop Escalation** below and use the
   *QA Loop Not Converging* variant.

   **`HIGH_N > 0` is a precondition, not a refinement.** The check exists to catch a loop that
   *fails to reduce* HIGH findings; a sequence with none has nothing to reduce. Without the
   precondition the formula reads a flat `0, 0, 0` as `0 >= 0 AND 0 >= 0` — true — and escalates a
   loop whose remaining findings are all medium or low, which is a loop that is *working*. That is
   exactly the sequence task.110 produced at cycle 3 (obs #71, #77), and the prose two paragraphs
   up already excluded it; the formula did not. State the precondition in the check itself so a
   reader implementing the formula cannot drop it.

   **`HIGH_{N-2} > 0` is the same precondition, two readings back.** "Remain and stop falling"
   needs a HIGH at every reading. A HIGH first raised at cycle N — `0, 0, 1` — has had no cycle to
   be reduced: it is a defect in the last fix, not a loop that stopped working, and it routes to 5b
   like any open queue (obs #227; task.140 escalated on exactly this sequence).

   Cycles 1 and 2 never trip it (nor the first two cycles after a grant): the rule needs three
   readings to see a flat line, and a single flat cycle is normal.

   Worked examples — the second is the one the rule must **not** match:

   | Sequence (oldest → newest) | Trips? | Why |
   |---|---|---|
   | `7, 7, 7` | yes, at cycle 3 | `7 > 0`, `7 >= 7`, `7 >= 7` — two flat cycles with HIGH findings remaining |
   | `0, 0, 0` | **no** | `HIGH_N = 0`: nothing to reduce; the loop routes on the open queue (medium/low) instead |
   | `3, 0, 0` | no | `HIGH_N = 0` |
   | `2, 2, 1` | no | `1 >= 2` is false — the count fell |
   | `0, 0, 1` | **no** | `HIGH_{N-2} = 0`: a first-time HIGH has had no cycle to be reduced; route to 5b |
   | `0, 1, 1` | no, not yet | `HIGH_{N-2} = 0`; if the next gate reads `1` again, `1, 1, 1` trips |

   On the observed `7, 7, 7, 7, 4` sequence this trips at the end of cycle 3 — `7 >= 7` and
   `7 >= 7` — cutting three futile cycles.

   With a grant, the window decides which readings are the three. `|` marks the grant boundary:

   | Sequence (cycles, oldest → newest) | `convergence_from_cycle` | Trips? | Why |
   |---|---|---|---|
   | `1, 1, 1 \| 1` (cycles 1–4) | 4 | **no**, at cycle 4 | one post-grant reading; the task.215 case, where a grant of 2 escalated after one fix (obs #72) |
   | `1, 1, 1 \| 1, 1, 1` (cycles 1–6) | 4 | yes, at cycle 6 | three post-grant readings, flat: a person decides again |
   | `1, 1, 1 \| 1, 2, 3` (cycles 1–6) | 4 | yes, at cycle 6 | rising is not falling: HIGH present and not falling trips, not only a flat count |
   | `1, 1, 1 \| 3, 2, 2, 2` (cycles 1–7) | 4 | yes, at cycle 7 | the first post-grant trio falls; the trio ending at cycle 7 does not, so the trip comes at the fourth granted cycle |
   | `7, 7, 7` (cycles 1–3) | absent | yes, at cycle 3 | a lock written before task.239 reads `1`: unchanged |

   The window governs this trip only. The route classifier below (`classifyLoopRoute`) still reads
   the whole sequence, pre-grant readings included. Routes 2 and 2b end a loop that has finished, so
   there a pre-grant reading can only let a granted run exit sooner.

**Escalate; do not silently accept.** The remaining HIGH findings are not noise to be dropped
because the loop got tired of them. On the observed task a genuine defect in the *shipped* artifact
surfaced only at cycle 5, and it had been present in the original commit; any rule that quietly
exits early loses it. Escalation hands the residual to a person **together with the evidence that
the loop had stopped working**, which is the project's Fail Loudly rule and the entire point of
this check. A convergence stall is never a reason to write a PASS, to waive, or to proceed to
Step 7.

### Diminishing-returns exit (shared) — the QA loop's clean early exit

Perform this check **after** the Convergence check above, in the same place: the cycle's gate has
been written and read (5a), and 5b has not been entered. It runs **only when the Convergence check
did not trip**, and only from **cycle 3 onward**.

The two guards answer opposite questions and must never both claim the same run:

| | Convergence check (above) | Diminishing-returns exit (here) |
| :-- | :--- | :--- |
| Fires when | HIGH findings **remain and stop falling** | HIGH findings are **gone**, and the residue is machinery |
| Outcome | **Escalate** — the loop stopped working | **Exit cleanly** — the loop finished working |
| Because | a real blocker is unfixed | nothing is blocked; further cycles refine the pins |

Escalating a run with zero HIGH would misreport finished work as stalled, and the Fail Loudly rule
cuts the other way here: what is loud is the *record*, not the halt.

**The conditions.** Ask the engine; do not evaluate them by eye. This one call is the **route
classifier** for the whole post-Convergence moment: it evaluates the Diminishing-returns exit
(route 2) first and the Cosmetic-residue exit (route 2b, next section) second, and returns **one**
route, so the two exits cannot be asked in different orders by different readers. Its inputs are
bound as follows — an orchestrator that cannot resolve one of them has not met the precondition for
running the check at all, and should continue into 5b rather than guess:

| Variable | Where it comes from |
| :--- | :--- |
| `$CYCLE` | the QA cycle counter from **Loop Setup** — the cycle whose gate was just written |
| `$HIGH_SEQUENCE_JSON` | the `**HIGH findings**` rows of the `### QA Cycle {N}` entries in QA Iteration History, oldest first, as a JSON array. This is the Convergence check's own recorded sequence; do **not** recount it from the gates |
| `$LATEST_GATE` | the gate path resolved in **Loop Setup** (`…gate.{N}.{name}.yml`, highest `{N}`) |
| `$TEST_ARTIFACT_GLOBS_JSON` | **Bound by the block itself**, never by hand: its first line runs `qa-test-globs.js`, the one reader of `qa.testArtifactGlobs` (task 323). It prints the JSON array (**absent ⇒ `[]`**, which matches nothing and is why an unconfigured project never takes this exit), or exits 2 with the reason on stderr for a value it cannot read — an inline `[..]` list, a scalar, an entry that is not a string. On exit 2 the classifier does not run, `ROUTE` is `continue`, and the loop goes on into 5b, by the rule above; write the stderr reason in the Decisions Log |

```bash
# The globs, by their one reader (task 323): bound in THIS block, because each block is its own shell.
ROUTE=continue
if TEST_ARTIFACT_GLOBS_JSON=$(command node .agents/skills/{develop-story|develop-task}/references/qa-test-globs.js); then
  ROUTE_JSON=$(command node -e '
    const fs = require("fs");
    const { classifyLoopRoute, describeLoopRoute } =
      require("./.agents/skills/{develop-story|develop-task}/references/qa-diminishing-returns.js");
    const r = classifyLoopRoute({
      cycle:              Number(process.argv[1]),
      highCounts:         JSON.parse(process.argv[2]),
      latestGateContent:  fs.readFileSync(process.argv[3], "utf8"),
      testArtifactGlobs:  JSON.parse(process.argv[4]),
    });
    console.log(JSON.stringify({ ...r, message: describeLoopRoute(r) }));
  ' "$CYCLE" "$HIGH_SEQUENCE_JSON" "$LATEST_GATE" "$TEST_ARTIFACT_GLOBS_JSON")
  ROUTE=$(printf '%s' "$ROUTE_JSON" | jq -r '.route')
else
  echo "⚠️ qa.testArtifactGlobs could not be read (reason above) — the route check did not run; continue into 5b and log the reason" >&2
fi
echo "ROUTE=$ROUTE"
```

Engine source: `references/qa-diminishing-returns.js` (bundled into each skill as
`references/qa-diminishing-returns.js`). It is a **library, not a CLI** — deliberately, on the same
reasoning as `review-report-freshness.js`: its only callers are this gate and Loop Escalation, and a
CLI would be a second interface to keep honest. `classifyDiminishingReturns` is still exported and
still the predicate for route 2; `classifyLoopRoute` wraps it. Its fixture table —
`qa-loop-route.test.mjs`, beside the engine's own suite under `tests/` — is the spec these sections are written from.

It returns `{route, reason, detail, findings, …}` with
`route ∈ {diminishing-returns, cosmetic-residue, continue}`. **Only an exit
route exits.** `continue` continues into 5b exactly as today; its `reason` names which condition
stopped each exit, and is what to write in the Issues Log if the loop later escalates.

What it evaluates, stated so the JSON's `reason` values are readable:

1. `HIGH_N == 0` **and** `HIGH_{N-1} == 0` — two consecutive gates with no blocker. **`HIGH_N` is
   the number the Convergence check already computed**, passed in from this cycle's and the previous
   cycle's `**HIGH findings**` lines in QA Iteration History. It is not recounted here: a second
   implementation of one count drifts silently, and the two guards would then disagree about the same
   run while each looked right alone. One quiet cycle is normal and is not enough.
2. **Every** `top_issues[]` entry in the latest gate names a `file:` that matches
   `qa.testArtifactGlobs`. A finding with **no** `file:`, or one the globs do not match, **fails**
   the condition — the exit is opt-in on positive evidence, never on absence. This is the same
   `file:` the third-strike rule already depends on.
3. No positive signal that product behaviour is implicated: every `nfr_validation.*.status` reads
   `PASS`, and no entry declares `category: bug` against a non-machinery path. Condition 3 reads a
   **different part of the gate** from condition 2, and that independence is the point — it is what
   catches a product defect filed against the test that found it.

> **Condition 3 and the `category:` field.** No gate in this corpus carries `category:` — real
> entries carry `id`, `severity`, `file`, `finding`, `suggested_action`, `suggested_owner`, `status`.
> A rule requiring a field nothing emits would be unreachable, which is not conservative but dead,
> and indistinguishable from broken. So `nfr_validation` carries condition 3 today and `category:` is
> honoured as an optional refinement for the day a QA skill starts emitting it.
>
> Note the asymmetry with condition 2, which is deliberate: condition 2 wants positive evidence that
> every finding **is** machinery, so absence fails it; condition 3 asks whether any finding **is** a
> product defect, so only positive evidence fails it. Demanding proof of a negative there would make
> every gate fail, which is the dead rule again.

**A gate with no findings at all does not take this exit.** Condition 2 is vacuously true of an empty
`top_issues[]`, and a rule that fires on vacuous truth fires hardest exactly when its reader is
broken. A clean gate is a clean gate: it leaves through 5c on the ordinary `PASS` path.

**`qa.testArtifactGlobs` defaults to `[]`**, which matches nothing, so a consumer who has not
configured it keeps today's behaviour exactly. That is the fail-safe direction expressed as the
default rather than as an opt-out. See [`configuration.md`](https://github.com/Gamaroff/agent-skills/blob/develop/docs/reference/configuration.md).

#### Where the Deferred Work record goes

Routes 2 and 2b both record the ids they carried on the work item. This is the one statement of
where that record lives; both *On exit* lists point here and do not restate it (task 171).

- **The heading is `## Deferred Work`, an H2.** It is never placed inside `## QA Testing Results`.
  An H2 ends that section's span, so no QA Step 12 write can reach the record. A bold
  `**Deferred Work**` label or a `### Deferred Work` written into the QA section is inside the span
  a replace removes (task.155 REL-030).
- **Absent → create it** immediately before the change-log block: before a `## Change Log` heading
  that sits directly above `<!-- change-log-start -->`, else before the marker itself — never between
  the markers, where every later append would carry it inside the log (obs #91). With no change log, create it before
  `## Progress Tracking` (task) or `## Dev Agent Record` (story); with neither, at the end of the
  document.
- **Present → append** the new ids as list items under the existing section. Never open a second one.
- **A legacy `### Deferred Work` already inside the QA section stays where it is.** The QA engine
  carries it through every replace. New ids go to the H2.

The record, as the first exit writes it:

```markdown
## Deferred Work

- **REL-7** (LOW) — carried to gate 3 `recommendations.future` (route 2b, cycle 3): a residual shape
```

#### On exit

1. **Overwrite the cycle entry's routing rows first**: `**Action**: Proceeding to 5c (PR conformance
   review)` and `**PR Review**: pending — 5c not yet run`. The entry was opened before the guards ran
   and may still carry the 5b values; the resume contract and the PR conformance review both decide
   "did this gate reach 5c?" from this row, so leaving it unwritten sends a route-2 run back to 5a on
   resume and files a trail defect at 5c.
2. **Do not run 5b.**
3. **Hand to 5c**, exactly as a `PASS` gate does. Since 5c became the loop's exit gate the only route
   to Step 7 is 5c returning `APPROVE` or `CONCERNS` (a `CONCERNS` without an open coverage
   finding), and this must not become the one path that
   reaches Step 7 without a PR conformance review — that would make it a *weaker* exit than a clean
   gate takes, on a run that by construction has stopped finding blockers.
4. **Carry the residue, by id, and close it in `top_issues[]`** — `ROUTE_JSON`'s `residueIds` names
   the open entries in gate order. Copy each to the gate's `recommendations.future` with its finding
   text and `suggested_action`, plus `carried_from: top_issues (route 2, cycle {N})`. Then stamp the
   `top_issues[]` entry `status: closed` with
   `resolution: carried to recommendations.future (route 2)`, which is route 2b's own stamp, and
   record the same ids on the work item (see **Where the Deferred Work record goes**). Commit the gate and QA report before 5c (path 1), because the gate was just edited.

   > **Why the entries are closed, not left open.** `/develop-next` and `/develop-batch` merge only
   > a gate with no open entry (Step 3's matrix), and `/finalise` accepts before they run. An exit that
   > leaves its residue `open` hands an accepted task to a merge gate that must refuse it. task.153
   > was accepted with route 2's one LOW still open and halted at merge (obs #215). The stamp keeps what
   > QA raised visible, and `resolution:` tells a carried entry from a fixed one.
5. Write `describeDiminishingReturns(r)` verbatim into this cycle's `### QA Cycle {N}` entry, on its
   own `**Loop exit**` row. A reader six months later must be able to tell this exit from a stall,
   and the message is a function rather than a sentence composed here precisely so it is assertable.

> **This is not a licence to stop at the first quiet cycle.** It needs two consecutive zero-HIGH
> gates **and** a residue that is entirely machinery **and** two full adversarial passes behind it.
> The run it was derived from spent cycles 3 and 4 examining the repairs to cycle 2's repairs, and
> reached this conclusion by hand at cycle 4; the rule reaches it at cycle 3.

### Cosmetic-residue exit (shared) — route 2b, the loop's exit for a PASS gate that carries only nits

Evaluated by the **same** `classifyLoopRoute` call as the Diminishing-returns exit, after it and only
when it declined. It fires on the **"Any other gate — read by its queue"** arm of the Outcome
branching — the arm a `PASS` gate with open LOW entries lands on — and nowhere else.

**Why it exists.** Gate rule 5 lets LOW findings ride on a passing verdict, and the Outcome branching
routes on the open queue rather than the token, so a `PASS` + open-LOW gate went to 5b like any
other. task.110 ran cycles 12 and 13 — a full `/qa-fix`, commit, push, CI round and a fresh gate —
to close two nits that a reviewer would have waved through (obs #100). The loop was not wrong, it
was expensive, and the expense bought nothing 5c would not have seen anyway.

**The conditions**, as the fixture table states them (`qa-loop-route.test.mjs`, "route 2b" rows):

1. The gate token reads **`PASS` — and only `PASS`, stated as an exclusion.** A `CONCERNS` gate
   whose queue is all LOW does **not** take this exit: a `CONCERNS` token is a *reservation* QA
   raised about the work, and 5c must see it raised, not carried. It goes to 5b as today.
2. **Every open entry** in `top_issues[]` reads `severity: low` (open = `status:` absent or
   `open`). An open MEDIUM beside the LOWs is not cosmetic. A queue whose entries are all closed is
   route 1's clean gate and never reaches the classifier; the rule is stated so it cannot fire on an
   empty open set.
3. `HIGH_N == 0` **and** `HIGH_{N-1} == 0` — the same two-quiet-gates floor route 2 uses, read from
   the same recorded sequence. So it fires from **cycle 2** onward: unlike route 2 it needs no third
   adversarial pass, because a PASS gate is QA's own statement that nothing is blocked.

#### On exit

1. **Overwrite the cycle entry's routing rows first**: `**Action**: Proceeding to 5c (PR conformance
   review)` and `**PR Review**: pending — 5c not yet run` — the same post-guard write route 2 makes,
   for the same reason.
2. **Do not run 5b.**
3. **Move the open LOWs to the gate's `recommendations.future`, by id** — `ROUTE_JSON`'s `lowIds`
   names them in gate order. Each entry keeps its finding text and `suggested_action`, and gains
   `carried_from: top_issues (route 2b, cycle {N})`. The `top_issues[]` entries themselves are stamped
   `status: closed` with `resolution: carried to recommendations.future (route 2b)`, so the gate
   still records what QA raised and a later reader can tell a carried LOW from a fixed one. Record the
   same ids on the work item (see **Where the Deferred Work record goes**).
4. **Hand to 5c**, exactly as a `PASS` gate with no open entry does. Commit the gate and QA report
   first (5b's **Where the gate and QA report get committed**, path 1) — the gate was just edited.
5. Write `describeLoopRoute(r)` verbatim on this cycle's `**Loop exit**` row. The message begins
   `Cosmetic-residue exit taken —` and names the ids it carried.

> **Route 2b is PASS-only, and route 2 is what handles a `CONCERNS` residue.** The two exits are
> deliberately not one rule with a looser token check: route 2 demands positive evidence that every
> finding is machinery, route 2b demands positive evidence that the verdict was PASS. Loosening
> either to "PASS or CONCERNS with only LOWs" is the mutation the fixture table's
> `concerns-low-only` row exists to catch.

### Owner-decision halt (shared) — before 5b, below the budget

Some gates ask for a decision, not a fix. This check halts for the owner instead of spending a cycle.
Run it when **all** of these hold: 5b is about to be entered **from 5a** (a 5c `REQUEST CHANGES`
re-entry skips it), the Convergence check and the route classifier both resolved to 5b, and
`N < QA_MAX_CYCLES` (at the budget the budget test governs, and the escalation entry names what is
pending). A halt consumes no cycle and changes no budget field.

| Trigger | Fires when | Resume re-enters at |
| :--- | :--- | :--- |
| **Owner-only queue** (obs #253) | every open `top_issues[]` entry reads `suggested_owner: po` or `sm`, and no NFR status is other than PASS | **5a**, so a gate reads the owner's change |
| **Design decision** (obs #206, #228) | from cycle 2, one file has a HIGH finding on gates `N-1` and `N`, and cycle `N-1`'s fix changed it | **5b** on gate `N`, with the owner's answer (**5a** after a waive that leaves nothing open) |

At cycle 3 or later, run the **Third-strike rule**'s comparison first: a file it prints is that
rule's, not this one's. Then run the block. Substitute each input into its first lines; a block run
with one left unsubstituted or empty HALTs rather than skip a check:

| Variable | Where it comes from |
| :--- | :--- |
| `$CYCLE` | the QA cycle counter from **Loop Setup** |
| `$GATE_N`, `$GATE_N1` | the paths of cycle `N`'s and cycle `N-1`'s gates (`$GATE_N1` empty at cycle 1) |
| `$WORK_ITEM` | `task.{id}`, or `story.{P}.{E}.{S}` |
| `$BASE` | the PR's base branch |
| `$REPORT` | the implementation report's path |
| `$THIRD_STRIKE` | the lines the third-strike comparison printed; empty below cycle 3 or when it printed none |

```bash
# Substitute every input: a fresh shell carries nothing over.
CYCLE="{cycle}"
GATE_N="{gate-N}"
GATE_N1="{gate-N-minus-1}"                # empty at cycle 1
WORK_ITEM="{work-item}"
BASE="{base-branch}"
REPORT="{implementation-report-path}"
THIRD_STRIKE="{third-strike-files}"       # empty when the comparison printed none
case "$CYCLE$GATE_N$GATE_N1$WORK_ITEM$BASE$REPORT$THIRD_STRIKE" in
  *'{'*) echo "HALT: substitute every input into the owner-decision block"; exit 1 ;;
esac
for v in "$CYCLE" "$GATE_N" "$WORK_ITEM" "$BASE" "$REPORT"; do
  [ -n "$v" ] || { echo "HALT: an input of the owner-decision check is empty"; exit 1; }
done
DECISION=none
SUBJECTS=""
OWNER_JSON=$(command node -e '
  const fs = require("fs");
  const { classifyOwnerOnly } =
    require("./.agents/skills/{develop-story|develop-task}/references/qa-diminishing-returns.js");
  let gate = null;
  try { gate = fs.readFileSync(process.argv[1], "utf8"); } catch {}
  console.log(JSON.stringify(classifyOwnerOnly(gate)));
' "$GATE_N") || OWNER_JSON='{"reason":"engine-did-not-run"}'
OWNER_REASON=$(printf '%s' "$OWNER_JSON" | jq -r '.reason')
case "$OWNER_REASON" in
  owner-only) DECISION=owner-decision ;;
  gate-unreadable|engine-did-not-run) echo "⚠️  owner check could not look ($OWNER_REASON)" >&2 ;;
esac

if [ "$DECISION" = none ] && [ "$CYCLE" -ge 2 ]; then
  # Cycle N-1's fix commits: this work item's own subject, on this branch only. The trailing
  # space-or-end keeps cycle 1 off cycle 10.
  # Not piped: a pipe hides git's status, and an unreadable history is not an empty one.
  LOGGED=$(git log --format= --name-only -E \
    --grep="^fix\($WORK_ITEM\): qa-fix cycle $((CYCLE-1))( |\$)" "origin/$BASE..HEAD") || LOGGED="?"
  FIXED=$(printf '%s\n' "$LOGGED" | sort -u)
  CHANGED=()
  while IFS= read -r f; do [ -n "$f" ] && CHANGED+=(--changed "$f"); done <<< "$FIXED"
  if [ "$LOGGED" = "?" ]; then
    echo "⚠️  design check could not look (git log failed for origin/$BASE..HEAD)" >&2
  elif [ "${#CHANGED[@]}" -eq 0 ]; then
    echo "⚠️  design check could not look (no cycle $((CYCLE-1)) fix commit on this branch: none ran, or it used another subject)" >&2
  elif RS=$(command node .agents/skills/{develop-story|develop-task}/references/repeat-subject.mjs \
      --current "$GATE_N" --previous "$GATE_N1" --severity high "${CHANGED[@]}"); then
    while IFS= read -r f; do
      [ -n "$f" ] || continue
      printf '%s\n' "$THIRD_STRIKE" | grep -qxF -- "$f" && continue
      # The owner has already answered for this file: no second halt.
      grep -qF -- "Design decision: $f " "$REPORT" && continue
      SUBJECTS="$SUBJECTS$f
"
    done <<< "$(printf '%s' "$RS" | jq -r '.subjects[]')"
    [ -n "$SUBJECTS" ] && DECISION=design-decision
  else
    echo "⚠️  design check could not look (repeat-subject failed) — no verdict this cycle" >&2
  fi
fi
echo "OWNER_DECISION=$DECISION"
printf '%s' "$SUBJECTS"
```

A check that could not look is logged in the Decisions Log as such, never as a quiet cycle, and the
loop continues to the budget test. `OWNER_DECISION=none` continues to 5b.

**On `owner-decision` or `design-decision`, halt, in this order:**

1. Overwrite the cycle entry's routing rows: `**Action**: Halting — owner decision required` (or
   `Halting — design decision required`) and `**PR Review**: not reached — gate did not exit the loop`.
2. For `design-decision`, first write this Issues Log entry, one for each subject the block printed:

   ```
   ### Design Decision Required — {YYYY-MM-DD}
   **Subject**: {file}
   **Mechanism**: {one line, from the two gates' finding: texts}
   **Edge cases**: gate {N-1}: {…}; gate {N}: {…}
   **Simpler alternative**: {named, e.g. "select the table by 1-based index, not by heading anchor"}
   **Recommended**: {replace | keep, with the reason; for a file this pipeline created: delete or replace}
   ```

3. Set the phase the resume re-enters at: `5a` for `owner-decision`, `5b` for `design-decision`.

   ```bash
   bash .agents/skills/{develop-story|develop-task}/references/set-qa-phase.sh {5a|5b}
   ```

4. **Commit, in one commit, everything this cycle wrote in the work item's directory** — gate `N`,
   QA report `N`, the document's QA section, bug reports — with the implementation report. A resume
   after `owner-decision` compares the tree with the commit that last wrote gate `N`, so a pipeline
   file left out, or committed after it, reads as the owner's change.
5. Run the orchestrator's one HALT block (Error Recovery Principles) with `halt_reason`
   `owner-decision` or `design-decision` and `halt_step` 5.
6. Print the message. For `owner-decision`: each open entry's id, file, `finding` and
   `suggested_action`, then "Make the change, commit it, and re-run the pipeline; it re-enters at 5a
   so a gate reads it." For `design-decision`: the Issues Log entry, then "Re-run the pipeline;
   Phase 0b asks keep, replace or waive."

### 5b. Run QA Fix (shared)

**File changes in the QA loop** (including edits to the implementation report) use the file-edit tool, one hunk per call; never an interpreter script, `sed -i`, or a heredoc carrying file content (`references/file-write-rules.md#the-rule`; the third slip was a `sed -i` on the report here, obs #123).

**Lock**: `bash .agents/skills/{develop-story|develop-task}/references/set-qa-phase.sh 5b` before anything else in this sub-step. `current_step` stays `5`.

#### Signal the `changes-requested` stage (when `TRACKER_ISSUE` is set)

Run on **entering** each fix cycle, before invoking `/qa-fix` — the gate has come back with issues and the card is going back for rework. Branch on `TRACKER`:

```bash
# TRACKER=jira
node .agents/skills/{develop-story|develop-task|develop-bug}/references/jira-stage.js \
  --issue {TRACKER_ISSUE} --stage changes-requested --json

# TRACKER=github
node .agents/skills/{develop-story|develop-task|develop-bug}/references/gh-stage.js \
  --issue {TRACKER_ISSUE} --stage changes-requested --json
```

> **This one fires per cycle — the opposite of the rule for `in-qa` a few sections above.** The distinction is not an oversight, so do not "correct" it to match: `in-qa` marks a phase the card enters **once**, and re-announcing it every cycle would tell a board reader nothing they cannot already see. `changes-requested` marks a state the card **re-enters**, once per gate that comes back with issues — a board that shows it on cycle 1 and then goes quiet through cycles 2–5 is actively telling the team something false.

`changes-requested` is **off by default** and, like `blocked`, is an **unranked side-state**: a consumer names it under `pipeline:` but usually not under `statuses:`. Being unranked is what lets a card re-enter it without the backward-move guard rejecting the second and subsequent moves. Its default candidates deliberately exclude "In Progress" — see the comment on `CHANGES_REQUESTED_CANDIDATES` in `jira-sync.js` for why naming a ranked development column here would make the guard fight itself.

Expect `reason: "stage-disabled"` until a project opts in, and `no-option` / `no-transition` on a board that has no such column. All are correct outcomes; the CLI exits 0 for each and the loop continues either way. Never let this call block a fix cycle.

Log in Decisions Log, once per cycle: "QA Cycle {N} — changes-requested: {landed status / disabled / skip reason}."

#### Invoke qa-fix

Invoke the `/qa-fix` skill with the path to the most recent **gate file** (the `.yml` file located using the sort command above). The gate file is the authoritative source of issues for qa-fix.

**On a re-entry after a Loop Escalation that the user resolved by choosing a recommended step**, pass
that step's text in the `/qa-fix` invocation as `Approved option: {text, verbatim}`. qa-fix builds
what the text says and checks its diff against it, clause by clause (qa-fix Step 2a, obs #208).
No prompt offers the recommended steps: the user names one in their own words, in reply to the halt
or with the resume request. Record that step's text verbatim in the Decisions Log then; this
re-entry reads it from there.

**A logged design decision goes with every entry into 5b**, the one that follows the halt and any
later one: an interrupted run re-enters by the ordinary row, and a later gate can name the file
again. Before invoking, run this and read what it prints:

```bash
REPORT="{implementation-report-path}"
case "$REPORT" in ''|*'{'*) echo "design decisions: could not look (report not substituted)"; exit 1 ;; esac
[ -r "$REPORT" ] || { echo "design decisions: could not look (no readable report)"; exit 1; }
grep -F -- 'Design decision: ' "$REPORT" || echo "design decisions: none"
```

For each printed line whose `{file}` an entry of gate `N` names, take the move **from that line**,
never from a recommendation, and the mechanism and alternative from that file's
`### Design Decision Required` entry in the Issues Log. Then add to the invocation:

- **keep** → `Approved option: keep and patch {file}` — the third-strike rule still binds.
- **replace** → `Approved option: replace {mechanism} with {alternative}. You may NOT patch {mechanism}.`
- **waive** → tell `/qa-fix` not to change the entry gate `N` marks `status: waived`. A later
  gate's finding on the same file is a new one and is fixed as usual.

**A qa-fix record is an H4 under its cycle's H3 — never a second H3 and never a suffix on the cycle's
heading (obs #92).** When this cycle's fix result goes into QA Iteration History, write it as
`#### qa-fix (5b)` directly under that cycle's `### QA Cycle {N} — {YYYY-MM-DD}` entry. On task.230
each qa-fix pass was logged as `### QA Cycle {N} — qa-fix (5b)`, and
`grep -cE '^### (QA|Verify) Cycle'` returned 7 for four cycles; it returned 4 once they were H4s.
Finalise's PR comment and the resume contract both count the H3 cycle headings, so the number of
`### QA Cycle` headings must equal the number of cycles run. `report-lint.js` reports a suffixed H3
(`qa-cycle-heading-suffix`, under `## QA Iteration History` of a report carrying the
`**Report format**: 2` marker in its header block, so a report written before it lints as before)
and a repeated N (`qa-cycle-duplicated`, on any report); it does not read the H4's text.

#### Third-strike rule — replace, do not patch again

> **A gate carries only its OWN cycle's findings.** This is a precondition of the rule below, not a
> style preference, and it is the one way to feed the detector a wrong answer.
>
> The detector reads the `file:` of every HIGH `top_issues[]` entry across the last three gates and
> **deliberately ignores `status: closed`** — see the comment in `high_files()` for why. That is
> correct *given* one gate per cycle carrying that cycle's findings. Copy a closed HIGH forward into
> the next gate "so the gate carries the history" and one real finding now looks like a file struck
> twice; a third cycle trips "replace, do not patch again" on a file with nothing wrong with it, in a
> loop that was converging cleanly.
>
> It is an easy mistake to make for good reasons — the phrasing above is the actual justification an
> agent wrote before doing it on task 83, and it took a later cycle to catch. Put the history where it
> belongs instead: `bug_resolution`, the QA report's Re-Review Context table, and the bug reports.
> Those are read by people; `top_issues[]` is read by this rule.

Before invoking `/qa-fix`, work out which files have been the subject of HIGH findings for three
consecutive cycles. Every `top_issues[]` entry carries a **`file:`** key (gate schema: `qa-task`
**Step 10: Create Quality Gate File**, `qa-story` **Output 2: Quality Gate File**), so this is
*read off the gates*, not judged:

```bash
# Subject files of the HIGH findings ONE gate raised, one path per line.
# Entry boundaries are the `- ` markers at the FIRST item's indent — deeper dashes belong to
# wrapped `finding: >-` text, not to a new entry. `status: closed` is deliberately ignored: a
# gate is updated in place after its own cycle's fixes, so filtering on it reads every mature
# gate as empty.
high_files() {
  awk '
    /^top_issues:/         { ti=1; next }
    ti && /^[^[:space:]#]/ { ti=0 }
    !ti                    { next }
    { ind = match($0, /[^ ]/) - 1 }
    /^[[:space:]]*-[[:space:]]/ {
      if (!seen) { base = ind; seen = 1 }
      if (ind == base) { if (hi && f != "") print f; hi = 0; f = "" }
    }
    seen && (ind == base + 2 || ind == base) && /severity:[[:space:]]*["'"'"']?high/ { hi=1 }
    seen && (ind == base + 2 || ind == base) && /file:[[:space:]]*[^[:space:]]/ {
      v=$0; sub(/^.*file:[[:space:]]*/, "", v); sub(/[},].*$/, "", v)
      gsub(/["'"'"'[:space:]]/, "", v); f=v
    }
    END { if (hi && f != "") print f }
  ' "$1" | sort -u
}
# Files on their third consecutive strike, given the last three gates oldest→newest:
comm -12 <(comm -12 <(high_files "$GATE_N2") <(high_files "$GATE_N1")) <(high_files "$GATE_N")
```

**If the same file is the subject of HIGH findings in three consecutive cycles, `/qa-fix` may not
patch it again.** The permitted moves are exactly three:

> **The strike is detected on the `file:`; the constraint applies to the mechanism.** The detector
> keys on `file:` because that is checkable (below). But what three consecutive HIGH findings share
> is almost never "this file" — it is one mechanism inside it: a hand-rolled parser, a regex over a
> format that has a real reader, a fallback that absorbs the case it was meant to reject. When
> passing the strike, **name the mechanism from the three `finding:` texts**, and say so in the
> prompt: *other* findings in the same file are fixed normally; only the struck mechanism may not
> be patched again. A fixer told only "you may not patch `foo.js`" has to decide alone whether a
> one-line fix to an unrelated function in `foo.js` is a fourth patch (obs #98).
>
> **The second strike is the owner's, not the fixer's.** A file that is HIGH on two consecutive
> gates, with the fix between them having changed it, halts for a design decision before 5b
> (**Owner-decision halt**, above). This rule is what binds when the owner answered keep, or when
> the loop is past that point. For a file this pipeline created (a test helper, a fixture parser, a
> scratch script) the halt's recommended answer is delete or replace: task.110 spent five cycles
> patching one such parser before replacing it (obs #105).

1. **Delete the artifact** — if what it was for is already covered, or was never worth its cost.
2. **Replace its mechanism** — a different approach to the same job, not another correction to this
   one. A rewrite that keeps the defeated mechanism is a patch wearing a rewrite's diff.
3. **Waive** — record the finding as accepted with a documented reason in the gate's `waiver`
   block, and say why the residual is tolerable.

Pass the constraint into the invocation, naming the file **and the mechanism**:

```
Skill(qa-fix, args="gate={gate-file-path}") — plus, in the prompt:
"Third strike: {file} has been the subject of HIGH findings in cycles {N-2}, {N-1}, {N}.
 Struck mechanism: {one line, derived from the three finding: texts — e.g. 'the hand-rolled
 workflow-YAML parser in parseWorkflow()'}.
 You may NOT patch that mechanism again. Delete it, replace it, or waive with a documented
 reason. Other findings in {file} that do not touch the struck mechanism are fixed as usual.
 Say in the fix summary: struck mechanism: X; move: delete / replace / waive; other findings
 in the file: fixed as usual."
```

The fix summary shape is fixed so the next cycle's reader can tell a replaced mechanism from a
patched one without re-reading the diff.

**Why this rule earns its keep.** On the observed task the verification artifact was patched four
times before being deleted, and its replacement was then deleted too. Deletion was the right answer
both times; the loop took four cycles to reach it, absorbing ~1,560 lines of rewrite while the
deliverable itself changed by 193.

**Why the trigger is `file:` and not a judgement field.** `file:` is checkable against the diff —
anyone can confirm the entry names a path the change set touches. A field asking the fixer to
classify its own findings (how important, what kind, whose fault) is written by the party the rule
constrains and is unfalsifiable: an agent that classifies its residual findings favourably exits
the loop a cycle sooner and nothing can catch it. Keep any future trigger for this rule on the same
footing.

#### Narrowing-residue offer — a structural move before another patch (obs #172)

The third strike above is HIGH-only, and so is the design-decision halt that precedes it. A loop can also spend its budget
at **HIGH 0**, with each cycle's MEDIUM narrowing one mechanism: task.143 ran 7 cycles, MEDIUM
`2, 1, 2, 0, 1, 1, 0`, every MEDIUM from cycle 2 in one legacy-migration derivation, and none of the
Convergence check, the third strike, route 2 or route 2b fits that shape. This check **does not stop
the loop**. It tells `/qa-fix` that the shape is present, so the fixer is offered a change of shape
before it writes another correction.

**Run it only when 5b is entered from 5a** — a gate with open findings. On a 5c `REQUEST CHANGES`
re-entry, skip it: there the review's findings are the work, and the gate's residue has already been
routed. A gate-derived offer would reopen what route 2 or 2b declined.

Its five inputs come from the table below. Four are not assigned inside the block, and none of
them is bound where this section sits: `$CYCLE` is the Loop Setup counter, `$HIGH_SEQUENCE_JSON` is
the value the Diminishing-returns exit's table defines, and the third-strike snippet above reads
`$GATE_N` / `$GATE_N1` without binding them. Substitute each from its row before running the block.
The fifth, `$TEST_ARTIFACT_GLOBS_JSON`, the block binds itself, by the same reader the
Diminishing-returns exit's block runs (task 323):

| Variable | Where it comes from |
| :--- | :--- |
| `$CYCLE` | the QA cycle counter from **Loop Setup** — the cycle whose gate was just written |
| `$HIGH_SEQUENCE_JSON` | the `**HIGH findings**` rows of the `### QA Cycle {N}` entries in QA Iteration History, oldest first, as a JSON array — the same value the Diminishing-returns exit reads; do **not** recount it from the gates |
| `$GATE_N` | cycle `N`'s gate — the path **Finding the Latest Gate File** resolves (`…gate.{N}.{name}.yml`); the same path the Diminishing-returns exit's table names `$LATEST_GATE` |
| `$GATE_N1` | cycle `N-1`'s gate (`…gate.{N-1}.{name}.yml`, same directory). **Empty at cycle 1**, which the engine reads as `below-cycle-floor` — do not substitute another gate |
| `$TEST_ARTIFACT_GLOBS_JSON` | **Bound by the block's first line**, never by hand: `qa-test-globs.js` prints `qa.testArtifactGlobs` as a JSON array (**absent ⇒ `[]`**), the same value the Diminishing-returns exit reads. A value the reader refuses (exit 2, the reason on stderr) folds nothing, and the block says so on stderr; log the reason in the Decisions Log. It lets the engine count a production file and its own test (`<dir>/tests/<stem>.test.<ext>`, or `<stem>-<kind>.test.<ext>` for a named kind such as `differential`, `property` or `fuzz`) as one subject, so a MEDIUM on each is one mechanism, not two files; with `[]` nothing folds and the check reads exactly as before (task.278, obs #120) |

```bash
# The globs, by their one reader (task 323). A value it refuses folds nothing: the check still runs.
TEST_ARTIFACT_GLOBS_JSON=$(command node .agents/skills/{develop-story|develop-task}/references/qa-test-globs.js) \
  || { TEST_ARTIFACT_GLOBS_JSON="[]"; echo "⚠️  narrowing offer: qa.testArtifactGlobs could not be read (reason above) — nothing folds this cycle" >&2; }
NARROWING_JSON=$(command node -e '
  const fs = require("fs");
  const { classifyNarrowingResidue, describeNarrowingResidue } =
    require("./.agents/skills/{develop-story|develop-task}/references/qa-diminishing-returns.js");
  const read = (p) => (p && fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null);
  // A sequence that does not parse is handed over raw: the engine answers high-counts-missing,
  // which the case below reports as error. A throw here would print nothing at all.
  let highCounts;
  try { highCounts = JSON.parse(process.argv[2]); } catch { highCounts = process.argv[2]; }
  // A globs value that does not parse folds nothing: the check reads as it did before the fold.
  // The reader above makes this a backstop; it still says why on stderr (task 323, obs #175).
  let testArtifactGlobs;
  try { testArtifactGlobs = JSON.parse(process.argv[5] || "[]"); }
  catch { testArtifactGlobs = []; console.error("⚠️  narrowing offer: the globs value did not parse — nothing folds"); }
  const r = classifyNarrowingResidue({
    cycle:               Number(process.argv[1]),
    highCounts,
    latestGateContent:   read(process.argv[3]),
    previousGateContent: read(process.argv[4]),
    testArtifactGlobs,
  });
  console.log(JSON.stringify({ ...r, message: describeNarrowingResidue(r) }));
' "$CYCLE" "$HIGH_SEQUENCE_JSON" "$GATE_N" "$GATE_N1" "$TEST_ARTIFACT_GLOBS_JSON")
if [ -n "$NARROWING_JSON" ]; then
  NARROWING_SIGNAL=$(printf '%s' "$NARROWING_JSON" | jq -r '.signal')
  # Reasons that mean the check could not look are not verdicts: an unbound or malformed input,
  # or a gate that did not read. They report as error, never as "no offer".
  case "$(printf '%s' "$NARROWING_JSON" | jq -r '.reason')" in
    cycle-missing|high-counts-missing|gate-unreadable|input-unreadable) NARROWING_SIGNAL=error ;;
  esac
else
  # The engine did not run (not installed, or node failed). Say so; never read it as "no offer".
  NARROWING_SIGNAL=error
  echo "⚠️  narrowing offer: engine did not run — no verdict this cycle" >&2
fi
```

When `NARROWING_SIGNAL` is `true`, append this block to the `/qa-fix` prompt, filling `{message}` from
`.message` (it already opens `Narrowing residue — `) and `{file}` from `.file`:

```
{message}
Apply qa-fix Step 2.6 before patching {file} again, and record the move in the fix summary.
```

The offer is **not a route and not an escalation** — `classifyLoopRoute` never reads it, and the loop
continues exactly as it would without it. It changes one thing: what 5b tells the fixer. **The move
menu lives in `qa-fix` Step 2.6 and is not restated here**; a second copy is the cross-file
restatement obs #174 describes. When the signal is `false`, append nothing. When it is `error`, append nothing and log
`narrowing offer: could not look ({reason}, or engine did not run)` in the Decisions Log — a check that could not look is recorded
as such, never as a quiet cycle. Otherwise log
`.message` in the Decisions Log — not on the cycle entry's `**Action**` row, which a resume reads
as the cycle's destination.

Keyed on `file:`, the signal cannot tell narrowing a side mechanism from refining the deliverable:
task.117 gates 1→2 fire, and the right answer there was to patch. That is why the offer's menu
includes **patch** with a stated reason, and why nothing here constrains the fix. The engine's fixture
table — `qa-narrowing-residue.test.mjs`, beside the engine's suite under `tests/` — is the spec this
section is written from.

#### Where the gate and QA report get committed (one commit, at most one push, per cycle)

**This cycle's gate `.yml` and QA report `.md` are evidence for this cycle's fix, and belong in the
same `fix(...)` commit as the fix.** Only the *implementation report* defers to Step 8. Stage all
three together:

| Artifact                                   | Commit                                   |
| ------------------------------------------ | ---------------------------------------- |
| Code/test changes from `/qa-fix`            | this cycle's `fix(...)` commit           |
| `…gate.{N}.{name}.yml` (written by 5a)      | this cycle's `fix(...)` commit           |
| `…qa.{N}.{name}.md` (written by 5a)         | this cycle's `fix(...)` commit           |
| `…implementation.{name}.md`                 | **deferred to Step 8** (`docs(...)`)     |

**At most one push per cycle, and `push-policy.sh` decides it** (task.319; the script's site table is
the contract, and this table is how the loop's push points name themselves to it):

| Push point | Site | Answer (batched, the default) |
| --- | --- | --- |
| Step 3 below, a cycle that entered 5b from 5a | `qa-cycle` | `push` when the unpushed commits change code; `defer` when they are records only |
| Before 5c, a cycle whose gate reached 5c from 5a (§5c routes 1, 2, 2b and 3) | `qa-pre-5c` | `push`: 5c reads the trail on the remote |
| Step 3 below, a cycle that entered 5b from a 5c verdict | `qa-review-fix` | `defer`: the cycle's push was spent before 5c |
| Any HALT of the loop (no code change, PR MERGED / CLOSED, escalation) | `halt`, through `push-held.sh` in the terminal HALT block | `push`: the end of the run |

Log each `defer` in the Decisions Log. Never push both
at step 3 and before 5c in one cycle, and do not create a separate
`docs(...): QA cycle {N} gate + report` commit. The rule is about the **push**, not the commit: a
review-driven cycle legitimately makes two commits (the pre-5c gate+report, then 5b's `fix(...)`), and
still pushes at most once.

Left unstated, the gate and report fall into `/commit-changes`' default sweep and an orchestrator
invents a second commit for them and pushes it separately — observed seven times on one PR. The
cost is not mainly CI minutes (four of the five superseded runs there died within 3m35s, so roughly
ten minutes of runner time). It is that **every fix commit reached merge without a completed CI run
of its own**, because a cycle's second push kept cancelling its own in-flight run.

**CI and the QA loop — no cycle waits on CI.** QA cycles (5a/5b) and the 5c review do **not** wait
for the PR's CI run. Each cycle pushes as above, and CI runs in the background as free information.
**5a reads it once per cycle**: `/qa-task` and `/qa-story` read the PR's CI state at their gate step
(qa-task Step 10), just before composing the gate, without polling (task.238, obs #45). A completed
failure on the judged head that is not also red on the PR base becomes a `severity: medium` gate
finding, so it enters 5b's queue; a lane red on the base too is recorded as pre-existing and kept
out of it; anything undecided changes nothing. Nothing ever blocks on CI.
A cycle's suite evidence is the local fast gate (`develop.fastGateCommand`, step 0a) plus the diff review. **CI green is required exactly once,
on the final commit, at `/finalise`** — its CI reading 1 (the acceptance decision) and CI reading 2
(on the acceptance commit) are this pipeline's only CI gate.
(`/develop-next`'s and `/develop-batch`'s merge step waits on CI again, on that same final head —
after the loop, never inside it.)

The reason is cost, not principle. On a single shared runner a per-cycle wait turns into hours:
tinker-city task.122 waited about 35 minutes per cycle across cycles 3–7, and a sleeping CI host
stranded the loop twice. An environmental CI failure then blocks a loop that has nothing to fix.
Waiting also buys nothing `/finalise` does not already buy, because every cycle but the last is
superseded by the next push.

Staging the gate here does **not** conflict with qa-fix's "Dev does not modify gate YAML files"
(`qa-fix` Step 6): this orchestrator stages a gate that `/qa-gate` wrote during 5a. `/qa-fix` never
touches it. Nor does it move anything the resume contract reads — cycle reconstruction counts
`### QA Cycle` headings in the working-tree implementation report, which stays where it is.

**Two paths leave 5a without a `fix(...)` commit, and a third ends the loop (a loop-limit escalation at 5a or 5c, which commits the gate and report as Loop Escalation states). Each must still commit the cycle's
gate and QA report — the evidence for a cycle that ran belongs on the branch, not only in the
working tree, where a branch switch loses it and no reader of the PR ever sees it:**

1. **Any gate that reaches 5c from 5a — §5c routes 1, 2, 2b and 3** — the cycle reaches 5c without entering
   5b, so no `fix(...)` commit exists. Commit the gate `.yml` and QA report `.md` **before invoking
   `/review-pr` at 5c**, and push once:

   ```bash
   bash .agents/skills/{develop-story|develop-task}/references/push-policy.sh --mark --site qa-pre-5c
   if [ "$(bash .agents/skills/{develop-story|develop-task}/references/push-policy.sh --site qa-pre-5c)" != defer ]; then
     git push origin HEAD
   fi
   ```

   This is the single stated commit point for this path.
   Committing here rather than at the Step 7 transition is load-bearing twice over: 5c reads the
   artifact trail **off the branch**, so an uncommitted gate is invisible to the very review that
   audits it; and if 5c returns `REQUEST CHANGES`, the Step 7 transition never happens on this
   cycle. Message: `docs(story.{P}.{E}.{S}): QA cycle {N} gate + report` (or `docs(task.{id}): …`).

   > **This is the one path on which a cycle commits twice, and the push budget is what matters.**
   > A `REQUEST CHANGES` verdict re-enters 5b *inside the same cycle N*, and 5b then makes its own
   > `fix(...)` commit. That is two commits in cycle N — which is fine — but the one-push-per-cycle
   > rule below still binds, because its purpose is to stop a cycle's second push cancelling its own
   > in-flight CI run. **Cycle N's push is spent here.** On the review-driven re-entry, 5b commits
   > **without pushing**; the push happens once, on the next transition that leaves 5b.
2. **The no-code-change HALT** (step 0 below) — HALTs before any commit. Commit the gate `.yml` and
   QA report `.md` before halting, same message shape. The terminal HALT block (the orchestrator's Error
   Recovery Principles) sends them out: its `push-held.sh --site halt` is the one push of every HALT, this
   one and the PR MERGED / CLOSED one (step 5 below) included. A second push here would re-create a branch
   the forge deleted at merge, which that script never does (T319-CR-703).

Those two, plus the convergence-stall and loop-limit escalations, are the **only** places a standalone `docs(...)`
commit for the gate and QA report is correct — each because there is no `fix(...)` commit in that
cycle to carry them. In a cycle that runs 5b, a second commit for these files is the defect this
section exists to prevent.

After fixes are applied:

0. **Check for actual changes**: Before committing, run `git diff --stat HEAD` to verify qa-fix actually modified files. If no files changed (qa-fix made no code edits), do NOT increment the cycle counter. Instead:
   - **First, if this cycle entered 5b from a 5c `REQUEST CHANGES` verdict**, confirm the PR review
     report path was actually passed in the invocation, and that qa-fix's selector returned it
     (`reason` `current`, not `superseded` or `none` — a printed `pr_review=` mismatch warning says it did not). A no-change result on that path is far more
     likely to mean the findings never reached qa-fix than that they are unfixable — the gate it
     reads is the clean one. If the path was omitted, re-invoke once with it before treating this as
     a HALT, and log the re-invocation.
   - Log in Issues Log: "QA Cycle {N}: qa-fix made no code changes — issues may be unfixable with current approach"
   - **Commit this cycle's gate `.yml` and QA report `.md` first** — path 2 above; the terminal HALT block sends them out. A HALT is a handover to a person: evidence left uncommitted is not on the PR they will read, and does not survive a branch switch. **Skip this when the cycle reached 5b via a 5c `REQUEST CHANGES` verdict** — it arrived through path 1, which already committed and pushed both files earlier in the same cycle, and repeating it produces an empty commit or a redundant push.
   - HALT with: "qa-fix could not address the remaining issues. Human review required. See implementation report for details."

0-stage. **Stage this cycle's evidence before the gate.** The fast gate's doc-links check reads the
   **tracked** tree (`git ls-files`), and `/qa-task` / `/qa-story` have just linked the work item to
   this cycle's gate and QA report, which are still untracked. Gating before they are staged reports
   both links dead, and spends one of step 0a's two bounded attempts on the cycle's own evidence
   (obs #171; task.143 cycles 1 and 6: "attempt 1 red … gate.1/qa.1 were not yet staged, attempt 2
   green after staging them"). The same holds for any bug report the cycle filed: the work item
   links to it, and it is untracked too (task.146 cycle 1: gate.1, qa.1, bug.1 and bug.2 all read
   dead). Staging them here makes the gate measure the tree the `fix(...)` commit will carry:

   ```bash
   # Stage-before-gate: this cycle's gate, QA report and bug reports, and nothing else.
   GATE_FILE="{the latest gate file — resolved per §Finding the Latest Gate File}"
   QA_FILE="{this cycle's QA report — the .qa. file carrying the gate's cycle number}"
   git add -- "$GATE_FILE" "$QA_FILE"
   # This cycle's bug reports: the untracked *.bug.<n>.* files beside the QA report
   # (earlier cycles' are already committed).
   git ls-files --others --exclude-standard -- "$(dirname "$QA_FILE")" \
     | grep '\.bug\.[0-9]' | while IFS= read -r BUG_FILE; do git add -- "$BUG_FILE"; done
   ```

   **After step 0, never before it.** A staged new file shows in `git diff --stat HEAD`, so staging
   first would make step 0's no-change HALT unreachable. Step 1 unstages only the implementation
   report, so these stay staged into the commit. On a cycle that reached 5b through a 5c
   `REQUEST CHANGES` verdict both files are already committed (path 1), and this `git add` is a
   no-op.

0a. **Run the fast gate before committing.** Only reached when step 0 found changes — there is
   nothing to gate otherwise, and step 0's no-change path HALTs before this point.

   **First, ask whether there is a gate to run.** `develop.fastGateCommand` can be unset or empty,
   and an unset key used to be a silent skip: nothing ran and nothing was recorded, so a reader of the
   QA history could not tell "gate green" from "no gate configured" (task.297, obs #161). Substitute
   the configured value, or an empty string when the key is unset:

   ```bash
   bash .agents/skills/{develop-story|develop-task}/references/fast-gate-outcome.sh \
     --command "<fastGateCommand>"
   ```

   It prints exactly one line and exits 0. `GATE_OUTCOME=run` → run the gate as below.
   `GATE_OUTCOME=skipped (develop.fastGateCommand unset)` → **do not run a gate.** Record
   `Fast gate: skipped (develop.fastGateCommand unset)` as this cycle's QA Iteration History line and
   in the fix summary, and go straight to step 1. It is a skip with a trace, not a HALT: the develop
   loop's own rule is that extracting nothing means skip, never fail, and a HALT would break every
   consumer that never set the key. The suggested value is `npm run ci:fast`.

   **A per-file run is not the gate.** Running the one test file you just changed, or `prettier` on
   one path, does not stand in for `<fastGateCommand>`: on task.295 the first full run on the final
   tree came during `/finalise`, and it found a hardcoded spawn timeout that QA fix 1 had added and a
   repo-wide guard rejects (obs #161). Only the whole command counts as this cycle's gate.

   When there is a gate, capture its output to a log rather than streaming it:

   ```bash
   FIX_LOG=".claude/state/qa-fix-gate-${QA_CYCLE}-$(date +%s).log"
   <fastGateCommand> > "$FIX_LOG" 2>&1
   GATE_EXIT=$?
   echo "GATE_EXIT=$GATE_EXIT FIX_LOG=$FIX_LOG"
   [ "$GATE_EXIT" -eq 0 ] && rm -f "$FIX_LOG"   # a red log is never removed here
   ```

   **When the gate can outlive the tool timeout, start it with `run_in_background`** and let the log
   carry the exit code: `<fastGateCommand> > "$FIX_LOG" 2>&1; echo "GATE_EXIT=$?" >> "$FIX_LOG"`. The
   notification's own exit code belongs to the whole compound and is the `echo`'s (0), so it says "exit 0"
   for a red gate: read the `GATE_EXIT=` line in the log, never the notification.
   Mark the wait before yielding —
   `bash .agents/skills/{develop-story|develop-task}/references/set-waiting-on.sh "5b fast gate cycle {N}" --kind task --budget-minutes {M}`
   (`develop-pipeline-hooks.md` §"waiting_on") — and on the notification `--clear` it and read the
   result with this block, which is the background form's cleanup too:

   ```bash
   FIX_LOG="{the log the background gate wrote}"
   GATE_EXIT=$(sed -n 's/^GATE_EXIT=//p' "$FIX_LOG" | tail -1)
   echo "GATE_EXIT=${GATE_EXIT:-none} FIX_LOG=$FIX_LOG"
   grep -q '^GATE_EXIT=0$' "$FIX_LOG" && rm -f "$FIX_LOG"   # a red or unfinished log is never removed here
   ```

   A foreground call killed at the timeout loses its exit code, and can leave a moved
   `.agents/skills` unrestored.

   **Reading the result and removing the log are separate decisions.** The removal is keyed on the
   result in the same statement, so a command that batches a read with cleanup cannot remove a red
   log. Never write a bare `rm -f "$FIX_LOG"`: task.202 batched `grep … "$FIX_LOG"; …; rm -f "$FIX_LOG"`,
   the red log was gone, and a second ~4-minute gate run spent the 2-attempt bound just to name the
   failure (obs #41).

   `<fastGateCommand>` is `develop.fastGateCommand` from `skills-config.yaml` — the same fast tier
   the develop loop runs (see
   [`develop-pipeline-step-3-develop-loop.md`](develop-pipeline-step-3-develop-loop.md) §"What the
   loop runs"). **`npm run ci:fast` is the suggested value, not a default that works everywhere**;
   the develop loop checks the named script resolves before its first iteration, so by the time this
   cycle runs the key has already been proven to name a real script. The slow tier stays out of this
   cycle by design; it runs once at `develop-next`'s merge gate.

   **Classify a non-green result before triaging it — a red gate has two outcomes, not one**
   (task.238, obs #14). A green gate (`GATE_EXIT=0`) skips this entirely and goes straight to step 1.

   | Outcome | How to tell | Action | QA Iteration History line |
   |---|---|---|---|
   | **not measured** | no `GATE_EXIT=` line in the log (background form: the run never finished), an exit of 124 (timeout), 137 (SIGKILL) or 143 (SIGTERM), or the `test-tmpdir` wrapper's own report that a signal interrupted or killed the suite | re-run the gate once. It is never green and never red, and it consumes no retry attempt | `Fast gate: not measured ({reason})` |
   | **attributable red** | any other red | the triage-and-retry path below, unchanged | unchanged — the failing output |

   One script decides it. Run it from the repository root, only on a non-green result:

   ```bash
   bash .agents/skills/{develop-story|develop-task}/references/fast-gate-outcome.sh \
     --log "{the gate log}" \
     --exit "{the GATE_EXIT the run printed — empty when it printed none}"
   ```

   It prints exactly one `GATE_OUTCOME=not-measured|attributable` line and exits 0 for every
   outcome — act on the line, not the exit code. Engine source: `fast-gate-outcome.sh` (bundled
   into each skill that runs it as `references/fast-gate-outcome.sh`); develop-bug's step 3a calls the
   same script, so the rule has one definition.

   **There is no pre-existing red.** A red is never compared with a run at the PR base, so a red that
   is also red on the base spends a retry like any other. A third outcome once let such a red through
   after comparing failing tests with a base run. QA cycles 4, 5 and 6 of task.238 each found another
   `node --test` log shape the comparison misread, so that a head-only failure went through as
   pre-existing (bug.5 to bug.14). At the third strike the comparison was deleted, not patched again.
   A structured comparison, from runs the script controls rather than a parsed log, is deferred work
   on task.238.

   **A not-measured gate is re-run once, and the re-run is classified again.** Its result is what
   counts. A second not-measured result is an attributable red attempt that counts against the
   2-attempt bound below — two runs that never finished are not a reading, and they are not a pass.

   **This is a gate on the commit, not a new halt.** On an **attributable** red, do **not** commit yet — a
   red tree is exactly what the cycle machinery is for. Triage per the step-3 pattern, feed the
   finding back into this cycle's fixes, and re-run the gate.

   **Bound this retry at 2 attempts.** After a second red gate in the same cycle, stop retrying:
   **commit the attempt without pushing** — `fix(task.{id}): qa-fix cycle {N} — fast gate red, not
   pushed` (or `fix(story.{P}.{E}.{S}): …`), carrying this cycle's gate and QA report as step
   0-stage staged them, with the implementation report still excluded per step 1 — record the
   failing output in the QA Iteration History, and let the cycle end so the next QA review writes a
   gate. Skip step 3's push: the next push — the next cycle's, or the one before its 5c — carries
   this commit after the next review has read it and its fix cycle has run. **Commit it; do not leave it in the
   working tree.** The next review's Step 3b reads committed history and HALTs on an uncommitted
   tracked change outside the work item (task.168 QA cycle 2, CR-1), so a red attempt left
   uncommitted is a review that never writes its gate. That is what actually reaches the convergence check and
   MAX_ITER — both of which count *cycles*, so an unbounded inner re-run would never reach either.
   An earlier revision of this block claimed "the MAX_ITER cap still bounds the loop"; it does not
   bound this retry, and a stated guarantee that is not real is worse than an unstated one.

   > **Why the gate sits between 0 and 1, and not after the commit.** A qa-fix cycle pushes to the PR
   > branch, so a red commit is a red PR the reviewer sees before the next cycle repairs it — and on
   > the last cycle nothing repairs it at all. Formatting is the concrete case: `prettier --check` is
   > not in `npm test`, so a cycle could close green, push, and fail CI on a file it had just
   > rewritten. It sits *after* step 0 because gating a tree that step 0 is about to declare unchanged
   > pays a full format+test run on the one path that always HALTs.

1. **Exclude the implementation report's *updates* from this commit — and only that** — Step 8 owns the report's final state, so qa-fix cycles must not bring report mutations into a `fix(...)` commit. The gate and QA report are **not** excluded; they ride along per the table above. The file itself is already tracked (Step 4 committed it), so this defers changes rather than withholding the file: no link to the report can dangle. Before invoking `/commit-changes`, unstage the report explicitly:

   ```bash
   # develop-story
   git reset HEAD -- '**/story.*.implementation.*.md' 2>/dev/null || true
   # develop-task
   git reset HEAD -- '**/task.*.implementation.*.md' 2>/dev/null || true
   ```

   Then invoke `/commit-changes` with an explicit `exclude` directive in the prompt: pass `exclude=story.{P}.{E}.{S}.implementation.*.md` (or `task.{id}.implementation.*.md`). The skill respects the directive and will not re-stage the report.

   Conventional Commits message:

   #### develop-story

   `fix(story.{P}.{E}.{S}): qa-fix cycle {N} — {brief summary of fixes}`

   #### develop-task

   `fix(task.{id}): qa-fix cycle {N} — {brief summary of fixes}`

   Rationale: previously the report was simply "not needed" in qa-fix commits but nothing prevented inclusion. Decisions Log / QA Iteration History entries written during the cycle would silently land in `fix(...)` commits, splitting report history across the branch. Step 8 is the single owner of the report's **final** commit (`docs(...)`).

   > **Do not extend this to the report's first commit.** An earlier revision of this pipeline held the file out of *every* commit until Step 8, which left the audit trail absent from the branch throughout the QA loop and turned any document linking to the report into a dangling relative link — one that resolves locally, because the file is present but untracked, and fails only in CI. Step 4 commits the file for that reason; this step defers only its churn.

2. Run `git log --oneline -1` to capture the fix commit hash.

3. Push to the remote branch when the push policy says so — **at most once per cycle**:

   > **A cycle that entered 5b from a 5c `REQUEST CHANGES` verdict uses `--site qa-review-fix`**, which
   > answers `defer`. Cycle N's
   > push was already spent on the pre-5c commit (path 1). The `fix(...)` commit rides to the remote
   > on the **next** push — the one taken by whichever cycle exits next, either at this step or
   > before that cycle's 5c. A second push here is the one this section exists to prevent: it
   > cancels the cycle's own in-flight CI run.
   >
   > **Consequence for step 5's PR-state poll**, which runs after this step: on a deferred push
   > the local branch is ahead of the remote, so poll the PR's *state* (open / merged / closed)
   > as usual and do **not** treat an unchanged head SHA as a failure. The next 5a's CI read
   > (`qa-ci-read.sh`) answers `HEAD_MISMATCH` there, which decides nothing.

   A cycle that entered 5b from 5a:

   ```bash
   if [ "$(bash .agents/skills/{develop-story|develop-task}/references/push-policy.sh --site qa-cycle)" != defer ]; then
     git push origin HEAD
   fi
   ```

   A cycle that entered 5b from a 5c verdict:

   ```bash
   if [ "$(bash .agents/skills/{develop-story|develop-task}/references/push-policy.sh --site qa-review-fix)" != defer ]; then
     git push origin HEAD
   fi
   ```

4. Log what was fixed in the QA Cycle entry:
   ```
   **Fixes Applied**: {brief description of what qa-fix changed}
   **Commit**: `{hash}`
   ```

4a. **The per-cycle fix comment is posted by `/qa-fix` itself** (Step 7, stage `qa-fix-{N}`). The
   orchestrator posts nothing to the tracker issue here — an orchestrator block for the same moment
   would race the skill for the same `qa-fix-{N}` marker (task.121).

5. **Post-fix PR state check (uses tracker state poller)** — skipped with `NO_PR=yes`. Invoke the tracker state poller (see `references/tracker-state-poller-subagent.md`) via an Explore subagent with `PR_NUMBER={PR_NUMBER}` and `ISSUE_KEY=` (empty).

   Persist the result to `{story-or-task-directory}/.summaries/step-5-post-fix-tracker-{N}.json` where `{N}` is the **current cycle number** (do NOT overwrite earlier cycles' artifacts — each cycle gets its own file). Schema per `references/subagent-summary-artifact.md`. Update the Pipeline Progress `Subagent summary ref` column for Step 5–6 with the latest path.

   Branch on `result.pr.state`:
   - `"OPEN"` → continue QA loop normally.
   - `"MERGED"` or `"CLOSED"` → HALT (its `push-held.sh --site halt` decides what may still go out): "PR #{PR_NUMBER} was {state} mid-QA loop — pipeline cannot continue. Verify PR state and re-run if needed." Log in Issues Log.
   - `null` / missing / empty (poller succeeded but state field absent) → log warning `"⚠️ PR state unknown after qa-fix push — re-polling once"`; re-invoke the poller once. If the second result is still null/missing, log `"⚠️ PR state could not be determined — proceeding optimistically (treating as OPEN)"` in Issues Log and continue. Do **not** HALT on null — flaky `gh pr view` is more common than mid-loop close.
   - `result.errors | length > 0` → log each error in Issues Log; treat `pr.state` per the rules above (the poller may still return a usable state alongside non-fatal errors).

6. **Emit eval marker (EVAL_MODE guard)**: If the environment variable `EVAL_MODE=1` is set, write an empty marker file after each completed qa-fix iteration so eval harnesses can detect the iteration boundary and send a kill signal for resume testing:

   ```bash
   if [ "${EVAL_MODE}" = "1" ]; then
     mkdir -p .task-state
     touch ".task-state/qa-fix-iter-${QA_CYCLE}.marker"
   fi
   ```

   This is a no-op in all production runs where `EVAL_MODE` is unset.

7. Increment the cycle counter and return to 5a. The budget was tested before this 5b was entered
   (Loop Setup), so a gate always follows. The **Convergence check** runs again after the next gate is written —
   it, not this step, is what ends a loop that has stopped reducing HIGH findings before the budget
   does.

---

### 5c. PR Conformance Review (shared)

**Lock**: `bash .agents/skills/{develop-story|develop-task}/references/set-qa-phase.sh 5c` before anything else in this sub-step. `current_step` stays `5`;
it advances to `7` only at the Step 7 transition, on `APPROVE` or `CONCERNS` (a `CONCERNS` without
an open coverage finding — one with returns to 5b, and the lock stays at `5`).

Perform this step **before Step 7**, on any of the **four routes out of 5a**:

1. a gate with **no open finding** — `PASS` with no open `top_issues[]` entry, or `WAIVED` with
   `waiver.active: true` (its HIGH entries are waived, not open); an inactive `WAIVED` with no open
   entry is read by its queue and arrives here as a `PASS` does — the ordinary route; or
2. a gate that took the **Diminishing-returns exit** above. That gate is `CONCERNS` by construction —
   the exit's own condition 2 requires a non-empty `top_issues[]`, and any MEDIUM makes the gate
   CONCERNS — so it must be named here explicitly. It arrives with a residue that is entirely test
   machinery and no HIGH finding across two consecutive cycles; or
3. a gate that reads **`CONCERNS` with no open entry in `top_issues[]`** — empty, or every entry
   `status: closed`. Gate rule 4 produces this shape from any NFR-level CONCERNS (an `nfr_validation`
   axis at `CONCERNS` with nothing in the queue), so it is a reservation, not a fix list. It reaches
   5c directly from the Outcome branching above without passing the Convergence check or the
   Diminishing-returns exit, because both of those reason about a queue this gate does not have.
   Before this route existed the gate fell through to 5b, whose no-code-change HALT then ended a
   run on a gate that said "fine, with reservations" (task.105, obs #51); or
4. **(route 2b)** a gate that took the **Cosmetic-residue exit** above. That gate is `PASS` by
   construction — the exit is PASS-only — and arrives with its LOW entries carried to
   `recommendations.future` and closed in `top_issues[]`, after no HIGH finding across two
   consecutive cycles (task.110, obs #100).

(A fifth route, 2c, the gate of the gate-the-last-fix half-cycle, was removed in task.244.)

A gate that routes to **5b** never reaches this step, and none of the four routes above routes to
5b — 5b is entered only on an open finding (see the Outcome branching). This is the loop's **exit
gate**: 5a and 5b can cycle without it, but nothing leaves the loop except through here.

> **Route 2 is named rather than left implied, and that is not tidiness.** An earlier draft of the
> Diminishing-returns exit said it hands to 5c "exactly as a `PASS` gate does" while this sentence
> still admitted only `PASS` / `WAIVED` — so one runnable document held two rules about whether a
> CONCERNS gate may reach 5c, and an orchestrator's behaviour depended on which section it read
> first. Whatever else changes here, the set of gates 5c accepts is stated in **one** place, and this
> is it.

**Why this exists, and what is genuinely new.** `/qa-story` and `/qa-task` already dispatch the
**code** reviewer every cycle, so 5c passes `--no-code` and runs without its code lens — a second
code review of the same diff costs a subagent and adds nothing. Its
**conformance** lens has no counterpart anywhere in the pipeline: does the diff *cover* what the
work item promised, did it drift outside that *scope*, is the artifact *trail* complete and honest,
is the work item *consistent* with what shipped. A run can otherwise reach `accepted` with a
complete-looking trail that does not hold — which is exactly how `/review-pr` itself shipped, and
what its own dogfood run on PR #283 caught.

**Why here and not earlier.** By the time a gate reads PASS the trail 5c audits already exists —
implementation report, review report, QA report, gate. Only the DoD is missing, and Step 7 writes
it. And an adverse verdict still has somewhere to go, because `/qa-fix` is live.

**Remaining Work Status block (required, before the review).** Emit the block with the position
line `Steps 5–6/8 — QA LOOP ⏳ PR conformance review, cycle {CYCLE}/5` immediately before invoking
`/review-pr`. This is a mandatory firing point in
[`references/develop-pipeline-remaining-work-banner.md`](develop-pipeline-remaining-work-banner.md)
and **this section owns it**: the review is a subagent dispatch that can run long, and without the
block the user's last position marker is the QA cycle that has already finished.

#### Assert the trail is on the branch, not in the working tree (before the review)

5c reads the artifact trail **off the PR branch** — that is what makes its conformance lens
independent of the session that wrote the trail. So the trail has to be there. Path 1 above
committed the cycle's gate and QA report and pushed once; this assertion is what turns that
instruction into a fact. A `-f` or `ls` check answers "is there a file here", which a
suppressed `git commit` rejection satisfies perfectly: on one run a whole QA cycle sat staged and
unpushed under a `PASS` gate, and only this step's lens — reading the PR head — caught it (obs #48,
task.115).

```bash
BRANCH=$(git rev-parse --abbrev-ref HEAD)
# openPr: late with no PR yet pushes nothing, so the trail is asserted in the local commit (task.394).
LATE_NO_PR=""
jq -e '.open_pr == "late" and ((.pr_url // "") == "")' .claude/state/develop-pipeline.lock >/dev/null 2>&1 && LATE_NO_PR=1
GATE_FILE="{the latest gate file — resolved per §Finding the Latest Gate File}"
QA_FILE="{the cycle's QA report — the .qa.{N}. file with the same N}"
for ARTIFACT in "$GATE_FILE" "$QA_FILE"; do
  git ls-files --error-unmatch "$ARTIFACT" >/dev/null \
    || { echo "HALT: $ARTIFACT is not tracked — the path-1 commit did not include it"; exit 1; }
  if [ -n "$LATE_NO_PR" ]; then
    git show "HEAD:${ARTIFACT}" 2>/dev/null | grep -q . \
      || { echo "HALT: $ARTIFACT is not on HEAD — the cycle's commit did not carry it"; exit 1; }
  else
    git show "origin/${BRANCH}:${ARTIFACT}" 2>/dev/null | grep -q . \
      || { echo "HALT: $ARTIFACT is not on origin/${BRANCH} — the cycle's commit or push did not carry it"; exit 1; }
  fi
done
```

> **Never suppress a `git commit`'s output or exit status in a chain.** `git commit … >/dev/null
> 2>&1 || true` is how a pre-commit hook's refusal becomes an invisible no-op, and the assertion
> above is the backstop for exactly that — it should never be the *first* thing to notice. Read the
> exit code where the commit is made; the same rule holds at `/finalise` Step 7 action 6a.

#### Invoke the review

```bash
# standard mode
/review-pr --effort medium --comment --no-code

# lite or fast mode, or --skip review-pr-depth — degrades the review, never skips it
/review-pr --effort low --comment --no-code
```

> **Written as two concrete invocations, not one `{medium|low}` placeholder.** zsh parses a
> word-initial `{` as a brace-group keyword, so the single-line placeholder form was a **zsh parse
> error** inside a ```` ```bash ```` fence — `bash -n` clean, `zsh -n` failing on `}`. That is Risk 1,
> the defect class task 66 shipped, sitting in the line that invokes the review. The mid-word form
> used elsewhere in this file (`.../{develop-story|develop-task|develop-bug}/...`) is unaffected and
> parses in both shells.

- **Target**: the open PR for this branch — pass nothing and `/review-pr` resolves it from the
  current branch. With `NO_PR=yes` there is none: pass `--range origin/{Q2_answer}...HEAD --work-item
  {work item file}` and drop `--comment` (the two concrete invocations above are for a run with a PR).
- **`--effort`**: `medium` in standard mode, `low` in lite mode — and in fast mode, or with
  `--skip review-pr-depth` in force (the lock's `answers`). Lite **degrades** the review; it
  never skips it. See [`references/develop-pipeline-lite-mode.md`](develop-pipeline-lite-mode.md).
- **`--no-code`**: always, in both modes. `/qa-story` and `/qa-task` already ran the code reviewer
  over this diff in 5a, with `code_review_blocking=true`, so 5c runs the **conformance lens only**
  and its verdict comes from conformance findings alone. A work item that opted out with
  `code_review_blocking: false` stays opted out: a 5c code lens would hand its code findings a
  `REQUEST CHANGES` path the opt-out exists to remove.
- **`--comment` is passed explicitly and is not optional here.** `/review-pr` otherwise asks before
  posting, and the pipeline cannot prompt. Steps 5–6 and 7 already comment on the PR, so this is
  authorised ground rather than a new outward-facing capability.
- `/review-pr` writes `{story|task}.{id}.pr-review.{n}.{name}.md` beside the work item. The grammar
  is already defined in `docs/standards/file-naming.md` (named in prose rather than linked: this
  file is bundled into skill `references/` directories, where a `../../` link resolves to a path
  that does not exist); before this step existed, nothing emitted it.

**`/review-pr` remains advisory and its contract is unchanged.** It writes no gate `.yml`, never
submits a formal review, and never edits code. The orchestrator acts on a verdict the skill merely
reports — that separation is what makes this wiring legitimate. Do not give 5c the power to write a
gate.

#### Verdict branching

| Verdict | Action |
| --- | --- |
| 🚨 **REQUEST CHANGES** | Return to **5b** and run `/qa-fix` with the review's findings (see the invocation below) — **while `N < QA_MAX_CYCLES`. At `N == QA_MAX_CYCLES` → Loop Escalation (*Loop limit via review*); the review's findings are handed over unfixed** (Loop Setup states the rule: no fix runs that no gate will read). **Do not increment the counter here** — 5b's step 7 increments it on exit, exactly as on any other cycle. A review-driven fix is a cycle like any other, and it is counted in the same one place. |
| ⚠️ **CONCERNS** | **If the review's Machine-Readable Findings hold an open `category: coverage` entry** (one without `provenance: pre-existing` — the check below decides it, and an `unreadable` result is the **Review failed** arm, never an exit), take the **REQUEST CHANGES** arm: at `N == QA_MAX_CYCLES` the *Loop limit via review* escalation, otherwise return to **5b** with the same invocation, the same Remaining Work Status block and the same cycle accounting. **Otherwise** record the findings in the QA Cycle entry and the implementation report. **Do not block.** Signal `ready-for-merge`, carry the review into the acceptance commit (below; doc-only findings may be fixed there), exit the loop, proceed to Step 7. |
| ✅ **APPROVE** | Signal `ready-for-merge`, carry the review into the acceptance commit (below; doc-only findings may be fixed there), exit the loop, proceed to Step 7. |
| ❌ **Review failed** — `/review-pr` HALTed, could not resolve a PR, or errored; or the open-coverage check below printed `unreadable` | **Not a verdict, and not an exit.** Log it in the Issues Log, record `review failed` on the cycle's `**PR Review**` row, the gate and QA report are already committed by path 1 — do not commit again — and **HALT** naming the PR and the failure. Do **not** fall through to Step 7: 5c is the only exit, so a run that skips it silently finalises without the check this step exists to add. |

**An open coverage finding sends a `CONCERNS` back to 5b** (task.238, obs #8). A coverage finding
is, by `/review-pr`'s definition, a gap between the PR and what its work item promised — exactly
what `/finalise`'s acceptance-criteria agent checks. Passed forward as non-blocking, it failed that
check after a full four-agent DoD pass (task.201, task.184), and the run paid a HALT and a re-entry
for a gap the loop had already named. Decide it mechanically, from the review report the cycle's
`**PR Review**` row names:

```bash
REVIEW="{the PR review report this cycle's 5c wrote}"
# open-coverage.js parses the report's Machine-Readable Findings block against the shape review-pr
# emits and prints `unreadable` for anything it cannot place, so a shape it does not know is never
# read as "no coverage" (task.240; the accepted shapes are listed in its header). An entry is open
# coverage when its `category:` is `coverage` and its `provenance:` is not `pre-existing`.
# The `case` below is the backstop: a reader that did not run leaves an empty value, and any value
# that is not a count reads `unreadable` (task.238 bug.18).
OPEN_COVERAGE=$(command node .agents/skills/{develop-story|develop-task}/references/open-coverage.js \
  --file "$REVIEW" 2>/dev/null | sed -n 's/^OPEN_COVERAGE=//p')
case "$OPEN_COVERAGE" in ''|*[!0-9]*) OPEN_COVERAGE=unreadable ;; esac
echo "OPEN_COVERAGE=$OPEN_COVERAGE"
```

`OPEN_COVERAGE` above zero on a `CONCERNS` verdict → the REQUEST CHANGES arm. `unreadable` → the
**Review failed** arm: the check could not look, so neither exit is decided, and HALT is the only
arm that does not guess. Every coverage finding
counts, whatever its severity and whatever its `ref` says: the `ref` is free-form, and no reliable
reading of it says which ones name a criterion (task.238 § 3). `trail`, `scope` and `consistency`
findings never route — they stay non-blocking, as before. `APPROVE` is unchanged: it carries only
`severity: low` findings.

> **Why the failure arm is spelled out.** A gate that reaches 5c from 5a (§5c routes 1, 2, 2b and 3) does so without entering 5b, so
> it skips 5b step 5's mid-loop PR-state poll — which means a PR closed or merged underneath the run
> is first discovered *by* `/review-pr`, and `/review-pr` HALTs with text addressed to a human. Without
> this row the orchestrator has no arm for that state, and the likeliest improvisation is the one
> outcome that must never happen: proceeding to `/finalise` with no review.

#### Carry the review into the acceptance commit (APPROVE / CONCERNS)

**Nothing is committed or pushed between this verdict and `/finalise` 6a.** 6a commits the whole
index, so what is staged here rides the acceptance commit, and the run pushes one commit fewer than a
separate "5c review" commit would (task.173). Staged, not committed: a local commit would move
`HEAD` past the pushed head, and `/finalise` records CI reading 1 against `HEAD`. On the path to
acceptance, the commits that can run before 6a are path-limited for the same reason: `/finalise` 8a
commits only its `touched` paths, and the PreCompact pause commit only the report. **A HALT in that
window is the exception.** The Step 7 DoD-gaps halt, a terminal-HALT report commit, and `/qa-fix` after
a re-entry at 5a all commit through `/commit-changes`. Each of them carries the staged set and pushes
it. That is the behaviour before this change: the set is review evidence, and nothing is lost. **A pause
in that window is the second.** Its report commit links to the staged review report, so it is held and
never pushed alone: Step 7's entry commits the staged set behind it and pushes the two together
(`develop-pipeline-step-7-finalise.md`, its entry block). With nothing held, that entry pushes nothing and the set
stays staged for 6a.

**A finding is doc-only when the path in its `ref` matches `ci.docsOnly.patterns`** — task.172's
set, read through its own reader (`readConfig` + `isDocsPath` in `ci-tree-equivalence.js`), so
there is one definition of "documentation" and its default lives in the configuration reference, not
here. **When a finding carries an optional `fix_path`** — the file its fix edits, emitted by `/review-pr`
when `ref` anchors where the behaviour lives but the fix lands elsewhere (task.278, obs #141) — **that
path is the one judged and carried, in place of `ref`'s**, and it counts only when it is a `.md` directly
in the work item's own directory and a docs path. A `fix_path` that is code, or outside that directory,
is read as absent, and the finding classifies on `ref` as before. **It may be fixed here only when the path names exactly one tracked file, read literally, that is
clean against `HEAD` and is neither an implementation report nor this review report.** Git reads a
path argument as a pathspec, so a `ref` such as `:!*.md`, a glob or a directory would otherwise
name many files at once (task.173 QA-8). The implementation report is uncommitted
by design at 5c (Step 8 owns it), and a fix that later fails a check is undone with
`git checkout HEAD`. That command is safe only on a file that held no other work. A `ref` with no
path (an `AC-n` id), a path outside the patterns, and a path that fails the second test are
**recorded and not fixed**, exactly as before. A code change after the last QA cycle is what the loop
exists to prevent. Classify on `APPROVE` or `CONCERNS` before touching anything. The two verdicts
differ in what is recorded, not in what may be fixed: an `APPROVE` carries only `severity: low`
findings or none (`/review-pr`'s verdict table), a doc-only low finding is the cheapest fix the loop
can make, and one left unfixed reaches `/finalise`, whose docs agent can only halt on it (task.237,
observation #109 — task.179 halted at Step 7 on a one-word CHANGELOG fix its 5c `APPROVE` had found).

**The eligible list is one record with one writer** (task.173 QA-3, consolidated):

| `.claude/state/5c-carry-eligible.txt` | |
| --- | --- |
| Shape | line 1 `# review: <the work item's PR review report>`; then one cleared path per line |
| Writer | the classify block below, once per 5c pass, before any edit |
| Readers | the stage block below; the resume contract's working-tree probe, **only** when line 1 names a review report inside the resuming work item's directory and that report is itself staged |
| Deleter | Step 8, beside Step 4's records, once every check has passed |

A list from another work item or an earlier pass is therefore never read as current: its header names
another report, or a report that is no longer staged.


```bash
# INPUT, bound in THIS block: the PR review report this 5c pass wrote.
PR_REVIEW="{work-item-dir}/{prefix}.pr-review.{n}.{name}.md"
case "$PR_REVIEW" in *'{'*) printf '%s\n' "HALT: substitute PR_REVIEW before running this block"; exit 1 ;; esac
[ -f "$PR_REVIEW" ] || { printf '%s\n' "HALT: $PR_REVIEW not found — /review-pr writes it before the verdict"; exit 1; }
mkdir -p .claude/state
CLASSIFIED=.claude/state/5c-carry-classified.txt
ELIGIBLE=.claude/state/5c-carry-eligible.txt   # the paths the stage block below may touch
# Every line that carries a ref or a path is printed with printf '%s', never echo: zsh's echo interprets
# backslash escapes, so a ref holding \n printed a fake classify line (task.173 QA-9, CR9-4).
# Classify runs ONCE per 5c pass, before any edit. Re-run after the edits, it would rebuild the list
# from a tree where every fixed path is now dirty and drop them all (task.173 QA-2, CR-5).
# A listed path that is dirty against HEAD changed after a 5c pass cleared it, whatever the header
# says: a re-run /review-pr writes a new {n}, so "another pass" and "this pass" can share one record.
# Refuse in both arms; only the remedy differs. A list is replaced only when every path it names is
# clean (task.173 QA-5, CR-1). The list names what was cleared, not what was edited, so the stale arm
# never calls the change a 5c edit and never offers to undo it (task.173 QA-6, CR-1).
if [ -s "$ELIGIBLE" ]; then
  ELIG_HEAD=$(head -1 "$ELIGIBLE")
  while IFS= read -r q; do
    case "$q" in '# '*) continue ;; esac
    git --literal-pathspecs diff --quiet HEAD -- "$q" 2>/dev/null && continue
    if [ "$ELIG_HEAD" = "# review: $PR_REVIEW" ]; then
      printf '%s\n' "HALT: $q already carries a 5c edit — run the stage block, do not re-classify"
    else
      printf '%s\n' "HALT: $q changed after the 5c pass for ${ELIG_HEAD#\# review: } cleared it — inspect git diff HEAD -- $q; if it is that pass's fix, carry it with that pass's stage block, otherwise it is not a 5c edit: commit it or set it aside yourself; then re-classify"
    fi
    exit 1
  done < "$ELIGIBLE"
  [ "$ELIG_HEAD" = "# review: $PR_REVIEW" ] \
    || printf '%s\n' "replacing a stale eligible list ($ELIG_HEAD) — every path it names is clean"
fi
printf '# review: %s\n' "$PR_REVIEW" > "$ELIGIBLE"
# One line per finding in the report's Machine-Readable Findings block. The engine exits 1 when it
# cannot read the block, or when an entry yields no line: "nothing to classify" and "could not
# parse" must not look alike (task.173 QA-1, CR-2). An empty `findings: []` is a clean zero.
command node -e '
  const fs = require("fs");
  const { readConfig, isDocsPath, fixPathTarget } = require("./.agents/skills/{develop-story|develop-task}/references/ci-tree-equivalence.js");
  const patterns = readConfig(process.cwd()).patterns;
  const text = fs.readFileSync(process.argv[1], "utf8");
  const fence = String.fromCharCode(96).repeat(3);   // no literal fence inside a fenced block
  const sections = text.split("## Machine-Readable Findings");
  if (sections.length < 2) { console.error("no ## Machine-Readable Findings section"); process.exit(1); }
  const fenced = sections[1].split(fence + "yaml");
  if (fenced.length < 2) { console.error("no yaml fence under ## Machine-Readable Findings"); process.exit(1); }
  // The block ends at a fence on a line of its own (CommonMark), never at the first triple
  // backtick anywhere: one inside a quoted finding would cut the block short (task.173 QA-2, CR-6).
  const body = fenced[1];
  // Three or more backticks, optional trailing blanks and CR: a CRLF report and a longer closing
  // fence are both valid CommonMark closes (task.173 QA-3, CR-5).
  const close = body.search(new RegExp("\n[ \t]*" + fence + "\x60*[ \t]*\r?(\n|$)"));
  if (close < 0) { console.error("the yaml fence under ## Machine-Readable Findings never closes"); process.exit(1); }
  const lines = body.slice(0, close).split("\n");
  const entries = lines.filter((l) => /^\s*-\s+\S/.test(l)).length;
  // `fix_path` (task.278, obs #141): the file the fix EDITS, when `ref` anchors where the behaviour
  // lives. `fixPathTarget` (ci-tree-equivalence.js, where the probe engine can reach it) answers the
  // file only when it is a `.md` directly inside the work item directory (the directory of the review
  // report) and a docs path; anything else answers null, read as if absent, so the finding classifies
  // on `ref` exactly as before. "Clean against HEAD" is the second test below.
  const workItemDir = require("path").posix.dirname(process.argv[1]);
  const fixTarget = (raw) => fixPathTarget(raw, workItemDir, patterns);
  let cur = null, printed = 0;
  const flush = () => {
    if (cur && cur.ref !== null) {
      const p = cur.ref.replace(/^["\x27]|["\x27]$/g, "").replace(/:\d+(-\d+)?$/, "");
      const f = cur.fix === null ? null : fixTarget(cur.fix);
      if (f !== null) console.log(`doc-only ${cur.id} ${f}`);
      else console.log(isDocsPath(p, patterns) ? `doc-only ${cur.id} ${p}` : `record ${cur.id} ${cur.ref}`);
      printed++;
    }
    cur = null;
  };
  for (const line of lines) {
    const m = line.match(/^\s*-\s+id:\s*(\S+)/);
    if (m) { flush(); cur = { id: m[1], ref: null, fix: null }; continue; }
    const r = line.match(/^\s+ref:\s*(.+?)\s*$/);
    if (r && cur && cur.ref === null) { cur.ref = r[1]; continue; }
    const fx = line.match(/^\s+fix_path:\s*(.+?)\s*$/);
    if (fx && cur && cur.fix === null) cur.fix = fx[1];
  }
  flush();
  if (printed !== entries) { console.error(`${entries} finding entries, ${printed} classified — an entry has no id: first or no ref:`); process.exit(1); }
' "$PR_REVIEW" > "$CLASSIFIED" || { printf '%s\n' "HALT: cannot classify $PR_REVIEW — the findings are neither fixed nor recorded"; exit 1; }
# Second test, in the shell where git is: tracked, clean against HEAD, not Step 8's report, not the review.
# Git reads a path argument as a PATHSPEC, isDocsPath reads it as a FILE NAME, and the two disagree:
# `:!*.md` passes the predicate under the default patterns and names every non-markdown file to git
# (task.173 QA-8, CR8-1). So every git call in this block and the stage block is literal, and a ref
# clears only when it names exactly one tracked file — no glob, directory or magic can widen it.
while IFS=' ' read -r VERDICT ID REST; do
  if [ "$VERDICT" != "doc-only" ]; then printf '%s\n' "$VERDICT $ID $REST"; continue; fi
  case "$REST" in *.implementation.*) printf '%s\n' "record $ID $REST (the implementation report is Step 8's)"; continue ;; esac
  [ "$REST" != "$PR_REVIEW" ] || { printf '%s\n' "record $ID $REST (the review report itself)"; continue; }
  if [ "$(git -c core.quotePath=false --literal-pathspecs ls-files -- "$REST" 2>/dev/null)" = "$REST" ] \
     && git --literal-pathspecs diff --quiet HEAD -- "$REST"; then
    printf '%s\n' "doc-only $ID $REST"; printf '%s\n' "$REST" >> "$ELIGIBLE"
  else
    printf '%s\n' "record $ID $REST (untracked, or holds uncommitted work — not fixed at 5c)"
  fi
done < "$CLASSIFIED"
```

Apply the `doc-only` findings — and only those — then run the block below. **A fix that touches a
success criterion ticks its checkbox and nothing else.** Evidence goes on an indented line under
the criterion, or into the QA report, never onto the criterion's own line. `/finalise` judges each
criterion against its reviewed text, and an edit to that line reads as an unapproved amendment
(obs #147). The block enforces this.

It stages the review report (`/review-pr` already staged it; staging again is a no-op) and each
changed path the classifier cleared, once it passes `doc-links.js` and, for a document with a
criteria section, `criteria-drift.js` against `HEAD`. A path whose criterion text changed is NOT
CARRIED and restored to `HEAD`, exactly like a dead link. A cleared path that fails the link check is restored to
`HEAD`, which undoes only the 5c edit because the path was clean when cleared; its finding is
recorded, not fixed. A path the classifier did **not** clear is a HALT and is left untouched: this
block never discards work it cannot prove is its own. When the classify block cleared no path, or no
fix changed a cleared path, leave `CARRY_FIXED` empty: the block then only asserts the report is
staged.

```bash
# INPUTS, bound in THIS block: the report, and every path the doc-only fixes changed (repo-relative).
PR_REVIEW="{work-item-dir}/{prefix}.pr-review.{n}.{name}.md"
# Quoted on purpose: unquoted, zsh drops the braces and the placeholder guard below cannot see it.
CARRY_FIXED=("{each path the doc-only fixes changed, quoted — write CARRY_FIXED=() when none}")
case "$PR_REVIEW ${CARRY_FIXED[*]}" in *'{'*) printf '%s\n' "HALT: substitute PR_REVIEW and CARRY_FIXED before running this block"; exit 1 ;; esac
ELIGIBLE=.claude/state/5c-carry-eligible.txt   # written by the classify block above
# The checker must be runnable before anything is staged or restored: an unsubstituted skill name
# or a missing node would otherwise read as "dead link" and undo a valid fix (task.173 QA-2, CR-2).
# Quoted: unquoted, the placeholder's | splits the line into a pipeline (task.173 QA-3, CR-6).
DOC_LINKS=".agents/skills/{develop-story|develop-task}/references/doc-links.js"
case "$DOC_LINKS" in *'{'*) printf '%s\n' "HALT: substitute the skill name in DOC_LINKS"; exit 1 ;; esac
[ -f "$DOC_LINKS" ] || { printf '%s\n' "HALT: $DOC_LINKS not found"; exit 1; }
# A 5c fix may tick a criterion; it may not reword one (obs #147). criteria-drift.js compares each
# carried .md against HEAD — the last QA push — so only this pass's edit is judged.
CRITERIA_DRIFT=".agents/skills/{develop-story|develop-task}/references/criteria-drift.js"
case "$CRITERIA_DRIFT" in *'{'*) printf '%s\n' "HALT: substitute the skill name in CRITERIA_DRIFT"; exit 1 ;; esac
[ -f "$CRITERIA_DRIFT" ] || { printf '%s\n' "HALT: $CRITERIA_DRIFT not found"; exit 1; }
command -v node >/dev/null 2>&1 || { printf '%s\n' "HALT: node is not on PATH — the link check cannot run"; exit 1; }
HEAD_BEFORE=$(git rev-parse HEAD)
git --literal-pathspecs add -- "$PR_REVIEW" || { printf '%s\n' "HALT: cannot stage $PR_REVIEW"; exit 1; }
CARRIED=("$PR_REVIEW")
HANDLED=""   # one outcome per path: a path listed twice is handled once (task.173 QA-2, CR-4)
for p in "${CARRY_FIXED[@]}"; do
  printf '%s' "$HANDLED" | grep -qxF -- "$p" && continue
  HANDLED="$HANDLED$p"$'\n'
  grep -qxF -- "$p" "$ELIGIBLE" 2>/dev/null \
    || { printf '%s\n' "HALT: $p was not cleared by the classify block — left untouched; undo that edit by hand"; exit 1; }
  git --literal-pathspecs add -- "$p" || { printf '%s\n' "HALT: cannot stage $p"; exit 1; }
  # doc-links.js: 0 = links resolve, 1 = a dead link (the only exit that undoes the fix), anything
  # else = the check could not run — HALT, staged as it is, rather than discard a fix over a tool error.
  LINKS_RC=0
  case "$p" in
    *.md) command node "$DOC_LINKS" --file "$p"; LINKS_RC=$? ;;
  esac
  # criteria-drift.js against HEAD: exit 0 reports changed[] (empty when clean), exit 1 is
  # `no-criteria` (not a work-item document — nothing to judge), anything else could not run.
  # A tick is not a change. `appended` (a new continuation line under an unchanged criterion) is an
  # evidence note and carries; `reworded`, `added` and `removed` are amendments no 5c fix may make.
  # On task.174 an evidence note appended to the criterion's OWN line read as `reworded`, and the
  # DoD AC agent failed the criterion as an unapproved amendment (obs #147).
  REWRITTEN=""
  if [ "$LINKS_RC" -eq 0 ]; then
    case "$p" in
      *.md)
        DRIFT_RC=0
        DRIFT=$(command node "$CRITERIA_DRIFT" --doc "$p" --base HEAD --json) || DRIFT_RC=$?
        if [ "$DRIFT_RC" -eq 0 ]; then
          REWRITTEN=$(printf '%s' "$DRIFT" | command node -e '
            let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
              const r = JSON.parse(s);
              process.stdout.write((r.changed || []).filter((c) => c.kind !== "appended")
                .map((c) => `${c.id} (${c.kind})`).join(", "));
            });') || DRIFT_RC=3
        fi
        if [ "$DRIFT_RC" -ne 0 ] && [ "$DRIFT_RC" -ne 1 ]; then
          git --literal-pathspecs restore --staged -- "$p" \
            || { printf '%s\n' "HALT: criteria-drift.js could not judge $p, and $p is STILL STAGED — unstage it by hand"; exit 1; }
          printf '%s\n' "HALT: criteria-drift.js could not judge $p (rc $DRIFT_RC) — the edit is kept, unstaged"; exit 1
        fi ;;
    esac
  fi
  if [ "$LINKS_RC" -eq 0 ] && [ -n "$REWRITTEN" ]; then
    printf '%s\n' "NOT CARRIED: $p — the 5c edit changed criterion text: $REWRITTEN; tick the box only, and put evidence on an indented line under it; the 5c edit is undone, finding recorded"
    git --literal-pathspecs checkout HEAD -- "$p" || { printf '%s\n' "HALT: cannot restore $p"; exit 1; }
  elif [ "$LINKS_RC" -eq 0 ]; then
    CARRIED+=("$p")
  elif [ "$LINKS_RC" -ne 1 ]; then
    # Unstaged, edit kept: staged, a resume would carry a fix whose check never ran (QA-3, CR-2).
    git --literal-pathspecs restore --staged -- "$p" \
      || { printf '%s\n' "HALT: doc-links.js exited $LINKS_RC on $p, and $p is STILL STAGED — unstage it by hand"; exit 1; }
    printf '%s\n' "HALT: doc-links.js exited $LINKS_RC on $p — the check did not run; the edit is kept, unstaged"; exit 1
  else
    printf '%s\n' "NOT CARRIED: $p — a dead link; the 5c edit is undone, finding recorded"
    git --literal-pathspecs checkout HEAD -- "$p" || { printf '%s\n' "HALT: cannot restore $p"; exit 1; }
  fi
done
# This block commits nothing and pushes nothing. If HEAD moved, something here did.
[ "$(git rev-parse HEAD)" = "$HEAD_BEFORE" ] || { printf '%s\n' "HALT: HEAD moved during the 5c carry — nothing may commit before 6a"; exit 1; }
printf '%s\n' "Carried to 6a: ${CARRIED[*]}"
```

Write the block's last line onto the cycle's QA Cycle entry as `**Carried to 6a**: {paths}`, and
record every `NOT CARRIED` and `record` line there as a finding not fixed. The implementation
report itself is still Step 8's. A PreCompact pause after this block commits the report alone and
leaves the set staged. The resume contract's working-tree probe sets the set aside (staged, nothing
unstaged on top, and either the work item's review report or a path in the eligible list above)
instead of halting on it. A resume into Step 7 then finds the set still staged and 6a carries it,
because the index is durable across processes. **A crash is different:** the implementation report
still holds this cycle's uncommitted entries, the probe HALTs on it as class (c), and the 5c set stays
staged for whoever resolves the HALT.

The gate budget is **shared**, not additional. A run whose review returns REQUEST CHANGES
therefore consumes a cycle it would not have consumed before, and can reach Loop Escalation on a
run that previously exited clean; at `N == QA_MAX_CYCLES` it escalates with the review's findings unfixed. That is the gate working, not a regression — and the escalation
path already exists.

#### Invoking `/qa-fix` on a REQUEST CHANGES verdict, or a CONCERNS with an open coverage finding

Both arrive here and are handled identically: the same Remaining Work Status block, the same
invocation with `pr_review=`, the same cycle accounting (5b's step 7 increments the counter). A
coverage finding is often `medium` or `low`, and two things make sure it is worked rather than
dropped: the findings ingester carries `severity` as-is (`qa-findings-ingester-prompt.md`), so it
enters `/qa-fix`'s Findings Summary at its own severity, and `/qa-fix` Step 2 has a priority row for
pr-review `coverage` findings **at any severity** (with the matching Step 1b sentence). Without that
row a `medium` coverage finding had no place in the ladder, `/qa-fix` changed nothing, and 5b step
0's no-change HALT fired on a gap that was real.

**Remaining Work Status block (required, before re-entering 5b).** Emit the block with the
position line `Steps 5–6/8 — QA LOOP ⏳ review requested changes, cycle {CYCLE}/5` before the
invocation below — the second of the two firing points this section owns.

The ordinary 5b invocation passes the latest **gate file**, and on no route into 5c does that
gate carry the review's findings. Pass the **PR review report** as well:

```
Skill(qa-fix, args="gate={gate-file-path} pr_review={pr-review-report-path}")
```

qa-fix selects the newest `*.pr-review.*.md` for its findings ingester for exactly this reason (see
`qa-findings-ingester-prompt.md`) — and only while no gate newer than the one the report reviewed
exists, so once the next 5a writes a fresh gate the report is retired rather than re-read as open
work on every later cycle. The ingester treats a finding whose rendered severity field reads
`high` as equivalent to a HIGH gate `top_issue` — the report carries no `severity:` key, and the
ingester warns by name against searching for one. Without both halves of this — the selection and the passed path — qa-fix reads a
clean gate, finds nothing, changes nothing, and 5b step 0 HALTs reporting the issues as unfixable
when in fact they were never delivered.

> **What the gate carries differs by route, and on no route is it the work.** Four shapes arrive
> here:
>
> | Gate | `top_issues[]` | Is it the fix target? |
> | :--- | :--- | :--- |
> | `PASS` (route 1) | no open entry — empty, or only `status: closed` entries | — nothing to mistake |
> | `WAIVED` (route 1) | its HIGH entries, with `waiver.active: true` | **No.** They were waived on purpose; the outcome-branching list above says re-running qa-fix on them "would churn against an intentionally-waived gate" |
> | `CONCERNS` (route 2, the Diminishing-returns exit) | the test-machinery residue that exit declined to fix, stamped `status: closed` and carried to `recommendations.future` (a gate written before obs #215 may still show it open) | **No.** Leave it where the exit put it — the gate's `recommendations.future` and the work item |
> | `CONCERNS` (route 3, no open entry) | empty, or only `status: closed` entries | — nothing to mistake; the reservation lives in `nfr_validation` and `status_reason` |
>
> **Only the review's findings are the work**, and they arrive in the `pr_review=` report, not in the
> gate. Working a gate's carried entries instead re-does what was waived, or resumes refining the
> pins — the behaviour the Diminishing-returns exit exists to end, re-entered through the back door.
>
> Nothing mechanical prevents either: `/qa-fix`'s priority order picks up whatever `top_issues[]`
> holds, so **the instruction is the whole guard.**

> **REQUEST CHANGES re-enters 5b, not 5a.** The gate for this cycle has already been written and
> read; what is wanted is a fix pass against the review's findings, after which the loop returns to
> 5a for a fresh gate in the normal way. Entering at 5a instead would re-run QA against an unchanged
> tree and re-derive the gate that just passed.

#### Signal the `ready-for-merge` stage

Only on **APPROVE** or a **CONCERNS** that exits — never on REQUEST CHANGES, or on a CONCERNS with
an open coverage finding, both of which are still inside the loop. With `NO_PR=yes`, not here: it fires
from **After the loop: open the PR**, once the PR exists.
When `TRACKER_ISSUE` is set, branch on `TRACKER` — the same shape as the `changes-requested` signal
in 5b, which has always covered both:

```bash
# TRACKER=jira
node .agents/skills/{develop-story|develop-task|develop-bug}/references/jira-stage.js \
  --issue {TRACKER_ISSUE} --stage ready-for-merge --json

# TRACKER=github
node .agents/skills/{develop-story|develop-task|develop-bug}/references/gh-stage.js \
  --issue {TRACKER_ISSUE} --stage ready-for-merge --json
```

Like `in-qa`, this stage is **off by default** and opted into per issue type in the workflow record;
`reason: "stage-disabled"` is the expected outcome on a board without a merge-queue column.
Non-blocking either way.

Note the ordering: this fires once the review has cleared, still **before** Step 7. Step 7 is what
moves the issue to `done`, and it runs while the PR is still open — merging happens later, by hand
or via `/develop-next`. A board that wants a card to sit in a merge queue until the PR actually
lands should leave `done` to a human, not turn this stage off.

> **This block moved here from 5a's Outcome branching with task 77.** It used to fire the moment
> the gate read PASS, which advertised a card as merge-ready while the run could still loop back
> into `/qa-fix`. It now fires only once nothing can send the run backwards.

#### Record the outcome

Write the verdict into this cycle's `### QA Cycle {N}` entry on the `**PR Review**` row, and record
the report path in the implementation report. Then emit the Step 7 transition block with
`Steps 5–6/8 — QA LOOP ✅ complete ({N} cycles, {gate}, PR review {verdict})`.

---

## After the Loop: Open the PR (`openPr: late`)

Only with `NO_PR=yes`, after 5c returned APPROVE or a CONCERNS that exits, and its carry has run.
Do these in order; the lock stays at step 5 until the PR is open.

1. **Record the reviewed commit, then commit what is left.** The block below notes on the lock the
   commit the review cleared, and the content of the carry's staged fixes; values already there are
   kept, so a re-run after a HALT does not move them. The readiness script reads both: it reports every
   merge since, and refuses any other work committed since.

   ```bash
   # The commit the review cleared, and the staged fixes it carried (task.394). Kept when already recorded.
   LOCK=.claude/state/develop-pipeline.lock
   BLOBS=$(git -c core.quotePath=false diff --cached --raw --no-renames --abbrev=40 \
       | jq -Rn '[inputs | split("\t") | {(.[1]): [.[0] | split(" ")[3]]}] | add // {}') \
     && TMP=$(mktemp "$LOCK.XXXXXX") \
     && jq --arg h "$(git rev-parse HEAD)" --argjson b "$BLOBS" \
          'if .reviewed_head then . else .reviewed_head = $h | .reviewed_blobs = $b end' "$LOCK" > "$TMP" \
     && mv "$TMP" "$LOCK" \
     || { rm -f "$TMP"; echo "HALT: the lock was not updated with reviewed_head"; exit 1; }
   ```

   Then commit the review report, any doc fixes the carry staged, and the implementation report with
   `/commit-changes --scope {work-item-dir}`. Under `early` they ride `/finalise`'s commit; here the
   branch must be clean before it is pushed.
2. **Run the Readiness Step** of `develop-pipeline-step-4-create-pr.md#readiness-step` (it reads
   `reviewed_head` from the lock), with its table
   and its rule: any `reason` but `ready` stops the PR from opening. On a HALT here the branch is
   pushed by the HALT itself, and no PR opens.
3. **One more review cycle when the review is out of date.** It is when the record's `reason` is
   `unreviewed-commits`, or its `merged` is `true` and its `overlap` is not empty. Log which, clear
   the recorded commit so the next pass records its own, and return to **5a** for one more cycle. It
   counts against the gate budget like any other: at `N == QA_MAX_CYCLES`, escalate instead.

   ```bash
   # The review that cleared is out of date: forget which commit it was (task.394).
   LOCK=.claude/state/develop-pipeline.lock
   TMP=$(mktemp "$LOCK.XXXXXX") \
     && jq 'del(.reviewed_head, .reviewed_blobs)' "$LOCK" > "$TMP" \
     && mv "$TMP" "$LOCK" \
     || { rm -f "$TMP"; echo "HALT: reviewed_head was not cleared on the lock"; exit 1; }
   ```
4. **Open the PR**: invoke `/create-pr` as `develop-pipeline-step-4-create-pr.md#invoke-create-pr`
   sets out, then write the lock's `pr_url` and do that document's Post-PR Steps and tracker updates
   (`in-review`).
5. **Signal `ready-for-merge`** (the block in 5c above).
6. **Post one summary comment on the PR**: write `.claude/state/comment-body.md` with the file tool —
   one row per QA cycle (gate result, issues found, fixes applied, commit) and the 5c verdict, from
   the report's QA Cycle entries — and post it in a later call, through the access gate:
   `source .agents/skills/{develop-story|develop-task|develop-bug}/references/resolve-platform.sh || exit 1`
   then `tracker_write gh pr comment {PR_NUMBER} --body-file .claude/state/comment-body.md`
   (Bitbucket: the PR comment API, as `/create-pr` uses it). A failure is logged and does not stop the run.

Then go on to Step 7 as usual.

---

## Loop Escalation (shared)

**Two triggers reach this block, and they share everything below except the heading and the
opening sentence.** There is deliberately no second escalation path: same artifact, same
commit-and-HALT shape, one set of templates.

> **The Diminishing-returns exit is not one of them, and the distinction is the whole reason that
> exit exists.** It ends a loop that *finished working* — zero HIGH across two consecutive gates,
> residue entirely machinery — and it hands to 5c and then Step 7. It writes no escalation entry and
> raises no HALT. A reader who finds a run that stopped at cycle 3 with a `CONCERNS` gate must be
> able to tell which of the two happened; the `**Loop exit**` row that exit writes into the cycle's
> QA Iteration History entry is what tells them, and it says so in words rather than leaving it to be
> inferred from the absence of an escalation entry.

| Trigger               | Entry heading           | Fires when                                                                                                             |
| --------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Loop limit**        | `QA Loop Limit Reached` | Gate `QA_MAX_CYCLES` (or its 5c review) would route to a fix — because no gate read clean, or because 5c returned REQUEST CHANGES — and the budget is spent, so no fix runs. The escalation is written at 5a or 5c of cycle `N = QA_MAX_CYCLES`, with that gate's findings open and unfixed, on a head that gate read. |
| **Convergence stall** | `QA Loop Not Converging` | The **Convergence check** above tripped — cycle ≥ 3, and the HIGH count failed to strictly decrease across two consecutive cycles. |

**The loop limit is written at 5a or 5c, never after a fix.** The budget test sits where the loop
routes to 5b (Outcome branching, and §5c's REQUEST CHANGES arm), so by the time the trigger fires, no
5b of cycle `N` has run: the head is the one gate `N` read. Overwrite cycle `N`'s `**Action**` row
with `Escalating — loop limit reached` — **and only that row**: cycle `N`'s `**PR Review**` stays as
written, which on the loop-limit-via-review path is a real `REQUEST CHANGES` the escalation entry
quotes. The Action overwrite is not optional: the resume contract's 5c sub-state table keys the
"left the loop through escalation" row on it, and the Convergence trip already writes its own value
the same way. (Task.244 removed the route-2c half-cycle that used to be evaluated here: a budget
that ends on a gate has no ungated fix to grant a gate to.)

Before halting, write a thorough escalation entry in the Issues Log. Use the template for the
work item type, substituting the heading and opening sentence for the trigger that fired, and
listing the cycles that actually ran (`{N}`, which is `QA_MAX_CYCLES` on the loop limit, and usually
3 on a convergence stall).

**5c adds no third trigger.** A REQUEST CHANGES verdict at `N == QA_MAX_CYCLES` escalates through the
**Loop limit** trigger above like any other, with the review's findings unfixed. There is still exactly one escalation path. Where a cycle was consumed
by a review rather than by a failing gate, say so in **What was attempted per cycle** — the final
gate may read `PASS` while the run still escalated, and an entry that does not explain that reads as
a contradiction to whoever picks it up.

#### develop-story escalation template

```
### {QA Loop Limit Reached | QA Loop Not Converging} — {YYYY-MM-DD}

{Loop limit:        The pipeline ran {QA_MAX_CYCLES} qa-story gates and {QA_MAX_CYCLES - 1} qa-fix cycles without a clean PASS; the last gate's findings are unfixed.}
{Loop limit via review: The pipeline completed {QA_MAX_CYCLES} cycles. The final gate read {status},
                    but Step 5c returned REQUEST CHANGES on cycle(s) {list}, so the run never
                    cleared the loop's exit gate.}
{Convergence stall: The pipeline stopped after {N} qa-story/qa-fix cycles: the HIGH finding
                    count failed to strictly decrease across two consecutive cycles, so the
                    loop was no longer converging. The remaining findings are NOT accepted —
                    they are handed over below.}

**Final gate status**: {status}
**HIGH findings per cycle**: {HIGH_1}, {HIGH_2}, … {HIGH_N} — {flat from cycle {i} onward / still rising}
                    {when the lock has convergence_from_cycle: {HIGH_1}, … {HIGH_b} | {HIGH_b+1}, … {HIGH_N} — grant at cycle {b}}
{Convergence stall only:
**Flat-count reading**: {stall | discovery} — {file}: {mechanism}[; {file}: {mechanism} …], cycle {N-1} vs cycle {N}}
**Remaining issues** (from final gate file):
{List each top_issue: description, severity, file (from the entry's `file:` key)}

**What was attempted per cycle**:
- Cycle 1: {fixes applied}
- Cycle 2: {fixes applied}
- Cycle 3: {fixes applied}
- {…through cycle {N}}

**Likely root cause**: {Assessment — e.g., architectural mismatch, missing test
infrastructure, acceptance criteria that cannot be met with current approach; on a
convergence stall, say which file the fixes kept circling and why patching it stopped
working}

**Third-strike files**: {the files the comparison the resumed 5b will run prints (filling rule 1)
— struck, or one strike from the third-strike rule, as filling rule 1's table says — each with its
mechanism read from its `finding:` texts — or "none"}

**Owner decisions pending**: {the open owner-only entry ids; the files HIGH on the last two gates —
filling rule 4 — or "none"}

**Recommended next steps**:
1. {Specific action. For each third-strike file: delete, replace or waive the struck mechanism,
   naming it — never a patch to it, which the resumed run refuses (filling rule 1). On a discovery
   reading: say the earlier fixes held and this HIGH is new ground, so a grant buys new ground, not
   another try at the same defect}
2. {Specific action}
3. {Specific action — e.g., update story if issues reflect out-of-scope requirements}
```

#### develop-task escalation template

```
### {QA Loop Limit Reached | QA Loop Not Converging} — {YYYY-MM-DD}

{Loop limit:        The pipeline ran {QA_MAX_CYCLES} qa-task gates and {QA_MAX_CYCLES - 1} qa-fix cycles without a clean PASS; the last gate's findings are unfixed.}
{Loop limit via review: The pipeline completed {QA_MAX_CYCLES} cycles. The final gate read {status},
                    but Step 5c returned REQUEST CHANGES on cycle(s) {list}, so the run never
                    cleared the loop's exit gate.}
{Convergence stall: The pipeline stopped after {N} qa-task/qa-fix cycles: the HIGH finding
                    count failed to strictly decrease across two consecutive cycles, so the
                    loop was no longer converging. The remaining findings are NOT accepted —
                    they are handed over below.}

**Final gate status**: {status}
**HIGH findings per cycle**: {HIGH_1}, {HIGH_2}, … {HIGH_N} — {flat from cycle {i} onward / still rising}
                    {when the lock has convergence_from_cycle: {HIGH_1}, … {HIGH_b} | {HIGH_b+1}, … {HIGH_N} — grant at cycle {b}}
{Convergence stall only:
**Flat-count reading**: {stall | discovery} — {file}: {mechanism}[; {file}: {mechanism} …], cycle {N-1} vs cycle {N}}
**Remaining issues** (from final gate file):
{List each top_issue: description, severity, file (from the entry's `file:` key)}

**What was attempted per cycle**:
- Cycle 1: {fixes applied}
- Cycle 2: {fixes applied}
- Cycle 3: {fixes applied}
- {…through cycle {N}}

**Likely root cause**: {Assessment — e.g., architectural mismatch, missing test
infrastructure, success criteria that cannot be met with current approach; on a
convergence stall, say which file the fixes kept circling and why patching it stopped
working}

**Third-strike files**: {the files the comparison the resumed 5b will run prints (filling rule 1)
— struck, or one strike from the third-strike rule, as filling rule 1's table says — each with its
mechanism read from its `finding:` texts — or "none"}

**Owner decisions pending**: {the open owner-only entry ids; the files HIGH on the last two gates —
filling rule 4 — or "none"}

**Recommended next steps**:
1. {Specific action. For each third-strike file: delete, replace or waive the struck mechanism,
   naming it — never a patch to it, which the resumed run refuses (filling rule 1). On a discovery
   reading: say the earlier fixes held and this HIGH is new ground, so a grant buys new ground, not
   another try at the same defect}
2. {Specific action}
3. {Specific action — e.g., update task if issues reflect out-of-scope requirements}
```

#### Filling the escalation entry — rules both templates share

A recommendation written at a halt must already obey the rules the resumed run will apply (obs #71).
Four lines of the entry carry that, and each is filled from evidence on disk, not from memory:

1. **Third-strike files — run the comparison the resumed 5b will run.** Use the `high_files()`
   function under **Third-strike rule — replace, do not patch again** (above; do not copy it). Which
   gates it compares depends on where the grant re-enters (`grant-qa-cycles.sh`'s `reenter_at=`):

   | Halt | Re-enters at | The resumed 5b compares | Run now | List each file printed as |
   | --- | --- | --- | --- | --- |
   | Convergence stall | 5b | gates N-2, N-1, N | that rule's three-gate `comm -12` block | struck |
   | Loop limit (either form) | 5b (or 5a when code moved since gate N) | gates N-2, N-1, N | that rule's three-gate `comm -12` block | struck |

   A loop-limit halt is written at a gate, so a grant re-enters at 5b over the findings gate `N`
   left open (`grant-qa-cycles.sh` re-enters at 5a only when code moved since that gate), and the
   resumed 5b runs the same three-gate comparison a stall does. List the files that block prints as
   struck. When the grant does re-enter at 5a, a file that is HIGH in gates N-1 and N is struck the
   moment the resumed review finds it again; run `comm -12 <(high_files "$GATE_N1") <(high_files "$GATE_N")`
   as well and list its files as one strike from the rule.

   For each file listed, name the mechanism from its `finding:` texts, as that rule already
   requires, and make item 1 of *Recommended next steps* one of the rule's three permitted moves —
   **delete**, **replace** or **waive** — for that mechanism. Never recommend a patch for it. On a
   stall the resumed 5b forbids that move outright. On a loop limit, a patch the resumed review does
   not accept puts the file on its third strike, and 5b then refuses the next patch. Either way the
   escalation would be recommending a step the run will refuse (task.215, obs #71; task.239 bug.1).
   Too few gates for the comparison, or no file printed: write "none".
2. **Flat-count reading — Convergence stall only.** Compare each of cycle N's HIGH findings with
   cycle N-1's gate. **Stall**: at least one of them repeats. Its `file:` is in the previous gate's
   `high_files` output **and** its `finding:` names the same function or mechanism, or cites the
   previous fix. Name that one in the entry; if several repeat, name each. **Discovery**: none
   repeats. The earlier fixes held and the re-probe found something new (task.180, obs #19). The
   `file:` overlap is the checkable half; the mechanism is the author's reading, recorded beside it.
   Neither changes the trip: a person still decides. On a discovery reading, item 1 says the earlier
   fixes held and that a grant buys new ground, not another try at the same defect.
3. **HIGH findings per cycle — mark the grant boundary.** When the lock carries
   `convergence_from_cycle`, list every cycle and put `|` after cycle `convergence_from_cycle - 1`,
   so the reader sees which readings the trip counted.

4. **Owner decisions pending — ask the two engines, do not judge.** The budget fires before the
   **Owner-decision halt**, so the entry names what that halt would have asked: the open entry ids
   when `classifyOwnerOnly` answers `owner-only` for gate `N`, and the files
   `repeat-subject.mjs --severity high` prints for gates `N-1` and `N` over cycle `N-1`'s fix. A
   check that could not look is written as such, not as "none".

Set report status to `Escalated`. Invoke the `/commit-changes` skill to commit the implementation
report — **and, on a convergence stall or a loop limit, this cycle's gate `.yml` and QA report `.md`
alongside it** (gate N and QA report N), since both halt before 5b and so have no `fix(...)` commit
to carry them (see **Where the gate and QA report get committed** in 5b):

#### develop-story escalation commit

Suggested commit message: `docs(story.{P}.{E}.{S}): implementation report — qa loop escalation`

#### develop-task escalation commit

Suggested commit message: `docs(task.{id}): implementation report — qa loop escalation`

The terminal HALT block sends it out, deferred record commits included (`push-held.sh --site halt`).

#### develop-story HALT message

```
⚠️ Story Development Paused — {QA Loop Limit Reached | QA Loop Not Converging}

Story:               {story filename}
QA cycles completed: {N}
HIGH per cycle:      {HIGH_1}, {HIGH_2}, … {HIGH_N}
Final gate status:   {status}
Implementation Report: {report file path}

The implementation report contains a full breakdown of every issue and fix attempted.
On a convergence stall the remaining findings are outstanding, not accepted — the loop stopped
because it was no longer reducing them, which is a reason to look at them, not past them.
Options:
1. Fix remaining issues manually, then re-run /qa-story
2. Accept the residual (loop limit, non-FAIL gate only): re-run /develop-story and pick "Accept
   the residual" in Phase 0b — it records the waiver in the gate and resumes at Step 5c
   (/review-pr), then /finalise. A FAIL gate cannot be waived: grant more cycles (4), fix by hand
   (1), or leave the PR open behind a follow-up task
3. Update the story requirements if issues reflect unintended scope
4. Re-run /develop-story to resume with more cycles — Phase 0b offers
   "Resume the QA loop with {k} more cycles"; any /qa-story you run by hand in between is counted
   from its gate on disk
```

#### develop-task HALT message

```
⚠️ Task Development Paused — {QA Loop Limit Reached | QA Loop Not Converging}

Task:                {task filename}
QA cycles completed: {N}
HIGH per cycle:      {HIGH_1}, {HIGH_2}, … {HIGH_N}
Final gate status:   {status}
Implementation Report: {report file path}

The implementation report contains a full breakdown of every issue and fix attempted.
On a convergence stall the remaining findings are outstanding, not accepted — the loop stopped
because it was no longer reducing them, which is a reason to look at them, not past them.
Options:
1. Fix remaining issues manually, then re-run /qa-task
2. Accept the residual (loop limit, non-FAIL gate only): re-run /develop-task and pick "Accept
   the residual" in Phase 0b — it records the waiver in the gate and resumes at Step 5c
   (/review-pr), then /finalise. A FAIL gate cannot be waived: grant more cycles (4), fix by hand
   (1), or leave the PR open behind a follow-up task
3. Update the task requirements if issues reflect unintended scope
4. Re-run /develop-task to resume with more cycles — Phase 0b offers
   "Resume the QA loop with {k} more cycles"; any /qa-task you run by hand in between is counted
   from its gate on disk
```

> **Option 2 goes through 5c, not around it, and through one writer.** A loop that escalates never
> reaches Step 5c, so no `*.pr-review.*.md` exists. `/finalise` satisfies its "PR approved" column
> with a GitHub review decision or, when the host has none (a single-maintainer repository), with
> that report — reading APPROVE or CONCERNS. Taking option 2 straight to `/finalise` there produces
> a DoD gap. The review also reads the trail, and on task.180 it found five bug reports whose fixes
> later gates had verified but that no step had closed (obs #21).
>
> **The acceptance is recorded by `accept-qa-residual.sh`, never by hand (task.251).** Before it
> existed, option 2 could not succeed: the 5c lens refused the last cycle's
> `Escalating — loop limit reached` (task.238, twice; obs #115), and `develop-next` Step 3 refused
> the gate's still-`open` findings (task.250; obs #150). The writer records the decision where those
> readers already look: the highest gate becomes `WAIVED` with the owner as `approved_by` and each
> open finding `status: waived`; the cycle entry moves onto the accepting route
> (`**Action**: Proceeding to 5c (PR conformance review)`, `**Loop exit**` naming the decision); the
> lock re-enters at `qa_phase: 5c`. The run then leaves the loop on the existing `WAIVED` → 5c route.
> It refuses a `FAIL` gate and a not-converging escalation, whose findings are not accepted. Phase 0b
> offers it; the call and its reasons are the resume contract's **Re-entry after a QA loop
> escalation**, step 3b.
