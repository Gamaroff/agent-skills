---
id: task.374.plan
title: "Implementation Plan: QA grades every criterion the way finalise does"
type: plan
task-ref: task.374.qa-grades-every-criterion-like-finalise.md
---

# Implementation Plan: QA grades every criterion the way finalise does

> Requirements and success criteria: [task.374.qa-grades-every-criterion-like-finalise.md](task.374.qa-grades-every-criterion-like-finalise.md)

## Overview

Two new pure engines feed `qa-read-back.js`, which already decides QA's exit status. The skills change
only to write the new gate block and to cite the engines. The rules stay in finalise's prompt files,
and the engines read them there rather than copying them.

## Phase-by-Phase Implementation Guide

### Phase 1: `shared/resources/criteria-grades.js`

Pure module, with no `process.exit`. It follows `criteria-section.js`'s shape.

```js
"use strict";
const CRITERION_KINDS = Object.freeze([
  "behaviour", "no-unit-tests", "documentation", "measured", "process", "ci-state", "re-run",
]);
const STATUSES = Object.freeze(["PASS", "FAIL", "UNVERIFIED", "DEFERRED-CI"]);
// Flags a criterion over a set, or a parity of two modes. It asks for members or a set_reason; it never grades.
const SET_SIGNAL = /\b(every|each|all|any)\b|\bagrees?\b|\bparity\b/i; // final form fixed by the Phase 1 measurement
const CITATION = /^(.+?):(\d+)(?:-\d+)?$/;
const NA = (kind) => `NOT_APPLICABLE: ${kind}`; // finalise spells the six NOT_APPLICABLE notes; match by prefix

/**
 * @param criteria  readCriteriaEntries(body) — [{ line, continuation }]
 * @param grades    gate.criteria_grades — [{ id, kind, status, code_citation, test_citation, members, set_reason, record }]
 * @param listing   finalise-record-preflight.js check().listed — [{ index, location, state }]
 * @param resolve   (path) => number | null — line count of a tracked-or-staged file, null when absent
 * @param cycleFiles { "qa-report": relPath, gate: relPath }
 * @param gate       { decision: "PASS"|"CONCERNS"|"FAIL"|"WAIVED", openIssues: number, waived: boolean }
 * @returns string[] problems, each opening "criterion #<index>"
 */
function gradeProblems({ criteria, grades, listing = [], resolve, cycleFiles, gate }) { /* checks 1-8 */ }
module.exports = { CRITERION_KINDS, STATUSES, SET_SIGNAL, gradeProblems };
```

The checks run in this order, and each pushes a problem and continues, so one run reports every defect:

1. **Coverage.** Build `Map(id → grade)`. Flag a duplicate id, an id outside `1..criteria.length` and
   a missing index (`criterion #k has no grade in criteria_grades`).
2. **Kind and status.** `kind` must be in `CRITERION_KINDS` and `status` in `STATUSES`. `DEFERRED-CI`
   is allowed only when `kind === "ci-state"`.
3. **Citation by kind (PASS only).** For `behaviour`, both citations must match `CITATION`. For any
   other kind, `code_citation` must match and `test_citation` must start with `NOT_APPLICABLE:`.
4. **Resolve.** For every citation that matches `CITATION` (including member evidence and `record`),
   `resolve(path)` must be non-null and `line <= count`. The remedy text is "cite where it appears
   (file:line); an absent mechanism is a FAIL, not an empty cell".
5. **Set.** When `SET_SIGNAL` matches the criterion's whole text (`[line, ...continuation]` joined, as
   `criteriaTexts` in the preflight does), the grade must carry a non-empty `members` array
   or a non-empty `set_reason`. When the status is PASS, every member's `status` must be PASS. Name
   the members that are not, for example `criterion #10: 3 of 10 members not PASS: a, b, c`.
6. **Measured.** When `kind === "measured"` and the status is PASS, `code_citation` must not match
   `/\.implementation\./` or `/implementation report/i`.
