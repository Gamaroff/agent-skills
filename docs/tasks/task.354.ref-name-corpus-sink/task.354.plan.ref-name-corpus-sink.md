---
id: task.354.plan
title: "Implementation Plan: A git-ref-name sink in the security-input corpus"
type: plan
task-ref: task.354.ref-name-corpus-sink.md
---

# Implementation Plan: A git-ref-name sink in the security-input corpus

> Requirements and success criteria: [task.354.ref-name-corpus-sink.md](task.354.ref-name-corpus-sink.md)

## Overview

Copy task 329's shape: add the sink and its cases, declare a floor, name the sink in every enumeration, then prove
it against the guard it was written for, line by line. The new work is the case table (measured, in the task's § 3)
and one control that task 329 did not need: a guard that copies git's own rules, which a ref sink must catch.

## Phase-by-Phase Implementation Guide

### Phase 1: The sink and its cases

**Files to modify:**
- `shared/resources/security-input-corpus.mjs`

**Exact changes:**

1. `SINKS` (`:29`): add `"git-ref-name"` directly after `"git-name"` (`:34`).
2. After `GIT_NAME` (`:677` onward), add the table. One case per row of the task's § 3 table, in the same field
   shape `GIT_NAME` uses:

   ```javascript
   const GIT_REF_NAME = sinkCases("git-ref-name", [
     {
       id: "forced-refspec",
       direction: "hostile",
       input: "+develop",
       why: "git accepts `+develop` as a branch name (`git check-ref-format --branch` exits 0), but as a `git fetch` argument a leading `+` is the force marker of a refspec. A guard written from git's ref-name rules admits it.",
       correct: "Refuse: the character set must exclude `+`, whatever git's own rules say.",
     },
     // … one entry per row: leading-dash-short, leading-dash-long, refspec-colon, reflog-previous,
     // dot-dot, lock-suffix, lock-component, whitespace, double-slash, leading-slash,
     // trailing-slash, trailing-dot, dot-component, revision-operator, glob, control-char
     // legitimate: develop, feature/task.344.x, epic/1.2.x, hotfix/v0.73.1, bugfix/task.67.bug.3
   ]);
   ```

   `control-char` needs a literal U+0001 in `input`. Write it as `"a\u0001b"` and check that the document renderer
   already shows it (`CONTROL` at `:1336-1343` maps `\u0001` to `␁`).
3. **Witness each `why`.** For every case whose `why` claims what a command does, run the command in a scratch clone
   (`git init` + a remote, as task 344's QA did for `refspec-colon`), and paste command and output into the QA report.
   Where the effect cannot be shown, rewrite the `why` as the rule it enforces ("refuse: range syntax"), never as an
   effect. Do not add a `why` that says a command "overwrites" or "executes" something unless a run showed it.
4. `CORPUS` (`:1282`): add `"git-ref-name": GIT_REF_NAME` after `:1287`.
5. The description map (`:1386` area): add the paragraph from the task's § 3 › Target Architecture, and add to
   `git-name`'s paragraph one clause: a classifier of **ref names passed to git** belongs in `git-ref-name`.

### Phase 2: Floors, document and prompts

**Files to modify:**
- `shared/resources/tests/security-input-corpus.test.mjs`
- `shared/resources/security-input-corpus.md`
- `shared/resources/security-review-prompt.md`
- `shared/resources/finalise-dod-security-prompt.md`
- `shared/resources/probe-boundary-rule.md`

**Exact changes:**

1. `FLOORS` (`:56`): `"git-ref-name": { hostile: <shipped>, legitimate: <shipped> },` with the counts of the table
   you wrote (17 and 5 as the task is drafted). A floor equal to what ships is the rule in the file's header.
2. Beside the test at `:230`, add the same kind of pin for `git-name`: its ids and directions, read from the corpus
   before the change, asserted as a literal list, so a case moved between the two sinks is red.
3. The document: run the command the parity test's failure message prints
   (`command node --input-type=module -e 'import("./shared/resources/security-input-corpus.mjs").then((m) => process.stdout.write(m.renderCorpusTables()))'`
   is its shape; copy the exact text from the message), and replace the document's generated tables with its output.
   Add the `### \`git-ref-name\`` section in sink order (after `git-name`, which is at `:259`), with the heading
   structure the test expects: `#### Hostile — must not be accepted` and `#### Legitimate — must still be accepted`.
4. The "not closed" line (`:429`): replace "The eight sinks are a judgement and a ninth will be wanted." with a
   sentence that names no count, for example "The sinks are a judgement and another will be wanted." Adding one is a
   new key, its cases and a row in the test's floor table.
5. `security-review-prompt.md`: the list at `:79`, the choice table row at `:88` (`a value passed to git as a ref name
   (fetch, checkout, a PR base)` | `git-ref-name`) and the rule at `:93`: "A name passed to a filesystem call is
   `path`; a name only compared against patterns is `git-name`; a name passed to git as a ref is `git-ref-name`."
6. `finalise-dod-security-prompt.md`: the entry-to-sink table at `:97` gets
   `shared/resources/pipeline-answers.js#isRefName | git-ref-name`; the `Sinks:` list at `:160` gets the sink; read
   `:166` and keep its sentence true.
7. `probe-boundary-rule.md:208`: add what `git-ref-name` models, beside `git-name`.

### Phase 3: Proof that the sink bites

**Files to modify:**
- `shared/resources/tests/security-probe.test.mjs`

**Exact changes:**

Place a block after task 329's (`:4660-4830`) and copy its structure, not its content.

1. Constants, mirroring `GIT_NAME_ENTRY`:

   ```javascript
   const REF_NAME_ENTRY = "shared/resources/pipeline-answers.js#isRefName";
   ```

2. `IS_REF_NAME_LINES`: the source lines of `isRefName`'s refusals, verbatim, each in an array of one spelling. The
   function is at `pipeline-answers.js:133`. Its refusals are the type/empty/length check, the character-set test, the
   leading `-` or `/` test, the trailing `/`, `.` or `.lock` test, the `..` or `//` test and the per-component test.
   Reuse `isDocsAnchor`'s shape: each line must occur exactly once or the test fails and says the function was
   rewritten.
3. Test 1: `runProbeSpec({ sink: "git-ref-name", entry: REF_NAME_ENTRY })` gives `verdict === "engages"`, `executed`
   equal to the case count, and empty `reproduced`, `overblocked` and `declined`. No `args` are needed:
   `isRefName(value)` takes one argument.
4. **Measure the mutation table; do not write it from reading.** For each refusal alone, and for the pairs the
   cases need (a case refused by two lines reproduces only when both are removed), write a scratch copy of
   `pipeline-answers.js` with the line removed, run the probe, and record which ids reproduced. Put the measured
   result in `REF_NAME_MUTATIONS` as `{ removed: [...], reproduces: [...] }`, the shape of `GIT_NAME_MUTATIONS`.
   The character-set test will reproduce many cases at once, and `-m`/`/lead`-style cases will need the prefix test
   removed too. Keep the measurement script out of the repository: it is a one-off.
5. Test 2: every hostile id is in the union of `reproduces`.
6. Test 3: for each row, build the mutant, run the probe, and assert `reproduced` equals the row's ids and `overblocked`
   is empty. Copy the scratch-copy handling of `:4758-4800`: `mkdtempSync(join(tmpdir(), "probe-refname-"))`, copy the
   one file `isRefName` lives in (`pipeline-answers.js` has no local `require`, so nothing else is needed), and
   `rmSync(root, { recursive: true, force: true })` in a `finally`.
7. Controls:
   - **A, git's rules only.** A predicate that calls `git check-ref-format --branch <name>` and returns whether it
     exited 0. **It must run in a repository that has a previous checkout**: `@{-1}` exits 128 in a fresh
     repository and outside one (review ran it), so run from the test's working directory it would not reproduce
     `reflog-previous` on a fresh CI clone. Create a scratch repository once (`mkdtempSync(join(tmpdir(),
     "probe-refname-git-"))`, `git init`, one empty commit with `-c user.name=… -c user.email=…`, then
     `git checkout -b other` and `git checkout -`), pass it as the predicate's `cwd`, and remove it in a `finally`
     or `t.after`. Put the predicate in a small committed fixture module beside the test (look for an existing
     fixtures directory with `git ls-files 'shared/resources/tests/fixtures'` first; reuse its convention; name it
     without `.test.` so the runner glob does not take it for a test), and probe it with the same sink. Assert `verdict === "present-but-inert"` and that `reproduced`
     includes `git-ref-name.forced-refspec` and `git-ref-name.reflog-previous`. The control calls git, so skip with
     a stated reason when `git` is not on `PATH` (never skip silently).
   - **B, accept-all.** `() => true` through the same sink answers `absent` (`computeVerdict`: reproduced, none
     rejected). A fixture the same way.

   Both verdicts are branches `computeVerdict` already has (`security-probe.mjs:1738-1760`), so neither needs an engine
   change. Run the controls before writing the assertions, and write the verdict you saw.

### Phase 4: CHANGELOG, bundles and the recorded probe

**Files to modify:**
- `CHANGELOG.md`
- generated copies

**Exact changes:**

1. `[Unreleased]` › `### Added`: one entry, citing `(task 354)`: the new sink, what it models, that `isRefName` is the
   guard it was proved against, and that `git-name` is unchanged. Read task 329's CHANGELOG entry for the shape.
2. From the repository root:

   ```bash
   npm run bundle
   npm run bundle:check
   command node --test shared/resources/tests/changelog-cites.test.mjs
   ```

   Then `npm run validate -- skills/<skill>/` for each skill whose `references/` changed.
3. Run the real-world command from the task's § 8 and commit its record beside the QA report.
4. Gate on the LAN server: `npm run test:remote -- --run ci` and, before pushing, `CI=true`.

## Key Patterns and References

- Precedent and shape: task 329, `shared/resources/tests/security-probe.test.mjs:4660-4830`.
- Verdict rules: `computeVerdict`, `shared/resources/security-probe.mjs:1738-1760`.
- Document parity: the failure message of the test in `security-input-corpus.test.mjs` names the regenerate command.
- Do not edit `skills/*/references/` by hand: `npm run bundle` reverts it.

## Testing Approach

1. `command node --test shared/resources/tests/security-input-corpus.test.mjs shared/resources/tests/security-probe.test.mjs`
2. Mutations M1-M5 from the task's § 8, each reverted after its red is seen; record the test names in the QA report.
3. The real-world probe run (Phase 4, step 3).
4. `security-probe.test.mjs` is long. Run it on the LAN server if it runs slowly locally: `npm run test:remote -- --run test`.
