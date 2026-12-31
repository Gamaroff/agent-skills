---
id: task.388.plan
title: "Implementation Plan: The QA loop finds stale promises early"
type: plan
task-ref: task.388.qa-loop-finds-stale-promises-early.md
---

# Implementation Plan: The QA loop finds stale promises early

> Requirements and success criteria: [task.388.qa-loop-finds-stale-promises-early.md](task.388.qa-loop-finds-stale-promises-early.md)

## Overview

Edit sources under `shared/resources/` and `skills/*/SKILL.md`, then `npm run bundle`. One commit per phase. Confirm task.381 is merged, then re-grep every anchor below: it moves lines in the loop doc.

## Phase-by-Phase Implementation Guide

### Phase 1: Amendments record

**`shared/resources/amendments-needed.js`** (new). Pure reader plus CLI, in the style of `criteria-drift.js`.

- `node amendments-needed.js --doc <path> --json`
- Section: the `## Amendments Needed` heading to the next `## ` heading, outside code fences.
- Entry: `- AM-{n} | {where} | says: "…" | proposed: "…" | approval: pending` or `approval: approved by <name>`. One line each, split on ` | `. Any other non-blank line in the section is `unreadable`.
- Reasons: `ok` (`pending: [...]`), `none` (no section), `unreadable` (exit 1). Usage is exit 2.

**`skills/qa-fix/SKILL.md`**

- `:570` (`An approved narrowing is applied…`): widen the trigger to "any fix that narrows a claim or adds an exception to a behaviour". Keep the `git grep -n -F` command, `Narrowed claim:`, `not edited — outside Step 5` and `obs #216`: `tests/qa-fix-contract.test.js:71-99` asserts them. Edits to the Expected outcome and § Scope still need approval.
- `:747` (`Before leaving Step 3`): when the exception is required to fix the finding, do not revert; write an entry with the proposed wording.
- `:1110` Step 5 authorised list: add `## Amendments Needed` (create before `## Change Log`; append only). Keep the sentence `:1136` that forbids an amendment inside an evidence note.
- Fix summary: one line naming who must approve and how many entries are pending.

**Gate side.** State the rule in `shared/resources/qa-re-review-scope.md`: a pending entry is a MEDIUM `top_issues[]` entry, `suggested_owner: po`; an entry whose `where` is `criterion N` grades N `FAIL` in `criteria_grades`. In `qa-task` (`### Step 5: Verify Success Criteria`, near `:1150`) and `qa-story` (near its `criteria-drift.js` block, `:1690`) add only the command and a pointer. The command in each `SKILL.md` is what bundles the script. `unreadable` halts, as a failed `criteria-drift.js` does.

### Phase 2: Early conformance pass

**Loop doc**, between the budget test and `### 5b. Run QA Fix (shared)`:

- Conditions, all of them: cycle is 1; this is a 5a entry; the route resolved to 5b; `pr-review-current.js --dir` reports `none`.
- Run the invocation in `#### Invoke the review` by reference. Do not paste a third copy: `pr-review-loop-parity.test.mjs:1488-1505` pins its two forms.
- Do not call `set-qa-phase.sh 5c`; do not write the `**PR Review**` row (resume reads that row, `develop-pipeline-resume-contract.md:557-599`). Log `early conformance pass: {report}` in the Decisions Log.
- Pass `Skill(qa-fix, args="gate={gate} pr_review={report}")`.
- Add the report to the cycle's gate commit (`#### Where the gate and QA report get committed`).
- Check `finalise-preconditions.js:584-596`, which accepts any `.pr-review.*.md` as review evidence, against a run that halts before 5c.

**Conformance prompt**, under `A. COVERAGE`: "Read the whole work item once, frontmatter `description` included. A sentence that promises more than the diff does is a coverage finding: one per line, `ref` as `{work item path}:{line}`."

### Phase 3: Owner arm at 5c

**`open-coverage.js`**: with `--work-item <doc>`, print a second line `OWNER_ONLY_COVERAGE=<n>|unreadable`. Without the flag the output is unchanged. For each open coverage entry take `fix_path` if present, else `ref`. Count it when:

- it is exactly `title` or `description`; or
- it is `path:line`, the path's basename is the work item's, and that line does not match `^\s*- \[[ xX]\]`.

A line past the end of the file is `unreadable`. A criterion id and any other path are not counted.

**Loop doc, verdict branching** (`:1691` and `:1695`): after `OPEN_COVERAGE > 0`, if `OWNER_ONLY_COVERAGE` equals it and `N < QA_MAX_CYCLES`, write one amendment entry per finding (the orchestrator writes them), commit, and take task.381's owner-decision halt: its `**Action**` value, `halt_reason: owner-decision`, and its Phase 0b re-entry. At `N == QA_MAX_CYCLES` keep *Loop limit via review*. Keep the CONCERNS cell's three asserted phrases and append "unless every one is owner-only (below)".

### Phase 4: Closed set

Below the Step 2.6 move table: "When the narrowed promise describes what code matches or accepts, it is narrowed only to what something executes. Name the positive test samples, or the enumerated list the code is built from. A prose list of families is not a narrowing: keep the finding open." Extend the shape at `:712-715`:

```
Narrowing residue: {subject} ({trigger})
Move: … — {one sentence why}
Closed set: {test file and sample names | list and its file} | not a matching promise
```

`tests/qa-fix-structural-move.test.js:96-130` holds the six moves and the shape; add one assertion for the new line.

### Phase 5: DoD gaps

**`finalise` Step 8.1**: for every `DOC_KIND`, each gap is `- [ ] {gap} (file: `a`, `b`)` or `(file: none)` under `## Step 5: Acceptance Decision` `**Outcome:**`. Today only bug mode states the `- [ ]` form (`:124`, `:3509-3513`). Leave `dod-gap-count.sh` alone: it reads the body section, not the DoD file.

**`repeat-subject.mjs`**:

- `--dod <file>` reads the suffixes of the `- [ ]` lines under Step 5.
- Halt mode: `--dod <file> --previous <gate>` repeated, no `--current`: subjects are DoD files that any listed gate named. No fix-commit condition.
- Gate mode with `--dod`: DoD files join the previous gate's names; the other two conditions stay.
- Output adds `"unnamed": N` for gap lines with no suffix. Keep exit codes; a missing Step 5 section is exit 1, never an empty list.
- Keep task.381's `--severity` as it left it.

**Step 7 doc** (`## If DoD Gaps Are Found`): run halt mode over every `*.gate.*.yml` of the work item. When `subjects` is non-empty, add to the HALT message: "A gate already named {file}. Before widening it, choose: narrow the contract, or scope the claim (qa-fix Step 2.6)." When the script fails, say it could not look.

### Phase 6

Run `npm run bundle`, `npm run bundle:check`, the four `npm run validate -- skills/<skill>/` commands and `npm run test:remote`. Sweep: `git grep -n "not edited — outside Step 5\|open coverage finding\|repeat-subject" -- ':!docs/tasks'`.

## Key Patterns and References

- Reader contract: separate `none` from `unreadable`, as `open-coverage.js` and `repeat-subject.mjs` do.
- Inside `shared/resources/`, cite a sibling by bare filename.
- Fenced blocks must parse in both bash and zsh.

## Testing Approach

Fixtures are copies of the real records: `docs/tasks/task.387.docs-only-ci-check-time-limit/task.387.gate.2.*.yml` and the gap line of its `dod.2` with the suffix added; a task.375-shaped pr-review report pointing at prose lines. Temp directories are removed in `t.after`.
