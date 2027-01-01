---
name: qa-fix
description: Implement fixes based on QA feedback. Use when QA has provided a gate file or assessments and you need to systematically address issues, close coverage gaps, and update the story file. Follows deterministic prioritization for risk-first fix implementation.
---

# QA Fix

## When to Use This Skill

Use this skill when:

- QA has created a gate file (PASS/CONCERNS/FAIL/WAIVED)
- QA assessments are available (test design, traceability, risk profile, NFR)
- Need to systematically implement fixes based on QA feedback
- Closing coverage gaps and addressing high-severity issues
- Preparing story for re-review after fixes

**Prerequisites**: Active PR exists for current branch. Workflow will halt if no PR found.

## Purpose

Systematically consume QA outputs and apply code/test changes:

- Read QA gate YAML and assessment markdowns
- Create deterministic, prioritized fix plan
- Apply code and test changes
- Update only authorized story file sections
- Signal readiness for QA re-review

## Required Inputs

```yaml
required:
  - story_id: '{prd}.{epic}.{story}' # e.g., "1.2.2"
  - qa_root: from skills-config.yaml key qa.qaLocation (default: docs/qa)
  - story_location: nested (stories stored within epic directories)

optional:
  - story_title: derived from story H1 if missing
  - story_slug: derived from title if missing
```

## Input Handling

**Flexible Invocation:**

You can invoke this skill with either:

- **A specific file**: `story.1.178.8.example-feature.md`, `story.1.178.8.qa.1.initial-review.md`, or `story.1.178.8.gate.1.initial-review.yml`
- **A story directory**: `stories/story.1.178.8.example-feature/`

**Pipeline Skill args** (optional, after the path):

- `gate=<path>` — the latest gate file. The develop pipelines pass it in place of the positional
  path; treat it as the path argument (its directory is the work-item directory).
- `pr_review=<path>` — the PR review report Step 5c (`/review-pr`) just wrote, passed on a
  `REQUEST CHANGES` verdict. It is a **cross-check, not a source**: Step 1a selects the report with
  `references/pr-review-current.js`, and when that `report` is not this path, print
  `⚠️ pr_review= names {path} but the current report is {report or none} ({reason})` and use the
  selector's answer.
- `pr=none base=<branch>` — the run has no PR yet (`pipeline.openPr: late`): skip the PR Existence
  Check, leave `PR_NUMBER` / `PR_URL` empty, and post no PR comment at Step 7 (the pipeline keeps the
  fix summary in the implementation report and posts one summary when it opens the PR). The tracker
  issue comment is posted as usual. Only a pipeline passes it.
