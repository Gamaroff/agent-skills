# Bug Report: Task 395 - The guard holds the installed skills

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-5
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

`step4-hold.js hold` moves every untracked path outside the scope, except `.claude`. When `.agents/` is
untracked and not ignored, it moves the installed skills away, itself included. Restore Held Files is then a
call to a script that is no longer there.

## Steps to Reproduce

1. In a repository that ignores `.claude/` only, install the skills under `.agents/skills` and do not commit
   them. Committing them without the new `step4-hold.js` gives the same result.
2. Add an untracked `stray.txt`.
3. Run the Pre-flight Guard, then Restore Held Files, in bash or zsh.

## Expected Behavior

The guard leaves the installed skills where they are, and Restore brings `stray.txt` back.

## Actual Behavior

The guard exits 0 and lists `.agents/` as held. Restore fails with "Cannot find module
…/step4-hold.js". `stray.txt` and the skills stay in the hold directory. Control: with `.agents/` ignored, both
steps work. On `develop` Restore was shell in the step document, and it brought both back.

## Impact

The run stops, and every later step that calls an installed script fails too. No file is lost: the guard's
output names the hold directory. A consumer meets this after installing or updating the skills and before
committing them.

## Recommendation

Never hold the installed skills, and give the readiness step's untracked check the same rule.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the guard kept two things in place, the scope and `.claude`. Since cycle 2 the Restore block is
a call to an installed script, so the installed skills have to stay as well.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

The guard never holds `.agents/skills`, nor the directory the script runs from when `.agents/skills` is a link
into the project. Other untracked files under `.agents` are still held.

**Not done**: the same rule in `pr-readiness.sh`, which the recommendation asked for. It would make success
criterion 3 untrue: a test that reads an uncommitted skill passes here and fails in CI. With a command
configured the run now stops with `untracked-files` and names the skills, and the documentation says to commit
or ignore them.

**Files modified**: `shared/resources/step4-hold.js`, `shared/resources/develop-pipeline-step-4-create-pr.md`,
`docs/reference/configuration.md`, `CHANGELOG.md`, and the bundled copies.

**Testing**: in `shared/resources/tests/step-4-leak-check.test.mjs`, "the guard leaves the installed skills when
they are …", four cases that run the guard and Restore through an installed copy: untracked, committed without
the new script, behind a linked `.agents`, and a link into the project.

## Status History

| Date | Status | Changed By | Notes |
|------|--------|------------|-------|
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 3, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result in both shells |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.4.readiness-checks-what-the-pr-will-hold.md |
