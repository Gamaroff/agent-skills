---
id: task.389.plan
title: "Implementation Plan: QA and finalise grade measured evidence alike"
type: plan
task-ref: task.389.qa-and-finalise-grade-measured-evidence-alike.md
---

# Implementation Plan: QA and finalise grade measured evidence alike

> Requirements and success criteria: [task.389.qa-and-finalise-grade-measured-evidence-alike.md](task.389.qa-and-finalise-grade-measured-evidence-alike.md)

## Overview

Edit the sources in `shared/resources/` and `skills/finalise/SKILL.md`, then `npm run bundle`. Never edit a `references/` copy. Line numbers are at `40207b9c7`; search for the quoted text if they moved.

Inside `shared/resources/`, cite a sibling by bare filename. A `shared/resources/<file>` literal there is a bundling instruction.

## Phase 1: Named-item rule

`finalise-dod-ac-prompt.md`, Step 3, after rule 7 (**Amendment rule**, :66). Suggested text:

```markdown
8. **Named-item rule**: a criterion that says what its record must hold (a figure for each run, a load reading beside each, a definition, a command, a named verdict) is met only when the cited lines hold each of those items. List the items from the criterion's own text, read the lines, and check them one by one. An item no cited line holds is a `FAIL` that names it. A citation that resolves proves the record exists, not that it holds what was asked.
```

In the measured bullet (:82), after "**Read that line.**", add: `Apply the named-item rule (rule 8) to it.` Do not add a new top-level bullet in the kinds section: `shared/resources/tests/finalise-dod-ac-kinds.test.mjs` counts them.

`qa-record-criteria.md`, in the second paragraph: before writing PASS on a listed entry, check its cited lines by rule 8 of `finalise-dod-ac-prompt.md` Step 3. Cite, do not restate.

Test, in `qa-finalise-rules-wiring.test.mjs`, shaped like "the quantifier rule has one home" (:278): `git grep -l -F` a distinctive phrase of rule 8 over `shared/resources/*.md` and `skills/*/SKILL.md` gives the AC prompt only; `qa-record-criteria.md` matches `/rule 8 of\s+`finalise-dod-ac-prompt\.md`/`.

## Phase 2: Red-first route

Process bullet, after the `code_citation` line (:89):

```markdown
  - On a red-first criterion ("each new test was red before its change"), each new test is a member and its evidence is its row in the QA report's red-first table. A row meets its member when `mutation-proving.md` § "Red-first evidence for every new test" accepts it, which includes a `green` row with a `covered` proof and a `subject absent` row. Do not fail such a row for not having been red.
```

The AC agent is read-only and reads the rows; it does not run `red-first.js`. If it needs the section, `finalise` already bundles the file at `.agents/skills/finalise/references/mutation-proving.md`; `review-task` and `review-story` bundle the prompt without it, and only `finalise` dispatches it.

Test: the bullet cites the heading, and `mutation-proving.md` has `## Red-first evidence for every new test`.

## Phase 3: `confirm`

```
finalise-record-preflight.js confirm --doc <file> --pairings <json> [--cwd <dir>] [--json]
pairings: [{ "index": 11, "item": "uptime beside run 3", "file": "docs/tasks/…/task.N.qa.2.….md", "line": 70 }]
```

Reuse `criteriaTexts`, `readListings`, `classify` and `LOCATIONS`. Keep the check pure (arguments plus a file reader), as `classify` is. Add `confirmed` and `unpaired` to `REASONS`. `main()` rejects anything but `check` today (:262), and needs the `--pairings` argument.

Which entries need a pairing: a listed entry whose `locations` holds `qa-report` or `gate` and not `dod` (the same exemption `recorded()` in `criteria-grades.js` makes). `state` is not tested here: at QA time the report is not committed yet, and `/finalise` runs `check` first, whose rows already force the commit.

