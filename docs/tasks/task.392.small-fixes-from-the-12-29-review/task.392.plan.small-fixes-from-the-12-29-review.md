---
id: task.392.plan
title: "Implementation Plan: Small fixes: bug template, overflow stop, lint scope, commit message"
type: plan
task-ref: task.392.small-fixes-from-the-12-29-review.md
---

# Implementation Plan: Small fixes from the 12-29 review

> Requirements and success criteria: [task.392.small-fixes-from-the-12-29-review.md](task.392.small-fixes-from-the-12-29-review.md)

## Overview

Four unrelated fixes, one commit each, in any order. In each phase, write the test first and see it fail (the Phase 2 trap test is the exception: it passes today).

## Phase 1: the bug report template

**`skills/qa-task/SKILL.md`, Step 9.** Keep the numbered list, the LOW rule and the obs #215 paragraph. Replace from `**Bug Report Structure:**` to the end of its fence with:

```markdown
**Bug report shape.** Create each file from
`.agents/skills/create-bug-report/assets/bug-report-template.md`, keeping every section.
`status-history.js` closes a bug only when the Status History header is
`| Date | Status | Changed By | Notes |`.
```

**`skills/qa-story/SKILL.md`, `#### Step 3: Create Bug Report Files`.** Keep **File Location**. Replace the **Template Location** line and the whole **Required Bug Report Sections** fence (it ends before `#### Step 4: Update Story File`) with the same paragraph. The block holds a nested fence, so check the closing line with care; `tests/fence-balance.test.js` covers this file.

**Test `tests/qa-bug-report-template.test.js`.** For each of the two skills:

1. Collect the backticked paths ending `bug-report-template.md`. Assert at least one.
2. Map `.agents/skills/` to `skills/` (the former is a gitignored symlink) and assert each file exists.
3. Assert `headerColumnCount(template)` equals `COLUMNS.length` (both exported by `shared/resources/status-history.js`).
4. Assert the skill has no line starting `**Bug ID**:`.

`shared/resources/tests/status-history-cli.test.mjs` already runs the CLI on this template, so do not repeat that.

## Phase 2: the overflow stop

**`shared/resources/ci-tree-equivalence.js`, `spawnCheck`.** Today `onSpawn(child)` is called before `stop` exists. Move the call below the timer setup and hand it a stop:

```js
if (onSpawn)
  onSpawn(child, () => {
    // The caller stopped it: the time limit must not then claim the run as timed out.
    if (timer) clearTimeout(timer);
    return stop();
  });
```

`stop` already memoises in `stopping`, and the `exit` handler already waits for it, so the promise resolves only after the group is stopped. Update the JSDoc (`onSpawn` gets the child and a `stop`; "A timeout, a forwarded signal and the caller's stop").

**`shared/resources/finalise-rerun-at-head.js`.** Beside `overBound`, add `let cutShort = false;`.

```js
onSpawn: (child, stop) => {
  watch = setInterval(() => {
    if (overBound || !sizes().some((s) => s > maxBytes)) return;
    overBound = true;
    // Read before the stop: a check that handles SIGTERM exits with a status and no signal.
    cutShort = child.exitCode === null && child.signalCode === null;
    stop();
  }, WATCH_MS);
},
```

Then:

```js
const stopped = Boolean(overBound && (cutShort || r.signal));
// ...
exit_code:
  stopped || r === null || r.error || typeof r.status !== "number" ? null : r.status,
```

Check how `overBound` and `cutShort` are scoped relative to `r === null` (a command that was never started). Keep `killProcessGroup(r.pid)` after the await, and the `killProcessGroup` import.

**Tests** (`shared/resources/tests/finalise-rerun-at-head.test.mjs`, using `fixture`). Put the scripts in their own `mkdtemp` directory, removed with `t.after`, which also kills any pid it recorded.

