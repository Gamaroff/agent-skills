# `develop-story` — Harness, Subagents & Sub-Skill Interaction

Comprehensive reference for the `develop-story` 8-step pipeline. Reflects the orchestrator at `skills/develop-story/SKILL.md` plus the `develop-pipeline-*.md` protocol files in the `shared/resources/` directory that define each phase, the resume contract, the graceful-pause hook, and the subagent prompts.

This document is structured for two audiences:

1. **Humans** maintaining the harness — the diagrams and tables show every fork point, every subagent dispatch, and every lock/artifact mutation.
2. **Evals** — each subagent contract row and each artifact-lifecycle row is meant to anchor a future assertion (input shape, output schema, persistence path, failure semantics).

---

## Technical Summary

`develop-story` is a thin **orchestrator** for product stories within an epic. Almost all real logic lives in `develop-pipeline-*.md` files under `shared/resources/`, loaded on demand per step (progressive disclosure). It coordinates 8 sub-skills sequentially and maintains a co-located **implementation report** as the durable source of truth for state and audit trail. Stories live under `docs/prd/<domain>/prd.<P>.<feature>/epics/epic.{P}.{E}.<name>/stories/story.{P}.{E}.{S}.<name>/`.

Story branches are cut from **`develop`** and PR back to `develop` — short-lived feature branches, standard Gitflow. By default an epic has no branch of its own. An epic can opt in with `branch_model: epic-integration` in its frontmatter: its stories are then cut from and PR into that epic's integration branch (`epic/{P}.{E}.{slug}`, or the `integration_branch:` it names), which Step 1 creates on demand.

### External touchpoints

| Surface                  | Operations                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Filesystem**           | story file (read/append `[x]`), epic file, implementation report (`story.{P}.{E}.{S}.implementation.{N}.*.md`), review report, plan file, gate file (`.yml`), QA report, DoD summary, lock file `.claude/state/develop-pipeline.lock`, subagent summaries `<story-dir>/.summaries/step-*.json`, traceability matrix `<story-dir>/.summaries/qa-traceability-matrix.md`, test-output logs `.claude/state/test-output-{ITER}-*.log` |
| **Git**                  | story branch create (from `develop`, or the opted-in epic integration branch), stash/pop, commits via `/commit-changes` only, `git push origin HEAD` when `push-policy.sh` answers `push` (code, a remote reader, or the end of the run), mtime + `git log -1` audits                                                                                                                                                                                                                                                                |
| **GitHub**               | `gh issue comment/close/view`, `gh pr view/comment`, board moves via `gh-stage.js --stage <moment>` (columns resolved from `tracker-workflow.yaml`; Priority auto-set inline), PR creation via `/create-pr` targeting `develop`                                                                                                                                                                                                                                                   |
| **Jira**                 | `tracker-comment.js`, status moves via `jira-stage.js --stage <moment>` (columns resolved from `tracker-workflow.yaml`). Atlassian MCP (`getTransitionsForJiraIssue`, `transitionJiraIssue`, `getJiraIssue`) is the **fallback only**, used when the CLI reports `no-credentials`                                                                                                                                                                                                                                                                                                        |
| **Subagents (Explore)**  | resolver, tracker state poller, lite-mode + always-load detector, pipeline-resume stale-context detector, pre-develop surface map, initial loop audit, per-iteration loop audit, test-failure triage, **QA traceability mapper** (story-only), post-fix tracker state poller                                                                                                                                                         |
| **Hooks**                | `PreCompact` → `scripts/on-precompact.sh` (graceful pause: report append, commit — pushed only under `pushRecordCommits: eager` — PR/issue comment, lock kept and marked `paused`, `🛑 PIPELINE-PAUSE-SIGNAL` emission); `Stop` → `scripts/on-stop.sh` (blocks a premature stop mid-pipeline with `decision: "block"`). Install both with `bash .agents/skills/develop-story/scripts/install-hooks.sh` |

### State changes

