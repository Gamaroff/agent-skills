# Activation Phrases

> **Audience:** developers who want to invoke skills with natural language instead of slash commands.

How to phrase requests so the right skill auto-activates. Each phrase pattern below is taken from the skill's `description` field (the metadata always in context) and adapted to common usage.

For slash-command form, see [commands](./commands.md). For the three invocation styles (natural language / explicit / slash), see [invocation](./invocation.md).

## Authoring

| Say something like… | Activates |
|---|---|
| "Create a PRD for a new mobile app" | `new-product-prd` |
| "Create a brownfield PRD for the auth refactor" | `create-prd` |
| "Shard this PRD" / "Split the PRD into sections" | `shard-prd` |
| "Create an epic for the notifications feature" | `create-epic` |
| "Create the next story for epic 2" | `create-story` |
| "Create a task for the database migration" | `create-task` |
| "Create a bug report for the login crash" | `create-bug-report` |

## Review

| Say something like… | Activates |
|---|---|
| "Review the PRD" | `review-prd` |
| "Review epic 178" | `review-epic` |
| "Review story 2.3" / "Story 2.3 has unclear requirements" | `review-story` |
| "Review this task" | `review-task` |
| "Validate story 2.3" / "Is story 2.3 ready?" | `review-story --validate` |
| "Review this bug report" / "Is this bug ready to fix?" | `review-bug` (the second phrasing picks `--validate`) |
| "Review my changes" / "Review this diff" / "Review PR 123" | `review-code` |
| "Review this PR" / "Does this PR match the task?" / "Is the evidence there for this PR?" / "Review the PR for RAPP-702" | `review-pr` (a work item — Jira key, Jira URL or GitHub issue — resolves to its PR) (also runs automatically as Step 5c of `/develop-story` and `/develop-task`) |
| "Does this control actually work?" / "Prove the TLS is really on" / "Probe this validator" | `review-security` (the repo skill — distinct from the built-in `/security-review`, which reads the diff rather than executing the control) |
| "Assess this AI system" / "Audit this assistant against best practice" / "What is missing before this agent goes to production?" | `ai-system-assessment` (user-invoked; rates a target against eight AI-system practices, read-only — distinct from `review-security`, which executes a control, and `tech-debt-audit`, which audits code health) |
| "Double check that" / "Verify your work" / "Are you sure?" / "Did you actually do that?" | `double-check` |

## Development

| Say something like… | Activates |
|---|---|
| "Develop and QA this story end to end" | `develop-story` |
| "Develop and QA this task end to end" | `develop-task` |
| "Research and fix this bug end to end" | `develop-bug` |
| "Work the next thing on the roadmap" / "What's next?" | `develop-next` |
| "Work everything that can go in parallel" | `develop-batch` |
| "Implement story 2.3" (lite intent) | `develop` |
| "Create a feature branch from story 2.3" | `create-branch` |
| "Commit these changes" / "Write a commit" | `commit-changes` |
| "Open a PR" / "Create a pull request" | `create-pr` |

## QA

| Say something like… | Activates |
|---|---|
| "Plan tests for story 2.3" / "Risk profile this story" | `qa-planning` |
| "Review the implementation of story 2.3" | `qa-story` |
| "Review the implementation of task 17" | `qa-task` |
| "Fix the QA findings" | `qa-fix` |
| "Run test-it against the checklist" / "Test this feature and update the testing stack" | `test-it` |
| "Waive the gate on story 2.3" / "Override the gate" | `qa-gate` |
| "UAT the next function" / "What's next to test?" / "Re-test D.2" / "QA that function again" | `qa-next` |

## Tracker sync

| Say something like… | Activates |
|---|---|
| "Sync this epic to Jira" / "Publish epic to Jira" | `sync-jira-epic` |
| "Sync this story to Jira" | `sync-jira-story` |
| "Sync this task to Jira" | `sync-jira-task` |
| "Sync this bug to Jira" | `sync-jira-bug` |
| "Sync this epic to GitHub" / "Publish epic to GitHub" | `sync-github-epic` |
| "Sync this story to GitHub" | `sync-github-story` |
| "Sync this task to GitHub" | `sync-github-task` |
| "Sync this bug to GitHub" | `sync-github-bug` |
| "File an issue for this" / "Create a ticket" | `create-issue` (platform auto-detected) |
| "Reconcile the tracker handover" / "Work the deferred checklist" / "Did anyone do the handover actions?" | `tracker-reconcile` |