| Refusal (row reason) | `check` state the input can be in | Recovery |
| :-- | :-- | :-- |
| no pairing for a required entry | any | pair it, or write the record first |
| empty `item`, or `line` blank or not a positive integer | any | fill the line; no line means the item is absent: write it |
| `file` not a tracked or changed file of the work item matching a named location | `location-absent` | write the record into the named artifact |
| `file` is the implementation report | `implementation-report-only` | move the record to the QA report |
| `line` past the end, or the line is blank | `ok` | correct the line |
| `index` not a listed criterion | any | correct the index |

Each recovery changes the record or the pairing file, so none loops back to the same answer. Exit: `confirmed` 0, `unpaired` 1, unreadable input `scan-broken` 1, bad arguments 2.

Output, one row per pairing, then one per required entry with none:

```
#11  uptime beside run 3  docs/tasks/…/task.N.qa.2.….md:70  | - run 3: 1249 ms, uptime load 1.83 …
#11  uptime beside run 4  UNPAIRED (no line)
```

Cut the echoed line at 160 characters.

`skills/finalise/SKILL.md` Step 3a:

- `ok` row (:639): replace the grep sentence with: write one pairing per named item with the file tool to `.claude/state/finalise-record-pairings-${STEM}-${DOD_N}.json`, then run `confirm`; `unpaired` means write the record, commit, and run it again.
- Add a fenced block after the table, with its inputs substituted and the placeholder guard the other Step 3a blocks use. It appends the output under `## Step 1` of the running summary.
- Keep exactly one fence containing `finalise-record-preflight.js check` (a test counts it).

`qa-record-criteria.md`: after writing the record, run `confirm` from the running skill's own `references/`, and put its output in the QA report. An `unpaired` criterion is not a PASS. `qa-task` and `qa-story` already bundle the engine, so no `SKILL.md` change is needed.

## Phase 4: `measured` reason

`finalise-rerun-scope.js`:

- add `"measured"` to `CRITERION_REASONS` (:85);
- `require("./finalise-record-preflight.js").NUMERIC_BOUND`;
- pass the document's repo-relative path into `scope()` (`main` has `opts.doc` and `cwd`; make it relative as the preflight's `docRel` is);
- after the `rerun-at-head` block and before `if (p.status !== "PASS")`:

```js
const cited = String(p.test_citation);
const measured =
  /^NOT_APPLICABLE: measured criterion\b/.test(cited) ||
  (/^NOT_APPLICABLE\b/.test(cited) && NUMERIC_BOUND.test(c.text));
// No document path: every change counts, so the doubt re-judges.
if (measured && [...changed].some((f) => !dir || !f.startsWith(`${dir}/`))) {
  rejudge.push({ id: c.id, reason: "measured" });
  continue;
}
```

`changed` already holds the diff since `prior.head` plus uncommitted tracked files. `merge` needs no change: an unanswered `measured` entry becomes `FAIL` by the existing last branch. The record schema is unchanged.

The count in the task comes from:

```bash
git ls-files '*.ac.json'
# for each file: count criteria, and those whose test_citation starts "NOT_APPLICABLE: measured criterion"
```

Tests: line 375 becomes `measured`. The "every documented reason is reached" test (:2677) fails until a case produces the new reason.

`skills/finalise/SKILL.md` :727–:729: add "every measured criterion when a file outside the work item's directory changed (`measured`)".

**The head rule** (owner decision, 2026-12-29). In `finalise-dod-ac-prompt.md`, split the sub-bullet that opens "A wall-clock bound decays with every later commit and every change in machine load" into two:

1. "A measured figure decays with every later commit": the figure is taken on the PR's head commit, or on an earlier commit M that `finalise-delta.js docs-only` answers `tree-equivalent` for. Keep the command, the `note` wording and the `re-measure` FAIL as they are, for every measured bound.
2. The wall-clock additions: `uptime` beside `time`, and the median of at least five runs.

`qa-task` and `qa-story` apply the measured rule whole, so they need no edit. The wording test goes in `qa-finalise-rules-wiring.test.mjs`.

## Testing Approach

`node --test <file>` for one file; `npm run test:remote` for the suite. Temp repositories use the suites' existing `mkRepo`/`cleanup` helpers.
