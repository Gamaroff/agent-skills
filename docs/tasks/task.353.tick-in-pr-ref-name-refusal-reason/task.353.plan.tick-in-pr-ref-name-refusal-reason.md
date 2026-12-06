---
id: task.353.plan
title: "Implementation Plan: tick-in-pr answers a refused ref name with a reason of its own"
type: plan
task-ref: task.353.tick-in-pr-ref-name-refusal-reason.md
---

# Implementation Plan: tick-in-pr answers a refused ref name with a reason of its own

> Requirements and success criteria: [task.353.tick-in-pr-ref-name-refusal-reason.md](task.353.tick-in-pr-ref-name-refusal-reason.md)

## Overview

One subclass of `UsageError`, thrown by the existing guard and mapped to its own reason in `run`. The rule's wording
moves into one exported constant that both refusals use. Everything else is tests, a CHANGELOG entry and a bundle
refresh.

## Phase-by-Phase Implementation Guide

### Phase 1: The shared rule text and the new reason

**Files to modify:**
- `shared/resources/pipeline-answers.js` — export the rule text, use it in `conflictFor`
- `shared/resources/tick-in-pr.js` — the subclass, the throw, the mapping

**Exact changes:**

`pipeline-answers.js`, beside `isRefName` (`:133`):

```javascript
// The one wording of the rule isRefName enforces. Both refusals print it
// (conflictFor here, the engine's ref-name guard in tick-in-pr.js), so a change
// to the rule is a change to one string.
const REF_NAME_RULE =
  "letters, digits, . _ - / only; no leading -, no .., no .lock";
```

`conflictFor` (`:277`) keeps its sentence and interpolates the constant:

```javascript
return `"${value}" is not a branch name this pipeline will pass to git (${REF_NAME_RULE})`;
```

Add `REF_NAME_RULE` to the `module.exports` object that already lists `isRefName` (`:863`). Check by `git diff`
that the rendered text of `conflictFor` is byte-identical.

`tick-in-pr.js`, beside `class UsageError` (`:79`):

```javascript
class RefNameRefused extends UsageError {}
```

Require the constant with `isRefName` (`:73`): `const { isRefName, REF_NAME_RULE } = require("./pipeline-answers.js");`.

The guard (`:529-533`) becomes:

```javascript
for (const k of ["base", "branch"])
  if (o[k] !== undefined && !isRefName(o[k]))
    throw new RefNameRefused(
      `${flagOf(k)} must be a branch name this tool accepts (got ${JSON.stringify(o[k])}): ${REF_NAME_RULE}`,
    );
```

`run`, the catch around `parseArgs` (`:550-556`), gets a branch before the generic one:

```javascript
if (e instanceof RefNameRefused)
  return {
    reason: "ref-name-refused",
    exitCode: 2,
    message: e.message,
    json: argv.includes("--json"),
  };
```

Leave the second catch (`:562-563`) alone: nothing in the command path throws a `RefNameRefused`.

### Phase 2: Tests

**Files to modify:**
- `shared/resources/tests/tick-in-pr.test.mjs`
- `shared/resources/tests/pipeline-answers.test.mjs`

**Exact changes:**

In the task 344 test (`:310`), line `:335` becomes `assert.equal(r.out.reason, "ref-name-refused", what);`. Keep
`:336` and `:337`: the message still contains `must be a branch name` and still starts with the flag.

Add a test beside it, reusing its three call-site shapes (the `needs-rebase`, `refusal` and `probeArgs()` arrays):

```javascript
const NARROWED = ["fix/a+b", "feat/x@y", "feat/ä", "topic/c++", "a=b"]; // git-valid, refused by isRefName
// per value, per call site:
assert.equal(r.code, 2, what);
assert.equal(r.out.reason, "ref-name-refused", what);
assert.ok(r.out.message.includes(REF_NAME_RULE), `${what}: names the set`);
```

Import `REF_NAME_RULE` from `../pipeline-answers.js` in the test, so the assertion follows the constant instead of
restating its text. The test file is ESM and the module is CJS: read how the file already imports `isRefName` or
`parseArgs` and copy that form.

In `pipeline-answers.test.mjs`, add the one-definition check: resolve an answer with an invalid `base` through the
public path that reaches `conflictFor` (`:505` is the flag path; read the existing tests for the call shape) and
assert the conflict message includes `REF_NAME_RULE`.

**Mutation proof** (revert each, run the two files, confirm the named test is red, restore):

| # | Change | Expected red |
| --- | --- | --- |
| M1 | in `run`, delete the `RefNameRefused` branch | the NARROWED case and `:335` |
| M2 | in the guard, drop `: ${REF_NAME_RULE}` from the message | the NARROWED case's `names the set` |
| M3 | in `conflictFor`, replace the interpolation with a hand-written copy that differs by one word | the one-definition test |

### Phase 3: CHANGELOG and bundles

**Files to modify:**
- `CHANGELOG.md`
- generated: `skills/develop-next/references/{tick-in-pr,pipeline-answers}.js`, `skills/develop-batch/references/{tick-in-pr,pipeline-answers}.js`, and `skills/{develop-story,develop-task,develop-bug}/references/pipeline-answers.js` (measure: `git ls-files 'skills/*/references/pipeline-answers.js'`)

**Exact changes:**

Open `CHANGELOG.md` under `## [Unreleased]` › `### Changed`. Task 344's entry is the shape to follow. Write:

- the bolded lead: `**Breaking (narrow): \`tick-in-pr.js\` answers a refused ref name with \`reason: "ref-name-refused"\` (task 353).**`
- what changed: was `usage`, is `ref-name-refused`; exit 2 unchanged; the message names the accepted set
- why: `isRefName` is narrower than git, so a git-valid name such as `fix/a+b` is refused, and `usage` read as a malformed call
- migration: match `ref-name-refused` or test the exit code

Then, from the repository root:

```bash
npm run bundle
npm run bundle:check
command node --test shared/resources/tests/changelog-cites.test.mjs
```

Never edit a `references/` copy by hand. Commit the regenerated copies with the source change.

## Key Patterns and References

- The guard and its test are task 344's (`../task.344.tick-in-pr-ref-name-guard/`): read its § 3 and its plan before
  changing either.
- `UsageError` subclassing: no other subclass exists in `tick-in-pr.js` today. Check with
  `git grep -n 'extends UsageError' -- shared/resources` before adding one.
- Run the heavy suites on the LAN server: `npm run test:remote`. The two test files above are light and can run
  locally with `command node --test`.

## Testing Approach

1. `command node --test shared/resources/tests/tick-in-pr.test.mjs shared/resources/tests/pipeline-answers.test.mjs shared/resources/tests/tick-in-pr-blocks.test.mjs shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`
2. Mutations M1-M3, each reverted after its red is seen. Record each test name in the QA report.
3. `CI=true npm run test:remote` before pushing: some guards fail only under `CI=true`.