## Lifecycle / change management

| Say something like… | Activates |
|---|---|
| "Finalise story 2.3" / "Check DoD on story 2.3" | `finalise` |
| "The plan changed — we need to pivot" | `change-management` |
| "Story failed, what do we do?" | `correct-course` |
| "Edit epic 178 — change the priority to High" | `edit-epic` |
| "Edit story 2.3 — add an acceptance criterion" | `edit-story` |

## Sprint & ceremony

| Say something like… | Activates |
|---|---|
| "Start the sprint" / "Close sprint 7" / "Move the leftovers to the backlog" | `jira-sprint-manager` |
| "Prepare for sprint review" / "Compile the demo agenda" / "Generate release notes" | `jira-sprint-review-prep` |
| "Write a sprint retro" / "Do a retrospective for sprint 7" / "What happened last sprint" / "Retro for Ada's work last sprint" | `jira-sprint-retrospective` |
| "Standup prep" / "What did I do yesterday" / "EOD summary" | `jira-standup-auditor` |

## Discovery & meta

| Say something like… | Activates |
|---|---|
| "Find me a skill for X" / "Is there a skill for…" | `find-skills` |
| "Create a new skill for X" | `create-skill` |
| "Document this existing project" | `document-existing-project` |
| "Remember this — we use NX for testing" | `remember-insight` |
| "Any observations logged?" / "What did you learn this session?" | `observe-work` |
| "Review the observation log" / "Run the skill review" | `observe-work` (the second phrasing picks `--review`) |
| "One skill to rule them all" | `observe-work` (the upstream methodology's name) |
| "Write a handoff" / "Refresh the handoff" / "What should I pick up?" | `session-handoff` (write mode) |
| "Is the handoff still accurate?" / "Re-measure the handoff" / "Read the handoff first" | `session-handoff` (read mode — `handoff-verify.mjs`) |
| "Hand off to a fresh session" / "Context is filling up" / "Continue this in a new context" | `session-handoff` (continue mode — a continuation file beside the work item plus a resume prompt) |

## Architecture

| Say something like… | Activates |
|---|---|
| "Create a full-stack architecture" | `architect` |
| "Validate the architecture" | `execute-architect-checklist` |
| "Create a backend architecture doc" | `create-architecture-doc` |
| "Diagram this flow" / "Add a Mermaid sequence diagram" | `mermaid-architect` |

## User Experience & Prototyping

| Say something like… | Activates |
|---|---|
| "Create a low-fidelity mobile wireframe for this layout" / "Design a monochrome outline of this screen" | `wireframe` |
| "Mock up this settings dialog" / "Sketch the layout of this screen" / "What would this look like?" | `wireframe` |
| "Wireframe this screen with callouts pointing at each control" | `wireframe` |
| "Turn this HTML screen into a wireframe" / "Wireframe this hi-fi mockup" | `wireframe` (works from the existing page — `wireframe.js status <file.html>` checks for a current one first) |

## Remote workstation

| Say something like… | Activates |
|---|---|
| "Spin up a Colab workstation" / "Configure SSH for Colab" / "Run tests on Colab" / "Stop the Colab VM safely" | `colab-workstation` |

## Tips for reliable activation

- **Be specific about the artifact.** "Review story 2.3" beats "review this" — the skill's matcher looks for "story" plus context.
- **Mention the verb explicitly.** "Implement", "review", "validate", "create", "edit", "sync" — these are matched against skill descriptions.
- **If activation is ambiguous, use the slash form.** `/qa-story` is unambiguous; "check this" is not.
- **For orchestrators, say "end to end".** "Develop and QA this story end to end" reliably triggers `develop-story` over the lighter `develop`.

## See also

- [Invocation styles](./invocation.md)
- [Commands](./commands.md)
- [Skill catalog](./skill-catalog.md) — full descriptions for every skill
