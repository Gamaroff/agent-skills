---
name: qa-story
description: Use for comprehensive quality review during/after implementation. Performs adaptive test architecture review with conditional parallel agents based on story complexity. Uses direct tools for well-documented stories, spawns agents for complex/high-risk scenarios. Includes NFR validation (security, performance, reliability, maintainability) and requirements traceability mapping. Automatically performs re-review when previous gate has concerns or issues.
---

> **Status lifecycle**: see [`references/document-status-lifecycle.md`](references/document-status-lifecycle.md)

# QA Review

Comprehensive quality assurance review combining adaptive automated checks, test architecture assessment, non-functional requirements validation, and requirements traceability. Use this skill when reviewing implemented stories to ensure quality standards are met.

**Adaptive Review Strategy**: Intelligently chooses between direct tools (fast) and parallel agents (thorough) based on story size, complexity, and documentation quality. Completes review in single pass without waiting for user input.

**Re-Review Capability**: Automatically detects existing QA artifacts and performs re-review when previous gate has CONCERNS/FAIL or lists top_issues. Only skips re-review if gate is clean PASS with no issues.

## Lite Mode (Pipeline Contract)

When invoked from the `/develop-story` orchestrator, the call may be prefixed with the lite-mode directive. See `references/develop-pipeline-lite-mode.md` for trigger conditions, pipeline behaviour, and directive format.

**Effect on this skill**:

- Skip parallel agents in the Adaptive Review Strategy decision — use the **Lite mode** rule (rule 0 in the decision tree, direct tools only) regardless of story size or risk.
- **Phase 1.6 (Diff Code Review) still runs** — as a single read-only Explore subagent. It is the one exception to "skip parallel agents": it is not part of the Phase 1.5 parallel-agent set, and lite mode runs exactly one light code-review pass.
- **Phase 1.7 (Execute the Documented Commands) still runs** — scoped to blocks in the changed file. It is deterministic script execution, not an agent, so it costs nothing lite mode is trying to save; and it catches the class of defect an inspection-only review structurally cannot.
- All other phases (NFR, traceability, gate decision) run unchanged.
- Log the override in the QA report's Review Methodology section: `Adaptive strategy override: lite mode — direct tools only`.

If invoked outside the pipeline (no lite directive), the normal Adaptive Review Strategy applies.