- *Wrapper suite.* `suite.sh`: record `$$`, `head -c 200000 /dev/zero`, `exec sleep 20`. `check.sh`: `'<node>' '<repo>/scripts/test-tmpdir.mjs' -- sh '<work>/suite.sh'`. Pass `TMPDIR` so the per-run directory lands in `<work>` (`run` uses the module's `ENV`, so add an env option or set it in `check.sh`). Keep the sleep short and finite: an unfixed engine leaves the suite running. Assert the pid is dead (poll, as `allDead` does in `ci-tree-equivalence.test.mjs`) and no `agent-skills-test-*` directory is left.
- *Trap.* `trap.sh`: `trap 'exit 0' TERM`, `head -c 300000 /dev/zero`, `while :; do sleep 0.1; done`. List it as `exec sh <work>/trap.sh`, so the outer shell cannot be the process that reports the signal. Assert `stopped_for_size === true` and `exit_code === null`.

Keep T319-CR-6 and T319-CR-209 green.

Then `npm run bundle` and commit the copies with the source.

## Phase 3: rule D's window

**`tests/lib/relationship-assertion-lint.js`.** Add above `ruleD`, reusing `splitArgs` and the mask:

```js
/** The end of the innermost `test(…)` / `it(…)` call holding `index`, or null outside any. */
function testBlockEnd(src, mask, index) {
  const re = /\b(?:test|it)(?:\.(?:only|skip|todo))?\s*\(/g;
  let m;
  let end = null;
  while ((m = re.exec(src)) !== null && m.index <= index) {
    if (!mask[m.index]) continue;
    const call = splitArgs(src, mask, m.index + m[0].length - 1);
    if (call && call.end > index) end = call.end;
  }
  return end;
}
```

In `ruleD`:

```js
const limit = testBlockEnd(src, mask, g.index) ?? src.length;
const after = src.slice(g.index, Math.min(g.index + 4000, limit));
// ...
const body = src.slice(bodyStart, Math.min(bodyStart + 2000, limit));
```

Rewrite the "4000 chars keeps the guard and its enumeration in the same test block" comment: the block bound does that now, and the figure only limits a floor outside any test.

**Tests**: beside the two rule D cases, add the two-test case (no finding) and the in-`if` case (one finding). Then delete the `allow` comment above the floor in `probes-executed-population.test.mjs` and confirm the live-suite test stays green.

## Phase 4: the message file

**`skills/commit-changes/SKILL.md`, step 6**, replacing the `git commit -v` bullet:

````markdown
   ### Committing from a message file

   For a multi-line message, write it with the file tool to a new path (inside a fresh `mktemp -d`
   directory), then commit:

   ```bash
   # commit-message-file
   git commit -F "{message-file}" && rm -f -- "{message-file}"
   ```

   Run this in a later call than the write, never in the same parallel batch: a write that fails does
   not stop a commit issued beside it. A new path each time means a failed write leaves no file, so
   the commit fails instead of repeating an earlier message.
````

Use `mktemp -d`, not `mktemp`: the file tool refuses to overwrite a file it has not read.

**Test `shared/resources/tests/commit-changes-message-file.test.mjs`**, using `lib/executed-prose.mjs` (`readDoc`, `blockBy(…, "commit-message-file")`, `bind`, `fixtureRepo`, `run`, `git`, `write`, `SHELLS`):

1. Stage a change, write message A to a path outside the work tree, run the block: `HEAD`'s subject is A and the file is gone.
2. Stage a second change, write nothing, run the block: non-zero status, `HEAD` unchanged, the change still staged.

`commit-changes-scope-mode.test.mjs` also reads this skill, through its own anchor; it must stay green.

## Key Patterns and References

- `stopProcessGroup` and the task 387 tests in `shared/resources/tests/ci-tree-equivalence.test.mjs` (`wrappedCheck`, `stopFixture`, `allDead`) are the model for Phase 2.
- Edit engine sources in `shared/resources/` only, with the Edit tool. A mutation revert must be byte-checked before `npm run bundle` copies the file into other skills.