- `fix_cycle=<N>` — the QA/verify cycle this fix answers, as a **positive integer**. Bind it in
  Step 0 as `FIX_CYCLE_ARG` (empty when absent or not a positive integer — never a guessed `1`).
  The two Step 7 blocks that key the cycle-scoped tracker stage (`qa-fix-${FIX_CYCLE}`) use it
  **when set** and otherwise derive the cycle from the highest-numbered gate file with
  `references/qa-cycle.sh`; they refuse (warn, skip the post) only when **both** are absent.

  **Who passes it, and why it exists.** The story/task QA loop passes nothing: its cycle is on disk
  as `*.gate.{N}.*.yml`, and the helper reads it. `develop-bug`'s verify loop writes **no gate** —
  it posts `qa-cycle-{N}` comments itself and counts the cycle in prose — so on every develop-bug
  run the helper refused by design and the bug issue got no `qa-fix-N` comment at all, a
  regression from before task.121 when the bare stage posted once (obs #122). A loop that already
  knows its cycle states it: `Skill(qa-fix, args="{bug-file} fix_cycle={N}")`. The helper's
  refusal is kept for the gate-driven path, where guessing is the defect.

**File Discovery Logic:**

When given a directory path, discover all relevant QA artifacts:

1. **Story File**:
   - Pattern: `story.{P}.{E}.{S}.{name}.md`
   - Exclude files containing: `.qa.`, `.gate.`, or `.bug.`
   - Use the one matching the directory name if multiple found

2. **QA Report** (most recent if multiple):
   - Pattern: `story.{P}.{E}.{S}.qa.{number}.*.md`
   - Logic: Identify files with numeric version.
   - Sort: Use highest number (latest). If unnumbered, use modification time.

3. **Gate File** (most recent if multiple):
   - Pattern: `story.{P}.{E}.{S}.gate.{number}.*.yml`
   - Logic: Identify files with numeric version.
   - Sort: Use highest number (latest). If unnumbered, use modification time.

4. **Bug Reports** (all matching):
   - Pattern: `story.{P}.{E}.{S}.bug.*.md`
   - Load all bug reports found
   - Filter by status: only process "New" or "Reopened"

**For technical tasks**, the same discovery rules apply with `task.{id}` in place of `story.{P}.{E}.{S}`:

- Task file: `task.{id}.{name}.md` (exclude `.qa.`, `.gate.`, `.bug.`)
- QA Report: `task.{id}.qa.{number}.*.md` (highest number wins)
- Gate File: `task.{id}.gate.{number}.*.yml` co-located in the task subdirectory (highest number wins)
- Bug Reports: `task.{id}.bug.*.md`

**Example:**

```
Input: stories/story.1.178.8.example-feature/
Discovers:
  - Story: story.1.178.8.example-feature.md
  - QA Report: story.1.178.8.qa.1.initial-review.md
  - Gate: story.1.178.8.gate.1.initial-review.yml
  - Bugs: story.1.178.8.bug.1.platform-issue.md, story.1.178.8.bug.2.platform-issue.md
```

## QA Artifact Locations

### For Stories (User-Facing Features)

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

**File Naming Convention:**

- All files share the same base: `story.{P}.{E}.{S}`
- File type indicated by segment after story ID: `.qa.{number}.`, `.gate.{number}.`, `.bug.{number}.`
- Bug reports include sequential number: `.bug.1.`, `.bug.2.`, etc.
- Descriptive name comes last before file extension

**Assessment Files** (co-located in story subdirectory, canonical naming):

- Risk Assessment: `story.{P}.{E}.{S}.risk.*.{name}.md`
- Test Design: `story.{P}.{E}.{S}.test-design.*.{name}.md`

For tasks:

- Risk Assessment: `task.{id}.risk.*.{name}.md` (in task subdirectory)
- Test Design: `task.{id}.test-design.*.{name}.md` (in task subdirectory)

**Bug Report Files** (co-located in story subdirectory):

- Pattern: `story.{P}.{E}.{S}.bug.*.md` in story's own subdirectory
- Sequential numbering: `story.{P}.{E}.{S}.bug.1.*.md`, `story.{P}.{E}.{S}.bug.2.*.md`, etc.
- Status tracking: New | In Progress | Ready for QA | Reopened | Closed
- Example: `stories/story.1.178.8.example-feature/story.1.178.8.bug.1.platform-issue.md`

### For Technical Tasks (Non-User-Facing Work)

**Task Document** (in task subdirectory):

- Pattern: `docs/tasks/task.{id}.{name}/task.{id}.{name}.md`

**QA Report** (co-located in task subdirectory):

- Pattern: `docs/tasks/task.{id}.{name}/task.{id}.qa.{number}.{name}.md`

**Quality Gate** (co-located in task subdirectory):

- Pattern: `docs/tasks/task.{id}.{name}/task.{id}.gate.{number}.{name}.yml`
- Discovery glob: `task.{id}.gate.*.yml` in the task subdirectory; sort by gate number and take the latest

**Bug Report Files** (co-located in task subdirectory):

- Pattern: `task.{id}.bug.{number}.{name}.md` in task subdirectory
- Location: `docs/tasks/task.{id}.{name}/task.{id}.bug.{number}.{name}.md`
- Sequential numbering: `task.{id}.bug.1.*.md`, `task.{id}.bug.2.*.md`, etc.
- Status tracking: New | In Progress | Ready for QA | Reopened | Closed

## Prerequisites

### Environment Variables

| Variable              | Required when        | Purpose                                                                                                                                                                                                     |
| --------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BITBUCKET_ACCESS_TOKEN` | `PLATFORM=bitbucket`, Bearer | Bitbucket REST API auth via **Bearer** — a repository, project or workspace access token. Optional; **replaces** the username/token pair rather than supplementing it, and wins if both are set. |
| `BITBUCKET_USERNAME`  | `PLATFORM=bitbucket`, Basic | Bitbucket REST API auth (username). Not used on the Bearer path — an access token has no username.                                                                                             |
| `BITBUCKET_API_TOKEN` | `PLATFORM=bitbucket`, Basic | Bitbucket REST API auth — an Atlassian API token (`ATATT…`) with Bitbucket scopes ticked. `BITBUCKET_APP_PASSWORD` is read as a fallback; app passwords themselves were removed by Atlassian on 2026-07-28. |
| `JIRA_URL`            | Jira comment desired | Enables Jira MCP comment when set (e.g. `https://myorg.atlassian.net`)                                                                                                                                      |

Cross-reference: `create-pr` and `finalise` use the same variables — set them once in your shell profile.

### Platform Detection

Run once before the PR existence check. All downstream branches use `$PLATFORM` and `$TRACKER`. See `references/platform-detection.md` for the full resolver spec.

```bash
source references/resolve-platform.sh || exit 1
# TRACKER = jira | github; VCS = github | bitbucket
PLATFORM="$VCS"

REMOTE_URL=$(git remote get-url origin 2>/dev/null || echo "")
if [ "$PLATFORM" = "bitbucket" ]; then
  BB_PATH=$(echo "$REMOTE_URL" | sed -E 's|.*bitbucket\.org[:/]||; s|\.git$||')
  BB_WORKSPACE=$(echo "$BB_PATH" | cut -d'/' -f1)
  BB_REPO=$(echo "$BB_PATH" | cut -d'/' -f2)
  BB_API="https://api.bitbucket.org/2.0"
  # Resolve the REST credential once. Sets BB_CURL_AUTH (curl args) and
  # BB_AUTH_SCHEME (bearer|basic); non-zero when neither credential is set.
  source references/bitbucket-auth.sh || exit 1
elif [ "$PLATFORM" = "github" ]; then
  : # gh CLI handles GitHub; no extra vars needed
else
  echo "❌ Unrecognised platform: $PLATFORM" >&2
  exit 1
fi
```

### PR Existence Check

**CRITICAL**: The qa-fix skill requires an active pull request for the current branch — unless the
args carry `pr=none` (see Input Handling), when this whole section is skipped. A run with no PR and
no `pr=none` still halts here.

**How PR Selection Works:**

- On GitHub: `gh pr view` matches the PR where `headRefName` equals your current branch
- On Bitbucket: Bitbucket REST `/pullrequests` filtered by `source.branch.name` + `state=OPEN`
- If multiple PRs exist from the same branch, the most recent one is used

Before starting fixes:

1. **Check for PR existence (dual-path):**

   ```bash
   BRANCH=$(git branch --show-current)

   if [ "$PLATFORM" = "github" ]; then
     PR_JSON=$(gh pr view --json url,state,title,number 2>&1)
     if [ $? -ne 0 ]; then
       echo "⚠️ No pull request found for branch: $BRANCH"
       echo ""
       echo "Fix QA requires a pull request to post results."
       echo ""
       echo "Options:"
       echo "1. Create a PR: gh pr create"
       echo "2. Use /create-pr skill"
       echo "3. Push changes: git push -u origin $BRANCH"
       echo ""
       echo "Once PR is created, re-run /qa-fix"
       exit 1
     fi
     PR_URL=$(printf '%s' "$PR_JSON" | jq -r '.url')
     PR_STATE=$(printf '%s' "$PR_JSON" | jq -r '.state')
     PR_NUMBER=$(printf '%s' "$PR_JSON" | jq -r '.number')
     PR_TITLE=$(printf '%s' "$PR_JSON" | jq -r '.title')

   elif [ "$PLATFORM" = "bitbucket" ]; then
     ENCODED_BRANCH=$(python3 -I -c "import urllib.parse, sys; print(urllib.parse.quote(sys.argv[1]))" "$BRANCH" 2>/dev/null || echo "$BRANCH")
     BB_PR_JSON=$(curl -sf "${BB_CURL_AUTH[@]}" \
       "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests?q=source.branch.name%3D%22${ENCODED_BRANCH}%22+AND+state%3D%22OPEN%22")
     if [ $? -ne 0 ] || [ "$(printf '%s' "$BB_PR_JSON" | jq '.values | length')" -eq 0 ]; then
       echo "⚠️ No open Bitbucket PR found for branch ${BRANCH}"
       echo ""
       echo "Fix QA requires a pull request to post results."
       echo ""
       echo "Options:"
       echo "1. Create a PR: /create-pr"
       echo "2. Push changes: git push -u origin $BRANCH"
       echo ""
       echo "Once PR is created, re-run /qa-fix"
       exit 1
     fi
     PR_NUMBER=$(printf '%s' "$BB_PR_JSON" | jq -r '.values[0].id')
     PR_URL=$(printf '%s' "$BB_PR_JSON" | jq -r '.values[0].links.html.href')
     PR_STATE=$(printf '%s' "$BB_PR_JSON" | jq -r '.values[0].state')
     PR_TITLE=$(printf '%s' "$BB_PR_JSON" | jq -r '.values[0].title')
   fi
   ```

2. **Handle PR state:**
   - **OPEN**: ✅ Proceed with fixes
   - **MERGED**: ⚠️ Warn user but continue (comment will be posted to merged PR)
   - **CLOSED**: ⚠️ Warn user but continue (comment will be posted to closed PR)
   - **No PR**: ❌ Halt and provide guidance

3. **Display PR status:**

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

4. **Store PR metadata:**
   Store PR_URL, PR_STATE, PR_NUMBER, PR_TITLE for use in completion checklist

---

## Workflow (7 Steps)

### Step 0: Initialize Task List, Load Config & Locate Story

**CRITICAL**: Before doing anything else, use `TaskCreate` to register every step as a tracked task. Mark each `in_progress` before starting and `completed` immediately after finishing.

| Task Subject                    | Description                                                                                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR existence check              | Validate PR exists; store PR_URL, PR_NUMBER, PR_STATE, PR_TITLE                                                                                       |
| Load config & locate story      | Read skills-config.yaml; find story file, QA report, gate, bug reports                                                                                |
| Collect QA findings             | Parse gate YAML, assessment markdowns, and bug reports                                                                                                |
| Build fix plan                  | Prioritize issues; resolve ambiguities with user before proceeding                                                                                    |
| Apply changes                   | Implement code fixes and add missing tests                                                                                                            |
| Validate                        | Run lint + tests; iterate until zero errors and all tests pass                                                                                        |
| Update story file & bug reports | Update authorized sections only; set correct status per Status Rule                                                                                   |
| Post fix summary to PR          | Post fix summary comment via platform-appropriate path (GitHub `gh pr comment` / Bitbucket REST); optionally post to Jira via MCP when `TRACKER=jira` |
| Communicate to user             | Output completion summary with next steps                                                                                                             |

---

**Configuration File**: `skills-config.yaml` (in project root)

1. Attempt to load `skills-config.yaml` from project root
2. If file does not exist, **notify user**:

   > "`skills-config.yaml` not found. Create this file to customize paths, or continue with default settings."

3. Resolve paths: source `references/resolve-paths.sh` to populate `${PRD_ROOT}` (default `docs/prd`). QA artifacts are co-located with the story (no `qa.qaLocation` key).
4. Locate story file via glob `${PRD_ROOT}/**/epics/*/stories/**/story.{P}.{E}.{S}.*.md` — this searches the full nested epic structure. HALT if not found → ask user for path.
5. HALT if story not found → ask for correct story id/path
6. Bind `FIX_CYCLE_ARG` from the Skill args — the value of `fix_cycle=<N>` when it is a positive
   integer, else empty. Record which in the Decisions Log ("fix_cycle: 3 (caller-supplied)" /
   "fix_cycle: not supplied — derived from the gate"). Every fenced block below that uses it re-binds
   it the way it re-binds `$STORY_FILE`: it is an INPUT, not a computed value.

The PRD root is configurable; the nested structure under it and QA-artifact co-location are fixed (see [Configuration](../../docs/reference/configuration.md#configurable-roots-and-fixed-conventions)).

### Step 1: Collect QA Findings

**Note**: PR metadata (PR_URL, PR_NUMBER, PR_STATE, PR_TITLE) is already validated and available from Prerequisites section.

#### Step 1a: Dispatch Findings Ingester Subagent (Primary Path)

Dispatch a read-only Explore subagent to ingest all QA artifacts and return a compact, risk-sorted Findings Summary. This keeps raw artifact content out of main context.

First select the PR review report the ingester may read — the newest one, but only while no gate
newer than the one it reviewed exists:

```bash
command node .agents/skills/qa-fix/references/pr-review-current.js --dir "{work-item-dir}" --json
# reason current | legacy  → PR_REVIEW = .report
# reason superseded | none → PR_REVIEW = none (log `superseded`: a later QA gate re-reviewed the code)
# exit 2 (usage)           → the directory is wrong; fix the call, never default to a glob
```

A superseded report is never ingested: its findings were the work of the fix pass that followed it,
and a fresh gate has reviewed the code since. Without this, a `REQUEST CHANGES` report was re-read as
open HIGH work on every later cycle (found in the 2026-10-07 review-pr audit).

Load the prompt from `references/qa-findings-ingester-prompt.md`. Substitute placeholders before dispatching:

- `<dir>`: substitute with absolute path to the story or task directory
- `<mode>`: substitute with `story` or `task`
- `<pr_review>`: substitute with `PR_REVIEW` — the selected report path, or `none`
- `<P>`, `<E>`, `<S>` (story mode — from `doc-id.js parse`: `<P>` = `.prd`, `<E>` = `.epic`, `<S>` = `.story` followed by `.sub` when `.sub` is not null — `story.1.2.3A` gives `<S>` = `3A`, never `3`) OR `<id>` (task mode): substitute with the relevant IDs from context

Dispatch: `Agent(subagent_type="Explore", prompt=<loaded-prompt-with-substitutions>)`

**On subagent success**: Findings Summary (YAML) is available in context. Proceed directly to Step 1.5 (no-op path) then Step 2. Raw artifacts were never loaded into main context.

**On `truncated_count > 0`**: Print the warning below and **HALT unconditionally** — including when invoked from an autonomous `/develop-task` pipeline. Do not auto-acknowledge. Pipeline must pause until user confirms they have reviewed the full gate/report manually.

```
⚠️ QA FINDINGS TRUNCATED — {truncated_count} additional findings not shown.
Raw QA artifacts contain more findings than the ingester cap (20).
Pipeline paused. Review the full gate YAML and QA report manually, then re-invoke /qa-fix.
```

**On subagent failure or error**: Log the failure and fall through to Step 1b. Subagent **unavailable** (no dispatch in this session), **failed**, or **slow** past its wall-clock budget: follow the three-row table in `references/develop-pipeline-autonomous-defaults.md#subagents--unavailable-failed-slow` (§Subagents — cited, not depended on: the skill reads that one table) — perform the pass inline, record the independence loss, write `killed at N minutes` never `stalled`, and remember that **output-file size is not a liveness signal**.

---

#### Step 1b: Inline Reads (Fallback — only when Step 1a fails)

Parse latest gate YAML for:

- Gate status (PASS|CONCERNS|FAIL|WAIVED)
- `top_issues[]` with id, severity, `file`, finding, suggested_action
- `nfr_validation.*.status` and notes
- Trace coverage summary and gaps
- `test_design.coverage_gaps[]`
- `risk_summary.recommendations.must_fix[]`

When `PR_REVIEW` (selected in Step 1a) is a path, read that report's `## Machine-Readable Findings`
block — `id`, `category`, `severity`, `ref`, `finding`, `suggested_action` — and treat a `high` finding as a
HIGH gate `top_issue`. **Treat a `category: coverage` finding as work at any severity** — Step 2's
row 4: the orchestrator also returns a 5c `CONCERNS` to this skill when the review holds an open
coverage finding, and such a finding is often `medium` or `low`, which no other row would pick up
(task.238). On the `REQUEST CHANGES` path, and on that `CONCERNS` path, the review is the only
carrier of the work; the gate is clean. Read no other PR review report. **Skip an entry marked `provenance: pre-existing`.** `/review-pr`
found it identical on the PR base and left it out of its verdict, so it is a follow-up for the base,
not work for this branch, exactly as `/qa-task` routes the same finding to `recommendations.future`
(obs #271).

Read assessment markdowns and extract:

- Explicit gaps and recommendations
- Uncovered requirements
- Missing test scenarios

**Load qa-planning artifacts** (if present in story directory):

- Glob for `story.{P}.{E}.{S}.risk.*.md` — load all risk assessments found
- Glob for `story.{P}.{E}.{S}.test-design.*.md` — load all test design documents found
- Use these to understand pre-identified risks and intended test coverage when building the fix plan
- For tasks: glob `task.{id}.risk.*.md` and `task.{id}.test-design.*.md` in task subdirectory

**Parse Bug Reports** (if any exist):

Locate all bug report files: `story.{P}.{E}.{S}.bug.*.md` in story directory

For each bug report, extract:

- Bug ID and descriptive name
- Current status (New, In Progress, Ready for QA, Reopened, Closed)
- Priority and Severity
- Bug description and expected vs actual behavior
- Acceptance criteria violation
- Existing fix iterations (if any)
- Reproduction steps

**Bug Status Filtering**:

- Only process bugs with status: **New** or **Reopened**
- Skip bugs with status: Closed, Ready for QA (QA is testing)
- Bug fixes take precedence in fix plan based on severity

### Step 1.5: Consolidate Findings and Release Raw Artifacts

**When Step 1a succeeded**: This step is a **no-op** — the ingester subagent already returned a compact Findings Summary and raw artifacts were never loaded into main context. Proceed directly to Step 2.

**When Step 1b (fallback) ran**: After parsing all QA artifacts inline, consolidate before building the fix plan:

1. Write a **Findings Summary** (bullet list):
   - Gate status + quality score
   - Each issue: ID, severity, file/location, 1-line description
   - Each open bug: ID, severity, 1-line description
   - NFR failures (list only FAIL items)
   - Coverage gaps (list only P0/P1 gaps)

2. **Release from active context**: the full gate YAML content, full QA report markdown, full bug report markdowns — these have been consumed. The Findings Summary is the authoritative source from here on.

3. Proceed to Step 2 using ONLY the Findings Summary — do not re-read gate/QA files unless a specific detail is needed later.

This prevents the large QA artifact content from polluting the fix implementation context.

### Step 2: Build Deterministic Fix Plan

**Priority Order** (highest first):

1. **Blocker/Critical severity bug reports** → Fix immediately, blocks deployment
2. **High severity** bug reports → Fix in current cycle
3. **High severity** items in `top_issues` (security/performance/reliability/maintainability)
4. **pr-review `coverage` findings, at any severity** → each is a criterion the work item promised,
   and `/finalise`'s acceptance-criteria check fails it (task.238). Close the gap the finding
   names — the code, test or artifact the criterion asks for — never by editing the criterion
5. **NFR FAIL statuses** → must fix all FAIL items
6. **Medium severity** bug reports → Address after critical items
7. **NFR CONCERNS** → minimize or document
8. **Test Design coverage_gaps** → prioritize P0 scenarios
9. **Trace uncovered requirements** → AC-level gaps
10. **Risk must_fix recommendations**
11. **Low severity** bug reports and issues → Fix when time permits

**Step 2a: Identify Ambiguities and Multiple Options**

**CRITICAL**: Before proceeding with implementation, analyze QA findings for ambiguity or multiple options:

**Ambiguity Indicators**:

- QA provides multiple suggested actions without clear priority
- Conflicting recommendations from different QA sections (e.g., test design vs NFR assessment)
- Vague or open-ended "suggested_action" fields
- Multiple valid implementation approaches mentioned
- Unclear scope of fixes (e.g., "improve error handling" without specifics)
- Optional vs mandatory fixes not clearly distinguished

**Examples of Ambiguous QA Findings**:

```yaml
# Example 1: Multiple options without priority
top_issues:
  - id: perf-1
    suggested_action: "Consider implementing caching OR optimizing database queries OR using CDN"

# Example 2: Vague recommendation
top_issues:
  - id: sec-1
    suggested_action: "Improve input validation"

# Example 3: Multiple conflicting recommendations
nfr_validation:
  performance:
    notes: "Response times acceptable but could be faster with Redis caching"
  maintainability:
    notes: "Adding Redis introduces complexity; consider simpler solution first"
```

**When Ambiguity Is Detected**:

1. **Pause implementation** - Do not proceed with changes
2. **Use AskUserQuestion** to clarify:
   - Which option to pursue
   - Priority of competing recommendations
   - Scope and acceptance criteria for vague recommendations
   - Which fixes are mandatory vs optional
   - Which approach to take when multiple valid options exist

**Question Examples**:

```markdown
**Ambiguity Found**: QA suggests three options for performance improvement (caching, query optimization, CDN). Which approach should I prioritize?

Options:

- Option A: Implement Redis caching (faster, adds dependency)
- Option B: Optimize database queries (minimal changes, moderate improvement)
- Option C: Use CDN for static assets (infrastructure change required)

**Ambiguity Found**: QA states "improve input validation" without specifics. What level of validation is required?

Options:

- Option A: Add basic type checking and required field validation
- Option B: Implement comprehensive schema validation with custom rules
- Option C: Add validation + sanitization + rate limiting

**Ambiguity Found**: Test design recommends P0 coverage gaps, but NFR assessment suggests maintainability concerns with test complexity. How should I balance coverage vs maintainability?

Options:

- Option A: Add comprehensive test coverage as recommended (increases test complexity)
- Option B: Add targeted tests for critical paths only (maintains simplicity)
- Option C: Add coverage with test helpers/fixtures to manage complexity
```

**Only Proceed After Clarity**:

- Wait for user responses to clarifying questions
- Copy the chosen option's text into the fix plan as an `Approved option:` block, **word for word**.
  Do not paraphrase or narrow it: an approval covers the option as worded (obs #208). On task.322
  "always take names from the head's own tree" was built as a rule keyed on `failureType`, and no
  one saw the difference until a gate did. An invocation that carries an `Approved option:` (a
  re-entry after a Loop Escalation) is the same approval.
- Before Step 4, split the approved text into its clauses and mark each `built` or
  `not built — {why}` against the diff. An absolute word ("always", "never", "at all") is a clause
  of its own: a rule that holds only under a condition has not built it. Report every `not built` in
  the fix summary; never ship one silently.
- **An approved narrowing is applied everywhere the old promise is stated** (obs #216). Search for
  the old promise with two or three short fragments of it, each two or three words, because a phrase
  that wraps onto a second line returns no hit:
  `git grep -n -F "<phrase>" -- "<work item>" CHANGELOG.md <each runbook the work item names>`.
  Read the Overview's **Expected outcome** whether or not a fragment hits it: a reviewer reads it
  first, and it is the line most often missed (task.324). In this cycle, update each place that
  states the old promise and that you may edit: the Expected outcome and § Scope (Step 5), the
  CHANGELOG entry and the runbooks. List each `path:line` under `Narrowed claim:` in the fix
  summary. A place outside those (the title, another section of the work item) is listed there too,
  as `not edited — outside Step 5`. A success criterion's text changes only with `approved by <name>`
  on it (obs #139). Without an approval a narrowing is not yours to make: leave the finding open.
- Record the chosen approach in the Dev Agent Record — **not** as its own Change Log row. The
  Change Log gets one row per fix cycle (see the authorised-sections list below); a row per
  decision is the churn this format exists to avoid.

**A safety flag named in a `suggested_action` is a claim about the installed binary — execute it
before the plan relies on it.** When a fix turns on a flag whose whole job is to *remove* a
capability (`--no-install`, `--noEmit`, `--dry-run`, `--check`, `--read-only`, `--ignore-scripts`),
run that flag against the installed tool version **twice** — once where the capability would
fire and once where it would not — and record the version and both outcomes in the fix plan
before allow-listing or requiring the flag. On task.111 a `suggested_action` named a flag that
the installed version accepted and ignored, and the fix shipped the flag as its safety argument
(obs #96). A flag named in a finding but never executed is an unverified premise — the same
class as "unrunnable is a claim" — and the plan says `verified against <tool> <version>` or it
says `unverified`.

**Guidance**:

- Add tests closing coverage gaps before or with code changes
- Keep changes minimal and targeted
- Follow project architecture and coding standards
- When in doubt about scope or approach, ask rather than assume

#### Step 2b: Check each finding against the success criteria

Read each finding's suggested action against the work item's `## Success Criteria` (task) or
`## Acceptance Criteria` (story) before it enters the fix plan (obs #195). It is a **criterion
conflict** when the action:

- changes or bans wording that a criterion quotes or names, or
- removes or changes behaviour that a criterion describes.

A shared topic is not enough: an action that only names the same subject as a criterion is not a
conflict. Nor is a fix that makes a failing criterion true, since it delivers the behaviour the
criterion describes, or a change the user approved (Step 2a).

**A criterion conflict is not fixed.** It stays open and is listed in the fix summary on the PR. Only
a HIGH one counts towards the convergence check. A lower one does not escalate on its own: a person
sees it when the loop halts, or, when a loop exit carries it, under Deferred Work.

Leave the finding `open`, and write
`Criterion conflict: {finding id} vs criterion {n} — {one sentence}` in that summary. A person decides
it; run interactively, ask them now. On task.328 a finding asked to ban a phrase that criterion 4
required; the fix applied the ban and the criterion went false.

### Step 2.5: Honour the third strike — replace, do not patch again

The develop-story / develop-task pipeline passes a **third strike** into this invocation when a
file has been the subject of HIGH findings in three consecutive QA cycles. It names the file and
the cycles. When you receive one:

**You may not patch the struck mechanism again.** The strike is *detected* on the file (that is
what the pipeline can read off three gates), but what three consecutive HIGH findings share is a
mechanism inside it — the pipeline names it in the prompt (`Struck mechanism: …`), derived from the
three `finding:` texts. Other findings in the same file that do not touch that mechanism are fixed
as usual; a one-line correction to an unrelated function in a struck file is not a fourth patch
(obs #98). If the prompt names only the file, derive the mechanism yourself from the last three
gates' findings, state it in the fix summary, and treat it as the constraint. A fourth correction
to a mechanism that has been corrected three times is the loop's failure mode, not its progress.
The permitted moves are exactly three, and the fix plan must record which one was chosen and why:

| Move                       | When it is right                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------ |
| **Delete the artifact**    | What it was for is already covered elsewhere, or was never worth its cost.            |
| **Replace its mechanism**  | The job is still needed but this approach cannot do it. A different approach — not another correction to this one. A rewrite that keeps the defeated mechanism is a patch wearing a rewrite's diff. |
| **Waive**                  | The residual is tolerable. Record the reason in the fix summary so QA can write it into the gate's `waiver` block; a waiver with no stated reason is not one. |

If none of the three is available — the file is load-bearing, the mechanism is the only one that
works, the residual is not tolerable — say so explicitly in the fix summary and make no change to
that file. The pipeline's convergence check will escalate to a human, which is the correct outcome
and better than a fourth patch.

Determining the strike is the pipeline's job, not yours: it reads the `file:` key on each gate's
HIGH `top_issues[]` entries across the last three gates. You act on the strike you are given.

The fix summary for a struck file has a fixed shape, so the next cycle can tell a replaced
mechanism from a patched one without re-reading the diff:

```
Struck mechanism: {X}
Move: delete | replace | waive — {one sentence why}
Other findings in {file}: fixed as usual ({N}) | none
```

### Step 2.6: Offer the structural move before another patch

**Why this exists.** On task.141, QA cycles 10–12 each found one MEDIUM in the prose that described a
state file the skill passed between its own steps; each fix aligned the readers it listed and exposed
the next one, and the loop ended only when task.143 moved the state file into the skill's script
(obs #167). On task.143, cycles 2–7 narrowed one best-effort migration derivation at HIGH 0; the
cycles that converged were the ones whose fix stopped claiming exactness (obs #172). Both loops ended
on a change of shape, not on a further correction, and no rule offered the change. This step offers
it — before the third patch, not after it.

**Two triggers.** Apply this step when either holds:

- **(a) the pipeline offer** — the invocation carries a block opening `Narrowing residue — …`. The QA loop
  sends it when every MEDIUM on the last two gates names one `file:` at HIGH 0.
- **(b) a repeat subject** — a rule over the gate files, not a judgement (task.297, obs #162). A
  subject is a finding's `file:` field; it repeats when an **open** finding in this cycle's gate names
  a file that the previous gate also named **and** the previous cycle's fix commit changed. Run it from
  the repository root, from the second cycle on (cycle 1 has no previous gate):

  ```bash
  command node .agents/skills/qa-fix/references/repeat-subject.mjs \
    --current "{this cycle's gate file}" --previous "{the previous cycle's gate file}" \
    --fix-commit "{the previous cycle's qa-fix commit}"
  ```

  It prints one JSON line, `{"reason":"ok","subjects":[…]}`. A non-empty `subjects` means trigger (b)
  holds, and the offer fires at the second consecutive gate naming one subject, not at the third. An
  empty list means it does not; it exits non-zero only on an unreadable or block-less gate or an
  unknown commit, and then prints nothing, so a failed read is never taken for "no repeat". The
  previous cycle's qa-fix commit is the one its `fix(task.{id}): qa-fix cycle {N-1}` (or
  `fix(story.…)`) message names; `git log -1 --format=%H --grep='qa-fix cycle {N-1}'` finds it. The
  rule is only the trigger: it exits nothing and forbids nothing, and what you offer is still the
  move below.

**The six moves.** Choose one, and record it in the fix plan:

| Move | When it is right |
| ---- | ---------------- |
| **Consolidate the contract** | The subject is a record the skill passes between its own steps (a state file, run-state JSON, a handoff record), or a rule stated at several sites. Define it once: a field / writer / readers table; ownership moved into the skill's script so a test holds it; or one statement plus citations plus a single-statement test (task.130). When the subject is a deny-list over a parser's input, consolidating means an allow-list of the accepted shapes that refuses everything else; copying more of the parser is still a patch (obs #276). |
| **Scope the claim** | The subject is a best-effort derivation (compatibility, migration, inference) that lacks the fact it needs. Flag the value `unverifiable`, document the limitation, or drop the precision. Do not add another rule (task.143 cycles 3 and 6). Once approved, the narrowing is applied by Step 2a's edit list. |
| **Narrow the contract** | Successive fixes to one function each open a new edge at one boundary, and the task itself says the function's input cannot decide that boundary (task.202 ran five cycles on a parser the task called undecidable from its input, obs #42). Refuse every ambiguous shape and leave the decision to the caller; do not add another rule that guesses. Once approved, the narrowing is applied by Step 2a's edit list. |
| **Extract to a script** | The subject is operational shell inside a fenced block of a skill document, and it has drawn a MEDIUM on two consecutive gates (task.189 drew one per cycle from one block; consolidating inside the block did not reduce its edges, obs #63). Move the shell to a script with one test per edge and leave a one-line call in the document. |
| **Waive** | As in Step 2.5, with the reason stated. |
| **Patch** | Allowed. Say why no structural move applies — for example, the findings are distinct defects in the deliverable itself (task.117 gates 1→2, where the offer fires and patch is the right answer). |

The fix summary carries the choice in a fixed shape, so the next cycle can see a change of shape
without re-reading the diff:

```
Narrowing residue: {subject} ({trigger: pipeline offer | repeat subject})
Move: consolidate | scope the claim | narrow the contract | extract to a script | waive | patch — {one sentence why}
```

**How this differs from Step 2.5.** A third strike *forbids* the patch; this step only *asks why*.
The two cannot both come from the pipeline — the offer requires HIGH 0 on both gates, the strike
requires HIGH on three — but trigger (b) can meet a strike. When both apply, Step 2.5 wins.

### Step 3: Apply Changes

**Change files with the file-edit tool, one hunk per call** — never an interpreter script, `sed -i`
or a heredoc carrying file content. A mutation proof edits the one line and edits it back
(`references/file-write-rules.md#mutation-revert`).

**Pre-fix codebase mapping (do this before any code changes):**

Use the Agent tool with subagent_type="Explore" to map the codebase around the files being fixed:

- For each file in the fix plan, find: the file itself, its spec file, any service/module it imports from, any similar implementations in the same module
- Identify the existing patterns and conventions used in the affected module (naming, error handling style, dependency injection patterns)
- Return a compact summary: file path + pattern observation (max 2 lines per file)

Use this summary to ensure fixes follow existing patterns rather than introducing inconsistencies. Do NOT read all discovered files — use Read() only for the 2-3 files whose patterns are most directly relevant to each fix.

- Implement code fixes per plan
- Add missing tests (unit first; integration where required by AC)
- Follow project patterns:
  - Keep imports centralized where the project enforces platform separation (client/server entry points)
  - Follow DI boundaries and existing patterns
- Maintain test co-location (.spec.ts files next to source)
- **A fix that widens what a shared parser, validator or resolver accepts audits its importers** (obs #36). List them with `git grep -l "<function name>"`, name each one that writes based on the result, and record one line per writer on why newly accepted input is safe for it (in the Step 7 PR summary's Verification section). Example: bug.19 widened `parseRegistry`, and `registry-tick.js --annotate`, which imports it, would have written prose into the path cell. A fix that narrows or changes no accepted input skips this and says so.
- **A fix that adds an automatic recovery acting on shared state defaults to a HALT that prints both sides** (obs #222). Shared state is anything another actor can change: a remote branch, a lock, a tracker field. A recovery that resolves a divergence there (a fast-forward, rebase, push or drop) usually cannot tell this run's own earlier state from someone else's action, so stop and print both sides. Add the automatic arm only when the fix names the evidence that rules out another actor. List every new arm, HALT or automatic, in the fix summary's `Recovery arms:` block, so a reviewer can check each one on purpose. On task.335 a qa-fix pass added an arm that would fast-forward onto commits someone else had pushed; the next gate found that unreviewed commits could merge, and the fix deleted the arm (`add857d96`).
- **Pattern before change**: Before modifying each file, spend one Read() to confirm the existing pattern in that file — do not assume from memory. After implementing each fix, summarize what changed in 2-3 lines and move on; do not retain the full file content.

**Before leaving Step 3, re-read every criterion the diff touches** (obs #195). List the success or
acceptance criteria whose subject the diff changed (the files and behaviour each names) and read
each one against the new code. If a fix made a criterion false or stale, revert that hunk, or leave
the finding `open` and record it as a `Criterion conflict:` (Step 2b). Never reword the criterion
yourself; Step 2a says when its text may change.
On task.335 a fix turned "exactly one" into "at most one", and only a later gate noticed.

### Step 3.5: Adversarial pass over the fixes themselves

**A fix is new code, not the closure of a finding.** Do not let "the finding is addressed" stand in
for "the change is correct". This step is cheap and it catches a defect class the suite structurally
cannot: a change that is right in the steady state and wrong in a transition.

**Why this exists.** On one privacy-critical story, **three of six HIGH findings were introduced by
the fixes to earlier findings**, with a fourth of the same shape surfacing at the DoD gate. Every one
was a correct steady-state change that broke a transition, and **none was catchable by the suite as it
stood** — each was found only by re-reading the changed code adversarially. The fix for "browsing
broadcast as playing" made *teardown* announce a tile as play; the fix for an ordering bug *dropped* a
delta arriving mid-computation; those two combined *stranded* a socket that could no longer retry; and
the fix that made a preference absolute in *content* leaked it in *timing*.

For each fix that touches emission, subscription, caching or any lifecycle, probe these four
explicitly — they are the states the original finding never mentioned:

| Transition | Ask |
| ---------- | --- |
| **Bulk teardown** | On unmount/disconnect/cleanup, does this emit, persist or announce something it should not? |
| **In-flight computation** | If input arrives *while* the operation is running, is it applied, queued, or silently dropped? |
| **Error path** | When the operation fails, is state left recoverable — or stranded so retry is impossible? |
| **Reconnect** | After a drop and re-establish, does it converge to correct state, or resume from a stale one? |

**For a documentation deliverable, the four probes above are the wrong shape — use these.** When
the fix touches an **executed document** — any file the population command below searches: every
`SKILL.md`, every `shared/resources/*.md`, and every hand-authored `skills/*/references/*.md` — the
transition that breaks is not a lifecycle but a *sentence elsewhere, in this file or in another
file that restates it*. That command is the one definition of the set; this sentence names it and
must not drift from it. On one task
three consecutive QA cycles each found a defect introduced by the previous cycle's prose fix, and
every one was one grep away; on task.124 four consecutive cycles each found the previous fix had
made a sibling false in **another** file (obs #174):

**Before fixing a finding that says a document states a value or rule wrongly, run the population
command below first (obs #27).** Fixing the one restatement the finding cited leaves the rest, and
the next cycle finds the same defect at a new site (task.182 cycles 1–3). Fix or consolidate the
whole population in this cycle, and derive any guard's file set by the same search, never from a
hand-kept list.

| Probe | Ask |
| ----- | --- |
| **What did this edit make false elsewhere?** | Find every executed document that restates the subject — run the population command below, not a grep of the edited file — and check each hit against the new text. Record the population size. A population above 1 means the rule is restated at several sites, which is the shape Step 2.6's **consolidate** move exists for: say in the `Probe:` block which move you chose for it and why (obs #174). The fix summary carries a `Probe:` block: the command as run, then one line per hit, `updated` or `unaffected — {why}`. A documentation fix whose summary has no `Probe:` block has not run the probe (obs #177) |
| **Does the edit's own claim survive its neighbours?** | A table whose rows are internally consistent can still contradict independent statements in the same file — check each row against them, not against each other |
| **Did the fix create a record the template does not define, or a default that is false in some branch?** | A new row or field needs a definition; a default sentence must hold on the ordinary path, not only the one the finding described |

```bash
# Population for row 1: every executed document that restates the subject — every SKILL.md, every
# shared resource, and every HAND-AUTHORED skills/*/references/*.md (70 of the 478 carry no
# generated-copy marker; develop-bug's own step documents are among them). `:(glob)` keeps `*` from
# crossing `/` (without it, the test fixtures under the shared resources' tests/ directory join the
# population). Generated copies are removed by their marker line, not by their directory; docs/ task
# history is excluded by construction. `top` and --full-name make the result the same from any
# directory inside the repository.
comm -23 \
  <(git grep --full-name -l -F -i -e '<subject phrase>' -- ':(top,glob)skills/*/SKILL.md' ':(top,glob)skills/*/references/*.md' ':(top,glob)shared/resources/*.md' | sort) \
  <(git grep --full-name -l -e '^<!-- AUTO-GENERATED — DO NOT EDIT' -- ':(top,glob)skills/*/references/*.md' | sort)
```

**When the fix changes a behaviour, the phrase is the old behaviour's observable, not the text
the fix edits.** Search for the verdict, message, exit code or field value that stops being true:
for a check that used to print `no-such-file`, search `no-such-file`, not the line you rewrote. Run
one population per changed observable, and record each phrase in the `Probe:` block. A probe whose
phrase is the edited text finds only the sites already being edited (obs #293).

**A population of 0 means the probe did not run, not that nothing restates the subject.** The
edited file restates it by definition, so a working run finds at least one file. An empty result
comes from a wrong phrase or from a cwd outside the repository, where the failing `git grep` is
swallowed by the process substitution. Fix the phrase or the cwd and re-run. Never record 0.

**For a rule the work item restates, the population is wider than the command.** The command skips
`docs/` and `CHANGELOG.md`, but the same change wrote the rule into the work item's own document
and the branch's CHANGELOG entry, and those drift the same way. Check both and list them in the
`Probe:` block. Where a success criterion restates the rule, prefer citing the shipped rule over
restating it, so one edit cannot leave a second statement behind (obs #254).

The `Probe:` block the row requires, so a probe that ran can be told apart from one that was read:

```
Probe: {the population command, as run, with its phrase}
  {path} — updated
  {path} — unaffected — {why: e.g. cites the rule, restates nothing}
Population: {N}
Move: {when N > 1 — consolidate | scope the claim | narrow the contract | extract to a script | waive | patch — one sentence why}
```

On task.145 the fix summary said the pass had run and recorded no phrase and no hits; the same rule
survived unchanged eight lines below the edit, in the same file, and the next cycle found it (obs #177).

In a document that is *executed* rather than read, a section is a call site: editing one can break
another exactly as a code change can, and the neighbours are the blind spot because the diff does
not show them. (obs #21)

**For a fix to an identity rule, probe both directions.** When the fix changes a rule that decides
whether two things are the same — a dedupe key, a cache key, a record identity, a normaliser, an
equality or hash-of-key function, or a history-following lookup that decides two paths are one
document (`git log --follow`, rename or copy detection with `git diff -M` or `-C`, blame or copy
tracking) — the rule can fail by **splitting** what is one or **merging** what is two, and a fix for one direction pushes toward the other. On one task, four of five QA cycles
circled a single record key: the whole template split re-runs; keying on the flag before the input
merged different controls; the argv skeleton merged `--mode strict` and `--mode lax`; and the PR
review then found a declined probe split from its corrected re-run. Each fix's test proved only the
direction its finding named (obs #169). The fix's tests carry both pairs, **drawn from real call
sites** rather than synthetic strings — each counter-example above was a real consumer's argv:

| Probe | Ask |
| ----- | --- |
| **Should merge** | Two inputs a real call site treats as one — does the new rule give them one key? |
| **Should not merge** | Two inputs a real call site treats as two — does the new rule still give them two? |
| **Which direction did the last fix move?** | A fix for a split pushes toward merging, and vice versa — the test must carry the pair for the direction the finding did **not** name |

For a history lookup, the should-not-merge pair is two documents that held one path at different
times, or a document filed from a template that rename detection reads as the rename of a deleted
one: neither may take the other's add commit. On task.372 one fix followed a rename with
`git log --follow`, and the next gate found it returned another document's add commit (obs #255).
The repair walks a rename only when its source carries the same id (`b370edc6c`).

**For a fix that widens or narrows a classifier, probe both sides of it (obs #16).** A classifier
is any error/refusal split, allow/deny boundary or "could not look" class. Each fix pushes it one
way, and a loop that only tests the named direction swings to the opposite false result (task.180
ran HIGH 1, 1, 1 over one error/refusal split):

| Probe | Ask |
| ----- | --- |
| **Must now catch** | One case the rule must now catch, that it did not before |
| **Must still leave alone** | One case it must still leave alone, including a failure that happens after the decision was already made |
| **Which direction did the last fix move?** | Name it, and test the other direction |

**For a rule whose two errors cost differently, test the costly side (obs #211, #230).** This
extends the classifier probe above; it does not replace a row of it. It applies to a staleness,
invalidation or permission rule, and to any classifier whose output advises an irreversible action
(force-push, delete, drop, merge). One of the two errors only costs time; the other loses data or
permits what it should refuse, so "test the other direction" is not enough. On task.323 each of
the first four fixes was followed by further findings, and after the second, third and fourth a
stale record read as current. On task.345 the first fix loosened a patch-id `=` marker
that certified a force-push, the second restored it, and the third stopped certifying, because a
patch-id cannot prove two commits identical.

| Probe | Ask |
| ----- | --- |
| **What read restrictive before the fix?** | List the inputs that gave the restrictive outcome (stale, refused, not recorded, HALT) before the fix, and assert in a test that each still does after it. The one exception is an input the finding itself shows was wrongly restricted: name it, say why that was wrong, and assert its new outcome instead |
| **Which direction loses data or permits wrongly?** | Name it, and make the fix's test assert it, even when the finding named only the other direction |
| **Can the rule decide this boundary at all?** | If its equivalence (patch-id, hash, normalised key) is coarser than the safety property, do not tighten it again: take Step 2.6's **Scope the claim**, so the advice names a check for the owner instead of certifying the action. That is a narrowing, so it needs approval (Step 2a); without one, leave the finding open |

A low finding about a rule that already errs toward the safe side may be better accepted and
documented (Step 2.6 **Waive**, with the reason) than changed.

**For a fix to a writer, a refusal or an input class, test the property, not the repro.** A repro
is one point in its input class, and a test that counts the token the finding named passes on a
residue of the same class:

| Probe | Ask |
| ----- | --- |
| **Is the writer idempotent?** | For a stacking, upsert, replace-in-place or normaliser fix, assert that write N and write N+1 are byte-identical, with only the payload varied — not a count of the token the finding named (obs #237) |
| **Does the fix hold across the input class?** | Vary what precedes and follows the trigger, and where else the same token appears. A destructive-write post-condition compares the bytes outside the edited span; a count of what must exist cannot see a deletion (obs #238) |
| **Which documented shapes does the new refusal reject?** | For a new refusal or completeness check over a shared input, run it against every documented shape of that input — its reference doc's examples — not only this repository's instance (obs #248) |
| **What is the weakest value that satisfies the new requirement, and does it carry the ambiguity the requirement was added to remove?** | Required-field, non-empty and present-at-all checks are the usual shape: `{exit: 1}` satisfies a mandatory `expected` and keeps the ambiguity. Add a test with that value (obs #18) |
| **Did this fix add or widen an earlier check on a path?** | Re-run the mutation proofs of the later-stage guards whose tests send input through that path: an earlier refusal can leave a later guard's test passing with the guard deleted (task.180 cycle 7 widened a pre-spawn check and cycle 6's guard test went vacuous). Record the re-runs in the fix summary (obs #20) |

**Review the combination, not only each fix.** At least one real lifecycle defect was caused by
two earlier fixes that were each correct alone. After the last fix in a cycle, re-read the full diff
as one change.

**Weight by surface, not by finding count.** On privacy, security, auth or payment paths a regression
is **silent** — nothing goes red — so this pass is mandatory. Elsewhere it is proportionate: skip it
for typos, copy changes and pure test edits.

Record anything found as a new finding in this cycle rather than fixing it silently, so the cycle
count reflects what actually happened.

### Step 4: Validate

**Make new files visible to the gate before running it (obs #56).** Guards that read
`git ls-files` cannot see an untracked file, so a fast gate can pass and CI go red on the same
tree. Before the commands below, run `git add -N -- {changed-paths}` for new files, or refuse to
go on while any are untracked. The block below is the refusal branch only; the `git add -N` is a
separate command you run first. `{changed-paths}` is a slot: substitute the space-separated paths
this fix touched. A path holding a space, a brace or a newline is not supported, and the block
refuses a value that is empty, blank or still holds a brace, which is what an unfilled slot looks
like. The slot is substituted as text before any line of the block runs, so it goes into a
**single-quoted heredoc**, where `$`, backticks and a command substitution stay inert; a
double-quoted assignment would have run them (T268-QA-10). One limit remains, and the block
cannot see it before the text is in place: a path holding a **newline** could carry a line equal
to the delimiter `QA_FIX_CHANGED_PATHS_END`, which ends the heredoc early and leaves the rest to
run as commands. Do not substitute a path with a newline. A value holding a backslash, a single quote or a double quote is refused,
because `xargs` (no `-0`) reads those as syntax: a quote fails loudly, but a trailing backslash is
consumed silently and the guard would judge a different path from the one on disk. The check does
not repeat the slot text, because substitution would rewrite that copy too. The list is split with
`tr` and handed to `xargs`, never by expanding the variable: zsh does not word-split an unquoted
variable, so a two-path value reached `git ls-files` as one pathspec that matched nothing and the
guard reported clean. Each path is matched literally (`--literal-pathspecs`), so a glob or pathspec
magic is not interpreted, and a path that is neither on disk nor tracked is refused, because
`git ls-files` lists nothing for it and "found nothing" would read as "clean". A path below a
symlinked directory or a nested repository is refused too, naming it: the untracked listing cannot
look through either, so it prints nothing for them, which is "could not look" and not "clean"
(T268-QA-11). The check decides on **physical identity**, one path at a time, and does not walk the
path's parents (a text walk was patched four times and left a neighbour each time: T285-QA-1 to
T285-QA-6). For each path on disk it computes two spellings of the same place: the **lexical** one,
the working directory's physical path joined to the path with `.` and `..` folded away in text,
which is how git reads it; and the **physical** one, where every symlink in the directory part and
a directory named as the path is followed (`cd -P`, `pwd -P`). A path whose lexical spelling
is inside the repository and differs from its physical one passes through a symlink, so the
untracked listing cannot look through it and the path is refused. That covers a link to the root, a
link that leaves and returns, a `..` after a link, a trailing slash on a link, and a tracked link
to a directory standing as the path itself. A symlink to a file standing as the path is a plain
file to git, with nothing beneath it, and is not refused. A path whose lexical spelling is outside the repository, such as a
symlinked prefix of an absolute path, is not judged here: git maps it itself, and a link outside the
repository that points back inside is stopped by `git ls-files`, which cannot map the path and
reports "could not look" (T285-CR-3). The second question is asked of git: the path's own
directory (the path itself when it is a directory) must report the repository's top level, and
another top level means a nested repository, which covers a submodule or nested root named as the
path itself and anything below it (T285-QA-6). A directory git cannot report on, such as `.git`,
is not refused. A changed **directory** is asked a third question, because its own top level is the
repository's and so tells nothing about a nested repository further down: the index is listed for
gitlinks (mode `160000`) at or beneath it, and each is looked into, and then each gitlink it holds
in turn, to a depth of `GL_CAP` (8) gitlinks: the listing of one gitlink does not descend into the
gitlinks inside it, so an untracked file two levels down read clean (task 316). A gitlink that is
not its own top level (not checked out) or that holds an untracked file refuses the directory,
naming it, and so does a chain longer than the cap, which cannot be looked into to its end and is
"could not look", never clean; a clean checked-out gitlink is admitted at every depth up to the cap
(T286-CR-1). `git submodule foreach --recursive` is not used: it visits registered submodules only,
and fails on a gitlink with no `.gitmodules` entry. The gitlinks are read NUL-delimited
(`ls-files -s -z`, through a pipe, since a shell variable cannot hold a NUL, at every depth): the newline listing
C-quotes a path holding a non-ASCII byte, a double quote or a backslash, and `cd` cannot follow the
quoted text, so a clean gitlink at such a path was refused as "not checked out". A pipe hides
git's exit status, so the listing reports its own failure in the stream: when `ls-files -s -z`
fails, the producer appends a `could-not-look` record and the reader refuses on it, at every depth.
The record cannot be a real one, since every `ls-files -s` record holds a tab and it holds none.
It opens with a NUL as well as closing with one, so a record git cut off before its own NUL cannot
swallow it (T355-QA-1); when git's output did end on a NUL, the leading one makes an empty record,
which is skipped like any non-gitlink. A
separate newline listing used to stand in as the gate, and a failure of only the parsed listing
read as clean (task 355). An absolute path that reaches the repository
through a symlink **outside** it is refused by git itself ("could not look"), and that is intended:
the route through the repository's own path is the one the guard judges (T286-CR-3). The inside test
strips a trailing `/` from the top level first, so a repository rooted at `/` still judges paths
(T286-CR-2). A path that is not on disk is skipped here, because the
check above already accepted it as tracked and there is nothing on disk to look through:

```bash
IFS= read -r -d '' CHANGED_PATHS <<'QA_FIX_CHANGED_PATHS_END' || true
{changed-paths}
QA_FIX_CHANGED_PATHS_END
case "$CHANGED_PATHS" in
  *"{"*|*"}"*) echo "HALT: CHANGED_PATHS is empty or still holds a brace — substitute the paths this fix touched"; exit 1 ;;
esac
[ -n "$(printf '%s' "$CHANGED_PATHS" | tr -d ' \t\n')" ] \
  || { echo "HALT: CHANGED_PATHS is empty or still holds a brace — substitute the paths this fix touched"; exit 1; }
case "$CHANGED_PATHS" in
  *\\*|*\'*|*\"*) echo "HALT: a changed path holds a backslash, single quote or double quote — xargs reads those as syntax and would judge a different path"; exit 1 ;;
esac
MISSING=$(printf '%s\n' "$CHANGED_PATHS" | tr -s ' \t' '\n\n' | grep -v '^$' \
  | while IFS= read -r p; do [ -e "$p" ] || git --literal-pathspecs ls-files --error-unmatch -- "$p" >/dev/null 2>&1 || printf '%s\n' "$p"; done)
[ -z "$MISSING" ] \
  || { echo "HALT: these changed paths are neither on disk nor tracked — a mistyped path lists nothing and would read as clean:"; printf '%s\n' "$MISSING"; exit 1; }
TOP=$(git rev-parse --show-toplevel 2>/dev/null) || TOP=""
[ -z "$TOP" ] || TOP=$(cd -P -- "$TOP" 2>/dev/null && pwd -P) || TOP=""
norm() { awk -F/ '{ n = 0; for (i = 1; i <= NF; i++) { if ($i == "" || $i == ".") continue; if ($i == "..") { if (n > 0) n--; continue }; s[++n] = $i }; out = ""; for (i = 1; i <= n; i++) out = out "/" s[i]; print (out == "" ? "/" : out) }'; }
CWD_PHYS=$(pwd -P)
GL_CAP=8
look_gitlinks() {
  { git -C "$GL_ROOT" --literal-pathspecs ls-files -s -z -- "$GL_SPEC" 2>/dev/null || printf '\0could-not-look\0'; } \
    | while IFS= read -r -d '' rec; do
        if [ "$rec" = could-not-look ]; then echo 1; break; fi
        case "$rec" in 160000\ *) ;; *) continue ;; esac
        if [ "$GL_DEPTH" -gt "$GL_CAP" ]; then echo 1; break; fi
        g=${GL_BASE}${rec#*"$(printf '\t')"}
        GP=$(cd -P -- "$g" 2>/dev/null && pwd -P) || GP=""
        GT=$(cd -P -- "$g" 2>/dev/null && git rev-parse --show-toplevel 2>/dev/null) || GT=""
        if [ -z "$GP" ] || [ "$GT" != "$GP" ]; then echo 1; break; fi
        GU=$(git -C "$g" ls-files --others --exclude-standard 2>/dev/null) || { echo 1; break; }
        if [ -n "$GU" ]; then echo 1; break; fi
        GN=$(GL_ROOT=$g; GL_SPEC=.; GL_BASE=$g/; GL_DEPTH=$((GL_DEPTH + 1)); look_gitlinks)
        if [ -n "$GN" ]; then echo 1; break; fi
      done
}
BOUNDARY=""
if [ -n "$TOP" ]; then
  BOUNDARY=$(printf '%s\n' "$CHANGED_PATHS" | tr -s ' \t' '\n\n' | grep -v '^$' \
    | while IFS= read -r p; do
        [ -e "$p" ] || continue
        case "$p" in /*) LEX=$(printf '%s\n' "$p" | norm) ;; *) LEX=$(printf '%s\n' "$CWD_PHYS/$p" | norm) ;; esac
        TOPP=${TOP%/}; case "$LEX/" in "$TOPP"/*) INSIDE=1 ;; *) INSIDE="" ;; esac
        if [ -d "$p" ]; then
          DIR=$p; PHYS=$(cd -P -- "$p" 2>/dev/null && pwd -P) || PHYS=""
        else
          DIR=$(dirname -- "$p"); PHYS=$(cd -P -- "$DIR" 2>/dev/null && pwd -P) || PHYS=""
          if [ -z "$PHYS" ]; then PHYS=""; else PHYS="$PHYS/$(basename -- "$p")"; fi
        fi
        if [ -n "$INSIDE" ] && [ "$PHYS" != "$LEX" ]; then printf '%s\n' "$p"; continue; fi
        NEST=$(git -C "$DIR" rev-parse --show-toplevel 2>/dev/null) || NEST=""
        [ -z "$NEST" ] || NEST=$(cd -P -- "$NEST" 2>/dev/null && pwd -P) || NEST=""
        if [ -n "$INSIDE" ] && [ -n "$NEST" ] && [ "$NEST" != "$TOP" ]; then printf '%s\n' "$p"; fi
        if [ -n "$INSIDE" ] && [ -d "$p" ] && [ "$NEST" = "$TOP" ]; then
          GLBAD=$(GL_ROOT=.; GL_SPEC=$p; GL_BASE=; GL_DEPTH=1; look_gitlinks)
          [ -z "$GLBAD" ] || printf '%s\n' "$p"
        fi
      done)
fi
[ -z "$BOUNDARY" ] \
  || { echo "HALT: these changed paths sit below a symlink or a nested repository — the untracked listing cannot look through either, so \"nothing listed\" would read as clean:"; printf '%s\n' "$BOUNDARY"; exit 1; }
UNTRACKED=$(printf '%s\n' "$CHANGED_PATHS" | tr -s ' \t' '\n\n' | grep -v '^$' | xargs git --literal-pathspecs ls-files --others --exclude-standard --) \
  || { echo "HALT: git ls-files could not look (not a repository, or a bad path) — not treating that as clean"; exit 1; }
[ -z "$UNTRACKED" ] \
  || { echo "untracked files under the changed paths — stage them first:"; printf '%s\n' "$UNTRACKED"; exit 1; }
```

**Run the gate with this cycle's QA artifacts visible** (obs #184). QA has just written this
cycle's gate, QA report and any bug reports or probe files into the work item's directory, and they
are untracked. A check that reads the index, such as a doc-links corpus test, reads a link to one of
them as dead. Run the project's gate through the wrapper, **in place of** a bare run of it, never in
addition. The wrapper stages every untracked and intent-to-add file in that directory for the run,
then returns each one to what it was, so the QA loop's step 0 still sees only your changes. Both inputs are substituted
into the block; `bash -c` keeps a compound gate (`a && b`) whole inside the wrapper:

The gate command goes into a **single-quoted heredoc**, so its own quotes, `$` and braces reach the
gate as written. The gate command is the pipeline's `develop.fastGateCommand`, or, when that is unset,
the project's own lint and test commands joined with `&&`. Only a project with neither has no gate
command: the block then says it skipped, and you record that line in the fix summary. Run a long gate
in the background with a log, so a tool timeout does not kill it.

```bash
STORY_FILE="{story-or-task-file}"
# GATE_COMMAND: develop.fastGateCommand, else the project's lint and test commands. Empty: neither.
IFS= read -r -d '' GATE_COMMAND <<'QA_FIX_GATE_COMMAND_END' || true
{gate-command}
QA_FIX_GATE_COMMAND_END
SLOT_FILE=$(printf '{%s}' story-or-task-file)
SLOT_GATE=$(printf '{%s}' gate-command)
case "$STORY_FILE" in ''|*"$SLOT_FILE"*) echo "HALT: substitute STORY_FILE before running this block"; exit 1 ;; esac
case "$GATE_COMMAND" in *"$SLOT_GATE"*) echo "HALT: substitute GATE_COMMAND before running this block"; exit 1 ;; esac
[ -n "$(printf '%s' "$GATE_COMMAND" | tr -d ' \t\n')" ] || { echo "Gate: skipped (no gate command)"; exit 0; }
bash .agents/skills/qa-fix/references/run-with-untracked-visible.sh "$(dirname "$STORY_FILE")" -- bash -c "$GATE_COMMAND"
```

A run that was killed can leave files staged. The next run names each one, with the command that
unstages it, and changes nothing. Run that command for a file that nobody staged on purpose, so
`git diff --stat HEAD` shows only what this fix changed.

The commands a project puts in its gate:

```bash
# For your project:
npx nx lint <project>
npx nx test <project> --coverage

# For Deno projects:
deno lint
deno test -A
```

Iterate until:

- Zero lint errors
- All tests pass
- Coverage targets met

### Step 5: Update Story File and Bug Reports (Authorized Sections ONLY)

**CRITICAL - Story File Authorization**: Dev agent may ONLY update these sections:

- ✅ Tasks / Subtasks Checkboxes (mark fix tasks as done)
- ✅ Dev Agent Record:
  - Agent Model Used (if changed)
  - Debug Log References (commands/results like lint/test output)
  - Completion Notes List (what changed, why, how)
  - File List (all added/modified/deleted files)
- ✅ Change Log — ONE row per fix cycle, not one per finding. Append it after the gate row it
  answers, and never rewrite it: qa-fix cannot see which cycle is the loop's last, and a rewritten
  row reads as a dropped row to `change-log.js --check-append-only` (obs #183). Put the iteration
  count in the Description; the per-cycle detail belongs in the implementation report. Blank
  `Version` (only `/finalise` bumps it), `Author` = `qa-fix`. Bump frontmatter `updated` in the
  same edit. Canonical format:
  [document-change-log.md](references/document-change-log.md):

  `| 2026-05-14 |  | QA findings fixed — gate PASS (9/10), 2 iterations | qa-fix |`
- ✅ Status (see Status Rule below)
- ✅ Bug Reports section (update bug statuses when fixes applied)
- ✅ Overview's Expected outcome and § Scope — only to carry a narrowing the user approved
  (Step 2a), with each edit listed under `Narrowed claim:`
- ✅ Success / Acceptance Criteria — only a criterion's checkbox tick and the indented evidence
  line under it (below). Its text changes only as Step 2a says

**A criterion's bound you cannot meet stays an open finding. It is never an edit to the
criterion** (task.248, obs #139). A criterion's text is outside the sections above. That includes
an "amendment" written inside an evidence note. Leave the finding `open`, and say in the fix summary
that the bound is unmet and why. A person may then amend the criterion with `approved by <name>`
(Step 2b says what the pipeline does with a finding left open). On task.234 a qa-fix cycle rewrote
criterion #5 to fit what it could deliver. Five QA gates and 5c passed it, and only the DoD caught it.

**A criterion you tick gets its evidence on an indented line under it, never on the criterion's own
line** (obs #252). `criteria-drift.js` reads a same-line addition as `reworded`, which is an
unapproved amendment, and finalise fails the criterion for it. On task.369 two parentheticals cost
the last gate of the budget. The QA loop's 5c carry holds the same rule. **Put the evidence after any
indented lines the criterion already has:** a line inserted above a note reads as `reworded` too.

```markdown
- [x] The runner exits 2 on a missing config.
  Note: the message names the file.
  Evidence: `tests/runner.test.js` "a missing config exits 2"; QA report 4.
```

**CRITICAL - Bug Report File Authorization**: Dev agent may update these sections in bug reports:

- ✅ Bug Status (New → In Progress → Ready for QA)
- ✅ Developer Fix Cycle section:
  - Investigation subsection (root cause analysis)
  - Fix Implementation subsection (fix description, files modified, testing)
  - Add new iterations if bug was Reopened
- ✅ Status History table (add new status transitions)

**Bug Report Update Workflow**:

1. **Starting Investigation** (New/Reopened → In Progress):
   - Change bug status to "In Progress" — frontmatter `status: in-progress` and the body header — then mirror it into the bug registry (§ "Mirroring a General Bug's Status into the Bug Registry")
   - Delete the template's filler line if it stands between `## Developer Fix Cycle` and the first `### Iteration`: `[This section will be filled by …]` or `[Leave empty - …]`. `/finalise --bug` fails a report that still carries it.
   - Add investigation notes to Developer Fix Cycle section
   - Document root cause analysis
   - Add status history entry

2. **Implementing Fix** (In Progress → Ready for QA):
   - Document fix description
   - List all files modified
   - Describe testing performed
   - Change bug status to "Ready for QA" — frontmatter `status: ready-for-qa` and the body header — then mirror it into the bug registry (§ "Mirroring a General Bug's Status into the Bug Registry")
   - Add status history entry

3. **Iteration Handling** (if bug was Reopened):
   - Add new "Iteration N" section in Developer Fix Cycle
   - Document what was re-investigated
   - Describe revised fix approach
   - Change status to "Ready for QA" when complete, as in item 2 — frontmatter, header and the registry mirror

**Story Status Rule**:

- Gate was PASS + all gaps closed + all bugs closed → `Status: Ready for Review`
- Bug fixes applied + ready for QA verification → `Status: Ready for Review`
- Otherwise → `Status: Ready for Review` (notify QA to re-run review)

> All three land on the same value, and that is correct rather than redundant: `qa-fix` hands work
> **back to QA**, so the document stays at `ready-for-review` until `finalise` accepts it. ⚠️ Do not
> write `Ready for Done` — it is outside the canonical set in
> [`document-status-lifecycle.md`](references/document-status-lifecycle.md) and a consumer repo that
> lints its status vocabulary will go red on it. **Bug-report** statuses are a separate lifecycle;
> `Reopened` stays valid there.

#### Step 5a: Criterion evidence shape

Run this after the Step 5 edits, before reporting the fix. It compares the work item with `HEAD`,
which is the tree the last QA push left, so only this cycle's edit is judged. A tick is not a
change. A new line after an unchanged criterion's last indented line (`appended`) passes, and so does
a change carrying a new `approved by <name>`. An unapproved `reworded`, `added` or `removed` criterion
stops the run: put the text after the criterion's last indented line, or restore the criterion, then
run the block again.

The script reads the change with `references/criteria-drift.js`, and the `HEAD` copy's section with
`references/criteria-section.js`.

```bash
STORY_FILE="{story-or-task-file}"
case "$STORY_FILE" in ''|*'{'*) echo "HALT: substitute STORY_FILE before running this block"; exit 1 ;; esac
bash .agents/skills/qa-fix/references/criterion-evidence-shape.sh --base HEAD "$STORY_FILE"
```

### Step 6: Do NOT Edit Gate Files

- Dev does not modify gate YAML files
- If fixes address issues, request QA to re-run `review-story` to update the gate
- Gate ownership remains with QA

### Step 7: Post Fix Summary to PR — Best-effort, non-blocking

**PR-comment authorship contract**:

| Skill      | Owns                                                                                                      |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| `qa-task`  | Per-cycle gate decision (best-effort, non-blocking)                                                       |
| `qa-fix`   | Per-cycle fix summary (best-effort, non-blocking)                                                         |
| `finalise` | Canonical summary — PR + final gate + QA cycle count + DoD path + accepted status (idempotent via marker) |

**This step is best-effort.** If the comment cannot be posted (network error, auth issue), log the failure and continue — do not halt. The final canonical summary is posted by `/finalise` at pipeline end.

**With `pr=none`, post no PR comment**: return the fix summary to the caller (the pipeline records it in the QA Cycle entry), with `**PR**: no PR yet`, and go on to the tracker comment.

**Check the summary for the blocks this cycle owes before posting (obs #113).** On task.238 cycle 5
the summary carried no `Narrowing residue:` block and the post went out. Before composing the
comment, check two conditions on this cycle's bug set:

- **Step 2.6 applied this cycle** — either of its two triggers, (a) or (b), as Step 2.6 defines
  them (trigger (b) is your judgement there). The summary must carry the `Narrowing residue:` /
  `Move:` block. The Step 2.5 `Struck mechanism:` block is owed whenever a third strike was passed
  in, and is checked the same way.
- **A bug is a documentation fix** — the summary must carry the Step 3.5 `Probe:` block.

When a block is owed and the summary lacks it, print the missing block's name and the reason, add the
block, then post. If it cannot be added (the Move was never chosen), post anyway and log
`⚠️ {block} owed and missing — posted without it`: this step is best-effort, so the check never halts
the cycle. A `Move: waive — {reason}` line satisfies the check.

Use the PR metadata stored in Step 0 (Prerequisites). Compose the comment body then post it via the active platform.

**One content variable, two wrappers.** The PR comment and the tracker-issue comment carry the same
fix summary, but they are not the same comment: the tracker comment opens with a plain-language lead
rendered by `tracker-comment.js`, and the PR comment is written for a reviewer already reading the
diff. Keeping `FIX_SUMMARY` as the single source of the shared text — rather than duplicating the prose
into two variables — is what stops the two drifting apart, which duplicated prose in this repository
does within weeks.

```bash
# The shared content. Edit this once; both wrappers below pick the change up.
FIX_SUMMARY="**Status**: ✅ Fixes Complete - Ready for Re-Review 🔄
**Date**: [date]
**PR**: #$PR_NUMBER - $PR_TITLE
**PR State**: $PR_STATE

---

### 🐛 Issues Addressed

**Critical/High Severity**:
- [Issue 1]: [Brief description] - Status: ✅ Fixed
- [Issue 2]: [Brief description] - Status: ✅ Fixed

**Medium Severity**:
- [Issue 3]: [Brief description] - Status: ✅ Fixed

**Coverage Gaps Closed**:
- [Gap 1]: Added test coverage for [scenario]
- [Gap 2]: Added test coverage for [scenario]

### 📁 Files Modified

**Implementation**:
- [file1.ts] - [Brief description of change]
- [file2.service.ts] - [Brief description of change]

**Tests**:
- [file1.spec.ts] - Added tests for [scenario]
- [file2.spec.ts] - Enhanced coverage for [scenario]

### ✅ Verification

**Test Results**:
\`\`\`
[Test output showing all tests passing]
\`\`\`

**Coverage**: [X%] (target: [Y%])

### 🔎 Probe and structural move

[Only the blocks that apply — omit this section when none does: the Step 3.5 \`Probe:\` block for a
documentation fix, the Step 2.6 \`Narrowing residue:\` / \`Move:\` block, the Step 2.5
\`Struck mechanism:\` block, and the Step 3 block with one line per new recovery arm:
\`Recovery arms: {what it does} — HALT | automatic: {evidence that rules out another actor}\`
Paste each in its fixed shape. This template is a double-quoted
string: escape every backtick, \$ and double quote you paste, or the shell runs or empties it and
the posted record no longer matches what ran.]

### 📐 Contract

[Only the lines that apply — omit this section when none does: each \`Criterion conflict:\` (Step
2b or the Step 3 re-read), the \`Approved option:\` block with its \`built\` / \`not built\` marks
(Step 2a), and each \`path:line\` under \`Narrowed claim:\` (Step 2a). Escape backticks, \$ and
double quotes, as above.]

### 🎯 Bug Report Updates

- [Bug 1]: Status changed to \"Ready for QA\"
- [Bug 2]: Status changed to \"Ready for QA\"

### 📝 Next Steps

1. QA to verify all fixes
2. QA to update gate file with verification results
3. Close bugs if fixes verified

---

**Artifacts Updated**:
- Story File: [path/to/story.md]
- Bug Reports: [path/to/bugs/]
- QA Gate: [path/to/gate.yml] (QA to update)

### 🚀 Action Required

- [ ] Ready for QA Verification

---
"

# The cycle number, derived from the gate this fix cycle is answering. Gate files
# are `*.gate.{N}.{name}.yml` and {N} IS the QA cycle — the highest-numbered gate
# in the directory — so the number is already on disk: no caller has to pass it,
# and nothing invents it. `$STORY_FILE` is the resolved story or task document,
# bound in Step 0 (locate-story).
#
# ONE definition — the bundled `qa-cycle.sh` — called in EVERY block that needs the
# cycle. Each fenced block runs as its own shell, so a value derived here does not
# exist in the tracker block further down (TASK-121-BUG-2); calling the same
# helper in both is what keeps the two comments agreeing about which round this
# is. The cycle is the STAGE SUFFIX (`qa-fix-3`), which keys the tracker
# comment's idempotency marker: bare `qa-fix` was suppressed by cycle 1's marker
# on every later cycle (task.121). The helper refuses rather than guesses — no
# numbered gate → empty stdout, one ⚠️ line on stderr, exit 1 — because a guessed
# `1` would key every cycle to cycle 1's marker, the very suppression the suffix
# exists to end.
# Every path in this block resolves from the REPOSITORY ROOT —
# `.agents/skills/qa-fix/references/…` for the helper and the lead CLI, and
# `.claude/state/…` for the body file written at the end — one cwd per block,
# the same cwd in every block (TASK-121-BUG-4, BUG-6). What a block inherits
# from earlier blocks is the INPUTS an agent re-binds when it runs the block
# ($STORY_FILE, $PR_NUMBER, $PR_TITLE, $PR_STATE); a COMPUTED value like the
# cycle never is — nor is $TRACKER_COMMENT_BODY, which is why this block also
# WRITES the tracker body file the tracker block later reads.
DOC_DIR=$(dirname "$STORY_FILE")
# A caller-supplied cycle WINS (Pipeline Skill args `fix_cycle=N`, bound in Step 0
# as $FIX_CYCLE_ARG — an INPUT re-bound per block, like $STORY_FILE). develop-bug's
# verify loop writes no gate, so the helper refuses there by design; the loop
# knows its cycle and states it (task.125, obs #122). Only when no cycle was
# supplied is it derived from the gate on disk.
# The arg is a POSITIVE INTEGER or it is nothing: an unsubstituted `{N}`, a `0`
# or a `3 ` used verbatim keys a stage `qa-fix-{N}`, which the lead CLI rejects
# (exit 2) and the `|| exit 1` below turns into an aborted block — a failure the
# helper path could never produce (TASK-125-BUG-7). Invalid reads as absent;
# digits are normalised (`007` → `7`, `00` → 0 → absent) so the PR lead and the
# tracker engine — which rejects a non-positive suffix — agree (cycle-2 CR-5).
case "${FIX_CYCLE_ARG:-}" in
  '') ;;
  *[!0-9]*) echo "⚠️  fix_cycle='${FIX_CYCLE_ARG}' is not a positive integer — ignored, deriving from the gate" >&2; FIX_CYCLE_ARG='' ;;
  # At most 9 digits, the cap qa-cycle.sh applies: `10#` arithmetic wraps silently past 19
  # digits (18446744073709551617 → 1) and would key stage qa-fix-1 (cycle-5 CR-7).
  ??????????*) echo "⚠️  fix_cycle='${FIX_CYCLE_ARG}' is not a positive cycle (more than 9 digits) — ignored, deriving from the gate" >&2; FIX_CYCLE_ARG='' ;;
  # The value the caller SUPPLIED is what the warning names — after `10#`
  # normalisation `00`, `000` and `0` are all `0`, and a caller told
  # `fix_cycle=0` for a `000` they never wrote cannot find it (cycle-4 CR-5).
  *) FIX_CYCLE_RAW=$FIX_CYCLE_ARG; FIX_CYCLE_ARG=$((10#$FIX_CYCLE_ARG)); [ "$FIX_CYCLE_ARG" -gt 0 ] || { echo "⚠️  fix_cycle='${FIX_CYCLE_RAW}' is not a positive cycle — ignored, deriving from the gate" >&2; FIX_CYCLE_ARG=''; } ;;
esac
if [ -n "${FIX_CYCLE_ARG:-}" ]; then
  FIX_CYCLE=$FIX_CYCLE_ARG; rc=0
else
  FIX_CYCLE=$(bash .agents/skills/qa-fix/references/qa-cycle.sh "$DOC_DIR"); rc=$?
fi
# rc 1 = the helper REFUSED (no numbered gate) → empty, the skip branch below.
# Anything else (127 not found, 126 not runnable) is a broken invocation, and
# it must not wear a refusal's clothes — that is how BUG-4 hid for a cycle.
[ "$rc" -le 1 ] || { echo "⚠️  qa-cycle.sh not runnable (rc=$rc) — check the path" >&2; exit 1; }

# The pull-request wrapper — its own heading, then its own plain-language lead.
# The lead is added HERE, once, above the arm split below, so both arms post the
# same bytes. It must NOT be folded into $FIX_SUMMARY: that variable also feeds
# $TRACKER_COMMENT_BODY, where tracker-comment.js renders the lead itself, and a
# lead in the shared value would double-lead the tracker comment. When the cycle
# is unknown the PR comment still posts, without its lead: it carries no marker,
# and losing it would hide the ⚠️ from the reviewer.
if [ -n "$FIX_CYCLE" ]; then
  QA_FIX_LEAD=$(node .agents/skills/qa-fix/references/stakeholder-summary-cli.js --stage "qa-fix-${FIX_CYCLE}" \
    --slot cycle="$FIX_CYCLE") || exit 1
  PR_COMMENT_BODY="## 🛠️ QA Fixes Applied

${QA_FIX_LEAD}

---

${FIX_SUMMARY}"
else
  echo "⚠️  QA cycle unknown (fix_cycle absent or invalid, and see qa-cycle.sh above) — posting the PR comment without its lead"
  PR_COMMENT_BODY="## 🛠️ QA Fixes Applied

${FIX_SUMMARY}"
fi

# The tracker-issue wrapper — no heading of its own. tracker-comment.js renders the
# plain-language lead above this body, and a heading between the lead and the detail
# reads as a second opening. WRITTEN TO DISK HERE: the tracker block further down
# runs as its own shell and cannot see this variable, so the file is what carries
# the body across (cycle-4 CR-4).
TRACKER_COMMENT_BODY="${FIX_SUMMARY}"
mkdir -p .claude/state
printf '%s' "$TRACKER_COMMENT_BODY" > .claude/state/comment-body.md
```

**Write the body in one call and post it in a later one — never both in one parallel batch** (obs #85:
a failed write and two posts ran together and republished last cycle's body). Before any post, assert
a line only this cycle's body carries, and stop without posting when it is absent:

#### Freshness guard

```bash
# INPUT: {sha}, this cycle's fix commit. The body file was written by the call above.
grep -q "{sha}" .claude/state/comment-body.md \
  || { echo "body stale: .claude/state/comment-body.md does not carry {sha} — not posting"; exit 1; }
```

Recipe and rationale: `references/file-write-rules.md#fresh-body-post`.

**Post the comment (dual-path):**

```bash
if [ "$PLATFORM" = "github" ]; then
  # Wrapped in tracker_call_with_retry (3× exponential backoff). Source the helper from references/resolve-platform.sh first.
  tracker_call_with_retry gh pr comment "$PR_URL" --body "$PR_COMMENT_BODY"
  COMMENT_RC=$?
elif [ "$PLATFORM" = "bitbucket" ]; then
  BB_COMMENT_PAYLOAD=$(jq -n --arg raw "$PR_COMMENT_BODY" '{content: {raw: $raw}}')
  curl -sf -X POST \
    "${BB_CURL_AUTH[@]}" \
    -H "Content-Type: application/json" \
    "${BB_API}/repositories/${BB_WORKSPACE}/${BB_REPO}/pullrequests/${PR_NUMBER}/comments" \
    -d "$BB_COMMENT_PAYLOAD" >/dev/null
  COMMENT_RC=$?
fi

if [ $COMMENT_RC -ne 0 ]; then
  echo "⚠️ PR comment failed after retries — non-blocking. Final canonical summary will be posted by /finalise."
fi
```

**Non-blocking**: GitHub path retries 3× automatically via `tracker_call_with_retry`. If all attempts fail (`COMMENT_RC != 0`), log the warning and continue. Bitbucket path is single-shot for now (no equivalent helper); a failure logs and continues. The implementation report (in git) is the durable audit trail; this PR comment is convenience only.

**Tracker issue comment (after the PR comment is confirmed):**

Also post the fix summary to the linked tracker issue. **Non-blocking** — a failure here does NOT stop
qa-fix from completing. `tracker-comment.js` resolves `TRACKER` itself, so this is one call on either
tracker; only the issue identifier differs.

`$STORY_FILE` is the resolved story or task document, bound in Step 0 (locate-story).

```bash
if [ "$TRACKER" = "jira" ]; then
  FIX_ISSUE=$(grep -E '^jira_key:' "$STORY_FILE" | head -1 | sed -E 's/jira_key:[[:space:]]*//' | tr -d '"'"'"' ')
else
  FIX_ISSUE=$(grep -E '^github_issue:' "$STORY_FILE" | head -1 | sed -E 's/github_issue:[[:space:]]*//' | tr -d '"'"'"' ')
fi
[ "$FIX_ISSUE" = "null" ] && FIX_ISSUE=""
```

If `FIX_ISSUE` is empty, skip this step silently.

```bash
if [ -n "$FIX_ISSUE" ]; then
  # .claude/state/comment-body.md was written by the pull-request block, where
  # $TRACKER_COMMENT_BODY exists; this block only reads it (cycle-4 CR-4).
  [ -s .claude/state/comment-body.md ] || { echo "⚠️  comment-body.md missing — run the pull-request block first" >&2; exit 1; }

  # The cycle — the stage suffix — is derived HERE, in this block, by the same
  # helper the pull-request block called. This block runs as its own shell, so
  # that block's $FIX_CYCLE does not exist here (TASK-121-BUG-2). Same helper,
  # same directory, same answer — that is what keeps the two comments agreeing
  # about which round they report. No fallback: an unknown cycle skips the post
  # and says so, rather than keying the comment to a guessed cycle.
  #
  # Addressed from the REPOSITORY ROOT — `.agents/skills/qa-fix/references/…` —
  # like the engine call below and like every block in this skill: one cwd,
  # the repository root, everywhere (TASK-121-BUG-4, BUG-6). What this block
  # inherits from earlier blocks is the INPUTS an agent re-binds when it runs
  # a block ($STORY_FILE, $FIX_ISSUE); a COMPUTED value like the cycle is never
  # carried over, and the body travels as the file above.
  DOC_DIR=$(dirname "$STORY_FILE")
  # Same precedence as the pull-request block: the caller's `fix_cycle=N`
  # ($FIX_CYCLE_ARG, an input re-bound here) wins; the helper is the fallback
  # for the gate-driven path (task.125, obs #122).
  # Positive integer or nothing — same guard as the pull-request block
  # (TASK-125-BUG-7); an invalid value falls through to the helper.
  case "${FIX_CYCLE_ARG:-}" in
    '') ;;
    *[!0-9]*) echo "⚠️  fix_cycle='${FIX_CYCLE_ARG}' is not a positive integer — ignored, deriving from the gate" >&2; FIX_CYCLE_ARG='' ;;
    ??????????*) echo "⚠️  fix_cycle='${FIX_CYCLE_ARG}' is not a positive cycle (more than 9 digits) — ignored, deriving from the gate" >&2; FIX_CYCLE_ARG='' ;;
    # Names the SUPPLIED value, as the pull-request block does (cycle-4 CR-5).
    *) FIX_CYCLE_RAW=$FIX_CYCLE_ARG; FIX_CYCLE_ARG=$((10#$FIX_CYCLE_ARG)); [ "$FIX_CYCLE_ARG" -gt 0 ] || { echo "⚠️  fix_cycle='${FIX_CYCLE_RAW}' is not a positive cycle — ignored, deriving from the gate" >&2; FIX_CYCLE_ARG=''; } ;;
  esac
  if [ -n "${FIX_CYCLE_ARG:-}" ]; then
    FIX_CYCLE=$FIX_CYCLE_ARG; rc=0
  else
    FIX_CYCLE=$(bash .agents/skills/qa-fix/references/qa-cycle.sh "$DOC_DIR"); rc=$?
  fi
  # rc 1 = the helper REFUSED (no numbered gate) → empty, the skip branch below.
  # Anything else (127 not found, 126 not runnable) is a broken invocation, and
  # it must not wear a refusal's clothes — that is how BUG-4 hid for a cycle.
  [ "$rc" -le 1 ] || { echo "⚠️  qa-cycle.sh not runnable (rc=$rc) — check the path" >&2; exit 1; }
  if [ -n "$FIX_CYCLE" ]; then
    node .agents/skills/qa-fix/references/tracker-comment.js \
      --issue "$FIX_ISSUE" --body-file .claude/state/comment-body.md \
      --stage "qa-fix-${FIX_CYCLE}" \
      --slot cycle="$FIX_CYCLE" \
      --json \
      || echo "⚠️  Tracker issue comment failed — continuing"
  else
    echo "⚠️  Tracker issue comment skipped — QA cycle unknown (fix_cycle absent or invalid, and see qa-cycle.sh above)"
  fi
fi
```

> **`cycle` is the only slot `qa-fix` reads**, and it is numeric — positive integers only, so a
> non-numeric value is dropped and the lead degrades to the shorter true sentence rather than rendering
> a stray token.
>
> **It is derived, or passed in as a named input — never carried over, never guessed.** An earlier
> draft of this block read `--slot cycle="$QA_CYCLE"` — a variable that exists nowhere in this skill.
> It would have expanded to the empty string, which the engine drops, so the lead would have degraded
> silently and correctly and nobody would ever have found out. Deriving from the gate filename uses a
> value that is genuinely on disk at this point — and it is derived **in this block**, by the bundled
> `qa-cycle.sh`, not carried over from the block above: fenced blocks run as separate shells
> (TASK-121-BUG-2). The one thing that may pre-empt the helper is `$FIX_CYCLE_ARG`, which is an
> **input** (Pipeline Skill args `fix_cycle=N`, bound in Step 0 and re-bound per block like
> `$STORY_FILE`), not a value computed in another block — develop-bug's verify loop supplies it
> because it writes no gate for the helper to read (task.125, obs #122). When neither is present the
> helper refuses (exit 1, empty), and this block skips the post with a ⚠️ rather than guessing a cycle
> that would key the comment to another round's marker.
>
> **The stage is `qa-fix-${FIX_CYCLE}`, never bare `qa-fix`.** `qa-fix` is cycle-scoped in the engine
> (`CYCLE_SCOPED_STAGES`): the numeric suffix is what the idempotency marker is built from, so cycle
> 2 posts under `agent-skills-comment:qa-fix-2` instead of reading cycle 1's marker and answering
> `already` with nothing sent — which is what this block did on every multi-cycle run before task.121.
> The pull-request lead above takes the same suffixed stage; it renders identically either way, but
> keeping the two calls textually identical is what lets one guard
> (`comment-slot-coverage.test.mjs`) cover both. A resumed cycle still deduplicates on its own suffix.
>
> This posts `$TRACKER_COMMENT_BODY`, not `$PR_COMMENT_BODY`. The two differ only by their wrapper and
> share `$FIX_SUMMARY` — edit the summary in one place; never duplicate the prose.

> Engine source: `references/tracker-comment.js` (bundled into each skill as `references/tracker-comment.js`). Contract: `references/tracker-comment-contract.md`.


Read `reason` and act per [`references/tracker-comment-contract.md`](references/tracker-comment-contract.md) — only `no-credentials` may fall back to the Atlassian MCP tool.

3. On success: log `📨 Fix summary posted to Jira issue ${JIRA_KEY}`.
4. On failure: log `⚠️ Jira comment failed for ${JIRA_KEY} — PR comment was posted successfully. Continuing.` (non-blocking — do not halt qa-fix).

Cross-reference: `finalise` uses the same MCP call shape at lines 827-832 (`contentFormat: "markdown"`). ADF format is permitted but not the default.

## Blocking Conditions

**HALT and ask user if**:

- Missing story file for provided `story_id`
- No QA artifacts found (neither gate nor assessments)
  - Request QA to generate at least a gate file OR
  - Proceed only with clear developer-provided fix list
- **QA findings contain ambiguities or multiple options** (Step 2a)
  - Use AskUserQuestion to clarify approach before implementing
  - Do not proceed with fixes until user provides clear direction
  - Record the chosen approach in the Dev Agent Record (the cycle's one Change Log row
    summarises the cycle, not each decision)

## Completion Checklist

Before marking complete:

- ✅ **Ambiguities resolved**: All unclear or multi-option QA findings clarified with user
- ✅ **User decisions documented**: Chosen approaches recorded in the Dev Agent Record
- ✅ Lint: 0 problems
- ✅ Tests: all pass
- ✅ All blocker/critical bug reports addressed
- ✅ All high severity bug reports addressed
- ✅ All high severity `top_issues` addressed
- ✅ NFR FAIL → resolved
- ✅ NFR CONCERNS → minimized or documented with rationale
- ✅ Coverage gaps → closed or documented with rationale
- ✅ Bug reports updated with Developer Fix Cycle details
- ✅ Bug statuses changed to "Ready for QA"
- ✅ Story file updated (authorized sections only)
- ✅ Story Bug Reports section updated with current statuses
- ✅ File List complete and accurate
- ✅ Change Log: exactly ONE row appended for this fix cycle, after its gate row, with the iteration count in the Description; no earlier row rewritten
- ✅ Status set correctly per Status Rule
- ✅ **Post Fix Summary to PR** (Step 7 — BLOCKING; not applicable with `pr=none`): Confirm platform-appropriate comment call (`gh pr comment` on GitHub / Bitbucket REST on Bitbucket) exited with code 0. Workflow is not done until this is verified.
- ✅ **Tracker comment** (non-blocking): If `jira_key` / `github_issue` is present in story/task frontmatter, `tracker-comment.js` was invoked and its `reason` read; failure is logged but does not block completion.

---

## Bug Report Workflow Support

### Locating Bug Reports

**Pattern**: `story.{P}.{E}.{S}.bug.*.md` in the same directory as the story file

**Glob Pattern**: `story.{P}.{E}.{S}.bug.*.md`

**Examples**:

- `story.8.5.3.bug.1.cache-cleanup-memory-leak.md`
- `story.8.5.3.bug.2.offline-mode-regression.md`

### Reading Bug Reports

For each bug report file, extract:

1. **Bug Metadata** (header section):
   - Bug ID
   - Related Story link
   - Current Status (New, In Progress, Ready for QA, Reopened, Closed)
   - Priority (Critical, High, Medium, Low)
   - Severity (Blocker, Major, Minor, Trivial)
   - Assigned developer
   - QA engineer

2. **Bug Description**:
   - Summary
   - Expected vs Actual behavior
   - Impact on users/system

3. **Reproduction Steps**:
   - Environment details
   - Step-by-step reproduction
   - Frequency and reproducibility

4. **Evidence**:
   - Screenshots/videos
   - Logs and stack traces
   - Related files

5. **Acceptance Criteria Violation**:
   - Which AC failed
   - How it failed

6. **Developer Fix Cycle** (existing iterations):
   - Previous investigation notes
   - Previous fixes attempted
   - QA verification results

### Bug Status Lifecycle

**Status Flow**:

```
New → In Progress → Ready for QA → Closed
                                 ↓
                             Reopened → In Progress → Ready for QA → Closed
```

**Status Definitions**:

- **New**: Bug just created by QA, not yet investigated
- **In Progress**: Developer investigating or implementing fix
- **Ready for QA**: Fix complete, awaiting QA verification
- **Reopened**: QA verified fix still failing, needs re-investigation
- **Closed**: QA verified fix working, bug resolved

### Mirroring a General Bug's Status into the Bug Registry

A general bug (`docs/bugs/bug.{N}.{name}/bug.{N}.{name}.md`) carries its status twice: in its
frontmatter `status:` and in the Status cell of its row in `docs/bugs/bug-registry.md`. Consumer drift
guards fail CI when the two disagree, so **every status write below is followed by one call**, after
the frontmatter is written (the CLI reads frontmatter, not the body header):

```bash
node .agents/skills/qa-fix/references/registry-tick.js --bug-status --file "{bug-file}" --json
```

It reads the registry's vocabulary from the other rows (the lifecycle token, or `🆕 New` /
`🔧 In Progress` / `🔍 Ready for QA` / `⚠️ Reopened` / `✅ Closed`) and writes the Status cell only.
Run it for every bug, whatever its mode: a story or task bug has no registry row, and the CLI answers
`not-a-general-bug` for it. Act on `reason`:

| `reason` | Do this |
| --- | --- |
| `mirrored`, `already`, `not-a-general-bug` | Nothing |
| `no-registry`, `no-row`, `row-malformed`, `ambiguous-row`, `engine-unavailable` | Note it in the fix summary and edit the row's Status cell by hand, in the registry's vocabulary |
| `not-a-lifecycle-status` | Fix the frontmatter status you just wrote — it is outside the bug lifecycle — and run the call again |

Before this call existed, qa-fix moved a reopened bug to In Progress and Ready for QA without touching
the row, so the row read `⚠️ Reopened` while the file read `ready-for-qa` until the bug closed
(task 219).

### Updating Bug Reports

#### Starting Investigation (New/Reopened → In Progress)

**Update Bug Status** — frontmatter `status: in-progress` and the header, then run the registry mirror
(§ "Mirroring a General Bug's Status into the Bug Registry"):

```markdown
**Status**: 🔄 In Progress
```

Delete the template's filler line if it stands between `## Developer Fix Cycle` and the first `### Iteration`: `[This section will be filled by …]` or `[Leave empty - …]`. `/finalise --bug` fails a report that still carries it.

**Add to Developer Fix Cycle** (create new iteration if Reopened):

```markdown
### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2025-01-30
**Developer**: [Your Name]

**Investigation Notes**:

- Reviewed reproduction steps
- Identified root cause in [file.ts:line]
- Cause: [Explanation of what's wrong]

**Root Cause Analysis**:
[Detailed explanation of why the bug occurs]

**Proposed Fix**:
[Brief description of planned fix]
```

**Update Status History**:

```markdown
| Date       | Status      | Changed By | Notes                 |
| ---------- | ----------- | ---------- | --------------------- |
| 2025-01-30 | In Progress | [Dev Name] | Investigation started |
```

#### Implementing Fix (In Progress → Ready for QA)

**Update Bug Status** — frontmatter `status: ready-for-qa` and the header, then run the registry mirror
(§ "Mirroring a General Bug's Status into the Bug Registry"):

```markdown
**Status**: ✅ Ready for QA
```

**Complete Fix Implementation Section**:

```markdown
#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2025-01-30

**Root Cause**: [Summary from investigation]

**Fix Description**:

- Modified [component/service] to [what was changed]
- Added validation for [edge case]
- Updated error handling to [improvement]

**Files Modified**:

- `libs/cache-lib/src/services/cleanup.service.ts` - Fixed memory leak
- `libs/cache-lib/src/services/cleanup.service.spec.ts` - Added test coverage

**Testing**:

- Added unit test: `should properly clean up cache references`
- Verified no memory growth over 1000 iterations
- Tested edge cases: empty cache, concurrent cleanup

**Verification Steps for QA**:

1. [Step 1 to verify fix]
2. [Step 2 to verify fix]
```

**Update Status History**:

```markdown
| 2025-01-30 | Ready for QA | [Dev Name] | Fix implemented |
```

#### Handling Reopened Bugs

If QA reopens a bug, add a new iteration:

```markdown
### Iteration 2

#### Re-Investigation (Reopened → In Progress)

**Date**: 2025-02-01
**Developer**: [Your Name]

**QA Reopening Reason** (from previous QA Verification):
[Copy QA's notes on why fix failed]

**Re-Investigation Notes**:

- Reviewed QA's findings
- Identified additional edge case: [case]
- Previous fix didn't handle [scenario]

**Revised Approach**:
[How the new fix differs from previous attempt]

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2025-02-01

[Same structure as first iteration]
```

### Updating Story Bug Reports Section

After fixing bugs, update the story file's Bug Reports section:

```markdown
## Bug Reports

### In QA Verification

- [Bug 8.5.3.1: Cache cleanup memory leak](story.8.5.3.bug.1.cache-cleanup-memory-leak.md) - ✅ Ready for QA - Priority: High (Fixed 2025-01-30)
- [Bug 8.5.3.2: Offline mode regression](story.8.5.3.bug.2.offline-mode-regression.md) - ✅ Ready for QA - Priority: Medium (Fixed 2025-01-30)

### Closed Bugs

[Bugs will be moved here by QA after verification]

### Open Bugs

[Bugs not yet addressed remain here]
```

### Bug Fix Best Practices

**Investigation Phase**:

- Read reproduction steps carefully
- Reproduce the bug locally
- Use debugging tools to identify root cause
- Document findings clearly for future reference

**Fix Implementation Phase**:

- Keep changes minimal and targeted
- Add test coverage for the bug scenario
- Test edge cases related to the fix
- Verify existing tests still pass

**Documentation Phase**:

- Describe WHY the bug occurred, not just WHAT was changed
- Provide clear verification steps for QA
- List all modified files
- Update status history table

**Common Pitfalls**:

- Don't rush investigation - understand root cause first
- Don't fix symptoms without addressing root cause
- Don't forget to add test coverage
- Don't leave bug status stale after implementing fix

### Integration with QA Workflow

**Developer→QA Handoff**:

1. Developer fixes bug
2. Developer updates bug status to "Ready for QA"
3. Developer updates story Bug Reports section
4. QA receives notification (via story status change)
5. QA verifies fix

**QA Verification Outcomes**:

- **Fixed** → QA changes bug status to "Closed", moves to Closed Bugs section
- **Still Failing** → QA changes bug status to "Reopened", adds verification notes

---

## Example: Story 2.2

**Gate shows**:

- `coverage_gaps`: Back action behavior untested (AC2)
- `coverage_gaps`: Centralized dependencies enforcement untested (AC4)

**Fix Plan**:

1. Add test ensuring Toolkit Menu "Back" action returns to Main Menu
2. Add static test verifying imports for service/view go through deps.ts
3. Re-run lint/tests
4. Update story File List and Change Log

**Result**: All tests pass, gaps closed, status → Ready for Review

## Key Principles

- **Deterministic prioritization**: Risk-first, severity-based
- **Minimal changes**: Targeted fixes only
- **Tests validate behavior**: Close gaps with comprehensive tests
- **Strict authorization**: Only update allowed story sections
- **QA ownership**: Gate files remain with QA; Dev signals readiness via Status

## Post-Fix QA Artifact Updates

After all bugs have been fixed and are "Ready for QA", request QA to update artifacts:

**Command**:

```
You: "Update QA report and gate with bug resolutions for {task_id}"
```

**What Gets Updated** (NOT new versions created):

1. **Latest QA Report** (`docs/tasks/task.{id}.{name}/task.{id}.qa.{number}.{name}.md`):
   - Adds "Bug Resolution Summary" section at end
   - Lists each bug fixed with verification results
   - Updates gate status and deployment recommendation
   - Adds new timestamp

2. **Latest Quality Gate** (`docs/tasks/task.{id}.{name}/task.{id}.gate.{number}.{name}.yml`):
   - Updates `gate` field (CONCERNS → PASS)
   - Updates `status_reason` with fix summary
   - Re-binds `head:` (`git rev-parse HEAD`) and `updated:` (`date -u +%Y-%m-%dT%H:%M:%SZ`) — never typed
   - Adds `status: closed` and `fixed_date` to issues
   - Updates `quality_score`
   - Adds `bug_resolution` section

**IMPORTANT**:

- QA may choose to create a new versioned file (e.g. `qa.2`) if significant changes or re-testing occurred.
- If updating in place, ensure the latest file (highest number) is the one updated.
- Bug reports track iteration history
- QA report shows final state after all fixes

**Full QA Re-run** (for complex fixes with new functionality):

```
You: "Re-run QA on task.{id} after bug fixes"
```

This executes full QA process and updates original QA artifacts.

## Related Skills

- **develop-bug**: End-to-end bug-fix orchestrator — invokes qa-fix as the fix engine inside its verify loop, then closes the bug with a Resolution Summary (qa-fix itself stops at "Ready for QA")
- **develop**: Main development workflow
- **execute-checklist**: Run Definition of Done validation
- **review-story --validate**: Pre-implementation story validation (automated GO/NO-GO, non-interactive)
- **qa-create-task**: Full QA review process for technical tasks

## Resources

See `resources/` directory for:

- `qa-fix-workflow-detailed.md` - Extended workflow documentation
- `qa-gate-template.yaml` - Example gate file structure
- `core-config-reference.yaml` - Project configuration reference
