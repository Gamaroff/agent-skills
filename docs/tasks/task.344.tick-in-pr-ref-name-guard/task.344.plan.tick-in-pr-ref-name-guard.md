---
id: task.344.plan
title: "Implementation Plan: tick-in-pr refuses a --base or --branch that is not a branch name"
type: plan
task-ref: task.344.tick-in-pr-ref-name-guard.md
---

# Implementation Plan: tick-in-pr refuses a --base or --branch that is not a branch name

> Requirements and success criteria: [task.344.tick-in-pr-ref-name-guard.md](task.344.tick-in-pr-ref-name-guard.md)

## Overview

Add one value check for `--base` and `--branch` to `parseArgs` in `shared/resources/tick-in-pr.js`,
using the existing `isRefName` from `pipeline-answers.js`. Write the test first and prove it red,
including the assertion that no ref is written. Then bundle.

## Phase-by-Phase Implementation Guide

### Phase 1: the check (test first)

**Files to modify:**

- `shared/resources/tests/tick-in-pr.test.mjs` — the new test, added after the route test (the one
  whose name begins `route: in-task-pr on the base`).
- `shared/resources/tick-in-pr.js` — the `require` near the top (`:64–68`), and the check in
  `parseArgs`.

**The test (write it first, run it, and see it red):**

```js
test("ref names: a --base or --branch that is not a branch name exits 2 before any git call, and writes no ref", (t) => {
  const f = fixture(t);
  const BAD = [
    "develop:refs/heads/main",
    "+develop:refs/heads/main",
    "-m",
    "a..b",
    "foo.lock",
    "a b",
    "@{-1}",
  ];
  for (const v of BAD) {
    for (const args of [
      ["needs-rebase", "--base", v, "--file", ROADMAP],
      ["refusal", "--pr", "7", "--base", v, "--file", ROADMAP],
      // probeArgs() builds a valid probe; replace its --branch value
      probeArgs().map((a, i, all) => (all[i - 1] === "--branch" ? v : a)),
    ]) {
      const r = f.cli(args);
      assert.equal(r.code, 2, `${args[0]} ${JSON.stringify(v)}`);
      assert.equal(r.out.reason, "usage");
      assert.match(r.out.message, /must be a branch name/);
    }
  }
  // The behaviour the guard exists for: the refspec fetch must not write a ref.
  assert.throws(() => git(f.wt, "rev-parse", "-q", "--verify", "refs/heads/main"));

  // Controls: slash and dotted names are still accepted (route touches no git).
  for (const ok of ["epic/1.2.x", "hotfix/v0.73.1"]) {
    const r = f.cli(["route", "--tick-via", "in-task-pr", "--skill", "develop-next",
                     "--pr-base", "develop", "--base", ok]);
    assert.equal(r.code, 0, ok);
  }
});
```

The fixture already returns `wt` and a bound `git` (its `return {` block near `:220`), so
`f.git("rev-parse", …)` works as well as `git(f.wt, …)`. `probeArgs()` is at `:232–245`, and its
`--branch` value is `ITEM_BRANCH`.

Run the test on the **unchanged** engine first. The refspec cases answer `unknown`, exit 1, and the
`rev-parse` assertion fails because `refs/heads/main` was created. Record that red in the QA report
as the red-first evidence.

**Exact change in `tick-in-pr.js`:**

```js
// near the other requires (:64–68)
const { isRefName } = require("./pipeline-answers.js");
```

```js
// in parseArgs, beside the --tick-via / --skill / --source / --pr checks (:507–521)
for (const k of ["base", "branch"])
  if (o[k] !== undefined && !isRefName(o[k]))
    throw new UsageError(
      `${flagOf(k)} must be a branch name (got ${JSON.stringify(o[k])})`,
    );
```

`flagOf` (`:484`) maps `base` to `--base` and `branch` to `--branch`. `parseArgs` runs before
`makeExec` in `run` (`:539–550`), so a refused value starts no process.

### Phase 2: bundle and docs

```bash
npm run bundle
git status --short skills/develop-next/references skills/develop-batch/references
```

Expect `tick-in-pr.js` modified and `pipeline-answers.js` **new** in both skills. Stage all four.
The bundler's `closure M (+1 vs committed)` line for each skill is the expected growth.

CHANGELOG `[Unreleased]` → `### Changed`:

> **`tick-in-pr.js` refuses a `--base` or `--branch` that is not a branch name (task 344).** A
> refspec (`develop:refs/heads/main`), a single-dash value (`-m`) or any other malformed name now
> answers `usage`, exit 2, before any git command. Before, the fetch could write a local ref.
> Breaking only for a caller passing such a value: pass the plain branch name.

## Key Patterns and References

- **Reuse, don't restate:** `isRefName` (`shared/resources/pipeline-answers.js:133`) is the
  repository's one branch-name rule, held by `pipeline-answers.test.mjs` 11b. Do not copy its regex
  into `tick-in-pr.js` (Q4).
- **Do not use `git check-ref-format --branch`.** Inside a repository it resolves `@{-1}` to a real
  branch and exits 0 (task § 3 › Remedy check), and it would add a process.
- **Error shape:** match the existing value errors, `--x must be … (got "…")`.

## Testing Approach

- `command node --test shared/resources/tests/tick-in-pr.test.mjs` for the new test and the
  existing ones.
- `command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs`. The block tests drive
  the real engine with valid names and must stay green.
- `command node --test shared/resources/tests/pipeline-answers.test.mjs` is untouched and must stay
  green.
- Mutations: the three in the task's § 8, each applied with the Edit tool and reverted, confirming
  a clean `git diff`.
- Full suite: `CI=true npm run test:remote`.