**Waiver directive (task.201).** When a pipeline step was skipped with `--skip`, the `/develop-story`
orchestrator also prefixes a waiver directive naming the skip and its approver. Decide the gate as
usual; if the decision would be `PASS` or `CONCERNS`, write `gate: WAIVED` with the `waiver:` block
(`active: true`, the directive's `reason`, its `approved_by`) and keep `top_issues[]` as found. A `FAIL`
stays `FAIL`. The orchestrator checks the gate afterwards and re-invokes this skill if a skipped step's
gate reads `PASS`. Directive text: `references/develop-pipeline-lite-mode.md` §"Directive Passed to the
QA Skill".

## When to Use This Skill

- **Story Review**: When developer marks story as "Review" or "Ready for QA"
- **Re-Review**: When developer has addressed QA concerns and requests re-review (skill auto-detects)
- **NFR Validation**: Assessing security, performance, reliability, maintainability
- **Requirements Traceability**: Mapping acceptance criteria to test coverage
- **Code Quality Assessment**: Evaluating architecture, refactoring opportunities, technical debt

**Prerequisites**: Active PR exists for current branch. Review will halt if no PR found, unless a pipeline passed `pr=none base=<branch>`.

**Related Skills**:

- Before review, use `qa-planning` skill for upfront risk and test design
- After review, use `qa-gate` skill to create quality gate decisions

---

## Input Handling

**Flexible Invocation:**

You can invoke this skill with either:

- **A specific story file**: `story.1.178.8.example-feature.md`
- **A story directory**: `stories/story.1.178.8.example-feature/`

**Important**: Requires active PR for current branch. Review will halt if no PR found. See Prerequisites section.

**Optional Skill arg — caller-supplied traceability matrix:**

When invoked by the `develop-story` orchestrator, a pre-built traceability matrix may be passed via the Skill `args` field:

```
Skill(qa-story, args="traceability_matrix=<story-dir>/.summaries/qa-traceability-matrix.md")
```

When `traceability_matrix=<path>` is present in `args`:

1. Read the matrix file from `<path>`.
2. **Skip the Requirements Traceability Steps 1–4** (AC extraction, grep for spec/src files, coverage analysis, gap identification) — those were already performed by the Explore subagent.
3. Use the matrix table directly for coverage assessment and gap identification in the QA report and gate file.

When `traceability_matrix` arg is absent or the file at the path is unreadable: fall back to the existing internal traceability mapping (Steps 1–4 run in main context as before). Log: "No caller-supplied traceability matrix — performing internal mapping."

**Optional Skill arg — `pr=none base=<branch>`:** the run has no PR yet (`pipeline.openPr: late`). See **Running without a PR**, before the PR Existence Check. Only a pipeline passes it.

**Optional Skill arg — `record_criteria`:**

```
Skill(qa-story, args="traceability_matrix=<path> code_review_blocking=true record_criteria=<path>")
```

- `record_criteria=<path>` — the listing of criteria that say where their record lives. Write each record, and cite it in the gate, by the rule in `references/qa-record-criteria.md`.

**Optional Skill arg — `code_review_blocking` run-level override:**

When invoked by the `develop-story` orchestrator (pipeline-wide default), the call may pass:

```
Skill(qa-story, args="traceability_matrix=<path> code_review_blocking=true")
```

Set `CODE_REVIEW_BLOCKING_ARG` from the `code_review_blocking=` token in `args` (default empty when absent). It feeds the canonical resolution in **Phase 1.6 step 6 (Gate mapping)** so high-confidence code-review bugs gate the build (and thus get fixed in the qa-fix loop) without needing per-story frontmatter; a bug QA reproduces by execution gates at any confidence (step 5d). A story still opts **out** with `code_review_blocking: false` in its frontmatter (escape hatch). Absent for standalone runs → code review stays advisory unless the story opts in via frontmatter, except a bug QA reproduces by execution (step 5d).

**File Discovery Logic:**

When given a directory path:

1. List all files in the directory
2. Find the story file by pattern: `story.{P}.{E}.{S}.{name}.md`
3. Exclude files containing: `.qa.`, `.gate.`, or `.bug.`
4. If multiple story files found, use the one matching the directory name
5. If no story file found, HALT and ask user for the correct path

When given only a story ID (e.g., `story.1.336.1`) with no path, locate the story directory using the nested pattern: `${PRD_ROOT}/**/epics/*/stories/story.{P}.{E}.{S}.*`

**QA Artifacts Creation:**

When creating QA reports and gate files, they will be placed in the same directory as the story file with the appropriate naming:

- QA Report: `story.{P}.{E}.{S}.qa.{number}.{descriptive-name}.md`
- Gate File: `story.{P}.{E}.{S}.gate.{number}.{descriptive-name}.yml`
- Bug Reports: `story.{P}.{E}.{S}.bug.{number}.{description}.md`

**Example:**

```
Input: stories/story.1.178.8.example-feature/
Discovers: story.1.178.8.example-feature.md
Creates: story.1.178.8.qa.1.initial-review.md
Creates: story.1.178.8.gate.1.initial-review.yml
```

---

## Prerequisites

### Task List Initialization

**CRITICAL**: Before starting the review, use `TaskCreate` to register every phase as a tracked task. Mark each `in_progress` before starting and `completed` immediately after finishing. This prevents silently skipping steps.

| Task Subject                    | Description                                                              |
| ------------------------------- | ------------------------------------------------------------------------ |
| PR existence check              | Validate PR exists for current branch; store PR metadata                 |
| Check for existing QA artifacts | Detect re-review vs fresh review; read prior gate/report                 |
| Locate and read story/task      | Read story/task file, extract ACs, identify implementation files         |
| Run test architecture review    | Assess test coverage, co-location, co-coverage                           |
| Run diff code review            | Adversarially review the change-set diff for bugs + cleanups (Phase 1.6) |
| Execute documented commands     | Extract and run the skill's fenced bash blocks under bash + zsh (Phase 1.7) |
| Run NFR validation              | Evaluate security, performance, reliability, maintainability             |
| Run requirements traceability   | Map ACs to test evidence; identify gaps                                  |
| Write QA report                 | Create co-located `.qa.N.*.md` report file                               |
| Write gate YAML                 | Create co-located `.gate.N.*.yml` file                                   |
| Update story/task file          | Add QA Results section, update status, link artifacts                    |
| Create bug reports              | Create `.bug.N.*.md` files for HIGH/MEDIUM issues (if any)               |
| Post PR comment                 | Post QA summary to PR — `gh pr comment` on GitHub, REST on Bitbucket     |
| Communicate to user             | Output final summary with gate decision and next steps                   |

---

### Running without a PR (`pr=none base=<branch>`)

A pipeline under `openPr: late` reviews before the PR exists. Substitute the passed base into the
block below; a run with no `pr=none` leaves the placeholder, and the PR Existence Check behaves as
before (no PR: HALT).

```bash
# Where every base read in this skill looks first. Removed on each run, so an earlier run's base is
# never read by this one.
PR_NONE_BASE="{pr-none-base}"
mkdir -p .claude/state
rm -f .claude/state/qa-pr-none-base
case "$PR_NONE_BASE" in ''|*'{'*) ;; *) printf '%s\n' "$PR_NONE_BASE" > .claude/state/qa-pr-none-base; echo "NO_PR base=$PR_NONE_BASE" ;; esac
```

When it prints `NO_PR`: skip the PR Existence Check, and set `PR_NUMBER`, `PR_URL` and `PR_TITLE`
to empty. Then, later: run no CI read and write `CI: not read, no PR yet` in the QA report (never a
green), post no PR comment (item 6 — say so in the report), and every line that names the PR says
`no PR yet`. The tracker issue comment is posted as usual.

### PR Existence Check

**CRITICAL**: The qa-story skill requires an active pull request for the current branch, unless it printed `NO_PR` above.

**How PR Selection Works:**

- The skill finds the PR associated with your **current Git branch**, branching on `VCS`
- GitHub: `gh pr view` matches the PR whose `headRefName` equals your current branch; if several
  exist from the same branch, the most recent one is selected
- Bitbucket: the REST API's open pull request whose `source.branch.name` is your current branch —
  `gh pr view` cannot address a Bitbucket PR, so an unconditional call HALTed every Bitbucket run
  here (task.238)
- This ensures you're reviewing the PR for the branch you're currently working on

Before starting the review:

1. **Check for PR existence, and parse it** — one block, because each fenced block runs as its own
   shell and a `PR_JSON` set in one is empty in the next:

   ```bash
   source references/resolve-platform.sh || exit 1
   CURRENT_BRANCH=$(git branch --show-current)

   if [ "$VCS" = "bitbucket" ]; then
     # The same coordinates and credential Review Completion item 6 derives.
     BB_PATH=$(git remote get-url origin | sed -E 's|.*bitbucket\.org[:/]||; s|\.git$||')
     BB_WORKSPACE=$(echo "$BB_PATH" | cut -d'/' -f1)
     BB_REPO=$(echo "$BB_PATH" | cut -d'/' -f2)
     BB_API="https://api.bitbucket.org/2.0"
     source references/bitbucket-auth.sh || exit 1
     PR_JSON=$(curl -s -G "${BB_CURL_AUTH[@]}" \
       "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests" \
       --data-urlencode "q=source.branch.name=\"${CURRENT_BRANCH}\" AND state=\"OPEN\"" \
       | jq -c '.values[0] // empty | {url: .links.html.href, state: .state, title: .title, number: .id}')
   else
     PR_JSON=$(gh pr view --json url,state,title,number 2>/dev/null)
   fi

   if [ -z "$PR_JSON" ]; then
     echo "⚠️ No pull request found for branch: $CURRENT_BRANCH"
     echo ""
     echo "QA Review requires a pull request to post results."
     echo ""
     echo "Options:"
     echo "1. Use /create-pr skill"
     echo "2. Push changes: git push -u origin $CURRENT_BRANCH"
     echo ""
     echo "Once PR is created, re-run /qa-story"
     exit 1
   fi

   PR_URL=$(printf '%s' "$PR_JSON" | jq -r '.url')
   PR_STATE=$(printf '%s' "$PR_JSON" | jq -r '.state')
   PR_NUMBER=$(printf '%s' "$PR_JSON" | jq -r '.number')
   PR_TITLE=$(printf '%s' "$PR_JSON" | jq -r '.title')
   echo "VCS=$VCS PR_NUMBER=$PR_NUMBER PR_STATE=$PR_STATE PR_URL=$PR_URL"
   ```

2. **Bitbucket finds only an open PR**, so `PR_STATE` there is `OPEN`. Review Completion item 6
   derives the Bitbucket coordinates again with the same commands rather than reading these
   variables from another shell.

3. **Handle PR state:**
   - **OPEN**: ✅ Proceed with review
   - **MERGED**: ⚠️ Warn user but continue (comment will be posted to merged PR)
   - **CLOSED**: ⚠️ Warn user but continue (comment will be posted to closed PR)
   - **No PR**: ❌ Halt and provide guidance

4. **Display PR status:**

   ```bash
   if [ "$PR_STATE" = "MERGED" ]; then
     echo "⚠️ Warning: PR #$PR_NUMBER is already MERGED"
     echo "   Title: $PR_TITLE"
     echo "   Comment will still be posted, but PR is merged."
     echo ""
   elif [ "$PR_STATE" = "CLOSED" ]; then
     echo "⚠️ Warning: PR #$PR_NUMBER is CLOSED"
     echo "   Title: $PR_TITLE"
     echo "   Comment will still be posted, but PR is closed."
     echo ""
   elif [ "$PR_STATE" = "OPEN" ]; then
     echo "✅ Found PR #$PR_NUMBER: $PR_TITLE"
     echo "   State: $PR_STATE"
     echo "   URL: $PR_URL"
   fi
   ```

5. **Store PR metadata:**
   Store PR_URL, PR_STATE, PR_NUMBER, PR_TITLE for use in "Review Completion" section

---

## QA Re-Review Logic

**CRITICAL**: Before starting a new review, check if QA artifacts already exist for this story.

### Re-Review Decision Process

After finding the story file and validating PR exists:

1. **Check for existing QA artifacts:**

   ```bash
   # Find existing gate files in story directory
   STORY_DIR=$(dirname "$STORY_FILE")
   # The current gate is the HIGHEST-numbered one, and the number has ONE definition — the bundled
   # qa-cycle.sh (task.121). It refuses (rc 1, empty) when no numbered gate exists, which is the
   # first-review case. The FILE comes from the same helper's --path mode (task.158): the
   # name-glob lookup it replaced missed a zero-padded gate.02, and took the first of two
   # files silently. A cycle that no ONE regular file carries is refused, never read as "no gate".
   PRIOR_CYCLE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" 2>/dev/null); rc=$?
   [ "$rc" -le 1 ] || { echo "⚠️  qa-cycle.sh not runnable (rc=$rc) — check the path" >&2; exit 1; }
   LATEST_GATE=""
   if [ -n "$PRIOR_CYCLE" ]; then
     LATEST_GATE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" --path gate); rc=$?
     [ "$rc" -eq 0 ] || { echo "⚠️  qa-cycle.sh --path gate refused cycle $PRIOR_CYCLE (rc=$rc) — resolve the gate files named above, then re-run" >&2; exit 1; }
   fi
   ```

2. **If gate file exists, read and analyze:**

   ```bash
   # Bound in THIS shell: the step-1 block that resolved it is another shell, and an unbound read
   # here silently takes the no-gate branch (task.135 QA cycle 2 probe).
   # Validate the input before deriving from it: unbound, dirname "" is ".", no gate is found, and
   # every signal below silently reads "no prior gate" (task.135 QA cycle 3, CR3-1).
   [ -f "$STORY_FILE" ] || { echo "HALT: STORY_FILE ('$STORY_FILE') is not a file — bind this skill's work-item path in this shell"; exit 1; }
   STORY_DIR=$(dirname "$STORY_FILE")
   # The two-call pattern step 1 uses (task.168, 5c CR-1). qa-cycle.sh exits 1 for "no gate file",
   # for "gate files with no cycle number" and, under --path, for "two files claim one cycle"; only
   # the first is a first review. Its own reason tells them apart, so it is read rather than dropped:
   # the one refusal that means "first review" is let through, every other refusal is a HALT that
   # prints the helper's line (QA cycle 1, CR-3). The selection itself stays the helper's — no glob
   # here duplicates it (task.158).
   if [ -z "${LATEST_GATE:-}" ]; then
     GATE_CYCLE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" 2>&1); rc=$?
     [ "$rc" -le 1 ] || { echo "HALT: qa-cycle.sh not runnable (rc=$rc) — check the bundled path"; exit 1; }
     if [ "$rc" -eq 0 ]; then
       LATEST_GATE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" --path gate); rc=$?
       [ "$rc" -eq 0 ] || { echo "HALT: qa-cycle.sh refused cycle $GATE_CYCLE (see its line above) — resolve the gate files, then re-run"; exit 1; }
     else
       case "$GATE_CYCLE" in
         *"no gate file in"*) : ;;   # a first review — nothing to bind
         *) printf '%s\n' "$GATE_CYCLE"; echo "HALT: qa-cycle.sh could not derive the QA cycle (see its line above) — resolve the gate files, then re-run"; exit 1 ;;
       esac
     fi
   fi
   if [ -n "$LATEST_GATE" ]; then
     GATE_STATUS=$(grep '^gate:' "$LATEST_GATE" | awk '{print $(2)}')
     HAS_ISSUES=$(grep -c '^  - issue:' "$LATEST_GATE")

     echo "📋 Found existing QA review: $LATEST_GATE"
     echo "   Gate Status: $GATE_STATUS"
     echo "   Issues Found: $HAS_ISSUES"
   fi
   ```

3. **Decide whether to re-review:**

   **Skip re-review (exit with success message) when:**
   - Gate status is `PASS`
   - AND `top_issues` list is empty (no issues found)
   - Message: "✅ Story already has clean PASS gate with no concerns. Re-review not needed."

   **Perform re-review when ANY of these conditions:**
   - Gate status is `CONCERNS` or `FAIL` or `WAIVED`
   - OR `top_issues` list has items (even if gate is PASS)
   - OR no gate file exists (first review)
   - Message: "🔄 Performing QA re-review (previous gate: $GATE_STATUS with $HAS_ISSUES issues)"

4. **For re-reviews, determine next QA artifact number:**

   ```bash
   # Find highest existing QA number
   LATEST_QA_NUM=$(find "$STORY_DIR" -maxdepth 1 -name "story.*.qa.*.md" 2>/dev/null | \
                   sed -E 's/.*\.qa\.([0-9]+)\..*/\1/' | \
                   sort -n | tail -1)

   if [ -n "$LATEST_QA_NUM" ]; then
     NEXT_QA_NUM=$((LATEST_QA_NUM + 1))
   else
     NEXT_QA_NUM=1
   fi

   echo "📝 Creating QA report #$NEXT_QA_NUM"
   ```

5. **Re-review focus areas:**
   - Reference the previous QA report and gate file
   - Focus specifically on whether previous concerns were addressed
   - Check if new issues were introduced
   - Verify fixes don't break existing functionality
   - Update gate decision based on current state

### Re-Review Report Structure

When performing a re-review (QA #2, #3, etc.), include this section at the top of the QA report:

```markdown
## Re-Review Context

**Previous QA Review**: [story.{P}.{E}.{S}.qa.{prev_num}.{name}.md]
**Previous Gate**: {PASS/CONCERNS/FAIL} (Quality Score: {score}/100)
**Previous Issues**: {count} ({high} HIGH, {medium} MEDIUM, {low} LOW)

### Issues from Previous Review

1. **Issue 1**: {title} - Status: ✅ FIXED / ⚠️ PARTIAL / ❌ NOT FIXED
   - Previous concern: {description}
   - Current status: {verification notes}

2. **Issue 2**: {title} - Status: ✅ FIXED / ⚠️ PARTIAL / ❌ NOT FIXED
   - Previous concern: {description}
   - Current status: {verification notes}

### Re-Review Scope

This review focuses on:

- Verifying all previous concerns were addressed
- Checking for regression or new issues introduced by fixes
- Re-assessing NFR compliance after changes
- Validating test coverage for bug fixes
```

**A reviewer time written here is measured, not recalled** — dispatch and return from `date -u`, a
duration from the completion notice's `duration_ms`, or `(not measured)`. The rule:
[`references/develop-pipeline-autonomous-defaults.md`](references/develop-pipeline-autonomous-defaults.md#subagents--unavailable-failed-slow) §Subagents (obs #230).

**And record the scope decision as one line in Review Methodology**, per
[`references/qa-re-review-scope.md`](references/qa-re-review-scope.md):

```
Re-review scope: unscoped (prior gate failed on security)
Re-review scope: files changed since gate {N} (head {12-hex}; {k} files) — default
Re-review scope: unscoped — prior gate carries no head: (schema 1)
```

Naming the scope is what makes a quiet cycle auditable. Without it, "we found nothing" and "we did
not look" are the same sentence.

### Close or reopen the bug reports this re-review verified

Re-reviews only. For each co-located bug report still at **Ready for QA**, act on the row the
Re-Review Context gives its finding: `✅ FIXED` → close it; `⚠️ PARTIAL` or `❌ NOT FIXED` →
reopen it. One call per bug sets the status wherever the report carries it (frontmatter
`status:`, the `**Status**` header line, or both) and appends the Status History row, in one
write:

```bash
command node .agents/skills/qa-story/references/status-history.js --file "{bug-file}" --set-status \
  --status "{closed or reopened}" --date "$(date -u +%Y-%m-%d)" --changed-by qa-story \
  --notes "{Verified or Not fixed} by {this cycle's QA report filename}" --json
```

Read `reason`: `updated` is done. `no-status-field` (exit 1) means the report carries neither
field, so nothing was written; name it in the QA report. `usage` (exit 2) means the call is wrong.
Stage each bug report with the gate and QA report, so the cycle's commit carries it.

The bug lifecycle has QA move a fixed bug from Ready for QA to Closed or Reopened, and until this
step nothing did: task.180 ended with five bug reports at Ready for QA whose fixes later gates had
verified, found only by the PR review (obs #21). A bug left at Ready for QA after the gate that
verified it reads as open to every later reader.

### Example Re-Review Scenarios

**Scenario 1: Clean PASS → Skip**

```yaml
# Previous gate file
gate: PASS
top_issues: [] # Empty
```

Action: Display message and skip re-review.

**Scenario 2: PASS with concerns → Re-review**

```yaml
# Previous gate file
gate: PASS
top_issues:
  - issue: "Task 2 checkboxes not marked"
    severity: medium
    file: "docs/stories/story.1.1.3.auth/story.1.1.3.auth.md"
```

Action: Perform re-review to check if checkboxes are now marked.

**Scenario 3: CONCERNS/FAIL → Re-review**

```yaml
# Previous gate file
gate: CONCERNS
top_issues:
  - issue: "Integration tests missing"
    severity: medium
    file: "apps/api/src/auth/auth.controller.spec.ts"
  - issue: "No retry logic"
    severity: medium
    file: "apps/api/src/auth/auth.service.ts"
```

Action: Perform re-review to verify if issues were addressed.

---

## Mutation-Proof Spot Check

A green suite says the tests ran, not that they can fail. Before crediting a test
as coverage for a defect this cycle fixed, **revert the behaviour it names and
confirm that test goes red** — full procedure, the outcomes table, and the shapes
vacuity takes: [`references/mutation-proving.md`](references/mutation-proving.md).

**Mutate only a tree no other process is reading.** A mutation makes the tree lie while it is applied.
That covers a dispatched reviewer and also a backgrounded suite or fast gate (`ci:fast`, `npm test`):
a process that reads the tree during a mutation window measures the mutated tree. Run the proofs after
the Phase 1.6 diff reviewer has returned and with nothing else running over the tree, or in a scratch
worktree (`git worktree add --detach "$(mktemp -d)" HEAD`), never in the working tree something is
still reading (obs #266, #64). **A suite result whose run overlapped a mutation window is re-run
before it is recorded.** Without that re-run a load-sensitive test fails for the overlap and the
failure is recorded as the suite's (task.189 cycle 6: `tests/bundle-missing-source.test.js` took
53012 ms against a 20000 ms budget and passed alone in 3145 ms).

**A green suite is also evidence about the platform it ran on, and only that platform.** When the change set passes an environment-derived value (`os.tmpdir()`, `$TMPDIR`, `$HOME`) to a consumer that validates it, the platform-variance check in the diff-review step applies here too: run the affected tests once under the other value (`TMPDIR=/tmp node --test …`) before crediting them as coverage. A suite that is green on macOS and red on Linux CI is not a flake; it is the fixture path failing a containment check it never met locally (obs #17).

Run it as the procedure says, not from memory — the steps below exist because a
QA cycle skipped them and wrote a false finding: **snapshot the file with `cp` and
restore from the snapshot** (never `git checkout --`, which restores committed
state and deletes the uncommitted fix with the mutant); **name the test you expect
to go red before running**; **assert the mutation applied** (a before/after count,
never a silent `|| true` on the edit); **baseline green between mutations**.

Scope it: not every assertion, but **every test guarding a fix made this cycle**,
plus any guard whose failure mode is silence.

Read each result against the outcomes table, not as red/green. A mutation that
reds nothing is a measurement of the tests, and the table's rows tell dead code
from a load-bearing branch no fixture reaches — the same reading, opposite
responses. A mutation that reds a *different* test than predicted is a finding
about the predicted test. A mutation that reds only because of today's corpus, or
only in an ad-hoc assertion that was never committed, is not coverage.

Record one line per proof in the QA report's Code Review section, carrying the
test that went red and the **outcome token** from the table —
`covered` · `wrong-test-red` · `mutation-void` · `no-red-dead` · `no-red-untested`
· `absorbed` · `not-run` · `data-dependent` · `dev-only`:

```markdown
mutation-proven: <what you reverted> → <test that went red> → <outcome>
```

**Only `covered` means covered**, and it means a *committed* test went red. A
criterion whose only evidence is a development-time mutation is `dev-only` — a
different claim from covered, and it must be written differently. A proof that
reached `covered` only after a fixture was added says so. Do **not** write "every
invariant mutation-proven" unless every one was actually reverted; if you proved
four of five, say four of five.

**A criterion that asks that new tests were red before their change** is about the
whole list of tests the branch adds, never a sample. Read the criteria and decide:
a pattern alone is not the trigger. When one asks it, run
[Red-first evidence for every new test](references/mutation-proving.md#red-first-evidence-for-every-new-test)
with `references/red-first.js`, put its table in the QA report, and run its
`check`. A `missing`, `unproven` or `no-tests` answer is a gate finding.

## Story Review Process

Perform a comprehensive test architecture review with quality assessment. This adaptive, risk-aware review creates both a QA report and a detailed gate file.

**Prerequisites**: See Prerequisites section above for PR validation requirements.

### Story Status Prerequisites

- Story status is "Draft", "Review", or "Ready for QA"
- Developer has completed all tasks and updated the File List
- All automated tests are passing

**IMPORTANT — Draft Status Transition**: If the story status is "Draft" at the time the review is invoked, update it to "In Review" in the frontmatter **before** proceeding with any other review phases. Log: "📝 Story status updated: Draft → In Review"

### Review Workflow

#### Phase 0: Check for Existing QA Artifacts (Re-Review Logic)

**CRITICAL**: Before starting the review, check if QA artifacts already exist.

1. **Search for existing gate files:**
   - Look for `story.{P}.{E}.{S}.gate.*.yml` files in story directory
   - If found, read the latest gate file (most recent by timestamp)

2. **Analyze latest gate file:**
   - Check `gate` field: PASS, CONCERNS, FAIL, or WAIVED
   - Check `top_issues` array for any listed issues
   - Check `quality_score` for overall assessment

3. **Decide: Re-review or Skip:**

   **Skip re-review when:**
   - Gate status is `PASS`
   - AND `top_issues` list is empty (no issues)
   - Display: "✅ Story already has clean PASS gate with no concerns. Re-review not needed."
   - Exit gracefully

   **Perform re-review when:**
   - Gate status is `CONCERNS`, `FAIL`, or `WAIVED`
   - OR `top_issues` has items (even if gate is PASS)
   - OR no gate file exists (first review)
   - Display: "🔄 Performing QA re-review (previous gate: {status} with {count} issues)"
   - Increment QA artifact numbers (qa.1 → qa.2)
   - Focus on verifying previous concerns were addressed

4. **Reference previous QA report:**
   - Read previous QA report to understand what was checked
   - List each previous issue and verify if it was fixed
   - Include "Re-Review Context" section in new QA report

5. **For re-reviews: resolve the scope**

   The scope decision — default narrowing, the safety carve-out that overrides it, and what each
   changes — is stated once in [`references/qa-re-review-scope.md`](references/qa-re-review-scope.md).
   Read it and apply it; do not restate the trigger here.

   Evaluate `SAFETY_REPROBE` from the prior gate **now**, before Phase 1.6 needs it:

   ```bash
   # Bound in THIS shell: the step-1 block that resolved it is another shell, and an unbound read
   # here reads as "no gate" and leaves SAFETY_REPROBE=false — the carve-out could never fire (task.135 QA cycle 2 probe).
   # Validate the input before deriving from it: unbound, dirname "" is ".", no gate is found, and
   # every signal below silently reads "no prior gate" (task.135 QA cycle 3, CR3-1).
   [ -f "$STORY_FILE" ] || { echo "HALT: STORY_FILE ('$STORY_FILE') is not a file — bind this skill's work-item path in this shell"; exit 1; }
   STORY_DIR=$(dirname "$STORY_FILE")
   # The two-call pattern step 1 uses (task.168, 5c CR-1). qa-cycle.sh exits 1 for "no gate file",
   # for "gate files with no cycle number" and, under --path, for "two files claim one cycle"; only
   # the first is a first review. Its own reason tells them apart, so it is read rather than dropped:
   # the one refusal that means "first review" is let through, every other refusal is a HALT that
   # prints the helper's line (QA cycle 1, CR-3). The selection itself stays the helper's — no glob
   # here duplicates it (task.158).
   if [ -z "${LATEST_GATE:-}" ]; then
     GATE_CYCLE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" 2>&1); rc=$?
     [ "$rc" -le 1 ] || { echo "HALT: qa-cycle.sh not runnable (rc=$rc) — check the bundled path"; exit 1; }
     if [ "$rc" -eq 0 ]; then
       LATEST_GATE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" --path gate); rc=$?
       [ "$rc" -eq 0 ] || { echo "HALT: qa-cycle.sh refused cycle $GATE_CYCLE (see its line above) — resolve the gate files, then re-run"; exit 1; }
     else
       case "$GATE_CYCLE" in
         *"no gate file in"*) : ;;   # a first review — nothing to bind
         *) printf '%s\n' "$GATE_CYCLE"; echo "HALT: qa-cycle.sh could not derive the QA cycle (see its line above) — resolve the gate files, then re-run"; exit 1 ;;
       esac
     fi
   fi
   # $LATEST_GATE is the prior gate file. Trigger clause 1, per the shared rule — whose one
   # definition is the bundled qa-safety-clause1.sh (task.168 CR3-4). It prints true or false; an
   # empty or unreadable gate is false (the status half fails CLOSED), a security block with no
   # evidence: key is true (the evidence half fails OPEN). Step 3b recomputes it from its own shell.
   SAFETY_REPROBE=false
   if [ -n "$LATEST_GATE" ] && [ -r "$LATEST_GATE" ]; then
     SAFETY_REPROBE=$(bash .agents/skills/qa-story/references/qa-safety-clause1.sh "$LATEST_GATE") || exit 1
   fi
   echo "SAFETY_REPROBE=$SAFETY_REPROBE (clause 1; clauses 2–3 by judgement below)"
   ```

   Clause 1 is mechanical and shown above. Clauses 2 and 3 are judgement calls made against the
   gate's `top_issues[]` and the story's own Acceptance Criteria — read the shared rule and set
   `SAFETY_REPROBE=true` if either holds.

   When `SAFETY_REPROBE` is false, scope the re-review to what changed since the previous gate:
   - Read the commit the previous gate judged from its `head:` field — not its `updated:` date
   - Run: `git diff --name-only "{gate_head}"..HEAD`
   - Return: list of files changed since the last QA review
   - A gate with no `head:` (schema 1) runs unscoped and says so; Step 3b holds the whole rule

   This scopes the re-review to only what changed — avoid re-checking unchanged files that already
   passed. When `SAFETY_REPROBE` is true it does **not** apply: the surface is searched again in
   full, and the report carries a **New Findings This Cycle** section stating what was searched.
   Log: "Re-review scope: {N} files changed since gate.{prev_num}"

**See "QA Re-Review Logic" section above for detailed implementation.**

#### Phase 0.5: Check for QA Planning Artifacts

Before running independent NFR and risk analysis, check the story directory for pre-existing qa-planning files:

1. **Glob for risk assessments**: `story.{P}.{E}.{S}.risk.*.md` in the story directory
   - If found: load as baseline risk profile
   - Validate whether implementation mitigated the pre-identified risks rather than re-deriving them from scratch
   - Log: "Found qa-planning risk assessment — using as baseline"

2. **Glob for test design documents**: `story.{P}.{E}.{S}.test-design.*.md` in the story directory
   - If found: use the pre-defined test scenarios as the traceability baseline
   - Flag which P0/P1 scenarios are covered vs missing in the implementation
   - Log: "Found qa-planning test design — using as traceability baseline"

3. **Reference throughout review**: When planning artifacts are found, reference them explicitly in the NFR and traceability sections of the QA report rather than performing fully independent analysis.

4. **Not found**: If no planning artifacts exist, proceed with independent analysis as normal (no behaviour change).

#### Phase 1: Risk Assessment (Determines Review Depth)

**Step 1a: Map changed files using Explore subagent (CRITICAL — do this first)**

Before reading any implementation files, use the Agent tool with subagent_type="Explore" to
(marking the wait on the pipeline lock beside the dispatch — `bash .agents/skills/qa-story/references/set-waiting-on.sh "5a qa-story changed-files map"` — and clearing it with `… set-waiting-on.sh --clear` once the table is read; source `references/set-waiting-on.sh`, task.124 QA cycle 1, CR-3; silent no-ops standalone):

- Find all files changed in this PR: resolve the PR base first — `BASE="origin/$(cat .claude/state/qa-pr-none-base 2>/dev/null || gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo develop)"` — then run `git diff --name-only "$BASE...HEAD"` (resolve the PR's actual base branch rather than hardcoding `origin/develop`, in case a story PR targets a non-default base such as `main`)
- For each changed file, return: file path + module it belongs to + whether a co-located `.spec.ts` exists
- Return as a compact table (max 30 rows): `file | module | has_test`

Use this table to:

1. Determine review depth (see auto-escalate rules below)
2. Inform the adaptive strategy decision (Phase 1.5)
3. Pass as context to parallel agents — they do NOT need to re-discover changed files

Do NOT read the changed files themselves in the main context — that is the agents' job.

**Auto-escalate to deep review when:**

- Auth/payment/security files touched
- No tests added to story
- Diff > 500 lines
- Previous gate was FAIL/CONCERNS (re-review scenario)
- Story has > 5 acceptance criteria

**Interactive Elicitation** (when context needed):

Use AskUserQuestion to clarify:

- Which files/components are most critical?
- Are there specific security/performance concerns?
- What's the expected test coverage level?
- Are there any known technical debt areas?

#### Phase 1 Context Hygiene

After completing risk assessment and before launching agents:

1. Summarize Phase 1 findings: changed file count, modules affected, escalation decision, risk flags
2. Store the Explore file table as a variable to pass to agents — do not re-read changed files in main context
3. Release any implementation files read during risk assessment from active consideration

#### Phase 1.5: Adaptive Quality Checks

**CRITICAL**: Choose review approach based on story characteristics. This ensures efficiency while maintaining thoroughness.

**Adaptive Strategy Decision Tree:**

Evaluate story characteristics and select appropriate review method:

```
DECISION LOGIC:

0. IF lite mode directive received from `develop-story` orchestrator:
   → Use DIRECT TOOLS — skip parallel agents regardless of story size or risk

1. ELSE IF story has documented test coverage (>500 tests documented):
   → Use DIRECT TOOLS (fast, leverages existing documentation)

2. ELSE IF story is small (<5 files created/modified):
   → Use DIRECT TOOLS (overhead not justified)

3. ELSE IF re-review scenario (fixing previous issues):
   → Use DIRECT TOOLS (focused scope on specific concerns)

4. ELSE IF high-risk areas touched (auth/payment/security):
   → Use FOCUSED AGENTS (2-3 agents, not all 4)
   → Spawn only: Test Coverage + TypeScript Compliance + relevant domain agent

5. ELSE IF story is large (>10 files) AND first-time review:
   → Use PARALLEL AGENTS (all 4 agents for comprehensive check)

6. DEFAULT (medium complexity, first-time review):
   → Use HYBRID: Direct tools first, spawn agents if gaps found
```

**Review Method A: Direct Tools (Fast)**

When using direct tools approach:

1. **Test Coverage Check**: Use Glob to find test files, Read to verify test count
2. **TypeScript Compliance**: Use Grep to search for `any` types, `@ts-ignore`, type assertions
3. **Accessibility Review**: Read React Native components directly, check for accessibility props
4. **Definition of Done**: Read story file, verify against DoD checklist

**Review Method B: Parallel Agent Execution (Thorough)**

Use the Task tool to spawn multiple agents in parallel. Send a SINGLE message with MULTIPLE Task tool calls to execute these checks concurrently:

**Before launching agents — interpolate the file map:**

Take the Explore output from Phase 1 Step 1a (the `file | module | has_test` table) and format it as a plain markdown table string. Store it as `EXPLORE_FILE_TABLE`. When constructing each agent's Task prompt, replace the literal `{EXPLORE_FILE_TABLE}` with the actual table content inline. If the Explore step was skipped (direct-tools path), set `EXPLORE_FILE_TABLE` to "N/A — direct tools review, file map not generated."

1. **Test Coverage Analysis Agent**
   - Agent Type: `general-purpose`
   - Task: "Analyze test coverage for your project PR. Changed files (from Explore map): {EXPLORE_FILE_TABLE}. For each changed file: (a) check if a co-located .spec.ts file exists in the same directory, (b) run `npx nx test <project> --coverage --testPathPattern=<file>` for affected NX projects, (c) verify coverage meets targets: 80%+ overall, 95%+ for any file in critical business logic paths (payments, auth, transactions). Flag any changed file with 0% coverage as FAIL. Check test co-location (tests MUST be next to source, never in **tests**/ directories). Generate a report with: per-file coverage %, missing test files, co-location violations, critical path coverage shortfalls."
   - Output: Test coverage report with project-specific coverage targets

2. **TypeScript Strict Mode Compliance Agent**
   - Agent Type: `general-purpose`
   - Task: "Check TypeScript strict mode compliance for your NX monorepo PR. Changed files: {EXPLORE_FILE_TABLE}. Verify tsconfig.json has strict: true. Scan changed .ts/.tsx files for: `any` types (FAIL if in auth/payments/critical-path code), `@ts-ignore` comments, non-null assertions (!), unsafe `as` casts, missing return types. Also check: (a) no Node.js imports in client-side files (client/server separation violation), (b) no server-only packages imported in client-side code, (c) all financial amounts use proper typed values (not raw `number`). Generate compliance report with violations by severity."
   - Output: TypeScript compliance report with your platform-separation checks

3. **Accessibility & Code Quality Agent**
   - Agent Type: `general-purpose`
   - Task: "Review React Native components changed in your app PR. Changed files: {EXPLORE_FILE_TABLE}. Check: (a) accessibility labels/hints on interactive elements (Pressable, TouchableOpacity, TextInput), (b) no native WebSocket usage (must use socket.io-client), (c) no console.log/console.error (use the project logging library), (d) consistent terminology per project conventions, (e) correct Expo Router navigation patterns (no manual navigation stacks). Generate audit report with violations categorized by severity."
   - Output: Code quality and your app-convention compliance report

4. **Definition of Done Criteria Agent**
   - Agent Type: `general-purpose`
   - Task: "Verify Definition of Done for this your app story. Read the story file and check: (a) all AC checkboxes marked as implemented in Dev Agent Record, (b) File List in story is complete (all created/modified/deleted files listed), (c) Change Log has dated entries, (d) Dev Agent Record has Implementation Summary + Approach + Testing Results + Completion Date, (e) story status is 'Ready for Review', (f) no hardcoded secrets or API keys in changed files, (g) NX monorepo rules respected (no local node_modules in apps/, no direct cd + npm install). Generate DoD compliance report with PASS/FAIL per criterion."
   - Output: project-specific DoD compliance report

**Implementation Pattern:**

```typescript
// Launch all agents in parallel with a SINGLE message containing multiple Task calls
// Example pseudo-code:

// Task Call 1: Test Coverage Analysis
Task({
  subagent_type: "general-purpose",
  description: "Analyze test coverage",
  prompt: "[Full coverage analysis task description]",
});

// Task Call 2: TypeScript Strict Mode
Task({
  subagent_type: "general-purpose",
  description: "Check TypeScript compliance",
  prompt: "[Full TypeScript compliance task description]",
});

// Task Call 3: Accessibility Requirements
Task({
  subagent_type: "general-purpose",
  description: "Audit accessibility",
  prompt: "[Full accessibility audit task description]",
});

// Task Call 4: Definition of Done
Task({
  subagent_type: "general-purpose",
  description: "Verify Definition of Done",
  prompt: "[Full DoD verification task description]",
});

// All 4 agents run concurrently
// Wait for completion, then aggregate results
```

**Result Aggregation:**

After all parallel agents complete:

1. **Collect Agent Outputs:**
   - Read each agent's completion message or output
   - Extract key findings from each report
   - Identify severity levels (CRITICAL/HIGH/MEDIUM/LOW)
   - **Detect agent failures**: For each agent, verify its output contains at minimum a severity classification (CRITICAL/HIGH/MEDIUM/LOW) and at least one finding or an explicit "no issues found" statement. If an agent's output is empty, contains only an error message, or lacks these markers, flag it as FAILED.
   - **Handle failed agents**: Log the failure in the QA report under a "Review Gaps" section: "Agent {name} failed or returned no output — {area} checks are incomplete." Downgrade the gate to CONCERNS if any agent failed (cannot issue PASS with incomplete checks). Do not re-run the failed agent — note the gap and proceed.

2. **Synthesize Unified Report:**
   - Merge all findings into the main QA report
   - Cross-reference issues across agents (e.g., untested code with TypeScript violations)
   - Prioritize issues by combined impact and risk
   - Create consolidated recommendations with clear ownership
   - Eliminate duplicate findings

3. **Update Gate Criteria:**
   - Feed agent findings into gate decision logic
   - Coverage gaps → test architecture assessment
   - TypeScript violations → code quality/maintainability NFR
   - Accessibility issues → NFR compliance (usability/accessibility)
   - DoD failures → acceptance criteria validation

**Quality Score Impact:**

Each parallel check contributes to the overall quality assessment:

- **Test Coverage**:
  - < 70% coverage for changed files → CONCERNS
  - < 50% coverage for changed files → FAIL
  - Critical paths (auth, payments, security) with < 80% → FAIL
  - Financial operations with < 95% coverage → FAIL
  - Any changed file with 0% coverage → FAIL

- **Test Quality**:
  - Tests only check return values without business logic assertions → CONCERNS
  - No error scenario tests for critical paths → FAIL
  - No edge case tests (empty arrays, null values, boundaries) → CONCERNS
  - Tests depend on execution order (not isolated) → CONCERNS
  - Flaky tests (inconsistent pass/fail) → CONCERNS
  - Test execution time > 30s for unit tests → CONCERNS

- **Test Architecture**:
  - No integration tests for multi-component features → CONCERNS
  - Unit tests hitting real databases/APIs instead of mocks → FAIL
  - Over-mocking in integration tests (mocking what should be tested) → CONCERNS
  - No E2E tests for critical user journeys → CONCERNS (FAIL if auth/payment flows)
  - Tests use hardcoded production credentials → FAIL (security violation)

- **TypeScript Strict Mode**:
  - 1-5 violations → CONCERNS
  - > 5 violations → FAIL
  - Any `any` types in security/payment code → FAIL

- **Accessibility**:
  - Any WCAG 2.1 Level A violations → FAIL
  - Any WCAG 2.1 Level AA violations → CONCERNS
  - Missing accessibility labels on React Native components → CONCERNS

- **Definition of Done**:
  - Any incomplete P0 criteria (ACs, critical tests) → FAIL
  - Incomplete P1 criteria (docs, minor tests) → CONCERNS
  - All criteria met → PASS contribution

**Example Unified Finding:**

```markdown
### Issue: Untested Authentication Logic with Type Safety Violations

**Severity**: HIGH
**Sources**: Test Coverage Agent + TypeScript Compliance Agent
**Category**: Code Quality + Test Architecture

**Findings**:

- **Test Coverage Agent**: `auth-service.ts` has 0% coverage (0/45 lines tested, no test file found)
- **TypeScript Agent**: `auth-service.ts` contains 3 `any` types and 2 `@ts-ignore` comments in authentication methods

**Impact**:

- Critical authentication logic is completely untested
- Type safety violations mask potential runtime errors
- Combined risk: HIGH probability of production security failures
- Violates security testing requirements in Definition of Done

**Recommendation**:

1. Create `auth-service.spec.ts` with comprehensive unit tests (target: 90% coverage for security code)
2. Replace `any` types with proper `UserCredentials` and `AuthToken` interfaces
3. Remove `@ts-ignore` comments and fix underlying type issues (likely bcrypt type issues)
4. Add integration tests for complete auth flow
5. Estimated effort: 6-8 hours

**Gate Impact**: FAIL (untested critical security path + type safety violations in auth code)
**Suggested Owner**: dev
```

**Test Review Checklist** (For Manual Review):

When reviewing test files discovered by the Test Coverage Agent, check:

1. **Test File Discovery**:
   - [ ] Every changed `.ts`/`.tsx` file has corresponding `.spec.ts` file
   - [ ] Test files are co-located with source (same directory)
   - [ ] No orphaned test files (tests without corresponding source)

2. **Test Coverage Completeness**:
   - [ ] All public methods/functions have tests
   - [ ] All acceptance criteria have corresponding test cases
   - [ ] Edge cases are tested (null, undefined, empty, max values)
   - [ ] Error scenarios are tested (invalid input, exceptions)
   - [ ] Happy path and sad path both covered

3. **Test Quality**:
   - [ ] Comments or prose that count or characterise test cases ("every row has two shapes",
         "covers clause Z") are checked against the cases, case by case; a claim with no case
         behind it is a **LOW** finding (obs #188)
   - [ ] Tests have descriptive names (describe what they test, not how)
   - [ ] Each test has clear arrange-act-assert structure
   - [ ] Tests make meaningful assertions (not just "truthy" checks)
   - [ ] No commented-out tests or skipped tests (`xit`, `describe.skip`)
   - [ ] Tests are independent (can run in any order)

4. **Test Architecture**:
   - [ ] Unit tests use mocks for external dependencies
   - [ ] Integration tests test actual component interactions
   - [ ] No unit tests hitting real databases/APIs
   - [ ] Test data is created/cleaned up properly
   - [ ] No hardcoded IDs or production credentials in tests

5. **Test Maintainability**:
   - [ ] Test utilities/helpers are reusable
   - [ ] No excessive code duplication in tests
   - [ ] Test data factories used for complex objects
   - [ ] Clear test setup and teardown

6. **Critical Path Validation**:
   - [ ] Authentication flows have comprehensive tests
   - [ ] Payment/financial operations have 95%+ coverage
   - [ ] Security-critical code paths fully tested
   - [ ] Error handling in critical paths is tested

**Blocking Conditions:**

If any parallel agent fails to complete or reports critical errors:

- Document the agent failure in QA report with error details
- Continue with manual review for that specific category
- Mark corresponding quality assessment as CONCERNS with note: "Automated check failed"
- Include in gate file notes: "Agent [X] failed - manual review performed"
- Do not block overall QA review; proceed with available data

**Benefits of Parallel Execution:**

- **Speed**: 4x faster than sequential checks (all run concurrently)
- **Thoroughness**: Dedicated agents for each quality dimension
- **Consistency**: Automated checks reduce human error and bias
- **Traceability**: Clear agent outputs feed into unified report
- **Scalability**: Easy to add new quality checks as additional agents

#### Phase 1.6: Diff Code Review

Adversarially review the story's change set **diff** for **correctness bugs** (logic errors, null/async/race, API misuse, broken invariants) and **cleanups** (reuse of existing utilities, simplification, efficiency) — the lens the Phase 1.5 agents (coverage / TS-strict / a11y / DoD) and the document-anchored checks do **not** provide. Effort follows the **Phase 1.5 Adaptive decision tree**: a single light pass for lite/small/re-review; run it alongside the parallel agents for large/high-risk stories; skip entirely when the diff touches no reviewable code (a documentation-only diff is not skipped: it takes the claim-check route in step 2). **One exception, and it overrides the tree: cycle 2 is always a full refute pass** (step 1 below). A re-review that gets shallower each cycle is how a loop runs five times and learns nothing after the first.

1. **Scope the diff** and write it to a patch file (keeps diff bytes out of main context). First review → the whole branch diff. **Cycle 2 (exactly one prior gate) → the whole branch diff again, reviewed to refute** (see the refute directive under step 2). Cycle 3+ → the Phase 1 changed-file map, scoped to files changed since the commit the last gate judged — its `head:`, never its `updated:` (task.135):

   ```bash
   BASE_REF=$(cat .claude/state/qa-pr-none-base 2>/dev/null || gh pr view --json baseRefName -q .baseRefName 2>/dev/null)   # resolve the PR's actual base (default develop)
   BASE="origin/${BASE_REF:-develop}"
   # X's LAST: BSD mktemp (macOS) randomises only a trailing run of X's. With a suffix after them it
   # creates the literal name once and fails on every later run, leaving DIFF_FILE empty (obs #181).
   # GNU reads a trailing suffix as implied --suffix, so Linux CI never saw it.
   DIFF_FILE=$(mktemp "${TMPDIR:-/tmp}/qa-code-review.XXXXXX")
   # How many gates already exist? 0 = first review, 1 = cycle 2, 2+ = cycle 3 and later.
   # $STORY_DIR is an input bound by the agent in this shell; unbound, find reads nothing, PRIOR_GATES is
   # 0 and every cycle silently takes the first-review branch (task.135 QA cycle 3, CR3-3).
   [ -d "$STORY_DIR" ] || { echo "HALT: STORY_DIR ('$STORY_DIR') is not a directory — bind the work item's directory in this shell"; exit 1; }
   PRIOR_GATES=$(find "$STORY_DIR" -maxdepth 1 -name "story.*.gate.*.yml" 2>/dev/null | wc -l | tr -d ' ')   # "0" with no gate — an `ls` glob left this EMPTY under zsh and the -ge below errored (obs #145)
   # The latest gate, bound in THIS shell — Phase 0 binds $LATEST_GATE in its own block, which is
   # another shell, so reading it here unbound made every cycle 3+ run unscoped (task.135 CR-2).
   # Empty on a first review (qa-cycle.sh refuses with no numbered gate); the block below HALTs
   # when two or more gates exist and none could be bound. stderr is kept: qa-cycle.sh names why
   # it refused (two files claiming one cycle), which the HALT below cannot know (CR2-8).
   [ -n "${LATEST_GATE:-}" ] || LATEST_GATE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" --path gate)
   # The work item's own directory, which the shared block's uncommitted-fix HALT excludes: the
   # implementation report's updates sit uncommitted there until Step 8 (task.168 CR3-7; QA cycle 2, CR-4).
   WORK_ITEM_DIR="$STORY_DIR"
   # Clause 1 is mechanical: recompute it from the gate bound above rather than trust the value bound
   # for it (task.168 CR3-4). A computed true overrides a bound false; a bound true (clauses 2–3,
   # judgement) still stands, and an unbound value still HALTs below unless this sets it.
   # A script that cannot run is a HALT, not a quiet "false": that would trust the bound value again.
   if [ -n "${LATEST_GATE:-}" ]; then
     CLAUSE_1=$(bash .agents/skills/qa-story/references/qa-safety-clause1.sh "$LATEST_GATE") \
       || { echo "HALT: qa-safety-clause1.sh did not run — check the bundled path"; exit 1; }
     [ "$CLAUSE_1" = true ] && SAFETY_REPROBE=true
   fi
   # The commit the prior gate judged, read from its `head:` field ($LATEST_GATE set in Phase 0) —
   # never from its `updated:`. A typed timestamp in the future made `git log --since` match nothing,
   # one in the past widened the scope, and neither shows in the output (task.135). A schema-1 gate
   # has no head, and reads as empty here. $LATEST_GATE is bound by the caller's own preamble in THIS
   # shell — Phase 0 binds it too, but in another shell (task.135 QA cycle 1, CR-2).
   LAST_GATE_HEAD=$(grep -E '^head:' "$LATEST_GATE" 2>/dev/null | head -1 | sed -E "s/^head:[[:space:]]*//; s/[[:space:]]+#.*$//; s/['\"]//g; s/[[:space:]]*$//")
   # $SAFETY_REPROBE was resolved in Phase 0 step 5 from the prior gate. It is a DISJUNCT on this
   # guard, not a second block in front of it — two places assigning $DIFF_FILE is how one of them
   # silently stops mattering.
   # It is an INPUT to this block, bound by the agent in THIS shell — Phase 0's block is another shell,
   # and clauses 2–3 are judgement calls no block can recompute. Unset, the guard below would read it as
   # "not true" and narrow after a security FAIL, the exact case the carve-out exists for (task.135
   # QA cycle 2, CR2-1). So cycle 3+ refuses to run without it.
   [ "$PRIOR_GATES" -lt 2 ] || case "${SAFETY_REPROBE:-}" in
     true|false) ;;
     *) echo "HALT: SAFETY_REPROBE is '${SAFETY_REPROBE:-}' — bind it in this shell to the true|false Phase 0 step 5 resolved (clause 1 from the gate, clauses 2–3 by judgement)"; exit 1 ;;
   esac
   # Every re-review arm reads committed history — the scoped arm's file list from <head>..HEAD, and
   # every arm's patch from BASE...HEAD — while Phase 0's trigger counts an uncommitted change as
   # movement. A fix still in the working tree would trigger this re-review and then be reviewed as
   # absent, on cycle 2, on the safety re-probe and on a schema-1 gate as much as on the scoped arm
   # (task.168 CR3-7; QA cycle 1, CR-2). $WORK_ITEM_DIR is bound by the caller's preamble and is
   # excluded because the pipeline's own bookkeeping sits uncommitted there when this block runs: the
   # implementation report's updates, deferred to Step 8 (QA cycle 2, CR-4). Unbound, or the
   # repository root, the exclusion below would exclude nothing or everything — refuse both.
   if [ "$PRIOR_GATES" -ge 1 ]; then
     [ -n "${WORK_ITEM_DIR:-}" ] && [ -n "$(git -C "$WORK_ITEM_DIR" rev-parse --show-prefix 2>/dev/null)" ] \
       || { echo "HALT: WORK_ITEM_DIR ('${WORK_ITEM_DIR:-}') is not a work-item directory below the repository root — bind it in this shell"; exit 1; }
     # TRACKED changes HALT. Untracked files only warn: the develop pipeline's Step 4 holds out-of-scope
     # untracked files aside for the PR commit and restores them into the tree for the whole QA loop,
     # so an untracked file outside the work item is the normal state of a healthy branch, not a fix
     # left uncommitted (QA cycle 1, CR-1). .claude/state is the pipeline's own scratch — excluded from
     # both lists: a consumer that tracks .claude/ has the lock rewritten by set-qa-phase.sh just before
     # this block runs, and that is not a fix (QA cycle 2, CR-2).
     # A tracked change HALTs only when the review READS it: a path in the PR's change set, or one in a
     # directory (the exact dirname, never a prefix) that holds a changed file. Any other tracked edit
     # belongs to something else in this checkout — a parallel session's registry row (obs #126) — and
     # only warns, like an untracked file. A change set that cannot be listed (no $BASE, or a base ref
     # this checkout lacks) falls back to the old rule: every tracked edit HALTs (task 245).
     DIRTY=$(git status --porcelain --untracked-files=no -- . ":(exclude)$WORK_ITEM_DIR" ":(exclude).claude/state")
     if [ -n "$DIRTY" ]; then
       HALTS="" WARNS=""
       if [ -n "${BASE:-}" ] && CHANGED=$(git -c core.quotePath=false diff --name-only "$BASE...HEAD" 2>/dev/null); then
         CHANGED_DIRS=$(printf '%s\n' "$CHANGED" | sed -n 's#/[^/]*$##p' | sort -u)
         # -z, not the quoted default: plain --porcelain C-quotes a path with a space or a non-ASCII
         # character ("d e/f g.txt"), the quoted text never equals the unquoted diff list, and a dirty
         # changed file would only warn. A rename or copy entry is followed by its old path (QA cycle 1, T245-QA-1).
         # Captured once and checked: a process substitution's exit status is lost, so a failing second
         # `git status` would leave HALTS and WARNS empty and pass the guard it exists to enforce, with
         # DIRTY already proving the tree is dirty (QA cycle 2, T245-QA-2).
         DIRTY_Z=$(mktemp "${TMPDIR:-/tmp}/qa-dirty.XXXXXX")
         if ! git status --porcelain -z --untracked-files=no -- . ":(exclude)$WORK_ITEM_DIR" ":(exclude).claude/state" > "$DIRTY_Z" || [ ! -s "$DIRTY_Z" ]; then
           rm -f "$DIRTY_Z"
           echo "HALT: git status -z failed or came back empty while the tree is dirty — cannot classify the uncommitted changes:"; printf '%s\n' "$DIRTY"; exit 1
         fi
         while IFS= read -r -d '' line; do
           p=${line#???}; old=""
           case ${line%"$p"} in *R*|*C*) IFS= read -r -d '' old ;; esac
           d=${p%/*}; [ "$d" = "$p" ] && d=""
           if printf '%s\n' "$CHANGED" | grep -qxF -- "$p" \
              || { [ -n "$old" ] && printf '%s\n' "$CHANGED" | grep -qxF -- "$old"; } \
              || { [ -n "$d" ] && printf '%s\n' "$CHANGED_DIRS" | grep -qxF -- "$d"; }; then
             HALTS="$HALTS$line"$'\n'
           else
             WARNS="$WARNS$line"$'\n'
           fi
         done < "$DIRTY_Z"
         rm -f "$DIRTY_Z"
       else
         HALTS="$DIRTY"$'\n'
       fi
       [ -z "$HALTS" ] || { echo "HALT: uncommitted changes outside the work item — commit the fix before re-review (the scope reads committed history):"; printf '%s' "$HALTS"; exit 1; }
       [ -z "$WARNS" ] || { echo "warning: uncommitted changes outside the review scope are not in this review:"; printf '%s' "$WARNS" | sed 's/^/  /'; }
     fi
     UNTRACKED=$(git ls-files --others --exclude-standard -- . ":(exclude)$WORK_ITEM_DIR" ":(exclude).claude/state")
     [ -z "$UNTRACKED" ] || { echo "warning: untracked files outside the work item are not in this review — commit any that belong to the fix:"; printf '%s\n' "$UNTRACKED" | sed 's/^/  /'; }
   fi
   if [ "$PRIOR_GATES" -ge 2 ] && [ "$SAFETY_REPROBE" != "true" ]; then   # cycle 3+ — scope to files changed since the last gate's head
     REFUTE_PASS=false
     if [ ! -f "$LATEST_GATE" ] || [ ! -r "$LATEST_GATE" ]; then
       # Two or more gates exist, so an empty or unreadable $LATEST_GATE is a binding failure, not a
       # schema-1 gate. Saying "schema 1" here would record a false cause on every cycle 3+.
       echo "HALT: $PRIOR_GATES gates exist but LATEST_GATE ('$LATEST_GATE') is not a readable file — bind it with qa-cycle.sh --path gate in this shell"; exit 1
     elif [ -z "$LAST_GATE_HEAD" ]; then
       # No head (a schema-1 gate): scoping needs the commit the gate judged, and a timestamp is not
       # one. Run unscoped and say so — never fall back to `--since`.
       echo "Re-review scope: unscoped — prior gate carries no head: (schema 1)"
       git diff "$BASE...HEAD" > "$DIFF_FILE" 2>/dev/null || git diff "origin/develop...HEAD" > "$DIFF_FILE"
     else
       git cat-file -e "${LAST_GATE_HEAD}^{commit}" 2>/dev/null \
         || { echo "HALT: gate $PRIOR_GATES names head $LAST_GATE_HEAD, which this checkout does not have — fetch it, or run this cycle unscoped deliberately"; exit 1; }
       git merge-base --is-ancestor "$LAST_GATE_HEAD" HEAD \
         || { echo "HALT: the head of gate $PRIOR_GATES ($LAST_GATE_HEAD) is not an ancestor of HEAD — the branch was rewritten; re-record the gate's head: or run this cycle unscoped deliberately"; exit 1; }
       # An ARRAY, read line by line, and expanded as "${FILES[@]}". A scalar $FILES expanded bare
       # word-splits under bash and does NOT under zsh: there the whole newline-joined list is one
       # pathspec that matches nothing, git diff writes an empty patch, and the reviewer reviews
       # nothing while reporting clean (obs #76, #110 — task.110 cycle 3). The array form splits
       # the same way in both shells. NUL-delimited, not line-delimited: without -z git C-quotes a
       # non-ASCII, quote or backslash path ("sk\303\251.sh"), and the quoted name then matches
       # nothing as a pathspec — the file silently leaves the scope (task.135 QA cycle 3, CR3-6).
       FILES=()
       while IFS= read -r -d '' f; do [ -n "$f" ] && FILES+=("$f"); done \
         < <(git -c core.quotePath=false diff --name-only -z "$LAST_GATE_HEAD"..HEAD)
       if [ "${#FILES[@]}" -eq 0 ]; then
         echo "HALT: nothing changed since the head of gate $PRIOR_GATES (${LAST_GATE_HEAD:0:12}) — there is no fix to review; check the cycle order"; exit 1
       fi
       # --literal-pathspecs: FILES are file names, not pathspecs. Without it a name beginning with
       # `:` is pathspec magic (`:README.md` matches README.md, `:!x` excludes x) and the file silently
       # leaves the scope (task.168 CR4-2) — the pathspec half of what -z fixed for quoting above.
       git --literal-pathspecs diff "$BASE...HEAD" -- "${FILES[@]}" > "$DIFF_FILE"
       # Non-vacuity: files changed but the scoped patch is empty ⇒ the scoping is wrong, not the
       # code clean. Refuse to dispatch on nothing.
       if [ ! -s "$DIFF_FILE" ]; then
         echo "HALT: ${#FILES[@]} files changed since ${LAST_GATE_HEAD:0:12} but the scoped diff is empty — the pathspec matched nothing, or every one of those files is back to its base content; check before reviewing nothing"; exit 1
       fi
       echo "Re-review scope: files changed since gate $PRIOR_GATES (head ${LAST_GATE_HEAD:0:12}; ${#FILES[@]} files) — default"
     fi
   else                                                             # first review, cycle 2, or safety re-probe — whole branch diff
     [ "$PRIOR_GATES" = "1" ] && REFUTE_PASS=true || REFUTE_PASS=false
     git diff "$BASE...HEAD" > "$DIFF_FILE" 2>/dev/null || git diff "origin/develop...HEAD" > "$DIFF_FILE"
   fi
   ```

   `$STORY_DIR` is the story directory resolved in Phase 0. The narrowing is a cost control, and on
   cycle 2 it costs more than it saves: the files changed since the last gate are exactly cycle 1's
   own fixes, so a narrowed cycle-2 review reads only the repairs and never re-reads the original
   change with what cycle 1 learned. On one observed task, four narrowed re-reviews walked past a
   defect that had been present in the *original* commit and surfaced only at cycle 5.

2. **Choose the route, then dispatch a read-only Explore subagent.** **Docs-only change set → the claim-check prompt.** When every path in `git diff --name-only "$BASE...HEAD"` is documentation as `ci.docsOnly` defines it (every path matches `ci.docsOnly.patterns`, default `**/*.md` and `docs/**`, and no exclusion in it — a path an entry starting with `!` names is code, in any order; none is a path that rule never treats as docs, such as a `skills-config.yaml` in the delta — the rule and its exceptions are in `docs/reference/configuration.md`, so do not write a second matcher), dispatch the prompt from `references/qa-docs-only-review-prompt.md` instead: it checks each changed claim against the source it names and returns the same `code_review:` block. One code path in the set takes the code route below for the whole diff. Record the route in Review Methodology as `Diff review: docs-only claim check (every changed path matches ci.docsOnly.patterns)` or `Diff review: code review`; each cycle takes the route its own change set gives (obs #74). **Code route:** dispatch with the prompt from `references/code-review-prompt.md` (the single source of truth — pass it verbatim), substituting `<DIFF_FILE>` and `<WORKING_DIR>` (repo root). It returns a `code_review:` YAML findings block. Never read the raw diff into main context.

   **Mark the wait on the pipeline lock** beside this dispatch — `bash .agents/skills/qa-story/references/set-waiting-on.sh "5a qa-story code review"` — and clear it (`… set-waiting-on.sh --clear`) as the first action after the `code_review:` block is read (source: `references/set-waiting-on.sh`; task.124 QA cycle 1, CR-3). Inside a `/develop-*` pipeline this skill runs as Step 5a, and a turn yielded while the reviewer runs is a wait the Stop hook would otherwise re-prompt as a stall; standalone there is no lock and both calls are silent no-ops.

   **Cycle 2 only (`REFUTE_PASS=true`) — refute, do not review.** Append this directive to the
   subagent prompt. It is the one pass in the loop performed by an agent that did not write the
   code and is not asked to agree with it:

   ```
   REFUTE PASS. This change set was written by the same pipeline that is now reviewing it, and
   cycle 1's fixes are the least-reviewed code in it. Your job is not to confirm the change works —
   it is to find the claim in it that is FALSE. Start with the fixes from the previous QA cycle:
   a fix is new code, not the closure of a finding.

   For every change that touches emission, subscription, caching or any lifecycle, probe these four
   transitions explicitly — they are the states the original findings never mentioned, and the
   steady-state suite structurally cannot see them:
     • Bulk teardown     — on unmount/disconnect/cleanup, does it emit, persist or announce
                           something it should not?
     • In-flight         — if input arrives WHILE the operation runs, is it applied, queued, or
                           silently dropped?
     • Error path        — when it fails, is state left recoverable, or stranded so retry is
                           impossible?
     • Reconnect         — after a drop and re-establish, does it converge, or resume from stale
                           state?

   Identity rules — for every change to a dedupe, cache or record key, a normaliser or an equality
   predicate, or a history-following lookup (git log --follow, rename or copy detection, blame),
   whether or not it touches a lifecycle: find one pair that must be the same and one
   that must differ. A key changed to fix one direction has usually broken the other.

   Resource bounds — for every change that runs a configured command, compiles a caller-supplied
   pattern, or loops over input it does not bound: a timeout must kill the whole process tree, not
   only the `sh -c` it spawned; a matcher must stay linear on a repeated pattern (time it at growing
   N); and the command must not run against a working tree it did not expect. No later cycle
   re-reads code it did not change, so these bounds are probed here or not at all.

   Review the COMBINATION, not only each change: at least one real lifecycle defect of the shape
   above was caused by two earlier fixes that were each correct alone.
   ```

   This costs more than a narrowed cycle-2 pass and is expected to pay for itself, because the
   develop-story pipeline's convergence check ends the loop shortly after cycle 3 when it is not
   converging. The trade is **two deep cycles instead of five shallow ones**.

   **Safety re-probe (`SAFETY_REPROBE=true`) — search the surface, do not re-read the fixes.**
   Resolved in Phase 0 step 5 from the prior gate, per
   [`references/qa-re-review-scope.md`](references/qa-re-review-scope.md). It is
   **independent of `REFUTE_PASS`** — where both apply, append both directives, refute first.
   Append verbatim:

   ```
   SAFETY RE-PROBE. The previous gate failed on a safety axis. Do NOT scope your attention to the
   fixes: they are handled separately by the Re-Review Context table, and re-confirming them is not
   your job. Search the surface again as if for the first time — enumerate the boundary's inputs
   yourself and test them, rather than re-testing the inputs the previous cycle happened to name. A
   fix cycle changes the behaviour of code its own diff never touched, so a defect of the same class
   as the ones just closed is the expected finding, not a surprising one.
   ```

   Why both, rather than one flag: refuting the fixes and re-probing the surface have different
   targets. Collapsing them would make cycle 3+ lose the refute, or cycle 2 lose the re-probe.

   **Check every anchor before the findings go anywhere** (task.194). A reviewer's `file_line` is a
   claim, not a fact: on PR #594 the shared reviewer reported every finding at a patch-file line
   number, and the number was rendered as if it were real. Right after the `code_review:` block is
   read, write it to a JSON file and run the shared checker, from the repository root. First get a
   scratch path with `mktemp "${TMPDIR:-/tmp}/qa-findings.XXXXXX"`, then write the parsed block to that
   path with the **file tool** (`references/file-write-rules.md#the-rule`): `line_text` quotes source,
   and source carries `'` and `$`, which a shell heredoc would mangle. Then run:

   ```bash
   # {findings-json}: the scratch path above, holding the parsed code_review: block as JSON —
   # {"code_review":{…}}. Items 5 and 6 read this same file.
   FINDINGS_JSON="{findings-json}"
   # --rev HEAD: the diff under review is $BASE...HEAD, so uncommitted edits are not what was reviewed.
   # Decide on the checker's `reason`, never on its exit code: `node` also exits 1 when the script
   # cannot load, and that must not read as "malformed anchors — mark and continue" (task.195).
   CHECK_OUT=$(command node .agents/skills/qa-story/references/finding-anchors.js \
     --findings-file "$FINDINGS_JSON" --root "$(git rev-parse --show-toplevel)" \
     --rev HEAD --annotate "$FINDINGS_JSON" --json)
   REASON=$(printf '%s' "$CHECK_OUT" | jq -r '.reason // empty' 2>/dev/null)
   case "$REASON" in
     ok|malformed-anchors)   # every finding now carries anchor_check — mark the malformed ones, continue
       echo "finding-anchors: $REASON" ;;
     bad-root|bad-rev|usage) # the call is wrong (the findings file, --root, or an unfetched --rev)
       echo "HALT: finding-anchors refused the call ($REASON): $(printf '%s' "$CHECK_OUT" | jq -r '.message // empty')"
       echo "  Fix the call; never treat unchecked anchors as verified."; exit 1 ;;
     *)                      # no JSON reason at all: the checker did not run
       echo "HALT: finding-anchors checker not runnable (no JSON reason) — check .agents/skills/qa-story/references/finding-anchors.js; never treat unchecked anchors as verified"; exit 1 ;;
   esac
   ```

   Every finding now carries `anchor_check`. `ok`, `unchecked-text` and `no-line` are clean;
   `no-such-file`, `out-of-range`, `text-mismatch` and `unparseable` (a code finding whose `file_line` is absent or is not
   `path:line`) mean the reviewer named a line that is not the
   one it meant. **A malformed anchor is never dropped**: it renders in `## Code Review` with
   `⚠️ unverified anchor` (item 5), and item 6 never maps it to `top_issues[]` with a location it
   does not have. The checker reports and never repairs — guessing the intended line would hide the
   reviewer defect this exists to show.

3. **Apply the boundary rule — execute, do not only read.** When the reviewer has returned, apply
   `references/probe-boundary-rule.md`: decide whether the change set delivers a **boundary** — a
   function whose purpose is to accept or reject (a classifier, validator, parser, sanitiser, or
   any predicate whose `false` prevents an action). The signals and the
   explicit negative case are stated once, in Step 1b of `references/finalise-dod-security-prompt.md`;
   do not restate them here. **Runnable prose is in scope:** a fenced bash block in a `SKILL.md` or a
   `shared/resources/*.md` that clears, refuses or HALTs on repository state is a boundary under that
   Step 1b's repo-state signal, exactly as a script would be. When no engine form reaches it, record
   `boundary: true` and the zero-guard finding naming the remedy (an extracted script the
   `shell:` or `shell-argv:` form reaches), never `boundary: false`. QA recorded `false` on task.173's 5c classify block for
   seven cycles, and `/finalise` then raised the same boundary as a DoD gap (obs #298). When the rule fires, the probe engine is the harness — **run it**:
   `node references/security-probe.mjs --sink <sink> --entry '<path>#<export>' --repo-root "$(git rev-parse --show-toplevel)" --record <work-item-dir>/<stem>.qa.<N>.security.run.json --json`
   — or, for a **shell-script** boundary (one positional argument; a script whose header says it
   refuses / never guesses / fails closed is one by its own words), the shell entry form with the
   same flags: `--entry 'shell:<path>' --sink filename`. "It is bash, not JS" is a reason to use
   that form, never a reason to record `boundary: false` (task.121: five gates at
   `probes_executed: 0` against `qa-cycle.sh`). A **sourced library** (a header that says *source
   it*, or functions with no top-level call; the signal is stated once in
   `references/probe-boundary-rule.md` §5) takes the shell-fn form instead:
   `--entry 'shell-fn:<path>#<function>' --sink filename --cases-file <cases.json>`, plus
   `--fake-gh <dir>` when the function's body names `gh` — running `shell:` against a library is
   the task.125 result: sourced, never called, `absent` behind a full count. A **Node CLI** — or a
   **Python CLI** (`.py`, run under `python3`) — whose decision sits behind its flags (task.141:
   `uat-status.mjs --env`) takes the cli form:
   `--entry 'cli:<path>' --argv '["--flag","{input}"]' --cases-file <cases.json>` — the
   template's one `"{input}"` element is each case, exit status is the verdict, a crash is
   `errored`, and each guarded flag is its own control, named with `--name`; "it takes several flags" is never a reason
   to record `boundary: false`. A **shell script that takes several arguments or flags** (task.170:
   `reenter-qa-after-finalise.sh <doc-dir> <report>`) takes the shell-argv form:
   `--entry 'shell-argv:<path>' --argv '["{input}","<second-argument>"]' --cases-file <cases.json>`,
   plus `--fixture-setup <setup.sh>` when it reads a repository — the cli form's template and verdict,
   bash as the interpreter, and a setup that fails is `errored`, never a refusal. A control that
   accepts only a fixed set of values (a name table, an enum, a list of exact hosts) takes its own
   cases, never the stock corpus alone:
   [`references/probe-boundary-rule.md` §3.3](references/probe-boundary-rule.md#33-a-closed-allow-list-needs-its-own-cases).
   **Any cases file you write goes beside the run record**, as
   `<work-item-dir>/<stem>.qa.<N>.security.cases.json`, and is committed with the gate — never under
   `.claude/state/`, which is ignored, so `/finalise` could not re-run the cases QA ran (task 370). A **fenced bash block in a step doc** (a guard shipped as Markdown —
   task.167's fast-gate precondition) takes the fence form:
   `--entry 'fence:<doc.md>#<heading>' --slot '<placeholder>' --cases-file <cases.json>` — the block
   under the heading runs with each case's input in place of the placeholder, each case's
   `fixture: {env, files}` supplies what else it reads, and every hostile case carries `expected` with the
   guard's own refusal output (a non-empty stdout or stderr) — or is declined (scoring order:
   `scoreFenceRun`); "it is prose,
   not a script" is never a reason to record `boundary: false`. A **lint rule** takes the eslint form:
   `--entry 'eslint:<a file the rule applies to>#<rule-id>' --cases-file <cases.json>` — each input is
   source text linted as that file by the repository's own ESLint and configuration (task.319); "it is
   a lint rule" is never a reason to record `boundary: false`.
   A predicate the engine cannot import because it is **not exported** — a module-private `const` —
   takes the same answer: export it (one word) and probe it. "It is not exported" is never a reason to
   record `boundary: false`; the engine's `entry-not-probeable` detail names the remedy. On task.139
   QA recorded `boundary: false` for five cycles over `isWorkItemDocument`; finalise exported it and
   found a null-byte hole (obs #156).
   It takes the candidates from `references/security-input-corpus.mjs` (`corpusFor(<sink>)`)
   itself, imports the entry point in a sandboxed child — or materialises each case as a fixture
   directory and runs the script against it under bash and zsh — and scores each candidate.
   Report each case in its JSON `cases[]` whose `outcome` differs from what its `direction` requires
   on the existing `code_review` finding shape (`category: bug`, `file_line` = the entry point,
   `finding` naming the input verbatim). Record the total executed as **`probes_executed: N`**
   beside the block, **copied from the run record's `totals.executed`** (the file `--record`
   wrote — equal to `executed` in the engine's JSON), never counted by hand; the gate's
   `nfr_validation.security.evidence` may read `measured` only when that total is positive.
   **An escape is a finding, whatever the verdict.** Copy the run record's `totals.escaped` beside
   it as **`escaped: N`**. A non-zero count is a gate finding in `top_issues[]`, never a
   `recommendations.future` item, even when every case scored as its direction requires: the
   probe saw the entry point write outside its sandbox, which is a defect in the shipped code
   (`file_line` = the entry point, `finding` naming each escaping case id and the path it wrote).
   `/finalise` Step 3b.1 reads the same record and halts on the same count, so a gate that passes
   over it only moves the finding to the DoD (obs #73).
   An empty
   findings list with `probes_executed: 0` is a review that read the boundary and did not test it,
   which is the defect this item closes. So when `boundary: true` and the run record's
   `totals.executed` is 0, that is a QA finding, not a `reasoned` pass: name the remedy in it — make
   the entry reachable (an export, an entry form that fits), or record that the DoD will need an
   override — because finalise's zero-guard fails the same record. By-hand probes never count toward
   `probes_executed` (obs #212, #231). `boundary: false` is the common case and a legitimate skip — record it in the QA
   report's `## Code Review` section rather than leaving `probes_executed` absent. The record names
   each predicate-shaped function the diff adds and the signal it lacks — a `boundary: false` with no
   candidates named is not a decision (obs #156). The field is three-valued — `true | false | internal`:
   `boundary: internal` is for a validator whose only input is an artefact this pipeline writes and
   that no corpus sink models, recorded with its `internal_reason` in the same section; it is not
   available once a sink fits (`markdown-structure` fits the implementation report, so
   `report-lint.js#lintReport` is probed with `--args-json`, never `internal`). The rule:
   `references/probe-boundary-rule.md` § "`boundary: internal` is a decision, not a verdict". A boundary that is
   read at QA and executed only at the Step 7 DoD probe lands its defect after the gate that should
   have covered it: a 14-star glob compiled to `[^/]*` × 14 passed five green cycles and was found at
   finalise (obs #20).

   **Run the criteria's own signal before deciding** (task.248, obs #140). The DoD's Step 1b reads
   the work item's criteria for a boundary signal ("never", "must not", "rejects"…) with this same
   classifier, so run it here and copy its answer into the gate. QA and the DoD then read one result:

   ```bash
   # From the repository root. {story-file} is this story document — substitute it.
   SIG=$(command node .agents/skills/qa-story/references/probe-boundary-signals.mjs --doc "{story-file}" --json); rc=$?
   case $rc in
     0) echo "boundary_signals: $(printf '%s' "$SIG" | jq -c '[.matched[].phrase]')" ;;
     1) echo "boundary_signals: []  # no criteria section — nothing to classify" ;;
     *) echo "HALT: probe-boundary-signals.mjs could not classify {story-file} (rc $rc) — check the bundled path; never write boundary_signals by hand"; exit 1 ;;
   esac
   ```

   Write the printed line under `nfr_validation.security` in the gate. A non-empty list beside
   `boundary: false` needs a `boundary_reason:` line saying why the criteria's wording is not an
   input gate. The signal does not decide the boundary; it makes the answer explicit, because
   task.234's QA recorded a silent `false` that the DoD then overturned. Item 3e's read-back re-runs
   the classifier and halts on a gate that leaves either line out.

4. **Platform variance — run the other value.** For every fixture path or environment-derived value
   the diff passes to a **validating** consumer (a function that refuses some inputs — a containment
   check, a path-prefix test, a deny-list), a green run on this machine is evidence about this
   machine. When the value is derived from the environment (`os.tmpdir()`, `$HOME`, `$TMPDIR`, a
   resolved symlink) and the consumer validates it, **run the affected tests once under the other
   value** and record the command and its exit code in the QA report. The reproduction for the common
   case is one line:

   ```bash
   TMPDIR=/tmp node --test 'skills/<skill>/tests/*.test.js'
   ```

   On macOS `os.tmpdir()` resolves under `/var/folders/…`; on Linux CI it is `/tmp`, which
   `resolve-observation-workspace.sh` refuses as ephemeral — a suite that passed here and failed there
   was reasoned "real and correct" from the wrong platform (obs #17). Inherit the environment fact
   from the environment (the `zshAvailable()` precedent in `references/qa-execute-snippets.mjs`), never
   assume the reviewing host is the CI host. The same rule is a mandatory check in
   `references/code-review-prompt.md`, so the reviewer reports the candidate and this step runs it.

5. **Record — always (advisory):** every finding (bugs + cleanups, with `file:line`) goes into the QA report `## Code Review` section and the PR comment. A finding with a malformed `anchor_check` is recorded too, with `⚠️ unverified anchor ({anchor_check})` after its `file:line`.

5b. **Provenance — is a reproduced finding new to this change?** For every `category: bug` finding
   this step reproduced, run the same input against the PR **base** before it can enter the gate:
   `git show "origin/${BASE}:${file}"` into a scratch copy and execute the reproduction there, and
   where a fixture corpus exists, scan it for the shape. **Check scope before classifying.** When the
   story names this defect class as in scope (its Overview, Motivation or Success Criteria list the
   shape, or it names the residual id), identical output on base means the story is unfinished, not
   that the finding is someone else's: keep it in `top_issues[]`, or route it to the story's
   `## Deferred Work` with the criterion amended (obs #267). Out of scope, **identical output on base
   and zero corpus hits ⇒ `pre-existing`**: record both measurements beside the finding, keep its severity and
   confidence exactly as returned, do **not** enter it in `top_issues[]`, and route it to the gate's
   `recommendations.future` with a named follow-up. Not a downgrade — only the attribution changes,
   and both measurements are in the report (obs #116; qa-task Step 3b carries the same rule).

5c. **Verification is execution against the committed state — a QA step never leaves a fix in the
   working tree.** A probe or a mutation reverts to what is committed before the next check runs;
   a fix is 5b's (`/qa-fix`), and a gate written over an already-fixed tree records a finding that
   no longer exists while the commit under review still carries it (obs #106). `git status
   --porcelain` must be as it was when this step began, before Output 2 writes the gate.

5d. **A reproduced finding is QA's own finding, whatever the reviewer's confidence** (obs #125).
   When step 3's boundary rule has QA **reproduce a `category: bug` finding by execution** (run the
   reported input, see the reported misbehaviour), run a **control**: an input the finding says is
   handled correctly, or the same input against the base per 5b, which must **not** misbehave. A
   finding that reproduces, passes its control and is not `pre-existing` per 5b enters `top_issues[]`
   as a QA finding even when the reviewer rated it `confidence: medium` or `low`, and whether or not
   the doc opted in (the opt-in below gates the reviewer's *claim*; a reproduction is a measurement).
   **An explicit `code_review_blocking: false` still wins** (the escape hatch of the gate-mapping
   step): the reproduction is then recorded in `## Code Review` and the gate is untouched.
   The reviewer's `confidence` is recorded **unchanged**, never edited to fit; the reproduction command,
   its output and the control go in the QA report's `## Code Review` section; and the entry names its
   origin (`origin: code-review, reproduced by QA`). Severity then follows the gate's deterministic
   rules. A medium-confidence finding QA did **not** reproduce stays advisory.

6. **Gate mapping — resolve blocking, then map:** apply the **canonical resolution** from the **Opt-in to blocking** section of `references/code-review-prompt.md`. It combines a run-level override (from Skill `args`) with the story frontmatter flag; an explicit per-doc `false` is the escape hatch:

   ```bash
   # CR_OVERRIDE=true when the develop-story pipeline passed code_review_blocking=true in Skill args
   # (empty for standalone qa-story runs).
   CR_OVERRIDE=$([ "$CODE_REVIEW_BLOCKING_ARG" = "true" ] && echo true || echo "")
   DOC_FLAG=$(grep -E '^code_review_blocking:[[:space:]]*(true|false)\b' "$STORY_FILE" \
                | head -1 | grep -Eo '(true|false)' || true)
   if [ "$DOC_FLAG" = "false" ]; then CR_BLOCKING=false
   elif [ "$CR_OVERRIDE" = "true" ] || [ "$DOC_FLAG" = "true" ]; then CR_BLOCKING=true
   else CR_BLOCKING=false; fi
   ```

   `$CODE_REVIEW_BLOCKING_ARG` comes from the `code_review_blocking=` token in Skill `args` (see **Input Handling**). When `CR_BLOCKING=true`, append each `category: bug` + `confidence: high` finding to the gate `top_issues[]` as `{ id, severity, file, finding, suggested_action, suggested_owner: dev }` — `file` is the path from the finding's own `file:line`, which every code-review finding already carries; the existing **Gate Decision Criteria** then apply unchanged. **A finding whose `anchor_check` is `no-such-file`, `out-of-range`, `text-mismatch` or `unparseable` still maps when it qualifies** — a high-confidence bug is still a bug — but its `finding` gains `(location unverified: {file_line})`, and its `file` is `null` when the verdict is `no-such-file` or `unparseable` (neither names a usable path), so `/qa-fix` is never sent to a line as though it were verified. Otherwise — resolved advisory, or every cleanup or non-high-confidence finding — the gate is **unaffected**, except for a bug QA reproduces by execution (5d; a `false` resolution still wins).

   **Re-rating a promoted finding.** QA may lower a promoted finding's severity only with a measured
   plausibility check: a corpus count, and whether any writer or template in the repository can
   produce the shape. Record the reviewer's original severity beside the new one, in the gate finding
   and in the QA report. Confidence is never changed. Without the measurement, the returned severity
   stands (obs #236).

7. `rm -f "$DIFF_FILE"`.

**Post-condition — the findings block is in hand.** This step ends when the dispatched reviewer's `code_review:` block is in hand and recorded. A dispatched review that has not returned is **outstanding**, and the pass is not complete: the gate step refuses to write a gate and the PR-comment step refuses to publish one while a review is outstanding. Waiting is bounded by the wall-clock budget in `references/develop-pipeline-autonomous-defaults.md` §Subagents; a reviewer past its budget is recorded as `killed at N minutes` (never `stalled`) and the pass is performed inline per that table, with the independence loss recorded. A reviewer that is **unavailable** (no subagent dispatch in this session) or **failed** (returned nothing usable) is handled by the same table — and **output-file size is not a liveness signal**: a small or stale output file says nothing about whether the reviewer is working. The reason this is written down: task.106's gate 1 (`PASS` 95) was written and posted while its diff review was still running; the review returned a high and a medium minutes later (obs #56).


This is the single diff-aware code reviewer for the story; Phase 2B below defers to it rather than duplicating it. It keeps the QA→qa-fix loop safe: only a high-confidence correctness bug, or a bug QA reproduces itself (5d), triggers a fix cycle. Under the develop-story pipeline (which sets the run-level override) this _is_ the code-review-and-fix loop; standalone, behaviour is unchanged unless the story opts in via frontmatter, apart from a bug QA reproduces itself (5d).

#### Phase 1.7: Execute the Documented Commands

Applies only when this story's deliverable is **runnable prose** — the diff adds or modifies a
`SKILL.md` or a `shared/resources/*.md` prompt containing at least one fenced ```bash block. The full
rule, including why the safety boundary is an allow-list rather than a deny-list, is stated once in
`references/qa-runnable-prose-detection.md`. Read it before changing anything here.

Phase 1.6 above reviews that prose by reading it. This phase runs it. The distinction is the whole
point: a skill can pass an inspection-only review carrying a defect that breaks its core function on the
default shell, which is exactly what happened to the `review-pr` skill — two clean QA cycles, a DoD
gate, forty passing contract tests, and a `ls` glob that collected **nothing** under zsh.

When the rule does not fire, record `Phase 1.7: not applicable — no runnable prose in the change set` in
the QA report's Review Methodology and move on.

When it does fire, run the engine over each changed in-scope file:

```bash
# From the repository root, once per changed in-scope file ({changed-file}). BASE is the PR's base
# branch, re-bound here because a fenced block is its own shell; the MERGE BASE is what --diff-base
# takes, or the base branch's later edits count as this change's. --copy-as seeds the bundled helpers.
BASE="origin/$(cat .claude/state/qa-pr-none-base 2>/dev/null || gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo develop)"
command node .agents/skills/qa-story/references/qa-execute-snippets.mjs --file "{changed-file}" \
  --diff-base "$(git merge-base "$BASE" HEAD)" --copy-as .agents:.agents --json
```

`--diff-base` marks the blocks the change touched and reports them **apart** (`changed` in the JSON).
Report the `changed` counts **first**: they are what the change is judged on. A
`changed-blocks-not-executed` finding is a statement about the change, not the file — every block the
change touched was skipped — and it is reported beside the file-level records, never instead of them.

Fill each `{NAME}` / `<NAME>` template slot the work item supplies with a repeated `--slot NAME=VALUE`
(`--slot task-directory=docs/tasks/task.12.x`); a slot is text, and `--bind` cannot fill one. Bind
the shell variables the snippets read with repeated `--bind NAME=VALUE`, and seed the temp working
directory from a real directory with `--copy <dir>` so the blocks see real data. Execution always
happens in that temp copy — never the live tree.

A block that calls a bundled helper (`bash .agents/skills/<skill>/references/x.sh`,
`source …/x.sh || exit 1`) runs only when that helper is in the copy and its own text would run — the
rule is `references/qa-runnable-prose-detection.md` §2aa. `--copy-as .agents:.agents` seeds the
helpers. **Where `.agents/skills` is a symlink** (this repository's own checkout), that copies the
link and every helper is refused: pass `--copy-as skills:.agents/skills` instead. Drop the flag when
the change set calls no helper.

`--copy <dir>` places the directory's **contents** at the temp root. When a block addresses a path —
`find docs/tasks …` in the `sync-github-*` discovery blocks — seed it at that path instead with
`--copy-as docs:docs` (`SRC:DEST`, repeatable; `DEST` must be relative, stay inside the temp copy and
not exist yet — it seeds a fresh path and never merges).
A block that fails only because it was seeded at the wrong path is a harness finding, not a prose
finding (obs #143).

Record in the QA report:

1. **Counts** — **the `changed` counts first** (changed blocks, and how many executed / `runnable` /
   `placeholder` / `mutating`), then blocks found, and how many classified `runnable` /
   `placeholder` / `mutating`.
2. **Every skipped block, with its line number and reason.** A silent skip recreates the failure this
   phase exists to prevent.
3. **Shells used** — note `zsh-unavailable` when the host has no zsh.
4. **Findings**, in the existing `code_review` shape: `category: bug`, `confidence: high` for an
   execution failure and `medium` for a shell disagreement. They feed `top_issues[]` under
   `code_review_blocking` on the same terms as any other Phase 1.6 finding — no new schema.

> **A run where zero blocks executed is never a pass — but it is two states, and the engine tells them
> apart for you.** Report whichever it emits; do not suppress either.
>
> - **`zero-blocks-executed`** (finding, `medium`) — `placeholder > 0`: the run was under-configured,
>   and `--slot` / `--bind` / `--copy` is the fix — the detail names which.
> - **`no-executable-blocks`** (information, in `notes[]`, exit `0`) — `placeholder === 0` and every
>   block refused as `mutating`: the file documents side-effecting commands that are deny-listed by
>   design, so **no configuration will ever make them runnable**. Still recorded, with a per-reason
>   refusal breakdown, so the step is never a silent no-op; not a finding, so it does not accumulate as
>   noise on most of the library (`bug.7`).
>
> `zsh` being absent is not either case — it never reduces the runnable count, so record it as
> information and continue.

**Lite mode**: this phase still runs, but only over blocks in the changed file.

#### Phase 2: Comprehensive Analysis

**A. Requirements Traceability**

- Map each acceptance criteria to its validating tests (document mapping with Given-When-Then, not test code)
- Identify coverage gaps
- Verify all requirements have corresponding test cases
- Reference test-design output if available from qa-planning skill
- **Leverage findings from Test Coverage Agent (Phase 1.5)** for coverage analysis

**B. Code Quality Review**

The diff-level code review is performed once in **Phase 1.6** (correctness bugs + reuse/simplification/efficiency cleanups, via `references/code-review-prompt.md`) — do **not** re-review the diff here. In this phase only:

- Consolidate the Phase 1.6 findings into the overall assessment (architecture / design-pattern concerns surfaced as bugs or cleanups).
- **Leverage findings from TypeScript Compliance Agent (Phase 1.5)** for type safety review.
- **Leverage findings from Accessibility Agent (Phase 1.5)** for component quality.
- Perform a safe refactor only if Phase 1.6 flagged a cleanup AND tests cover it (Phase 3) — otherwise record it as advisory.

**C. Test Architecture Assessment**

Perform comprehensive test quality evaluation:

**Test Coverage Analysis**:

- **Quantitative Coverage**: Lines, functions, branches, statements (from Test Coverage Agent)
- **Qualitative Coverage**: Are critical paths tested? Edge cases covered?
- **Coverage Gaps**: Which files/functions lack tests? Why?
- **Integration Test Coverage Agent findings (Phase 1.5)** into coverage assessment

**Test Level Appropriateness**:

- **Unit Tests**: Business logic, utilities, pure functions tested in isolation?
- **Integration Tests**: Component interactions, API endpoints, database operations?
- **E2E Tests**: Critical user journeys covered?
- **Test Pyramid Balance**: Appropriate ratio of unit:integration:e2e tests?

**Test Quality Metrics**:

- **Assertion Quality**: Do tests make meaningful assertions? Or just smoke tests?
- **Test Independence**: Can tests run in isolation without dependencies?
- **Test Clarity**: Are test names descriptive? Is intent clear?
- **Test Maintainability**: Are tests DRY? Reusable test utilities?
- **Test Reliability**: Do tests pass consistently? Or flaky?

**Test Data Strategy**:

- **Test Data Management**: How is test data created/cleaned up?
- **Fixtures**: Are fixtures well-organized and reusable?
- **Data Factories**: Are data builders/factories used for complex objects?
- **Test Isolation**: Does each test create/clean its own data?

**Mock/Stub Strategy**:

- **Mock Appropriateness**: Are mocks used for external dependencies only?
- **Mock Quality**: Do mocks accurately represent real behavior?
- **Over-mocking**: Are integration tests mocking too much?
- **Under-mocking**: Are unit tests hitting real databases/APIs?

**Edge Case and Error Coverage**:

- **Happy Path**: Basic functionality tested?
- **Edge Cases**: Boundary conditions (empty arrays, null values, max limits)?
- **Error Scenarios**: Invalid input, network failures, timeouts?
- **Security Edge Cases**: SQL injection attempts, XSS payloads, auth bypasses?

**Test Execution Characteristics**:

- **Execution Time**: Are tests fast enough? (Unit: <1s, Integration: <10s)
- **Test Reliability**: Pass rate? Any flaky tests?
- **Parallelization**: Can tests run in parallel?
- **CI/CD Integration**: Do tests run in continuous integration?

**Cross-Reference with Other Agents**:

- **Integrate Test Coverage Agent findings (Phase 1.5)** for quantitative metrics
- **Cross-reference with Definition of Done Agent (Phase 1.5)** for testing completeness
- **Validate against TypeScript Compliance Agent (Phase 1.5)** for test code quality

**D. Non-Functional Requirements (NFRs)**

See NFR Assessment section below for detailed process.

- **Incorporate TypeScript Compliance findings** into maintainability NFR
- **Incorporate Accessibility findings** into usability/accessibility NFR
- **Incorporate Test Coverage findings** into reliability/maintainability NFRs

**E. Testability Evaluation**

- **Controllability**: Can we control the inputs?
- **Observability**: Can we observe the outputs?
- **Debuggability**: Can we debug failures easily?

**F. Technical Debt Identification**

- Accumulated shortcuts
- Missing tests
- Outdated dependencies
- Architecture violations

#### Phase 3: Active Refactoring

- Refactor code where safe and appropriate
- Run tests to ensure changes don't break functionality
- Document all changes in QA report with clear WHY and HOW
- Do NOT alter story content beyond QA Report section
- Do NOT alter the story File List section
- Story status IS updated at review start (Draft → In Review) and at review completion per gate decision (see "Update Story Status" in Review Completion section)

#### Phase 4: Standards Compliance Check

- Verify adherence to the coding standards file the pipeline loads —
  `${ARCH_ROOT}/concepts/coding-standards.md` (default `docs/architecture/concepts/coding-standards.md`)
- Check compliance with `docs/unified-project-structure.md`
- Validate testing approach against `docs/testing-strategy.md`
- Ensure all guidelines mentioned in the story are followed
- **Review TypeScript Compliance Agent findings (Phase 1.5)** against project TypeScript standards
- **Review Accessibility Agent findings (Phase 1.5)** against project accessibility standards
- **Cross-check Definition of Done Agent (Phase 1.5)** for standards compliance
- **Wireframe conformance** (only when the story has a wireframe component table and `skills-config.yaml` sets `ui.wireframeMap`; procedure: `references/wireframe-component-mapping.md`). For each row, the changed UI builds that node from the component named, imported from `ui.componentImport`, with the variant the row gives; a node rebuilt by hand or from another component is a `category: coverage` finding. For each entry under `### Wireframe mapping assumptions` in the implementation report's Decisions Log, check the assumed component against the design source the wireframe came from, and record the verdict in the QA report; a wrong assumption is a `high` finding, and a right one may then be recorded in the map with `wireframe-map.js record` (`references/wireframe-map.js`).

**Run the validation commands your coding standards name, not only the test runner.** The coding
standards file is loaded on every pipeline run (`devLoadAlwaysFiles`). For each command it lists
under validation (in this repository, `docs/architecture/concepts/coding-standards.md` § *Validation
before commit*) that the test run the review ran does not already execute, run it over the change set and
list it under *Test Commands Executed*. Here that is `npm run validate -- skills/<changed-skill>/`
for each changed skill — the one `npm test` does not cover. A non-zero result is a `category: bug`
finding at `high` confidence, the shape Step 4b failures already take. A named command you did not
run is recorded as **not run, with the reason**; a project whose standards name none records "no
standards-named validation commands". (obs #163: every local gate green, CI's `validate` job red on
an angle bracket in a `description`.)

#### Phase 5: Acceptance Criteria Validation

- Verify each AC is fully implemented
- Check for any missing functionality
- Validate edge cases are handled
- **Validate against Definition of Done Agent findings (Phase 1.5)** for AC implementation status
- **Cross-reference Test Coverage Agent (Phase 1.5)** to ensure all ACs have test coverage

**Classify each acceptance criterion the way finalise will, then verify it from evidence, never from its
checkbox.** Finalise's AC agent (`finalise-dod-ac-prompt.md` Step 3, in the `finalise` skill) sorts
every criterion into a behaviour criterion, which needs a committed test that runs per PR, or one of
the test-free kinds Step 3 lists; that step owns the list. A criterion a named test holds cites the
test. A criterion no test holds is verified by reading the code it describes: cite the `file:line`
that makes it true, not the developer's checkbox or the implementation report's say-so, or mark it
**unverified** (a measured criterion cites its committed measurement and command, as Step 3 asks).
Performance and structural criteria ("defined once", "one pass", "offline") are the usual case,
because no test carries them (obs #210). A behaviour criterion whose only evidence is a hand run,
with no committed per-PR test, is a **MEDIUM** finding in `top_issues[]`, so it enters the fix loop
rather than halting at finalise (obs #224).

**A measured figure counts for this head only as finalise grades it** (task 328, obs #186). A figure
taken this cycle or carried from an earlier cycle or QA report, is graded here by the
measured-criterion rule of `finalise-dod-ac-prompt.md` Step 3, in the `finalise` skill, applied
whole. That rule decides whether a criterion is measured, which figures it holds to the head, what
each must record, and the note each failure carries; this file restates none of it. Where the rule
lets a figure from an earlier commit M count, run its check from the repository root,
`command node .agents/skills/qa-story/references/finalise-delta.js docs-only --base <M> --head HEAD --json`,
and read the answer as Step 3 reads it. "No engine changed" is not that answer: run the command.
Decide whether the figure counts before reading it against the bound. A figure the rule does not
accept as this head's evidence leaves the criterion **unverified** with "re-measure", or with the
other note Step 3 gives it, whatever its value, and a **MEDIUM** entry in `top_issues[]`. Step 3
grades such a figure `FAIL`; QA records it as unverified on purpose, so it enters the fix loop
rather than halting at finalise. Only a figure the rule accepts that misses the criterion's bound
fails the criterion, graded as any failed criterion is.

**A "tool X passes on files Y" criterion is confirmed by one probe that X processes Y, before PASS is
recorded** (obs #78). A formatter, linter or checker skips what its ignore file excludes and exits 0
having read nothing, so "passes" is true of the empty set. Run one probe: a deliberately malformed copy
of one file in Y (the tool must fail on it), or the tool's own count of files it checked (it must be
non-zero and include Y). Record the probe beside the criterion. If X reads none of Y, mark the criterion
**unverified** and enter a **MEDIUM** `top_issues[]` entry naming the ignore file and a check that
reaches the files (`doc-links.js` for links, `markdown-link-check`, a schema validator). Task.198's
SC-5, `prettier --check` on Markdown, passed in three QA cycles while `.prettierignore` excludes `*.md`,
`*.yml`, `*.yaml` and `*.json`.

**A criterion over a set is checked member by member**, by the quantifier rule: rule 6 of
`finalise-dod-ac-prompt.md` Step 3, in the `finalise` skill, which owns its wording. Each member it
leaves unmapped is a **MEDIUM** `top_issues[]` entry naming the member (obs #23).

**Read the criteria against the text that was reviewed** (task.248, obs #139). A criterion edited
after review is not the one that was reviewed, and finalise's AC agent fails an unapproved edit:

```bash
# From the repository root. {story-file} is this story document — substitute it.
TARGET=$(cat .claude/state/qa-pr-none-base 2>/dev/null || gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo develop)
DRIFT=$(command node .agents/skills/qa-story/references/criteria-drift.js --doc "{story-file}" --base-from-review "$TARGET" --json); rc=$?
case $rc in
  0) printf '%s' "$DRIFT" | jq -r '
       "criteria-drift: \(.reason) (base: \(.base.kind // "none"))",
       (.changed[] | select(.kind != "appended" and (.approved | not))
         | "MEDIUM: criterion \(.id) \(.kind) without an approver — escalate for an approver, or restore the criterion"),
       (.changed[] | select(.kind == "appended")
         | "ANSWER: criterion \(.id) appended — record relaxes: true|false and relaxes_reason under criteria_drift")' ;;
  1) echo "criteria-drift: no criteria section — nothing to compare" ;;
  *) echo "HALT: criteria-drift.js could not compare {story-file} (rc $rc): $(printf '%s' "$DRIFT" | jq -r '.error // empty' 2>/dev/null)"; exit 1 ;;
esac
```

Each `MEDIUM` line is a `top_issues[]` entry **with `suggested_owner: po`**: the remedy (approve the
rewording, or restore it) belongs to the owner, and the QA loop halts for the owner on a queue of
such entries (task.381). Record the result in the gate's `criteria_drift`
block. For each `ANSWER` line, read the appended text and say whether it relaxes the criterion: an
evidence note does not, but a widened bound or an added exception does. An appended change with
`relaxes: true` and no `approved by <name>` is the same MEDIUM finding. Never edit a criterion back
yourself; the remedy belongs to the owner. Item 3e's read-back halts on an appended entry with no
answer.

**A residual that says a check cannot run is a claim. Re-test its premise before you restate it.**
When the work item, the implementation report or a previous QA report says a criterion is unverified
because the environment lacks something ("CI has no zsh lane", "no Bitbucket credential", "this host
cannot run X"), check that premise against its source of truth on this cycle. For CI, that is the
workflow files and this head's CI log. For a credential or a tool, it is the environment itself.
Record the residual with the instrument you checked it with, for example `test.yml:37 installs zsh;
CI log shows the [zsh] cases passing`. A residual carried forward from the document without a
re-check is not evidence. On task.241 one was restated through two QA cycles, while the CI log those
cycles had read showed the check passing (obs #119).

#### Phase 6: Documentation and Comments

- Verify code is self-documenting where possible
- Add comments for complex logic if missing
- Ensure any API changes are documented

**CHANGELOG citation.** This is the check `/finalise` 6d HALTs on. Running it here sends a missing
entry into the fix loop instead (task.248, obs #43). A story stem is not applicable today, because 6d
cites tasks only. The check still runs, so a story never reads as checked when it was skipped:

```bash
# From the repository root. {story-file} is this story (or task) document — substitute it.
STEM=$(command node .agents/skills/qa-story/references/doc-id.js parse "$(basename "{story-file}")" --json | jq -r '.id // empty')
CITES=$(bash .agents/skills/qa-story/references/changelog-cites.sh "$STEM"); rc=$?
case $rc in
  0|3) echo "changelog: $CITES" ;;
  1) echo "MEDIUM: changelog $CITES — add an [Unreleased] entry citing (task N); /finalise 6d HALTs without it" ;;
  *) echo "HALT: changelog-cites.sh could not answer for '$STEM' (rc $rc): $CITES"; exit 1 ;;
esac
```

A `MEDIUM` line is a `top_issues[]` entry with `file: CHANGELOG.md`.

### Story Review Outputs

#### Output 1: QA Report File

**CRITICAL FILE AUTHORIZATION RULES:**

You are **AUTHORIZED** to update the following sections in story/task files:

- `## QA Testing Results` section (gate decision, quality score, test coverage summary, key findings, links to QA artifacts)
- `## QA Completion Summary` section (final QA status, test results summary, deployment readiness, final notes)
- `## Change Log` section (append-only — one verdict row per QA cycle; never rewrite existing rows)
- Story/Task `status` field in frontmatter (based on gate decision)
- Frontmatter `updated` (bumped in the same edit as any Change Log row)

**DO NOT modify**: Story content, Acceptance Criteria, Dev Notes, Developer sections, or any other sections.

**QA Documentation Rule:**

1. Always update `## QA Testing Results` section with gate decision and summary
2. If testing is complete, update `## QA Completion Summary` section
3. Update story/task status based on gate decision
4. Include links to detailed QA report and gate files for full details
5. Append ONE `## Change Log` row recording the gate decision, in the same edit, and bump
   frontmatter `updated`:

   | 2026-05-14 |  | QA gate CONCERNS (6/10) — 2 findings | qa-story |

   Leave `Version` blank — only `/finalise` bumps it. A cycle that finds nothing still writes its
   row (`QA gate PASS (9/10) — no findings`): the verdict is the event being recorded, not the
   findings. Canonical format: [document-change-log.md](references/document-change-log.md).

   **Never write the gate `.yml` from here** — that file belongs to `qa-gate` alone. The converse
   also holds: `qa-gate` never touches the document. See
   [`docs/reference/anti-patterns.md`](../../docs/reference/anti-patterns.md).

**QA Report Location and Naming:**

- **Stories**: `story.[P].[E].[S].qa.[number].[descriptive-name].md`
- **Tasks**: `task.[number].qa.[number].[descriptive-name].md`
- **MUST co-locate with the story/task file in the same directory**

**Story Directory Structure:**

Each story has its own subdirectory containing all related files:

```
stories/
└── story.{P}.{E}.{S}.{story-name}/
    ├── story.{P}.{E}.{S}.{story-name}.md           # Story file
    ├── story.{P}.{E}.{S}.qa.{number}.{descriptive-name}.md  # QA report
    ├── story.{P}.{E}.{S}.gate.{number}.{descriptive-name}.yml # Gate file
    ├── story.{P}.{E}.{S}.bug.1.{description}.md    # Bug report 1
    ├── story.{P}.{E}.{S}.bug.2.{description}.md    # Bug report 2
    └── ...
```

**Naming Convention:**

- All files in a story directory share the same base: `story.{P}.{E}.{S}`
- File type is indicated by the segment after the story ID: `.qa.`, `.gate.`, `.bug.{number}.`
- QA reports and Gates include a sequential number: `.qa.1.`, `.gate.1.`, etc.
- Bug reports include a sequential number: `.bug.1.`, `.bug.2.`, etc.
- Descriptive name comes last before the file extension

**Examples:**

- Story directory: `docs/prd/domain-name/prd.1.example-area/epics/epic.1.178.feature-ui/stories/story.1.178.8.example-feature/`
- Story file: `story.1.178.8.example-feature.md`
- QA report: `story.1.178.8.qa.1.example-feature.md`
- Gate file: `story.1.178.8.gate.1.example-feature.yml`
- Bug report: `story.1.178.8.bug.1.android-swipe-jank.md`

**QA Report Structure:**

````markdown
# QA Report: Story [P].[E].[S] - [Story Title]

**Epic**: [Epic Name]
**Story**: [P].[E].[S] - [Story Title]
**QA Engineer**: QA Engineer
**Testing Completed**: [Date]
**Status**: PASS/CONCERNS/FAIL

---

## Executive Summary

[Brief summary of testing scope and overall assessment]

## Testing Scope

### Prerequisites Verified ✅

- [x] Code is implemented and functional
- [x] Basic test suite exists and passes
- [x] Dependencies are available
- [x] [Other prerequisites]

### Testing Approach

- [ ] Manual Testing
- [ ] Automated Testing
- [ ] Performance Testing
- [ ] Security Review

[The CI_SUMMARY line from the gate step's CI read — e.g. `CI on {sha}: 1 failed (0 pre-existing)`,
or `CI on {sha}: pending` — always present, since an undecided reading is recorded here and nowhere
else]

## Test Results Summary

### Acceptance Criteria Status

| AC  | Status  | Test Result | Notes                     |
| --- | ------- | ----------- | ------------------------- |
| AC1 | ✅ PASS | Verified    | [Brief verification note] |
| AC2 | ✅ PASS | Verified    | [Brief verification note] |

## Issues Found

### HIGH Severity Issues (X)

#### Issue 1: [Issue Title]

**Severity**: HIGH
**Category**: [Security/Performance/Reliability/etc.]
**Observation**: [Detailed description]

**Impact**: [How this affects users/system/business]

**Risk Assessment**:

- **Likelihood**: [HIGH/MEDIUM/LOW]
- **Consequence**: [HIGH/MEDIUM/LOW]
- **Business Impact**: [Description]

**Recommendation**: [Suggested fix]

**Required Actions Before Re-Review**:

1. [Specific step]
2. [Specific step]

**Retest Strategy**: [How to verify the fix]

**Gate Recommendation**: [PASS/CONCERNS/FAIL]

## New Findings This Cycle

_Re-reviews only. **Required even when empty** — `None` is an answer; an absent section is
indistinguishable from a cycle that never asked the question. The Re-Review Context table answers
"were the previous findings fixed?"; this section answers "what else is there?"._

[for each new finding not present in the previous review:]

- **[{severity}]** `{file}:{line}` — {finding} → {suggested_action}

On an **unscoped** re-review reporting zero new findings, state what was searched — a bare `None` is
a defect in the report, not a clean result:

```markdown
None. Searched unscoped (prior gate: security FAIL): full `origin/develop...HEAD` diff, {N} files.
Re-enumerated {the boundary's inputs, named} and tested each against the current implementation.
```

## Code Review

[From Phase 1.6 — advisory unless blocking resolves to true (run-level arg or frontmatter) or QA reproduced the finding (5d). Omit if the diff had no reviewable code and no documentation claims to check; a docs-only change set takes the claim-check route, so its section is present.]

**Correctness bugs ([count]):**
[for each bug finding:]

- [[severity]/[confidence]] `[file_line]`[ ⚠️ unverified anchor ([anchor_check]) — only when malformed] — [finding] → [suggested_action]

**Cleanups ([count]):**
[for each cleanup finding (reuse / simplification / efficiency):]

- `[file_line]` — [finding] → [suggested_action]

[If any finding was promoted to a gate `top_issues` entry (opt-in blocking), note its id here.]

## Performance Results

### [Performance Category] ✅

- **[Metric]**: [Value] ([Target])
- **[Metric]**: [Value] ([Target])

## Security Assessment

### Findings ✅

- [Security finding or "No security concerns identified"]

## NFR Compliance Assessment

### Performance ✅

- Status: PASS/CONCERNS/FAIL
- Notes: [Findings]

### Reliability ✅

- Status: PASS/CONCERNS/FAIL
- Notes: [Findings]

### Security ✅

- Status: PASS/CONCERNS/FAIL
- Evidence: measured/reasoned/unverified — **how** the verdict was reached. `measured` only when
  hostile candidates were actually executed, and then `probes_executed` must be > 0; a verdict
  reached by reading is `reasoned`, which is accurate rather than a failing grade. Values, the
  placement constraint and the fail-open rule for a missing key:
  [`references/qa-gate-security-evidence.md`](references/qa-gate-security-evidence.md).
  `/review-security` emits a liftable block with the same key names — consuming it is optional;
  this skill owns the field
- Probes executed: [count — required when Evidence is `measured`]
- Notes: [Findings]

### Maintainability ✅

- Status: PASS/CONCERNS/FAIL
- Notes: [Findings]

## Recommendations

### Immediate Actions (Current Sprint)

1. [Action]
2. [Action]

### Short-term Actions (Next Sprint)

1. [Action]
2. [Action]

## Test Artifacts

### Files Reviewed

- [File path]
- [File path]

### Test Commands Executed

```bash
[Command executed]
```

### Coverage Report

- **Lines**: X% covered
- **Functions**: X% covered
- **Branches**: X% covered

## Final Assessment

### Gate Status: [STATUS]

**Rationale**: [Explanation]

### Deployment Recommendation: [APPROVED/BLOCKED]

**Conditions**: [If any]

### Next Steps

1. [Step]
2. [Step]

---

**QA Report Reference**: `story.[P].[E].[S].qa.[number].[descriptive-name].md` (co-located)
**Gate File**: `story.[P].[E].[S].gate.[number].[descriptive-name].yml` (co-located)

````

**Check the report's links before leaving this step.** CI's `docs-link-check` reads every changed
`docs/**/*.md` — a QA report as much as the document beside it — and a quoted finding that contains a
bracket-paren shape renders as a live link (task.139 run 2 went red on two QA reports; task.152,
obs #155). The engine resolves against the git index, so a sibling this run wrote reads as dead
until it is staged — stage first:

```bash
git add "{story-directory}/story.{P}.{E}.{S}.qa.{number}.{descriptive-name}.md"
node .agents/skills/qa-story/references/doc-links.js --file "{story-directory}/story.{P}.{E}.{S}.qa.{number}.{descriptive-name}.md"
```

Exit 1 → fix the quotation (put it in a fence, or break the `[..](..)` shape so it no longer reads
as a link) and re-run until it exits 0. Exit 2 is a usage error: fix the call. `git add` only
stages — the pipeline commits these files next anyway, and staging is reversible.

**Stage the report alone here.** The gate does not exist yet — Output 2 (or `qa-gate`) writes it
after this — and `git add` on a missing path is fatal and stages nothing, so naming it here would
leave the report unstaged and the check reading an index without it. This report names the gate in
a code span, not a link, so nothing here depends on it; the Review Completion read-back stages the
gate once it is written.

#### Output 2: Quality Gate File

> **Precondition — no dispatched review is outstanding.** Do not write a gate while a code review dispatched in this cycle has not returned its `code_review:` block. The gate is a verdict on all the evidence, and a review still running is evidence not yet in hand — a `PASS` written now can be contradicted minutes later by the reviewer it did not wait for (task.106, obs #56). If the diff-review step reports the review as outstanding, wait against its wall-clock budget or resolve it per `references/develop-pipeline-autonomous-defaults.md` §Subagents **before** this step; never write around it. **That is the only wait.** A pending, cancelled or unavailable CI run on the PR is **not** a precondition of this step: CI is gated once, on the final commit, at `/finalise`, and no QA cycle waits on CI before then. The CI read below runs **once**, never polls, and never holds the gate: a completed failure becomes a finding, and every undecided state is recorded and changes nothing.

> **`top_issues[]` holds THIS cycle's findings only.** Do not copy a previous cycle's entries
> forward, even annotated `status: closed`, and even though carrying the history reads as helpful.
> The develop pipeline's **third-strike rule** reads the `file:` of every HIGH entry across the last
> three gates and deliberately ignores `status: closed`, so a copied-forward HIGH makes one finding
> look like a file struck twice — and a third cycle then refuses to let `/qa-fix` patch a file that
> was never the problem. The history belongs in `bug_resolution`, in the QA report's Re-Review
> Context table, and in the bug reports.

**Write the gate with the file tool, never a shell heredoc.** Bind the head and the clock first
(`git rev-parse HEAD`, `date -u +%Y-%m-%dT%H:%M:%SZ`), put the two printed values in `head:` and
`updated:`, and type the finding text once, in the file: an unquoted heredoc executes the backtick
spans a finding quotes (obs #15). Recipe: `references/file-write-rules.md#gate-write`.

**CRITICAL: Gate files MUST be co-located with story/task files (Updated 2025-12-09)**

**Gate File Location and Naming:**
- **Stories**: `story.[P].[E].[S].gate.[number].[descriptive-name].yml`
- **Tasks**: `task.[number].gate.[number].[descriptive-name].yml`
- **MUST co-locate with the story/task file in the same directory**
- Examples:
  - Story: `docs/prd/domain-name/prd.1.module-name/epics/epic.1.1.<name>/stories/story.1.1.5.<slug>/story.1.1.5.gate.1.feature-implementation.yml`
  - Task: `docs/tasks/task.44.transactions-account-backend-integration/task.44.gate.1.transactions-account-backend-integration.yml`

**Legacy Note**: Old pattern of storing gates in `docs/qa/gates/[prd-path]/` is deprecated. All new gate files must be co-located.

**Bind the head and the clock before writing the YAML** — both are read, never typed (task.135):

```bash
GATE_HEAD=$(git rev-parse HEAD)                  # the commit this review judged — the next cycle scopes from it
GATE_UPDATED=$(date -u +%Y-%m-%dT%H:%M:%SZ)      # UTC, from the clock
```

This skill makes no commit between the review and this write, so `HEAD` here is the tree the review read.
Substitute both values into the YAML. A gate whose `updated:` was typed rather than read from the
clock is the defect task.135 removed: on task.130 four gates carried local time with a `Z` suffix,
up to three hours in the future, and the next cycle's `git log --since` scope matched nothing.
`head:` is the commit **reviewed**, not the commit the gate is committed in — the gate lands in a
later commit. The repository's gate-head freshness test fails a `schema: 2` gate whose
`head:` is not a full SHA, whose `updated:` is not a `date -u` timestamp, or whose `updated:`
precedes the head's author time when the head resolves. Existence and ancestry are checked by the
Step 3b scope block at the next cycle and by the 5c conformance lens, while the branch is intact.

**Read the PR's CI once, then compose the gate** (task.238, obs #45). A red CI lane on the PR used
to go unread until `/finalise`, which found it after a PASS gate and a 5c APPROVE (task.203,
task.236). This is the latest point a read can still change the gate, and it is a read, not a wait:

With `pr=none`, skip the block below and write `CI: not read, no PR yet`.

```bash
source references/resolve-platform.sh || exit 1
bash .agents/skills/qa-story/references/qa-ci-read.sh --vcs "$VCS" --pr "{PR_NUMBER from the PR Existence Check}"
```

Engine source: `qa-ci-read.sh` (bundled into each skill that runs it as `references/qa-ci-read.sh`). It
buckets checks exactly as `/finalise` does (`ACTION_REQUIRED` is a failure, `CANCELLED` and a running
CheckRun's `conclusion: ""` are undecided, a Bitbucket 403 is a failed read and never "no CI"), and
it maps a result only when the PR's head equals `git rev-parse HEAD`. For each completed failure it
reads the same check's latest completed run on the PR base. Map its output:

| Output | Gate entry |
|---|---|
| `CI_FINDING` `top_issue` — red on the head, green or absent on the base | a `top_issues[]` entry: `id: '{PREFIX}-CI-{n}'`, `severity: medium`, `file:` the path the failing job's log names (else the workflow file, e.g. `.github/workflows/{name}.yml`), `finding: 'CI check {check} failed on {sha} ({url}); {base evidence}'`, `suggested_action: 'reproduce locally and fix'`, `suggested_owner: dev`, `status: open` |
| `CI_FINDING` `pre-existing` — red on the base too | a `recommendations.future` entry: `action: 'CI check {check} red on {sha} and on the base ({url}; {base evidence})'`, `refs: ['{workflow file}']`, `provenance: pre-existing` — never a `top_issue`, so it never reaches `/qa-fix` with nothing to fix |
| `CI_STATE` `PENDING`, `CANCELLED`, `NONE`, `SUCCESS`, `HEAD_MISMATCH` or `UNKNOWN` | nothing in the gate |

Copy the `CI_SUMMARY=` line into the QA report's **Testing Approach** section in every case.
`severity: medium`, not `high`: a `high` would trip the third-strike rule and the convergence check
on a lane the fixer may not own, such as a flaky one, while `medium` already makes the gate
`CONCERNS` and puts the red into `/qa-fix`'s queue.

**Gate File Structure:**

```yaml
schema: 2
story: '{prd}.{epic}.{story}'
story_title: '{story title}'
gate: PASS|CONCERNS|FAIL|WAIVED
status_reason: '1-2 sentence explanation of gate decision'
reviewer: 'QA Engineer'
head: '{GATE_HEAD}'        # 40-hex — git rev-parse HEAD when the review was performed
updated: '{GATE_UPDATED}'  # date -u +%Y-%m-%dT%H:%M:%SZ at write time — never typed

top_issues: [] # Empty if no issues; otherwise a list of entries shaped:
  # - id: '{PREFIX-###}'
  #   severity: low|medium|high
  #   file: '{repo-relative path the finding is IN}'   # REQUIRED — see note below
  #   finding: '{what is wrong}'
  #   suggested_action: '{the fix}'
  #   suggested_owner: dev|sm|po
  #   status: open|closed         # set closed when a later cycle resolves it
  #   fixed_date: '{YYYY-MM-DD}'  # with status: closed
waiver: { active: false } # Set active: true only if WAIVED

# Extended fields (optional but recommended):
quality_score: 0-100 # 100 - (20*FAILs) - (10*CONCERNS) or use technical-preferences.md weights
expires: '{ISO-8601 timestamp}' # Typically 2 weeks from review

evidence:
  tests_reviewed: { count }
  risks_identified: { count }
  trace:
    ac_covered: [1, 2, 3] # AC numbers with test coverage
    ac_gaps: [4] # AC numbers lacking coverage

nfr_validation:
  security:
    status: PASS|CONCERNS|FAIL
    # `evidence:` goes BELOW `status:`, never between `security:` and `status:` —
    # the re-review probe reads the first `status:` after `security:` and fails
    # closed and silently if a key reaches that slot first. Values and the
    # probes_executed rule: references/qa-gate-security-evidence.md
    evidence: measured|reasoned|unverified
    probes_executed: 0 # REQUIRED when evidence: measured; `measured` with 0 is a schema error
    escaped: 0 # the run record's totals.escaped; non-zero is a top_issues[] finding, never PASS
    boundary_signals: [] # Phase 1.6 item 3's criteria classifier, copied (task.248)
    boundary_reason: '' # required when boundary: false sits beside a non-empty boundary_signals
    internal_reason: '' # required with boundary: internal; QUOTED, begins path#export (task.374)
    notes: 'Specific findings'
  performance:
    status: PASS|CONCERNS|FAIL
    notes: 'Specific findings'
  reliability:
    status: PASS|CONCERNS|FAIL
    notes: 'Specific findings'
  maintainability:
    status: PASS|CONCERNS|FAIL
    notes: 'Specific findings'

criteria_grades: # one entry per acceptance criterion, 1-based in document order (task.374)
  - id: 1
    kind: behaviour # behaviour | no-unit-tests | documentation | measured | process | ci-state | re-run
    status: PASS # PASS | FAIL | UNVERIFIED | DEFERRED-CI (ci-state only)
    code_citation: 'path:line' # repository-relative
    test_citation: 'path:line' # or 'NOT_APPLICABLE: <kind> criterion' for every kind but behaviour
    members: [] # a set criterion: replace [] with one indented block per member, never a flow list or inline map:
    #   members:
    #     - member: '{name}'
    #       evidence: 'path:line'
    #       status: PASS
    set_reason: '' # or, when the flagged criterion is not a set, why
    record: '' # 'path:line' in a QA report or gate, for a criterion that names one

criteria_drift: # the criteria-drift.js result (task.248)
  reason: clean|drift|new-document|no-criteria
  base: reviewed-blob|review-commit|merge-base
  changed: # one entry per changed criterion; empty when clean
    - id: '#5'
      kind: reworded|appended|added|removed
      approved: false # the new text carries `approved by <name>`
      relaxes: false # appended only: does the added text relax the criterion?
      relaxes_reason: 'An evidence note; the bound is unchanged'

recommendations:
  immediate: # Must fix before production
    - action: 'Add rate limiting'
      refs: ['api/auth/login.ts']
  future: # Can be addressed later
    - action: 'Consider caching'
      refs: ['services/data.ts']
      remedy: unverified # verified | unverified — see the note below the schema
      # verified_by: '{the command or test that showed the remedy working}' # required when remedy: verified
````

> **`remedy:` on a `recommendations.future` action says whether its fix was run** (task 275, obs #86).
> `verified` means someone ran it and it worked, and `verified_by:` names the command or test that
> showed it — a `verified` with no `verified_by:` reads as `unverified`. `unverified` (also what an
> entry with no `remedy:` reads as) means the action is a claim: a task cut from this gate runs the
> remedy before the plan builds on it (`create-task` § 3.5). Mark an action `verified` only when this
> run executed it; never because it looks right. Task.224's CR-1 prescribed "drop the cache entry and
> resolve once more", and on Node v26.8.2 that fix failed.

> **`file:` is required on every `top_issues[]` entry**, and it must be a repo-relative path that
> appears in the change set — not a description, not a module name, not `unknown`. The develop-story
> pipeline's **third-strike rule** reads it to detect a file that HIGH findings keep circling across
> cycles, and the rule works only because `file:` is checkable against the diff. A finding that
> genuinely spans several files names the one a fix would edit first. If a finding truly has no
> file (a missing artifact, a process gap), write the path it *should* exist at.

### Gate Decision Criteria

**Deterministic rule (apply in order):**

If risk_summary exists, apply its thresholds first (≥9 → FAIL, ≥6 → CONCERNS), then NFR statuses, then top_issues severity.

1. **Risk thresholds (if risk_summary present from qa-planning):**
   - If any risk score ≥ 9 → Gate = FAIL (unless waived)
   - Else if any score ≥ 6 → Gate = CONCERNS

2. **Test coverage gaps (if trace available):**
   - If any P0 test from test-design is missing → Gate = CONCERNS
   - If security/data-loss P0 test missing → Gate = FAIL

3. **Issue severity:**
   - If any `top_issues.severity == high` → Gate = FAIL (unless waived)
   - Else if any `severity == medium` → Gate = CONCERNS

4. **NFR statuses:**
   - If any NFR status is FAIL → Gate = FAIL
   - Else if any NFR status is CONCERNS → Gate = CONCERNS
   - Else → Gate = PASS

- **WAIVED** only when waiver.active: true with reason/approver

> **Code-review findings (Phase 1.6):** a finding the reviewer merely claims does NOT enter `top_issues` and does NOT affect the gate by default. Only when blocking resolves to true (the run-level `code_review_blocking=true` arg or `code_review_blocking: true` in the story's frontmatter) are `category: bug` + `confidence: high` findings appended to `top_issues[]` — at which point the top_issues severity rules above apply unchanged. Cleanups and non-high-confidence findings are always advisory. One exception covers this whole note: a `category: bug` finding QA reproduces by execution (step 5d) enters `top_issues[]` at any confidence with no opt-in, unless the story sets `code_review_blocking: false`.

**Detailed criteria:**

- **PASS**: All critical requirements met, no blocking issues
- **CONCERNS**: Non-critical issues found, team should review
- **FAIL**: Critical issues that should be addressed
- **WAIVED**: Issues acknowledged but explicitly waived by team

### Quality Score Calculation

```text
quality_score = 100 - (20 × number of FAILs) - (10 × number of CONCERNS)
Bounded between 0 and 100
```

If `technical-preferences.md` defines custom weights, use those instead.

### Suggested Owner Convention

For each issue in `top_issues`, include a `suggested_owner`:

- `dev`: Code changes needed
- `sm`: Requirements clarification needed
- `po`: Business decision needed

### Review Completion

After review:

1. Create QA report file: `story.[P].[E].[S].qa.[number].[descriptive-name].md` (co-located with story file)
2. Create quality gate file: `story.[P].[E].[S].gate.[number].[descriptive-name].yml` (co-located with story file — the directory `qa-cycle.sh` searches; a gate written elsewhere is one no later step finds, obs #194)
3. **Update Story/Task File with QA Results**:

   **Replace the whole `## QA Testing Results` section from the gate just written — never patch
   it field by field.** On a re-review the section already exists, and editing only the fields
   that changed leaves the rest looking current: on task.110 the `NFR Status` line stayed at
   cycle 1's values through four cycles (obs #92). Render the section from the gate in full, then
   check that every NFR status in it equals the gate's `nfr_validation.<axis>.status` before
   writing.

   **For Stories - Update these sections:**

   a. **QA Testing Results** section:

   ```markdown
   ## QA Testing Results

   **QA Status**: ✅ PASS / ⚠️ CONCERNS / ❌ FAIL
   **QA Engineer**: QA Engineer
   **Testing Date**: [Date]
   **Quality Score**: [score]/100
   **Gate Decision**: [PASS/CONCERNS/FAIL/WAIVED]

   ### QA Report

   - **Full Report**: [story.[P].[E].[S].qa.[number].[descriptive-name].md](./story.[P].[E].[S].qa.[number].[descriptive-name].md)
   - **Gate File**: [story.[P].[E].[S].gate.[number].[descriptive-name].yml](./story.[P].[E].[S].gate.[number].[descriptive-name].yml)

   ### Test Coverage Summary

   - **Acceptance Criteria Tested**: [X/Y]
   - **Tests Executed**: [Count]
   - **Critical Issues**: [Count]
   - **NFR Status**: Security: [STATUS], Performance: [STATUS], Reliability: [STATUS], Maintainability: [STATUS]

   ### Key Findings

   [Brief summary of critical issues or concerns, or "No critical issues identified"]
   ```

   **Write (a) through the engine — one call, never a hand edit.** Save the rendered section to
   `.claude/state/qa-results-section.md`, then:

   ```bash
   # QA Testing Results writer (task 155) — replaces, relocates or creates the one section.
   [ -f "$STORY_FILE" ] || { echo "HALT: STORY_FILE ('$STORY_FILE') is not a file — bind this skill's work-item path in this shell"; exit 1; }
   case "$(basename "$STORY_FILE")" in task.*) QA_DOC_TYPE=task ;; *) QA_DOC_TYPE=story ;; esac
   command node -e '
     const fs = require("fs");
     const QR = require("./.agents/skills/qa-story/references/qa-results.js");
     const [file, sectionFile, docType] = process.argv.slice(1);
     const r = QR.upsertQaResults(fs.readFileSync(file, "utf8"),
                                  fs.readFileSync(sectionFile, "utf8"), { docType });
     if (!["replaced", "relocated", "created"].includes(r.reason)) {
       console.error(`HALT qa-results: ${r.reason}${r.detail ? ` (${r.detail})` : ""} — ${file} not written.` +
         (r.reason === "multiple" ? " Keep the copy whose Gate File link names the highest gate, delete the others by hand, re-run." :
       r.reason === "unbounded" ? " The existing section cannot be bounded: it opens a fence that never closes, or the text a replace would remove holds a change-log marker, an H1/H2 (setext included), a Change Log heading (a fenced `# comment` counts) or, under a change log, a dated log row; or a carried Bug Reports / Deferred Work list continues past a label and a paragraph (`carried-tail:`). The detail names the line. Fix that section by hand, re-run." :
       r.reason === "bad-section" ? " The rendered section was refused; the detail names the rule. Fix the render (one section, no own Bug Reports or Deferred Work block, no trailing HTML comment), re-run." :
       r.reason === "unplaceable" ? " The write would not read back as exactly one section (an unclosed fence near the insertion point?), or the written section would be refused by the next write (the detail names the line: a dated row under a change log, or a carried list cut by a label and a paragraph). Fix by hand, re-run." : ""));
       process.exit(1);
     }
     fs.writeFileSync(file, r.content);
     fs.unlinkSync(sectionFile); // consumed: a stale copy must not feed the next cycle
     console.log(`qa-results: ${r.reason}`);
   ' "$STORY_FILE" .claude/state/qa-results-section.md "$QA_DOC_TYPE"
   ```

   The engine is `references/qa-results.js`. It places a new section immediately before the
   change-log block (else before `## Dev Agent Record` for a story, `## Progress Tracking` for a
   task, else at the end), moves one it finds **inside** the change-log block out of it
   (`relocated`), and **refuses** a document that already carries more than one (`multiple`) — it
   never guesses which copy is current. It also refuses a section it cannot bound (`unbounded`: an
   unclosed fence, or removed text that carries a change-log marker, an H1/H2 or a Change Log
   heading — scanned ignoring fences, so a fenced `# comment` counts — or a carried Bug Reports /
   Deferred Work list that continues past a label and a paragraph, `carried-tail:`) and a write
   that would not read back as one section, or whose written section the next write would refuse
   (`unplaceable`). On any
   refusal the step halts; a hand edit is not a fallback. A `### Bug Reports`
   list (`create-bug-report`) or `### Deferred Work` block (the pipeline's loop exit) already inside the
   section is carried through the replace; the rendered section must not include either — a render
   that does is refused as `bad-section`. Write (a) **before** the Change Log row in (d). A hand-rolled
   `slice(indexOf(…), indexOf("## Change Log"))` stacked four copies on task.145 (obs #178).

   b. **QA Completion Summary** section (if testing is complete):

   ```markdown
   ## QA Completion Summary

   **Final QA Status**: ✅ Passed / ⚠️ Passed with Concerns / ❌ Failed
   **QA Engineer**: QA Engineer
   **Final Testing Date**: [Date]

   ### Test Results Summary

   - **All Acceptance Criteria Met**: Yes / No
   - **Bug Reports Created**: [Number]
   - **Bug Reports Closed**: [Number]
   - **Regression Tests**: Passed / Failed
   - **Performance**: Acceptable / Issues Found
   - **Ready for Deployment**: Yes / No / Conditional

   ### Final Notes

   [Summary of recommendations, deployment conditions, or follow-up items]
   ```

   c. **Update Story Status** based on gate decision:
   - PASS → **leave at `ready-for-review`** — QA passing is not acceptance
   - CONCERNS → **leave at `ready-for-review`** (with notes about concerns)
   - FAIL → `in-progress` (requires fixes; this is the QA loop's backward edge)
   - WAIVED → **leave at `ready-for-review`** (with waiver notes)

   > **`accepted` is `finalise`'s to write, and only after the DoD check.** A gate PASS says the
   > implementation is good; it does not say the Definition of Done is met, and on a repo where CI
   > is a DoD gate it does not even say the build is green. Writing a terminal status here would
   > announce acceptance before the check that can refuse it.
   >
   > ⚠️ **Do not write `Ready for Done` or `Reopened`.** Both are outside the canonical set in
   > [`document-status-lifecycle.md`](references/document-status-lifecycle.md), which admits only
   > `draft`, `planned`, `ready-for-development`, `in-progress`, `ready-for-review`, `accepted` and
   > `cancelled`. A consumer repo that lints its status vocabulary will go **red** on either — and
   > because `finalise` overwrites the value minutes later, the window is short enough that the
   > fault only surfaces when a commit lands inside it. Observed live in `tinker-city`: `docs-lint`
   > runs ungated on every PR there and failed on `ready-for-done` during a DoD verification.
   >
   > These are **story/task** statuses. **Bug-report** statuses are a separate lifecycle
   > (`New | In Progress | Ready for QA | Reopened | Closed`) and `Reopened` remains correct there.

   d. **Append the verdict row to `## Change Log`** — after (a) is written through the engine and in
   the same pass as (b)–(c), bumping
   frontmatter `updated`:

   ```markdown
   | 2026-05-14 |  | QA gate CONCERNS (6/10) — 2 findings | qa-story |
   ```

   One row per QA cycle. `Version` stays blank — only `/finalise` bumps it. Set `updated:` with
   `change-log.js`'s `bumpUpdated(content, <row date>)`, never by hand — item 3e reads it back.
   Name the decision, the score and the finding count; the detail lives in the QA report this row
   sits alongside. A clean
   cycle still writes a row. Canonical format:
   [document-change-log.md](references/document-change-log.md).

   **For Tasks - Update similar sections** in task file with QA assessment results (the Change Log
   row is written by `qa-task` in its Step 12, with `Author` = `qa-task`)

   e. **Read the claims back** — after (a)–(d), before item 6 posts anything. The edit above wrote
   links to the report and gate and a Change Log row paired with `updated:`; nothing read them
   back, and a check that runs before the claim is written cannot check it.

   ```bash
   # From the repository root. {story-file} is the story (or task) document items 3a–3d just edited — substitute it; the script
   # refuses an unsubstituted placeholder (exit 2), so a block run as delivered
   # cannot pass by reading nothing. --target is the PR's base, as the drift block resolves it:
   # the read-back re-runs criteria-drift.js and needs the same merge-base fallback.
   TARGET=$(cat .claude/state/qa-pr-none-base 2>/dev/null || gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo develop)
   command node .agents/skills/qa-story/references/qa-read-back.js --doc "{story-file}" --target "$TARGET"
   ```

   `qa-read-back.js` is the read-back, defined once for both QA skills and tested directly
   (`references/tests/qa-read-back.test.mjs`). It **decides**: exit 0 is clean, exit 1 is a
   item 3e HALT with each problem and its remedy printed, and exit 2 is "could not look" (bad
   arguments, an unreadable document, a sibling engine that did not load). Exit 2 is never a pass. It
   checks seven things:

   1. **The claims exist.** This cycle's gate and QA report are in the work item's directory, the
      document links **those two files** — not an earlier cycle's (task.158) — and it has a Change
      Log row. An absent one halts, named.
   2. **What this run wrote is staged.** The link check reads the index, so the script stages the
      document, gate and report, plus every linked target that is **`untracked`** and a regular file
      under the work item's own directory. A `git add` that fails on a held `.git/index.lock` is
      retried at 200, 400 and 800 ms, once per run — after one path outlasts the retries, later
      paths try once — and `--json` reports `stageAttempts`; any other failure, or a lock that
      outlasts the retries, halts. An untracked target elsewhere
      is left alone and reported, so unrelated work never rides into the QA commit.
   3. **Every link resolves against the index.** It uses `doc-links.js`, where **`missing`** means
      never written, or a case-mismatched name that only a case-insensitive disk found. **`ignored`**
      means gitignored, so it can never be committed. **`outside-repo`** and **`unverifiable`** also
      halt.
   4. **`updated:` accounts for the newest row** (`change-log.js` `checkUpdatedCoherence`). When it
      does not, apply `bumpUpdated(content, <that row's date>)` and re-run.
   5. **The verdict is this cycle's** (task.192). Every `**Gate Decision**` line in the
      `## QA Testing Results` section, and the newest `QA gate …` row written by `qa-task` or
      `qa-story`, name the token in this cycle's gate (`gate:`). Later `finalise` rows and QA's own
      `Status →` rows are ignored. A `qa-fix` row after that `QA gate` row halts: it means this
      cycle wrote no row of its own, which a repeated verdict would otherwise hide. A missing
      section, decision line, `QA gate` row or `gate:` token halts too. When it halts, re-render
      the section from this gate and append the `QA gate <TOKEN>` row, then re-run.
   6. **The gate answers the finalise rules** (task.248). It re-runs Phase 1.6 item 3's criteria
      classifier itself. When the criteria carry a signal, the gate must record `boundary_signals`,
      and either `boundary: true` or a `boundary_reason`. It re-runs the drift block's
      `criteria-drift.js` too, against `--target`: every criterion the engine reports changed must
      be in `criteria_drift.changed` with the engine's kind, and every `appended` entry must answer
      `relaxes: true|false` with a `relaxes_reason`. The drift is re-derived whenever the document
      has criteria, whatever keys the gate carries: a gate that leaves `criteria_drift` out is
      asked all the same.
   7. **The grades answer finalise's rules** (task.374). `criteria-grades.js` checks
      `criteria_grades`: one grade per criterion, the citations its kind needs, every citation
      resolving to a tracked or staged line, a set graded member by member, a record criterion
      citing its record, and no `FAIL` or `UNVERIFIED` grade beside a gate that leaves the loop.
      When the gate records `boundary: internal`, `internal-boundary.js` runs finalise Step 3c's
      conditions on `internal_reason`.

   **Do not post the QA summary (item 6) over exit 1 or 2.** Posting over it reproduces task.141: a PR comment linked
   a report that did not exist, found only by CI's `link-check`, and a row was dated after `updated:`,
   found only by CI's `work-item-artifact-naming` §5. The read-back was a fenced block in both skills
   for three QA cycles, and each cycle found a new gap in it (task.149 BUG-2, -3, -5, -6, -7). One
   script replaced the two copies. (obs #164)

4. Recommend next action based on gate decision
5. If files were modified during refactoring, list them in QA report and ask Dev to update File List
6. **Post QA Summary to PR** (with `pr=none`, post nothing and record `PR comment: none, no PR yet`) — **CRITICAL / BLOCKING**: This step is mandatory. The review is NOT complete until the PR comment is confirmed posted. Do not skip, defer, or treat as optional.

   > **Precondition — no dispatched review is outstanding.** Do not publish a gate the gate step could not have written: if a code review dispatched in this cycle is still running, the gate does not exist yet and there is nothing to post. A gate published before its review returns is read as final by everyone downstream — the PR, the tracker card, the finalise DoD — and is not retracted when the review lands (task.106, obs #56).


   Use the PR metadata stored in Prerequisites.

   **Resolve the platform first.** Source the resolver with `source references/resolve-platform.sh || exit 1` — guarded, because that file also validates the platform and access keys and returns non-zero on an unrecognised value. It sets `VCS` (which this step branches on) and provides `tracker_call_with_retry` (3× exponential backoff: 1s, 2s, 4s). Transient GitHub API / Anthropic API errors are common on long QA runs; the helper retries transparently before reporting failure. On Bitbucket, derive the REST coordinates and resolve the credential — the same Step 0.5 preamble `create-pr` uses.

   The fences below start at column 0 deliberately: the body fence is written to the file as given, and an indented body would carry its indentation into the comment verbatim.

```bash
source references/resolve-platform.sh || exit 1
# VCS = github | bitbucket; TRACKER = jira | github

if [ "$VCS" = "bitbucket" ]; then
  # Two sed passes, not one lazy-quantified capture — `[^/]+?` is a GNU
  # extension that BSD sed rejects.
  BB_PATH=$(git remote get-url origin | sed -E 's|.*bitbucket\.org[:/]||; s|\.git$||')
  BB_WORKSPACE=$(echo "$BB_PATH" | cut -d'/' -f1)
  BB_REPO=$(echo "$BB_PATH" | cut -d'/' -f2)
  BB_API="https://api.bitbucket.org/2.0"
  # Sets BB_CURL_AUTH (curl args) and BB_AUTH_SCHEME; non-zero when neither an
  # access token (Bearer) nor username + API token (Basic) is set.
  source references/bitbucket-auth.sh || exit 1
fi
```

   **Write the body to a file, then post it.** Always `--body-file`, never an inline `--body`: the body below carries backticks, `$(…)` and newlines, and an inline string invites the shell to evaluate them before `gh` ever sees them. The file is also what the Bitbucket arm reads. Write it with the file tool in one call and post it in a later one (`references/file-write-rules.md#fresh-body-post`).

```bash
# Item 3e's rule, re-checked here: every block runs as its own shell, and a run that
# batches 3e and 6 drops the prose between them (obs #226, #288).
TARGET=$(cat .claude/state/qa-pr-none-base 2>/dev/null || gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo develop)
command node .agents/skills/qa-story/references/qa-read-back.js --doc "{story-file}" --target "$TARGET" >/dev/null || { echo "HALT: read-back not clean — not posting"; exit 1; }
mkdir -p .claude/state
echo "body file: .claude/state/qa-comment-body.md"
```

Now write `.claude/state/qa-comment-body.md` with the **file tool**, in one call, with every `[…]` and
`{…}` placeholder filled in textually. Nothing expands here: the file tool writes the text as given, so
a `$` or a backtick in a finding is safe. Then run the block after it, in a later call. Body:

```markdown
## 🧪 QA Review: [GATE_DECISION]

**Gate Decision**: ✅/⚠️/❌ [PASS/CONCERNS/FAIL]
**Quality Score**: [score]/100
**Reviewer**: QA Engineer
**Date**: [date]
**PR**: #{PR_NUMBER} - {PR_TITLE}
**PR State**: {PR_STATE}

---

### 📋 QA Artifacts

- **QA Report**: [story.[P].[E].[S].qa.[number].[descriptive-name].md](path/to/report.md)
- **Gate File**: [story.[P].[E].[S].gate.[number].[descriptive-name].yml](path/to/gate.yml)

### ✅ Summary

- **Tests Executed**: [Count]
- **AC Coverage**: [X/Y covered]
- **NFR Status**: Security: [PASS/CONCERNS/FAIL], Performance: [PASS/CONCERNS/FAIL], Reliability: [PASS/CONCERNS/FAIL], Maintainability: [PASS/CONCERNS/FAIL]
- **Critical Issues**: [count]
- **Coverage Gaps**: [count]
- **Code Review** (Phase 1.6): [B] bug(s), [C] cleanup(s) — [advisory, or '[N] promoted to gate (code_review_blocking)']

### 🔎 Code Review Findings

[Top correctness bugs + notable cleanups from Phase 1.6, each `file:line — finding`. "None identified" if empty. Advisory unless blocking resolves to true (run-level arg or frontmatter) or QA reproduced the finding (5d).]

### 🎯 Critical Issues

[List critical issues if any, or "None identified"]

### 🚀 Deployment Recommendation

**Status**: ✅/⚠️/❌ [APPROVED/APPROVED WITH CONCERNS/BLOCKED]

**Conditions**: [Any conditions for deployment]

### 📝 Next Steps

1. [Step 1]
2. [Step 2]

---
```

```bash
# Re-checked immediately before the post: the body was written in an earlier call, and the
# read-back can have gone stale since (obs #226, #288).
TARGET=$(cat .claude/state/qa-pr-none-base 2>/dev/null || gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo develop)
command node .agents/skills/qa-story/references/qa-read-back.js --doc "{story-file}" --target "$TARGET" >/dev/null || { echo "HALT: read-back not clean — not posting"; exit 1; }
# A new shell: re-bind the body file the file tool wrote above.
BODY_FILE=.claude/state/qa-comment-body.md
# The path is fixed, so a missing file means the write above did not happen. The file is removed
# after the post attempt below, so a file found here was written for THIS post.
[ -s "$BODY_FILE" ] || { echo "HALT: $BODY_FILE is missing or empty — write it with the file tool first"; exit 1; }

# The plain-language lead, obtained ONCE and folded into $BODY_FILE — ABOVE the
# arm split below, so the GitHub and Bitbucket arms post the same bytes and
# cannot drift. `qa-gate-{N}` is the same stage the tracker comment for this
# moment uses; a pull-request comment about a moment that also exists on the
# tracker reuses that stage rather than inventing a second vocabulary.
#
# GATE_DECISION is bound HERE, deliberately. The body above was written with the
# file tool, so its [GATE_DECISION] placeholder is filled in textually when
# the body is written — it never becomes a shell variable. Set this to the same
# verdict you wrote into the body: PASS, CONCERNS, FAIL or WAIVED.
GATE_DECISION="{PASS|CONCERNS|FAIL|WAIVED — the same verdict written into the body above}"

# The verdict is MAPPED, never passed through: `CONCERNS` tells an outside reader
# nothing about whether to worry. Pass the raw token and let the catalogue map
# it — an unknown verdict renders "the results are recorded below" rather than
# defaulting to reassurance.
# The QA cycle number lives in the gate filename this run just wrote — the
# highest-numbered `*.gate.{N}.*.yml` in the directory. It is the STAGE SUFFIX
# (`qa-gate-3`), which is what keys the tracker comment's idempotency marker:
# bare `qa-gate` was suppressed by cycle 1's marker on every later cycle
# (task.121). ONE definition — the bundled `qa-cycle.sh` — called in EVERY block
# that needs the cycle: each fenced block runs as its own shell, so a value
# derived in this block does not exist in Step 6b's (TASK-121-BUG-2). The helper
# refuses rather than guesses: no numbered gate → empty stdout, one ⚠️ line on
# stderr, exit 1. A guessed `1` would key every cycle to cycle 1's marker, the
# very suppression this suffix exists to end. The lead below renders the same
# sentence with or without the suffix; passing it keeps this call textually
# identical to the tracker call so one guard covers both — and when the cycle
# is unknown the pull-request comment still posts, without the lead, because it
# carries no marker and losing it would hide the ⚠️ from the reviewer.
# Every path in this block resolves from the REPOSITORY ROOT — `.claude/state/…`
# above, and `.agents/skills/qa-story/references/…` for the helper and the lead
# CLI here — one cwd per block, the same cwd in every block (TASK-121-BUG-4,
# BUG-6). What a block inherits from earlier blocks is the INPUTS an agent
# re-binds when it runs the block ($STORY_DIR, $GATE_DECISION, $BODY_FILE,
# $PR_URL); a COMPUTED value like the cycle never is.
QA_CYCLE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR"); rc=$?
# rc 1 = the helper REFUSED (no numbered gate) → empty, the skip branch below.
# Anything else (127 not found, 126 not runnable) is a broken invocation, and
# it must not wear a refusal's clothes — that is how BUG-4 hid for a cycle.
[ "$rc" -le 1 ] || { echo "⚠️  qa-cycle.sh not runnable (rc=$rc) — check the path" >&2; exit 1; }
if [ -n "$QA_CYCLE" ]; then
  # open_count: the gate's OPEN top_issues entries, so a PASS lead never says "no problems"
  # beside open lows (task 275, obs #84). Read from the gate this cycle wrote, by the one
  # helper the issue-comment arm below also calls — never a grep over the file, which counts
  # closed entries too. A gate it cannot read stops here: no count must never render as zero.
  THIS_GATE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" --path gate) || exit 1
  OPEN_COUNT=$(node .agents/skills/qa-story/references/gate-open-count.js "$THIS_GATE") || exit 1
  LEAD=$(node .agents/skills/qa-story/references/stakeholder-summary-cli.js --stage "qa-gate-${QA_CYCLE}" \
    --slot verdict="$GATE_DECISION" --slot open_count="$OPEN_COUNT") || exit 1
  printf '%s\n\n---\n\n%s\n' "$LEAD" "$(cat "$BODY_FILE")" > "${BODY_FILE}.tmp" \
    && mv "${BODY_FILE}.tmp" "$BODY_FILE"
else
  echo "⚠️  QA cycle unknown (see qa-cycle.sh above) — posting the PR comment without its lead"
fi

if [ "$VCS" = "github" ]; then
  tracker_call_with_retry gh pr comment "$PR_URL" --body-file "$BODY_FILE"
  COMMENT_RC=$?
elif [ "$VCS" = "bitbucket" ]; then
  BB_COMMENT_PAYLOAD=$(jq -n --arg raw "$(cat "$BODY_FILE")" '{content: {raw: $raw}}')
  curl -sf -X POST \
    "${BB_CURL_AUTH[@]}" \
    -H "Content-Type: application/json" \
    "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests/${PR_NUMBER}/comments" \
    -d "$BB_COMMENT_PAYLOAD" >/dev/null
  COMMENT_RC=$?
fi

if [ "$COMMENT_RC" -ne 0 ]; then
  echo "⚠️ PR comment failed — non-blocking. Final canonical summary will be posted by /finalise."
fi
rm -f "$BODY_FILE"   # single-use: a later cycle that skips its write must not re-post this body
```

   **The two arms are not symmetric on retry, deliberately.** `tracker_call_with_retry` wraps `gh` only, so the GitHub arm retries 3× with exponential backoff and the **Bitbucket arm is single-shot** — the same asymmetry `qa-fix` ships and states. A `bitbucket_call_with_retry` helper would close the gap across every Bitbucket call site in the repo and is worth its own task — do not smuggle one in here.

   **This comment is per-cycle and deliberately not idempotent.** Each QA cycle posts its own decision, so the PR carries the history. Do **not** import `finalise`'s marker/update logic: `finalise` owns the single canonical summary at pipeline end, and this step owns the running commentary. Only the Bitbucket *transport* is borrowed from it.

   **Verify the comment was posted**: Confirm `COMMENT_RC` is 0. On GitHub the helper retries 3× on transient failure (5xx, rate limit, Anthropic API blip); on Bitbucket there is one attempt. If it still fails, report the error to the user and provide the comment body (`.claude/state/qa-comment-body.md`) for manual posting. Do NOT proceed to step 6b until the comment is confirmed posted.

6b. **Comment on Tracker Issue (graceful — non-blocking)**

Branch on the tracker resolved by `source references/resolve-platform.sh || exit 1` (which sets `TRACKER=github|jira`). Keep the `|| exit 1` — the resolver returns non-zero on an unrecognised `tracker:`, `vcs:` or `access:` value, and sourcing it bare would continue past the rejection with a default.

**One call, both trackers.** `tracker-comment.js` resolves `TRACKER` itself, so the issue identifier
is the only thing that differs between the two arms. Resolve it, then make the single call:

```bash
# The issue identifier — whichever tracker this project uses.
if [ "$TRACKER" = "jira" ]; then
  QA_ISSUE=$(grep -E '^jira_key:' "$STORY_FILE" | head -1 | sed -E 's/jira_key:[[:space:]]*//' | tr -d '"'"'"' ')
  [ "$QA_ISSUE" = "null" ] && QA_ISSUE=""
else
  QA_ISSUE="$GITHUB_ISSUE_QA"
fi
```

If `QA_ISSUE` is empty, skip this step silently — the story has no linked tracker issue.

```bash
if [ -n "$QA_ISSUE" ]; then
  mkdir -p .claude/state
  if [ -n "$PR_NUMBER" ]; then PR_LINE="PR #$PR_NUMBER: $PR_URL"; else PR_LINE="no PR yet"; fi
  printf 'QA %s (%s/100) — %s\n' \
    "$GATE_DECISION" "$score" "$PR_LINE" > .claude/state/comment-body.md

  # The cycle — the stage suffix — is derived HERE, in this block, by the same
  # helper Step 6 called. This block runs as its own shell, so Step 6's
  # $QA_CYCLE does not exist here (TASK-121-BUG-2). No fallback: a comment keyed
  # to a guessed cycle is the suppression this suffix exists to end, so an
  # unknown cycle skips the post and says so.
  #
  # Addressed from the REPOSITORY ROOT — `.agents/skills/qa-story/references/…` —
  # like the engine call below and like every block in this skill: one cwd,
  # the repository root, everywhere (TASK-121-BUG-4, BUG-6). What this
  # block inherits from earlier blocks is the INPUTS an agent re-binds when it
  # runs a block ($STORY_DIR, $QA_ISSUE, $GATE_DECISION, $score, $PR_NUMBER,
  # $PR_URL); a COMPUTED value like the cycle is never carried over.
  QA_CYCLE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR"); rc=$?
  # rc 1 = the helper REFUSED (no numbered gate) → empty, the skip branch below.
  # Anything else (127 not found, 126 not runnable) is a broken invocation, and
  # it must not wear a refusal's clothes — that is how BUG-4 hid for a cycle.
  [ "$rc" -le 1 ] || { echo "⚠️  qa-cycle.sh not runnable (rc=$rc) — check the path" >&2; exit 1; }

  # blocking_count — the high-severity entries in the gate this run just wrote:
  # the gate that CARRIES the cycle number above, so the count and the suffix
  # cannot name different rounds. Derived here, at the call, rather than carried
  # from earlier: the gate file is the authority on what blocks, and it is
  # complete by this point. Re-resolve rather than reusing LATEST_GATE from
  # Phase 0 — that one names the PREVIOUS run's gate (it is read to decide
  # whether to re-review), and this run has written a newer one since.
  # The file from the same helper (task.158): the name-glob lookup it replaced missed a
  # zero-padded gate.02 and read BLOCKING_COUNT 0 on a gate with a HIGH entry. A cycle no ONE
  # file carries (two claim it) stops here — an empty THIS_GATE would post "nothing blocking".
  THIS_GATE=""
  if [ -n "$QA_CYCLE" ]; then
    THIS_GATE=$(bash .agents/skills/qa-story/references/qa-cycle.sh "$STORY_DIR" --path gate); rc=$?
    [ "$rc" -eq 0 ] || { echo "⚠️  qa-cycle.sh --path gate refused cycle $QA_CYCLE (rc=$rc) — resolve the gate files named above" >&2; exit 1; }
  fi
  # `|| true`, NOT `|| echo 0`. `grep -c` PRINTS "0" and EXITS 1 when it matches
  # nothing, so `|| echo 0` appends a second zero and the variable becomes the
  # two-line string "0\n0" — which the engine's numeric coercion then reads as
  # NaN and drops. The slot would vanish on exactly the clean gates where saying
  # "no blocking issues" matters most, and nothing would report it.
  BLOCKING_COUNT=$(grep -c '^ *severity: high' "$THIS_GATE" 2>/dev/null || true)
  BLOCKING_COUNT=${BLOCKING_COUNT:-0}

  if [ -n "$QA_CYCLE" ]; then
    # open_count — the open top_issues entries, from the one helper (task 275). Unlike
    # BLOCKING_COUNT above there is no `|| true` default: a gate the helper cannot read
    # stops the post, because a defaulted 0 renders "no problems".
    OPEN_COUNT=$(node .agents/skills/qa-story/references/gate-open-count.js "$THIS_GATE") || exit 1
    node .agents/skills/qa-story/references/tracker-comment.js \
      --issue "$QA_ISSUE" --body-file .claude/state/comment-body.md \
      --stage "qa-gate-${QA_CYCLE}" \
      --slot verdict="$GATE_DECISION" \
      --slot blocking_count="$BLOCKING_COUNT" \
      --slot open_count="$OPEN_COUNT" \
      --json \
      || echo "⚠️  Tracker issue comment failed — continuing"
  else
    echo "⚠️  Tracker issue comment skipped — QA cycle unknown (see qa-cycle.sh above)"
  fi
fi
```

> **This replaced a bare `gh issue comment` on the GitHub arm.** That call carried no idempotency
> marker, so a resumed QA cycle posted a second copy; it was `gh`-only, so a Jira consumer got the Jira
> arm's comment and GitHub consumers got an unmarked one; and after task.104 it would have been one of
> the last tracker comments in the pipeline with no plain-language lead. Collapsing the two arms is
> what makes the same QA outcome read the same way on either tracker.
>
> **It also gave up the `tracker_call_with_retry` 3× backoff.** The engine owns the `ACCESS_TRACKER`
> deferral gate but has no retry of its own, and re-wrapping it would double-defer — so the retry is
> genuinely given up, and the `|| echo … continuing` above is what stands in its place. That matches
> `review-task`, the reference implementation for a converted site.
>
> **The two slots `qa-gate` reads are `verdict` and `blocking_count` — not `pr`.** `pr` is a real slot
> name on `in-review` and `done`, which is exactly what makes it look right here; the `qa-gate`
> template never reads it, and the engine validates no slot names, so passing it would be silently
> dropped. The PR stays in the body, where it already is.
>
> **`verdict` is passed as the raw gate token, and that is correct here** — it is the one slot the
> engine *maps* rather than prints, turning `PASS`/`CONCERNS`/`FAIL`/`WAIVED` into a plain sentence.
> The score deliberately does **not** reach the lead: a number on an unexplained scale is precisely
> what the standard forbids. It stays in the body.

> Engine source: `references/tracker-comment.js` (bundled into each skill as `references/tracker-comment.js`). Contract: `references/tracker-comment-contract.md`.


Read `reason` and act per [`references/tracker-comment-contract.md`](references/tracker-comment-contract.md) — only `no-credentials` may fall back to the Atlassian MCP tool.
3.  On success: log `📨 QA summary posted to Jira issue ${JIRA_KEY}`.
4.  On failure: log `⚠️ Jira comment failed for ${JIRA_KEY} — PR comment was posted successfully. Continuing.` (non-blocking — do not halt qa-story).

If `jira_key` is absent or null, skip silently. Failure does NOT halt the skill. Cross-reference: `qa-fix` and `finalise` post through the same `tracker-comment.js` call.

7. **Communicate to user** — **CRITICAL / BLOCKING**: Provide constructive feedback and actionable recommendations. This step is required — do not end the skill silently. Always output:
   - Gate decision and quality score
   - Top issues summary
   - Explicit next steps for the developer

**Review Completion Checklist — tick off each before marking the review done:**

- [ ] Every artifact the document links to resolves — item 3e ran after the edit: no `missing` link, no `stale-updated`
- [ ] Gate YAML file created and saved (co-located with story/task)
- [ ] Story/task `## QA Testing Results` section updated with gate status, quality score, and links to artifacts
- [ ] Story/task status correct per gate decision — `ready-for-review` on PASS/CONCERNS/WAIVED, `in-progress` on FAIL. Never `Ready for Done`, never `Reopened`, never `accepted` (that is `finalise`'s)
- [ ] `## Change Log` row appended recording the gate verdict (blank `Version`, `Author` = `qa-story` / `qa-task`), with frontmatter `updated` bumped in the same edit
- [ ] Bug report files created for all HIGH and MEDIUM severity issues (if any)
- [ ] Story Bug Reports section updated with current bug statuses (if any)
- [ ] PR comment posted via the `$VCS` arm (step 6 — BLOCKING; not applicable with `pr=none`): on GitHub, `tracker_call_with_retry gh pr comment "$PR_URL" --body-file` — confirm exit code 0 after up to 3 attempts; on Bitbucket, the single-shot REST POST to `…/pullrequests/${PR_NUMBER}/comments` — confirm exit code 0 (no retry)
- [ ] Tracker Issue comment posted (step 6b — graceful): `tracker-comment.js` invoked and its `reason` read (skipped if `github_issue` / `jira_key` absent or null); non-blocking on persistent failure
- [ ] Next steps communicated to user (step 7 — BLOCKING): gate decision + issues + next steps output

**File Creation Locations (Updated 2025-12-09):**

- **QA Report**: Same directory as story/task file (co-located)
- **Gate File**: Same directory as story/task file (co-located)
- **Story/Task Reference**: Add `## QA Report` section with link to QA report file

**Co-location Benefits**:

- Single source of truth - all related documentation in one place
- Easier discovery - no need to search multiple directories
- Better context - story/task, implementation, QA report, and gate all together
- Version control - changes tracked together in git history

---

## Bug Report Creation (Unhappy Path)

When issues are found during story review, create bug reports following the documented workflow.

### QA Testing Outcome Paths

**Happy Path (No Issues Found)**:

1. QA tests all acceptance criteria
2. All ACs pass, no bugs found
3. QA adds completion notes to story file's QA Handoff Notes section
4. Update story status to "Done"
5. **NO bug report files created** (only QA report with PASS status)

**Unhappy Path (Issues Found)**:

1. QA creates QA report: `story.[P].[E].[S].qa.[number].[descriptive-name].md`
2. QA creates bug report files for each HIGH/MEDIUM severity issue
3. QA updates story status to "Reopened"
4. Iterative fix cycle begins (detailed below)

### When to Create Bug Reports

**Create Individual Bug Reports For:**

- Each distinct **HIGH severity** issue found
- Each distinct **MEDIUM severity** issue found
- Issues that require developer investigation and fixes

**Document in QA Report Only (No Separate Bug File):**

- **LOW severity** issues (minor cosmetic issues, typos)
- Suggestions for future improvements
- General recommendations

### Bug Report Creation Workflow

#### Step 1: Determine Bug Reports Needed

Review all issues found and categorize by severity:

- **HIGH** → Always create bug report
- **MEDIUM** → Always create bug report
- **LOW** → Document in QA report only

#### Step 2: Sequential Bug Numbering

Use sequential numbering within each story:

**Format**: `story.[P].[E].[S].bug.[bug-number].[descriptive-name].md`

**Examples**:

- First bug: `story.8.5.3.bug.1.cache-cleanup-memory-leak.md`
- Second bug: `story.8.5.3.bug.2.offline-mode-regression.md`
- Third bug: `story.8.5.3.bug.3.performance-degradation.md`

**Numbering Rules**:

- Start at 1 for each story
- Increment sequentially (1, 2, 3, ...)
- Never reuse numbers even if bugs are closed

#### Step 3: Create Bug Report Files

**Template Location**: `docs/templates/bug-report-template.md`

**File Location**: Co-locate with story file (same directory)

**Required Bug Report Sections**:

```markdown
**Bug ID**: story.[P].[E].[S].bug.[bug-number].[description]
**Related Story**: [[Story [P].[E].[S]] [Story Name]](./story.[P].[E].[S].[name].md)
**Status**: 🆕 New
**Priority**: Critical | High | Medium | Low
**Severity**: Blocker | Major | Minor | Trivial
**Created**: YYYY-MM-DD
**Assigned To**: [Developer Name]
**QA Engineer**: [QA Engineer Name]

## Bug Description

**Summary**: [1-2 sentence description]

**Expected Behavior**: [What should happen]

**Actual Behavior**: [What actually happens]

**Impact**: [How this affects users/system/business]

## Reproduction Steps

**Environment**: [OS, browser, device, etc.]

**Steps to Reproduce**:

1. [Step 1]
2. [Step 2]
3. [Step 3]

**Frequency**: Always | Sometimes | Rarely
**Reproducible**: Yes | No | Intermittent

## Evidence

**Screenshots/Videos**: [Link or embed]

**Logs and Stack Traces**:
```

[Paste relevant logs]

```

**Related Files**: [List files involved]

## Acceptance Criteria Violation

**AC Reference**: AC[N] - [AC description]

**How AC Failed**: [Specific explanation]

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)
**Date**: [Date]
**Developer**: [Name]

[Investigation notes, root cause analysis]

#### Fix Implementation (In Progress → Ready for QA)
**Date**: [Date]

**Root Cause**: [Explanation]

**Fix Description**: [What was changed]

**Files Modified**:
- [file1.ts]
- [file2.ts]

**Testing**: [How the fix was tested]

#### QA Verification (Ready for QA → Closed/Reopened)
**Date**: [Date]
**QA Engineer**: [Name]

**Verification Result**: ✅ Fixed | ⚠️ Still Failing

**Notes**: [Testing notes]

**Decision**: Closed | Reopened

### Status History

| Date | Status | Changed By | Notes |
|------|--------|------------|-------|
| [Date] | New | [QA Name] | Bug created |
| [Date] | In Progress | [Dev Name] | Investigation started |
```

#### Step 4: Update Story File

**Add Bug Report Links in Story File**:

If `## Bug Reports` section doesn't exist, add it. Then link all bug reports:

```markdown
## Bug Reports

### Open Bugs

- [Bug 8.5.3.1: Cache cleanup memory leak](story.8.5.3.bug.1.cache-cleanup-memory-leak.md) - 🆕 New - Priority: High
- [Bug 8.5.3.2: Offline mode regression](story.8.5.3.bug.2.offline-mode-regression.md) - 🆕 New - Priority: Medium

### Closed Bugs

[Will be moved here when bugs are closed]
```

#### Step 5: Update Story Status

**Status Transition**: "Ready for QA" → "Reopened"

**Update Story Metadata**:

```markdown
**Status**: ⚠️ Reopened
**Last Updated**: YYYY-MM-DD
```

### Bug Fix Iteration Cycle

After bug reports are created, the iterative fix cycle begins:

**Developer Fix Process**:

1. **Investigation** (New → In Progress)
   - Developer reads bug report
   - Investigates root cause
   - Documents findings in bug report's "Developer Fix Cycle" section

2. **Fix Implementation** (In Progress → Ready for QA)
   - Developer implements fix
   - Adds fix description, modified files, testing notes
   - Changes bug status to "Ready for QA"

3. **QA Verification** (Ready for QA → Closed/Reopened)
   - QA retests the specific bug
   - If fixed → Status: "Closed"
   - If still failing → Status: "Reopened", add new iteration section

4. **Iteration** (if Reopened)
   - Start new "Iteration 2" section in bug report
   - Repeat investigation → fix → verification cycle
   - Continue until bug is closed

5. **Final Story Re-test**
   - Once all bugs closed, QA performs full story re-test
   - If all ACs pass → Move story to "Done"
   - If new issues found → Create new bug reports, continue cycle

### Bug Report Best Practices

**Clear Descriptions**:

- Be specific about what's broken
- Include exact steps to reproduce
- Provide evidence (screenshots, logs)
- Reference which AC failed

**Severity Classification**:

- **Blocker**: Prevents testing, blocks deployment
- **Major**: Core functionality broken, workaround exists
- **Minor**: Cosmetic issue, low impact
- **Trivial**: Typo, formatting issue

**Priority Assignment**:

- **Critical**: Must fix before deployment
- **High**: Fix in current sprint
- **Medium**: Fix in next sprint
- **Low**: Fix when time permits

**Status Tracking**:

- Always update status history table
- Document all status transitions
- Include who made the change and when

### Integration with Gate Files

Bug reports influence gate decisions:

**Gate Status Impact**:

- **Any HIGH severity bugs** → Gate = FAIL
- **Multiple MEDIUM severity bugs** → Gate = CONCERNS
- **Only LOW severity issues** → Gate = PASS (with notes)

**Gate File Reference**:

Include bug count in gate file:

```yaml
top_issues:
  - issue: "Cache cleanup memory leak"
    severity: high
    file: "libs/cache/src/cleanup.ts"
    bug_ref: "story.8.5.3.bug.1.cache-cleanup-memory-leak.md"
    suggested_owner: dev
```

### Blocking Conditions

Stop the review and request clarification if:

- Story file is incomplete or missing critical sections
- File List is empty or clearly incomplete
- No tests exist when they were required
- Code changes don't align with story requirements
- Critical architectural issues that require discussion

---

## NFR Assessment

Quick NFR validation focused on the core four: security, performance, reliability, maintainability.

### Purpose

Assess non-functional requirements for a story and generate:

1. YAML block for the gate file's `nfr_validation` section
2. Brief markdown assessment saved to `{qa.qaLocation}/assessments/{prd}.{epic}.{story}-nfr-{YYYYMMDD}.md`

### Fail-safe for Missing Inputs

If story_path or story file can't be found:

- Still create assessment file with note: "Source story not found"
- Set all selected NFRs to CONCERNS with notes: "Target unknown / evidence missing"
- Continue with assessment to provide value

### NFR Assessment Process

#### Step 1: Elicit Scope

**Interactive Elicitation** (when scope is unclear):

Use AskUserQuestion to ask which NFRs to assess:

- Security (default)
- Performance (default)
- Reliability (default)
- Maintainability (default)
- Usability
- Compatibility
- Portability
- Functional Suitability

**Non-interactive mode**: Default to core four (security, performance, reliability, maintainability)

#### Step 2: Check for Thresholds

Look for NFR requirements in:

- Story acceptance criteria
- `docs/architecture/*.md` files
- `docs/technical-preferences.md`

**Interactive Elicitation** (when thresholds missing):

Use AskUserQuestion for missing thresholds:

- What's your target response time? (e.g., 200ms for API calls)
- Required auth method? (e.g., JWT with refresh tokens)
- Test coverage target? (e.g., 80%)
- Security requirements? (e.g., rate limiting, encryption)

**Unknown targets policy**: If a target is missing and not provided, mark status as CONCERNS with notes: "Target unknown"

#### Step 3: Quick Assessment

For each selected NFR, check:

- Is there evidence it's implemented?
- Can we validate it?
- Are there obvious gaps?

### NFR Assessment Criteria

#### Security

**PASS if:**

- Authentication implemented
- Authorization enforced
- Input validation present
- No hardcoded secrets

**CONCERNS if:**

- Missing rate limiting
- Weak encryption
- Incomplete authorization

**FAIL if:**

- No authentication
- Hardcoded credentials
- SQL injection vulnerabilities

#### Performance

**PASS if:**

- Meets response time targets
- No obvious bottlenecks
- Reasonable resource usage

**CONCERNS if:**

- Close to limits
- Missing indexes
- No caching strategy

**FAIL if:**

- Exceeds response time limits
- Memory leaks
- Unoptimized queries

#### Reliability

**PASS if:**

- Error handling present
- Graceful degradation
- Retry logic where needed

**CONCERNS if:**

- Some error cases unhandled
- No circuit breakers
- Missing health checks

**FAIL if:**

- No error handling
- Crashes on errors
- No recovery mechanisms

#### Maintainability

**PASS if:**

- Test coverage meets target
- Code well-structured
- Documentation present

**CONCERNS if:**

- Test coverage below target
- Some code duplication
- Missing documentation

**FAIL if:**

- No tests
- Highly coupled code
- No documentation

### NFR Assessment Outputs

#### Output 1: Gate YAML Block

Generate ONLY for NFRs actually assessed (no placeholders):

```yaml
# Gate YAML (copy/paste):
nfr_validation:
  _assessed: [security, performance, reliability, maintainability]
  security:
    status: CONCERNS
    evidence: reasoned # measured|reasoned|unverified — below status:, always
    notes: "No rate limiting on auth endpoints"
  performance:
    status: PASS
    notes: "Response times < 200ms verified"
  reliability:
    status: PASS
    notes: "Error handling and retries implemented"
  maintainability:
    status: CONCERNS
    notes: "Test coverage at 65%, target is 80%"
```

#### Deterministic Status Rules

- **FAIL**: Any selected NFR has critical gap or target clearly not met
- **CONCERNS**: No FAILs, but any NFR is unknown/partial/missing evidence
- **PASS**: All selected NFRs meet targets with evidence

#### Quality Score Calculation

```
quality_score = 100
- 20 for each FAIL attribute
- 10 for each CONCERNS attribute
Floor at 0, ceiling at 100
```

If `technical-preferences.md` defines custom weights, use those instead.

#### Output 2: Brief Assessment Report

**ALWAYS save to:** `{qa.qaLocation}/assessments/{prd}.{epic}.{story}-nfr-{YYYYMMDD}.md`

```markdown
# NFR Assessment: {prd}.{epic}.{story}

Date: {date}
Reviewer: QA Engineer

<!-- Note: Source story not found (if applicable) -->

## Summary

- Security: CONCERNS - Missing rate limiting
- Performance: PASS - Meets <200ms requirement
- Reliability: PASS - Proper error handling
- Maintainability: CONCERNS - Test coverage below target

## Critical Issues

1. **No rate limiting** (Security)
   - Risk: Brute force attacks possible
   - Fix: Add rate limiting middleware to auth endpoints

2. **Test coverage 65%** (Maintainability)
   - Risk: Untested code paths
   - Fix: Add tests for uncovered branches

## Quick Wins

- Add rate limiting: ~2 hours
- Increase test coverage: ~4 hours
- Add performance monitoring: ~1 hour
```

#### Output 3: Story Hook Line

**Print this line for integration into QA report:**

```
NFR assessment: {qa.qaLocation}/assessments/{prd}.{epic}.{story}-nfr-{YYYYMMDD}.md
```

#### Output 4: Gate Integration Line

**Always print at the end:**

```
Gate NFR block ready → paste into {story-directory}/story.{P}.{E}.{S}.gate.{N}.{slug}.yml under nfr_validation
```

### NFR Quick Reference

**What to Check:**

```yaml
security:
  - Authentication mechanism
  - Authorization checks
  - Input validation
  - Secret management
  - Rate limiting

performance:
  - Response times
  - Database queries
  - Caching usage
  - Resource consumption

reliability:
  - Error handling
  - Retry logic
  - Circuit breakers
  - Health checks
  - Logging

maintainability:
  - Test coverage
  - Code structure
  - Documentation
  - Dependencies
```

---

## Requirements Traceability

Map story requirements to test cases using Given-When-Then patterns for comprehensive traceability.

### Purpose

Create a requirements traceability matrix that ensures every acceptance criterion has corresponding test coverage. This helps identify gaps in testing and ensures all requirements are validated.

**IMPORTANT**: Given-When-Then is used here for documenting the mapping between requirements and tests, NOT for writing the actual test code. Tests should follow your project's testing standards (no BDD syntax in test code).

### Traceability Process

**Caller-supplied matrix short-circuit**: If `traceability_matrix=<path>` was provided in Skill `args` and the file exists, read the matrix table from `<path>` and proceed directly to **Traceability Outputs** — skip Steps 1–4 below. The Explore subagent already performed AC extraction and grep mapping. Use the matrix rows as-is for coverage assessment and gap identification in the QA report and gate file.

If no matrix was supplied or the file is unreadable, run Steps 1–4 as normal.

#### Step 1: Extract Requirements

Identify all testable requirements from:

- Acceptance Criteria (primary source)
- User story statement
- Tasks/subtasks with specific behaviors
- Non-functional requirements mentioned
- Edge cases documented

#### Step 2: Map to Test Cases

For each requirement, document which tests validate it. Use Given-When-Then to describe what the test validates (not how it's written):

```yaml
requirement: "AC1: User can login with valid credentials"
test_mappings:
  - test_file: "auth/login.test.ts"
    test_case: "should successfully login with valid email and password"
    # Given-When-Then describes WHAT the test validates, not HOW it's coded
    given: "A registered user with valid credentials"
    when: "They submit the login form"
    then: "They are redirected to dashboard and session is created"
    coverage: full

  - test_file: "e2e/auth-flow.test.ts"
    test_case: "complete login flow"
    given: "User on login page"
    when: "Entering valid credentials and submitting"
    then: "Dashboard loads with user data"
    coverage: integration
```

#### Step 3: Coverage Analysis

Evaluate coverage for each requirement:

**Coverage Levels:**

- `full`: Requirement completely tested
- `partial`: Some aspects tested, gaps exist
- `none`: No test coverage found
- `integration`: Covered in integration/e2e tests only
- `unit`: Covered in unit tests only

#### Step 4: Gap Identification

Document any gaps found:

```yaml
coverage_gaps:
  - requirement: "AC3: Password reset email sent within 60 seconds"
    gap: "No test for email delivery timing"
    severity: medium
    suggested_test:
      type: integration
      description: "Test email service SLA compliance"

  - requirement: "AC5: Support 1000 concurrent users"
    gap: "No load testing implemented"
    severity: high
    suggested_test:
      type: performance
      description: "Load test with 1000 concurrent connections"
```

### Traceability Outputs

**Write the grade you reach for every acceptance criterion into the gate's `criteria_grades`**
(task.374), one entry per criterion, numbered 1..N in document order, whether the matrix came from
the caller or from Steps 1–4. Grade each the way finalise will (`finalise-dod-ac-prompt.md` Step 3).
The read-back (item 3e) checks the block with `criteria-grades.js` and halts on a criterion with no
grade, a PASS whose citations are missing or do not resolve, a set graded without its members, or a
failed criterion beside a passing gate.

#### Output 1: Gate YAML Block

**Generate for pasting into gate file under `trace`:**

```yaml
trace:
  totals:
    requirements: 5
    full: 3
    partial: 1
    none: 1
  planning_ref: "{qa.qaLocation}/assessments/{prd}.{epic}.{story}-test-design-{YYYYMMDD}.md"
  uncovered:
    - ac: "AC3"
      reason: "No test found for password reset timing"
  notes: "See {qa.qaLocation}/assessments/{prd}.{epic}.{story}-trace-{YYYYMMDD}.md"
```

#### Output 2: Traceability Report

**Save to:** `{qa.qaLocation}/assessments/{prd}.{epic}.{story}-trace-{YYYYMMDD}.md`

```markdown
# Requirements Traceability Matrix

## Story: {prd}.{epic}.{story} - {title}

### Coverage Summary

- Total Requirements: 5
- Fully Covered: 3 (60%)
- Partially Covered: 1 (20%)
- Not Covered: 1 (20%)

### Requirement Mappings

#### AC1: User can login with valid credentials

**Coverage: FULL**

Given-When-Then Mappings:

- **Unit Test**: `auth.service.test.ts::validateCredentials`
  - Given: Valid user credentials
  - When: Validation method called
  - Then: Returns true with user object

- **Integration Test**: `auth.integration.test.ts::loginFlow`
  - Given: User with valid account
  - When: Login API called
  - Then: JWT token returned and session created

#### AC2: Invalid credentials return error

**Coverage: PARTIAL**

[Continue for all ACs...]

### Critical Gaps

1. **Performance Requirements**
   - Gap: No load testing for concurrent users
   - Risk: High - Could fail under production load
   - Action: Implement load tests using k6 or similar

2. **Security Requirements**
   - Gap: Rate limiting not tested
   - Risk: Medium - Potential DoS vulnerability
   - Action: Add rate limit tests to integration suite

### Test Design Recommendations

Based on gaps identified, recommend:

1. Additional test scenarios needed
2. Test types to implement (unit/integration/e2e/performance)
3. Test data requirements
4. Mock/stub strategies

### Risk Assessment

- **High Risk**: Requirements with no coverage
- **Medium Risk**: Requirements with only partial coverage
- **Low Risk**: Requirements with full unit + integration coverage
```

#### Output 3: Story Hook Line

**Print this line for integration:**

```text
Trace matrix: {qa.qaLocation}/assessments/{prd}.{epic}.{story}-trace-{YYYYMMDD}.md
```

### Traceability Best Practices

#### Given-When-Then for Mapping (Not Test Code)

Use Given-When-Then to document what each test validates:

**Given**: The initial context the test sets up

- What state/data the test prepares
- User context being simulated
- System preconditions

**When**: The action the test performs

- What the test executes
- API calls or user actions tested
- Events triggered

**Then**: What the test asserts

- Expected outcomes verified
- State changes checked
- Values validated

**Note**: This is for documentation only. Actual test code follows your project's standards (e.g., describe/it blocks, no BDD syntax).

#### Coverage Priority

Prioritize coverage based on:

1. Critical business flows
2. Security-related requirements
3. Data integrity requirements
4. User-facing features
5. Performance SLAs

#### Test Granularity

Map at appropriate levels:

- Unit tests for business logic
- Integration tests for component interaction
- E2E tests for user journeys
- Performance tests for NFRs

### Traceability Quality Indicators

Good traceability shows:

- Every AC has at least one test
- Critical paths have multiple test levels
- Edge cases are explicitly covered
- NFRs have appropriate test types
- Clear Given-When-Then for each test

### Red Flags

Watch for:

- ACs with no test coverage
- Tests that don't map to requirements
- Vague test descriptions
- Missing edge case coverage
- NFRs without specific tests

### Integration with Gates

This traceability feeds into quality gates:

- Critical gaps → FAIL
- Minor gaps → CONCERNS
- Missing P0 tests from test-design → CONCERNS
- Full coverage → PASS contribution

---

## Integration with QA Workflow

### Workflow Sequence

1. **Planning** (qa-planning skill)
   - Risk profiling
   - Test design

2. **Review** (this skill)
   - Story review process
   - NFR assessment
   - Requirements traceability
   - Code refactoring

3. **Gate Decision** (qa-gate skill)
   - Formalize PASS/CONCERNS/FAIL/WAIVED
   - Create gate file with all assessment data

### Cross-Skill References

**From this skill to qa-planning**:

- "Reference risk profile from qa-planning skill"
- "Use test design matrix from qa-planning skill"
- "Validate risk mitigations identified in qa-planning"

**From this skill to qa-gate**:

- "See qa-gate skill for formalizing quality gate decisions"
- "Use qa-gate skill to create gate files from assessment data"

---

## Configuration and File Locations

### Expected Configuration

**Resolve paths first.** Source `references/resolve-paths.sh` to populate `${PRD_ROOT}` (default `docs/prd`) — the PRD root is configurable. The nested structure under it (and QA artifact co-location) is fixed (see [docs/reference/configuration.md](../../docs/reference/configuration.md#configurable-roots-and-fixed-conventions)):

- Stories: nested at `${PRD_ROOT}/{domain}/prd.{P}.{feature}/epics/epic.{P}.{E}.{name}/stories/story.{P}.{E}.{S}.{name}/`
- QA artifacts (review report, NFR, traceability, gate, DoD): co-located with the story file. No `qa.qaLocation` key.

### File Naming Conventions (Updated 2025-12-09)

**QA Reports**:

- Stories: `story.[P].[E].[S].qa.[number].[descriptive-name].md` (co-located with story)
- Tasks: `task.[number].qa.[number].[descriptive-name].md` (co-located with task)

**Gate Files** — the `[number]` after `gate.` is the QA cycle, and it is **load-bearing**: it is the
suffix of the cycle-scoped tracker-comment stage (`qa-gate-N`), derived by the bundled `qa-cycle.sh`
from the gate filename. A gate written without it cannot be keyed to a cycle, and the helper refuses
rather than guesses (task.121). Every writer (`qa-gate`, `qa-story`, `qa-task`) produces the numbered
form; the un-numbered form this section once documented is not valid.

- Stories: `story.[P].[E].[S].gate.[number].[descriptive-name].yml` (co-located with story)
- Tasks: `task.[number].gate.[number].[descriptive-name].yml` (co-located with task)

**NFR Assessments**: `{qa.qaLocation}/assessments/{prd}.{epic}.{story}-nfr-{YYYYMMDD}.md` (legacy, deprecated)
**Trace Reports**: `{qa.qaLocation}/assessments/{prd}.{epic}.{story}-trace-{YYYYMMDD}.md` (legacy, deprecated)

**Note**: NFR and Trace assessments should now be included within the main QA report (co-located), not as separate files.

### Directory Structure (Updated 2025-12-09)

**NEW STRUCTURE** (Co-located):

```
docs/
├── prd/
│   └── [domain]/
│       └── prd.1.feature-name/
│           └── epics/
│               └── epic.1.1.epic-name/
│                   └── stories/
│                       └── story.1.1.1.story-name/          # One directory per story — the helper scans it
│                           ├── story.1.1.1.story-name.md
│                           ├── story.1.1.1.qa.1.story-name.md    # Co-located QA report (cycle 1)
│                           └── story.1.1.1.gate.1.story-name.yml # Co-located gate file (cycle 1)
└── tasks/
    └── task.44.name/
        ├── task.44.name.md
        ├── task.44.qa.1.name.md          # Co-located QA report (cycle 1)
        └── task.44.gate.1.name.yml       # Co-located gate file (cycle 1)
```

**LEGACY STRUCTURE** (Deprecated):

```
docs/
└── qa/
    ├── assessments/       # Deprecated - use co-located QA reports
    │   ├── 1.1-nfr-20250130.md
    │   └── 1.1-trace-20250130.md
    └── gates/             # Deprecated - use co-located gate files
        └── [mirrored PRD structure]/
            └── story.1.1.1.gate.1.epic-name.yml
```

---

## Key Principles

1. **Adaptive Review Strategy**: Choose review method based on story characteristics - direct tools for small/well-documented stories, parallel agents for complex/high-risk scenarios. Ensures efficiency without sacrificing thoroughness.
2. **Single Pass Completion**: Complete ALL quality checks in one pass without waiting for user input between checks. Aligns with project's "single pass" directive while maintaining comprehensive assessment.
3. **Comprehensive Review**: Test architecture, code quality, NFRs, traceability in one process, leveraging automated findings (whether from direct tools or agents)
4. **Risk-Aware**: Depth of review scales with risk signals - more thorough for auth/payment/security, lighter for well-tested features
5. **Actionable Feedback**: Concrete recommendations with clear ownership, synthesized from all quality checks
6. **Refactor When Safe**: Improve code quality during review (with tests)
7. **Document Results in Story/Task File**: Update QA Testing Results and QA Completion Summary sections with gate decision, quality score, key findings, and deployment readiness — and append one `## Change Log` row recording the verdict, so the document's own history shows the QA cycle and not just its outcome
8. **Given-When-Then for Mapping**: Document test coverage, not test code
9. **Interactive When Needed**: Use AskUserQuestion for unclear scope or thresholds
10. **Integrated Outputs**: All assessments (direct tools + agents when used) feed into unified gate decision
11. **Update Status Based on Gate**: Set story/task status according to gate decision (PASS/CONCERNS/WAIVED → leave at `ready-for-review`; FAIL → `in-progress`). `accepted` is `finalise`'s to write, and only after the DoD check
12. **Re-Review When Concerns Exist**: ALWAYS check for existing gate files. Only skip re-review if gate is PASS with NO top_issues. Re-review when gate has CONCERNS/FAIL or any top_issues listed, to verify fixes were implemented.