- **Files created**: story branch, implementation report, lock file, review report, plan file (optional), gate `.yml`, QA report, DoD summary file, PR, `.summaries/step-*.json` artifacts, traceability matrix, test-output logs (transient)
- **Files mutated**: story file (status frontmatter, `[x]` ticks), implementation report (Pipeline Progress + `Subagent summary ref` column, Decisions Log, Issues Log, QA Iteration History), lock file (`current_step`, `pr_url`)
- **Tracker fields**: GitHub issue state (open→closed), Projects v2 board driven by `gh-stage.js` (the column for each moment comes from the consumer's `tracker-workflow.yaml`, not a hardcoded name; backward moves refuse with `would-regress`), Priority auto-set to P2 when unset; Jira `status` transitions + comments
- **Git refs**: story branch HEAD, remote branches, PR HEAD

### Notable design choices

- All commits go through `/commit-changes` (never raw `git commit`) → consistent Conventional Commits.
- Gate files are read-only to dev skills; only QA skills mutate them.
- Step banners + lock `current_step` updates create checkpoints that survive context compression.
- Resume verifies each ✅ step's _artifact_ on disk — does not trust the report alone. The stale-context detector subagent narrows the verification scope so resume is fast.
- `review-story` auto-answers "apply all critical + important fixes" and "yes, update status" in pipeline mode — story must be `Ready for Development` before Step 3 runs.
- Test logs are **never read into main context** — only the triage subagent's structured summary is consumed.
- Phase 0 fan-out dispatches 3 Explore subagents in a single message — sequential dispatch is forbidden (drift guard added in task.31).
- Subagent summaries are persisted as JSON under `.summaries/` so main context can release verbose subagent output and resume can replay without re-dispatching.
- **Phase 0d prompts the user** for base branch (Q1) and PR target (Q2) — `develop` is the recommended/first option for both, overridable (e.g. `main` for a hotfix story). qa-planning is always silently skipped (no Q3).
- **Tracker "Work Started" signal fires after Step 1**, not in Phase 0c-reg. The signal is defined in step-0 but invoked from step-1 §"Signal Work Started" so a failed branch creation does not leave the tracker stuck `In Progress`.
- **qa-fix commits exclude the implementation report** — the report is unstaged before each `/commit-changes` in cycle. Step 8 owns the sole report commit (`docs(...)`).

### Compared to `develop-task`

- **Adds the QA traceability mapper subagent** — runs as a Step 5 pre-step in standard mode (skipped in lite mode). Writes `qa-traceability-matrix.md`; `/qa-story` consumes it via the `traceability_matrix=` Skill arg.
- **Epic context resolution** — Phase 0a extracts `epic:` frontmatter and locates the parent epic **file** (`EPIC_FILE`, `EPIC_NUM`, `EPIC_SLUG`) for context and a HALT if the epic doc is missing. When the epic declares `branch_model: epic-integration`, Phase 0 sets `EPIC_BRANCH` and recommends it for Q1 and Q2; otherwise story branches are cut from `develop` (Q1) and PR to `develop` (Q2), same as `develop-task`.
- All other subagent dispatches and the full 8-step skeleton are identical — both share the same shared/resources protocol files.

---

## Mermaid Theme (shared by all diagrams below)

See `references/develop-pipeline-readme-mermaid-theme.md` for the canonical theme init block and the semicolon caveat. Both `develop-story` and `develop-task` README diagrams share this theme — update it there, not here.

---

## Diagram 1 — Top-Level Pipeline Flow

Pipeline state machine. Branches show every halt path and every loop bound.

```mermaid
flowchart TD
    U([User: /develop-story &lt;path&gt;]) --> P0[Phase 0: Resolve & Prepare]

    P0 --> P0a[0a inline resolution<br/>URL/Jira-key/file/dir<br/>+ extract EPIC_REF, EPIC_FILE]
    P0a --> P0p{Lock file exists?}
    P0p -- yes --> RES[Phase 0a: Resume detector subagent]
    P0p -- no --> FAN[Phase 0a-parallel fan-out:<br/>resolver + tracker poller + lite-mode detector]
    RES --> RESblock{blocking_issues<br/>non-empty?}
    RESblock -- yes --> HALT0[HALT: manual resolution required]
    RESblock -- no --> P0b[Phase 0b: artifact verification<br/>up to recommended_step - 1]
    P0b --> S1
    FAN --> P0c[0c read doc + status check]
    P0c --> P0load[0c-load resolve ALWAYS_LOAD_FILES]
    P0load --> P0dq[0d AskUserQuestion:<br/>Q1 base + Q2 PR target<br/>recommended = develop]
    P0dq --> P0e[0e create implementation report]
    P0e --> P0f[0f preflight summary]
    P0f --> S1[Step 1: create-branch<br/>create-story-branch from develop<br/>or the epic integration branch]

    S1 --> S1lock[(write lock<br/>current_step=1)]
    S1lock --> S1reg[Step 1 post: signal Work Started<br/>tracker In Progress + board move<br/>relocated from Phase 0c-reg]
    S1reg --> S2[Step 2: review-story]
    S2 --> S2out{Outcome}
    S2out -- READY TO IMPLEMENT --> S3
    S2out -- NEEDS REVISION --> HALT2[HALT: surface findings]
    S2out -- REQUIRES REWORK --> HALT2

    S3[Step 3: develop loop<br/>MAX_ITER=5] --> S3pre[Pre-develop:<br/>surface map subagent +<br/>plan file discovery]
    S3pre --> S3init[Initial loop audit subagent<br/>INITIAL_COMPLETED, M, LAST_COMMIT_HASH]
    S3init --> S3body
    S3body[Invoke /develop<br/>with always-load + map + plan] --> S3test{Tests run?}
    S3test -- TEST_EXIT != 0 --> S3triage[Test-failure triage subagent]
    S3triage --> S3audit
    S3test -- TEST_EXIT == 0 --> S3audit[Iteration audit subagent]
    S3audit --> S3branch{audit.status}
    S3branch -- Ready for Review --> S4
    S3branch -- accepted --> S4
    S3branch -- In Progress --> S3prog{Progress?<br/>completed++ OR new commit}
    S3branch -- other --> HALT3[HALT: unexpected status]
    S3prog -- no --> HALTSTALL[HALT: stall]
    S3prog -- yes --> S3iter{ITER &lt; MAX_ITER?}
    S3iter -- no --> HALTMAX[HALT: MAX_ITER reached]
    S3iter -- yes --> S3body

    S4[Step 4: create-pr<br/>--base develop / --issue / --exclude report] --> S5pre

    S5pre{PIPELINE_MODE?}
    S5pre -- standard --> S5map[Step 5 pre: QA traceability mapper subagent]
    S5pre -- lite --> S5
    S5map --> S5
    S5[Step 5: qa-story<br/>traceability_matrix arg if mapper ran<br/>lite directive if PIPELINE_MODE=lite]
    S5 --> S5gate{Open top_issues entry?}
    S5gate -- "no open entry, or an active WAIVED:<br/>PASS / CONCERNS / WAIVED" --> S5c[Step 5c: review-pr<br/>--effort medium, low if lite<br/>--comment]
    S5gate -- "yes: FAIL, or open entries<br/>(no active waiver)" --> S5conv{Convergence check<br/>HIGH stopped falling, cycle ≥ 3?}
    S5gate -- malformed gate --> HALTGATE[HALT: gate matches no arm]
    S5conv -- yes --> HALTCONV[HALT: not converging]
    S5conv -- no --> S5route{Route classifier<br/>classifyLoopRoute}
    S5route -- route 2 / 2b exit --> S5c
    S5route -- fix --> S5bud{cycle &lt; QA_MAX_CYCLES?<br/>lock qa_max_cycles, default 5<br/>budget counts gates}
    S5bud -- yes --> S5own{Owner or design decision?<br/>skipped on a 5c re-entry}
    S5own -- no --> S6[Step 6: qa-fix]
    S5own -- "every open entry is po/sm" --> HALTOWN[HALT: owner decision required]
    S5own -- "one file HIGH on two gates" --> HALTDES[HALT: design decision required]
    HALTOWN -.->|"resume after a committed change"| S5
    HALTDES -.->|"resume: keep, replace or waive"| S6
    S5bud -- "no: findings stay unfixed" --> HALTQA[HALT: QA loop limit reached]
    S5c --> S5cv{Verdict}
    S5cv -- REQUEST CHANGES, or CONCERNS with open coverage<br/>commit only, push already spent --> S5bud
    S5cv -- APPROVE / CONCERNS, no open coverage --> S5cm[signal ready-for-merge] --> S7
    S6 --> S6chg{Code changed?}
    S6chg -- no --> HALTNOFIX[HALT: qa-fix made no changes]
    S6chg -- yes --> S6commit[/commit-changes, push unless push-policy.sh defers/]
    S6commit --> S6poll[Post-fix tracker state poller subagent]
    S6poll --> S6prc{PR open?}
    S6prc -- merged/closed --> HALTPR[HALT: PR state diverged]
    S6prc -- open --> S5pre
    HALTQA -.->|"resume: Resume the QA loop with k more cycles<br/>grant-qa-cycles.sh"| S5pre
    HALTCONV -.->|"resume: Resume the QA loop with k more cycles<br/>grant-qa-cycles.sh re-enters at 5b"| S6

    S7[Step 7: finalise<br/>DoD + 6a acceptance commit + push<br/>CI readings 1 and 2 + tracker close + board Done] --> S7chk{All 3 artifacts?<br/>dod.N.md + status:accepted + PR comment}
    S7chk -- no --> HALT7[HALT: DoD gaps]
    HALT7 -.->|"resume after a committed code fix:<br/>Re-enter QA at 5a, reenter-qa-after-finalise.sh"| S5pre
    S7chk -- yes --> S8
    S8[Step 8: commit-changes<br/>final report + push + remove lock] --> DONE([✅ Pipeline Complete])

    classDef halt fill:#7f1d1d,stroke:#fca5a5,color:#fef2f2
    class HALT0,HALT2,HALT3,HALTSTALL,HALTMAX,HALTNOFIX,HALTPR,HALTQA,HALTCONV,HALTGATE,HALTOWN,HALTDES,HALT7 halt
    classDef subagent fill:#1e3a8a,stroke:#93c5fd,color:#eff6ff
    class RES,FAN,S3pre,S3init,S3triage,S3audit,S5map,S6poll subagent
```

---

## Diagram 2 — Phase 0a Parallel Fan-out (Single Message Dispatch)

Three Explore subagents dispatched in **one** assistant message. Sequential dispatch is forbidden — a drift guard test (added in task.31) asserts the orchestrator emits all three agent calls in a single tool batch.

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant H as develop-story<br/>orchestrator
    participant A1 as Explore<br/>resolver
    participant A2 as Explore<br/>tracker poller
    participant A3 as Explore<br/>lite-mode +<br/>always-load detector
    participant FS as Filesystem
    participant GH as GitHub / Jira

    U->>H: /develop-story <input>
    H->>H: 0a inline resolve<br/>(URL / Jira-key shortcut)<br/>extract epic_number + EPIC_FILE

    note over H,A3: Single-message dispatch (par block)<br/>Skip resolver if input was inline-resolved
    par
        H->>+A1: Find story file matching story.{P}.{E}.{S}.*.md<br/>under docs/, exclude .qa/.gate/.bug/.implementation
        A1->>FS: glob + filter
        FS-->>A1: candidate paths
        A1-->>-H: { absolute_file_path, story_directory, story_id }
    and
        H->>+A2: tracker-state-poller-subagent.md<br/>PR_NUMBER="" ISSUE_KEY={...}
        A2->>GH: gh issue view / Jira getJiraIssue
        GH-->>A2: state, labels, board status
        A2-->>-H: compact JSON (state, pr_num, errors)
    and
        H->>+A3: read doc + skills-config.yaml<br/>evaluate 3 lite conditions
        A3->>FS: read frontmatter + body
        A3->>FS: read skills-config.yaml
        FS-->>A3: contents
        A3-->>-H: { pipeline_mode, always_load_files,<br/>skills_config_exists, risk_level, ... }
    end

    note over H: Aggregate:<br/>STORY_FILE = A1.absolute_file_path<br/>PIPELINE_MODE = A3.pipeline_mode (default standard)<br/>ALWAYS_LOAD_FILES = A3.always_load_files (default [])<br/>TRACKER_STATE = A2

    H->>FS: append Decisions Log<br/>"Lite mode: {value}, always-load: {N} files"

    alt A1 fails
        H->>U: HALT — file not found
    else A2 fails
        H->>FS: log warning, set tracker fields null
    else A3 fails
        H->>FS: default PIPELINE_MODE=standard, ALWAYS_LOAD_FILES=[]
    end
```

---

## Diagram 3 — Step 3 Develop Loop (with Test-Failure Triage)

The develop loop is bounded by `MAX_ITER=5` and a stall guard. Tests fail → triage subagent classifies → main reads only the structured summary. Raw test logs never enter main context.

```mermaid
sequenceDiagram
    autonumber
    participant H as develop-story<br/>orchestrator
    participant ES as Explore<br/>surface map
    participant FS as Filesystem
    participant EA as Explore<br/>iteration audit
    participant DV as /develop<br/>(sub-skill)
    participant ET as Explore<br/>test-failure triage
    participant Sum as .summaries/<br/>(JSON artifacts)

    note over H,FS: Pre-develop (skipped on resume if Decisions Log has surface map)
    H->>+ES: Find files affected by acceptance criteria,<br/>existing patterns, test conventions<br/>(max 20 files)
    ES->>FS: read codebase
    ES-->>-H: file path + 1-line description × N
    H->>FS: append "Pre-develop surface map: N files"<br/>to Decisions Log
    H->>Sum: write step-3-pre-develop-map.json

    H->>FS: ls story.{P}.{E}.{S}.plan.*.md
    alt plan file exists
        H->>FS: read plan file content<br/>(plan freshness check on resume)
    else no plan
        H->>H: proceed without plan
    end

    note over H,EA: Initial loop audit (before iter 1)
    H->>+EA: count [x]/[ ] in Tasks section<br/>+ Status field + git log -1
    EA-->>-H: { status, completed, total, last_commit_hash }
    H->>H: ITER=1, MAX_ITER=5,<br/>LAST_COMPLETED, LAST_COMMIT_HASH set

    loop ITER ≤ MAX_ITER
        H->>+DV: /develop {story-file}<br/>+ ALWAYS_LOAD contents (iter 1)<br/>+ surface map (iter 1)<br/>+ plan (iter 1)
        DV->>FS: edit code, run tests<br/>capture to .claude/state/test-output-{ITER}-*.log
        alt TEST_EXIT != 0
            DV-->>H: returns (with TEST_LOG path)
            H->>+ET: prompt = test-failure-triage-prompt.md<br/>substitute <log_path>
            ET->>FS: read TEST_LOG
            ET-->>-H: YAML { counts, failures (≤10), next_file, truncated_count }
            H->>Sum: write step-3-test-triage-{ITER}.json<br/>(schema_version=1, raw_artifact_paths=[TEST_LOG])
            H->>FS: update Subagent summary ref column
        else TEST_EXIT == 0
            DV->>FS: rm TEST_LOG
            DV-->>-H: returns
        end

        H->>+EA: audit prompt — count [x] + Status + git log -1
        EA-->>-H: { status, completed, total, last_commit_hash }

        alt status == Ready for Review
            note right of H: EXIT loop → Step 4
        else status == accepted
            note right of H: EXIT loop (log unexpected) → Step 4
        else status == In Progress
            alt completed > LAST_COMPLETED OR commit_hash changed
                H->>H: log iteration progress<br/>LAST_* := CURRENT_*<br/>ITER += 1
            else no progress
                H->>H: HALT — Step 3 stall
            end
            alt ITER ≥ MAX_ITER
                H->>H: HALT — MAX_ITER reached
            end
        else any other status
            H->>H: HALT — unexpected status
        end
    end
```

---

## Diagram 4 — Steps 5–6 QA Loop (with Traceability Mapper)

QA cycle counter capped at 5. Traceability mapper runs as a pre-step **only in standard mode**. Lite mode skips both the mapper and the parallel agents inside `/qa-story`. Post-fix poller checks PR state to detect mid-loop merge/close.

```mermaid
sequenceDiagram
    autonumber
    participant H as develop-story<br/>orchestrator
    participant TM as Explore<br/>QA traceability mapper
    participant Q as /qa-story
    participant F as /qa-fix
    participant PR as /review-pr
    participant CC as /commit-changes
    participant PG as Explore<br/>tracker state poller
    participant FS as Filesystem
    participant GH as GitHub / Jira
    participant Sum as .summaries/

    H->>FS: QA_CYCLE / LATEST_GATE from references/qa-cycle.sh<br/>(highest-numbered cycle, two files claiming one cycle refused)
    H->>H: QA_MAX_CYCLES = lock qa_max_cycles (default 5)

    loop cycle ≤ QA_MAX_CYCLES
        alt PIPELINE_MODE == standard
            H->>+TM: prompt = qa-traceability-mapper-prompt.md<br/>STORY_FILE={...} STORY_DIR={...}
            TM->>FS: read story, grep AC ↔ spec ↔ src
            TM->>FS: write .summaries/qa-traceability-matrix.md
            TM-->>-H: "Matrix written — N ACs mapped"
            H->>Sum: write step-5-traceability-mapper.json
            H->>FS: update Subagent summary ref column
            H->>+Q: /qa-story {story-file}<br/>args="traceability_matrix=.../.summaries/qa-traceability-matrix.md"
        else PIPELINE_MODE == lite
            note right of H: skip mapper (lite trades QA depth for speed)
            H->>+Q: /qa-story {story-file}<br/>prefix: "Use direct tools only — lite mode"
        end
        Q->>FS: write story.{P}.{E}.{S}.qa.{cycle}.*.md<br/>+ story.{P}.{E}.{S}.gate.{cycle}.*.yml
        Q-->>-H: gate result

        H->>FS: read gate file
        alt no open top_issues entry (PASS / CONCERNS / active WAIVED), or a route 2 / 2b exit
            H->>+CC: /commit-changes<br/>"docs(story.{P}.{E}.{S}): QA cycle {N} gate + report"
            CC-->>-H: committed + pushed (cycle's one push)
            H->>+PR: /review-pr --effort {medium|low} --comment --no-code<br/>Step 5c — the loop's exit gate
            PR->>FS: write story.{P}.{E}.{S}.pr-review.{n}.*.md
            PR-->>-H: verdict
            alt verdict == REQUEST CHANGES, or CONCERNS with an open coverage finding
                note right of H: back to 5b — same cycle budget,<br/>counter incremented by 5b step 7
                H->>+F: /qa-fix {gate} + {pr-review report}
                F-->>-H: returns (commit only — push already spent)
            else verdict == APPROVE / CONCERNS with no open coverage finding
                H->>H: signal ready-for-merge
                note right of H: EXIT loop → Step 7
            else verdict == review failed, or coverage check unreadable
                H->>H: HALT — 5c could not run (do NOT fall through to Step 7)
            end
        else FAIL or open entries (convergence check and route classifier passed)
            note right of H: Convergence check escalates when HIGH stops falling (cycle ≥ 3)<br/>classifyLoopRoute sends a route 2 / 2b exit to 5c (branch above)<br/>a gate matching no arm HALTs
            H->>+F: /qa-fix {gate-file-path}
            F->>FS: edit code per gate findings
            F-->>-H: returns
            H->>FS: git diff --stat HEAD
            alt no changes
                H->>H: HALT — qa-fix unable to address issues
            else changes present
                H->>+CC: /commit-changes<br/>"fix(story.{P}.{E}.{S}): qa-fix cycle {N} — {summary}"
                CC->>FS: stage + commit
                CC-->>-H: commit hash
                H->>GH: push-policy.sh --site qa-cycle → git push origin HEAD (code) or defer (records only)
                H->>FS: append "**Commit**: {hash}" to QA Cycle entry
                H->>+PG: tracker state poller<br/>PR_NUMBER={PR} ISSUE_KEY=""
                PG->>GH: gh pr view --json state
                PG-->>-H: { pr.state }
                H->>Sum: write step-5-post-fix-tracker-{cycle}.json
                alt pr.state in [MERGED, CLOSED]
                    H->>H: HALT — PR diverged mid-loop
                else pr.state == null/missing
                    H->>+PG: re-poll once
                    PG-->>-H: { pr.state }
                    H->>H: still null → log warning, treat as OPEN
                else pr.state == OPEN
                    H->>H: cycle += 1
                end
            end
        end
    end

    alt cycle == QA_MAX_CYCLES and its gate (or 5c) still routes to a fix — escalate, findings unfixed
        H->>FS: write escalation entry<br/>(per-cycle summaries, root cause, next steps)
        H->>+CC: docs(story.{P}.{E}.{S}): implementation report — qa loop escalation
        CC-->>-H: hash
        H->>GH: push-held.sh --site halt (the one push of every HALT)
        H->>H: HALT — QA loop limit reached
        note right of H: resume offers "Resume the QA loop with {k} more cycles"<br/>(grant-qa-cycles.sh writes extra_cycles_granted, qa_max_cycles, convergence_from_cycle, qa_phase)
    end
```

---

## Diagram 5 — Resume & Pause Flow (Two Layers)

Layer A is the **graceful pause** path (PreCompact hook, requires installation). Layer B is the **mandatory post-compaction recovery** path (works even without the hook). Both converge on Phase 0b artifact verification.

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant CC as Claude Code<br/>harness
    participant Hook as on-precompact.sh
    participant Lock as .claude/state/<br/>develop-pipeline.lock
    participant Rep as Implementation<br/>Report
    participant GH as GitHub
    participant H as develop-story<br/>orchestrator (next turn)
    participant DET as Explore<br/>resume detector
    participant Sum as .summaries/

    note over H,Lock: Layer A — graceful pause (hook installed)
    CC->>Hook: PreCompact event
    Hook->>Lock: jq read current_step, pr_url, tracker, ...
    alt lock absent
        Hook-->>CC: additionalContext = ""<br/>(noop)
    else lock present
        Hook->>Rep: append "Pipeline Paused — {ts}" entry
        Hook->>FS: git add report && git commit (pushed only under pushRecordCommits: eager)
        Hook->>GH: gh pr comment {pr_url} (best-effort)
        Hook->>GH: tracker-comment.js {tracker_issue} (GitHub or Jira, deferred under restricted access.tracker)
        Hook->>Lock: mark paused (the lock is kept)
        Hook-->>CC: additionalContext = "🛑 PIPELINE-PAUSE-SIGNAL …"
    end
    CC->>H: next turn carries signal as system-reminder
    H->>U: outputs pause banner + summary, HALTs

    note over U,DET: Layer B — resume on next /develop-story invocation
    U->>H: /develop-story <path>
    H->>H: re-read full SKILL.md (post-compaction safety)
    H->>+DET: prompt = pipeline-resume-detector-prompt.md<br/>(read-only Explore)
    DET->>Lock: cat .claude/state/develop-pipeline.lock
    DET->>Sum: ls .summaries/step-*.json
    DET->>Sum: jq validate schema_version==1
    DET->>Rep: stat artifacts referenced in summaries
    DET-->>-H: JSON { recommended_step, current_step_in_lock,<br/>summaries_seen, deltas_since_pause, blocking_issues }
    H->>U: surface detector output, await confirmation
    alt blocking_issues non-empty
        H->>U: HALT — manual resolution required
    else
        alt halt snapshot: loop-limit / not-converging
            H->>U: offer "Resume the QA loop with {k} more cycles"
            H->>Lock: grant-qa-cycles.sh — extra_cycles_granted, qa_max_cycles, convergence_from_cycle, qa_phase<br/>(qa_phase 5a, or 5b after not-converging)
        else halt snapshot: owner-decision
            H->>H: owner-change-since-gate.sh — unchanged is refused, changed re-enters at 5a
        else halt snapshot: design-decision
            H->>U: ask keep, replace or waive for each subject
            H->>Lock: --restore — re-enter at 5b (5a after a waive that leaves nothing open)
        else halt_step 7, DoD ❌ GAPS (the script refuses a document-only or uncommitted fix)
            H->>U: offer "Re-enter QA at 5a" (Recommended)
            H->>Lock: reenter-qa-after-finalise.sh — current_step 5, qa_phase 5a
        end
        H->>H: Phase 0b verify ✅ steps up to recommended_step - 1<br/>(per artifact-verification table)
        alt any artifact missing
            H->>H: re-run that step (idempotent sub-skills)
        end
        H->>H: resume from recommended_step
    end
```

---

## Subagent Contract Table (Eval Anchor)

Every Explore subagent dispatched by `develop-story`. Each row is meant to anchor an output-schema assertion in the eval suite.

| #   | Subagent                                   | Dispatch point                                                           | Input prompt source                                                                                                                                                                                                  | Output schema (key fields)                                                                                                                                                 | Persistence                                                               | Failure semantics                                                                           |
| --- | ------------------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | **Resolver**                               | Phase 0a-parallel (file/dir/bare-filename inputs only)                   | inline prompt in `develop-pipeline-step-0-resolve-and-prepare.md` §0a-parallel Agent 1                                                                                                                               | `{ absolute_file_path: string, story_directory: string, story_id: string }` or `{ error: string }`                                                                         | none (in-memory only)                                                     | HALT — cannot continue without file path                                                    |
| 2   | **Tracker state poller**                   | Phase 0a-parallel + Step 5b post-fix                                     | `references/tracker-state-poller-subagent.md`                                                                                                                                                                        | compact JSON `{ pr: { state, number }, issue: { state, labels, board_status }, errors: [] }`                                                                               | optional `step-5-post-fix-tracker.json` (Step 5b)                         | log warning, set fields null, continue (non-blocking)                                       |
| 3   | **Lite-mode + always-load detector**       | Phase 0a-parallel                                                        | inline prompt in step-0 §0a-parallel Agent 3. Sets `pipeline_mode=lite` only when **all three** are true: (a) `risk_level ∈ {low, absent}`, (b) `phase_count ≤ 2`, (c) `single_module = true`. Any false ⇒ standard. | `{ risk_level: low\|medium\|high\|absent, phase_count: int, single_module: bool, pipeline_mode: lite\|standard, skills_config_exists: bool, always_load_files: string[] }` | none                                                                      | log warning, default `pipeline_mode=standard`, `always_load_files=[]`                       |
| 4   | **Pipeline-resume stale-context detector** | Phase 0a (resume only — when lock exists)                                | `references/pipeline-resume-detector-prompt.md`                                                                                                                                                                      | `{ schema_version: 1, recommended_step: int, current_step_in_lock: int, summaries_seen: string[], deltas_since_pause: object[], blocking_issues: string[] }`               | none (transient)                                                          | invalid JSON → fall back to full Phase 0b verification using `current_step` as upper bound  |
| 5   | **Pre-develop surface map**                | Step 3 pre-develop (skipped on resume if Decisions Log has cached entry) | inline prompt in `develop-pipeline-step-3-develop-loop.md` "Pre-develop Codebase Mapping"                                                                                                                            | unstructured: `<path> — <1-line description>` × N (max 20)                                                                                                                 | `step-3-pre-develop-map.json` (per `subagent-summary-artifact.md` schema) | log warning, proceed without surface map                                                    |
| 6   | **Initial loop audit**                     | Step 3, before iteration 1                                               | `references/loop-audit-prompt.md` (substitute `<DOC_TYPE>=story`, `<TASKS_SECTION>=## Tasks`)                                                                                                                        | JSON `{ status: string, completed: int, total: int, last_commit_hash: string }`                                                                                            | `step-3-iteration-audit-0.json`                                           | retry once on JSON parse failure; then inline shell fallback (`grep -cE '\[x\]'`)           |
| 7   | **Per-iteration loop audit**               | Step 3, after every `/develop` return                                    | `references/loop-audit-prompt.md` (same substitutions as #6)                                                                                                                                                         | same as #6                                                                                                                                                                 | `step-3-iteration-audit-{ITER}.json`                                      | retry once; on second failure HALT with "Audit JSON parse failure"                          |
| 8   | **Test-failure triage**                    | Step 3 develop loop, on `TEST_EXIT != 0`                                 | `references/test-failure-triage-prompt.md`                                                                                                                                                                           | YAML `{ counts: {real, flaky, unrelated}, failures: [{ name, classification, file, line, reason }] (≤10), next_file: string, truncated_count: int, cap: 10 }`              | `step-3-test-triage-{ITER}.json` with `raw_artifact_paths: [<test-log>]`  | bias rule: "if unsure between real and flaky, classify as real" — agent always returns YAML |
| 9   | **QA traceability mapper** _(story-only)_  | Step 5 pre-step (standard mode only)                                     | `references/qa-traceability-mapper-prompt.md`                                                                                                                                                                        | markdown matrix `<story-dir>/.summaries/qa-traceability-matrix.md` (≤30 rows: AC \| Spec \| Src \| Coverage \| Uncertainty); subagent returns one-line confirmation        | `step-5-traceability-mapper.json`                                         | log warning, proceed without matrix; `/qa-story` falls back to internal mapping             |

### Bias / canon rules cross-reference

- `test-failure-triage`: **bias rule** — when unsure between `real` and `flaky`, classify as `real`. Eval target: failure-classification regression suite.
- `lite-mode detector`: all three conditions must be true; any `false` ⇒ `pipeline_mode=standard`.
- `resume detector`: a step summary is expected only where the implementation report's `Subagent summary ref` column names one — a `—` cell expects nothing, so a step that ran its subagent work inline is never a gap (task 124; the fixed exemption list `[1, 2, 4, 8]` it replaces fired on every healthy resume). Eval target: `evals/develop-task/step-isolation/15-resume-healthy-no-step-3-summary`.
- `qa-traceability-mapper`: `Coverage` enum is `{full, partial, none, integration, unit}`; `Uncertainty` is `—` when confident, populated otherwise. Eval target: matrix-row schema validation.
- All Explore subagents: **read-only** — no writes, no git mutations beyond `git branch --list` / `git log`. The traceability mapper is the only subagent that writes a non-`.summaries/` file (the matrix), and even that is a fresh-file write under `.summaries/`.

---

## Artifact Lifecycle Table (Eval Anchor)

Every file the harness creates or mutates, with its lifecycle. Anchor for "did the pipeline produce the expected artifacts?" evals.

| Artifact                    | Path pattern                                        | Created by                                                               | Mutated by                                                                                                                 | Terminal state                                  | Resume verification                                                                                           |
| --------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Pipeline lock               | `.claude/state/develop-pipeline.lock`               | Step 1 (end of)                                                          | Steps 2–8 banners (`current_step`), Step 4 (`pr_url`), PreCompact hook (`paused` mark), Step 8 (rm), terminal HALT (snapshot then rm) | absent at Step 8 success or HALT                | `cat ... \| jq` — read by resume detector                                                                     |
| Halt snapshot               | `.claude/state/develop-pipeline.last-halt.json`     | terminal HALT or PreCompact pause (snapshot of lock + `halted_at`/`halt_reason` on a HALT or `paused_at`/`pause_reason` on a pause, plus `halt_step`) | overwritten on a later HALT or pause; consumed by `--restore` on Resume, deleted on "Start fresh"                                         | persists until next resume choice               | resume detector reads when active lock absent (`source: "halt_snapshot"`)                                     |
| Implementation report       | `story.{P}.{E}.{S}.implementation.{N}.{name}.md` | Phase 0e                                                                 | every step (Pipeline Progress, Decisions Log, Issues Log, QA Iteration History, Subagent summary ref)                      | committed in Step 8                             | read for resume + last ✅ step                                                                                |
| Story branch                | `feature/story.{P}.{E}.{S}.*`                    | Step 1 via `/create-branch` (from `develop` or the epic integration branch)                             | dev commits, qa-fix commits, final commit                                                                                  | pushed in Step 8                                | `git branch --list`                                                                                           |
| Review report               | `story.{P}.{E}.{S}.review.{n}.{name}.md`         | Step 2 via `/review-story` (validate-and-apply)                          | —                                                                                                                          | committed with Step 4's commit                  | optional (only if review ran)                                                                                 |
| Plan file                   | `story.{P}.{E}.{S}.plan.*.md`                    | `/create-story` (or relocated from an upstream plan)                     | —                                                                                                                          | unchanged by pipeline                           | mtime check vs story file (Plan Freshness)                                                                    |
| Pre-develop summary         | `.summaries/step-3-pre-develop-map.json`            | Step 3 pre-develop                                                       | —                                                                                                                          | retained on disk (gitignored)                   | replayed instead of re-dispatching subagent                                                                   |
| Test-output log             | `.claude/state/test-output-{ITER}-*.log`            | `/develop` inside Step 3                                                 | triage subagent reads                                                                                                      | `rm -f` on `TEST_EXIT==0`; retained on failure  | none (transient)                                                                                              |
| Test-triage summary         | `.summaries/step-3-test-triage-{ITER}.json`         | Step 3, on test failure                                                  | —                                                                                                                          | retained on disk                                | replayed                                                                                                      |
| QA traceability matrix      | `.summaries/qa-traceability-matrix.md`              | Step 5 pre-step (standard mode only)                                     | overwritten on each cycle                                                                                                  | retained on disk                                | regenerated per cycle                                                                                         |
| Traceability mapper summary | `.summaries/step-5-traceability-mapper.json`        | Step 5 pre-step                                                          | —                                                                                                                          | retained on disk                                | replayed                                                                                                      |
| QA report                   | `story.{P}.{E}.{S}.qa.{N}.{name}.md`             | Step 5 via `/qa-story`                                                   | —                                                                                                                          | committed per QA cycle (at most one push)       | resume requires both qa.N.md AND gate.N.yml AND PR comment for cycle N to be ✅                               |
| Gate file                   | `story.{P}.{E}.{S}.gate.{N}.{name}.yml`          | Step 5 via `/qa-story`                                                   | only QA skills (read-only to dev)                                                                                          | committed per QA cycle (at most one push)       | `QA_CYCLE` / `LATEST_GATE` from `references/qa-cycle.sh`                                                      |
| Post-fix tracker summary    | `.summaries/step-5-post-fix-tracker-{N}.json`       | Step 5b after every qa-fix commit (one file per cycle N)                 | —                                                                                                                          | retained on disk (per cycle, never overwritten) | replayed                                                                                                      |
| DoD summary                 | `story.{P}.{E}.{S}.dod.{N}.{name}.md`            | Step 7 via `/finalise`                                                   | —                                                                                                                          | committed + pushed by `/finalise` 6a            | required for ✅; `grep -iE '^status:\s*accepted'` on story file + `gh pr view --comments \| grep -i accepted` |
| Sprint review summary       | `sprint-review-summary.md`                       | Step 7 via `/finalise` (accepted path only)                              | —                                                                                                                          | committed + pushed by `/finalise` 6a            | —                                                                                                             |
| PR                          | github.com/.../pull/{N}, base = `develop`           | Step 4 via `/create-pr --base develop`                                   | qa-fix pushes, finalise comment                                                                                            | merged to `develop`                             | `gh pr view --json state`                                                                                     |

`.summaries/` is gitignored — these are runtime-local artifacts. Resume tolerates absence (in-flight pipelines started before the convention existed).

---

## Tracker Integration

### GitHub (default — when `JIRA_URL` is unset)

Every board move goes through a **moment** — a named point in the pipeline — resolved to a column by the consumer's `tracker-workflow.yaml`. No step file names a status literal. Full spec: [`docs/reference/tracker-workflow.md`](../../docs/reference/tracker-workflow.md).

| Pipeline event                 | Moment              | Operation                                                                                                                                                                                   |
| ------------------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Step 1 (Work Started)          | `work-started`      | `gh issue comment` ("Pipeline started — branch:") + `gh-stage.js --stage work-started --add-to-board` (board membership ensured, landed option re-read by the CLI) + Priority → P2 if unset |
| Step 4 (PR opened)             | `in-review`         | `/create-pr` passes `--base develop` and `--issue {N}` + `gh-stage.js --stage in-review`                                                                                                     |
| Step 5 (QA start)              | `in-qa`             | `gh-stage.js --stage in-qa` — **once**, not per cycle. *Off by default.*                                                                                                                     |
| Step 5b (entering a fix cycle) | `changes-requested` | `gh-stage.js --stage changes-requested` — **per cycle**, because it marks a state the card re-enters. *Off by default.*                                                                      |
| Step 5c (loop-exit verdict)    | `ready-for-merge`   | `gh-stage.js --stage ready-for-merge`. *Off by default.*                                                                                                                                     |
| Step 5b (post qa-fix commit)   | —                   | tracker state poller checks `pr.state` is OPEN                                                                                                                                              |
| Step 7 (finalise)              | `done`              | `gh issue close {N}` + `gh-stage.js --stage done` + DoD body posted as PR comment                                                                                                            |
| Terminal HALT                  | `blocked`           | `gh-stage.js --stage blocked` — only for a real blockage, never an interruption. *Off by default.*                                                                                           |
| After the PR merges            | `pr-merged`         | Fired by `/develop-next` and `/develop-batch`, **not** by this pipeline — it finishes while the PR is still open. *Off by default.*                                                          |
| Pause hook                     | —                   | `gh pr comment` + `gh issue comment` (best-effort)                                                                                                                                          |

`stage-disabled`, `no-option`, `not-on-board` and `would-regress` are all successes, not warnings — the CLI exits 0 for each and the pipeline continues.

### Jira (when `JIRA_URL` is set)

Same moments, same call sites, same off-by-default set — only the CLI differs. `jira-stage.js` is the primary path whenever `JIRA_*` credentials exist; the Atlassian MCP verbs (`getTransitionsForJiraIssue` → `transitionJiraIssue` → `getJiraIssue`) are the **fallback** used only when the CLI reports `no-credentials`, per [`jira-transition-protocol.md`](references/jira-transition-protocol.md).

| Pipeline event | Moment              | Operation                                                                                          |
| -------------- | ------------------- | ---------------------------------------------------------------------------------------------------- |
| Step 1         | `work-started`      | `tracker-comment.js --stage work-started` + `jira-stage.js --stage work-started`       |
| Step 4         | `in-review`         | `tracker-comment.js --stage in-review` + `jira-stage.js --stage in-review`                        |
| Step 5         | `in-qa`             | `jira-stage.js --stage in-qa` — once. *Off by default.*                                             |
| Step 5b        | `changes-requested` | `jira-stage.js --stage changes-requested` — per cycle. *Off by default.*                            |
| Step 5c        | `ready-for-merge`   | `jira-stage.js --stage ready-for-merge`. *Off by default.*                                          |
| Step 5b        | —                   | tracker state poller (Jira branch — board status read)                                              |
| Step 7         | `done`              | `tracker-comment.js --stage done` + `jira-stage.js --stage done`                                   |
| Terminal HALT  | `blocked`           | `jira-stage.js --stage blocked` — real blockage only. *Off by default.*                             |
| Pause hook     | —                   | `tracker-comment.js` (best-effort; posts when `JIRA_*` credentials are in the hook's environment; deferred under restricted `access.tracker`) |

---

## Verification Checklist (for diagram maintainers)

When updating this document, verify:

1. **Mermaid syntax** — paste each diagram into <https://mermaid.live> or run `npx -y @mermaid-js/mermaid-cli -i skills/develop-story/README.md -o /tmp/out.svg` to confirm parse + render.
2. **Subagent dispatch parity** — every row in the contract table maps to an actual `Agent(subagent_type="Explore", ...)` call in `SKILL.md` or a `develop-pipeline-*.md` protocol file in `shared/resources/`. No hallucinated subagents.
3. **Step coverage** — every `develop-pipeline-step-*.md` file in `shared/resources/` is referenced by at least one diagram node.
4. **Lock-file mutations** — every `current_step` write shown in any diagram corresponds to a mutation point listed in `develop-pipeline-pause.md` "Lock file" section.
5. **Artifact paths** — every path in the artifact-lifecycle table matches a real path written by the pipeline (verify via `git grep` of the path pattern across `shared/resources/`).
6. **Tracker operations map to a `--stage` moment** — every operation named in the Tracker Integration tables must be a `--stage <moment>` invocation or a named script, **never a raw API verb** (`transitionJiraIssue`, a GraphQL mutation, `gh project item-edit`). A raw verb in those tables is the drift itself: it means the table is describing a status literal the pipeline no longer names, and both of these tables sat wrong for a whole release for exactly that reason. Cross-check the moment list against `MOMENTS` in `references/tracker-workflow.js` — it is a closed set of eight.
7. **Eval-readiness** — pick any contract row (e.g., test-failure triage, traceability mapper) and confirm a unit eval could write `assert output['counts']['real'] >= 0` or `assert matrix.rows[0]['Coverage'] in ['full','partial','none','integration','unit']` without further interpretation.

---

## Source-of-Truth Index

| Concern                                                     | Authoritative file                                                                       |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Orchestrator skeleton                                       | `skills/develop-story/SKILL.md`                                                          |
| Phase 0 (resolve, fan-out, status, Q&A)                     | `references/develop-pipeline-step-0-resolve-and-prepare.md`                              |
| Step 1 (epic + story branch + lock)                         | `references/develop-pipeline-step-1-create-branch.md`                                    |
| Step 2 (review-story gate)                                  | `references/develop-pipeline-step-2-review.md`                                           |
| Step 3 (develop loop + triage)                              | `references/develop-pipeline-step-3-develop-loop.md`                                     |
| Step 4 (create-pr targeting develop)                        | `references/develop-pipeline-step-4-create-pr.md`                                        |
| Steps 5–6 (QA loop + traceability mapper)                   | `references/develop-pipeline-step-5-6-qa-loop.md`                                        |
| Step 7 (finalise)                                           | `references/develop-pipeline-step-7-finalise.md`                                         |
| Step 8 (commit)                                             | `references/develop-pipeline-step-8-commit.md`                                           |
| Resume contract (artifact verify, MAX_ITER, plan freshness) | `references/develop-pipeline-resume-contract.md`                                         |
| Resume detector prompt                                      | `references/pipeline-resume-detector-prompt.md`                                          |
| Test-triage prompt                                          | `references/test-failure-triage-prompt.md`                                               |
| Loop-audit prompt (Step 3 initial + per-iteration)          | `references/loop-audit-prompt.md`                                                        |
| Mermaid theme (README diagrams)                             | `references/develop-pipeline-readme-mermaid-theme.md`                                    |
| QA traceability mapper prompt                               | `references/qa-traceability-mapper-prompt.md`                                            |
| Subagent summary persistence                                | `references/subagent-summary-artifact.md`                                                |
| Lite mode                                                   | `references/develop-pipeline-lite-mode.md`                                               |
| Graceful pause (lock + hook)                                | `references/develop-pipeline-pause.md` + `skills/develop-story/scripts/on-precompact.sh` |
| Autonomous defaults                                         | `references/develop-pipeline-autonomous-defaults.md`                                     |
