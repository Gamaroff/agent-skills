---
id: task.378.plan
title: "Implementation Plan: QA records and reviewer hygiene"
type: plan
task-ref: task.378.qa-records-and-reviewer-hygiene.md
---

# Implementation Plan: QA records and reviewer hygiene

> Requirements and success criteria: [task.378.qa-records-and-reviewer-hygiene.md](task.378.qa-records-and-reviewer-hygiene.md)

## Overview

Six prose rules, each placed where the work happens. One of them is held by extending an existing population test, and the other five by one new placement test. Edit `shared/resources/` sources only, then run `npm run bundle`. Line numbers are from `develop` at `7a6a97d2b`, each paired with the text it points at.

## Phase-by-Phase Implementation Guide

### Phase 1: Reviewer write boundary (obs #229)

**Files to modify:**

- `shared/resources/code-review-prompt.md` — insert after the `mktemp -d` bullet that ends *"the scratch directory is the only place you write."* (`:107`), before the process-rule bullet (`:108`).
- `shared/resources/qa-docs-only-review-prompt.md` — insert after `:67` *(`write nothing outside it (not <WORKING_DIR>, not beside <DIFF_FILE>).`)*.
- `shared/resources/pr-conformance-prompt.md` — append three bullets to `## Discipline (mandatory)` (`:107`): the scope bullet, the deletion bullet and the process bullet, worded as in `qa-docs-only-review-prompt.md:66-71`. The scope bullet must start `- If you EXECUTE anything`, because that phrase is the population key (`tests/explore-prompts-no-write.test.js:296`).

