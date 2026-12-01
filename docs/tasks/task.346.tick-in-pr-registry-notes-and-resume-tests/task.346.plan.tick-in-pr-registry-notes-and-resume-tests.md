---
id: task.346.plan
title: "Implementation Plan: tick-in-pr reads every registry PR note"
type: plan
task-ref: task.346.tick-in-pr-registry-notes-and-resume-tests.md
---

# Implementation Plan: tick-in-pr reads every registry PR note

> Requirements and success criteria: [task.346.tick-in-pr-registry-notes-and-resume-tests.md](task.346.tick-in-pr-registry-notes-and-resume-tests.md)

## Overview

Phase 1 writes the red test first. It then adds a global-match sibling of `mergedPrNote` to the
selector and has `hasTick`'s registry arm read every note through it, with a fallback for an older
selector. Phase 2 adds two assertions to existing block tests. Phase 3 bundles.

All coordinates are against `develop` `b90998e01`. Re-grep each identifier before editing.

## Phase 1: read every registry PR note

### 1a. Red test first — `shared/resources/tests/tick-in-pr.test.mjs`

Copy the shape of the registry-arm test at `:375`
(*"probe, registry arm: a row noting `PR #N accepted` or `PR #N merged` → on-branch…"*). Use one
fixture and annotate twice through the real writer, so the two-note row is the shape
`registry-tick.js` actually produces:

```js
test("probe, registry arm: a row noting two PRs is ticked for each, and not for a third (task.346, T335-CR-204)", (t) => {
  const f = fixture(t);
  for (const pr of ["10", "20"])
    f.node(REGISTRY_TICK, ["--annotate", "--file", "docs/tasks/task.1.x/task.1.x.md",
      "--pr", pr, "--wording", "accepted", "--json"]);
  assert.match(readFileSync(join(f.wt, REGISTRY), "utf8"), /PR #10 accepted · PR #20 accepted/);
  f.git("add", REGISTRY);
  f.git("commit", "-q", "-m", "annotate twice");
  f.git("push", "-q", "origin", ITEM_BRANCH);
  const sha = f.git("rev-parse", "HEAD");
  for (const pr of [10, 20]) {
    const r = f.cli(probeArgs("task-registry", pr, REGISTRY, "task.1"));
    assert.equal(r.out.reason, "on-branch", `PR ${pr}`);
    assert.equal(r.out.sha, sha);
  }
  assert.equal(f.cli(probeArgs("task-registry", 77, REGISTRY, "task.1")).out.reason, "none");
});
```

Run it on the unchanged engine and confirm `PR 20` fails with `none`. Record that in the QA report.

### 1b. `skills/develop-next/scripts/select-next.mjs` (`mergedPrNote`, `:1645`)

Before:

```js
export function mergedPrNote(rawRow) {
  const m = /\bPR #(\d+) (merged|accepted)\b/.exec(String(rawRow ?? ""));
  return m ? `PR #${m[1]} ${m[2]}` : null;
}
```

After (one pattern, two readers):

```js
/** Every `PR #N merged|accepted` note in a registry row, in row order (task.346). */
export function mergedPrNotes(rawRow) {
  return [...String(rawRow ?? "").matchAll(/\bPR #(\d+) (merged|accepted)\b/g)].map(
    (m) => `PR #${m[1]} ${m[2]}`,
  );
}

export function mergedPrNote(rawRow) {
  return mergedPrNotes(rawRow)[0] ?? null;
}
```

Unit test in `evals/develop-next/unit/select-next.test.mjs`, beside the `:1945` case:

- `mergedPrNotes("| 1 | x | PR #10 merged · PR #20 accepted |")` → `["PR #10 merged", "PR #20 accepted"]`
- `mergedPrNotes("| 1 | x | PR #12 opened |")` → `[]`
- `mergedPrNotes("| 1 | x | PR #12 acceptedly |")` → `[]`

### 1c. `shared/resources/tick-in-pr.js` (`hasTick`, `:211`)

Replace the registry arm (`:219–226`):

```js
  const n = Number(String(item).replace(/^(?:task\.|T)/i, ""));
  // Every note, through the selector (task.346, T335-CR-204). An installed select-next.mjs older
  // than task.346 has only mergedPrNote: read its first note, as before, rather than throw.
  const notes =
    typeof selector.mergedPrNotes === "function"
      ? selector.mergedPrNotes
      : (raw) => [selector.mergedPrNote(raw)].filter((x) => x !== null);
  return selector
    .parseRegistry(text, "task", "docs/tasks/task-registry.md")
    .rows.filter((r) => r.n === n)
    .some((r) => notes(r.raw).some((note) => new RegExp(`^PR #${pr} `).test(note)));
```

Update the header comment at `:57–60` to name `mergedPrNotes`. Add `hasTick` to
`module.exports` (`:588`).

Stub-selector unit test in `tick-in-pr.test.mjs`. Use `require` on `shared/resources/tick-in-pr.js`.
Use a one-row text whose `parseRegistry` is stubbed to return
`{ rows: [{ n: 1, raw: "… PR #10 merged · PR #20 merged …" }] }`:

- full stub (`mergedPrNotes` + `mergedPrNote` from the real module) → `hasTick(..., pr: "20")` is `true`
- old stub (`mergedPrNote` only) → `false`, no throw

`pr` arrives as a string from `parseArgs`. Check how `probe` passes it (`o.pr`) and use the same
type in the unit test.

## Phase 2: CR-305 assertions — `shared/resources/tests/tick-in-pr-blocks.test.mjs`

### 2a. CR-201 test (`:648`)

After the existing last assertion (`leadRows(...).length === 1`), add:

```js
  // A second refusal after the resume: the retry was spent before `drop`, so it stays spent (CR-305).
  assert.equal(f.state().tickRetried, true);
  const originBefore = git(f.up, "rev-parse", `refs/heads/${BRANCH}`);
  const second = f.sh(bind(blocks().refusal));
  assert.equal(second.code, 1, second.out + second.err);
  assert.match(second.out, /HALT: refused again, and the one automatic re-tick is already spent/);
  assert.equal(f.state().tickCommit, tick);
  assert.equal(f.g("rev-parse", "HEAD"), tick);
  assert.equal(git(f.up, "rev-parse", `refs/heads/${BRANCH}`), originBefore);
```

`f.mergeState` still holds `DIRTY`, and the base still differs from the branch in the roadmap, so
`refusal` answers `retick` and reaches the spent check. If it answers otherwise, the assertion
message shows it. Fix the setup, not the expectation.

### 2b. CR-301 test (`:551`)

After `assert.equal(f.g("rev-parse", "HEAD^"), rebased);` add:

```js
  assert.equal(f.state().tickCommit, f.g("rev-parse", "HEAD"), "tickCommit is the re-tick");
  assert.notEqual(f.state().tickCommit, oldTick);
```

## Phase 3: bundle and docs

- `npm run bundle`. Check that `git status` shows only the two `references/tick-in-pr.js` copies
  beside the sources.
- `CHANGELOG.md` `[Unreleased]` → `### Fixed`. Suggested wording: "`tick-in-pr.js probe` reads every
  PR note in a task-registry row, so a task landed by a second PR is recognised as ticked
  (task 346)."

## Key Patterns and References

- One parser: rows are read by `select-next.mjs`'s functions only (`tick-in-pr.js:57–60`).
  `mergedPrNotes` lives in the selector for that reason.
- The roadmap arm's all-PRs read is `tickedPrs(...)` from `roadmap-tick.js:157`. The registry arm
  now matches it.
- Edit files with the Edit tool. Run tests with `command node --test …` and `npm run test:remote`.

## Testing Approach

- Mutations, with their expected reds: the task doc § 8 table. Apply each with the Edit tool, run
  the three files, revert, and confirm a clean `git diff`.
- The block tests spawn `bash` with stubbed `gh` and `push-policy.sh` (`echo push`). Leave the
  stub as it is, because the `defer` variant is out of scope (task doc § 3).
- Full suite: `CI=true npm run test:remote`.