7. **Records.** For a `listing` entry whose `location` is `qa-report` or `gate` and whose grade is
   PASS, `record` must resolve, and its path must be in `entry.artifacts` (committed files of that
   kind, any cycle) or equal `cycleFiles[location]` (this cycle's staged file). When
   `kind === "process"`, the same applies to every member's evidence path. Do not narrow this to
   this cycle's file. Finalise accepts any committed artifact of the kind, so a narrower check would
   halt QA on a gate that finalise passes. That is the task's own rollback trigger. Decide which
   locations apply from `entry.locations` (every place the criterion names), and skip an entry whose
   `locations` include `dod`.
8. **Verdict agreement.** When any grade is `FAIL` or `UNVERIFIED`, `gate.decision` must be `FAIL`, or
   `CONCERNS` with `gate.openIssues > 0`, or `gate.waived` (`WAIVED` with `waiver.active: true`).
   Otherwise push one problem per such criterion.
   `openIssues` counts `top_issues[]` entries whose `status` is absent or `open`.

**Test** (`shared/resources/tests/criteria-grades.test.mjs`):

- The kinds test reads `finalise-dod-ac-prompt.md`. It slices from `**Six kinds of criterion` to the
  next blank-line-then-paragraph, collects the bold bullet names (`/^- \*\*(.+?)\*\*/gm`), and maps each
  to an id with one small table, `{"\"No unit tests applicable.\"": "no-unit-tests", "A documentation
  criterion.": "documentation", …}`. It asserts `CRITERION_KINDS` equals `behaviour` followed by the
  mapped ids. It also asserts the table has exactly as many entries as the prompt has bullets, so a
  kind added to the prompt turns the test red.
- The set-flag measurement goes in the QA report as a command. It is never asserted as a number
  (obs #117).

### Phase 2: `shared/resources/internal-boundary.js`

```js
// bundle-dependency: shared/resources/finalise-dod-security-prompt.md
function readDisqualified(text) {
  // Find the line starting "**Entries disqualified from `internal`**", then the first table after it.
  // Rows: | `report-lint.js#lintReport` | `markdown-structure` | → { file: "report-lint.js", exportName: "lintReport" }
  // Zero rows → throw new Error("disqualified table not found or empty") (caller: exit 2)
}
function internalReasonProblems(reason, disqualified) {
  // 1. absent / whitespace → "internal_reason is empty"
  // 2. /^`?([^\s`#]+)#([A-Za-z_$][\w$]*)`?/ must match at the start → else "does not begin with path#export"
  // 3. basename(path) + export in disqualified → "entry is disqualified: probe it under <sink>"
}
// CLI: check --reason-file <f> [--json]  → 0 holds, 1 problems, 2 usage / table unreadable
// process.exitCode, never process.exit (bug.3)
```

The file path comes from `path.join(__dirname, "finalise-dod-security-prompt.md")`. Both qa skills
already bundle that prompt (`skills/qa-task/SKILL.md:714`, `skills/qa-story/SKILL.md:1226`), and
finalise bundles it too. Confirm with `npm run bundle:check` that every skill bundling
`internal-boundary.js` gets the prompt beside it.

### Phase 3: `shared/resources/qa-read-back.js`

- `load()` gains `criteriaGrades: require("./criteria-grades.js")`,
  `internalBoundary: require("./internal-boundary.js")` and
  `recordPreflight: require("./finalise-record-preflight.js")`. A throw here is already exit 2.
- Add `function gradeAnswerProblems(engines, doc, gateFile, report, root)` next to `answerProblems`.
  Call it after `answerProblems` at the current `:543` call site, so staging has already run.
  - `criteria = readCriteriaEntries(text)`. When it is `null`, there is nothing to grade.
  - `grades = parsed.criteria_grades`. When it is absent and `criteria.length > 0`, return the single
    problem "gate has no criteria_grades — grade every criterion (1..N) by finalise-dod-ac-prompt.md
    Step 3".
  - `listing`: call the preflight's exported helpers, `readListings(cwd, dir)` (`:209`) and
    `criteriaTexts(body)` (`:220`), then `check(criteria, listings)` (`:178`), as its `main` does.
    Do not re-derive the listings.
  - `resolve(p)`: `git ls-files --error-unmatch -- p` (reusing the module's `git()`, with its
    256 MiB `maxBuffer`), and on success count the lines of the file on disk. The staged set from
    `out.staged` counts as tracked. Pass the path as a `:(literal)` pathspec, so a `*` in a citation
    matches nothing else, and treat anything that is not a regular file as unresolved.
  - `cycleFiles`: `{ "qa-report": rel(report), gate: rel(gate) }`.
- Internal: when `sec.boundary === "internal"`, read the table once. A throw is exit 2. Push
  `internalReasonProblems(sec.internal_reason, table)`, each prefixed with the gate's basename.
- Update the success line in `report()` to name the grade check.

**Fixture migration.** Add a helper `gradesFor(criteriaLines, overrides)` to the test file. It writes
a complete PASS block: kind `documentation`, `code_citation` pointing at the fixture document's own
line, `test_citation: "NOT_APPLICABLE: documentation criterion"`, and a `set_reason` where the line is
flagged. Add it to the clean fixtures (the `:773` and `:949` documents and their tests). Rewrite `:969`
so it asserts the new halt.

### Phase 4: skills and pipeline

- **Gate schema.** In `skills/qa-task/SKILL.md`, next to `criteria_drift:` (`:1458`), add:

  ```yaml
  criteria_grades: # Step 5 — one entry per criterion, 1-based in document order (task.374)
    - id: 1
      kind: behaviour   # behaviour | no-unit-tests | documentation | measured | process | ci-state | re-run
      status: PASS      # PASS | FAIL | UNVERIFIED | DEFERRED-CI (ci-state only)
      code_citation: 'path:line'
      test_citation: 'path:line'   # or 'NOT_APPLICABLE: <kind>' for the six finalise kinds
      members: []       # required when the read-back flags a set criterion, unless set_reason is given
      set_reason: ''
      record: ''        # path:line in this cycle's QA report or gate, for a record criterion
  ```

  Add the same block to qa-story (`:2158`). In both schemas show `internal_reason` quoted
  (`internal_reason: 'path#export — why'`): unquoted, `yaml-subset.js` cuts it at the `#`.
- **Step 5 (qa-task) and qa-story's traceability outputs.** Add one paragraph: "write the grade you
  reached into `criteria_grades`; the read-back checks it by finalise's rules (`criteria-grades.js`)".
  Keep `:1097` and `:1134`, which describe how to reach a grade. The block is what makes that grade
  checkable.
- **Step 12b item 7 / item 3e.** List the grade check and the internal check.
- **`qa-record-criteria.md`.** Move `qa-task:50`'s rule into it verbatim, starting from "For each
  `listed` entry…". qa-task's args entry keeps only the token's shape and a citation. qa-story gains
  the same args entry. Cite the file as `shared/resources/qa-record-criteria.md` in each SKILL.md: it is a
  dependency, so a bare mention.
- **Step 5–6.** Copy the task preflight block (`:299-307`) into the story variant, with
  `{story-directory}` and `{story-file}`. Add the token to `:255` and `:261`, and reword `:295` and `:332`.
- **finalise.** Replace the three-clause test in Step 3c (`:1112`) with a block that writes
  `internal_reason` to `.claude/state/internal-reason.txt` and runs
  `command node .agents/skills/finalise/references/internal-boundary.js check --reason-file …`, then
  maps exit 1 to `SEC_OVERALL = FAIL`. Step 3a's `ok` row (`:639`) gains: "Pair each item the
  criterion names (each mutation, each record) with its line in the artifact; a grep for a range is
  not a pairing (obs #190)."
- **#188.** Add one paragraph to qa-task Step 4 (`:967`) and qa-story's equivalent test-review step:
  when a test or corpus file carries prose that counts or characterises its cases ("every X has two
  Y", "covers clause Z"), count the cases or name the case behind each clause. A claim with no case
  behind it is a LOW finding.

## Key Patterns and References

- `answerProblems` (`qa-read-back.js:208`) is the model: re-derive, never trust the gate's own claim,
  and treat an engine that cannot answer as a throw (exit 2).
- `RECORD_WORDS` in `finalise-record-preflight.js` and its test are the model for "one definition, held
  to the prose by a test".
- Tests that run a fenced block from a SKILL.md: copy the extraction helper in
  `qa-finalise-rules-wiring.test.mjs` (`block(skill, marker, …)`).
- Temp directories: use `mkdtempSync` with removal in `t.after` or `after`. New prefixes are checked
  by `scripts/test-tmpdir.mjs`.

## Testing Approach

- Unit: `criteria-grades.test.mjs` and `internal-boundary.test.mjs` call the functions directly, and
  `resolve` is a stub map, so no git is needed.
- Integration: `qa-read-back.test.mjs` already builds real git fixtures. Add task and story cases to it.
- Mutations M1 to M7 are listed in the task's § 8. Run each one, record the test that went red in the
  QA report, and revert it.
- Run the suites with `npm run test:remote`, and with `CI=true` before pushing.
- `ci:fast` does not run `evals/`. Run `npm run eval:all` too: `finalise-dod-prompt-contract.test.mjs`
  and `qa-measured-figure-parity.test.mjs` pin text Phase 4 moves (task § 7 items 17 to 19).
- Run `npm run generate-catalog` after the skill edits and commit the result if it changes.