**The deletion bullet** (the same text in all three, kept at two-space continuation indent so the mutation's line walk at `:347` takes the whole bullet):

```markdown
- Remove only what you created: delete the scratch directory by the exact path `mktemp -d`
  printed, held in a variable (`rm -rf -- "$scratch"`). Never give `rm` a glob, a `$(dirname …)`
  or any path you did not create: other sessions keep their files beside yours.
```

**Test changes** in `tests/explore-prompts-no-write.test.js`. Copy the process-rule block at `:296-380` and change only what differs:

```js
const DELETION_RULE = [
  "Remove only what you created",
  "Never give `rm` a glob",
];
function carriesDeletionRule(text) {
  const flat = text.replace(/\s+/g, " ");
  return DELETION_RULE.every((p) => flat.includes(p));
}
function deletionRuleProblem(text) {
  return text.includes(EXECUTES) && !carriesDeletionRule(text);
}
```

- Population test: assert `executingPrompts().length >= 3`. Raise the existing process-rule test's floor to 3 as well, since `pr-conformance-prompt.md` joins both.
- Mutation test: find the line containing `Remove only what you created` and cut it together with its two-space continuation lines. Assert that `EXECUTES` survives the cut and that `deletionRuleProblem(cut)` is true.
- Control test: a made-up prompt that grants execution and cleans up with `rm -rf "$(dirname "$x")"/tmp.*` is red. The same prompt plus the bullet is green. `"# Reader\n\nRead the diff. Run nothing."` is green.
- Export `deletionRuleProblem` beside `processRuleProblem` (`:380`).
- Update the file's header comment, which says "two today" (`:291`).

### Phase 2: Forbidden-content scan records (obs #217)

**Files to modify:**

- `skills/qa-task/SKILL.md` — a paragraph under `### Step 11: Write QA Report` (`:1505`), before `**QA Report Structure:**`.
- `skills/qa-story/SKILL.md` — the same paragraph after `**QA Report Location and Naming:**` (`:1766`).

**Paragraph** (key phrase for the test: `forbidden-content scan`):

```markdown
**A forbidden-content scan's record holds counts, never the content.** When a criterion forbids
content in the diff (a consumer name, a secret, a banned phrase), record the scan's calibration as
counts ("caught 3 of 4 planted samples") and say where the samples live (a gitignored scratch file,
or the test's own fixture). Never quote a sample in the report: the report is part of the diff the
scan checks. Before committing the report, run the same scan over it and record that run's count.
```

### Phase 3: Waiver claims are run (obs #225)

**Files to modify:**

- `shared/resources/develop-pipeline-resume-contract.md` — in step 3b (`:719`), before the `accept-qa-residual.sh` code block (`:725`).
- `skills/qa-gate/SKILL.md` — one sentence after the `### Schema with Waiver` example (`:124`), and one question added to `**Waiver Decisions**` (`:421`).
- `skills/qa-task/SKILL.md` and `skills/qa-story/SKILL.md` — one sentence where a finding's text is written. At implementation, find the gate `top_issues` `finding:` guidance with `grep -n 'finding:' skills/qa-task/SKILL.md`, and place the sentence in the section that tells QA how to word a finding.

**Text** (key phrase: `mitigating behaviour`):

```markdown
**A mitigating claim is run before it is written.** When a waiver's reason, or a finding, asserts
that some other path already prevents the defect ("the ci path already refuses this shape"), run
that path once on an input varied from the finding's own example (add a second key, change the
position, drop the comment) before writing the claim. Put the command in the reason, and its output
in the QA report. A claim nobody ran closes the question without answering it (obs #225).
```

No change to `accept-qa-residual.js`: `--reason` is free text, and `accept-qa-residual.sh:60` refuses only an empty value.

### Phase 4: Invisible characters (obs #232)

**Files to modify:**

- `shared/resources/file-write-rules.md` — a new `### Invisible characters` after `### Fresh-body post` (`:44`). Content:

```markdown
### Invisible characters

The edit and write tools read their string parameters as JSON. A backslash-u escape with four hex
digits is decoded, and the file gets the raw character. Measured with `od -c` (task 378): U+200B
landed as `342 200 213`. The braced code-point form is left alone. Which spelling to use depends on
the file:

| File type | Spelling | Why |
| --- | --- | --- |
| JS string literal | braced code point, e.g. `"x\u{200B}y"` | valid JS, kept by the tool |
| JS regex | braced form **with the `u` or `v` flag** | without `u`, `\u{200B}` is not that character |
| JSON, YAML, shell | build it at runtime (`String.fromCodePoint(0x200B)`), or write it and run the byte check | JSON rejects the braced form |

**The byte check.** When the subject is a character you cannot see, check the bytes, not the
rendered text: `grep -cP '[\x{200B}-\x{200F}\x{2028}-\x{202E}\x{2060}-\x{2064}\x{FEFF}]' <file>`
expects 0, a `grep -cF` for the escape you meant expects 1 or more, and one `od -c` line confirms it.
```

- `skills/develop/SKILL.md` — one sentence after the `:659-666` paragraph, citing `references/file-write-rules.md#invisible-characters`.
- `skills/qa-fix/SKILL.md` — one sentence in Step 3 (`:680`), after the *"Change files with the file-edit tool"* paragraph (`:682-684`), citing the same anchor.
- `skills/qa-task/SKILL.md` Step 3c (`:907`) and `skills/qa-story/SKILL.md` § Mutation-Proof Spot Check (`:456`) — one line: for a test whose subject is an invisible character, run the byte check on the test file and record it.

Write the table's spellings with the Edit tool, then run the byte check on `file-write-rules.md` itself, since this task's own edit is the hazard it describes. The `grep -cP` character class must be written as an ASCII escape (`\x{…}`), never as the characters themselves.

### Phase 5: Per-test mutation records and fail-closed mutants (obs #233, remainder)

**Files to modify:**

- `skills/develop/SKILL.md:659` — extend the paragraph:

```markdown
Record one proof per new `test()`, in the grammar of `references/mutation-proving.md` § Recording
it: what you reverted → the title of the test that went red → the outcome. Record it in the work
item's testing-results section, not only in a commit message. A record that names the revert but not
the red test cannot be checked against "every new test", and `/finalise` fails it (obs #233).
```

- Both checklists, `:704` (story) and `:804` (task), get one item: `- [ ] Every new test has a recorded proof naming the test that went red (fail-closed controls with a permissive mutant)`.
- `shared/resources/mutation-proving.md` — a subsection after `## Recording it` (`:684`) and before `## Do not claim it unless you did it`:

```markdown
### A fail-closed control needs a permissive mutant

A test that asserts a refusal, an `unresolved` or any other closed outcome stays green when the
feature is disabled, because disabled code also refuses. Prove it with a mutant that makes the guard
**permissive** (return the open outcome, accept the input) and record that mutant. "Arm disabled"
is not a proof for a fail-closed control.
```

### Phase 6: Stub evidence (obs #250)

**Files to modify:**

- `shared/resources/mutation-proving.md` — a paragraph after shape 2 (`:446-451`, ending *"A stub that ignores its input cannot witness a change to the input."*). It states its difference from shape 2:

```markdown
**A stub is a claim about the real tool.** Shape 2 is a stub that sees nothing, and a mutation
finds it. A stub that behaves unlike the real program survives every mutation, because the mutant
and the original run against the same wrong stub. For each stub behaviour an assertion depends on,
name the evidence: the tool's source file, or one recorded run of the real tool. Check signal
handling, side effects on local state, what a lookup reads, and which implementation CI installs
(GNU or uutils) first. List a behaviour with no evidence as an assumption in the cycle-1 QA report
(obs #250).
```

- Citations: `skills/develop/SKILL.md:659` paragraph, `skills/qa-task/SKILL.md` Step 3c, `skills/qa-story/SKILL.md` § Mutation-Proof Spot Check. Each is one sentence that points at the paragraph and says to list the assumptions in cycle 1.

The paragraph is not a numbered shape, so "The eight shapes vacuity takes" stays eight. Keep it outside the numbered list, or check whether a test counts the shapes: `git grep -n 'eight shapes' -- '*.test.*'`.

### Phase 7: Guard tests, bundle, CHANGELOG, validation

`tests/qa-records-hygiene.test.js`: one `test()` per rule. Each one slices its section and asserts that the key phrase is inside it.

| Rule | File | Section (start → next same-level heading) | Key |
| --- | --- | --- | --- |
| scan records | `skills/qa-task/SKILL.md` | `### Step 11: Write QA Report` | `forbidden-content scan` |
| scan records | `skills/qa-story/SKILL.md` | the section containing `**QA Report Location and Naming:**` | `forbidden-content scan` |
| waiver claim | `shared/resources/develop-pipeline-resume-contract.md` | step `3b.` to step `4.` | `mitigating` |
| waiver claim | `skills/qa-gate/SKILL.md` | `### Schema with Waiver` | `mitigating` |
| invisible chars | `shared/resources/file-write-rules.md` | `### Invisible characters` | `u{200B}` and `grep -cP` |
| invisible chars | `skills/develop/SKILL.md`, `skills/qa-fix/SKILL.md` | whole file | `file-write-rules.md#invisible-characters` |
| per-test record | `skills/develop/SKILL.md` | both completion checklists | `test that went red` |
| fail-closed | `shared/resources/mutation-proving.md` | `### A fail-closed control needs a permissive mutant` | `permissive` |
| stub evidence | `shared/resources/mutation-proving.md` | `## The eight shapes vacuity takes` | `A stub is a claim about the real tool` |

- Before fixing each key, grep it with `git grep -n -i '<key>' -- ':!docs'`. A key that hits another rule needs a compound pattern instead (obs #135).
- Mutation per test: delete the statement, or move it to the neighbouring section, in an in-memory copy. Assert that only that test's predicate turns false. This uses the same in-memory pattern as `explore-prompts-no-write.test.js:340`, so the working tree is never touched.
- Then:
  1. `npm run bundle`, then `npm run bundle:check`.
  2. CHANGELOG `[Unreleased]` entry citing task 378.
  3. `npm run validate -- skills/{develop,qa-fix,qa-task,qa-story,qa-gate}/`.
  4. `npm run test:remote`.

## Key Patterns and References

- `f69373a13` — the process-rule commit. The same three-test shape (population with a floor, an in-memory mutation, a control) and the same set of bundled copies.
- `tests/explore-prompts-no-write.test.js:296-380` — the code to copy for Phase 1.
- Edit `shared/resources/` sources only. Bundled `references/` copies are regenerated (memory: a fix made only in `references/` is reverted by the next bundle).
- Within `shared/resources/`, cite a sibling by bare filename, never by the `shared/resources/<file>` literal (CLAUDE.md § Shared Resources).
- Do not write a consumer identifier anywhere in this task's files, the QA report included. Refer to "the `CONSUMER_NAMES` patterns".

## Testing Approach

- Unit: the two test files above. Run each with `command node --test <file>` while developing.
- Mutation-prove each new test in memory and record `reverted → test title → covered` in the QA report.
- Byte check (Phase 4) on every file the branch changes. Record the counts.
- Control case per the task's Testing Strategy, recorded in the QA report.
