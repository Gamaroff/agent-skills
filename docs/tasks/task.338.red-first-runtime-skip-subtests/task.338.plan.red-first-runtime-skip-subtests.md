---
id: task.338.plan
title: "Implementation Plan: red-first.js lists subtests declared after a runtime t.skip()"
type: plan
task-ref: task.338.red-first-runtime-skip-subtests.md
---

# Implementation Plan: red-first.js lists subtests declared after a runtime t.skip()

> Requirements and success criteria: [task.338.red-first-runtime-skip-subtests.md](task.338.red-first-runtime-skip-subtests.md)

## Overview

Drop the `childless` half of the `unseen` condition in `newTests`, so that any entry carrying a SKIP or TODO directive is kept from base subtraction. Prove the change with a real-node test of the runtime `t.skip()` shape.

## Phase-by-Phase Implementation Guide

### Phase 1: The rule and its test

**Files to modify:**
- `shared/resources/tests/red-first.test.mjs`: add the test beside `real node TAP: a skipped describe is listed as one entry, …`. Reuse its `tapTree(t, file, src, lib)` helper.
- `shared/resources/red-first.js`: `newTests`.

**Exact changes:**

The test (write it first and run it red):

```js
test("real node TAP: a test skipped at runtime after a subtest ran is listed, and a subtest declared after the skip needs its proof", (t) => {
  const file = "r.test.mjs";
  const lib = "export const x = 1;\n";
  const baseTap = tapTree(
    t,
    file,
    'import test from "node:test";\ntest("rs", async (t) => { await t.test("c", () => {}); });\n',
    lib,
  );
  const head =
    'import test from "node:test";\ntest("rs", async (t) => { await t.test("c", () => {}); t.skip(); return; await t.test("c2", () => {}); });\n';
  const headTap = tapTree(t, file, head, lib);
  const out = path.join(scratch(t), "names.json");
  const r = cli(["tap", "--file", file, "--base-tap", baseTap, "--head-tap", headTap, "--own-tap", headTap, "--out", out, "--json"]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  // Must now catch: `rs` has the child `c`, so the childless rule cancelled it and listed [] (T322-QA-22).
  assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")), [{ file, name: "rs", result: "green" }]);
});
```

The rule, before:

```js
const unseen = l.directive && l.childless;
```

The rule, after (update the comment above it to match):

```js
// A skipped or todo entry stands for a body that did not finish: no run shows everything in it,
// so the base's entry of the same name says nothing about it now, children or not (T322-QA-19,
// -21, task 338).
const unseen = Boolean(l.directive);
```

### Phase 2: Prose, bundle and proof

- `shared/resources/mutation-proving.md`, at the sentence that begins "A skipped or todo entry that reports no children": say that every skipped or todo entry is listed even when the merge base has one of the same name.
- The `red-first.js` header doc, at the line "A skipped or todo entry with no children, suite or test, is never subtracted": drop "with no children".
- `CHANGELOG.md`: one line under the next release.
- `npm run bundle`, then `npm run bundle:check`.
- Mutation: put back `l.directive && l.childless`, run the test file, and confirm the new test is the one that turns red. Then restore the file.

## Key Patterns and References

- `tapTree` and `scratch` in `red-first.test.mjs` already clean up their directories through `t.after`.
- Run nested node as `env -u NODE_TEST_CONTEXT "$(command -v node)"`. `command node` cannot follow `env` (obs #207).

## Testing Approach

Run `shared/resources/tests/red-first.test.mjs` alone, then `CI=true npm run test:remote`.
