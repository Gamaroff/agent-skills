# Bug Report: Task 395 - A link that the installed skills pass through is held

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-12
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

Bug 7's fix keeps `.agents/skills` and the directory it leads to in the end. When it gets there through a
second link, the guard holds that second link.

## Steps to Reproduce

1. In a repository that ignores only `.claude/`, install the skills in `b/`, untracked.
2. Link `a` to `b`, untracked, and `.agents/skills` to `../a`.
3. Run the Pre-flight Guard, then Restore Held Files, in bash or zsh.

## Expected Behavior

Every installed skill stays in reach, as `docs/reference/configuration.md` says: "Installed skills are never
held aside".

## Actual Behavior

The guard exits 0 and holds `a`. No skill can be reached. Restore fails with `Cannot find module`, because its own
script is behind the held link. Control: with `.agents/skills` linked straight to `../b`, nothing is held and
Restore runs.

A second shape: one skill linked to `../../tools/create-pr`, where `tools` is a link to `vendor`. `tools` is held
and `/create-pr` cannot be reached. Restore works there.

On `develop` the guard holds the skills in all these shapes, the control too, but Restore always brings them back.

## Impact

The run stops with the skills missing. In the first shape the person has to move the link back by hand, from the
directory that `.claude/state/step4-hold-dir.txt` names.

## Recommendation

Follow each path one link at a time, and keep every link inside the project on the way.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 5, reproduced by QA |
