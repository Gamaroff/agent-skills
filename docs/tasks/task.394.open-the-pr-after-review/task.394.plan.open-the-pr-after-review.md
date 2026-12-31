---
id: task.394.plan
title: "Implementation Plan: Pipelines can open the PR after the review loop"
type: plan
task-ref: task.394.open-the-pr-after-review.md
---

# Implementation Plan: Pipelines can open the PR after the review loop

> Requirements and success criteria: [task.394.open-the-pr-after-review.md](task.394.open-the-pr-after-review.md)

## Overview

Edit sources under `shared/resources/` and `skills/*/SKILL.md`, then run `npm run bundle`. One commit per phase. Search for every anchor below again before editing: tasks 381, 382 and 388 move lines in the same documents.

## Phase-by-Phase Implementation Guide

### Phase 1: Readiness step

**`shared/resources/pr-readiness.sh`** (new)

- Call: `pr-readiness.sh --base <branch> [--remote <name>] --json`.
- Order: refuse a dirty tree; fetch the base; merge it unless `refreshBase` is `false`; run `prepareCommand`; run `affectedTestCommand`.
- One `reason`: `ready`, `dirty-tree`, `base-unreadable`, `base-conflict`, `prepare-failed`, `prepare-changed-files`, `tests-failed`, `config-invalid`. Exit 0 only for `ready`.
- `base-conflict` aborts the merge and leaves the tree as it was.
- `prepare-changed-files` lists the paths. The caller commits them and runs the script again. The script never commits a generated file itself.
- An unset command is reported as `not-configured` in the output, never as passed.
- The base merge uses a merge, not a rebase, so a shared branch never needs a force-push.

**Configuration**

- `ci-tree-equivalence.js` holds `PIPELINE_KEYS = Object.freeze(["pushRecordCommits"])` and refuses unknown keys. Add `openPr`, `refreshBase`, `prepareCommand` and `affectedTestCommand` there, with the same strictness.
- The push policy reads configuration from the commit it judges, not from the working tree. The readiness script does the same.

**Callers**

- `develop-pipeline-step-4-create-pr.md`, after `## Check the Report's Links` and before `## Invoke /create-pr`. All three pipelines read this file.
- Nothing is committed at that point today: `/create-pr` makes the commit through `/commit-changes`. Add the commit (same `--scope` flags) before the script, move the leak check to sit between them, and leave `/create-pr` to push and open.
- Run it in the background with a wait marked by `set-waiting-on.sh`. A full suite can outlast a foreground tool call.

### Phase 2: QA without a PR

- `qa-task`, `qa-story`, `qa-fix`: add the arguments `pr=none base=<branch>`. They go before `### PR Existence Check` and bind an empty `PR_NUMBER`. Every later block that reads the PR gets one guard, and every `gh pr view --json baseRefName … || echo develop` uses the passed base.
- The QA report states `CI: not read, no PR yet`. An absent reading must not look like a green one.
- `qa-fix` posts its fix summary to the PR. Under `pr=none` it writes the summary to the implementation report, and Phase 3 collects it.
- `review-pr`: accept `--range <base>...<head> --work-item <path>`. The report's name and its machine-readable block do not change, because `finalise-preconditions.js` and `pr-review-current.js` read them.

### Phase 3: `openPr: late`

- **Step 4**: keep the staging, the guards and the commit. Skip the push, `/create-pr` and the PR checks. Leave the lock's `pr_url` empty.
- **`push-policy.sh`**: the sites `qa-cycle`, `qa-review-fix` and `qa-pre-5c` answer `defer` while `openPr` is `late` and the lock has no `pr_url`. `qa-pre-5c` is a `reader` today because 5c asserts its files on the remote branch. Under `late` that assertion reads `HEAD`.
- **Halts**: `push-held.sh --site halt` does not push today without a PR. It answers `kept local — no PR is recorded` (reproduced in review), and `kept local` when the remote lacks the branch. Add an arm for a lock with `open_pr: late` and no `pr_url`: push, creating the branch if missing.
- **Pause**: `pause` answers `defer` under `late` with no PR, before the `eager` check.
- **Tracker**: the `in-review` re-assert before the first cycle and `ready-for-merge` at 5c wait until the PR is open.
- **After the loop**: run the readiness step, push, invoke `/create-pr`, write `pr_url`, post one summary comment, then signal the tracker stages that Step 4 signals today.
- **A base merge that touches reviewed files**: compare the merge's changed paths with the branch's own. If they overlap, run one more cycle.
- **Resume**: `develop-pipeline-resume-contract.md` proves Step 4 by `PR exists`. Under `late`, prove it by the Step 4 commit, and prove the end of the loop by the PR. Record `open_pr: late` on the lock, so that a configuration change in the middle of a run cannot switch modes.
- **PreCompact hook**: `develop-pipeline-on-precompact.sh` already prints `not yet created` for an empty PR URL. Check that its comment step skips cleanly.
- **`develop-batch`**: refuse `late`, naming the key.

### Phase 4: Closing a bug after the merge

- `develop-bug-step-7-close-bug.md`: under `late`, an attended run stops with the PR ready to merge, lock at step 7. After the merge, `/finalise --bug` takes its existing post-merge route. Reuse `shared/resources/tests/finalise-post-merge-bug-route.test.mjs` for the shape of the test.
- `develop-next`: pass a directive that keeps the close in the PR (owner's choice, 2026-12-31).
- Commit the bug file, the registry row and the DoD file together on the documentation branch.

## Key Patterns and References

- One script decides, and every site asks it: `push-policy.sh`, with its `--list` and `--self-test`.
- Each block in a skill document runs in its own shell. Bind every input again.
- `command node`, never bare `node`.

## Testing Approach

- Build fixtures in temporary repositories with a bare remote. Count pushes with a `post-receive` hook on it.
- Prove each new check by breaking it once: the mutation list is in § 8 of the task.
- Run under both `bash` and `zsh`.
