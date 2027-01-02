# Bug Report: Task 395 - The skills behind a linked .agents/skills are held

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-7
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

Bug 5's fix keeps `.agents/skills` in the tree. When that name is a link to an untracked directory of the
project, the guard sees the directory under its own name and keeps only the one folder its script runs from.

## Steps to Reproduce

1. In a repository that ignores only `.claude/`, install the skills in `tools/`, untracked.
2. Link `.agents/skills` to `../tools`.
3. Run the Pre-flight Guard, in bash or zsh.

## Expected Behavior

Every installed skill stays in the tree, as `docs/reference/configuration.md` says: "Installed skills are never
held aside".

## Actual Behavior

The guard holds `tools/create-pr/` and `tools/develop-task/SKILL.md`. Only `tools/develop-task/references/` stays.
Control: with a real `.agents/skills` directory, nothing is held.

## Impact

`/create-pr` runs while the files are held, so the skill that opens the PR is missing. Restore still works.

## Recommendation

Keep the directory that `.agents/skills` resolves to, and the directory each linked skill resolves to.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the list of what stays names paths as they are written, and git lists a link's target under its
own name. The one exception covered the script's own folder only.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

One function lists what stays: the scope, `.claude`, `.agents/skills`, and where each of these and each
installed skill leads inside the project. A linked `.claude` had the same fault and is fixed with it. A link
that leads nowhere is left alone.

**Files modified**: `shared/resources/step4-hold.js`, `shared/resources/develop-pipeline-step-4-create-pr.md`,
`CHANGELOG.md`, and the bundled copies.

**Testing**: in `shared/resources/tests/step-4-leak-check.test.mjs`, "the guard leaves the installed skills when
they are a link into the project" now checks a second skill, a new case links each skill on its own, and "the
guard leaves a linked .claude" runs with a target inside the project too.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 4, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result in both shells |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.5.readiness-checks-what-the-pr-will-hold.md |
