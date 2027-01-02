# Bug Report: Task 395 - A skill in a partly committed directory is held

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-14
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

The agent loads each skill from `.claude/skills`. When that is a link to a directory of the project with some
committed and some untracked skills, the guard holds the untracked ones and says nothing.

## Steps to Reproduce

1. Commit `mine/one/SKILL.md`, and the link `.claude/skills` to `../mine`.
2. Add `mine/create-pr/SKILL.md`, untracked.
3. Run the Pre-flight Guard, in bash or zsh.

## Expected Behavior

The skill stays in reach, or the guard stops and moves nothing. The step 4 document says so: "When a skill or the
pipeline's state is reached through any other untracked path, the block stops and moves nothing."

## Actual Behavior

The guard exits 0 and holds `mine/create-pr/`. `.claude/skills/create-pr/SKILL.md` cannot be read until Restore.
Control: the same layout through `.agents/skills` keeps the skill. `develop` holds it in both layouts.

## Impact

The next step invokes `/create-pr`, and the agent cannot load it. Restore brings it back.

## Recommendation

Treat `.claude/skills` and each of its entries as `.agents/skills` is treated when the list of what stays is made.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the search looked at each link in the skills, and never asked whether a directory or file it met was
itself about to be held. Each layout had a rule of its own, and this one had none.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

One walk from the two skills directories through every link replaces those rules. It stops when it meets a path that
is about to be held. So the guard stops here and names `mine/create-pr`. That is not the recommendation above: the
owner chose stopping over more rules about what to keep.

**Files modified**: `shared/resources/step4-hold.js`, `shared/resources/develop-pipeline-step-4-create-pr.md`,
`docs/reference/configuration.md`, `CHANGELOG.md`, and the bundled copies.

**Testing**: in `shared/resources/tests/step-4-leak-check.test.mjs`, three more layouts stop the guard, this one
among them.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 6, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | The guard stops and names the skill; tests pass |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.7.readiness-checks-what-the-pr-will-hold.md |
